'use strict';
// Renders the generated contract files from scripts/contracts.cjs and keeps the copied contract schemas in step.
//   node apps/lungelot/scripts/build.cjs            (write)
//   node apps/lungelot/scripts/build.cjs --check    (fail on drift; the skeleton test runs it)
// Schemas are compiled with runtime/contracts/schema-validator.cjs when the repository is reachable, otherwise with the
// package copy in src/schema.cjs (app:verify runs the tests from a package copy without runtime/). A copied schema whose
// source is unreachable is checked by its pinned SHA-256 instead.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const c = require('./contracts.cjs');
const root = path.resolve(__dirname, '..');
const repo = path.resolve(root, '../..');
const RUNTIME_VALIDATOR = path.join(repo, 'runtime/contracts/schema-validator.cjs');
const reachable = fs.existsSync(RUNTIME_VALIDATOR);
const {compile} = reachable ? require(RUNTIME_VALIDATOR) : require('../src/schema.cjs');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const render = value => JSON.stringify(value, null, 2) + '\n';
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const manifest = readJson(path.join(root, 'app.json'));
const ID = {type:'string'};
// Core's six baseline Infra operations (runtime/core/admin-tools.cjs baseline); env.advance_time is the host's.
const ADMIN = ['env.reset', 'env.load_seed', 'env.apply_event', 'env.snapshot', 'env.event_status', 'env.validate_bundle'];

const stateSchema = {
  $schema:'https://json-schema.org/draft/2020-12/schema',
  type:'object',
  properties:{
    schema:{const:'pale.app-state.v1'}, schema_version:{const:1}, package_version:{const:manifest.version}, core_api_version:{const:manifest.core_api_version},
    app_id:{const:c.APP}, run_id:{type:'string', pattern:'^[-a-zA-Z0-9_]{1,80}$'}, epoch:{type:'integer', minimum:1}, revision:{type:'integer', minimum:0},
    profile:{type:'string'}, next_id:{type:'integer', minimum:1}, virtual_now:{type:'string', format:'date-time'},
    binding:{type:'object', properties:{
      people:{type:'array', items:{type:'object', properties:{person_id:ID, name:ID}, required:['person_id'], additionalProperties:false}},
      accounts:{type:'array', items:{type:'object', properties:{app_id:ID, account_id:ID, owner_person_id:ID}, required:['app_id', 'account_id', 'owner_person_id'], additionalProperties:false}},
      objects:{type:'object', additionalProperties:{type:'array', items:ID}}
    }, required:['people', 'accounts', 'objects'], additionalProperties:false},
    policies:{type:'object', additionalProperties:{type:'object', properties:{
      allow:{type:'array', items:ID, uniqueItems:true},
      constraints:{type:'object', additionalProperties:{type:'object', properties:{ids:{type:'array', items:ID}, fields:{type:'array', items:ID}}, required:[], additionalProperties:false}}
    }, required:['allow', 'constraints'], additionalProperties:false}},
    initial_data:{$ref:'seed.schema.json'}, data:{$ref:'seed.schema.json'}, receipts:{type:'object'}, audit:{type:'array', items:{type:'object'}},
    resources:{$ref:'resources.schema.json'}, initial_resources:{$ref:'resources.schema.json'}, initial_virtual_now:{type:'string', format:'date-time'}
  },
  required:['schema', 'schema_version', 'package_version', 'core_api_version', 'app_id', 'run_id', 'epoch', 'revision', 'profile', 'next_id', 'virtual_now',
    'binding', 'policies', 'initial_data', 'data', 'receipts', 'audit', 'resources', 'initial_resources'],
  additionalProperties:false
};

// Contract schemas copied byte-identical: Mail 1.3.0's wire and payload schemas (pinned SHA-256), and
// the runtime's bundle/resources chain that schemas/state.schema.json refers to.
const MAIL_SHA256 = {
  'schemas/router-message.schema.json':'74d5a4b4406b7ac1870dbecc114cae3f8978846a6e9999b46d33b7470598b4f0',
  'schemas/email-payload.schema.json':'8cec4c19e42dc9c027b84798984a7950471457195e606e7583fe9f00cf635795'
};
const COPIES = Object.fromEntries([
  ...['router-message', 'email-payload'].map(n => ['schemas/' + n + '.schema.json', 'examples/apps/mail/schemas/' + n + '.schema.json']),
  ...['asset-catalog', 'asset-descriptor', 'attachment-transfer', 'bundle', 'dataset', 'quality', 'resources'].map(n => ['schemas/' + n + '.schema.json', 'runtime/contracts/schemas/' + n + '.schema.json'])
]);

