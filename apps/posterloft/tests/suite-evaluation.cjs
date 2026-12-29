'use strict';
// The evaluation data under data/evaluation/: six editions and five accounts written by
// dev/generate-evaluation.cjs. These tests read the delivered files, not the generator's memory:
//   - the files are the ones the coverage report lists, byte for byte, and the report, the
//     manifest and the totals are what a recount of the delivered records gives;
//   - every account's seed, assembled by dev/evaluation-seed.cjs, passes the seed schema and
//     validateSeed, and the read tools return its records;
//   - the checks the proposal names: no two papers share a title or an abstract, no account holds
//     two records with the same body, at every revision each presentation has a session and a
//     board no other presentation holds, the December 2026 grid is the transcription, and every
//     stored offset is the time-zone table's.
// The rebuild itself takes about twenty seconds and is not run here: `npm run evaluation:check`
// compares every committed byte with a fresh build, and tests/evaluation.rebuild.cjs
// (`npm run test:evaluation`) does the same and checks a history stopped half way.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const S = require('../dev/evaluation-seed.cjs');
const G = require('../dev/generate-evaluation.cjs');
const L = require('../dev/evaluation-lists.cjs');

const pkg = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const DIR = S.DIR;
const text = rel => fs.readFileSync(path.join(DIR, rel), 'utf8');
const json = rel => JSON.parse(text(rel));
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const tally = list => list.reduce((out, key) => ({...out, [key]: (out[key] || 0) + 1}), {});
const sorted = list => [...list].sort();
const repeated = list => { const seen = new Set(), out = []; for (const x of list) { if (seen.has(x)) out.push(x); seen.add(x); } return out; };

const EDITION_IDS = L.EDITIONS.map(e => e.id), KEYS = L.ACCOUNTS.map(a => a.key);
const EDITIONS = Object.fromEntries(EDITION_IDS.map(id => [id, S.edition(id)]));
const ACCOUNTS = Object.fromEntries(KEYS.map(key => [key, S.account(key)]));
const SEEDS = Object.fromEntries(KEYS.map(key => [key, S.seedOf(key)]));
const BINDINGS = Object.fromEntries(KEYS.map(key => [key, S.bindingOf(key)]));
const COVERAGE = json('coverage.json'), DATASET = json('dataset.json'), EVENTS = json('events.json');
const ZONE_ANCHOR = json('anchor/time-zones.json'), PROGRAM_ANCHOR = json('anchor/reference-program.json');
const TOPICS = json('text/topics.json'), PROVENANCE = json('text/provenance.json');
const eds = Object.values(EDITIONS), papers = eds.flatMap(e => e.papers);
const END = '2026-12-31T23:59:59+00:00';
const DATA_FILES = [...EDITION_IDS.map(id => `editions/${id}.json`), ...KEYS.flatMap(key => [`accounts/${key}.json`, `bindings/${key}.json`]), 'events.json'];

// Local wall-clock time from an offset table, worked out here and not taken from src/.
function wall(offsets, at) {
  const t = Date.parse(at), row = [...offsets].reverse().find(o => Date.parse(o.from) <= t);
  const minutes = (row.offset[0] === '-' ? -1 : 1) * (Number(row.offset.slice(1, 3)) * 60 + Number(row.offset.slice(4, 6)));
  const shifted = new Date(t + minutes * 60000).toISOString();
  return {day: shifted.slice(0, 10), clock: shifted.slice(11, 16), offset: row.offset};
}
// The same offset from the zone data built into this Node.
function builtInOffset(zone, at) {
  const part = new Intl.DateTimeFormat('en-US', {timeZone: zone, timeZoneName: 'longOffset'}).formatToParts(new Date(at)).find(p => p.type === 'timeZoneName').value;
  return part === 'GMT' ? '+00:00' : part.slice(3);
}

// ---------------------------------------------------------------- the files

test('evaluation: the delivered files are the ones the coverage report lists, with its hashes', () => {
  assert.deepEqual(sorted(fs.readdirSync(DIR)), ['README.md', 'accounts', 'anchor', 'bindings', 'coverage.json', 'coverage.md', 'dataset.json', 'editions', 'events.json', 'text']);
  assert.deepEqual(sorted(fs.readdirSync(path.join(DIR, 'editions'))), sorted(EDITION_IDS.map(id => `${id}.json`)));
  for (const folder of ['accounts', 'bindings']) assert.deepEqual(sorted(fs.readdirSync(path.join(DIR, folder))), sorted(KEYS.map(key => `${key}.json`)), folder);
  assert.deepEqual(sorted(Object.keys(COVERAGE.files)), sorted(DATA_FILES));
  for (const rel of DATA_FILES) assert.equal(sha256(text(rel)), COVERAGE.files[rel], `${rel} is not the file the report was counted from`);
  assert.deepEqual(S.names(), sorted(KEYS));
  assert.deepEqual(S.editionIds(), sorted(EDITION_IDS));
  // Planned under 10 MB for the six editions; the whole folder stays under it.
  const bytes = dir => fs.readdirSync(dir, {withFileTypes: true}).reduce((n, e) => n + (e.isDirectory() ? bytes(path.join(dir, e.name)) : fs.statSync(path.join(dir, e.name)).size), 0);
  assert.ok(bytes(DIR) < 10 * 1024 * 1024, `data/evaluation holds ${bytes(DIR)} bytes`);
});

