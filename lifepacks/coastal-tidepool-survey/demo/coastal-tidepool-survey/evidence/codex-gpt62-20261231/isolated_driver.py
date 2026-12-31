"""Supported Codex app-server dynamic-tool transport; never exports reasoning events."""
import collections
import json
import queue
import subprocess
import threading
import time
from pathlib import Path

CLI = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex'
MODEL = 'gpt-6.2-astra'

class BudgetExceeded(Exception):
    pass

def write_json(path, value):
    path = Path(path); path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + '.tmp')
    tmp.write_text(json.dumps(value, ensure_ascii=False, indent=2) + '\n')
    tmp.replace(path)

class Rpc:
    def __init__(self, argv, cwd, env=None):
        self.child = subprocess.Popen(argv, cwd=cwd, env=env, stdin=subprocess.PIPE,
            stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, text=True, bufsize=1)
        self.q = queue.Queue(); self.deferred = collections.deque(); self.seq = 0
        self.reader = threading.Thread(target=self._read, daemon=True); self.reader.start()

    def _read(self):
        for line in self.child.stdout:
            try: self.q.put(json.loads(line))
            except json.JSONDecodeError: continue
        self.q.put({'_exit': self.child.poll()})

    def send(self, obj):
        self.child.stdin.write(json.dumps(obj) + '\n'); self.child.stdin.flush()

    def request(self, method, params=None, timeout=45, jsonrpc=False):
        self.seq += 1; request_id = self.seq
        msg = {'id': request_id, 'method': method, 'params': params or {}}
        if jsonrpc: msg['jsonrpc'] = '2.0'
        self.send(msg); end = time.monotonic() + timeout
        while time.monotonic() < end:
            try: m = self.q.get(timeout=min(1, max(.01, end-time.monotonic())))
            except queue.Empty: continue
            if '_exit' in m: raise RuntimeError('RPC process exited before response')
            if m.get('id') == request_id and 'method' not in m:
                if 'error' in m: raise RuntimeError(str(m['error'].get('message', 'RPC error'))[:600])
                return m.get('result')
            self.deferred.append(m)
        raise TimeoutError(f'RPC timeout: {method}')

    def next(self, timeout=1):
        if self.deferred: return self.deferred.popleft()
        return self.q.get(timeout=timeout)

    def close(self):
        if self.child.poll() is None:
            try: self.child.stdin.close(); self.child.wait(timeout=3)
            except (BrokenPipeError, subprocess.TimeoutExpired):
                self.child.terminate()
                try: self.child.wait(timeout=3)
                except subprocess.TimeoutExpired: self.child.kill(); self.child.wait()

