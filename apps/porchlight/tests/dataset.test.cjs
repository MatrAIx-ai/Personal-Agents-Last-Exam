'use strict';
// Evaluation dataset: load and query on the public runtime.
// Every seed under datasets/evaluation/ is loaded through env.load_seed (Infra connection) into its own run,
// and the Agent read tools must return exactly what the committed coverage report states: the same totals per kind,
// the same number per month (visits by their start, other records by their creation, in America/Chicago), the same
// statuses read at the clock, and the same weekly totals for every week of the window.
// Visits are read with porchlight.visits.list one calendar month at a time (the tool allows at most 62 days).
// The real-Core part is skipped when this package stands alone. Run: npm run test:dataset
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const lib = require('../scripts/dataset-lib.cjs');
const time = require('../src/time.cjs');
const rules = require('../src/rules.cjs');

const appDir = path.resolve(__dirname, '..');
function findRuntime() {
  if (process.env.PALE_RUNTIME_ROOT) return path.resolve(process.env.PALE_RUNTIME_ROOT);
  for (let dir = appDir; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, 'runtime/verify.cjs'))) return path.join(dir, 'runtime');
  }
  return null;
}
const runtime = findRuntime();
const options = {skip: runtime ? false : 'public runtime not found next to this package'};
const coverage = require('../datasets/evaluation/coverage.json');
const script = (name, ...args) => execFileSync(process.execPath, [path.join(appDir, 'scripts', name), ...args], {encoding: 'utf8'});

test('the seed files are what the generator writes, and the coverage report is what the seed files give', () => {
  assert.match(script('generate-dataset.cjs', '--check'), /Dataset check passed/);
  assert.match(script('dataset-report.cjs', '--check'), /Coverage report matches/);
  // The data report's labels and the comparison with published figures are of these seed files, not of earlier ones.
  assert.match(script('real-data.cjs', '--check'), /match the seeds/);
  script('dataset-distribution.cjs', '--check');
});

test('the coverage report covers every month of 2025-01 .. 2026-12 with the promised volumes', () => {
  assert.deepEqual(coverage.months.map(m => m.month), lib.months());
  for (const month of coverage.months) assert.ok(month.visits >= 40, month.month + ' has ' + month.visits + ' visits');
  assert.equal(coverage.months.reduce((n, m) => n + m.total, 0), coverage.total_records);
  assert.equal(coverage.months.reduce((n, m) => n + m.visits, 0), coverage.by_kind.visit);
  assert.equal(coverage.by_kind.time_record, coverage.statuses_at_clock.visit.completed, 'every completed visit has a time record');
  assert.deepEqual([coverage.problems, coverage.provenance.real, coverage.counting_zone, coverage.seeds.length], [[], 0, 'America/Chicago', 32]);
  assert.ok(coverage.earliest >= '2025-01-01' && coverage.latest <= '2026-12-31');
  // Three to six authorization periods per household (at least two changes of the authorized hours).
  for (const seed of coverage.seeds) assert.ok(seed.authorization_periods.length >= 3 && seed.authorization_periods.length <= 6, seed.slug);
  // Every stored and derived status occurs.
  for (const [kind, tally] of Object.entries(coverage.statuses_at_clock)) for (const [status, n] of Object.entries(tally)) assert.ok(n >= 1, kind + ' ' + status);
});

