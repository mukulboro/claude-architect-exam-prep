# Guide vs current docs — what to answer on the exam

The exam is written against the official guide's wording, which sometimes differs from today's documentation (the docs move faster). **When an option matches the guide's wording, pick it.** Know the drift so you are not thrown if a question uses either name.

| Topic | Answer the exam expects (guide) | What current docs say |
|---|---|---|
| Subagent tool | The **Task** tool; `allowedTools` must include `"Task"` | Renamed **Agent**; `Task` still works as an alias |
| Skill `allowed-tools` | Configures which tools a skill may use | Docs describe it as pre-approval of tools |
| Commands vs skills | Project commands in `.claude/commands/`; skills in `.claude/skills/` | Commands were merged into skills; both work |
| See which memory files load | `/memory` | `/memory` is mainly an editor; `/context` shows context usage |
| Edit fails on a non-unique match | Fall back to Read + Write | Docs suggest adding context or `replace_all` |
| Forced `tool_choice` (`any` / named tool) | `any` = must call some tool; named = must call that tool | Rejected on the newest models and with extended thinking; `auto` + strict schemas are recommended |
| Batches and multi-turn tools | No multi-turn tool calling inside one batch request | Docs are less explicit |
| Batch timing | 50% cheaper, up to 24 h, no latency SLA, correlate with `custom_id` | Most finish within an hour |
| Error metadata | `errorCategory` / `isRetryable` are design conventions on top of MCP `isError` | They are not MCP protocol fields |
| Grep / Glob | Grep searches contents; Glob matches file paths | Not default tools on some platforms (search runs via Bash) |
| Explore subagent | Isolates verbose discovery and returns a summary | Read-only; uses the parent session's model |

## Tie-breakers when two options look right
- "Most effective **first** step" → the cheapest fix that addresses the stated cause.
- "Most reliable / production-ready" → match the strength of the safeguard to the risk (deterministic enforcement for financial, identity or compliance rules; independent review; per-file plus integration passes).
- These are tendencies, not laws: each has exceptions when the stem's own facts point the other way.
