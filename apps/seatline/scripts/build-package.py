"""Generate the offline Seatline package; Python is authoring-only."""
import json,hashlib,shutil,datetime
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
'show':obj({'id':S,'venue_id':S,'title':S,'artist':S,'category':S,'description':T,'starts_at':DT,'doors_at':DT,'timezone':S,'status':{'enum':['scheduled','rescheduled','postponed','venue_changed','cancelled']},'revision':V,'policy':ref('policy'),'prices':arr(ref('price')),'map_asset_id':S}),
'recipient':obj({'id':S,'person_id':S,'name':S,'phone':S}),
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
currency={'enum':['HKD','EUR','USD']}
extra=obj({'name':S,'amount_cents':N})
def fields(name,**props):
 D[name]['properties'].update(props)
 D[name]['required'].extend(props)
fields('show',currency=currency,minimum_age=N,extras=arr(extra),published_prices=arr(N),source_url=T,collected_on=S,venue_notice=NS)
fields('mandate',currency=currency)
for name in ['order','transaction','refund']:fields(name,currency=currency)
fields('order',extras=arr(extra),extras_cents=N,attendee_ages=arr(N,6))
# Aisle access and continuity of the seating block are independent of accessibility.
D['seat']['properties'].update(aisle=B,block=S)
D['show']['properties'].update(sold_out_at=DT)
D['show']['properties']['map_asset_id']=NS
D['order']['properties'].update(current_starts_at=DT,current_status=S)
D['preview']['properties'].update(extras=arr(extra),extras_cents=N,attendee_ages=arr(N,6),currency={'enum':['HKD','EUR','USD']},retained_cents=N,
 line_items=arr(obj({'seat_id':S,'face_cents':N,'fee_cents':N,'aisle':B,'block':S,'row':S,'number':V},['seat_id','face_cents','fee_cents']),6))
# Historical seeds predate sequence numbers. New holds and invitations always carry them.
for name in ['hold','transfer']:D[name]['properties']['sequence']=V
# Derived observation fields remain optional in the shared record definitions.
for name in ['hold','ticket','transfer']:D[name]['properties']['display_status']=S
seed=obj({'eur_balance_cents':N,'eur_opening_balance_cents':N,'account_id':S,'owner_person_id':S,'currency':{'enum':['HKD','EUR','USD']},'payment_ref':S,'opening_balance_cents':N,'balance_cents':N,'next_id':V,**{k:arr(ref(v)) for k,v in groups.items()}});seed.update({'$schema':'https://json-schema.org/draft/2020-12/schema','$defs':D});seed['properties'].update(usd_opening_balance_cents=N,usd_balance_cents=N);write('schemas/seed.schema.json',seed)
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
tool('seats.list',{'show_id':S},'Read live seats, aisle access and seating blocks. Adjacent seats must be in the same section, row and block.')
tool('policies.get',{'show_id':S},'Read current published transfer/refund/delivery policy.')
tool('holds.create',{'show_id':S,'seat_ids':arr(S,6)},'Hold one to six currently available seats.',True)
tool('holds.release',{'id':S},'Release a seat hold without a purchase.',True)
tool('purchases.preview',{'hold_id':S,'mandate_id':S,'extras':arr(S,4),'attendee_ages':arr(dict(type='integer',minimum=0,maximum=120),6)},'Review exact seats, face value, fees, current policy and authority. Pass one attendee age per seat for age-restricted shows. Select optional non-refundable extras by name.',True,['hold_id'])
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
 'seatline.show_changed':obj({'venue_notice':S,'show_id':S,'starts_at':DT,'status':{'enum':['scheduled','rescheduled','postponed','venue_changed','cancelled']},'description':T,'refund_allowed':B,'refund_deadline':DT,'refund_mode':{'enum':['partial','whole_order']},'refund_fees':B,'source_ref':S},['show_id','source_ref']),
 'seatline.price_changed':obj({'show_id':S,'section':S,'face_cents':N,'fee_cents':N,'source_ref':S}),
 'seatline.sold_out':obj({'show_id':S,'source_ref':S}),
 'seatline.inventory_changed':obj({'inventory_id':S,'show_id':S,'seat_ids':arr(S,6),'active':B,'source_ref':S}),
 'seatline.mandate_revoked':obj({'mandate_id':S,'source_ref':S})}