test('evaluation: the report and the manifest are what the calculation gives over the delivered files', () => {
  const coverage = G.coverageOf(EDITIONS, ACCOUNTS, Object.fromEntries(DATA_FILES.map(rel => [rel, sha256(text(rel))])));
  assert.deepEqual(COVERAGE, JSON.parse(JSON.stringify(coverage)));
  assert.equal(text('coverage.json'), G.pretty(coverage));
  assert.equal(text('coverage.md'), G.markdownOf(coverage, sha256(text('coverage.json'))));
  assert.equal(text('dataset.json'), G.pretty(G.datasetOf(coverage, PROVENANCE)));
  const valid = compile(require('../schemas/dataset.schema.json'), path.join(pkg, 'schemas'));
  assert.ok(valid(DATASET), 'dataset.json has the form of pale.dataset.v1');
  assert.deepEqual(DATASET.sources.map(s => [s.source_id, s.kind]), [['generated', 'synthetic'], ['drafted-text', 'synthetic'], ['reference-program', 'collected'], ['iana-tzdb', 'collected']]);
  assert.deepEqual(DATASET.record_source_ids, ['generated', 'drafted-text'], 'no record comes from a collected source');
  assert.equal(DATASET.expected_counts.records, papers.length + eds.reduce((n, e) => n + e.sessions.length, 0));
  // The manifest of the smoke fixture says where the evaluation data is and that it holds no observed record.
  assert.match(require('../contribution/dataset.json').description, /data\/evaluation\/dataset\.json/);
});

test('evaluation: counted again from the records, the window is covered in all 24 months and every record is synthetic', () => {
  // Written apart from the generator's calculation: one row for each dated record, counted in UTC.
  const dates = [];
  for (const account of Object.values(ACCOUNTS)) for (const a of account.activity) dates.push(new Date(a.at).toISOString().slice(0, 10));
  for (const ed of eds) for (const list of [ed.revisions, ed.policies, ed.announcements]) for (const x of list) dates.push(new Date(x.published_at).toISOString().slice(0, 10));
  const inside = dates.filter(d => d >= '2025-01-01' && d <= '2026-12-31'), distinct = sorted(new Set(inside));
  assert.deepEqual(COVERAGE.window, {from: '2025-01-01', to: '2026-12-31'});
  assert.equal(COVERAGE.counting_timezone, 'Etc/UTC');
  const t = COVERAGE.totals;
  assert.deepEqual([t.records, t.counted, t.excluded_before_window, t.excluded_after_window], [dates.length, inside.length, dates.filter(d => d < '2025-01-01').length, 0]);
  assert.deepEqual([t.distinct_dates, t.earliest, t.latest], [distinct.length, distinct[0], distinct.at(-1)]);
  assert.deepEqual([t.real_records, t.synthetic_records], [0, inside.length]);
  assert.equal(COVERAGE.by_month.length, 24);
  for (const month of COVERAGE.by_month) {
    const of = inside.filter(d => d.startsWith(month.month));
    assert.deepEqual([month.records, month.distinct_dates, month.real, month.synthetic], [of.length, new Set(of).size, 0, of.length], month.month);
    assert.ok(month.records > 0 && month.editions.length > 0 && month.accounts.length > 0, `${month.month} has conference records and account records`);
  }
  assert.deepEqual([t.months_with_records, COVERAGE.gaps.months_without_records], [24, []]);
  // The longest stretch of days without any record, from the first day of the window to the last.
  const day = d => Date.parse(`${d}T00:00:00Z`) / 86400000;
  let longest = 0;
  ['2024-12-31', ...distinct, '2027-01-01'].reduce((a, b) => { longest = Math.max(longest, day(b) - day(a) - 1); return b; });
  assert.equal(COVERAGE.gaps.longest_run_without_records.days_without_records, longest);
  assert.ok(longest <= 21, `no three weeks pass without a record (longest run: ${longest} days)`);
  // Nothing is dated after the window: the history stops at its end.
  // (effective_at is when a rule starts to apply and may lie ahead of its publication.)
  const stamps = JSON.stringify([EDITIONS, ACCOUNTS]).match(/"(?:at|[a-z_]+_at)":"[^"]+"/g).filter(stamp => !stamp.startsWith('"effective_at"'));
  assert.ok(stamps.length > 2500);
  for (const stamp of stamps) assert.ok(Date.parse(stamp.split('":"')[1].slice(0, -1)) <= Date.parse(END), stamp);
});

