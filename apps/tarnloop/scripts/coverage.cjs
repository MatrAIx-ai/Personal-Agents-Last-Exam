#!/usr/bin/env node
'use strict';
// Counts the delivered dataset and writes COVERAGE.md.
// The counts are of what can be read, not of file contents: the seed is loaded into a real Core
// instance, every record type is read back through the Agent's own tools at the fixture clock, the
// schedule is then applied through Infra event by event, and everything is read again at the end.
// Needs the PALE checkout (or PALE_RUNTIME_ROOT). Run with --check to recompute and compare.
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
let dir = root, runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) { while (!fs.existsSync(path.join(dir, 'runtime/launch.cjs'))) { const parent = path.dirname(dir); if (parent === dir) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT.'); dir = parent; } runtime = path.join(dir, 'runtime'); }
const {Client} = require(path.join(path.resolve(runtime), 'client.cjs'));
const APP = 'tarnloop', ZONE = 'America/Los_Angeles', FROM = '2025-01', TO = '2026-12';
const CLOCK = require('../fixtures/clock.json').initial_time;
const FILES = ['fixtures/minimal.json', 'fixtures/schedules/late-2026.json', 'fixtures/clock.json'];
// Record type, the tool it is read with, and the date that says when the record came to exist or happened.
const TYPES = [['activities', 'activities.list', 'started_at'], ['comments', 'activities.get', 'created_at'], ['companions', 'activities.get', 'invited_at'], ['followers', 'athletes.list', 'requested_at'],
  ['tags', 'tags.list', 'received_at'], ['challenges', 'challenges.list', 'created_at'], ['notifications', 'notifications.list', 'at']];
const hash = name => crypto.createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex');
const local = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
const dateOf = text => local.format(new Date(text));
const months = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) months.push(y + '-' + String(m).padStart(2, '0'));

(async () => {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tarnloop-coverage-')), clients = [];
  const open = async role => { const c = new Client(APP, role, 'coverage', stateDir, 'tarnloop-coverage', {registry: path.join(root, 'registry.json'), ...(role === 'infra' ? {initialProfile: 'sandbox'} : {})}); clients.push(c); await c.initialize(); return c; };
  try {
    const infra = await open('infra'), agent = await open('agent');
    const read = async (name, args = {}) => { const r = await agent.call(APP + '.' + name, args); if (r.status !== 'ok') throw Error(name + ': ' + r.status + ' ' + (r.message || '')); return r; };
    const all = async (name, key, args = {}) => { const rows = []; for (;;) { const r = await read(name, {...args, limit: 100, offset: rows.length}); rows.push(...r[key]); if (!r[key].length || rows.length >= r.total) return rows; } };
    // Everything the Agent can read, as {type, id, date}.
    const readAll = async () => {
      const out = [], put = (type, id, value) => out.push({type, id: String(id), value});
      const activities = await all('activities.list', 'activities', {include_deleted: true});
      for (const a of activities) {
        put('activities', a.activity_id, a.started_at);
        if (a.state === 'deleted') continue;                                         // a deleted activity cannot be opened; its comments were removed with it
        const got = await read('activities.get', {id: a.activity_id});
        for (const c of got.comments) put('comments', c.comment_id, c.created_at);
        for (const c of got.companions) put('companions', a.activity_id + '|' + c.athlete_id, c.invited_at);
      }
      for (const a of await all('athletes.list', 'athletes')) if (a.requested_at) put('followers', a.athlete_id + '|' + a.requested_at, a.requested_at);   // a new request by the same athlete is a new record
      for (const t of (await read('tags.list')).tags) put('tags', t.tag_id, t.received_at);
      for (const c of (await read('challenges.list')).challenges) put('challenges', c.challenge_id, c.created_at);
      for (const n of await all('notifications.list', 'notifications')) put('notifications', n.notification_id, n.at);
      return out;
    };
    const now = async () => (await read('account.get')).now;
    if (await now() !== CLOCK) throw Error('The run did not start at the fixture clock.');
    const atClock = await readAll();
    const snapshot0 = (await infra.call('env.snapshot')).snapshot.data;
    // A scheduled activity cannot be read one second before its event.
    const schedule = JSON.parse(fs.readFileSync(path.join(root, FILES[1]), 'utf8')), first = schedule.find(e => e.operation === APP + '.activity.synced');
    const before = new Date(Date.parse(first.at) - 1000).toISOString();
    await infra.call('env.advance_time', {expected_version: (await infra.call('env.snapshot')).version, virtual_now: before, request_id: 'coverage-clock'});
    const early = await read('activities.list', {from: first.payload.activity.started_at, limit: 100});
    if (early.activities.some(a => a.activity_id === first.payload.activity.activity_id)) throw Error('A scheduled activity is readable before its event.');
    for (const e of schedule) { const r = await infra.call('env.apply_event', {expected_version: (await infra.call('env.snapshot')).version, event: e}); if (r.status !== 'committed') throw Error('Scheduled event ' + e.event_id + ': ' + r.status + ' ' + (r.message || '')); }
    const atEnd = await readAll(), endNow = await now();
    const snapshot1 = (await infra.call('env.snapshot')).snapshot.data;

    // Rows: part 'seed' (readable at the clock) or 'schedule' (readable only after its event).
    const source = JSON.parse(fs.readFileSync(path.join(root, 'data/sources/strava-challenges/2026-12-14.json'), 'utf8')), labels = JSON.parse(fs.readFileSync(path.join(root, 'evidence/data/labels.json'), 'utf8'));
    const labelOf = r => r.type === 'challenges' ? (labels[r.id]?.label || 'synthetic') : 'synthetic', real = new Set(source.challenges.map(c => c.tarnloop.challenge_id));
    const known = new Set(atClock.map(r => r.type + ' ' + r.id)), rows = [], invalid = [], outside = [];
    for (const [r, part] of [...atClock.map(r => [r, 'seed']), ...atEnd.filter(r => !known.has(r.type + ' ' + r.id)).map(r => [r, 'schedule'])]) {
      if (typeof r.value !== 'string' || Number.isNaN(Date.parse(r.value))) { invalid.push(r.type + ' ' + r.id); continue; }
      const date = dateOf(r.value), month = date.slice(0, 7);
      if (month < FROM || month > TO) { outside.push(r.type + ' ' + r.id); continue; }
      if (part === 'seed' && Date.parse(r.value) >= Date.parse(CLOCK)) throw Error('A record readable at the clock is dated at or after it: ' + r.type + ' ' + r.id);
      rows.push({type: r.type, id: r.id, date, month, part, label: labelOf(r), real: labelOf(r) === 'real'});
    }
    if (atClock.some(r => r.type !== 'followers' && !atEnd.some(x => x.type === r.type && x.id === r.id))) throw Error('A record readable at the clock is gone after the schedule.');
    for (const r of rows) if (r.part === 'schedule' && r.date < dateOf(CLOCK)) throw Error('A record added by the schedule is dated before the clock.');
    const distinct = list => new Set(list.map(r => r.date)).size;
    const span = list => { const d = list.map(r => r.date).sort(); return d.length ? d[0] + ' to ' + d.at(-1) : 'none'; };
    const of = (part, type) => rows.filter(r => (!part || r.part === part) && (!type || r.type === type));
    const textual = h => ['Read with', 'Date field', 'Range at the clock', 'Range after the schedule', 'SHA-256', 'Range'].includes(h);
    const table = (head, body) => ['| ' + head.join(' | ') + ' |', '|' + head.map((h, i) => i && !textual(h) ? ' ---: |' : ' --- |').join(''), ...body.map(r => '| ' + r.join(' | ') + ' |')].join('\n');

    const out = [];
    out.push('# Tarnloop data coverage', '');
    out.push('Written by `node scripts/coverage.cjs`; `node scripts/coverage.cjs --check` recomputes it and compares. Do not edit by hand.', '');
    out.push('- **Window:** 2025-01-01 to 2026-12-31, inclusive.');
    out.push('- **Counting time zone:** `' + ZONE + '`. Every timestamp carries an offset and is converted to this zone before its date is taken. There are no date-only records.');
    out.push('- **How it is counted:** the seed is loaded into a real Core instance and read back through the Agent\'s tools at the fixture clock (`' + CLOCK + '`); the ' + schedule.length +
      ' events of the schedule are then applied through `env.apply_event`, which carries the clock to each event\'s own time, and everything is read again at `' + endNow + '`. The numbers are counts of what a run can read, not of file contents.');
    out.push('- **Delivered dataset:** `fixtures/minimal.json` (the seed, which also fills the `app.json` seed slot) with `fixtures/schedules/late-2026.json`. `fixtures/smoke.json` is a separate small fixture for unit tests and is not counted here.');
    out.push('- **Provenance:** two labelled sources and one label per record (`evidence/data/labels.json`). Real: the ' + real.size + ' challenges of the original\'s public list for December 2026, all of that list (`data/sources/strava-challenges/`, retrieved ' + source.retrieved_at.slice(0, 10) + '), in the seed. Filled: the four monthly totals of that list for every earlier month of the window. Synthetic: everything else, generated by `scripts/build-fixtures.cjs` from a fixed seed. No real person, place or club, and no generated record is presented as an observed fact.', '');
    out.push('## Files', '', table(['File', 'SHA-256'], FILES.map(f => ['`' + f + '`', '`' + hash(f) + '`'])), '');
    out.push('## Record types', '');
    out.push(table(['Record type', 'Read with', 'Date field', 'At the clock', 'Dates', 'Range at the clock', 'Added by the schedule', 'Dates', 'Range after the schedule'],
      TYPES.map(([t, tool, field]) => ['`' + t + '`', '`' + tool + '`', '`' + field + '`', of('seed', t).length, distinct(of('seed', t)), span(of('seed', t)), of('schedule', t).length, distinct(of('schedule', t)), span(of('schedule', t))])), '');
    out.push('"Added by the schedule" are records that exist only once their event has been applied. They are in no seed: the check above reads `activities.list` one second before the first scheduled upload (`' +
      first.payload.activity.activity_id + '`, event at ' + first.at + ') and does not find it.', '');
    out.push(table(['Scope', 'Records', 'Distinct dates', 'Range'], [['Readable at the clock (history)', 'seed'], ['Added by the schedule (after the clock)', 'schedule'], ['Both: global deduplicated dates', null]]
      .map(([label, part]) => [label, of(part).length, distinct(of(part)), span(of(part))])), '');
    out.push('Log rows are read by graders from `env.snapshot`, not by the Agent: ' + snapshot0.log.length + ' at the clock and ' + snapshot1.log.length + ' after the schedule (one for each committed write and each applied event). They are not in the counts above.', '');
    out.push('## By month', '', 'Counts per record type are of records readable at the clock, except the last three columns. "Dates" is the number of distinct calendar dates in the month.', '');
    out.push(table(['Month', ...TYPES.map(t => t[0]), 'Total at the clock', 'Dates', 'Added by the schedule', 'Dates', 'All dates'], months.map(m => {
      const s = rows.filter(r => r.month === m && r.part === 'seed'), l = rows.filter(r => r.month === m && r.part === 'schedule');
      return [m, ...TYPES.map(t => s.filter(r => r.type === t[0]).length), s.length, distinct(s), l.length, distinct(l), distinct([...s, ...l])]; })), '');
    out.push('## By source', '');
    out.push('A challenge is **real** when its name, goal and dates are those of a card on the original\'s public list (business names as published). It is **filled** when it repeats one of the four monthly totals of that list (Run 100K, Ride 200K, Elevation, 400-minute) for an earlier month; its label names the record it is based on. **Mixed** is not used. ' +
      'A challenge\'s `created_at` (the date counted in the tables above) is the time Tarnloop\'s history publishes it and is not an observed time; the table below also counts challenges by the month they run in. ' +
      'The log, the people, the comments, the tags and the notifications are one athlete\'s own records, which the original does not publish; they are synthetic. Earlier months of the challenge list cannot be retrieved as kept pages (see `not_retrievable` in the source file).', '');
    const sourced = (type, label) => rows.filter(r => r.type === type && r.label === label);
    out.push(table(['Record type', 'Real', 'Range', 'Filled', 'Range', 'Synthetic', 'Range'], TYPES.map(([t]) => ['`' + t + '`', sourced(t, 'real').length, span(sourced(t, 'real')), sourced(t, 'filled').length, span(sourced(t, 'filled')), sourced(t, 'synthetic').length, span(sourced(t, 'synthetic'))])), '');
    const runsIn = {}; for (const c of snapshot1.challenges) runsIn[c.challenge_id] = dateOf(c.starts_at).slice(0, 7);
    const runMonths = [...new Set(Object.values(runsIn))].sort(), challengeRows = rows.filter(r => r.type === 'challenges'), share = (a, b) => b ? Math.round(100 * a / b) + '%' : '';
    out.push('Challenges by the month they run in (`starts_at`), which is how `evidence/data/real-data-report.md` counts them. From the collection month on, the share is real over all; before it, real and filled over all.', '');
    out.push(table(['Runs in', 'Real', 'Filled', 'Synthetic', 'Share'], runMonths.map(m => { const inMonth = challengeRows.filter(r => runsIn[r.id] === m), n = l => inMonth.filter(r => r.label === l).length;
      return [m, n('real'), n('filled'), n('synthetic'), m >= '2026-12' ? share(n('real'), inMonth.length) + ' real' : share(n('real') + n('filled'), inMonth.length) + ' real or filled']; })), '');
    out.push(table(['Month published', 'Real challenges', 'Filled challenges', 'Synthetic challenges', 'Other records (synthetic)'], months.map(m => { const inMonth = rows.filter(r => r.month === m), n = l => inMonth.filter(r => r.type === 'challenges' && r.label === l).length;
      return [m, n('real'), n('filled'), n('synthetic'), inMonth.filter(r => r.type !== 'challenges').length]; })), '');
    out.push('Real challenges: ' + [...real].sort().map(id => '`' + id + '`').join(', ') + ', all 2026-12-01 to 2026-12-31: every card of the list, none left out. Collected on the contributor\'s machine: ' + source.challenges.length + ' records from one page (' + source.raw_page_bytes.toLocaleString('en-US') + ' bytes, SHA-256 `' + source.raw_page_sha256 + '`), retrieved ' + source.retrieved_at + '; the seed holds all of them. The record kinds, the manifest and the check are in `evidence/data/`.', '');
    out.push('## Gaps', '');
    const dates = [...new Set(rows.map(r => r.date))].sort(), gaps = [], dayNo = d => Date.parse(d + 'T00:00:00Z') / 86400000, edges = ['2024-12-31', ...dates, '2027-01-01'];
    for (let i = 1; i < edges.length; i++) { const n = dayNo(edges[i]) - dayNo(edges[i - 1]) - 1; if (n >= 7) gaps.push([edges[i - 1], edges[i], n]); }
    const empty = months.filter(m => !rows.some(r => r.month === m));
    out.push('- Months with no record: ' + (empty.length ? empty.join(', ') : 'none') + '.');
    for (const [t] of TYPES) { const none = months.filter(m => !rows.some(r => r.month === m && r.type === t)); out.push('- Months with no `' + t + '` record: ' + (!none.length ? 'none' : none.length > 6 ? none.length + ' of 24' : none.join(', ')) + '.'); }
    out.push('- Runs of 7 or more days with no record of any type (window edges included): ' + (gaps.length ? '' : 'none.'));
    for (const [a, b, n] of gaps) out.push('  - ' + n + ' days between ' + a + ' and ' + b);
    out.push('- Longest run: ' + Math.max(0, ...gaps.map(g => g[2])) + ' days.', '');
    out.push('The history has one planned break: no training from 9 to 20 February 2026 (an illness), which with the days around it gives the longest run. `followers`, `tags`, `companions` and `challenges` are occasional by nature.', '');
    out.push('## Left out', '');
    out.push('- `places` and `athletes` have no date field and are not counted (' + snapshot0.places.length + ' places, ' + snapshot0.athletes.length + ' athletes including the account holder; the schedule adds ' + (snapshot1.athletes.length - snapshot0.athletes.length) + ' athlete).');
    out.push('- A follower is counted at the latest request (`requested_at`); earlier requests of the same athlete are kept in the record and not counted again.');
    out.push('- Comments of deleted activities cannot be read by the Agent and are not counted (' + snapshot0.comments.filter(c => snapshot0.activities.find(a => a.activity_id === c.activity_id).deleted_at).length + ' at the clock).');
    out.push('- Secondary and planned dates are not counted: `created_at` and `updated_at` of an activity, `deleted_at`, `removed_at`, `starts_at` and `ends_at` of a challenge, `joined_at`.');
    out.push('- Records with a missing or invalid date: ' + invalid.length + (invalid.length ? ' (' + invalid.join(', ') + ')' : '') + '.');
    out.push('- Records dated outside the window: ' + outside.length + (outside.length ? ' (' + outside.join(', ') + ')' : '') + '.', '');
    const body = out.join('\n'), file = path.join(root, 'COVERAGE.md');
    if (process.argv.includes('--check')) {
      if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { console.error('COVERAGE.md is out of date. Run node scripts/coverage.cjs.'); process.exitCode = 1; }
      else console.log('COVERAGE.md matches the delivered files.');
    } else { fs.writeFileSync(file, body); console.log(JSON.stringify({at_clock: of('seed').length, clock_dates: distinct(of('seed')), added_by_schedule: of('schedule').length, all_dates: dates.length, empty_months: empty}, null, 1)); }
  } catch (e) { console.error(e.message); process.exitCode = 1; }
  finally { await Promise.allSettled(clients.map(c => c.close())); fs.rmSync(stateDir, {recursive: true, force: true}); }
})();