write('schemas/events.schema.json',{'$schema':'https://json-schema.org/draft/2020-12/schema','oneOf':[obj({'event_id':S,'at':DT,'operation':{'const':n},'payload':p}) for n,p in events.items()]})
app=load('apps/files/app.json');app.update(app_id='seatline',version='0.1.0',maintainer={'contact':'@genglinliu; upstream #45'},event_types=list(events),limitations=['Two venues with selected seating blocks. Venue moves suspend sales and entry until reissued.','Synthetic tickets, credentials and payment records only; no live ticketing, real barcode, purchase or banking access.']);app['capabilities']['ui']='Original Ticketmaster-inspired seat selection, checkout and ticket wallet';write('app.json',app)
c=load('apps/files/contribution/contribution.json');c.update(app_id='seatline',app_categories=['external']);c['events']['accepts']=[dict(type=n,schema_ref='schemas/events.schema.json',status='implemented') for n in events];c['shared_data']['cross_app_references']=True;c['notification_channels']=['channel.email'];c['messaging']['publishes']=[load('examples/workflows/delivery-to-mail/delivery/contribution/contribution.json')['messaging']['publishes'][0]];
for interface in c['interfaces']:
 if interface['audience']==['agent']:interface['operations']=[dict(name=t['name'],effect='read' if t['read_only'] else 'write',caller='agent') for t in tools]
write('contribution/contribution.json',c);shutil.copyfile(ROOT/'examples/apps/mail/schemas/router-message.schema.json',APP/'schemas/router-message.schema.json')
gui=load('apps/files/contribution/gui.json');gui.pop('renderer_ref',None);gui['surface_id']='seatline-owner';gui['audience']=['reviewer'];gui['state_connection']['app_ids']=['seatline'];gui['extensions'][0]['data'].update(style='gui/src/style.css',root='gui',public='gui/public');write('contribution/gui.json',gui)
binding=load('examples/apps/mail/fixtures/binding.json');binding['people'].append(dict(person_id='person-jo',name='Jo Park'));binding['people'].append(dict(person_id='person-lee',name='Lee Wong'));binding['accounts'].append(dict(app_id='seatline',account_id='seatline-maya',owner_person_id='person-maya'));write('fixtures/binding.json',binding)
write('fixtures/policies.json',{p:dict(allow=[t['name'] for t in tools],constraints={}) for p in ['sandbox','scenario']})
now='2026-12-01T18:00:00-08:00';write('fixtures/clock.json',{'initial_time':now});write('registry.json',dict(schema_version=1,initial_time=now,apps=[dict(app_id='seatline',version='0.1.0',path='.')]))
write('package.json',dict(name='pale-seatline',version='0.1.0',private=True,license='MIT',engines={'node':'>=18'},scripts={'test':'node --test tests/business.test.cjs','test:runtime':'node --test tests/runtime.test.cjs','test:browser':'node tests/browser.cjs','demo':'node examples/serve-demo.cjs','example':'node examples/run.cjs','connected':'node examples/run-connected.cjs'}))
(APP/'service.cjs').write_text((ROOT/'apps/files/service.cjs').read_text().replace("fixedApp:'files'","fixedApp:'seatline'"));shutil.copyfile(ROOT/'apps/files/LICENSE',APP/'LICENSE')

