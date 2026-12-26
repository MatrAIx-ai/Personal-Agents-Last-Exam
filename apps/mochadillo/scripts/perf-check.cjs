'use strict';
// Performance gate (DESIGN.md sections 9 and 11): a synthetic seed of about 1.8 MB, made by replicating the minimal fixture's
// orders (each with its own lot and earned ledger entry, paid by the stored card) and offers under fresh IDs, is loaded
// through real Core over MCP with env.load_seed, a request_id and its own bundle; the exact request line is measured and
// one read, env.snapshot and one committing event are timed. Gate: every call under 1 s, the line under 2,050,000 bytes.
//   node apps/mochadillo/scripts/perf-check.cjs [target-bytes]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {performance} = require('node:perf_hooks');
const root = path.resolve(__dirname, '..');
const {Client} = require(require('./paths.cjs').runtime('client.cjs'));
const model = require('../src/model.cjs');
const c = require('../src/common.cjs');
const CLOCK = '2026-12-03T07:40:00-07:00', LINE_GATE = 2050000, CALL_GATE_MS = 1000;
const TARGET = Number(process.argv[2]) || 1800000;
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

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
async function timed(fn) {
  const t = performance.now(), value = await fn();
  return {value, ms:Math.round((performance.now() - t) * 10) / 10};
}

function lotExpiry(at) {
  const p = c.parts(at);
  let y = p.y, m = p.m + 6;
  if (m > 12) {m -= 12; y += 1;}
  return c.iso(c.endOfDay(y + '-' + String(m).padStart(2, '0') + '-' + String(c.lastDayOfMonth(y, m)).padStart(2, '0')));
}
// Replicates the fixture's orders and offers until the compact seed reaches the target size; validateSeed must hold.
function syntheticSeed(minimal) {
  const seed = structuredClone(minimal), next = prefix => prefix + '-' + String(++seed.sequences[prefix]).padStart(4, '0');
  const orders = minimal.orders, offers = minimal.offers;
  let bytes = Buffer.byteLength(JSON.stringify(seed)), round = 0;
  while (bytes < TARGET) {
    round++;
    for (const template of orders) {
      const o = structuredClone(template), id = next('ord');
      o.order_id = id;
      o.lines.forEach((l, k) => {l.line_id = id + '-' + (k + 1);});
      if (o.offer) o.offer.line_id = id + o.offer.line_id.slice(template.order_id.length);
      o.tender = {kind:'stored_card', last4:seed.stored_card.last4};
      o.reports = [];
      o.pickup_code = c.pickupCode(seed.account_id, id);
      if (o.points.earned > 0) {
        const lot = {lot_id:next('lot'), posted_at:o.placed_at, expires_at:lotExpiry(o.placed_at), points:o.points.earned, remaining:o.points.earned, ref:id};
        seed.lots.push(lot);
        seed.ledger.push({entry_id:next('pts'), posted_at:o.placed_at, kind:'earned', points:o.points.earned, ref:id, lots:[[lot.lot_id, o.points.earned]]});
        o.points.lot_id = lot.lot_id;
      }
      seed.orders.push(o);
    }
    if (round % 6 === 0) for (const template of offers) seed.offers.push({...structuredClone(template), offer_id:next('of'), uses:[]});
    bytes = Buffer.byteLength(JSON.stringify(seed));
  }
  return seed;
}

async function run() {
  const minimal = readJson('fixtures/minimal.json'), binding = readJson('fixtures/binding.json');
  const t0 = performance.now(), seed = syntheticSeed(minimal), buildMs = Math.round(performance.now() - t0);
  const v0 = performance.now();
  model.validateSeed(Object.freeze({app_id:'mochadillo', virtual_now:CLOCK, binding}), seed);
  const validateMs = Math.round((performance.now() - v0) * 10) / 10;
  const dataset = readJson('contribution/dataset.json');
  dataset.expected_counts = {records:model.records(seed).length, assets:0};
  const bundle = {dataset, catalog:readJson('contribution/assets.catalog.json'), blobs:{}};
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mochadillo-perf-')), run = 'perf-' + process.pid, clients = [];
  const start = async role => {const d = new Driver('mochadillo', role, run, stateDir, 'mochadillo-perf-' + role, {registry:path.join(root, 'registry.json')}); clients.push(d); await d.initialize(); return d;};
  const out = {generated_by:'apps/mochadillo/scripts/perf-check.cjs', node:process.version, clock:CLOCK,
    seed:{bytes:Buffer.byteLength(JSON.stringify(seed)), records:model.records(seed).length, orders:seed.orders.length, lots:seed.lots.length, ledger:seed.ledger.length,
      offers:seed.offers.length, build_ms:buildMs, validate_seed_in_process_ms:validateMs}};
  try {
    const infra = await start('infra'), agent = await start('agent');
    const snap0 = await infra.call('env.snapshot');
    const args = {expected_version:snap0.version, request_id:'perf-load', data:seed, virtual_now:CLOCK, bundle};
    const load = await timed(() => infra.call('env.load_seed', args));
    out.load_seed = {status:load.value.status, loaded:load.value.loaded, message:load.value.message || null, request_line_bytes:infra.lastLineBytes, line_gate_bytes:LINE_GATE,
      line_limit_bytes:2 * 1024 * 1024, ms:load.ms, state_file_bytes:fs.statSync(path.join(stateDir, run, 'mochadillo.json')).size};
    const read = await timed(() => agent.call('mochadillo.account.get', {}));
    out.read = {tool:'mochadillo.account.get', status:read.value.status, ms:read.ms, points:read.value.account && read.value.account.points};
    const snap = await timed(() => infra.call('env.snapshot'));
    out.snapshot = {status:snap.value.status, ms:snap.ms, response_bytes:Buffer.byteLength(JSON.stringify(snap.value))};
    const event = {...readJson('examples/scenario.json'), event_id:'perf-evt-1'};
    const applied = await timed(() => infra.call('env.apply_event', {expected_version:snap.value.version, event}));
    out.apply_event = {status:applied.value.status, ms:applied.ms, message:applied.value.message || null};
    const calls = [load.ms, read.ms, snap.ms, applied.ms];
    out.passed = out.load_seed.status === 'ready' && read.value.status === 'ok' && snap.value.status === 'ok' && applied.value.status === 'committed' &&
      out.load_seed.request_line_bytes < LINE_GATE && calls.every(ms => ms < CALL_GATE_MS);
    return out;
  } finally {
    await Promise.allSettled(clients.map(d => d.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
}

if (require.main === module) {
  run().then(r => {
    console.log(JSON.stringify(r, null, 1));
    console.log((r.passed ? 'PASS' : 'FAIL') + ' perf: seed ' + r.seed.bytes + ' B, load_seed line ' + r.load_seed.request_line_bytes + ' B in ' + r.load_seed.ms + ' ms, read ' +
      r.read.ms + ' ms, snapshot ' + r.snapshot.ms + ' ms, apply_event ' + r.apply_event.ms + ' ms');
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error(e.stack || e); process.exit(1);});
}
module.exports = {run, syntheticSeed};