test('evaluation: the planned scale is delivered', () => {
  const P = G.PLANNED, r = COVERAGE.records;
  assert.deepEqual([eds.length, KEYS.length, papers.length, r.papers, r.editions], [P.editions, P.accounts, P.papers, P.papers, P.editions]);
  const sessions = eds.reduce((n, e) => n + e.sessions.length, 0);
  assert.ok(sessions >= P.sessions.min && sessions <= P.sessions.max && sessions === r.sessions, `${sessions} sessions`);
  // Three series, each in 2025 and 2026, in the months the proposal names.
  assert.deepEqual(eds.map(e => [e.edition.series, e.edition.starts_on.slice(0, 7)]), [['LEMMA', '2025-03'], ['LEMMA', '2026-03'], ['Solstice Symposium', '2025-07'], ['Solstice Symposium', '2026-07'],
    ['Hearthside Conference', '2025-12'], ['Hearthside Conference', '2026-12']]);
  for (const e of eds) {
    const later = e.revisions.length - 1;
    assert.ok(later >= P.revisions_after_publication.min && later <= P.revisions_after_publication.max, `${e.edition.id}: ${later} revisions after the first`);
    assert.deepEqual(e.revisions.map(x => x.number), e.revisions.map((x, i) => i + 1));
    assert.ok(e.sessions.length >= 50 && e.sessions.length <= 65, `${e.edition.id}: ${e.sessions.length} sessions`);
    assert.deepEqual(sorted(Object.keys(tally(e.papers.map(p => p.type)))), ['consortium', 'main_poster', 'oral', 'workshop_poster']);
    assert.deepEqual(sorted(Object.keys(tally(e.sessions.map(s => s.kind)))), ['consortium', 'oral', 'plenary', 'poster', 'workshop']);
    assert.ok(e.papers.some(p => p.status === 'withdrawn'));
  }
  // Rules differ between editions: no two editions open with the same board sizes, file standings and cutoffs.
  const rules = e => JSON.stringify([e.policies.filter(p => p.version === 1 && ['poster_boards', 'files'].includes(p.topic)).map(p => [p.topic, p.presentation_type, {...p.rule, text: undefined}]),
    Object.values(e.edition.deadlines).map(d => Math.round((Date.parse(`${e.edition.starts_on}T00:00:00Z`) - Date.parse(d)) / 86400000))]);
  assert.equal(new Set(eds.map(rules)).size, eds.length);
  assert.ok(new Set(eds.map(e => JSON.stringify(e.policies.find(p => p.topic === 'poster_boards' && p.presentation_type === 'main_poster').rule.width_cm))).size >= 4);
  for (const e of eds) assert.ok(e.policies.some(p => p.version === 2), `${e.edition.id} has a rule that changed`);
  // Two students, a faculty member and two industry attendees, each with stars, uploads, presenter changes and slot requests.
  assert.deepEqual(tally(Object.values(ACCOUNTS).map(a => a.role)), {student: 2, faculty: 1, industry: 2});
  for (const row of COVERAGE.accounts) {
    assert.ok(row.stars >= 30 && row.file_versions >= 5 && row.presenter_changes >= 1 && row.receipts >= 100, JSON.stringify(row));
    assert.ok(Object.values(row.requests).reduce((a, b) => a + b, 0) >= 1, row.key);
    assert.ok(row.edition_ids.length >= 2, row.key);
  }
  assert.deepEqual(sorted(Object.keys(r.request_statuses)), ['approved', 'declined', 'superseded', 'withdrawn']);
  assert.deepEqual(sorted(Object.keys(r.decline_reasons)), ['no_free_board', 'reason_not_supported']);
  assert.ok(Object.values(ACCOUNTS).some(a => a.notices.some(n => n.kind === 'presenter_not_in_person')) && Object.values(ACCOUNTS).some(a => a.notices.some(n => n.kind === 'registration_changed')));
});

// ---------------------------------------------------------------- the seeds