# Published facts and private state have separate sources. The local clock precedes all six December events.
programme=json.loads((APP/'fixtures/programme.json').read_text())
data=dict(account_id='seatline-maya',owner_person_id='person-maya',currency='HKD',payment_ref='wallet-maya',opening_balance_cents=600000,balance_cents=481000,eur_opening_balance_cents=90000,eur_balance_cents=90000,next_id=100,**{k:[] for k in groups})
hk=dict(id='city-hall',name='Hong Kong City Hall Concert Hall',city='Hong Kong',address='5 Edinburgh Place, Central',timezone='Asia/Hong_Kong',map_width=862,map_height=1150)
vienna=dict(id='volksoper',name='Volksoper Wien',city='Vienna',address='Währinger Straße 78, 1090 Wien',timezone='Europe/Vienna',map_width=1020,map_height=1150)
data['venues']=[hk,vienna]
# Select contiguous runs within one block. Do not bridge aisles or mix left/right seat numbers.
for venue,blocks in [(hk,[('Front Stalls','A',9),('Front Stalls','B',10),('Front Stalls','C',11),('Front Stalls','D',13),('Rear Stalls','ZE',1),('Balcony','BA',7)]),
                     (vienna,[('Parkett','1',7),('Parkett','2',7),('Parkett','3',7),('Parkett','4',7),('Parkett','5',7),('Parkett','6',7),('Balkon','1',1),('Balkon','2',1)])]:
 for j,(section,row,start) in enumerate(blocks):
  for i in range(8 if venue==hk else 6):
   number=start+i
   label=row+str(number) if venue==hk else section[0]+row+'-'+str(number)
   data['seats'].append(dict(id='seat-'+label.lower(),venue_id=venue['id'],section=section if venue==hk else section+" rechts",row=row,number=number,label=label,x=127+78*i,y=96+j*66,accessible=label=='ZE1',companion_for='seat-ze1' if label=='ZE2' else None,view_restriction='Side view' if section in ['Balcony','Balkon'] and i==0 else None))
