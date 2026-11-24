#!/usr/bin/env python3
"""Question-bank tooling. Usage: uv run python scripts/bank.py {lint|shuffle|strip|stats} [--min-per-task N]
lint    schema/consistency checks (exit 1 on errors)
shuffle seeded option shuffle for non-official questions (idempotent via 'shuffled' marker)
strip   write validation/stripped/<file>.json shards (id, type, select_count, stem, options only), ~10 per shard
stats   counts by domain/scenario/task/type/difficulty, key position, correct-longest rate
"""
import json, pathlib, random, re, sys, collections
ROOT = pathlib.Path(__file__).resolve().parent.parent
QDIR = ROOT / "content/questions"
REQ = ["id","source","scenario","domain","task_statement","type","select_count","stem","options","answer_keys","explanation","why_others_wrong","difficulty","doc_refs","tags"]
SC = {f"S{i}" for i in range(1,7)}
TASKS = {"1":7,"2":5,"3":6,"4":6,"5":6}
ALL_TASKS = [f"{d}.{n}" for d,c in TASKS.items() for n in range(1,c+1)]

def load():
    items=[]
    for f in sorted(QDIR.rglob("*.json")):
        try: arr=json.loads(f.read_text())
        except Exception as e:
            print(f"JSON ERROR {f}: {e}"); sys.exit(1)
        if not isinstance(arr,list): print(f"{f}: not an array"); sys.exit(1)
        for q in arr: items.append((f,q))
    return items

def lint(min_per_task=6):
    errs=[]; ids=collections.Counter(); per_task=collections.Counter()
    for f,q in load():
        i=q.get("id","?"); ids[i]+=1
        loc=f"{f.relative_to(ROOT)}:{i}"
        for k in REQ:
            if k not in q: errs.append(f"{loc} missing {k}")
        if errs and errs[-1].startswith(loc) and "missing" in errs[-1]: continue
        if q["scenario"] not in SC: errs.append(f"{loc} bad scenario")
        if q["task_statement"] not in ALL_TASKS: errs.append(f"{loc} bad task_statement")
        elif str(q["domain"])!=q["task_statement"][0]: errs.append(f"{loc} domain/task mismatch")
        if q["type"] not in ("single","multi"): errs.append(f"{loc} bad type")
        keys=[o["key"] for o in q["options"]]
        n=len(keys)
        if q["type"]=="single" and (n!=4 or q["select_count"]!=1): errs.append(f"{loc} single needs 4 options & select_count 1")
        if q["type"]=="multi" and (n!=5 or q["select_count"] not in (2,3)): errs.append(f"{loc} multi needs 5 options & select_count 2/3")
        if len(set(keys))!=n or keys!=list("ABCDE"[:n]): errs.append(f"{loc} option keys must be A..")
        if len(q["answer_keys"])!=q["select_count"] or not set(q["answer_keys"])<=set(keys): errs.append(f"{loc} answer_keys/select_count mismatch")
        if q["difficulty"] not in (1,2,3): errs.append(f"{loc} bad difficulty")
        if q["type"]=="multi" and not re.search(r"(select|which|choose|identify)\s+(exactly\s+)?(two|three|2|3)\b",q["stem"],re.I): errs.append(f"{loc} multi stem must say Select TWO/THREE")
        for o in q["options"]:
            t=o["text"]
            if re.search(r"all of the above|none of the above",t,re.I): errs.append(f"{loc} 'all/none of the above'")
            if q["source"]!="official_sample" and re.search(r"\b(both|options?|answers?)\s+[A-E]\b(\s+(and|or)\s+[A-E]\b)?",t): errs.append(f"{loc} option references letters")
        if q["source"]!="official_sample":
            wrong=set(keys)-set(q["answer_keys"])
            if set(q["why_others_wrong"])!=wrong and not q.get("shuffled"): errs.append(f"{loc} why_others_wrong must cover exactly the wrong keys")
        per_task[q["task_statement"]]+=1
    for i,c in ids.items():
        if c>1: errs.append(f"duplicate id {i} x{c}")
    for t in ALL_TASKS:
        if per_task[t]<min_per_task: errs.append(f"task {t}: only {per_task[t]} questions (<{min_per_task})")
    print(f"questions={sum(ids.values())} errors={len(errs)}")
    for e in errs[:200]: print(" -",e)
    return 1 if errs else 0

