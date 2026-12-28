"""Local development overlay. Shared adapter and source runtime stay untouched."""
import argparse,json,hashlib,subprocess
from pathlib import Path
p=Path(__file__).resolve().parents[1]
repo=p.parents[1]
parser=argparse.ArgumentParser()
parser.add_argument('out',type=Path)
parser.add_argument('--paired',action='store_true')
parser.add_argument('--hinted',action='store_true')
parser.add_argument('--probe',action='store_true')
args=parser.parse_args()
out=args.out.resolve()
task=p/'tasks'/p.name
subprocess.run(['node',repo/'scripts/lifepack/to-harbor.cjs',task,'--out',out]+(['--probe'] if args.probe else []),check=True)
def save(path,data):
 path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
def digest(path):
 return hashlib.sha256(path.read_bytes()).hexdigest()
changes={}
def replace(path,old,new):
 text=path.read_text(encoding='utf8')
 if text.count(old)!=1: raise RuntimeError('Unexpected upstream file '+str(path))
 before=digest(path)
 path.write_text(text.replace(old,new),encoding='utf8')
 changes[str(path.relative_to(out))]=[before,digest(path)]
# Preserve only task-specific synthetic writes in the private verifier snapshot.
core=out/'environment/pale/runtime/core/mcp.cjs'
marker='const summary={status:result.status,object_id:'
replace(core,marker,"""if(role==='agent' && result.status==='committed' &&
    ['mail.draft.create','mail.draft.update','calendar.create','calendar.update','notes.create','notes.update'].includes(name)){
   safeInput.taskWrite=structuredClone(args.patch || args);
 }
 """+marker)
if args.paired:
 path=out/'environment/pale-task/private/seed/messages.json'
 data=json.loads(path.read_text())
 old=next(x for x in data['data']['messages'] if x['id']=='msg-aug')['text']
 replace(path,old,"Sam, for the October visit the working key is enough for self-entry even after midnight. I do not need a fresh invitation.")
if args.hinted:
 hint=(task/'tests/hints.md').read_text().strip()
 for step in ['s1','s3']:
  q=out/'steps'/step
  opening=q/'workdir/.pale-step.json'
  text=json.loads(opening.read_text())['opening']
  replace(q/'instruction.md',text,text+'\n\n'+hint)
  old=digest(opening)
  replace(opening,json.dumps(text,ensure_ascii=False),json.dumps(text+'\n\n'+hint,ensure_ascii=False))
  lock=next((out/'environment/pale-task/private/steps').glob('*-'+old))
  lock.rename(lock.with_name(lock.name.replace(old,digest(opening))))
 assert hint not in (out/'steps/s2/instruction.md').read_text()
record=out/'lifepack-build.json'
meta=json.loads(record.read_text())
meta.update(runtime_modified=True,hinted=args.hinted,paired=args.paired,development_overlay=changes)
save(record,meta)
