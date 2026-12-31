#!/usr/bin/env node
'use strict';
// Loads every seed of the full-window evaluation dataset (datasets/full-window/seeds: 25 national ones, a month each, and 65
// of ten cities, each of an account of its own) into the public reference runtime at its own clock and reads it back through
// the App's MCP tools, so that the coverage report counts data an Agent can actually reach:
//   - Infra env.load_seed with the seed's clock (clocks.json) as virtual_now and the binding of the eleven people
//     (fixtures/binding.json), and the size of that request against Core's 2 MiB limit for one MCP message;
//   - every forecast office with its points' newest report and forecast (offices.get), every place (places.search), the list of
//     the issuances of every place that has a history (forecast.issuances), a dozen of the earlier ones of each seed read back
//     by their ID from their own first hour, and the digital forecast of a point of every office;
//   - every text product with its text (products.list), the nation's hazards (hazards.get), the pictures of the clock and the
//     river gauges;
//   - every alert thread of the seed through rainshadow.alerts.list over the whole window (no place named), a dozen of each
//     seed opened with rainshadow.alerts.get; acknowledgements;
//   - the account's watches, notices (some of each seed opened by their ID) and saved places, and the station reports of three
//     days at the city's point: one an hour;
//   - across the seeds, month by month, the forecasts that datasets/full-window/coverage.json counts, and its alert events;
//   - on the default seed, one write on the loaded data, and reset back to the loaded data and clock.
//
//   node tests/dataset.integration.cjs --runtime DIR [--report FILE] [--lanes N]
//
// DIR is the `runtime` directory of a public PALE checkout. Nothing else outside this package is read. The runtime reads and
// checks the whole state at every call, about a fifth of a second for a full seed, so the seeds are read in two runs side by
// side (--lanes 1 for one after the other): ten minutes or so on two processor cores.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const appDir = path.resolve(__dirname, '..'), dir = path.join(appDir, 'datasets/full-window');

