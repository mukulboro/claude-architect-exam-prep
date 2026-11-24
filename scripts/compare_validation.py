#!/usr/bin/env python3
"""Compare blind validator answers (validation/answers/*.jsonl) with the bank keys. Writes validation/report.md + validation/fails.json."""
import json, glob, pathlib, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
bank = {q["id"]: q for f in glob.glob(str(ROOT/"content/questions/**/*.json"), recursive=True) for q in json.load(open(f))}
ans = {}
for f in sorted(glob.glob(str(ROOT/"validation/answers/*.jsonl"))):
    for line in open(f):
        line = line.strip()
        if line:
            try: r = json.loads(line); ans[r["id"]] = r
            except Exception as e: print("bad line", f, e)
missing = [i for i in bank if i not in ans]
rows = []; fails = {}
for i, a in ans.items():
    q = bank.get(i)
    if not q: continue
    key = sorted(q["answer_keys"]); got = sorted(a.get("answer", []))
    reasons = []
    if key != got: reasons.append("key-mismatch")
    if a.get("ambiguity"): reasons.append("ambiguous")
    if a.get("multi_defensible"): reasons.append("multi-defensible")
    if a.get("unrealistic_option"): reasons.append("unrealistic-option")
    needs_doc = q["difficulty"] == 3 or "guide-docs-gap" in q["tags"]
    rows.append((i, key, got, reasons, needs_doc, q["source"], q["type"], q["difficulty"], a.get("confidence")))
    if reasons: fails[i] = {"reasons": reasons, "key": key, "validator": got, "notes": a.get("notes", ""), "multi_defensible": a.get("multi_defensible", []), "needs_doc_check": needs_doc, "source": q["source"], "type": q["type"]}
n = len(rows); mism = sum(1 for r in rows if "key-mismatch" in r[3])
off = [r for r in rows if r[5] == "official_sample"]
def rate(sel): return f"{sum(1 for r in sel if 'key-mismatch' not in r[3])}/{len(sel)}" if sel else "n/a"
L = [f"# Blind validation report", f"answered {n}/{len(bank)}; missing {len(missing)}",
     f"agreement with key (all): {rate(rows)}", f"official samples (control): {rate(off)}",
     f"single: {rate([r for r in rows if r[6]=='single'])}  multi: {rate([r for r in rows if r[6]=='multi'])}",
     f"difficulty 1/2/3: {rate([r for r in rows if r[7]==1])} / {rate([r for r in rows if r[7]==2])} / {rate([r for r in rows if r[7]==3])}",
     f"flagged (any reason): {len(fails)}; key-mismatch: {mism}; ambiguous: {sum('ambiguous' in v['reasons'] for v in fails.values())}; multi-defensible: {sum('multi-defensible' in v['reasons'] for v in fails.values())}; unrealistic: {sum('unrealistic-option' in v['reasons'] for v in fails.values())}", "",
     "## Flagged items (id | reasons | key | validator | notes)"]
for i, v in sorted(fails.items()): L.append(f"- {i} | {','.join(v['reasons'])} | key {v['key']} | val {v['validator']} | {v['notes']}")
if missing: L += ["", "## Not answered", ", ".join(missing)]
(ROOT/"validation/report.md").write_text("\n".join(L)+"\n"); (ROOT/"validation/fails.json").write_text(json.dumps(fails, indent=1))
print("\n".join(L[:8]))
