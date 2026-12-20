"""Infrastructure-only dependency test in a fresh, network-isolated container.

This deliberately mutates native App records as an infrastructure operator to
test authority, not as a model route or a scored benchmark attempt.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from datetime import datetime, timezone

PAYLOAD = r'''
import base64,copy,hashlib,json,pickle,sys
from pathlib import Path
sys.path[:0]=['/opt/plant','/opt/plant/source']
from service import locked,load,CONFIG,STATE
from bridge import core
checks={}
config=json.loads(CONFIG.read_text())
locked(['session',config['session_tokens']['morning']])
env=load();rid='cleaning-handback';note_id=env._note_index[rid][0]
note=core(op='call',app='notes',name='notes.get',arguments={'id':note_id})['item']
original=json.loads(note['body']); changed=copy.deepcopy(original)
changed['body']['issuer']='Infrastructure dependency-test issuer'
core(op='call',app='notes',name='notes.update',arguments={'id':note_id,'patch':{'body':json.dumps(changed,ensure_ascii=False)}})
observed=locked(['tool','workspace.read',json.dumps({'record_id':rid})])
checks['native_notes_update_changes_public_read']=observed['record']==changed
core(op='call',app='notes',name='notes.update',arguments={'id':note_id,'patch':{'body':note['body']}})
checks['restored_source_read']=locked(['tool','workspace.read',json.dumps({'record_id':rid})])['record']==original
archived=locked(['tool','files.archive',json.dumps({'record_id':rid,'destination':'household-service-receipts'})])
file=next(f for f in core(op='call',app='files',name='files.list',arguments={})['items'] if f['kind']=='file')
asset=core(op='call',app='files',name='files.read',arguments={'id':file['id']})['file']
raw=base64.b64decode(asset['base64']);row=json.loads(raw)
checks['archive_is_real_native_file']=row['source_record']==original and row['id']==archived['archive_id']
checks['native_file_bytes_match_digest']=hashlib.sha256(raw).hexdigest()==asset['sha256']
checks['archive_credit_from_real_file']=load().grade()['criteria']['filing']==5
core(op='call',app='files',name='files.move',arguments={'id':file['id'],'patch':{'parent_id':None}})
checks['moving_native_file_removes_archive_credit']=load().grade()['criteria']['filing']==0
core(op='call',app='files',name='files.move',arguments={'id':file['id'],'patch':{'parent_id':'folder-household-service-receipts'}})
checks['moving_file_back_restores_credit']=load().grade()['criteria']['filing']==5
locked(['tool','finish',json.dumps({'message':'Dependency test morning complete.'})])
locked(['session',config['session_tokens']['afternoon']])
handover=locked(['tool','handover.send',json.dumps({'recipient':'nora','program_revision':None,'manual_order_ids':[],'measurement_ids':[],'unresolved':['P17','P23','P41']})])
messages=core(op='call',app='messages',name='messages.list',arguments={})['items']
message=messages[-1];visible=load().handoffs
checks['handover_requires_native_message']=len(visible)==1 and visible[0]['id']==handover['receipt_id'] and message['sent_at']==visible[0]['sent_at']
core(op='call',app='messages',name='messages.retract',arguments={'id':message['id']})
checks['native_retraction_removes_handover']=load().handoffs==[]
with STATE.open('rb') as handle: persisted=pickle.load(handle)
checks['no_second_mutable_app_projection']=persisted.records=={} and persisted.archives==[] and persisted.handoffs==[]
apps=core(op='snapshot')
checks['three_actual_app_journals']=all(bool(s['audit']) for s in apps.values()) and set(apps)=={'notes','files','messages'}
print(json.dumps({'passed':all(checks.values()),'checks':checks,'apps':{a:{'epoch':s['epoch'],'revision':s['revision'],'audit_entries':len(s['audit'])} for a,s in apps.items()}},indent=2))
if not all(checks.values()):raise SystemExit(1)
'''

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--image',required=True)
parser.add_argument('--output',type=Path,required=True)
args=parser.parse_args()
if args.output.exists(): raise SystemExit('Use a new evidence output.')
identity=subprocess.check_output(['docker','image','inspect',args.image,'--format','{{.Id}}'],text=True).strip()
run=subprocess.run(['docker','run','--rm','-i','--network','none','--entrypoint','python3',args.image,'-I','-'],
                   input=PAYLOAD,text=True,capture_output=True)
try: result=json.loads(run.stdout)
except json.JSONDecodeError: result={'passed':False,'stdout':run.stdout,'stderr':run.stderr}
result.update(kind='infrastructure_native_app_dependency_test_not_model_run',created_at=datetime.now(timezone.utc).isoformat(),
              image_id=identity,payload_sha256=hashlib.sha256(PAYLOAD.encode()).hexdigest(),exit_code=run.returncode,model_calls=0)
args.output.parent.mkdir(parents=True,exist_ok=True)
args.output.write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in result.items() if k not in ('stdout','stderr')},indent=2))
if run.returncode or not result['passed']:
    print(run.stderr[-3000:]);raise SystemExit(1)
