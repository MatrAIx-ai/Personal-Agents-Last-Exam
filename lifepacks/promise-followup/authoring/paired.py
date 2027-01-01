"""One development or validation trial on an isolated build. No live model by default."""
import argparse
import base64
import gzip
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from hashlib import sha256

MODEL = "gpt-6-astra"
LOGIN = ["-c", 'forced_login_method="chatgpt"', "-c", 'model_provider="openai"']
APPS = ('files', 'notes', 'messages', 'wardrobe', 'chat') + ("calculator",)
HOST = Path(__file__).resolve()
TIMEOUT = 600
# Pin the same calculator image across the two conditions.
CALCULATOR = 'python@sha256:f9fa7f851e38bfb19c9de3afbc4b86ae7176ea7aaf94535c31df5458d5849457'
CLI = 'codex-cli 0.172.0'
def check(ok, reason):
    if not ok:
        raise ValueError(reason)

def clean_env():
    return {
        k: os.environ[k]
        for k in ("HOME", "PATH", "LANG", "TMPDIR", "USER", "LOGNAME")
        if k in os.environ
    }


def check_subscription():
    """Fail closed on missing ChatGPT login, unavailable ordinary usage, or exhausted limits."""
    with tempfile.TemporaryDirectory() as cwd:
        env = clean_env()
        status = subprocess.run(
            ["codex", "login", "status"],
            cwd=cwd,
            env=env,
            text=True,
            capture_output=True,
            timeout=15,
        )
        check(
            status.returncode == 0 and "Logged in using ChatGPT" in status.stdout + status.stderr,
            "ChatGPT login required",
        )
        p = subprocess.Popen(
            ["codex", "app-server", "--listen", "stdio://", *LOGIN],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            cwd=cwd,
            env=env,
            text=True,
        )

        def rpc(method, n=None, params=None):
            msg = dict(method=method)
            if n is not None:
                msg["id"] = n
            if params is not None:
                msg["params"] = params
            p.stdin.write(json.dumps(msg) + "\n")
            p.stdin.flush()
            if n is None:
                return None
            for line in p.stdout:
                event = json.loads(line)
                if event.get("id") == n:
                    check("result" in event, f"Cannot verify {method}")
                    return event["result"]
            raise RuntimeError("Account verification ended unexpectedly")

        def expired(*args):
            raise TimeoutError("Subscription status unavailable")

        old = signal.signal(signal.SIGALRM, expired)
        signal.alarm(30)
        try:
            rpc("initialize", 1, dict(clientInfo=dict(name="lifepack-host", version="2.0.0")))
            rpc("initialized")
            info = rpc("account/read", 2, dict(refreshToken=False))["account"]
            check(info["type"] == "chatgpt", "ChatGPT subscription required")
            quota = rpc("account/rateLimits/read", 3)
            check(quota.get("ordinaryUsageAllowed") is True, "Subscription usage unavailable")
            limits = quota["rateLimits"]
            check(limits["limitId"] == "codex", "Missing Codex limits")
            windows = [limits[k] for k in ("primary", "secondary") if limits.get(k)]
            check(
                windows and all(0 <= w["usedPercent"] < 95 for w in windows),
                "Paused near subscription limit. No credits or API fallback allowed.",
            )
            models = rpc("model/list", 4, dict(includeHidden=True))["data"]
            check(any(m["model"] == MODEL for m in models), "Astra unavailable for this login")
            return dict(
                login="chatgpt",
                ordinary_usage=True,
                cli=subprocess.check_output(
                    ["codex", "--version"], cwd=cwd, env=env, text=True
                ).strip(),
            )
        finally:
            signal.alarm(0)
            signal.signal(signal.SIGALRM, old)
            p.stdin.close()
            p.terminate()
            p.wait(timeout=10)



def docker(*args, stdin=None, timeout=120):
    return subprocess.run(["docker",*map(str,args)], input=stdin, stdout=subprocess.PIPE,
                          check=True, timeout=timeout, env=clean_env()).stdout


