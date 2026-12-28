'use strict';
// Real MCP checks on the public runtime: the Agent cannot reach Infra
// operations; stale, repeated and conflicting writes; a rejected event rolls
// back completely; history loads at several stages of a story; and reset
// restores the loaded baseline. From a public checkout:
//   node --test apps/hushgrove/tests/mcp.integration.cjs
// Set HUSHGROVE_EVIDENCE=1 to write evidence/reports/mcp-integration.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const app = path.resolve(__dirname, '..'), root = path.resolve(app, '../..');
const available = fs.existsSync(path.join(root, 'runtime/client.cjs'));
const {build} = require('../scripts/generate-dataset.cjs');
const report = {checks:[], stages:[]};
const check = (name, ok) => { assert.ok(ok, name); report.checks.push(name); };
const read = file => JSON.parse(fs.readFileSync(path.join(app, file), 'utf8'));

async function connect(dir, run) {
  const {Client} = require(path.join(root, 'runtime/client.cjs')), registry = path.join(app, 'registry.local.json'), clients = [];
  const open = async (role, extra = {}) => { const c = new Client('hushgrove', role, run, dir, 'hushgrove-mcp-' + role, {registry, ...extra}); clients.push(c); await c.initialize(); return c; };
  const infra = await open('infra', {initialProfile:'sandbox'}), agent = await open('agent');
  return {infra, agent, close:() => Promise.allSettled(clients.map(c => c.close()))};
}
const load = async (infra, data, binding, now, id) => infra.call('env.load_seed', {expected_version:(await infra.call('env.snapshot')).version,
  request_id:id, data, binding, virtual_now:now});

