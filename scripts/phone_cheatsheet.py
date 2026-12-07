#!/usr/bin/env python3
"""Build a phone-sized PDF cheat sheet / flashcard deck (one card per page).

Usage:  uv run python scripts/phone_cheatsheet.py [out.pdf]
Needs Google Chrome (headless) to print the HTML to PDF.
All content is original study material; nothing here is real exam content.
"""
from __future__ import annotations

import html
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "docs" / "ccarf-phone-cheatsheet.pdf"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
sheet = json.loads((ROOT / "content/cheatsheet/sheet.json").read_text())


def rich(t: str) -> str:
    t = html.escape(t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<b>\1</b>", t)
    return t


def ul(items, cls=""):
    out = []
    for i in items:
        m = re.match(r"^Wrong:\s*(.*)$", i, re.S)
        if m:
            out.append(f'<li class="wrong"><b>Wrong</b> {rich(m.group(1))}</li>')
        else:
            out.append(f"<li>{rich(i)}</li>")
    return f'<ul class="{cls}">' + "".join(out) + "</ul>"


cards: list[dict] = []  # {kind, section, html}


def add(kind, section, body):
    cards.append({"kind": kind, "section": section, "html": body})


# ---------------------------------------------------------------- front matter
add("ref", "Start", """
<h1>CCAR-F<br>phone cheat sheet</h1>
<p>One card per page. Swipe. Built for the last night.</p>
<ul>
<li><b>Part 1</b> How hard questions work (read first)</li>
<li><b>Part 2</b> Twin showdowns: two good answers, what decides</li>
<li><b>Part 3</b> Symptom to fix ladders and traps</li>
<li><b>Part 4</b> Facts by domain, guide vs docs</li>
<li><b>Part 5</b> Drill: clue on the front page, answer on the next. Cover the answer, say it out loud, swipe.</li>
</ul>
<p class="small">Original study notes. No real exam questions. Where the guide and the current docs differ, pick the guide's wording on the exam.</p>
""")

add("ref", "Part 1 · Method", """
<h2>Exam day in 60 seconds</h2>
""" + ul([
    "**60 questions, 120 minutes**, 4 of 6 scenarios drawn at random. Pass is 720 of 1000.",
    "**No guessing penalty.** Answer everything, including flagged ones.",
    "Pass 1: ~1.4 min per question. Unsure after ~90 s? **Flag and move on.** Pass 2 on flags. Keep ~10 min spare.",
    "**Read the question sentence first**, then the scenario for facts. The deciding fact is buried, never in the first line.",
    "Multi-select: pick **exactly** the number asked.",
    "The first 10 questions often feel hard (one passer flagged 7 of 10). Normal. Keep going.",
    "Do not change an answer without a concrete reason from the stem.",
    "Candidates report: no VPN, clear desk, one monitor, no watch, phone away.",
]))

add("ref", "Part 1 · Method", """
<h2>How the hard ones are built</h2>
""" + ul([
    "All four options are **real, correct practices**. Each one fails exactly **one stated constraint**.",
    "You are not asked 'what is good'. You are asked **'which good practice fits THIS failure'**.",
    "Two options die fast. The last two are close and turn on a qualifier: **first, most reliable, cheapest, without, already tried**.",
    "Wrong answers sound enterprise-grade, thorough, or pragmatic. The right one often follows the guide's 'avoid / instead of'.",
    "A teammate's proposal quoted in the stem is often wrong. Often, not always.",
    "Topics are blended: one question mixes, say, hooks + tool descriptions + escalation.",
    "Official practice is 'what is X'. Real is 'it fails because Y, what is the right fix'.",
]))

add("ref", "Part 1 · Method", """
<h2>4-step method for any question</h2>
<ol class="steps">
<li><b>Name the failed layer.</b> Prompt, tool description, enforcement code, context, config scope, schema, or workflow design? Use the evidence in the stem (log line, number, who owns it).</li>
<li><b>Find what is already done.</b> 'We already added examples' means the answer is the NEXT rung, unless the earlier fix targeted the wrong cause.</li>
<li><b>Read the qualifier.</b> First step? Most reliable? Lowest cost? Blocking or overnight? Shared with the team?</li>
<li><b>Test each option:</b> does it HOLD, break NOW, or break LATER under the stem's constraint? Pick the one that works without relying on model judgment, uses a documented mechanism, and is proportionate.</li>
</ol>
<p class="small">If two options survive: the cheaper one for 'first step'; the stronger safeguard for 'most reliable' when money, identity or compliance is involved.</p>
""")

add("ref", "Part 1 · Method", """
<h2>Qualifier decoder</h2>
<table>
<tr><td><b>most effective FIRST step</b></td><td>Cheapest fix for the stated cause. Descriptions, criteria, examples, config. Not a classifier, router, bigger model, new infra.</td></tr>
<tr><td><b>most RELIABLE / production-ready</b></td><td>Safeguard strength matches the risk. Code enforcement for money, identity, compliance. Independent reviewer. Per-file + integration passes.</td></tr>
<tr><td><b>MUST / guarantee / regardless</b></td><td>Programmatic: hook or prerequisite gate. Prompts and few-shot only lower the error rate.</td></tr>
<tr><td><b>already tried X</b></td><td>Next rung of the ladder. Not X again, not X bigger.</td></tr>
<tr><td><b>someone is waiting / pre-merge</b></td><td>Synchronous. Batch can take up to 24 h.</td></tr>
<tr><td><b>whole team / every developer</b></td><td>Project scope, committed to git. Not user scope.</td></tr>
<tr><td><b>root cause / most likely</b></td><td>The component whose decision was wrong, not the one that showed the symptom.</td></tr>
<tr><td><b>cost reduction</b></td><td>Batch only the non-blocking part. Refine the prompt on a small sample first.</td></tr>
</table>
""")

for i, chunk in enumerate([sheet["rules"][:5], sheet["rules"][5:]]):
    n = i * 5
    add("ref", "Part 1 · Method", f"<h2>10 rules that decide most questions ({i+1}/2)</h2><ol class='steps' start='{n+1}'>" +
        "".join(f"<li><b>{rich(r['t'])}</b><br>{rich(r['d'])}</li>" for r in chunk) + "</ol>")

# ---------------------------------------------------------------- twin showdowns
TWINS = [
    ("Hook / gate vs better prompt",
     "A rule that must hold every time (refund, identity, spend cap, compliance); or the stem says the model keeps skipping a step despite instructions.",
     "The model misunderstands a judgment call (when to escalate, what counts as a bug) and nothing is being 'violated' deterministically. Then criteria + few-shot are the fix and a hook is overkill."),
    ("Pre-call interception hook vs PostToolUse hook",
     "**Interception**: block or redirect an action before it runs (refund over a limit goes to a human).",
     "**PostToolUse**: reshape or trim a tool RESULT before the model sees it (mixed date formats, huge payloads)."),
    ("Rewrite tool description vs prerequisite gate",
     "**Description**: the model picks the WRONG tool or misuses one. Evidence: vague one-line descriptions, overlapping tools.",
     "**Gate**: it picks the right tool but at the wrong TIME (acts before identity is verified)."),
    ("Explicit criteria vs few-shot examples",
     "**Criteria**: say what to report and what to skip. First fix for false positives or inconsistent decisions.",
     "**Few-shot**: ambiguous edge cases, format consistency, null cases. Shows the decision and the reason. Neither enforces a rule."),
    ("Retry with error vs make field nullable",
     "**Retry (document + failed output + specific error)**: the information IS in the source but was extracted wrongly or in the wrong format.",
     "**Nullable / null**: the information is NOT in the source. Retrying cannot recover it and invites made-up values."),
    ("Tool-use schema vs validation + retry",
     "**Schema**: removes SYNTAX errors (broken JSON, wrong types).",
     "**Validation + retry**: SEMANTIC errors (totals do not add up, value in wrong field). A valid schema can still hold wrong content."),
    ("Batch API vs synchronous",
     "**Batch**: 50% cheaper, up to 24 h, no latency SLA. Overnight, weekly, non-blocking. Match with `custom_id`; resubmit only failures.",
     "**Synchronous**: anyone is waiting (pre-merge check, live agent). Also anything needing multi-turn tool calling in one request."),
    ("Case-facts block vs summary",
     "**Case-facts block** outside the history: ids, amounts, dates that must survive. Summaries blur numbers.",
     "**Summary / `/compact`**: shrinks narrative. Still degraded after compacting? Fresh session with a structured summary."),
    ("Structured handoff vs fresh session vs resume",
     "**Structured handoff**: to a human (customer, root cause, actions taken, recommendation).",
     "**`--resume`** when the old context is still valid. **Fresh + summary** when tool results are stale. **`fork_session`** to compare two approaches from one baseline."),
    ("CLAUDE.md vs `.claude/rules/` vs skill",
     "**CLAUDE.md**: always-on rules. Project file = shared in git. User file = personal only. **Rules with `paths:`**: conventions for matching files spread across dirs (test files everywhere).",
     "**Skill**: on-demand workflow (`context: fork` to isolate noisy output). Not for always-on conventions."),
    ("Project scope vs user scope",
     "**Project** (committed): `CLAUDE.md`, `.mcp.json`, `.claude/commands`, skills. Anything the team must share. Secrets via `${ENV_VAR}`.",
     "**User** (`~/.claude/...`, `~/.claude.json`): personal or experimental. Teammates will not get it."),
    ("Per-file + integration pass vs bigger window vs voting",
     "**Per-file passes + one cross-file integration pass**: big PR with uneven depth or contradictory comments.",
     "Bigger context does not fix attention quality. Voting or repeated runs suppress real finds. Both are traps."),
    ("Independent reviewer vs self-review / extended thinking",
     "**Fresh instance** with only the diff and the criteria. It does not share the generator's reasoning.",
     "Same session keeps its own blind spots. Extended thinking does not make it independent."),
    ("Fix the coordinator vs fix the subagent",
     "Report misses topics but subagent logs show they did what they were told: **coordinator decomposition** was too narrow.",
     "A subagent returned bad or partial output for its own scope: fix THAT subagent (or retry locally if transient)."),
    ("Scoped tool on the agent vs routing via coordinator",
     "Frequent, simple need (most verifications are quick fact checks): give a **narrow scoped tool** (`verify_fact`).",
     "Rare, complex need: keep it on the **coordinator path**. Do not hand over full search tools."),
    ("Retry locally vs propagate the error",
     "**Transient** failure (timeout, rate limit): retry inside the subagent first.",
     "Still failing: **propagate structured context** (what failed, what was tried, partial results, alternatives). Coordinator continues with a coverage-gap note. Never silent empty success, never abort everything."),
    ("Plan mode vs direct execution",
     "**Plan mode**: unclear scope, many files, architecture, several valid approaches. Explore subagent keeps searches out of context.",
     "**Direct**: small, well-defined change (clear stack trace, one function)."),
    ("Fixed pipeline vs adaptive decomposition",
     "**Fixed**: the same steps every time, or a rule demands the order.",
     "**Adaptive**: next steps depend on what is found (open-ended research, unknown codebase)."),
    ("Escalate now vs investigate first",
     "**Escalate now**: customer explicitly asks for a human, or the policy does not cover the request.",
     "**Acknowledge and help**: frustration alone. Escalate only if they insist or you cannot resolve. Several matching records: **ask for an identifier**."),
    ("Aggregate accuracy vs per-segment accuracy",
     "Do not cut human review because overall accuracy is high.",
     "Measure per document type and per field with stratified samples. Route low-confidence or ambiguous items to people."),
]
for t, a, b in TWINS:
    add("vs", "Part 2 · Twin showdowns",
        f"<h2>{rich(t)}</h2><div class='pick a'><span>Pick the first when</span>{rich(a)}</div>"
        f"<div class='pick b'><span>Pick the second when</span>{rich(b)}</div>")

# ---------------------------------------------------------------- ladders
L = sheet["ladders"]
for i in range(0, len(L), 3):
    body = "<h2>Fix ladders</h2><p class='small'>'Already tried the obvious fix' means take the NEXT step.</p>"
    for l in L[i:i + 3]:
        body += f"<div class='lad'><h4>{rich(l['p'])} <i>({l['t']})</i></h4><ol>" + "".join(f"<li>{rich(s)}</li>" for s in l["s"]) + "</ol></div>"
    add("ref", "Part 3 · Ladders and traps", body)

T = sheet["traps"]
for i in range(0, len(T), 5):
    add("ref", "Part 3 · Ladders and traps",
        "<h2>Traps: name it, cross it out</h2><ul class='traps'>" +
        "".join(f"<li><b>{rich(t['n'])}</b><br>{rich(t['d'])}</li>" for t in T[i:i + 5]) + "</ul>")

# ---------------------------------------------------------------- facts by domain
for dm in sheet["domains"]:
    tasks = dm["tasks"]
    groups, cur, size = [], [], 0
    for t in tasks:  # pack tasks to ~ 11 lines per page
        sz = 2 + sum(1 + len(p) // 48 for p in t["points"])
        if cur and size + sz > 22:
            groups.append(cur); cur, size = [], 0
        cur.append(t); size += sz
    if cur:
        groups.append(cur)
    for gi, g in enumerate(groups):
        body = f"<h2>D{dm['id']} {rich(dm['name'])} <small>{dm['weight']}%</small></h2>"
        for t in g:
            body += f"<div class='task'><h4><span>{t['id']}</span> {rich(t['title'])}</h4>{ul(t['points'])}</div>"
        add("ref", f"Part 4 · Facts D{dm['id']}", body)

V = sheet["vs"]
body = "<h2>Guide vs current docs</h2><p class='small'>" + rich(sheet["vs_note"]) + "</p><table>"
for v in V[:5]:
    body += f"<tr><td><b>{rich(v['topic'])}</b></td><td><span class='g'>Exam</span> {rich(v['guide'])}<br><span class='d'>Docs</span> {rich(v['docs'])}</td></tr>"
add("ref", "Part 4 · Guide vs docs", body + "</table>")
body = "<h2>Guide vs current docs (2)</h2><table>"
for v in V[5:]:
    body += f"<tr><td><b>{rich(v['topic'])}</b></td><td><span class='g'>Exam</span> {rich(v['guide'])}<br><span class='d'>Docs</span> {rich(v['docs'])}</td></tr>"
add("ref", "Part 4 · Guide vs docs", body + "</table>")

# ---------------------------------------------------------------- drill: (clue, answer, trap)
DRILL = [
    ("Agent sometimes issues a refund before verifying the customer. The system prompt already says 'always verify first'.",
     "A programmatic prerequisite gate: block `process_refund` until `get_customer` returned a verified id.",
     "Stronger prompt or few-shot. They lower the error rate; they do not guarantee order."),
    ("Right tool, right order. But two tools return dates in different formats and the model sometimes misreads them.",
     "A `PostToolUse` hook that normalizes the result before the model sees it.",
     "A prompt line 'convert dates'. Fixing it in the data path is deterministic."),
    ("Refunds above a set amount must always reach a human.",
     "A pre-call interception hook that blocks the call and redirects to escalation.",
     "A sentiment or confidence threshold, or a prompt rule."),
    ("The model keeps picking tool A when B is right. Each description is one short line and they overlap.",
     "Rewrite the descriptions first: inputs, examples, edge cases, boundaries. Also check system-prompt keywords.",
     "A routing layer, merging tools, fine-tuning. Those come later."),
    ("Descriptions were already rewritten. The agent has 18 tools and still mixes two of them.",
     "Next rung: rename or split overlapping tools and give each agent only 4-5 scoped tools.",
     "Rewriting the descriptions again. The stem says that was done."),
    ("Escalations are wrong in both directions. There are no written criteria.",
     "Explicit escalation criteria plus few-shot examples of escalate vs resolve.",
     "Sentiment score or the model's self-reported confidence."),
    ("Customer writes 'just get me a person'.",
     "Escalate now. Do not investigate first.",
     "Trying to resolve it first to be helpful."),
    ("Customer is angry but the issue is a simple, solvable one. They did not ask for a human.",
     "Acknowledge, offer the fix. Escalate only if they insist or you cannot resolve.",
     "Escalating on frustration alone."),
    ("`get_customer` returns three people with the same name.",
     "Ask for an identifier (email, order number).",
     "Picking the most recent or most likely match."),
    ("Customer asks for something the policy says nothing about.",
     "Escalate: a policy gap.",
     "Improvising a rule or denying by default."),
    ("Final report covers only 3 of 10 sub-areas. Search subagent logs show they searched exactly what they were given.",
     "Coordinator's decomposition was too narrow. Fix it there; let it detect gaps and re-delegate.",
     "Blaming or retuning the subagents."),
    ("Synthesis subagent writes a report missing facts that the search subagent found.",
     "The coordinator must pass the findings in the subagent's prompt. Subagents inherit nothing.",
     "Assuming shared memory or conversation history."),
    ("Two independent searches are needed.",
     "Emit both `Task` calls in ONE response so they run in parallel. Coordinator needs `\"Task\"` in `allowedTools`.",
     "Separate turns. Only dependent steps wait."),
    ("A subagent's web search times out.",
     "Return structured error context (what failed, query tried, partial results, alternatives). Coordinator continues with a coverage-gap note. Retry locally first if transient.",
     "Generic 'unavailable', empty success, or aborting the whole run."),
    ("A lookup returns nothing. Is that the same as the lookup failing?",
     "No. A valid empty result is success. An access failure (could not check) is an error with category and retryable flag.",
     "Returning an empty list when the service was down."),
    ("Synthesis needs quick fact checks constantly (most are simple). Rarely a deep one.",
     "Give synthesis a narrow scoped `verify_fact` tool. Complex cases still go via the coordinator.",
     "Handing it all the search tools (over-provisioned)."),
    ("After a long chat the agent states the wrong order number and refund amount.",
     "Keep a case-facts block (ids, amounts, dates) outside the summarized history.",
     "A bigger context window or a longer summary."),
    ("Important findings are in the middle of a very long input and get ignored.",
     "Put key findings first (and use clear section headers). The middle is the weak spot.",
     "Just adding more text to emphasize."),
    ("Resumed a session, but teammates changed files since. The model quotes old results.",
     "Tell it which files changed, or start fresh with an injected summary.",
     "Resuming silently and trusting the old tool results."),
    ("Want to try two refactoring approaches from the same analysis.",
     "`fork_session`: branch from a shared baseline.",
     "Two unrelated fresh sessions, or serial attempts in one."),
    ("After `/compact` the session is still sluggish and confused.",
     "Start a fresh session with a structured summary.",
     "Compacting again."),
    ("Exploring a huge codebase floods the main context with search output.",
     "Use an Explore subagent or scratchpad files. The main context keeps only the summary.",
     "Reading everything in the main session."),
    ("A convention sits in one developer's `~/.claude/CLAUDE.md`. Teammates do not follow it.",
     "Move it into the project `CLAUDE.md`, committed.",
     "Asking everyone to copy it manually."),
    ("Test-file conventions must apply to `*.test.ts` in dozens of different directories.",
     "`.claude/rules/*.md` with a `paths:` glob.",
     "A CLAUDE.md in every directory."),
    ("A rare, heavy workflow with noisy output.",
     "A skill (`.claude/skills/`), with `context: fork` to isolate output. On-demand.",
     "Stuffing it into CLAUDE.md, which loads every time."),
    ("A rule is not being applied and you do not know what Claude loaded.",
     "Check `/memory` and the file hierarchy (user, project, directory).",
     "Rewording the rule in capitals."),
    ("A `paths:` rule never seems to load.",
     "Check the glob against the REAL file paths, not the rule's wording.",
     "Rewriting the rule's text."),
    ("Change touches many files, several valid approaches, unclear scope.",
     "Plan mode. (Small well-defined fix, such as a clear stack trace, is direct.)",
     "Direct execution on an unclear task."),
    ("CI job hangs, waiting for interactive input.",
     "Run `claude -p \"...\"` (non-interactive).",
     "Timeouts or piping `yes`."),
    ("CI needs findings a script can parse.",
     "`--output-format json` with `--json-schema`.",
     "Asking nicely for JSON in the prompt."),
    ("On every push the CI reviewer repeats the same comments.",
     "Pass the prior findings and report only new or unresolved ones.",
     "Deleting old comments each run."),
    ("The reviewer floods PRs with style nits and developers ignore it.",
     "Explicit categorical criteria (report bugs and security, skip naming and formatting) with examples. Can disable the noisy category for now.",
     "'Be conservative' or 'only high confidence'."),
    ("14-file PR gets inconsistent depth and contradictory comments.",
     "Per-file passes plus one cross-file integration pass.",
     "A bigger window or consensus voting."),
    ("Code reviewed in the same session that wrote it misses subtle issues.",
     "An independent reviewer instance with only the diff and criteria.",
     "'Think harder' or extended thinking in the same session."),
    ("Extraction sometimes returns broken JSON.",
     "Tool use with a JSON schema. It removes syntax errors.",
     "Prompt-only formatting."),
    ("JSON is valid but the model fills a field that is not in the document.",
     "Make the field optional/nullable (and show null cases in examples).",
     "Telling it 'never guess'."),
    ("Validation fails. The value IS in the document but was extracted wrongly.",
     "Retry with the document, the failed output and the specific validation error.",
     "Blind retry or a bigger model."),
    ("Validation fails. The information is simply absent from the document.",
     "Do not retry. Make the field nullable and return null.",
     "More retries. It cannot recover missing information."),
    ("Document categories keep growing in odd ways.",
     "Enum with an `other` value plus a detail string (and `unclear` where needed).",
     "A closed enum, or free text everywhere."),
    ("Line items do not add up to the stated total.",
     "Extract both `calculated_total` and `stated_total` and flag mismatches.",
     "Trusting the stated total."),
    ("Weekly audit of 5,000 documents. Cost matters. Nobody is waiting.",
     "Message Batches (50% cheaper, up to 24 h). Match with `custom_id`; resubmit only failed ids. Test the prompt on a small sample first.",
     "Resubmitting the whole batch."),
    ("Pre-merge check; the developer waits for it.",
     "Synchronous calls.",
     "Batch for the savings. It can take up to 24 h."),
    ("Extraction shows 97% accuracy overall. Proposal: drop human review.",
     "Check accuracy per document type and per field with stratified samples first.",
     "Trusting one overall number."),
    ("Two sources give different numbers for the same statistic.",
     "Keep both with their sources. Check publication dates before calling it a conflict.",
     "Silently picking one."),
    ("A synthesized report states facts with no traceable source.",
     "Preserve claim-to-source mappings through every step.",
     "Citing sources only at the end from memory."),
    ("The agent loop never ends after you forced a tool with `tool_choice`.",
     "Forced is for the FIRST request only. Switch to `auto` afterwards.",
     "Raising the iteration cap."),
    ("How should the loop decide to continue or stop?",
     "Continue while `stop_reason == \"tool_use\"`, stop on `\"end_turn\"`.",
     "Parsing text for 'done' or an iteration cap as the main stop."),
    ("API key must not be committed but `.mcp.json` is shared.",
     "Use `${ENV_VAR}` expansion (`${VAR:-default}` for defaults) in the committed project `.mcp.json`.",
     "Putting the key in the user file or the repo."),
    ("`Edit` fails because the match is not unique.",
     "Guide: fall back to Read + Write.",
     "Blindly retrying the same edit."),
    ("Find every file named `*.test.ts`, then every caller of one function.",
     "Glob matches file paths. Grep searches file contents.",
     "Swapping the two."),
    ("Steps depend on what is discovered (unknown codebase). Or: compliance demands the same steps every time.",
     "Adaptive decomposition for the first. Fixed pipeline for the second.",
     "One pattern for everything."),
    ("`allowed-tools` in skill frontmatter: what is it for?",
     "Which tools the skill may use while active (guide wording).",
     "Calling it a global permission setting."),
]
for i, (q, a, trap) in enumerate(DRILL, 1):
    add("front", "Part 5 · Drill", f"<div class='no'>Card {i}/{len(DRILL)}</div><h3>{rich(q)}</h3><p class='hint'>What is the answer? Say it, then swipe.</p>")
    add("back", "Part 5 · Drill", f"<div class='no'>Card {i}/{len(DRILL)}</div><div class='ans'><span>Answer</span>{rich(a)}</div><div class='trap'><span>Trap</span>{rich(trap)}</div>")

# ---------------------------------------------------------------- html
CSS = """
@page{size:100mm 190mm;margin:0}
*{box-sizing:border-box}
html,body{margin:0;padding:0;font-family:-apple-system,'Helvetica Neue',Arial,sans-serif;color:#17202a;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.card{width:100mm;height:190mm;padding:9mm 7mm 11mm;overflow:hidden;position:relative;page-break-after:always;break-after:page;font-size:16px;line-height:1.38;background:#fff}
.card.front{background:#fff8e6}.card.back{background:#e8f5ec}.card.vs{background:#f3f6fb}
.bar{position:absolute;left:7mm;right:7mm;top:3mm;font-size:9.5px;letter-spacing:.04em;text-transform:uppercase;color:#6b7785;display:flex;justify-content:space-between}
.foot{position:absolute;left:0;right:0;bottom:3.2mm;text-align:center;font-size:9.5px;color:#8a95a3}
h1{font-size:1.8em;line-height:1.1;margin:30mm 0 6mm}
h2{font-size:1.3em;line-height:1.2;margin:2mm 0 3mm}
h2 small{font-size:13px;color:#6b7785;font-weight:600}
h3{font-size:1.25em;line-height:1.35;margin:10mm 0 6mm;font-weight:600}
h4{font-size:.95em;margin:0 0 1mm}
ul,ol{margin:0;padding-left:5mm}li{margin:0 0 2.2mm}
ul.traps,ul.wide{list-style:none;padding:0}ul.traps li{background:#fdecec;border-left:3px solid #c0392b;padding:2mm 3mm;border-radius:3px;margin-bottom:2.5mm}
code{font-family:ui-monospace,Menlo,monospace;font-size:.88em;background:#eef1f5;padding:0 .25em;border-radius:3px}
.card.back code,.card.front code{background:rgba(0,0,0,.07)}
li.wrong{list-style:none;margin-left:-5mm;background:#fdecec;border-left:3px solid #c0392b;padding:1.2mm 2mm;border-radius:3px}
li.wrong b{color:#c0392b;text-transform:uppercase;font-size:.72em;margin-right:1.5mm}
.small{font-size:13px;color:#4a5562}.hint{color:#8a6d1a;font-size:14px;margin-top:12mm}
.no{font-size:11px;color:#6b7785;margin-top:1mm}
.steps li{margin-bottom:3mm}
table{width:100%;border-collapse:collapse;font-size:.92em}td{vertical-align:top;padding:1.8mm 1.5mm;border-bottom:1px solid #dde3ea}td:first-child{width:30%}
.pick{border-radius:6px;padding:3mm;margin:0 0 3mm}.pick span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em;font-weight:700;margin-bottom:1mm}
.pick.a{background:#e4efff;border-left:4px solid #2d6cdf}.pick.a span{color:#2d6cdf}
.pick.b{background:#fff0dc;border-left:4px solid #d9822b}.pick.b span{color:#b4651a}
.lad{margin:0 0 4mm}.lad h4 i{font-weight:400;color:#6b7785}.lad ol{margin-top:1mm}.lad li{margin:0 0 1mm;font-size:.93em}
.task{margin-bottom:3.5mm}.task h4 span{background:#17202a;color:#fff;border-radius:3px;padding:0 4px;font-size:.8em;margin-right:2px}
.task li{margin-bottom:1.2mm;font-size:.93em}
.ans{background:#fff;border-left:4px solid #1f8a4c;border-radius:6px;padding:4mm;font-size:1.08em;margin-top:6mm}
.ans span,.trap span{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.05em;font-weight:700;margin-bottom:1mm}.ans span{color:#1f8a4c}
.trap{background:#fdecec;border-left:4px solid #c0392b;border-radius:6px;padding:3mm 4mm;margin-top:4mm}.trap span{color:#c0392b}
.g{color:#1f8a4c;font-weight:700;font-size:.8em}.d{color:#b4651a;font-weight:700;font-size:.8em}
"""
JS = """
document.querySelectorAll('.card').forEach(c=>{let s=c.classList.contains('front')?24:c.classList.contains('back')?22:19;c.style.fontSize=s+'px';const lim=c.clientHeight-62;
 const inner=c.querySelector('.in');
 while(inner.scrollHeight>lim&&s>10.5){s-=0.5;c.style.fontSize=s+'px'}
 if(inner.scrollHeight>lim)c.dataset.over='1'});
document.title='OVER:'+[...document.querySelectorAll('.card[data-over]')].map(c=>c.dataset.n).join(',');
"""
parts = []
total = len(cards)
for i, c in enumerate(cards, 1):
    parts.append(f"<section class='card {c['kind']}' data-n='{i}'><div class='bar'><span>{html.escape(c['section'])}</span><span>CCAR-F</span></div>"
                 f"<div class='in' style='padding-top:4mm'>{c['html']}</div><div class='foot'>{i} / {total}</div></section>")
doc = f"<!doctype html><meta charset='utf-8'><title>CCAR-F</title><style>{CSS}</style>{''.join(parts)}<script>{JS}</script>"

OUT.parent.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as td:
    h = Path(td) / "c.html"
    h.write_text(doc, encoding="utf-8")
    base = [CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=5000"]
    dom = subprocess.run(base + ["--dump-dom", h.as_uri()], capture_output=True, text=True).stdout
    m = re.search(r"<title>OVER:([^<]*)</title>", dom)
    print("cards:", total, "| overflowing:", (m.group(1) if m else "?") or "none")
    subprocess.run(base + [f"--print-to-pdf={OUT}", "--generate-pdf-document-outline", h.as_uri()], capture_output=True, check=True)
print("wrote", OUT, OUT.stat().st_size // 1024, "KB")