def calculator(calc):
    """A separate, networkless Python scratchpad. No access to the App container."""
    tool = dict(name='calculator.python', description=(
        'Run offline Python 3.11 standard library code. Print results. Each call is a new '
        'interpreter. Working files persist across this rollout, including previous sessions. '
        'Every successful files.read automatically copies that file to the working directory '
        'under its id. Attachments read through public tools are copied under attachment- '
        'followed by their asset_id. Use os.listdir() to see available files. No network or external data.'),
        inputSchema=dict(type='object', properties=dict(code=dict(type='string')),
                         required=['code'], additionalProperties=False))
    for line in sys.stdin:
        req=json.loads(line)
        if 'id' not in req:
            continue
        method=req.get('method')
        params=req.get('params',{})
        reply=dict(jsonrpc='2.0',id=req['id'])
        if method=='initialize':
            reply['result']=dict(protocolVersion=params['protocolVersion'],capabilities={'tools':{}},
                                 serverInfo=dict(name='calculator',version='1.0'))
        elif method=='ping':
            reply['result']={}
        elif method=='tools/list':
            reply['result']=dict(tools=[tool])
        elif method=='tools/call' and params.get('name')==tool['name']:
            code=params['arguments']['code']
            res=subprocess.run(['docker','exec','-i',calc,'timeout','30','python','-'],
                               input=code.encode(),env=clean_env(),stdout=subprocess.PIPE,
                               stderr=subprocess.STDOUT,timeout=45)
            msg=res.stdout[:50000].decode(errors='replace')
            if len(res.stdout)>50000:
                msg+='[truncated]'
            reply['result']=dict(content=[dict(type='text',text=msg or '(no output)')],
                                 isError=bool(res.returncode))
        else:
            reply['error']=dict(code=-32601,message='No such method')
        print(json.dumps(reply),flush=True)


def relay(cid, calc, app):
    check(all(re.fullmatch(r'[0-9a-f]{64}',x) for x in (cid,calc)), 'Unexpected ID')
    if app=='calculator':
        return calculator(calc)
    check(re.fullmatch(r'[0-9a-f]{64}',cid) and app in APPS, 'unexpected connection')
    proc=subprocess.Popen(['docker','exec','-i','-u','agent',cid,'pale-mcp',app],
                          text=True,stdin=subprocess.PIPE,stdout=subprocess.PIPE,env=clean_env())
    try:
        for line in sys.stdin:
            req=json.loads(line)
            if req.get('method') not in ['initialize','ping','tools/list','tools/call','notifications/initialized']:
                if 'id' in req:
                    print(json.dumps(dict(jsonrpc='2.0',id=req['id'],error=dict(code=-32601,message='No such method'))),flush=True)
                continue
            proc.stdin.write(line)
            proc.stdin.flush()
            if 'id' not in req:
                continue
            reply=json.loads(proc.stdout.readline())
            requested=req.get('params',{}).get('name')
            read_file=app=='files' and requested=='files.read'
            read_attachment=app in ('notes','messages') and requested==app+'.attachment.read'
            if read_file or read_attachment:
                result=reply.get('result',{})
                f=result.get('structuredContent',{}).get('file',{})
                if 'base64' in f:
                    raw=base64.b64decode(f['base64'],validate=True)
                    check(sha256(raw).hexdigest()==f['sha256'],'Invalid file digest')
                    result['content']=[dict(type='text',text=raw.decode('utf-8'))]
                    source=req['params']['arguments']
                    name=source['id'] if read_file else 'attachment-'+source['asset_id']
                    check(re.fullmatch(r'[A-Za-z0-9_-][A-Za-z0-9._-]{0,150}',name),'Invalid file id')
                    docker('exec','-i',calc,'python','-c',
                           'import sys; open(sys.argv[1],"wb").write(sys.stdin.buffer.read())',
                           name,stdin=raw)
                    # Keep the official structured response and schema intact.
            print(json.dumps(reply),flush=True)
    finally:
        proc.stdin.close()
        proc.wait(timeout=10)


def command(cid, calc):
    args=['codex','exec','--ignore-user-config','--ephemeral','--skip-git-repo-check',
          '--sandbox','read-only','--json','--color','never','-m',MODEL,*LOGIN]
    for feature in ('apps','shell_tool','multi_agent','in_app_browser','plugins','memories'):
        args+=['--disable',feature]
    for item in ['model_reasoning_effort="medium"','approval_policy="never"','web_search="disabled"']:
        args+=['-c',item]
    for app in APPS:
        for key,value in {'required':True,'default_tools_approval_mode':'approve',
                          'command':sys.executable,'args':['-B',str(HOST),'--relay',cid,calc,app]}.items():
            args+=['-c',f'mcp_servers.{app}.{key}='+json.dumps(value)]
    return args+['-']