def shuffle():
    by_file=collections.defaultdict(list)
    for f,q in load(): by_file[f].append(q)
    n=0
    for f,arr in by_file.items():
        if f.name=="official.json": continue
        for q in arr:
            if q.get("shuffled"): continue
            rnd=random.Random(q["id"]); 
            old=q["options"]; idx=list(range(len(old))); rnd.shuffle(idx)
            keys="ABCDE"[:len(old)]; m={}
            new=[]
            for newpos,oi in enumerate(idx):
                m[old[oi]["key"]]=keys[newpos]; new.append({"key":keys[newpos],"text":old[oi]["text"]})
            q["options"]=new
            q["answer_keys"]=sorted(m[k] for k in q["answer_keys"])
            q["why_others_wrong"]={m[k]:v for k,v in q["why_others_wrong"].items()}
            q["shuffled"]=True; n+=1
        f.write_text(json.dumps(arr,indent=1,ensure_ascii=False)+"\n")
    print("shuffled",n)

def rebalance():
    """Even out single-answer key positions (non-official) by swapping the key option into the least-used slot. Deterministic (id-seeded)."""
    by_file=collections.defaultdict(list)
    for f,q in load(): by_file[f].append(q)
    allsingles=[q for f,a in by_file.items() if f.name!="official.json" for q in a if q["type"]=="single"]
    cnt=collections.Counter(q["answer_keys"][0] for q in allsingles)
    target=len(allsingles)/4; moved=0
    for f,arr in by_file.items():
        if f.name=="official.json": continue
        for q in arr:
            if q["type"]!="single": continue
            cur=q["answer_keys"][0]
            if cnt[cur]<=target+1: continue
            dest=min("ABCD",key=lambda k:(cnt[k],k))
            if cnt[dest]>=target-1 or dest==cur: continue
            ops={o["key"]:o["text"] for o in q["options"]}
            ops[cur],ops[dest]=ops[dest],ops[cur]
            q["options"]=[{"key":k,"text":ops[k]} for k in "ABCD"]
            w=dict(q["why_others_wrong"]); w[cur]=w.pop(dest)   # displaced wrong option now sits at old key slot
            q["why_others_wrong"]=w
            q["answer_keys"]=[dest]; cnt[cur]-=1; cnt[dest]+=1; moved+=1
        f.write_text(json.dumps(arr,indent=1,ensure_ascii=False)+"\n")
    print("rebalanced",moved,dict(sorted(cnt.items())))

def strip():
    out=ROOT/"validation/stripped"; out.mkdir(parents=True,exist_ok=True)
    for p in out.glob("*.json"): p.unlink()
    qs=[q for _,q in load()]
    for s in range(0,len(qs),10):
        shard=[{k:q[k] for k in ("id","type","select_count","stem","options")} for q in qs[s:s+10]]
        (out/f"shard-{s//10:03d}.json").write_text(json.dumps(shard,indent=1,ensure_ascii=False)+"\n")
    print("shards",(len(qs)+9)//10,"->",out)

def stats():
    qs=[q for _,q in load()]; C=collections.Counter
    print("total",len(qs))
    for name in ("domain","scenario","task_statement","type","difficulty","source"):
        print(name, dict(sorted(C(q[name] for q in qs).items())))
    pos=C(k for q in qs if q["source"]!="official_sample" for k in q["answer_keys"]); print("key position (non-official)",dict(sorted(pos.items())))
    longest=tot=0
    for q in qs:
        if q["type"]!="single": continue
        L={o["key"]:len(o["text"]) for o in q["options"]}; tot+=1
        longest+= (max(L,key=L.get)==q["answer_keys"][0])
    print(f"correct-is-longest (single): {longest}/{tot} = {longest/max(tot,1):.0%} (chance 25%)")
    print("multi share",f'{sum(q["type"]=="multi" for q in qs)/max(len(qs),1):.0%}')

if __name__=="__main__":
    cmd=sys.argv[1] if len(sys.argv)>1 else "lint"
    if cmd=="lint": sys.exit(lint(int(sys.argv[3]) if len(sys.argv)>3 else 6))
    {"shuffle":shuffle,"strip":strip,"stats":stats,"rebalance":rebalance}[cmd]()
