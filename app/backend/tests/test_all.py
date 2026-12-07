import json
import random
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from ccarf import logic
from ccarf.app import create_app
from ccarf.db import connect


def mkq(i, domain, scenario, multi=False):
    opts = [{"key": k, "text": f"opt {k}"} for k in "ABCDE"]
    return {"id": f"T-{i}", "source": "original", "scenario": scenario, "domain": domain, "task_statement": f"{domain}.1",
            "type": "multi" if multi else "single", "select_count": 2 if multi else 1, "stem": f"stem {i}", "options": opts,
            "answer_keys": ["A", "B"] if multi else ["A"], "explanation": "because", "why_others_wrong": {"C": "no"},
            "difficulty": 2, "doc_refs": ["x"], "tags": ["style:tie-breaker"] if i % 2 else []}


def bank(per_domain=40):
    qs, i = [], 0
    for d in range(1, 6):
        for n in range(per_domain):
            i += 1
            qs.append(mkq(i, d, f"S{n % 6 + 1}", multi=(n % 7 == 0)))
    return qs


@pytest.fixture
def env(tmp_path):
    content = tmp_path / "content"
    (content / "questions" / "D1").mkdir(parents=True)
    (content / "questions" / "D1" / "a.json").write_text(json.dumps(bank()))
    (content / "questions" / "bad.json").write_text("[{ not json")  # mid-write file tolerated
    (content / "flashcards").mkdir()
    (content / "flashcards" / "f.json").write_text(json.dumps([{"id": "F1", "task_statement": "1.1", "front": "q", "back": "a", "tags": []}]))
    (content / "syllabus.json").write_text(json.dumps({"domains": [{"id": d, "name": f"D{d}", "weight": w, "tasks": [{"id": f"{d}.1", "title": "t"}]}
                                                                     for d, w in zip(range(1, 6), (27, 18, 20, 20, 15))], "scenarios": []}))
    return tmp_path / "data", content


def client(env):
    data, content = env
    return TestClient(create_app(str(data), str(content), str(data / "nostatic")))


# ---- SM-2 ----
def test_sm2_progression_and_lapse():
    e, i, r, l = logic.sm2(2.5, 0, 0, 0, 5)
    assert (i, r) == (1, 1) and e > 2.5
    e, i, r, l = logic.sm2(e, i, r, l, 4)
    assert (i, r) == (6, 2) and e == pytest.approx(2.6, abs=0.001)
    e, i, r, l = logic.sm2(e, i, r, l, 4)
    assert i == round(6 * 2.6) and r == 3
    e2, i2, r2, l2 = logic.sm2(e, i, r, l, 1)
    assert (i2, r2, l2) == (1, 0, 1)
    for _ in range(30):
        e, *_ = logic.sm2(e, 1, 0, 0, 0)
    assert e == 1.3


# ---- mock selection ----
def test_mock_quota_and_scenarios():
    qs = bank()
    scn, ids, back = logic.select_mock(qs, set(), random.Random(1))
    assert len(scn) == 4 and len(ids) == 60 and len(set(ids)) == 60 and back == 0
    by = {q["id"]: q for q in qs}
    counts = {d: sum(by[i]["domain"] == d for i in ids) for d in range(1, 6)}
    assert counts == logic.QUOTA
    assert all(by[i]["scenario"] in scn for i in ids)
    order = [scn.index(by[i]["scenario"]) for i in ids]
    assert order == sorted(order)  # grouped by scenario
    assert 5 <= sum(by[i]["type"] == "multi" for i in ids) <= 15


