# CCAR-F Decision Heuristics, Distractor Taxonomy, and Elimination Toolkit

Sources: `content/syllabus.md` (task statements, abbreviated TS) and the official guide samples (Q1-Q12, guide pp. 27-34). "Official" = from the guide; "Original" = invented illustration, not exam content.


> **Caveats (advisor #2):** (1) H3 "proportionate first step" applies to *first-step/lowest-effort* stems only; for "most reliable/production-ready" stems match safeguard strength to risk (deterministic enforcement, independent reviewer, per-file+integration passes are correct though not cheapest). (2) The distractor types are *tendencies* ("usually wrong because…"), derived from a few samples; each has exceptions when the stem's cause matches it (e.g., a classifier or bigger model can be right if the stem says prompt fixes were already tried and failed). (3) Where guide and docs differ, see `research/exam-key-rules.md`.


---

## 1. Decision heuristics

**H1. Programmatic enforcement beats prompt guidance for critical rules.**
Rule: if a rule must hold every time (identity check before refund, spend cap), enforce it in code (hook, prerequisite gate). Prompts are probabilistic.
When: stem says "must", "guarantee", "compliance", "financial", "regardless". TS 1.4, 1.5.
Example (official Q1): block `lookup_order`/`process_refund` until `get_customer` has returned a verified ID. Correct is the programmatic prerequisite, not a stronger system prompt.
Original: refunds over a threshold must go to a human. Use a tool-call interception hook that redirects to escalation, not "please never refund above $500" in the prompt.

**H2. Root cause over symptom; trace the fault to the layer that produced it.**
Rule: read the evidence (logs, trace) to find which component made the wrong decision, then fix that one. Do not blame components that did their job correctly.
When: "most likely root cause", symptoms in downstream output. TS 1.2, 1.6.
Example (official Q7): reports only cover visual arts; the coordinator log shows it decomposed the topic into three visual-art subtasks. The coordinator's decomposition is too narrow. Subagents did what they were assigned.

**H3. Proportionate first step: cheapest fix that addresses the actual cause.**
Rule: better descriptions, explicit criteria, few-shot examples, or config come before classifiers, routing layers, new infrastructure, or model swaps.
When: "most effective first step", "lowest-effort", an under-specified prompt/description is visible. TS 2.1, 4.1, 4.2, 5.2.
Example (official Q2): tools get misrouted because descriptions are minimal; expand descriptions (inputs, boundaries, examples). Do not build a routing layer.
Example (official Q3): unreliable escalation; add explicit escalation criteria plus few-shot examples, not a sentiment classifier.

**H4. Least privilege and scoped tools.**
Rule: give each agent only the tools its role needs. If a cross-role need is frequent and simple, add a narrow scoped tool; keep rare complex cases on the coordinator path.
When: tool sprawl, agent doing out-of-role work, latency from round trips. TS 2.3.
Example (official Q9): 85% of verifications are simple fact-checks. Give synthesis a scoped `verify_fact`; complex ones still go via the coordinator. Giving it all web-search tools over-provisions.

**H5. Explicit criteria plus few-shot beat vague instructions, confidence scores, or sentiment.**
Rule: define categories concretely (report X, skip Y) and show ambiguous cases. "Be conservative" and "only high-confidence" do not raise precision. Sentiment and self-reported confidence are poor proxies for complexity.
When: false positives, inconsistent format, escalation accuracy. TS 4.1, 4.2, 5.2.
Original: CI reviewer flags too many style nits. Replace "be conservative" with "report bugs and security issues; skip naming/formatting; here are 3 examples of each", and optionally disable the noisy category temporarily.

**H6. Independent review beats self-review.**
Rule: a fresh instance without the generator's reasoning catches more than a same-session "review your work" or extended thinking.
When: "review generated code", "subtle issues missed". TS 3.6, 4.6.
Original: code generated in session A is reviewed by a separate session B given only the diff and criteria.

**H7. Multi-pass decomposition addresses attention dilution; bigger inputs and voting do not.**
Rule: per-file local passes plus a separate cross-file integration pass.
When: large PRs, inconsistent depth, contradictory feedback. TS 1.6, 4.6.
Example (official Q12): 14-file PR with inconsistent feedback. Per-file passes plus an integration pass. A larger context window does not fix attention quality; consensus voting suppresses real finds.

**H8. Batch only for non-blocking, latency-tolerant work.**
Rule: the Message Batches API gives 50% savings but up to 24h with no latency SLA, and no multi-turn tool calling in one request. Blocking flows stay synchronous. Match each API to its workload.
When: "reduce cost", "overnight", "pre-merge". TS 4.5.
Example (official Q11): batch the overnight tech-debt report, keep real-time for the blocking pre-merge check. Result ordering is no issue because `custom_id` correlates results.
Original: a weekly audit of 5,000 docs is a batch job. On partial failure, resubmit only the failed `custom_id`s, chunked if they exceeded context.

**H9. Structured error context over generic or suppressed errors; never kill the whole workflow for one failure.**
Rule: return failure type, attempted query, partial results, and alternatives. Do local retry for transient errors; propagate only what is unresolved. Distinguish access failure from a valid empty result.
When: timeouts, subagent failure, partial data. TS 2.2, 5.3.
Example (official Q8): web search times out. Return structured context to the coordinator. A generic "search unavailable", an empty success, or aborting everything are all worse.

**H10. The coordinator owns decomposition, routing, and aggregation; subagents get explicit context.**
Rule: all inter-agent communication flows through the coordinator (hub and spoke). Subagents do not inherit history, so pass complete findings and metadata in the prompt. Coordinator prompts state goals and quality criteria, not step-by-step procedures.
When: missing coverage, duplicated work, lost attribution. TS 1.2, 1.3.
Original: the synthesis subagent "doesn't know" what search found. The fix is to include the findings (content separated from source metadata) in its prompt, not to hope for shared memory.

**H11. Deterministic infrastructure features over reliance on model inference.**
Rule: when a convention must apply "automatically" by file location or pattern, use path-scoped rules (glob frontmatter), not "Claude will infer which section applies" or manually invoked skills.
When: "automatically", "regardless of location", "files spread across the codebase". TS 3.1, 3.3.
Example (official Q6): tests live beside source across many directories. Use `.claude/rules/` with glob patterns like `**/*.test.tsx`. Per-directory CLAUDE.md cannot cover scattered files.

**H12. Match scope to audience: shared and versioned vs personal.**
Rule: team-wide config lives in the repo (`.claude/commands/`, project `.mcp.json`, project CLAUDE.md); personal config lives in `~/.claude/...` or `~/.claude.json`. Secrets use env var expansion.
When: "new teammate doesn't get...", "available to all developers". TS 2.4, 3.1, 3.2.
Example (official Q4): project slash commands go in `.claude/commands/` in the repo, so they arrive with clone/pull.

**H13. Plan for complexity that is already known; go direct when scope is clear.**
Rule: plan mode for multi-file, architectural, multiple-valid-approach work; direct execution for small well-scoped changes. Do not defer planning to "if it gets complicated".
When: "dozens of files", "service boundaries", versus "stack trace points to one function". TS 3.4.
Example (official Q5): monolith to microservices means plan mode first. Starting direct and discovering the boundaries risks rework.

**H14. Use documented, non-interactive mechanisms for automation.**
Rule: CI uses `claude -p` (and `--output-format json` / `--json-schema` for machine-readable output). Invented env vars and flags are distractors.
When: "job hangs", "pipeline". TS 3.6.
Example (official Q10): `claude -p "..."`. `CLAUDE_HEADLESS` and `--batch` do not exist; `< /dev/null` is a workaround that does not address the real syntax.

**H15. Loop control follows `stop_reason`, not text or counters.**
Rule: continue on `tool_use`, stop on `end_turn`; append tool results each turn. Do not parse natural-language "I'm done", do not use iteration caps as the primary stop, do not check assistant text as the completion signal.
When: any agentic loop termination question. TS 1.1.
Original: a loop ends when the reply contains "task complete". Wrong. Inspect `stop_reason`.

**H16. Escalate on explicit request or policy gap, immediately; ask for identifiers on ambiguity.**
Rule: customer demands a human means escalate now (no investigation first). Policy silent or ambiguous means escalate. Multiple customer matches means ask for more identifiers, never pick heuristically. Straightforward in-scope issue means resolve and acknowledge frustration.
TS 5.2.
Original: "the policy covers own-site price adjustments; customer asks for a competitor price match" is a policy gap, so escalate.

**H17. Schema syntax is solved by tool use; semantics need validation; retries need recoverable errors.**
Rule: tool_use with JSON schema removes syntax errors, not semantic ones (totals not summing). Retry with specific error feedback helps for format/structure errors, not when the information is absent from the source. Make absent-able fields nullable/optional to prevent fabrication; use "other"+detail enums and "unclear".
TS 4.3, 4.4.
Original: invoice has no PO number. Retrying will not produce one; make the field nullable. Extract `calculated_total` beside `stated_total` to flag mismatches.

**H18. Force or require tool use only as strongly as the need.**
Rule: `auto` may return text; `any` guarantees some tool is called (use when doc type unknown, several schemas); forced `{type:tool,name}` ensures a specific tool runs first. After the forced step, continue in follow-up turns.
TS 2.3, 4.3.

**H19. Persist critical facts outside lossy summaries; place key info at the edges.**
Rule: keep a "case facts" block (amounts, dates, IDs) outside progressive summarization; trim verbose tool output to relevant fields; put key findings at the start of long inputs ("lost in the middle"); use scratchpad files, Explore subagents, and `/compact` for large exploration.
TS 5.1, 5.4.

**H20. Fresh session with structured summary beats resuming stale context.**
Rule: resume (`--resume <name>`) when prior context is mostly valid and tell the agent which files changed; start fresh with an injected summary when tool results are stale; `fork_session` for divergent approaches from a shared baseline.
TS 1.7.
Original: after a refactor changed 20 files overnight, resuming yesterday's session carries obsolete tool results. Start fresh with a summary of conclusions.

**H21. Preserve provenance; annotate conflicts, do not pick a winner.**
Rule: carry claim-source mappings and dates through synthesis; when credible sources conflict, report both with attribution; use dates to explain apparent contradictions; separate established from contested findings.
TS 5.6.

**H22. Validate accuracy per segment before reducing human review.**
Rule: an aggregate 97% can hide a poor document type or field. Use stratified sampling and field-level confidence calibrated on labeled data to route review.
TS 5.5.

**H23. Prefer standard solutions; build custom only for team-specific needs.**
Rule: use community MCP servers for standard integrations (e.g. issue trackers), custom for unique workflows; give MCP tools rich descriptions so built-ins like Grep are not preferred wrongly; expose catalogs via MCP resources.
TS 2.4, 2.5.

**H24. Tool-design hygiene: distinct purposes, clear boundaries, few per agent.**
Rule: overlapping tools (`analyze_content` vs `analyze_document`) get renamed/split into purpose-specific tools with defined I/O; 4-5 tools per agent beat 18; check the system prompt for keyword-sensitive wording that overrides descriptions.
TS 2.1, 2.3.

---

## 2. Distractor taxonomy

| # | Category | Why it tempts | How to spot | Examples |
|---|---|---|---|---|
| D1 | Prompt-only where code is needed | Cheap, feels like "just instruct it" | Rule is critical/compliance; option is "add instruction" | Official Q1: strengthen system prompt vs programmatic gate. Original: "remind the agent to verify identity" instead of a hook |
| D2 | Over-engineered fix | Sounds sophisticated | Adds classifier, routing layer, new service, model change before trying the basic fix | Official Q3-style: sentiment classifier vs criteria+few-shot. Original: train a custom intent model to fix vague tool descriptions |
| D3 | Right tool, wrong layer | Real feature, but it fixes a different problem | Option's mechanism does not touch the stated cause | Official Q6: skills (invoked manually) for automatic path-based conventions. Original: retries for a missing-information failure |
| D4 | Plausible but non-existent flag/feature | Sounds like docs | Unfamiliar env var, flag, config file | Official Q10: `CLAUDE_HEADLESS`, `--batch`. Official Q4: a nonexistent config mechanism |
| D5 | Valid but not the first step | True and useful later | Larger/slower action offered before cheap diagnosis | Official Q5-D: start direct, switch to plan on trouble. Original: build an eval harness before reading the logs |
| D6 | Blames a downstream component | The visible symptom is there | Upstream log shows the real decision; downstream did its assigned job | Official Q7 A, C, D blame synthesis, search, analysis agents |
| D7 | Shifts burden to humans | Avoids system change | "Require developers/users to..." | Official Q12-B: make developers split PRs. Original: ask customers to rephrase |
| D8 | Consensus/majority voting | Sounds like rigor | "Only flag if found in 2 of 3 runs" | Official Q12-D suppresses intermittent real bugs. Original: require two reviewers to agree before any security finding |
| D9 | Bigger context window or model as cure | Resources feel like a fix | Problem is attention, decomposition, or criteria | Official Q12-C. Original: upgrade the model because extraction misses fields that few-shot would address |
| D10 | Named anti-pattern in the loop/termination area | Intuitive heuristics | NL-signal termination, iteration cap as primary stop, text-content completion check | Original: stop when the reply says "done"; stop after 10 iterations |
| D11 | Sentiment/confidence as escalation proxy | Measurable and easy | Escalate when sentiment negative or model confidence under X | Original: escalate when frustration score > 0.8 (frustrated customers are often solvable; calm ones may hit policy gaps) |
| D12 | Silent suppression or total abort | Simple control flow | Empty result marked success; or exception ends everything | Official Q8-C and Q8-D; generic Q8-B status |
| D13 | Over-provisioning | One agent that can do everything | "Give it all tools" | Official Q9-C |
| D14 | Speculative/precomputed context | Anticipation sounds efficient | "Proactively cache what might be needed" | Official Q9-D |
| D15 | Batching to save latency, or tolerating "often faster" | Savings headline | Blocking workflow plus batch | Official Q11-B, Q11-D |
| D16 | Wrong scope/location | Almost right file | Personal vs project, directory-bound vs glob | Official Q4-B (`~/.claude/commands/`), Q6-D (per-directory CLAUDE.md) |
| D17 | Fixes the format but not meaning | Schema compliance feels like correctness | Strict schema offered for semantic mismatch | Original: "use strict JSON schema" for line items not summing to total (needs validation) |
| D18 | Incremental discovery for known-complex change | Agile instinct | Dozens of files, architectural choices | Official Q5-B/C/D |

---

## 3. Stem signal words to answer shape

| Signal in stem | Likely answer shape |
|---|---|
| "most effective first step", "first thing to try" | Cheapest change aimed at the diagnosed cause: descriptions, criteria, few-shot, config |
| "root cause", "most likely cause" | The earliest component that made the wrong decision (check logs given in stem) |
| "deterministic", "guarantee", "must always", "compliance" | Hook, programmatic gate, forced tool_choice, schema, not prompt |
| "regardless of location/directory", "spread throughout" | Glob-based path rules |
| "automatically available to all developers" | Project-scoped, version-controlled |
| "blocking", "before merge", "developers wait" | Synchronous API; not batch |
| "overnight", "weekly", "non-urgent", "cost" | Batch API |
| "hangs", "interactive", "pipeline" | `-p` non-interactive flag |
| "inconsistent results across files", "contradictory feedback" | Per-file plus integration passes |
| "reviews its own work" | Independent instance |
| "partial results", "recovery", "timeout" | Structured error context to coordinator |
| "adds latency/round trips" with mostly simple cases | Scoped tool for the common case, keep escalation path |
| "most maintainable" | Config-driven, declarative, scoped; not monolithic or per-instance workaround |
| "customer asks for a human" | Escalate immediately |
| "multiple matches" | Ask for more identifiers |
| "information not in the document" | Nullable field, not retry |
| "stale", "files changed since" | Fresh session plus summary, or resume with change notice |
| "unfamiliar", "multiple valid approaches", "architectural" | Plan mode |
| "single file", "clear stack trace" | Direct execution |
| "attribution", "citations", "conflicting figures" | Claim-source mapping; annotate conflict |
| "97% accurate overall" | Segment by type/field before automating |

---

## 4. 60-second elimination checklist

1. **Restate the problem in one line**: what is failing, in which component, and is the requirement "guaranteed" or "improved"?
2. **Kill invented things**: any flag, env var, file, or API you cannot place in the syllabus is out (D4).
3. **Kill anti-patterns**: NL-signal or iteration-cap loop stops, silent suppression, total abort, majority voting, sentiment/confidence escalation, "make humans do it" (D6-D12).
4. **Check layer and cause**: does the remaining option act on the layer that produced the fault (coordinator vs subagent, prompt vs code, scope vs config)? Drop right-tool-wrong-layer options (D3, D6).
5. **Check strength**: critical rule means code, not prompt (H1); otherwise prefer the proportionate, cheapest fix (H3). Drop over-engineered and over-provisioned options (D2, D13).
6. **Tie-break**: choose the option that is simplest, most scoped, stated in the stem's terms (first step, maintainable, automatic), and preserves information (errors, provenance, partial results). Then sanity check: would it still work if the model ignored the prompt?

For multiple-response items: apply steps 1-5 to each option independently, select exactly the stated count, and favor options that are mutually consistent (both address the same root cause).

---

## 5. Top confusable pairs

| Pair | Discriminating fact |
|---|---|
| tool_choice `any` vs forced | `any` = must call some tool, model picks (unknown doc type, several schemas). Forced = a named tool must run (e.g. extract_metadata first). `auto` may answer in text. |
| `.claude/commands/` vs `~/.claude/commands/` | Repo = version-controlled, shared on clone. Home = personal only. |
| Commands vs skills | Skills (`.claude/skills/`, SKILL.md) are on-demand, task-specific, support `context: fork`, `allowed-tools`, `argument-hint`. CLAUDE.md is always-loaded universal guidance. |
| CLAUDE.md vs `.claude/rules/` with `paths` | CLAUDE.md always loads (directory-bound by location). Rules with globs load conditionally by matching file, even across directories. |
| Project `.mcp.json` vs user `~/.claude.json` | Project = shared team servers (use `${ENV}` expansion for secrets). User = personal/experimental. All configured servers' tools are available together. |
| User-level vs project-level CLAUDE.md | `~/.claude/CLAUDE.md` is not in VCS, so a new teammate never receives it. |
| Hooks vs prompts | Hooks are deterministic (block, redirect, normalize); prompts are probabilistic. |
| PostToolUse vs tool-call interception | PostToolUse transforms results before the model sees them (normalize formats). Interception acts on outgoing calls (enforce policy, block). |
| Retry vs resubmit | Retry-with-feedback fixes format/structure when the info exists in the source. Batch resubmit targets failed `custom_id`s with modifications (chunking). Neither recovers info absent from the source. |
| Sync API vs Message Batches | Batches: 50% cheaper, up to 24h, no SLA, no multi-turn tool calls. Blocking work stays sync. |
| Resume vs fork vs fresh | Resume = prior context mostly valid (tell it what changed). Fork = parallel divergent branches from a shared baseline. Fresh + summary = prior tool results stale. |
| Plan mode vs direct | Plan = multi-file, architectural, multiple valid approaches. Direct = small, well-scoped. |
| Explore subagent vs main-context exploration | Explore isolates verbose discovery and returns a summary, preserving main context. |
| Access failure vs valid empty result | Access failure = retry/recovery decision. Valid empty = successful query, no matches. Never conflate. |
| Transient vs validation vs business vs permission errors | Transient: retryable. Validation: fix input. Business: `retriable: false` with friendly explanation. Permission: needs authorization. |
| Edit vs Read+Write | Edit needs a unique anchor; if non-unique, fall back to Read+Write. Grep = content, Glob = paths. |
| Coordinator-routed vs direct subagent comms | All subagent communication goes via the coordinator (observability, uniform error handling). Subagents do not share memory or inherit history. |
| Syntax vs semantic errors | Tool use + schema fixes syntax. Semantic (sums, wrong field) needs validation logic. |
| Prompt chaining vs dynamic decomposition | Chaining for predictable multi-aspect work; adaptive plans for open-ended investigation. |
| Self-reported confidence vs calibrated confidence | Raw confidence is unreliable; calibrate field-level scores on labeled sets before using them to route review. |
