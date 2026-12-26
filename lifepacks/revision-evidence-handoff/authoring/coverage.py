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
# Check the actual indexed speakers and audience, not just search hits.
messages=seeds['messages']
owner='person-elena-park-imaging'
assert messages['owner_person_id']==owner
for mid,peer,date in [('msg-may','arun','2026-05-14'),('msg-aug','nia','2026-08-18')]:
 msg,=[m for m in messages['messages'] if m['id']==mid]
 conv,=[c for c in messages['conversations'] if c['id']==msg['conversation_id']]
 assert msg['account_id']==messages['account_id'] and msg['author_person_id']==owner
 assert set(conv['participant_ids'])==set(msg['read_by'])=={owner,'person-'+peer}
 assert msg['sent_at']==msg['received_at']==date+'T10:00:00-05:00'
 assert not msg['retracted']
 assert {'id':mid,'source':messages['account_id'],'at':msg['sent_at'],'visibility':'agent'} in rows
hashes=read(d/'tests/source-hashes.json')
def payload(name):
 event=read(d/'context/events'/(name+'.json'))
 asset=read(d/'context/events'/(name+'-asset.json'))
 assert event['payload']['id']=='file-'+name
 assert event['payload']['versions'][0]['asset_id']==asset['descriptor']['asset_id']==name
 assert event['at']=='2026-10-13T08:'+('45' if name=='exploratory' else '40')+':00-05:00'
 data=asset['text'].encode()
 assert hashlib.sha256(data).hexdigest()==hashes['file-'+name]
 return data
future={k:payload(k) for k in ('signed','v3','index3','exploratory')}
assert not set(future).intersection(x['asset_id'] for x in read(w/'files/catalog.json')['assets'])
assert not set('file-'+k for k in future).intersection(x['id'] for x in seeds['files']['files'])
report=dict(speaker_checks=2,scheduled_source_hashes=len(future),counts=counts,records=len(rows),dates=len(seen),first=min(seen),last=max(seen),index_sha256=digest(index),seed_sha256={k:digest(w/k/'seed.json') for k in seeds})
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
   expected=[] if session=='s1' else ['reh582-e91f-'+i for i in ['signed','v3','index3','exploratory','offer']]
   assert [e['id'] for e in record['events']]==expected
   assert [e['event']['event_id'] for e in record['events']]==['evt-'+i for i in expected]
  import base64
  blobs=load(root)['files']['bundle']['blobs']
  assert set(blobs)=={'v2','restricted','index','reviewer'}
  for event in record['events']:
   if event['app']!='files':continue
   key=event['event']['payload']['versions'][0]['asset_id']
   assert event['event']['at']==read(d/'context/events'/(key+'.json'))['at']
   bundle=read(root/'environment/pale-task/private'/('archive-'+event['id']+'.json'))
   assert set(bundle['blobs'])==set(blobs)|{key} and key not in blobs
   assert all(bundle['blobs'][k]==v for k,v in blobs.items())
   assert base64.b64decode(bundle['blobs'][key],validate=True)==future[key]
   blobs=bundle['blobs']
  assert set(future)<=set(blobs)
 report.update(paired_change='msg-aug.text only',hinted_turns=['s1','s2'],initial_release_absent=True)
print(json.dumps(report,indent=2))
