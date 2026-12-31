"""Run with the package directory as argument. No network or App accounts required."""
from pathlib import Path
import hashlib,json,re,sys
from datetime import date,datetime
from zoneinfo import ZoneInfo
p=Path(sys.argv[1]).resolve()
t=p/'tasks'/p.name
ws=t/'environment/workspace'
read=lambda q:json.loads(q.read_text())
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
z=ZoneInfo(read(t/'context/user/persona.json')['timezone'])
cutoff=datetime.fromisoformat(read(ws/'meta.json')['simulated_time'])
assert cutoff.tzinfo and 'start: '+cutoff.isoformat() in (t/'context/timeline.yaml').read_text()
all_days=set();summary={};records=0;occurrences=0
for source,coll,field in [('notes','notes','created_at'),('mail','messages','received_at'),('files','files','at')]:
 f=ws/source/'seed.json'
 data=read(f)[coll];records+=len(data)
 days={}
 def count(key,ts):
  if re.fullmatch(r'\d{4}-\d{2}-\d{2}',ts):
   day=date.fromisoformat(ts)
   assert day<cutoff.astimezone(z).date(),key
  else:
   when=datetime.fromisoformat(ts)
   assert when.tzinfo and when<cutoff,key
   day=when.astimezone(z).date()
  assert day.year==2026
  days.setdefault(day.isoformat(),[]).append(key)
  all_days.add(day.isoformat())
 for a in data:
  if source=='files':
   for v in a['versions']:
    count(a['id']+'#'+str(v['number']),v[field])
    if a['id']=='coast':
     sheets=(ws/'files/assets'/(v['asset_id']+'.txt')).read_text().strip().split('\n\n')
     for sheet in sheets:
      lines=sheet.splitlines();assert len(lines)==9
      close=date.fromisoformat(lines[0].split()[1])
      assert close<=date.fromisoformat(v['at'][:10])
      for j,row in enumerate(lines[2:]):
       day,next_preset,seconds=row.split()
       assert next_preset=='ABCDEFG'[j] and int(seconds)>=0
       assert (close-date.fromisoformat(day)).days==6-j
       count(v['asset_id']+'#'+next_preset,day)
  else:
   count(a['id'],a[field])
   if source=='notes' and a['archived']:
    for line in a['body'].splitlines():
     if re.match(r'^\d{4}-\d\d-\d\d ',line):count(a['id']+'#occurrence',line[:10])
 occurrences+=sum(map(len,days.values()))
 summary[source]=dict(path=str(f.relative_to(p)),sha256=sha(f),records=len(data),dates=len(days),breakdown=days)
print(json.dumps(dict(sources=summary,record_count=records,dated_entries=occurrences,distinct_dates=len(all_days),first=min(all_days),last=max(all_days),timezone=z.key,cutoff=cutoff.isoformat(),older_text_dates=0,invalid=0,exclusions='Only the opening workspace seeds count. Later scheduled Mail events and generated actions are excluded. Missing, invalid, out-of-window and ambiguous same-day dates stop this calculation.'),indent=2))
