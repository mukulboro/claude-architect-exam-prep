# CCAR-F Docs Map, Part 2 (D3, D4, D5, exercises, unverified list)
Index and URL keys: see `docs-map.md` (discrepancy list #1-#23 is there). Legend: `[V key]` verified live 2026-11-23; `[U]` unverified.

---
# DOMAIN 3: CLAUDE CODE CONFIGURATION & WORKFLOWS

## 3.1 CLAUDE.md hierarchy, @import, rules
Docs: CC-MEM, CC-CMDS.
Facts:
- Load order (broad to specific): Managed policy (macOS `/Library/Application Support/ClaudeCode/CLAUDE.md`), User `~/.claude/CLAUDE.md` (only you, all projects), Project `./CLAUDE.md` or `./.claude/CLAUDE.md` (team via VCS), Local `./CLAUDE.local.md` (gitignore; personal per project). [V CC-MEM]
- CLAUDE.md in directories ABOVE cwd load at launch and are concatenated (not overriding), root-down so closer files are read last; subdirectory CLAUDE.md under cwd load on demand when Claude reads/writes/edits a file there. [V CC-MEM]
- `@path/to/import` syntax; relative paths resolve relative to the importing file; recursive imports "maximum depth of four hops"; imports inside code spans/blocks not parsed; imports do not reduce context cost; external (outside working dir) imports in project files need one-time approval. [V CC-MEM]
- `.claude/rules/*.md` discovered recursively; rules without `paths` load at launch with same priority as `.claude/CLAUDE.md`; user-level rules `~/.claude/rules/` load before project rules. [V CC-MEM]
- Size: target < 200 lines per CLAUDE.md. [V CC-MEM]
- `/memory`: "Edit CLAUDE.md files, enable or disable auto memory, and view auto memory entries." To confirm what loaded: `/context all` -> "Memory files". `/init` generates CLAUDE.md. `claudeMdExcludes` setting skips files. [V CC-CMDS, CC-MEM]
- `InstructionsLoaded` hook fires when a CLAUDE.md/rules file loads. [V SDK-HOOKS]
- Auto memory (MEMORY.md, first 200 lines/25KB) and AGENTS.md support are new. [V CC-MEM]
Guide-vs-docs: Disc. #23. Guide says "use /memory to verify which memory files are loaded": /memory is mainly an editor; `/context all` lists loaded memory files. Teammate-not-receiving-instructions scenario (user-level) matches docs ("Only you").

## 3.2 Slash commands and skills
Docs: CC-SKILLS.
Facts:
- Locations: Enterprise (managed), Personal `~/.claude/skills/<name>/SKILL.md`, Project `.claude/skills/<name>/SKILL.md`, nested `<subdir>/.claude/skills/`, plugin `/plugin-name:skill-name`. Precedence enterprise > personal > project; plugin namespaced. [V CC-SKILLS]
- Commands: `.claude/commands/` files still work, merged into skills; skill wins on name clash. User-scoped `~/.claude/commands/`: [U] (not seen verbatim, implied by merger).
- Frontmatter: see Disc. #7. `context: fork` = "runs the skill content as the prompt of a new subagent of type `agent`" (default general-purpose; e.g. `agent: Explore`); subagent "doesn't see your conversation history"; only for skills with explicit tasks. [V CC-SKILLS]
- `argument-hint: [issue-number]` is an autocomplete hint; `$ARGUMENTS`, `$ARGUMENTS[N]`/`$N`, named via `arguments`; if no placeholder, `ARGUMENTS: <value>` appended. [V CC-SKILLS]
- `allowed-tools` pre-approves tools during invoking turn, clears next message (not a restriction). [V CC-SKILLS]
Snippet [V CC-SKILLS]:
```yaml
---
name: deep-research
description: Research a topic thoroughly
context: fork
agent: Explore
allowed-tools: Read Grep Glob
argument-hint: [topic]
---
Research $ARGUMENTS thoroughly: ...
```
- Skills vs CLAUDE.md: docs say CLAUDE.md for always-on facts; multi-step procedures or part-of-codebase rules move to a skill or path-scoped rule. [V CC-MEM]
Guide-vs-docs: Disc. #6, #7. Guide's "personal variants with different names" is consistent: same-name personal beats project (enterprise > personal > project).

## 3.3 Path-specific rules
Docs: CC-MEM.
Facts:
- Frontmatter `paths:` YAML list (or comma-separated string), the ONLY field read. Example `paths: ["src/api/**/*.ts"]`; patterns relative to rule's base dir; brace expansion `src/**/*.{ts,tsx}` supported; `**/*.test.ts` etc. [V CC-MEM]
- Loads when Claude uses Read/Write/Edit on a matching file (also single-file `cat`/`head` Bash reads). Unparseable frontmatter -> loads as unscoped. [V CC-MEM]
- Docs prefer path-scoped rules for "instructions that matter for only part of the codebase". [V CC-MEM]
- Guide example `paths: ["terraform/**/*"]` fits docs syntax. [V]
Guide-vs-docs: none material. Note skills also now accept `paths` (conditional activation). [V CC-SKILLS]

## 3.4 Plan mode vs direct; Explore subagent
Docs: CC-MODES, CC-SUB, CC-TOOLS, CC-CMDS.
Facts:
- Plan mode: "researches and proposes changes without making them... Edits stay blocked until you approve the plan." Enter: `Shift+Tab` cycle, `/plan [description]`, `claude --permission-mode plan`; default via `permissions.defaultMode: "plan"`. Approval options: auto mode / auto-accept edits, manually approve edits, keep planning; `Ctrl+G` edit plan. Tools `EnterPlanMode`/`ExitPlanMode`. [V CC-MODES, CC-TOOLS]
- Modes: default (alias manual), acceptEdits, plan, auto, dontAsk, bypassPermissions. [V CC-MODES]
- Built-in subagents: Explore (read-only, Write/Edit denied; file discovery, search; thoroughness quick/medium/very thorough; starts without CLAUDE.md and git status), Plan (read-only, research during plan mode), general-purpose. [V CC-SUB]
- Direct-vs-plan decision criteria: guide-only [U].
Guide-vs-docs: Disc. #19. Explore model detail (runs on parent/Opus alias) not in guide.

## 3.5 Iterative refinement
Docs: no authoritative page fetched. All of (I/O examples, TDD, interview pattern, batching issues) [U]. Candidate: https://code.claude.com/docs/en/best-practices (not fetched). `AskUserQuestion` tool exists for interview-style clarification [V CC-TOOLS].

## 3.6 CI/CD integration
Docs: CC-HEAD, CC-CLI, GitHub Actions https://code.claude.com/docs/en/github-actions [U, not fetched].
Facts:
- `claude -p "prompt"` / `--print`; exit 0 on success, non-zero on failure; stdin pipe capped at 10MB; in print mode there are no interactive prompts. [V CC-HEAD]
- `--output-format text|json|stream-json`; json result has `result`, `session_id`, usage, `total_cost_usd`; `--json-schema '<schema>'` with json -> `structured_output` field (absent if no valid output; invalid schema -> exit with error). `format` keyword treated as annotation. stream-json needs `--verbose` (and `--include-partial-messages` for deltas). [V CC-HEAD, CC-CLI]
- `--allowedTools "Bash,Read,Edit"` pre-approves; `--permission-mode dontAsk` for locked-down CI; `--max-turns`, `--max-budget-usd`; `--append-system-prompt`; `--bare` (recommended for scripted calls). Disc. #12. [V CC-HEAD, CC-CLI]
- Resume: `--continue`, `--resume <session_id>`. [V CC-HEAD]
- Independent review > self-review, include prior findings: guide concepts [U]; docs have `/code-review` skill and `ReportFindings` tool (structured findings with file, summary, failure scenario, optional category) [V CC-CMDS, CC-TOOLS].
Snippet [V CC-HEAD]:
```bash
claude -p "Extract the main function names from auth.py" --output-format json \
  --json-schema '{"type":"object","properties":{"functions":{"type":"array","items":{"type":"string"}}},"required":["functions"]}' | jq '.structured_output'
```
Guide-vs-docs: Disc. #12, #13.

---
# DOMAIN 4: PROMPT ENGINEERING & STRUCTURED OUTPUT

## 4.1 Explicit criteria / false positives
Docs: prompting best-practices pages not fetched. [U] for all (explicit criteria, severity examples, disabling categories). `/code-review` effort levels exist [V CC-CMDS]. Guide concepts are exam-authoritative.

## 4.2 Few-shot
Docs: [U] (https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/* not fetched). Related verified: tool `input_examples` (2-3 valid example inputs; schema-validated) for tool-call format. [V API-DEF]

## 4.3 Structured output via tool use + JSON schema
Docs: API-DEF, API-STRICT, API-SO, SDK-SO.
Facts:
- tool_choice modes and caveats: Disc. #2; recommended combo on supporting models: `tool_choice:{"type":"any"}` + `strict:true` ("guarantee both that one of your tools is called and that inputs strictly follow your schema"). On models rejecting forced use: `auto` + strict, or JSON outputs. [V API-DEF]
- `strict: true` top-level on tool definition; guarantees `input` matches `input_schema` and `name` valid (grammar-constrained sampling). Requires `additionalProperties:false` objects; tool schemas cached 24h. [V API-STRICT, API-SO]
- JSON outputs: `output_config.format` = `{"type":"json_schema","schema":{...}}`; JSON appears in text content block; guarantees valid JSON, correct types, required fields. [V API-SO]
- Schema support: enum/const, anyOf/allOf (limited), $ref/$defs, required, formats date-time/date/email/uri/uuid etc.; NOT: recursive schemas, oneOf, numeric min/max, minLength/maxLength, minItems>1, additionalProperties other than false. 400 on unsupported. [V API-SO]
- Semantic correctness is not guaranteed ("validate content in your own code"); guide 4.3/4.4 claim matches. [V API-SO inferred; exact "semantic" sentence not on fetched part -> partially U]
- Nullable/optional fields to avoid fabrication, `"other"`+detail enum, `unclear` value: guide design advice [U]. Docs tip (SDK-SO): "If the task might not have all the information your schema requires, make those fields optional." [V SDK-SO]
- Agent SDK: `outputFormat`/`output_format` `{type:"json_schema", schema}`, `structured_output` on result, retries on mismatch, `error_max_structured_output_retries`; Zod `z.toJSONSchema(..., {target:"draft-7"})`, Pydantic `model_json_schema()`. [V SDK-SO]
Guide-vs-docs: Disc. #2, #3.

## 4.4 Validation / retry / feedback loops
Docs: SDK-SO (SDK re-prompts on validation mismatch), API-CALLS (is_error loop; "limit how many retries").
Facts:
- Retry-with-error-feedback, retry futility when info absent, `detected_pattern`, `calculated_total` vs `stated_total`, `conflict_detected`: guide patterns [U] (no doc page).
- SDK validation retry exists but terminal failure subtype is `error_max_structured_output_retries`. [V SDK-SO]

## 4.5 Message Batches
Docs: API-BATCH.
Facts:
- 50% of standard prices (all usage). [V API-BATCH]
- Limit: 100,000 requests or 256 MB per batch, whichever first. [V API-BATCH]
- Processing: "most batches completing within 1 hour"; results available when all done or after 24 hours; "Batches expire if processing does not complete within 24 hours." Results downloadable 29 days after creation. No latency SLA statement beyond that (guide: "no guaranteed latency SLA" -> consistent with expiry wording; exact "no SLA" phrase [U]). [V API-BATCH]
- Endpoint `POST /v1/messages/batches` body `{"requests":[{"custom_id":"...","params":{model,max_tokens,messages}}]}`; `custom_id` regex `^[a-zA-Z0-9_-]{1,64}$`, unique. Poll `processing_status == "ended"`. [V API-BATCH]
- Supported in batch: vision, tool use incl. server tools, system messages, multi-turn conversations, extended thinking, most betas. NOT supported: `stream: true`, `speed`, `fallbacks`, `max_tokens: 0`. [V API-BATCH]
- Because each request is independent, a batch cannot run a tool loop (no mid-request tool execution by your code): guide's "no multi-turn tool calling within a single request" [V inferred; docs do not state this phrase].
- 1-hour cache duration recommended with batches sharing context. [V API-BATCH]
- Result types (succeeded/errored/canceled/expired), results order not guaranteed (match by custom_id), results_url JSONL, cancel: [U] (not in fetched text; known from API reference).
- Not ZDR-eligible; Workspace-scoped; may slightly exceed spend limits. [V API-BATCH]
Guide-vs-docs: Disc. #20. Guide's 100-doc/SLA arithmetic (4-hour windows for 30h SLA) is guide math [U].

## 4.6 Multi-instance / multi-pass review
Docs: no direct doc page [U]. Related: independent subagent context (fresh window) [V SDK-SUB]; `/code-review` skill, `ultra` multi-agent cloud review; `/simplify` [V CC-CMDS]; skill `context: fork` for isolated review [V CC-SKILLS].

---
# DOMAIN 5: CONTEXT MANAGEMENT & RELIABILITY

## 5.1 Conversation context
Docs: SDK-LOOP, CC-CMDS.
Facts:
- Context accumulates (system prompt, tools, history, tool IO); large tool outputs consume thousands of tokens; automatic compaction summarizes older history; `compact_boundary` system message; "specific instructions from early in the conversation may not be preserved. Persistent rules belong in CLAUDE.md" (re-injected every request). Custom compaction guidance in CLAUDE.md; `PreCompact` hook (`trigger` manual|auto); `/compact [instructions]` manual. [V SDK-LOOP, CC-CMDS]
- Case-facts block / lost-in-the-middle / trim tool outputs: guide advice [U]. Docs: design tool responses to return only high-signal fields. [V API-DEF]
- `/context [all]` shows context usage; `/clear [name]` new conversation; `/autocompact` window; `--autocompact`. [V CC-CMDS, CC-CLI]
- Complete history must be sent each API request: Messages API stateless [U verbatim; consistent with API-CALLS loop].

## 5.2 Escalation / ambiguity
Docs: none (business-policy design) [U]. Related: `AskUserQuestion`, `defer` PreToolUse decision, `PermissionRequest` hook [V SDK-HOOKS, CC-TOOLS].

## 5.3 Error propagation across agents
Docs: SDK-SUB, SDK-LOOP, API-CALLS.
Facts:
- Subagent API errors (rate limit) are not delivered as its result; background vs foreground behavior at https://code.claude.com/docs/en/sub-agents#api-errors-in-subagents [V SDK-SUB pointer; details U].
- `maxTurns` reached -> output marked partial; resume subagent to continue (needs v2.1.246+ marking). [V SDK-SUB]
- Budget: "Budget limit reached" refuses new subagents; `Concurrent subagent limit reached`. [V SDK-SUB]
- Structured error context (failure type, attempted query, partial results), access failure vs empty result: guide pattern [U]; MCP: tool exec errors `isError:true` vs successful empty content [V MCP-TOOLS inferred].
- Result subtypes: success, error_max_turns, error_max_budget_usd, error_during_execution, error_max_structured_output_retries; all carry cost/usage/session_id. [V SDK-LOOP]

## 5.4 Large codebase exploration
Docs: SDK-LOOP, CC-SUB, CC-CMDS.
Facts:
- "Use subagents for subtasks. A subagent returns only its final response, so your main agent's context grows by a summary." [V SDK-LOOP]
- Explore subagent read-only for discovery. [V CC-SUB]
- `/compact` and auto-compaction; scratchpad files / manifests for crash recovery: guide patterns [U]. Docs analogue: `memory` field on subagents (`user|project|local`) and auto memory MEMORY.md. [V SDK-SUB, CC-MEM]
- `/batch` skill: decomposes into 5-30 units, one background subagent per unit in worktrees. `isolation: worktree`. [V CC-CMDS, CC-SUB]
- Session crash -> `error_during_execution`; resume via session ID. [V SDK-LOOP]

## 5.5 Human review / confidence calibration
Docs: none (evaluation methodology) [U].

## 5.6 Provenance
Docs: Claude API Citations / search_result blocks (`search_result` content type in tool_result is [V API-CALLS]); full citations page not fetched [U]. Claim-source mappings, conflict annotation, dates: guide patterns [U].

---
# OFFICIAL EXERCISES: key doc anchors
- Ex1: loop (API-STOP/API-CALLS); `isError`/`is_error` (MCP-TOOLS, API-CALLS); PreToolUse hook (SDK-HOOKS).
- Ex2: memory/rules (CC-MEM), skills `context: fork` + `allowed-tools` (CC-SKILLS), `.mcp.json` + `${VAR}` + `~/.claude.json` (CC-MCP), plan mode (CC-MODES).
- Ex3: strict tools / `output_config.format` (API-STRICT, API-SO); batch (API-BATCH).
- Ex4: Agent tool + `allowed_tools` incl. "Agent" (SDK-SUB); results with `parent_tool_use_id` to follow subagent messages (SDK-SUB, CC-HEAD).

# OFFICIAL SAMPLE-QUESTION NOTES (vs docs)
- Q4 (.claude/commands/ in repo): still valid; skills at `.claude/skills/` are the modern equivalent.
- Q10 (`claude -p`): valid; add `--bare` for CI reproducibility.
- Q11 (batch overnight vs sync pre-merge): consistent with "most < 1 hour, up to 24h".
- Q9 (scoped verify_fact tool): consistent with `tools` allowlist + `mcp__` patterns.

# CONSOLIDATED UNVERIFIED LIST (needs a second crawl if used for question writing)
1. Prompt-engineering pages (explicit criteria, few-shot, multi-pass review, extended thinking vs self-review).
2. Batch results API details (result types, ordering, results_url, cancel).
3. `disable_parallel_tool_use` and parallel tool_choice interplay (API-PAR beyond execution semantics).
4. `claude-code/github-actions` and best-practices pages (3.5, 3.6 CI specifics).
5. Verbatim "emit multiple Agent calls in one response" for parallel subagents.
6. CC-HOOKS sections past char 100,000 (full PreToolUse/PostToolUse decision tables; SDK-HOOKS covers them for SDK).
7. CC-MCP sections past char 100,000 (resources via `@`, MCP output limits).
8. `~/.claude/commands/` user-scope wording; Citations page; stratified-sampling and escalation (non-doc topics).
9. Claude Code and model version numbers will drift; every fact here is date-stamped 2026-11-23.