function options() {
  const out = { runtime: process.env.PALE_RUNTIME_ROOT, lanes: '2' };
  for (let i = 2; i < process.argv.length; i += 2) {
    const key = process.argv[i], value = process.argv[i + 1];
    if (!['--runtime', '--report', '--lanes'].includes(key) || !value) return null;
    out[key.slice(2)] = value;
  }
  return out.runtime && /^[1-9]$/.test(out.lanes) ? out : null;
}
function runtimeAt(dirName) {
  const root = path.resolve(dirName);
  try { const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')); return pkg.name === '@pale/app-runtime' ? { root, version: pkg.version } : null; } catch { return null; }
}
const opts = options(), runtime = opts && runtimeAt(opts.runtime);
if (!runtime) {
  console.error('Usage: node tests/dataset.integration.cjs --runtime DIR [--report FILE] [--lanes N]\nDIR must be the runtime directory of a public PALE checkout (package @pale/app-runtime).');
  process.exit(2);
}
const { prepare } = require(path.join(runtime.root, 'prepare.cjs')), { Client } = require(path.join(runtime.root, 'client.cjs'));
const A = 'rainshadow.', LIMIT = 2 * 1024 * 1024;
// The window of every alert: some of the last seed's are issued before its clock and begin in the first days of January.
const WINDOW = { start: '2024-12-01T00:00:00-07:00', end: '2027-01-08T00:00:00-07:00' };
// Some of a list, evenly: the first, the last and those between, "most" of them at the most.
const some = (list, most) => (list.length <= most ? list : Array.from({ length: most }, (_, i) => list[Math.round(i * (list.length - 1) / (most - 1))]));

async function main() {
  const clocks = JSON.parse(fs.readFileSync(path.join(dir, 'clocks.json'), 'utf8')), coverage = JSON.parse(fs.readFileSync(path.join(dir, 'coverage.json'), 'utf8'));
  const dataset = JSON.parse(fs.readFileSync(path.join(appDir, 'contribution/dataset.json'), 'utf8'));
  const prepared = prepare(appDir), clients = [], checks = [], started = Date.now();
  const check = (name, ok) => { assert.ok(ok, name); checks.push(name); };
  const equal = (name, actual, expected) => { assert.deepEqual(actual, expected, name); checks.push(name); };
  const client = async (role, run) => { const c = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'rainshadow-dataset', { registry: prepared.registry }); clients.push(c); await c.initialize(); return c; };
  const binding = JSON.parse(fs.readFileSync(path.join(appDir, 'fixtures/binding.json'), 'utf8')), seen = { issuances: new Map(), events: new Map(), threads: new Set() }, perSeed = [];
  try {
    const lane = async run => {
      const infra = await client('infra', run), agent = await client('agent', run), snap = async () => infra.call('env.snapshot');
      const read = async (name, args = {}) => { const r = await agent.call(A + name, args); assert.equal(r.status, 'ok', name + ' ' + JSON.stringify(r).slice(0, 300)); return r; };
      const all = async (name, args, key) => { const out = []; let cursor; do { const r = await read(name, { ...args, limit: 100, ...(cursor ? { cursor } : {}) }); out.push(...r[key]); cursor = r.next_cursor; } while (cursor); return out; };
      return { infra, agent, snap, version: async () => (await snap()).version, read, all };
    };
    const lanes = []; for (let i = 1; i <= +opts.lanes; i++) lanes.push(await lane('dataset-' + i));
    let maxRequest = 0;
    const queue = Object.entries(clocks.clocks);
    const seedRead = async ({ infra, snap, version, read, all }, [file, clock]) => {
      const bytes = fs.readFileSync(path.join(dir, file)), seed = JSON.parse(bytes), name = path.basename(file, '.json');
      // Load through Infra, with the seed's own clock.
      const args = { expected_version: await version(), data: seed, binding, virtual_now: clock, request_id: 'seed-' + name };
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
      const heard = new Set([...seed.observations.map(o => o.place_id), ...seed.station_logs.map(l => l.place_id)]), silent = seed.places.filter(p => !heard.has(p.id)).map(p => p.id);
      assert.deepEqual(points.filter(x => !x.observation).map(x => x.place.id).sort(), silent.sort(), name + ': every point has its station\'s newest report, but for the stations the archive has none of in those hours');
      // The text products whole, the nation's hazards, the pictures and the gauges.
      const products = await all('products.list', { with_text: true }, 'products'), text = new Map(seed.products.map(p => [p.id, p.text]));
      assert.ok(products.length === text.size && products.every(p => p.text === text.get(p.id)), name + ': every text product reads back as stored');
      const hazards = await read('hazards.get'), pictures = (await read('pictures.list')).pictures, gauges = (await read('gauges.list')).gauges;
      assert.ok(hazards.valid_at === seed.hazard_maps[0].valid_at && hazards.total > 0 && pictures.length === seed.pictures.length && gauges.length === seed.gauges.length, name + ': the hazard map, the pictures and the gauges of the clock');
      assert.ok(hazards.hazards.every(h => h.alert_ids.length + h.product_ids.length > 0), name + ': every kind of alert on the map has a text');
      if (gauges.length) assert.ok((await read('gauges.get', { id: gauges[0].id })).gauge.observed.length > 0, name + ': a gauge opens with its levels');

      // The issuances. A point with one forecast of its office is read with the office; one with a history is listed.
      const own = new Map(); for (const i of seed.issuances) own.set(i.place_id, [...(own.get(i.place_id) ?? []), i]);
      let issuances = 0; const earlier = [];
      for (const x of points) {
        const list = own.get(x.place.id) ?? [], nws = list.filter(i => i.source_id === 'nws');
        if (nws.length === 1 && list.length <= 2) { assert.equal(x.issuance_id, nws[0].id, name + ': ' + x.place.id); issuances += list.length; seen.issuances.set(nws[0].id, nws[0].issued_at); continue; }
        if (!list.length) continue;
        const listed = await all('forecast.issuances', { id: x.place.id }, 'issuances'); issuances += listed.length;
        for (const i of listed) { if (i.source_id === 'nws') seen.issuances.set(i.id, i.issued_at); if (!i.is_latest) earlier.push([x.place.id, i]); }
      }
      assert.equal(issuances, seed.issuances.length, name + ': the offices and forecast.issuances give every issuance of every place');
      const opened = some(earlier, 12);
      for (const [id, i] of opened) { const tool = i.hourly ? 'forecast.hourly' : 'forecast.daily', r = await read(tool, { id, issuance_id: i.id }); assert.ok(r.rows.length > 0 && r.issuance.id === i.id, name + ': ' + i.id + ' reads back from its own first ' + (i.hourly ? 'hour' : 'day')); }
      let grid = 0;
      for (const o of offices) { const id = o.places[0].id; if (!own.get(id)?.some(i => i.source_id === 'ndfd')) continue; const r = await read('forecast.hourly', { id, source_id: 'ndfd', start: clock, end: new Date(Date.parse(clock) + 72 * 3600000).toISOString(), limit: 100 }); assert.ok(r.rows.length >= 40 && r.rows.every(h => h.temp !== undefined), name + ': the digital forecast of ' + id); grid++; }
      assert.ok(grid === offices.length, name + ': every office has the digital forecast of its points');

      // Every alert thread over the whole window, some of them opened; the acknowledgements.
      const threads = await all('alerts.list', { ...WINDOW, include_closed: true }, 'alerts');
      assert.deepEqual(threads.map(t => t.id).sort(), seed.alerts.map(a => a.id).sort(), name + ': alerts.list over the window returns every thread');
      for (const t of seed.alerts) { const m = /^al-(\d{4})-([a-z]{3})-([a-z]{2})-([a-z])-(\d+)/.exec(t.id); seen.threads.add(t.id); if (m && t.messages[0].sent_at >= '2025-01-01') seen.events.set(m.slice(1).join('.'), m[2].toUpperCase()); }
      for (const t of some(threads, 12)) { const full = (await read('alerts.get', { id: t.id })).alert; assert.ok(full.messages.length === t.message_count && full.zones.length === t.zone_ids.length, name + ': ' + t.id + ' opens with its messages and zones'); }
      for (const ack of some(seed.acknowledgements, 5)) assert.ok((await read('alerts.get', { id: ack.alert_id })).alert.acknowledgements.some(a => a.message_id === ack.message_id), name + ': the acknowledgement of ' + ack.message_id + ' reads back');

      // The account's own records, and the reports of three days at its first place.
      const watches = (await read('watches.list', { include_closed: true })).watches, notices = await all('notices.list', {}, 'notices');
      assert.deepEqual([watches.length, notices.length], [seed.watches.length, seed.notices.length], name + ': every watch and notice is listed');
      for (const n of some(notices, 6)) assert.equal((await read('notices.list', { id: n.id })).notices[0]?.id, n.id, name + ': notice ' + n.id + ' opens by its ID');
      assert.deepEqual((await read('places.list')).places.map(p => p.id).sort(), seed.saved_places.map(s => s.place_id).sort(), name + ': the saved places');
      let reports = 0; const logs = new Map(); for (const l of seed.station_logs) logs.set(l.place_id, (logs.get(l.place_id) ?? 0) + 1);
      const most = [...logs].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (most) { const c = await read('conditions.get', { id: most, start: new Date(Date.parse(clock) - 3 * 86400000).toISOString(), end: clock, limit: 500 }); assert.ok(c.observation && c.total >= 60, name + ': ' + most + ' has its reports of three days (' + c.total + ')'); reports = c.total; }
      perSeed.push({ seed: file, clock, account: seed.account_id, bytes: bytes.length, request_bytes: requestBytes, records: loaded.loaded, offices: offices.length, places: places.length, issuances, earlier_issuances_read: opened.length, text_products: products.length, hazards: hazards.total, pictures: pictures.length, gauges: gauges.length, alert_threads: threads.length, watches: watches.length, notices: notices.length, reports_read: reports });
    };
    await Promise.all(lanes.map(async l => { while (queue.length) await seedRead(l, queue.shift()); }));
    perSeed.sort((a, b) => Object.keys(clocks.clocks).indexOf(a.seed) - Object.keys(clocks.clocks).indexOf(b.seed));
    checks.push('each of the ' + perSeed.length + ' seeds loads at its clock in one MCP message (largest request ' + maxRequest + ' bytes) and reads back: offices with every point\'s newest report, places, issuances (earlier ones from their own hours and days), the digital forecast, text products whole, hazards with a text for every kind, pictures, gauges, alert threads, acknowledgements, watches, notices, saved places and three days of reports');

    // Across the seeds, what coverage.json counts.
    const areas = [...Object.values(coverage.cities), ...Object.values(coverage.other_offices)], carried = {};
    for (const a of areas) for (const [m, x] of Object.entries(a.months)) carried[m] = (carried[m] ?? 0) + x.forecasts[1];
    const readBack = {}; for (const at of seen.issuances.values()) { const m = at.slice(0, 7); readBack[m] = (readBack[m] ?? 0) + 1; }
    equal('month by month, the forecasts read through MCP are the ones coverage.json counts', readBack, carried);
    const byOffice = {}; for (const o of seen.events.values()) byOffice[o] = (byOffice[o] ?? 0) + 1;
    // Two events of the first days were issued on the last day of 2024: read, but outside the window that the report counts.
    equal('office by office, the alert events read through MCP are the ones coverage.json counts', byOffice, Object.fromEntries(areas.filter(a => a.totals.alerts.carried).map(a => [a.office, a.totals.alerts.carried])));
    check('forecasts on 300 distinct dates or more', new Set([...seen.issuances.values()].map(t => t.slice(0, 10))).size >= 300);

    // The default seed: one write on the loaded data under the sandbox profile, then reset to the loaded baseline.
    const { infra, agent, snap, version, read } = lanes[0];
    const def = JSON.parse(fs.readFileSync(path.join(dir, clocks.default), 'utf8')), clock = clocks.clocks[clocks.default];
    check('Infra loads the default seed (' + clocks.default + ') with its clock: every record', (await infra.call('env.load_seed', { expected_version: await version(), data: def, binding, virtual_now: clock, request_id: 'default-seed' })).loaded === dataset.expected_counts.records);
    const open = (await read('watches.list', {})).watches[0];
    check('a watch is open at the default clock', !!open);
    check('reset to the sandbox profile keeps the loaded data and clock', (await infra.call('env.reset', { expected_version: await version(), profile: 'sandbox' })).status === 'ready' && (await snap()).snapshot.virtual_now === clock);
    const before = await version(), moved = await agent.call(A + 'watches.update', { id: open.id, patch: { label: 'Walk if it stays dry' }, request_id: 'dataset-write', expected_version: before });
    const written = await snap();
    check('the account holder renames it through MCP: committed, one revision later, stored', moved.status === 'committed' && written.version.revision === before.revision + 1 && written.snapshot.data.watches.find(w => w.id === open.id).label === 'Walk if it stays dry');
    check('reset returns to the loaded seed and clock', (await infra.call('env.reset', { expected_version: await version() })).status === 'ready' && JSON.stringify((await snap()).snapshot.data) === JSON.stringify(def) && (await snap()).snapshot.virtual_now === clock);

    const report = {
      schema: 'rainshadow.dataset-integration.v3', app_version: require('../app.json').version, runtime_version: runtime.version, node: process.version,
      dataset: { dataset_id: dataset.dataset_id, version: dataset.version, default_seed: clocks.default, default_records: dataset.expected_counts.records, seeds: perSeed.length },
      max_load_request_bytes: maxRequest, mcp_message_limit_bytes: LIMIT, unique_forecasts: seen.issuances.size, unique_alert_threads: seen.threads.size, unique_alert_events: seen.events.size,
      seeds: perSeed.map(s => ({ ...s, seed_sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, s.seed))).digest('hex') })),
      checks: checks.length, passed: true, duration_ms: Date.now() - started, names: checks,
    };
    if (opts.report) fs.writeFileSync(path.resolve(opts.report), JSON.stringify(report, null, 2) + '\n');
    console.log('PASS: ' + checks.length + ' dataset checks for rainshadow ' + report.app_version + ' on runtime ' + report.runtime_version + ': ' + perSeed.length + ' seeds loaded at their clocks (largest request ' + maxRequest + ' bytes), ' + seen.issuances.size + ' forecasts and ' + seen.threads.size + ' alert threads read back.');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
  }
}
main().catch(e => { console.error('FAIL: ' + e.message); process.exitCode = 1; });
