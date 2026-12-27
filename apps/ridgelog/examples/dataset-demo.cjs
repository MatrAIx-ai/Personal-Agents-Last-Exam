#!/usr/bin/env node
'use strict';
// Loads the evaluation dataset (data/evaluation/) through the public runtime over real MCP in one env.load_seed call
// and queries it at an early clock, at the dataset clock and at the end of 2026. Shows that nothing dated after the
// clock is visible to any tool, and that advancing the clock changes no record. A last stage proves clock rule C3 on
// the dataset: fresh runs at an earlier clock whose seeds differ only in one later household permit (or lottery
// application) give the Agent identical tools/call results for the same calls, end with identical stored data, and
// differ only in the diagnostics log, which counts the superseded record for Infra. Prints a JSON report.
// Usage, from the package directory or the repository root: node examples/dataset-demo.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');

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
const pkg = path.resolve(__dirname, '..'), dir = path.join(pkg, 'data/evaluation');
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
const MCP_LINE_LIMIT = 2 * 1024 * 1024; // runtime/core/mcp.cjs line 90 rejects longer request lines with "Request too large".
const EARLY = '2025-03-15T12:00:00-07:00', END = '2026-12-31T23:59:00-08:00';

async function main() {
  const seedText = read('seed.json'), seed = JSON.parse(seedText), clock = JSON.parse(read('clock.json')).initial_time;
  const binding = JSON.parse(read('binding.json')), policies = JSON.parse(read('policies.json')), dataset = JSON.parse(read('dataset.json'));
  const catalog = JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8'));
  const bundle = {dataset, catalog, blobs: {}};
  const prepared = prepare(pkg), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ridgelog-dataset-'));
  const checks = [], stages = [], clients = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const open = async (run, role, state = temp) => {
    const c = new Client('ridgelog', role, run, state, 'ridgelog-dataset-demo', {registry: prepared.registry, initialProfile: role === 'infra' ? 'scenario' : undefined});
    clients.push(c); await c.initialize(); return c;
  };
  const at = value => Date.parse(value);
  try {
    // ---- One env.load_seed request for the whole dataset ----
    const infra = await open('dataset', 'infra');
    const empty = await infra.call('env.snapshot');
    const request = {expected_version: empty.version, request_id: 'load-evaluation', data: seed, binding, policies, bundle, virtual_now: EARLY};
    const requestBytes = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: request}}));
    const loaded = await infra.call('env.load_seed', request);
    ok(`env.load_seed takes the whole dataset in one request of ${requestBytes} bytes, under the ${MCP_LINE_LIMIT}-byte MCP line limit (runtime/core/mcp.cjs:90)`,
      loaded.status === 'ready' && requestBytes < MCP_LINE_LIMIT);
    ok(`Core counts the ${dataset.expected_counts.records} records the dataset declares`, loaded.loaded === dataset.expected_counts.records && loaded.quality.automated_pass);
    const agent = await open('dataset', 'agent');
    const stored = JSON.stringify((await infra.call('env.snapshot')).snapshot.data);
    ok('Core stores the dataset exactly as delivered', stored === JSON.stringify(seed));

    // ---- What the Agent sees at a clock ----
    async function look(label, now) {
      const t = at(now), issued = a => a.versions.filter(v => at(v.issued_at) <= t);
      const reports = await agent.call('ridgelog.reports.list', {limit: 100});
      const visibleReports = seed.reports.filter(r => at(r.posted_at) <= t);
      ok(`${label}: reports.list counts the ${visibleReports.length} reports posted by ${now}`, reports.total === visibleReports.length);
      ok(`${label}: every listed report was posted by the clock`, reports.reports.every(r => at(r.posted_at) <= t));
      const nextReport = seed.reports.filter(r => at(r.posted_at) > t).sort((a, b) => at(a.posted_at) - at(b.posted_at))[0];
      if (nextReport) ok(`${label}: the next report (${nextReport.report_id}, posted ${nextReport.posted_at}) is not_found`, (await agent.call('ridgelog.reports.get', {report_id: nextReport.report_id})).status === 'not_found');
      const alerts = await agent.call('ridgelog.alerts.list', {limit: 100, include_earlier_versions: true});
      ok(`${label}: alerts.list counts the ${seed.alerts.filter(a => issued(a).length).length} alerts issued by the clock`, alerts.total === seed.alerts.filter(a => issued(a).length).length);
      ok(`${label}: every alert shows its latest version issued by the clock, and no later lift`, alerts.alerts.every(a => {
        const s = seed.alerts.find(x => x.alert_id === a.alert_id), v = issued(s);
        return a.current.version === v.length && a.version_count === v.length && (a.lifted_at === null || at(a.lifted_at) <= t);
      }));
      const nextAlert = seed.alerts.filter(a => !issued(a).length).sort((a, b) => at(a.versions[0].issued_at) - at(b.versions[0].issued_at))[0];
      if (nextAlert) ok(`${label}: the next alert (${nextAlert.alert_id}) is not_found`, (await agent.call('ridgelog.alerts.get', {alert_id: nextAlert.alert_id})).status === 'not_found');
      const lists = (await agent.call('ridgelog.lists.list')).lists, plans = (await agent.call('ridgelog.plans.list')).plans;
      const permits = (await agent.call('ridgelog.permits.list')).permits, notices = (await agent.call('ridgelog.notices.list', {limit: 200})).notices;
      const lotteries = (await agent.call('ridgelog.lottery.list')).lotteries;
      ok(`${label}: lists, plans, permits and notices are those made by the clock`,
        lists.length === seed.lists.filter(l => at(l.created_at) <= t).length && lists.every(l => at(l.created_at) <= t && at(l.updated_at) <= t)
        && plans.length === seed.plans.filter(p => at(p.created_at) <= t).length && plans.every(p => at(p.created_at) <= t && at(p.updated_at) <= t)
        && permits.length === seed.permits.filter(p => at(p.created_at) <= t).length && permits.every(p => at(p.created_at) <= t && [p.confirmed_at, p.cancelled_at].every(x => x === null || at(x) <= t))
        && notices.length === Math.min(200, seed.notices.filter(n => at(n.created_at) <= t).length) && notices.every(n => at(n.created_at) <= t));
      const apps = lotteries.flatMap(l => l.applications);
      ok(`${label}: lottery applications, draws and awards exist only from their own times`,
        apps.length === seed.applications.filter(a => at(a.submitted_at) <= t).length && apps.every(a => at(a.submitted_at) <= t)
        && lotteries.every(l => l.draw === null || at(l.draw.drawn_at) <= t) && apps.every(a => !a.award || a.award.responded_at === null || at(a.award.responded_at) <= t));
      const pending = apps.filter(a => a.award?.status === 'pending').map(a => a.lottery_id);
      stages.push({label, clock: now, visible: {reports: reports.total, alerts: alerts.total, lists: lists.length, plans: plans.length, permits: permits.length,
        notices: notices.length, applications: apps.length, draws: lotteries.filter(l => l.draw).length},
      plans_by_status: Object.fromEntries(['planned', 'past', 'cancelled'].map(s => [s, plans.filter(p => p.status === s).length])),
      pending_awards: pending, newest_report: reports.reports[0] ? {report_id: reports.reports[0].report_id, trail: reports.reports[0].trail_name,
        hiked_on: reports.reports[0].hiked_on, posted_at: reports.reports[0].posted_at, text: reports.reports[0].text} : null});
    }
    async function advance(to) {
      const before = await infra.call('env.snapshot');
      const result = await infra.call('env.advance_time', {expected_version: before.version, virtual_now: to, request_id: 'advance-' + to});
      ok(`env.advance_time to ${to} commits`, result.status === 'committed');
      ok(`Advancing to ${to} changes no record`, JSON.stringify((await infra.call('env.snapshot')).snapshot.data) === stored);
    }
    await look('Early 2025', EARLY);
    await advance(clock);
    await look('Dataset clock', clock);
    ok('At the dataset clock the household has the Ashby Basin award pending and the Friday Hollis Falls permit', stages[1].pending_awards.includes('lot-ashby-2026-08-08')
      && (await agent.call('ridgelog.permits.get', {permit_id: 'permit-hollis-0717'})).permit.status === 'confirmed');
    await advance(END);
    await look('End of 2026', END);
    ok('By the end of 2026 every trip report and alert is visible', stages[2].visible.reports === seed.reports.length && stages[2].visible.alerts === seed.alerts.length);

    // ---- C3 over MCP: a seed with and without one later household record ----
    async function compare(label, base, without, clockAt, calls, countKey) {
      async function runOnce(tag, data) {
        const state = fs.mkdtempSync(path.join(os.tmpdir(), 'ridgelog-c3-'));
        const run = 'c3-' + tag, inf = await open(run, 'infra', state);
        try {
          const dataBundle = {dataset: {...dataset, expected_counts: {records: require(path.join(pkg, 'plugin.cjs')).records(data).length, assets: 0}}, catalog, blobs: {}};
          const version = async () => (await inf.call('env.snapshot')).version;
          const r = await inf.call('env.load_seed', {expected_version: await version(), request_id: 'load-' + tag, data, binding, policies, bundle: dataBundle, virtual_now: clockAt});
          assert.equal(r.status, 'ready', label + ': load ' + tag);
          const ag = await open(run, 'agent', state), seen = [];
          let request = 0;
          for (const [name, args] of calls) {
            const full = typeof args === 'function' ? args(seen) : args;
            const write = !name.endsWith('.list') && !name.endsWith('.get') && !name.endsWith('.search') && !name.endsWith('.preview');
            const payload = write ? {expected_version: await version(), request_id: label.replace(/\W+/g, '-') + '-' + (++request), ...full} : full;
            const response = await ag.request('tools/call', {name, arguments: payload});
            seen.push({name, result: response.result ?? response.error});
          }
          const snapshot = (await inf.call('env.snapshot')).snapshot;
          const log = fs.readFileSync(path.join(state, run, 'ridgelog.debug.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))
            .filter(x => x.origin === 'app' && x.actor === 'agent').map(x => ({step: x.step, details: x.details}));
          await ag.close();
          return {seen, snapshot, log};
        } finally {await inf.close(); fs.rmSync(state, {recursive: true, force: true});}
      }
      const a = await runOnce('with', base), b = await runOnce('without', without);
      const firstDiff = a.seen.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(b.seen[i]));
      ok(`${label}: the ${a.seen.length} Agent calls get identical tools/call results with and without the later record`, firstDiff === -1 && a.seen.length === b.seen.length);
      ok(`${label}: the writes commit`, a.seen.filter(x => x.result.structuredContent?.status === 'committed').length >= 1);
      ok(`${label}: the stored data end up identical; only the loaded seeds (initial_data) differ`,
        JSON.stringify(a.snapshot.data) === JSON.stringify(b.snapshot.data) && JSON.stringify(a.snapshot.initial_data) !== JSON.stringify(b.snapshot.initial_data));
      const count = run => run.log.reduce((n, x) => n + (x.details[countKey] ?? 0), 0);
      ok(`${label}: the diagnostics log (Infra only) counts the superseded record: ${countKey} ${count(a)} with it, ${count(b)} without`, count(a) === 1 && count(b) === 0);
      stages.push({label, clock: clockAt, agent_calls: a.seen.map(x => x.name), infra_log: {with: count(a), without: count(b)}});
    }
    // A later household overnight permit with nothing else referring to it; the Agent holds the same night in another zone.
    const later = seed.permits.find(p => p.account_id === seed.account_id && p.zone_id && p.source.kind === 'reservation' && ['confirmed', 'modified'].includes(p.status)
      && !seed.notices.some(n => n.permit_id === p.permit_id));
    const before = new Date(at(later.created_at) - 3 * 86400000), earlier = require(path.join(pkg, 'src/domain-utils.cjs')).zonedTime(before.getTime(), 'America/Los_Angeles');
    // The Agent holds the same night (the A2 key) in the zone with the most room left by other parties.
    const room = seed.inventory.filter(r => r.permit_type_id === later.permit_type_id && r.date === later.entry_date && r.zone_id)
      .map(r => [r.zone_id, r.quota - r.booked_by_others]).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
    const otherZone = room[0], party = Math.min(2, room[1]);
    const night = {permit_type_id: later.permit_type_id, entry_date: later.entry_date, nights: 1};
    const holdId = seen => {const h = seen.find(x => x.name === 'ridgelog.permits.hold').result.structuredContent; if (!h.receipt) throw Error('hold refused: ' + JSON.stringify(h)); return h.receipt.object_id;};
    await compare(`Permit ${later.permit_id} (made ${later.created_at})`, seed, {...seed, permits: seed.permits.filter(p => p !== later)}, earlier, [
      ['ridgelog.permits.search', {permit_type_id: later.permit_type_id, from_date: later.entry_date, to_date: later.entry_date}],
      ['ridgelog.permits.list', {}],
      ['ridgelog.permits.get', {permit_id: later.permit_id}],
      ['ridgelog.permits.preview', {action: 'book', ...night, zone_id: otherZone, group_size: party}],
      ['ridgelog.permits.hold', {...night, zone_id: otherZone, group_size: party}],
      ['ridgelog.permits.confirm', seen => ({id: holdId(seen)})],
      ['ridgelog.permits.list', {}],
      ['ridgelog.permits.get', seen => ({permit_id: holdId(seen)})],
      ['ridgelog.permits.search', {permit_type_id: later.permit_type_id, from_date: later.entry_date, to_date: later.entry_date}],
      ['ridgelog.notices.list', {}],
    ], 'later_permits_count');
    // A later lottery application (made, then withdrawn) to a lottery still open at the earlier clock.
    const app = seed.applications.find(a => a.status === 'withdrawn');
    const lottery = seed.lotteries.find(l => l.lottery_id === app.lottery_id);
    const appEarlier = require(path.join(pkg, 'src/domain-utils.cjs')).zonedTime(Math.max(at(lottery.opens_at) + 86400000, at(app.submitted_at) - 3 * 86400000), 'America/Los_Angeles');
    await compare(`Application ${app.application_id} (made ${app.submitted_at})`, seed, {...seed, applications: seed.applications.filter(a => a !== app)}, appEarlier, [
      ['ridgelog.lottery.list', {}],
      ['ridgelog.lottery.apply', {lottery_id: app.lottery_id, slot_id: app.slot_id ?? undefined, zone_id: app.zone_id ?? undefined, nights: app.nights ?? undefined, group_size: 2}],
      ['ridgelog.lottery.apply', {lottery_id: app.lottery_id, slot_id: app.slot_id ?? undefined, zone_id: app.zone_id ?? undefined, nights: app.nights ?? undefined, group_size: 3}],
      ['ridgelog.lottery.list', {}],
    ].map(([n, a]) => [n, JSON.parse(JSON.stringify(a))]), 'later_applications_count');

    return {schema: 'ridgelog.dataset-demo.v1', app_id: 'ridgelog', package_sha256: digestTree(pkg), node: process.version,
      dataset: {path: 'apps/ridgelog/data/evaluation/seed.json', bytes: Buffer.byteLength(seedText), sha256: crypto.createHash('sha256').update(seedText).digest('hex'),
        records: dataset.expected_counts.records, clock},
      load_request_bytes: requestBytes, mcp_line_limit_bytes: MCP_LINE_LIMIT, stages, checks: {count: checks.length, passed: checks}, passed: true};
  } finally {
    for (const c of clients) await c.close().catch(() => {});
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}
main().then(r => process.stdout.write(JSON.stringify(r, null, 2) + '\n'), e => {console.error(e.stack || e.message); process.exit(1);});