def test_mock_prefers_unseen_and_backfills():
    qs = bank()
    seen = {q["id"] for q in qs[:100]}
    _, ids, _ = logic.select_mock(qs, seen, random.Random(2), scenario_ids=["S1", "S2", "S3", "S4"])
    assert sum(i in seen for i in ids) < 30
    sparse = [q for q in qs if q["domain"] != 5 or q["scenario"] == "S6"][:]
    sparse = [q for q in sparse if q["domain"] != 5] + [q for q in qs if q["domain"] == 5][:3]
    _, ids2, back = logic.select_mock(sparse, set(), random.Random(3), scenario_ids=["S1", "S2", "S3", "S4"])
    assert len(ids2) == 51 + 3  # D5 only has 3 questions available: short, not crashing
    # short pool inside chosen scenarios -> backfill
    few = [q for q in qs if not (q["domain"] == 1 and q["scenario"] in ("S1", "S2", "S3", "S4"))]
    _, ids3, back3 = logic.select_mock(few, set(), random.Random(4), scenario_ids=["S1", "S2", "S3", "S4"])
    assert back3 == 12 and len(ids3) == 56  # only 12 D1 questions exist outside chosen scenarios


# ---- scoring ----
def test_scoring_multi_exact_and_scaling():
    items = [mkq(1, 1, "S1"), mkq(2, 1, "S1", multi=True), mkq(3, 2, "S2")]
    st = {"answers": {"T-1": ["A"], "T-2": ["A"], "T-3": ["B"]}, "flags": ["T-3"], "times": {"T-1": 1000, "T-3": 5000}}
    r = logic.score_mock(items, st)
    assert r["raw_correct"] == 1 and r["total"] == 3  # partial multi is wrong
    st["answers"]["T-2"] = ["B", "A"]
    r = logic.score_mock(items, st)
    assert r["raw_correct"] == 2 and r["scaled"] == 100 + round(900 * 2 / 3) and r["pass"] is False
    assert r["flagged_count"] == 1 and r["slowest"][0]["question_id"] == "T-3" and len(r["misses"]) == 1
    assert logic.scaled(1.0) == 1000 and logic.scaled(0.0) == 100
    assert logic.score_mock(items, {})["raw_correct"] == 0  # unanswered wrong


def test_readiness_thin_domains():
    doms = [{"id": 1, "weight": 50}, {"id": 2, "weight": 50}]
    r = logic.readiness(doms, {1: {"answered": 10, "accuracy": 1.0}, 2: {"answered": 2, "accuracy": 1.0}})
    assert r["score"] == 75 and r["target"] == 75


# ---- loader / API ----
def test_loader_idempotent_and_preserves_user_data(env):
    c = client(env)
    assert c.get("/api/health").json() == {"ok": True, "questions": 200, "flashcards": 1, "guide_pdf": False}
    c.post("/api/answers", json={"question_id": "T-1", "selected": ["A"], "confidence": 3})
    c.post("/api/flashcards/F1/review", json={"grade": 5})
    assert c.post("/api/admin/reload").json()["questions"] == 200
    assert c.get("/api/health").json()["questions"] == 200
    # new app instance on same data dir (restart) + missing content dir
    c2 = client(env)
    assert c2.get("/api/health").json()["questions"] == 200
    assert c2.get("/api/flashcards").json()["items"][0]["repetitions"] == 1
    assert len(c2.get("/api/export").json()["answers"]) == 1
    empty = TestClient(create_app(str(env[0].parent / "d2"), str(env[0].parent / "nope"), "x"))
    assert empty.get("/api/health").json()["questions"] == 0


def test_answers_never_leak_and_flow(env):
    c = client(env)
    items = c.get("/api/questions?limit=5").json()["items"]
    assert all(not ({"answer_keys", "explanation", "why_others_wrong"} & set(q)) for q in items)
    r = c.post("/api/answers", json={"question_id": "T-2", "selected": ["B"], "flagged": True, "confidence": 1}).json()
    assert r["correct"] is False and r["answer_keys"] == ["A"]
    assert c.get("/api/questions?filter=missed").json()["total"] == 1
    assert c.get("/api/questions?filter=flagged").json()["total"] == 1
    assert c.get("/api/questions?filter=weak").json()["total"] == 1
    assert c.get("/api/questions?filter=unseen").json()["total"] == 199
    assert c.get("/api/questions?tag=style:tie-breaker").json()["total"] == 100
    assert c.get("/api/weakspots").json()["questions"] == ["T-2"]


