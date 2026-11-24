# CCAR-F Prep App — Contract (single user, no auth). Backend: FastAPI (py3.12, uv), SQLite at $DATA_DIR/app.db (named volume). Frontend: React+Vite+TS, built to static, served by the API at `/`; API under `/api`.

## Content (read from `$CONTENT_DIR`, default `/app/content`; loaded idempotently at startup — upsert by id; never delete user data)
- `syllabus.json` → {domains:[{id,name,weight,tasks:[{id,title}]}], scenarios:[{id,name}]}
- `questions/**/*.json` (arrays) schema: id, source("original"|"official_sample"), scenario S1–S6, domain 1–5, task_statement "1.1", type single|multi, select_count, stem, options[{key,text}], answer_keys[], explanation, why_others_wrong{key:reason}, difficulty 1–3, doc_refs[], tags[]
- `notes/<task>.md` (frontmatter task/title/domain, markdown body)
- `flashcards/*.json` arrays {id,task_statement,front,back,tags}
- `labs/labs.json` [{id,title,domains,objective,optional_cost_note,steps:[{id,text,hint,snippet}]}]
- `cheatsheet/sheet.json` (structured cards) + `cheatsheet/*.md` (deep dive: decision-heuristics.md, summary.md, guide-vs-docs.md)
- `exam-guide.pdf` served at `GET /api/guide.pdf`

## SQLite tables (minimum)
questions(id pk, json, domain, task_statement, scenario, difficulty, type, source) · attempts(id, kind practice|mock, started_at, finished_at, mock_id) · answers(id, attempt_id, question_id, selected json, correct bool, time_spent_ms, flagged bool, confidence 1-3 null, answered_at) · notes_progress(task_statement pk, status not_started|studying|solid, last_reviewed) · flashcards(id pk, json, task_statement, ease, interval_days, repetitions, due_at, lapses, last_reviewed) [SM-2] · mock_exams(id, started_at, finished_at, status in_progress|paused|finished, scenarios json, question_ids json, remaining_ms, duration_ms=7200000, state json{answers,flags,current}, report json) · lab_progress(step_id pk, lab_id, done, updated_at) · study_plan(id, plan_date, items json, generated_at, done json) · settings(key pk, value)  (exam_date, readiness_target)

## Endpoints (JSON). Question objects sent to the client NEVER contain answer_keys/explanation/why_others_wrong unless returned by POST /api/answers (practice) or a finished-mock report.
- GET /api/health → {ok:true, questions:n, flashcards:n}
- GET/PUT /api/settings {exam_date:"YYYY-MM-DD"|null, timezone:"Asia/Kathmandu"|null (IANA; 400 if invalid; overrides env `TZ`, default UTC; all day boundaries — streak, today counts, plan date, days_to_exam, flashcard due — use this zone; stored timestamps stay UTC)}
- GET /api/syllabus → domains with tasks each: {id,title,status,last_reviewed,question_count,accuracy|null,has_note}
- GET /api/notes/{task} → {task,title,domain,markdown,status}; PUT /api/notes/{task}/status {status} (sets last_reviewed=now)
- GET /api/questions?tag=<e.g. style:fix-ladder|style:tie-breaker|heuristic:...>&domain=&task=&scenario=&difficulty=&filter=all|unseen|missed|flagged|weak&limit=&shuffle=1 → {total, items:[stripped question]}  (`missed`=last answer wrong; `flagged`=flagged in last answer; `weak`=wrong OR confidence=1 OR correct with confidence<=2 recently)
- GET /api/questions/{id}/stripped … (optional)
- POST /api/answers {question_id, selected:[keys], time_spent_ms, flagged, confidence(1-3|null), attempt_id?} → {correct, answer_keys, explanation, why_others_wrong, doc_refs, tags}  (practice mode; attempt_id optional → auto practice attempt per day)
- Mock: POST /api/mock/start {} → {mock_id, scenarios:[4 ids], duration_ms, remaining_ms, items:[stripped Qs in order, grouped by scenario], state}. Selection: pick 4 of 6 scenarios at random; quota D1 16 / D2 11 / D3 12 / D4 12 / D5 9 (=60); fill each domain quota from questions in chosen scenarios (prefer unseen, ~15% multi proportional), backfill from other scenarios only if a pool is short (record `backfilled` count). Order grouped by scenario. 
  GET /api/mock/{id} (resume; includes saved state) · PUT /api/mock/{id}/state {answers:{qid:[keys]}, flags:[qid], times:{qid:ms}, confidence:{qid:n}, current:int, remaining_ms} (autosave) · POST /api/mock/{id}/pause · POST /api/mock/{id}/resume · POST /api/mock/{id}/finish → report · GET /api/mock/{id}/report · GET /api/mocks → list (id, started_at, status, score)
  Timer: client counts down; server stores remaining_ms from autosaves; on finish with remaining_ms<=0 treat unanswered as wrong. 
  Report: {raw_correct, total, raw_pct, scaled:100+round(900*raw_pct) , pass:scaled>=720, pass_line:720, note:"approximate; real scaling unpublished", per_domain:[{domain,name (from syllabus.json domain name),correct,total,pct}], per_scenario:[…], time_total_ms, time_avg_ms, slowest:[…], misses:[{question (with answer/explanation/why_others_wrong), selected, time_ms, confidence}], flagged_count}. Multi: correct only if selected set == answer set. Writing mock answers also writes `answers` rows (kind mock) so weak-spot engine sees them.
