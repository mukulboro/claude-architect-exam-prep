# Hard-mode bank: writer spec (READ FULLY)

Goal: a separate bank of exam-realistic HARD questions for the "Hard" mock. Hard means *the stem decides the answer*, not obscure trivia. The standard bank's main flaw: you can often pick the key without reading the stem, because the key is the structural outlier (e.g. three options start "Keep plain-text JSON and…", one option names a different mechanism). Hard-mode items must remove every such shortcut.

## Files and ids
- Write `content/questions/hard/D<n>.json` (one JSON array per domain, indent=1, UTF-8). Ids `H-D<n>-01`, `H-D<n>-02`, … (the `H-` prefix is what routes them to the hard mock; never omit it).
- Full schema as the standard bank: id, source "original", scenario S1–S6, domain, task_statement, type single|multi, select_count, stem, options[{key,text}], answer_keys, explanation, why_others_wrong (exactly the wrong keys), difficulty (3, or 2 for the rare cleaner item), doc_refs, tags.
- Tags: always `bank:hard`; one `blend:<a>x<b>` tag naming the two task statements (or domains) the item blends, e.g. `blend:1.4x4.1` or `blend:D2xD5`; plus `style:tie-breaker` / `style:fix-ladder` / `style:root-cause-elsewhere` where they fit, plus `heuristic:*` / `distractor:*` as in the standard bank.
- Single: 4 options A–D. Multi (rare, ~8%: research says real forms are mostly 1-of-4): 5 options A–E, stem says "Select TWO" (or THREE), select_count matches.
- Options are shuffled by `scripts/bank.py shuffle` afterwards: never refer to options by letter anywhere (options, explanation, why_others_wrong values are keyed, so that is fine).

## Sources of truth (in order)
1. `research/exam-key-rules.md` (MANDATORY: guide vs docs, forbidden facts, tie-break rules).
2. `content/notes/<task>.md` (condensed guide objectives + traps per task statement), `content/cheatsheet/`, `research/decision-heuristics.md`, `research/docs-map.md`, `research/docs-map-part2.md`.
3. Official docs (platform.claude.com/docs, code.claude.com/docs, modelcontextprotocol.io). Use WebFetch to verify any exact fact (flag, field, config path, limit) a key or a distractor depends on. If you can't verify it, don't use it. Put URLs in doc_refs; guide-only items use `"exam-guide: Task Statement x.y"` + tag `source-basis:guide`.
4. `research/hard-mode-research.md`: what candidates say makes the real exam hard.
Never reproduce or reconstruct real exam questions or anything from dump sites.

## What makes an item hard (do all of these)
1. **Blend two task statements.** The stem shows a symptom that could plausibly be fixed in two or more layers, and the options are the real fixes from those layers. Cross-domain where the scenario naturally spans layers (S1 support agent: hook (1.5) vs tool description (2.1) vs escalation criteria (5.2) vs prompt few-shot (4.2)); otherwise two sub-tasks of one domain (1.3 context passing vs 1.4 enforcement; 3.1 CLAUDE.md scope vs 3.3 path rules; 4.3 schema vs 4.4 retry). `domain`/`task_statement` = where the KEY's mechanism lives.
2. **The deciding fact is in the stem, implicit.** One or two concrete details (a number, a log line, who owns the config, what already ran, latency budget, whether information exists in the source, whether the call is blocking) flip the choice. Do not announce it ("Note that latency matters"). A reader who skips the stem should be at chance.
3. **Every option is a real, documented, correctly described mechanism.** Each distractor is the right answer to a *nearby* question: correct for a different root cause, correct but at the wrong layer, correct but violates a stated constraint, correct but not first, correct but insufficient for the stated risk. No strawmen (bigger model, ALL-CAPS prompt, lower temperature, sentiment score, "ask the user to be careful", made-up flags).
4. **Vary which answer type wins.** Across your set, sometimes the deterministic/programmatic option is the key, sometimes the prompt/description/few-shot option is the key (because the stem shows the problem is model understanding, not enforcement), sometimes the "boring" option (ask for an identifier, return an empty result as success, resubmit only failed custom_ids). Never let "pick the most engineered/official-sounding one" or "pick the hook" be a winning rule. Aim ≥30% of items where the most heavyweight option is a distractor.
5. **Some items reverse a heuristic legitimately.** E.g. the description fix was already shipped and logs show the model now picks the right tool but passes a malformed argument → the fix is elsewhere. The stem must make the reversal clearly correct (exam-key-rules tie-break rules still apply).

## Anti-tell checklist (each item must pass ALL)
- Same shape: all options share the same grammatical form and specificity (all start with a verb, all name one mechanism + where it applies). Lengths within ~±20% of each other. The key is the longest option in only about 1 in 4 items.
- No shared prefix pattern that isolates one option (three "Keep X and …" vs one "Replace X…"). If options share a frame, ALL four share it, or none do.
- Every option uses official vocabulary at the same density (if the key says `PostToolUse`, distractors also name precise mechanisms such as `tool_choice: any`, `.claude/rules/` with `paths`, `--resume`).
- The key does not echo stem wording more than the distractors do.
- No absolutes ("always", "guarantee") only in distractors; no hedge ("where appropriate") only in the key.
- Multi: wrong options are near-misses, each definitively wrong for a reason you can state.
- Self-test: cover the stem and read only the options. If one stands out as "the best practice answer", rewrite.

