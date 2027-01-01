"""Run from repository root with Harbor 0.27.0 installed. Never uploads traces."""
from pathlib import Path
from datetime import datetime,timezone
from importlib.metadata import version
import argparse,subprocess,json,hashlib,os,sys
p=argparse.ArgumentParser()
p.add_argument('phase',choices=['pilot','formal'])
p.add_argument('--agent',choices=['codex','gemini-cli'],required=True)
p.add_argument('--model',required=True)
p.add_argument('--batch',type=Path,required=True)
p.add_argument('--reviewed-pilot',type=Path)
p.add_argument('--authorize-provider-usage',action='store_true')
args=p.parse_args()
def check(x,m):
    if not x:raise SystemExit(m)
def save(path,x):path.write_text(json.dumps(x,indent=2)+'\n')
def read(path):return json.loads(path.read_text())
def now():return datetime.now(timezone.utc).isoformat()
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def run(*cmd):subprocess.run(cmd,check=True)
root=Path('lifepacks/inez-calder')
task=root/'tasks/fixture-swap-limit'
agents={'codex':('OPENAI_API_KEY',['gpt-6.2-astra','gpt-6-astra']),'gemini-cli':('GEMINI_API_KEY',['gemini-4-argon'])}
key,models=agents[args.agent]
check(args.model in models,'Check the eligible model ID against the current roster.')
check(args.authorize_provider_usage,'Metered model usage disabled. Review the provider budget before enabling it.')
check(os.environ.get(key),'Set '+key+' privately in the runtime.')
check(version('harbor')=='0.27.0','Install Harbor 0.27.0.')
run('node','scripts/lifepack/manifest.cjs',str(root),'--check')
cfg=dict(model=args.model,agent=args.agent,harbor=version('harbor'),manifest=digest(root/'manifest.json'),roster='2026-12-01',reasoning='agent default',budget='task.toml defaults',seed='provider default',adapter='0.2.1')
if args.phase=='formal':
    check(args.reviewed_pilot,'Review an unhinted pilot first.')
    pilot=read(args.reviewed_pilot/'summary.json')
    check(pilot['phase']=='pilot' and pilot['runs'][0]['status']=='completed','A successful infrastructure check and scored pilot are required.')
    check(pilot['config']==cfg,'Pilot settings or package changed. Recheck the pilot before proceeding.')
os.umask(0o077)
b=args.batch.resolve()
b.mkdir(parents=True,exist_ok=False)
runs=['pilot'] if args.phase=='pilot' else ['unhinted-'+str(i) for i in range(1,6)]+['hinted']
report=dict(started=now(),phase=args.phase,config=cfg,planned=runs,runs=[])
save(b/'summary.json',report)
for flag in ['unhinted','hinted'] if args.phase=='formal' else ['unhinted']:
    run('node','scripts/lifepack/to-harbor.cjs',str(task),'--out',str(b/flag),*(['--hinted'] if flag=='hinted' else []))
for name in runs:
    job=b/'jobs'/name
    cmd=['harbor','run','-p',str(b/('hinted' if name=='hinted' else 'unhinted')),'-a',args.agent,'-m',args.model,'--jobs-dir',str(b/'jobs'),'--job-name',name]
    entry=dict(name=name,started=now(),status='started',command=cmd)
    report['runs'].append(entry);save(b/'summary.json',report)
    result=subprocess.run(cmd)
    entry.update(exit_code=result.returncode,ended=now(),status='infrastructure_review')
    save(b/'summary.json',report)
    paths=list(job.glob('*/steps'))
    check(result.returncode==0 and len(paths)==1,'Inspect job artifacts. Batch stopped. Preserve every attempt.')
    steps=paths[0]
    trial=read(steps.parent/'result.json')
    check(not trial.get('exception_info') and not any(s.get('exception_info') for s in trial.get('step_results') or []) and trial.get('reward_valid') is not False,'Trial exception. Retain evidence and review before restarting.')
    outcomes=[read(steps/f's{i}/verifier/outcome.json') for i in [1,2,3]]
    final=outcomes[-1]
    entry.update(status='completed',score=final['score'],passed=final['pass'],step_scores=[o['score'] for o in outcomes],trace=str(steps),cost_review='Inspect provider billing and step usage before reporting.')
    save(b/'summary.json',report)
    with (b/(name+'-records.txt')).open('w') as out:
        subprocess.run([sys.executable,str(root/'authoring/fixture-swap-limit/records.py'),*[str(steps/f's{i}/verifier/state.json') for i in [1,2,3]]],stdout=out,check=True)
if args.phase=='formal':
    a=report['runs'][:-1];h=report['runs'][-1]
    report.update(unhinted_mean=sum(r['score'] for r in a)/500,unhinted_passes=sum(r['passed'] for r in a),hinted_full=h['passed'] and h['score']==100)
save(b/'summary.json',report)
print('Private evidence:',b)
