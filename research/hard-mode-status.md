# Hard-mode mock: status / handoff (2026-11-27)

Branch `feat/hard-mock` (local, uncommitted, nothing pushed).

## Done
- App: `app/backend/ccarf/app.py` — hard questions = ids starting `H-` (in `content/questions/hard/D1..D5.json`, tag `bank:hard`). `POST /api/mock/start {mode:"hard"}` draws only from them (409 if none); standard mock excludes them; `mode` returned on mock payload and `/api/mocks`. `/api/questions` hides them for filter all/unseen unless `tag=bank:hard` (missed/weak still show them).
- UI: `Mock.tsx` Standard/Hard toggle + "Hard" chip; `Practice.tsx` style filter "Hard-mode bank"; `types.ts` `mode`.
- Tests: 2 new in `app/backend/tests/test_all.py` (existing untouched); 25 pass; frontend builds.
- Content: 120 hard items (D1 32, D2 22, D3 24, D4 24, D5 18; 20 per scenario; 10 multi). Spec: `research/hard-mode-spec.md` (incl. REVISION 2 and 3), research: `research/hard-mode-research.md`.

## Validation history (blind solvers; scratch files under the session scratchpad, not durable)
| round | options-only (chance ~25%) | full blind solve |
|---|---|---|
| v1 | 114/120 | 119/120 |
| v2 | 97/120 | 120/120 |
| v3 | 65/120 (D1 17/32, D2 13/22, D3 10/24, D4 20/24, D5 5/18) | 118/120 |
| v4 (Sonnet solvers) | 52/120 (D1 11/32, D2 12/22, D3 14/24, D4 12/24, D5 3/18) | 118/120 |
After v3: fixed the two full-solve misses (H-D2-11, H-D4-04: replaced the defensible "tool_choice any every turn" distractor with a description-fix distractor).

After v4: fixed H-D1-24 (key contradicted the stem's weekly-changing mapping; key is now a PostToolUse rewrite using build config). H-D1-20 left as is: the solver missed the stem's 'paraphrases' fact. Rewrite passes stopped here (target options-only <=45% met).

## Possible later work
- D2 and D3 are the leakiest now (~55% options-only); H-D2-03 (tool_choice cluster) and H-D2-19 (option length) are known weak.
- Human look at items solvers flagged as having a second defensible option: H-D1-08, H-D1-30, H-D1-32, H-D3-05, H-D3-16, H-D3-17, H-D3-19, H-D3-23, H-D4-01, H-D4-07, H-D4-09, H-D4-22, H-D2-13.
- Do not run `bank.py shuffle` blindly: it also shuffles unshuffled items in the standard bank (content/questions/D1/1.7.json).
- Commit when the user asks (no Claude attribution per user CLAUDE.md).