test('the Agent connection lists no Infra operation and cannot call one', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-mcp-')), c = await connect(dir, 'mcp-roles');
  try {
    const names = (await c.agent.request('tools/list')).result.tools.map(t => t.name);
    check('The Agent sees the 26 business tools', names.length === 26 && names.every(n => n.startsWith('hushgrove.')));
    for (const op of ['env.load_seed', 'env.apply_event', 'env.reset', 'env.snapshot', 'env.event_status', 'env.validate_bundle', 'env.advance_time']) {
      check('The Agent cannot call ' + op, (await c.agent.call(op, {})).status === 'permission_denied');
    }
  } finally { await c.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test('stale, repeated and conflicting writes, a failed verification that still commits, and rollback of a rejected event', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-mcp-')), c = await connect(dir, 'mcp-writes');
  try {
    check('The smoke fixture loads through Infra', (await load(c.infra, read('fixtures/minimal.json'), read('fixtures/binding.json'), read('fixtures/minimal.clock.json').initial_time, 'w-load')).status === 'ready');
    const v0 = (await c.agent.call('hushgrove.account.get')).version;
    const args = {expected_version:v0, request_id:'mcp-add-1', kind:'name', value:'Ada B. Quenby'};
    const first = await c.agent.call('hushgrove.identifier.add', args);
    check('A write commits with a new version and the created ID', first.status === 'committed' && first.id === 'idf-6' && first.version.revision === v0.revision + 1);
    const again = await c.agent.call('hushgrove.identifier.add', args);
    check('The same request_id and arguments return the first result', again.duplicate === true && again.id === 'idf-6');
    check('The same request_id with other arguments is an idempotency conflict', (await c.agent.call('hushgrove.identifier.add', {...args, value:'Someone Else'})).status === 'idempotency_conflict');
    check('An old expected_version is stale', (await c.agent.call('hushgrove.identifier.add', {...args, request_id:'mcp-add-2', value:'Ada C. Quenby'})).status === 'stale_version');
    const v1 = (await c.agent.call('hushgrove.account.get')).version;
    const miss = await c.agent.call('hushgrove.identity.verify', {expected_version:v1, request_id:'mcp-verify-1', legal_name:'Ada Q', date_of_birth:'1979-11-03', address:'77 Fennel Court, Ashby Cross, Norhaven 90311'});
    check('A mismatched verification commits its attempt and reports not_matched', miss.status === 'committed' && miss.result === 'not_matched' && miss.version.revision === v1.revision + 1);
    const refused = await c.agent.call('hushgrove.complaint.file', {expected_version:miss.version, request_id:'mcp-cp-1', target:'di-br-01-1', ground:'missed_deadline', statement:'Early.'});
    check('An App refusal returns its code and changes no version', refused.status === 'not_overdue' && (await c.agent.call('hushgrove.account.get')).version.revision === miss.version.revision);
    const before = await c.infra.call('env.snapshot');
    const bad = await c.infra.call('env.apply_event', {expected_version:before.version, event:{event_id:'mcp-evt-1', at:'2026-04-20T10:00:00-07:00',
      operation:'hushgrove.broker.responded', payload:{response_id:'rsp-x', target:{kind:'deletion_item', broker_id:'br-02'}, outcome:'no_record_found'}}});
    const after = await c.infra.call('env.snapshot');
    check('A rejected event names its code and leaves data, version and clock unchanged', bad.status === 'invalid_transition' &&
      JSON.stringify(after.snapshot.data) === JSON.stringify(before.snapshot.data) && after.snapshot.virtual_now === before.snapshot.virtual_now);
    const backwards = await c.infra.call('env.apply_event', {expected_version:before.version, event:{event_id:'mcp-evt-2', at:'2026-03-01T10:00:00-08:00',
      operation:'hushgrove.broker.rechecked', payload:{report_id:'rck-x', broker_id:'br-02', result:'none_found'}}});
    check('An event before the App clock is rejected', backwards.status === 'invalid_event');
    const shape = await c.infra.call('env.apply_event', {expected_version:before.version, event:{event_id:'mcp-evt-3', at:'2026-04-20T10:00:00-07:00',
      operation:'hushgrove.broker.rechecked', payload:{report_id:'rck-y', broker_id:'br-02', result:'maybe'}}});
    check('A payload outside the event schema is invalid_arguments', shape.status === 'invalid_arguments');
  } finally { await c.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test('history loads at four stages of the nell story, and reset restores each loaded baseline', {skip:!available}, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hushgrove-mcp-')), c = await connect(dir, 'mcp-history');
  try {
    const stages = [['before submission', '2026-03-01T12:00:00-08:00'], ['waiting for information', '2026-03-22T12:00:00-07:00'],
      ['complaint decided', '2026-04-21T12:00:00-07:00'], ['end of the window', '2026-12-31T18:00:00-08:00']];
    for (const [name, at] of stages) {
      const files = build({asOf:at, only:'nell'}), data = JSON.parse(files['nell/seed.json']), binding = JSON.parse(files['nell/binding.json']);
      check(name + ': the seed loads', (await load(c.infra, data, binding, at, 'h-' + at)).status === 'ready');
      const account = await c.agent.call('hushgrove.account.get'), deletion = await c.agent.call('hushgrove.deletion.get');
      check(name + ': the clock is the stage\'s instant', account.now === at);
      const counts = deletion.counts;
      report.stages.push({stage:name, at, items:deletion.items.length, counts, complaints:(await c.agent.call('hushgrove.complaints.list')).complaints.length});
      if (name === 'before submission') check(name + ': no deletion request yet', deletion.request === null);
      if (name === 'waiting for information') check(name + ': br-07 waits for information', deletion.items.find(i => i.broker_id === 'br-07').derived_status === 'info_requested');
      if (name === 'complaint decided') check(name + ': br-21 was directed to comply', deletion.items.find(i => i.id === 'di-br-21-1').directed?.complaint_id === 'cp-1');
      const v = account.version;
      await c.agent.call('hushgrove.identifier.add', {expected_version:v, request_id:'h-add-' + at, kind:'name', value:'Stage Change ' + report.stages.length});
      const changed = await c.infra.call('env.snapshot');
      const reset = await c.infra.call('env.reset', {expected_version:changed.version});
      const restored = await c.infra.call('env.snapshot');
      check(name + ': reset restores the loaded baseline and clock', reset.status === 'ready' && JSON.stringify(restored.snapshot.data) === JSON.stringify(data) &&
        restored.snapshot.virtual_now === at && restored.version.epoch > changed.version.epoch);
    }
  } finally { await c.close(); fs.rmSync(dir, {recursive:true, force:true}); }
});

test.after(() => {
  if (!process.env.HUSHGROVE_EVIDENCE || !report.checks.length) return;
  const file = path.join(app, 'evidence/reports/mcp-integration.json');
  fs.mkdirSync(path.dirname(file), {recursive:true});
  fs.writeFileSync(file, JSON.stringify({schema:'hushgrove.mcp-integration.v1', hushgrove:'1.0.0', runtime:require(path.join(root, 'runtime/package.json')).version,
    node:process.version, checks:report.checks, stages:report.stages}, null, 2) + '\n');
});
