import json
import logging
import os
import random
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from pathlib import Path

from fastapi import Body, Depends, FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import logic
from .db import SCHEMA_VERSION, USER_TABLES, connect, init_db, jl, now_iso, parse_iso
from .loader import load_content, parse_note, read_json

log = logging.getLogger("ccarf")
STRIP = ("answer_keys", "explanation", "explanation_simple", "why_others_wrong", "doc_refs")
NOTE_STATUSES = ("not_started", "studying", "solid")



HARD_TAG = "bank:hard"
MEDIUM_TAG = "bank:medium"


def is_hard(qid: str) -> bool:
    """Hard-mode questions live in content/questions/hard/ and carry ids starting with 'H-'."""
    return qid.startswith("H-")


def is_medium(qid: str) -> bool:
    """Medium-mode questions are a LOCAL-ONLY third-party bank (content/questions/medium/, gitignored); ids start with 'M-'."""
    return qid.startswith("M-")


def bank_of(qid: str) -> str:
    return "hard" if is_hard(qid) else "medium" if is_medium(qid) else "standard"


def mock_mode(ids: list) -> str:
    return bank_of(ids[0]) if ids else "standard"


def strip(q: dict) -> dict:
    out = {k: v for k, v in q.items() if k not in STRIP}
    out["style"] = [t.split(":", 1)[1] for t in q.get("tags", []) if isinstance(t, str) and t.startswith("style:")]
    return out


_TZ_OVERRIDE: str | None = None  # settings key `timezone`; wins over env TZ


def _zone(name: str | None):
    try:
        return ZoneInfo(name) if name else None
    except (ZoneInfoNotFoundError, ValueError, OSError):
        return None


def valid_zone(name) -> bool:
    return isinstance(name, str) and bool(name.strip()) and _zone(name.strip()) is not None


def env_tz_name() -> str:
    n = os.environ.get("TZ", "").strip() or "UTC"
    if _zone(n) is None:
        log.warning("invalid TZ %r, falling back to UTC", n)
        return "UTC"
    return n


def effective_tz_name() -> str:
    return _TZ_OVERRIDE if _TZ_OVERRIDE and valid_zone(_TZ_OVERRIDE) else env_tz_name()


def get_tz():
    return _zone(effective_tz_name()) or ZoneInfo("UTC")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def local_date(iso: str | None) -> date | None:
    """Stored UTC ISO timestamp -> local calendar date."""
    dt = parse_iso(iso)
    return dt.astimezone(get_tz()).date() if dt else None


def today() -> date:
    return now_utc().astimezone(get_tz()).date()