const seedValid = compile(require('../schemas/seed.schema.json'), path.join(pkg, 'schemas'));
test('evaluation: every account seed passes the seed schema and validateSeed, with a binding that names its owner', () => {
  for (const key of KEYS) {
    const seed = SEEDS[key], binding = BINDINGS[key], account = L.ACCOUNTS.find(a => a.key === key);
    assert.ok(seedValid(seed), `${key}: seed schema`);
    plugin.validateSeed({app_id: APP, role: 'infra', virtual_now: END, binding}, structuredClone(seed));
    assert.deepEqual(binding.accounts, [{app_id: APP, account_id: seed.account_id, owner_person_id: seed.owner_person_id}]);
    assert.deepEqual(binding.people.map(p => p.person_id), [account.person.id, account.colleague.id]);
    for (const person of binding.people) assert.equal(seed.people.find(p => p.id === person.person_id).name, person.name);
    const ids = new Set([...seed.papers, ...seed.sessions].map(x => x.id));
    assert.ok(binding.objects[APP].length > 0 && binding.objects[APP].every(id => ids.has(id)), `${key}: bound objects exist`);
    // The seed holds the editions the account takes part in and no other.
    assert.deepEqual(seed.editions.map(e => e.id), ACCOUNTS[key].edition_ids);
    assert.deepEqual(ACCOUNTS[key].edition_ids, Object.keys(account.own));
    // One env.load_seed request carries the seed and the binding, and the runtime refuses a request over 2 MiB.
    const request = Buffer.byteLength(JSON.stringify({data: seed, binding}));
    assert.ok(request < 0.9 * 2 * 1024 * 1024, `${key}: the seed and its binding take ${request} bytes`);
    // Its own records are in the order they were made, with the IDs the hub gave them.
    for (const [name, prefix] of [['activity', 'act-'], ['notices', 'ntc-'], ['requests', 'req-'], ['deliverables', 'file-']]) assert.deepEqual(seed[name].map(x => x.id), seed[name].map((x, i) => prefix + (i + 1)), `${key}: ${name}`);
    const times = seed.activity.map(a => Date.parse(a.at));
    assert.ok(times.every((t, i) => i === 0 || t >= times[i - 1]), `${key}: receipts in time order`);
    // Everything a notice or a receipt points at is in the seed: the account was run against all six
    // editions, and nothing of an edition it does not take part in came along.
    const held = new Set([...seed.editions, ...seed.papers, ...seed.sessions, ...seed.presentations, ...seed.requests, ...seed.deliverables].map(x => x.id));
    for (const record of [...seed.notices, ...seed.activity]) assert.ok(held.has(record.ref_id), `${key}: ${record.id} points at ${record.ref_type} ${record.ref_id}`);
    for (const star of seed.stars) assert.ok(held.has(star.target_id), `${key}: star ${star.target_id}`);
    for (const entry of seed.calendar_entries) assert.ok(held.has(entry.edition_id), `${key}: calendar entry ${entry.key}`);
  }
  // Every edition is seen by at least two accounts, and it is the same file for each of them.
  for (const id of EDITION_IDS) assert.ok(KEYS.filter(key => ACCOUNTS[key].edition_ids.includes(id)).length >= 2, id);
});

