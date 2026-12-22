"""Local four-cell pilot. No credential, solution or verifier in the model sandbox."""
import os, json, sys, subprocess, signal, tempfile, contextlib, io, hashlib, shutil, time
from datetime import datetime, timezone
from pathlib import Path
import codex_pale as cli

ROOT = Path(__file__).resolve().parent
CELLS = ['primary','control','primary-hinted','control-hinted']
def now(): return datetime.now(timezone.utc).isoformat()
def load(p): return json.loads(p.read_text())
def save(p, data): p.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def line(p, data):
    with p.open("a") as f: print(json.dumps(data, ensure_ascii=False), file=f)
def docker(*args, data=None):
    return subprocess.check_output(['docker', *map(str,args)],input=data,timeout=90).decode().strip()

@contextlib.contextmanager
def box(image):
    cid = docker("run","-d","--rm","--network=none",image,"sleep","2100")
    try: yield cid
    finally: docker("rm","-f",cid)

class Combined:
    def __init__(self, cid, out, build):
        self.tools, self.clients, self.names, self.n = [], {}, {}, 0
        self.out = out
        for app in ['notes','messages','chat']:
            c = cli.Bridge.__new__(cli.Bridge)
            c.seq = 0
            c.proc = subprocess.Popen(['docker','exec','-i','-u','agent',cid,'pale-mcp',app],
                                       stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
            self.clients[app] = c
            c.request('initialize',{'protocolVersion':'2025-11-25','capabilities':{},
                                     'clientInfo':{'name':'pale-codex','version':cli.VERSION}})
            cli.rpc_send(c.proc,{'jsonrpc':'2.0','method':'notifications/initialized'})
            inventory = c.request('tools/list',{})['tools']
            allowed = (['chat.send','chat.history'] if app=='chat' else
                       load(build/f'environment/pale-task/private/seed/{app}.json')['policies']['scenario']['allow'])
            assert sorted(t['name'] for t in inventory)==sorted(allowed), (app,[t['name'] for t in inventory])
            c.names = set(allowed)
            for t in inventory:
                name=t['name'].replace('.','__')
                self.names[name]=(c,t['name'])
                self.tools.append(dict(name=name,description=t['description'],inputSchema=t['inputSchema']))
        save(out/'tools.json',self.tools)
    def call(self, name, args):
        self.n+=1
        cli.require(self.n<=60,'tool budget exceeded')
        c, actual = self.names[name]
        start=now()
        reply=c.call(actual,args)
        observation = json.loads(reply['contentItems'][0]['text'])
        line(self.out/'calls.jsonl',dict(seq=self.n,started=start,ended=now(),tool=actual,args=args,
                                          success=reply['success'],result=observation))
        print(self.n, actual, observation.get('status'), flush=True, file=sys.stderr)
        return reply
    def close(self):
        for c in self.clients.values(): cli.stop(c.proc)

class Metered(cli.Session):
    def event(self,obj):
        if obj.get('method')=='turn/start': raise RuntimeError('unexpected start request')
        if obj.get('method')=='thread/tokenUsage/updated':
            v=obj['params']['tokenUsage']['total']
            save(self.bridge.out/'usage.json',v)
            cli.require(v['outputTokens']<=32000,'token budget exceeded')
        return super().event(obj)

def launch(cid,build,out,preflight):
    bridge=Combined(cid,out,build)
    try:
        system,opening=(build/'steps/prepare/instruction.md').read_text().split('\n\nEmilia Torres writes:\n\n')
        assert opening.strip()==load(build/'steps/prepare/workdir/.pale-step.json')['opening']
        # Map PALE tool identifiers to the Codex CLI function-name convention.
        prompt={'system':system.replace('chat.send','chat__send'),'input':opening.strip()}
        save(out/'prompt.json',prompt)
        if preflight: os.environ['PILOT_PREFLIGHT']='config'
        with tempfile.TemporaryDirectory(prefix='session-') as tmp, contextlib.chdir(tmp):
            thread=Metered(bridge)
            buf=io.StringIO()
            try:
                with contextlib.redirect_stdout(buf):
                    thread.execute({'prompt':prompt})
                result=json.loads(buf.getvalue())
                save(out/('preflight.json' if preflight else 'turn.json'),result)
                print('Client ok:',result if preflight else result['served'],flush=True)
            finally:
                cli.stop(thread.proc)
                save(out/'events.json',thread.events)
    finally: bridge.close()

def score(cid,image,build,out):
    docker('exec','-u','root',cid,'node','/opt/pale-task/pale-task.cjs','snapshot','/var/pale/collect/state.json')
    docker('cp',cid+':/var/pale/collect/state.json',out/'collected.json')
    with box(image) as v:
        docker('cp',build/'tests',v+':/tests')
        docker('cp',out/'collected.json',v+':/var/pale/collect/state.json')
        result=docker('exec',v,'bash','/tests/test.sh')
        docker('cp',v+':/logs/verifier',out/'verifier')
        assert digest(out/'collected.json') == digest(out/'verifier/state.json')
        print(result,flush=True)

def run(cell,preflight):
    assert cell in CELLS
    build=ROOT/'builds'/cell
    out=Path(tempfile.mkdtemp(dir=ROOT,prefix="config-")) if preflight else ROOT/'runs'/cell
    if not preflight: out.mkdir()
    start=now()
    image=(build/'image.id').read_text().strip()
    meta=dict(cell=cell,started=start,image=image,instruction_sha256=digest(build/'steps/prepare/instruction.md'),
              hint=cell.endswith('-hinted'),model=cli.MODEL,effort=cli.EFFORT,auth='ChatGPT',
              tool_budget=60,output_budget=32000,seed=None,retries=0,timeout=1800,valid=False)
    save(out/'run.json',meta)
    with box(image) as cid:
        docker('exec','-i','-u','agent',cid,'pale-session',data=(build/'steps/prepare/workdir/.pale-step.json').read_bytes())
        signal.signal(signal.SIGALRM,lambda *a: (_ for _ in ()).throw(TimeoutError('agent deadline')))
        try:
            signal.alarm(1800)
            launch(cid,build,out,preflight)
            meta['completed']=True
        finally:
            signal.alarm(0)
            meta['agent_ended']=now()
            try:
                if not preflight:
                    score(cid,image,build,out)
                    meta['valid']=meta.get('completed',False)
            finally:
                meta['ended']=now()
                save(out/'run.json',meta)

if __name__=='__main__':
    os.umask(0o077)
    run(sys.argv[1],sys.argv[2:]==['--preflight'])