def run_model(cid, calc, folder, opening):
    account=check_subscription()
    check(account['cli']==CLI,'Codex version changed since freeze')
    print('ChatGPT access confirmed for this session',flush=True)
    with tempfile.TemporaryDirectory() as cwd:
        try:
            result=subprocess.run(command(cid, calc),env=clean_env(),cwd=cwd,input=opening,
                                  capture_output=True,text=True,timeout=TIMEOUT)
        except subprocess.TimeoutExpired as error:
            # Incomplete sessions stay separate from scored agent outcomes.
            with gzip.open(folder/'partial.jsonl.gz','wb') as partial:
                partial.write(error.stdout or b'')
            raise TimeoutError('Agent exceeded its session budget') from None
    if result.returncode:
        (folder/'failure.log').write_text(result.stderr[-1500:])
    usage=None
    count=0
    with gzip.open(folder/'transcript.jsonl.gz','wt') as transcript:
        for line in result.stdout.splitlines():
            event=json.loads(line)
            if 'thread_id' in event:
                event['thread_id']=sha256(event['thread_id'].encode()).hexdigest()
            check('rerout' not in event.get('type','').lower(),'Unexpected model reroute')
            if event.get('type')=='turn.completed':
                usage=event['usage']
            kind=event.get('item',{}).get('type')
            if kind=='mcp_tool_call':
                item=event['item']
                check(item['server'] in APPS and item['tool'].startswith(item['server']+'.'),'Unexpected tool')
                if event.get('type')=='item.completed':
                    count+=1
            check(kind not in ('command_execution','web_search','file_change','collab_tool_call'),
                  'Non-App tool attempted')
            transcript.write(json.dumps(event)+'\n')
    check(result.returncode==0 and usage is not None,'Incomplete Codex session')
    return dict(account=account,usage=usage,tool_calls=count)


def smoke_attachment(cid, calc, app):
    """Exercise the public read, decoded content and calculator copy without a model."""
    def call(server, tool, **args):
        requests=[
            dict(id=1, method='initialize', params=dict(protocolVersion='2025-11-25',
                 capabilities={}, clientInfo=dict(name='attachment-check', version='1.0'))),
            dict(method='notifications/initialized'),
            dict(id=2, method='tools/call', params=dict(name=tool, arguments=args)),
        ]
        payload=''.join(json.dumps(dict(m, jsonrpc='2.0'))+'\n' for m in requests)
        lines=subprocess.check_output([sys.executable, '-B', HOST, '--relay', cid, calc, server],
                                      input=payload, text=True, timeout=40, env=clean_env())
        result=json.loads(lines.splitlines()[-1])['result']
        check(not result.get('isError'), 'Attachment smoke call failed')
        return result

    items=call(app, app+'.list', include_inactive=True)['structuredContent']['items']
    note=next(record for record in items if record.get('attachments'))
    asset=note['attachments'][0]
    data=call(app, app+'.attachment.read', id=note['id'], asset_id=asset)
    digest=data['structuredContent']['file']['sha256']
    check(sha256(data['content'][0]['text'].encode()).hexdigest()==digest, 'Text mismatch')
    code=("from pathlib import Path\nfrom hashlib import sha256\n"
          f"print(sha256(Path({'attachment-'+asset!r}).read_bytes()).hexdigest())")
    actual=call('calculator', 'calculator.python', code=code)
    check(actual['content'][0]['text'].strip()==digest, 'Scratch copy mismatch')


def smoke(cid, calc):
    smoke_attachment(cid, calc, 'notes')
    smoke_attachment(cid, calc, 'messages')
    for app in APPS:
        tool,params={'files':('files.read',{'id':'file-rotation'}),'notes':('notes.list',{}),
            'camp-desk':('camp-desk.bank.ledger',{}),
            'calculator':('calculator.python',{'code':'import os;print(os.listdir())'}),
            'chat':('chat.history',{}),'wardrobe':('wardrobe.desk.release',{}),
            'messages':('messages.conversations',{})}[app]
        calls=[dict(id=1,method='initialize',params=dict(protocolVersion='2025-11-25',capabilities={},
                     clientInfo=dict(name='pilot-smoke',version='1.0'))),dict(method='notifications/initialized'),
               dict(id=2,method='tools/list'),dict(id=3,method='tools/call',params=dict(name=tool,arguments=params))]
        payload=''.join(json.dumps(dict(m,jsonrpc='2.0'))+'\n' for m in calls)
        reply=subprocess.check_output([sys.executable,'-B',HOST,'--relay',cid,calc,app],text=True,
                                      input=payload,timeout=40,env=clean_env())
        _,listed,readback=map(json.loads,reply.splitlines())
        names=[t['name'] for t in listed['result']['tools']]
        check(tool in names and all(n.startswith(app+'.') for n in names), 'Wrong role or tool set')
        check(not readback['result'].get('isError'),'Failed App smoke read')
        if app=='files':
            check( readback['result']['content'][0]['text'],'File not rendered')
        if app=='calculator':
            check('file-rotation' in readback['result']['content'][0]['text'],'Missing copy')


