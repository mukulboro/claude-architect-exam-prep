> ## ERRATA from independent spot-check (research/docs-spotcheck.md) — apply these over anything below
> - Forced `tool_choice` (`any`/`tool`) 400s only on the specific models listed in the docs (Fable 5.1/5.2, Mythos 5.1/5.2, Opus 5.5, Sonnet 5.5) and with manual extended thinking; `auto`/`none` work. The guide still tests forced selection → keep guide semantics in answers; mention the caveat in explanations only.
> - Batches: do NOT assert "cannot run multi-turn tool loops" as a docs fact; the guide states "no multi-turn tool calling within a single request" → use the guide wording (client tools can't be executed mid-request and results returned).
> - Hooks: exit code 2 blocks, `permissionDecision` allow|deny|ask|defer, `updatedToolOutput` confirmed. TS SDK matcher type is `HookCallbackMatcher`; don't assert a Python `HookMatcher` name.
> - Explore subagent: read-only, but it inherits the parent model by default (not a fixed fast model). Don't claim "fast model".
> - `disable_parallel_tool_use`: not verified → don't use as a key.
> - `@import` max depth = 4 hops (confirmed). Grep/Glob absent by default on macOS/Linux/WSL (confirmed).
> - Exam update 2026-12-07: unofficial third-party posts say it covers other exams (Associate/Developer/Architect Professional), not CCAR-F; unconfirmed officially.

# CCAR-F Docs Map (live-doc verified, fetched 2026-11-23)

Index: this file = discrepancies + D1 + D2. Part 2 (`docs-map-part2.md`) = D3, D4, D5, exercises, unverified list.

Legend: `[V url-key]` = verified against live page fetched this session; `[U]` = UNVERIFIED (not seen in fetched text / from memory only).

## URL keys (all fetched live)
| Key | URL |
|---|---|
| SDK-SUB | https://code.claude.com/docs/en/agent-sdk/subagents (platform.claude.com/docs/en/agent-sdk/* returns 307 redirect to code.claude.com) |
| SDK-HOOKS | https://code.claude.com/docs/en/agent-sdk/hooks |
| SDK-SESS | https://code.claude.com/docs/en/agent-sdk/sessions |
| SDK-LOOP | https://code.claude.com/docs/en/agent-sdk/agent-loop |
| SDK-SO | https://code.claude.com/docs/en/agent-sdk/structured-outputs |
| CC-SUB | https://code.claude.com/docs/en/sub-agents |
| CC-HOOKS | https://code.claude.com/docs/en/hooks (first 100k of 294k chars read) |
| CC-MEM | https://code.claude.com/docs/en/memory |
| CC-SKILLS | https://code.claude.com/docs/en/skills |
| CC-MCP | https://code.claude.com/docs/en/mcp (first 100k of 158k chars read) |
| CC-HEAD | https://code.claude.com/docs/en/headless |
| CC-CLI | https://code.claude.com/docs/en/cli-reference |
| CC-MODES | https://code.claude.com/docs/en/permission-modes |
| CC-TOOLS | https://code.claude.com/docs/en/tools-reference |
| CC-CMDS | https://code.claude.com/docs/en/commands |
| API-STOP | https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons |
| API-DEF | https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools |
| API-CALLS | https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls |
| API-PAR | https://platform.claude.com/docs/en/agents-and-tools/tool-use/parallel-tool-use |
| API-STRICT | https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use |
| API-SO | https://platform.claude.com/docs/en/build-with-claude/structured-outputs |
| API-BATCH | https://platform.claude.com/docs/en/build-with-claude/batch-processing |
| MCP-TOOLS | https://modelcontextprotocol.io/specification/latest/server/tools (page is spec 2026-07-28; older 2025-06-18 also fetched) |
| MCP-RES | https://modelcontextprotocol.io/specification/latest/server/resources |

---
# GUIDE-VS-DOCS DISCREPANCIES (read first; ranked by exam risk)

The exam guide is dated July 2026; docs fetched are Nov 2026 (Claude Code ~v2.1.3xx, models Opus 5.5 / Sonnet 5.5 / Fable 5.x). The exam tests the guide's vocabulary; treat these as "know both" items.

1. **Subagent tool renamed Task -> Agent (v2.1.63).** Guide says `allowedTools` must include "Task". Docs: the tool is `Agent`; `Task(...)` still works as an alias; SDK examples use `allowed_tools=[..., "Agent"]`. `tool_use` blocks name it "Agent" (pre-2.1.63: "Task"); the `system:init` tools list still shows "Task". Docs advise matching both names. [V SDK-SUB, CC-SUB]. Exam answer remains "coordinator's allowedTools must include Task/Agent so it can spawn subagents".
2. **Forced tool_choice (`any` / `tool`) is NOT supported on newer models.** API-DEF: "Claude Fable 5.2, Mythos 5.2, Claude Opus 5.5, Claude Sonnet 5.5, Fable 5.1, Mythos 5.1: `any` and `tool` return a 400 error"; use `auto` + strict tool use, or structured outputs (`output_config.format`). Also manual extended thinking (`thinking: {type: "enabled"}`) rejects `any`/`tool`. Adaptive-thinking models accept forced tool use but skip thinking. Guide (4.3, 2.3) assumes forced tool_choice works. [V API-DEF]. Exam: still answer per guide (`any` guarantees a tool call; forced = specific tool), but know the caveat. `none` and `auto` always work.
3. **Structured outputs / JSON outputs exist natively.** Guide frames tool_use + JSON schema as the reliable route. Docs now have (a) `strict: true` on tool definitions (grammar-constrained, guarantees tool `input` matches `input_schema`) and (b) JSON outputs via `output_config.format = {type:"json_schema", schema}` (wire field; Python helper arg `output_format`). Semantic errors (sums, wrong field) still not prevented; docs say "validate content in your own code". Constraints: `additionalProperties:false` required on objects; no min/max numeric/string constraints; no recursive schemas; `oneOf` unsupported (use `anyOf`). [V API-SO, API-STRICT]
4. **Grep and Glob are absent by default on macOS/Linux/WSL.** Guide 2.5 lists Grep/Glob as built-in tools. Docs: Claude Code leaves them out of the default tool set there; Claude uses `find`/`grep` via Bash (embedded bfs/ugrep). They return when named in `--tools`/`--allowedTools` or SDK `allowedTools` (naming either in allowedTools restores both), or when Bash is removed, or a subagent lists them without Bash. Windows: default. Semantics still as guide: Grep = ripgrep content search (modes `files_with_matches` default, `content`, `count`), respects .gitignore; Glob = filename patterns, capped at 100 files, sorted by mtime, does NOT respect .gitignore by default. [V CC-TOOLS]
5. **Edit non-unique fallback.** Guide: "when Edit fails on non-unique match, fall back to Read + Write". Docs: `old_string` must appear exactly once; on multiple matches Claude supplies a longer string with surrounding context to pin one occurrence, or sets `replace_all: true`. Read+Write is not the documented first remedy (still valid when no unique anchor is possible; Write overwrites). Read-before-edit required (older models always; newer models may skip when read wouldn't prompt). [V CC-TOOLS]
6. **Custom commands merged into skills.** `.claude/commands/*.md` still works and Claude can invoke them too; same frontmatter minus `name`/`paths`; skill wins on name clash; to add supporting files convert to `.claude/skills/<name>/SKILL.md`. Guide treats them as separate mechanisms (Q4 answer `.claude/commands/` in repo is still valid). [V CC-SKILLS]
7. **Skills frontmatter has grown.** Guide lists `context: fork`, `allowed-tools`, `argument-hint`. Docs add: `name`, `description`, `when_to_use`, `arguments`, `disable-model-invocation`, `user-invocable`, `disallowed-tools`, `model`, `effort`, `agent` (subagent type for fork; default general-purpose), `background`, `hooks`, `paths`, `shell`. `allowed-tools` = tools usable WITHOUT permission prompt during the invoking turn (not a hard restriction; use `disallowed-tools` to remove). Fork subagent runs in background by default; waits in `-p`/SDK. [V CC-SKILLS]
8. **Subagents CAN spawn subagents (nested), default depth 3.** Guide 1.2/1.3 implies hub-and-spoke with isolated subagents. Docs: nesting allowed up to 3 layers (`CLAUDE_CODE_MAX_SUBAGENT_SPAWN_DEPTH`, 1 disables), concurrency cap 20 (`CLAUDE_CODE_MAX_CONCURRENT_SUBAGENTS`). Subagents spawned from main conversation run in BACKGROUND by default (status `async_launched`). Exam: hub-and-spoke via coordinator remains the best-practice answer. [V SDK-SUB, CC-SUB]
9. **AgentDefinition has many more fields than guide's four.** description (required), prompt (required), tools, model (aliases sonnet/opus/haiku/fable/inherit/full ID) per guide, plus disallowedTools, skills, memory, mcpServers, initialPrompt, maxTurns, background, effort, permissionMode; TS-only autoCompactWindow, omitClaudeMd. `tools` omitted = inherit all subagent-available tools; listing a tool does not pre-approve it. [V SDK-SUB]
10. **New fork primitives.** Subagent `fork` (copies parent conversation; `subagent_type: "fork"`; `/subtask`), `/fork` (copy to background session), `/branch` (branch current conversation, original kept, return via `/resume`), SDK `fork_session`/`forkSession`, CLI `--fork-session` with `--resume`/`--continue`. Guide's "fork_session" = SDK option. [V CC-CMDS, SDK-SESS, CC-CLI, SDK-SUB]
11. **Hooks list is far larger (33 events in Claude Code).** Guide mentions PreToolUse/PostToolUse. Docs: PostToolUse can replace tool output via `hookSpecificOutput.updatedToolOutput` (built-in AND MCP tools, both SDKs); older `updatedMCPToolOutput` = MCP only. PreToolUse `permissionDecision` = allow|deny|ask|defer; `updatedInput` modifies input. Multiple hooks: deny > defer > ask > allow. Exit code 2 = blocking error (PreToolUse blocks call). Python SDK lacks some events (PostToolBatch, SessionStart/End, etc.). Hook types: command, http, mcp_tool, prompt, agent. [V SDK-HOOKS, CC-HOOKS]
12. **`-p` runs: new `--bare` flag recommended for CI.** Skips auto-discovery of hooks, skills, commands, subagents, plugins, MCP servers, auto memory and CLAUDE.md; docs say it will become the default for `-p`. Guide's 3.6 says CLAUDE.md gives CI context: without `--bare`, true; with `--bare`, CLAUDE.md is NOT loaded (use `--append-system-prompt`, `--settings`, `--mcp-config`). Also `-p` loads project hooks and `.mcp.json` servers without trust prompts. [V CC-HEAD, CC-CLI]
13. **`--json-schema` output field is `structured_output`** on the JSON result (check presence before use). Agent SDK: option `outputFormat`/`output_format` = `{type:"json_schema", schema}`; result subtype `error_max_structured_output_retries` when validation never passes; SDK adds an internal `StructuredOutput` tool. [V CC-HEAD, SDK-SO]
14. **Session names.** Guide: `--resume <session-name>`. Docs: `--name`/`-n` sets display name; `claude --resume <name>` or ID or .jsonl path; `/rename`; `/clear [name]`; SDK has `rename_session()`, `tag_session()`. [V CC-CLI, CC-CMDS, SDK-SESS]
15. **`claude -p --continue` semantics.** Plain `--continue` skips sessions created by `-p`/SDK; `-p --continue` includes them. [V CC-CLI]
16. **`/agents` no longer opens an interactive UI** (v2.1.198+): prints a reminder to ask Claude or edit `.claude/agents/`. [V CC-CMDS]
17. **MCP spec moved on**: latest spec 2026-07-28 adds `resultType`, `InputRequiredResult` (multi round-trip), caching (`ttlMs`/`cacheScope`), `subscriptions/listen`. `isError` pattern unchanged, but 2026 text classifies input-validation errors as tool execution errors (isError) not protocol errors, so the model can self-correct. [V MCP-TOOLS]
18. **Tool search (deferred MCP tool loading) is on by default** in Claude Code and SDK; MCP tool schemas load on demand; `ENABLE_TOOL_SEARCH=false` disables. Weakens guide's "18 tools degrade selection" only partially (selection still degrades; context cost reduced). [V CC-MCP partial, SDK-LOOP]
19. **Plan mode extras**: `/plan [description]`, `--permission-mode plan`, Shift+Tab cycle; permission modes now include `auto`, `dontAsk`, `manual` alias. Plan and Explore built-in subagents. [V CC-MODES, CC-SUB]
20. **Batch: not ZDR-eligible, 29-day result retention; `max_tokens: 0` and `stream`, `speed`, `fallbacks` unsupported; multi-turn conversations ARE accepted as input and tool use is supported (guide 4.5: no multi-turn tool calling "within a single request" = the loop cannot execute tools mid-request).** Most batches finish < 1 hour. [V API-BATCH]
21. **Stop reasons: more than two.** end_turn, max_tokens, stop_sequence, tool_use, pause_turn, refusal, model_context_window_exceeded (7). Loop condition per docs: continue while `tool_use` or `pause_turn`. [V API-STOP]
22. **`.mcp.json` env expansion supports `${VAR:-default}`** in command, args, env, url, headers; unset with no default -> literal text + warning. Local scope default lives in `~/.claude.json` under the project path; user scope also `~/.claude.json`. Precedence local > project > user > plugin > claude.ai connectors. [V CC-MCP]
23. **CLAUDE.md**: `@import` depth max 4 hops (docs) ; `CLAUDE.local.md`; AGENTS.md read when no CLAUDE.md; `.claude/rules` frontmatter only field is `paths`; subdirectory CLAUDE.md load lazily. `/memory` edits CLAUDE.md and toggles auto memory; to see loaded files use `/context all` ("Memory files"). Guide says use `/memory` to verify loaded files: docs point to `/context all` for that. [V CC-MEM, CC-CMDS]

---
# DOMAIN 1: AGENTIC ARCHITECTURE & ORCHESTRATION

## 1.1 Agentic loops
Docs: API-STOP, API-CALLS, SDK-LOOP.
Facts:
- stop_reason values: `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal` (HTTP 200, not an error; `stop_details` non-null only here), `model_context_window_exceeded`. [V API-STOP]
- Loop: "keep going while stop_reason is tool_use or pause_turn" (pause_turn = server-tool iteration limit, default 10; append assistant content unchanged, no extra user message). [V API-STOP]
- After tool_use: append assistant `content` unchanged, then ONE user message with one `tool_result` per `tool_use` block, `tool_result` blocks FIRST, any text after; same `tools` array; send results even if tool failed (`is_error: true`). [V API-CALLS]
- Empty `end_turn` after tool results: caused by adding text right after tool_result; send tool_result alone. [V API-STOP]
- Agent SDK loop: Claude responds, SDK runs tools, feeds results back "until it produces a response with no tool calls"; `max_turns`/`maxTurns` and `max_budget_usd` are safety caps (result subtypes `error_max_turns`, `error_max_budget_usd`), final `ResultMessage.subtype == "success"`. [V SDK-LOOP]
Snippet (docs, trimmed): `if response.stop_reason in ("tool_use","pause_turn"): messages.append({"role":"assistant","content":response.content}); ... results=[{"type":"tool_result","tool_use_id":b.id,"content":execute_tool(b.name,b.input)} ...]; messages.append({"role":"user","content":results}); continue` [V API-STOP]
Guide-vs-docs: guide's two values are a subset (add pause_turn, max_tokens, refusal). Docs' own sample uses a `max_steps` guard: iteration caps are fine as a safety net, not primary stop (guide's anti-pattern wording consistent). Disc. #21.

## 1.2 Coordinator-subagent (hub-and-spoke)
Docs: SDK-SUB, CC-SUB.
Facts:
- Subagent = separate agent instance; fresh context; "only its final message returns to the parent"; intermediate tool calls stay inside. [V SDK-SUB]
- Parent-to-subagent channel: "The only content you pass from parent to subagent is the Agent tool's prompt string" (non-fork). Subagent does not receive parent history, tool results, or parent system prompt; it does get project CLAUDE.md (unless `omitClaudeMd`/Explore/Plan) and its own prompt. [V SDK-SUB, CC-SUB]
- Parallelization benefit stated; Claude decides when/how many to spawn based on subagent `description`. [V SDK-SUB]
- Nested spawning allowed (depth 3 default). [V CC-SUB]
Guide-vs-docs: Disc. #8. Docs do not use the words "hub-and-spoke"; that is guide terminology [U].

## 1.3 Subagent invocation, context passing, spawning
Docs: SDK-SUB, CC-SUB, CC-TOOLS.
Facts:
- Tool name now `Agent`; alias `Task`; SDK detection should match both "Task" and "Agent"; `allowed_tools` auto-approves (list `"Agent"`), `tools: Agent` in a subagent/agent file allows spawning; omit Agent to prevent. `Agent(type)` allowlist applies only to an agent run as main thread (`claude --agent`). [V SDK-SUB, CC-SUB]
- AgentDefinition fields: see Disc. #9. [V SDK-SUB]
- Programmatic `agents` override filesystem `.claude/agents/` of same name. `subagent_type` omitted -> built-in `general-purpose`. [V SDK-SUB]
- Parallel: multiple Agent calls in one response (docs: "multiple subagents can run concurrently"); concurrency limit 20; "Concurrent subagent limit reached". Explicit "emit multiple Task calls in one response" wording: [U] not seen verbatim.
- Fork: `subagent_type:"fork"` copies conversation; Agent(fork) deny rule available. [V SDK-SUB]
- Resume subagent: capture `session_id`, parse `agentId:` from Agent tool result, `resume: sessionId` and mention agent ID; same `agents` definition. [V SDK-SUB]
Snippet [V SDK-SUB]:
```python
ClaudeAgentOptions(allowed_tools=["Read","Grep","Glob","Agent"],
  agents={"code-reviewer": AgentDefinition(description="...", prompt="...", tools=["Read","Grep","Glob"], model="sonnet")})
```
Guide-vs-docs: Task->Agent (#1); background-by-default (#8); fork (#10).

## 1.4 Enforcement and handoff
Docs: SDK-HOOKS, CC-HOOKS, CC-MEM (CLAUDE.md "not enforced configuration").
Facts:
- Docs: "Claude treats CLAUDE.md files as context, not enforced configuration"; settings/hook rules "are enforced by the client regardless of what Claude decides". [V CC-MEM] (supports hooks-over-prompts)
- PreToolUse hook can `deny`; denial text goes to Claude as the tool result so it can redirect. [V SDK-LOOP, SDK-HOOKS]
- Prerequisite gating (verified get_customer before process_refund) is not a built-in feature; implement in a PreToolUse hook with state [U as doc statement; design pattern from guide].
- Handoff summaries: no doc page; guide-only [U].
Guide-vs-docs: none beyond hooks expansion.

## 1.5 SDK hooks
Docs: SDK-HOOKS, CC-HOOKS.
Facts:
- Register: `options.hooks = {"PreToolUse": [HookMatcher(matcher="Write|Edit", hooks=[cb])]}`; callback `(input_data, tool_use_id, context)`; returns `{}` = no decision. Block: `{"hookSpecificOutput":{"hookEventName":..., "permissionDecision":"deny","permissionDecisionReason":"..."}}`. [V SDK-HOOKS]
- PreToolUse outputs: `permissionDecision` allow|deny|ask|defer, `permissionDecisionReason`, `updatedInput`. [V SDK-HOOKS] (`defer` ends turn with result `stop_reason: "tool_deferred"`).
- PostToolUse: `additionalContext`; `updatedToolOutput` replaces tool output before Claude sees it (built-in + MCP); `updatedMCPToolOutput` older, MCP only. [V SDK-HOOKS] This is the "normalize before the model processes" mechanism.
- Top-level `systemMessage`, `continue`. Matcher: tool name; `"Write|Edit"` exact list; regex if other chars; MCP names `mcp__<server>__<action>`. [V SDK-HOOKS, CC-HOOKS]
- Shell-command hooks (settings.json): config `{"hooks":{"PreToolUse":[{"matcher":"Bash","hooks":[{"type":"command","command":"..."}]}]}}`; exit 0 ok (stdout JSON parsed), exit 2 = blocking error (stderr = reason; blocks PreToolUse), other = non-blocking. [V CC-HOOKS]
- Hooks run in your process, "don't consume context". `.env` example warns Bash can bypass a Write|Edit matcher. [V SDK-HOOKS]
- Python SDK has fewer events than TS. [V SDK-HOOKS]
Guide-vs-docs: Disc. #11. Guide says hooks "intercept tool results BEFORE the model processes them": verified for PostToolUse `updatedToolOutput`.

## 1.6 Task decomposition (prompt chaining vs dynamic)
Docs: none authoritative fetched beyond `Workflow`/`/batch` skill (parallel decomposition into 5-30 units, CC-CMDS) [V CC-CMDS]. Prompt chaining definitions: [U] (Anthropic "Building effective agents" not fetched).
Guide-vs-docs: new `Workflow` tool/dynamic workflows (https://code.claude.com/docs/en/workflows) not in guide.

## 1.7 Sessions, resumption, forking
Docs: SDK-SESS, CC-CLI, CC-HEAD, CC-CMDS.
Facts:
- Continue = most recent session in cwd; resume = specific session ID (`resume=session_id`); fork = new session with copy of history (`fork_session=True` with `resume`), original unchanged. [V SDK-SESS]
- Fork branches conversation not filesystem (use file checkpointing). [V SDK-SESS]
- Sessions in `~/.claude/projects/<encoded-cwd>/*.jsonl`; local to machine; cross-host needs `SessionStore` or moving file, or "pass captured results into a fresh session's prompt: often more robust". [V SDK-SESS] (supports guide: fresh+summary > stale resume)
- CLI: `-c/--continue`, `-r/--resume <id|name|path>`, `--fork-session` (new ID when resuming), `-n/--name`, `--session-id <uuid>`, `--no-session-persistence` (print only). `claude -p ... --output-format json | jq -r .session_id` then `--resume "$id"`. [V CC-CLI, CC-HEAD]
- Python `ClaudeSDKClient` auto-tracks session; TS `continue: true`. [V SDK-SESS]
- Docs do not state "inform agent of changed files on resume": guide advice [U].

---
# DOMAIN 2: TOOL DESIGN & MCP

## 2.1 Tool descriptions
Docs: API-DEF.
Facts:
- "Provide extremely detailed descriptions. This is by far the most important factor in tool performance": what it does, when to use (and not), parameter meanings, caveats; at least 3-4 sentences. [V API-DEF]
- Consolidate related operations into fewer tools with `action` param; namespace names (`github_list_prs`); return high-signal responses only. [V API-DEF]
- `input_examples` optional field (schema-validated; ~100-200 tokens each). [V API-DEF]
- Name regex `^[a-zA-Z0-9_-]{1,128}$`. [V API-DEF]
Guide-vs-docs: docs recommend consolidating tools; guide recommends splitting a generic tool into purpose-specific tools (2.1 S). Both aim at clear contracts; exam follows guide (split generic analyze_document). Flag: docs lean toward fewer, action-parameterized tools.

## 2.2 Structured MCP errors
Docs: MCP-TOOLS, API-CALLS.
Facts:
- MCP: two mechanisms: protocol errors (JSON-RPC, e.g. -32602 unknown tool/malformed) vs tool execution errors in result with `isError: true` (API failures, input validation, business logic). Clients SHOULD give execution errors to the model for self-correction. [V MCP-TOOLS]
- Example: `{"result":{"content":[{"type":"text","text":"Invalid departure date: must be in the future..."}],"isError":true}}` [V MCP-TOOLS]
- Claude API `tool_result` uses `is_error: true`; "write instructive error messages... include what went wrong and what Claude should try next" (e.g. "Rate limit exceeded. Retry after 60 seconds."); limit retries in your loop. [V API-CALLS]
- errorCategory / isRetryable fields are NOT in the MCP spec; they are application-level conventions inside the content text/structuredContent [V by absence in MCP-TOOLS]. `structuredContent` + `outputSchema` exist for structured results. [V MCP-TOOLS]
Guide-vs-docs: Disc. #17. Guide's `retriable`/`isRetryable` and `errorCategory` are guide conventions, not protocol fields. Guide says "`retriable: false`" in one place and "isRetryable" in another: inconsistent spelling inside guide.

## 2.3 Tool distribution & tool_choice
Docs: API-DEF, CC-SUB, SDK-SUB.
Facts:
- tool_choice: `auto` (default with tools), `any` (must use one of the tools), `tool` (forces named: `{"type":"tool","name":"get_weather"}`), `none` (default without tools). [V API-DEF]
- With `any`/`tool`, response starts with tool_use (no text before). Forced tool skips thinking. [V API-DEF]
- Restrictions: manual extended thinking + `any`/`tool` = error; several 2026 models reject forced tool use with 400. Disc. #2. [V API-DEF]
- `tool_choice` change invalidates cached message blocks (tools/system stay cached). [V API-DEF]
- Subagent tool scoping: `tools` allowlist / `disallowedTools`; both set -> disallowed wins; MCP patterns `mcp__server__*`. [V SDK-SUB, CC-TOOLS]
- "Be selective with tools. Every tool definition takes context space." [V SDK-LOOP]
- Count thresholds (18 vs 4-5): guide-only [U].
- `disable_parallel_tool_use`: [U] not seen in fetched text (page API-PAR first section read only).

## 2.4 MCP in Claude Code
Docs: CC-MCP, SDK-LOOP, MCP-RES.
Facts:
- Scopes/storage table: local (default; current project; `~/.claude.json`), project (`.mcp.json` in root; team via VCS), user (`~/.claude.json`, all projects). Precedence local > project > user > plugin > claude.ai connectors; whole entry wins, no field merging. [V CC-MCP]
- Env expansion `${VAR}` and `${VAR:-default}` in command, args, env, url, headers. Example in .mcp.json: `"headers":{"Authorization":"Bearer ${API_KEY}"}`. [V CC-MCP]
- `claude mcp add --transport http|sse|stdio --scope local|project|user --env K=V --header ...`. [V CC-MCP]
- Project-scope servers need approval in interactive mode; `claude mcp reset-project-choices`; in `-p`/SDK no prompt, loaded without asking. [V CC-MCP]
- Tool naming `mcp__<server>__<tool>`; used in permissions, allowed-tools, subagent tools, hook matchers. [V CC-MCP]
- Tool search defers MCP schemas by default; `ENABLE_TOOL_SEARCH=false`. [V CC-MCP, SDK-LOOP]
- MCP resources: `resources/list`, `resources/read`, `resources/templates/list`; fields uri, name, title, description, mimeType, size; `listChanged`/`subscribe` capabilities; not-found = JSON-RPC -32602. Claude Code tools `ListMcpResourcesTool`, `ReadMcpResourceTool`. [V MCP-RES, CC-TOOLS]
- `/mcp` manages connections; `--mcp-config`, `--strict-mcp-config`. [V CC-CMDS, CC-CLI]
Guide-vs-docs: guide says "user-level `~/.claude.json`" for personal; correct; docs also have "local" scope (private per project, also in ~/.claude.json) which guide omits. Disc. #18, #22. `@`-mention of resources / MCP-resources section of CC-MCP: [U] beyond 100k chars.

## 2.5 Built-in tools
Docs: CC-TOOLS.
Facts:
- Tool names (exact): `Agent`, `Bash`, `Edit`, `Glob`, `Grep`, `Read`, `Write`, `NotebookEdit`, `WebFetch`, `WebSearch`, `Skill`, `ToolSearch`, `EnterPlanMode`, `ExitPlanMode`, `AskUserQuestion`, `TaskCreate/TaskUpdate/TaskList/TaskGet` (TodoWrite disabled by default), `LSP`, `Monitor`, `Workflow`, `ListMcpResourcesTool`, `ReadMcpResourceTool`. [V CC-TOOLS]
- Edit: exact string replace, no regex/fuzzy; `old_string` must match exactly and appear exactly once, else longer context or `replace_all: true`; read-before-edit rules. [V CC-TOOLS]
- Write: "Creates or overwrites files." [V CC-TOOLS]
- Grep: ripgrep, modes files_with_matches/content/count, `glob`/`type` filters, multiline option; respects .gitignore. Glob: max 100 results by mtime; ignores .gitignore by default. [V CC-TOOLS]
- Read-only tools (Read, Glob, Grep, read-only MCP) can run concurrently; Edit/Write/Bash sequential. [V SDK-LOOP]
Guide-vs-docs: Disc. #4, #5.
