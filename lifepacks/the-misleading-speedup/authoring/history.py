"""Read the actual v44 historical records. No renderer or pre-edit seed required."""
import collections, datetime, hashlib, json, sys
from pathlib import Path
from zoneinfo import ZoneInfo
root=Path(__file__).resolve().parents[1]
base=root/'tasks'/root.name/'environment/workspace'
ref=json.loads((root/'history-coverage.json').read_bytes())
tz=ZoneInfo('America/Los_Angeles')
cutoff=datetime.datetime.fromisoformat('2026-11-16T09:00:00-08:00')
assert ref['timezone']==tz.key and ref['cutoff']==cutoff.isoformat()
by_day=collections.defaultdict(list)
sources={}
for app,records,field,total in [('mail','messages','received_at',650),('notes','notes','created_at',20),('files','files','created_at',12)]:
    rel=app+'/seed.json'
    raw=(base/rel).read_bytes()
    sha=hashlib.sha256(raw).hexdigest()
    assert sha==ref['hashes'][rel], rel
    entries=json.loads(raw)[records]
    dates=set()
    assert len(entries)==len({x['id'] for x in entries})==total
    for item in entries:
        stamp=datetime.datetime.fromisoformat(item[field])
        assert stamp.tzinfo is not None and stamp<cutoff,item['id']
        date=stamp.astimezone(tz).date().isoformat()
        by_day[date].append(app+'/'+item['id'])
        dates.add(date)
    sources[app]=dict(source=rel,field=field,sha256=sha,records=total,distinct_dates=len(dates),first=min(dates),last=max(dates))
assert {k:sorted(v) for k,v in by_day.items()}=={k:sorted(v) for k,v in ref['records'].items()}
days=sorted(map(datetime.date.fromisoformat,by_day))
gap=max((b-a).days-1 for a,b in zip(days,days[1:]))
assert len(days)==ref['dates']==310 and gap==ref['max_empty_days']
out=dict(timezone=tz.key,first_session_exclusive=cutoff.isoformat(),sources=sources,
         total=sum(map(len,by_day.values())),distinct_dates=len(days),max_empty_days=gap,
         first=min(by_day),last=max(by_day),invalid_or_missing_dates=0,
         exclusions='Only seeds count. Timeline events and agent actions excluded. Invalid and future dates fail the check.',
         dates=dict(sorted(by_day.items())))
if '--check' in sys.argv:
    print('PASS',out['total'],'records',len(days),'dates',min(by_day),max(by_day),'largest gap',gap)
else:
    print(json.dumps(out,indent=2))
