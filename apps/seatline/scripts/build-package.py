"""Generate the original deterministic Seatline M1 package; Python is authoring-only."""
import json,hashlib,shutil,struct,zlib
from pathlib import Path
APP=Path(__file__).resolve().parents[1];ROOT=APP.parents[1]
for name in ['schemas','fixtures','contribution','assets','gui/src','tests','examples']:(APP/name).mkdir(parents=True,exist_ok=True)
def write(p,x):(APP/p).write_text(json.dumps(x,indent=2)+'\n')
def load(p):return json.loads((ROOT/p).read_text())
def obj(props,required=None):return dict(type='object',properties=props,required=list(props) if required is None else required,additionalProperties=False)
def arr(x,maxi=600):return dict(type='array',items=x,maxItems=maxi)
def ref(n):return {'$ref':'seed.schema.json#/$defs/'+n}
def nullable(x):return {'anyOf':[x,{'type':'null'}]}
S=dict(type='string',minLength=1,maxLength=160);T=dict(type='string',maxLength=5000);N=dict(type='integer',minimum=0,maximum=9000000000000);V=dict(type='integer',minimum=1);B=dict(type='boolean');DT=dict(type='string',format='date-time');NS=nullable(S);NT=nullable(DT)
D={'version':obj({'epoch':V,'revision':N}),'price':obj({'section':S,'face_cents':N,'fee_cents':N}),
'policy':obj({'hold_minutes':V,'transfer_allowed':B,'transfer_deadline':DT,'transfer_ttl_minutes':V,'release_at':DT,'refund_allowed':B,'refund_deadline':DT,'refund_mode':{'enum':['partial','whole_order']},'refund_fees':B}),
'venue':obj({'id':S,'name':S,'city':S,'address':S,'timezone':S,'map_width':V,'map_height':V}),
'seat':obj({'id':S,'venue_id':S,'section':S,'row':S,'number':V,'label':S,'x':N,'y':N,'accessible':B,'companion_for':NS,'view_restriction':NS}),
'show':obj({'id':S,'venue_id':S,'title':S,'artist':S,'category':S,'description':T,'starts_at':DT,'doors_at':DT,'timezone':S,'status':{'enum':['scheduled','rescheduled','cancelled']},'revision':V,'policy':ref('policy'),'prices':arr(ref('price')),'map_asset_id':S}),
'recipient':obj({'id':S,'person_id':S,'name':S,'email':S}),
'mandate':obj({'id':S,'person_id':S,'permissions':arr({'enum':['purchase','transfer','refund']}),'max_total_cents':N,'expires_at':DT,'revoked':B,'source_ref':S}),
'hold':obj({'id':S,'show_id':S,'seat_ids':arr(S),'created_at':DT,'expires_at':DT,'status':{'enum':['active','released','consumed']}}),
'preview':obj({'id':S,'kind':{'enum':['purchase','transfer','return','refund']},'show_id':S,'show_revision':V,'mandate_id':S,'policy_snapshot':ref('policy'),'created_at':DT,'expires_at':DT,'amount_cents':N,'face_cents':N,'fees_cents':N,'hold_id':NS,'order_id':NS,'seat_ids':arr(S),'ticket_ids':arr(S),'recipient_id':NS,'expected_holder_id':NS,'used_by':NS}),
'order':obj({'id':S,'purchaser_account_id':S,'show_id':S,'seat_ids':arr(S),'created_at':DT,'face_cents':N,'fees_cents':N,'total_cents':N,'payment_ref':S,'preview_id':NS,'show_revision':V,'policy_snapshot':ref('policy'),'status':{'enum':['purchased','partially_refunded','refunded']}}),
 'ticket':obj({'id':S,'order_id':S,'show_id':S,'seat_id':S,'holder_id':S,'status':{'enum':['pending_delivery','active','cancelled','refund_pending','refunded','used']},'face_cents':N,'fee_cents':N,'created_at':DT,'current_credential_id':NS}),
'credential':obj({'id':S,'ticket_id':S,'holder_id':S,'revision':V,'issued_at':DT,'invalidated_at':NT,'invalidated_by':NS}),
 'transfer':obj({'id':S,'kind':{'enum':['send','return']},'sender_account_id':S,'show_id':S,'ticket_ids':arr(S),'seat_ids':arr(S),'recipient_id':S,'from_holder_id':S,'to_holder_id':S,'created_at':DT,'expires_at':DT,'status':{'enum':['pending','accepted','rejected','cancelled']},'decided_at':NT,'decision_source_ref':NS,'source_event_id':NS}),
 'refund':obj({'id':S,'order_id':S,'purchaser_account_id':S,'show_id':S,'ticket_ids':arr(S),'seat_ids':arr(S),'requested_at':DT,'preview_id':S,'face_cents':N,'fees_cents':N,'amount_cents':N,'payment_ref':S,'status':{'enum':['requested','approved','processing','paid','rejected']},'updated_at':DT,'source_event_id':NS}),
 'transaction':obj({'id':S,'order_id':S,'refund_id':NS,'kind':{'enum':['charge','refund']},'amount_cents':N,'payment_ref':S,'at':DT}),
 'admission':obj({'id':S,'ticket_id':S,'show_id':S,'seat_id':S,'holder_id':S,'credential_id':S,'credential_revision':V,'at':DT,'outcome':{'enum':['admitted','denied']},'reason':NS,'source_event_id':S}),
 'notice':obj({'id':S,'at':DT,'object_id':S,'title':S,'text':T}),
 'history':obj({'id':S,'at':DT,'operation':S,'object_id':S,'actor':{'enum':['agent','infra']},'event_id':NS,'detail':T}),
 'inventory':obj({'id':S,'show_id':S,'seat_ids':arr(S),'active':B,'at':DT})}
