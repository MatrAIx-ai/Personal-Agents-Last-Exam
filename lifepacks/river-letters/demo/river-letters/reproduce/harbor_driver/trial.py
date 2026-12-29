"""Run an isolated job, recording durations and infrastructure failures even before a client starts."""
import os,sys,subprocess,hashlib,json,time,shutil,datetime
from pathlib import Path
from client import save,MODEL,h,clean
from desk import now

def trial(build,dst,kind,run_id):
    build,dst=Path(build).resolve(),Path(dst).resolve()
    dst.mkdir(parents=True,exist_ok=False)
    metadata=json.loads((build/'lifepack-build.json').read_text())
    transcripts=dst/'transcripts'
    transcripts.mkdir()
    env=dict(os.environ,PALE_TRANSCRIPTS=str(transcripts),PYTHONDONTWRITEBYTECODE='1',
             LITELLM_LOCAL_MODEL_COST_MAP='True',PYTHONPATH=str(Path(__file__).resolve().parent))
    agent={'reference':'oracle','alternative':'oracle','nop':'nop','probe':'oracle',
           'plumbing':'pale_agent:PlumbingCheck','unhinted':'pale_agent:PALEAgent','hinted':'pale_agent:PALEAgent'}[kind]
    assert metadata['hinted']==(kind=='hinted') and metadata['probe']==(kind=='probe')
    cmd=['harbor','run','-p',str(build),'-a',agent,'-n','1','-r','0','--jobs-dir',str(dst/'jobs'),'--job-name','trial','--no-force-build']
    if kind in ('unhinted','hinted'):
        cmd+=['-m',MODEL]
    p={'id':run_id,'task':metadata['task_id'],'kind':kind,'start':now(),'status':'starting',
       'build_sha256':h(build/'lifepack-build.json'),'agent':agent,'sessions':metadata['steps']}
    anchor=time.monotonic()
    save(dst/'record.json',p)
    with (dst/'console.txt').open('wb') as console:
        sp=subprocess.run(cmd,stdout=console,stderr=subprocess.STDOUT,env=env)
    p.update(exit=sp.returncode,finished=now(),elapsed_seconds=round(time.monotonic()-anchor,3),status='infrastructure-error')
    try:
        trials=list((dst/'jobs/trial').glob('*/result.json'))
        assert len(trials)==1, 'No unique Harbor trial result'
        result=json.loads(trials[0].read_text())
        p['trial']=trials[0].parent.name
        if result.get('exception_info'):
            raise RuntimeError(result['exception_info']['exception_type']+': '+result['exception_info'].get('exception_message','')[:590])
        assert sp.returncode==0,'Harbor exit '+str(sp.returncode)
        checks=[]
        for step in metadata['steps']:
            sd=trials[0].parent/'steps'/step['id']
            outcome=json.loads((sd/'verifier/outcome.json').read_text())
            reward=json.loads((sd/'verifier/reward.json').read_text())
            assert reward['score']==outcome['score']
            checks.append(reward)
            if kind=='probe':
                oracle=(sd/'agent/oracle.txt').read_text()
                assert ('RESULT session '+step['id']+': 0 open') in oracle and 'FAIL  ' not in oracle
        p.update(rewards=checks,score=checks[-1]['score'],passed=checks[-1]['pass']==1)
        if kind in ('unhinted','hinted'):
            calls=[json.loads(f.read_text()) for f in sorted(transcripts.glob('*/client.json'))]
            assert len(calls)==len(checks)
            assert all(c['status'] in ('completed','timeout','empty-response') for c in calls)
            p['clients']=[c['status'] for c in calls]
        else:
            expect=kind in ('reference','alternative')
            assert p['passed']==expect and p['score']==(100 if expect else 0),p
        p['status']='complete'
    except Exception as ex:
        p['error']=clean(str(ex))[:650]
    save(dst/'record.json',p)
    print(run_id,p['status'],p.get('score'),p.get('clients'),p.get('error',''),p['elapsed_seconds'],flush=True)
    return p

if __name__=='__main__':
    assert sys.argv[3] not in ('unhinted','hinted'), 'Use batch.py for scored runs'
    p=trial(*sys.argv[1:5])
    sys.exit(p['status']!='complete')
