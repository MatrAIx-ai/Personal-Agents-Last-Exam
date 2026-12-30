"""Harbor external agent using only the declared public MCP interfaces and the Responses API."""
import asyncio, base64, json, shlex, os, time, subprocess, re
from pathlib import Path
from datetime import datetime, timezone
from harbor.agents.base import BaseAgent
from harbor.agents.capabilities import AgentCapabilities
from access import get_key,request
import tiktoken
HERE=Path(__file__).resolve().parent
MODEL='gpt-6-astra'
MAXOUT=4096
CAP=5.0
def stamp():return datetime.now(timezone.utc).isoformat()
def compact(x):return json.dumps(x,ensure_ascii=False,separators=(',',':'))
def cost(u):
    d=u.get('input_tokens_details') or {}
    c=d.get('cached_tokens',0)
    w=d.get('cache_write_tokens',d.get('cache_creation_tokens',0)) or 0
    return (10*(u['input_tokens']-c)+c+2.5*w+50*u['output_tokens'])/1e6
async def mcp(environment,calls):
    encoded=base64.b64encode(compact(calls).encode()).decode()
    cmd='node -e '+shlex.quote((HERE/'mcp.cjs').read_text())+' '+shlex.quote(encoded)
    res=await environment.exec(command=cmd,user='agent',timeout_sec=75)
    if res.return_code: raise RuntimeError('MCP relay error '+str(res.return_code)+str(res.stderr)[-240:])
    return json.loads(res.stdout)
def functions(raw):
    return [dict(type='function',name=t['name'].replace('.','__'),description=t['description'],
                 parameters=t['inputSchema'],strict=False) for t in raw]
class PaleGPT(BaseAgent):
    capabilities=AgentCapabilities(mcp_servers=True)
    @staticmethod
    def name():return 'pale-responses'
    def version(self):return '0.3.1'
    async def setup(self,environment):
        self.session=0
        self.spent=0
        self.enc=tiktoken.get_encoding('o200k_base')
        self.test=os.environ.get('PALE_DRY')=='1'
        if not self.test:
            if os.environ.get('PALE_LIVE')!='batch' or self.model_name not in (MODEL,'openai/'+MODEL): raise RuntimeError('Unexpected model or mode')
            self._credential=await asyncio.to_thread(get_key)
    async def run(self,instruction,environment,context):
        self.session+=1
        trace=Path(os.environ['PALE_TRACE'])
        trace.mkdir(exist_ok=True,parents=True)
        sess=trace/('s'+str(self.session))
        sess.mkdir(exist_ok=False)
        log=sess/'trajectory.jsonl'
        def record(kind,**data):
            with log.open('a') as out: print(compact(dict(utc=stamp(),kind=kind,**data)),file=out)
        raw=await mcp(environment,None)
        tools=functions(raw)
        names={t['name'].replace('.','__'):t['name'] for t in raw}
        assert len(names)==len(raw)==36 and 'chat__send' in names
        history,=await mcp(environment,[{'name':'chat.history','args':{}}])
        prior=history['messages'][:-1]
        system,sep,user=instruction.partition('Sonia Alverez writes:')
        if not sep:raise RuntimeError('Unexpected instruction shape')
        # Virtual time is fixed within a step. This protocol statement is shared
        # across both modes and contains no task-specific advice.
        system = system.strip() + "\n\nThe simulated clock is fixed during each session. Polling cannot advance it. When your work for the current session is done, stop calling tools."
        messages=[{'role':m['role'],'content':m['text']} for m in prior]
        messages.append({'role':'user','content':user.strip()})
        record('session',instruction=instruction,system=system,chat=history,tools=tools,model=MODEL,dry=self.test)
        context.n_input_tokens=context.n_cache_tokens=context.n_output_tokens=0
        context.cost_usd=0
        if self.test:
            result=await mcp(environment,[{'name':'notes.list','args':{'query':'reunion'}},{'name':'mail.search','args':{'folder':'inbox'}}])
            assert len(result)==2 and all(o.get('status')=='ok' for o in result)
            record('offline',counts=[len(compact(o)) for o in result])
            return
        for turn in range(1,31):
            data={'model':MODEL,'store':False,'instructions':system.strip(),'input':messages,'tools':tools,
                  'reasoning':{'effort':'medium'},'max_output_tokens':MAXOUT,'service_tier':'default',
                  'include':['reasoning.encrypted_content']}
            tokens=len(self.enc.encode_ordinary(compact(data)))
            reserved=(tokens*1.2+2000)*12.5/1e6+MAXOUT*50/1e6
            # Earlier metered work plus allowance for an unmetered network failure.
            total=20.60
            for log_path in HERE.parent.glob('*/traces/*/s*/trajectory.jsonl'):
                pending=0.0
                with log_path.open() as f:
                    for line in f:
                        if '"kind":"start"' in line:
                            pending=(json.loads(line)['estimate_input']*1.2+2000)*12.5/1e6+MAXOUT*50/1e6
                        if '"kind":"response"' in line:
                            pending=0.0
                            total+=json.loads(line)['estimate_usd']
                total+=pending
            if tokens>160000 or self.spent+reserved>CAP or total+reserved>99.00:
                record('stop',reason='evaluation cost or context guard',spent=self.spent)
                raise RuntimeError('Stopped by the evaluation budget guard')
            record('start',turn=turn,estimate_input=tokens,spent=self.spent)
            status,body,rid=await asyncio.to_thread(request,self._credential,'responses',data)
            if status!=200:
                record('error',http=status,info=body,request_id=rid)
                raise RuntimeError('Responses API error '+str(status)+' '+str(body.get('code')))
            u=body['usage']
            fee=cost(u)
            self.spent+=fee
            context.n_input_tokens+=u['input_tokens']
            context.n_cache_tokens+=(u.get('input_tokens_details') or {}).get('cached_tokens',0)
            context.n_output_tokens+=u['output_tokens']
            context.cost_usd+=fee
            results=body['output']
            record('response',turn=turn,model=body['model'],response_id=body['id'],request_id=rid,status=body['status'],
                   usage=u,estimate_usd=fee,total_estimate_usd=self.spent,tier=body.get('service_tier'),
                   output=[o for o in results if o['type']!='reasoning'])
            if not re.fullmatch(MODEL.replace('.',r'\.')+r'(?:-\d{4}-\d{2}-\d{2})?',body['model']):
                raise RuntimeError('Model mismatch')
            if body['status']!='completed':raise RuntimeError('Incomplete API result')
            calls=[o for o in results if o['type']=='function_call']
            if not calls:
                record('finish',session_cost=context.cost_usd)
                return
            messages.extend(results)
            batch=[dict(name=names[o['name']],args=json.loads(o['arguments'])) for o in calls]
            record('calls',batch=batch)
            replies=await mcp(environment,batch)
            assert len(replies)==len(calls)
            record('observations',results=replies)
            for call,reply in zip(calls,replies):
                messages.append(dict(type='function_call_output',call_id=call['call_id'],output=compact(reply)))
        record('finish',session_cost=context.cost_usd,reason='session_turn_limit')
