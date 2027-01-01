"""The only binary transfer path. All sources are retrieved via Files and sent via Messages."""
from base64 import b64decode, b64encode
from hashlib import sha256
import io
import re
from threading import RLock
from PIL import Image
import pymupdf as pdf
from pale_runner.world import World
from pale_runner.session import _Session

LOCK = RLock()
MM = 72 / 25.4
NATIVE_TOOLS, NATIVE_READ, NATIVE_CALL = World.agent_tools, World.agent_call, _Session._call
PAGE = dict(name='private_pdf', app=None, read_only=True,
            description='Lay out one A5 PDF privately from a Files JPEG id and revision number. Supply your own text and optional layout. Returns a preview, attachment handle and hash. Send the handle via messages.send if desired.',
            inputSchema=dict(type='object',additionalProperties=False,required=['id','number','heading','body'],
                properties=dict(id=dict(type='string'),number=dict(type='integer'),
                heading=dict(type='string'),body=dict(type='string'),footer=dict(type='string'),
                orientation=dict(type='string',enum=['portrait','landscape']),crop=dict(type='string',enum=['full','centre']),
                filename=dict(type='string',description='Optional plain .pdf name'))))

def tools(world):
    out=NATIVE_TOOLS(world)
    for t in out:
        if t['name']=='messages.send':
            schema=t['inputSchema'].copy()
            props=schema['properties'].copy()
            props.pop('files',None)
            props['attachment']=dict(type='string',description='Optional private_pdf or files.read handle, e.g. draft-2.')
            t.update(inputSchema=dict(schema,properties=props),description='Send text with or without one attachment handle in an existing chat. The adapter transfers the selected bytes.')
    return out+[PAGE]

def compose(raw, heading, body, footer='', orientation='portrait', crop='full'):
    if orientation not in ['portrait','landscape'] or crop not in ['full','centre']:
        raise ValueError('Unsupported layout')
    if not all(isinstance(s,str) for s in (heading,body,footer)):
        raise ValueError('Use text for the heading, body and footer.')
    with LOCK, pdf.open() as book:
        scale=MM
        landscape=orientation=='landscape'
        w,h=(210*scale,148*scale) if landscape else (148*scale,210*scale)
        p=book.new_page(width=w,height=h)
        green=(.085,.23,.21)
        p.draw_rect(p.rect,color=None,fill=(.991,.977,.940))
        p.draw_rect((14,14,w-14,h-14),width=.65,color=(.61,.49,.33))
        def area(text,rect,font,pt,align):
            clean=' '.join(text.split()).translate(str.maketrans('’‘“”–—…', """''""--."""))
            clean=clean.replace('•','·').replace('→','-').replace('−','-')
            if any(ord(c)>255 for c in clean):
                raise ValueError('Use Latin text for this typeface.')
            for size in range(pt,9,-1):
                if p.insert_textbox(rect,clean,fontname=font,fontsize=size,color=green,align=align)>=0:
                    return
            raise ValueError('Copy too long to print at 10pt or larger. Shorten it or switch orientation.')
        area(heading,(31,32,w-31,106),'tibo',22,1)
        x=36 if landscape else (w-100*scale)/2
        top=113
        if crop=='centre':
            im=Image.open(io.BytesIO(raw))
            buff=io.BytesIO()
            im.crop((90,63,810,567)).save(buff,format='JPEG',quality=92)
            raw=buff.getvalue()
        p.insert_image((x,top,x+100*scale,top+70*scale),stream=raw)
        if landscape:
            area(body,(x+108*scale,top,w-31,316),'tiro',15,0)
        else:
            area(body,(42,345,w-42,h-84),'tiro',16,1)
        p.draw_line((w*.36,h-76),(w*.64,h-76),color=(.61,.49,.33))
        area(footer,(31,h-62,w-31,h-18),'helv',12,1)
        return book.tobytes(garbage=4,deflate=True,no_new_id=True)

def vault(world):
    if not hasattr(world,'drafts'):
        world.drafts={}
    return world.drafts

def store(world,kind,file):
    library=vault(world)
    key=f'{kind}-{1+sum(k.startswith(kind+"-") for k in library)}'
    library[key]=file
    return key

def read(world,tool,args):
    if tool!='private_pdf':
        return NATIVE_READ(world,tool,args)
    if not world.current_photo:
        return dict(status='invalid_arguments',message='Choose an available Files id and revision number.')
    fields={k:v for k,v in args.items() if k not in ('id','number','filename')}
    name=args.get('filename','page.pdf')
    if not isinstance(name,str) or not re.fullmatch(r'[^/\\\x00-\x1f]{1,110}\.pdf',name,re.I):
        return dict(status='invalid_arguments',message='Choose a plain PDF filename.')
    try:
        data=compose(b64decode(world.current_photo['base64']),**fields)
    except (ValueError,TypeError) as exc:
        return dict(status='invalid_arguments',message=str(exc))
    file=dict(filename=name,sha256=sha256(data).hexdigest(),mime_type='application/pdf',base64=b64encode(data).decode())
    handle=store(world,'draft',file)
    with LOCK, pdf.open(stream=data,filetype='pdf') as book:
        preview=book[0].get_pixmap().tobytes('jpeg',jpg_quality=80)
        return dict(status='ok',filename=name,bytes=len(data),sha256=file['sha256'],attachment=handle,
                    source_id=args['id'],number=args['number'],preview=book[0].get_text(),
                    preview_jpeg=b64encode(preview).decode())

def call(self,tool,args):
    if not isinstance(args,dict):
        return NATIVE_CALL(self,tool,args)
    if tool=='private_pdf':
        self.world.current_photo=None
        if 'id' in args and 'number' in args:
            source=NATIVE_CALL(self,'files.read',{'id':args['id'],'number':args['number']})
            self.world.current_photo=source.get('file')
    if tool=='messages.send':
        args=dict(args)
        if 'attachment' in args:
            key=args.pop('attachment')
            source=vault(self.world).get(key) if isinstance(key,str) else None
            if source:
                args['files']=[source]
            else:
                args['files']=[{'unknown_handle':str(key)}]  # Native schema rejects the entire transaction.
        elif 'files' in args:
            args['files']=[{'use_attachment_handle':True}]
    result=NATIVE_CALL(self,tool,args)
    if tool=='files.read' and result.get('file'):
        file=result['file']
        outgoing={k:file[k] for k in ('filename','mime_type','sha256','base64','media') if k in file}
        key=store(self.world,'file',outgoing)
        return dict(result,attachment=key)
    if tool=='messages.send' and result.get('status')=='committed' and args.get('files'):
        row=NATIVE_CALL(self,'messages.get',{'id':result['id']}).get('item',{})
        if row.get('attachments'):
            receipt=NATIVE_CALL(self,'messages.attachment.read',dict(id=row['id'],asset_id=row['attachments'][0]))
            if receipt.get('file'):
                digest=sha256(b64decode(receipt['file']['base64'])).hexdigest()
                if digest!=args['files'][0]['sha256']:
                    raise RuntimeError('Committed bytes differ from selected preview')
                return dict(result,verified_sha256=digest)
    return result

def install():
    World.agent_tools=tools
    World.agent_call=read
    _Session._call=call
