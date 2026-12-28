#!/usr/bin/env node
'use strict';
// Loads every seed of the full-window evaluation dataset (datasets/full-window/seeds, a month each) into the public
// reference runtime at its own clock and reads it back through the App's MCP tools, so that the coverage report counts
// data an Agent can actually reach:
//   - Infra env.load_seed with the seed's clock (clocks.json) as virtual_now, and the size of that request against
//     Core's 2 MiB limit for one MCP message;
//   - every forecast office with its points' newest report and forecast (offices.get), every place (places.search), every
//     issuance of the account's places (forecast.issuances), the earlier ones read back by their ID from their own first
//     hour and day, not from the clock;
//   - every text product with its text (products.list), the nation's hazards (hazards.get) and the pictures of the clock;
//   - every alert thread of the seed through rainshadow.alerts.list over the whole window (no place named), each
//     opened with rainshadow.alerts.get; the acknowledgements;
//   - the account's watches, notices (a dozen of each seed opened by their ID) and saved places, the newest observation at every
//     station and the three days before it at the account's;
//   - across the seeds, month by month, the issuances and alert messages that datasets/full-window/coverage.json counts;
//   - on the default seed, one write on the loaded data, and reset back to the loaded data and clock.
//
//   node tests/dataset.integration.cjs --runtime DIR [--report FILE]
//
// DIR is the `runtime` directory of a public PALE checkout. Nothing else outside this package is read.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const appDir = path.resolve(__dirname, '..'), dir = path.join(appDir, 'datasets/full-window');
const { localDate } = require('../src/util.cjs');

function options() {
  const out = { runtime: process.env.PALE_RUNTIME_ROOT };
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i], value = process.argv[i + 1];
    if (!['--runtime', '--report'].includes(key) || !value) return null;
    out[key.slice(2)] = value;
  }
  return out.runtime ? out : null;
}
function runtimeAt(dirName) {
  const root = path.resolve(dirName);
  try { const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); return pkg.name === '@pale/app-runtime' ? { root, version: pkg.version } : null; } catch { return null; }
}
const opts = options(), runtime = opts && runtimeAt(opts.runtime);
if (!runtime) {
  console.error('Usage: node tests/dataset.integration.cjs --runtime DIR [--report FILE]\nDIR must be the runtime directory of a public PALE checkout (package @pale/app-runtime).');
  process.exit(2);
}
const { prepare } = require(path.join(runtime.root, 'prepare.cjs')), { Client } = require(path.join(runtime.root, 'client.cjs'));
const A = 'rainshadow.', TZ = 'America/Denver', LIMIT = 2 * 1024 * 1024;
const monthOf = value => localDate(Date.parse(value), TZ).slice(0, 7);
// The six points the account lives among: the whole window is held for them.
const ACCOUNT = new Set(['pl-granby', 'pl-rocky-mountain-airport', 'pl-copper-mountain', 'pl-san-francisco-airport', 'pl-oakland-airport', 'pl-livermore-airport']);
const WINDOW = { start: '2024-12-01T00:00:00-07:00', end: '2027-01-01T00:00:00-07:00' };