// The reviewer's targets on PR #224 (12-23), household by household.
test('each household: 2-5 family members with their own access, a care log for every completed visit, about a third of notes shared, 10-20 documents, 5-10 requests a year', () => {
  assert.ok(new Set(coverage.seeds.map(s => s.payer)).size >= 3, 'payers vary');
  for (const s of coverage.seeds) {
    assert.ok(s.family.length >= 2 && s.family.length <= 5, s.slug + ' family');
    assert.ok(new Set(s.family.map(m => m.access.join())).size >= 2, s.slug + ' access differs between members');
    assert.equal(s.care_log.with_care_log, s.care_log.completed_visits, s.slug + ' care logs');
    assert.ok(s.care_log.shared_note_share >= 28 && s.care_log.shared_note_share <= 40, s.slug + ' shared ' + s.care_log.shared_note_share + '%');
    assert.ok(s.care_log.shared_with_photo >= 1, s.slug + ' photos');
    const documents = Object.values(s.documents_by_category).reduce((a, b) => a + b, 0);
    assert.ok(documents >= 10 && documents <= 20, s.slug + ' ' + documents + ' documents');
    for (const year of ['2025', '2026']) {
      const n = s.requests_by_year[year].new_services + s.requests_by_year[year].care_plan_changes;
      // A household that joined within the year has the year's 5 in proportion to its months.
      const joined = lib.loadSeed(s.slug).data.family[0].invited_at.slice(0, 7), part = joined.startsWith(year) ? (13 - Number(joined.slice(5))) / 12 : joined > year ? 0 : 1;
      assert.ok(n >= Math.floor(5 * part) && n <= 10, s.slug + ' ' + n + ' requests in ' + year);
    }
    // Requests approved, declined and in review: a new service or a care plan change still pending at the clock.
    for (const status of ['approved', 'declined']) assert.ok(s.new_service_requests_by_status[status] >= 1, s.slug + ' new service ' + status);
    assert.ok((s.new_service_requests_by_status.pending || 0) + s.statuses_at_clock.plan_change.pending >= 1, s.slug + ' a request in review');
    assert.ok(s.messages.from_family >= 1 && s.messages.from_agency >= 1, s.slug + ' messages both ways');
  }
});

// Request texts and care notes are drawn from fixed pools, so a text may not name a time of day, a meal, a length or a
// birthday that its own record contradicts. The hours are the visit's, in the agency's offset.
test('request texts and care notes agree with the hours of the visit they belong to', () => {
  const HOURS = [[/\b(morning|breakfast)\b/i, (from, to) => from < 12], [/\bnoon\b/i, (from, to) => from <= 12 && to >= 12], [/\blunch\b/i, (from, to) => from < 14 && to > 11.5],
    [/\bafternoon\b/i, (from, to) => to > 12.5], [/\b(evening|tonight|dinner|supper|bedtime)\b/i, (from, to) => to > 17]];
  const clock = iso => Number(iso.slice(11, 13)) + Number(iso.slice(14, 16)) / 60;
  const wrong = [];
  let texts = 0;
  const agree = (where, text, start, end) => {
    if (!text) return;
    texts++;
    // The evening side of a pill organizer or the bedtime tablet is no time of the visit.
    const said = text.replace(/\b(morning|noon|evening|bedtime) (compartments?|tablets?|pills?|dose|side|slots?|box(es)?)\b/gi, '');
    for (const [word, fits] of HOURS) if (word.test(said) && !fits(clock(start), clock(end))) wrong.push(where + ' ' + start + '..' + end.slice(11, 16) + ': ' + text);
  };
  for (const {slug} of coverage.seeds) {
    const {data} = lib.loadSeed(slug), visits = new Map(data.visits.map(v => [v.id, v]));
    for (const c of data.changes) {
      const text = c.kind === 'add' ? c.description : c.note;
      agree(slug + ' ' + c.id, text, c.start, c.end);
      if (/\bbirthday\b/i.test(text || '')) wrong.push(slug + ' ' + c.id + ': ' + text);
      if (c.kind === 'extend' && /\bhour\b/i.test(text || '') && Date.parse(c.end) - Date.parse(c.previous_end) !== 3600000) wrong.push(slug + ' ' + c.id + ': ' + text);
    }
    for (const n of data.notes) if (visits.has(n.visit_id)) agree(slug + ' ' + n.id, [n.text, ...n.attachments.map(x => x.title)].join(' '), visits.get(n.visit_id).start, visits.get(n.visit_id).end);
  }
  assert.ok(texts > 1500, texts + ' texts');
  assert.deepEqual(wrong, []);
});