- GET /api/weakspots → {questions:[ids ranked], flashcards:[ids], reasons:{id:reason}} (ranks: wrong recently > correct-but-confidence 1–2 > spaced-repetition due for questions answered wrong (intervals 1,3,7 d)); also exposes per-task stats.
- Flashcards: GET /api/flashcards?due=1&task=&limit= → items (+counts new/due) · POST /api/flashcards/{id}/review {grade:0..5} (SM-2 update) 
- Labs: GET /api/labs (with progress) · PUT /api/labs/{lab}/steps/{step} {done:bool}
- GET /api/cheatsheet → {sheet:{exam,pacing,rules,domains[{tasks}],ladders,traps,tiebreak,vs,vs_note}|null, sections:[{id,title,markdown}] (deep-dive docs)}
- GET /api/dashboard → {days_to_exam|null, exam_date, readiness:{score 0-100, basis, target:75}, domains:[{domain,name,weight,accuracy|null,answered,target_share}], weakest_tasks:[5 × {task,title,accuracy,answered}], streak_days, today:{questions_done, plan_items}, mock_history:[{id,date,raw_pct}]}. readiness = Σ weight_d × accuracy_d (accuracy over latest answer per question, recency-weighted; domains with <5 answered count as 0.5 × coverage prior) — document the formula in code comments.
- Study plan: GET /api/plan → today's plan (generate if none) : items [{id,type: read_note|practice|flashcards|mock|lab|review_weak, task?, label, target_count, done}] from days left + weakness (more items for weak tasks/high-weight domains; mock on days 2 & last-2; light day before exam) · POST /api/plan/regenerate · PUT /api/plan/items/{id} {done}
- GET /api/export → full JSON of user tables (answers, attempts, notes_progress, flashcards state, mock_exams, lab_progress, study_plan, settings, schema_version) · POST /api/import (same shape; replaces user data after validation)
- Static: `/` SPA (fallback to index.html for client routes), `/api/guide.pdf`.

## Frontend routes: / dashboard · /syllabus (+ /syllabus/:task note + practice links + embedded PDF viewer tab) · /practice · /mock (+/mock/:id, /mock/:id/report) · /weak · /flashcards · /labs · /cheatsheet · /plan · /settings (exam date, export/import). Dark mode (prefers-color-scheme + toggle), keyboard: 1-5/A-E select, Enter submit/next, F flag, N/P next/prev, ? help.
Practice UI: filters (domain, task, scenario, difficulty, missed, flagged, weak, unseen), confidence selector 1–3 before submit, instant feedback with explanation + why_others_wrong per option; multi shows "Select N". Mock UI: 60 items, 120:00 countdown (red <10 min), navigator grid (answered/flagged/current), flag, no feedback until finish, pause/save & resume, review screen before finish.

