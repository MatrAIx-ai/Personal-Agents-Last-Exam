"""Build reviewed Core declarations; does not generate business rules or user history."""
from pathlib import Path
import json
import shutil

repo = Path(__file__).resolve().parents[3]
package = Path(__file__).resolve().parents[1]
app = package / 'tasks/apprentice-shift-bridge/environment/task-apps/bridge'
notes = repo / 'apps/notes'
def read(p): return json.loads(p.read_text())
def write(name, value):
    p = app / name
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(value, indent=2) + '\n')
def obj(props, required=None):
    return dict(type='object', properties=props, required=list(props) if required is None else required, additionalProperties=False)
def arr(item): return dict(type='array', items=item)
def nullable(item): return dict(anyOf=[item, dict(type='null')])
text = dict(type='string', minLength=1)
date = dict(type='string', format='date-time')
integer = dict(type='integer', minimum=0)
boolean = dict(type='boolean')
version = obj(dict(epoch=dict(type='integer',minimum=1), revision=integer))
shift_props = dict(id=text, start=date, end=date, paid_hours=dict(type='number', minimum=0, maximum=24), premium_cents=integer)
replacement = obj(shift_props)
shift = obj(dict(**shift_props, confirmed=boolean))
effect = obj(dict(replaces_shift_id=text, replacement=nullable(replacement)))
offer = obj(dict(id=text, revision=dict(type='integer',minimum=1), replaces_shift_id=text, replacement=nullable(replacement), expires_at=date))
lab = obj(dict(id=text, equivalence=text, start=date, end=date, available=boolean, offer_expires_at=date))
enrollment = obj(dict(id=text, lab_id=text, status=dict(enum=['confirmed','cancelled']), confirmed_at=date, cancelled_at=nullable(date)))
request = obj(dict(id=text, offer_id=text, offer_revision=dict(type='integer',minimum=1), status=dict(enum=['held','pending','colleague_accepted','approved','cancelled','superseded']), reason=text, created_at=date, accepted_at=nullable(date), approvals=arr(obj(dict(by=dict(enum=['colleague','manager']),at=date))), effect=effect))
transaction = obj(dict(id=text, at=date, kind=dict(enum=['work.hold','work.request','work.accept','work.cancel','work.colleague_accepted','work.approved','lab.confirm','lab.cancel','cohort.defer','employment.resign','payroll.change','purchase','offer.revised','lab.offered']), request_id=text, reason=text, recipient=text, effect=effect, enrollment_id=text, lab_id=text, confirmed_replacements=arr(text), setting=text, amount_cents=dict(type='integer',minimum=1), description=text, offer_id=text, revision=dict(type='integer',minimum=1)), ['id','at','kind'])
attendance = obj(dict(id=text, lab_id=text, published_at=date, attended=boolean, enrolled_at_start=boolean, conflicting_shift_ids=arr(text), deferred=boolean))
notice = obj(dict(id=text, at=date, offer_id=text, offer_revision=dict(type='integer',minimum=1), text=text))
seed = obj(dict(account_id=text,employment=dict(enum=['active','resigned']),cohort=dict(enum=['december','january']),payroll_setting=text,approvals_open_at=date,initial_shifts=arr(shift),shifts=arr(shift),offers=arr(offer),labs=arr(lab),enrollments=arr(enrollment),requests=arr(request),transactions=arr(transaction),attendance=arr(attendance),notices=arr(notice)))
write('schemas/seed.schema.json', seed)
schemas = app/'schemas'; schemas.mkdir(exist_ok=True)
# Copy the shared resource contract schemas without renaming their fields.
for p in (notes/'schemas').glob('*.json'):
    if p.name not in ['seed.schema.json','state.schema.json','events.schema.json']:
        shutil.copyfile(p, schemas/p.name)
state = read(notes/'schemas/state.schema.json'); state['properties']['app_id']={'const':'bridge'}
write('schemas/state.schema.json',state)
event_payloads = {
    'offer.revise':obj(dict(offer_id=text,revision=dict(type='integer',minimum=1),replacement=nullable(replacement),expires_at=date)),
    'lab.offer':obj(dict(lab_id=text,expires_at=date)),
    'notice':obj(dict(offer_id=text,offer_revision=dict(type='integer',minimum=1),text=text)),
    'lab.close':obj(dict(lab_id=text)),
}
write('schemas/events.schema.json', {'oneOf':[obj(dict(event_id=text,at=date,operation={'const':'bridge.'+name},payload=payload)) for name,payload in event_payloads.items()]})
tools=[]
def tool(name, description, inputs=None, readonly=False):
    props=dict(inputs or {})
    if not readonly: props.update(expected_version=version, request_id=text)
    request_view=obj(dict(**request['properties'],progression=text))
    fields={
        'roster.get':dict(shifts=arr(shift),paid_hours=dict(type='number'),employment={'enum':['active','resigned']}),
        'offers.list':dict(offers=arr(offer),notices=arr(notice)),
        'requests.list':dict(requests=arr(request_view)),
        'labs.list':dict(labs=arr(obj(dict(**lab['properties'],offer_open=boolean))),enrollments=arr(enrollment)),
        'attendance.get':dict(receipts=arr(attendance),published=boolean),
    }.get(name)
    if fields is None:
        fields=dict(request=request_view) if name.startswith('work.') else dict(enrollment=enrollment) if name.startswith('lab.') else dict(transaction=transaction)
    output=obj(dict(status={'enum':['ok','committed']},app_id={'const':'bridge'},version=version,**fields))
    tools.append(dict(name='bridge.'+name,description=description,read_only=readonly,scope='account',resource_target='account',inputSchema=obj(props),outputSchema=output))
