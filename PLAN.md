# PLAN — CCAR-F Exam-Prep Platform + Research Pack

Goal: **pass CCAR-F (scaled ≥720/1000)** in a few days. Seed content + working app first; polish last.
Source of truth: `content/exam-guide.pdf` (v1.0, Jul 2026) → condensed in `content/syllabus.md`.

## Decisions log
| # | Decision | Why |
|---|---|---|
| D1 | Question format = **JSON**, one file per task statement: `content/questions/D<n>/<task>.json` (array). Official samples in `content/questions/official.json`. | JSON is strict (fewer LLM syntax slips than YAML), loader is trivial, small files = safe writer chunks. |
| D2 | Bank target **~290** (12 official + ~270 original) so ≥240 survives validator rejections. Scenario floor ≥30 each. | Slack for drops. |
| D3 | **No git commits/pushes by me.** The mission says "commit after each phase", but the user's global CLAUDE.md forbids committing unless explicitly asked in that moment. I will stop at each phase boundary with a clean tree and *suggest* the commit message (`type(scope): msg`). Repo isn't a git repo yet; I won't `git init` unasked either. | Global rule overrides. |
| D4 | Stack: **FastAPI (Python 3.12, uv) + SQLite + React/Vite**; multi-stage Dockerfile builds frontend, API serves static files + PDF. Single service → `docker compose up --build`. Named volume `ccarf_data` for SQLite. | Simplest thing that satisfies constraints. |
| D5 | Mock exam: 60 items, blueprint split **D1 16 / D2 11 / D3 12 / D4 12 / D5 9** (=60; 27/18/20/20/15%); pick 4 of 6 scenarios randomly and draw from those scenarios first, backfilling from other scenarios only if a domain pool is short. | Mirrors real structure; real exam's per-domain counts may vary slightly. |
| D6 | Simulated scaled score = `100 + 900 × raw%` (linear), pass line 720 (≈69% raw). Disclosed in UI as an *approximation* (real scaling/equating unpublished). | Guide gives only 720/100–1000. |
| D7 | Subagents don't inherit context → every agent reads `content/syllabus.md` (+ `research/*`) from disk and gets rules in its definition + prompt. | Rule 3. |
| D8 | NDA: research agents record topics/emphasis only; leak-looking sources are listed as excluded with no content. All questions original; only the 12 official guide samples are reproduced (public guide, explicitly requested). | Rule 1. |
| D9 | Ground truth for keys = `research/docs-map.md` (live-doc verified). Where guide ≠ docs (e.g. `Task` tool possibly renamed `Agent`, commands↔skills merge), questions avoid the disputed detail or accept both, tagged `guide-docs-gap`. **Exam answers follow the guide's terminology.** | Rule 2 + pass-oriented. |
| D10 | Validator is blind: gets a *stripped* bank (no keys/explanations). Key-mismatch or ambiguity → rewrite/drop. | Rule: independent validation. |

### Revisions after advisor #1 (a subagent's critique, adopted on the merits)
| # | Change |
|---|---|
| R1 | **Blind validation hardened**: `scripts/strip_bank.py` (uv) writes `validation/stripped/*.json` with ONLY id/stem/options/type/select_count (no tags, doc_refs, difficulty, keys). Validator tools = Read, Write only. Shard ~10 questions per file/run. |
| R2 | **Agreement ≠ correctness**: any item the validator marks `unverifiable`, any difficulty-3 item, and any `guide-docs-gap` item gets a doc-grounded check against `research/docs-map.md`; multi items get two validator passes. |
| R3 | `docs-map.md` gets a **second-researcher spot-check** of ~20 high-risk facts (hooks semantics, tool_choice+thinking, Batches limits, --resume, --json-schema, rules paths, skill frontmatter, .mcp.json expansion, Task vs Agent). |
| R4 | Writers have **no web tools** (docs-map only) → no leaked-dump exposure/prompt injection; stems checked against official samples for near-duplicates. |
| R5 | `scripts/lint_bank.py`: valid JSON, schema, `select_count==len(answer_keys)`, 4/5 options, unique ids, ≥6 per task statement, no "all of the above", letter references in options. Runs after every writer, before validation. |
| R6 | **Option order shuffled by script** (seeded) after lint; stats on key position and correct-is-longest rate. App also shuffles display for official samples (10/12 keys are A). Official keys verified against the PDF. |
| R7 | D9 resolved: **answers use the guide's terminology**; explanations add a "current docs" note. |
| R8 | Mock: pick 4 scenarios, then fill each domain quota from those scenarios; backfill only when short. UI shows **raw % per domain** prominently; scaled score labeled approximate; personal readiness target ≥75% on timed mocks. |
| R9 | Ship order: syllabus → docs-map → questions → validation → minimal practice/mock app (builder starts in parallel with Phase 2, needs only the schema). Dashboard/study-plan sophistication last. Labs are optional (need API key/cost); reading + practice first. |
| R10 | Notes/flashcards get a doc-trace check against docs-map. 15% multi-response is the user's requirement (the guide only says items state how many to select). |
| R11 | Time-box experiences research; it gates nothing. Heuristics from 12 samples may be circular → validator never sees them. |
| R12 | Subagent Write is unscoped: I check `find -newer` for stray changes after each run. |