def test_mock_lifecycle_and_export_import_roundtrip(env):
    c = client(env)
    m = c.post("/api/mock/start", json={}).json()
    mid = m["mock_id"]
    assert len(m["items"]) == 60 and all("answer_keys" not in q for q in m["items"])
    qid = m["items"][0]["id"]
    c.put(f"/api/mock/{mid}/state", json={"answers": {qid: ["A"]}, "flags": [qid], "times": {qid: 900}, "confidence": {qid: 2}, "current": 3, "remaining_ms": 5000})
    assert c.post(f"/api/mock/{mid}/pause").json()["status"] == "paused"
    got = c.post(f"/api/mock/{mid}/resume").json()
    assert got["remaining_ms"] == 5000 and got["state"]["current"] == 3
    rep = c.post(f"/api/mock/{mid}/finish").json()
    assert rep["total"] == 60 and rep["flagged_count"] == 1
    assert c.get(f"/api/mock/{mid}/report").json()["scaled"] == rep["scaled"]
    assert c.put(f"/api/mock/{mid}/state", json={}).status_code == 409
    assert c.get("/api/mocks").json()[0]["score"] == rep["scaled"]
    c.put("/api/settings", json={"exam_date": "2031-01-01"})
    c.post("/api/flashcards/F1/review", json={"grade": 4})
    c.put("/api/labs/l1/steps/s1", json={"done": True})
    c.get("/api/plan")
    a = c.get("/api/export").json()
    # import into a fresh instance, export again, compare
    other = TestClient(create_app(str(env[0].parent / "d3"), str(env[1]), "x"))
    assert other.post("/api/import", json=a).json()["ok"]
    b = other.get("/api/export").json()
    for d in (a, b):
        d.pop("exported_at")
    assert a == b
    assert other.get("/api/flashcards").json()["items"][0]["repetitions"] == 1
    assert c.post("/api/import", json={"schema_version": 99}).status_code == 400
    assert c.post("/api/import", json={"schema_version": 1, "answers": [{"bogus": 1}]}).status_code == 400
    assert len(c.get("/api/export").json()["answers"]) == 1  # failed import changed nothing


# ---- Contract v2 ----
def v2_env(env):
    data, content = env
    (content / "notes").mkdir(exist_ok=True)
    (content / "notes_simple").mkdir(exist_ok=True)
    (content / "notes" / "1.1.md").write_text("---\ntask: '1.1'\ntitle: T\ndomain: 1\n---\nstandard body")
    (content / "notes" / "1.2.md").write_text("---\ntask: '1.2'\ntitle: T2\ndomain: 1\n---\nstd2")
    (content / "notes_simple" / "1.1.md").write_text("---\ntask: '1.1'\ntitle: T\nlevel: simple\n---\nsimple body")
    (content / "glossary.json").write_text(json.dumps([{"term": "Blocking", "kind": "stem-lingo", "simple": "wait", "exam_phrase": "e",
                                                         "example": "x", "task_statements": ["1.1"], "confusable_with": "y"},
                                                        {"term": "Hook", "kind": "x", "simple": "s", "exam_phrase": "e", "example": "x",
                                                         "task_statements": [], "confusable_with": ""}]))
    syl = json.loads((content / "syllabus.json").read_text())
    syl["scenarios"] = [{"id": f"S{i}", "name": f"Scn {i}"} for i in range(1, 7)]
    (content / "syllabus.json").write_text(json.dumps(syl))
    qs = bank()
    qs[0]["explanation_simple"] = "easy words"
    (content / "questions" / "D1" / "a.json").write_text(json.dumps(qs))
    return client(env)


def test_v2_notes_glossary_settings(env):
    c = v2_env(env)
    n = c.get("/api/notes/1.1?level=simple").json()
    assert n["level"] == "simple" and n["has_simple"] and "simple body" in n["markdown"]
    n = c.get("/api/notes/1.1").json()
    assert n["level"] == "standard" and n["has_simple"]
    n = c.get("/api/notes/1.2?level=simple").json()
    assert n["level"] == "standard" and not n["has_simple"] and "std2" in n["markdown"]
    assert len(c.get("/api/glossary").json()["terms"]) == 2
    t = c.get("/api/glossary?q=block").json()["terms"]
    assert [x["term"] for x in t] == ["Blocking"] and set(t[0]) == {"term", "kind", "simple", "exam_phrase", "example", "task_statements", "confusable_with"}
    assert c.get("/api/settings").json()["simple_mode"] is False
    assert c.put("/api/settings", json={"simple_mode": True}).json()["simple_mode"] is True
    assert c.get("/api/settings").json()["simple_mode"] is True


