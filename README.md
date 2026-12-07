# CCAR-F Prep — a self-hosted study platform for the Claude Certified Architect – Foundations exam

An unofficial, open-source practice platform: ~365 original scenario-based questions, study notes (standard + simple English), flashcards with spaced repetition, a timed mock exam, hands-on labs, a cheat sheet and a weak-spot engine. Single user, no login, runs locally with one command.

> **Not affiliated with or endorsed by Anthropic.** This repo contains **no real or leaked exam content**. All questions are original, written from the public exam guide and official documentation. Please keep it that way (see [CONTRIBUTING.md](CONTRIBUTING.md)). The exam guide itself is not included — see [Optional local content](#optional-local-content).

## Screenshots

| Dashboard | Practice feedback | Mock report |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard-light.png) | ![Practice feedback](docs/screenshots/practice-feedback-light.png) | ![Mock report](docs/screenshots/mock-report-light.png) |

| Phone — mock exam | Phone — practice (dark) | Study notes |
|---|---|---|
| ![Mock exam on a phone](docs/screenshots/mock-exam-phone-light.png) | ![Practice on a phone, dark mode](docs/screenshots/practice-feedback-phone-dark.png) | ![Study note](docs/screenshots/note-light.png) |

Light and dark themes, WCAG-AA contrast (checked by `app/frontend/scripts/contrast.py`), keyboard-first, usable on a phone. Design notes: [docs/design.md](docs/design.md).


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
| **Mock exam** | 60 items, 120-minute timer, 4 of 6 scenarios at random, blueprint-weighted (27/18/20/20/15%), flagging, navigator, no feedback until the end, pause/resume, score report with per-domain % and every miss |
| **Weak-spot engine** | Queues missed / low-confidence questions and due flashcards (spaced repetition) |
| **Flashcards** | ~185 cards, SM-2 scheduling |
| **Simple mode** | Plain-English notes and explanations for non-native readers, while keeping the exact exam terms; tap-to-define glossary (~90 terms incl. exam-stem lingo like "most effective first step") |
| **Labs** | The four official preparation exercises as checkable steps with starter code |
| **Cheat sheet** | Decision heuristics, distractor taxonomy, fix ladders, guide-vs-docs differences |
| **Study plan** | Generated from your exam date and current weaknesses |
| **Backup** | Export / import all progress as JSON |

## How the content was built (and how far to trust it)

1. **Ground truth** = the official exam guide's 30 task statements + current official docs (Agent SDK, Claude Code, Claude API, MCP, Message Batches). Docs were fetched live and a second, independent researcher re-checked the riskiest facts. See `research/docs-map.md` and `research/docs-spotcheck.md`.
2. **The exam is graded against the guide's wording**, which sometimes differs from current docs (e.g. the subagent tool `Task` vs `Agent`, forced `tool_choice` on newest models). Answer keys follow the guide; explanations carry a docs caveat. Rules: `research/exam-key-rules.md`.
3. **Questions** were written per domain by separate agents, then: linted (`scripts/bank.py lint`), option order shuffled by script, key positions rebalanced, **blind-validated** by independent agents that never saw the keys (all keys agreed in blind validation, including a second batch of 70 added after a coverage audit, see `validation/second-batch.md`; the validators also flagged 14 items where a second option was "weaker but defensible" and 3 with invented-flag distractors — see `validation/report.md`), and 96 high-risk items were audited against the verified docs. After balancing, the correct option is the longest in about 27% of single-answer items (25% is chance); `uv run python scripts/bank.py stats` prints the numbers.
4. **Known limitations — read these.**
   - Validation was done by AI models of the same family that wrote the questions. Agreement shows keys are *unambiguous*, not that they match the real exam.
   - **The bank is probably easier than the real exam.** Some candidates report dense items with several plausible options where a stated constraint decides which is best. The bank includes tie-breaker and "fix applied, still failed" items to practise this, but it will not reproduce that difficulty faithfully. **100% blind agreement with the keys means the questions are unambiguous, not that they are hard. Do not read a high practice score (even 80%+) as a guaranteed pass.**
   - The simulated "scaled score" is `100 + 900 × raw%` — an approximation. The real scaling is unpublished. Aim for ≥ 75% on timed mocks as a safety margin.
   - Evidence about the real exam from candidate write-ups is thin (see `research/experiences.md`).

## Repository layout

```
content/
  questions/D1..D5/<task>.json   original questions (JSON arrays; schema below)
  notes/ notes_simple/           study notes (standard + simple English)
  flashcards/ labs/ cheatsheet/ glossary.json syllabus.json
app/
  backend/                       FastAPI + SQLite (uv, Python 3.12), pytest
  frontend/                      React + Vite + TypeScript
research/                        research pack, docs map, heuristics, key rules
scripts/                         bank.py (lint/shuffle/rebalance/stats/strip), smoke.sh, validation compare
.claude/agents/                  the subagent definitions used to build this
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

Put them in `content/questions/D<domain>/<task>.json`, then `uv run python scripts/bank.py lint --min-per-task 6`, `shuffle`, `stats`. Read [CONTRIBUTING.md](CONTRIBUTING.md) first — **no real/leaked exam content, ever**. The app reloads content on start (idempotent; your progress is never deleted); or `POST /api/admin/reload`.

## Optional local content

Two things are deliberately **not** in this repo because they are Anthropic's material:

- The official **exam guide PDF** — download it from the Anthropic Partner Academy and save it as `content/exam-guide.pdf` to enable the embedded viewer in the Syllabus page.
- The guide's **12 official sample questions** — optional; if you create `content/questions/official.json` in the same schema (`"source": "official_sample"`), the app loads them.

The app works fully without both.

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
