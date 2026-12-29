"""Original deterministic Tablewise M1 package. Python is generation-only."""
import json,shutil,sys
# Verification hashes every file in the app directory, including Python caches.
sys.dont_write_bytecode = True
import booking as booking_schema
import diner
from directory import public_seed
from pathlib import Path
from history import EVALUATION_CLOCK, evaluation_seed, smoke_history
APP=Path(__file__).resolve().parents[1]; ROOT=APP.parents[1]
for p in ['src','schemas','fixtures','assets','contribution','gui/src','tests','examples']:(APP/p).mkdir(parents=True,exist_ok=True)
def write(p,v):(APP/p).write_text(json.dumps(v,indent=2)+'\n')
def load(p):return json.loads((ROOT/p).read_text())
def obj(p,r=None):return dict(type='object',properties=p,required=list(p) if r is None else r,additionalProperties=False)
def arr(p):return dict(type='array',items=p,maxItems=500)
def ref(n):return {'$ref':'seed.schema.json#/$defs/'+n}
S=dict(type='string',minLength=1,maxLength=200); T=dict(type='string',maxLength=5000); N=dict(type='integer',minimum=0,maximum=9000000000000); V=dict(type='integer',minimum=1); B=dict(type='boolean'); DT=dict(type='string',format='date-time'); DAY=dict(type='string',pattern=r'^\d{4}-\d{2}-\d{2}$'); NULL={'type':'null'}
def optional(p):return {'anyOf':[p,NULL]}
D={
 'version':obj({'epoch':V,'revision':N}),
 'terms':obj({'revision':V,'menu_cents':N,'minimum_cents':N,'service_bps':N,'tax_bps':N,'deposit_cents':N,'late_fee_cents':N,'cancel_hours':N,'asset_id':S}),
 'venue':obj({'id':S,'name':S,'cuisine':S,'neighborhood':S,'description':T,'max_party_size':V,'accessible':optional(B),'outdoor':optional(B),'terms':ref('terms')}),
 'slot':obj({'id':S,'venue_id':S,'starts_at':DT,'duration_minutes':V,'capacity':V,'external_booked_seats':N,'release_at':DT}),
 'grant':obj({'id':S,'venues':arr(S),'date_from':DAY,'date_to':DAY,'max_party_size':V,'max_active_bookings':V,'max_active_holds':V,'max_charge_cents':N,'max_deposit_cents':N,'max_fee_exposure_cents':N,'expires_at':DT,'revoked':B,'source_ref':S}),
 'hold':obj({'id':S,'slot_id':S,'party_size':V,'expires_at':DT,'status':{'enum':['held','released','consumed']}}),
 'cost':obj({'food_cents':N,'service_cents':N,'tax_cents':N,'total_cents':N,'deposit_cents':N,'balance_cents':N}),
 'snapshot':obj({'slot_id':S,'venue_id':S,'starts_at':DT,'party_size':V,'terms':ref('terms'),'cost':ref('cost'),'free_cancel_until':DT}),
 'preview':obj({'id':S,'kind':{'enum':['book','change','cancel']},'reservation_id':optional(S),'reservation_revision':N,'hold_id':optional(S),'grant_id':S,'snapshot':ref('snapshot'),'charge_cents':N,'fee_cents':N,'refund_due_cents':N,'expires_at':DT,'used':B}),
 'reservation':obj({'id':S,'revision':V,'status':{'enum':['confirmed','cancelled','attended','no_show']},'snapshot':ref('snapshot'),'guaranteed_headcount':V,'confirmed_at':DT,'cancelled_at':optional(DT),'deposit_paid_cents':N,'fee_cents':N,'refund_due_cents':N,'refund_paid_cents':N,'history':arr(ref('snapshot'))}),
 'receipt':obj({'id':S,'reservation_id':S,'kind':S,'at':DT,'text':T,'sha256':S}),
 'inquiry':obj({'id':S,'venue_id':S,'party_size':V,'menu_request':T,'status':{'enum':['pending','quoted']},'created_at':DT}),
 'quote':obj({'id':S,'inquiry_id':S,'revision':V,'available':B,'guaranteed_headcount':V,'minimum_cents':N,'valid_until':DT,'dietary_reply':T,'source_ref':S}),
 'refund':obj({'id':S,'reservation_id':S,'amount_cents':N,'source_ref':S,'at':DT}),
 'notice':obj({'id':S,'reservation_id':S,'at':DT,'title':S,'text':T}),
 'history':obj({'id':S,'occasion':S,'venue_id':S,'date':DAY,'party_size':V,'total_cents':N,'source_ref':S}),
}
# Optional additive derived fields keep pre-audit saved histories compatible.
D['preview']['properties']['deposit_credit_cents']=N
D['reservation']['properties']['balance_due_cents']=N
# Separate observed public facts from local capacity and simulated terms.
coordinates = lambda limit: dict(type='number',minimum=-limit,maximum=limit)
D['venue']['properties']['listing']=obj(dict(
 name=S,address=S,area=S,cuisine=S,restaurant_id=V,lat=coordinates(90),lon=coordinates(180),
 band=V,stars=V,count=N,booked=N,rooms=arr(V),dishes=arr(S),seating=arr(S),
 search_card=obj(dict(date=DAY,query=S,party_size=V,page_sha256=S,stars=V,count=N,booked=N,band=V,
    cuisine=S,area=S,badge=S,times_left=N,highlight=T,buttons=arr(optional(S)),
    bonus_points=dict(type='object',additionalProperties=V)),
    ['date','query','party_size','page_sha256']),
 rating_snapshot=obj(dict(date=DAY,stars=V,count=N,food=V,service=V,ambience=V,value=V)),
 reviews=arr(obj(dict(date=DAY,stars=V,name=S,food=V,service=V,ambience=V,value=V,text=T),['date','stars'])),
 menu=arr(obj(dict(name=S,price_cents=N,section=S),['name','price_cents'])),
 experiences=arr(booking_schema.experience),offers=arr(booking_schema.offer),
 private_rooms=arr(obj(dict(name=S,min_party=V,capacity=V,standing=V),['name','capacity'])),
 details=obj(dict.fromkeys(('dining_style','hours','cross_street','dress_code','parking',
                            'payment_options','cuisines','additional'),T),[]),
 photo_url=T,photos=arr(T),url=T,phone=S,website=T,page_sha256=S,source_hashes=arr(S),
 collected_at=DAY,basis={'enum':['real','filled']}),
 ['name','area','cuisine','page_sha256','source_hashes','collected_at','basis'])
