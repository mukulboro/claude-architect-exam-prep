#!/usr/bin/env bash
# End-to-end smoke test against a running API. Usage: BASE=http://localhost:8000 scripts/smoke.sh   (requires curl + jq)
set -euo pipefail
BASE="${BASE:-http://localhost:8000}"

# --- SAFETY: this script WRITES (settings, answers, a mock exam, flashcard reviews, an import round-trip).
# Never run it against an instance that holds real study progress. Use `make smoke` (throwaway server + temp DB),
# or point BASE at a fresh container. Override only if you know the instance is disposable: SMOKE_FORCE=1.
if [ "${SMOKE_FORCE:-0}" != "1" ]; then
  EXISTING=$(curl -fsS "$BASE/api/export" 2>/dev/null | jq '(.answers|length) + (.mock_exams|length)' 2>/dev/null || echo "unreachable")
  if [ "$EXISTING" = "unreachable" ]; then echo "cannot reach $BASE"; exit 2; fi
  if [ "$EXISTING" != "0" ]; then
    echo "REFUSING to run: $BASE already contains study data ($EXISTING answers/mocks)."
    echo "This test would overwrite your settings and add fake progress. Run: make smoke"
    exit 3
  fi
fi

command -v jq >/dev/null || { echo "jq required"; exit 2; }
g() { curl -fsS "$BASE$1"; }
send() { local body="${3:-}"; [ -n "$body" ] || body='{}'; curl -fsS -X "$1" -H 'Content-Type: application/json' -d "$body" "$BASE$2"; }
ok() { echo "ok  - $1"; }
fail() { echo "FAIL - $1"; exit 1; }

g /api/health | jq -e '.ok==true and .questions>0' >/dev/null || fail health; ok health
g /api/syllabus | jq -e '.domains|length==5' >/dev/null || fail syllabus; ok syllabus
Q=$(g '/api/questions?limit=3&shuffle=1')
echo "$Q" | jq -e '.items|length>0 and all(.[]; has("answer_keys")|not)' >/dev/null || fail "questions stripped"; ok "questions fetch (stripped)"
QID=$(echo "$Q" | jq -r '.items[0].id'); KEY=$(echo "$Q" | jq -r '.items[0].options[0].key')
send POST /api/answers "{\"question_id\":\"$QID\",\"selected\":[\"$KEY\"],\"time_spent_ms\":4000,\"flagged\":true,\"confidence\":1}" | jq -e 'has("correct") and (.answer_keys|length>0)' >/dev/null || fail answer; ok "answer"
g '/api/questions?filter=flagged' | jq -e '.total>=1' >/dev/null || fail "flagged filter"; ok "flagged filter"

M=$(send POST /api/mock/start '{}'); MID=$(echo "$M" | jq -r .mock_id)
echo "$M" | jq -e '.remaining_ms==7200000 and (.items|length>0)' >/dev/null || fail "mock start"; ok "mock start ($MID, $(echo "$M" | jq '.items|length') items)"
ANS=$(echo "$M" | jq '[.items[:5][] | {key:.id, value:[.options[0].key]}] | from_entries')
send PUT "/api/mock/$MID/state" "{\"answers\":$ANS,\"flags\":[],\"times\":{},\"confidence\":{},\"current\":4,\"remaining_ms\":7000000}" | jq -e .ok >/dev/null || fail autosave; ok autosave
send POST "/api/mock/$MID/pause" | jq -e '.status=="paused" and .remaining_ms==7000000' >/dev/null || fail pause; ok pause
send POST "/api/mock/$MID/resume" | jq -e '.status=="in_progress" and (.state.answers|length==5)' >/dev/null || fail resume; ok resume
R=$(send POST "/api/mock/$MID/finish")
echo "$R" | jq -e '.pass_line==720 and (.per_domain|length>0) and .scaled>=100' >/dev/null || fail finish; ok "finish (scaled $(echo "$R" | jq .scaled))"
g "/api/mock/$MID/report" | jq -e '.total>0' >/dev/null || fail report; ok report
g /api/mocks | jq -e 'length>=1 and .[0].score!=null' >/dev/null || fail mocks; ok mocks