function checkContracts() {
  const reads = c.TOOLS.filter(t => t.read_only).length, writes = c.TOOLS.length - reads;
  if (reads !== 17 || writes !== 15 || c.EVENTS.length !== 9) throw new Error('Expected 17 reads, 15 writes and 9 events; found ' + reads + ', ' + writes + ', ' + c.EVENTS.length + '.');
  if (new Set(c.TOOLS.map(t => t.name)).size !== 32) throw new Error('Tool names are not unique.');
  const scenario = new Set(c.POLICIES.scenario.allow);
  if (c.POLICIES.sandbox.allow.length !== 32 || scenario.size !== 28 || c.WITHHELD_IN_SCENARIO.some(n => scenario.has(n))) {
    throw new Error('Policies: sandbox allows all 32 tools, scenario all but cancel.request, plan.change, household.add and billing.pay.');
  }
  for (const [what, schema] of [['seed', c.SEED], ['events', c.EVENT_SCHEMA]]) {
    if (/"\$ref"|"\$defs"/.test(JSON.stringify(schema))) throw new Error('The ' + what + ' schema must be fully expanded (no $ref or $defs).');
  }
  const schemas = path.join(root, 'schemas');
  compile({type:'object', properties:{data:c.SEED, event:c.EVENT_SCHEMA}}, schemas);
  const valid = compile(c.EVENT_SCHEMA, schemas);
  const bad = c.EVENT_EXAMPLES.filter(e => !valid(e)).map(e => e.event_id);
  if (bad.length || c.EVENT_EXAMPLES.length !== 9) throw new Error('Proposal event examples do not validate: ' + bad.join(', '));
  if (c.EVENT_EXAMPLES.map(e => e.operation).sort().join() !== c.EVENTS.map(e => e.operation).sort().join()) throw new Error('The nine examples must cover the nine events.');
  if (!valid({...c.EVENT_EXAMPLES[0], at:'2099-01-01T00:00:00Z'})) throw new Error('An event at must carry no offset pattern (app:verify replays one in UTC).');
  for (const t of c.TOOLS.map(c.toolEntry)) {
    if (t.inputSchema.additionalProperties !== false) throw new Error(t.name + ': the input schema must refuse unknown keys.');
    compile(t.inputSchema, root); compile(t.outputSchema, root);
  }
}

// contribution.json: the agent and infra operations and accepted events follow the contracts; the rest is hand-written.
const contribution = readJson(path.join(root, 'contribution/contribution.json'));
contribution.interfaces = contribution.interfaces.map(i => i.interface_id === 'agent-mcp'
  ? {...i, operations:c.TOOLS.map(t => ({name:t.name, effect:t.read_only ? 'read' : 'write', caller:'agent'}))}
  : i.interface_id === 'infra-mcp' ? {...i, operations:ADMIN.map(name => ({name, effect:'admin', caller:'infra'}))} : i);
contribution.events = {...contribution.events, accepts:c.EVENTS.map(e => ({type:e.operation, schema_ref:'schemas/events.schema.json', status:'implemented'}))};

const outputs = {
  'contribution/contribution.json':render(contribution),
  'schemas/seed.schema.json':render(c.SEED),
  'schemas/events.schema.json':render(c.EVENT_SCHEMA),
  'schemas/state.schema.json':render(stateSchema),
  'tools.json':render(c.TOOLS.map(c.toolEntry)),
  'fixtures/policies.json':render(c.POLICIES),
  'app.json':render({...manifest, event_types:c.EVENTS.map(e => e.operation)})
};

function build({check = false} = {}) {
  checkContracts();
  const drift = [], written = [];
  for (const [rel, text] of Object.entries(outputs)) {
    const file = path.join(root, rel);
    if (check) {if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(rel);}
    else {fs.writeFileSync(file, text); written.push(rel);}
  }
  for (const [rel, source] of Object.entries(COPIES)) {
    const file = path.join(root, rel), from = path.join(repo, source);
    if (!fs.existsSync(from)) {
      if (!fs.existsSync(file) || (MAIL_SHA256[rel] && sha256(fs.readFileSync(file)) !== MAIL_SHA256[rel])) drift.push(rel);
      continue;
    }
    const bytes = fs.readFileSync(from);
    if (MAIL_SHA256[rel] && sha256(bytes) !== MAIL_SHA256[rel]) throw new Error(source + ' is no longer Mail 1.3.0\'s schema (SHA-256 changed).');
    if (check) {if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) drift.push(rel);}
    else {fs.writeFileSync(file, bytes); written.push(rel);}
  }
  if (drift.length) throw new Error('Generated or copied contract files are out of date: ' + drift.join(', ') + '. Run node apps/lungelot/scripts/build.cjs');
  return check ? [...Object.keys(outputs), ...Object.keys(COPIES)] : written;
}
module.exports = {build, COPIES, MAIL_SHA256};
if (require.main === module) {
  const check = process.argv.includes('--check');
  const files = build({check});
  console.log((check ? 'PASS contracts match (' : 'Wrote (') + 'validator: ' + (reachable ? 'runtime/contracts/schema-validator.cjs' : 'src/schema.cjs copy') + '): ' + files.join(', '));
}
