'use strict';
// Renders the generated contract files from scripts/contracts.cjs and keeps the copied contract schemas in step.
//   node apps/mochadillo/scripts/build.cjs            (write)
//   node apps/mochadillo/scripts/build.cjs --check    (fail on drift; the skeleton test runs it)
// Schemas are compiled with runtime/contracts/schema-validator.cjs when the repository is reachable, otherwise with the
// verbatim copy in src/common.cjs (app:verify runs the tests from a package copy without runtime/).
const fs = require('node:fs'), path = require('node:path');
const c = require('./contracts.cjs');
const common = require('../src/common.cjs');
const root = path.resolve(__dirname, '..');
const repo = path.resolve(root, '../..');
const RUNTIME_VALIDATOR = path.join(repo, 'runtime/contracts/schema-validator.cjs');
const reachable = fs.existsSync(RUNTIME_VALIDATOR);
const {compile} = reachable ? require(RUNTIME_VALIDATOR) : common;
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const render = value => JSON.stringify(value, null, 2) + '\n';
const manifest = readJson(path.join(root, 'app.json'));
const ID = {type:'string'};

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

// Contract schemas copied byte-identical: Mail's wire and payload schemas, and the runtime's bundle/resources chain that
// schemas/state.schema.json refers to.
const COPIES = Object.fromEntries([
  ...['router-message', 'email-payload'].map(n => ['schemas/' + n + '.schema.json', 'examples/apps/mail/schemas/' + n + '.schema.json']),
  ...['asset-catalog', 'asset-descriptor', 'attachment-transfer', 'bundle', 'dataset', 'quality', 'resources'].map(n => ['schemas/' + n + '.schema.json', 'runtime/contracts/schemas/' + n + '.schema.json'])
]);

function checkContracts() {
  const reads = c.TOOLS.filter(t => t.read_only).length, writes = c.TOOLS.length - reads;
  if (reads !== 16 || writes !== 17 || c.EVENTS.length !== 10) throw new Error('Expected 16 reads, 17 writes and 10 events; found ' + reads + ', ' + writes + ', ' + c.EVENTS.length + '.');
  if (new Set(c.TOOLS.map(t => t.name)).size !== 33) throw new Error('Tool names are not unique.');
  const scenario = new Set(c.POLICIES.scenario.allow);
  if (c.POLICIES.sandbox.allow.length !== 33 || scenario.size !== 31 || scenario.has(c.PREFIX + 'gift_cards.reload') || scenario.has(c.PREFIX + 'gift_cards.report_lost')) {
    throw new Error('Policies: sandbox allows all 33 tools, scenario all but gift_cards.reload and gift_cards.report_lost.');
  }
  for (const [what, schema] of [['seed', c.SEED], ['events', c.EVENT_SCHEMA]]) {
    const text = JSON.stringify(schema);
    if (/"\$ref"|"\$defs"/.test(text)) throw new Error('The ' + what + ' schema must be fully expanded (no $ref or $defs).');
  }
  const schemas = path.join(root, 'schemas');
  compile({type:'object', properties:{data:c.SEED, event:c.EVENT_SCHEMA}}, schemas);
  const valid = compile(c.EVENT_SCHEMA, schemas);
  const bad = c.EVENT_EXAMPLES.filter(e => !valid(e)).map(e => e.event_id);
  if (bad.length || c.EVENT_EXAMPLES.length !== 10) throw new Error('Proposal event examples do not validate: ' + bad.join(', '));
  if (c.EVENT_EXAMPLES.map(e => e.operation).sort().join() !== c.EVENTS.map(([n]) => n).sort().join()) throw new Error('The ten examples must cover the ten events.');
  for (const t of c.TOOLS.map(c.toolEntry)) {compile(t.inputSchema, root); compile(t.outputSchema, root);}
  if (reachable) {
    const runtimeText = fs.readFileSync(RUNTIME_VALIDATOR, 'utf8'), commonText = fs.readFileSync(path.join(root, 'src/common.cjs'), 'utf8');
    const block = runtimeText.slice(runtimeText.indexOf('const fs=require'), runtimeText.indexOf('module.exports={compile};'));
    const a = '// >>> runtime/contracts/schema-validator.cjs\n', b = '// <<< runtime/contracts/schema-validator.cjs';
    if (commonText.slice(commonText.indexOf(a) + a.length, commonText.indexOf(b)) !== block) throw new Error('src/common.cjs no longer holds runtime/contracts/schema-validator.cjs verbatim.');
  }
}

// contribution.json: the agent operations and accepted events follow the contracts; the rest is hand-written.
const contribution = readJson(path.join(root, 'contribution/contribution.json'));
contribution.interfaces = contribution.interfaces.map(i => i.interface_id !== 'agent-mcp' ? i
  : {...i, operations:c.TOOLS.map(t => ({name:t.name, effect:t.read_only ? 'read' : 'write', caller:'agent'}))});
contribution.events = {...contribution.events, accepts:c.EVENTS.map(([type]) => ({type, schema_ref:'schemas/events.schema.json', status:'implemented'}))};

const outputs = {
  'contribution/contribution.json':render(contribution),
  'schemas/seed.schema.json':render(c.SEED),
  'schemas/events.schema.json':render(c.EVENT_SCHEMA),
  'schemas/state.schema.json':render(stateSchema),
  'tools.json':render(c.TOOLS.map(c.toolEntry)),
  'fixtures/policies.json':render(c.POLICIES),
  'app.json':render({...manifest, event_types:c.EVENTS.map(([name]) => name)})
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
    if (!fs.existsSync(from)) {if (!fs.existsSync(file)) drift.push(rel); continue;}
    const bytes = fs.readFileSync(from);
    if (check) {if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) drift.push(rel);}
    else {fs.writeFileSync(file, bytes); written.push(rel);}
  }
  if (drift.length) throw new Error('Generated or copied contract files are out of date: ' + drift.join(', ') + '. Run node apps/mochadillo/scripts/build.cjs');
  return check ? [...Object.keys(outputs), ...Object.keys(COPIES)] : written;
}
module.exports = {build, COPIES};
if (require.main === module) {
  const check = process.argv.includes('--check');
  const files = build({check});
  console.log((check ? 'PASS contracts match (' : 'Wrote (') + 'validator: ' + (reachable ? 'runtime/contracts/schema-validator.cjs' : 'src/common.cjs copy') + '): ' + files.join(', '));
}