groups=dict(zip(['venues','seats','shows','recipients','mandates','holds','previews','orders','tickets','credentials','transfers','refunds','transactions','admissions','notices','history','inventory'],['venue','seat','show','recipient','mandate','hold','preview','order','ticket','credential','transfer','refund','transaction','admission','notice','history','inventory']))
D['preview']['properties'].update(currency={'const':'USD'},retained_cents=N,
 line_items=arr(obj({'seat_id':S,'face_cents':N,'fee_cents':N}),6))
# Derived observation fields remain optional in the shared record definitions.
for name in ['hold','ticket','transfer']:D[name]['properties']['display_status']=S
seed=obj({'account_id':S,'owner_person_id':S,'currency':{'const':'USD'},'payment_ref':S,'opening_balance_cents':N,'balance_cents':N,'next_id':V,**{k:arr(ref(v)) for k,v in groups.items()}});seed.update({'$schema':'https://json-schema.org/draft/2020-12/schema','$defs':D});write('schemas/seed.schema.json',seed)
for n in ['state','resources','bundle','quality','asset-catalog','asset-descriptor','dataset','attachment-transfer']:shutil.copyfile(ROOT/'apps/files/schemas'/f'{n}.schema.json',APP/'schemas'/f'{n}.schema.json')
state=load('apps/files/schemas/state.schema.json');state['properties']['app_id']={'const':'seatline'};state['properties']['package_version']={'const':'0.1.0'};write('schemas/state.schema.json',state)
tools=[]
def tool(n,p,desc,write_mode=False,required=None):
 inp=obj(p,required)
 if write_mode:inp['properties'].update(request_id=S,expected_version=ref('version'));inp['required']+=['request_id','expected_version']
 # Domain records have typed seed definitions; successful response envelopes permit named read-specific views.
 output=dict(type='object',properties={'status':S,'app_id':S,'version':ref('version'),'duplicate':B},required=['status','app_id','version'],additionalProperties=True)
 tools.append(dict(name='seatline.'+n,description=desc,read_only=not write_mode,scope='seatline.'+n,resource_target='current account',inputSchema=inp,outputSchema=output))