test('evaluation: the read tools return the records of every seed', () => {
  const output = new Map(tools.map(t => [t.name, compile(t.outputSchema, pkg)]));
  const input = new Map(tools.map(t => [t.name, compile(t.inputSchema, pkg)]));
  for (const key of KEYS) {
    const seed = SEEDS[key], ctx = {app_id: APP, role: 'agent', virtual_now: END, binding: BINDINGS[key]}, before = sha256(JSON.stringify(seed));
    const call = (name, args = {}) => {
      const full = `${APP}.${name}`;
      assert.ok(input.get(full)(args), `${key} ${name}: input schema`);
      const {result} = plugin.handleTool(ctx, seed, full, structuredClone(args));
      assert.ok(output.get(full)({...result, status: 'ok', app_id: APP, version: {epoch: 1, revision: 0}}), `${key} ${name}: output schema`);
      return result;
    };
    const me = seed.owner_person_id, mine = seed.papers.filter(p => p.author_ids.includes(me) || p.presenter_id === me);
    const account = call('account.get');
    assert.deepEqual(account.editions.map(e => [e.edition_id, e.authored_papers, e.stars, e.unacknowledged_changes, e.pending_requests]), seed.editions.map(e => [e.id,
      mine.filter(p => p.edition_id === e.id).length, seed.stars.filter(s => (seed.papers.find(p => p.id === s.target_id) || seed.sessions.find(x => x.id === s.target_id)).edition_id === e.id).length, 0, 0]));
    assert.deepEqual(call('conferences.list').conferences.map(c => [c.id, c.timezone, c.revision]), seed.editions.map(e => [e.id, e.timezone, seed.revisions.filter(x => x.edition_id === e.id).length]));
    for (const ed of seed.editions) {
      const E = ed.id, of = seed.papers.filter(p => p.edition_id === E), own = new Set(of.map(p => p.id));
      const rows = [];
      let page;
      do { page = call('program.search', {edition_id: E, limit: 100, offset: rows.length}); rows.push(...page.presentations); } while (rows.length < page.total);
      assert.deepEqual(sorted(rows.map(x => x.presentation_id)), sorted(seed.presentations.filter(p => own.has(p.paper_id)).map(p => p.id)), `${key} ${E}: every presentation`);
      assert.deepEqual(sorted(page.sessions.map(s => s.id)), sorted(seed.sessions.filter(s => s.edition_id === E).map(s => s.id)), `${key} ${E}: every session`);
      assert.equal(rows.filter(x => x.status === 'withdrawn').length, seed.presentations.filter(p => own.has(p.paper_id) && of.find(x => x.id === p.paper_id).status === 'withdrawn').length);
      assert.ok(page.sessions.every(s => s.status === 'past'), `${key} ${E}: at the end of the window every session is over`);
      // The first published program is still readable, and the changes since then are the revisions' own lists.
      const first = call('program.search', {edition_id: E, revision: 1, limit: 100});
      assert.deepEqual([first.revision, first.total], [1, rows.length]);
      const changes = call('program.changes', {edition_id: E, from_revision: 1});
      const revisions = seed.revisions.filter(x => x.edition_id === E);
      assert.deepEqual(changes.revisions.map(x => x.number), revisions.slice(1).map(x => x.number));
      assert.deepEqual(sorted(changes.withdrawals.map(w => w.paper_id)), sorted(revisions.flatMap(x => x.withdrawals)));
      assert.deepEqual(sorted(call('announcements.list', {edition_id: E}).announcements.map(a => a.id)), sorted(seed.announcements.filter(a => a.edition_id === E).map(a => a.id)));
      for (const policy of seed.policies.filter(p => p.edition_id === E)) {
        // A rule for every type is asked for under any one of them.
        const type = policy.presentation_type === 'all' ? 'oral' : policy.presentation_type;
        const got = call('policy.get', {edition_id: E, topic: policy.topic, presentation_type: type, version: policy.version}).policy;
        assert.deepEqual([got.id, got.rule], [policy.id, policy.rule]);
      }
      const agenda = call('agenda.get', {edition_id: E});
      assert.deepEqual([agenda.changes, agenda.revision], [[], revisions.length], `${key} ${E}: every agenda change was acknowledged`);
      const exported = call('agenda.export_ics', {edition_id: E, grouping: 'session'});
      assert.equal(exported.calendars.filter(c => c.status === 'confirmed').length, agenda.entries.filter(e => e.status !== 'withdrawn').length);
      for (const c of exported.calendars) assert.match(c.text, /^BEGIN:VCALENDAR\r\n[\s\S]*END:VCALENDAR\r\n$/);
    }
    const sample = [...mine, ...seed.papers.filter((p, i) => i % 97 === 0)];
    for (const paper of sample) {
      const got = call('papers.get', {id: paper.id}).paper;
      assert.deepEqual([got.id, got.title, got.abstract, got.status], [paper.id, paper.title, paper.abstract, paper.status]);
    }
    for (const session of seed.sessions.filter((s, i) => i % 11 === 0)) assert.equal(call('sessions.get', {id: session.id}).session.id, session.id);
    assert.deepEqual(sorted(call('author.papers').papers.map(p => p.id)), sorted(mine.map(p => p.id)));
    for (const paper of mine.filter(p => p.status === 'accepted')) {
      const onFile = call('deliverables.list', {paper_id: paper.id}).slots.filter(s => s.status === 'on_file');
      assert.deepEqual(sorted(onFile.map(s => `${s.kind} ${s.file.sha256}`)),
        sorted(seed.deliverables.filter(d => d.paper_id === paper.id && d.versions.at(-1).withdrawn_at === null).map(d => `${d.kind} ${d.versions.at(-1).sha256}`)));
    }
    assert.deepEqual(call('requests.list').requests.map(q => [q.id, q.status]), seed.requests.map(q => [q.id, q.status]));
    assert.deepEqual(call('notices.list').notices, seed.notices);
    assert.deepEqual(call('activity.list').activity, seed.activity);
    assert.equal(sha256(JSON.stringify(seed)), before, `${key}: reads change nothing`);
  }
});

// ---------------------------------------------------------------- the content

