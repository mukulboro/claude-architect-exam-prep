# Contributing

Thanks for helping. Rules that keep the bank trustworthy:

1. **No real or leaked exam content.** Never add questions recalled from, or copied from, the real exam or from sites that claim to reproduce it. Every question must be your own original work, written from the public exam guide and official docs.
2. **Every key must trace to evidence**: a task statement in the official guide and/or a current official doc. Put it in `doc_refs`. For guide-only topics use `"exam-guide: Task Statement x.y"` and tag `source-basis:guide`.
3. **Guide vs docs.** The exam is graded against the guide's wording. Follow `research/exam-key-rules.md`: use the guide's answer as the key and mention docs differences only in the explanation.
4. One best answer. Wrong options must be definitively wrong for a reason you can state in `why_others_wrong`.

## Adding a question
See the schema in `app/API.md` and `README.md`. Put it in `content/questions/D<domain>/<task>.json`, then:

```bash
uv run python scripts/bank.py lint --min-per-task 6   # schema + consistency
uv run python scripts/bank.py shuffle                  # shuffles new items' option order
uv run python scripts/bank.py stats                    # check key positions / length bias
```

Avoid the tells: the correct option should not be systematically the longest or most detailed; don't reference options by letter inside other options; no "all/none of the above".

## Code
Backend: `app/backend` (FastAPI, `uv run pytest`). Frontend: `app/frontend` (Vite + React, `npm run build`). `make check` runs everything (lint, tests, smoke on a throwaway server). Commit messages: `type(scope): message` with types `feat`, `fix`, `hotfix`, `chore`, `exp`.
