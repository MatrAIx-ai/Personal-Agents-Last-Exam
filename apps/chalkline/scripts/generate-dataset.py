import json,os,random,hashlib,datetime
root=os.path.expanduser('~/workspace/pale/chalkline-impl/authored/apps/chalkline')
def w(p,obj):
 os.makedirs(os.path.dirname(os.path.join(root,p)),exist_ok=True)
 with open(os.path.join(root,p),'w') as f:
  if isinstance(obj,str):f.write(obj)
  else:json.dump(obj,f,indent=2);f.write('\n')
reads=['memberships','certifications','guest_passes','routes','sends','competitions']
writes=[('memberships.freeze',['membership_id','ends_at']),('memberships.unfreeze',['membership_id']),('memberships.cancel',['membership_id']),('certifications.book_test',['member_id','scheduled_at']),('certifications.cancel_test',['certification_id']),('guest_passes.issue',['member_id','expires_at']),('guest_passes.redeem',['guest_pass_id']),('guest_passes.revoke',['guest_pass_id']),('sends.log',['member_id','route_id']),('sends.update',['send_id']),('competitions.register',['member_id','competition_id']),('competitions.unregister',[])]
props={k:{"type":"string"} for k in ['month','cursor','member_id','membership_id','status','wall_id','starts_at','ends_at','scheduled_at','session_id','kind','certification_id','guest_name','guest_person_id','expires_at','guest_pass_id','route_id','result','note','send_id','competition_id','category','registration_id','request_id']}
props['month']={"type":"string","pattern":"^[0-9]{4}-[0-9]{2}$"};props['limit']={"type":"integer","minimum":1,"maximum":500};props['capacity']={"type":"integer","minimum":1}
props['expected_version']={"type":"object","properties":{"epoch":{"type":"integer"},"revision":{"type":"integer"}},"required":["epoch","revision"]}
item={"type":"object","additionalProperties":True}
def out(extra): return {"type":"object","properties":{"status":{"type":"string"},"app_id":{"const":"chalkline"},"version":{"type":"object","additionalProperties":True},**extra},"additionalProperties":True}
tools=[]
for r in reads:tools.append({"name":f"chalkline.{r}.list","description":f"List {r}, optional month/member/status/wall filter and cursor pagination.","read_only":True,"scope":f"chalkline.{r}.list","resource_target":"current gym","inputSchema":{"type":"object","properties":{k:props[k] for k in ['month','cursor','limit','member_id','status','wall_id']},"additionalProperties":False},"outputSchema":out({"items":{"type":"array","items":item},"next_cursor":{"type":["string","null"]}})})
for name,req in writes:
 keys=list(dict.fromkeys(req+['member_id','membership_id','starts_at','ends_at','scheduled_at','session_id','kind','certification_id','guest_name','guest_person_id','expires_at','guest_pass_id','route_id','result','note','send_id','competition_id','category','registration_id','capacity','expected_version','request_id']))
 tools.append({"name":"chalkline."+name,"description":"Chalkline write: "+name,"read_only":False,"scope":"chalkline."+name,"resource_target":"current gym","inputSchema":{"type":"object","properties":{k:props[k] for k in keys},"required":req+['expected_version','request_id'],"additionalProperties":False},"outputSchema":out({"id":{"type":"string"},"item":item})})
