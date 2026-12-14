#!/usr/bin/env node
'use strict';
// The evaluation dataset over real MCP through the public runtime:
// - one env.load_seed call carries the whole seed. runtime/core/mcp.cjs (line 90) rejects any MCP request line over
//   2 MiB with "Request too large"; the report gives the request's actual size;
// - timings: seed validation in process, and every MCP call (the runtime client gives each request 6 seconds);
// - queries at three clocks (early, the dataset clock, the end of the window), including last season's resales, with
//   nothing dated after the clock visible and nothing written by advancing it;
// - example 2 recomputed on the dataset: the six example listings' all-in prices and the one that qualifies;
// - the clock rule over MCP on the dataset: the dataset and a copy without one later listing (and its sale) give
//   identical tools/call results and identical stored data around an Agent write that collides with it;
// - a smaller seed for a task's own dates (dev/slice-seed.cjs, from 2026-01-01), loaded in its own run.
// Prints a JSON report.
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');

function runtimeRoot() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  let dir = __dirname;
  while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) {
    const parent = path.dirname(dir);
    if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT to its runtime directory.');
    dir = parent;
  }
  return path.join(dir, 'runtime');
}
const runtime = runtimeRoot();
const {prepare} = require(path.join(runtime, 'prepare.cjs'));
const {Client} = require(path.join(runtime, 'client.cjs'));
const {digestTree} = require(path.join(runtime, 'verify.cjs'));
const pkg = path.resolve(__dirname, '..');
const load = file => JSON.parse(fs.readFileSync(path.join(pkg, file), 'utf8'));
const plugin = require('../plugin.cjs');
const P = require('../src/pricing.cjs');
const {sliceFrom, datasetFor} = require('../dev/slice-seed.cjs');
const LINE_LIMIT = 2 * 1024 * 1024;
const EARLY = '2025-06-15T12:00:00+02:00', CLOCK = load('data/evaluation/clock.json').initial_time, END = '2026-12-31T12:00:00+01:00';
const EXAMPLE_2 = '2026-12-08T20:10:00+01:00', SJ = 'show-hertha-darmstadt-1212';
const EXAMPLE_LISTINGS = ['lst-bsc-k1', 'lst-bsc-l11', 'lst-bsc-m4', 'lst-bsc-n8', 'lst-bsc-p13', 'lst-bsc-o2'];

