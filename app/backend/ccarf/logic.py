"""Pure logic: SM-2, mock selection, scoring, readiness, plan generation."""
import math
import random
from collections import defaultdict
from datetime import datetime, timedelta

QUOTA = {1: 16, 2: 11, 3: 12, 4: 12, 5: 9}
PASS_LINE = 720


# ---------- SM-2 ----------
def sm2(ease: float, interval: int, reps: int, lapses: int, grade: int):
    """Return (ease, interval_days, reps, lapses). grade 0..5."""
    q = max(0, min(5, int(grade)))
    if q < 3:
        reps, interval, lapses = 0, 1, lapses + 1
    else:
        if reps == 0:
            interval = 1
        elif reps == 1:
            interval = 6
        else:
            interval = max(1, round(interval * ease))
        reps += 1
    ease = max(1.3, ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))
    return round(ease, 4), interval, reps, lapses


# ---------- mock selection ----------
def select_mock(questions: list[dict], seen_ids: set, rng: random.Random | None = None,
                scenario_ids: list[str] | None = None, quota: dict | None = None):
    """questions: dicts with id, domain, scenario, type. Returns (chosen_scenarios, ordered ids, backfilled_count)."""
    rng = rng or random.Random()
    quota = quota or QUOTA
    all_scn = sorted({q["scenario"] for q in questions if q.get("scenario")})
    if scenario_ids is None:
        if len(all_scn) > 4:
            scenario_ids = rng.sample(all_scn, 4)
        else:
            scenario_ids = list(all_scn)
        scenario_ids.sort()
    chosen = set(scenario_ids)
    used: set = set()
    picked: list[dict] = []
    backfilled = 0

    def draw(pool, n, n_multi):
        pool = [q for q in pool if q["id"] not in used]
        rng.shuffle(pool)
        pool.sort(key=lambda q: q["id"] in seen_ids)  # unseen first (stable after shuffle)
        multi = [q for q in pool if q["type"] == "multi"]
        single = [q for q in pool if q["type"] != "multi"]
        take_m = multi[:min(n_multi, n)]
        take_s = single[:n - len(take_m)]
        out = take_m + take_s
        if len(out) < n:  # not enough singles -> more multis
            out += [q for q in multi[len(take_m):]][:n - len(out)]
        return out

    for d, n in quota.items():
        n_multi = round(n * 0.15)
        inside = [q for q in questions if q["domain"] == d and q.get("scenario") in chosen]
        got = draw(inside, n, n_multi)
        for q in got:
            used.add(q["id"])
        if len(got) < n:
            outside = [q for q in questions if q["domain"] == d and q.get("scenario") not in chosen]
            extra = draw(outside, n - len(got), 0)
            for q in extra:
                used.add(q["id"])
            backfilled += len(extra)
            got += extra
        picked += got
    order = {s: i for i, s in enumerate(scenario_ids)}
    rng.shuffle(picked)
    picked.sort(key=lambda q: order.get(q.get("scenario"), 99))
    return scenario_ids, [q["id"] for q in picked], backfilled


# ---------- scoring ----------
def is_correct(selected, answer_keys) -> bool:
    return bool(selected) and set(selected) == set(answer_keys)


def scaled(raw_pct: float) -> int:
    return 100 + round(900 * raw_pct)


