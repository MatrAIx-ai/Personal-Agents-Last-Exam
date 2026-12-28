"""Rebuild two scripted controls with the single approved history change."""
from pathlib import Path
import json,subprocess,shutil,hashlib,tempfile
p=Path(__file__).resolve().parents[1]
tools=p.parents[1]/'scripts/lifepack'
def node(tool,*args):
 return subprocess.check_output(['node',tools/(tool+'.cjs'),*args],text=True)
def save(path,data):
 path.write_text(json.dumps(data,indent=2,ensure_ascii=False)+'\n')
with tempfile.TemporaryDirectory() as tmp:
 q=Path(tmp)/p.name
 shutil.copytree(p,q,ignore=shutil.ignore_patterns('demo'))
 t=q/'tasks'/q.name
 mail=t/'environment/workspace/mail/seed.json'
 before=mail.read_text()
 assert before.count('fourth weekly dispatch')==1
 after=before.replace('fourth weekly dispatch','third weekly dispatch')
 changed=[(a,b) for a,b in zip(json.loads(before)['messages'],json.loads(after)['messages'],strict=True) if a!=b]
 assert len(changed)==1
 orig,ctrl=changed[0]
 assert orig['id']=='m-loan' and orig['received_at'].startswith('2026-10-21')
 assert {k for k in orig if orig[k]!=ctrl[k]}=={'body'}
 mail.write_text(after)
 cov=q/'history-coverage.json'
 history=json.loads(cov.read_text())
 history['hashes']['mail/seed.json']=hashlib.sha256(mail.read_bytes()).hexdigest()
 save(cov,history)
 node('manifest',q)
 node('manifest',q,'--check')
 out=Path(tmp)/'build'
 node('to-harbor',t,'--out',out)
 for variant in ['reference','alt']:
  log=node('local-run',out,'--agent','oracle','--variant',variant)
  result=json.loads(log.split('final reward: ')[-1])
  assert result['pass']==1 and result['score']==100 and result['F1']==result['F2']==0
  print(variant,'third release',result)
print('PASS only the signed October 21 body changed among records')