test('care notes agree with the care log of their visit', () => {
  // [words of the note, the task they are about, whether it was done]
  const CARE = [[/\bwalk(ed)? (to the|around|on the|in the)\b|\bshort walk\b|(?<!\bno )\bouting\b/i, /walk/i, true], [/\b(too cold and icy|stayed in)\b/i, /walk/i, false],
    [/\bshower\b(?!.*\bchair leg\b)/i, /shower/i, true], [/\binstead of a shower\b/i, /shower/i, false], [/\b(cooked|light meal|soup|sandwich|eggs)\b|(?<!\b(husband|wife|son|daughter) )\bmade (?:(?:him|her|a|an|some|the) )?(?:small |quick |light )?(soup|sandwich|oatmeal|eggs?|toast|lunch|breakfast|meal)\b/i, /light meal/i, true],
    [/\b(load of laundry|washed the towels|after the laundry)\b/i, /laundry/i, true], [/\bno laundry\b/i, /laundry/i, false],
    [/\bchanged the (bed )?sheets\b/i, /bedroom/i, true], [/\bblood pressure \d/i, /blood pressure/i, true]];
  const wrong = [];
  let compared = 0;
  for (const {slug} of coverage.seeds) {
    const {data} = lib.loadSeed(slug), logs = new Map(data.records.map(r => [r.visit_id, r]));
    for (const n of data.notes.filter(x => x.shared && logs.has(x.visit_id))) for (const [words, task, done] of CARE) {
      const logged = logs.get(n.visit_id).tasks_done.find(t => task.test(t.name));
      if (!logged || !words.test(n.text)) continue;
      compared++;
      if (logged.done !== done) wrong.push(slug + ' ' + n.id + ' "' + logged.name + '" ' + logged.done + ': ' + n.text);
    }
  }
  assert.ok(compared > 300, compared + ' compared');
  assert.deepEqual(wrong, []);
});

test('an appointment the family writes about is on a working day, from 8:00 on, and leaves at least an hour of that day\'s visit', () => {
  const wrong = [];
  let found = 0;
  const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hour = ([, h, m, half]) => Number(h) % 12 + (half === 'PM' ? 12 : 0) + Number(m) / 60, clock = iso => Number(iso.slice(11, 13)) + Number(iso.slice(14, 16)) / 60;
  for (const {slug} of coverage.seeds) {
    const {data} = lib.loadSeed(slug);
    for (const m of data.messages.filter(x => x.sender === 'family')) {
      const day = /\b(\w+day), (\w{3}) (\d+)/.exec(m.text), times = [...m.text.matchAll(/\b(\d+):(\d\d) (AM|PM)/g)].map(hour);
      if (!day || times.length < 2) continue;
      found++;
      const month = MONTH.indexOf(day[2]) + 1, year = Number(m.at.slice(0, 4)) + (month < Number(m.at.slice(5, 7)) ? 1 : 0);
      const date = year + '-' + String(month).padStart(2, '0') + '-' + day[3].padStart(2, '0');
      const visits = data.visits.filter(v => v.start.startsWith(date) && v.status !== 'cancelled');
      if (/^S/.test(day[1]) || times[0] < 8 || visits.some(v => clock(v.end) > times[0] && clock(v.start) < times[1] && clock(v.end) - times[1] + Math.max(0, times[0] - clock(v.start)) < 1)) wrong.push(slug + ' ' + m.id + ': ' + m.text);
    }
  }
  assert.ok(found > 20, found + ' appointments');
  assert.deepEqual(wrong, []);
});