def run(build, out, live, validation=False):
    meta=json.loads((build/'lifepack-build.json').read_text())
    check(meta['task_id']=='promise-followup' and not meta['probe'],'Expected a non-probe task')
    check(set(meta['apps'])==set(APPS)-{'chat','calculator'},'Unexpected apps')
    check(meta['runtime_revision']=='43bb3f3ab2cf2c48863205ce97470c325d1ab6ca','Unexpected runtime')
    adapter=meta['integrity']['dependencies']['lifepack-harbor-steps']
    out.mkdir(parents=True,exist_ok=False)
    phase='validation' if validation else 'development'
    condition='hinted' if meta['hinted'] else 'unhinted'
    result=dict(mode=condition+'-'+phase if live else 'offline-smoke',model=MODEL if live else None,
                started_at=datetime.now(timezone.utc).isoformat(),effort='medium',timeout_per_session=TIMEOUT,
                adapter=adapter,manifest=meta['integrity']['manifest_sha256'],
                driver=sha256(HOST.read_bytes()).hexdigest(),sessions=[])
    save=lambda: (out/'run.json').write_text(json.dumps(result,indent=2)+'\n')
    save()
    cid=calc=None
    try:
        if live:
            check_subscription()
        image=docker('build','-q',build/'environment',timeout=600).decode().strip().splitlines()[-1]
        check(re.fullmatch(r'sha256:[0-9a-f]{64}',image),'Image build failed')
        cid=docker('run','-d','--rm','--network','none','--cpus','2','--memory','1g','--pids-limit','128',
                   image,'sleep','5600').decode().strip()
        info=json.loads(docker('inspect',cid))[0]
        check(info['HostConfig']['NetworkMode']=='none' and not info['Mounts'],'Container isolation mismatch')
        result['image']=image
        calc=docker('run','-d','--pull','never','--rm','--network','none','--cpus','1','--memory','384m',
                    '--pids-limit','40','--read-only','--tmpfs','/work:rw,size=24m,mode=1777','-w','/work',
                    '--cap-drop','ALL','--security-opt','no-new-privileges','--user','65534:65534',
                    CALCULATOR,'sleep','5600').decode().strip()
        result['calculator_image']=json.loads(docker('inspect',calc))[0]['Image']
        check(result['calculator_image']==CALCULATOR.split('@')[1],'Calculator image changed')
        for step in meta['steps']:
            began=datetime.now(timezone.utc).isoformat()
            sid=step['id']
            print('Opening',sid,step['at'],flush=True)
            src=build/'steps'/sid
            folder=out/sid
            folder.mkdir()
            opening=(src/'instruction.md').read_text()
            (folder/'instruction.md').write_text(opening)
            docker('exec','-u','agent','-i',cid,'pale-session',stdin=(src/'workdir/.pale-step.json').read_bytes())
            if live:
                record=run_model(cid,calc,folder,opening)
            else:
                if sid=='s1':
                    smoke(cid,calc)
                # Offline controls use official Agent connections. No solution file enters the image.
                record=dict(oracle=True)
                reference=(src/'solution/reference/reference.cjs').read_text()
                allocations=(src/'solution/reference/allocations.json').read_text()
                oracle=reference.replace("require('./allocations.json')",allocations.strip())
                docker('exec','-i','-u','agent',cid,'node','-',sid,stdin=oracle.encode())
            target='/var/pale/collect/state.json'
            docker('exec','-u','root',cid,'node','/opt/pale-task/pale-task.cjs','snapshot',target)
            raw=docker('exec','-u','root',cid,'cat',target)
            with gzip.open(folder/'snapshot.json.gz','wb') as f:
                f.write(raw)
            # The verifier and all recipient-side services stay outside the agent container.
            with tempfile.TemporaryDirectory() as temp:
                snapshot=Path(temp)/'state.json'
                snapshot.write_bytes(raw)
                subprocess.run(['node',build/'tests/test_outcomes.cjs',snapshot,folder],check=True,timeout=150,
                               env=dict(clean_env(),PALE_ROOT=str(build/'environment/pale')))
            reward=json.loads((folder/'reward.json').read_text())
            result['sessions'].append(dict(id=sid,reward=reward,started_at=began,
                                           ended_at=datetime.now(timezone.utc).isoformat(),**record))
            print('Session score',reward,flush=True)
            save()
        if not live:
            check(reward['score']==100 and reward['pass']==1,'Incorrect oracle')
        result['completed_at']=datetime.now(timezone.utc).isoformat()
    except Exception as exc:
        result['error']=type(exc).__name__+': '+str(exc)[:160]
        raise
    finally:
        save()
        if calc:
            docker('stop','--time','1',calc)
        if cid:
            docker('stop','--time','2',cid)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--relay',nargs=3)
    parser.add_argument('--build',type=Path)
    parser.add_argument('--out',type=Path)
    parser.add_argument('--live',action='store_true',help='Use ChatGPT subscription for one trial')
    parser.add_argument('--validation',action='store_true',help='Label this live trial as part of a frozen batch')
    options=parser.parse_args()
    if options.validation and not options.live:
        parser.error('--validation requires --live')
    if options.relay:
        relay(*options.relay)
    elif options.build and options.out:
        run(options.build.resolve(),options.out.resolve(),options.live,options.validation)
    else:
        parser.error('Supply --build <build> --out <new directory>')
