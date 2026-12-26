"""Fresh local client with a single MCP server. No model credentials enter the container."""
import os, sys, json, re, shutil, time, subprocess, signal, tempfile, hashlib
from pathlib import Path
from desk import now,send

EFFORT='low'
TIMEOUT=240
MODEL='gpt-6-astra'
PREFACE=('Use the desk tools for Files (list_files, read_file, save_file), Notes (list_notes, read_note) '
         'and user chat (read_chat). Your final reply is delivered to the simulated user.\n\n')

def save(p,d):
    p.write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def h(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def clean(s):
    s=re.sub(r'/(?:private|var|Users|home|tmp)/[^\s")]+','<local>',s)
    s=re.sub(r'(?i)\b(bearer\s+|sk-)[a-zA-Z0-9._-]+','<redacted>',s)
    return re.sub(r'\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b','<id>',s)
def scrub(obj):
    if isinstance(obj,dict):
        return {k:scrub(v) for k,v in obj.items() if k not in ('thread_id','session_id','turn_id','_meta','authorization','access_token','refresh_token')}
    if isinstance(obj,list):return [scrub(x) for x in obj]
    return clean(obj) if isinstance(obj,str) else obj

def command(w):
    cmd=['codex','exec','--json','--skip-git-repo-check','--ignore-user-config','--ignore-rules','--ephemeral','--no-subagents',
         '--sandbox','read-only','-m',MODEL,'-c','model_reasoning_effort='+json.dumps(EFFORT),
         '-c','web_search="disabled"','-c','approval_policy="never"','-C',str(w/'empty')]
    for key in ['apps','plugins','memories','multi_agent','multi_agent_v2','shell_tool','unified_exec','shell_snapshot','in_app_browser']:
        cmd+=['--disable',key]
    cmd+=['--enable','skip_host_skill_discovery']
    specs=dict(command=sys.executable,args=['-B',str(w/'desk.py'),str(w/'app.json'),str(w/'calls.jsonl')],
               required=True,default_tools_approval_mode='approve')
    for key,val in specs.items():
        cmd+=['-c','mcp_servers.desk.'+key+'='+json.dumps(val)]
    return cmd+['-o',str(w/'answer.txt'),'-']

def client(instruction,target,container,smoke=False):
    d=Path(target)
    d.mkdir(exist_ok=True,parents=True)
    clock=None if smoke else re.search(r'Current time: .+?, (\d{4}-\d\d-\d\dT[\d:+-]+)\)',instruction)[1]
    cfg=dict(model=MODEL,effort=EFFORT,timeout_seconds=TIMEOUT,started=now(),clock=clock,
             cli=subprocess.check_output(['codex','--version'],text=True).strip(),cli_sha256=h(Path(shutil.which('codex'))),
             cost_usd=None,seed=None,usage=None,status='starting')
    save(d/'client.json',cfg)
    (d/'instruction.md').write_text(instruction)
    (d/'request.md').write_text(('' if smoke else PREFACE)+instruction)
    denv={k:os.environ[k] for k in ('DOCKER_CONFIG','DOCKER_HOST','PATH','LANG','HOME','DOCKER_CONTEXT') if k in os.environ}
    app=dict(clock=clock,container=container,docker_env=denv)
    with tempfile.TemporaryDirectory(prefix='pale-session-') as td:
        w=Path(td)
        (w/'empty').mkdir()
        shutil.copyfile(Path(__file__).with_name('desk.py'),w/'desk.py')
        save(w/'app.json',app)
        cmd=command(w)
        cenv={k:v for k,v in os.environ.items() if k in ('HOME','PATH','LANG','TMPDIR','USER','LOGNAME','LC_ALL','SHELL','TERM','SSL_CERT_FILE','SSL_CERT_DIR','HTTPS_PROXY','HTTP_PROXY','NO_PROXY')}
        start=time.monotonic()
        with (w/'events').open('wb') as out,(w/'errors').open('wb') as err:
            proc=subprocess.Popen(cmd,cwd=w/'empty',env=cenv,stdout=out,stderr=err,stdin=subprocess.PIPE,start_new_session=True)
            try:
                proc.communicate(input=(d/'request.md').read_bytes(),timeout=TIMEOUT)
                cfg['status']='completed' if proc.returncode==0 else 'cli-error'
            except subprocess.TimeoutExpired:
                cfg['status']='timeout'
                try:os.killpg(proc.pid,signal.SIGKILL)
                except ProcessLookupError:pass
                proc.wait()
        cfg.update(exit=proc.returncode,agent_seconds=round(time.monotonic()-start,3))
        (d/'stderr.txt').write_text(clean((w/'errors').read_text(errors='replace')))
        with (d/'events.jsonl').open('w') as out:
            for line in (w/'events').read_text(errors='replace').splitlines():
                try:ev=scrub(json.loads(line))
                except ValueError:ev={'type':'unparsed','text':clean(line)}
                ev['simulated_at']=clock
                if ev.get('type')=='turn.completed':
                    cfg['usage']=ev.get('usage')
                    cfg['cost_usd']=ev.get('cost_usd',ev.get('cost'))
                if ev.get('type')=='turn.failed':cfg['status']='cli-error'
                print(json.dumps(ev,ensure_ascii=False),file=out)
        ledger=w/'calls.jsonl'
        lines=ledger.read_text().splitlines() if ledger.exists() else []
        (d/'ledger.jsonl').write_text('\n'.join(lines)+('\n' if lines else ''))
        cfg.update(calls=len(lines),tool_errors=sum(json.loads(x)['result']['isError'] for x in lines))
        answer=(w/'answer.txt').read_text().strip() if (w/'answer.txt').is_file() else ''
        (d/'answer.txt').write_text(answer)
        if cfg['status']=='completed' and not answer:cfg['status']='empty-response'
        if cfg['status']=='completed' and not smoke:
            try:
                receipt=send(app,'chat.send',dict(text=answer))
                save(d/'delivery.json',dict(simulated_at=clock,at=now(),response=receipt))
            except Exception as error:
                cfg['status']='delivery-error'
                cfg['error']=clean(str(error))[:500]
        cfg['finished']=now()
        save(d/'client.json',cfg)
        return cfg