def test_v2_missing_simple_layer(env):
    c = client(env)
    assert c.get("/api/glossary").json() == {"terms": []}


def test_v2_questions_answers_style(env):
    c = v2_env(env)
    items = c.get("/api/questions?limit=500").json()["items"]
    assert all("explanation_simple" not in q and isinstance(q["style"], list) for q in items)
    assert any(q["style"] == ["tie-breaker"] for q in items)
    a = c.post("/api/answers", json={"question_id": "T-1", "selected": ["B"], "confidence": 1}).json()
    assert a["explanation_simple"] == "easy words"
    assert c.post("/api/answers", json={"question_id": "T-2", "selected": ["A"]}).json()["explanation_simple"] is None
    ws = c.get("/api/weakspots").json()
    assert ws["questions"] == ["T-1"]
    qi = ws["question_items"][0]
    assert set(qi) == {"id", "task_statement", "stem", "reason", "scenario", "difficulty"} and "answer_keys" not in qi
    assert isinstance(ws["flashcard_items"], list)


def test_v2_mock_shapes_and_scale(env):
    c = v2_env(env)
    m = c.post("/api/mock/start", json={}).json()
    assert len(m["scenarios"]) == 4 and all(set(s) == {"id", "name"} and s["name"].startswith("Scn") for s in m["scenarios"])
    mid = m["mock_id"]
    g = c.get(f"/api/mock/{mid}").json()
    assert g["scenarios"] == m["scenarios"] and set(g["state"]) == {"answers", "flags", "times", "confidence", "current"}
    qid = m["items"][0]["id"]
    c.put(f"/api/mock/{mid}/state", json={"answers": {qid: ["A"]}, "remaining_ms": 5000})
    lst = c.get("/api/mocks").json()
    assert lst[0]["answered"] == 1 and lst[0]["total"] == 60 and lst[0]["score"] is None and lst[0]["finished_at"] is None
    rep = c.post(f"/api/mock/{mid}/finish", json={}).json()
    assert 0 <= rep["raw_pct"] <= 1 and all(0 <= d["pct"] <= 1 for d in rep["per_domain"] + rep["per_scenario"])
    assert rep["scenarios"] == m["scenarios"]
    assert rep["per_domain"] and all(d["name"] == f"D{d['domain']}" for d in rep["per_domain"])
    assert all(d["name"] for d in c.get(f"/api/mock/{mid}/report").json()["per_domain"])
    assert c.get(f"/api/mock/{mid}/report").json()["scenarios"] == m["scenarios"]
    assert c.get("/api/mocks").json()[0]["raw_pct"] == rep["raw_pct"]
    d = c.get("/api/dashboard").json()
    assert isinstance(d["readiness"]["score"], int) and 0 <= d["readiness"]["score"] <= 100
    assert all(h["raw_pct"] <= 1 for h in d["mock_history"])
    assert all(x["accuracy"] is None or x["accuracy"] <= 1 for x in d["domains"])
    assert all(isinstance(s, dict) for s in c.get("/api/syllabus").json()["scenarios"])


def test_overlapping_requests_do_not_500(env):
    """Regression: the SPA fires parallel requests; sqlite connections are created per request but FastAPI may run
    setup/handler/teardown on different threads, which used to raise ProgrammingError (HTTP 500)."""
    from concurrent.futures import ThreadPoolExecutor
    c = client(env)
    urls = ["/api/syllabus", "/api/settings", "/api/dashboard", "/api/notes/1.1", "/api/weakspots",
            "/api/flashcards?due=1", "/api/questions?limit=5", "/api/health"] * 6
    with ThreadPoolExecutor(max_workers=12) as ex:
        codes = list(ex.map(lambda u: c.get(u).status_code, urls))
    assert all(code in (200, 404) for code in codes), codes