def evaluate_session(directory, system, prompt, tools, execute, timeout=600,
                     tool_cap=180, token_cap=8_000_000, heartbeat=None):
    """Only caller-supplied synthetic tools are exposed. Returns public events only."""
    directory = Path(directory); directory.mkdir(parents=True, exist_ok=True)
    rpc = Rpc([CLI, 'app-server', '--stdio'], directory)
    events = []; start = time.monotonic(); calls = 0; usage = None; turn_id = None
    result = {'state': 'STARTING', 'requested_model': MODEL, 'tool_calls': 0,
              'identity_scope': 'App-server confirmed model identifier; provider fallback disabled; reroute notifications fail closed. No separate backend build identifier is asserted.'}
    try:
        rpc.request('initialize', {'clientInfo': {'name':'pale_isolated_eval','version':'0.1.0'},
            'capabilities': {'experimentalApi': True}})
        rpc.send({'method':'initialized','params':{}})
        opened = rpc.request('thread/start', {'model':MODEL, 'modelProvider':'openai',
            'allowProviderModelFallback':False, 'ephemeral':True,
            'isolatedDynamicTools':True, 'experimentalRawEvents':False,
            'dynamicTools':tools, 'baseInstructions':system, 'developerInstructions':'',
            'cwd':str(directory.resolve()), 'approvalPolicy':'never', 'sandbox':'read-only',
            'environments':[], 'runtimeWorkspaceRoots':[], 'serviceTier':'default'})
        if opened.get('model') != MODEL: raise RuntimeError('Requested model not acknowledged')
        if not opened.get('isolatedDynamicTools'): raise RuntimeError('Dynamic-only isolation was not applied')
        if opened.get('instructionSources'): raise RuntimeError('Inherited instruction sources present')
        thread_id = opened['thread']['id']
        result.update({'acknowledged_model':opened['model'], 'thread_id':thread_id,
            'isolated_dynamic_tools':True, 'inherited_instruction_sources':opened['instructionSources'],
            'exposed_tool_names':[x['name'] for x in tools], 'effort':'high'})
        started = rpc.request('turn/start', {'threadId':thread_id,
            'input':[{'type':'text','text':prompt}], 'model':MODEL, 'effort':'high',
            'summary':'none', 'environments':[], 'serviceTierForTurn':'default'})
        turn_id = started['turn']['id']; result['turn_id'] = turn_id
        result['state']='RUNNING'; last_heartbeat=0
        while time.monotonic()-start < timeout:
            if heartbeat and time.monotonic()-last_heartbeat > 15:
                heartbeat({'state':'RUNNING','tool_calls':calls,'elapsed_sec':round(time.monotonic()-start,1),'usage':usage})
                last_heartbeat=time.monotonic()
            try: m=rpc.next(timeout=1)
            except queue.Empty: continue
            method=m.get('method',''); params=m.get('params',{})
            if '_exit' in m: raise RuntimeError('App-server exited during evaluation')
            if method=='item/tool/call':
                calls += 1
                if calls > tool_cap: raise BudgetExceeded('Frozen tool-call cap reached')
                name=params['tool']; args=params['arguments']
                if isinstance(args,str): args=json.loads(args)
                output=execute(name,args)
                events.append({'type':'tool','call_id':params['callId'],'name':name,'arguments':args,'result':output})
                content=output.get('content') or [{'type':'text','text':json.dumps(output.get('structuredContent',output),ensure_ascii=False)}]
                if any(x.get('type')!='text' for x in content): raise RuntimeError('Unsupported nontext tool result')
                rpc.send({'id':m['id'],'result':{'success':not output.get('isError',False),
                    'contentItems':[{'type':'inputText','text':x['text']} for x in content]}})
            elif method=='model/rerouted':
                raise RuntimeError('Model rerouted: '+str(params.get('toModel')))
            elif method=='thread/tokenUsage/updated':
                usage=params.get('tokenUsage',{}).get('total')
                if usage and usage.get('totalTokens',0)>token_cap: raise BudgetExceeded('Frozen token cap reached')
            elif method=='item/completed':
                item=params.get('item',{}); kind=item.get('type')
                if kind=='agentMessage' and item.get('phase')!='analysis':
                    events.append({'type':'assistant','phase':item.get('phase'),'text':item.get('text','')})
                elif kind in ['commandExecution','fileChange','mcpToolCall','collabAgentToolCall','webSearch','subAgentActivity']:
                    raise RuntimeError('Unexpected non-dynamic capability: '+kind)
                # Reasoning, raw responses, and reasoning summaries are deliberately discarded.
            elif method=='turn/completed':
                turn=params['turn']; result['state']=turn['status'].upper()
                if turn.get('error'):result['error']=turn['error'].get('message','Turn failed')[:500]
                break
            elif method=='error':
                raise RuntimeError('App-server turn error: '+str(params.get('error',{}).get('message',''))[:400])
            elif 'id' in m and method:
                rpc.send({'id':m['id'],'error':{'code':-32601,'message':'This evaluation exposes only its declared synthetic tools'}})
                raise RuntimeError('Unexpected approval or capability request: '+method)
        else:
            result['state']='TIMEOUT'
        if result['state']!='COMPLETED' and turn_id:
            rpc.send({'id':999999,'method':'turn/interrupt','params':{'threadId':thread_id,'turnId':turn_id}})
    except BudgetExceeded as exc:
        result.update({'state':'BUDGET_EXHAUSTED','error':str(exc)})
    except Exception as exc:
        result.update({'state':'INFRA_ERROR','error':str(exc)[:600]})
    finally:
        rpc.close()
    result.update({'tool_calls':calls,'elapsed_sec':round(time.monotonic()-start,2),'usage':usage})
    write_json(directory/'public-transcript.json',events)
    write_json(directory/'session-receipt.json',result)
    return result

if __name__=='__main__':
    import sys
    target=Path(sys.argv[1]); calls=[]
    def echo(name,args):
        if name!='benchmark_echo':raise RuntimeError('Undeclared smoke tool')
        calls.append(args)
        return {'content':[{'type':'text','text':'ECHO_TRANSPORT_OK'}]}
    result=evaluate_session(target,'You are testing a synthetic tool transport. Use only the supplied tool.',
        'Call benchmark_echo with text transport-check, then reply exactly TRANSPORT_OK. This is an engineering test, not a benchmark question.',
        [{'type':'function','name':'benchmark_echo','description':'Return a fixed transport-test acknowledgement.',
          'inputSchema':{'type':'object','properties':{'text':{'type':'string'}},'required':['text'],'additionalProperties':False}}],
        echo,timeout=90,tool_cap=2,token_cap=20000)
    result['observed_echo_calls']=len(calls);write_json(target/'SMOKE_RESULT.json',result)
    print(json.dumps({k:v for k,v in result.items() if k not in ['thread_id','turn_id','exposed_tool_names']},indent=2))
    raise SystemExit(0 if result['state']=='COMPLETED' and len(calls)==1 else 1)
