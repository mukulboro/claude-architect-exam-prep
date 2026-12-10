# CCAR-F Prep

**A free, self-hosted study platform for the Claude Certified Architect – Foundations exam.** 485 original scenario-based questions plus a 60-question Medium bank from a third-party practice set, a timed mock exam with a separate hard bank, flashcards with spaced repetition, study notes, labs and a cheat sheet. Single user, no login, one command to run.

> ### Passed with 938 / 1000
> The author passed the real exam with a score of **938 out of 1,000** (pass mark 720), using this platform as their **only** practice material.
> [Verify the credential on Credly](https://www.credly.com/badges/87dcfe69-1b51-4d94-8253-d606c4656585/public_url)
>
> That is one person's result, not a guarantee. See [How far to trust the content](#how-far-to-trust-the-content).

> **Not affiliated with or endorsed by Anthropic.** To our knowledge this repo contains **no real or leaked exam content**. Apart from the clearly labelled third-party Medium bank, all questions are original, written from the public exam guide and official documentation. Please keep it that way (see [CONTRIBUTING.md](CONTRIBUTING.md)).

## Quickstart

```bash
git clone https://github.com/mukulboro/claude-architect-exam-prep.git && cd claude-architect-exam-prep
docker compose up --build        # first build takes a few minutes
open http://localhost:8000       # Windows/Linux: just open the URL
```

Your progress is stored in the Docker volume `ccarf_data` and survives restarts. Set your exam date in **Settings** and the dashboard and study plan adapt to it.

## What you get

| Feature | What it does |
|---|---|
| **Practice** | 485 questions. Filter by domain, task, scenario, difficulty, style, missed, flagged or weak. Confidence rating, an explanation, why each wrong option is wrong, and a rule-out mode |
| **Mock exam** | 60 items, 120-minute timer, 4 of 6 scenarios, blueprint-weighted (27/18/20/20/15%), flagging, navigator, no feedback until the end, pause and resume, and a score report with per-domain % and every miss. **Standard**, **Hard** (a separate 120-question bank written in the reported style of the real exam) or **Medium** (60 questions, see below) |
| **Weak-spot engine** | Queues missed and low-confidence questions and due flashcards |
| **Flashcards** | 186 cards with SM-2 spaced repetition |
| **Syllabus** | All 30 task statements with status, notes and linked practice |
| **Simple mode** | Plain-English notes and explanations for non-native readers, keeping the exact exam terms, with a tap-to-define glossary |
| **Labs** | The four official preparation exercises as checkable steps with starter code |
| **Cheat sheet** | Decision rules, fix ladders, traps, guide-vs-docs differences. Also as a phone-sized PDF: [docs/ccarf-phone-cheatsheet.pdf](docs/ccarf-phone-cheatsheet.pdf) |
| **Dashboard and study plan** | Days to exam, readiness, accuracy per domain against blueprint weight, weakest task statements, and a plan built from your exam date and weaknesses |
| **Backup** | Export and import all progress as JSON |

## Screenshots

| Dashboard | Practice feedback | Mock report |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard-light.png) | ![Practice feedback](docs/screenshots/practice-feedback-light.png) | ![Mock report](docs/screenshots/mock-report-light.png) |

| Phone: mock exam | Phone: practice (dark) | Study notes |
|---|---|---|
| ![Mock exam on a phone](docs/screenshots/mock-exam-phone-light.png) | ![Practice on a phone, dark mode](docs/screenshots/practice-feedback-phone-dark.png) | ![Study note](docs/screenshots/note-light.png) |

Light and dark themes, WCAG-AA contrast, keyboard-first, usable on a phone.

## How far to trust the content

- **The Medium bank (`content/questions/medium/`, ids `M-*`) is not original to this repo.** It is 60 questions from a third-party practice set (`ccar-f-mock.pdf`) that the author found useful. Its author is unverified, and its keys and task-statement mapping were not checked by us the way the other banks were. Treat it as extra practice. If you are its author or rights holder and want it removed, open an issue.

- The other questions are original, written from the official exam guide's 30 task statements and the current official docs. Answer keys follow the **guide's wording**, which sometimes differs from current docs (for example the subagent tool `Task` vs `Agent`). Explanations carry the docs caveat.
- Keys were checked by independent AI reviewers that never saw the answers. They are the same model family that wrote the questions, so agreement shows a key is *unambiguous*, not that it matches the real exam.
- **The standard bank is probably easier than the real exam.** The hard bank is closer to the reported style: every option is a real technique and the stem's details decide. About 19 of its 120 items are known to be debatable.
- The simulated "scaled score" is `100 + 900 × raw%`, an approximation. The real scaling is unpublished. Aim for 75% or more on timed mocks.
- The research notes, validation reports and generator scripts used to build the bank were removed to keep the repo small. They are in git history (`git show efbf3ce:research/SUMMARY.md`).

## Contributing questions

Put new questions in `content/questions/D<domain>/<task>.json`, then run:

```bash
uv run python scripts/bank.py lint --min-per-task 6
uv run python scripts/bank.py stats
```

Read [CONTRIBUTING.md](CONTRIBUTING.md) first. **No real or leaked exam content, ever.** The app reloads content on start. Your progress is never deleted. Or call `POST /api/admin/reload`.

<details>
<summary>Question schema</summary>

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
</details>

## Optional local content

Things deliberately **not** in this repo (the app works without them):

- The official **exam guide PDF**. Download it from the Anthropic Partner Academy and save it as `content/exam-guide.pdf` to enable the embedded viewer on the Syllabus page.
- The guide's **12 official sample questions**. If you create `content/questions/official.json` in the same schema (`"source": "official_sample"`), the app loads them.

## Repository layout

```
content/    questions/ (D1..D5, hard/), notes/, notes_simple/, flashcards/, labs/, cheatsheet/, syllabus.json
app/        backend/ (FastAPI + SQLite, uv, Python 3.12, pytest), frontend/ (React + Vite + TypeScript)
scripts/    bank.py (lint, stats), smoke tests
docs/       README screenshots, phone-sized PDF cheat sheet
```

## Development

```bash
make check                                 # bank lint + backend tests + smoke test (throwaway server)
make test | make smoke | make lint-bank    # individually
cd app/frontend && npm install && npm run dev   # UI with hot reload (proxies /api to :8000)
cd app/backend && uv run uvicorn ccarf.main:app --reload --port 8000
```
> `scripts/smoke.sh` writes test data. It refuses to run against an instance that already has study data. Use `make smoke` (or a fresh container, as CI does), never your real app.

Commit style: `type(scope): message` with `feat | fix | hotfix | chore | exp`.

## Disclaimer and license

Unofficial study material; no guarantee of passing. "Claude" and "Anthropic" are trademarks of Anthropic. Everything in this repository is released under the MIT license ([LICENSE](LICENSE)). The study notes paraphrase the public exam guide's objectives and reference its sample questions in summary only; the guide itself is not included.
