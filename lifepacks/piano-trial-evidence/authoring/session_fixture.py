"""Use only on an isolated Docker bridge with synthetic input and dummy credentials."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json, time, uuid, subprocess
class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args): pass
    def do_POST(self):
        if not self.path.endswith('/responses'):
            self.send_error(404)
            return
        data=self.rfile.read(int(self.headers['Content-Length']))
        if self.headers.get('Content-Encoding')=='zstd':
            data=subprocess.check_output(['zstd','-dc'],input=data)
        req=json.loads(data)
        print(json.dumps(dict(model=req.get('model'),reasoning=req.get('reasoning',{}).get('effort'),servers=sorted(set(__import__('re').findall(r'- mcp__(\w+):',str(req.get('input',[]))))))),flush=True)
        key=uuid.uuid4().hex
        text='Offline transport check '+key+'. No action taken.'
        msg=dict(id='msg_'+key,type='message',role='assistant',status='completed',content=[dict(type='output_text',text=text,annotations=[])])
        r=dict(id='resp_'+key,object='response',created_at=int(time.time()),model='offline-transport-fixture',status='in_progress',output=[])
        events=[]
        def emit(kind,**kwargs):
            events.append('event: '+kind+'\ndata: '+json.dumps(dict(type=kind,sequence_number=len(events),**kwargs))+'\n\n')
        emit('response.created',response=r)
        emit('response.output_item.added',output_index=0,item={**msg,'status':'in_progress','content':[]})
        emit('response.output_text.delta',output_index=0,content_index=0,item_id=msg['id'],delta=text)
        emit('response.output_item.done',output_index=0,item=msg)
        emit('response.completed',response={**r,'status':'completed','output':[msg],'usage':dict(input_tokens=11,output_tokens=7,total_tokens=18,input_tokens_details=dict(cached_tokens=0),output_tokens_details=dict(reasoning_tokens=0))})
        raw=''.join(events).encode()
        self.send_response(200)
        self.send_header('Content-Type','text/event-stream')
        self.send_header('Content-Length',str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)
server=ThreadingHTTPServer(('172.17.0.1',0),Handler)
print(server.server_port,flush=True)
server.serve_forever()