def day_start_iso(d: date) -> str:
    """UTC ISO string of local midnight starting day `d` (comparable with stored timestamps)."""
    return datetime.combine(d, time.min, tzinfo=get_tz()).astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def create_app(data_dir: str | None = None, content_dir: str | None = None, static_dir: str | None = None) -> FastAPI:
    data_dir = data_dir or os.environ.get("DATA_DIR", "./data")
    content_dir = content_dir or os.environ.get("CONTENT_DIR", "/app/content")
    static_dir = static_dir or os.environ.get("STATIC_DIR", "/app/frontend_dist")
    Path(data_dir).mkdir(parents=True, exist_ok=True)
    db_path = str(Path(data_dir) / "app.db")
    init_db(db_path)
    content = Path(content_dir)

    app = FastAPI(title="CCAR-F Prep")
    try:
        load_content(content_dir, db_path)
    except Exception:
        log.exception("content load failed")

    def get_db():
        c = connect(db_path)
        try:
            yield c
            c.commit()
        finally:
            c.close()

    D = Depends(get_db)

    def refresh_tz():
        global _TZ_OVERRIDE
        c = connect(db_path)
        try:
            r = c.execute("SELECT value FROM settings WHERE key='timezone'").fetchone()
            v = json.loads(r["value"]) if r else None
        finally:
            c.close()
        _TZ_OVERRIDE = v if valid_zone(v) else None

    refresh_tz()

    # ---------- helpers ----------
    def scen_objs(ids):
        names = {s["id"]: s.get("name", s["id"]) for s in syllabus().get("scenarios", []) if isinstance(s, dict)}
        out = []
        for i in ids or []:
            i = i["id"] if isinstance(i, dict) else i
            out.append({"id": i, "name": names.get(i, i)})
        return out

    def syllabus():
        return read_json(content / "syllabus.json") or {"domains": [], "scenarios": []}

    def all_tasks():
        out = {}
        for d in syllabus()["domains"]:
            for t in d["tasks"]:
                out[t["id"]] = {**t, "domain": d["id"], "weight": d["weight"], "domain_name": d["name"]}
        return out

    def get_q(c, qid) -> dict:
        r = c.execute("SELECT json FROM questions WHERE id=?", (qid,)).fetchone()
        if not r:
            raise HTTPException(404, "question not found")
        return json.loads(r["json"])

    def latest_answers(c):
        return c.execute("SELECT a.*, q.domain, q.task_statement FROM answers a JOIN (SELECT MAX(id) mid FROM answers GROUP BY question_id) m "
                         "ON a.id=m.mid JOIN questions q ON q.id=a.question_id").fetchall()

    def weak_reasons(c) -> dict:
        """Ordered {qid: reason}: wrong (latest) > correct w/ confidence<=2 > SR due for previously-wrong (1,3,7 d)."""
        rows = latest_answers(c)
        t1, t2, t3 = [], [], []
        now = now_utc()
        for r in rows:
            conf = r["confidence"]
            if not r["correct"]:
                t1.append((r["answered_at"], r["question_id"], "answered wrong" + (" (low confidence)" if conf == 1 else "")))
            elif conf is not None and conf <= 2:
                t2.append((r["answered_at"], r["question_id"], f"correct but low confidence ({conf})"))
            else:
                hist = c.execute("SELECT correct FROM answers WHERE question_id=? ORDER BY id", (r["question_id"],)).fetchall()
                flags = [bool(h["correct"]) for h in hist]
                if False in flags:
                    streak = 0
                    for f in reversed(flags):
                        if not f:
                            break
                        streak += 1
                    interval = [1, 3, 7][min(streak - 1, 2)] if streak <= 3 else None
                    ans_at = parse_iso(r["answered_at"])
                    if interval and ans_at and (now - ans_at) >= timedelta(days=interval):
                        t3.append((r["answered_at"], r["question_id"], f"spaced review due ({interval}d after last miss streak)"))
        out = {}
        for tier in (t1, t2, t3):
            for _, qid, why in sorted(tier, reverse=True):
                out[qid] = why
        return out

    def task_stats(c) -> dict:
        """per task: answered, accuracy (latest answer per question, recency-weighted 0.5**(age/14d))."""
        now = now_utc()
        acc = {}
        for r in latest_answers(c):
            age = max(0.0, (now - (parse_iso(r["answered_at"]) or now)).total_seconds() / 86400)
            w = 0.5 ** (age / 14)
            a = acc.setdefault(r["task_statement"], [0.0, 0.0, 0, r["domain"]])
            a[0] += w * (1 if r["correct"] else 0)
            a[1] += w
            a[2] += 1
        return {t: {"answered": n, "accuracy": round(s / w, 4) if w else None, "domain": d} for t, (s, w, n, d) in acc.items()}

    def domain_stats(c) -> dict:
        now = now_utc()
        acc = {}
        for r in latest_answers(c):
            age = max(0.0, (now - (parse_iso(r["answered_at"]) or now)).total_seconds() / 86400)
            w = 0.5 ** (age / 14)
            a = acc.setdefault(r["domain"], [0.0, 0.0, 0])
            a[0] += w * (1 if r["correct"] else 0)
            a[1] += w
            a[2] += 1
        return {d: {"answered": n, "accuracy": round(s / w, 4) if w else None} for d, (s, w, n) in acc.items()}

    def setting(c, key, default=None):
        r = c.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
        return json.loads(r["value"]) if r else default

    def set_setting(c, key, val):
        c.execute("INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", (key, json.dumps(val)))

    def practice_attempt(c) -> int:
        d = day_start_iso(today())
        r = c.execute("SELECT id FROM attempts WHERE kind='practice' AND started_at>=? ORDER BY id LIMIT 1", (d,)).fetchone()
        if r:
            return r["id"]
        return c.execute("INSERT INTO attempts(kind,started_at) VALUES('practice',?)", (now_iso(),)).lastrowid

    def record_answer(c, attempt_id, qid, selected, correct, t, flagged, conf, at=None):
        c.execute("INSERT INTO answers(attempt_id,question_id,selected,correct,time_spent_ms,flagged,confidence,answered_at) VALUES(?,?,?,?,?,?,?,?)",
                  (attempt_id, qid, json.dumps(selected), int(correct), int(t or 0), int(bool(flagged)), conf, at or now_iso()))

    # ---------- health / settings ----------
    @app.get("/api/health")
    def health(c=D):
        return {"ok": True, "questions": c.execute("SELECT COUNT(*) FROM questions").fetchone()[0],
                "flashcards": c.execute("SELECT COUNT(*) FROM flashcards").fetchone()[0],
                "guide_pdf": (content / "exam-guide.pdf").is_file()}

    @app.post("/api/admin/reload")
    def reload_content():
        return load_content(content_dir, db_path)

    @app.get("/api/settings")
    def get_settings(c=D):
        return {"exam_date": setting(c, "exam_date"), "readiness_target": setting(c, "readiness_target", 75),
                "simple_mode": bool(setting(c, "simple_mode", False)), "timezone": setting(c, "timezone")}

    @app.put("/api/settings")
    def put_settings(body: dict = Body(...), c=D):
        if "exam_date" in body:
            v = body["exam_date"]
            if v is not None:
                try:
                    date.fromisoformat(v)
                except Exception:
                    raise HTTPException(422, "exam_date must be YYYY-MM-DD or null")
            set_setting(c, "exam_date", v)
            c.execute("DELETE FROM study_plan WHERE plan_date=?", (today().isoformat(),))  # plan depends on days left
        if "readiness_target" in body:
            set_setting(c, "readiness_target", int(body["readiness_target"]))
        if "simple_mode" in body:
            if not isinstance(body["simple_mode"], bool):
                raise HTTPException(422, "simple_mode must be boolean")
            set_setting(c, "simple_mode", body["simple_mode"])
        if "timezone" in body:
            global _TZ_OVERRIDE
            v = body["timezone"]
            if v is not None and not valid_zone(v):
                raise HTTPException(400, "timezone must be a valid IANA zone name (e.g. Asia/Kathmandu) or null")
            v = v.strip() if v else None
            set_setting(c, "timezone", v)
            _TZ_OVERRIDE = v
            c.execute("DELETE FROM study_plan WHERE plan_date=?", (today().isoformat(),))
        return get_settings(c)

    # ---------- syllabus / notes ----------
    @app.get("/api/syllabus")
    def get_syllabus(c=D):
        syl = syllabus()
        prog = {r["task_statement"]: r for r in c.execute("SELECT * FROM notes_progress")}
        qc = {r[0]: r[1] for r in c.execute("SELECT task_statement, COUNT(*) FROM questions GROUP BY task_statement")}
        ts = task_stats(c)
        domains = []
        for d in syl["domains"]:
            tasks = []
            for t in d["tasks"]:
                p = prog.get(t["id"])
                tasks.append({"id": t["id"], "title": t["title"], "status": p["status"] if p else "not_started",
                              "last_reviewed": p["last_reviewed"] if p else None, "question_count": qc.get(t["id"], 0),
                              "accuracy": ts.get(t["id"], {}).get("accuracy"), "has_note": (content / "notes" / f"{t['id']}.md").is_file()})
            domains.append({**{k: v for k, v in d.items() if k != "tasks"}, "tasks": tasks})
        return {"domains": domains, "scenarios": scen_objs([s["id"] for s in syl.get("scenarios", [])])}

    @app.get("/api/notes/{task}")
    def get_note(task: str, level: str = "standard", c=D):
        if level not in ("simple", "standard"):
            raise HTTPException(422, "level must be simple or standard")
        p = content / "notes" / f"{task}.md"
        sp = content / "notes_simple" / f"{task}.md"
        if "/" in task or "\\" in task:
            raise HTTPException(404, "note not found")
        has_simple = sp.is_file()
        use = sp if (level == "simple" and has_simple) else p
        if not use.is_file():
            raise HTTPException(404, "note not found")
        n = parse_note(use)
        r = c.execute("SELECT status FROM notes_progress WHERE task_statement=?", (task,)).fetchone()
        return {**n, "task": task, "status": r["status"] if r else "not_started",
                "level": "simple" if use is sp else "standard", "has_simple": has_simple}

    @app.get("/api/glossary")
    def glossary(q: str | None = None):
        data = read_json(content / "glossary.json")
        terms = [t for t in data if isinstance(t, dict) and "term" in t] if isinstance(data, list) else []
        if q and q.strip():
            n = q.strip().lower()
            terms = [t for t in terms if n in json.dumps(t, ensure_ascii=False).lower()]
        keys = ("term", "kind", "simple", "exam_phrase", "example", "task_statements", "confusable_with")
        return {"terms": [{k: t.get(k, [] if k == "task_statements" else None) for k in keys} for t in terms]}

    @app.put("/api/notes/{task}/status")
    def put_note_status(task: str, body: dict = Body(...), c=D):
        st = body.get("status")
        if st not in NOTE_STATUSES:
            raise HTTPException(422, f"status must be one of {NOTE_STATUSES}")
        c.execute("INSERT INTO notes_progress(task_statement,status,last_reviewed) VALUES(?,?,?) "
                  "ON CONFLICT(task_statement) DO UPDATE SET status=excluded.status,last_reviewed=excluded.last_reviewed", (task, st, now_iso()))
        return {"task": task, "status": st}

    # ---------- questions ----------
    @app.get("/api/questions")
    def list_questions(tag: str | None = None, domain: int | None = None, task: str | None = None, scenario: str | None = None,
                       difficulty: int | None = None, filter: str = "all", limit: int | None = None, shuffle: int = 0, c=D):
        sql, args = "SELECT json FROM questions WHERE 1=1", []
        for col, val in (("domain", domain), ("task_statement", task), ("scenario", scenario), ("difficulty", difficulty)):
            if val is not None:
                sql += f" AND {col}=?"
                args.append(val)
        sql += " ORDER BY id"
        qs = [json.loads(r["json"]) for r in c.execute(sql, args)]
        if tag:
            qs = [q for q in qs if tag in q.get("tags", [])]
        if tag not in (HARD_TAG, MEDIUM_TAG) and filter in ("all", "unseen"):  # keep hard/medium banks fresh for their mocks; your misses there still show
            qs = [q for q in qs if bank_of(q["id"]) == "standard"]
        if filter in ("unseen", "missed", "wrong", "flagged", "weak"):
            latest = {r["question_id"]: r for r in latest_answers(c)}
            if filter == "unseen":
                qs = [q for q in qs if q["id"] not in latest]
            elif filter in ("missed", "wrong"):
                qs = [q for q in qs if q["id"] in latest and not latest[q["id"]]["correct"]]
            elif filter == "flagged":
                qs = [q for q in qs if q["id"] in latest and latest[q["id"]]["flagged"]]
            else:
                wr = {k for k, v in weak_reasons(c).items() if not v.startswith("spaced")}
                qs = [q for q in qs if q["id"] in wr]
        if shuffle:
            random.shuffle(qs)
        total = len(qs)
        if limit:
            qs = qs[:limit]
        return {"total": total, "items": [strip(q) for q in qs]}

    @app.get("/api/questions/{qid}/stripped")
    def stripped(qid: str, c=D):
        return strip(get_q(c, qid))

    @app.post("/api/answers")
    def post_answer(body: dict = Body(...), c=D):
        q = get_q(c, body.get("question_id"))
        sel = body.get("selected") or []
        conf = body.get("confidence")
        if conf is not None and conf not in (1, 2, 3):
            raise HTTPException(422, "confidence must be 1-3 or null")
        ok = logic.is_correct(sel, q["answer_keys"])
        aid = body.get("attempt_id")
        if aid is not None and not c.execute("SELECT 1 FROM attempts WHERE id=?", (aid,)).fetchone():
            raise HTTPException(404, "attempt not found")
        record_answer(c, aid or practice_attempt(c), q["id"], sel, ok, body.get("time_spent_ms"), body.get("flagged"), conf)
        return {"correct": ok, "answer_keys": q["answer_keys"], "explanation": q.get("explanation"),
                "why_others_wrong": q.get("why_others_wrong", {}), "doc_refs": q.get("doc_refs", []), "tags": q.get("tags", []),
                "explanation_simple": q.get("explanation_simple")}

    # ---------- mock ----------
    def mock_row(c, mid):
        r = c.execute("SELECT * FROM mock_exams WHERE id=?", (mid,)).fetchone()
        if not r:
            raise HTTPException(404, "mock not found")
        return r

    def mock_payload(c, r):
        ids = jl(r["question_ids"])
        qs = {x["id"]: json.loads(x["json"]) for x in c.execute(f"SELECT id,json FROM questions WHERE id IN ({','.join('?' * len(ids))})", ids)} if ids else {}
        return {"mock_id": r["id"], "mode": mock_mode(ids), "status": r["status"], "scenarios": scen_objs(jl(r["scenarios"])), "duration_ms": r["duration_ms"],
                "remaining_ms": r["remaining_ms"], "backfilled": r["backfilled"], "started_at": r["started_at"],
                "items": [strip(qs[i]) for i in ids if i in qs], "state": jl(r["state"])}

    def with_scen(rep, r):
        rep["scenarios"] = scen_objs(jl(r["scenarios"]))
        names = {s["id"]: s["name"] for s in rep["scenarios"]}
        for s in rep.get("per_scenario", []):
            s["name"] = names.get(s.get("scenario"), s.get("scenario"))
        dn = {d["id"]: d.get("name") for d in syllabus().get("domains", [])}
        for d in rep.get("per_domain", []):
            d["name"] = dn.get(d.get("domain")) or f"Domain {d.get('domain')}"
        return rep

    @app.get("/api/mock/banks")
    def mock_banks(c=D):
        n = {"standard": 0, "medium": 0, "hard": 0}
        for r in c.execute("SELECT id FROM questions"):
            n[bank_of(r["id"])] += 1
        return n

    @app.post("/api/mock/start")
    def mock_start(body: dict | None = Body(default=None), c=D):
        mode = (body or {}).get("mode") or "standard"
        if mode not in ("standard", "medium", "hard"):
            raise HTTPException(422, "mode must be standard, medium or hard")
        rows = [dict(r) for r in c.execute("SELECT id,domain,scenario,type FROM questions") if bank_of(r["id"]) == mode]
        if not rows:
            raise HTTPException(409, f"no {mode} questions loaded" if mode != "standard" else "no questions loaded")
        seen = {r[0] for r in c.execute("SELECT DISTINCT question_id FROM answers")}
        scn, ids, back = logic.select_mock(rows, seen)
        dur = 7200000
        state = {"answers": {}, "flags": [], "times": {}, "confidence": {}, "current": 0}
        mid = c.execute("INSERT INTO mock_exams(started_at,status,scenarios,question_ids,remaining_ms,duration_ms,state,backfilled) VALUES(?,?,?,?,?,?,?,?)",
                        (now_iso(), "in_progress", json.dumps(scn), json.dumps(ids), dur, dur, json.dumps(state), back)).lastrowid
        return mock_payload(c, mock_row(c, mid))

    @app.get("/api/mocks")
    def mock_list(c=D):
        out = []
        for r in c.execute("SELECT * FROM mock_exams ORDER BY id DESC"):
            rep = jl(r["report"])
            total = len(jl(r["question_ids"]) or [])
            answered = sum(1 for v in ((jl(r["state"]) or {}).get("answers") or {}).values() if v)
            out.append({"id": r["id"], "mode": mock_mode(jl(r["question_ids"]) or []), "started_at": r["started_at"], "finished_at": r["finished_at"], "status": r["status"],
                        "score": rep["scaled"] if rep else None, "raw_pct": rep["raw_pct"] if rep else None,
                        "answered": answered, "total": total})
        return out

    @app.get("/api/mock/{mid}")
    def mock_get(mid: int, c=D):
        return mock_payload(c, mock_row(c, mid))

    @app.put("/api/mock/{mid}/state")
    def mock_state(mid: int, body: dict = Body(...), c=D):
        r = mock_row(c, mid)
        if r["status"] == "finished":
            raise HTTPException(409, "mock finished")
        st = jl(r["state"])
        for k in ("answers", "flags", "times", "confidence", "current"):
            if k in body:
                st[k] = body[k]
        rem = body.get("remaining_ms", r["remaining_ms"])
        c.execute("UPDATE mock_exams SET state=?, remaining_ms=? WHERE id=?", (json.dumps(st), max(0, int(rem)), mid))
        return {"ok": True, "remaining_ms": max(0, int(rem))}

    def set_status(c, mid, frm, to):
        r = mock_row(c, mid)
        if r["status"] == "finished":
            raise HTTPException(409, "mock finished")
        c.execute("UPDATE mock_exams SET status=? WHERE id=?", (to, mid))
        return mock_payload(c, mock_row(c, mid))

    @app.post("/api/mock/{mid}/pause")
    def mock_pause(mid: int, c=D):
        return set_status(c, mid, "in_progress", "paused")

    @app.post("/api/mock/{mid}/resume")
    def mock_resume(mid: int, c=D):
        return set_status(c, mid, "paused", "in_progress")

    @app.post("/api/mock/{mid}/finish")
    def mock_finish(mid: int, body: dict | None = Body(default=None), c=D):
        r = mock_row(c, mid)
        if r["status"] == "finished":
            return with_scen(jl(r["report"]), r)
        st = jl(r["state"])
        body = body or {}
        for k in ("answers", "flags", "times", "confidence"):
            if k in body:
                st[k] = body[k]
        rem = int(body.get("remaining_ms", r["remaining_ms"]))
        ids = jl(r["question_ids"])
        items = [get_q(c, i) for i in ids]
        report = logic.score_mock(items, st, timed_out=rem <= 0)
        report["mock_id"] = mid
        report["scenarios"] = scen_objs(jl(r["scenarios"]))
        fin = now_iso()
        aid = c.execute("INSERT INTO attempts(kind,started_at,finished_at,mock_id) VALUES('mock',?,?,?)", (r["started_at"], fin, mid)).lastrowid
        flags = set(st.get("flags", []))
        for q in items:
            sel = (st.get("answers") or {}).get(q["id"]) or []
            if sel or rem <= 0:
                record_answer(c, aid, q["id"], sel, logic.is_correct(sel, q["answer_keys"]), (st.get("times") or {}).get(q["id"]),
                              q["id"] in flags, (st.get("confidence") or {}).get(q["id"]), fin)
        c.execute("UPDATE mock_exams SET status='finished', finished_at=?, remaining_ms=?, state=?, report=? WHERE id=?",
                  (fin, max(0, rem), json.dumps(st), json.dumps(report), mid))
        return with_scen(report, mock_row(c, mid))

    @app.get("/api/mock/{mid}/report")
    def mock_report(mid: int, c=D):
        r = mock_row(c, mid)
        if r["status"] != "finished":
            raise HTTPException(409, "mock not finished")
        return with_scen(jl(r["report"]), r)

    # ---------- weakspots ----------
    @app.get("/api/weakspots")
    def weakspots(c=D):
        reasons = weak_reasons(c)
        ts = task_stats(c)
        tasks = all_tasks()
        task_rows = [{"task": t, "title": tasks.get(t, {}).get("title"), **s} for t, s in ts.items()]
        task_rows.sort(key=lambda x: (x["accuracy"] if x["accuracy"] is not None else 1))
        weak_tasks = {r["task"] for r in task_rows if r["accuracy"] is not None and r["accuracy"] < 0.7}
        now = now_iso()
        cards = c.execute("SELECT id, task_statement, due_at, lapses, repetitions FROM flashcards").fetchall()
        fc, fr = [], {}
        for r in cards:
            if r["lapses"] and r["lapses"] > 0 and (r["due_at"] is None or r["due_at"] <= now):
                fc.append((0, r)); fr[r["id"]] = "lapsed and due"
            elif r["task_statement"] in weak_tasks:
                fc.append((1, r)); fr[r["id"]] = f"task {r['task_statement']} is weak"
        fc.sort(key=lambda x: (x[0], -(x[1]["lapses"] or 0)))
        reasons_all = {**reasons, **fr}
        qitems = []
        for qid, why in reasons.items():
            row = c.execute("SELECT json FROM questions WHERE id=?", (qid,)).fetchone()
            if row:
                q = json.loads(row["json"])
                qitems.append({"id": qid, "task_statement": q.get("task_statement"), "stem": q.get("stem"), "reason": why,
                               "scenario": q.get("scenario"), "difficulty": q.get("difficulty")})
        fitems = []
        for _, r in fc:
            card = json.loads(c.execute("SELECT json FROM flashcards WHERE id=?", (r["id"],)).fetchone()["json"])
            fitems.append({"id": r["id"], "task_statement": r["task_statement"], "front": card.get("front"), "reason": fr[r["id"]]})
        return {"questions": [i["id"] for i in qitems], "flashcards": [r["id"] for _, r in fc], "reasons": reasons_all,
                "tasks": task_rows, "question_items": qitems, "flashcard_items": fitems}

    # ---------- flashcards ----------
    @app.get("/api/flashcards")
    def flashcards(due: int = 0, task: str | None = None, limit: int | None = None, c=D):
        rows = c.execute("SELECT * FROM flashcards" + (" WHERE task_statement=?" if task else "") + " ORDER BY id", [task] if task else []).fetchall()
        now = now_iso()
        is_new = lambda r: r["last_reviewed"] is None
        is_due = lambda r: not is_new(r) and r["due_at"] is not None and r["due_at"] <= now
        counts = {"new": sum(map(is_new, rows)), "due": sum(map(is_due, rows))}
        sel = [r for r in rows if is_new(r) or is_due(r)] if due else rows
        sel.sort(key=lambda r: (is_new(r), r["due_at"] or ""))  # due first, then new
        if limit:
            sel = sel[:limit]
        items = [{**json.loads(r["json"]), "ease": r["ease"], "interval_days": r["interval_days"], "repetitions": r["repetitions"],
                  "due_at": r["due_at"], "lapses": r["lapses"], "last_reviewed": r["last_reviewed"], "is_new": is_new(r)} for r in sel]
        return {"total": len(rows), "counts": counts, **counts, "items": items}

    @app.post("/api/flashcards/{fid}/review")
    def fc_review(fid: str, body: dict = Body(...), c=D):
        r = c.execute("SELECT * FROM flashcards WHERE id=?", (fid,)).fetchone()
        if not r:
            raise HTTPException(404, "card not found")
        g = body.get("grade")
        if not isinstance(g, int) or not 0 <= g <= 5:
            raise HTTPException(422, "grade must be int 0..5")
        ease, iv, reps, lapses = logic.sm2(r["ease"], r["interval_days"], r["repetitions"], r["lapses"], g)
        due = day_start_iso(today() + timedelta(days=iv)) if iv >= 1 else now_iso()  # due at local midnight
        c.execute("UPDATE flashcards SET ease=?,interval_days=?,repetitions=?,lapses=?,due_at=?,last_reviewed=? WHERE id=?",
                  (ease, iv, reps, lapses, due, now_iso(), fid))
        return {"id": fid, "ease": ease, "interval_days": iv, "repetitions": reps, "lapses": lapses, "due_at": due}

    # ---------- labs / cheatsheet ----------
    @app.get("/api/labs")
    def labs(c=D):
        data = read_json(content / "labs" / "labs.json") or []
        done = {r["step_id"]: bool(r["done"]) for r in c.execute("SELECT * FROM lab_progress")}
        for lab in data:
            for s in lab.get("steps", []):
                s["done"] = done.get(s["id"], False)
            lab["done_count"] = sum(s["done"] for s in lab.get("steps", []))
        return data

    @app.put("/api/labs/{lab}/steps/{step}")
    def lab_step(lab: str, step: str, body: dict = Body(...), c=D):
        c.execute("INSERT INTO lab_progress(step_id,lab_id,done,updated_at) VALUES(?,?,?,?) "
                  "ON CONFLICT(step_id) DO UPDATE SET done=excluded.done,updated_at=excluded.updated_at,lab_id=excluded.lab_id",
                  (step, lab, int(bool(body.get("done"))), now_iso()))
        return {"lab": lab, "step": step, "done": bool(body.get("done"))}

    @app.get("/api/cheatsheet")
    def cheatsheet():
        d = content / "cheatsheet"
        order = ["summary", "decision-heuristics", "fix-ladders", "guide-vs-docs"]
        files = sorted(d.glob("*.md"), key=lambda p: (order.index(p.stem) if p.stem in order else 99, p.stem)) if d.is_dir() else []
        secs = []
        for p in files:
            md = p.read_text(encoding="utf-8")
            title = next((ln[2:].strip() for ln in md.splitlines() if ln.startswith("# ")), p.stem.replace("-", " ").title())
            secs.append({"id": p.stem, "title": title, "markdown": md})
        sheet = read_json(d / "sheet.json") if d.is_dir() else None
        return {"sheet": sheet, "sections": secs}

    @app.get("/api/guide.pdf")
    def guide():
        p = content / "exam-guide.pdf"
        if not p.is_file():
            return JSONResponse({"detail": "guide_missing", "hint": "Download the official exam guide from the Anthropic Partner Academy and save it as content/exam-guide.pdf"}, status_code=404)
        return FileResponse(p, media_type="application/pdf")

    # ---------- dashboard / plan ----------
    def days_left(c):
        ed = setting(c, "exam_date")
        return ed, ((date.fromisoformat(ed) - today()).days if ed else None)

    @app.get("/api/dashboard")
    def dashboard(c=D):
        syl = syllabus()
        ds, ts = domain_stats(c), task_stats(c)
        ed, dl = days_left(c)
        tasks = all_tasks()
        target = setting(c, "readiness_target", 75)
        domains = [{"domain": d["id"], "name": d["name"], "weight": d["weight"], "accuracy": ds.get(d["id"], {}).get("accuracy"),
                    "answered": ds.get(d["id"], {}).get("answered", 0), "target_share": d["weight"]} for d in syl["domains"]]
        def key(t):
            s = ts.get(t, {})
            return (s.get("accuracy") if s.get("accuracy") is not None else 0.5, -tasks[t]["weight"])
        weakest = [{"task": t, "title": tasks[t]["title"], "accuracy": ts.get(t, {}).get("accuracy"),
                    "answered": ts.get(t, {}).get("answered", 0)} for t in sorted(tasks, key=key)[:5]]
        days = {local_date(r[0]) for r in c.execute("SELECT DISTINCT answered_at FROM answers")}
        d, streak = today(), 0
        if d not in days:
            d -= timedelta(days=1)
        while d in days:
            streak += 1
            d -= timedelta(days=1)
        done_today = c.execute("SELECT COUNT(*) FROM answers WHERE answered_at>=?", (day_start_iso(today()),)).fetchone()[0]
        pl = get_plan(c)
        hist = [{"id": r["id"], "date": local_date(r["finished_at"] or r["started_at"]).isoformat(), "raw_pct": jl(r["report"])["raw_pct"]}
                for r in c.execute("SELECT * FROM mock_exams WHERE status='finished' ORDER BY id")]
        return {"days_to_exam": dl, "exam_date": ed, "readiness": logic.readiness(syl["domains"], ds, target), "domains": domains,
                "weakest_tasks": weakest, "streak_days": streak,
                "today": {"questions_done": done_today, "plan_items": {"done": sum(i["done"] for i in pl["items"]), "total": len(pl["items"])}},
                "mock_history": hist}

    def gen_plan(c):
        ed, dl = days_left(c)
        ts, tasks = task_stats(c), all_tasks()
        solid = {r["task_statement"] for r in c.execute("SELECT * FROM notes_progress WHERE status='solid'")}
        weak = []
        for t, info in tasks.items():
            s = ts.get(t, {})
            acc = s.get("accuracy") if s.get("answered", 0) >= 3 else None
            weak.append({"task": t, "title": info["title"], "accuracy": acc, "answered": s.get("answered", 0), "weight": info["weight"]})
        weak.sort(key=lambda w: ((w["accuracy"] if w["accuracy"] is not None else 0.45) - w["weight"] / 400, w["task"]))
        now = now_iso()
        due = c.execute("SELECT COUNT(*) FROM flashcards WHERE last_reviewed IS NOT NULL AND due_at<=?", (now,)).fetchone()[0]
        first = c.execute("SELECT MIN(plan_date) FROM study_plan").fetchone()[0]
        day_index = (today() - date.fromisoformat(first)).days if first else 0
        items = logic.build_plan(dl, weak, due, False, day_index, solid)
        c.execute("INSERT INTO study_plan(plan_date,items,generated_at,done) VALUES(?,?,?,?) ON CONFLICT(plan_date) DO UPDATE SET items=excluded.items,generated_at=excluded.generated_at,done=excluded.done",
                  (today().isoformat(), json.dumps(items), now, "{}"))

    def get_plan(c):
        r = c.execute("SELECT * FROM study_plan WHERE plan_date=?", (today().isoformat(),)).fetchone()
        if not r:
            gen_plan(c)
            r = c.execute("SELECT * FROM study_plan WHERE plan_date=?", (today().isoformat(),)).fetchone()
        done = jl(r["done"]) or {}
        items = [{**i, "done": bool(done.get(i["id"]))} for i in jl(r["items"])]
        return {"id": r["id"], "plan_date": r["plan_date"], "days_to_exam": days_left(c)[1], "generated_at": r["generated_at"], "items": items}

    @app.get("/api/plan")
    def plan(c=D):
        return get_plan(c)

    @app.post("/api/plan/regenerate")
    def plan_regen(c=D):
        gen_plan(c)
        return get_plan(c)

    @app.put("/api/plan/items/{item_id}")
    def plan_item(item_id: str, body: dict = Body(...), c=D):
        p = get_plan(c)
        if item_id not in {i["id"] for i in p["items"]}:
            raise HTTPException(404, "item not found")
        r = c.execute("SELECT done FROM study_plan WHERE id=?", (p["id"],)).fetchone()
        done = jl(r["done"]) or {}
        done[item_id] = bool(body.get("done"))
        c.execute("UPDATE study_plan SET done=? WHERE id=?", (json.dumps(done), p["id"]))
        return get_plan(c)

    # ---------- export / import ----------
    @app.get("/api/export")
    def export(c=D):
        out = {"schema_version": SCHEMA_VERSION, "exported_at": now_iso()}
        for t in USER_TABLES:
            out[t] = [dict(r) for r in c.execute(f"SELECT * FROM {t}")]
        out["flashcards"] = [dict(r) for r in c.execute(
            "SELECT id,ease,interval_days,repetitions,due_at,lapses,last_reviewed FROM flashcards WHERE last_reviewed IS NOT NULL OR lapses>0")]
        return out

    @app.post("/api/import")
    def import_(data: dict = Body(...), c=D):
        if data.get("schema_version") != SCHEMA_VERSION:
            raise HTTPException(400, f"unsupported schema_version (expected {SCHEMA_VERSION})")
        tables = USER_TABLES + ["flashcards"]
        cols = {}
        for t in tables:
            rows = data.get(t, [])
            if not isinstance(rows, list) or not all(isinstance(x, dict) for x in rows):
                raise HTTPException(400, f"{t} must be a list of objects")
            known = {r[1] for r in c.execute(f"PRAGMA table_info({t})")}
            for x in rows:
                if not set(x) <= known:
                    raise HTTPException(400, f"{t}: unknown columns {sorted(set(x) - known)}")
            cols[t] = rows
        for t in USER_TABLES:
            c.execute(f"DELETE FROM {t}")
            for x in cols[t]:
                k = list(x)
                c.execute(f"INSERT INTO {t}({','.join(k)}) VALUES({','.join('?' * len(k))})", [x[i] for i in k])
        c.execute("UPDATE flashcards SET ease=2.5,interval_days=0,repetitions=0,due_at=NULL,lapses=0,last_reviewed=NULL")
        for x in cols["flashcards"]:
            sets = [k for k in x if k != "id"]
            if sets:
                c.execute(f"UPDATE flashcards SET {','.join(k + '=?' for k in sets)} WHERE id=?", [x[k] for k in sets] + [x["id"]])
        c.commit()
        refresh_tz()
        return {"ok": True, "counts": {t: len(cols[t]) for t in tables}}

    # ---------- static SPA ----------
    sd = Path(static_dir)

    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        if path.startswith("api/"):
            raise HTTPException(404, "not found")
        if not sd.is_dir():
            return JSONResponse({"detail": "frontend not built", "api": "/api/health"}, status_code=404)
        f = (sd / path).resolve()
        if path and f.is_file() and sd.resolve() in f.parents:
            return FileResponse(f)
        return FileResponse(sd / "index.html")

    return app