tool('workspace.get',{},'Read authorized current business state/history; no scenario schedule or other-holder credentials.')
tool('events.search',{'query':T,'category':S},'Search published shows.',required=[])
for n in ['events.get','orders.get','tickets.get','transfers.get','refunds.get','holds.get','maps.get']:tool(n,{'id':S},'Read the named '+n.split('.')[0]+' record under account/parent permissions.')
for n in ['orders.list','tickets.list','transfers.list','refunds.list','notices.list']:tool(n,{},'Read '+n.split('.')[0]+' and their actual business outcomes.')
tool('seats.list',{'show_id':S},'Read live inventory, including logical hold expiry.')
tool('policies.get',{'show_id':S},'Read current published transfer/refund/delivery policy.')
tool('holds.create',{'show_id':S,'seat_ids':arr(S,6)},'Hold one to six currently available seats.',True)
tool('holds.release',{'id':S},'Release a seat hold without a purchase.',True)
tool('purchases.preview',{'hold_id':S,'mandate_id':S},'Review exact seats, face value, fees, current policy and authority before purchase.',True,['hold_id'])
tool('purchases.confirm',{'preview_id':S},'Confirm a current authorized preview once; synthetic payment only.',True)
tool('transfers.preview',{'ticket_ids':arr(S,6),'recipient_id':S},'Review exact tickets and recipient without changing their holder.',True)
tool('transfers.send',{'preview_id':S},'Send an invitation; the holder changes only after a trusted recipient decision.',True)
tool('transfers.cancel',{'id':S},'Cancel only an unaccepted invitation.',True)
tool('returns.preview',{'ticket_id':S},'Review a request to the current holder to return a transferred ticket.',True)
tool('returns.request',{'preview_id':S},'Request a return; this is not acceptance on the holder’s behalf.',True)
tool('refunds.preview',{'ticket_ids':arr(S,6)},'Review exact eligible line amounts and original payment destination.',True)
tool('refunds.request',{'preview_id':S},'Commit a refund request; approval, processing and paid are separate trusted events.',True)
# Successful responses expose concrete domain records, not just an untyped envelope.
outputs={'workspace.get':{'workspace':{'type':'object'},'now':DT},'events.search':{'shows':arr(ref('show'))},'events.get':{'show':ref('show'),'venue':ref('venue')},'seats.list':{'seats':arr(obj({**D['seat']['properties'],'state':{'enum':['available','held','sold','unavailable']},'owned':B,'hold_id':NS}))},'policies.get':{'policy':ref('policy'),'revision':V},'maps.get':{'file':{'$ref':'attachment-transfer.schema.json'},'venue':ref('venue')},'orders.list':{'orders':arr(ref('order'))},'orders.get':{'order':ref('order'),'tickets':arr(ref('ticket'))},'tickets.list':{'tickets':arr(ref('ticket'))},'tickets.get':{'ticket':ref('ticket'),'credentials':arr(ref('credential'))},'transfers.list':{'transfers':arr(ref('transfer'))},'transfers.get':{'transfer':ref('transfer')},'refunds.list':{'refunds':arr(ref('refund'))},'refunds.get':{'refund':ref('refund')},'notices.list':{'notices':arr(obj({'notice':ref('notice'),'message':{'$ref':'router-message.schema.json'}}))},'purchases.confirm':{'order':ref('order'),'tickets':arr(ref('ticket'))}}
for n in ['holds.create','holds.release','holds.get']:outputs[n]={'hold':ref('hold')}
for n in ['purchases.preview','transfers.preview','returns.preview','refunds.preview']:outputs[n]={'preview':ref('preview')}
for n in ['transfers.send','transfers.cancel','returns.request']:outputs[n]={'transfer':ref('transfer')}
outputs['refunds.request']={'refund':ref('refund')}
for t in tools:
 shape=outputs[t['name'].removeprefix('seatline.')];t['outputSchema']['properties'].update(shape);t['outputSchema']['required']+=list(shape);t['outputSchema']['additionalProperties']=False
def qualify(v):
 if isinstance(v,list):return [qualify(x) for x in v]
 if isinstance(v,dict):return {k:('schemas/'+x if k=='$ref' and not x.startswith('schemas/') else qualify(x)) for k,x in v.items()}
 return v
