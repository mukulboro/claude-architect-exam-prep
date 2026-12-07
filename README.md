# CCAR-F Prep — a self-hosted study platform for the Claude Certified Architect – Foundations exam

An unofficial, open-source practice platform: 485 original scenario-based questions (365 standard + a separate 120-question hard bank), study notes (standard + simple English), flashcards with spaced repetition, a timed mock exam, hands-on labs, a cheat sheet and a weak-spot engine. Single user, no login, runs locally with one command.

> **Not affiliated with or endorsed by Anthropic.** This repo contains **no real or leaked exam content**. All questions are original, written from the public exam guide and official documentation. Please keep it that way (see [CONTRIBUTING.md](CONTRIBUTING.md)). The exam guide itself is not included — see [Optional local content](#optional-local-content).

## Screenshots

| Dashboard | Practice feedback | Mock report |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard-light.png) | ![Practice feedback](docs/screenshots/practice-feedback-light.png) | ![Mock report](docs/screenshots/mock-report-light.png) |

| Phone — mock exam | Phone — practice (dark) | Study notes |
|---|---|---|
| ![Mock exam on a phone](docs/screenshots/mock-exam-phone-light.png) | ![Practice on a phone, dark mode](docs/screenshots/practice-feedback-phone-dark.png) | ![Study note](docs/screenshots/note-light.png) |

Light and dark themes, WCAG-AA contrast (checked by `app/frontend/scripts/contrast.py`), keyboard-first, usable on a phone.


## Quickstart

```bash
git clone <this-repo> && cd <this-repo>
docker compose up --build        # first build takes a few minutes
open http://localhost:8000       # Windows/Linux: just open the URL
# progress is stored in the named volume `ccarf_data` and survives restarts
make check                       # optional: lint the bank + backend tests + smoke test (uses a throwaway server; safe)
```

Set your exam date in **Settings** and the dashboard/study plan adapt to it.

## What you get

| Feature | What it does |
|---|---|
| **Dashboard** | Days to exam, readiness score, accuracy per domain vs. blueprint weight, weakest 5 task statements, streak, today's plan |
| **Syllabus** | All 30 task statements with status (not started / studying / solid), notes, linked practice |
| **Practice** | Filter by domain / task / scenario / difficulty / style / missed / flagged / weak; confidence rating; explanation + why each wrong option is wrong; rule-out mode |
| **Mock exam** | Standard, Hard (separate 120-question bank) and an optional local Medium bank. 60 items, 120-minute timer, 4 of 6 scenarios at random, blueprint-weighted (27/18/20/20/15%), flagging, navigator, no feedback until the end, pause/resume, score report with per-domain % and every miss |
| **Weak-spot engine** | Queues missed / low-confidence questions and due flashcards (spaced repetition) |
| **Flashcards** | ~185 cards, SM-2 scheduling |
| **Simple mode** | Plain-English notes and explanations for non-native readers, while keeping the exact exam terms; tap-to-define glossary (~90 terms incl. exam-stem lingo like "most effective first step") |
| **Labs** | The four official preparation exercises as checkable steps with starter code |
| **Cheat sheet** | Decision heuristics, distractor taxonomy, fix ladders, guide-vs-docs differences |
| **Study plan** | Generated from your exam date and current weaknesses |
| **Backup** | Export / import all progress as JSON |

## How far to trust the content

- Questions are original, written from the official exam guide's 30 task statements and the current official docs. Answer keys follow the **guide's wording**, which sometimes differs from current docs (for example the subagent tool `Task` vs `Agent`); explanations carry the docs caveat.
- Keys were checked by independent AI reviewers that never saw the answers. They are the same model family that wrote the questions, so agreement shows a key is *unambiguous*, not that it matches the real exam.
- **The standard bank is probably easier than the real exam.** The hard bank is closer to the reported style (every option is a real technique and the stem's details decide), and about 19 of its 120 items are known to be debatable. Do not read a high practice score as a guaranteed pass.
- The simulated "scaled score" is `100 + 900 × raw%`, an approximation. The real scaling is unpublished. Aim for 75% or more on timed mocks.
- The research notes, validation reports and generator scripts used to build the bank were removed from the working tree to keep the repo small. They are in git history (`git show efbf3ce:research/SUMMARY.md`).

## Repository layout

```
content/
  questions/D1..D5/<task>.json   original questions (JSON arrays; schema below)
  notes/ notes_simple/           study notes (standard + simple English)
  flashcards/ labs/ cheatsheet/ glossary.json syllabus.json
app/
  backend/                       FastAPI + SQLite (uv, Python 3.12), pytest
  frontend/                      React + Vite + TypeScript
scripts/                         bank.py (lint, stats), smoke tests
docs/                            README screenshots, phone-sized PDF cheat sheet
```

### Question schema

```json
{
  "id": "D1-1.4-03", "source": "original", "scenario": "S1", "domain": 1, "task_statement": "1.4",
  "type": "single", "select_count": 1,
  "stem": "...", "options": [{"key": "A", "text": "..."}],
  "answer_keys": ["B"], "explanation": "...", "explanation_simple": "(optional)",
  "why_others_wrong": {"A": "...", "C": "...", "D": "..."},
  "difficulty": 2, "doc_refs": ["https://..."], "tags": ["heuristic:programmatic-over-prompt", "style:tie-breaker"]
}
```
Multi-response items use `type: "multi"`, 5 options, `select_count` 2 or 3, and the stem says "Select TWO/THREE".

## Adding questions

Put them in `content/questions/D<domain>/<task>.json`, then `uv run python scripts/bank.py lint --min-per-task 6` and `stats`. Read [CONTRIBUTING.md](CONTRIBUTING.md) first — **no real/leaked exam content, ever**. The app reloads content on start (idempotent; your progress is never deleted); or `POST /api/admin/reload`.

## Optional local content

Things deliberately **not** in this repo:

- The official **exam guide PDF** — download it from the Anthropic Partner Academy and save it as `content/exam-guide.pdf` to enable the embedded viewer in the Syllabus page.
- The guide's **12 official sample questions** — optional; if you create `content/questions/official.json` in the same schema (`"source": "official_sample"`), the app loads them.

- A **medium** mock bank: put your own questions in `content/questions/medium/*.json` (ids start with `M-`, tag `bank:medium`, same schema). That folder is gitignored; the Medium mock option appears only when it has questions.

The app works fully without all three.

## Development

```bash
make check                                 # bank lint + backend tests + smoke (throwaway server)
make test | make smoke | make lint-bank    # individually
cd app/backend && uv run pytest            # backend only
cd app/frontend && npm install && npm run dev   # UI with hot reload (proxies /api to :8000)
cd app/backend && uv run uvicorn ccarf.main:app --reload --port 8000
```
> `scripts/smoke.sh` writes test data. It refuses to run against an instance that already has study data; use `make smoke` (or a fresh container, as CI does), never your real app.

Commit style: `type(scope): message` with `feat | fix | hotfix | chore | exp`.

## Disclaimer & license

Unofficial study material; no guarantee of passing. "Claude" and "Anthropic" are trademarks of Anthropic. Everything in this repository is released under the MIT license ([LICENSE](LICENSE)). The study notes paraphrase the public exam guide's objectives and reference its sample questions in summary only; the guide itself is not included.