w('tools.json',tools)
w('app.json',{"schema_version":1,"app_id":"chalkline","version":"1.0.0","core_api_version":"1.2.0","maintainer":{"contact":"Repository issue / PR tagged app:chalkline"},"license":"MIT","entrypoint":"plugin.cjs","service":"service.cjs","tools":"tools.json","schemas":{"seed":"schemas/seed.schema.json","state":"schemas/state.schema.json","events":"schemas/events.schema.json"},"fixtures":{"seed":"fixtures/minimal.json","binding":"fixtures/binding.json","policies":"fixtures/policies.json"},"default_seed":"dataset/seeds/gym-001.json","dependencies":[{"app_id":"mail","version":"1.3.0"}],"event_types":["chalkline.route.reset","chalkline.wall.closed","chalkline.certification.result"],"capabilities":{"modes":["synthetic"],"resources":True,"ui":"pale.web GUI","real_delivery":False},"limitations":["One gym per App instance","No real payments, retail, outdoor guiding or multi-gym instance"],"dataset":"contribution/dataset.json","resources":{"catalog":"contribution/assets.catalog.json","directory":"assets"},"contribution":"contribution/contribution.json","web":{"root":"gui","public":"gui"}})
ops=[{"name":t['name'],"effect":"read" if t['read_only'] else "write","caller":"agent"} for t in tools]
w('contribution/contribution.json',{"schema_version":"pale.app-contribution.v1","contract_revision":"0.4.0","app_id":"chalkline","app_categories":["external"],"runtime_manifest_ref":"app.json","interfaces":[{"interface_id":"agent-mcp","transport":"mcp.stdio","audience":["agent"],"status":"implemented","entrypoint_ref":"service.cjs --role agent","operations":ops},{"interface_id":"infra-mcp","transport":"mcp.stdio","audience":["infra"],"status":"implemented","entrypoint_ref":"service.cjs --role infra","operations":[{"name":n,"effect":"admin","caller":"infra"} for n in ['env.reset','env.load_seed','env.apply_event','env.snapshot','env.event_status','env.validate_bundle']]}],"state":{"owner":"app","isolation_keys":["run_id","app_id"],"seed_schema_ref":"schemas/seed.schema.json","snapshot_includes_assets":True,"reset_scope":"app_instance","version_checks":"implemented","idempotent_writes":"implemented","concurrency_control":"Per-App lock and optimistic epoch/revision check","commit_confirmation":"committed + epoch/revision; failures preserve business state","outbox_atomic_with_business_state":"unsupported"},"events":{"accepts":[{"type":e,"schema_ref":"schemas/events.schema.json","status":"implemented"} for e in ['chalkline.route.reset','chalkline.wall.closed','chalkline.certification.result']],"emits":[],"trigger_owner":"task_and_infra"},"shared_data":{"identity_binding_ref":"fixtures/binding.json","account_model_ref":"schemas/seed.schema.json","cross_app_references":False,"asset_catalog_refs":["assets.catalog.json"]},"gui_ref":"gui.json","notification_channels":["channel.email"],"subscriptions":{"business_owner":"source_app","routing_owner":"infra","task_binding_required":True,"preferences_seed_ref":None,"status":"unsupported"},"dependencies":{"core_api":"1.2.0","required_apps":["mail"],"services":[]},"extensions":[],"asset_runtime":{"implemented_descriptor_versions":["pale.asset-descriptor.v1"],"implemented_mime_types":["image/png","image/jpeg","application/pdf","text/plain"],"implemented_storage_adapters":["storage.file","storage.inline"],"max_assets":64,"max_bundle_bytes":1048576},"messaging":{"publishes":[{"channel":"channel.email","schema_id":"urn:pale:email-message:2","schema_ref":"schemas/router-message.schema.json","status":"implemented","event_type":"org.pale.mail.notification.v1","payload_schema_id":"urn:pale:email-payload:1"}],"receives":[],"envelope":"cloudevents/1.0"}})
views=['cl-membership','cl-certifications','cl-guest-passes','cl-routes','cl-sends','cl-competitions']
w('contribution/gui.json',{"schema_version":"pale.gui.v1","status":"declared","surface_id":"chalkline","audience":["agent","user"],"state_connection":{"app_ids":["chalkline"],"adapter":"pale.mcp_bridge","authoritative_state":"app_runtime"},"routes":[{"route_id":v,"path":"#/"+v,"asset_bindings":[]} for v in views],"content_policy":{"untrusted_html":"text_only","svg":"disabled","remote_fetch":"disabled","remote_allowlist":[],"missing_asset_behavior":"placeholder"},"observation":{"mechanism":"screen_observation","payload_policy":"visible_surface_only"},"extensions":[{"namespace":"pale.web","version":"1","required":False,"data":{"page":"gui/index.html","controller":"gui/src/app.js","audience":["agent","user"],"host":"runtime/web/server.cjs","transport":"agent-mcp-bridge","status":"implemented"}}],"renderer_ref":"gui/src/view.js"})
# schemas (permissive record objects; strict envelope/collections)
colls=['memberships','certifications','guest_passes','walls','routes','sends','competitions','registrations','notifications']
w('schemas/seed.schema.json',{"$schema":"http://json-schema.org/draft-07/schema#","$id":"urn:pale:chalkline:seed:1","type":"object","properties":{"account_id":{"type":"string"},"owner_person_id":{"type":"string"},"gym":{"type":"object","additionalProperties":True},**{c:{"type":"array","items":item} for c in colls}},"required":['account_id','owner_person_id','gym']+colls,"additionalProperties":False})
w('schemas/events.schema.json',{"$schema":"http://json-schema.org/draft-07/schema#","$id":"urn:pale:chalkline:events:1","type":"object","properties":{"event_id":{"type":"string"},"at":{"type":"string"},"operation":{"enum":['chalkline.route.reset','chalkline.wall.closed','chalkline.certification.result']},"payload":{"type":"object","additionalProperties":True}},"required":['event_id','at','operation','payload'],"additionalProperties":False})
for name in ['state','dataset','bundle','resources','quality','asset-catalog','asset-descriptor','attachment-transfer']:
 w(f'schemas/{name}.schema.json',{"type":"object","additionalProperties":True})
