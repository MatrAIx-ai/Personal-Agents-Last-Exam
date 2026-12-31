"""Check a delivery and recompute the ten packaged terminal scores offline."""
import os,sys,hashlib,json,subprocess,tempfile,gzip
from datetime import date
from pathlib import Path
if not __debug__:raise SystemExit('Run with Python assertions enabled')
root=Path(__file__).resolve().parent
read=lambda p:json.loads(p.read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def hashes(folder,table):
    for file,digest in table.items():
        p=(folder/file).resolve()
        assert folder in p.parents and p.is_file() and sha(p)==digest,file
catalog=read(root/'manifest.json')
hashes(root,catalog['files'])
task=catalog['tasks'][0]
t=root/task['path']
ev=root/'demo'/task['id']/'evidence'
index=read(ev/'manifest.json')
hashes(t,index['current_task_inputs'])
start=date.fromisoformat(index['clock']['start'][:10])
history=read(t/'context/user/history.json')['records']
days=sorted({r['date'] for r in history if date.fromisoformat(r['date'])<start})
for r in history:
    path,_,slot=r['source'].partition('#')
    source=read(t/path)
    if slot:assert source[int(slot)]['name'].startswith('May 30' if r['id']=='delivery' else 'June 2')
    else:assert source['at'][:10]==r['date']
assert days==['2026-05-30']
print('Prior family record dates (Asia/Shanghai)',days)
assert len(set(r['id'] for r in index['runs']))==len(index['runs'])
count=0
for r in index['runs']:
    path=ev/r['path']
    hashes(path,r['file_sha256'])
    trace=read(path/'trace.json')
    assert trace['points']==r['points'] and trace['items']==r['items'] and trace['forbidden']==r['forbidden']
    if r['kind']=='historical model development':
        with gzip.open(path/'calls.jsonl.gz','rt') as f:calls=list(map(json.loads,f))
        assert len(calls)==r['calls']
        continue
    with tempfile.TemporaryDirectory() as scratch:
        env=dict(os.environ,PHOTO_RUN=str(path),VERIFIER_DIR=scratch)
        subprocess.run(['sh',str(t/'tests/test.sh')],env=env,check=True,stdout=subprocess.DEVNULL)
        assert read(Path(scratch)/'score.json')==read(path/'score.json'),r['id']
        count+=1
    if r.get('source_run'):
        old=read(ev/'runs'/r['source_run']/'trace.json')
        for k in ['events','native_states','items','facts','report','exports','calls']:assert trace[k]==old[k]
assert sha(ev/'runs/reference-paired/recovered-toast.wav')==sha(t/'context/assets/toast.wav')
print(len(catalog['files']),'package hashes,',len(index['runs']),'evidence entries,',count,'terminal scores verified')