# ---- simple explanations merge / missing Anthropic material ----
def test_explanations_simple_merge(env):
    data, content = env
    qs = bank()
    qs[1]["explanation_simple"] = "from question file"
    (content / "questions" / "D1" / "a.json").write_text(json.dumps(qs))
    d = content / "explanations_simple"
    d.mkdir()
    (d / "1.1.json").write_text(json.dumps({"T-1": "simple one", "T-2": "side wins", "NOPE": "ghost", "T-3": 5}))
    (d / "half.json").write_text('{"T-4": "tru')
    (d / "list.json").write_text("[1]")
    c = client(env)
    c.post("/api/admin/reload")  # idempotent re-load
    for qid, want in (("T-1", "simple one"), ("T-2", "side wins")):
        r = c.post("/api/answers", json={"question_id": qid, "selected": ["A"]}).json()
        assert r["explanation_simple"] == want
    assert c.post("/api/answers", json={"question_id": "T-3", "selected": ["A"]}).json().get("explanation_simple") is None
    assert c.get("/api/health").json()["questions"] == 200


def test_explanations_simple_in_mock_report(env):
    data, content = env
    d = content / "explanations_simple"
    d.mkdir()
    (d / "x.json").write_text(json.dumps({f"T-{i}": f"s{i}" for i in range(1, 201)}))
    c = client(env)
    m = c.post("/api/mock/start", json={}).json()
    ans = {q["id"]: ["E"] for q in m["items"]}
    c.put(f"/api/mock/{m['mock_id']}/state", json={"answers": ans, "flags": [], "times": {}, "confidence": {}, "current": 0, "remaining_ms": 1})
    c.post(f"/api/mock/{m['mock_id']}/finish")
    rep = c.get(f"/api/mock/{m['mock_id']}/report").json()
    assert "s" in json.dumps(rep) and '"explanation_simple": "s' in json.dumps(rep)


def test_missing_guide_and_official(env):
    c = client(env)  # fixture has no exam-guide.pdf and no official.json
    r = c.get("/api/guide.pdf")
    assert r.status_code == 404
    assert r.json()["detail"] == "guide_missing" and "content/exam-guide.pdf" in r.json()["hint"]
    h = c.get("/api/health").json()
    assert h["guide_pdf"] is False and h["questions"] > 0
    assert c.post("/api/mock/start", json={}).status_code == 200
    assert c.get("/api/dashboard").status_code == 200
    (env[1] / "exam-guide.pdf").write_bytes(b"%PDF-1.4")
    assert c.get("/api/health").json()["guide_pdf"] is True
    assert c.get("/api/guide.pdf").status_code == 200


# ---- timezone ----
@pytest.fixture
def tzclient(env, monkeypatch):
    import ccarf.app as appmod
    monkeypatch.setattr(appmod, "_TZ_OVERRIDE", None)
    monkeypatch.setattr(appmod, "now_utc", lambda: datetime(2026, 1, 10, 18, 30, tzinfo=timezone.utc))  # 00:15 Jan 11 in Kathmandu
    cl = client(env)
    c = connect(str(env[0] / "app.db"))
    aid = c.execute("INSERT INTO attempts(kind,started_at) VALUES('practice','2026-01-10T17:00:00.000Z')").lastrowid
    for at in ("2026-01-10T17:00:00.000Z", "2026-01-10T18:20:00.000Z"):  # local Jan 10 22:45 and Jan 11 00:05 in NPT
        c.execute("INSERT INTO answers(attempt_id,question_id,selected,correct,time_spent_ms,flagged,answered_at) VALUES(?,?,?,1,0,0,?)",
                  (aid, "T-1", '["A"]', at))
    c.commit(); c.close()
    cl.put("/api/settings", json={"exam_date": "2026-01-20"})
    return cl


