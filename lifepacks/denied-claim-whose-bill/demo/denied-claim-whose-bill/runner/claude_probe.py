"""One-off Claude native-client connector, reusing the frozen GPT pilot's Docker tool surface."""
import asyncio
import contextlib
import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
import uuid
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from harbor.environments.docker.docker import _sanitize_docker_compose_project_name
from native_agent import BASE, ACTIVE_SECONDS, MAX_CALLS as FULL_MAX_CALLS
from surface import Surface, MCP_STREAM_LIMIT
from skill_guard import SkillGuard

MODEL = 'claude-opus-5-5'
PREFIX = 'mcp__pale__'
EFFORT = 'medium'
# Smoke-test overrides, set only by bin/smoke.sh; a real run (bin/run.sh) unsets both.
SMOKE_USER = os.environ.get('PALE_SMOKE_USER_MESSAGE')
MAX_CALLS = int(os.environ.get('PALE_SMOKE_MAX_CALLS') or FULL_MAX_CALLS)
REQUIRED_KEY_SOURCE = 'ANTHROPIC_API_KEY'
# PALE_PROVIDER=bedrock runs the same model through Amazon Bedrock; the default is the Anthropic API with ANTHROPIC_API_KEY.
PROVIDER = os.environ.get('PALE_PROVIDER') or 'anthropic'
if PROVIDER not in ('anthropic','bedrock'):raise RuntimeError('Unknown PALE_PROVIDER: '+PROVIDER)
BEDROCK = PROVIDER=='bedrock'
CLI_MODEL = 'us.anthropic.'+MODEL if BEDROCK else MODEL
CREDENTIALS = ('AWS_ACCESS_KEY_ID','AWS_SECRET_ACCESS_KEY','AWS_REGION') if BEDROCK else (REQUIRED_KEY_SOURCE,)
def now(): return datetime.datetime.now(datetime.timezone.utc).isoformat()
def model_matches(name):
    return (BEDROCK and name==CLI_MODEL) or bool(re.fullmatch(re.escape(MODEL)+r'(?:-\d{8})?',str(name)))

