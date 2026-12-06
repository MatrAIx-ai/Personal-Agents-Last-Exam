#!/usr/bin/env python3
"""Pair explicitly mapped real-browser observations; never adjust facts or score defaults."""
import json, os, subprocess, hashlib
from pathlib import Path
root=Path(__file__).resolve().parents[4]
evidence=Path(__file__).resolve().parent
out=root/'apps/spacebook/evidence/layout/desktop-completion'
out.mkdir(parents=True,exist_ok=True)
r=json.loads((evidence.parent/'gui-refinement/reference/workflow.json').read_text())
c=json.loads((evidence/'candidate/browser.json').read_text())
assert r['passed'] and c['passed']
rs={s['name']:s for s in r['states']};cs={s['name']:s for s in c['sequences']}
pairs=[('availability-results','01-search','01-search'),('create-parameters','02-create','03-hold-form'),('edit-parameters','05-edit','05-edit-form'),('cancel-confirmation','08-cancel-confirmation','09-cancel-confirmation'),('mobile-availability-results','01-search-mobile','01-mobile-search'),('mobile-create-parameters','02-create-mobile','03-mobile-hold-form'),('mobile-edit-parameters','05-mobile-edit','05-mobile-edit-form'),('mobile-cancel-confirmation','08-cancel-confirmation-mobile','09-mobile-cancel-confirmation')]
metadata=[]
for group, selected in [('desktop', [p for p in pairs if not p[0].startswith('mobile')]),('mobile',[p for p in pairs if p[0].startswith('mobile')])]:
 d=out/group;d.mkdir(exist_ok=True);ref={};app={}
 for name,rn,cn in selected:
  a,b=rs[rn],cs[cn];assert a['viewport']==b['viewport'];assert a['facts']['facts_version']==b['layout_facts']['facts_version']==9
  ref[name]=dict(a['facts'],shot=os.path.relpath(evidence.parent/'gui-refinement/reference'/a['facts']['shot'],d))
  app[name]=dict(b['layout_facts'],shot=os.path.relpath(evidence/'candidate'/b['file'],d))
  metadata.append({'pair':name,'reference':rn,'candidate':cn,'viewport':a['viewport'],'role':'ordinary user acting on own reservation','reference_url':a['url'],'candidate_route':b['route']})
 for filename, data in [('reference.json',ref),('candidate.json',app)]: (d/filename).write_text(json.dumps(data,indent=2)+'\n')
 command=['python3',str(root/'skills/env/skills/gui-layout-compare/scripts/layout_compare.py'),str(d/'reference.json'),str(d/'candidate.json'),'--title','SpaceBook / LibreBooking — '+group]
 result=subprocess.run(command,capture_output=True,text=True,check=True);(d/'layout-compare.txt').write_text(result.stdout)
 result=subprocess.run(command+['--json','--no-report'],capture_output=True,text=True,check=True);(d/'result.json').write_text(result.stdout)
paired={p[2] for p in pairs}
coverage={'pairs':metadata,'candidate_capture_hash':c['package_sha256'],'reference_version':r['version'],'reference_capture_at':r['at'],'unpaired':[],'tool_sha256':{p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in (root/'skills/env/skills/gui-layout-compare/scripts').glob('layout_*.py')}}
for s in c['sequences']:
 if s['name'] in paired: continue
 name=s['name']
 if any(x in name for x in ['hold-review','mobile-hold','expired','stale','disrupted','unavailable','replaced','superseded','previous','notices']): reason='N/A: no equivalent hold, fault, atomic replacement, linked history or notice state established in the ordinary-user reference workflow.'
 elif 'cancelled' in name: reason='N/A: SpaceBook retains a cancelled record; LibreBooking deletes it and removes it from the list.'
 else: reason='Outside the eight planned pairs: no same-state reference capture is included for this specific candidate state. Retained as behavior evidence. This is a capture-coverage limit, not proof that LibreBooking lacks the feature; read-only detail, reload variants are not all measured.'
 coverage['unpaired'].append({'name':name,'reason':reason})
(out/'coverage.json').write_text(json.dumps(coverage,indent=2)+'\n')
print(json.dumps({g:json.loads((out/g/'result.json').read_text()) for g in ['desktop','mobile']},indent=2))
