'use strict';
// Plumbing for examples/connected.cjs and examples/permissions-check.cjs: JSON helpers, a check recorder, a disposable registry copy
// with MCP clients over the real runtime, one-account bundles for the other Apps, and path scrubbing for evidence files.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const pkgDir = path.resolve(__dirname, '..'), root = path.resolve(pkgDir, '../..');
const {Client} = require(path.join(root, 'runtime/client.cjs'));
const {prepare} = require(path.join(root, 'runtime/prepare.cjs'));
const APP = 'nomnibus', T = APP + '.', PERSON = 'person-iris', PERSON_NAME = 'Iris Kowalski', ACCOUNT = 'acct-iris';

const sha = value => crypto.createHash('sha256').update(typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value)).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const readJson = (...parts) => JSON.parse(fs.readFileSync(path.join(...parts), 'utf8'));
function writeJson(file, value) {
  const target = path.resolve(file), tmp = target + '.tmp-' + process.pid;
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(tmp, target);
}
const snapshotVersion = async infra => (await infra.call('env.snapshot')).version;

// check([item,] label, passed, detail?) appends {item?, label, passed, detail?} and reports a failure on stderr.
function recorder(checks, withItem = false) {
  return (...args) => {
    const head = withItem ? {item:args.shift()} : {}, [label, passed, detail = null] = args;
    checks.push({...head, label, passed:!!passed, ...(detail === null ? {} : {detail})});
    if (!passed) console.error('FAILED' + (withItem ? ' (' + head.item + ')' : '') + ': ' + label + (detail ? ' ' + JSON.stringify(detail) : ''));
  };
}
// A registry copy of this package, a state directory and the MCP clients started against them.
function session(prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix)), prepared = prepare(pkgDir), clients = [];
  const spawn = async c => {clients.push(c); await c.initialize(); return c;};
  return {dir, spawn,
    start:(app, role, run, name, opts = {}) => spawn(new Client(app, role, run, dir, name, {registry:prepared.registry, ...opts})),
    closeClients:() => Promise.allSettled(clients.map(c => c.close())),
    cleanup() {prepared.cleanup(); fs.rmSync(dir, {recursive:true, force:true});}};
}
// The env.load_seed pieces for one account of an App: its dataset descriptor with this account's record count and an empty asset catalog.
function accountBundle(datasetPath, appId, id, description, records) {
  const dataset = readJson(root, datasetPath);
  Object.assign(dataset, {dataset_id:id, description, expected_counts:{records, assets:0}});
  return {dataset, catalog:{schema_version:'pale.asset-catalog.v1', catalog_id:id + '-assets', app_id:appId, dataset_ref:'dataset.json', assets:[], extensions:[]}, blobs:{}};
}
const accountBinding = (appId, accountId) => ({people:[{person_id:PERSON, name:PERSON_NAME}], accounts:[{app_id:appId, account_id:accountId, owner_person_id:PERSON}], objects:{}});
const policyFor = (allow, constraints = {}) => ({scenario:{allow, constraints}, sandbox:{allow, constraints}});

// Evidence carries no machine paths or host names: known directories become placeholders; anything left is reported as a leak.
function clean(value, dirs) {
  let text = JSON.stringify(value);
  for (const [dir, label] of dirs) if (dir) text = text.split(dir).join(label);
  if (os.hostname().length >= 4) text = text.split(os.hostname()).join('<host>');
  return {value:JSON.parse(text), leaks:text.match(/\/(?:home|tmp|var|scratch|private)\/[^"\s]*/g) || []};
}
const scrubDirs = stateDir => [[stateDir, '<state-dir>'], [os.tmpdir(), '<tmp>'], [root, '.'], [os.homedir(), '<home>']];

module.exports = {Client, pkgDir, root, APP, T, PERSON, PERSON_NAME, ACCOUNT, sha, same, readJson, writeJson, snapshotVersion, recorder, session, accountBundle,
  accountBinding, policyFor, clean, scrubDirs};
