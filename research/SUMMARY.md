# CCAR-F Research Summary (Phase 1 synthesis)

Inputs: `content/syllabus.md` (official guide), `research/decision-heuristics.md` (24 heuristics, 18 distractor types), `research/docs-map*.md` (live docs, verified 2026-11-23), `research/experiences.md` (thin: ~5 usable accounts; no first-hand Reddit/HN/X), `research/docs-spotcheck.md` (independent second check: 14 confirmed / 5 partial / 0 refuted / 1 unverifiable; errata folded into docs-map.md).

## Read this first — three things that change how you study
1. **The exam follows the GUIDE's vocabulary, not necessarily today's docs.** Docs have drifted: subagent tool `Task` → `Agent` (alias kept); `.claude/commands/` merged into skills; forced `tool_choice` (`any`/`tool`) now 400s on the newest models and with manual extended thinking; `allowed-tools` in skills *pre-approves* rather than restricts; Grep/Glob not default tools on some platforms; Edit non-unique fix per docs = more context/`replace_all` (guide says Read+Write fallback). **When an option matches the guide's wording, pick it.** Know the drift only so you aren't thrown if a stem uses either name.
2. **Reported difficulty: harder and denser than the official practice material**; several options are plausible and you pick the *most reliable/production-ready*. LLM-generated easy drills overstate readiness; dump sites reported unreliable (and use of leaked content risks revocation). Suggested target (a safety margin, not evidence-based): **≥75% on timed mocks** vs ~69% implied pass line.
3. **"Exam update 2026-12-07"**: unofficial posts say it covers *other* Anthropic exams, not CCAR-F (July 2026 guide stays current) — but this is not officially confirmed; sit the exam before 2026-12-07 if you can, and glance at the Partner Academy page.

