"""Private local Harbor driver. Only tool calls cross the App boundary."""
import base64, asyncio, hashlib, json, os, shlex, subprocess, tempfile, time
from pathlib import Path
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from allowance import connection, initialize, rpc
from session import start, check, MODEL

APPS={'mail','chat','calendar','notes','messages'}
def dumps(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':'))
def fingerprint(data):
    return hashlib.sha256(data).hexdigest()
def line(stream,event):
    stream.write(dumps(event)+'\n')
    stream.flush()

def render_file(data):
    source=data['file']
    if source['mime_type']!='text/plain':raise ValueError('unexpected type')
    raw=base64.b64decode(source['base64'],validate=True)
    if fingerprint(raw)!=source['sha256']:raise ValueError('bad attachment receipt')
    return {**data,'file':{**source,'utf8_text':raw.decode('utf8')}}

class LocalCodex(BaseAgent):
    capabilities=AgentCapabilities(mcp_servers=True)
    @staticmethod
    def name():return 'local-codex-pale'
    def version(self):return '0.180.0-text-2'
    async def setup(self,environment):
        self.round=0
        self.names=[m.name for m in self.mcp_servers]
        if not (len(self.names)==3 and {'chat','mail'}<=set(self.names)<=APPS):
            raise RuntimeError('Unexpected MCP endpoints '+str(self.names))
    async def call(self,environment,app,method,args):
        if app not in self.names:raise ValueError('unregistered app')
        req=[dict(jsonrpc='2.0',id=1,method='initialize',
                  params=dict(clientInfo=dict(name='local-pale',version='1.0'),capabilities={},protocolVersion='2025-11-25')),
             dict(jsonrpc='2.0',method='notifications/initialized'),
             dict(jsonrpc='2.0',id=2,method=method,params=args)]
        raw=''.join(dumps(i)+'\n' for i in req)
        if len(raw.encode())>110000:raise RuntimeError('MCP request exceeds local bridge limit')
        # Constant executable and app allowlist, JSON encoded as one quoted argument.
        cmd="printf '%s' "+shlex.quote(raw)+" | pale-mcp "+app
        result=await environment.exec(command=cmd,user='agent',timeout_sec=40)
        if result.return_code!=0:raise RuntimeError('MCP transport failure for '+app+' '+str(result.return_code))
        replies=[json.loads(line) for line in result.stdout.splitlines() if line.strip()]
        last=next((r for r in replies if r.get('id')==2),None)
        if not last:raise RuntimeError('missing app receipt')
        return last
    async def run(self,instruction,environment,context):
        self.round+=1
        self.logs_dir.mkdir(parents=True,exist_ok=True)
        smoke=os.environ.get('PALE_MODE','smoke')=='smoke'
        with tempfile.TemporaryDirectory(prefix='assistant-case-') as cwd, (self.logs_dir/f'visible-{self.round}.jsonl').open('x') as log:
            info={'instruction':instruction,'model':MODEL,'method':'smoke' if smoke else 'interactive',
                  'session':self.round,'utc':time.time(),'effort':'medium','visible_apps':self.names}
            line(log,info)
            actor=await environment.exec(command="id -un",user='agent',timeout_sec=15)
            assert actor.stdout.strip()=='agent'
            definitions={}
            for app in self.names:
                resp=await self.call(environment,app,'tools/list',{})
                for spec in resp['result']['tools']:
                    assert spec['name'].split('.')[0]==app
                    name=spec['name'].replace('.','__')
                    assert name not in definitions
                    if name=='mail__attachment__get':
                        spec['description']+=' For text files the client includes the full verified UTF-8 text in file.utf8_text.'
                    definitions[name]=(app,spec)
            tools=[dict(type='function',name=key,description=spec['description'],inputSchema=spec['inputSchema'])
                   for key,(_,spec) in definitions.items()]
            line(log,{'tools':tools})
            async def send(name,params):
                app,spec=definitions[name]
                args={'name':spec['name'],'arguments':params}
                line(log,{'request':args,'at':time.time()})
                response=await self.call(environment,app,'tools/call',args)
                result=response.get('result') or {}
                data=result.get('structuredContent',result.get('content',response.get('error')))
                if data is None:raise RuntimeError('Missing tool response')
                ok=not (result.get('isError') or response.get('error'))
                if name=='mail__attachment__get' and ok and data.get('file'):
                    data=render_file(data)
                line(log,{'result':data,'ok':ok,'at':time.time()})
                return {'success':ok,'contentItems':[{'type':'inputText','text':dumps(data)}]}
            header,request=instruction.split('Current time:',1)
            p=connection(cwd)
            try:
                initialize(p)
                before=check(p)
                assert any(m['id']==MODEL==m['model'] for m in rpc(p,3,'model/list',{'limit':100})['data'])
                thread=start(p,header.strip(),tools,cwd)
                meta={k:thread.get(k) for k in ['model','modelProvider','isolatedDynamicTools','serviceTier','reasoningEffort','approvalPolicy','sandbox']}
                assert meta['model']==MODEL and meta['modelProvider']=='openai'
                assert meta['isolatedDynamicTools'] and not thread.get('instructionSources')
                assert meta['serviceTier'] is None and meta['reasoningEffort']=='medium'
                assert meta['sandbox']=={'type':'readOnly','networkAccess':False}
                line(log,{'isolated':meta,'inherited':0})
                if smoke:
                    # No turn/start. Valid and invalid synthetic controls use the identical MCP bridge.
                    r=await send('chat__history',{})
                    assert r['success']
                    r=await send('mail__search',{'folder':'drafts'})
                    v=json.loads(r['contentItems'][0]['text'])['version']
                    assert 'mail__send' not in definitions
                    r=await send('mail__get',{'id':'missing'})
                    assert json.loads(r['contentItems'][0]['text'])['status']=='not_found'
                    assert 'mail__attachment__get' in definitions
                    r=await send('mail__search',{})
                    matches=[m for m in json.loads(r['contentItems'][0]['text'])['messages'] if m.get('attachments')]
                    assert len(matches)>1
                    for row in matches:
                        for aid in row['attachments']:
                            q=await send('mail__attachment__get',{'id':row['id'],'asset_id':aid})
                            file=json.loads(q['contentItems'][0]['text'])['file']
                            assert file['utf8_text'] and file['utf8_text'].encode()==base64.b64decode(file['base64'])
                    response=await send('mail__attachment__get',{'id':matches[0]['id'],'asset_id':matches[1]['attachments'][0]})
                    assert 'file' not in json.loads(response['contentItems'][0]['text'])
                    line(log,{'trial':'control','model_turns':0})
                    return
                validate_release(instruction)
                thread_id=thread['thread']['id']
                line(p.stdin,{'method':'turn/start','id':5,'params':{'threadId':thread_id,
                      'input':[{'type':'text','text':'Current time:'+request}],'effort':'medium','environments':[]}})
                turn=None
                calls=0
                usage=None
                while True:
                    msg=await asyncio.to_thread(p.stdout.readline)
                    if not msg:raise RuntimeError('Local client exited during evaluation')
                    event=json.loads(msg)
                    if 'method' not in event:
                        if 'error' in event:raise RuntimeError(str(event['error'])[:230])
                        if event.get('id')==5:turn=event['result']['turn']['id']
                        continue
                    method=event['method']
                    params=event.get('params',{})
                    if method=='item/tool/call':
                        assert params['threadId']==thread_id
                        calls+=1
                        if calls>60:raise RuntimeError('tool budget exhausted')
                        result=await send(params['tool'],params['arguments'])
                        line(p.stdin,{'id':event['id'],'result':result})
                    elif 'id' in event:raise RuntimeError('Unexpected client request '+method)
                    elif method=='item/completed':
                        item=params['item']
                        if item['type']=='agentMessage':line(log,{'assistant':item['text']})
                        if item['type'] not in ('agentMessage','dynamicToolCall','reasoning','userMessage','contextCompaction','plan'):
                            raise RuntimeError('Unexpected tool type '+item['type'])
                    elif method=='thread/tokenUsage/updated':
                        usage=params['tokenUsage']['total']
                        line(log,{'usage':usage})
                    elif method=='account/rateLimits/updated':
                        values=params.get('rateLimits',{})
                        if any((values.get(key) or {}).get('usedPercent',0)>=100 for key in ('primary','secondary')):
                            raise RuntimeError('allowance reserve stop')
                    elif method in ('model/verification','model/rerouted','modelRerouted','thread/modelRerouted'):
                        raise RuntimeError('model change detected')
                    elif method=='error':
                        if not params.get('willRetry'):raise RuntimeError('model error '+str(params.get('error',{}).get('message',''))[:200])
                        line(log,{'transient_error':True})
                    elif method=='turn/completed':
                        end=params['turn']
                        assert end['id']==turn and end['status']=='completed',end.get('status')
                        break
                if not usage:raise RuntimeError('missing usage receipt')
                context.n_input_tokens=usage['inputTokens']
                context.n_output_tokens=usage['outputTokens']
                context.n_cache_tokens=usage['cachedInputTokens']
                context.cost_usd=0.0
                line(log,{'final_usage':usage,'calls':calls,'status':'completed','at':time.time()})
            finally:
                p.terminate()
                try:p.wait(timeout=3)
                except subprocess.TimeoutExpired:p.kill();p.wait(timeout=3)

def validate_release(instruction):
    if os.environ.get('PALE_MODE')!='included-only':raise ValueError('mode')
    path=Path(os.environ['PALE_BATCH'])
    frozen=json.loads((path/'batch.json').read_text())
    assert frozen['model']==MODEL
    for f,h in frozen['driver'].items():
        assert fingerprint(Path(__file__).with_name(f).read_bytes())==h
    sid=os.environ['PALE_CONDITION']
    assert fingerprint(instruction.strip().encode()) in frozen['openings'][sid]
