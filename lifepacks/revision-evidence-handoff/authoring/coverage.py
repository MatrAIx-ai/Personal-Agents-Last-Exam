"""Check selected records and compare the three development builds."""
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
from collections import Counter
import hashlib,sys,json
p=Path(__file__).resolve().parents[1]
d=p/'tasks'/p.name
w=d/'environment/workspace'
def read(f):return json.loads(f.read_text(encoding='utf8'))
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
seeds={i.parent.name:read(i) for i in w.glob('*/seed.json')}
index=d/'context/user/history.json'
rows=read(index)['records']
seen=set()
counts=Counter()
assert len({x['id'] for x in rows})==len(rows)==420
for r in rows:
 k=r['source'].split('-')[0]
 actual,=[x for x in seeds[k]['messages' if k=='mail' else k] if x['id']==r['id']]
 assert actual.get('received_at',actual.get('created_at'))==r['at']
 t=datetime.fromisoformat(r['at']).astimezone(ZoneInfo('America/Chicago'))
 assert t<datetime.fromisoformat('2026-10-12T14:00:00-05:00')
 counts[k]+=1
 seen.add(t.date().isoformat())
assert len(seen)==300
assert any(m['id']=='m-availability' and m['folder']=='sent' and m['sent_at']=='2026-10-12T13:30:00-05:00' for m in seeds['mail']['messages'])
report=dict(counts=counts,records=len(rows),dates=len(seen),first=min(seen),last=max(seen),index_sha256=digest(index),seed_sha256={k:digest(w/k/'seed.json') for k in seeds})
if len(sys.argv)==4:
 base,paired,hinted=map(Path,sys.argv[1:])
 def load(root):
  return {k:read(root/'environment/pale-task/private/seed'/(k+'.json')) for k in seeds}
 a,b=load(base),load(paired)
 assert a==load(hinted)
 def remove_rule(seed):return next(m for m in seed['messages']['data']['messages'] if m['id']=='msg-aug').pop('text')
 assert remove_rule(a)!=remove_rule(b) and a==b
 hint=(d/'tests/hints.md').read_text().strip()
 for root in [base,paired,hinted]:
  for session in ('s1','s2'):
   step=root/'steps'/session
   record=read(step/'workdir/.pale-step.json')
   assert (hint in record['opening'])==(root==hinted)
   assert (hint in (step/'instruction.md').read_text())==(root==hinted)
   assert [e['id'] for e in record['events']]==([] if session=='s1' else ['signed','v3','index3','exploratory','offer'])
  assert set(load(root)['files']['bundle']['blobs'])=={'v2','restricted','index','reviewer'}
 report.update(paired_change='msg-aug.text only',hinted_turns=['s1','s2'],initial_release_absent=True)
print(json.dumps(report,indent=2))
