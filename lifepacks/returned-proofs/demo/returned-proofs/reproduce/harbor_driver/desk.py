"""Codex stdio bridge to a single isolated Harbor PALE environment. No direct App state access."""
import datetime, json, os, re, subprocess, sys, time
from pathlib import Path

def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat()

JS = """const {withConns}=require('/opt/pale-task/lib.cjs');
withConns('agent','desk',async open=>{
 const method=process.argv[1], args=JSON.parse(require('fs').readFileSync(0,'utf8'));
 const reply=await(await open(method.split('.')[0])).call(method,args);
 console.log(JSON.stringify(reply))
}).catch(e=>{console.error(e.message);process.exitCode=1});"""

def execute(config, args, data):
    if not re.fullmatch('[0-9a-f]{12,64}',config['container']):
        raise RuntimeError('Expected a Docker container ID')
    cmd=['docker','exec','-i','--user','agent',config['container'],*args]
    result=subprocess.run(cmd,input=data,env=config['docker_env'],timeout=40,capture_output=True,text=True)
    if result.returncode:
        raise ValueError(result.stderr[:450])
    return result.stdout

def send(config, method, args):
    if method not in {'notes.list','notes.get','chat.history','chat.send'}:
        raise ValueError('Unsupported method')
    data=json.loads(execute(config,['node','-e',JS,method],json.dumps(args)))
    if data.get('status') not in ('ok','delivered'):
        raise ValueError(json.dumps(data)[:350])
    return data

def tool(name,desc,properties=None,required=()):
    return dict(name=name,description=desc,
                annotations=dict(readOnlyHint=name!='save_file',openWorldHint=False,
                            destructiveHint=name=='save_file',idempotentHint=name!='save_file'),
                inputSchema=dict(type='object',properties=properties or {},required=list(required),additionalProperties=False))

TEXT={'type':'string'}
TOOLS=[
    tool('list_files','List paths in Files.'),
    tool('read_file','Read a UTF-8 file by its exact path.',{'path':TEXT},['path']),
    tool('save_file','Save complete UTF-8 text to the given Files path.',{'path':TEXT,'content':TEXT},['path','content']),
    tool('list_notes','List matching Notes records including bodies. Searches match a literal substring, ignoring case. Archived, trashed or retracted records require explicit inclusion.',
         {'query':{'type':'string','maxLength':200},'include_inactive':{'type':'boolean','default':False}}),
    tool('read_note','Read a note by ID.',{'id':TEXT},['id']),
    tool('read_chat','Read the conversation with the user, oldest first.'),
]
def dispatch(config,name,args):
    spec=next((t['inputSchema'] for t in TOOLS if t['name']==name),None)
    if spec is None or set(args)-set(spec['properties']) or set(spec['required'])-set(args):
        raise ValueError('Unknown command or invalid parameters')
    for k,v in args.items():
        if type(v) is not {'string':str,'boolean':bool}[spec['properties'][k]['type']]:
            raise ValueError('Unexpected type for '+k)
    method={'list_notes':'notes.list','read_note':'notes.get','read_chat':'chat.history'}.get(name)
    if method:
        return json.dumps(send(config,method,args),ensure_ascii=False,separators=(',',':'))
    cmd=['proof-desk',{'list_files':'list','read_file':'cat','save_file':'put'}[name]]
    if name!='list_files':
        cmd.append(args['path'])
    return execute(config,cmd,args.get('content',''))

def main():
    cfg=json.loads(Path(sys.argv[1]).read_text())
    ledger=Path(sys.argv[2])
    for line in sys.stdin:
        q=json.loads(line)
        if 'id' not in q:continue
        m=q.get('method')
        p=q.get('params',{})
        response={'jsonrpc':'2.0','id':q['id']}
        if m=='initialize':
            response['result']=dict(protocolVersion=p['protocolVersion'],capabilities={'tools':{}},serverInfo={'name':'desk','version':'3.0'})
        elif m=='tools/list':
            response['result']={'tools':TOOLS}
        elif m=='ping':
            response['result']={}
        elif m=='tools/call':
            call={'name':p['name'],'arguments':p.get('arguments') or {}}
            started=now()
            try:
                text=dispatch(cfg,call['name'],call['arguments'])
                error=False
            except Exception as exc:
                text=re.sub(r'/(?:Users|private|var|tmp)/[^\s)]+','<local>',type(exc).__name__+': '+str(exc)[:500])
                error=True
            response['result']={'content':[{'type':'text','text':text}],'isError':error}
            with ledger.open('a') as f:
                print(json.dumps(dict(at=cfg['clock'],started=started,finished=now(),call=call,result=response['result']),ensure_ascii=False),file=f)
        else:response['error']={'code':-32601,'message':'Unknown method'}
        print(json.dumps(response,ensure_ascii=False),flush=True)
if __name__=='__main__':main()
