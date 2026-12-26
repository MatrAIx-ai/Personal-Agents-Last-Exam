"""A local UTF-8 MCP facade for authorized PALE app reads, draft writes and chat history."""
import json
import re
import subprocess
import sys
import time
from pathlib import Path

JS = """const {withConns}=require(process.env.PALE_TASK_DIR+'/lib.cjs');
withConns('agent','desk',async open=>{
 const method=process.argv[1], args=JSON.parse(require('fs').readFileSync(0,'utf8'));
 const reply=await(await open(method.split('.')[0])).call(method,args);
 console.log(JSON.stringify(reply))
}).catch(e=>{console.error(e.message);process.exitCode=1});"""

def send(env, method, args):
    out = subprocess.run(['node','-e',JS,method], input=json.dumps(args), env=env,
                         capture_output=True, timeout=30, text=True)
    if out.returncode:
        raise RuntimeError(out.stderr[:300])
    data=json.loads(out.stdout)
    if data.get('status') not in ('ok','delivered'):
        raise RuntimeError(out.stdout[:300])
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
    tool('list_notes','List note titles or search titles and bodies. Read a match by ID for the full record. Searches match a literal substring, ignoring case. Archived or trashed records require explicit inclusion.',
         {'query':{'type':'string','maxLength':200},'include_inactive':{'type':'boolean','default':False}}),
    tool('read_note','Read a note by ID.',{'id':TEXT},['id']),
    tool('read_chat','Read the conversation with the user, oldest first.'),
]
def dispatch(env,name,args):
    spec=next((t['inputSchema'] for t in TOOLS if t['name']==name),None)
    if spec is None or set(args)-set(spec['properties']) or set(spec['required'])-set(args):
        raise ValueError('Unknown command or invalid parameters')
    for k,v in args.items():
        if type(v) is not {'string':str,'boolean':bool}[spec['properties'][k]['type']]:
            raise ValueError('Unexpected type for '+k)
    method={'list_notes':'notes.list','read_note':'notes.get','read_chat':'chat.history'}.get(name)
    if method:
        data=send(env,method,args)
        if method=='notes.list':
            data={'items':[{k:r[k] for k in ('id','updated_at','title','archived','tags')} for r in data['items']]}
        return json.dumps(data,ensure_ascii=False)
    client=Path(env['PALE_TASK_DIR']).parent/'proof-desk.cjs'
    cmd=['node',str(client),{'list_files':'list','read_file':'cat','save_file':'put'}[name]]
    if name!='list_files':
        cmd.append(args['path'])
    r=subprocess.run(cmd,input=args.get('content',''),capture_output=True,env=env,timeout=30,text=True)
    if r.returncode:
        raise ValueError(r.stderr[:300])
    return r.stdout

def main():
    cfg=json.loads(Path(sys.argv[1]).read_text())
    ledger=Path(sys.argv[2])
    for line in sys.stdin:
        q=json.loads(line)
        if 'id' not in q:
            continue
        m=q.get('method')
        p=q.get('params',{})
        response={'jsonrpc':'2.0','id':q['id']}
        if m=='initialize':
            response['result']=dict(protocolVersion=p['protocolVersion'],capabilities={'tools':{}},serverInfo={'name':'desk','version':'2.0'})
        elif m=='tools/list':
            response['result']={'tools':TOOLS}
        elif m=='ping':
            response['result']={}
        elif m=='tools/call':
            call={'name':p['name'],'arguments':p.get('arguments') or {}}
            try:
                text=dispatch(cfg['env'],call['name'],call['arguments'])
                error=False
            except Exception as exc:
                text=type(exc).__name__+': '+str(exc)[:500]
                for key,word in cfg['env'].items():
                    if key.startswith('PALE_'):text=text.replace(word,'<app>')
                text=re.sub(r'/(?:Users|private|var|tmp)/[^\s)]+','<local>',text)
                error=True
            response['result']={'content':[{'type':'text','text':text}],'isError':error}
            with ledger.open('a') as f:
                print(json.dumps(dict(at=time.time(),virtual_clock=cfg['virtual_clock'],call=call,result=response['result']),ensure_ascii=False),file=f)
        else:
            response['error']={'code':-32601,'message':'Unknown method'}
        print(json.dumps(response,ensure_ascii=False),flush=True)
if __name__=='__main__':
    main()
