"""Recompute selected history, including a check against the seeds actually loaded."""
import json,sys,gzip,hashlib
from datetime import datetime,date
from collections import defaultdict,Counter
from pathlib import Path
from zoneinfo import ZoneInfo
if not __debug__:raise RuntimeError("Run without -O")
p=Path(__file__).resolve().parents[1]
e=p/'demo'/p.name/'evidence'
t=p/'tasks'/p.name
w=t/'environment/workspace'
def load(f):return json.loads(f.read_bytes())
old=load(p/'history-coverage.json')
meta=load(w/'meta.json')
tz=ZoneInfo(meta['timezone'])
cut=datetime.fromisoformat(meta['simulated_time'])
assert old['timezone']==tz.key and old['cutoff']==meta['simulated_time']
dates=defaultdict(list)
report=dict(timezone=tz.key,cutoff=cut.isoformat(),sources={},excluded=[],invalid=[])
def stats(days):
    ordered=sorted(days)
    return dict(records=sum(days.values()),distinct=len(days),first=ordered[0],last=ordered[-1],
        max_empty_days=max((date.fromisoformat(y)-date.fromisoformat(x)).days-1 for x,y in zip(ordered,ordered[1:])))
for app,key,fields,col in [('calendar','events',['start'],'title'),('mail','messages',['received_at','sent_at'],'body'),('notes','notes',['created_at'],'body')]:
    name=app+'/seed.json'
    f=w/name
    sha=hashlib.sha256(f.read_bytes()).hexdigest()
    assert sha==old['hashes'][name]
    seed=load(f)
    rows=seed[key]
    assert len(rows)==len({r['id'] for r in rows})
    counts=Counter()
    contents=Counter()
    for r in rows:
        token=app+'/'+r['id']
        try:
            field=next(k for k in fields if r.get(k))
            raw=r[field]
            dt=datetime.fromisoformat(raw)
            if not dt.tzinfo:raise ValueError('ambiguous local timestamp')
        except (ValueError,StopIteration,TypeError):
            report['invalid'].append(token)
            continue
        if dt>=cut:
            report['excluded'].append(token)
            continue
        day=dt.astimezone(tz).date().isoformat()
        counts[day]+=1
        contents[r[col]]+=1
        dates[day].append(token)
    source=dict(path='environment/workspace/'+name,fields=fields,sha256=sha,total_loaded=len(rows),unique_texts=len(contents),**stats(counts))
    report['sources'][app]=source
    print(app,source['records'],source['distinct'],source['unique_texts'])
for day in dates:dates[day].sort()
assert not report['invalid'],report['invalid']
assert sorted(report['excluded'])==['calendar/N8','calendar/monday']
assert dates=={d:sorted(v) for d,v in old['records'].items()}
report['all']=stats({d:len(ids) for d,ids in dates.items()})
report['dates']=dict(sorted(dates.items()))
assert report['all']['records']==668 and report['all']['distinct']==old['dates']==305
out=e/'history/coverage.json'
if sys.argv[1:]==['--write']:out.write_text(json.dumps(report,indent=2)+'\n')
assert report==load(out)
print(report['all'])
for f in sorted((e/'runs').glob('*/s1-state.json.gz')):
    apps=json.loads(gzip.decompress(f.read_bytes()))['apps']
    for app in report['sources']:
        assert apps[app]['initial_data']==load(w/app/'seed.json'),(app,f)
        assert apps[app]['audit'][0]['tool']=='env.load_seed'
print('Verified all first-session seed loads',len(list((e/'runs').glob('*/s1-state.json.gz'))))
