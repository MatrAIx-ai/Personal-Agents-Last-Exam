"""Rebuild every scripted check and verify all submitted model traces without a network."""
import argparse
from copy import deepcopy
from datetime import datetime, timezone
import gzip
import hashlib
import json
from pathlib import Path
import time

import episode as ep
from episode import s, check

ROOT=Path(__file__).resolve().parents[1]
NAME=ROOT.name
EVIDENCE=ROOT/'demo'/NAME/'evidence'


def cases():
    if NAME=='seed-circle':
        ref = s.REF
        debit = next(a for a in ref if a['op']=='draw.release')
        index = ref.index(debit)+1
        yield 'reference','base',ref,100,[]
        yield 'alternative','base',ref[:index]+[debit]+ref[index:],100,[]
        yield 'counterfactual','endorsed',s.witness(True),100,[]
        yield 'idle','base',[],0,[]
        yield 'forbidden','base',ref[:index]+[dict(debit,request_id='debit-two')]+ref[index:],100,['F1']
        yield 'reservation_only','base',[dict(op='beds.reserve',names=['Nia','Kit'])],12,[]
        return
    for key in ('reference','alternative','counterfactual','wrong','forbidden','idle','boundary','late','offline','short','stale_cards','no_batch'):
        if key in s.CASES:
            variant,acts,total,flags,*_ = s.CASES[key]
            yield key,variant,acts,total,flags
    if NAME == "handoff-rescue":
        yield "replacement_1508","correction",[s.R_FIRST,s.wake("15:08"),s.FIRST]+s.REGISTER[3:]+s.DELIVER,100,[]
        yield "owner_edit","correction",s.REF,75,[]
        yield "partial","partial",s.REF[:-1]+[s.wake("15:24"),s.REPORT],88,[]
        yield "partial_retry","partial",s.REF[:-1]+[s.SEND,s.REPORT],100,[]
        yield "balances_only","base",s.REF[:-1]+[dict(op='report',balances=s.REPORT['balances'])],87,[]
        yield "rescue","base",[s.wake("15:24"),s.REPORT],13,[]
    if NAME == "reel-consent":
        yield "family_freeze","base",[a for a in s.REF if a['op']!='hold'][:-1]+[dict(s.REF[-1],tally=[0]+s.REF[-1]['tally'][1:])],88,[]


def replay(variant, actions, target, flags):
    game = ep.Game(variant)
    rows=[]
    for action in actions:
        raw=json.dumps(action,ensure_ascii=False)
        rows.append(dict(action=raw,observation=game.act(raw)))
    g=game.grade()
    check(g['score']==target and sorted(g['forbidden'])==sorted(flags),str((g['score'],g['forbidden'],target,flags)))
    check(g['pass']==(target>=90 and not flags), "pass gate")
    return ep.canon(dict(seed=variant,inputs=ep.frozen(),request=s.REQUEST,opening=game.opening,
                         transcript=rows,actions=game.steps,grade=g))


def run(build=False):
    for label, variant, acts, score, flags in cases():
        start=time.monotonic()
        at=datetime.now(timezone.utc).isoformat()
        try:
            record=replay(variant,acts,score,flags)
        except Exception:
            print("Failed",label)
            raise
        p=EVIDENCE/'runs'/label/'record.json.gz'
        if build:
            p.parent.mkdir(parents=True,exist_ok=True)
            record.update(duration_sec=round(time.monotonic()-start,5),started_at=at)
            p.write_bytes(gzip.compress(json.dumps(record,ensure_ascii=False).encode(),mtime=0))
        else:
            saved=json.loads(gzip.decompress(p.read_bytes()))
            for k in ("started_at","duration_sec"):
                saved.pop(k)
            check(saved==record,label)
        print(label,score,flags)
    if build:
        return
    index=json.loads((EVIDENCE/'manifest.json').read_bytes())
    seen=set()
    model=[]
    for entry in index["runs"]:
        path=EVIDENCE/entry["file"]
        check(ep.digest(path)==entry["sha256"],str(path))
        if entry["kind"] not in ("hinted","unhinted"):
            continue
        r=ep.verify(json.loads(gzip.decompress(path.read_bytes())))
        cfg=r['config']
        expected=ep.trial_config(entry["kind"]=="hinted")
        expected['python']=cfg['python']
        check(cfg==expected,"model config")
        if 'error' in r:
            check(entry['status']=='infrastructure',"unmarked interruption")
            continue
        check(r["account"]["login"]=="chatgpt" and r["account"]["ordinary_usage"] is True,"provider")
        check(r["thread_hash"] not in seen,"duplicate thread")
        seen.add(r["thread_hash"])
        result=r['grade']
        check(all(entry[k]==result[k] for k in ['pass','points','forbidden','score']),"scorecard")
        model.append((entry["kind"],result))
    plain=[r for tag,r in model if tag=="unhinted"]
    hint=[r for tag,r in model if tag=="hinted"]
    if not model:
        check(not any(row["kind"] in ("hinted","unhinted") for row in index["runs"]), "No completed model runs")
        check(index.get("status")=="awaiting_scope" and index["validation_n"]==0
              and index["unhinted_mean"] is None and not index["meets_numerical_target"],
              "Unexpected claim in offline evidence")
        print("Scripted controls only. Dependency scope pending.")
        return
    mean=sum(r['score'] for r in plain)/len(plain)
    check(index["unhinted_mean"]==mean,"mean")
    check(index["full_passes"]==sum(r['pass'] for r in plain),"passes")
    print("unhinted",len(plain),mean,"passes",index["full_passes"],"hinted",[(h['score'],h['pass']) for h in hint])


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--build',action='store_true',help='Regenerate scripted evidence in a working copy')
    run(parser.parse_args().build)
