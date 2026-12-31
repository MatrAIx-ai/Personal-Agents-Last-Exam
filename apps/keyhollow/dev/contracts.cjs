'use strict';
// Writes tools.json, the seed, event and state schemas, the policy samples and the
// derived parts of contribution.json from the definitions in dev/contracts/, one file
// per area, so the contracts cannot drift apart.
// Usage: node dev/contracts.cjs [--check]
const fs = require('node:fs'), path = require('node:path');
const c = require('./contracts/common.cjs');
const root = path.resolve(__dirname, '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

const AREAS = ['session', 'account', 'signup', 'settings', 'billing', 'vault', 'generator', 'transfer', 'sends', 'emergency', 'organizations', 'reference', 'reports',
  'notices']
  .map(name => require('./contracts/' + name + '.cjs'));
// One counter per kind of record a tool or event creates.
const COUNTERS = ['item', 'folder', 'attachment', 'generated', 'auth_request', 'device', 'event', 'send', 'emergency', 'organization', 'member',
  'group', 'collection', 'invoice', 'transaction', 'random', 'account'];

// One account of the seed. The top-level account_id names the account bound to the
// evaluated person; an account created during a run has no owner in the binding.
const account = c.obj({account_id:c.ID, owner_person_id:c.nul(c.ID), ...Object.assign({}, ...AREAS.map(a => a.accountSeed || {}))});
const seed = {$schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:keyhollow:seed:2',
  ...c.obj({account_id:c.ID, owner_person_id:c.ID, random_seed:c.str(16, 200), accounts:c.arr(account, {minItems:1, maxItems:100}),
    ...Object.assign({}, ...AREAS.map(a => a.seed)),
    counters:c.obj(Object.fromEntries(COUNTERS.map(k => [k, c.int(0)])))})};
const events = {$schema:'https://json-schema.org/draft/2020-12/schema', $id:'urn:pale:keyhollow:events:2', oneOf:AREAS.flatMap(a => a.events)};
const tools = AREAS.flatMap(a => a.tools);
const manifest = read('app.json');

// Core's state envelope, specialised to this App.
const state = {$schema:'https://json-schema.org/draft/2020-12/schema',
  ...c.obj({schema:{const:'pale.app-state.v1'}, schema_version:{const:1}, package_version:{const:manifest.version}, core_api_version:{const:manifest.core_api_version},
    app_id:{const:'keyhollow'}, run_id:{type:'string', pattern:'^[-a-zA-Z0-9_]{1,80}$'}, epoch:c.int(1), revision:c.int(0),
    profile:{type:'string'}, next_id:c.int(1), virtual_now:c.dt,
    binding:c.obj({people:c.arr(c.obj({person_id:{type:'string'}, name:{type:'string'}}, ['person_id'])),
      accounts:c.arr(c.obj({app_id:{type:'string'}, account_id:{type:'string'}, owner_person_id:{type:'string'}})),
      objects:{type:'object', additionalProperties:c.arr({type:'string'})}}),
    policies:{type:'object', additionalProperties:c.obj({allow:c.arr({type:'string'}, {uniqueItems:true}),
      constraints:{type:'object', additionalProperties:c.obj({ids:c.arr({type:'string'}), fields:c.arr({type:'string'})}, [])}})},
    initial_data:{$ref:'seed.schema.json'}, data:{$ref:'seed.schema.json'}, receipts:{type:'object'}, audit:c.arr({type:'object'}),
    resources:{$ref:'resources.schema.json'}, initial_resources:{$ref:'resources.schema.json'}, initial_virtual_now:c.dt
  }, ['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile', 'next_id',
    'virtual_now', 'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources'])};

// The read-only scenario profile and the sandbox profile that allows every tool.
const policies = {scenario:{allow:tools.filter(t => t.read_only).map(t => t.name), constraints:{}}, sandbox:{allow:tools.map(t => t.name), constraints:{}}};

// The parts of contribution.json that follow from the tools and events.
const contribution = read('contribution/contribution.json');
contribution.interfaces.find(i => i.audience[0] === 'agent').operations = tools.map(t => ({name:t.name, effect:t.read_only ? 'read' : 'write', caller:'agent'}));
contribution.events.accepts = manifest.event_types.map(type => ({schema_ref:'schemas/events.schema.json', status:'implemented', type}));

function write(check) {
  const files = {'tools.json':tools, 'schemas/seed.schema.json':seed, 'schemas/events.schema.json':events, 'schemas/state.schema.json':state,
    'fixtures/policies.json':policies, 'contribution/contribution.json':contribution};
  const drift = [];
  for (const [file, value] of Object.entries(files)) {
    const text = JSON.stringify(value, null, 2) + '\n', target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) drift.push(file); }
    else fs.writeFileSync(target, text);
  }
  return drift;
}
module.exports = {write, tools, COUNTERS};
if (require.main === module) {
  const drift = write(process.argv.includes('--check'));
  if (drift.length) { console.error('Generated contract drift: ' + drift.join(', ')); process.exitCode = 1; }
}