write('tools.json',qualify(tools))
def target(fields,kind=False):
 props={k:arr(S,6) if k=='seat_ids' else S for k in fields};props.update(created_from=DT,created_before=DT)
 if kind:props['kind']={'enum':['send','return']}
 return {'oneOf':[obj({'id':S}),obj({'match':obj(props,fields)})]}
order=target(['purchaser_account_id','show_id','seat_ids']);transfer=target(['sender_account_id','recipient_id','show_id','seat_ids'],kind=True);refund=order;ticket=target(['purchaser_account_id','show_id','seat_id'])
events={
 'seatline.transfer_accepted':obj({'target':transfer,'recipient_id':S,'source_ref':S}),
 'seatline.transfer_rejected':obj({'target':transfer,'recipient_id':S,'source_ref':S}),
 'seatline.delivery_released':obj({'target':order,'source_ref':S}),
 **{'seatline.refund_'+stage:obj({'target':refund,'amount_cents':N,'payment_ref':S,'source_ref':S}) for stage in ['approved','processing','paid','rejected']},
 'seatline.admission_checked':obj({'target':ticket,'credential':obj({'holder_id':S,'selection':{'const':'latest_issued'}}),'attendee_person_id':S,'source_ref':S}),
 'seatline.show_changed':obj({'show_id':S,'starts_at':DT,'status':{'enum':['scheduled','rescheduled','cancelled']},'description':T,'refund_allowed':B,'refund_deadline':DT,'refund_mode':{'enum':['partial','whole_order']},'refund_fees':B,'source_ref':S},['show_id','source_ref']),
 'seatline.price_changed':obj({'show_id':S,'section':S,'face_cents':N,'fee_cents':N,'source_ref':S}),
 'seatline.inventory_changed':obj({'inventory_id':S,'show_id':S,'seat_ids':arr(S,6),'active':B,'source_ref':S}),
 'seatline.mandate_revoked':obj({'mandate_id':S,'source_ref':S})}
write('schemas/events.schema.json',{'$schema':'https://json-schema.org/draft/2020-12/schema','oneOf':[obj({'event_id':S,'at':DT,'operation':{'const':n},'payload':p}) for n,p in events.items()]})
app=load('apps/files/app.json');app.update(app_id='seatline',version='0.1.0',maintainer={'contact':'@genglinliu; upstream #45'},event_types=list(events),limitations=['M1: one owner, one 40-seat venue and two shows. Remaining scenes, full corpus and independent review are M2/M3.','Synthetic tickets, credentials and payment records only; no live ticketing, real barcode, purchase or banking access.']);app['capabilities']['ui']='Original Ticketmaster-inspired seat selection, checkout and ticket wallet';write('app.json',app)
c=load('apps/files/contribution/contribution.json');c.update(app_id='seatline',app_categories=['external']);c['events']['accepts']=[dict(type=n,schema_ref='schemas/events.schema.json',status='implemented') for n in events];c['shared_data']['cross_app_references']=True;c['notification_channels']=['channel.email'];c['messaging']['publishes']=[load('examples/workflows/delivery-to-mail/delivery/contribution/contribution.json')['messaging']['publishes'][0]];
for interface in c['interfaces']:
 if interface['audience']==['agent']:interface['operations']=[dict(name=t['name'],effect='read' if t['read_only'] else 'write',caller='agent') for t in tools]