async function main() {
  const clocks = JSON.parse(fs.readFileSync(path.join(dir, 'clocks.json'), 'utf8')), coverage = JSON.parse(fs.readFileSync(path.join(dir, 'coverage.json'), 'utf8'));
  const dataset = JSON.parse(fs.readFileSync(path.join(appDir, 'contribution/dataset.json'), 'utf8'));
  const prepared = prepare(appDir), clients = [], checks = [], started = Date.now();
  const check = (name, ok) => { assert.ok(ok, name); checks.push(name); };
  const equal = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); };
  const client = async role => { const c = new Client(prepared.app, role, 'dataset', path.join(prepared.root, 'state'), 'rainshadow-dataset', { registry: prepared.registry }); clients.push(c); await c.initialize(); return c; };
  const seen = { issuances: new Map(), messages: new Map() }, perSeed = [];
  try {
    const infra = await client('infra'), agent = await client('agent');
    const snap = async () => infra.call('env.snapshot');
    const version = async () => (await snap()).version;
    const read = async (name, args = {}) => { const r = await agent.call(A + name, args); assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(r).slice(0, 300)); return r; };
    const all = async (name, args, key) => { const out = []; let cursor; do { const r = await read(name, { ...args, limit: 100, ...(cursor ? { cursor } : {}) }); out.push(...r[key]); cursor = r.next_cursor; } while (cursor); return out; };
    let maxRequest = 0;
    for (const [file, clock] of Object.entries(clocks.clocks)) {
      const bytes = fs.readFileSync(path.join(dir, file)), seed = JSON.parse(bytes), name = path.basename(file, '.json');
      // Load through Infra, with the seed's own clock.
      const args = { expected_version: await version(), data: seed, virtual_now: clock, request_id: 'seed-' + name };
      const requestBytes = Buffer.byteLength(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'env.load_seed', arguments: args } }));
      maxRequest = Math.max(maxRequest, requestBytes);
      assert.ok(requestBytes < LIMIT, name + ': the env.load_seed request (' + requestBytes + ' bytes) fits in one MCP message');
      const loaded = await infra.call('env.load_seed', args), after = (await snap()).snapshot;
      assert.equal(loaded.status, 'ready', name + ': ' + JSON.stringify(loaded).slice(0, 300));
      assert.ok(after.virtual_now === clock && JSON.stringify(after.data) === JSON.stringify(seed), name + ': the loaded data and clock are the baseline');

      // Every office with its points, every place, and every issuance of every place; the earlier ones from their own first hour and day.
      const places = [], points = [], offices = (await read('offices.list')).offices;
      for (const o of offices) {
        places.push(...(await read('places.search', { query: ',', office_id: o.id, limit: 50 })).places);
        points.push(...(await read('offices.get', { id: o.id, source_id: 'nws' })).points);
      }
      assert.deepEqual([offices.length, places.map(p => p.id).sort(), points.map(x => x.place.id).sort()], [seed.offices.length, seed.places.map(p => p.id).sort(), seed.places.map(p => p.id).sort()], name + ': the offices and the searches give every place');
      const silent = seed.places.filter(p => !seed.observations.some(o => o.place_id === p.id)).map(p => p.station.id);
      assert.deepEqual(points.filter(x => !x.observation).map(x => x.place.station.id).sort(), silent.sort(), name + ': every point has its station\'s newest report, but for the stations the archive has none of in those hours');
      // The text products whole, the nation's hazards and the pictures.
      const products = await all('products.list', { with_text: true }, 'products'), text = new Map(seed.products.map(p => [p.id, p.text]));
      assert.ok(products.length === text.size && products.every(p => p.text === text.get(p.id)), name + ': every text product reads back as stored');
      const hazards = await read('hazards.get'), pictures = (await read('pictures.list')).pictures;
      assert.ok(hazards.valid_at === seed.hazard_maps[0].valid_at && hazards.total > 0 && pictures.length === seed.pictures.length, name + ': the hazard map and the pictures of the clock');
      let issuances = 0, earlier = 0;
      // The points around the account's six have one issuance at a clock, the newest: the office's read names it.
      for (const x of points.filter(x => !ACCOUNT.has(x.place.id) && x.issuance_id)) { issuances++; seen.issuances.set(x.issuance_id, { id: x.issuance_id, issued_at: x.issued_at, kind: 'weather' }); assert.ok(x.days.length > 0 || Date.parse(clock) - Date.parse(x.issued_at) > 7 * 86400000, name + ': ' + x.issuance_id + ' reads with its days ahead of the clock'); }
      for (const p of places.filter(p => ACCOUNT.has(p.id))) for (const i of await all('forecast.issuances', { id: p.id }, 'issuances')) {
        issuances++; seen.issuances.set(i.id, i);
        if (!i.is_latest && i.kind === 'weather') {
          const tool = i.hourly ? 'forecast.hourly' : 'forecast.daily', r = await read(tool, { id: p.id, issuance_id: i.id });
          assert.ok(r.rows.length > 0 && r.issuance.id === i.id, name + ': ' + i.id + ' reads back from its own first ' + (i.hourly ? 'hour' : 'day'));
          earlier++;
        }
      }
      assert.equal(issuances, seed.issuances.length, name + ': the offices and forecast.issuances give every issuance of every place');

      // Every alert thread over the whole window, each opened; the acknowledgements.
      const threads = await all('alerts.list', { ...WINDOW, include_closed: true }, 'alerts');
      assert.equal(threads.length, seed.alerts.length, name + ': alerts.list over the window returns every thread');
      for (const t of threads) {
        const full = (await read('alerts.get', { id: t.id })).alert;
        assert.ok(full.messages.length === t.message_count && full.zones.length === t.zone_ids.length, name + ': ' + t.id + ' opens with its messages and zones');
        for (const m of full.messages) seen.messages.set(m.message_id, m);
      }
      for (const ack of seed.acknowledgements) {
        const alert = (await read('alerts.get', { id: ack.alert_id })).alert;
        assert.ok(alert.acknowledgements.some(a => a.message_id === ack.message_id), name + ': the acknowledgement of ' + ack.message_id + ' reads back');
      }

      // The account's own records, and the stations.
      const watches = (await read('watches.list', { include_closed: true })).watches, notices = await all('notices.list', {}, 'notices');
      assert.deepEqual([watches.length, notices.length], [seed.watches.length, seed.notices.length], name + ': every watch and notice is listed');
      for (const n of notices.filter((_, i) => i % Math.ceil(notices.length / 12) === 0 || i === notices.length - 1)) assert.equal((await read('notices.list', { id: n.id })).notices[0]?.id, n.id, name + ': notice ' + n.id + ' opens by its ID');
      assert.deepEqual((await read('places.list')).places.map(p => p.id).sort(), seed.saved_places.map(s => s.place_id).sort(), name + ': the saved places');
      let reports = 0;
      for (const p of places.filter(p => ACCOUNT.has(p.id))) {
        const c = await read('conditions.get', { id: p.id, start: new Date(Date.parse(clock) - 3 * 86400000).toISOString(), end: clock, limit: 500 });
        assert.ok(c.observation, name + ': ' + p.id + ' has an observation');
        reports += c.total;
      }
      perSeed.push({ seed: file, clock, bytes: bytes.length, request_bytes: requestBytes, records: loaded.loaded, offices: offices.length, places: places.length, issuances, earlier_issuances_read: earlier, text_products: products.length, hazards: hazards.total, pictures: pictures.length, stations_without_a_report: silent, alert_threads: threads.length, watches: watches.length, notices: notices.length, reports_last_three_days: reports });
    }
    checks.push('each of the ' + perSeed.length + ' seeds loads at its clock in one MCP message (largest request ' + maxRequest + ' bytes) and reads back in full: offices with every point\'s newest report, places, issuances (earlier ones from their own hours and days), text products word for word, the nation\'s hazards and the pictures, alert threads opened by ID, acknowledgements, watches, notices (a dozen of each seed opened by ID), saved places and three days of observations at the account\'s stations');

    // Across the seeds, month by month, what coverage.json counts.
    const byMonth = (list, at, kind) => coverage.monthly.map(m => [m.month, [...list.values()].filter(x => (!kind || kind(x)) && monthOf(at(x)) === m.month && Date.parse(at(x)) <= Date.parse(coverage.dataset.clock)).length]);
    equal('month by month, the weather and air-quality issuances read through MCP are the ones coverage.json counts',
      [byMonth(seen.issuances, i => i.issued_at, i => i.kind === 'weather'), byMonth(seen.issuances, i => i.issued_at, i => i.kind === 'air_quality')],
      [coverage.monthly.map(m => [m.month, m.weather_issuances]), coverage.monthly.map(m => [m.month, m.air_quality_issuances])]);
    equal('month by month, the alert messages read through MCP are the ones coverage.json counts', byMonth(seen.messages, m => m.sent_at), coverage.monthly.map(m => [m.month, m.alert_messages]));

    // The default seed: one write on the loaded data under the sandbox profile, then reset to the loaded baseline.
    const def = JSON.parse(fs.readFileSync(path.join(dir, clocks.default), 'utf8')), clock = clocks.clocks[clocks.default];
    check('Infra loads the default seed (' + clocks.default + ') with its clock: every record', (await infra.call('env.load_seed', { expected_version: await version(), data: def, virtual_now: clock, request_id: 'default-seed' })).loaded === dataset.expected_counts.records);
    const open = (await read('watches.list', {})).watches[0];
    check('a watch is open at the default clock', !!open);
    check('reset to the sandbox profile keeps the loaded data and clock', (await infra.call('env.reset', { expected_version: await version(), profile: 'sandbox' })).status === 'ready' && (await snap()).snapshot.virtual_now === clock);
    const before = await version(), moved = await agent.call(A + 'watches.update', { id: open.id, patch: { label: 'Walk if it stays dry' }, request_id: 'dataset-write', expected_version: before });
    const written = await snap();
    check('the account holder renames it through MCP: committed, one revision later, stored', moved.status === 'committed' && written.version.revision === before.revision + 1 && written.snapshot.data.watches.find(w => w.id === open.id).label === 'Walk if it stays dry');
    check('reset returns to the loaded seed and clock', (await infra.call('env.reset', { expected_version: await version() })).status === 'ready' && JSON.stringify((await snap()).snapshot.data) === JSON.stringify(def) && (await snap()).snapshot.virtual_now === clock);

    const report = {
      schema: 'rainshadow.dataset-integration.v2', app_version: require('../app.json').version, runtime_version: runtime.version, node: process.version,
      dataset: { dataset_id: dataset.dataset_id, version: dataset.version, default_seed: clocks.default, default_records: dataset.expected_counts.records, seeds: perSeed.length },
      max_load_request_bytes: maxRequest, mcp_message_limit_bytes: LIMIT, unique_issuances: seen.issuances.size, unique_alert_messages: seen.messages.size,
      seeds: perSeed.map(s => ({ ...s, seed_sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, s.seed))).digest('hex') })),
      checks: checks.length, passed: true, duration_ms: Date.now() - started, names: checks,
    };
    if (opts.report) fs.writeFileSync(path.resolve(opts.report), JSON.stringify(report, null, 2) + '\n');
    console.log('PASS: ' + checks.length + ' dataset checks for rainshadow ' + report.app_version + ' on runtime ' + report.runtime_version + ': ' + perSeed.length + ' seeds loaded at their clocks (largest request ' + maxRequest + ' bytes), ' + seen.issuances.size + ' issuances and ' + seen.messages.size + ' alert messages read back.');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
}
main().catch(e => { console.error('FAIL: ' + e.message); process.exitCode = 1; });
