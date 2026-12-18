#!/usr/bin/env node
'use strict';
// Date coverage of the delivered data, counted from what the Agent tools return and not from file contents.
// The seed is loaded into a real Core instance over MCP; the schedule is replayed with env.apply_event and the clock is
// moved with env.advance_time to the end of November and of December 2026; at each of the three instants every record is
// read back through the Agent connection and counted by month in America/Chicago. The script also proves that a scheduled
// posting is absent from postings.search one second before its event, and checks the split at the clock in the files.
// Writes COVERAGE.md; with --check it compares instead. Needs the PALE checkout (or PALE_RUNTIME_ROOT).
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const app = path.resolve(__dirname, '..');
let root = app, runtime = process.env.PALE_RUNTIME_ROOT;
if (!runtime) { while (!fs.existsSync(path.join(root, 'runtime/launch.cjs'))) { const parent = path.dirname(root); if (parent === root) throw Error('Run inside the public PALE checkout, or set PALE_RUNTIME_ROOT.'); root = parent; } runtime = path.join(root, 'runtime'); }
const {Client} = require(path.join(path.resolve(runtime), 'client.cjs'));
const APP = 'wrenboard', ZONE = 'America/Chicago', CLOCK = require('../fixtures/clock.json').initial_time;
const seed = require('../fixtures/minimal.json'), schedule = require('../fixtures/schedules/late-2026.json'), federal = require('./usajobs.cjs').load(app);
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(app, file))).digest('hex');
const day = new Intl.DateTimeFormat('en-CA', {timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'});
// A federal announcement is counted on its source open date (its timestamp is that date at 00:00 Eastern); everything else on its date in the candidate's zone.
const local = (iso, own = false) => own ? iso.slice(0, 10) : day.format(new Date(iso));
const MONTHS = []; for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) MONTHS.push(y + '-' + String(m).padStart(2, '0'));
const TYPES = ['posting (synthetic)', 'posting (real, USAJOBS)', 'résumé version', 'saved search', 'application', 'interview round', 'offer', 'message', 'notification'];

(async () => {
  // The split at the clock, in the files: nothing seeded is at or after it and nothing scheduled is before it.
  for (const p of seed.postings) assert.ok(Date.parse(p.posted_at) < Date.parse(CLOCK), 'A seeded posting is at or after the clock: ' + p.posting_id);
  for (const e of schedule) assert.ok(Date.parse(e.at) >= Date.parse(CLOCK), 'A scheduled event is before the clock: ' + e.event_id);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wrenboard-coverage-')), registry = path.join(app, 'registry.json');
  const infra = new Client(APP, 'infra', 'coverage', stateDir, 'wrenboard-coverage', {registry, initialProfile: 'sandbox'}), agent = new Client(APP, 'agent', 'coverage', stateDir, 'wrenboard-coverage', {registry});
  try {
    await infra.initialize(); await agent.initialize();
    const version = async () => (await infra.call('env.snapshot')).version;
    const read = async (name, args = {}) => { const r = await agent.call(APP + '.' + name, args); assert.equal(r.status, 'ok', name + ': ' + r.message); return r; };
    const all = async (name, key, args = {}) => { const rows = []; for (let offset = 0; ; offset += 200) { const r = await read(name, {...args, limit: 200, offset}); rows.push(...r[key]); if (rows.length >= r.total) return rows; } };
    // Everything the Agent can read, as dated records.
    async function census() {
      const rows = [];
      for (const p of await all('postings.search', 'postings', {order: 'oldest'})) rows.push([p.source === 'usajobs' ? TYPES[1] : TYPES[0], p.posted_at, p.source === 'usajobs']);
      for (const r of (await read('resumes.list', {include_archived: true})).resumes) for (const v of (await read('resumes.get', {id: r.resume_id})).resume.versions) rows.push([TYPES[2], v.created_at]);
      for (const s of (await read('searches.list')).searches) rows.push([TYPES[3], s.created_at]);
      for (const x of await all('applications.list', 'applications')) rows.push([TYPES[4], x.submitted_at]);
      for (const i of (await read('interviews.list')).interviews) rows.push([TYPES[5], i.proposed_at]);
      for (const o of (await read('offers.list')).offers) rows.push([TYPES[6], o.extended_at]);
      for (const t of (await read('threads.list')).threads) for (const m of (await read('threads.get', {id: t.thread_id})).thread.messages) rows.push([TYPES[7], m.at]);
      for (const n of await all('notifications.list', 'notifications')) rows.push([TYPES[8], n.at]);
      return rows;
    }
    const now = async () => (await read('account.get')).account.now;
    const atClock = await census(); assert.equal(Date.parse(await now()), Date.parse(CLOCK));
    // One second before its event a scheduled posting cannot be found.
    const first = schedule.find(e => e.operation === 'wrenboard.posting.published'), id = first.payload.posting.posting_id, before = new Date(Date.parse(first.at) - 1000).toISOString().replace('.000Z', 'Z');
    let done = 0;
    const replayTo = async limit => { while (done < schedule.length && Date.parse(schedule[done].at) <= Date.parse(limit)) { const e = schedule[done];
        if (e === first) { assert.equal((await infra.call('env.advance_time', {expected_version: await version(), virtual_now: before, request_id: 'cov-before'})).status, 'committed');
          assert.ok(!(await all('postings.search', 'postings', {order: 'newest'})).some(p => p.posting_id === id), 'absent one second before'); assert.equal((await agent.call(APP + '.postings.get', {id})).status, 'not_found'); }
        const r = await infra.call('env.apply_event', {expected_version: await version(), event: e}); assert.equal(r.status, 'committed', 'A scheduled event was rejected: ' + e.event_id + ' ' + r.message); done += 1;
        if (e === first) assert.ok((await all('postings.search', 'postings', {order: 'newest'})).some(p => p.posting_id === id), 'present after its event'); }
      assert.equal((await infra.call('env.advance_time', {expected_version: await version(), virtual_now: limit, request_id: 'cov-' + limit})).status, 'committed'); };
    await replayTo('2026-11-30T23:59:59-06:00'); const atNovember = await census();
    await replayTo('2026-12-31T23:59:59-06:00'); const atDecember = await census();
    assert.equal(done, schedule.length);

    const table = rows => { const t = {}; for (const [type, at, own] of rows) { const m = local(at, own).slice(0, 7); t[m] ??= {}; t[m][type] = (t[m][type] || 0) + 1; } return t; };
    const final = table(atDecember), dates = [...new Set(atDecember.map(([, at, own]) => local(at, own)))].sort(), inWindow = dates.filter(d => d >= '2025-01-01' && d <= '2026-12-31');
    const gaps = []; for (let k = 1; k < inWindow.length; k++) { const days = Math.round((Date.parse(inWindow[k]) - Date.parse(inWindow[k - 1])) / 86400000); if (days > 14) gaps.push(inWindow[k - 1] + ' to ' + inWindow[k] + ' (' + days + ' days)'); }
    const total = (rows, type) => rows.filter(r => r[0] === type).length;
    const month = (rows, m) => rows.filter(([, at, own]) => local(at, own).slice(0, 7) === m).length;
    const lines = ['# Date coverage', '',
      'Counted by `scripts/coverage.cjs` from what the Agent tools return on a real Core instance: the seed is loaded, the schedule is replayed with `env.apply_event`, the clock is moved with `env.advance_time`, and every record is read back through the Agent connection. Dates are calendar dates in ' + ZONE + '; a federal announcement is counted on its source open date. `node scripts/coverage.cjs --check` reproduces this file.', '',
      '## Files', '', '| File | SHA-256 |', '| :--- | :--- |', ...['fixtures/minimal.json', 'fixtures/schedules/late-2026.json', 'fixtures/smoke.json', 'fixtures/clock.json', 'data/sources/usajobs/index.json'].map(f => '| `' + f + '` | `' + sha(f) + '` |'), '',
      '## What is queryable, and when', '',
      'The fixture clock is ' + CLOCK + '. A record is in the seed when it is strictly before that instant and in the schedule when it is at or after it; the build fails otherwise. A posting cannot be read before it is published: one second before the event of `' + id + '` (' + first.at + ') neither `postings.search` nor `postings.get` returns it, and after the event both do. This is asserted on every run.', '',
      '| Record type | Readable at the clock | After the replay to 30 November | After the replay to 31 December |', '| :--- | ---: | ---: | ---: |',
      ...TYPES.map(t => '| ' + t + ' | ' + total(atClock, t) + ' | ' + total(atNovember, t) + ' | ' + total(atDecember, t) + ' |'),
      '| **all** | ' + atClock.length + ' | ' + atNovember.length + ' | ' + atDecember.length + ' |', '',
      'Scheduled events: ' + schedule.length + ', all applied without a rejection. Real announcements: ' + federal.postings.length + ' from USAJOBS Historic JOA, retrieved ' + federal.retrieved_at.slice(0, 10) + '; ' +
        federal.postings.filter(p => Date.parse(p.posted_at) < Date.parse(CLOCK)).length + ' are in the seed and ' + federal.postings.filter(p => Date.parse(p.posted_at) >= Date.parse(CLOCK)).length + ' arrive through the schedule. After the retrieval date the schedule is synthetic only. Every other record is synthetic.', '',
      '## Records per month, after the full replay', '', 'Each cell is the number of records dated in that month that the Agent tools return once the schedule has been replayed. The last two columns give the same month\'s total as it could be read at the clock, and the number of distinct dates.', '',
      '| Month | ' + TYPES.join(' | ') + ' | Total | Readable at the clock | Distinct dates |', '| :--- |' + ' ---: |'.repeat(TYPES.length + 3),
      ...MONTHS.map(m => '| ' + m + ' | ' + TYPES.map(t => final[m]?.[t] || 0).join(' | ') + ' | ' + month(atDecember, m) + ' | ' + month(atClock, m) + ' | ' + inWindow.filter(d => d.startsWith(m)).length + ' |'), '',
      'Earliest record: ' + dates[0] + '. Latest record: ' + dates.at(-1) + '. Records dated in the window 2025-01-01 to 2026-12-31: ' + atDecember.filter(([, at, own]) => local(at, own) >= '2025-01-01' && local(at, own) <= '2026-12-31').length + ' of ' + atDecember.length + ' on ' + inWindow.length + ' distinct dates.',
      'Gaps longer than 14 days between consecutive dated records: ' + (gaps.length ? gaps.join('; ') : 'none') + '.',
      'Months with fewer than three real announcements: ' + (MONTHS.filter(m => m <= federal.retrieved_at.slice(0, 7) && (final[m]?.[TYPES[1]] || 0) < 3).join(', ') || 'none') + ' (up to the retrieval month).', '',
      'Left out of the counts: employers and recruiters (they carry no date), saved postings (a flag on a posting) and log rows (one per write or event, already represented by the record it concerns).', ''];
    const body = lines.join('\n'), file = path.join(app, 'COVERAGE.md');
    if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { console.error('COVERAGE.md does not match the delivered files.'); process.exitCode = 1; } else console.log('COVERAGE.md matches the delivered files.'); }
    else { fs.writeFileSync(file, body); console.log('COVERAGE.md written: ' + atDecember.length + ' records after the replay, ' + inWindow.length + ' distinct dates.'); }
  } finally { await Promise.allSettled([infra.close(), agent.close()]); fs.rmSync(stateDir, {recursive: true, force: true}); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
