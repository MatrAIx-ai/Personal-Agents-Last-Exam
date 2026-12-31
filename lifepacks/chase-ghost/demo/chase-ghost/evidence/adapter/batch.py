"""Prepare one frozen PALE batch. Only --execute requests model inference."""
import argparse
import hashlib
import json
import os
import subprocess as sp
import sys
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path
from pale_protocol import MODELS, CLI, SECONDS, require, SUFFIX

HERE=Path(__file__).resolve().parent
read=lambda p:json.loads(p.read_bytes())
digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
now=lambda:datetime.now(timezone.utc).isoformat()


def schedule():
    return [dict(engine=k, model=m, kind=kind, index=index, name=f"{k}-{kind}-{index}")
            for kind in ("blind","hint") for index in range(1,6 if kind=="blind" else 2)
            for k,m in MODELS.items()]


def lock(folder,package):
    result={}
    for label,path in [('package',package),('runner',HERE),('builds',folder/'builds')]:
        h=hashlib.sha256()
        for f in sorted(path.rglob('*')):
            if not f.is_file() or '__pycache__' in f.parts:continue
            if label=='runner' and f.suffix!='.py':continue
            rel=f.relative_to(path).as_posix()
            h.update(json.dumps([rel, f.stat().st_mode & 0o111,digest(f)]).encode())
        result[label]=h.hexdigest()
    return result


def validate_result(root,build,job):
    results=list(root.glob('*__*/result.json'))
    require(len(results)==1,'expected one Harbor trial')
    result=read(results[0])
    require(result.get('finished_at') and not result.get('exception_info'),'incomplete Harbor trial')
    require(result['agent_info']['model_info']['name']==job['model'],'Harbor model name')
    sessions=read(build/'lifepack-build.json')['steps']
    require(len(result.get('step_results') or [])==len(sessions),'missing session')
    for step,row in zip(sessions,result['step_results']):
        require(not row.get('exception_info'),'failed session')
        d=results[0].parent/'steps'/step['id']
        files=list((d/'agent').glob('trace-*/done.json'))
        require(len(files)==1,'client evidence')
        record=read(files[0]);meta=record['metadata']
        require(record['status']=='complete' and meta['model']==job['model']
                and meta['code']==0 and meta['effort']=='high' and meta['cli_timeout']==SECONDS,'client mismatch')
        require({'input.txt','cli.jsonl','notes.jsonl','mail.jsonl','files.jsonl','chat.jsonl'}<=set(record['sha256']),'missing trace')
        for key,h in record['sha256'].items():
            require(Path(key).name==key and digest(files[0].parent/key)==h,'trace hash')
        expected=(build/'steps'/step['id']/'instruction.md').read_text()+SUFFIX
        require((files[0].parent/'input.txt').read_text()==expected,'model prompt mismatch')
        reward=read(d/'verifier/reward.json')
        outcome=read(d/'verifier/outcome.json')
        require(reward['score']==outcome['score'] and reward['pass']==int(outcome['pass']),'verifier mismatch')
        require(reward['max_score']==20 and reward['reward']==reward['score']/20,'normalization')
        require(all(reward[k]==v['points'] for k,v in outcome['expected'].items()),'item mismatch')
        require(all(reward[k]==int(v['triggered']) for k,v in outcome['forbidden'].items()),'gate mismatch')
        require(reward['pass']==int(reward['score']>=18 and not reward['F1'] and not reward['F2']),'pass mismatch')
    require(result['verifier_result']['rewards']==reward,'final reward mismatch')
    return reward