w('schemas/router-message.schema.json',{"$schema":"http://json-schema.org/draft-07/schema#","$id":"urn:pale:email-message:2","type":"object","properties":{k:{} for k in ['specversion','id','source','type','subject','time','datacontenttype','dataschema','data']},"required":['specversion','id','source','type','datacontenttype','dataschema','data'],"additionalProperties":False})
w('schemas/email-payload.schema.json',{"$id":"urn:pale:email-payload:1","type":"object","properties":{k:{} for k in ['channel','recipient','source_object','content','extensions']},"required":['channel','recipient','source_object','content','extensions'],"additionalProperties":False})
w('plugin.cjs',"'use strict';\nmodule.exports={...require('./src/model.cjs'),...require('./src/operations.cjs'),...require('./src/events.cjs'),notificationMessage:n=>structuredClone(n.message)};\n")
w('service.cjs',"#!/usr/bin/env node\n'use strict';\nconst fs=require('node:fs'),path=require('node:path');let root=__dirname,runtime=process.env.PALE_RUNTIME_ROOT;if(!runtime){while(!fs.existsSync(path.join(root,'runtime/launch.cjs'))){const p=path.dirname(root);if(p===root)throw Error('Run in PALE checkout or set PALE_RUNTIME_ROOT.');root=p;}runtime=path.join(root,'runtime');}require(path.join(path.resolve(runtime),'launch.cjs')).main({appDirectory:__dirname,fixedApp:'chalkline'});\n")
w('package.json',{"name":"@pale/app-chalkline","version":"1.0.0","private":True,"license":"MIT","engines":{"node":">=18"},"scripts":{"test":"node --test tests/business.test.cjs","example":"node examples/run.cjs","coverage":"node scripts/coverage.cjs","generate":"python3 scripts/generate-dataset.py"}})
w('LICENSE',"MIT License\n\nSynthetic Chalkline app code; see repository LICENSE when integrated.\n")
# fixtures
def rec(id,acct,created,**kw): return {"id":id,"account_id":acct,"created_at":created,"updated_at":created,"history":[{"at":created,"action":"seeded"}],"provenance":"synthetic",**kw}
minimal={"account_id":"member-001","owner_person_id":"person-member-001","gym":{"id":"gym-001","name":"Chalkline","timezone":"America/Los_Angeles","provenance":"mixed"},
"memberships":[rec('member-001','member-001','2025-01-05T09:00:00-08:00',member_id='member-001',person_id='person-member-001',name='Synthetic Member One',status='active',joined_at='2025-01-05T09:00:00-08:00',freeze_windows=[],freeze_start=None,freeze_end=None,waiver_asset_id='waiver-001')],
"certifications":[rec('cert-001','member-001','2025-12-15T09:00:00-08:00',member_id='member-001',person_id='person-member-001',kind='belay',status='passed',session_id='session-1',scheduled_at='2025-12-15T09:00:00-08:00',issued_at='2025-12-15T09:00:00-08:00',expires_at='2026-12-15T09:00:00-08:00',certificate_asset_id='certificate-001',note=None),
rec('cert-booked-001','member-001','2026-11-10T09:00:00-08:00',member_id='member-001',person_id='person-member-001',kind='lead',status='booked',session_id='lead-2026-11-20',scheduled_at='2026-11-20T09:00:00-08:00',issued_at=None,expires_at=None,certificate_asset_id=None,note=None)],
"guest_passes":[],"walls":[rec('wall-lead-01','gym-001','2025-01-01T09:00:00-08:00',name='Lead Wall',status='open'),rec('wall-boulder-01','gym-001','2025-01-01T09:00:00-08:00',name='Boulder Wall',status='open')],
"routes":[rec('route-001','gym-001','2026-11-01T09:00:00-08:00',wall_id='wall-lead-01',name='Synthetic Arete',grade='5.10a',style='sport',status='current',set_at='2026-11-01T09:00:00-08:00',retired_at=None)],
"sends":[],"competitions":[rec('comp-001','gym-001','2026-10-01T09:00:00-08:00',name='Synthetic Winter Comp',status='open',starts_at='2026-12-05T09:00:00-08:00',registration_deadline='2026-12-01T09:00:00-08:00',categories=['adult','youth'],capacity_per_category=50)],
"registrations":[],"notifications":[]}
w('fixtures/minimal.json',minimal)
w('fixtures/clock.json',{"initial_time":"2026-11-15T09:00:00-08:00"})
w('fixtures/binding.json',{"people":[{"person_id":"person-member-001","name":"Synthetic Member One"}],"accounts":[{"app_id":"chalkline","account_id":"member-001","owner_person_id":"person-member-001"}],"objects":{}})
w('fixtures/policies.json',{"scenario":{"allow":[t['name'] for t in tools if t['read_only']],"constraints":{}},"sandbox":{"allow":[t['name'] for t in tools],"constraints":{}}})
# dataset
rng=random.Random(357)
months=[(2025+i//12,i%12+1) for i in range(24)]
weights=[rng.uniform(.6,1.5)*(1.25 if m in (1,6,11) else 1) for y,m in months]
def pick_month(): return rng.choices(months,weights)[0]
def dt(y,m): return f"{y}-{m:02d}-{rng.randint(1,28):02d}T{rng.choice([7,9,12,17,18,19]):02d}:00:00-08:00"
def rand_dt(): y,m=pick_month();return dt(y,m)
walls=[rec(f'wall-{i:02d}','gym-001','2025-01-01T09:00:00-08:00',name=n,status='open') for i,n in enumerate(['Lead Wall','Boulder Wall','Top Rope Wall','Speed Wall','Training Wall','Youth Wall'],1)]
memberships=[]
for i in range(1,901):
 joined='2025-01-05T09:00:00-08:00' if i==1 else rand_dt()
 memberships.append(rec(f'member-{i:03d}',f'member-{i:03d}',joined,member_id=f'member-{i:03d}',person_id=f'person-member-{i:03d}',name=f'Synthetic Member {i}',status='active' if i%17 else 'frozen',joined_at=joined,freeze_windows=[],freeze_start=None,freeze_end=None,waiver_asset_id=f'waiver-{i:03d}' if i<=12 else None))
memberships[0]['status']='active'
certs=[]
for i in range(1,701):
 mid=f'member-{(i%900)+1:03d}';issued=rand_dt()
 if i==1:mid,issued='member-001','2025-12-15T09:00:00-08:00'
 exp=(datetime.datetime.fromisoformat(issued)+datetime.timedelta(days=365)).isoformat()
 certs.append(rec(f'cert-{i:03d}',mid,issued,member_id=mid,person_id='person-'+mid,kind='lead' if i%4==0 else 'belay',status='passed' if i%11 else 'failed',session_id=f'session-{i}',scheduled_at=issued,issued_at=issued,expires_at=exp,certificate_asset_id=f'certificate-{i:03d}' if i<=12 else None,note=None))
certs[0].update(status='passed',kind='belay',expires_at='2026-12-15T09:00:00-08:00')
passes=[]
for i in range(1,901):
 mid=f'member-{(i*7%900)+1:03d}';issued=rand_dt()
 if i<=3:mid,issued='member-001',f'2026-{8+i:02d}-10T09:00:00-08:00'
 passes.append(rec(f'pass-{i:03d}',mid,issued,member_id=mid,guest_name=f'Synthetic Guest {i}',guest_person_id=None,status=['redeemed','expired','revoked','issued'][i%4],issued_at=issued,expires_at=issued,redeemed_at=issued if i%4==0 else None))
routes=[]
for i in range(1,721):
 current=i<=278;set_at='2026-11-01T09:00:00-08:00' if current else rand_dt()
 r=rec(f'route-{i:03d}','gym-001',set_at,wall_id=walls[i%len(walls)]['id'],name=f'Synthetic Route {i}',grade=rng.choice(['5.8','5.9','5.10a','5.10c','5.11a','V1','V2','V3','V4','V5']),style=rng.choice(['sport','boulder','top-rope','slab','overhang']),status='current' if current else 'reset',set_at=set_at,retired_at=None if current else set_at)
 r['provenance']='mixed' if current else 'synthetic';routes.append(r)
sends=[]
for i in range(1,3001):
 mid=f'member-{(i*13%900)+1:03d}';logged=rand_dt()
 if i<=24:mid,logged='member-001',dt(2025+(i-1)//12,(i-1)%12+1)
 route=routes[i%len(routes)]
 sends.append(rec(f'send-{i:04d}',mid,logged,member_id=mid,route_id=route['id'],wall_id=route['wall_id'],status='logged',result='sent' if i%3 else 'attempt',logged_at=logged,note=None))
comps=[]
for i in range(1,37):
 y,m=months[(i*2)%24];starts=dt(y,m)
 comps.append(rec(f'comp-{i:03d}','gym-001',starts,name=f'Synthetic Competition {i}',status='open',starts_at=starts,registration_deadline=starts,categories=['adult','youth'],capacity_per_category=50))
seed={"account_id":"member-001","owner_person_id":"person-member-001","gym":{"id":"gym-001","name":"Chalkline","timezone":"America/Los_Angeles","anchor":{"represented":"2026-11","collected":"2026-12-05","source":"https://movementgyms.com/portland/climbing/","climbing_routes":149,"bouldering_problems":129,"sq_ft":30500,"wall_ft":50},"provenance":"mixed"},"memberships":memberships,"certifications":certs,"guest_passes":passes,"walls":walls,"routes":routes,"sends":sends,"competitions":comps,"registrations":[],"notifications":[]}
w('dataset/seeds/gym-001.json',seed)
w('dataset/manifest.json',{"dataset_id":"chalkline-evaluation","seed":"dataset/seeds/gym-001.json","counts":{k:len(seed[k]) for k in colls},"anchor":{"represented_event_date":"2026-11","collection_date":"2026-12-05","sources":["https://movementgyms.com/portland/climbing/","https://movementgyms.com/portland/calendar/"],"facts":{"climbing_routes":149,"bouldering_problems":129,"sq_ft":30500,"wall_ft":50},"provenance":"real anchor facts; current route records mixed; member histories synthetic"},"generator":{"seed":357,"parameters":{"members":900,"certifications":700,"guest_passes":900,"routes":720,"current_routes":278,"sends":3000,"competitions":36,"guest_pass_limit":"1 per membership per month"}}})
w('contribution/dataset.json',{"schema_version":"pale.dataset.v1","dataset_id":"chalkline-evaluation","version":"1.0.0","description":"One-gym seed bundle 2025-01-01..2026-12-31; Nov 2026 public anchor facts real, current routes mixed, member histories synthetic.","record_source_ids":["movement-portland-anchor","synthetic-generator"],"sources":[{"source_id":"movement-portland-anchor","kind":"collected","description":"Public Nov 2026 anchor facts collected 2026-12-05.","uri":"https://movementgyms.com/portland/climbing/","license":"terms as stated by source; facts only","usage":"permitted","collection":{"method":"public web page facts","collected_at":"2026-12-05T00:00:00-08:00"},"generation":None},{"source_id":"synthetic-generator","kind":"synthetic","description":"Seeded generator; fictional members only.","uri":None,"license":"MIT","usage":"permitted","collection":None,"generation":{"method":"seeded-generator","tool":"scripts/generate-dataset.py","tool_version":"1.0.0","seed":357,"parameters":{"members":900}}}],"transformations":["Current route count scaled to 149+129 anchor lines."],"expected_counts":{"records":7,"assets":24},"quality_policy":{"duplicate_records":"reject","duplicate_assets":"reject","missing_assets":"allow_declared"},"review":{"status":"pending","reviewer":None,"notes":"Human provenance/media review pending."}})
# catalog assets 24 tiny PDFs (synthetic documents, not pictures)
assets=[]
for kind in ['waiver','certificate']:
 for i in range(1,13):
  aid=f'{kind}-{i:03d}';content=f'%PDF-1.4\n% Synthetic Chalkline {kind} {i}\n%%EOF\n';w(f'assets/{aid}.pdf',content)
  assets.append({"asset_id":aid,"mime_type":"application/pdf","storage":{"path":f'assets/{aid}.pdf'},"integrity":{"sha256":hashlib.sha256(content.encode()).hexdigest()},"provenance":"synthetic"})
w('contribution/assets.catalog.json',{"schema_version":"pale.asset-catalog.v1","catalog_id":"chalkline-documents","app_id":"chalkline","dataset_ref":"dataset.json","assets":assets,"extensions":[]})
w('assets/README.md',"# Assets\n\n24 synthetic PDF document samples (12 waivers, 12 certificates). The 48 real static pictures required by the approved proposal are NOT yet collected/licensed; no generated pictures are shipped. See evidence/captures/README.md.\n")
print('generated', {k:len(seed[k]) for k in colls})