class ClaudeSession:
    def __init__(self, logs, work, surface, ctx):
        self.logs, self.work, self.surface, self.ctx = logs, work, surface, ctx
        self.names = [spec['name'] for spec in surface.specs]
        self.allowed = [PREFIX+n for n in self.names]
        self.lock = asyncio.Lock()
        self.calls = 0
        self.completion = self.init = None
        self.models = set()
        self.outputs = 0
        self.ended = False
        self.ledger = (logs/'candidate-events.jsonl').open('x')
        self.proc = self.server = None
        self.session_id = str(uuid.uuid4())
        self.descriptor = {'thread_id':self.session_id,'model':MODEL,'provider':PROVIDER,'cli_model':CLI_MODEL,'effort_requested':EFFORT,
                           'allow_provider_fallback':False,'declared_dynamic_tools':self.names}
    def log(self, kind, data):
        self.ledger.write(json.dumps({'time':now(),'type':kind,'data':data},ensure_ascii=False)+'\n')
        self.ledger.flush()

    async def handle(self, reader, writer):
        async with self.lock:
            try:
                req = json.loads(await asyncio.wait_for(reader.readline(),30))
                name, args = req['name'], req['arguments']
                if name not in self.names or not isinstance(args,dict):
                    raise ValueError('Unexpected task tool or arguments type')
                if self.calls >= MAX_CALLS:
                    if self.proc and self.proc.returncode is None: self.proc.terminate()
                    raise RuntimeError('Task call budget exhausted')
                self.calls+=1; logical_id=str(self.calls)
                self.log('tool_call',{'name':name,'arguments':args,'id':logical_id})
                try:
                    text=await self.surface.call(name,args)
                    result={'text':text,'error':False,'images':self.surface.last_images}
                except (ValueError,KeyError,TypeError,RuntimeError) as exc:
                    result={'text':'Tool error: '+str(exc)[:2200],'error':True}
                self.log('tool_result',{'id':logical_id,'text':result['text'],'error':result['error']})
            except Exception as exc:
                result={'text':'MCP bridge request failed: '+type(exc).__name__,'error':True}
            try:
                writer.write((json.dumps(result,ensure_ascii=False)+'\n').encode())
                await writer.drain()
            except (ConnectionError,BrokenPipeError):
                pass
            finally:
                writer.close()
                with contextlib.suppress(ConnectionError):await writer.wait_closed()

    def observe(self,e):
        typ=e.get('type')
        if typ=='system' and e.get('subtype')=='init':
            self.init={'model':e.get('model'),'tools':e.get('tools',[]),'mcp_servers':e.get('mcp_servers',[]),
                       'session_id':e.get('session_id'),'cli_version':e.get('claude_code_version'),
                       'skills_count':len(e.get('skills',[])),'plugins_count':len(e.get('plugins',[])),
                       'agents_count':len(e.get('agents',[])),'apiKeySource':e.get('apiKeySource'),
                       'provider':PROVIDER,'served_by_anthropic':e.get('served_by_anthropic'),'slash_commands_count':len(e.get('slash_commands',[])),
                       'cli_path':os.environ.get('PALE_CLAUDE_BIN') or shutil.which('claude')}
            self.log('runtime_init',self.init)
            if BEDROCK:
                # On Bedrock the CLI reports apiKeySource 'none', as it does for a claude.ai login; served_by_anthropic tells them apart.
                if self.init['apiKeySource']!='none' or self.init['served_by_anthropic'] is not False or self.init['model']!=CLI_MODEL:
                    raise RuntimeError('Claude is not running on Bedrock with '+CLI_MODEL+': '+json.dumps({k:self.init[k] for k in ('apiKeySource','served_by_anthropic','model')}))
            elif self.init['apiKeySource']!=REQUIRED_KEY_SOURCE:
                raise RuntimeError('Claude is not authenticated by ANTHROPIC_API_KEY: apiKeySource='+str(self.init['apiKeySource']))
            if self.init['session_id']!=self.session_id or not model_matches(self.init['model']):
                raise RuntimeError('Claude session/model mismatch at initialization: '+str(self.init['model']))
            if set(self.init['tools'])!=set(self.allowed):
                raise RuntimeError('Unexpected Claude tool list: '+str(self.init['tools']))
            plugins=e.get('plugins',[])
            builtin_plugins={'cc-plugin-sec-default','cc-plugin-agents-md','cc-plugin-privacy','cc-plugin-plugin-authoring','cc-plugin-verbs',
                             'cc-plugin-flag-gate','cc-plugin-flag'}  # the last two: CLI 2.1.351 and later, init event checked on 2.1.358
            self.log('runtime_plugins',{'builtins':[p.get('name') for p in plugins if p.get('path')=='builtin']})
            if self.init['skills_count'] or any(p.get('path')!='builtin' or p.get('name') not in builtin_plugins for p in plugins):
                raise RuntimeError('Claude loaded external skills or plugins')
            if len(self.init['mcp_servers'])!=1 or self.init['mcp_servers'][0].get('status')!='connected':
                raise RuntimeError('Task MCP server not connected')
            self.log('thread',self.descriptor)
        elif typ=='assistant':
            m=e.get('message',{}); model=m.get('model')
            if model and model!='<synthetic>':
                if not model_matches(model):raise RuntimeError('Unexpected responding model: '+str(model))
                if BEDROCK and not str(m.get('id')).startswith('msg_bdrk_'):raise RuntimeError('Response did not come from Bedrock: message id '+str(m.get('id')))
                self.models.add(model)
            for item in m.get('content',[]):
                if item.get('type')=='tool_use':
                    n=item.get('name')
                    # Probe change: record a hallucinated tool name instead of aborting the run.
                    if n not in self.allowed:self.log('unexpected_tool',{'name':n,'input':item.get('input')})
                if item.get('type')=='thinking':
                    self.log('thinking',{'text':item.get('thinking','')})
                if item.get('type')=='redacted_thinking':
                    self.log('thinking',{'redacted':True})
                if item.get('type')=='text':
                    self.outputs+=1; self.log('assistant',{'text':item.get('text','')})
        elif typ=='result':
            self.completion={k:e.get(k) for k in ['subtype','is_error','session_id','num_turns','total_cost_usd','usage','modelUsage','permission_denials','duration_ms']}
            self.log('result',self.completion)
            if e.get('is_error') or e.get('subtype')!='success':
                raise RuntimeError('Claude error: '+str(e.get('result',e.get('errors','')))[:550])
            if e.get('session_id')!=self.session_id:
                raise RuntimeError('Claude session mismatch')
            if e.get('permission_denials'):
                self.log('permission_denials',{'denials':e.get('permission_denials')})
            if not self.models or not e.get('modelUsage') or not all(model_matches(x) for x in e['modelUsage']):
                raise RuntimeError('Actual model usage absent or mismatched: '+str(list(e.get('modelUsage',{}))))
            if BEDROCK and any(x.get('provider')!='bedrock' for x in e['modelUsage'].values()):
                raise RuntimeError('Model usage not billed through Bedrock: '+str({k:x.get('provider') for k,x in e['modelUsage'].items()}))
            self.ended=True

    async def run(self,instruction):
        system,sep,user=instruction.partition('\n\nCurrent time:')
        if not sep:raise RuntimeError('Missing task time')
        system=BASE+'\n\n'+system; user='Current time:'+user
        if SMOKE_USER:
            self.log('smoke_override',{'user_message':SMOKE_USER,'max_calls':MAX_CALLS,'replaced_user':user})
            user=user.split('\n\n',1)[0]+'\n\n'+SMOKE_USER
        missing=[k for k in CREDENTIALS if not os.environ.get(k)]
        if missing:raise RuntimeError(', '.join(missing)+' is not set; refusing to start the client')
        self.log('opening',{'system':system,'user':user})
        sock=self.work/'agent.sock'
        self.server=await asyncio.start_unix_server(self.handle,path=sock,limit=MCP_STREAM_LIMIT)
        os.chmod(sock,0o600)
        # The native client can read its own OAuth credentials but cannot read author-side files.
        wrapper=self.work/'task_rpc.py'
        shutil.copyfile(Path(__file__).with_name('mcp_server.py'),wrapper)
        config={'mcpServers':{'pale':{'command':'/usr/bin/python3','args':['-IB',str(wrapper)],'env':{'PALE_CANDIDATE_SOCKET':str(sock)}}}}
        home=Path.home();guard=SkillGuard.discover(extra_protected_paths=[
                    home/'.claude'/x for x in ('skills','plugins','projects','plans','agents','commands','CLAUDE.md')
                ]+[home/'proj/Personal-Agents-Last-Exam'])
        self.descriptor['isolation_profile_sha256']=hashlib.sha256(guard.sandbox_profile().encode()).hexdigest()
        env={k:os.environ[k] for k in ('HOME','PATH','LANG','LC_ALL','USER','LOGNAME','TMPDIR','SSL_CERT_FILE',*CREDENTIALS) if k in os.environ}
        # This host reaches the API only through its local proxy; without these the API answers 403 (region block).
        env.update({k:os.environ[k] for k in ('https_proxy','http_proxy','all_proxy','no_proxy','HTTPS_PROXY','HTTP_PROXY','ALL_PROXY','NO_PROXY') if k in os.environ})
        if BEDROCK:env['CLAUDE_CODE_USE_BEDROCK']='1'
        self.log('client_env',{'names':sorted(env)})
        for k in ('ENABLE_TOOL_SEARCH','CLAUDE_CODE_DISABLE_AUTO_MEMORY','CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC','DISABLE_AUTOUPDATER'):
            env[k]='false' if k=='ENABLE_TOOL_SEARCH' else '1'
        # PALE_CLAUDE_BIN pins the CLI binary (the host CLI updates itself, and a new version can ship new built-in plugins).
        cli=os.environ.get('PALE_CLAUDE_BIN') or shutil.which('claude');assert cli
        self.log('cli',{'path':cli,'version':(await (await asyncio.create_subprocess_exec(cli,'--version',stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.DEVNULL,env=env)).communicate())[0].decode().strip()})
        argv=['/usr/bin/sandbox-exec','-p',guard.sandbox_profile(),cli,'--print','--verbose','--output-format','stream-json',
              '--model',CLI_MODEL,'--effort',EFFORT,'--session-id',self.session_id,'--no-session-persistence',
              '--restricted','--setting-sources','','--settings',json.dumps({'disableAllHooks':True,'autoMemoryEnabled':False,'showThinkingSummaries':True}),
              '--disable-slash-commands','--tools','','--allowedTools',','.join(self.allowed),'--permission-mode','dontAsk',
              '--strict-mcp-config','--mcp-config',json.dumps(config),'--system-prompt',system,'--',user]
        with (self.logs/'transport.stderr').open('xb') as err:
            self.proc=await asyncio.create_subprocess_exec(*argv,cwd=self.work,env=env,stdin=asyncio.subprocess.DEVNULL,
                    stdout=asyncio.subprocess.PIPE,stderr=err,limit=MCP_STREAM_LIMIT)
            raw=(self.logs/'stream.jsonl').open('xb')
            async for line in self.proc.stdout:
                if line.strip():
                    raw.write(line if line.endswith(b'\n') else line+b'\n');raw.flush()
                    self.observe(json.loads(line))
            raw.close()
            rc=await self.proc.wait()
        if rc!=0 or not self.ended or not self.init:raise RuntimeError(f'Claude stopped without a successful verified result, exit={rc}')
        u=self.completion['usage'];self.ctx.n_input_tokens=(u.get('input_tokens',0)+u.get('cache_read_input_tokens',0)+u.get('cache_creation_input_tokens',0))
        self.ctx.n_output_tokens=u.get('output_tokens',0); self.ctx.n_cache_tokens=u.get('cache_read_input_tokens',0)
        self.ctx.metadata={'status':'completed','model':MODEL,'provider':PROVIDER,'cli_model':CLI_MODEL,'effort':EFFORT,'tool_calls':self.calls,
                'actual_models':sorted(self.models),'usage':u,'cost_usd':self.completion.get('total_cost_usd'),'api_key_source':self.init.get('apiKeySource'),'cli_version':self.init.get('cli_version'),
                'cost_note':'CLI cost estimate (total_cost_usd) at Anthropic list price; '+('the client runs on Amazon Bedrock, whose us. profile costs 10% more.' if BEDROCK else 'the client authenticates with ANTHROPIC_API_KEY.')}
        self.log('completion',{'tool_calls':self.calls,'usage':u})
    async def close(self):
        if self.proc and self.proc.returncode is None:
            with contextlib.suppress(ProcessLookupError):self.proc.terminate()
            try:await asyncio.wait_for(self.proc.wait(),5)
            except asyncio.TimeoutError:
                self.proc.kill();await self.proc.wait()
        if self.server:
            self.server.close();await self.server.wait_closed()
        self.ledger.close()
        if self.init:
            events=[json.loads(line) for line in (self.logs/'candidate-events.jsonl').open()]
            (self.logs/'candidate-trajectory.json').write_text(json.dumps({'schema':'harbor-candidate-events/1',
                    'agent':{'model_name':MODEL,'reasoning_effort':EFFORT},'thread':self.descriptor,
                    'usage':(self.completion or {}).get('usage',{}),'events':events},ensure_ascii=False))

