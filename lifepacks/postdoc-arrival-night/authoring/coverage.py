"""Validate each selected history ID against the workspace and optionally compare two builds."""
import sys,json,hashlib
from pathlib import Path
from datetime import datetime
from zoneinfo import ZoneInfo
p=Path(__file__).resolve().parents[1]
d=p/'tasks'/p.name
def read(f):return json.loads(f.read_text(encoding='utf8'))
def digest(f):return hashlib.sha256(f.read_bytes()).hexdigest()
w=d/'environment/workspace'
seeds={i.parent.name:read(i) for i in w.glob('*/seed.json')}
h=d/'context/user/history.json'
rows=read(h)['records']
zone=ZoneInfo('America/Chicago')
days=set()
counts={}
assert len({r['id'] for r in rows})==len(rows)==440
for r in rows:
 k=r['source'].split('-')[0]
 counts[k]=counts.get(k,0)+1
 actual,=[v for v in seeds[k]['messages' if k=='mail' else k] if v['id']==r['id']]
 assert r['at']==actual.get('received_at',actual.get('created_at'))
 t=datetime.fromisoformat(r['at']).astimezone(zone)
 assert t<datetime.fromisoformat('2026-10-20T12:00:00-05:00')
 days.add(t.date().isoformat())
assert len(days)==300
assert all(v['id']!='evt-welcome' and 'West Hall' not in str(v) for v in seeds['calendar']['events'])
assert any('West Hall' in v['body'] for v in seeds['mail']['messages'])
# Confirm Leila's outgoing agreement, its recipient and its visibility.
account=seeds['messages']
msg,=[m for m in account['messages'] if m['id']=='msg-aug']
thread,=[c for c in account['conversations'] if c['id']==msg['conversation_id']]
owner='person-leila-nouri-geo'
stamp='2026-08-06T10:00:00-05:00'
assert msg['author_person_id']==account['owner_person_id']==owner
assert msg['account_id']==account['account_id']=='messages-leila'
assert thread['id']=='conv-sam' and not thread['archived']
assert set(thread['participant_ids'])==set(msg['read_by'])=={owner,'person-sam'}
assert msg['created_at']==msg['sent_at']==msg['received_at']==stamp
assert not msg['retracted'] and not msg['edits']
assert dict(id='msg-aug',source=account['account_id'],at=stamp,visibility='agent') in rows
assert {'messages.list','messages.get'}<=set(read(w/'messages/policies.json')['scenario']['allow'])
report=dict(agreement_checked=True,records=counts,unique_dates=len(days),first=min(days),last=max(days),index_sha256=digest(h),seeds={k:digest(w/k/'seed.json') for k in seeds})
from collections import Counter
threads=Counter(m['thread_id'] for m in seeds['mail']['messages'] if m['id'].startswith('archive-'))
report['linked_email_threads']=sum(n>1 for n in threads.values())
report['history_counts_checked']=counts=={'mail':364,'messages':43,'notes':33}
assert report['history_counts_checked'] and report['linked_email_threads']==52
if len(sys.argv)==3:
 def load(folder):
  return {k:read(Path(folder)/'environment/pale-task/private/seed'/(k+'.json')) for k in seeds}
 left,right=map(load,sys.argv[1:])
 def rule(x):return next(m for m in x['messages']['data']['messages'] if m['id']=='msg-aug').pop('text')
 assert rule(left)!=rule(right) and left==right
 report['paired_only_change']='messages/msg-aug/text'
print(json.dumps(report,indent=2))