def summarize(rows):
    summary={}
    for model in MODELS.values():
        subset=[r for r in rows if r['model']==model]
        valid=[r for r in subset if r.get('status')=='valid']
        a=[r['reward'] for r in valid if r['kind']=='blind']
        b=[r['reward'] for r in valid if r['kind']=='hint']
        ids=sorted((r['kind'],r['index']) for r in valid)
        complete=ids==sorted((j['kind'],j['index']) for j in schedule() if j['model']==model)
        mean=100*sum(r['score']/r['max_score'] for r in a)/len(a) if a else None
        passes=sum(r['pass'] for r in a)
        qualifies=complete and passes==0 and sum(r['score'] for r in a)<50 and b[0]['score']==20 and bool(b[0]['pass']) and not (b[0]['F1'] or b[0]['F2'])
        summary[model]=dict(valid_blind=len(a),passes=passes,percent=mean,hints=[r['score'] for r in b],
                            incomplete=len(subset)-len(valid),complete=complete,meets_pilot_target=qualifies)
    return summary


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('checkout',type=Path);p.add_argument('package',type=Path);p.add_argument('folder',type=Path)
    p.add_argument('--execute',action='store_true')
    p.add_argument('--workers',type=int,choices=range(1,4),default=1)
    p.add_argument('--engine',choices=list(MODELS))
    a=p.parse_args()
    os.umask(0o077)
    repo,pkg,out=(x.resolve() for x in (a.checkout,a.package,a.folder))
    require(not out.is_relative_to(pkg) and not out.is_relative_to(HERE),'use an external output folder')
    require(version('harbor')=='0.27.0','Harbor pin')
    script=repo/'scripts/lifepack'
    name=pkg.name
    rev=sp.check_output(['git','-C',repo,'rev-parse','HEAD'],text=True).strip()
    require(rev=='a5d737b532bbe3713d831ac755a0a163953011ff','review adapter revision first')
    node=sp.check_output(['node','-v'],text=True).strip()
    require(node=='v22.22.0','Node pin')
    sp.run(['node',script/'manifest.cjs',pkg,'--check'],check=True)
    out.mkdir(exist_ok=False,parents=True)
    # Private parent protects the tree. Harbor copies workdir as root and executes as agent.
    out.chmod(0o700)
    os.umask(0o022)
    hint=(pkg/'tasks'/name/'tests/hints.md').read_text().strip()
    for kind in ['blind','hint']:
        build=out/'builds'/kind/name
        sp.run(['node',script/'to-harbor.cjs',pkg/'tasks'/name,'--out',build]+(['--hinted'] if kind=='hint' else []),check=True)
        m=read(build/'lifepack-build.json')
        require(not m['runtime_modified'] and m['hinted']==(kind=='hint') and not m['probe'],'build mode')
        require(m['integrity']['manifest_sha256']==digest(pkg/'manifest.json'),'package pin')
        for step in m['steps']:
            instruction=(build/'steps'/step['id']/'instruction.md').read_text()
            require(instruction.count(hint)==int(kind=='hint'),'hint placement')
            if kind=='hint':
                src=(out/'builds/blind'/name/'steps'/step['id']/'instruction.md').read_text()
                require(instruction.replace('\n\n'+hint,'')==src,'unequal task text')
    os.umask(0o077)
    engines=[a.engine] if a.engine else list(MODELS)
    jobs=[j for j in schedule() if j['engine'] in engines]
    frozen=lock(out,pkg)
    config=dict(task=name,utc=now(),checkout=rev,node=node,harbor=version('harbor'),planned_cli=CLI,
                package_sha256=digest(pkg/'manifest.json'),frozen=frozen,effort='high',session_seconds=SECONDS,
                sampling='fixed scenario, fresh session, service defaults',execute=a.execute,jobs=jobs)
    config['workers']=a.workers
    if a.execute:
        from pale_portable import version as client_version
        config['observed_cli']={k:client_version(k) for k in engines}
        config['docker']=sp.check_output(['docker','version','--format','{{.Server.Version}}'],text=True).strip()
    (out/'batch.json').write_text(json.dumps(config,indent=2)+'\n')
    if not a.execute:
        print('PLAN ONLY',name,len(jobs),'jobs, no model calls')
        return
    env=dict(os.environ,PYTHONPATH=str(HERE),PYTHONDONTWRITEBYTECODE='1',LITELLM_LOCAL_MODEL_COST_MAP='True')
    rows=[]
    def run_one(job):
        require(lock(out,pkg)==frozen,'changed batch inputs')
        build=out/'builds'/job['kind']/name
        argv=['harbor','run','-p',str(build),'--jobs-dir',str(out/'runs'),'--job-name',job['name'],
              '-r','0','--force-build','-a','pale_portable:Personal','-m',job['model']]
        item=dict(job,start=now(),status='started')
        with (out/'events.jsonl').open('a') as log:
            print(json.dumps(item),file=log,flush=True)
            try:
                with (out/(job['name']+'.log')).open('xb') as f:
                    proc=sp.run(argv,stdout=f,stderr=sp.STDOUT,env=env)
                require(proc.returncode==0,'Harbor process failure')
                reward=validate_result(out/'runs'/job['name'],build,job)
                item.update(status='valid',reward=reward)
            except Exception as exc:
                item.update(status='review-required',error=type(exc).__name__,reason=str(exc)[:200])
            item['end']=now()
            print(json.dumps(item),file=log,flush=True)
        require(lock(out,pkg)==frozen,'changed batch inputs')
        return item
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(a.workers) as pool:
        for kind in ('blind','hint'):
            group=[job for job in jobs if job['kind']==kind]
            rows.extend(pool.map(run_one,group))
            if any(row['status']!='valid' for row in rows):break
    totals={k:v for k,v in summarize(rows).items() if k in [MODELS[e] for e in engines]}
    (out/'summary.json').write_text(json.dumps(totals,indent=2)+'\n')
    print(json.dumps(totals))
    require(all(v['complete'] for v in totals.values()),'incomplete batch, retain every attempt and investigate')


if __name__=='__main__':main()
