'use strict';
// The default seed (data/default-seed.json) through real Core over MCP, the route an evaluation uses: Infra loads it with
// env.load_seed, a request_id and its own bundle (contribution/dataset.json with expected_counts.records set to the seed's
// record count); the load, a read and a write are timed and the exact request line is measured; examples/schedule.json is
// applied event by event with env.apply_event and each result is reported; the end state is compared with the outcome the
// generator computed in process (scripts/gen/schedule.cjs). Then the three slices of scripts/slice-seed.cjs load the same
// way in a fresh run. No --assembly. Exit 1 when a check fails.
//   node apps/mochadillo/examples/default-seed.cjs [evidence.json]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {performance} = require('node:perf_hooks');
const root = path.resolve(__dirname, '..');
const {Client} = require(require('../scripts/paths.cjs').runtime('client.cjs'));
const model = require('../src/model.cjs');
const {slice} = require('../scripts/slice-seed.cjs');
const schedule = require('../scripts/gen/schedule.cjs');

const T = 'mochadillo.', CLOCK = '2026-12-03T07:40:00-07:00';
const LINE_GATE = 2050000, LINE_LIMIT = 2 * 1024 * 1024, CALL_GATE_MS = 1000;
const SLICES = ['2025-06-30T20:00:00-06:00', '2026-01-15T20:00:00-07:00', '2026-07-01T20:00:00-06:00'];
const readJson = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const round = v => Math.round(v * 10) / 10;

// Core's driver with a longer timeout (each call reads and validates a state file of about 1.7 MB), recording the byte
// length of every request line it writes.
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
  return {value, ms:round(performance.now() - t)};
}
function bundleFor(seed) {
  const dataset = readJson('contribution/dataset.json');
  dataset.expected_counts = {records:model.records(seed).length, assets:0};
  return {dataset, catalog:readJson('contribution/assets.catalog.json'), blobs:{}};
}
// The schedule outcome as scripts/gen/schedule.cjs reports it, read from Core's state.
function outcomeOf(d) {
  const o420 = d.orders.find(x => x.order_id === 'ord-0420'), o421 = d.orders.find(x => x.order_id === 'ord-0421');
  return {gc_0002:d.gift_cards.find(g => g.gift_card_id === 'gc-0002').balance_cents, ord_0420:o420 ? o420.status : null, ord_0421:o421 ? o421.status : null,
    offers:d.offers.length, egifts:d.egifts.length, adjustments:d.ledger.filter(e => e.kind === 'adjusted').length};
}

