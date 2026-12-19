"""Reproduce the Opus comparison in a clean directory with PALE on PATH."""
from datetime import datetime,timezone
from pathlib import Path
import json, hashlib, os, subprocess, sys

HERE=Path(__file__).resolve().parent
PKG=Path(sys.argv[1]).resolve()
OUT=Path(sys.argv[2]).resolve()
ID="undo-the-alder-weight-cut"
AGENT="claude-opus-5-5"
TASK=Path("tasks") / ID
BASE=PKG/"demo"/ID/"evidence"
os.umask(0o077)
def read(p):return json.loads(p.read_text())
def dump(p,d):p.write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n")
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def now():return datetime.now(timezone.utc).isoformat()
def shell(cmd, dest, cwd=PKG, extra=None):
    with dest.open('w') as stream:
        return subprocess.run(cmd, cwd=cwd, stdout=stream, stderr=subprocess.STDOUT, env={**os.environ, **(extra or {})}).returncode
def check_auth():
    data=json.loads(subprocess.check_output(['claude','auth','status'],text=True))
    if not (data.get('loggedIn') and data.get('authMethod')=='claude.ai' and data.get('apiProvider')=='firstParty' and data.get('subscriptionType') in ('pro','max')):
        raise RuntimeError('No signed-in Claude subscription')
def check_task(lock):
    for name,digest in lock['sha256'].items():
        if name.startswith('alder/'):
            assert sha(PKG/name[6:])==digest,name
if __name__=='__main__':
    if not __debug__:raise SystemExit('Run with assertions enabled')
    for k in ('ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','ANTHROPIC_BASE_URL','CLAUDE_CODE_OAUTH_TOKEN',
              'CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX','CLAUDE_CODE_USE_FOUNDRY',
              'PALE_USER_API_KEY','PALE_USER_MODEL','PALE_JUDGE','OPENAI_API_KEY','GEMINI_API_KEY'):
        os.environ.pop(k,None)
    os.environ.update(CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1", DISABLE_AUTOUPDATER="1",
                      PALE_USER_CLAUDE_BIN=str(HERE/'claude-budget'), PILOT_LIMIT='2.50',
                      PYTHONDONTWRITEBYTECODE='1')
    check_auth()
    base=read(BASE/'freeze.json')
    check_task(base)
    OUT.mkdir(parents=True)
    assert shell(['pale-run','lifepack','check','--delivery','.'],OUT/'lifepack.log')==0
    cli=subprocess.check_output(['claude','--version'],text=True).strip()
    cmd=['pale-run','run',str(TASK),'--agent','claude-code:'+AGENT,'--loop','native','--agent-effort','medium',
         '--memory','full','--write-fields','model','--max-steps','30','--trace-observations',
         '--budget','tool_calls=60','--budget','output_tokens=32000','--retries','0']
    lock={k:base[k] for k in ('roster','task_sha256','options','snapshot','trials','runtime','infra','user')}
    lock.update(agent='claude-code:'+AGENT,effort='medium',cli=cli,command=cmd,locked_utc=now(),
                sha256={k:v for k,v in base['sha256'].items() if k.startswith('alder/')},
                launcher_sha256=sha(HERE/'run.py'),guard_sha256=sha(HERE/'claude-budget'),
                max_cli_estimate_usd_per_rollout=2.50,base_freeze_sha256=sha(BASE/'freeze.json'),
                policy='Five unhinted and one hinted. Every attempt retained. Stop if there is an infrastructure or model identity error. No automatic retries.')
    dump(OUT/'freeze.json',lock)
    for name,seed in lock['trials'].items():
        check_auth()
        check_task(lock)
        run=OUT/'batch'/ID/AGENT/name
        meta=OUT/'audit'/name
        meta.mkdir(parents=True)
        args=cmd+['--seed',str(seed)]+(['--hint'] if name.startswith('hinted') else [])
        dump(meta/'command.json',args)
        print(now(), name,flush=True)
        code=shell(args+['--out',str(run)],meta/'execution.log',extra=dict(PILOT_RUN_DIR=str(run)))
        if not (run/'run.json').exists():raise RuntimeError(f'Runner error {code} in {name}')
        assert shell(['pale-run','verify',str(run)],meta/'verify.log')==0
        r=read(run/'run.json')
        print('exit',code,r['status'],r['served']['agent'],r['faults'],flush=True)
        if r['status']!='completed' or r['faults']:raise RuntimeError(f'Not gradable in {name}')
        assert r['served']['agent']['models']==[AGENT] and r['served']['agent']['effort']=='medium'
        assert not r['served']['agent']['also_used']
        assert r['task_sha256']==base['task_sha256'] and r['snapshot']==base['snapshot']
        assert r['options']=={**base['options'],'seed':seed},r['options']
        assert r['infra']==base['infra'] and r['runtime']==base['runtime']
        assert r['hinted']==name.startswith('hinted')
        assert shell([str(TASK/'tests/test.sh')],meta/'verifier.log',extra=dict(PALE_TASK=str(TASK),PALE_RUN_DIR=str(run),PALE_VERIFIER_DIR=str(meta/'reward')))==0
        g=read(run/'grade.json')
        assert g['gradable'] and not g['not_graded']
        print(name,g['score'],g['passed'],r['budget']['spent'],flush=True)
    rc=shell(['pale-run','qualify','batch','--out','qualification.json'],OUT/'qualify.log',OUT)
    assert rc in (0,1) and (OUT/'qualification.json').exists()
    print(read(OUT/'qualification.json')['models'][0]['verdict'])
