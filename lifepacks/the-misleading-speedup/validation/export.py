"""Index a completed offline validation in a separate output directory."""
from pathlib import Path
import sys,json,shutil,hashlib,gzip
from datetime import datetime
p=Path(__file__).resolve().parents[1]
read=lambda f:json.loads(f.read_bytes())
def save(f,d):f.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
out,dest=map(lambda x:Path(x).resolve(),sys.argv[1:3])
assert not dest.exists() and p not in dest.parents
dest.mkdir(mode=0o700)
runs=dest/'runs'
runs.mkdir()
task=p.name
version=read(p/'manifest.json')['package_version']
inputs={str(f.relative_to(p)):sha(f) for name in ['tasks','authoring','validation'] for f in sorted((p/name).rglob('*')) if f.is_file() and '__pycache__' not in f.parts}
save(dest/'inputs.json',inputs)
checks=dest/'checks'
checks.mkdir()
for file in ['counterfactual.txt','overcredit.txt','local.txt','exact.txt','reset.txt','calibration.json','grader.txt','discovery.json','history.json','controls.txt']:
 shutil.copyfile(out/file,checks/file)
assert 'PASS: 13 cases' in (checks/'local.txt').read_text()
assert read(checks/'calibration.json')['passed']
assert len([l for l in (checks/'controls.txt').read_text().splitlines() if l.startswith('PASS ')])==3
doc=dict(task_id=task,package_version=version,revision='v46',coverage='offline only',qualification=None,
 proposal='3e5f530d6f2049596f97068cbd5724872f577698',
 inputs_sha256=sha(dest/'inputs.json'),inputs='inputs.json',
 defaults=dict(execution='Linux Slurm CPU',software=dict(node='22.16.0',python='3.12.13',harbor='0.27.0',adapter='0.2.1'),
  dependencies='See package manifest and validation/requirements.txt',model=None,seed=None,
  resources='Task timeouts in task.toml, CPU only. Deterministic scenario, fresh workspace for each run.',
  sessions=2,simulated_start='2026-11-16T09:00:00-08:00',simulated_last='2026-11-16T15:00:00-08:00',
  script='context/user/script.json',grader='tests/grade.cjs + scripted controls',hinted=False,
  user='Mira Vale, fixed session openings',inference_usd=0,tokens=0,scenario='context/timeline.yaml'),
 historical='history/archives.json',runs=[])
def index(run,kind,times,score,other):
 path=runs/run
 t0,t1=(times[k] for k in ['started','finished'])
 seconds=(datetime.fromisoformat(t1)-datetime.fromisoformat(t0)).total_seconds()
 doc['runs'].append(dict(run_id=run,task_id=task,run_type=kind,**times,seconds=seconds,
  inputs_sha256=doc['inputs_sha256'],status='completed',scored_batch=False,
  reward=score,**other,artifacts={str(f.relative_to(dest)):sha(f) for f in sorted(path.rglob('*')) if f.is_file()}))
for root in sorted((out/'kept').iterdir()):
 run='local-'+root.name
 shutil.copytree(root,runs/run)
 index(run,'local scripted control', read(root/'times.json'),read(root/'reward.json'),dict(variant=root.name))
for name in ('reference','nop','probe'):
 result,=(out/'harbor/jobs'/name).glob('*/result.json')
 info=read(result)
 assert info['reward_valid'] and not info['exception_info']
 run='harbor-'+name
 steps=[]
 for step in ['s1','s2']:
  src=result.parent/'steps'/step
  dst=runs/run/step
  dst.mkdir(parents=True)
  state=src/'verifier/state.json'
  artifact=src/'artifacts/pale-state.json'
  assert read(state)==read(artifact)
  (dst/'state.json.gz').write_bytes(gzip.compress(state.read_bytes(),mtime=0))
  for f in ['outcome.json','reward.json']:
   shutil.copyfile(src/'verifier'/f,dst/f)
  log=src/'agent/oracle.txt'
  if log.exists():shutil.copyfile(log,dst/'oracle.txt')
  if name=='probe':assert '0 open' in log.read_text()
  steps.append(dict(session=step,artifact_sha256=sha(artifact),state_matches_verifier=True,reward=read(dst/'reward.json')))
 index(run,'Harbor '+name,dict(started=info['started_at'],finished=info['finished_at']),steps[-1]['reward'],
    dict(trial=result.parent.name,steps=steps,tar_fallback='retrying upload with tar stream' in (result.parent/'trial.log').read_text()))
assert len(doc['runs'])==16
save(dest/'manifest.json',doc)
print('PASS indexed',len(doc['runs']),'offline trials')