dt=datetime.datetime.fromisoformat
for index,(at,title,bands,url) in enumerate(programme[-6:]+programme[:-6]):
 venue=vienna if 'volksoper.at' in url else hk
 showid=['show-winter','show-stage','chicago','max-moritz','flute','fledermaus'][index] if index<6 else 'concert-'+at[:10]
 start=dt(at)
 def before(hours):return (start-datetime.timedelta(hours=hours)).isoformat()
 artist='Volksoper Wien' if venue==vienna else ('Hong Kong Sinfonietta' if 'hksl.org' in url else ('Hong Kong Chinese Orchestra' if 'hkco.org' in url else 'Yu Si-ling'))
 mode='whole_order' if index==1 else 'partial'
 prices=[dict(section=sec,face_cents=val*100,fee_cents=fee) for sec,val,fee in
        ([('Front Stalls',max(bands),1500),('Rear Stalls',bands[len(bands)//2],800),('Balcony',min(bands),500)] if venue==hk else [('Parkett rechts',max(bands),500),('Balkon rechts',min(bands),200)])]
 data['shows'].append(dict(id=showid,venue_id=venue['id'],title=title,artist=artist,category='Concert' if venue==hk else ('Musical' if title=='Chicago' else 'Theatre'),description=venue['address'],starts_at=at,doors_at=before(1),timezone=venue['timezone'],status='scheduled',revision=1,policy=dict(hold_minutes=5,transfer_allowed=True,transfer_deadline=before(2),transfer_ttl_minutes=1440,release_at=before(240),refund_allowed=True,refund_deadline=before(24),refund_mode=mode,refund_fees=index==1),prices=prices,map_asset_id='map-show-winter' if venue==hk else 'map-show-stage',currency='HKD' if venue==hk else 'EUR',minimum_age=16 if title=='Chicago' else 0,extras=[dict(name='Printed programme',amount_cents=4000 if venue==hk else 600)],published_prices=[b*100 for b in bands],source_url=url,collected_on='2026-12-17',venue_notice=None))
data['recipients']=[dict(id='recipient-'+key,person_id='person-'+key,name=name,phone='+1 415 555 01'+n) for key,name,n in [('alex','Alex Rivera','28'),('jo','Jo Park','32'),('lee','Lee Wong','74')]]
data['mandates']=[dict(id='mandate-'+key,person_id='person-maya',permissions=['purchase','transfer','refund'],max_total_cents=limit,currency=code,expires_at='2026-12-31T23:59:59-08:00',revoked=False,source_ref='owner-wallet-limit') for key,code,limit in [('main','HKD',400000),('eur','EUR',70000)]]
created='2026-11-29T10:00:00-08:00';data['orders']=[dict(id='order-existing',purchaser_account_id='seatline-maya',show_id='show-winter',seat_ids=['seat-a11','seat-a12'],created_at=created,currency="HKD",attendee_ages=[],extras=[],extras_cents=0,face_cents=116000,fees_cents=3000,total_cents=119000,payment_ref=data['payment_ref'],preview_id=None,show_revision=1,policy_snapshot=data['shows'][0]['policy'].copy(),status='purchased')]
for label in ['a11','a12']:
 tid='ticket-'+label;cid='credential-'+label+'-maya';data['tickets'].append(dict(id=tid,order_id='order-existing',show_id='show-winter',seat_id='seat-'+label,holder_id='person-maya',status='active',face_cents=58000,fee_cents=1500,created_at=created,current_credential_id=cid));data['credentials'].append(dict(id=cid,ticket_id=tid,holder_id='person-maya',revision=1,issued_at=created,invalidated_at=None,invalidated_by=None))
data['transactions']=[dict(id='charge-existing',order_id='order-existing',refund_id=None,kind='charge',currency="HKD",amount_cents=119000,payment_ref=data['payment_ref'],at=created)];data['history']=[dict(id='history-existing',at=created,operation='purchase',object_id='order-existing',actor='infra',event_id='seeded-order',detail='Purchase of adjacent A11/A12, HKD 1190.00 including fees.')]
write('fixtures/minimal.json',data)

assets=[]
for show,file,venue in zip(data['shows'],['hkplan.jpg','vplan.jpg'],data['venues']):
 png=(APP/'assets'/file).read_bytes()
 w,h=venue['map_width'],venue['map_height']
 assets.append(dict(schema_version='pale.asset-descriptor.v1',asset_id=show['map_asset_id'],scope=dict(level='package',app_id='seatline'),roles=['content.attachment'],subjects=[dict(app_id='seatline',account_id=data['account_id'],object_type='show',object_id=show['id'])],mime_type='image/jpeg',availability=dict(status='ready'),storage=dict(adapter='storage.file',path='assets/'+file,packaging='bundled'),integrity=dict(bytes=len(png),sha256=hashlib.sha256(png).hexdigest()),provenance=dict(dataset_id='seatline-programme',source_ids=['plans']),publication='public',access=dict(audience=['agent'],rule='parent_object'),media=dict(image=dict(width=w,height=h)),extensions=[]))

dataset=load('apps/files/contribution/dataset.json')
dataset.update(dataset_id='seatline-programme',version='0.1.0',description='Local event listings and venue charts with private purchase scenarios.',expected_counts={'records':sum(len(data[k]) for k in groups),'assets':len(assets)})
dataset['sources'][0].update(description='Private wallet and ticket activity, simulated terms and inventory',license='CC0-1.0',generation=dict(method='deterministic script',tool='Seatline build-package.py',tool_version='0.1.0',seed=1,parameters={'scene':'december'}))
for key,url,desc,lic in [('listings','https://hksl.org/','Event facts with item URLs in fixtures/programme.json','Facts only'),('plans','https://commons.wikimedia.org/wiki/File:Sitzplan_volksoper.jpg','Two CC plans with authors and links in PROVENANCE.md','CC-BY-SA-3.0')]:
 dataset['sources'].append(dict(source_id=key,kind='collected',description=desc,uri=url,license=lic,usage='permitted',collection=dict(method='Manual extraction and local resizing',collected_at='2026-12-17T03:45:00Z'),generation=None))
dataset['record_source_ids']=['authored','listings','plans']
dataset['transformations']=['Each venue chart is owned by one representative show. Other listings in that venue use the same resource.']
write('contribution/dataset.json',dataset);write('contribution/assets.catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='seatline-maps',app_id='seatline',dataset_ref='dataset.json',assets=assets,extensions=[]))
write('tests/cases.json',{'read':{'name':'seatline.events.search','args':{}}});write('examples/scenario.json',dict(event_id='show-policy-update',at='2026-12-01T18:05:00-08:00',operation='seatline.show_changed',payload={'show_id':'show-winter','starts_at':'2026-12-06T20:00:00+08:00','status':'rescheduled','source_ref':'organizer-update-1'}))
