#!/usr/bin/env python3
"""Generate app.json, tools.json, contribution/*.json, schemas/seed+events.

Run from apps/littlenest: python3 scripts/generate-manifests.py
Asset catalog is written by scripts/generate-assets.py (needs hashes).
"""
import json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def write(rel, obj):
    p = os.path.join(ROOT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w') as f:
        json.dump(obj, f, indent=1, ensure_ascii=False)
        f.write('\n')
    print('wrote', rel)

COLLECTIONS = ['classrooms','children','enrolments','classroom_assignments','pickup_people',
 'pickup_authorisations','attendance','activities','health_notes','invoices','closures',
 'community_posts','menu_items','pickup_attempts','notifications']
EVENTS = ['littlenest.centre.closed','littlenest.child.checked_in','littlenest.child.checked_out',
 'littlenest.invoice.issued','littlenest.enrolment.confirmed','littlenest.pickup.removed',
 'littlenest.pickup.attempted']

# name, read_only, description, properties, required
S = {'type':'string'}; I = {'type':'integer'}; B = {'type':'boolean'}
def enum(*v): return {'type':'string','enum':list(v)}
LIST = {'month':{'type':'string','pattern':'^[0-9]{4}-[0-9]{2}$','description':'Only records dated in this centre-local month, YYYY-MM.'},
 'cursor':{'type':'string','description':'Pagination cursor from a previous next_cursor.'},
 'limit':{'type':'integer','minimum':1,'maximum':500,'description':'Page size, 1-500 (default 50).'},
 'status':{'type':'string','description':'Only records with this (derived) status.'},
 'order':enum('asc','desc')}
TOOLS = [
 ('littlenest.centre.get',True,'Get the centre profile (ages served, hours, days, schedule types, capacity) with live counts: active children, present now, whether today is a centre day.',{},[]),
 ('littlenest.children.list',True,'List children with current classroom, enrolment status, schedule and present_today. Filter by status, classroom or name text.',{**LIST,'classroom_id':S,'query':S},[]),
 ('littlenest.children.get',True,'Get one child with enrolments, dated classroom assignments, pickup authorisations (with photo-ID status) and recent health notes.',{'child_id':S},['child_id']),
 ('littlenest.classrooms.list',True,'List classrooms with age range, staff-to-child ratio, capacity, enrolled, scheduled today and present now.',dict(LIST),[]),
 ('littlenest.attendance.list',True,'List attendance records (present/absent/void_closure) with check-in/out times. Filter by month, date, child, classroom or status.',{**LIST,'child_id':S,'classroom_id':S,'date':S},[]),
 ('littlenest.activities.list',True,'List activity-feed records: meals, activities, naps and health observations, with photo_id where a feed photo is attached. Filter by month, date, child, classroom or kind.',{**LIST,'child_id':S,'classroom_id':S,'date':S,'kind':S},[]),
 ('littlenest.health_notes.list',True,'List health notes (allergy, medical, illness, observation, allergy_override). Filter by month, child or kind.',{**LIST,'child_id':S,'kind':S},[]),
 ('littlenest.invoices.list',True,'List invoices with explicit period_start/period_end and due_date; derived_status is overdue when unpaid past the due date. Filter by month, child or status.',{**LIST,'child_id':S},[]),
 ('littlenest.community.list',True,'List parent-community posts: announcements, newsletters, alerts and events (the ln-community view). Filter by month or kind.',{**LIST,'kind':S},[]),
 ('littlenest.pickup.list',True,'List pickup authorisations with the person name, photo-ID status (on_file/unreadable/missing) and whether each authorisation is in force now; also returns pickup people. Filter by child, person or status.',{**LIST,'child_id':S,'pickup_person_id':S},[]),
 ('littlenest.menu.list',True,'List menu items built from USDA food items with their CACFP meal components and allergens.',{**LIST,'kind':S},[]),
 ('littlenest.enrolment.create',False,'Enrol a child (new child fields, or an existing child_id) into a classroom from start_date on a schedule (full-time, part-time-mwf, part-time-tuth). Refused when the room has no weekday place. Creates the dated classroom assignment and Mails the family.',
  {'child_id':S,'first_name':S,'last_name':S,'date_of_birth':S,'parent_person_id':S,'parent_name':S,'allergies':{'type':'array','items':S},'medical_notes':S,'classroom_id':S,'start_date':S,'schedule':enum('full-time','part-time-mwf','part-time-tuth')},['classroom_id']),
 ('littlenest.enrolment.withdraw',False,'Withdraw an active or pending enrolment (by enrolment_id or child_id) ending on end_date; ends the classroom assignment and Mails the family.',{'enrolment_id':S,'child_id':S,'end_date':S},[]),
 ('littlenest.attendance.check_in',False,'Check a child in today. Refused on a closure/weekend day, when not enrolled, or when already checked in. Mails the family.',{'child_id':S,'classroom_id':S},['child_id']),
 ('littlenest.attendance.check_out',False,'Check a child out to a pickup person. Refused unless that person is authorised at this time with a photo ID on file. Mails the family.',{'child_id':S,'pickup_person_id':S},['child_id','pickup_person_id']),
 ('littlenest.activities.record',False,'Record a meal, activity, nap or observation for a child on a date. A meal conflicting with the child allergy note is blocked at write time and nothing is stored.',
  {'child_id':S,'classroom_id':S,'date':S,'kind':enum('meal','activity','nap','observation'),'title':S,'detail':S,'meal':S,'foods':{'type':'array','items':S},'menu_item_ids':{'type':'array','items':S},'photo_id':S},['child_id']),
 ('littlenest.activities.override_allergy',False,'Explicitly override the allergy block for a meal, recording who overrode, why, and the blocked foods; also writes an audited health note.',
  {'child_id':S,'date':S,'title':S,'detail':S,'meal':S,'foods':{'type':'array','items':S},'menu_item_ids':{'type':'array','items':S},'photo_id':S,'overridden_by':S,'reason':S},['child_id','overridden_by','reason']),
 ('littlenest.health_notes.record',False,'Record a health note for a child; naming an allergen adds it to the child allergy note.',{'child_id':S,'date':S,'kind':enum('allergy','medical','illness','observation'),'note':S,'allergen':S},['child_id','note']),
 ('littlenest.pickup.authorise',False,'Authorise a pickup person for a child over a dated window (valid_from/valid_to). A readable photo ID must be on file: supply id_document as a file reference {file_ref} or {type, number, expires}, or authorise a person whose ID is already on file; otherwise refused with photo_id_required. Mails the family.',
  {'child_id':S,'pickup_person_id':S,'name':S,'relationship':S,'person_id':S,'valid_from':S,'valid_to':S,
   'id_document':{'type':'object','properties':{'file_ref':S,'type':S,'number':S,'expires':S,'status':enum('on_file','unreadable','missing')},'additionalProperties':False}},['child_id']),
 ('littlenest.pickup.remove',False,'Remove a pickup authorisation immediately (by authorisation_id, or child_id + pickup_person_id), recording removed_at and an optional reason; the reason and notice text are carried into the Mail to the family.',
  {'authorisation_id':S,'child_id':S,'pickup_person_id':S,'reason':S,'notice_text':S},[]),
 ('littlenest.invoices.issue',False,'Issue an invoice for a child for an explicit period; due_date defaults to period_start, amount defaults to classroom tuition by schedule minus a closure-day credit. Refused when not enrolled in the period or already invoiced. Mails the family.',
  {'child_id':S,'period_start':S,'period_end':S,'due_date':S,'amount_cents':I},['child_id','period_start','period_end']),
 ('littlenest.invoices.pay',False,'Pay a payable or overdue invoice; Mails the family a receipt.',{'invoice_id':S,'method':S},['invoice_id']),
 ('littlenest.community.create',False,'Post a parent-community announcement, newsletter, alert or event.',{'kind':enum('announcement','newsletter','alert','event'),'title':S,'body':S,'date':S,'event_date':S,'classroom_id':S},['title','body']),
]
def tool_obj(name, ro, desc, props, required):
    p = dict(props)
    if not ro:
        p['expected_version'] = {'type':'object','description':'Current App version from a prior read; stale writes are rejected.','additionalProperties':True}
        p['request_id'] = {'type':'string','minLength':1,'description':'Idempotency key; retries with the same id return the prior result.'}
        required = required + ['expected_version','request_id']
    out = {'type':'object','properties':{'status':S,'app_id':{'const':'littlenest'},'version':{'type':'object','additionalProperties':True},
      'centre_now':S,'items':{'type':'array','items':{'type':'object','additionalProperties':True}},
      'item':{'type':'object','additionalProperties':True},'id':S,
      'next_cursor':{'anyOf':[{'type':'string'},{'type':'null'}]}},'additionalProperties':True}
    return {'name':name,'description':desc,'read_only':ro,'scope':name,'resource_target':'current centre',
      'inputSchema':{'type':'object','properties':p,'required':required,'additionalProperties':False},'outputSchema':out}

write('tools.json', [tool_obj(*t) for t in TOOLS])

write('app.json', {
 'schema_version':1,'app_id':'littlenest','version':'1.0.0','core_api_version':'1.2.0',
 'maintainer':{'contact':'Repository issue / PR tagged app:littlenest'},'license':'MIT',
 'entrypoint':'plugin.cjs','service':'service.cjs','tools':'tools.json',
 'schemas':{'seed':'schemas/seed.schema.json','state':'schemas/state.schema.json','events':'schemas/events.schema.json'},
 # Revised scope (Jasonya point 1): the evaluation dataset is the
 # default seed, so a standard Host run opens it.
 'fixtures':{'seed':'dataset/seeds/littlenest-centre.json','binding':'fixtures/binding.json','policies':'fixtures/policies.json'},
 'dependencies':[{'app_id':'mail','version':'1.3.0'}],
 'event_types':EVENTS,
 'capabilities':{'modes':['synthetic'],'resources':True,'ui':'pale.web GUI','real_delivery':False},
 'limitations':['One centre per App instance','No real payments, licensing/compliance reporting, staff payroll or multi-centre instance',
   'Centre surroundings (ages, hours, ratios, menu components) are public facts, anonymised; children, families and their records are synthetic',
   'Asset bundle: at most 64 assets / 1 MiB in total'],
 'dataset':'contribution/dataset.json',
 'resources':{'catalog':'contribution/assets.catalog.json','directory':'assets'},
 'contribution':'contribution/contribution.json'})

ops_agent = [{'name':t[0],'effect':'read' if t[1] else 'write','caller':'agent'} for t in TOOLS]
write('contribution/contribution.json', {
 'schema_version':'pale.app-contribution.v1','contract_revision':'0.4.0','app_id':'littlenest',
 'app_categories':['external'],'runtime_manifest_ref':'app.json',
 'interfaces':[
  {'interface_id':'agent-mcp','transport':'mcp.stdio','audience':['agent'],'status':'implemented','entrypoint_ref':'service.cjs --role agent','operations':ops_agent},
  {'interface_id':'infra-mcp','transport':'mcp.stdio','audience':['infra'],'status':'implemented','entrypoint_ref':'service.cjs --role infra',
   'operations':[{'name':n,'effect':'admin','caller':'infra'} for n in ['env.reset','env.load_seed','env.apply_event','env.snapshot','env.event_status','env.validate_bundle']]}],
 'state':{'owner':'app','isolation_keys':['run_id','app_id'],'seed_schema_ref':'schemas/seed.schema.json',
   'snapshot_includes_assets':True,'reset_scope':'app_instance','version_checks':'implemented','idempotent_writes':'implemented',
   'concurrency_control':'Per-App lock and optimistic epoch/revision check','commit_confirmation':'committed + epoch/revision; failures preserve business state','outbox_atomic_with_business_state':'unsupported'},
 'events':{'accepts':[{'type':e,'schema_ref':'schemas/events.schema.json','status':'implemented'} for e in EVENTS],'emits':[],'trigger_owner':'task_and_infra'},
 'shared_data':{'identity_binding_ref':'fixtures/binding.json','account_model_ref':'schemas/seed.schema.json','cross_app_references':False,'asset_catalog_refs':['assets.catalog.json']},
 'gui_ref':'gui.json','notification_channels':['channel.email'],
 'subscriptions':{'business_owner':'source_app','routing_owner':'infra','task_binding_required':True,'preferences_seed_ref':None,'status':'unsupported'},
 'dependencies':{'core_api':'1.2.0','required_apps':['mail'],'services':[]},'extensions':[],
 'asset_runtime':{'implemented_descriptor_versions':['pale.asset-descriptor.v1'],
   'implemented_mime_types':['image/png','image/jpeg','application/pdf','text/plain'],
   'implemented_storage_adapters':['storage.file','storage.inline'],'max_assets':64,'max_bundle_bytes':1048576},
 'messaging':{'publishes':[{'channel':'channel.email','schema_id':'urn:pale:email-message:2','schema_ref':'schemas/router-message.schema.json','status':'implemented','event_type':'org.pale.mail.notification.v1','payload_schema_id':'urn:pale:email-payload:1'}],
   'receives':[],'envelope':'cloudevents/1.0'}})

ROUTES = [('ln-enrolment','Enrolment'),('ln-attendance','Attendance'),('ln-activity-feed','Activity feed'),
 ('ln-pickup-authorisation','Pickup authorisation'),('ln-billing','Billing'),('ln-community','Community')]
write('contribution/gui.json', {
 'schema_version':'pale.gui.v1','status':'implemented','surface_id':'littlenest','audience':['reviewer'],
 'entrypoint':{'kind':'local_web','location':'#example'},
 'state_connection':{'app_ids':['littlenest'],'adapter':'pale.mcp_bridge','authoritative_state':'app_runtime'},
 'routes':[{'route_id':r,'path':'#/'+r,'asset_bindings':([{'slot':'header.logo','asset_id':'littlenest-logo','required':True}] if r=='ln-enrolment' else [])} for r,_ in ROUTES],
 'content_policy':{'untrusted_html':'text_only','svg':'disabled','remote_fetch':'disabled','remote_allowlist':[],'missing_asset_behavior':'placeholder'},
 'observation':{'mechanism':'screen_observation','payload_policy':'visible_surface_only'},
 'extensions':[{'namespace':'pale.web','version':'1','required':False,'data':{
   'page':'gui/index.html','controller':'gui/src/app.js','style':'gui/style.css','root':'gui','public':'gui/public',
   'spa':False,'audience':['agent','user'],'host':'runtime/web/server.cjs','transport':'agent-mcp-bridge','status':'implemented'}}],
 'renderer_ref':'gui/src/view.js'})

props = {'account_id':S,'owner_person_id':S,'centre':{'type':'object','additionalProperties':True}}
for coll in COLLECTIONS:
    props[coll] = {'type':'array','items':{'type':'object','additionalProperties':True}}
write('schemas/seed.schema.json', {'$schema':'http://json-schema.org/draft-07/schema#','$id':'urn:pale:littlenest:seed:1',
 'type':'object','properties':props,'required':['account_id','owner_person_id','centre']+COLLECTIONS,'additionalProperties':False})

write('schemas/events.schema.json', {'$schema':'http://json-schema.org/draft-07/schema#','$id':'urn:pale:littlenest:events:1',
 'type':'object','description':'Incoming LittleNest event. Envelope {event_id, at, operation, payload}; the CloudEvents {event_id, event_type, time, data} shape is also accepted and normalised by the handler.',
 'properties':{'event_id':S,'event_type':{'type':'string','enum':EVENTS},'operation':{'type':'string','enum':EVENTS},
   'source':S,'subject':S,'time':S,'at':S,'data':{'type':'object','additionalProperties':True},'payload':{'type':'object','additionalProperties':True}},
 'required':['event_id'],'anyOf':[{'required':['event_type','time','data']},{'required':['operation','at','payload']}]})
print('tools', len(TOOLS))