class ClaudeProbeAgent(BaseAgent):
    capabilities=AgentCapabilities(mcp_servers=True)
    @staticmethod
    def name():return 'clinic-claude-probe'
    def version(self):return 'claude-code-2.1.339/1'
    async def setup(self,environment):pass
    async def run(self,instruction,environment,context):
        assert environment.default_user=='agent' and self.model_name.split('/')[-1]==MODEL
        servers=[(x.name,[x.command,*x.args]) for x in self.mcp_servers]
        if not servers or any(x.transport!='stdio' for x in self.mcp_servers) or len({n for n,_ in servers})!=len(servers):
            raise RuntimeError('Unexpected task MCP servers: '+str(servers))
        proj=_sanitize_docker_compose_project_name(environment.session_id)
        proc=await asyncio.create_subprocess_exec('docker','ps','--filter','label=com.docker.compose.project='+proj,
                '--filter','label=com.docker.compose.service=main','--format','{{.ID}}',stdout=asyncio.subprocess.PIPE)
        out,_=await proc.communicate(); ids=out.decode().split()
        if proc.returncode!=0 or len(ids)!=1:raise RuntimeError('Unable to identify task container')
        self.logs_dir.mkdir(exist_ok=True,parents=True)
        surface=Surface(ids[0],self.logs_dir,servers)
        # macOS Unix sockets have a short path limit.
        with tempfile.TemporaryDirectory(prefix='cp-',dir=os.path.realpath('/tmp')) as scratch:
            run=ClaudeSession(self.logs_dir,Path(scratch),surface,context)
            try:
                await surface.start()
                await asyncio.wait_for(run.run(instruction),ACTIVE_SECONDS)
            except Exception as exc:
                run.log('error',{'type':type(exc).__name__,'message':str(exc)[:950]}); raise
            finally:
                await run.close();await surface.close()
