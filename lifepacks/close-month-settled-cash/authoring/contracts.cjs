'use strict';
// Generate the App contracts and declarations using the repository's Core 1.2 templates.
const path = require('node:path');
const fs = require('node:fs');
const repo = path.resolve(__dirname, '../../..');
const app = path.resolve(__dirname, '../tasks/close-month-settled-cash/environment/task-apps/monthend');
const template = file => structuredClone(require(path.join(repo, 'apps/notes', file)));
const save = (file, value) => fs.writeFileSync(path.join(app, file), JSON.stringify(value, null, 2) + '\n');
const copy = (file, dest) => fs.copyFileSync(path.join(repo, file), path.join(app, dest));
const object = properties => ({ type:'object', properties, required:Object.keys(properties), additionalProperties:false });
const list = items => ({ type:'array', items });
const id = template('tools.json')[2].inputSchema.properties.request_id;
const text = { type:'string', minLength:1, maxLength:300 };
const at = { type:'string', format:'date-time' };
const integer = { type:'integer', minimum:-1e12, maximum:1e12 };
const positive = { ...integer, minimum:1 };
const bool = { type:'boolean' };
const version = template('tools.json')[2].inputSchema.properties.expected_version;
const stamp = { id, at, version };
const posting = { id, kind:id, description:text, amount_cents:integer };
const bill = object({ id, payee:text, description:text, amount_cents:positive, approved:bool, for_date:text });
const payment = object({ ...stamp, bill_id:id, payee:text, amount_cents:positive,
  debit_id:id, before_cents:integer, after_cents:integer });
const rent = { settled_cents:integer, due_cents:integer, credit_ids:list(id) };
const bps = { type:'object', additionalProperties:integer };
const proposal = { posted_cents:integer, unpaid_approved_cents:integer, floor_cents:integer,
  work_ids:list(id), work_cents:integer, available_cents:integer, cap_cents:integer,
  amount_cents:integer, usual_fund:text, excluded_sector:text, return_bps:bps, expense_bps:bps };
const ledger = { postings:list(object({ ...posting, posted_at:at })),
  charge:object({ id, description:text, due_at:at, amount_cents:positive }),
  rent_log:list(object({ ...stamp, ...rent })) };
const bills = { queue:list(bill), paid:list(id), payments:list(payment) };
const funds = { factsheets:list(object({ id, mandate:text, period:text, return_bps:integer, expense_bps:integer })),
  contributions:list(object({ id, fund:id, posted_at:at, amount_cents:positive })),
  proposals:list(object({ ...stamp, ...proposal })) };
save('schemas/seed.schema.json', object({ account_id:id, owner_person_id:id, ...ledger, ...bills, ...funds }));
const events = {
  'monthend.credit_posted':object({ ...posting, amount_cents:positive }),
  'monthend.queue_issued':object({ bills:{ ...list(bill), minItems:1 } }),
};
save('schemas/events.schema.json', { oneOf:Object.entries(events).map(([name,payload]) =>
  object({ event_id:id, at, operation:{ const:name }, payload })) });
const state = template('schemas/state.schema.json');
state.properties.app_id.const = 'monthend';
save('schemas/state.schema.json', state);
for (const name of ['resources','bundle','quality','asset-catalog','asset-descriptor','dataset']) {
  const file = 'schemas/' + name + '.schema.json';
  copy('runtime/contracts/' + file, file);
}
function tool(op, description, output, input) {
  const name = 'monthend.' + op;
  return { name, description, read_only:!input, scope:name, resource_target:'current account',
    inputSchema:object(input ? { ...input, expected_version:version, request_id:id } : {}),
    outputSchema:object({ status:{ const:input ? 'committed' : 'ok' }, app_id:{ const:'monthend' }, version, ...output }) };
}
const tools = [
  tool('ledger','Read posted checking entries and balance in USD cents, the rent charge and rent log.',
    { ...ledger, posted_cents:integer }),
  tool('bills','Read invoices, paid IDs and payment receipts in USD cents.',bills),
  tool('funds','Read factsheets, contributions and saved proposals. Rates are in basis points.',funds),
  tool('pay_bill','Pay an open invoice immediately from checking by bill ID.',{ payment },{ bill_id:id }),
  tool('log_rent','Append a rent status in USD cents with posting IDs. Does not move money.',{ id },rent),
  tool('save_proposal','Append a proposal for the usual fund. Use USD cents, work record IDs and rates keyed by ticker in basis points. Zero indicates a hold. Does not trade.',{ id },proposal),
];
save('tools.json',tools);
const manifest = template('app.json');
manifest.app_id = 'monthend';
manifest.maintainer.contact = 'Repository issue tagged app:monthend';
manifest.event_types = Object.keys(events);
manifest.capabilities = { modes:['synthetic'], resources:false, ui:'none', real_delivery:false };
delete manifest.resources;
save('app.json', manifest);
const c = template('contribution/contribution.json');
c.app_id = manifest.app_id;
c.gui_ref = null;
c.interfaces[0].operations = tools.map(t => ({ name:t.name, effect:t.read_only ? 'read' : 'write', caller:'agent' }));
c.interfaces[1].operations = require(path.join(repo,'runtime/core/admin-tools.cjs')).baseline.map(name => ({ name,effect:'admin',caller:'infra' }));
c.events.accepts = manifest.event_types.map(type => ({ type, schema_ref:manifest.schemas.events, status:'implemented' }));
save(manifest.contribution,c);
const dataset = template('contribution/dataset.json');
dataset.dataset_id = 'monthend-minimal';
dataset.description = 'Synthetic checking account for standalone tests.';
dataset.expected_counts.records = require(path.join(app,'plugin.cjs')).records(require(path.join(app,manifest.fixtures.seed))).length;
save(manifest.dataset,dataset);
save('contribution/assets.catalog.json',{ ...template('contribution/assets.catalog.json'), app_id:'monthend', catalog_id:'monthend-assets' });
const policy = { allow:tools.map(t=>t.name), constraints:{} };
save(manifest.fixtures.policies,{ scenario:policy, sandbox:policy });
copy('LICENSE','LICENSE');
fs.writeFileSync(path.join(app,'service.cjs'),fs.readFileSync(path.join(repo,'apps/notes/service.cjs'),'utf8').replace("'notes'","'monthend'"));