test('repeating services, shift names, other addresses and message files, household by household', () => {
  let withFiles = 0, otherAddress = 0, named = 0;
  for (const {slug} of coverage.seeds) {
    const {data, bundle} = lib.loadSeed(slug), repeating = data.visits.filter(v => v.series_id);
    // Every regular visit belongs to a weekly series; a series is one weekday of one month, and says its last date and how many it has.
    assert.ok(repeating.length > data.visits.length / 2, slug + ' ' + repeating.length + ' repeating visits');
    for (const s of data.series) {
      const dates = repeating.filter(v => v.series_id === s.id).map(v => v.history[0].start ?? v.start).map(iso => time.localDate(data.agency.time_zone, iso)).sort();
      assert.equal(dates.length, s.occurrences, slug + ' ' + s.id);
      assert.ok(dates.at(-1) <= s.until && new Set(dates).size === dates.length, slug + ' ' + s.id + ' ends ' + s.until);
    }
    const files = data.messages.flatMap(m => m.attachments ?? []), catalog = new Map(bundle.catalog.assets.map(a => [a.asset_id, a]));
    assert.ok(files.every(a => catalog.get(a.asset_id)?.subjects[0].object_type === 'message'), slug + ' message files in the catalog');
    if (files.length) withFiles++;
    if (data.visits.some(v => v.address)) otherAddress++;
    if (data.visits.some(v => v.shift_name)) named++;
  }
  assert.ok(withFiles >= 8 && otherAddress >= 3 && named >= 3, JSON.stringify({withFiles, otherAddress, named}));
});

test('each week\'s charges add up: agreed and not-agreed private pay are priced separately and with the fees make the amount due', () => {
  let weeks = 0, notAgreed = 0;
  for (const reported of coverage.seeds) {
    const seed = lib.loadSeed(reported.slug);
    for (const week of reported.weeks) {
      const t = rules.weekTotals(seed.data, week.week_start, coverage.state_as_of), rate = seed.data.agency.hourly_rate_cents;
      assert.equal(t.private_pay_agreed_cents, rules.amountCents(t.private_pay_agreed_minutes, rate), reported.slug + ' ' + week.week_start);
      assert.equal(t.private_pay_not_agreed_cents, rules.amountCents(t.private_pay_not_agreed_minutes, rate), reported.slug + ' ' + week.week_start);
      assert.equal(t.private_pay_agreed_cents + t.private_pay_not_agreed_cents + t.late_cancellation_fees_cents, t.amount_due_cents, reported.slug + ' ' + week.week_start);
      weeks++; if (t.private_pay_not_agreed_minutes) notAgreed++;
    }
  }
  assert.ok(weeks > 300 && notAgreed > 0, weeks + ' weeks, ' + notAgreed + ' with not-agreed time');
});

test('the seeds keep the App\'s rules: they validate, store no derived status and reproduce their weekly totals', () => {
  const plugin = require('../plugin.cjs');
  for (const reported of coverage.seeds) {
    const seed = lib.loadSeed(reported.slug);
    plugin.validateSeed({app_id: 'porchlight', binding: seed.binding}, seed.data);
    for (const key of ['visits', 'changes', 'offers', 'records', 'disputes']) for (const record of seed.data[key]) assert.ok(!['lapsed', 'expired', 'unfilled', 'final'].includes(record.status));
    for (const week of reported.weeks) {
      const totals = rules.weekTotals(seed.data, week.week_start, coverage.state_as_of);
      assert.deepEqual([totals.authorized_minutes, totals.counted_minutes, totals.private_pay_agreed_minutes, totals.private_pay_not_agreed_minutes, totals.amount_due_cents],
        [week.authorized_minutes, week.counted_minutes, week.private_pay_agreed_minutes, week.private_pay_not_agreed_minutes, week.amount_due_cents], reported.slug + ' ' + week.week_start);
    }
  }
});

