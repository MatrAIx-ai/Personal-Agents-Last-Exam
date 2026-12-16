#!/usr/bin/env node
'use strict';
// Loads the evaluation dataset (data/evaluation/) through the public runtime over real MCP, one env.load_seed call per
// account, and queries it at three clocks each. Shows that nothing dated after the clock is visible to any tool, that
// advancing the clock changes no record, that Joss's rows past his 18-month auto-delete cutoff load and stay hidden
// (approval review R4), that a seed sliced from 2026-01-01 (dev/slice-seed.cjs, R5) loads and reads the same, and the
// lesson-1 check on the dataset: two runs at an earlier clock whose seeds differ only in one later record give identical
// tools/call results and end with identical stored data. Prints a JSON report.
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
const pkg = path.resolve(__dirname, '..');
const plugin = require(path.join(pkg, 'plugin.cjs')), {slice} = require(path.join(pkg, 'dev/slice-seed.cjs'));
const MCP_LINE_LIMIT = 2 * 1024 * 1024; // runtime/core/mcp.cjs line 90 rejects longer request lines with "Request too large".
const at = value => Date.parse(value);

async function main() {
  const prepared = prepare(pkg), temp = fs.mkdtempSync(path.join(os.tmpdir(), 'kitewatch-dataset-'));
  const checks = [], stages = [], clients = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const open = async (run, role, state = temp) => {
    const c = new Client('kitewatch', role, run, state, 'kitewatch-dataset-demo', {registry: prepared.registry});
    clients.push(c); await c.initialize(); return c;
  };
  const files = dir => {
    const read = f => fs.readFileSync(path.join(pkg, 'data/evaluation', dir, f), 'utf8');
    return {seedText: read('seed.json'), seed: JSON.parse(read('seed.json')), binding: JSON.parse(read('binding.json')), policies: JSON.parse(read('policies.json')),
      dataset: JSON.parse(read('dataset.json')), clock: JSON.parse(read('clock.json')).initial_time};
  };
  const catalog = JSON.parse(fs.readFileSync(path.join(pkg, 'contribution/assets.catalog.json'), 'utf8'));
  const bundle = (dataset, data) => ({dataset: {...dataset, expected_counts: {records: plugin.records(data).length, assets: 0}}, catalog, blobs: {}});
  // One run of an account: Infra and Agent connections over MCP.
  async function load(run, f, data, virtual_now, label) {
    const infra = await open(run, 'infra'), empty = await infra.call('env.snapshot');
    const request = {expected_version: empty.version, request_id: 'load-' + run, data, binding: f.binding, policies: f.policies, bundle: bundle(f.dataset, data), virtual_now};
    const requestBytes = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: request}}));
    const loaded = await infra.call('env.load_seed', request);
    ok(`${label}: env.load_seed takes it in one request of ${requestBytes} bytes, under the ${MCP_LINE_LIMIT}-byte MCP line limit (runtime/core/mcp.cjs:90)`,
      loaded.status === 'ready' && requestBytes < MCP_LINE_LIMIT);
    ok(`${label}: Core counts the ${plugin.records(data).length} records and the automated quality checks pass`, loaded.loaded === plugin.records(data).length && loaded.quality.automated_pass);
    const agent = await open(run, 'agent');
    return {infra, agent, requestBytes};
  }
  async function advance(s, to, stored) {
    const before = await s.infra.call('env.snapshot');
    ok(`env.advance_time to ${to} commits`, (await s.infra.call('env.advance_time', {expected_version: before.version, virtual_now: to, request_id: 'advance-' + to})).status === 'committed');
    ok(`Advancing to ${to} changes no record`, JSON.stringify((await s.infra.call('env.snapshot')).snapshot.data) === stored);
  }
  // What the Agent sees at a clock, checked against the seed itself.
  async function look(s, seed, label, now) {
    const t = at(now), a = s.agent, cutoff = (await a.call('kitewatch.account.get')).account.auto_delete_cutoff;
    const rows = seed.history.filter(r => at(r.watched_at) <= t && (cutoff === null || at(r.watched_at) >= at(cutoff)));
    const history = await a.call('kitewatch.history.list', {limit: 500});
    ok(`${label}: history.list counts the ${rows.length} rows watched by ${now}${cutoff ? ' and not before the cutoff ' + cutoff : ''}`, history.total === rows.length);
    ok(`${label}: every listed row started by the clock`, history.rows.every(r => at(r.watched_at) <= t));
    const notices = seed.notices.filter(n => at(n.created_at) <= t), subs = seed.subscriptions.filter(x => at(x.subscribed_at) <= t);
    const later = seed.playlists.find(p => p.system), items = later.items.filter(i => at(i.added_at) <= t);
    ok(`${label}: notices, subscriptions and Watch Later hold what existed by the clock (${notices.length}, ${subs.length}, ${items.length})`,
      (await a.call('kitewatch.notices.list', {limit: 1})).total === notices.length && (await a.call('kitewatch.subscriptions.list')).subscriptions.length === subs.length
      && (await a.call('kitewatch.playlists.get', {playlist_id: later.playlist_id})).playlist.item_count === items.length);
    const published = seed.videos.filter(v => at(v.published_at) <= t && (v.deleted_at === null || at(v.deleted_at) > t));
    const search = await a.call('kitewatch.videos.search', {limit: 1});
    ok(`${label}: videos.search counts the ${published.length} videos published by the clock and not deleted`, search.total === published.length);
    const next = seed.videos.filter(v => at(v.published_at) > t).sort((x, y) => at(x.published_at) - at(y.published_at))[0];
    if (next) ok(`${label}: the next video (${next.video_id}, published ${next.published_at}) is not_found`, (await a.call('kitewatch.videos.get', {video_id: next.video_id})).status === 'not_found');
    const feed = (await a.call('kitewatch.feed.get')).items;
    ok(`${label}: the feed has only videos available by the clock`, feed.every(i => i.video.status === 'available' && at(i.video.published_at) <= t));
    const childRows = seed.supervised.flatMap(x => x.rows).filter(r => at(r.watched_at) <= t);
    if (seed.supervised.length) {
      ok(`${label}: supervision.history counts the ${childRows.length} child rows by the clock`,
        (await a.call('kitewatch.supervision.history', {supervised_id: seed.supervised[0].supervised_id, limit: 1})).total === childRows.length);
    }
    const gone = new Set(seed.videos.filter(v => v.deleted_at !== null && at(v.deleted_at) <= t).map(v => v.video_id));
    const ownComments = seed.comments.filter(c => c.author_person_id === seed.owner_person_id && at(c.posted_at) <= t && !gone.has(c.video_id));
    ok(`${label}: the owner's comments by the clock (${ownComments.length})`, (await a.call('kitewatch.comments.list', {})).total === ownComments.length);
    stages.push({label, clock: now, auto_delete_cutoff: cutoff, visible: {history: history.total, hidden_by_auto_delete: seed.history.filter(r => at(r.watched_at) <= t).length - rows.length,
      notices: notices.length, subscriptions: subs.length, watch_later: items.length, videos: published.length, feed_items: feed.length, child_rows: childRows.length,
      own_comments: ownComments.length}, feed_reasons: [...new Set(feed.map(i => i.reason))]});
  }

  try {
    // ---- Ines Calder's account ----
    const ines = files(''), inesStored = JSON.stringify(ines.seed);
    const s1 = await load('ines', ines, ines.seed, '2025-03-15T12:00:00-07:00', 'Ines\'s account');
    ok('Core stores the dataset exactly as delivered', JSON.stringify((await s1.infra.call('env.snapshot')).snapshot.data) === inesStored);
    await look(s1, ines.seed, 'Ines, early 2025', '2025-03-15T12:00:00-07:00');
    await advance(s1, ines.clock, inesStored);
    await look(s1, ines.seed, 'Ines, dataset clock', ines.clock);
    await advance(s1, '2026-12-31T23:59:00-08:00', inesStored);
    await look(s1, ines.seed, 'Ines, end of 2026', '2026-12-31T23:59:00-08:00');
    ok('By the end of 2026 every video in the dataset has been published', stages.at(-1).visible.videos === ines.seed.videos.filter(v => v.deleted_at === null || at(v.deleted_at) > at('2026-12-31T23:59:00-08:00')).length);

    // ---- Joss Amari's account: rows past the 18-month cutoff load and stay hidden (R4) ----
    const joss = files('joss'), jossStored = JSON.stringify(joss.seed);
    const s2 = await load('joss', joss, joss.seed, '2025-08-01T09:00:00-07:00', 'Joss\'s account');
    await look(s2, joss.seed, 'Joss, early (August 2025)', '2025-08-01T09:00:00-07:00');
    await advance(s2, joss.clock, jossStored);
    await look(s2, joss.seed, 'Joss, dataset clock', joss.clock);
    await advance(s2, '2026-12-31T20:00:00-08:00', jossStored);
    await look(s2, joss.seed, 'Joss, 2026-12-31 (18-month cutoff)', '2026-12-31T20:00:00-08:00');
    const hidden = stages.at(-1).visible.hidden_by_auto_delete;
    ok(`R4: at 2026-12-31 the ${hidden} rows from before ${stages.at(-1).auto_delete_cutoff} are hidden, not rejected, and still stored`, hidden > 0
      && JSON.parse(JSON.stringify((await s2.infra.call('env.snapshot')).snapshot.data)).history.length === joss.seed.history.length);

    // ---- A task's own dates: the seed sliced from 2026-01-01 (R5) ----
    const sliced = slice(ines.seed, '2026-01-01'), slicedBytes = Buffer.byteLength(JSON.stringify(sliced));
    const s3 = await load('ines-2026', ines, sliced, '2026-03-15T12:00:00-07:00', 'Ines\'s 2026 slice');
    await look(s3, sliced, 'Ines\'s 2026 slice, mid-March 2026', '2026-03-15T12:00:00-07:00');
    ok(`R5: the slice (${slicedBytes} bytes, ${plugin.records(sliced).length} records) holds no row or notice before 2026-01-01`,
      sliced.history.every(r => at(r.watched_at) >= at('2026-01-01T00:00:00-08:00')) && sliced.notices.every(n => at(n.created_at) >= at('2026-01-01T00:00:00-08:00')));

    // ---- Lesson 1 on the dataset: a seed with and without one later subscription ----
    const later = [...ines.seed.subscriptions].sort((x, y) => at(y.subscribed_at) - at(x.subscribed_at))
      .find(x => !ines.seed.notices.some(n => n.channel_id === x.channel_id && at(n.created_at) >= at(x.subscribed_at)) && x.subscription_id.startsWith('sub-ines-') && x.notify_level === 'none');
    const earlier = require(path.join(pkg, 'src/domain-utils.cjs')).zonedTime(at(later.subscribed_at) - 3 * 86400000, 'America/Los_Angeles');
    async function twin(tag, data) {
      const state = fs.mkdtempSync(path.join(os.tmpdir(), 'kitewatch-l1-')), run = 'l1-' + tag;
      const infra = await open(run, 'infra', state), v0 = (await infra.call('env.snapshot')).version;
      const r = await infra.call('env.load_seed', {expected_version: v0, request_id: 'load-' + tag, data, binding: ines.binding, policies: ines.policies, bundle: bundle(ines.dataset, data), virtual_now: earlier});
      assert.equal(r.status, 'ready');
      const agent = await open(run, 'agent', state), seen = [];
      for (const [name, args] of [['kitewatch.subscriptions.list', {}], ['kitewatch.channels.get', {channel_id: later.channel_id}],
        ['kitewatch.subscriptions.create', {channel_id: later.channel_id, notify_level: 'all'}], ['kitewatch.subscriptions.list', {}], ['kitewatch.feed.get', {}]]) {
        const write = name.endsWith('.create');
        const payload = write ? {expected_version: (await infra.call('env.snapshot')).version, request_id: 'l1-subscribe', ...args} : args;
        seen.push((await agent.request('tools/call', {name, arguments: payload})).result);
      }
      const data2 = (await infra.call('env.snapshot')).snapshot.data;
      const log = fs.readFileSync(path.join(state, run, 'kitewatch.debug.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))
        .filter(x => x.origin === 'app' && x.step === 'kitewatch.subscriptions.create').map(x => x.details.later_subscriptions_count ?? 0);
      await agent.close(); await infra.close(); fs.rmSync(state, {recursive: true, force: true});
      return {seen, data: data2, later: log.reduce((n, x) => n + x, 0)};
    }
    const withLater = await twin('with', ines.seed), without = await twin('without', {...ines.seed, subscriptions: ines.seed.subscriptions.filter(x => x !== later)});
    ok(`Lesson 1: with and without ${later.subscription_id} (made ${later.subscribed_at}), the five Agent calls at ${earlier} get identical tools/call results`,
      JSON.stringify(withLater.seen) === JSON.stringify(without.seen));
    ok('Lesson 1: the write commits and the stored data end up identical', withLater.seen[2].structuredContent.status === 'committed' && JSON.stringify(withLater.data) === JSON.stringify(without.data));
    ok(`Lesson 1: only the diagnostics log (Infra) counts the replaced subscription: ${withLater.later} with it, ${without.later} without`, withLater.later === 1 && without.later === 0);
    stages.push({label: 'Lesson 1 on the dataset', clock: earlier, later_record: later.subscription_id, agent_calls: 5, infra_log: {with: withLater.later, without: without.later}});

    return {schema: 'kitewatch.dataset-demo.v1', app_id: 'kitewatch', package_sha256: digestTree(pkg), node: process.version,
      dataset: Object.fromEntries([['ines', ines], ['joss', joss]].map(([k, f]) => [k, {path: 'apps/kitewatch/data/evaluation/' + (k === 'joss' ? 'joss/' : '') + 'seed.json',
        bytes: Buffer.byteLength(f.seedText), sha256: crypto.createHash('sha256').update(f.seedText).digest('hex'), records: f.dataset.expected_counts.records, clock: f.clock}])),
      load_request_bytes: {ines: s1.requestBytes, joss: s2.requestBytes, ines_2026_slice: s3.requestBytes}, mcp_line_limit_bytes: MCP_LINE_LIMIT,
      stages, checks: {count: checks.length, passed: checks}, passed: true};
  } finally {
    for (const c of clients) await c.close().catch(() => {});
    prepared.cleanup();
    fs.rmSync(temp, {recursive: true, force: true});
  }
}
main().then(r => process.stdout.write(JSON.stringify(r, null, 2) + '\n'), e => {console.error(e.stack || e.message); process.exit(1);});