## Added after community feedback (style/strategy only; no third-party question content is imported)
- Practice filter `tag` (style:fix-ladder, style:tie-breaker, distractor:*, heuristic:*) + a "Style" dropdown. Filter `filter=wrong` already = missed.
- **Rule-out mode** toggle in Practice: user marks each option as `holds / breaks now / breaks later` (local UI state only), then picks; after submit show explanation. Purpose: train judging "which is best under constraints".
- Fix-ladder questions: explanation shows the ladder (rung 1→2→3) — render explanation markdown-ish with line breaks.
- Option order for original questions is already shuffled server-side; warn in Practice header if answer-letter skew in the user's last 50 answers > 40% for one letter.
- Cheat sheet adds `fix-ladders.md` (ordered next steps per recurring problem).
- Official samples: keep their order/explanations as published (letters referenced in explanations); tag "official sample".

## Contract v2 (integration + simple layer) — AUTHORITATIVE over anything above that conflicts
- **Scale**: every `accuracy`, `pct`, `raw_pct`, `readiness.score/100` is a FRACTION 0–1, except `readiness.score` and `readiness.target` which are 0–100 integers. Frontend multiplies by 100 for display. No guessing.
- **Scenarios** everywhere (mock start/get, reports, syllabus): `scenarios:[{id:"S1",name:"Customer Support Resolution Agent"}…]`.
- **GET /api/weakspots** → `{questions:[ids], flashcards:[ids], reasons:{id:reason}, tasks:[…], question_items:[{id,task_statement,stem,reason,scenario,difficulty}], flashcard_items:[{id,task_statement,front,reason}]}` (stems are fine to send: no answers).
- **GET /api/mocks** → `[{id,started_at,finished_at|null,status,score|null,raw_pct|null,answered,total}]`. **GET /api/mock/{id}** → `{mock_id,status,scenarios:[{id,name}],duration_ms,remaining_ms,items:[stripped Qs],state:{answers,flags,times,confidence,current}}`.
- **Simple layer** (content/notes_simple/<task>.md, content/glossary.json, optional `explanation_simple` on questions):
  - `GET /api/notes/{task}?level=simple|standard` → `{task,title,domain,markdown,status,level,has_simple}`; `level=simple` falls back to standard if the simple note is missing (and says `level:"standard"`).
  - `GET /api/glossary` → `{terms:[{term,kind,simple,exam_phrase,example,task_statements,confusable_with}]}`; `GET /api/glossary?q=` filters.
  - `POST /api/answers` and the finished-mock report misses also return `explanation_simple` (string|null) when present on the question. Question stems/options are NEVER simplified.
  - Loader: tolerate missing `notes_simple/`, `glossary.json`, and missing `explanation_simple`.
- **Tags** returned on stripped questions: `style` list (derived from tags `style:*`) so UI can filter/badge tie-breakers, fix-ladders, root-cause-elsewhere.
- **Settings**: add `simple_mode` (bool, default false) to GET/PUT /api/settings so the preference persists.
- **Simple explanations side files**: `content/explanations_simple/<task>.json` = `{question_id: "text"}`, merged into each question's `explanation_simple` at load (side file wins; missing dir/files, malformed files, unknown ids are tolerated and skipped).
- **Missing Anthropic material** (`content/exam-guide.pdf`, `content/questions/official.json` are not shipped): `GET /api/guide.pdf` → 404 `{"detail":"guide_missing","hint":"Download the official exam guide from the Anthropic Partner Academy and save it as content/exam-guide.pdf"}`; `GET /api/health` adds `guide_pdf: bool`. Everything else works with original questions only.
