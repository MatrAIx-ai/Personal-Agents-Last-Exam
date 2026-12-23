"""Two-session, credential-free PALE app bridge for local Codex CLI pilots.
The CLI itself needs its existing login. This is not isolated Harbor execution.
"""
import argparse, datetime, hashlib, json, os, re, shutil, signal, subprocess, sys, tempfile, time
from pathlib import Path
sys.dont_write_bytecode=True
import desk

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()
def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()
def save(p,d):
    p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def read(p):
    return json.loads(p.read_text())
def clean(s):
    s=re.sub(r'/(?:private|var|Users|home|tmp)/[^\s")]+','<local>',s)
    s=re.sub(r'(?i)\b(bearer\s+|sk-)[a-zA-Z0-9._-]+','<redacted>',s)
    return re.sub(r'\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b','<id>',s)
def scrub(obj):
    if isinstance(obj,dict):
        return {k:scrub(v) for k,v in obj.items() if k not in ('thread_id','session_id','turn_id','_meta','authorization','access_token','refresh_token')}
    if isinstance(obj,list):
        return [scrub(x) for x in obj]
    return clean(obj) if isinstance(obj,str) else obj
def call(argv,cwd,env):
    proc=subprocess.run(argv,cwd=cwd,env=env,capture_output=True,text=True,timeout=90)
    if proc.returncode:
        raise RuntimeError(clean((proc.stderr or proc.stdout)[-1600:]))
    return proc.stdout.strip()
def invoke(args,work,d,env,cfg):
    blank=work/'empty'
    blank.mkdir()
    worker=work/'desk.py'
    shutil.copyfile(Path(desk.__file__),worker)
    save(work/'app.json',dict(env=env,virtual_clock=cfg['virtual_clock']))
    cmd=['codex','exec','--json','--skip-git-repo-check','--ignore-user-config','--ephemeral',
         '--sandbox','read-only','-m',args.model,'-c','model_reasoning_effort='+json.dumps(args.effort),
         '-c','web_search="disabled"','-c','approval_policy="never"','-C',str(blank)]
    for key in ['apps','plugins','memories','multi_agent','shell_tool','unified_exec','shell_snapshot']:
        cmd+=['--disable',key]
    specs=dict(command=sys.executable,args=[str(worker),str(work/'app.json'),str(work/'ledger.jsonl')],
               required=True,default_tools_approval_mode='approve')
    for key,val in specs.items():
        cmd+=['-c','mcp_servers.desk.'+key+'='+json.dumps(val)]
    cmd+=['-o',str(work/'answer.txt'),'-']
    cenv={k:v for k,v in os.environ.items() if k in ['HOME','PATH','LANG','TMPDIR','USER','LOGNAME','LC_ALL','SHELL','TERM','SSL_CERT_FILE','SSL_CERT_DIR','HTTPS_PROXY','HTTP_PROXY','NO_PROXY']}
    start=time.monotonic()
    with (work/'events').open('wb') as out,(work/'errors').open('wb') as err:
        proc=subprocess.Popen(cmd,cwd=blank,env=cenv,stdout=out,stderr=err,stdin=subprocess.PIPE,start_new_session=True)
        try:
            proc.communicate(input=(d/'request.md').read_bytes(),timeout=args.timeout)
            cfg['status']='completed' if proc.returncode==0 else 'cli-error'
        except subprocess.TimeoutExpired:
            cfg['status']='timeout'
            try:os.killpg(proc.pid,signal.SIGKILL)
            except ProcessLookupError:pass
            proc.wait()
    cfg.update(exit=proc.returncode,agent_seconds=round(time.monotonic()-start,3))
    (d/'stderr.txt').write_text(clean((work/'errors').read_text(errors='replace')))
    with (d/'events.jsonl').open('w') as out:
        for line in (work/'events').read_text(errors='replace').splitlines():
            try:ev=scrub(json.loads(line))
            except ValueError:ev={'type':'unparsed','text':clean(line)}
            if ev.get('type')=='turn.completed':
                cfg['usage']=ev.get('usage')
                cfg['cost']=ev.get('cost_usd',ev.get('cost'))
            if ev.get('type')=='turn.failed':cfg['status']='cli-error'
            print(json.dumps(ev,ensure_ascii=False),file=out)
    ledger=work/'ledger.jsonl'
    lines=ledger.read_text().splitlines() if ledger.exists() else []
    (d/'ledger.jsonl').write_text('\n'.join(lines)+('\n' if lines else ''))
    cfg.update(calls=len(lines),tool_errors=sum(json.loads(x)['result']['isError'] for x in lines))
    answer=(work/'answer.txt').read_text().strip() if (work/'answer.txt').is_file() else ''
    (d/'answer.txt').write_text(answer)
    if cfg['status']=='completed' and not answer:cfg['status']='empty-response'
    return answer