## Phases & gates
| Phase | Work | Gate |
|---|---|---|
| 0 | PLAN.md, syllabus.md, agent definitions | **advisor #1** on PLAN.md |
| 1 | 3 researchers in parallel → `research/{experiences,docs-map,decision-heuristics}.md` → `research/SUMMARY.md` | **advisor #2** on research pack; fix |
| 2 | notes (30), question writers D1–D5 (parallel), official samples, flashcards (~150), labs, validator over full bank | **advisor #3** on coverage |
| 3 | builder: backend + frontend + docker | smoke runs |
| 4 | verify clean build, restart persistence, smoke test, README | **advisor final** → fix P0/P1; final report |

## Subagent roster (`.claude/agents/`, least privilege)
| Agent | Tools | Output |
|---|---|---|
| advisor | Read, Grep, Glob | critique (returned, ≤600 words) |
| researcher-experiences | WebSearch, WebFetch, Read, Write | `research/experiences.md` |
| researcher-docs | WebSearch, WebFetch, Read, Write | `research/docs-map.md` |
| researcher-patterns | Read, Grep, Glob, Write, WebSearch, WebFetch | `research/decision-heuristics.md` |
| question-writer-D1…D5 | Read, Write, Grep, Glob, WebFetch, WebSearch | `content/questions/D<n>/*.json` |
| question-validator | Read, Grep, Glob, Write | validation reports in `research/validation/` |
| builder | Read, Write, Edit, Bash, Glob, Grep | `app/*`, compose, scripts |
Notes/flashcards/labs are written by me or general-purpose agents with the same full-context brief (they need doc facts from `docs-map.md`).

## Bank allocation (original questions)
| Domain | Weight | Target | Scenarios |
|---|---|---|---|
| D1 | 27% | 72 | S1 28, S3 28, S4 16 |
| D2 | 18% | 48 | S1 16, S3 16, S4 16 |
| D3 | 20% | 56 | S2 24, S4 10, S5 22 |
| D4 | 20% | 54 | S5 20, S6 34 |
| D5 | 15% | 42 | S1 10, S2 10, S3 10, S6 12 |
Per scenario (original): S1 54, S2 34, S3 54, S4 42, S5 42, S6 46 (+ official samples). ≥15% multi-response.

## Task list
- [x] Read guide; write `content/syllabus.md`
- [x] Agent definitions
- [ ] PLAN.md advisor review → apply
- [ ] Phase 1 research ×3 (parallel) → SUMMARY.md → advisor #2
- [ ] Phase 2: 30 notes; official.json; D1–D5 questions (parallel); flashcards ~150; labs; stripped bank → validator → fixes; advisor #3
- [ ] Phase 3: schema + loader + API; React views (Dashboard, Syllabus+PDF, Practice, Mock, Weak-spot, Flashcards, Labs, Cheat sheet, Study plan, Export/import); Dockerfile/compose
- [ ] Phase 4: clean `docker compose up --build`, restart-persistence check, `scripts/smoke.sh` + `make test`, README, advisor final, report

## Risks
- Scope vs "few days": prioritize *content quality + practice/mock loop*; Dashboard/study-plan sophistication last.
- Question-key errors are the biggest harm → blind validation + docs-map traceability.
- Docs drift vs guide terminology → D9.
- Web research may find little (new exam) → report honestly; don't pad.
