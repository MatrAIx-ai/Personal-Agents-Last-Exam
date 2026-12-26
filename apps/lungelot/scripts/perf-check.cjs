'use strict';
// Performance gate: each seed of scripts/paths.cjs SEEDS is loaded through real Core
// over MCP with env.load_seed, its clock (virtual_now), a request_id and its own bundle; the request line is measured and
// every read, env.snapshot, a digital-key check-in, a quoted cancellation and one committing event are timed under the
// sandbox profile. Gate: every call answered ok or committed in under 1 s, the load_seed line under 1,900,000 bytes. A
// seed file that does not exist yet is reported as not_run.
//   node apps/lungelot/scripts/perf-check.cjs
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {performance} = require('node:perf_hooks');
const paths = require('./paths.cjs');
const {Client} = require(paths.runtime('client.cjs'));
const model = require('../src/model.cjs');
const root = paths.PACKAGE, LINE_GATE = 1900000, CALL_GATE_MS = 1000;
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const READS = [['account.get', {}], ['agreement.get', {with_document:true}], ['billing.list', {}], ['billing.schedule', {}], ['billing.receipt', {id:'chg-20261105'}],
  ['plan.quote', {kind:'downgrade'}], ['freeze.list', {}], ['freeze.quote', {}], ['cancel.quote', {}], ['guests.list', {}],
  ['household.list', {}], ['visits.list', {}], ['clubs.list', {}], ['notices.list', {}], ['pt.list', {}], ['pt.slots', {}], ['pt.ics', {id:'pts-nadia-20261124'}]];

// Core's driver with a longer timeout, recording the byte length of every request line it writes.
class Driver extends Client {
  request(method, params = {}) {
    return new Promise((resolve, reject) => {
      if (this.closed) return reject(new Error('MCP process is unavailable'));
      const id = ++this.seq, line = JSON.stringify({jsonrpc:'2.0', id, method, params}) + '\n';
      this.lastLineBytes = Buffer.byteLength(line);
      const timer = setTimeout(() => {this.pending.delete(id); reject(new Error('MCP request timed out: ' + method));}, 120000);
      this.pending.set(id, {resolve, reject, timer});
      this.child.stdin.write(line, e => {if (e) {clearTimeout(timer); this.pending.delete(id); reject(e);}});
    });
  }
}
async function timed(label, fn, rows) {
  const t = performance.now(), value = await fn(), ms = Math.round((performance.now() - t) * 10) / 10;
  rows.push({call:label, status:value.status, ms, message:value.message || null});
  return value;
}

async function checkSeed(name) {
  const spec = paths.SEEDS[name];
  if (!fs.existsSync(path.join(root, spec.file))) return {seed:name, file:spec.file, status:'not_run', reason:'seed file not generated yet'};
  const seed = readJson(spec.file), dataset = readJson('contribution/dataset.json');
  dataset.expected_counts = {records:model.records(seed).length, assets:0};
  const bundle = {dataset, catalog:readJson('contribution/assets.catalog.json'), blobs:{}};
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lungelot-perf-')), run = 'perf-' + name + '-' + process.pid, clients = [], rows = [];
  const start = async role => {
    const d = new Driver('lungelot', role, run, stateDir, 'lungelot-perf-' + role, {registry:path.join(root, 'registry.json'), ...(role === 'infra' ? {initialProfile:'sandbox'} : {})});
    clients.push(d);
    await d.initialize();
    return d;
  };
  const out = {seed:name, file:spec.file, clock:spec.clock, bytes:Buffer.byteLength(JSON.stringify(seed)), records:model.records(seed).length, calls:rows};
  try {
    const infra = await start('infra'), agent = await start('agent'), snap0 = await infra.call('env.snapshot');
    const load = await timed('env.load_seed', () => infra.call('env.load_seed', {expected_version:snap0.version, request_id:'perf-load', data:seed, virtual_now:spec.clock, bundle}), rows);
    out.load_seed_line_bytes = infra.lastLineBytes;
    if (load.status !== 'ready') return {...out, passed:false};
    for (const [tool, args] of READS) await timed('lungelot.' + tool, () => agent.call('lungelot.' + tool, args), rows);
    let v = (await timed('env.snapshot', () => infra.call('env.snapshot'), rows)).version;
    const key = await timed('lungelot.visits.check_in', () => agent.call('lungelot.visits.check_in', {id:'club-riverside', member_id:'mbr-nadia', expected_version:v,
      request_id:'perf-key'}), rows);
    v = key.version || v;
    const quote = await timed('lungelot.cancel.quote', () => agent.call('lungelot.cancel.quote', {}), rows);
    if (quote.quote_id) {
      const req = await timed('lungelot.cancel.request', () => agent.call('lungelot.cancel.request', {quote_id:quote.quote_id, expected_version:v, request_id:'perf-cancel'}), rows);
      v = req.version || v;
    }
    const event = {event_id:'perf-evt-' + name, at:spec.clock, operation:'lungelot.checkin.recorded', payload:{checkin_id:'chk-isla-perf', member_id:'mbr-isla', club_id:'club-riverside'}};
    await timed('env.apply_event', () => infra.call('env.apply_event', {expected_version:v, event}), rows);
    out.state_file_bytes = fs.statSync(path.join(stateDir, run, 'lungelot.json')).size;
    out.passed = out.load_seed_line_bytes < LINE_GATE && rows.every(r => (r.status === 'ok' || r.status === 'committed' || r.status === 'ready') && r.ms < CALL_GATE_MS);
    return out;
  } finally {
    await Promise.allSettled(clients.map(d => d.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
}

async function run() {
  const seeds = [];
  for (const name of Object.keys(paths.SEEDS)) seeds.push(await checkSeed(name));
  return {generated_by:'apps/lungelot/scripts/perf-check.cjs', node:process.version, line_gate_bytes:LINE_GATE, call_gate_ms:CALL_GATE_MS, seeds,
    passed:seeds.every(s => s.passed === true)};
}

if (require.main === module) {
  run().then(r => {
    console.log(JSON.stringify(r, null, 1));
    console.log((r.passed ? 'PASS' : 'FAIL') + ' perf: ' + r.seeds.map(s => s.seed + ' ' + (s.status === 'not_run' ? 'not_run' : (s.passed ? 'passed' : 'failed') + ', ' +
      s.load_seed_line_bytes + ' B line, slowest ' + Math.max(...s.calls.map(x => x.ms)) + ' ms')).join('; '));
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error(e.stack || e); process.exit(1);});
}
module.exports = {run, READS};