D['refund']['properties']['payer_account_id']=S
inquiry_fields=dict(date=DAY,time=dict(type='string',pattern='^[0-2][0-9]:[0-5][0-9]$'),flexible=B,occasion=S)
D['inquiry']['properties'].update(inquiry_fields)
service_menu=obj(dict(name=S,description=T,price_cents=N,substitutions=B))
D['terms']['properties'].update(asset_id=optional(S),deposit_per_guest_cents=N,deposit_min_party=V,
 forfeits_deposit=B,policy_text=dict(type='string',maxLength=50000))
D['venue']['properties'].update(dietary_info=T)
D['slot']['properties'].update(free_cancel_until=DT,service_menu=service_menu)
D['snapshot']['properties'].update(service_menu=service_menu,dietary_note=T)
D['notice']['properties'].update(source_ref=S)
D['reservation']['properties'].update(alternatives=arr(obj(dict(slot_id=S,starts_at=DT,party_size=V,expires_at=DT))),
 cutoff_ref=S,dietary_note=T,card_label=S)
email=dict(type='string',maxLength=200,pattern=r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
code=dict(type='string',pattern='^[0-9]{6}$')
method={'enum':['card','in_person','payment_link']}
D['room']=obj(dict(name=S,menus=arr(obj(dict(name=S,price_cents=V))),deposit_bps=V,book_until=DT,lock_at=DT,balance_at=DT))
D['slot']['properties'].update(room=ref('room'))
D['grant']['properties'].update(max_total_cents=N)
options=dict(menu=S,balance_method=method)
booking=dict(contact_email=email,card_label=S)
D['snapshot']['properties'].update(**booking,**options,room=ref('room'),mobile=S)
D['notice']['properties'].update(channel={'enum':['email','sms']},recipient=S,recipient_account_id=S,
 sender_account_id=S,conversation_id=S,kind=S)
D['reservation']['properties'].update(contact_email=email,mobile=S,balance_paid_cents=N,
 pending_contact=obj(dict(email=email,notice_id=S,at=DT)),locked_at=DT,
 contact_history=arr(obj(dict(action=S,email=email,at=DT,notice_id=S))),
 payments=arr(obj(dict(kind=S,amount_cents=N,method=S,source_ref=S,at=DT))))
delivery=obj(dict(default_email=email,mobile=S,card_labels=arr(S),messages_account_id=S,conversation_id=S,
 sender_account_id=S,routes=arr(obj(dict(email=email,account_id=S))),codes=arr(code)))
groups={'venues':'venue','slots':'slot','grants':'grant','holds':'hold','previews':'preview','reservations':'reservation','receipts':'receipt','inquiries':'inquiry','quotes':'quote','refunds':'refund','notices':'notice','history':'history'}
seed=obj({'account_id':S,'owner_person_id':S,'next_id':V,**{k:arr(ref(v)) for k,v in groups.items()}});seed['$defs']=D;seed['$schema']='https://json-schema.org/draft/2020-12/schema';seed['properties'].update(city=S,time_zone={"enum":["America/Los_Angeles","America/Chicago"]},card_label=S,delivery=delivery,booking_profile=obj(dict(default_email=email,mobile=S,card_labels=arr(S))))
seed['properties']['slots']['maxItems']=1800
D['slot']['properties']['source_page_sha256']=dict(type='string',pattern='^[0-9a-f]{64}$')
booking_schema.extend(D)
diner.schema(seed)
write('schemas/seed.schema.json',seed)
for n in ['state','resources','bundle','quality','asset-catalog','asset-descriptor','dataset','attachment-transfer']:shutil.copyfile(ROOT/'apps/files/schemas'/f'{n}.schema.json',APP/'schemas'/f'{n}.schema.json')
state=load('apps/files/schemas/state.schema.json');state['properties']['app_id']={'const':'tablewise'};state['properties']['package_version']={'const':'0.1.0'};write('schemas/state.schema.json',state)
tools=[]
def tool(n,desc,p,out,w=False,r=None):
 inp=obj(p,r)
 if w:inp['properties'].update(request_id=S,expected_version=ref('version'));inp['required']+=['request_id','expected_version']
 output=obj({'status':S,'app_id':S,'version':ref('version'),**out},['status','app_id','version',*out]);output['properties']['duplicate']=B
 tools.append(dict(name='tablewise.'+n,description=desc,scope='tablewise.'+n,resource_target='current account',inputSchema=inp,outputSchema=output,read_only=not w))
tool('workspace.get','Read released inventory and public opening rules; future inventory stays private.',{}, {'workspace':{'$ref':'seed.schema.json'},'now':DT,'release_rules':arr(obj({'venue_id':S,'date':DAY,'opens_at':DT}))})
tool('venues.search','Search venue metadata; null means unknown.',{'query':T,'cuisine':T,'max_menu_cents':N},{'venues':arr(ref('venue'))},r=[])
tool('venues.get','Read published venue details and terms.',{'id':S},{'venue':ref('venue')})
tool('venues.document','Download original electronic venue menu and terms.',{'id':S},{'file':{'$ref':'attachment-transfer.schema.json'}})
tool('availability.get','Read released inventory; unreleased records expose only public opening rules.',{'venue_id':S,'date':DAY,'party_size':V},{'slots':arr(obj({'slot':optional(ref('slot')),'status':S,'available_seats':N,'venue_id':S,'date':DAY,'release_at':DT}))},r=['party_size'])
tool('holds.create','Hold currently available seats for five virtual minutes.',{'slot_id':S,'party_size':V,'grant_id':S},{'hold':ref('hold')},True)
tool('holds.release','Release an unconsumed hold.',{'id':S},{'hold':ref('hold')},True)
tool('reservations.preview','Freeze exact booking price, terms and cancellation cutoff.',{'hold_id':S,'grant_id':S},{'preview':ref('preview')},True)
tool('reservations.confirm','Recheck and atomically confirm a preview and simulated deposit.',{'preview_id':S},{'reservation':ref('reservation'),'receipt':ref('receipt')},True)
tool('reservations.get','Read one reservation including frozen accepted terms and refund totals.',{'id':S},{'reservation':ref('reservation')})
tool('reservations.change_preview','Preview a new slot/headcount without changing the original.',{'id':S,'slot_id':S,'party_size':V,'grant_id':S},{'preview':ref('preview')},True)
tool('reservations.change_confirm','Commit an exact amendment; failures preserve the original.',{'preview_id':S},{'reservation':ref('reservation'),'receipt':ref('receipt')},True)
tool('reservations.cancel_preview','Preview the accepted fee, deposit credit and refund due.',{'id':S,'grant_id':S},{'preview':ref('preview')},True)
tool('reservations.cancel_confirm','Cancel once; actual refund remains pending for provider evidence.',{'preview_id':S},{'reservation':ref('reservation'),'receipt':ref('receipt')},True)
tool('inquiries.create','Request group/private dining; no booking or dietary promise is created.',{'venue_id':S,'party_size':V,'menu_request':T},{'inquiry':ref('inquiry')},True)
tool('inquiries.get','Read a group request and source-backed venue quote revisions.',{'id':S},{'inquiry':ref('inquiry'),'quotes':arr(ref('quote'))})
tool('receipts.get','Download exact original UTF-8 booking/amendment/cancellation receipt.',{'id':S},{'receipt':ref('receipt'),'file':{'$ref':'attachment-transfer.schema.json'}})
tool('contact.request','Request an email change alone. The venue texts a code immediately to the booked mobile. Supply the current email to cancel a pending change.',dict(id=S,grant_id=S,contact_email=email),dict(reservation=ref('reservation')),True)
tool('contact.confirm','Apply the pending change with the six-digit code from Messages.',dict(id=S,grant_id=S,code=code),dict(reservation=ref('reservation')),True)
tool('notices.list','Read source-owned stable text and attachment messages for Infra delivery.',{}, {'notices':arr(obj({'notice':ref('notice'),'message':{'type':'object'},'attachment_message':{'type':'object'}},['notice','message']))})
def toolrefs(x):
 if isinstance(x,list):return [toolrefs(v) for v in x]
 if isinstance(x,dict):return {k:('schemas/'+v if k=='$ref' and not v.startswith('schemas/') else toolrefs(v)) for k,v in x.items()}
 return x
for entry in tools:
 if entry['name']=='tablewise.inquiries.create':entry['inputSchema']['properties'].update(inquiry_fields)
 if entry['name'] in ['tablewise.reservations.preview','tablewise.reservations.change_preview']:
  entry['inputSchema']['properties'].update(options)
  if entry['name']=='tablewise.reservations.preview':
   entry['inputSchema']['properties'].update(booking)
   entry['description']+=' For private rooms choose a menu, card label, contact email and balance method.'
  entry['inputSchema']['properties']['dietary_note']=T
diner.tools(tool)
booking_schema.tools(tools)
for entry in tools:
 if entry['name']=='tablewise.availability.get':entry['outputSchema']['properties']['slots']['maxItems']=1800
write('tools.json',toolrefs(tools))
events={
 'dining.room_notice':obj(dict(slot_id=S,title=S,text=T,source_ref=S)),
 'dining.headcount_locked':obj(dict(slot_id=S,source_ref=S)),
 'dining.balance_charged':obj(dict(slot_id=S,source_ref=S)),
 'dining.balance_paid':obj(dict(reservation_id=S,method={'enum':['in_person','payment_link']},payer_label=S,amount_cents=V,source_ref=S)),
 'dining.service_changed':obj(dict(venue_id=S,slot_ids=arr(S),alternative_slot_ids=arr(S),menu=service_menu,message=T,source_ref=S)),
 'dining.free_change_closed':obj(dict(venue_id=S,slot_ids=arr(S),source_ref=S)),
 'dining.inventory_changed':obj({'slot_id':S,'external_booked_seats':N,'source_ref':S}),
 'dining.authority_recorded':obj({'grant':ref('grant')}),
 'dining.authority_revoked':obj({'grant_id':S,'source_ref':S}),
 'dining.venue_quoted':obj({'quote':ref('quote')}),
 'dining.terms_published':obj({'venue_id':S,'terms':ref('terms'),'source_ref':S}),
 'dining.refund_recorded':obj({'refund_id':S,'reservation_id':S,'amount_cents':N,'source_ref':S}),
 'dining.venue_cancelled':obj({'reservation_id':S,'reason':S,'source_ref':S}),
}
booking_schema.events(events)
diner.events(events)
write('schemas/events.schema.json',{'$schema':'https://json-schema.org/draft/2020-12/schema','oneOf':[obj({'event_id':S,'at':DT,'operation':{'const':n},'payload':p}) for n,p in events.items()]})
app=load('apps/files/app.json');app.update(app_id='tablewise',version='0.1.0',maintainer={'contact':'@genglinliu; upstream PR #40'},event_types=list(events),limitations=['Offline diner and simulated inventory, availability alerts, money and gift delivery. No live reservation, external authentication or charge.','Public profiles cover Los Angeles. Some photos, policies, menus and reviews are unavailable. See PROVENANCE.md.']);app['capabilities']['ui']='Original OpenTable-inspired diner GUI';write('app.json',app)
c=load('apps/files/contribution/contribution.json');c.update(app_id='tablewise',app_categories=['external']);c['events']['accepts']=[dict(type=n,schema_ref='schemas/events.schema.json',status='implemented') for n in events];c['shared_data']['cross_app_references']=True;c['notification_channels']=['channel.email','channel.email.attachments'];c['messaging']['publishes']=load('examples/workflows/delivery-to-mail/delivery/contribution/contribution.json')['messaging']['publishes']
chat=load('apps/messages/contribution/contribution.json')['messaging']['publishes'][0]
shutil.copyfile(ROOT/'apps/messages'/chat['schema_ref'],APP/'schemas/router-chat.schema.json')
c['messaging']['publishes'].append(dict(chat,schema_ref='schemas/router-chat.schema.json'))
c['notification_channels'].append('channel.chat')
agent_interface=next(interface for interface in c['interfaces'] if interface['interface_id']=='agent-mcp')
agent_interface['operations']=[dict(name=tool['name'],effect='read' if tool['read_only'] else 'write',caller='agent') for tool in tools]
write('contribution/contribution.json',c)
for name in ['router-message','router-attachments']:shutil.copyfile(ROOT/'examples/apps/mail/schemas'/f'{name}.schema.json',APP/'schemas'/f'{name}.schema.json')
gui=load('apps/files/contribution/gui.json');gui.pop('renderer_ref',None);gui.update(surface_id='tablewise-diner',state_connection=dict(app_ids=['tablewise'],adapter='pale.mcp_bridge',authoritative_state='app_runtime'));gui['extensions'][0]['data']['controller']='gui/app.bundle.js';gui['extensions'][0]['data']['root']='gui/media';write('contribution/gui.json',gui)
binding=load('examples/apps/mail/fixtures/binding.json');binding['accounts'].append(dict(app_id='tablewise',account_id='tablewise-maya',owner_person_id='person-maya'));write('fixtures/binding.json',binding)
write('fixtures/policies.json',{p:{'allow':[t['name'] for t in tools if p=='sandbox' or t['read_only']],'constraints':{}} for p in ['scenario','sandbox']})
now='2026-11-24T09:00:00-08:00';write('fixtures/clock.json',{'initial_time':now});write('registry.json',{'schema_version':1,'initial_time':now,'apps':[dict(app_id='tablewise',version='0.1.0',path='.') ]})
assets=[]
profiles=json.loads((APP/'fixtures/public-directory.json').read_text())
observations=json.loads((APP/'fixtures/observed-times.json').read_text())
data=public_seed(groups,profiles,now,observations)
evaluation=evaluation_seed(public_seed(groups,profiles,EVALUATION_CLOCK,observations))
data['history']=smoke_history(evaluation,now)
attended=[r for r in evaluation['reservations'] if r['status']=='attended' and r['snapshot']['starts_at']<now][-6:]
ids={r['id'] for r in attended}
data['history']=[h for h in data['history'] if h['source_ref'] not in ids]
data['reservations']=attended
data['slots']+=[s for s in evaluation['slots'] if s['id'] in {r['snapshot']['slot_id'] for r in attended}]
data['receipts']=[r for r in evaluation['receipts'] if r['reservation_id'] in ids]
write('fixtures/evaluation.json',evaluation)
write('fixtures/evaluation-clock.json',{'initial_time':EVALUATION_CLOCK})
write('fixtures/minimal.json',data)
dataset=load('apps/files/contribution/dataset.json');dataset.update(dataset_id='tablewise-m1',version='0.1.0',description=f'Los Angeles OpenTable directory and simulated diner account. Both seeds contain {len(profiles)} listings, including {sum(bool(v.get("url")) for v in profiles)} profiles with verified addresses and links. fixtures/minimal.json includes six completed visits. fixtures/evaluation.json adds 96 historical bookings, 216 receipts and 24 refunds at fixtures/evaluation-clock.json. Use scripts/report-history.cjs --cutoff for a Task.',expected_counts={'records':sum(len(data[k]) for k in groups),'assets':len(assets)});dataset['sources'][0].update(description='Deterministically authored sandbox diner, historical transactions, availability, terms and grants. No external transactions.',license='CC0-1.0',generation=dict(method='deterministic script',tool='Tablewise build-package.py',tool_version='0.1.0',seed=1,parameters={'scene':'m1'}));dataset['transformations']=['Retain published names, addresses, coordinates, contact links, ratings, dishes, rooms, menu prices, experiences and source photo URLs where captured. A separate GUI catalog contains licensed photographs of the same restaurants. See scripts/photos.json for each file and credit. Earlier views are filled from the dated profiles. Time observations are identified by source_page_sha256. Other inventory and capacity are simulated.', 'Evaluation seed records: '+str(sum(len(evaluation[k]) for k in groups))]
dataset['sources'].append(dict(source_id='opentable',kind='collected',description='Los Angeles dining directory facts. Business identities and factual attributes only. See fixtures/source-manifest.json.',uri='https://www.opentable.com/open/los-angeles',license='Facts only',usage='permitted',generation=None,collection=dict(method='Manual review and structured extraction of public listing facts',collected_at='2026-12-17T03:35:00Z')))
dataset['sources'].append(dict(source_id='opentable-search',kind='collected',
 description='Published result cards and times for two at exact restaurant matches. Seat counts, release and duration are simulated.',
 uri='https://www.opentable.com/s?dateTime=2026-12-08T19%3A00%3A00&covers=2&metroId=6',license='Facts only',
 usage='permitted',generation=None,collection=dict(method='Manual transcription of archived search results',collected_at=observations['collected_at'])))
dataset['record_source_ids'].extend(['opentable','opentable-search'])
dataset['sources'].append(dict(source_id='commons-photos',kind='reused',
 description='Individually credited photographs of matching restaurant branches. GUI media only. See scripts/PHOTOS.md.',
 uri='https://commons.wikimedia.org/',license='Per image in scripts/photos.json. CC BY 2.0 and 4.0, CC BY-SA 4.0, CC0 or public domain.',
 usage='permitted',generation=None,collection=dict(method='Branch and licence review of Wikimedia Commons photographs. Per-file URLs and SHA-256 in scripts/photos.json.',
    collected_at='2026-12-29T06:25:39Z')))
dataset['transformations'].append(
    f"Preserve the {len(observations['cards'])} search cards with their own published counts, order and {sum(len(c['times']) for c in observations['cards'])} selectable times. "
    "Missing addresses, prices, counts and coordinates remain absent. Other cities in evidence/metro-sample are aggregate research only.")
write('contribution/dataset.json',dataset)
write('contribution/assets.catalog.json',dict(schema_version='pale.asset-catalog.v1',catalog_id='tablewise-originals',app_id='tablewise',dataset_ref='dataset.json',assets=assets,extensions=[]))
write('tests/cases.json',{'read':{'name':'tablewise.venues.search','args':{}}});write('examples/scenario.json',dict(event_id='other-diner-1',at='2026-11-24T09:01:00-08:00',operation='dining.inventory_changed',payload={'slot_id':data['slots'][0]['id'],'external_booked_seats':data['slots'][0]['capacity'],'source_ref':'external-booking-1'}))
write('package.json',dict(name='pale-tablewise',version='0.1.0',private=True,license='MIT',scripts={'test':'node --test tests/*.test.cjs','example':'node examples/run.cjs','connected':'node examples/run-connected.cjs'},engines={'node':'>=18'}))
(APP/'service.cjs').write_text((ROOT/'apps/files/service.cjs').read_text().replace("fixedApp:'files'","fixedApp:'tablewise'"));shutil.copyfile(ROOT/'apps/files/LICENSE',APP/'LICENSE')
print('Built Tablewise:',len(data['venues']),'venues;',len(data['history']),'demo history summaries;',len(assets),'originals.')
