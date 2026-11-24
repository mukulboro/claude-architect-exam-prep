# Exam-key rules: guide vs current docs (WRITERS MUST FOLLOW)

Principle: the exam is graded against the **guide's** statements. A key must be true under BOTH guide and docs, or follow the guide with a docs caveat in the explanation. Never make a docs-only variant the key, and never use it as a distractor if it could also be defensible.

| Topic | Exam key = (guide) | Explanation caveat (docs, 2026-11) | Writer rule |
|---|---|---|---|
| Subagent tool name | `Task` tool; `allowedTools` must include `"Task"` | Renamed `Agent` (v2.1.63); `Task` alias remains | Use "Task"; may mention "(now also called Agent)" in explanation only |
| Skill `allowed-tools` | restricts tools available during skill | Docs: pre-approves tools (doesn't hard-restrict) | Only ask "what does it configure/limit" at guide level; never a key hinging on "hard restriction vs pre-approval" |
| Commands vs skills | project commands in `.claude/commands/`; skills in `.claude/skills/` | commands merged into skills; both work | Keep official-sample logic; don't make "commands deprecated" a key or distractor |
| See loaded memory files | `/memory` | `/memory` is an editor/browser; `/context` shows loaded | Use `/memory` as guide says; avoid asking which command *lists* loaded files exclusively |
| Edit non-unique match | fallback: Read + Write | docs: add context or `replace_all` | Key = Read+Write only where other options are clearly worse (e.g. blind retry); don't include "add more context/replace_all" as a distractor |
| Forced tool_choice | `any` = must call some tool; forced `{"type":"tool","name":..}` = specific tool | 400 on newest models + with extended thinking; `auto` + `strict` recommended | Test semantics only; explanation caveat; no model-specific claims in stems |
| Batches multi-turn tools | "no multi-turn tool calling within a single request" | docs less explicit | Use guide wording |
| Batches SLA | 50%, up to 24h, no SLA, `custom_id` | most finish <1h; 100k req/256MB | OK to use; don't assert result ordering facts beyond custom_id |
| Hooks | PostToolUse transforms results before the model; interception hooks block calls (compliance) | exit 2 blocks; `permissionDecision`; `updatedToolOutput` | Keep conceptual; exact field names only if in docs-map [V] and asked at level-1 recall |
| CI structured output | `-p`, `--output-format json`, `--json-schema` | result in `structured_output`; `--bare` recommended for CI | Don't test `--bare` as key; ok in explanation |
| Grep/Glob | purpose split: Grep=content, Glob=paths | absent by default on macOS/Linux/WSL (search via Bash) | Keep purpose split only |
| Explore subagent | isolates verbose discovery, returns summary | read-only; inherits parent model | No "fast model" claims |
| `isError` / error metadata | MCP `isError`; errorCategory/isRetryable are *design conventions* | not protocol fields | Describe errorCategory/isRetryable as recommended metadata, never as MCP-spec fields |
| Not usable as keys or facts | `disable_parallel_tool_use`; batch result types/ordering; Python `HookMatcher` name; `~/.claude/commands/` precise wording | — | forbidden |
| Guide-only (no doc page) | 1.6, 3.5, 4.1, 4.2, 4.6, 5.2, 5.5, part of 5.6 | — | Tag `source-basis:guide`; never cite as docs fact; doc_refs = guide section |

Tie-break rules for ambiguous options (from advisor #2): (a) "most effective **first** step" → cheapest fix that addresses the stated cause; (b) otherwise "most reliable / production-ready" → match safeguard strength to risk (deterministic for financial/identity/compliance; independent review instance, per-file+integration passes are correct even though not cheapest). Heuristics are guide-derived tendencies, not laws: every distractor type has exceptions where the stem's cause matches it — never write a question whose key is the "tempting" option unless the stem makes it clearly correct.
Key positions: randomize; do not infer position patterns from official samples (10/12 are A).