def run_session(args,shared,base,appenv,sid):
    b=args.build
    d=args.dest/sid
    d.mkdir()
    env=dict(appenv,PALE_LOG_DIR=str(d/'score'),PALE_STATE_FILE=str(d/'state.json'))
    work=base/sid
    work.mkdir()
    step=b/'steps'/sid
    script=Path(env['PALE_TASK_DIR'])/'pale-task.cjs'
    cfg=dict(shared,session=sid,started=now(),cost=None,usage=None,status='setup')
    start=time.monotonic()
    save(d/'run.json',cfg)
    try:
        setup=call(['node',script,'session',step/'workdir/.pale-step.json'],work,env)
        (d/'setup.txt').write_text(clean(setup)+'\n')
        cfg['virtual_clock']=read(base/'state/conversation.json')['session']['at']
        cfg['step_sha']=sha(step/'workdir/.pale-step.json')
        shutil.copyfile(step/'instruction.md',d/'opening.md')
        preface=('Use the desk tools for Files (list_files, read_file, save_file), Notes (list_notes, read_note) '
                 'and user chat (read_chat). Your final reply is delivered to the simulated user.\n\n')
        (d/'request.md').write_text(preface+(d/'opening.md').read_text())
        cfg.update(status='running',opening_sha=sha(d/'opening.md'),request_sha=sha(d/'request.md'))
        save(d/'run.json',cfg)
        try:
            answer=invoke(args,work,d,appenv,cfg)
            if cfg['status']=='completed':
                receipt=desk.send(appenv,'chat.send',dict(text=answer))
                save(d/'delivery.json',dict(at=now(),virtual_clock=cfg['virtual_clock'],response=receipt))
        finally:
            call(['node',script,'snapshot',d/'state.json'],work,env)
            result=call(['sh',b/'tests/test.sh'],work,env)
            (d/'verifier.txt').write_text(clean(result)+'\n')
            cfg['reward']=read(d/'score/reward.json')
            cfg['score']=read(d/'score/outcome.json').get('score')
            cfg['snapshot_sha']=sha(d/'state.json')
    except Exception as exc:
        cfg.update(status='infrastructure-error',error=clean(str(exc)),stage=cfg['status'])
    finally:
        cfg.update(finished=now(),elapsed_seconds=round(time.monotonic()-start,3))
        save(d/'run.json',cfg)
    print(sid,cfg['status'],cfg.get('score'),cfg.get('error',''),flush=True)
    return cfg

def run():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('build',type=Path)
    p.add_argument('dest',type=Path)
    p.add_argument('--model',default='gpt-6.2-astra')
    p.add_argument('--effort',default='low')
    p.add_argument('--timeout',type=int,default=240)
    args=p.parse_args()
    args.build=args.build.resolve()
    args.dest=args.dest.resolve()
    info=read(args.build/'lifepack-build.json')
    if [s['id'] for s in info['steps']]!=['s1','s2'] or info['probe'] or args.timeout<=0:
        p.error('Expected a normal or hinted s1+s2 build and positive timeout.')
    args.dest.mkdir(parents=True,exist_ok=False)
    shared=dict(task=info['task_id'],hinted=info['hinted'],model=args.model,effort=args.effort,timeout_seconds=args.timeout,
        runner_sha=sha(Path(__file__)),tools_sha=sha(Path(desk.__file__)),build_sha=sha(args.build/'lifepack-build.json'),
        adapter=info.get('adapter'),runtime_revision=info.get('runtime_revision'),python=sys.version.split()[0],
        seed='fresh state at s1, persistent apps, fresh client in both sessions')
    cfg=dict(started=now(),sessions=[],status='setup',cost=None)
    begin=time.monotonic()
    try:
        shared.update(cli=subprocess.check_output(['codex','--version'],text=True).strip(),host_node=subprocess.check_output(['node','-v'],text=True).strip())
        with tempfile.TemporaryDirectory(prefix='paper-run-') as td:
            base=Path(td)
            binpath=base/'bin'
            binpath.mkdir()
            task=args.build/'environment/pale-task'
            appenv=dict(PALE_TASK_DIR=str(task),PALE_ROOT=str(args.build/'environment/pale'),PALE_STATE_DIR=str(base/'state'),
                        PATH=str(binpath)+os.pathsep+os.environ['PATH'],LANG=os.environ.get('LANG','en_US.UTF-8'),TMPDIR=td)
            mcp=binpath/'pale-mcp'
            mcp.write_text('#!/bin/sh\nexec "$PALE_TASK_DIR/door" mcp "$@"\n')
            mcp.chmod(0o755)
            setup=call(['node',task/'pale-task.cjs','init'],base,appenv)
            (args.dest/'setup.txt').write_text(clean(setup)+'\n')
            cfg.update(shared,status='running')
            for sid in ['s1','s2']:
                save(args.dest/'run.json',cfg)
                session=run_session(args,shared,base,appenv,sid)
                cfg['sessions'].append(session)
                cfg['status']=session['status']
                if cfg['status']!='completed':break
            if cfg['status']=='completed':
                cfg['final_reward']=session['reward']
                prices=[s['cost'] for s in cfg['sessions']]
                if all(isinstance(x,(int,float)) for x in prices):cfg['cost']=sum(prices)
    except Exception as exc:
        cfg.update(status='infrastructure-error',error=clean(str(exc)))
    finally:
        cfg.update(finished=now(),elapsed_seconds=round(time.monotonic()-begin,3))
        save(args.dest/'run.json',cfg)
    if cfg['status']!='completed':
        print(cfg.get('error',cfg['status']),file=sys.stderr)
        sys.exit(1)
if __name__=='__main__':run()
