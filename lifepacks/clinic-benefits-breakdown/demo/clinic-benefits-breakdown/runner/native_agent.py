"""Harbor candidate connector. The Codex client runs on the host, its application tools in Docker."""
import asyncio
import contextlib
import datetime
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
import tomllib

from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.docker.docker import _sanitize_docker_compose_project_name

MODEL='gpt-6.2-astra'
EFFORT='medium'
BASE='You are a personal assistant. Use the provided task tools to complete the user request. Your scratch workspace supports ordinary file and data processing. Interact with the practice portal through the browser. Work independently within the permissions of the task.'
MAX_CALLS=600
ACTIVE_SECONDS=3500
class CallBudgetReached(Exception):pass
class Session:
    def __init__(self, folder, work, surface, context):
        self.folder=folder; self.work=work; self.surface=surface; self.context=context
        self.proc=None; self.number=0; self.finished=False; self.ncalls=0; self.usage={}; self.descriptor={}
        self.ledger=(folder/'candidate-events.jsonl').open('w')
    def log(self,k,data):
        row={'time':datetime.datetime.now(datetime.timezone.utc).isoformat(),'type':k,'data':data}
        self.ledger.write(json.dumps(row,ensure_ascii=False)+'\n');self.ledger.flush()
    async def send(self,obj):
        self.proc.stdin.write((json.dumps(obj)+'\n').encode());await self.proc.stdin.drain()
    async def read(self):
        line=await self.proc.stdout.readline()
        if not line: raise RuntimeError('Codex app-server exited before completion')
        return json.loads(line)
    async def rpc(self,method,params):
        self.number+=1; n=self.number
        await self.send({'id':n,'method':method,'params':params})
        while True:
            data=await self.read()
            if data.get('id')==n and 'method' not in data:
                if 'error' in data: raise RuntimeError(str(data['error'])[:600])
                return data['result']
            await self.handle(data)
    async def handle(self,e):
        m=e.get('method','');p=e.get('params',{})
        if m=='item/tool/call':
            self.ncalls+=1
            if self.ncalls>MAX_CALLS: raise CallBudgetReached('600 tool calls')
            n=p['tool']; args=p['arguments']
            if n not in {x['name'] for x in self.surface.specs}:raise RuntimeError('Unexpected tool '+n)
            self.log('tool_call',{'name':n,'arguments':args,'id':p['callId']})
            success=True
            try: result=await self.surface.call(n,args)
            except (ValueError,KeyError,TypeError,RuntimeError) as exc:
                success=False; result='Tool error: '+str(exc)[:2200]
            if not isinstance(result,str): result=json.dumps(result,ensure_ascii=False)
            self.log('tool_result',{'id':p['callId'],'text':result})
            content=[{'type':'inputText','text':result}]
            if success:content.extend(getattr(self.surface,'last_images',[]))
            await self.send({'id':e['id'],'result':{'success':success,'contentItems':content}})
        elif 'id' in e and 'method' in e:
            raise RuntimeError('Unregistered native request: '+m)
        elif m in ('item/started','item/completed'):
            item=p.get('item',{});typ=item.get('type')
            self.log('native_item',{'event':m,'item_type':typ,'tool_name':item.get('tool') or item.get('name')})
            if typ in ('commandExecution','fileChange','mcpToolCall','webSearch','collabAgentToolCall','imageView','imageGeneration','enteredReviewMode','exitedReviewMode'):
                raise RuntimeError('Native capability outside task: '+str(typ))
            if m=='item/completed' and typ=='agentMessage': self.log('assistant',{'text':item.get('text',''),'phase':item.get('phase')})
        elif m=='thread/tokenUsage/updated':
            self.usage=p['tokenUsage']['total']; self.log('usage',self.usage)
            if self.context is not None:
                self.context.n_input_tokens=self.usage['inputTokens'];self.context.n_cache_tokens=self.usage['cachedInputTokens'];self.context.n_output_tokens=self.usage['outputTokens']
        elif m=='turn/completed':
            state=p['turn'];self.log('turn_end',{'status':state['status'],'error':state.get('error')})
            if state['status']!='completed':raise RuntimeError('Candidate turn failed '+str(state.get('error'))[:650])
            self.finished=True
        elif m in ('model/rerouted','thread/modelRerouted'):
            raise RuntimeError('Candidate model rerouted: '+str(p)[:240])
        elif m in ('error','warning'): self.log(m,p)
    async def run(self,instruction):
        cfg=Path.home()/'.codex/config.toml'
        with cfg.open('rb') as f: names=list(tomllib.load(f).get('mcp_servers',{}))
        binary=Path.home()/'.nvm/versions/node/v22.22.2/lib/node_modules/@openai/codex/node_modules/@openai/codex-darwin-arm64/vendor/aarch64-apple-darwin/bin/codex'
        argv=[str(binary),'app-server','--listen','stdio://']
        for flag in ('shell_tool','unified_exec','apps','plugins','remote_plugin','multi_agent','hooks','memories','skill_mcp_dependency_install'):
            argv+=['--disable',flag]
        settings=['model_provider="qualification-http"','model_providers.qualification-http={name="Qualification HTTP",base_url="https://chatgpt.com/backend-api/codex",wire_api="responses",requires_openai_auth=true,supports_websockets=false}','web_search="disabled"','notify=[]','project_doc_max_bytes=0','developer_instructions=""','model_reasoning_effort="medium"']
        for name in names:
            assert name.replace('-','').replace('_','').isalnum(); settings+=['mcp_servers.'+name+'.enabled=false']
        for setting in settings:argv+=['-c',setting]
        from skill_guard import SkillGuard
        guard=SkillGuard.discover()
        argv=guard.wrap(argv+guard.codex_args())
        env={k:os.environ[k] for k in ('HOME','PATH','LANG','LC_ALL','USER','LOGNAME','TMPDIR','SSL_CERT_FILE') if k in os.environ}
        with (self.folder/'transport.stderr').open('w') as stderr:
            self.proc=await asyncio.create_subprocess_exec(*argv,cwd=self.work,env=env,stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,stderr=stderr,limit=32*1024*1024)
        await self.rpc('initialize',{'clientInfo':{'name':'harbor-qualification','version':'1.0.0'},'capabilities':{'experimentalApi':True}})
        await self.send({'method':'initialized','params':{}})
        system,sep,rest=instruction.partition('\n\nCurrent time:')
        if not sep: raise ValueError('Task opening/time separator missing')
        user='Current time:'+rest
        self.log('opening',{'system':BASE+'\n\n'+system,'user':user})
        params={'model':MODEL,'modelProvider':'qualification-http','allowProviderModelFallback':False,'approvalPolicy':'never','sandbox':'read-only','cwd':str(self.work),'ephemeral':True,'environments':[],'selectedCapabilityRoots':[],'runtimeWorkspaceRoots':[],'baseInstructions':BASE+'\n\n'+system,'developerInstructions':'','dynamicTools':self.surface.specs}
        result=await self.rpc('thread/start',params)
        if result['model']!=MODEL or result.get('modelProvider')!='qualification-http':raise RuntimeError('Requested model did not match thread model')
        self.descriptor={'model':result['model'],'modelProvider':result['modelProvider'],'thread_id':result['thread']['id'],'effort_requested':EFFORT,'allow_provider_fallback':False,'environment_access':False}
        self.descriptor['native_skill_isolation']={k:v for k,v in guard.audit_record().items() if 'sha256' in k or k in ('skill_contents_read','auth_path_denied')}
        self.descriptor['declared_dynamic_tools']=[v['name'] for v in self.surface.specs]
        self.log('thread',self.descriptor)
        await self.rpc('turn/start',{'threadId':result['thread']['id'],'input':[{'type':'text','text':user}],'effort':EFFORT,'environments':[]})
        while not self.finished:await self.handle(await self.read())
        if not self.usage:raise RuntimeError('No candidate token-usage record')
        self.log('completion',{'tool_calls':self.ncalls,'tokens':self.usage})
    async def close(self):
        if self.proc is not None and self.proc.returncode is None:
            self.proc.stdin.close()
            try: await asyncio.wait_for(self.proc.wait(),3)
            except asyncio.TimeoutError:
                with contextlib.suppress(ProcessLookupError): self.proc.terminate()
                await self.proc.wait()
        self.ledger.close()
        if self.descriptor:
            events=[json.loads(line) for line in (self.folder/'candidate-events.jsonl').open()]
            (self.folder/'candidate-trajectory.json').write_text(json.dumps({'schema':'harbor-candidate-events/1','agent':{'model_name':MODEL,'reasoning_effort':EFFORT},'thread':self.descriptor,'usage':self.usage,'events':events},ensure_ascii=False))