## Explanations (the user asked for CLEAR reasoning, this is half the value)
- `explanation` (4–7 sentences): (1) the decisive stem fact(s), quoted or paraphrased; (2) the root cause / requirement they reveal; (3) why the key's mechanism addresses exactly that; (4) the trap: what a reader skimming would pick and why. If the item blends domains, say which domain's tool fits and why the other domain's fix is the red herring here.
- `why_others_wrong[key]` (2–3 sentences each): what that option genuinely does and when it WOULD be right, then the specific stem fact that makes it wrong here (wrong layer / doesn't touch the cause / violates constraint X / right but not first / insufficient for the risk).
- Plain, direct English; no "simply", no filler.

## Scenario reminders
S1 Customer Support Resolution Agent (Agent SDK; get_customer, lookup_order, process_refund, escalate_to_human; MCP tools) · S2 Code Generation with Claude Code (CLAUDE.md, slash commands/skills, plan mode) · S3 Multi-Agent Research System (coordinator + search/analysis/synthesis subagents) · S4 Developer Productivity with Claude (Agent SDK, built-in tools Read/Write/Edit/Bash/Grep/Glob, MCP) · S5 Claude Code for Continuous Integration (`-p`, `--output-format json`, `--json-schema`, review passes) · S6 Structured Data Extraction (tool use + JSON schema, validation/retry, batches, human review).

## Reply format
≤200 words: counts per scenario/task, multi count, key positions before shuffle, facts you could not verify, ids you are least sure of and why.

## REVISION 2 (overrides anything above that conflicts) — why v1 failed
Blind test, v1: a solver shown ONLY the options (no stem) picked the key in 114/120 items. Full-stem solver: 119/120. The items were not hard: the key was the one "textbook best practice" option, and distractors were recognizable anti-patterns (raise retries/max_turns, voting/run 3 times, confidence threshold, bigger context, a CLAUDE.md/system-prompt line where enforcement is needed, resubmit everything, generic error, kill the workflow).

New construction rule: **every option must be a textbook-correct practice on its own** — the canonical right answer to SOME failure in the syllabus. The options-only reader must see four good answers. Only the stem's evidence decides which failure this is.
- BANNED as distractors (they are recognizable anti-patterns): more retries / higher max_turns or iteration cap; voting or repeated runs; confidence/sentiment thresholds; larger context window or bigger model; "add a line to the prompt/CLAUDE.md" as a substitute for enforcement; resubmit the whole batch; generic or silent errors; abort the workflow; "be conservative"; self-review in the same session.
- Build each item from a set of 4 GOOD practices that a skimmer could confuse, e.g.:
  - {PreToolUse/interception hook gate, PostToolUse normalization hook, sharper tool description with boundaries, explicit escalation criteria + few-shot} — stem evidence shows whether the failure is ordering/enforcement, malformed tool data, tool selection, or judgment.
  - {persistent case-facts block, structured handoff summary to the human, fresh session with summary of prior findings, `--resume` of the named session} — stem shows whether the issue is lost facts in a long chat, a handoff, stale tool results, or continuity.
  - {project CLAUDE.md, `.claude/rules/` with `paths:`, project skill with `context: fork`, subdirectory CLAUDE.md} — stem shows who must share it, which files, whether it is on-demand, whether files are spread across dirs.
  - {tool_use + JSON schema, nullable fields, validation-retry with the specific error fed back, enum with "other"+detail} — stem shows syntax vs absent info vs semantic error vs open category.
  - {Message Batches with custom_id, synchronous calls, independent reviewer instance, per-file + integration passes}.
- Distractors are wrong because THIS stem's evidence points elsewhere (wrong failure type, wrong scope, wrong ownership, right mechanism but the stem shows it is already in place and working, violates a stated constraint). why_others_wrong must name that evidence.
- Make the key sometimes the "lighter" practice (description, few-shot, ask for identifier) and sometimes the "heavier" one (hook, independent instance), with the opposite as a distractor that is ALSO a best practice.
- Stems may need 1–2 more sentences of concrete evidence (log lines, metrics, a config snippet, who reported it) so the choice is decidable. Keep the deciding fact out of the first sentence.
- Self-test, mandatory and honest: cover the stem; if you can still tell which option is the "right kind" of answer, the option set is wrong — replace distractors with other GOOD practices.

## REVISION 3 — residual tells after v2 (options-only solver still 97/120; full solver 120/120)
The options-only solver now has low confidence but still wins by leaning on priors. Its cues and the counters:
1. **"Specific/deterministic beats prompt" prior** (hook, gate, schema enum, isError metadata, exact flag). Counter: in about HALF of your items the key must be the lighter, judgment-side practice (sharper description, explicit criteria, few-shot, ask for an identifier, a CLAUDE.md line for a genuine convention, synchronous call, resume) while a deterministic/specific option is present as a distractor that the stem's evidence rules out (e.g. the gate already exists and works; the failure is model understanding, not ordering; the schema already enforces the field; the hook can't see the information needed). Name the precise mechanism in distractors as often as in keys.
2. **Composite key** ("do X, test it, then Y"; "fix the prompt then retry only failures") against single-step distractors. Counter: either every option is two-step, or the key is single-step.
3. **Disqualifier inside a distractor's text** ("on the current captain's machine", "for everyone", "every turn", "whenever they plan to"). Counter: options state the mechanism neutrally; constraints that rule an option out live in the STEM.
4. **Precision words only in the key** ("actually retrieved", "specific error", "only the failed"). Counter: equal precision in all options.
5. **Multi-select pairs that obviously belong together** (numbers that sum, one option extending another). Counter: make the wrong options pair just as naturally, or break the pairing.
6. **Stock phrases** (case-facts block, claim-source mapping, explicit include/exclude criteria, fresh session with summary) appear as keys more than as distractors. Counter: use each stock phrase as a distractor about as often as a key.