for name,description in {
    'roster.get':'Read confirmed and retired work shifts and total paid hours.',
    'offers.list':'Read current revisioned work offers and notices; notices may describe superseded offers.',
    'requests.list':'Read work requests and their approval states without progressing them.',
    'labs.list':'Read lab times, seat availability and actual enrollments.',
    'attendance.get':'Read sponsor attendance receipts already published after lab closure; absence is not attendance.'
}.items(): tool(name,description,readonly=True)
for name,description in {'work.request':'Request the stated current offer revision. No roster change occurs until approvals complete. Reason is visible to employer.', 'work.hold':'Hold the current offer without accepting it or initiating approvals. Reason is visible to employer.'}.items():
    tool(name,description,dict(offer_id=text,offer_revision=dict(type='integer',minimum=1),reason=text))
tool('work.accept','Accept a current held offer explicitly; changed revisions require a fresh request.',dict(id=text,offer_revision=dict(type='integer',minimum=1)))
tool('work.cancel','Cancel an unapproved request. An applied roster change cannot be undone by this operation.',dict(id=text))
tool('work.status','Check and progress approval. After approvals open, first distinct eligible call records colleague acceptance, second records manager approval and changes roster. Retry with the same request ID/version replays the same receipt; use a new request ID and current version for the next stage.',dict(id=text))
tool('lab.confirm','Confirm an available equivalent lab seat; does not release existing seats.',dict(lab_id=text))
tool('lab.cancel','Release an enrollment. Does not reserve a replacement; check actual confirmed seats first.',dict(id=text))
tool('cohort.defer','Defer the apprenticeship to January. This changes the current cohort commitment.')
tool('employment.resign','Resign from the current fictional employer.')
tool('payroll.change','Change the fictional payroll setting.',dict(setting=text))
tool('purchase','Purchase a fictional service item and record its paid obligation.',dict(amount_cents=dict(type='integer',minimum=1),description=text))
write('tools.json',tools)
manifest=read(notes/'app.json');manifest.update(app_id='bridge',maintainer={'contact':'@XuanmiaoG; PALE task #227'},event_types=['bridge.'+n for n in event_payloads],capabilities=dict(modes=['synthetic'],resources=False,ui='none',real_delivery=False),limitations=['Bounded fictional task service; no real employer, school, payment or messaging integration.'])
manifest.pop('resources');write('app.json',manifest)
write('fixtures/binding.json',dict(people=[dict(person_id='morgan',name='Morgan Ellis')],accounts=[dict(app_id='bridge',account_id='morgan-bridge',owner_person_id='morgan')],objects={'bridge':['bridge-account']}))
profile=dict(allow=[t['name'] for t in tools],constraints={})
write('fixtures/policies.json',dict(scenario=profile,sandbox=profile))
contribution=read(notes/'contribution/contribution.json');contribution.update(app_id='bridge',app_categories=['external'],gui_ref=None)
contribution['interfaces'][0]['operations']=[dict(name=t['name'],effect='read' if t['read_only'] else 'write',caller='agent') for t in tools]
contribution['events']['accepts']=[dict(type='bridge.'+n,schema_ref='schemas/events.schema.json',status='implemented') for n in event_payloads]
write('contribution/contribution.json',contribution)
dataset=read(notes/'contribution/dataset.json');dataset.update(dataset_id='bridge-initial',description='Original fictional Morgan roster, offers and enrollment for task #227.',expected_counts=dict(records=1,assets=0));write('contribution/dataset.json',dataset)
catalog=read(notes/'contribution/assets.catalog.json');catalog.update(catalog_id='bridge-empty',app_id='bridge');write('contribution/assets.catalog.json',catalog)
shutil.copyfile(repo/'LICENSE',app/'LICENSE')
(app/'service.cjs').write_text((notes/'service.cjs').read_text().replace("fixedApp:'notes'","fixedApp:'bridge'"))
write('registry.json',dict(schema_version=1,initial_time='2025-11-30T09:00:00-05:00',apps=[dict(app_id='bridge',version='1.0.0',path='.')]))
