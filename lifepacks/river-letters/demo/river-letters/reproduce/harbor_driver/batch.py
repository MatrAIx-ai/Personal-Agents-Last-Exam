"""Freeze input bytes and a complete validation sequence before starting any scored run."""
import os, sys, json, subprocess, hashlib, shutil, platform, importlib.metadata
from pathlib import Path
from trial import trial
from client import MODEL,EFFORT,TIMEOUT,h,save,PREFACE
from desk import now,TOOLS

def load(p):return json.loads(p.read_text())
def hash_tree(root):
    return {p.relative_to(root).as_posix():h(p) for p in sorted(root.rglob('*')) if p.is_file() and '__pycache__' not in p.parts}
def command(*args):
    return subprocess.check_output(args,text=True,stderr=subprocess.DEVNULL).strip()
def fresh_inputs(pkg,plain,hinted):
    code=Path(__file__).resolve().parent
    slug=pkg.name
    t=pkg/'tasks'/slug
    package=load(pkg/'manifest.json')
    inputs={key:h(code/key) for key in ['desk.py','client.py','pale_agent.py','trial.py','batch.py']}
    sources=hash_tree(t)
    for key,digest in sources.items():
        assert package['files']['tasks/'+slug+'/'+key]==digest
    records={};hint=(t/'tests/hints.md').read_text().strip()
    for which,d in [('plain',plain),('hinted',hinted)]:
        info=load(d/'lifepack-build.json')
        assert not info['probe'] and info['hinted']==(which=='hinted')
        assert info['task_id']==slug
        openings={}
        for step in info['steps']:
            s=step['id']
            msg=(d/f'steps/{s}/instruction.md').read_text()
            base=(plain/f'steps/{s}/instruction.md').read_text()
            assert hint not in base
            assert msg==(base if which=='plain' else base.replace('Current time:',hint+'\n\nCurrent time:',1))
            openings[s]={'instruction_sha256':h(d/f'steps/{s}/instruction.md'),'client_request_sha256':hashlib.sha256((PREFACE+msg).encode()).hexdigest()}
        records[which]=dict(build_sha256=h(d/'lifepack-build.json'),sessions=info['steps'],requests=openings,
                            adapter=info['adapter'],runtime_revision=info['runtime_revision'],integrity=info['integrity'])
    assert records['plain']['sessions']==records['hinted']['sessions']
    assert hash_tree(plain/'tests')==hash_tree(hinted/'tests')
    assert hash_tree(plain/'environment/pale-task/private/seed')==hash_tree(hinted/'environment/pale-task/private/seed')
    keyed={f'unhinted-{i:02d}':'unhinted' for i in range(1,6)}
    keyed['hinted-01']='hinted'
    return dict(task=slug,version=package['package_version'],proposal=package['tasks'][0]['proposal_url'],
                roster={'date':'2026-12-01','source':'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/a5d737b532bbe3713d831ac755a0a163953011ff/README.md#evaluation-models'},
                task_files=sources,driver_files=inputs,builds=records,model=MODEL,
                selector_detail='Codex CLI exact model ID. Provider-side weight revision and sampling seed are not exposed.',
                effort=EFFORT,timeout_s_per_client=TIMEOUT,cli=command('codex','--version'),cli_sha256=h(Path(shutil.which('codex'))),
                harbor=importlib.metadata.version('harbor'),docker=command('docker','version','--format','{{.Server.Version}}'),
                compose=command('docker','compose','version','--short'),host_python=platform.python_version(),
                hint=hint,injection='Only in the hinted build, before the clock in every session.',
                prompt_prefix=PREFACE,tools=TOOLS,dependencies=package['dependencies'],seed=None,seed_policy='Fixed workspace bytes. New Harbor trial per scenario and independent ephemeral CLI session per step.',
                cost='Subscription. No invoice or per-token price exposed. Usage from the CLI.',
                validation_rule='Use all five valid unhinted runs. Zero passes and mean normalized score strictly below 0.5. Separate hinted trial must earn 1.0 and clear all gates.',
                retry_policy='Do not retry model failures or timeouts. Preserve every infrastructure error. Replacement only for a documented infrastructure fault before a complete trial.',
                sequence=keyed)
def run():
    cmd,package,builds,home=sys.argv[1:5]
    package=Path(package).resolve(); home=Path(home).resolve()
    plain=Path(builds).resolve()/(package.name+'-plain')
    hinted=Path(builds).resolve()/(package.name+'-hinted')
    inputs=fresh_inputs(package,plain,hinted)
    f=home/'freeze.json'
    if cmd=='freeze':
        home.mkdir(exist_ok=False,parents=True)
        save(f,dict(created=now(),**inputs))
        print(package.name,'freeze',h(f),flush=True)
        return
    assert load(f)==dict(created=load(f)['created'],**inputs)
    assert cmd in ('run','continue')
    for run_id,kind in inputs['sequence'].items():
        dest=home/run_id
        if dest.exists():
            assert cmd=='continue' and load(dest/'record.json')['status']=='complete'
            continue
        build=hinted if kind=='hinted' else plain
        p=trial(build,dest,kind,run_id)
        if p['status']!='complete':
            raise SystemExit('Infrastructure fault. Inspect records before continuing.')
if __name__=='__main__':run()
