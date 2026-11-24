"""Idempotent content loader. Upserts questions/flashcards by id; never deletes user data.
Tolerates missing/empty dirs and malformed files (logged + skipped)."""
import json
import logging
import re
from pathlib import Path

import yaml

from .db import connect

log = logging.getLogger("ccarf.loader")
REQUIRED_Q = ("id", "stem", "options", "answer_keys", "domain")


def read_json(p: Path):
    try:
        return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:  # file may be mid-write
        log.warning("skip %s: %s", p, e)
        return None


def valid_question(q) -> bool:
    if not isinstance(q, dict) or any(k not in q for k in REQUIRED_Q):
        return False
    keys = {o.get("key") for o in q["options"] if isinstance(o, dict)}
    return bool(q["answer_keys"]) and set(q["answer_keys"]) <= keys


def load_content(content_dir: str, db_path: str) -> dict:
    root = Path(content_dir)
    c = connect(db_path)
    counts = {"questions": 0, "skipped_questions": 0, "flashcards": 0}
    simple = {}
    sdir = root / "explanations_simple"
    if sdir.is_dir():
        for f in sorted(sdir.glob("*.json")):
            d = read_json(f)
            if not isinstance(d, dict):
                if d is not None:
                    log.warning("skip %s: not a JSON object", f)
                continue
            simple.update({k: v for k, v in d.items() if isinstance(k, str) and isinstance(v, str) and v.strip()})
    qdir = root / "questions"
    if qdir.is_dir():
        for f in sorted(qdir.rglob("*.json")):
            data = read_json(f)
            if not isinstance(data, list):
                continue
            for q in data:
                if not valid_question(q):
                    counts["skipped_questions"] += 1
                    log.warning("invalid question in %s: %s", f.name, q.get("id") if isinstance(q, dict) else q)
                    continue
                if q["id"] in simple:
                    q["explanation_simple"] = simple[q["id"]]
                q.setdefault("select_count", len(q["answer_keys"]))
                q.setdefault("type", "multi" if len(q["answer_keys"]) > 1 else "single")
                q.setdefault("tags", [])
                q.setdefault("doc_refs", [])
                q.setdefault("why_others_wrong", {})
                c.execute(
                    "INSERT INTO questions(id,json,domain,task_statement,scenario,difficulty,type,source) VALUES(?,?,?,?,?,?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET json=excluded.json,domain=excluded.domain,task_statement=excluded.task_statement,"
                    "scenario=excluded.scenario,difficulty=excluded.difficulty,type=excluded.type,source=excluded.source",
                    (q["id"], json.dumps(q), int(q["domain"]), q.get("task_statement"), q.get("scenario"),
                     q.get("difficulty", 2), q["type"], q.get("source", "original")),
                )
                counts["questions"] += 1
    fdir = root / "flashcards"
    if fdir.is_dir():
        for f in sorted(fdir.glob("*.json")):
            data = read_json(f)
            if not isinstance(data, list):
                continue
            for card in data:
                if not isinstance(card, dict) or "id" not in card or "front" not in card:
                    continue
                # SRS columns are untouched on conflict
                c.execute(
                    "INSERT INTO flashcards(id,json,task_statement) VALUES(?,?,?) "
                    "ON CONFLICT(id) DO UPDATE SET json=excluded.json,task_statement=excluded.task_statement",
                    (card["id"], json.dumps(card), card.get("task_statement")),
                )
                counts["flashcards"] += 1
    c.commit()
    c.close()
    log.info("content loaded: %s", counts)
    return counts


def parse_note(path: Path) -> dict | None:
    try:
        text = path.read_text(encoding="utf-8")
    except Exception:
        return None
    meta, body = {}, text
    m = re.match(r"^---\s*\n(.*?)\n---\s*\n?(.*)$", text, re.S)
    if m:
        try:
            meta = yaml.safe_load(m.group(1)) or {}
        except Exception:
            meta = {}
        body = m.group(2)
    return {"task": str(meta.get("task", path.stem)), "title": meta.get("title", path.stem),
            "domain": meta.get("domain"), "markdown": body}