async function main() {
  const packageSha256 = digestTree(pkg), prepared = prepare(pkg), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'turnrow-dataset-'));
  const clients = [], checks = [], calls = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const equal = (label, actual, expected) => {assert.deepEqual(actual, expected, label); checks.push(label);};
  const seed = load('data/evaluation/seed.json'), binding = load('data/evaluation/binding.json'), policies = load('data/evaluation/policies.json');
  const bundle = {dataset: load('data/evaluation/dataset.json'), catalog: load('contribution/assets.catalog.json'), blobs: {}};
  let n = 0;
  async function session(run) {
    const open = async role => {const c = new Client('turnrow', role, run, path.join(temp, run), 'turnrow-dataset-demo', {registry: prepared.registry, initialProfile: role === 'infra' ? 'sandbox' : undefined}); clients.push(c); await c.initialize(); return c;};
    const infra = await open('infra'), agent = await open('agent');
    const timed = async (client, name, args) => {
      const started = process.hrtime.bigint(), out = await client.request('tools/call', {name, arguments: args});
      const ms = Number(process.hrtime.bigint() - started) / 1e6;
      calls.push({run, tool: name, ms: Number(ms.toFixed(1))});
      return out;
    };
    const s = {
      run, version: async () => (await infra.call('env.snapshot')).version, snapshot: async () => (await infra.call('env.snapshot')).snapshot,
      read: async (name, args = {}) => (await timed(agent, name, args)).result.structuredContent,
      raw: async (name, args = {}) => (await timed(agent, name, args)).result,
      write: async (name, args) => (await timed(agent, name, {expected_version: await s.version(), request_id: run + '-' + (++n), ...args})).result,
      admin: async (name, args) => (await timed(infra, name, args)).result.structuredContent,
      // The bundle's dataset record declares the seed's record count: the full dataset's own, a slice's from
      // dev/slice-seed.cjs, or (for the clock-rule probe) a copy with the derived seed's count.
      load: async (data, virtualNow, dataset = null) => {
        const own = data === seed ? bundle : {...bundle, dataset: dataset ?? {...bundle.dataset, dataset_id: bundle.dataset.dataset_id + '-derived',
          expected_counts: {records: plugin.records(data).length, assets: 0}}};
        const args = {expected_version: await s.version(), request_id: run + '-seed', data, binding, policies, bundle: own, virtual_now: virtualNow};
        const line = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 0, method: 'tools/call', params: {name: 'env.load_seed', arguments: args}}));
        return {line, result: await s.admin('env.load_seed', args)};
      },
      advance: async to => s.admin('env.advance_time', {expected_version: await s.version(), virtual_now: to, request_id: run + '-clock-' + (++n)}),
    };
    return s;
  }

  try {
    // ---- Timing: seed validation in process ----
    const validation = [];
    for (let i = 0; i < 3; i++) {
      const t = process.hrtime.bigint();
      plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: CLOCK, binding}, seed);
      validation.push(Number(process.hrtime.bigint() - t) / 1e6);
    }

    // ---- One env.load_seed, at an early clock ----
    const main_ = await session('dataset');
    const loaded = await main_.load(seed, EARLY);
    equal('The whole dataset loads with one env.load_seed', loaded.result.status, 'ready');
    ok('The env.load_seed request line is under the 2 MiB limit of runtime/core/mcp.cjs:90', loaded.line < LINE_LIMIT);
    const stored = (await main_.snapshot()).data;

    // ---- Early clock: 15 June 2025 ----
    const early = {shows: (await main_.read('turnrow.shows.search', {limit: 100})).total, wallet: (await main_.read('turnrow.wallet.list')).tickets.length,
      listings: (await main_.read('turnrow.my_listings.list')).listings.length, sales: (await main_.read('turnrow.sales.list')).sales.length,
      purchases: (await main_.read('turnrow.purchases.list')).purchases.length, alerts: (await main_.read('turnrow.alerts.list')).alerts.length,
      notices: (await main_.read('turnrow.notices.list', {limit: 500})).notices.length};
    const before = at => x => Date.parse(x) <= Date.parse(at);
    equal('Early clock: only records dated by 15 June 2025 exist (shows, tickets, listings, sales, purchases, alerts, notices)', early, {
      shows: seed.shows.filter(s => before(EARLY)(s.announced_at)).length, wallet: seed.wallet.filter(k => before(EARLY)(k.imported_at)).length,
      listings: seed.listings.filter(l => before(EARLY)(l.created_at)).length, sales: seed.sales.filter(s => before(EARLY)(s.sold_at)).length,
      purchases: seed.purchases.filter(p => before(EARLY)(p.purchased_at)).length, alerts: seed.alerts.filter(a => before(EARLY)(a.created_at)).length,
      notices: seed.notices.filter(x => before(EARLY)(x.created_at)).length});
    equal('Early clock: the Hänsel und Gretel show (announced 2 November 2026) does not exist yet', (await main_.raw('turnrow.shows.get', {show_id: 'show-haensel-und-gretel-1212'})).structuredContent.status, 'not_found');

    // ---- The dataset clock: Thursday 3 December 2026, 09:00 ----
    await main_.advance(CLOCK);
    equal('Advancing the clock wrote nothing', (await main_.snapshot()).data, stored);
    const season = (await main_.read('turnrow.sales.list', {from: '2025-03-01', to: '2025-12-31'})).sales;
    const resales = {sales: season.length, season_games: season.filter(s => s.show_id.startsWith('show-hertha')).length,
      payouts_cents: season.reduce((sum, s) => sum + s.payout.net_cents, 0), statuses: [...new Set(season.map(s => s.status))].sort(),
      payout_statuses: [...new Set(season.map(s => s.payout.status))].sort()};
    ok('Dataset clock: last season\'s resales (March to December 2025) are all listed, with their payouts',
      resales.sales === seed.sales.filter(s => s.sold_at >= '2025-03-01' && s.sold_at < '2026-01-01').length && resales.sales > 0);
    const orchard = (await main_.read('turnrow.purchases.list', {show_id: 'show-chicago-1204'})).purchases;
    equal('Dataset clock: example 3\'s Chicago purchase reads late, undelivered', orchard.map(p => [p.purchase_id, p.status, p.total_cents]), [['pur-ch-pl7', 'late', 20436]]);
    const atClock = {sales: (await main_.read('turnrow.sales.list')).sales.length, purchases: (await main_.read('turnrow.purchases.list')).purchases.length,
      claims: (await main_.read('turnrow.claims.list')).claims.length, alerts: (await main_.read('turnrow.alerts.list')).alerts.length,
      ledger: (await main_.read('turnrow.ledger.list')).entries.length, notices: (await main_.read('turnrow.notices.list', {limit: 500})).notices.length,
      upcoming_shows: (await main_.read('turnrow.shows.search', {from: '2026-12-03', limit: 100})).total};

    // ---- Example 2: Tuesday 8 December 2026, 20:10 ----
    await main_.advance(EXAMPLE_2);
    const fees = seed.fee_schedule, six = [];
    for (const id of EXAMPLE_LISTINGS) {
      const l = (await main_.read('turnrow.listings.get', {listing_id: id, quantity: 2})).listing;
      six.push({listing_id: id, section_row: l.section_id + ' ' + l.row, price_cents: l.price_in_effect_cents, all_in_cents: l.all_in_per_ticket_cents,
        recomputed_all_in_cents: P.allIn(fees, l.price_in_effect_cents), sells_two: l.for_quantity !== null, adjacent: l.for_quantity?.adjacent ?? null,
        deliver_by: l.for_quantity?.deliver_by ?? null});
    }
    ok('Example 2: each example listing\'s all-in price recomputes to the cent', six.every(x => x.all_in_cents === x.recomputed_all_in_cents));
    const fit = (await main_.read('turnrow.listings.search', {show_id: SJ, quantity: 2, adjacent_only: true, max_all_in_per_ticket_cents: 7500, limit: 200})).listings
      .filter(l => Date.parse(l.for_quantity.deliver_by) <= Date.parse('2026-12-11T07:10:00+01:00')).map(l => l.listing_id);
    equal('Example 2 on the dataset: of every listing for the game, only lst-bsc-o2 is side by side, at most €75.00 all-in and delivered before the flight', fit, ['lst-bsc-o2']);
    const market = (await main_.read('turnrow.shows.get', {show_id: SJ})).show.market_listing_count;

    // ---- The end of the window ----
    await main_.advance(END);
    equal('Advancing to the end of the window wrote nothing', (await main_.snapshot()).data, stored);
    const atEnd = {sales: (await main_.read('turnrow.sales.list')).sales.map(s => s.status).reduce((a, k) => ({...a, [k]: (a[k] ?? 0) + 1}), {}),
      payouts: (await main_.read('turnrow.ledger.list', {kind: 'payout'})).entries.map(e => e.status).reduce((a, k) => ({...a, [k]: (a[k] ?? 0) + 1}), {}),
      shows_ended: (await main_.read('turnrow.shows.search', {limit: 100})).shows.filter(s => s.ended).length};

    // ---- The clock rule over MCP on the dataset ----
    // Seed A is the dataset; seed B drops one later listing (a pair she already held on 15 June 2025, listed after it)
    // and its sale, ledger rows and notices. Both load at 15 June 2025; the Agent lists the same pair then.
    const held = id => seed.wallet.find(k => k.ticket_id === id).imported_at < '2025-06-15';
    const later = seed.listings.find(l => l.created_at > '2025-06-16' && l.ticket_ids.every(held));
    const laterSales = new Set(seed.sales.filter(s => s.listing_id === later.listing_id).map(s => s.sale_id));
    const seedB = {...seed, listings: seed.listings.filter(l => l !== later), sales: seed.sales.filter(s => !laterSales.has(s.sale_id)),
      ledger: seed.ledger.filter(e => !laterSales.has(e.sale_id)), notices: seed.notices.filter(x => !laterSales.has(x.sale_id))};
    const probe = async (name, data) => {
      const s = await session(name);
      equal('Clock rule on the dataset: seed ' + name.slice(-1).toUpperCase() + ' loads', (await s.load(data, EARLY)).result.status, 'ready');
      const out = [];
      const reads = async () => {for (const [tool, args] of [['turnrow.wallet.list', {show_id: later.show_id}], ['turnrow.my_listings.list', {}], ['turnrow.sales.list', {}],
        ['turnrow.ledger.list', {}], ['turnrow.notices.list', {limit: 500}], ['turnrow.listings.search', {show_id: later.show_id}]]) out.push(await s.raw(tool, args));};
      await reads();
      out.push(await s.raw('turnrow.listings.create', {expected_version: await s.version(), request_id: 'same-write', ticket_ids: later.ticket_ids,
        price_per_ticket_cents: later.price_history[0].price_per_ticket_cents, split_rule: 'all_together', delivery_method: 'mobile_transfer'}));
      await reads();
      await s.advance(END);
      await reads();
      return {out, data: (await s.snapshot()).data};
    };
    const A = await probe('later-a', seed), B = await probe('later-b', seedB);
    equal('Clock rule on the dataset: identical tools/call results before, for and after the write, at two clocks', A.out, B.out);
    equal('Clock rule on the dataset: identical stored data after the write', A.data, B.data);

    // ---- A smaller seed for a task's own dates ----
    const sliced = sliceFrom(seed, '2026-01-01'), part = await session('from-2026');
    const slicedLoad = await part.load(sliced, '2026-01-15T10:00:00+01:00', datasetFor(bundle.dataset, sliced, '2026-01-01'));
    equal('The 2026-01-01 slice loads in its own run', slicedLoad.result.status, 'ready');
    const fromShows = (await part.read('turnrow.shows.search', {limit: 100})).shows;
    ok('The slice holds no show before 2026-01-01', fromShows.every(s => (s.starts_at ?? '9999') >= '2026-01-01'));

    const mcp = calls.filter(c => !c.tool.startsWith('env.load_seed'));
    const report = {schema: 'turnrow.dataset-demo.v1', app_id: 'turnrow', package_sha256: packageSha256, runtime_version: require(path.join(runtime, 'package.json')).version,
      node: process.version, passed: true, checks: checks.length, check_labels: checks,
      seed: {records: plugin.records(seed).length, bytes: fs.statSync(path.join(pkg, 'data/evaluation/seed.json')).size, load_seed_request_bytes: loaded.line,
        line_limit_bytes: LINE_LIMIT, line_limit_source: 'runtime/core/mcp.cjs:90', share_of_limit: Number((loaded.line / LINE_LIMIT).toFixed(3))},
      timings_ms: {validate_seed: validation.map(x => Number(x.toFixed(1))), load_seed: calls.filter(c => c.tool === 'env.load_seed').map(c => c.ms),
        mcp_calls: mcp.length, slowest_mcp_call: mcp.reduce((a, c) => c.ms > a.ms ? c : a, {ms: 0}), median_mcp_call: mcp.map(c => c.ms).sort((a, b) => a - b)[Math.floor(mcp.length / 2)],
        calls_over_500_ms: calls.filter(c => c.ms > 500).length, every_call: calls,
        client_timeout: 6000},
      clocks: {early: {at: EARLY, ...early}, dataset_clock: {at: CLOCK, ...atClock, last_season_resales: resales}, end: {at: END, ...atEnd}},
      example_2: {at: EXAMPLE_2, six_listings: six, qualifying: fit, listings_for_the_game: market},
      clock_rule: {later_listing: later.listing_id, later_sales: [...laterSales], write_at: EARLY, identical: true},
      slice: {from: '2026-01-01', records: plugin.records(sliced).length, shows: sliced.shows.length, load_seed_request_bytes: slicedLoad.line,
        compact_json_bytes: Buffer.byteLength(JSON.stringify(sliced))}};
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } finally {
    await Promise.allSettled(clients.map(c => c.close()));
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}

main().catch(error => {console.error(error.stack || error.message); process.exitCode = 1;});