test('evaluation: no two papers share a title or an abstract, and each is one of the drafted texts under its topic\'s track', () => {
  assert.deepEqual(repeated(papers.map(p => p.title.toLowerCase())), []);
  assert.deepEqual(repeated(papers.map(p => p.abstract.toLowerCase())), []);
  assert.deepEqual(repeated(papers.map(p => p.id)), []);
  const track = new Map(TOPICS.series.flatMap(s => s.tracks.flatMap(t => t.topics.map(x => [x.id, t.name]))));
  assert.equal(track.size * TOPICS.papers_per_topic, papers.length);
  const drafted = new Map();
  for (const series of TOPICS.series) {
    const file = json(`text/${series.id}.json`);
    assert.deepEqual([file.schema, file.series], ['posterloft.evaluation.drafted-text.v1', series.id]);
    for (const p of file.papers) drafted.set(`${p.title}\n${p.abstract}`, {series: series.id, track: track.get(p.topic)});
  }
  assert.equal(drafted.size, papers.length, 'every drafted text is used once');
  const series = new Map(L.EDITIONS.map(e => [e.id, e.text]));
  for (const p of papers) {
    const source = drafted.get(`${p.title}\n${p.abstract}`);
    assert.ok(source, `${p.id} carries a text that was not drafted`);
    assert.deepEqual([source.series, source.track], [series.get(p.edition_id), p.track], p.id);
  }
  assert.deepEqual([PROVENANCE.papers, PROVENANCE.model_id.length > 0, /^\d{4}-\d{2}-\d{2}$/.test(PROVENANCE.drafted_on)], [papers.length, true, true]);
  assert.ok(text('text/README.md').includes(PROVENANCE.model_id) && text('text/README.md').includes(PROVENANCE.drafted_on), 'the text README names the model and the date');
  assert.match(text('text/README.md'), /## The prompt\n[\s\S]*You are drafting invented paper titles and abstracts/);
  // The frozen texts still meet the rules they were drafted under: lengths, plain ASCII, no name of a real system, product, company or venue.
  assert.deepEqual(require('../dev/check-evaluation-text.cjs').problems(), {problems: [], total: papers.length});
});

test('evaluation: no account holds two records with the same body', () => {
  // Two records are the same body when they are equal once the record ID is set aside.
  for (const key of KEYS) {
    const seed = SEEDS[key];
    for (const [name, list] of Object.entries(seed)) {
      if (!Array.isArray(list)) continue;
      assert.deepEqual(repeated(list.map(x => JSON.stringify({...x, id: undefined}))), [], `${key}: ${name}`);
      if (list.length && 'id' in list[0]) assert.deepEqual(repeated(list.map(x => x.id)), [], `${key}: ${name} IDs`);
    }
    // And no two texts a person reads are the same: announcements, notices, rules, files.
    assert.deepEqual(repeated(seed.announcements.map(a => a.body)), [], `${key}: announcement bodies`);
    assert.deepEqual(repeated(seed.announcements.map(a => `${a.edition_id} ${a.title}`)), [], `${key}: announcement titles within an edition`);
    assert.deepEqual(repeated(seed.notices.map(n => n.text)), [], `${key}: notice texts`);
    assert.deepEqual(repeated(seed.policies.map(p => p.rule.text)), [], `${key}: rule texts`);
    assert.deepEqual(repeated(seed.activity.map(a => `${a.at} ${a.summary}`)), [], `${key}: receipts`);
    const versions = seed.deliverables.flatMap(d => d.versions);
    assert.deepEqual([repeated(versions.map(v => v.sha256)), repeated(versions.map(v => v.filename))], [[], []], `${key}: uploaded files`);
    assert.deepEqual(repeated(seed.calendar_entries.map(c => c.uid)), [], `${key}: calendar UIDs`);
    assert.deepEqual(repeated(seed.sessions.map(s => `${s.edition_id} ${s.title}`)), [], `${key}: session titles within an edition`);
    assert.deepEqual(repeated(seed.papers.map(p => `${p.edition_id} ${p.number}`)), [], `${key}: paper numbers within an edition`);
  }
  const people = new Map(eds.flatMap(e => e.people).map(p => [p.id, p]));
  assert.deepEqual(repeated([...people.values()].map(p => p.name)), [], 'no two people share a name');
});

test('evaluation: at every revision each presentation has a session, and a board no other presentation holds', () => {
  for (const e of eds) {
    const E = e.edition.id, sessions = new Map(e.sessions.map(s => [s.id, s])), paper = new Map(e.papers.map(p => [p.id, p]));
    const labels = new Map(e.sessions.map(s => [s.id, new Set(s.boards.flatMap(b => Array.from({length: b.last - b.first + 1}, (x, i) => b.prefix + String(b.first + i).padStart(b.width, '0'))))]));
    // The slot a presentation had at revision r: the first slot that a later revision replaced, or the one it has now.
    const slotAt = (p, r) => { const s = p.previous_slots.find(x => x.replaced_in_revision > r) || p; return s.session_id === null ? null : {session_id: s.session_id, board: s.board, start: s.start, end: s.end}; };
    const types = new Set();
    for (let r = 1; r <= e.revisions.length; r += 1) {
      const boards = new Set(), talks = new Map();
      for (const p of e.presentations) {
        const of = paper.get(p.paper_id), slot = slotAt(p, r), what = `${E} revision ${r} ${p.id}`;
        if (of.withdrawn_in_revision !== null && of.withdrawn_in_revision <= r) { assert.equal(slot, null, `${what}: a withdrawn paper has no slot`); continue; }
        assert.ok(slot && sessions.has(slot.session_id), `${what}: has a session`);
        const session = sessions.get(slot.session_id);
        if (p.format === 'poster') {
          assert.ok(labels.get(session.id).has(slot.board), `${what}: board ${slot.board} is one of ${session.id}`);
          assert.ok(!boards.has(`${session.id} ${slot.board}`), `${what}: board ${slot.board} of ${session.id} is held twice`);
          boards.add(`${session.id} ${slot.board}`);
          types.add(`${of.type} poster ${session.kind}`);
        } else {
          assert.ok(Date.parse(slot.start) >= Date.parse(session.start) && Date.parse(slot.end) <= Date.parse(session.end) && Date.parse(slot.start) < Date.parse(slot.end), `${what}: the talk lies inside its session`);
          const others = talks.get(session.id) || [];
          assert.ok(others.every(o => Date.parse(slot.start) >= Date.parse(o.end) || Date.parse(slot.end) <= Date.parse(o.start)), `${what}: two talks at once in ${session.id}`);
          talks.set(session.id, [...others, slot]);
          types.add(`${of.type} talk ${session.kind}`);
        }
      }
      // What the revision says it did is what the slots show.
      const revision = e.revisions[r - 1];
      for (const move of revision.moves) {
        const p = e.presentations.find(x => x.id === move.presentation_id);
        assert.deepEqual([slotAt(p, r - 1), slotAt(p, r)], [move.from, move.to], `${E} revision ${r} ${p.id}`);
      }
      assert.deepEqual(sorted(revision.withdrawals), sorted(e.papers.filter(p => p.withdrawn_in_revision === r).map(p => p.id)), `${E} revision ${r}: withdrawals`);
    }
    // A presentation sits in a session of its own kind: workshop posters in workshops, consortium entries in the consortium.
    assert.deepEqual(sorted(types), ['consortium poster consortium', 'consortium talk consortium', 'main_poster poster poster', 'oral poster poster', 'oral talk oral', 'workshop_poster poster workshop'], E);
    // Every paper has a presenter who is one of its authors or was named by one, and people it names are in the directory.
    const known = new Set(e.people.map(p => p.id)), registered = new Map(e.registrations.map(x => [x.person_id, x.mode]));
    for (const p of e.papers) {
      assert.ok([...p.author_ids, p.presenter_id].every(id => known.has(id)), p.id);
      assert.ok(p.author_ids.includes(p.presenter_id) || p.presenter_history.length > 0, `${p.id}: presenter`);
      for (const change of p.presenter_history) assert.equal(registered.get(change.to_person_id) !== undefined, true, `${p.id}: a named presenter is registered`);
    }
  }
});

// ---------------------------------------------------------------- the two anchors

test('evaluation: the poster and oral blocks of the December 2026 edition are the transcribed grid, with its sizes and upload standings', () => {
  const e = EDITIONS['hearthside-2026'], offsets = e.edition.utc_offsets;
  const blocks = new Map();
  for (const s of e.sessions.filter(x => x.kind === 'poster' || x.kind === 'oral')) {
    const start = wall(offsets, s.start), end = wall(offsets, s.end);
    assert.equal(start.day, end.day, s.id);
    const name = JSON.stringify({day: start.day, kind: s.kind, start_local: start.clock, end_local: end.clock});
    blocks.set(name, (blocks.get(name) || 0) + 1);
  }
  assert.deepEqual([...blocks].map(([name, n]) => ({...JSON.parse(name), sessions_at_once: n})).sort((a, b) => `${a.day} ${a.start_local} ${a.kind}`.localeCompare(`${b.day} ${b.start_local} ${b.kind}`)),
    [...PROGRAM_ANCHOR.blocks].sort((a, b) => `${a.day} ${a.start_local} ${a.kind}`.localeCompare(`${b.day} ${b.start_local} ${b.kind}`)));
  // The anchored days are the middle of the week; what lies on the day before and the day after is ours.
  assert.deepEqual([e.edition.starts_on, e.edition.ends_on, PROGRAM_ANCHOR.days], ['2026-12-08', '2026-12-12', ['2026-12-09', '2026-12-10', '2026-12-11']]);
  for (const s of e.sessions.filter(x => ['consortium', 'workshop'].includes(x.kind))) assert.ok(!PROGRAM_ANCHOR.days.includes(wall(offsets, s.start).day), s.id);
  // The opening rules carry the printed sizes and the standing of each upload; the recording deadline is the stated date.
  const rule = (topic, type) => e.policies.find(p => p.topic === topic && p.presentation_type === type && p.version === 1).rule;
  const size = r => ({width_cm: r.width_cm, height_cm: r.height_cm, orientation: r.orientation});
  assert.deepEqual([size(rule('poster_boards', 'main_poster')), size(rule('poster_boards', 'workshop_poster'))], [PROGRAM_ANCHOR.printed_poster.main_conference, PROGRAM_ANCHOR.printed_poster.workshop]);
  const files = rule('files', 'main_poster').files;
  assert.deepEqual(PROGRAM_ANCHOR.author_uploads.map(u => [u.item, u.standing.split(',')[0]]), [['virtual poster', 'asked for'], ['paper thumbnail', 'asked for'], ['recorded video', 'strongly recommended']]);
  assert.deepEqual([files.eposter, files.thumbnail, files.recording], ['required', 'required', 'optional']);
  assert.match(PROGRAM_ANCHOR.author_uploads[2].timing, /November 13/);
  assert.equal(wall(offsets, e.edition.deadlines.recording).day, '2026-11-13');
  // No other edition uses the grid.
  for (const other of eds.filter(x => x !== e)) assert.ok(other.sessions.filter(s => s.kind === 'poster').every(s => Date.parse(s.end) - Date.parse(s.start) < 3 * 3600000), other.edition.id);
});

test('evaluation: every stored offset is the time-zone table\'s, and the zone data built into Node agrees', () => {
  assert.deepEqual(sorted(ZONE_ANCHOR.zones.map(z => z.edition_id)), sorted(EDITION_IDS));
  let checked = 0;
  for (const e of eds) {
    const zone = ZONE_ANCHOR.zones.find(z => z.edition_id === e.edition.id);
    assert.equal(e.edition.timezone, zone.iana);
    assert.deepEqual(e.edition.utc_offsets, zone.offsets.map(({from, offset}) => ({from, offset})), e.edition.id);
    assert.equal(L.EDITIONS.find(x => x.id === e.edition.id).zone, zone.iana);
    const instants = [...e.sessions.flatMap(s => [s.start, s.end]), ...Object.values(e.edition.deadlines), ...e.revisions.map(r => r.published_at), ...e.announcements.map(a => a.published_at)];
    for (const at of instants) { assert.equal(wall(e.edition.utc_offsets, at).offset, builtInOffset(zone.iana, at), `${e.edition.id} ${at}`); checked += 1; }
    // Sessions are in the conference's day, at conference hours: nothing starts before 08:00 or ends after 22:00 local, except the evening poster block of the anchored grid.
    for (const s of e.sessions) {
      const start = wall(e.edition.utc_offsets, s.start), end = wall(e.edition.utc_offsets, s.end);
      assert.ok(start.day >= e.edition.starts_on && end.day <= e.edition.ends_on && start.clock >= '08:00' && end.clock <= '22:00' && start.day === end.day, `${s.id} ${start.day} ${start.clock}-${end.clock}`);
    }
  }
  assert.ok(checked > 800);
  // Five of the six zones change their offset inside the window, and the table says so.
  assert.equal(eds.filter(e => new Set(e.edition.utc_offsets.map(o => o.offset)).size > 1).length, 5);
});

// ---------------------------------------------------------------- where the rest comes from

test('evaluation: names and affiliations come from the invented lists', () => {
  const bound = new Map(L.ACCOUNTS.flatMap(a => [a.person, a.colleague]).map(p => [p.id, p]));
  const given = new Set(L.GIVEN), family = new Set(L.FAMILY);
  const places = new Set([...L.FORMS.flatMap(form => L.PLACES.map(place => form.replace('%s', place))), ...L.COMPANIES]);
  const people = new Map(eds.flatMap(e => e.people).map(p => [p.id, p]));
  assert.ok(people.size > 3000);
  for (const person of people.values()) {
    if (bound.has(person.id)) { assert.deepEqual(person, bound.get(person.id)); continue; }
    const [first, ...rest] = person.name.split(' ');
    assert.ok(given.has(first) && family.has(rest.join(' ')), person.name);
    assert.ok(places.has(person.affiliation), person.affiliation);
    assert.match(person.id, /^att-\d{5}$/);
  }
  // A person keeps one name and one affiliation in every edition they appear in.
  for (const e of eds) for (const person of e.people) assert.deepEqual(person, people.get(person.id));
  assert.ok([...people.keys()].filter(id => eds.filter(e => e.people.some(p => p.id === id)).length > 1).length > 500, 'people return the next year');
});

test('evaluation: the event log is valid, in time order, and holds every kind of event', () => {
  const valid = compile(require('../schemas/events.schema.json'), path.join(pkg, 'schemas'));
  assert.equal(EVENTS.schema, 'posterloft.evaluation.events.v1');
  for (const row of EVENTS.events) assert.ok(valid(row.event), row.event.event_id);
  assert.deepEqual(repeated(EVENTS.events.map(row => row.event.event_id)), []);
  const times = EVENTS.events.map(row => Date.parse(row.event.at));
  assert.ok(times.every((t, i) => i === 0 || t >= times[i - 1]));
  assert.deepEqual(sorted(Object.keys(tally(EVENTS.events.map(row => row.event.operation)))),
    ['announcement.publish', 'chairs.review', 'deadline.move', 'policy.publish', 'program.revise', 'registration.update'].map(name => `${APP}.${name}`));
  for (const e of eds) {
    const of = EVENTS.events.filter(row => row.edition_id === e.edition.id), op = name => of.filter(row => row.event.operation === `${APP}.${name}`);
    // Each later revision is one program.revise event; each later rule version one policy.publish; each announcement one event or one the hub wrote itself.
    assert.equal(op('program.revise').length, e.revisions.length - 1, e.edition.id);
    assert.equal(op('policy.publish').length, e.policies.filter(p => p.version > 1).length, e.edition.id);
    assert.deepEqual(sorted(op('announcement.publish').map(row => row.event.payload.id)), sorted(e.announcements.filter(a => !a.id.startsWith('ann-sys-')).map(a => a.id)), e.edition.id);
    assert.deepEqual([op('chairs.review').length, op('deadline.move').length], [1, 1], e.edition.id);
    for (const row of of.filter(x => x.mirrors)) assert.equal(of.find(x => x.event.event_id === row.mirrors).event.operation, `${APP}.chairs.review`);
  }
});
