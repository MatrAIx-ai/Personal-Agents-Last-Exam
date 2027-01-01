"""Provide JPEG previews through MCP. Never put a binary body in model text."""
import json
from pale_runner import bridge

native_handle=bridge.handle

def handle(path,message):
    reply=native_handle(path,message)
    if message.get('method')!='tools/call' or reply.get('isError'):
        return reply
    record=json.loads(reply['content'][0]['text'])
    preview=record.pop('preview_jpeg',None)
    file=record.get('file',{})
    data=file.pop('base64',None)
    if file.get('mime_type')=='image/jpeg':
        preview=data
    content=[dict(type='text',text=json.dumps(record,ensure_ascii=False))]
    if preview:
        content.append(dict(type='image',mimeType='image/jpeg',data=preview))
    return dict(reply,content=content)

if __name__=='__main__':
    bridge.handle=handle
    raise SystemExit(bridge.main())
