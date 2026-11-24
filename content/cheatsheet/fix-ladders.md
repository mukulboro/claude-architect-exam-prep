# Fix ladders & tie-breakers (exam style: "that fix didn't work — now what?")

Why this page: past candidates report ~35–40 items are straightforward; ~20–25 have **two defensible options** where the *constraint* decides, and some stems say **the obvious fix was already tried and failed**. Practice thinking in ORDERED rungs: if rung 1 is already in the stem, the answer is rung 2 (not rung 1 again, and not a jump to the most expensive rung). Ladders below are original syntheses of the guide's task statements.

| Problem | Rung 1 (cheap, addresses cause) | Rung 2 (if stem says rung 1 done & still failing) | Rung 3 (heavier / structural) |
|---|---|---|---|
| Wrong tool picked among similar tools (2.1) | Rewrite descriptions: inputs, examples, edge cases, boundaries | Rename / split overlapping tools; check system-prompt keyword wording that biases selection | Reduce tools per agent (4–5); only then routing/forced `tool_choice` |
| Critical step skipped (identity before refund) (1.4/1.5) | **Programmatic prerequisite / hook gate is rung 1** for critical/financial rules (prompt + few-shot ladders apply only to low-risk, non-critical ordering) | Hook redirect to human escalation on policy breach | Structured handoff so the human has context |
| Agent escalates wrong cases (5.2) | Explicit escalation criteria in prompt | + few-shot examples of escalate vs resolve | Policy-gap rules, ask for identifiers on multi-match; (classifier/sentiment/confidence = last, weak proxies) |
| Reviewer: too many false positives (4.1/4.2) | Explicit categorical criteria (report X, skip Y) + severity examples | Few-shot of acceptable vs genuine issues | Temporarily disable the noisy category; add `detected_pattern` to analyze dismissals |
| Large PR review inconsistent (4.6/1.6) | Per-file passes + cross-file integration pass | Independent reviewer instance (no generator context) | Self-reported confidence per finding for routing; never "bigger window" or majority vote |
| Extraction fails validation (4.4) | Retry with original doc + failed output + specific error | Check if info is absent from source → stop retrying, make field nullable, return null | Human review route; `calculated_` vs `stated_` totals, `conflict_detected` |
| Extraction model fabricates values (4.3) | Make fields optional/nullable | Few-shot with empty/null cases & varied formats | Enum `unclear`/`other`+detail; normalization rules in prompt |
| Subagent returns partial/failed (5.3) | Local retry for transient failures | Return structured error context (type, query, partial, alternatives) | Coordinator proceeds with partial results + coverage-gap annotation |
| Research report misses topics (1.2) | Check coordinator decomposition (root cause) | Coordinator iterative refinement: detect gaps → targeted re-delegation | Partition scopes across subagents to avoid duplication |
| Long session loses details (5.1/5.4) | Case-facts block outside summarized history; trim tool output | Scratchpad files / subagent delegation for verbose exploration | `/compact`; fresh session + structured summary; manifest for crash recovery |
| Resumed session reasons from stale results (1.7) | Tell it which files changed → targeted re-analysis | Start fresh with injected structured summary | `fork_session` to compare approaches from a shared baseline |
| Conventions not applied (3.1–3.3) | Check hierarchy (user vs project level) / `/memory` | Split into `.claude/rules/` with `paths:` globs | `@import` per package; skills only for on-demand workflows |
| CI job hangs / unparseable output (3.6) | `-p` | `--output-format json` + `--json-schema` | Dedupe vs prior findings; independent review instance |
| Cost too high (4.5) | Batch the non-blocking workloads only | Refine prompt on a sample set before big batches; resubmit only failed `custom_id` | Calculate submit-window vs SLA |

## Tie-breaker questions to ask yourself
1. Is this step **blocking** (a human/pipeline waits)? → sync, deterministic gates. Non-blocking → batch/async OK.
2. What is the **risk** of failure? Financial/identity/compliance → programmatic enforcement; low risk → prompt/criteria is fine.
3. Is the stem asking for the **first** step or the **most reliable** design? First → cheapest that fixes the stated cause. Most reliable → match safeguard strength to risk.
4. Has something **already been tried**? Usually the *next* rung — but check the evidence first: if the earlier fix targeted the wrong cause, the answer is the real root cause, not the next rung.
5. Who owns the problem — which **component** actually made the wrong decision (log evidence)?
6. Which option works **without relying on the model's judgment/self-report** where correctness is critical?
7. **Scope:** shared with team (project, VCS) vs personal (user)?
Rule-out technique: for each option mark *holds / breaks now / breaks later*; pick the one that holds under the stem's constraint.