## Top 10 highest-risk topics (for someone with 6+ months general Claude experience)
Ranked by (blueprint weight × how often experienced users' intuition is wrong).
1. **Programmatic enforcement vs prompts** (1.4, 1.5) — hooks/prerequisite gates for anything with financial/identity consequence. "Stronger prompt / few-shot" is the classic wrong answer. PostToolUse = normalize results *before* the model sees them; PreToolUse/interception = block + redirect to escalation.
2. **Subagent mechanics** (1.2, 1.3) — hub-and-spoke; isolated context (nothing inherited — findings go in the prompt, content separated from metadata); `allowedTools` must include `"Task"`; parallel = multiple Task calls in ONE response; coordinator decomposition is the usual root cause of coverage gaps; prompts state goals/criteria, not procedures.
3. **Loop control** (1.1) — continue on `stop_reason == "tool_use"`, stop on `"end_turn"`. Anti-patterns: parse NL for "done", iteration cap as *primary* stop, check assistant text as completion.
4. **Tool descriptions & distribution** (2.1, 2.3) — description-first fix beats few-shot/router/consolidation; 4–5 tools per agent not 18; scoped `verify_fact`-style tools; `tool_choice` auto/any/forced semantics.
5. **Claude Code config scoping** (3.1–3.3, 2.4) — user vs project vs directory CLAUDE.md (user-level isn't shared); `@import`; `.claude/rules/` with `paths:` globs for conventions spread across dirs; project `.mcp.json` with `${ENV}` vs `~/.claude.json`; commands vs skills (`context: fork`, `allowed-tools`, `argument-hint`). Reported weak area.
6. **CI/CD & review architecture** (3.6, 4.6, 4.1) — `-p`, `--output-format json`, `--json-schema`; independent reviewer instance; per-file + integration passes; pass prior findings to dedupe; explicit criteria over "be conservative". Reported weak area.
7. **Structured output & retry** (4.3, 4.4) — schema kills *syntax* not *semantic* errors; nullable/optional to stop fabrication; enum + "other"+detail; retry fixes format/structure, NOT absent info; `calculated_total` vs `stated_total`; `detected_pattern`.
8. **Batches** (4.5) — 50%, ≤24h, no SLA, no multi-turn tool use, `custom_id`; SLA arithmetic (e.g., 4h submit windows + 24h = 28h ≤ 30h); resubmit only failures; never for blocking pre-merge.
9. **Escalation & error propagation** (5.2, 5.3) — explicit human request → escalate immediately; policy gap → escalate; frustration alone → acknowledge & offer; multiple matches → ask for identifiers; sentiment/self-confidence are bad proxies; structured error context; empty result ≠ failure; no silent suppression, no whole-workflow kill.
10. **Context & provenance** (5.1, 5.4, 5.5, 5.6) — case-facts block outside summarized history; trim tool output; key findings first (lost-in-the-middle); scratchpad/manifest/`/compact`; stratified sampling & per-segment accuracy before automating; claim-source mappings, annotate conflicts, require dates.

## Recommended time allocation (weight × reported difficulty)
| Domain | Blueprint | Study share | Why |
|---|---|---|---|
| D1 Agentic | 27% | **27%** | Biggest weight; also hosts #1–#3 risks |
| D3 Claude Code | 20% | **23%** | Hypothesis (one anecdote + many exact config facts) |
| D4 Prompt/Structured | 20% | **20%** | Exact semantics (tool_choice, batches) + CI |
| D2 Tools/MCP | 18% | **16%** | Largely reasoning; overlaps D1 scenarios |
| D5 Context | 15% | **14%** | Judgment-style; reuse heuristics; reported weak area for escalation/context |
Split of total study time: **~25% reading notes/cheat sheet, ~55% practice questions + review of every miss, ~10% flashcards (exact facts), ~10% mock exams.** Labs: only if time (needs API key/spend) — do Ex2 (Claude Code config; no API cost beyond your plan) and skim the others.

## Study plans (hours/day assume ~5–6 focused hours; scale if less)
Common rules: every miss → write which *heuristic* you violated + which distractor type fooled you (cheat sheet §taxonomy). Re-do misses next day. Take mock #1 before you are "ready" — it sets the weak-spot queue.
### 2 days
- **Day 1**: guide §6 skim (1h) → cheat sheet (1h) → D1+D3 notes + 60 practice Qs, review all misses (3h) → flashcards (30m).
- **Day 2**: D4+D2+D5 notes + 60 practice Qs (3h) → drill misses (1h). *(Do a half-length diagnostic mock of 30 items at end of Day 1 so Day 2 can target weaknesses; full mock only if time.)* Morning-of: cheat sheet + flashcard due queue.
### 3 days
- **D1**: guide + cheat sheet; D1 notes; 50 Qs D1. Evening: flashcards.
- **D2**: D3 + D2 notes; 60 Qs; Ex2 lab (CLAUDE.md/rules/skill/.mcp.json) hands-on.
- **D3**: D4 + D5 notes; 50 Qs; **timed mock** (afternoon); weak-spot queue; cheat sheet last.
### 4 days
- **D1**: D1 notes + Qs; **D2**: D2+D3 notes + Qs + Ex2; **D3**: D4+D5 notes + Qs + mock #1 (diagnostic); **D4**: weak-spot queue, mock #2 (full, timed), review, light cheat-sheet pass. Stop studying ≥2h before bed.
### 5 days
- **D1**: guide, cheat sheet, D1 notes+Qs. **D2**: D2 + D5 notes+Qs. **D3**: D3 notes+Qs+Ex2. **D4**: D4 notes+Qs + mock #1. **D5**: weak spots + mock #2 + exact-facts flashcards; rest. Optionally Ex1/Ex4 on D2–D3 if you have API credits.

## Exam-day strategy
- **Pacing**: 120 min / 60 items = 2.0 min avg. Target **≤1.4 min/item on pass 1 (~85 min)**, flag anything that needs a re-read, never spend >3 min on one item (flag after ~90 s of doubt); **pass 2 on flagged items (~25 min)**; keep ~10 min buffer. Reported: finishers had 10–30 min spare; dense scenario stems are the time sink — read the *question sentence first*, then the stem for facts.
- **Scenario framing**: 4 scenarios; each block clusters items. Re-read the scenario's tools/context once; it often tells you what's available (e.g., S1 tools; S5 CI).
- **Elimination (60 s)**: (1) what is *actually* failing (root cause)? (2) drop options that fix a different layer (usually wrong, not always); (3) drop non-existent flags/features; (4) drop prompt-only for critical rules; (5) for "first step" stems drop over-engineered fixes (classifier, router, bigger model/context, new infra); for "most reliable" stems match safeguard strength to risk; (6) among survivors pick the one that is deterministic, least-privilege, uses documented mechanism. "Most effective *first* step" → cheapest fix that addresses the cause.
- **Multi-response**: the item states how many; select exactly that many; treat each option as true/false on its own. (Partial-credit policy isn't published — assume all-or-nothing.)
- **Don't**: change answers without a concrete reason; chase trivia outside scope (fine-tuning, streaming, pricing, computer use, vision are out of scope).
- Logistics: ID name must match registration exactly; no notes/phones; no capturing exam content (NDA); retake waits 14/30/90 days.

## Open items
- Experiences evidence is thin → don't over-weight any claim there. 
- Spot-check errata folded into `docs-map.md` (done).
- Advisor checkpoint 2 pending.

- Tie-break/key rules: see `research/exam-key-rules.md`.
