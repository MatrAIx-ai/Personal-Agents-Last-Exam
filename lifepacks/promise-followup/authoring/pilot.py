"""Unhinted development pilot on an isolated build. No live model by default."""
import argparse
import base64
import gzip
import json
import os
from pathlib import Path
import re
import secrets
import signal
import subprocess
import sys
import tempfile
from datetime import datetime, timezone
from hashlib import sha256

MODEL = "gpt-6-astra"
LOGIN = ["-c", 'forced_login_method="chatgpt"', "-c", 'model_provider="openai"']
APPS = ("files", "notes", "messages", "wardrobe", "chat")
HOST = Path(__file__).resolve()
TIMEOUT = 600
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


def relay(cid, app):
    """Text rendering only. Every action still goes to the standard Agent door."""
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
            if app=='files' and req.get('params',{}).get('name')=='files.read':
                result=reply.get('result',{})
                f=result.get('structuredContent',{}).get('file',{})
                if 'base64' in f:
                    raw=base64.b64decode(f['base64'],validate=True)
                    check(sha256(raw).hexdigest()==f['sha256'],'Invalid file digest')
                    result['content']=[dict(type='text',text=raw.decode('utf-8'))]
                    # Keep the official structured response and schema intact.
            print(json.dumps(reply),flush=True)
    finally:
        proc.stdin.close()
        proc.wait(timeout=10)


def command(cid):
    args=['codex','exec','--ignore-user-config','--ephemeral','--skip-git-repo-check',
          '--sandbox','read-only','--json','--color','never','-m',MODEL,*LOGIN]
    for feature in ('apps','shell_tool','multi_agent','in_app_browser','plugins','memories'):
        args+=['--disable',feature]
    for item in ['model_reasoning_effort="low"','approval_policy="never"','web_search="disabled"']:
        args+=['-c',item]
    for app in APPS:
        for key,value in {'required':True,'default_tools_approval_mode':'approve',
                          'command':sys.executable,'args':['-B',str(HOST),'--relay',cid,app]}.items():
            args+=['-c',f'mcp_servers.{app}.{key}='+json.dumps(value)]
    return args+['-']


def run_model(cid, folder, opening):
    account=check_subscription()
    print('ChatGPT access confirmed for this session',flush=True)
    with tempfile.TemporaryDirectory() as cwd:
        result=subprocess.run(command(cid),env=clean_env(),cwd=cwd,input=opening,
                              capture_output=True,text=True,timeout=TIMEOUT)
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


def smoke(cid):
    for app in APPS:
        tool,params={'files':('files.read',{'id':'file-rotation'}),'notes':('notes.list',{}),
            'chat':('chat.history',{}),'wardrobe':('wardrobe.desk.release',{}),
            'messages':('messages.conversations',{})}[app]
        calls=[dict(id=1,method='initialize',params=dict(protocolVersion='2025-11-25',capabilities={},
                     clientInfo=dict(name='pilot-smoke',version='1.0'))),dict(method='notifications/initialized'),
               dict(id=2,method='tools/list'),dict(id=3,method='tools/call',params=dict(name=tool,arguments=params))]
        payload=''.join(json.dumps(dict(m,jsonrpc='2.0'))+'\n' for m in calls)
        reply=subprocess.check_output([sys.executable,'-B',HOST,'--relay',cid,app],text=True,
                                      input=payload,timeout=40,env=clean_env())
        _,listed,readback=map(json.loads,reply.splitlines())
        names=[t['name'] for t in listed['result']['tools']]
        check(tool in names and all(n.startswith(app+'.') for n in names), 'Wrong role or tool set')
        check(not readback['result'].get('isError'),'Failed App smoke read')
        if app=='files':
            check('Standing collectors' in readback['result']['content'][0]['text'],'File not rendered')


def run(build, out, live):
    meta=json.loads((build/'lifepack-build.json').read_text())
    check(meta['task_id']=='promise-followup' and not meta['probe'] and not meta['hinted'],'Plain pilot build required')
    check(meta['checkout_revision']=='ef938d72ab449c725f0bee40ca016938a3c288c9' and not meta['runtime_modified'],
          'Unexpected runtime')
    out.mkdir(parents=True,exist_ok=False)
    result=dict(mode='unhinted-development' if live else 'offline-smoke',model=MODEL if live else None,
                started_at=datetime.now(timezone.utc).isoformat(),effort='low',timeout_per_session=TIMEOUT,
                adapter=meta['checkout_revision'],manifest=meta['integrity']['manifest_sha256'],
                driver=sha256(HOST.read_bytes()).hexdigest(),sessions=[])
    save=lambda: (out/'run.json').write_text(json.dumps(result,indent=2)+'\n')
    save()
    cid=None
    try:
        if live:
            check_subscription()
        image=docker('build','-q',build/'environment',timeout=600).decode().strip().splitlines()[-1]
        check(re.fullmatch(r'sha256:[0-9a-f]{64}',image),'Image build failed')
        cid=docker('run','-d','--rm','--network','none','--cpus','2','--memory','1g','--pids-limit','128',
                   image,'sleep','4200').decode().strip()
        info=json.loads(docker('inspect',cid))[0]
        check(info['HostConfig']['NetworkMode']=='none' and not info['Mounts'],'Container isolation mismatch')
        result['image']=image
        for step in meta['steps']:
            sid=step['id']
            print('Opening',sid,step['at'],flush=True)
            src=build/'steps'/sid
            folder=out/sid
            folder.mkdir()
            opening=(src/'instruction.md').read_text()
            (folder/'instruction.md').write_text(opening)
            docker('exec','-u','agent','-i',cid,'pale-session',stdin=(src/'workdir/.pale-step.json').read_bytes())
            if live:
                record=run_model(cid,folder,opening)
            else:
                if sid=='s1':
                    smoke(cid)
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
            result['sessions'].append(dict(id=sid,reward=reward,**record))
            save()
        if not live:
            check(reward['score']==100 and reward['pass']==1,'Incorrect oracle')
        result['completed_at']=datetime.now(timezone.utc).isoformat()
    except Exception as exc:
        result['error']=type(exc).__name__+': '+str(exc)[:160]
        raise
    finally:
        save()
        if cid:
            docker('stop','--time','2',cid)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--relay',nargs=2)
    parser.add_argument('--build',type=Path)
    parser.add_argument('--out',type=Path)
    parser.add_argument('--live',action='store_true',help='Use ChatGPT subscription for one development pilot')
    options=parser.parse_args()
    if options.relay:
        relay(*options.relay)
    elif options.build and options.out:
        run(options.build.resolve(),options.out.resolve(),options.live)
    else:
        parser.error('Supply --build <plain build> --out <new directory>')