FC=$(g '/api/flashcards?limit=1'); FID=$(echo "$FC" | jq -r '.items[0].id')
send POST "/api/flashcards/$FID/review" '{"grade":4}' | jq -e '.interval_days==1' >/dev/null || fail "fc review"; ok "flashcard review"
g /api/weakspots | jq -e '.questions|length>=1' >/dev/null || fail weakspots; ok weakspots
g /api/dashboard | jq -e '.readiness.score>=0 and (.domains|length==5)' >/dev/null || fail dashboard; ok dashboard
send PUT /api/settings '{"exam_date":"2030-01-01"}' | jq -e '.exam_date=="2030-01-01"' >/dev/null || fail settings; ok settings
g /api/plan | jq -e '.items|length>0' >/dev/null || fail plan; ok plan
g /api/cheatsheet | jq -e '.sections|length>=1' >/dev/null || fail cheatsheet; ok cheatsheet
g /api/labs | jq -e 'type=="array"' >/dev/null || fail labs; ok labs
T=$(g /api/syllabus | jq -r '.domains[0].tasks[0].id')
send PUT "/api/notes/$T/status" '{"status":"studying"}' | jq -e '.status=="studying"' >/dev/null || fail "note status"; ok "note status"

# ---- Contract v2 ----
g /api/mocks | jq -e '.[0]|has("answered") and has("total") and has("raw_pct") and has("finished_at")' >/dev/null || fail "mocks v2"; ok "mocks v2 shape"
echo "$M" | jq -e '(.scenarios|length==4 and all(.[]; has("id") and has("name"))) and all(.items[]; (.style|type=="array"))' >/dev/null || fail "mock scenarios/style"; ok "mock scenarios objects + style"
g "/api/mock/$MID" | jq -e '.scenarios[0]|has("name")' >/dev/null || fail "mock get"; ok "mock get shape"
echo "$R" | jq -e '.raw_pct<=1 and all(.per_domain[]; .pct<=1) and (.scenarios[0]|has("name"))' >/dev/null || fail "report scale"; ok "report fractions"
g /api/weakspots | jq -e 'has("question_items") and has("flashcard_items") and (.question_items[0]|has("stem") and has("reason"))' >/dev/null || fail "weakspots items"; ok "weakspots items"
g /api/dashboard | jq -e '(.readiness.score|type=="number") and .readiness.score<=100 and all(.domains[]; .accuracy==null or .accuracy<=1)' >/dev/null || fail "dashboard scale"; ok "dashboard scale"
g /api/syllabus | jq -e '.scenarios|all(.[]; has("id") and has("name"))' >/dev/null || fail "syllabus scenarios"; ok "syllabus scenarios"
g "/api/notes/$T?level=simple" | jq -e '(.level=="simple" or .level=="standard") and has("has_simple")' >/dev/null || fail "note level"; ok "note level"
g /api/glossary | jq -e '.terms|type=="array"' >/dev/null || fail glossary; ok glossary
g '/api/glossary?q=zzzznomatch' | jq -e '.terms|length==0' >/dev/null || fail "glossary q"; ok "glossary filter"
send PUT /api/settings '{"simple_mode":true}' | jq -e '.simple_mode==true' >/dev/null || fail simple_mode; ok simple_mode
send PUT /api/settings '{"simple_mode":false}' >/dev/null
send POST /api/answers "{\"question_id\":\"$QID\",\"selected\":[\"$KEY\"]}" | jq -e 'has("explanation_simple")' >/dev/null || fail "explanation_simple"; ok explanation_simple

EXP=$(mktemp); g /api/export > "$EXP"
jq -e '.schema_version==1 and (.answers|length>=1)' "$EXP" >/dev/null || fail export
curl -fsS -X POST -H 'Content-Type: application/json' --data-binary @"$EXP" "$BASE/api/import" | jq -e .ok >/dev/null || fail import
EXP2=$(mktemp); g /api/export > "$EXP2"
[ "$(jq -S 'del(.exported_at)' "$EXP" | md5sum 2>/dev/null || jq -S 'del(.exported_at)' "$EXP" | md5)" = "$(jq -S 'del(.exported_at)' "$EXP2" | md5sum 2>/dev/null || jq -S 'del(.exported_at)' "$EXP2" | md5)" ] || fail "roundtrip differs"
ok "export/import roundtrip"
echo "ALL SMOKE CHECKS PASSED"