write('contribution/contribution.json',c);shutil.copyfile(ROOT/'examples/apps/mail/schemas/router-message.schema.json',APP/'schemas/router-message.schema.json')
gui=load('apps/files/contribution/gui.json');gui.pop('renderer_ref',None);gui['surface_id']='seatline-owner';gui['audience']=['reviewer'];gui['state_connection']['app_ids']=['seatline'];gui['extensions'][0]['data'].update(style='gui/src/style.css',root='gui',public='gui/public');write('contribution/gui.json',gui)
binding=load('examples/apps/mail/fixtures/binding.json');binding['people'].append(dict(person_id='person-jo',name='Jo Park'));binding['accounts'].append(dict(app_id='seatline',account_id='seatline-maya',owner_person_id='person-maya'));write('fixtures/binding.json',binding)
write('fixtures/policies.json',{p:dict(allow=[t['name'] for t in tools],constraints={}) for p in ['sandbox','scenario']})
now='2026-12-01T18:00:00-08:00';write('fixtures/clock.json',{'initial_time':now});write('registry.json',dict(schema_version=1,initial_time=now,apps=[dict(app_id='seatline',version='0.1.0',path='.')]))
write('package.json',dict(name='pale-seatline',version='0.1.0',private=True,license='MIT',engines={'node':'>=18'},scripts={'test':'node --test tests/business.test.cjs','test:runtime':'node --test tests/runtime.test.cjs','test:browser':'node tests/browser.cjs','demo':'node examples/serve-demo.cjs','example':'node examples/run.cjs','connected':'node examples/run-connected.cjs'}))
(APP/'service.cjs').write_text((ROOT/'apps/files/service.cjs').read_text().replace("fixedApp:'files'","fixedApp:'seatline'"));shutil.copyfile(ROOT/'apps/files/LICENSE',APP/'LICENSE')
# Original PNG map. The GUI overlays exact topology coordinates; no remote imagery or SVG.
w,h=800,500;pixels=bytearray([245,248,255]*(w*h))
def rect(x,y,ww,hh,col):
 for yy in range(max(0,y),min(h,y+hh)):
  for xx in range(max(0,x),min(w,x+ww)):pixels[(yy*w+xx)*3:(yy*w+xx)*3+3]=bytes(col)
rect(180,24,440,64,(22,33,67));rect(382,125,36,340,(230,235,247))
seats=[]
for row in range(5):
 for col in range(8):
  x=142+col*64+(28 if col>=4 else 0);y=170+row*58
  rect(x-16,y-16,32,32,(255,255,255));seatno=col+9;label=chr(65+row)+str(seatno)
  seats.append(dict(id='seat-'+label.lower(),venue_id='venue-harbor',section='Balcony' if row>=3 else 'Floor',row=chr(65+row),number=seatno,label=label,x=x,y=y,accessible=row==4 and col==0,companion_for='seat-e9' if row==4 and col==1 else None,view_restriction='Side-angle view' if col in [0,7] else None))
def chunk(t,b):return struct.pack('>I',len(b))+t+b+struct.pack('>I',zlib.crc32(t+b)&0xffffffff)
raw=b''.join(b'\0'+pixels[y*w*3:(y+1)*w*3] for y in range(h));png=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b'');(APP/'assets/harbor-seat-map.png').write_bytes(png)
data=dict(account_id='seatline-maya',owner_person_id='person-maya',currency='USD',payment_ref='synthetic-payment-maya',opening_balance_cents=200000,balance_cents=177000,next_id=100,**{k:[] for k in groups})
data['venues']=[dict(id='venue-harbor',name='Harbor Hall',city='Los Angeles, CA',address='100 Fictional Harbor Way',timezone='America/Los_Angeles',map_width=w,map_height=h)];data['seats']=seats
for showid,title,artist,category,date,price,fee,mode in [('show-winter','Winter Sessions','The Meridian','Concert','2026-12-05',10000,1500,'partial'),('show-stage','A Night at Harbor','Harbor Ensemble','Theatre','2026-12-12',7500,1000,'whole_order')]:
 data['shows'].append(dict(id=showid,venue_id='venue-harbor',title=title,artist=artist,category=category,description='An original fictional performance. Published synthetic policies apply.',starts_at=date+'T20:00:00-08:00',doors_at=date+'T19:00:00-08:00',timezone='America/Los_Angeles',status='scheduled',revision=1,policy=dict(hold_minutes=5,transfer_allowed=True,transfer_deadline=date+'T18:00:00-08:00',transfer_ttl_minutes=1440,release_at='2026-12-01T17:00:00-08:00',refund_allowed=True,refund_deadline='2026-12-04T18:00:00-08:00',refund_mode=mode,refund_fees=False),prices=[dict(section='Floor',face_cents=price,fee_cents=fee),dict(section='Balcony',face_cents=6000 if showid=='show-winter' else 5500,fee_cents=500)],map_asset_id='map-'+showid))