def test_tz_utc_vs_kathmandu(tzclient, monkeypatch):
    monkeypatch.setenv("TZ", "UTC")
    d = tzclient.get("/api/dashboard").json()
    assert (d["streak_days"], d["today"]["questions_done"], d["days_to_exam"]) == (1, 2, 10)
    monkeypatch.setenv("TZ", "Asia/Kathmandu")
    d = tzclient.get("/api/dashboard").json()
    assert (d["streak_days"], d["today"]["questions_done"], d["days_to_exam"]) == (2, 1, 9)


def test_tz_invalid_env_falls_back(tzclient, monkeypatch):
    import ccarf.app as appmod
    monkeypatch.setenv("TZ", "Not/AZone")
    assert appmod.effective_tz_name() == "UTC"
    assert tzclient.get("/api/dashboard").json()["today"]["questions_done"] == 2


def test_tz_setting_overrides_env(tzclient, monkeypatch):
    monkeypatch.setenv("TZ", "UTC")
    assert tzclient.get("/api/settings").json()["timezone"] is None
    r = tzclient.put("/api/settings", json={"timezone": "Asia/Kathmandu"})
    assert r.status_code == 200 and r.json()["timezone"] == "Asia/Kathmandu"
    assert tzclient.get("/api/dashboard").json()["streak_days"] == 2
    assert tzclient.put("/api/settings", json={"timezone": None}).json()["timezone"] is None
    assert tzclient.get("/api/dashboard").json()["streak_days"] == 1


@pytest.mark.parametrize("bad", ["Mars/Base", "", 5, "../etc/passwd"])
def test_tz_setting_validation(tzclient, bad):
    assert tzclient.put("/api/settings", json={"timezone": bad}).status_code == 400
    assert tzclient.get("/api/settings").json()["timezone"] is None


def test_hard_mock_uses_only_hard_bank_and_standard_excludes_it(env):
    data, content = env
    hard = []
    for q in bank(per_domain=20):
        q = dict(q, id="H-" + q["id"], tags=["bank:hard"])
        hard.append(q)
    (content / "questions" / "hard").mkdir()
    (content / "questions" / "hard" / "h.json").write_text(json.dumps(hard))
    c = client(env)
    std = c.post("/api/mock/start", json={}).json()
    assert std["mode"] == "standard" and not any(q["id"].startswith("H-") for q in std["items"])
    hm = c.post("/api/mock/start", json={"mode": "hard"}).json()
    assert hm["mode"] == "hard" and len(hm["items"]) == 60 and all(q["id"].startswith("H-") for q in hm["items"])
    assert {r["mode"] for r in c.get("/api/mocks").json()} == {"standard", "hard"}
    assert c.get("/api/questions").json()["total"] == 200  # hard bank hidden from plain practice
    assert c.get("/api/questions?tag=bank:hard").json()["total"] == 100


def test_hard_mock_without_hard_bank_is_409(env):
    assert client(env).post("/api/mock/start", json={"mode": "hard"}).status_code == 409


def test_medium_mock_uses_only_medium_bank_and_is_hidden_from_plain_practice(env):
    data, content = env
    med = [dict(q, id="M-" + q["id"], tags=["bank:medium"]) for q in bank(per_domain=20)]
    (content / "questions" / "medium").mkdir()
    (content / "questions" / "medium" / "m.json").write_text(json.dumps(med))
    c = client(env)
    assert c.get("/api/mock/banks").json() == {"standard": 200, "medium": 100, "hard": 0}
    mm = c.post("/api/mock/start", json={"mode": "medium"}).json()
    assert mm["mode"] == "medium" and len(mm["items"]) == 60 and all(q["id"].startswith("M-") for q in mm["items"])
    std = c.post("/api/mock/start", json={}).json()
    assert std["mode"] == "standard" and not any(q["id"].startswith("M-") for q in std["items"])
    assert {r["mode"] for r in c.get("/api/mocks").json()} == {"standard", "medium"}
    assert c.get("/api/questions").json()["total"] == 200
    assert c.get("/api/questions?tag=bank:medium").json()["total"] == 100


def test_medium_mock_without_bank_is_409_and_bad_mode_is_422(env):
    c = client(env)
    assert c.post("/api/mock/start", json={"mode": "medium"}).status_code == 409
    assert c.post("/api/mock/start", json={"mode": "bogus"}).status_code == 422