async function run({output = null} = {}) {
  const checks = [], out = {generated_by:'apps/mochadillo/examples/default-seed.cjs', node:process.version, clock:CLOCK, checks};
  const check = (name, passed, detail = null) => {checks.push({name, passed:!!passed, ...(passed || detail === null ? {} : {detail})}); return passed;};
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mochadillo-default-seed-')), clients = [];
  const start = async (run, role) => {
    const d = new Driver('mochadillo', role, run, stateDir, 'mochadillo-default-seed-' + role, {registry:path.join(root, 'registry.json')});
    clients.push(d);
    await d.initialize();
    return d;
  };
  try {
    const seedBytes = fs.readFileSync(path.join(root, 'data/default-seed.json')), seed = JSON.parse(seedBytes);
    const events = readJson('examples/schedule.json');
    const expected = schedule.build(structuredClone(seed)).outcome;
    out.default_seed = {path:'data/default-seed.json', bytes:seedBytes.length, sha256:sha(seedBytes), records:model.records(seed).length};

    // ---- load ------------------------------------------------------------------------------------------------------------
    const RUN = 'default-seed-' + crypto.randomUUID().slice(0, 8);
    const infra = await start(RUN, 'infra'), agent = await start(RUN, 'agent');
    const v0 = (await infra.call('env.snapshot')).version;
    const loadArgs = {expected_version:v0, request_id:'default-seed-load', data:seed, virtual_now:CLOCK, bundle:bundleFor(seed)};
    const load = await timed(() => infra.call('env.load_seed', loadArgs));
    const L = load.value;
    out.load_seed = {status:L.status, loaded:L.loaded ?? null, message:L.message || null, quality_automated_pass:L.quality ? L.quality.automated_pass : null,
      failed_quality_checks:L.quality ? L.quality.checks.filter(x => x.status === 'fail').map(x => x.name) : null, request_line_bytes:infra.lastLineBytes,
      line_gate_bytes:LINE_GATE, line_limit_bytes:LINE_LIMIT, ms:load.ms, state_file_bytes:fs.statSync(path.join(stateDir, RUN, 'mochadillo.json')).size};
    check('env.load_seed loads the default seed with its own bundle (status ready, quality checks pass, every record loaded)',
      L.status === 'ready' && L.quality && L.quality.automated_pass === true && L.loaded === out.default_seed.records, out.load_seed);
    check('the env.load_seed request line is under ' + LINE_GATE + ' bytes', infra.lastLineBytes < LINE_GATE, {request_line_bytes:infra.lastLineBytes});
    const loadedData = JSON.stringify((await infra.call('env.snapshot')).snapshot.data);

    // ---- a read ------------------------------------------------------------------------------------------------------------
    const read = await timed(() => agent.call(T + 'account.get', {}));
    const acct = read.value.account || {};
    out.read = {tool:T + 'account.get', status:read.value.status, ms:read.ms, points:acct.points || null, open_orders:(acct.open_orders || []).length,
      cart_line_count:acct.cart_line_count ?? null};
    check('account.get reads the seed at its clock (624 points, empty cart, no open order)', read.value.status === 'ok' && acct.points && acct.points.balance === 624 &&
      acct.cart_line_count === 0 && out.read.open_orders === 0, out.read);

    // ---- the schedule ------------------------------------------------------------------------------------------------------
    let version = (await infra.call('env.snapshot')).version;
    out.schedule = {path:'examples/schedule.json', events:events.length, results:[]};
    const settle = fn => fn().catch(e => ({status:'error', message:e.message}));
    for (const event of events) {
      const r = await timed(() => settle(() => infra.call('env.apply_event', {expected_version:version, event:structuredClone(event)})));
      out.schedule.results.push({event_id:event.event_id, at:event.at, operation:event.operation.slice(T.length),
        ...(event.operation === T + 'user.acted' ? {acted:event.payload.operation.slice(T.length)} : {}), status:r.value.status, ms:r.ms,
        ...(r.value.status === 'committed' ? {} : {code:r.value.code || null, message:r.value.message || null})});
      if (r.value.status === 'committed') version = r.value.version;
    }
    const rejected = out.schedule.results.filter(x => x.status !== 'committed');
    check('all ' + events.length + ' scheduled events commit in at order', rejected.length === 0, rejected);
    const after = (await infra.call('env.snapshot')).snapshot;
    out.schedule.outcome = outcomeOf(after.data);
    out.schedule.virtual_now_after = after.virtual_now;
    check('the end state equals the outcome the generator computed in process', JSON.stringify(out.schedule.outcome) === JSON.stringify(expected), {core:out.schedule.outcome, generator:expected});

    // ---- a write (after the schedule, so it cannot shift the schedule's IDs or quote tokens) -----------------------------
    const write = await timed(() => settle(() => agent.call(T + 'cart.add_line', {item_id:'itm-drip', size:'M', options:[], removed:[], qty:1, expected_version:version,
      request_id:'default-seed-write'})));
    out.write = {tool:T + 'cart.add_line', status:write.value.status, ms:write.ms, message:write.value.message || null};
    check('cart.add_line commits after the schedule', write.value.status === 'committed', out.write);
    {
      const before = (await infra.call('env.snapshot')).version, rs = await timed(() => settle(() => infra.call('env.reset', {expected_version:before})));
      const snap = (await infra.call('env.snapshot')), back = JSON.stringify(snap.snapshot.data);
      out.reset = {status:rs.value.status, ms:rs.ms, version_before:before, version_after:snap.version, equals_loaded_seed:back === loadedData, data_bytes:Buffer.byteLength(back), virtual_now_after:snap.snapshot.virtual_now};
      check('env.reset returns the business data to the loaded seed byte for byte (new epoch)', rs.value.status === 'ready' && out.reset.equals_loaded_seed && snap.version.epoch === before.epoch + 1, out.reset);
    }

    const calls = [load.ms, read.ms, write.ms, ...out.schedule.results.map(x => x.ms)];
    out.max_call_ms = Math.max(...calls);
    check('every call (load, read, write, each event) takes under ' + CALL_GATE_MS + ' ms', out.max_call_ms < CALL_GATE_MS, {max_call_ms:out.max_call_ms});

    // ---- the three slices, each loaded the same way in a fresh run ------------------------------------------------------------
    const RUN2 = 'slices-' + crypto.randomUUID().slice(0, 8);
    const sInfra = await start(RUN2, 'infra'), sAgent = await start(RUN2, 'agent');
    out.slices = [];
    for (const clock of SLICES) {
      const t0 = performance.now(), cut = slice(clock), sliceMs = round(performance.now() - t0);
      const v = (await sInfra.call('env.snapshot')).version;
      const args = {expected_version:v, request_id:'slice-' + clock.slice(0, 10), data:cut.seed, virtual_now:clock, bundle:bundleFor(cut.seed)};
      const r = await timed(() => sInfra.call('env.load_seed', args));
      const line = sInfra.lastLineBytes;
      const got = r.value.status === 'ready' ? await sAgent.call(T + 'account.get', {}) : null;
      const row = {clock, seed_bytes:cut.bytes, records:cut.records, simulate_ms:sliceMs, request_line_bytes:line, status:r.value.status, loaded:r.value.loaded ?? null,
        quality_automated_pass:r.value.quality ? r.value.quality.automated_pass : null, ms:r.ms, ...(r.value.status === 'ready' ? {} : {message:r.value.message || null}),
        read:got && {status:got.status, points:got.account.points.balance, open_orders:got.account.open_orders.length}};
      out.slices.push(row);
      check('the ' + clock.slice(0, 10) + ' slice loads with env.load_seed and its own bundle, and account.get reads it',
        r.value.status === 'ready' && row.quality_automated_pass === true && row.loaded === cut.records && line < LINE_GATE && got && got.status === 'ok' && r.ms < CALL_GATE_MS, row);
    }

    out.passed = checks.every(x => x.passed);
    const json = JSON.stringify(out, null, 1) + '\n';
    if (/"\/(home|tmp|Users|var)\//.test(json) || json.includes(stateDir)) throw new Error('The report would contain an absolute path');
    if (output) fs.writeFileSync(output, json);
    return out;
  } finally {
    await Promise.allSettled(clients.map(d => d.close()));
    fs.rmSync(stateDir, {recursive:true, force:true});
  }
}

if (require.main === module) {
  run({output:process.argv[2] || null}).then(r => {
    console.log(JSON.stringify(r, null, 1));
    console.log((r.passed ? 'PASS' : 'FAIL') + ': default seed ' + r.default_seed.bytes + ' B, ' + r.default_seed.records + ' records; load_seed line ' + r.load_seed.request_line_bytes +
      ' B in ' + r.load_seed.ms + ' ms; account.get ' + r.read.ms + ' ms; cart.add_line ' + r.write.ms + ' ms; ' +
      r.schedule.results.filter(x => x.status === 'committed').length + '/' + r.schedule.events + ' events committed; slices ' +
      r.slices.map(x => x.clock.slice(0, 10) + ' ' + x.seed_bytes + ' B ' + x.status).join(', ') + '; ' + r.checks.filter(x => x.passed).length + '/' + r.checks.length + ' checks');
    process.exit(r.passed ? 0 : 1);
  }).catch(e => {console.error(e.stack || e); process.exit(1);});
}
module.exports = {run};
