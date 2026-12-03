'use strict';
// Shared plumbing for the examples, the GUI capture and the evidence scripts: JSON helpers, a check recorder,
// a temporary registry with an MCP client session, and a registry copy that serves the default seed.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const pkgDir = path.resolve(__dirname, '..'), root = path.resolve(pkgDir, '../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const {records} = require('../src/model.cjs');
const APP = 'quorumble', T = APP + '.';
const PERSON = 'person-leona', PERSON_NAME = 'Leona Marsh', ACCOUNT = 'acct-leona';
// The evaluation dataset's clock; fixtures/clock.json (2026-11-18) is the smoke fixture's.
const DATASET_CLOCK = '2026-11-30T08:30:00-06:00';

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(...parts), 'utf8'));
const writeJson = (file, value, indent = 2) => {
  const target = path.resolve(file), tmp = target + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, JSON.stringify(value, null, indent) + '\n'); fs.renameSync(tmp, target);
};
const tmpDir = prefix => fs.mkdtempSync(path.join(os.tmpdir(), prefix));
const snapshotVersion = async infra => (await infra.call('env.snapshot')).version;

// check(label, passed, detail?) appends {label, passed, detail?} to checks and reports a failure on stderr.
// With withItem the first argument is the item number and the entry starts with {item}.
function recorder(checks, withItem = false) {
  return (...args) => {
    const head = withItem ? {item:args.shift()} : {}, [label, passed, detail = null] = args;
    checks.push({...head, label, passed, ...(detail === null ? {} : {detail})});
    if (!passed) console.error('FAILED' + (withItem ? ' (' + head.item + ')' : '') + ': ' + label + (detail ? ' ' + JSON.stringify(detail) : ''));
  };
}

// A temporary copy of the package registry, a state directory and the MCP clients started against them.
function session(prefix, ClientClass = Client) {
  const dir = tmpDir(prefix), prepared = prepare(pkgDir), clients = [];
  const spawn = async c => {clients.push(c); await c.initialize(); return c;};
  return {dir, prepared, clients, spawn,
    start: (app, role, run, name, opts = {}) => spawn(new ClientClass(app, role, run, dir, name, {registry:prepared.registry, ...opts})),
    closeClients: () => Promise.allSettled(clients.map(c => c.close())),
    cleanup() {prepared.cleanup(); fs.rmSync(dir, {recursive:true, force:true});}};
}

// One empty account of another App (Mail, Calendar, Files, Contacts) for Leona: the load_seed pieces next to its data.
function accountBundle(datasetPath, appId, id, description) {
  const dataset = readJson(root, datasetPath);
  dataset.dataset_id = id; dataset.description = description; dataset.expected_counts = {records:0, assets:0};
  return {dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:id + '-assets', app_id:appId, dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}};
}
const accountBinding = (appId, accountId) => ({people:[{person_id:PERSON, name:PERSON_NAME}], accounts:[{app_id:appId, account_id:accountId, owner_person_id:PERSON}], objects:{}});
const policyFor = allow => ({scenario:{allow, constraints:{}}, sandbox:{allow, constraints:{}}});

// A registry copy of this App (without evidence/ and node_modules) in a temporary root. With seed 'default' its
// fixtures.seed is data/default-seed.json, the expected record count follows it and the registry starts at the
// dataset clock; with 'minimal' it keeps the smoke fixture and fixtures/clock.json.
function registryCopy(prefix, seed = 'default') {
  const tmp = tmpDir(prefix), copy = path.join(tmp, 'apps', APP);
  fs.cpSync(pkgDir, copy, {recursive:true, filter:src => !['evidence', 'node_modules'].includes(path.relative(pkgDir, src).split(path.sep)[0])});
  const manifest = readJson(copy, 'app.json');
  let initial_time = readJson(copy, 'fixtures/clock.json').initial_time;
  if (seed === 'default') {
    const dataset = readJson(copy, 'contribution/dataset.json'), data = readJson(copy, 'data/default-seed.json');
    manifest.fixtures = {...manifest.fixtures, seed:'data/default-seed.json'}; writeJson(path.join(copy, 'app.json'), manifest);
    dataset.expected_counts = {...dataset.expected_counts, records:records(data).length}; writeJson(path.join(copy, 'contribution/dataset.json'), dataset);
    const manifestFile = path.join(copy, 'data/manifest.json');
    initial_time = fs.existsSync(manifestFile) && readJson(manifestFile).clock ? readJson(manifestFile).clock : DATASET_CLOCK;
  }
  writeJson(path.join(tmp, 'registry.json'), {schema_version:1, initial_time, apps:[{app_id:APP, version:manifest.version, path:'apps/' + APP}]});
  return {tmp, registry:path.join(tmp, 'registry.json'), initial_time, cleanup:() => fs.rmSync(tmp, {recursive:true, force:true})};
}

module.exports = {Client, pkgDir, root, APP, T, PERSON, PERSON_NAME, ACCOUNT, DATASET_CLOCK, sha, same, readJson, writeJson, tmpDir, snapshotVersion, recorder, session,
  accountBundle, accountBinding, policyFor, registryCopy};