def score_mock(items: list[dict], state: dict, timed_out: bool = False) -> dict:
    """items: full questions in order. state: {answers, flags, times, confidence}."""
    answers = state.get("answers", {}) or {}
    flags = set(state.get("flags", []) or [])
    times = state.get("times", {}) or {}
    conf = state.get("confidence", {}) or {}
    total = len(items)
    correct = 0
    per_d, per_s = defaultdict(lambda: [0, 0]), defaultdict(lambda: [0, 0])
    misses, timing = [], []
    for q in items:
        sel = answers.get(q["id"]) or []
        ok = is_correct(sel, q["answer_keys"])  # unanswered is wrong either way
        correct += ok
        per_d[q["domain"]][1] += 1
        per_s[q.get("scenario")][1] += 1
        per_d[q["domain"]][0] += ok
        per_s[q.get("scenario")][0] += ok
        t = int(times.get(q["id"], 0) or 0)
        timing.append((t, q["id"], q.get("task_statement")))
        if not ok:
            misses.append({"question": q, "selected": sel, "time_ms": t, "confidence": conf.get(q["id"])})
    raw_pct = correct / total if total else 0.0
    sc = scaled(raw_pct)
    pct = lambda c, t: round(c / t, 4) if t else 0.0
    tt = sum(t for t, _, _ in timing)
    timing.sort(reverse=True)
    return {
        "raw_correct": correct, "total": total, "raw_pct": round(raw_pct, 4),
        "scaled": sc, "pass": sc >= PASS_LINE, "pass_line": PASS_LINE,
        "note": "approximate; real scaling unpublished",
        "per_domain": [{"domain": d, "correct": c, "total": t, "pct": pct(c, t)} for d, (c, t) in sorted(per_d.items())],
        "per_scenario": [{"scenario": s, "correct": c, "total": t, "pct": pct(c, t)} for s, (c, t) in sorted(per_s.items(), key=lambda x: str(x[0]))],
        "time_total_ms": tt, "time_avg_ms": round(tt / total) if total else 0,
        "slowest": [{"question_id": i, "task_statement": ts, "time_ms": t} for t, i, ts in timing[:5]],
        "misses": misses, "flagged_count": len([q for q in items if q["id"] in flags]),
        "timed_out": timed_out,
    }


# ---------- readiness ----------
def readiness(domains: list[dict], stats: dict[int, dict], target: int = 75) -> dict:
    """readiness = sum_d weight_d/100 * score_d, 0-100.
    stats[d] = {answered, accuracy}; accuracy is over the LATEST answer per question, recency-weighted
    (weight 0.5**(age_days/14)).  score_d = accuracy if answered>=5; for 1..4 answers the estimate is
    too noisy so it counts 0.5 * accuracy (coverage prior); 0 answers -> 0."""
    total = 0.0
    thin = 0
    for dom in domains:
        s = stats.get(dom["id"], {})
        n, acc = s.get("answered", 0), s.get("accuracy")
        if n >= 5 and acc is not None:
            sc = acc
        elif n > 0 and acc is not None:
            sc, thin = 0.5 * acc, thin + 1
        else:
            sc = 0.0
        total += dom["weight"] * sc
    return {"score": round(total), "basis": "sum of domain weight x recency-weighted accuracy on latest answer per question; "
            f"domains with <5 answers count half ({thin} thin)", "target": target}


# ---------- study plan ----------
def build_plan(days_left, weak_tasks: list[dict], due_cards: int, has_mock_today: bool, day_index: int, solid: set) -> list[dict]:
    """weak_tasks: [{task,title,accuracy,answered,weight}] worst first."""
    items = []

    def add(type_, label, target=1, task=None):
        it = {"id": f"i{len(items) + 1}", "type": type_, "label": label, "target_count": target}
        if task:
            it["task"] = task
        items.append(it)

    light = days_left == 1
    if days_left is not None and days_left <= 0:
        add("review_weak", "Exam day: skim the cheat sheet, light review only", 10)
        return items
    if (days_left == 2) or (day_index == 1 and days_left != 1):
        add("mock", "Take a full timed mock exam (60 Qs, 120 min)", 1)
    if light:
        add("flashcards", "Light day: review due flashcards", min(max(due_cards, 10), 25))
        add("review_weak", "Review your weakest questions (no new material)", 10)
        return items
    n_tasks = 3 if (days_left is None or days_left > 7) else 2
    for t in weak_tasks[:n_tasks]:
        if t["task"] not in solid:
            add("read_note", f"Read note {t['task']}: {t['title']}", 1, t["task"])
        acc = t.get("accuracy")
        cnt = 15 if acc is None or acc < 0.6 else 8
        if t.get("weight", 0) >= 25:
            cnt += 5
        add("practice", f"Practice {t['task']} ({'not enough data' if acc is None else str(round(acc * 100)) + '% acc'})", cnt, t["task"])
    add("flashcards", "Review due flashcards", max(10, min(due_cards, 30)))
    add("review_weak", "Review weak spots (missed / low-confidence questions)", 10)
    if days_left is None or days_left > 3:
        add("lab", "Work through a lab step", 1)
    return items
