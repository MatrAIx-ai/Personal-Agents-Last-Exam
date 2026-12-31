"""Run with the candidate root and the PALE checkout. No model client or Docker invocation."""
import asyncio
import hashlib
import json
import os
import subprocess as sp
import sys
import tempfile
from pathlib import Path
from importlib.metadata import version
from harbor.agents.factory import AgentFactory
from pale_protocol import APPS, MODELS, command, require, inspect_mcp
from pale_portable import endpoints
import pale_bridge

HERE=Path(__file__).resolve().parent
if not __debug__:raise RuntimeError('Use without -O')
require(version('harbor')=='0.27.0','Harbor version mismatch')


async def open_app(env,door,app,root):
    mode='import sys,asyncio; from pale_bridge import serve; asyncio.run(serve(sys.argv[1],open(sys.argv[2],"a"),[sys.argv[3],"mcp",sys.argv[1]]))'
    child=await asyncio.create_subprocess_exec(sys.executable,'-B','-c',mode,app,str(root/(app+'.jsonl')),str(door),
                 stdin=sp.PIPE,stdout=sp.PIPE,cwd=HERE,env=env,limit=8*1024*1024)
    seq=0
    async def send(method,params):
        nonlocal seq
        seq+=1
        q={'jsonrpc':'2.0','method':method,'params':params}
        if method!='notifications/initialized':q['id']=seq
        child.stdin.write(json.dumps(q).encode()+b'\n')
        await child.stdin.drain()
        if 'id' not in q:return
        response=json.loads(await asyncio.wait_for(child.stdout.readline(),30))
        assert response['id']==seq and 'result' in response
        return response['result']

    try:
        await send('initialize',{'protocolVersion':'2025-11-25','capabilities':{},'clientInfo':{'name':'pale-bridge-check','version':'1'}})
        await send('notifications/initialized',{})
        tools=(await send('tools/list',{}))['tools']
        names=[t['name'] for t in tools]
        assert all(n.startswith(app+'_') and '.' not in n for n in names)
        async def call(method,args):
            assert method in names
            data=await send('tools/call',dict(name=method,arguments=args))
            assert not data.get('isError'),method
            return data
        method={'mail':'mail_search','notes':'notes_list','chat':'chat_history','files':'files_list'}[app]
        result=await call(method,{})
        info=result['structuredContent']
        if app=='files':
            item=info['items'][0]
            res=await call('files_read',dict(id=item['id'],number=1))
            f=res['structuredContent']['file']
            assert f['mime_type']=='text/plain' and hashlib.sha256(res['content'][0]['text'].encode()).hexdigest()==f['sha256']
        if app=='notes':assert info['items']
        if app=='mail':assert info['messages']
        if app=='chat':assert len(info.get('messages',[]))==1
    finally:
        child.stdin.close()
        if await asyncio.wait_for(child.wait(),15)!=0:raise RuntimeError('stdio bridge failed')


async def main(candidate,repo):
    index=json.loads((candidate/'index.json').read_text())
    assert len(index)==4
    with tempfile.TemporaryDirectory(prefix='pale-bridge-') as d:
        for engine,model in MODELS.items():
            agent=AgentFactory.create_agent_from_import_path('pale_portable:Personal',Path(d),model)
            await agent.setup(None)
            assert agent.model_name==model and agent.capabilities.mcp_servers
            args=command(engine,endpoints('a'*12,Path(d)))
            assert model in args and ('high' in args or 'model_reasoning_effort="high"' in args)
            print('Harbor import and command OK',model,flush=True)
    for slug,metadata in index.items():
        with tempfile.TemporaryDirectory(prefix='pale-bridge-') as d:
            root=Path(d);build=root/'build';pkg=candidate/'lifepacks'/slug
            sp.run(['node',repo/'scripts/lifepack/to-harbor.cjs',pkg/'tasks'/slug,'--out',build],check=True,stdout=sp.DEVNULL)
            m=json.loads((build/'lifepack-build.json').read_text())
            assert not m['runtime_modified'] and not m['hinted'] and m['integrity']['manifest_sha256']==metadata['manifest_sha256']
            task=build/'environment/pale-task'
            env=dict(os.environ,PALE_ROOT=str(build/'environment/pale'),PALE_TASK_DIR=str(task),PALE_STATE_DIR=str(root/'state'))
            sp.run(['node',task/'pale-task.cjs','init'],env=env,check=True,stdout=sp.DEVNULL)
            with (build/'steps/s1/workdir/.pale-step.json').open('rb') as step:
                sp.run([task/'door','session'],stdin=step,env=env,check=True,stdout=sp.DEVNULL)
            for app in APPS:await open_app(env,task/'door',app,root)
            calls=inspect_mcp(root)
            assert calls=={'notes.list':1,'files.list':1,'files.read':1,'mail.search':1,'chat.history':1}
            print('PASS',slug,'4 agent-role connections, 5 MCP responses, verified decoded file',flush=True)


if __name__=='__main__':asyncio.run(main(*(Path(x).resolve() for x in sys.argv[1:])))