test('real Core: every evaluation seed loads through env.load_seed and the Agent read tools return the reported counts', options, async t => {
  const {prepare} = require(path.join(runtime, 'prepare.cjs')), {Client} = require(path.join(runtime, 'client.cjs'));
  const prepared = prepare(appDir), clients = [];
  t.after(async () => { await Promise.allSettled(clients.map(c => c.close())); prepared.cleanup(); });
  const connect = async (role, run) => {
    const client = new Client(prepared.app, role, run, path.join(prepared.root, 'state'), 'porchlight-dataset-test', {registry: prepared.registry});
    clients.push(client);
    await client.initialize();
    return client;
  };
  // Reading the files back needs the platform's registration of the App's read tools (see tests/runtime.test.cjs).
  const registered = fs.existsSync(path.join(runtime, 'registrations/porchlight.json'));
  const grand = Object.fromEntries(lib.KINDS.map(kind => [kind, 0]));
  for (const reported of coverage.seeds) {
    await t.test(reported.slug + ': load and query', async () => {
      const seed = lib.loadSeed(reported.slug), run = 'porchlight-eval-' + reported.slug, zone = seed.data.agency.time_zone;
      // The default policy profile is the read-only "scenario" profile.
      const infra = await connect('infra', run), agent = await connect('agent', run);
      const before = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {expected_version: before.version, request_id: 'load-' + reported.slug, data: seed.data, binding: seed.binding,
        bundle: seed.bundle, virtual_now: seed.clock.initial_time});
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded).slice(0, 600));
      assert.equal(loaded.loaded, seed.bundle.dataset.expected_counts.records);
      assert.deepEqual([loaded.quality.automated_pass, loaded.quality.counts.records, loaded.quality.counts.assets], [true, seed.bundle.dataset.expected_counts.records, seed.bundle.dataset.expected_counts.assets]);
      const state = (await infra.call('env.snapshot')).snapshot;
      assert.deepEqual([state.data.account_id, state.virtual_now], [reported.account_id, coverage.state_as_of]);

      // Retrieval through the Agent tools only.
      const account = await agent.call('porchlight.account.get', {});
      assert.equal(account.account.role, reported.role);
      const visits = [];
      for (const month of lib.months()) {
        const first = month + '-01', last = time.addDays(time.addDays(first, 31).slice(0, 8) + '01', -1);
        const listed = await agent.call('porchlight.visits.list', {from: first, to: last});
        assert.equal(listed.status, 'ok', JSON.stringify(listed).slice(0, 300));
        assert.deepEqual([listed.from, listed.to], [first, last]);
        visits.push(...listed.items);
      }
      const changes = (await agent.call('porchlight.changes.list', {})).items;
      const offers = (await agent.call('porchlight.offers.list', {})).items;
      const records = (await agent.call('porchlight.records.list', {})).items;
      const disputes = records.filter(r => r.dispute).map(r => r.dispute);
      const outbound = await agent.call('porchlight.outbound', {});
      assert.equal(outbound.total, outbound.messages.length);
      const plans = (await agent.call('porchlight.plan_changes.list', {})).items;
      // The signed-in member's own conversations; those of the other members are private to them, and their dates come
      // from the seed.
      const messages = (await agent.call('porchlight.messages.list', {limit: 2000})).items, me = seed.data.account.member_id;
      assert.deepEqual(messages.map(m => m.id), seed.data.messages.filter(m => m.member_id === me).map(m => m.id), reported.slug + ' messages.list');
      const privateMessages = seed.data.messages.filter(m => m.member_id !== me);
      // Care notes as the Timeline gives them, month by month: the notes shared with the family. A note the caregiver
      // kept for the office is never in any read (checked below); its date comes from the seed.
      const shared = new Map();
      for (const month of lib.months()) {
        const first = month + '-01', last = time.addDays(time.addDays(first, 31).slice(0, 8) + '01', -1);
        const feed = await agent.call('porchlight.timeline.list', {from: first, to: last});
        assert.equal(feed.status, 'ok', JSON.stringify(feed).slice(0, 300));
        for (const e of feed.entries) if (e.visit && e.visit.care_log && e.visit.care_log.note) shared.set(e.visit.care_log.note.id, e.visit.care_log.note.created_at);
      }
      const office = seed.data.notes.filter(n => !n.shared);
      assert.equal(shared.size, seed.data.notes.length - office.length, reported.slug + ': every shared note is on the Timeline');
      assert.ok(office.every(n => !shared.has(n.id)), reported.slug + ': a note kept for the office is on the Timeline');
      // Shared documents: through documents.list for a member with access to attachments; otherwise the read is refused
      // and the dates come from the seed.
      const docs = await agent.call('porchlight.documents.list', {});
      const canSeeFiles = account.account.access.view_attachments;
      assert.equal(docs.status, canSeeFiles ? 'ok' : 'access_not_granted', reported.slug + ' documents.list');
      // The files, read back through the two read tools and Core's asset store: every shared document's and every shared
      // note's file has the bytes the catalog's SHA-256 names. For a member without access to attachments document.get
      // is refused and note.get gives the note without its files.
      const catalogSha = new Map(seed.bundle.catalog.assets.map(a => [a.asset_id, a.integrity.sha256]));
      const sha = base64 => crypto.createHash('sha256').update(Buffer.from(base64, 'base64')).digest('hex');
      const canSeeNotes = account.account.access.view_timeline && account.account.access.view_shift_notes;
      const photoNotes = canSeeNotes ? seed.data.notes.filter(n => shared.has(n.id) && n.attachments.length) : [];
      if (registered) for (const m of seed.data.messages.filter(x => x.attachments)) {
        const got = await agent.call('porchlight.message.get', {id: m.id});
        if (m.member_id !== me) { assert.equal(got.status, 'not_found', reported.slug + ' ' + m.id); continue; }
        assert.deepEqual(got.files.map(f => [f.asset_id, sha(f.base64)]), m.attachments.map(a => [a.asset_id, catalogSha.get(a.asset_id)]), reported.slug + ' ' + m.id);
      }
      if (canSeeFiles && registered) {
        let read = 0;
        for (const d of docs.items) {
          const got = await agent.call('porchlight.document.get', {id: d.id});
          assert.ok(got.file && got.file.asset_id === d.asset_id && sha(got.file.base64) === catalogSha.get(d.asset_id), reported.slug + ' ' + d.id);
          read++;
        }
        for (const n of photoNotes) {
          const got = await agent.call('porchlight.note.get', {id: n.id});
          assert.deepEqual(got.files.map(f => [f.asset_id, sha(f.base64)]), n.attachments.map(a => [a.asset_id, catalogSha.get(a.asset_id)]), reported.slug + ' ' + n.id);
          read += got.files.length;
        }
        const reachable = seed.bundle.catalog.assets.filter(a => a.subjects[0].object_type === 'document' || photoNotes.some(n => n.id === a.subjects[0].object_id));
        assert.equal(read, reachable.length, reported.slug + ': files read back');
      } else if (!canSeeFiles) {
        assert.equal((await agent.call('porchlight.document.get', {id: seed.data.documents[0].id})).status, 'access_not_granted', reported.slug + ' document.get');
        if (photoNotes.length) assert.deepEqual((await agent.call('porchlight.note.get', {id: photoNotes[0].id})).files, [], reported.slug + ' note.get');
      }
      // Notices: outbound sends exactly the ones about something this member may read. A notice about a care note or a
      // file that the member's access hides is never sent; its date comes from the seed, as for the documents.
      const noticeAccess = {note: ['view_timeline', 'view_shift_notes'], document: ['view_attachments'], dispute: ['view_timeline']};
      const mayRead = n => (noticeAccess[n.object_type] || []).every(flag => account.account.access[flag]);
      assert.deepEqual(outbound.messages.map(m => m.id), seed.data.notices.filter(mayRead).map(n => n.id), reported.slug + ' outbound');
      const hiddenNotices = seed.data.notices.filter(n => !mayRead(n));
      const returned = {
        visit: visits.map(v => v.start), change_request: changes.map(c => c.created_at), offer: offers.map(o => o.created_at), time_record: records.map(r => r.created_at),
        dispute: disputes.map(d => d.created_at), authorization: account.authorization.periods.map(p => p.created_at), notice: [...outbound.messages.map(m => m.time), ...hiddenNotices.map(n => n.at)],
        family_member: account.family.map(m => m.invited_at), care_plan_request: plans.map(p => p.created_at), message: [...messages, ...privateMessages].map(m => m.at),
        care_note: [...shared.values(), ...office.map(n => n.created_at)],
        document: canSeeFiles ? docs.items.map(d => d.created_at) : seed.data.documents.map(d => d.created_at)
      };
      for (const kind of lib.KINDS) {
        assert.equal(returned[kind].length, reported.by_kind[kind], reported.slug + ' ' + kind);
        grand[kind] += returned[kind].length;
      }
      assert.equal(new Set(visits.map(v => v.id)).size, visits.length, 'a visit was returned by two monthly windows');
      // The same number per month as the report states for this seed, counted in America/Chicago.
      const dated = lib.KINDS.flatMap(kind => returned[kind].map(lib.localDate));
      for (const month of coverage.months) {
        assert.equal(dated.filter(d => d.startsWith(month.month)).length, month.by_seed[reported.slug], reported.slug + ' ' + month.month);
        assert.equal(returned.visit.map(lib.localDate).filter(d => d.startsWith(month.month)).length, month.visits_by_seed[reported.slug], reported.slug + ' visits ' + month.month);
      }
      assert.equal(new Set(dated).size, reported.distinct_dates);
      // Statuses as the Agent reads them now equal the report's, which uses rules.statusOf at the same clock.
      const tally = (items, kind) => Object.fromEntries(Object.keys(reported.statuses_at_clock[kind]).map(s => [s, items.filter(i => i.status === s).length]));
      assert.deepEqual(tally(visits, 'visit'), reported.statuses_at_clock.visit);
      assert.deepEqual(tally(changes, 'change'), reported.statuses_at_clock.change);
      assert.deepEqual(tally(offers, 'offer'), reported.statuses_at_clock.offer);
      assert.deepEqual(tally(records, 'record'), reported.statuses_at_clock.record);
      assert.deepEqual(tally(disputes, 'dispute'), reported.statuses_at_clock.dispute);
      // Filters work on the long history.
      assert.equal((await agent.call('porchlight.records.list', {status: 'recorded'})).items.length, reported.statuses_at_clock.record.recorded);
      assert.equal((await agent.call('porchlight.changes.list', {status: 'lapsed'})).items.length, reported.statuses_at_clock.change.lapsed);
      // Those still to come, and in the eastern households one that is under way at the clock.
      const december = await agent.call('porchlight.visits.list', {from: '2026-11-01', to: '2026-12-31', status: 'scheduled'});
      assert.ok(december.items.length >= 1 && december.items.every(v => v.status === 'scheduled' && Date.parse(v.end) > Date.parse(coverage.state_as_of)));
      assert.equal((await agent.call('porchlight.visits.list', {from: '2025-01-01', to: '2025-03-04'})).status, 'invalid_window', 'a 63-day window is refused');
      // Every week of the window, as porchlight.week.get returns it, equals rules.weekTotals in the report.
      for (const week of reported.weeks) {
        const got = (await agent.call('porchlight.week.get', {date: week.week_start})).week;
        assert.deepEqual([got.week_start, got.days.reduce((n, d) => n + d.visits.length, 0), got.authorized_minutes, got.counted_minutes, got.pending_change_minutes, got.private_pay_minutes,
          got.private_pay_agreed_minutes, got.private_pay_not_agreed_minutes, got.late_cancellation_fees_cents, got.amount_due_cents],
        [week.week_start, week.visits, week.authorized_minutes, week.counted_minutes, week.pending_change_minutes, week.private_pay_minutes,
          week.private_pay_agreed_minutes, week.private_pay_not_agreed_minutes, week.late_cancellation_fees_cents, week.amount_due_cents], reported.slug + ' week ' + week.week_start);
        for (const day of got.days) for (const v of day.visits) assert.equal(time.localDate(zone, v.start), day.date);
      }
      // Single-record reads, and the Agent cannot load or reset anything.
      const middle = visits[Math.floor(visits.length / 2)];
      assert.deepEqual((await agent.call('porchlight.visit.get', {id: middle.id})).visit, middle);
      assert.equal((await agent.call('env.load_seed', {})).status, 'permission_denied');
      await agent.close();
      await infra.close();
    });
  }
  assert.deepEqual(grand, coverage.by_kind);
  assert.equal(Object.values(grand).reduce((a, b) => a + b, 0), coverage.total_records);
});