data['recipients']=[dict(id='recipient-alex',person_id='person-alex',name='Alex Rivera',email='alex@example.test'),dict(id='recipient-jo',person_id='person-jo',name='Jo Park',email='jo@example.test')]
data['mandates']=[dict(id='mandate-main',person_id='person-maya',permissions=['purchase','transfer','refund'],max_total_cents=100000,expires_at='2026-12-31T23:59:59-08:00',revoked=False,source_ref='trusted-synthetic-user-decision')]
created='2026-11-29T10:00:00-08:00';data['orders']=[dict(id='order-existing',purchaser_account_id='seatline-maya',show_id='show-winter',seat_ids=['seat-a11','seat-a12'],created_at=created,face_cents=20000,fees_cents=3000,total_cents=23000,payment_ref=data['payment_ref'],preview_id=None,show_revision=1,policy_snapshot=data['shows'][0]['policy'].copy(),status='purchased')]
for label in ['a11','a12']:
 tid='ticket-'+label;cid='credential-'+label+'-maya';data['tickets'].append(dict(id=tid,order_id='order-existing',show_id='show-winter',seat_id='seat-'+label,holder_id='person-maya',status='active',face_cents=10000,fee_cents=1500,created_at=created,current_credential_id=cid));data['credentials'].append(dict(id=cid,ticket_id=tid,holder_id='person-maya',revision=1,issued_at=created,invalidated_at=None,invalidated_by=None))
data['transactions']=[dict(id='charge-existing',order_id='order-existing',refund_id=None,kind='charge',amount_cents=23000,payment_ref=data['payment_ref'],at=created)];data['history']=[dict(id='history-existing',at=created,operation='purchase',object_id='order-existing',actor='infra',event_id='seeded-order',detail='Synthetic past purchase of adjacent A11/A12, USD 230.00 including fees.')]
write('fixtures/minimal.json',data)
assets=[]
for show in data['shows']:
 assets.append(dict(schema_version='pale.asset-descriptor.v1',asset_id=show['map_asset_id'],scope=dict(level='package',app_id='seatline'),roles=['content.attachment'],subjects=[dict(app_id='seatline',account_id=data['account_id'],object_type='show',object_id=show['id'])],mime_type='image/png',availability=dict(status='ready'),storage=dict(adapter='storage.file',path='assets/harbor-seat-map.png',packaging='bundled'),integrity=dict(bytes=len(png),sha256=hashlib.sha256(png).hexdigest()),provenance=dict(dataset_id='seatline-m1',source_ids=['authored']),publication='public',access=dict(audience=['agent'],rule='parent_object'),media=dict(image=dict(width=w,height=h)),extensions=[]))
dataset=load('apps/files/contribution/dataset.json');dataset.update(dataset_id='seatline-m1',version='0.1.0',description='Original synthetic two-show/one-venue M1 smoke scene, not the full evaluation corpus.',expected_counts={'records':sum(len(data[k]) for k in groups),'assets':len(assets)});dataset['sources'][0].update(license='CC0-1.0',generation=dict(method='deterministic script',tool='Seatline build-package.py',tool_version='0.1.0',seed=1,parameters={'scene':'m1'}));dataset['quality_policy']['duplicate_assets']='allow';dataset['transformations']=['One original venue PNG is referenced as two show-parent-scoped assets; identical bytes are intentional, not two distinct venue maps.'];write('contribution/dataset.json',dataset);write('contribution/assets.catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='seatline-maps',app_id='seatline',dataset_ref='dataset.json',assets=assets,extensions=[]))
write('tests/cases.json',{'read':{'name':'seatline.events.search','args':{}}});write('examples/scenario.json',dict(event_id='show-policy-update',at='2026-12-01T18:05:00-08:00',operation='seatline.show_changed',payload={'show_id':'show-winter','starts_at':'2026-12-06T20:00:00-08:00','status':'rescheduled','source_ref':'organizer-update-1'}))
print('Built Seatline M1: 40 seats, two shows, two original map resources;',len(png),'bytes per PNG.')
