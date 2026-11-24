"""SQLite helpers (stdlib sqlite3). One short-lived connection per request."""
import json
import sqlite3
from datetime import datetime, timezone

SCHEMA_VERSION = 1

SCHEMA = """
CREATE TABLE IF NOT EXISTS questions(id TEXT PRIMARY KEY, json TEXT NOT NULL, domain INTEGER, task_statement TEXT, scenario TEXT, difficulty INTEGER, type TEXT, source TEXT);
CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, started_at TEXT, finished_at TEXT, mock_id INTEGER);
CREATE TABLE IF NOT EXISTS answers(id INTEGER PRIMARY KEY AUTOINCREMENT, attempt_id INTEGER, question_id TEXT NOT NULL, selected TEXT, correct INTEGER, time_spent_ms INTEGER, flagged INTEGER DEFAULT 0, confidence INTEGER, answered_at TEXT);
CREATE INDEX IF NOT EXISTS ix_answers_q ON answers(question_id, id);
CREATE TABLE IF NOT EXISTS notes_progress(task_statement TEXT PRIMARY KEY, status TEXT NOT NULL, last_reviewed TEXT);
CREATE TABLE IF NOT EXISTS flashcards(id TEXT PRIMARY KEY, json TEXT NOT NULL, task_statement TEXT, ease REAL DEFAULT 2.5, interval_days INTEGER DEFAULT 0, repetitions INTEGER DEFAULT 0, due_at TEXT, lapses INTEGER DEFAULT 0, last_reviewed TEXT);
CREATE TABLE IF NOT EXISTS mock_exams(id INTEGER PRIMARY KEY AUTOINCREMENT, started_at TEXT, finished_at TEXT, status TEXT, scenarios TEXT, question_ids TEXT, remaining_ms INTEGER, duration_ms INTEGER DEFAULT 7200000, state TEXT, report TEXT, backfilled INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS lab_progress(step_id TEXT PRIMARY KEY, lab_id TEXT, done INTEGER, updated_at TEXT);
CREATE TABLE IF NOT EXISTS study_plan(id INTEGER PRIMARY KEY AUTOINCREMENT, plan_date TEXT UNIQUE, items TEXT, generated_at TEXT, done TEXT);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
"""

# user-data tables (export/import); PKs listed for reference
USER_TABLES = ["attempts", "answers", "notes_progress", "mock_exams", "lab_progress", "study_plan", "settings"]


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def parse_iso(s: str | None) -> datetime | None:
    if not s:
        return None
    return datetime.fromisoformat(s.replace("Z", "+00:00"))


def connect(path: str) -> sqlite3.Connection:
    c = sqlite3.connect(path, timeout=30, check_same_thread=False)  # one connection per request (see app.get_db); FastAPI may run setup/handler/teardown on different threads
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA journal_mode=WAL")
    c.execute("PRAGMA foreign_keys=OFF")
    return c


def init_db(path: str) -> None:
    c = connect(path)
    c.executescript(SCHEMA)
    c.commit()
    c.close()


def jl(s):
    return json.loads(s) if s else None
