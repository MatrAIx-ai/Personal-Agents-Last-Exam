#!/usr/bin/env node
'use strict';
// Loads the evaluation dataset (data/evaluation/) through the public runtime over real MCP and
// queries it at three clocks: early in 2025, at the dataset clock and at the end of 2026. Shows
// that the counted records are available through Dayline's tools, that nothing dated after the
// clock is visible, and that advancing time changes no record. Then shows that an Agent write at an earlier
// clock gets the same MCP responses whether or not the seed has a later read or save of that edition.
// Prints a JSON report.
// Usage, from the repository root: node apps/dayline/examples/dataset-demo.cjs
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
const dir = path.join(pkg, 'data/evaluation');
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');

async function main() {
  const seedText = read('seed.json'), seed = JSON.parse(seedText);
  const binding = JSON.parse(read('binding.json')), clock = JSON.parse(read('clock.json')).initial_time;
  const policies = JSON.parse(fs.readFileSync(path.join(pkg, 'examples/task-data/policies.json'), 'utf8'));
  const prepared = prepare(pkg);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'dayline-dataset-'));
  const checks = [], stages = [], clients = [];
  const ok = (label, condition) => {assert.ok(condition, label); checks.push(label);};
  const open = async role => {const c = new Client('dayline', role, 'dataset', temp, 'dayline-dataset-demo', {registry: prepared.registry}); clients.push(c); await c.initialize(); return c;};
  try {
    const infra = await open('infra');
    const empty = await infra.call('env.snapshot');
    // The dataset ships its own dataset.json; it replaces the package's in the load bundle.
    const bundle = {...structuredClone(empty.snapshot.resources.bundle), dataset: JSON.parse(read('dataset.json'))};
    ok('The bundle carries the dataset\'s own dataset.json with the matching record count', bundle.dataset.expected_counts.records === seed.editions.length);
    const request = {expected_version: empty.version, request_id: 'load-evaluation', data: seed, binding, policies, bundle, virtual_now: '2025-03-15T12:00:00-07:00'};
    const requestBytes = Buffer.byteLength(JSON.stringify({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name: 'env.load_seed', arguments: request}}));
    const loaded = await infra.call('env.load_seed', request);
    ok('env.load_seed accepts the whole dataset in one request (' + requestBytes + ' bytes, under the 2 MiB line limit)', loaded.status === 'ready' && requestBytes < 2 * 1024 * 1024);
    const agent = await open('agent');
    const stored = JSON.stringify((await infra.call('env.snapshot')).snapshot.data);
    ok('Core stores every delivered record', JSON.parse(stored).editions.length === seed.editions.length && JSON.parse(stored).reading_history.length === seed.reading_history.length);

    async function look(label, at) {
      const now = Date.parse(at);
      const all = await agent.call('dayline.search', {limit: 50});
      const visible = seed.editions.filter(e => Date.parse(e.added_at) <= now);
      ok(label + ': search total equals the editions added by ' + at, all.total === visible.length);
      const newest = all.editions[0] && (await agent.call('dayline.edition.get', {edition_id: all.editions[0].edition_id})).edition;
      ok(label + ': the newest visible edition was added before the clock', !newest || Date.parse(newest.added_at) <= now);
      const next = seed.editions.filter(e => Date.parse(e.added_at) > now).sort((a, b) => Date.parse(a.added_at) - Date.parse(b.added_at))[0];
      if (next) ok(label + ': the next edition (' + next.edition_id + ') is not_found until its time', (await agent.call('dayline.edition.get', {edition_id: next.edition_id})).status === 'not_found');
      const history = (await agent.call('dayline.history.list', {limit: 200})).entries;
      ok(label + ': history shows only reads at or before the clock', history.every(h => Date.parse(h.read_at) <= now));
      const byYear = {};
      for (const year of ['2025', '2026']) {
        const r = await agent.call('dayline.search', {published_after: year + '-01-01T00:00:00-08:00', published_before: year + '-12-31T23:59:59-08:00', limit: 3});
        byYear[year] = {total: r.total, newest: r.editions.map(e => ({edition_id: e.edition_id, outlet: e.outlet_name, published_at: e.published_at, headline: e.headline}))};
      }
      const local = (await agent.call('dayline.front_page.get', {front_page_id: 'local'})).entries.map(e => e.edition_id);
      stages.push({label, clock: at, visible_editions: all.total, history_entries: history.length,
        latest_read: history[0] ? {edition_id: history[0].edition.edition_id, read_at: history[0].read_at} : null,
        local_front_page: local, search_by_year: byYear,
        sample: newest ? {edition_id: newest.edition_id, outlet: newest.outlet_name, published_at: newest.published_at, headline: newest.headline, text: newest.text} : null});
    }
    async function advance(to) {
      const before = await infra.call('env.snapshot');
      const r = await infra.call('env.advance_time', {expected_version: before.version, virtual_now: to, request_id: 'advance-' + to});
      ok('env.advance_time to ' + to + ' commits', r.status === 'committed');
      const after = await infra.call('env.snapshot');
      ok('Advancing to ' + to + ' changes no record', JSON.stringify(after.snapshot.data) === stored);
    }
    await look('Early 2025', '2025-03-15T12:00:00-07:00');
    await advance(clock);
    await look('Dataset clock', clock);
    ok('At the dataset clock the local front page is the fixture\'s', JSON.stringify(stages[1].local_front_page) === JSON.stringify(seed.front_pages[0].entries));
    await advance('2026-12-31T23:59:00-08:00');
    await look('End of 2026', '2026-12-31T23:59:00-08:00');
    ok('By the end of 2026 every edition is visible', stages[2].visible_editions === seed.editions.length);

    // Agent writes at an earlier clock (README, clock cutoff). The edition is the first one the reader saved after
    // reading it; the clock is 15 minutes before that read, so both the read and the save are later than the clock.
    // Three fresh runs over MCP, with the task policy (which allows the writes) and the same Agent calls: the
    // dataset, the dataset without that later read, and the dataset without that later save. The Agent gets the
    // same responses from all three; only Infra sees the replaced entries.
    const sv = seed.reading_list.find(s => {
      const r = seed.reading_history.find(h => h.edition_id === s.edition_id), e = seed.editions.find(e => e.edition_id === s.edition_id);
      return r && Date.parse(r.read_at) < Date.parse(s.saved_at) && Date.parse(e.added_at) <= Date.parse(r.read_at) - 15 * 60000;
    });
    const rd = seed.reading_history.find(h => h.edition_id === sv.edition_id), id = sv.edition_id;
    const offset = rd.read_at.slice(-6), shift = (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4))) * (offset[0] === '-' ? -1 : 1);
    const AT = new Date(Date.parse(rd.read_at) - 15 * 60000 + shift * 60000).toISOString().slice(0, 19) + offset;
    const without = entry => ({...seed, reading_history: seed.reading_history.filter(h => h !== entry), reading_list: seed.reading_list.filter(s => s !== entry)});
    async function asOf(label, data) {
      const state = fs.mkdtempSync(path.join(os.tmpdir(), 'dayline-as-of-'));
      const opts = {registry: prepared.registry}, inf = new Client('dayline', 'infra', 'as-of', state, 'dayline-dataset-demo', opts);
      clients.push(inf);
      try {
        await inf.initialize();
        const version = async () => (await inf.call('env.snapshot')).version;
        await inf.call('env.load_seed', {expected_version: await version(), request_id: 'load-as-of', data, binding, policies, bundle, virtual_now: AT});
        const ag = new Client('dayline', 'agent', 'as-of', state, 'dayline-dataset-demo', opts);
        clients.push(ag);
        await ag.initialize();
        // Everything the Agent receives: the whole MCP result of each call, text content included.
        const seen = [], call = async (name, args = {}) => {
          const r = await ag.request('tools/call', {name, arguments: args});
          seen.push({name, result: r.result ?? r.error});
          return r.result?.structuredContent;
        };
        await call('dayline.history.list', {limit: 20});
        await call('dayline.saved.list');
        await call('dayline.edition.get', {edition_id: id});
        await call('dayline.saved.remove', {edition_id: id, expected_version: await version(), request_id: 'as-of-remove-first'});
        const read = {edition_id: id, expected_version: await version(), request_id: 'as-of-read'};
        await call('dayline.history.mark_read', read);
        await call('dayline.history.mark_read', read);
        const save = {edition_id: id, expected_version: await version(), request_id: 'as-of-save'};
        await call('dayline.saved.add', save);
        await call('dayline.saved.add', save);
        await call('dayline.history.list', {limit: 20});
        await call('dayline.saved.list');
        await call('dayline.edition.get', {edition_id: id});
        await call('dayline.saved.remove', {edition_id: id, expected_version: await version(), request_id: 'as-of-remove'});
        await call('dayline.saved.list');
        const snapshot = (await inf.call('env.snapshot')).snapshot;
        // The runtime's diagnostics log (Infra side): the App's steps for the Agent's calls.
        const log = fs.readFileSync(path.join(state, 'as-of', 'dayline.debug.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l))
          .filter(r => r.origin === 'app' && r.actor === 'agent').map(r => ({step: r.step, details: r.details}));
        await ag.close();
        return {label, seen, snapshot, log};
      } finally {
        await inf.close();
        fs.rmSync(state, {recursive: true, force: true});
      }
    }
    const runs = [await asOf('dataset', seed), await asOf('without the later read', without(rd)), await asOf('without the later save', without(sv))];
    const [full] = runs, firstDiff = r => r.seen.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(full.seen[i]));
    for (const r of runs.slice(1)) {
      assert.equal(firstDiff(r), -1, `Agent response ${firstDiff(r) + 1} (${full.seen[firstDiff(r)]?.name}) differs ${r.label}`);
    }
    ok(`At ${AT}, ${full.seen.length} Agent calls on ${id} (read, save, retries, removes and lists) get the same MCP responses from the dataset, the dataset without the reader's ${rd.read_at} read and the dataset without the ${sv.saved_at} save`,
      runs.every(r => r.seen.length === full.seen.length && firstDiff(r) === -1));
    const mine = e => e.edition_id === id, rows = (s, list) => JSON.stringify(s[list].filter(mine));
    ok('The writes commit, the retries return the stored receipts marked duplicate, and the first remove is not_found because nothing was saved by the clock',
      full.seen.filter(x => /mark_read|saved.add/.test(x.name)).map(x => x.result.structuredContent.duplicate === true).join() === 'false,true,false,true'
      && full.seen[3].result.structuredContent.status === 'not_found' && full.seen.at(-2).result.structuredContent.status === 'committed');
    ok('Infra sees the difference: the three loaded seeds (initial_data) differ in exactly those entries, and the stored data end up identical',
      runs.map(r => rows(r.snapshot.initial_data, 'reading_history') + rows(r.snapshot.initial_data, 'reading_list')).join('|')
        === [JSON.stringify([rd]) + JSON.stringify([sv]), '[]' + JSON.stringify([sv]), JSON.stringify([rd]) + '[]'].join('|')
      && runs.every(r => JSON.stringify(r.snapshot.data) === JSON.stringify(full.snapshot.data))
      && rows(full.snapshot.data, 'reading_history') === JSON.stringify([{edition_id: id, read_at: AT}]));
    const counts = r => r.log.filter(x => x.step !== 'dayline.saved.remove' || x.details.later_reading_list_count !== undefined)
      .map(x => x.step.split('.').slice(1).join('.') + '=' + (x.details.later_reading_history_count ?? x.details.later_reading_list_count)).join(' ');
    ok('The runtime diagnostics log (Infra only) counts the replaced later entries for each write: 1 read and 1 save for the dataset, 0 for each removed entry',
      runs.map(counts).join(' | ') === ['history.mark_read=1 saved.add=1 saved.remove=0', 'history.mark_read=0 saved.add=1 saved.remove=0',
        'history.mark_read=1 saved.add=0 saved.remove=0'].join(' | '));
    stages.push({label: 'Agent writes before a later read and save', clock: AT, edition_id: id, later_read: rd.read_at, later_save: sv.saved_at,
      agent_calls: full.seen.map(x => x.name), infra_log: runs.map(r => ({run: r.label, counts: counts(r)}))});
    return {
      app_id: 'dayline', package_sha256: digestTree(pkg), node: process.version,
      dataset: {path: 'apps/dayline/data/evaluation/seed.json', sha256: crypto.createHash('sha256').update(seedText).digest('hex'),
        editions: seed.editions.length, reading_history: seed.reading_history.length, reading_list: seed.reading_list.length, clock},
      load_request_bytes: requestBytes, stages, checks: {count: checks.length, passed: checks},
    };
  } finally {
    for (const c of clients) await c.close().catch(() => {});
    fs.rmSync(temp, {recursive: true, force: true});
  }
}
main().then(r => process.stdout.write(JSON.stringify(r, null, 2) + '\n'), e => {console.error(e); process.exit(1);});