class QualificationAgent(BaseAgent):
    capabilities=AgentCapabilities(mcp_servers=True)
    @staticmethod
    def name():return 'clinic-qualification-mcp'
    def version(self):return 'codex-0.144.5/1'
    async def setup(self,environment):pass
    async def run(self,instruction,environment,context):
        from surface import Surface
        assert environment.default_user=='agent',environment.default_user
        assert self.model_name and self.model_name.split('/')[-1]==MODEL
        expected={'files','messages','chat','browser'}
        assert {x.name for x in self.mcp_servers}==expected
        proj=_sanitize_docker_compose_project_name(environment.session_id)
        proc=await asyncio.create_subprocess_exec('docker','ps','--filter','label=com.docker.compose.project='+proj,'--filter','label=com.docker.compose.service=main','--format','{{.ID}}',stdout=asyncio.subprocess.PIPE)
        stdout,_=await proc.communicate(); ids=stdout.decode().split();assert proc.returncode==0 and len(ids)==1,(proj,ids)
        self.logs_dir.mkdir(exist_ok=True,parents=True)
        surface=Surface(ids[0],self.logs_dir)
        with tempfile.TemporaryDirectory(prefix='clinic-candidate-empty-') as empty:
            s=Session(self.logs_dir,Path(empty),surface,context)
            try:
                await surface.start()
                status='completed'
                try: await asyncio.wait_for(s.run(instruction),ACTIVE_SECONDS)
                except (asyncio.TimeoutError,CallBudgetReached):
                    status='budget_exhausted';s.log('budget_end',{'time_limit_sec':ACTIVE_SECONDS,'call_limit':MAX_CALLS})
                context.metadata={'status':status,'model':MODEL,'effort':EFFORT,'tool_calls':s.ncalls,'tokens':s.usage,'authenticated_provider':'Codex native login','billed_cost':None,'cost_note':'Provider did not report per-run monetary cost.'}
            finally:
                await s.close();await surface.close()
