'use strict';
// Renders the generated contract files from scripts/contracts.cjs and copies the provided schemas. Run after editing contracts:
//   node apps/quorumble/scripts/build.cjs            (write)
//   node apps/quorumble/scripts/build.cjs --check    (fail on drift; used by the business tests)
// The Mail wire schemas are byte-identical copies of examples/apps/mail/schemas; the asset, bundle, dataset and quality
// contracts are copies of runtime/contracts/schemas. A copy is checked only where its source exists: the verifier's
// temporary package copy has no runtime/ and holds Mail only when run with --with examples/apps/mail.
const fs = require('node:fs'), path = require('node:path');
const c = require('./contracts.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const {root, readJson, has} = require('./lib.cjs');
const manifest = readJson(path.join(root, 'app.json'));
const render = value => JSON.stringify(value, null, 2) + '\n';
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
const MAIL_COPIES = ['router-message', 'email-payload'];
const PROVIDED_COPIES = ['resources', 'bundle', 'asset-catalog', 'asset-descriptor', 'attachment-transfer', 'dataset', 'quality'];
const firstDir = (...dirs) => dirs.find(d => fs.existsSync(d)) || null;
const mailDir = firstDir(path.join(root, '../../examples/apps/mail/schemas'), path.join(root, '../mail/schemas'));
const providedDir = firstDir(path.join(root, '../../runtime/contracts/schemas'));

function checkContracts() {
  const reads = c.TOOLS.filter(t => t.read_only).length, writes = c.TOOLS.length - reads;
  if (reads !== 15 || writes !== 9 || c.EVENTS.length !== 11) throw new Error('Expected 15 reads, 9 writes and 11 events; found ' + reads + ', ' + writes + ', ' + c.EVENTS.length + '.');
  const names = c.EVENTS.map(([name]) => name);
  const unlisted = names.filter(name => !(c.EVENT_REJECTIONS[name] || []).length && !c.SCHEMA_ONLY_EVENTS.includes(name));
  const mislisted = c.SCHEMA_ONLY_EVENTS.filter(name => !names.includes(name) || (c.EVENT_REJECTIONS[name] || []).length);
  if (unlisted.length || mislisted.length || c.SCHEMA_ONLY_EVENTS.join() !== c.PREFIX + 'org.updated') throw new Error('Every event needs refusal codes except org.updated, which is schema-only: ' + [...unlisted, ...mislisted].join(', ') + '.');
  if (names.some(name => !c.EVENT_ACTORS[name])) throw new Error('Every event needs an actor.');
  const {sandbox, scenario} = c.POLICIES;
  if (sandbox.allow.length !== 24 || scenario.allow.length !== 22) throw new Error('Expected policies of 24 (sandbox) and 22 (scenario) tools; found ' + sandbox.allow.length + ' and ' + scenario.allow.length + '.');
  const valid = compile(c.EVENT_SCHEMA, path.join(root, 'schemas'));
  const bad = c.EVENT_EXAMPLES.filter(e => !valid(e)).map(e => e.event_id);
  if (bad.length || c.EVENT_EXAMPLES.length !== 11 || new Set(c.EVENT_EXAMPLES.map(e => e.operation)).size !== 11) throw new Error('Proposal event examples do not validate: ' + bad.join(', '));
}
const outputs = {
  'schemas/seed.schema.json':render(c.SEED),
  'schemas/events.schema.json':render(c.EVENT_SCHEMA),
  'schemas/state.schema.json':render(stateSchema),
  'tools.json':render(c.TOOLS.map(c.toolEntry)),
  'fixtures/policies.json':render(c.POLICIES),
  'app.json':render({...manifest, event_types:c.EVENTS.map(([name]) => name)})
};
const copies = [[mailDir, MAIL_COPIES], [providedDir, PROVIDED_COPIES]].flatMap(([dir, list]) => list.map(n => [n + '.schema.json', dir]));
function build({check = false} = {}) {
  checkContracts();
  const drift = [], skipped = [];
  for (const [rel, text] of Object.entries(outputs)) {
    const file = path.join(root, rel);
    if (check) {if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) drift.push(rel);}
    else fs.writeFileSync(file, text);
  }
  for (const [name, dir] of copies) {
    const file = path.join(root, 'schemas', name);
    if (!dir) {
      if (!check) throw new Error('Cannot copy schemas/' + name + ': run the build from the repository work tree.');
      skipped.push(name);
      continue;
    }
    const bytes = fs.readFileSync(path.join(dir, name));
    if (check) {if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) drift.push('schemas/' + name);}
    else fs.writeFileSync(file, bytes);
  }
  if (drift.length) throw new Error('Generated or copied contract files are out of date: ' + drift.join(', ') + '. Run node apps/quorumble/scripts/build.cjs');
  return {files:[...Object.keys(outputs), ...copies.filter(([n]) => !skipped.includes(n)).map(([n]) => 'schemas/' + n)], skipped};
}
module.exports = {build, checkContracts};
if (require.main === module) {
  const {files, skipped} = build({check:has('--check')});
  console.log((has('--check') ? 'Contracts match: ' : 'Wrote: ') + files.join(', ') + (skipped.length ? '. Not checked (source absent): ' + skipped.join(', ') : ''));
}
