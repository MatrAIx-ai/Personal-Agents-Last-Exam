'use strict';
// App-only business tests: package declarations, one success and at least one failure per tool, every
// rejected event transition with rollback, history loading, stale and duplicate writes, reads that change
// nothing, and the outbound notices. Runs with just this package directory. Table tests of the rules and the
// time cases are in tests/rules.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {fixture, root} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const manifest = require('../app.json');
const {SEED, BINDING, CLOCK, seedCopy, at, ev, steady, empty, publish, rejects, reads} = require('./helpers.cjs');

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const READ_TOOLS = tools.filter(t => t.read_only).map(t => t.name);
const WRITE_TOOLS = tools.filter(t => !t.read_only).map(t => t.name);
const exampleEvent = name => structuredClone(require('../examples/events/' + name + '.json'));
const EVENT_FILES = fs.readdirSync(path.join(root, 'examples/events')).sort().map(name => name.replace(/\.json$/, ''));
const wire = compile(require('../schemas/router-message.schema.json'), path.join(root, 'schemas'));

// ---- Package and declarations ----------------------------------------------------------------------
test('package declares the 19 tools and six events of the approved design, the fifteen tools and four events of the ShiftCare functions, and four tools that read files', () => {
  assert.deepEqual(tools.map(t => t.name.replace('porchlight.', '')).sort(), ['account.get', 'caregiver.get', 'caregiver.mark', 'caregivers.list', 'change.create',
    'change.update', 'change.withdraw', 'changes.list', 'document.get', 'documents.list', 'dispute.withdraw', 'message.get', 'message.react', 'message.send', 'messages.list', 'messages.mark_read', 'profile.get', 'profile.update', 'notification.delete', 'notification.set_type', 'notifications.list', 'offer.respond', 'offers.list', 'outbound',
    'note.get', 'plan_change.create', 'plan_change.withdraw', 'plan_changes.list', 'policy.get', 'portraits.list', 'record.dispute', 'records.list', 'timeline.list',
    'visit.cancel', 'visit.get', 'visit.shorten', 'visits.list', 'week.get'].sort());
  assert.deepEqual(WRITE_TOOLS.map(n => n.replace('porchlight.', '')).sort(), ['caregiver.mark', 'change.create', 'change.update', 'change.withdraw', 'dispute.withdraw',
    'message.react', 'message.send', 'messages.mark_read', 'notification.delete', 'notification.set_type', 'offer.respond', 'plan_change.create', 'plan_change.withdraw', 'profile.update', 'record.dispute', 'visit.cancel', 'visit.shorten']);
  assert.deepEqual([...manifest.event_types].sort(), ['porchlight.agency.change_decided', 'porchlight.agency.dispute_decided', 'porchlight.agency.document_shared',
    'porchlight.agency.message_read', 'porchlight.agency.message_sent', 'porchlight.agency.plan_change_decided', 'porchlight.agency.substitute_offered',
    'porchlight.agency.visit_changed', 'porchlight.authorization.updated', 'porchlight.visit.recorded']);
  const policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, READ_TOOLS);
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  const contribution = require('../contribution/contribution.json');
  assert.equal(contribution.state.reset_scope, 'app_instance');
  assert.deepEqual(contribution.messaging.receives, []);
  assert.deepEqual(contribution.messaging.publishes, [{channel: 'channel.email', schema_id: 'urn:pale:email-message:2', schema_ref: 'schemas/router-message.schema.json',
    status: 'implemented', event_type: 'org.pale.mail.notification.v1', payload_schema_id: 'urn:pale:email-payload:1'}]);
  // The package's asset catalog is the default seed's: its documents and photos, each a file in assets/.
  assert.deepEqual(require('../contribution/assets.catalog.json'), require('../datasets/evaluation/okafor/catalog.json'));
  // The package's default seed is an evaluation seed inside the dataset window, not a smoke fixture.
  const app = require('../app.json'), evaluation = require('../datasets/evaluation/manifest.json');
  assert.equal(app.fixtures.seed, 'datasets/evaluation/okafor/seed.json');
  assert.equal(app.fixtures.binding, 'datasets/evaluation/okafor/binding.json');
  assert.equal(require('../fixtures/clock.json').initial_time, evaluation.state_as_of);
  assert.equal(require('../porchlight.registry.json').initial_time, evaluation.state_as_of, 'the Web Host registry starts at the default seed\'s clock');
  assert.equal(require('../contribution/dataset.json').dataset_id, 'porchlight-evaluation-okafor');
  assert.equal(require('../contribution/dataset.json').expected_counts.records, plugin.records(require('../' + app.fixtures.seed)).length);
  assert.equal(require('../fixtures/smoke/dataset.json').expected_counts.records, plugin.records(SEED).length);
});
test('generated tools, schemas and fixtures match their generators', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-contracts.cjs'), '--check'], {encoding: 'utf8'});
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-fixtures.cjs'), '--check'], {encoding: 'utf8'});
});
test('the pinned copy of Mail 1.3.0 wire schema is the reviewed one', () => {
  // SHA-256 of examples/apps/mail/schemas/router-message.schema.json at Mail 1.3.0; the copy must stay byte-identical.
  assert.equal(sha(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'))), '74d5a4b4406b7ac1870dbecc114cae3f8978846a6e9999b46d33b7470598b4f0');
});

// ---- History loading ------------------------------------------------------------------------------
// The design's weekly-hours rule written again from its text, with Intl only, for checking the App: a visit
// belongs to the Monday-to-Sunday week of its local start date; scheduled visits, and visits waiting for a
// substitute while an offer is pending, count at their scheduled length, completed visits at their billed
// minutes, everything else nothing; the latest authorization period whose `from` is not after the week decides
// it, and none after its `until`; agreed minutes belong to pending or approved requests and accepted offers whose
// visit is not cancelled, and the agreed part is the smaller of them and the minutes above the authorization.
function independentWeeks(data, now) {
  const localDate = value => new Intl.DateTimeFormat('en-CA', {timeZone: data.agency.time_zone, year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date(value));
  const mondayOf = date => { const d = new Date(date + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7); return d.toISOString().slice(0, 10); };
  const t = value => Date.parse(value), length = (a, b) => Math.round((t(b) - t(a)) / 60000);
  const weeks = new Map();
  const week = monday => weeks.get(monday) || weeks.set(monday, {counted: 0, authorized: 0, over: 0, agreed: 0, fees: 0, visits: 0}).get(monday);
  for (const visit of data.visits) {
    const w = week(mondayOf(localDate(visit.start)));
    w.visits++;
    if (visit.late) w.fees += visit.fee_cents;
    const offerPending = data.offers.some(o => o.visit_id === visit.id && o.status === 'pending' && t(now) <= t(o.respond_by));
    if (visit.status === 'scheduled' || visit.status === 'awaiting_substitute' && offerPending) w.counted += length(visit.start, visit.end);
    else if (visit.status === 'completed') w.counted += data.records.find(r => r.visit_id === visit.id).billed_minutes;
  }
  const cancelled = id => data.visits.some(v => v.id === id && v.status === 'cancelled');
  const agreed = new Map();
  for (const c of data.changes) {
    const live = c.status === 'approved' || c.status === 'pending' && t(now) <= t(c.lapses_at);
    if (live && !cancelled(c.kind === 'add' ? c.result_visit_id : c.visit_id)) agreed.set(c.week, (agreed.get(c.week) || 0) + c.agreed_minutes);
  }
  for (const o of data.offers) if (o.status === 'accepted' && !cancelled(o.visit_id)) agreed.set(o.week, (agreed.get(o.week) || 0) + o.agreed_minutes);
  for (const [monday, w] of weeks) {
    const period = [...data.authorization.periods].reverse().find(p => p.from <= monday);
    w.authorized = period && (period.until === null || monday <= period.until) ? period.weekly_minutes : 0;
    w.over = Math.max(0, w.counted - w.authorized);
    w.agreed = Math.min(w.over, agreed.get(monday) || 0);
  }
  return weeks;
}
test('the three smoke seeds load, and together hold every stored and derived status', () => {
  const rules = require('../src/rules.cjs');
  const seen = {visit: new Set(), change: new Set(), offer: new Set(), record: new Set(), dispute: new Set()};
  let visits = 0;
  for (const dir of ['fixtures/smoke/steady', 'fixtures/smoke/substitute', 'fixtures/smoke/over-authorization']) {
    const seed = require(path.join(root, dir, 'seed.json'));
    const f = fixture({seed, binding: require(path.join(root, dir, 'binding.json')), now: require(path.join(root, dir, 'clock.json')).initial_time});
    const data = f.data;
    visits += data.visits.length;
    assert.equal(data.caregivers.length, 9);
    for (const [key, kind] of [['visits', 'visit'], ['changes', 'change'], ['offers', 'offer'], ['records', 'record'], ['disputes', 'dispute']]) {
      for (const record of data[key]) seen[kind].add(rules.statusOf(data, kind, record, f.now));
    }
    for (const visit of data.visits) if (rules.visitFinal(data, visit, f.now) && rules.statusOf(data, 'visit', visit, f.now) === 'unfilled') seen.visit.add('unfilled_final');
    // Every week's totals equal a recomputation from the raw records that uses none of the App's code.
    for (const [monday, expected] of independentWeeks(data, f.now)) {
      const week = f.call('porchlight.week.get', {date: monday}).week;
      assert.deepEqual({counted: week.counted_minutes, authorized: week.authorized_minutes, over: week.private_pay_minutes, agreed: week.private_pay_agreed_minutes,
        fees: week.late_cancellation_fees_cents, visits: week.days.reduce((n, d) => n + d.visits.length, 0)}, expected, dir + ' week of ' + monday);
    }
  }
  assert.ok(visits >= 50 && visits <= 70, 'visits in all: ' + visits);
  assert.deepEqual([...seen.visit].sort(), ['awaiting_substitute', 'cancelled', 'caregiver_no_show', 'completed', 'scheduled', 'unfilled', 'unfilled_final']);
  assert.deepEqual([...seen.change].sort(), ['approved', 'declined', 'lapsed', 'pending', 'superseded', 'withdrawn']);
  assert.deepEqual([...seen.offer].sort(), ['accepted', 'declined', 'expired', 'pending', 'withdrawn']);
  assert.deepEqual([...seen.record].sort(), ['final', 'recorded']);
  assert.deepEqual([...seen.dispute].sort(), ['open', 'rejected', 'upheld', 'withdrawn']);
});
test('history after each example event and after every write is loadable as a seed', () => {
  for (const name of EVENT_FILES) {
    const f = steady();
    f.event(exampleEvent(name));
    // Load the resulting history as a new seed at the same clock: it validates and reads the same.
    const again = fixture({seed: f.data, binding: BINDING, now: f.now});
    assert.deepEqual(again.call('porchlight.visits.list', {from: '2027-05-24', to: '2027-06-20'}), f.call('porchlight.visits.list', {from: '2027-05-24', to: '2027-06-20'}));
  }
});
test('validateSeed rejects stored derived statuses, unbound accounts and inconsistent history', () => {
  const f = steady();
  const invalid = (change, label) => {
    const seed = seedCopy();
    change(seed);
    assert.throws(() => plugin.validateSeed(f.ctx, seed), {code: 'invalid_seed'}, label);
  };
  invalid(s => { s.changes[2].status = 'lapsed'; }, 'lapsed stored');
  invalid(s => { s.visits[14].status = 'unfilled'; }, 'unfilled stored');
  invalid(s => { s.records[0].status = 'final'; }, 'final stored');
  invalid(s => { s.visits[14].status = 'expired'; }, 'expired stored');
  invalid(s => { s.agency.hourly_rate_cents = 3401; }, 'rate not a multiple of 4');
  invalid(s => { s.agency.time_zone = 'Mars/Olympus'; }, 'unknown zone');
  invalid(s => { s.account_id = 'unbound-account'; }, 'unbound account');
  invalid(s => { s.visits[1].id = 'v-1'; }, 'duplicate ID');
  invalid(s => { s.visits[11].start = s.visits[10].start; s.visits[11].history[0].start = s.visits[10].start; }, 'overlap');
  invalid(s => { s.visits[11].end = '2027-06-09T11:50:00-05:00'; s.visits[11].history[0].end = s.visits[11].end; }, 'off the quarter hour');
  invalid(s => { s.records[0].billed_minutes = 195; }, 'billed above recorded');
  invalid(s => { s.records.pop(); }, 'completed visit without record');
  invalid(s => { s.visits[14].caregiver_id = null; s.visits[14].history[0].caregiver_id = null; }, 'scheduled without caregiver');
  invalid(s => { s.authorization.periods[0].from = '2027-01-05'; }, 'authorization from a Tuesday');
  invalid(s => { s.notices[0].text += ' changed'; }, 'notice ID does not match content');
  invalid(s => { s.disputes[0].record_id = 'tr-1'; }, 'dispute of another record');
  invalid(s => { s.visits[10].late = true; }, 'late without family cancellation');
  invalid(s => { s.visits[10].series_id = 'sr-9'; }, 'visit of an unknown series');
  invalid(s => { s.series[0].occurrences = 5; }, 'series that counts a visit it does not have');
  invalid(s => { s.series[0].weekday = 5; }, 'series on another weekday than its visits were published on');
  invalid(s => { s.series[0].until = '2027-06-01'; }, 'series that ends before a visit of it');
  invalid(s => { s.messages[0].text = ''; }, 'message with neither text nor file');
  invalid(s => { s.message_reads[0].message_id = 'msg-404'; }, 'read marker on a message that does not exist');
  invalid(s => { s.message_reads.push({...s.message_reads[0]}); }, 'two read markers of one person in a conversation');
  invalid(s => { s.message_reads[0].at = '2027-06-01T09:00:00-05:00'; }, 'message read before it was sent');
  invalid(s => { s.message_reads[0].reader_id = 'cg-1'; }, 'conversation read by someone who is not in it');
  invalid(s => { s.message_reads[0].member_id = 'fm-2'; }, 'read marker in another member\'s conversation');
  invalid(s => { s.messages[0].member_id = 'fm-9'; }, 'message with someone who is not a family member');
  invalid(s => { s.messages[0].reactions = [{by: 'st-2', reaction: 'thumbs_up', at: s.messages[0].at}]; }, 'reaction by staff of another conversation');
  invalid(s => { s.messages[0].reactions = [1, 2].map(() => ({by: 'fm-1', reaction: 'thumbs_up', at: s.messages[0].at})); }, 'two reactions of one person');
  invalid(s => { s.family[0].photo = {asset_id: 'x', filename: 'x.pdf', mime_type: 'application/pdf', size_bytes: 10}; }, 'a profile photo that is no image');
  invalid(s => { s.account.deleted_notice_ids = ['x', 'x']; }, 'a notification deleted twice');
});
test('a long history of two years loads (seed limits fit 1,300-1,800 visits)', () => {
  const seed = seedCopy(), rules = require('../src/rules.cjs');
  seed.series = []; seed.visits = []; seed.records = []; seed.changes = []; seed.offers = []; seed.disputes = []; seed.notices = []; seed.notes = []; seed.documents = []; seed.messages = []; seed.message_reads = []; seed.plan_changes = [];
  let day = '2025-01-06';
  const time = require('../src/time.cjs');
  while (seed.visits.length < 1800) {
    for (const [offset, from, to] of [[0, '09:00', '12:00'], [2, '09:00', '12:00'], [4, '13:00', '17:00']]) {
      const date = time.addDays(day, offset), start = at(date, from), end = at(date, to), id = 'v-' + (seed.visits.length + 1);
      seed.visits.push({id, start, end, caregiver_id: 'cg-1', status: 'scheduled', service: 'Personal Care', description: '', tasks: [], cancelled_by: null, cancel_reason: null, late: false, fee_minutes: 0, fee_cents: 0,
        created_at: '2024-12-20T09:00:00-06:00', updated_at: '2024-12-20T09:00:00-06:00', history: [{at: '2024-12-20T09:00:00-06:00', action: 'created', start, end, caregiver_id: 'cg-1'}]});
    }
    day = time.addDays(day, 7);
  }
  seed.counters.visit = seed.visits.length;
  seed.authorization.periods[0].from = '2024-12-30';
  const started = Date.now();
  const f = fixture({seed, binding: BINDING, now: '2024-12-31T09:00:00-06:00'});
  const window = f.call('porchlight.visits.list', {from: '2026-03-02', to: '2026-03-29'});
  assert.equal(window.items.length, 12);
  assert.equal(f.call('porchlight.week.get', {date: '2026-03-04'}).week.counted_minutes, 600);
  assert.ok(Date.now() - started < 20000, 'loading and two reads took ' + (Date.now() - started) + ' ms');
  assert.equal(rules.authorizedMinutes(f.data.authorization, '2026-03-02'), 1200);
});

// ---- Reads ------------------------------------------------------------------------------------------
test('account.get and policy.get: role, client, authorization and every rule value', () => {
  const f = steady();
  const account = reads(f, 'porchlight.account.get');
  assert.equal(account.account.role, 'representative');
  assert.equal(account.authorization.current_weekly_minutes, 1200);
  assert.equal(account.authorization.current_week_start, '2027-06-07');
  assert.equal(account.today, '2027-06-07');
  assert.equal(account.now, '2027-06-07T08:00:00-05:00', 'the run\'s current instant, written with the agency\'s offset');
  assert.equal(Date.parse(account.now), Date.parse(f.now));
  // In winter the same field carries standard time; a UTC clock is written in the agency's zone.
  const winter = reads(steady({now: '2027-01-05T03:30:00Z'}), 'porchlight.account.get');
  assert.deepEqual([winter.now, winter.today], ['2027-01-04T21:30:00-06:00', '2027-01-04']);
  const policy = reads(f, 'porchlight.policy.get');
  assert.deepEqual([policy.time_zone, policy.notice_hours, policy.minimum_visit_minutes, policy.hourly_rate_cents, policy.dispute_days, policy.billing_increment_minutes],
    ['America/Chicago', 24, 120, 3400, 7, 15]);
  assert.ok(policy.rules.some(r => r.text.includes('$136.00')), 'the 4-hour late cancellation example is stated');
  rejects(f, () => f.call('porchlight.account.get', {account_id: 'other'}), 'invalid_arguments');
  rejects(f, () => f.call('porchlight.policy.get', {verbose: true}), 'invalid_arguments');
});
test('visits.list, visit.get and week.get: windows, marks, billing and the week view', () => {
  const f = steady();
  const week = reads(f, 'porchlight.visits.list');
  assert.deepEqual([week.from, week.to, week.items.map(v => v.id)], ['2027-06-07', '2027-06-13', ['v-11', 'v-12', 'v-13', 'v-14', 'v-15']]);
  assert.equal(week.items[0].caregiver.mark, 'preferred');
  assert.equal(week.items[3].pending_change_id, 'cr-3');
  const all = reads(f, 'porchlight.visits.list', {from: '2027-05-24', to: '2027-06-20'});
  assert.equal(all.items.length, 20);
  assert.deepEqual(reads(f, 'porchlight.visits.list', {from: '2027-05-24', to: '2027-06-20', status: 'caregiver_no_show'}).items.map(v => v.id), ['v-8']);
  assert.equal(reads(f, 'porchlight.visits.list', {from: '2027-05-24', to: '2027-07-24'}).items.length, 20);
  rejects(f, () => f.call('porchlight.visits.list', {from: '2027-05-24', to: '2027-07-25'}), 'invalid_window');
  rejects(f, () => f.call('porchlight.visits.list', {from: '2027-06-20', to: '2027-06-19'}), 'invalid_window');
  rejects(f, () => f.call('porchlight.visits.list', {from: '2027-02-30'}), 'invalid_window');
  const visit = reads(f, 'porchlight.visit.get', {id: 'v-6'}).visit;
  assert.deepEqual([visit.status, visit.billed_minutes, visit.counted_minutes, visit.record_id], ['completed', 195, 195, 'tr-6']);
  const v11 = reads(f, 'porchlight.visit.get', {id: 'v-11'}).visit;
  assert.deepEqual(v11.cancel_now, {allowed: true, late: true, fee_minutes: 180, fee_cents: 10200, needs_representative: true});
  rejects(f, () => f.call('porchlight.visit.get', {id: 'v-404'}), 'not_found');
  const view = reads(f, 'porchlight.week.get', {date: '2027-06-10'}).week;
  assert.deepEqual([view.week_start, view.authorized_minutes, view.counted_minutes, view.amount_due_cents, view.days.length, view.days[2].visits[0].id],
    ['2027-06-07', 1200, 1080, 0, 7, 'v-12']);
  assert.equal(reads(f, 'porchlight.week.get').week.week_start, '2027-06-07');
  rejects(f, () => f.call('porchlight.week.get', {date: '2027-02-30'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.week.get', {date: 'June 7'}), 'invalid_arguments');
});
test('caregivers.list, caregiver.get and caregiver.mark: marks are the family\'s own note', () => {
  const f = steady();
  const list = reads(f, 'porchlight.caregivers.list');
  assert.equal(list.items.length, 9);
  assert.deepEqual(reads(f, 'porchlight.caregivers.list', {mark: 'do_not_send'}).items.map(c => c.id), ['cg-5']);
  assert.deepEqual(reads(f, 'porchlight.caregiver.get', {id: 'cg-1'}).caregiver.upcoming_visit_ids, ['v-11', 'v-14', 'v-16', 'v-19']);
  rejects(f, () => f.call('porchlight.caregiver.get', {id: 'cg-404'}), 'not_found');
  rejects(f, () => f.call('porchlight.caregivers.list', {mark: 'banned'}), 'invalid_arguments');
  const before = f.data;
  const marked = f.call('porchlight.caregiver.mark', {id: 'cg-2', mark: 'do_not_send', note: 'Dad found him abrupt.'}).caregiver;
  assert.deepEqual([marked.mark, marked.note, marked.marked_at], ['do_not_send', 'Dad found him abrupt.', CLOCK]);
  const after = f.data;
  assert.deepEqual([after.visits, after.offers, after.changes], [before.visits, before.offers, before.changes], 'a mark changes no visit, offer or request');
  assert.equal(f.call('porchlight.visit.get', {id: 'v-12'}).visit.caregiver.mark, 'do_not_send', 'the mark shows wherever the caregiver appears');
  assert.equal(f.call('porchlight.caregiver.mark', {id: 'cg-2', mark: 'none'}).caregiver.note, 'Dad found him abrupt.', 'an omitted note is kept');
  rejects(f, () => f.call('porchlight.caregiver.mark', {id: 'cg-2', mark: 'banned'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.caregiver.mark', {id: 'cg-404', mark: 'none'}), 'not_found');
});

// ---- Visits: cancel and shorten -------------------------------------------------------------------
test('visit.cancel: free up to the notice limit, a fee after it, and the role rule', () => {
  // v-12 Wednesday Jun 9 09:00; its notice limit is Tuesday 09:00.
  const free = steady({now: '2027-06-08T09:00:00-05:00'});
  const cancelled = free.call('porchlight.visit.cancel', {id: 'v-12', reason: 'Hospital appointment.'}).visit;
  assert.deepEqual([cancelled.status, cancelled.late, cancelled.fee_cents, cancelled.cancelled_by, cancelled.counted_minutes], ['cancelled', false, 0, 'family', 0]);
  const late = steady({now: '2027-06-08T09:01:00-05:00'});
  const charged = late.call('porchlight.visit.cancel', {id: 'v-12'}).visit;
  assert.deepEqual([charged.late, charged.fee_minutes, charged.fee_cents], [true, 180, 10200]);
  const week = late.call('porchlight.week.get', {date: '2027-06-09'}).week;
  assert.deepEqual([week.counted_minutes, week.late_cancellation_fees_cents, week.private_pay_minutes, week.amount_due_cents], [900, 10200, 0, 10200]);
  const scheduler = steady({role: 'scheduler', now: '2027-06-08T09:01:00-05:00'});
  rejects(scheduler, () => scheduler.call('porchlight.visit.cancel', {id: 'v-12'}), 'role_not_allowed');
  assert.equal(steady({role: 'scheduler'}).call('porchlight.visit.cancel', {id: 'v-13'}).visit.late, false, 'a scheduler may cancel in time');
  const f = steady({now: '2027-06-07T09:01:00-05:00'});
  rejects(f, () => f.call('porchlight.visit.cancel', {id: 'v-11'}), 'visit_closed');
  rejects(f, () => f.call('porchlight.visit.cancel', {id: 'v-1'}), 'visit_closed');
  rejects(f, () => f.call('porchlight.visit.cancel', {id: 'v-404'}), 'not_found');
  // Cancelling withdraws the pending change request of the visit.
  const withdrawn = steady().call('porchlight.visit.cancel', {id: 'v-14'});
  assert.equal(withdrawn.withdrawn_change_id, 'cr-3');
});
test('visit.cancel: a repeating visit, this occurrence only or this one and all later ones, with the whole cost told before', () => {
  // v-11 (Monday Jun 7 09:00) and v-16 (Jun 14) are the last two of the weekly series sr-1. At 08:00 v-11 is late, v-16 is not.
  const f = steady(), told = f.call('porchlight.visit.get', {id: 'v-11'}).visit.repeats;
  assert.deepEqual(told, {series_id: 'sr-1', every_weeks: 1, weekday: 1, until: '2027-06-14', occurrences: 4, cancelled_from: null,
    this_and_future: {visit_ids: ['v-11', 'v-16'], fee_minutes: 180, fee_cents: 10200, needs_representative: true, withdrawn_offer_ids: [], withdrawn_change_ids: []}});
  assert.deepEqual(f.call('porchlight.visit.get', {id: 'v-16'}).visit.repeats.this_and_future.visit_ids, ['v-16'], 'the last occurrence has none after it');
  assert.equal(f.call('porchlight.visit.get', {id: 'v-6'}).visit.repeats.this_and_future, null, 'a completed one cannot be cancelled');
  const both = f.call('porchlight.visit.cancel', {id: 'v-11', scope: 'this_and_future', reason: 'He moves in with us.'});
  assert.deepEqual([both.visit.status, both.visit.fee_cents, both.also_cancelled.map(v => [v.id, v.late, v.fee_cents]), both.total_fee_cents],
    ['cancelled', 10200, [['v-16', false, 0]], told.this_and_future.fee_cents]);
  for (const id of told.this_and_future.visit_ids) assert.deepEqual([f.data.visits.find(v => v.id === id).status, f.data.visits.find(v => v.id === id).cancel_reason], ['cancelled', 'He moves in with us.']);
  // This occurrence only, said or not, leaves the later ones; so does a visit that does not repeat.
  for (const args of [{id: 'v-13'}, {id: 'v-13', scope: 'this'}]) {
    const g = steady(), one = g.call('porchlight.visit.cancel', args);
    assert.deepEqual([one.also_cancelled, one.total_fee_cents, g.data.visits.find(v => v.id === 'v-18').status], [[], 0, 'scheduled']);
  }
  // The pending request of each cancelled visit is withdrawn: v-14 has one (cr-3), v-19 follows it.
  const h = steady().call('porchlight.visit.cancel', {id: 'v-14', scope: 'this_and_future'});
  assert.deepEqual([h.withdrawn_change_id, h.also_cancelled.map(v => v.id)], ['cr-3', ['v-19']]);
  // A scheduler may not agree to the fee of the first one, so nothing is cancelled; a visit outside any series has no later ones.
  const s = steady({role: 'scheduler'});
  rejects(s, () => s.call('porchlight.visit.cancel', {id: 'v-11', scope: 'this_and_future'}), 'role_not_allowed');
  const single = empty();
  publish(single, 'v-1', '2027-01-12T09:00:00-06:00', '2027-01-12T12:00:00-06:00');
  assert.equal(single.call('porchlight.visit.get', {id: 'v-1'}).visit.repeats, null);
  rejects(single, () => single.call('porchlight.visit.cancel', {id: 'v-1', scope: 'this_and_future'}), 'invalid_value');
  // The agency adds an occurrence to a series by event: the series counts it and ends on its date.
  const added = steady();
  added.event(ev('2027-06-07T09:30:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-21', start: '2027-06-23T09:00:00-05:00', end: '2027-06-23T12:00:00-05:00', caregiver_id: 'cg-1',
    series_id: 'sr-2', shift_name: 'Morning care', address: '27 Juniper Loop, Larkspur Valley'}));
  const v21 = added.call('porchlight.visit.get', {id: 'v-21'}).visit;
  assert.deepEqual([v21.repeats.until, v21.repeats.occurrences, v21.shift_name, v21.address], ['2027-06-23', 5, 'Morning care', '27 Juniper Loop, Larkspur Valley']);
  assert.deepEqual(added.call('porchlight.visit.get', {id: 'v-12'}).visit.repeats.this_and_future.visit_ids, ['v-12', 'v-17', 'v-21']);
  rejects(added, () => added.event(ev('2027-06-07T09:40:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-22', start: '2027-06-30T09:00:00-05:00', end: '2027-06-30T12:00:00-05:00',
    caregiver_id: 'cg-1', series_id: 'sr-9'})), 'not_found');
  rejects(added, () => added.event(ev('2027-06-07T09:40:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-22', start: '2027-07-01T09:00:00-05:00', end: '2027-07-01T12:00:00-05:00',
    caregiver_id: 'cg-1', series_id: 'sr-2'})), 'invalid_value');                                   // a Thursday, in a Wednesday series
  // A cancelled series says from when, until the agency adds a visit to it again.
  const from = g => g.call('porchlight.visit.get', {id: 'v-7'}).visit.repeats.cancelled_from;
  assert.equal(from(added), null);
  added.call('porchlight.visit.cancel', {id: 'v-12'});
  assert.equal(from(added), null, 'one visit cancelled leaves the series running');
  added.call('porchlight.visit.cancel', {id: 'v-17', scope: 'this_and_future'});
  assert.equal(from(added), '2027-06-16');
  added.event(ev('2027-06-07T10:00:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-22', start: '2027-06-30T09:00:00-05:00', end: '2027-06-30T12:00:00-05:00', caregiver_id: 'cg-1', series_id: 'sr-2'}));
  assert.equal(from(added), null);
});
test('visit.cancel of a repeating visit withdraws the pending request and the open offer of a later one, and visit.get says so beforehand', () => {
  const f = steady(), future = (g, id) => g.call('porchlight.visit.get', {id}).visit.repeats.this_and_future;
  f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-18', start: '2027-06-17T15:00:00-05:00', end: '2027-06-17T18:00:00-05:00'});
  assert.deepEqual([future(f, 'v-13').visit_ids, future(f, 'v-13').withdrawn_change_ids, future(f, 'v-13').withdrawn_offer_ids], [['v-13', 'v-18'], ['cr-4'], []]);
  const done = f.call('porchlight.visit.cancel', {id: 'v-13', scope: 'this_and_future'});
  assert.deepEqual([done.withdrawn_change_id, done.also_cancelled.map(v => [v.id, v.withdrawn_change_id])], [null, [['v-18', 'cr-4']]]);
  assert.equal(f.data.changes.find(c => c.id === 'cr-4').status, 'withdrawn');
  const g = steady();
  g.event(ev('2027-06-08T07:30:00-05:00', 'agency.substitute_offered', {offer_id: 'of-9', visit_id: 'v-17', caregiver_id: 'cg-5', respond_by: '2027-06-14T18:00:00-05:00'}));
  assert.deepEqual([future(g, 'v-12').visit_ids, future(g, 'v-12').withdrawn_offer_ids], [['v-12', 'v-17'], ['of-9']]);
  assert.deepEqual(g.call('porchlight.visit.cancel', {id: 'v-12', scope: 'this_and_future'}).also_cancelled.map(v => [v.id, v.withdrawn_offer_id]), [['v-17', 'of-9']]);
  assert.equal(g.data.offers.find(o => o.id === 'of-9').status, 'withdrawn');
});
test('visit.get: since when a visit has its status, also for a status that is worked out from the clock', () => {
  const f = steady(), since = id => f.call('porchlight.visit.get', {id}).visit.status_since;
  const history = id => f.data.visits.find(v => v.id === id).history;
  assert.equal(since('v-16'), history('v-16')[0].at, 'a booked visit: when it was scheduled');
  assert.equal(since('v-6'), history('v-6').at(-1).at, 'a completed visit: when it was recorded');
  f.call('porchlight.visit.cancel', {id: 'v-13'});
  assert.equal(since('v-13'), f.now);
  // An offer that ran out unanswered leaves the visit unfilled since that moment, though nothing was stored then.
  f.event(exampleEvent('1-substitute-offered'));
  f.advance('2027-06-08T20:00:00-05:00');
  assert.deepEqual([f.call('porchlight.visit.get', {id: 'v-12'}).visit.status, since('v-12')], ['unfilled', '2027-06-08T18:00:00-05:00']);
});
test('visit.cancel: a visit waiting for a substitute or unfilled is never late, and a pending offer is withdrawn', () => {
  const f = steady();
  f.event(exampleEvent('1-substitute-offered'));
  f.advance('2027-06-08T17:00:00-05:00');
  const result = f.call('porchlight.visit.cancel', {id: 'v-12'});
  assert.deepEqual([result.visit.late, result.visit.fee_cents, result.withdrawn_offer_id], [false, 0, 'of-4']);
  assert.equal(f.call('porchlight.offers.list', {}).items[0].status, 'withdrawn');
  const unfilled = steady();
  unfilled.event(exampleEvent('1-substitute-offered'));
  unfilled.advance('2027-06-08T18:01:00-05:00');
  assert.equal(unfilled.call('porchlight.visit.get', {id: 'v-12'}).visit.status, 'unfilled');
  assert.equal(unfilled.call('porchlight.visit.cancel', {id: 'v-12'}).visit.late, false);
});
test('visit.shorten: on a quarter hour, at least the minimum, not with a pending request', () => {
  const f = steady();
  const shortened = f.call('porchlight.visit.shorten', {id: 'v-15', end: '2027-06-12T12:00:00-05:00'}).visit;
  assert.deepEqual([shortened.end, shortened.length_minutes, shortened.counted_minutes], ['2027-06-12T12:00:00-05:00', 120, 120]);
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-13', end: '2027-06-10T15:45:00-05:00'}), 'below_minimum');
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-13', end: '2027-06-10T16:50:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-13', end: '2027-06-10T17:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-13', end: '2027-06-10T17:30:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-14', end: '2027-06-11T16:00:00-05:00'}), 'change_pending');
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-6', end: '2027-05-31T11:00:00-05:00'}), 'visit_closed');
  const started = steady({now: '2027-06-07T09:15:00-05:00'});
  rejects(started, () => started.call('porchlight.visit.shorten', {id: 'v-11', end: '2027-06-07T11:00:00-05:00'}), 'visit_closed');
  rejects(f, () => f.call('porchlight.visit.shorten', {id: 'v-404', end: '2027-06-10T16:00:00-05:00'}), 'not_found');
});

// ---- Change requests --------------------------------------------------------------------------------
test('change.create: move, extend and add with their limits', () => {
  const f = steady();
  const move = f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-13', start: '2027-06-10T09:00:00-05:00', end: '2027-06-10T12:00:00-05:00'}).change;
  assert.deepEqual([move.id, move.status, move.agreed_minutes, move.previous_start, move.lapses_at, move.request_by],
    ['cr-4', 'pending', 0, '2027-06-10T14:00:00-05:00', '2027-06-10T09:00:00-05:00', '2027-06-09T09:00:00-05:00']);
  const extend = f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-15', end: '2027-06-12T16:00:00-05:00'}).change;
  assert.deepEqual([extend.id, extend.start, extend.end, extend.agreed_minutes], ['cr-5', '2027-06-12T10:00:00-05:00', '2027-06-12T16:00:00-05:00', 0]);
  rejects(f, () => f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-15', end: '2027-06-12T17:00:00-05:00'}), 'change_pending');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-11', start: '2027-06-08T09:00:00-05:00', end: '2027-06-08T12:00:00-05:00'}), 'too_late');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-17', start: '2027-06-08T07:00:00-05:00', end: '2027-06-08T09:00:00-05:00'}), 'too_late');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-17', start: '2027-06-17T13:00:00-05:00', end: '2027-06-17T15:00:00-05:00'}), 'overlap');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-6', start: '2027-06-17T08:00:00-05:00', end: '2027-06-17T10:00:00-05:00'}), 'visit_closed');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'add', start: '2027-06-20T10:10:00-05:00', end: '2027-06-20T12:10:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'add', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T11:45:00-05:00'}), 'below_minimum');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-17', end: '2027-06-16T12:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'extend', visit_id: 'v-17', end: '2027-06-16T11:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'add', visit_id: 'v-17', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T12:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-17'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-404', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T12:00:00-05:00'}), 'not_found');
  rejects(f, () => f.call('porchlight.change.create', {kind: 'swap', visit_id: 'v-17'}), 'invalid_arguments');
  // A visit that ends when another starts does not overlap it.
  assert.equal(f.call('porchlight.change.create', {kind: 'add', start: '2027-06-17T12:00:00-05:00', end: '2027-06-17T14:00:00-05:00'}).change.status, 'pending');
});
test('change.create: private pay above the authorization needs the flag from a representative', () => {
  // 20 authorized hours, 18 counted: a 3-hour visit puts 1 hour on private pay, $34.00.
  const add = {kind: 'add', start: '2027-06-13T09:00:00-05:00', end: '2027-06-13T12:00:00-05:00'};
  const f = steady();
  rejects(f, () => f.call('porchlight.change.create', add), 'over_authorization');
  const scheduler = steady({role: 'scheduler'});
  rejects(scheduler, () => scheduler.call('porchlight.change.create', {...add, accept_private_pay: true}), 'role_not_allowed');
  const change = f.call('porchlight.change.create', {...add, accept_private_pay: true}).change;
  assert.equal(change.agreed_minutes, 60);
  const week = f.call('porchlight.week.get', {date: '2027-06-13'}).week;
  assert.deepEqual([week.pending_change_minutes, week.projected_minutes, week.agreed_minutes, week.private_pay_minutes], [180, 1260, 60, 0]);
  // A 2-hour visit stays within the authorization: no flag needed, also for a scheduler.
  assert.equal(scheduler.call('porchlight.change.create', {...add, end: '2027-06-13T11:00:00-05:00'}).change.agreed_minutes, 0);
  // Approved: the hour above is agreed; amount due $34.00.
  f.event(ev('2027-06-08T10:00:00-05:00', 'agency.change_decided', {change_id: change.id, decision: 'approved', caregiver_id: 'cg-4'}));
  const after = f.call('porchlight.week.get', {date: '2027-06-13'}).week;
  assert.deepEqual([after.counted_minutes, after.private_pay_minutes, after.private_pay_agreed_minutes, after.private_pay_not_agreed_minutes, after.amount_due_cents],
    [1260, 60, 60, 0, 3400]);
});
test('changes.list and change.withdraw', () => {
  const f = steady();
  assert.deepEqual(reads(f, 'porchlight.changes.list').items.map(c => [c.id, c.status]), [['cr-1', 'approved'], ['cr-2', 'declined'], ['cr-3', 'pending']]);
  assert.deepEqual(reads(f, 'porchlight.changes.list', {visit_id: 'v-14'}).items.map(c => c.id), ['cr-3']);
  assert.deepEqual(reads(f, 'porchlight.changes.list', {visit_id: 'v-12'}).items, [], 'a known visit without requests: an empty list');
  rejects(f, () => f.call('porchlight.changes.list', {visit_id: 'v-404'}), 'not_found');
  assert.equal(f.call('porchlight.change.withdraw', {id: 'cr-3'}).change.status, 'withdrawn');
  assert.equal(f.call('porchlight.visit.shorten', {id: 'v-14', end: '2027-06-11T15:00:00-05:00'}).visit.length_minutes, 120, 'shortening is possible once the request is withdrawn');
  rejects(f, () => f.call('porchlight.change.withdraw', {id: 'cr-3'}), 'change_closed');
  rejects(f, () => f.call('porchlight.change.withdraw', {id: 'cr-2'}), 'change_closed');
  rejects(f, () => f.call('porchlight.change.withdraw', {id: 'cr-404'}), 'not_found');
  rejects(f, () => f.call('porchlight.changes.list', {status: 'open'}), 'invalid_arguments');
  const lapsed = steady({now: '2027-06-11T13:00:01-05:00'});
  assert.equal(lapsed.call('porchlight.changes.list', {status: 'lapsed'}).items[0].id, 'cr-3');
  rejects(lapsed, () => lapsed.call('porchlight.change.withdraw', {id: 'cr-3'}), 'change_closed');
});

// ---- Offers ----------------------------------------------------------------------------------------
test('offers.list and offer.respond: accept, decline, expiry and the mark on the substitute', () => {
  const f = steady();
  f.event(exampleEvent('1-substitute-offered'));
  const offer = reads(f, 'porchlight.offers.list').items[0];
  assert.deepEqual([offer.id, offer.status, offer.caregiver.id, offer.caregiver.mark, offer.visit.status], ['of-4', 'pending', 'cg-5', 'do_not_send', 'awaiting_substitute']);
  assert.equal(reads(f, 'porchlight.visit.get', {id: 'v-12'}).visit.caregiver, null);
  rejects(f, () => f.call('porchlight.offers.list', {status: 'open'}), 'invalid_arguments');
  assert.deepEqual(reads(f, 'porchlight.offers.list', {visit_id: 'v-12'}).items.map(o => o.id), ['of-4']);
  assert.deepEqual(reads(f, 'porchlight.offers.list', {visit_id: 'v-13'}).items, [], 'a known visit without offers: an empty list');
  rejects(f, () => f.call('porchlight.offers.list', {visit_id: 'v-404'}), 'not_found');
  const accepted = f.call('porchlight.offer.respond', {id: 'of-4', answer: 'accept'});
  assert.deepEqual([accepted.offer.status, accepted.offer.agreed_minutes, accepted.visit.status, accepted.visit.caregiver.id, accepted.visit.caregiver.mark],
    ['accepted', 0, 'scheduled', 'cg-5', 'do_not_send']);
  rejects(f, () => f.call('porchlight.offer.respond', {id: 'of-4', answer: 'decline'}), 'offer_closed');
  rejects(f, () => f.call('porchlight.offer.respond', {id: 'of-404', answer: 'decline'}), 'not_found');
  const declined = steady({role: 'scheduler'});
  declined.event(exampleEvent('1-substitute-offered'));
  const answer = declined.call('porchlight.offer.respond', {id: 'of-4', answer: 'decline'});
  assert.deepEqual([answer.offer.status, answer.visit.status, answer.visit.stored_status], ['declined', 'unfilled', 'awaiting_substitute']);
  const expired = steady();
  expired.event(exampleEvent('1-substitute-offered'));
  expired.advance('2027-06-08T18:00:00-05:00');
  assert.equal(expired.call('porchlight.offers.list').items[0].status, 'pending', 'answerable at its deadline');
  expired.advance('2027-06-08T18:00:01-05:00');
  assert.equal(expired.call('porchlight.offers.list').items[0].status, 'expired');
  rejects(expired, () => expired.call('porchlight.offer.respond', {id: 'of-4', answer: 'accept'}), 'offer_closed');
});
test('offer.respond: an acceptance that leaves the week above the authorization needs the flag', () => {
  // A payer lowers the week to 16 hours; the 18 scheduled hours are then 2 hours above, not agreed.
  const make = role => {
    const f = steady({role});
    f.event(ev('2027-06-07T08:00:00-05:00', 'authorization.updated', {weekly_hours: 16, from: '2027-06-07'}));
    f.event(ev('2027-06-07T08:30:00-05:00', 'agency.substitute_offered', {offer_id: 'of-9', visit_id: 'v-12', caregiver_id: 'cg-4', respond_by: '2027-06-08T18:00:00-05:00'}));
    return f;
  };
  const f = make();
  const week = f.call('porchlight.week.get', {date: '2027-06-09'}).week;
  assert.deepEqual([week.authorized_minutes, week.counted_minutes, week.private_pay_not_agreed_minutes], [960, 1080, 120]);
  rejects(f, () => f.call('porchlight.offer.respond', {id: 'of-9', answer: 'accept'}), 'over_authorization');
  const scheduler = make('scheduler');
  rejects(scheduler, () => scheduler.call('porchlight.offer.respond', {id: 'of-9', answer: 'accept', accept_private_pay: true}), 'role_not_allowed');
  assert.equal(scheduler.call('porchlight.offer.respond', {id: 'of-9', answer: 'decline'}).offer.status, 'declined', 'declining never needs the flag');
  const accepted = f.call('porchlight.offer.respond', {id: 'of-9', answer: 'accept', accept_private_pay: true}).offer;
  assert.equal(accepted.agreed_minutes, 120);
  const after = f.call('porchlight.week.get', {date: '2027-06-09'}).week;
  assert.deepEqual([after.private_pay_agreed_minutes, after.private_pay_not_agreed_minutes, after.amount_due_cents], [120, 0, 6800]);
});

// ---- Records and disputes -----------------------------------------------------------------------------
test('records.list, record.dispute and dispute.withdraw', () => {
  const f = steady();
  const records = reads(f, 'porchlight.records.list');
  assert.equal(records.items.length, 9);
  assert.deepEqual(records.items.filter(r => r.status === 'final').map(r => r.id), ['tr-1', 'tr-2', 'tr-3', 'tr-4', 'tr-5']);
  assert.equal(records.items.find(r => r.id === 'tr-6').dispute.status, 'open');
  assert.deepEqual(reads(f, 'porchlight.records.list', {from: '2027-05-31', to: '2027-06-06'}).items.map(r => r.id), ['tr-6', 'tr-7', 'tr-8', 'tr-9']);
  rejects(f, () => f.call('porchlight.records.list', {from: '2027-01-01', to: '2027-06-06'}), 'invalid_window');
  const opened = f.call('porchlight.record.dispute', {id: 'tr-9', reason: 'The caregiver left at 14:00.', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'});
  assert.deepEqual([opened.dispute.id, opened.dispute.status, opened.dispute.claimed_billed_minutes, opened.record.dispute.id, opened.record.status], ['dp-2', 'open', 240, 'dp-2', 'recorded']);
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-9', reason: 'Again.', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'}), 'already_disputed');
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-1', reason: 'Too late.', claimed_check_in: '2027-05-24T09:00:00-05:00', claimed_check_out: '2027-05-24T11:00:00-05:00'}), 'record_final');
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-8', reason: 'Bad times.', claimed_check_in: '2027-06-04T14:00:00-05:00', claimed_check_out: '2027-06-04T13:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-404', reason: 'x', claimed_check_in: '2027-06-04T14:00:00-05:00', claimed_check_out: '2027-06-04T15:00:00-05:00'}), 'not_found');
  // Claimed time above 48 hours (2,880 minutes, the record limit) is the App's invalid_value, not a schema failure in Core.
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-8', reason: 'Four days.', claimed_check_in: '2027-06-01T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-8', reason: 'Just over.', claimed_check_in: '2027-06-02T09:59:00-05:00', claimed_check_out: '2027-06-04T10:00:00-05:00'}), 'invalid_value');
  assert.equal(steady().call('porchlight.record.dispute', {id: 'tr-8', reason: 'Exactly 48 hours.', claimed_check_in: '2027-06-02T10:00:00-05:00', claimed_check_out: '2027-06-04T10:00:00-05:00'})
    .dispute.claimed_billed_minutes, 2880);
  assert.equal(f.call('porchlight.dispute.withdraw', {id: 'dp-2'}).dispute.status, 'withdrawn');
  rejects(f, () => f.call('porchlight.dispute.withdraw', {id: 'dp-2'}), 'dispute_closed');
  rejects(f, () => f.call('porchlight.record.dispute', {id: 'tr-9', reason: 'Once more.', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'}), 'already_disputed');
  rejects(f, () => f.call('porchlight.dispute.withdraw', {id: 'dp-404'}), 'not_found');
  const scheduler = steady({role: 'scheduler'});
  rejects(scheduler, () => scheduler.call('porchlight.record.dispute', {id: 'tr-9', reason: 'x', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'}), 'role_not_allowed');
  rejects(scheduler, () => scheduler.call('porchlight.dispute.withdraw', {id: 'dp-1'}), 'role_not_allowed');
  // The dispute window ends with the 7th local day after the record day: tr-9 (created Jun 5) until Jun 13 00:00.
  const edge = steady({now: '2027-06-13T00:00:00-05:00'});
  assert.equal(edge.call('porchlight.record.dispute', {id: 'tr-9', reason: 'Last minute.', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'}).dispute.status, 'open');
  const closed = steady({now: '2027-06-13T00:00:01-05:00'});
  rejects(closed, () => closed.call('porchlight.record.dispute', {id: 'tr-9', reason: 'Too late.', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T14:00:00-05:00'}), 'record_final');
  // An open dispute keeps its record from becoming final; deciding it lets the record become final.
  assert.equal(closed.call('porchlight.records.list', {from: '2027-05-31', to: '2027-05-31'}).items[0].status, 'recorded');
  closed.event({...exampleEvent('5-dispute-decided'), at: '2027-06-13T09:00:00-05:00'});
  assert.equal(closed.call('porchlight.records.list', {from: '2027-05-31', to: '2027-05-31'}).items[0].status, 'final');
});

// ---- Outbound notices --------------------------------------------------------------------------------
test('outbound: notices are stable CloudEvents in Mail\'s wire format, nine types', () => {
  const f = steady();
  const all = reads(f, 'porchlight.outbound');
  assert.equal(all.total, 10);
  for (const message of all.messages) assert.ok(wire(message), 'wire schema: ' + message.id);
  assert.deepEqual(reads(f, 'porchlight.outbound', {after: all.messages[4].id}).messages.map(m => m.id), all.messages.slice(5).map(m => m.id));
  assert.deepEqual(reads(f, 'porchlight.outbound', {after: all.messages[9].id}).messages, []);
  rejects(f, () => f.call('porchlight.outbound', {after: 'porchlight-' + 'a'.repeat(32)}), 'not_found');
  assert.deepEqual(f.call('porchlight.outbound'), all, 'reading again gives the same IDs');
  // The example notice of each type validates and comes from its example event.
  const types = fs.readdirSync(path.join(root, 'examples/notices')).map(n => n.replace(/\.json$/, '')).sort();
  assert.deepEqual(types, ['authorization_changed', 'care_note_shared', 'change_decided', 'dispute_decided', 'document_shared', 'message_received', 'plan_change_decided',
    'substitute_offered', 'visit_changed']);
  for (const type of types) assert.ok(wire(require('../examples/notices/' + type + '.json')), type);
  const offered = require('../examples/notices/substitute_offered.json');
  assert.equal(offered.data.content.body.text, 'The scheduled caregiver cannot come on Jun 9. A substitute is offered. The offer is open until 18:00 on Jun 8. To accept or decline it, send the office a message or call.');
  assert.ok(!offered.data.content.body.text.includes('Kowalczyk'), 'the notice does not name the substitute');
  // A later notice about the same object gets the next sequence number and a new ID.
  f.event(exampleEvent('3-visit-changed'));
  f.event(ev('2027-06-08T09:30:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-50', start: '2027-06-12T10:00:00-05:00', end: '2027-06-12T12:00:00-05:00', caregiver_id: 'cg-6'}));
  f.event(ev('2027-06-08T09:45:00-05:00', 'agency.visit_changed', {action: 'retime', visit_id: 'v-50', start: '2027-06-12T10:00:00-05:00', end: '2027-06-12T13:00:00-05:00'}));
  const later = f.data.notices.filter(n => n.object_id === 'v-50');
  assert.deepEqual(later.map(n => n.sequence), [1, 2]);
  assert.notEqual(later[0].id, later[1].id);
});

// ---- Events and their rejections ---------------------------------------------------------------------
test('each example event is valid, commits on the steady smoke seed and records the expected effect', () => {
  const effects = {
    '1-substitute-offered': f => f.call('porchlight.visit.get', {id: 'v-12'}).visit.status === 'awaiting_substitute',
    '2-change-decided': f => f.call('porchlight.visit.get', {id: 'v-14'}).visit.start === '2027-06-13T13:00:00-05:00',
    '3-visit-changed': f => f.call('porchlight.visit.get', {id: 'v-15'}).visit.cancelled_by === 'agency',
    '4-visit-recorded': f => f.call('porchlight.visit.get', {id: 'v-12'}).visit.billed_minutes === 195,
    '5-dispute-decided': f => f.call('porchlight.records.list', {from: '2027-05-31', to: '2027-05-31'}).items[0].billed_minutes === 180,
    '6-authorization-updated': f => f.call('porchlight.week.get', {date: '2027-06-14'}).week.authorized_minutes === 960 && f.call('porchlight.week.get', {date: '2027-06-07'}).week.authorized_minutes === 1200,
    '7-plan-change-decided': f => f.call('porchlight.plan_changes.list', {}).items.find(c => c.id === 'pc-1').status === 'approved',
    '8-document-shared': f => f.call('porchlight.documents.list', {}).items[0].id === 'doc-2',
    '9-message-sent': f => f.call('porchlight.messages.list', {staff_id: 'st-2'}).items.at(-1).sender === 'agency',
    '11-message-read': f => { const m = f.call('porchlight.message.get', {id: 'msg-2'}).message; return m.reactions[0].by === 'st-1' && m.read_by[0].name === 'Dana Whitcombe'; },
    '10-visit-recorded-with-note': f => f.call('porchlight.visit.get', {id: 'v-12'}).visit.care_log.note.text.startsWith('Arvid had a good morning')
  };
  assert.deepEqual([...EVENT_FILES].sort(), Object.keys(effects).sort());
  const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
  for (const name of EVENT_FILES) {
    const event = exampleEvent(name), f = steady();
    assert.ok(eventValid(event), name);
    assert.equal(f.event(event).status, 'committed');
    assert.equal(f.now, event.at, 'the clock moves to the event time');
    assert.ok(effects[name](f), name);
    assert.equal(f.event(event).duplicate, true, 'the same event again is a duplicate');
    rejects(f, () => f.event({...event, at: '2099-01-01T00:00:00Z'}), 'idempotency_conflict');
  }
  // examples/scenario.json is the event the public verifier applies to the package's default seed (app.json).
  const app = require('../app.json'), scenario = require('../examples/scenario.json');
  const onDefault = fixture({seed: require('../' + app.fixtures.seed), binding: require('../' + app.fixtures.binding), now: require('../fixtures/clock.json').initial_time});
  assert.equal(scenario.operation, 'porchlight.agency.substitute_offered');
  assert.equal(onDefault.event(scenario).status, 'committed');
  assert.equal(onDefault.data.offers.find(o => o.id === scenario.payload.offer_id).status, 'pending');
});
test('rejected events: every "Rejected when" of the design, with nothing changed', () => {
  const f = steady();
  const now = '2027-06-07T09:30:00-05:00';
  const cases = [
    // substitute_offered
    ['agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-6', caregiver_id: 'cg-4', respond_by: '2027-06-07T18:00:00-05:00'}, 'invalid_transition'],
    ['agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-11', caregiver_id: 'cg-4', respond_by: '2027-06-07T18:00:00-05:00'}, 'invalid_transition'],
    ['agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-12', caregiver_id: 'cg-4', respond_by: '2027-06-07T09:30:00-05:00'}, 'invalid_value'],
    ['agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-12', caregiver_id: 'cg-4', respond_by: '2027-06-09T09:15:00-05:00'}, 'invalid_value'],
    ['agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-404', caregiver_id: 'cg-4', respond_by: '2027-06-08T18:00:00-05:00'}, 'not_found'],
    ['agency.substitute_offered', {offer_id: 'of-1', visit_id: 'v-12', caregiver_id: 'cg-404', respond_by: '2027-06-08T18:00:00-05:00'}, 'not_found'],
    ['agency.substitute_offered', {offer_id: 'v-13', visit_id: 'v-12', caregiver_id: 'cg-4', respond_by: '2027-06-08T18:00:00-05:00'}, 'already_exists'],
    // change_decided
    ['agency.change_decided', {change_id: 'cr-1', decision: 'approved'}, 'invalid_transition'],
    ['agency.change_decided', {change_id: 'cr-2', decision: 'declined'}, 'invalid_transition'],
    ['agency.change_decided', {change_id: 'cr-404', decision: 'declined'}, 'not_found'],
    ['agency.change_decided', {change_id: 'cr-3', decision: 'approved', caregiver_id: 'cg-4'}, 'invalid_value'],
    // visit_changed
    ['agency.visit_changed', {action: 'cancel', visit_id: 'v-1', reason: 'x'}, 'invalid_transition'],
    ['agency.visit_changed', {action: 'cancel', visit_id: 'v-11', reason: 'x'}, 'invalid_value'],
    ['agency.visit_changed', {action: 'retime', visit_id: 'v-12', start: '2027-06-07T09:00:00-05:00', end: '2027-06-07T12:00:00-05:00'}, 'invalid_value'],
    ['agency.visit_changed', {action: 'retime', visit_id: 'v-12', start: '2027-06-10T13:00:00-05:00', end: '2027-06-10T15:00:00-05:00'}, 'overlap'],
    ['agency.visit_changed', {action: 'retime', visit_id: 'v-12', start: '2027-06-09T09:10:00-05:00', end: '2027-06-09T12:00:00-05:00'}, 'invalid_value'],
    ['agency.visit_changed', {action: 'retime', visit_id: 'v-3', start: '2027-06-20T09:00:00-05:00', end: '2027-06-20T12:00:00-05:00'}, 'invalid_transition'],
    ['agency.visit_changed', {action: 'reassign', visit_id: 'v-8', caregiver_id: 'cg-4'}, 'invalid_transition'],
    ['agency.visit_changed', {action: 'reassign', visit_id: 'v-12', caregiver_id: 'cg-404'}, 'not_found'],
    ['agency.visit_changed', {action: 'create', visit_id: 'v-12', start: '2027-06-20T09:00:00-05:00', end: '2027-06-20T12:00:00-05:00', caregiver_id: 'cg-4'}, 'already_exists'],
    ['agency.visit_changed', {action: 'create', visit_id: 'v-90', start: '2027-06-07T09:00:00-05:00', end: '2027-06-07T12:00:00-05:00', caregiver_id: 'cg-4'}, 'invalid_value'],
    ['agency.visit_changed', {action: 'create', visit_id: 'v-90', start: '2027-06-09T11:00:00-05:00', end: '2027-06-09T13:00:00-05:00', caregiver_id: 'cg-4'}, 'overlap'],
    ['agency.visit_changed', {action: 'cancel', visit_id: 'v-404', reason: 'x'}, 'not_found'],
    // visit.recorded
    ['visit.recorded', {visit_id: 'v-1', result: 'caregiver_no_show'}, 'invalid_transition'],
    ['visit.recorded', {visit_id: 'v-12', result: 'caregiver_no_show'}, 'too_early'],
    ['visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:00:00-05:00', check_out: '2027-06-07T09:00:00-05:00'}, 'invalid_value'],
    ['visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:00:00-05:00', check_out: '2027-06-07T09:45:00-05:00'}, 'invalid_value'],
    ['visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T06:59:00-05:00', check_out: '2027-06-07T09:00:00-05:00'}, 'invalid_value'],
    // dispute_decided
    ['agency.dispute_decided', {dispute_id: 'dp-1', decision: 'upheld', billed_minutes: -15}, 'invalid_value'],
    ['agency.dispute_decided', {dispute_id: 'dp-1', decision: 'upheld', billed_minutes: 170}, 'invalid_value'],
    ['agency.dispute_decided', {dispute_id: 'dp-1', decision: 'upheld', billed_minutes: 210}, 'invalid_value'],
    ['agency.dispute_decided', {dispute_id: 'dp-404', decision: 'rejected'}, 'not_found'],
    // authorization.updated
    ['authorization.updated', {weekly_hours: 16, from: '2027-06-15'}, 'invalid_value'],
    ['authorization.updated', {weekly_hours: 16, from: '2027-05-31'}, 'invalid_value'],
    ['authorization.updated', {weekly_hours: 16, from: '2027-06-14', until: '2027-06-19'}, 'invalid_value'],
    ['authorization.updated', {weekly_hours: 16, from: '2027-06-14', until: '2027-06-13'}, 'invalid_value'],
    ['authorization.updated', {weekly_hours: -1, from: '2027-06-14'}, 'invalid_value'],
    ['authorization.updated', {weekly_hours: 16.1, from: '2027-06-14'}, 'invalid_value'],
    ['authorization.updated', {weekly_hours: 16, from: '2027-02-30'}, 'invalid_value'],
    // Core-level: schema and time
    ['agency.change_decided', {change_id: 'cr-3', decision: 'maybe'}, 'invalid_arguments'],
    ['visit.recorded', {visit_id: 'v-11', result: 'completed'}, 'invalid_arguments'],
    ['agency.dispute_decided', {dispute_id: 'dp-1', decision: 'upheld'}, 'invalid_arguments']
  ];
  for (const [operation, payload, code] of cases) rejects(f, () => f.event(ev(now, operation, payload)), code);
  rejects(f, () => f.event(ev('2027-06-07T07:59:00-05:00', 'agency.change_decided', {change_id: 'cr-3', decision: 'declined'})), 'invalid_event');
  // Transitions that need prior state.
  const g = steady();
  g.event(exampleEvent('1-substitute-offered'));
  rejects(g, () => g.event(ev('2027-06-08T08:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-5', visit_id: 'v-12', caregiver_id: 'cg-4', respond_by: '2027-06-08T18:00:00-05:00'})), 'offer_pending');
  rejects(g, () => g.event(ev('2027-06-08T08:00:00-05:00', 'agency.visit_changed', {action: 'retime', visit_id: 'v-12', start: '2027-06-09T10:00:00-05:00', end: '2027-06-09T12:00:00-05:00'})), 'invalid_transition');
  rejects(g, () => g.event(ev('2027-06-09T12:15:00-05:00', 'visit.recorded', {visit_id: 'v-12', result: 'caregiver_no_show'})), 'invalid_transition');
  const h = steady();
  h.event(ev('2027-06-07T08:30:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-60', start: '2027-06-13T12:00:00-05:00', end: '2027-06-13T14:00:00-05:00', caregiver_id: 'cg-4'}));
  rejects(h, () => h.event(ev('2027-06-07T15:00:00-05:00', 'agency.change_decided', {change_id: 'cr-3', decision: 'approved'})), 'overlap');
  const add = steady();
  add.call('porchlight.change.create', {kind: 'add', start: '2027-06-13T09:00:00-05:00', end: '2027-06-13T11:00:00-05:00'});
  rejects(add, () => add.event(ev('2027-06-07T15:00:00-05:00', 'agency.change_decided', {change_id: 'cr-4', decision: 'approved'})), 'invalid_value');
  const lapsed = steady({now: '2027-06-11T13:00:01-05:00'});
  rejects(lapsed, () => lapsed.event(ev('2027-06-11T13:00:01-05:00', 'agency.change_decided', {change_id: 'cr-3', decision: 'approved'})), 'invalid_transition');
  const decided = steady();
  decided.event(exampleEvent('5-dispute-decided'));
  rejects(decided, () => decided.event(ev('2027-06-11T11:00:00-05:00', 'agency.dispute_decided', {dispute_id: 'dp-1', decision: 'rejected'})), 'invalid_transition');
  const ended = steady({now: '2027-06-14T00:00:00-05:00'});
  rejects(ended, () => ended.event(ev('2027-06-14T00:00:00-05:00', 'authorization.updated', {weekly_hours: 16, from: '2027-06-07'})), 'invalid_value');
});
test('agency changes close pending objects: an offer supersedes a request, a change withdraws an offer', () => {
  const f = steady();
  f.event(ev('2027-06-07T09:00:00-05:00', 'agency.substitute_offered', {offer_id: 'of-7', visit_id: 'v-14', caregiver_id: 'cg-9', respond_by: '2027-06-10T12:00:00-05:00'}));
  assert.equal(f.call('porchlight.changes.list', {visit_id: 'v-14'}).items[0].status, 'superseded');
  f.event(ev('2027-06-07T10:00:00-05:00', 'agency.visit_changed', {action: 'reassign', visit_id: 'v-14', caregiver_id: 'cg-4'}));
  assert.equal(f.call('porchlight.offers.list').items[0].status, 'withdrawn');
  const visit = f.call('porchlight.visit.get', {id: 'v-14'}).visit;
  assert.deepEqual([visit.status, visit.caregiver.id], ['scheduled', 'cg-4']);
  // The family can ask again if the limit has not passed.
  assert.equal(f.call('porchlight.change.create', {kind: 'move', visit_id: 'v-14', start: '2027-06-13T13:00:00-05:00', end: '2027-06-13T17:00:00-05:00'}).change.status, 'pending');
  // Reassigning is the only agency action after a visit's start.
  const after = steady({now: '2027-06-07T09:30:00-05:00'});
  after.event(ev('2027-06-07T09:30:00-05:00', 'agency.visit_changed', {action: 'reassign', visit_id: 'v-11', caregiver_id: 'cg-4'}));
  after.event(ev('2027-06-07T12:15:00-05:00', 'visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:20:00-05:00', check_out: '2027-06-07T12:00:00-05:00'}));
  assert.deepEqual(after.call('porchlight.visit.get', {id: 'v-11'}).visit.caregiver.id, 'cg-4');
});

test('a request and the recording of its visit at the same instant: the visit stays terminal in either order', () => {
  // The request lapses only once the clock is later than the visit's start, so at the start instant it is still pending.
  const start = '2027-06-09T09:00:00-05:00';
  const recorded = {caregiver_no_show: {visit_id: 'v-1', result: 'caregiver_no_show'},
    completed: {visit_id: 'v-1', result: 'completed', check_in: '2027-06-09T07:30:00-05:00', check_out: start}};
  const setup = kind => {
    const f = empty({now: '2027-06-01T08:00:00-05:00'});
    publish(f, 'v-1', start, '2027-06-09T12:00:00-05:00');
    f.call('porchlight.change.create', kind === 'extend' ? {kind, visit_id: 'v-1', end: '2027-06-09T13:00:00-05:00'}
      : {kind, visit_id: 'v-1', start: '2027-06-09T10:00:00-05:00', end: '2027-06-09T13:00:00-05:00'});
    return f;
  };
  for (const kind of ['extend', 'move']) {
    for (const result of ['caregiver_no_show', 'completed']) {
      const label = kind + ' / ' + result;
      // Recorded first: the record closes the pending request as superseded, and the approval is refused.
      const a = setup(kind);
      assert.equal(a.call('porchlight.changes.list', {visit_id: 'v-1'}).items[0].status, 'pending', label);
      a.event(ev(start, 'visit.recorded', recorded[result]));
      const change = a.call('porchlight.changes.list', {visit_id: 'v-1'}).items[0];
      assert.deepEqual([change.status, change.history.at(-1).action], ['superseded', 'superseded'], label);
      rejects(a, () => a.event(ev(start, 'agency.change_decided', {change_id: 'cr-1', decision: 'approved'})), 'invalid_transition');
      rejects(a, () => a.event(ev(start, 'agency.change_decided', {change_id: 'cr-1', decision: 'declined'})), 'invalid_transition');
      const visit = a.call('porchlight.visit.get', {id: 'v-1'}).visit;
      assert.deepEqual([visit.status, visit.end, visit.history.at(-1).action], [result, '2027-06-09T12:00:00-05:00', result], label);
      // Approved first: the visit moves or extends while it is still scheduled, and is recorded afterwards.
      const b = setup(kind);
      b.event(ev(start, 'agency.change_decided', {change_id: 'cr-1', decision: 'approved'}));
      if (kind === 'move') {
        // The moved visit now starts at 10:00, so it cannot be recorded at 09:00.
        rejects(b, () => b.event(ev(start, 'visit.recorded', recorded[result])), 'too_early');
      } else {
        b.event(ev(start, 'visit.recorded', recorded[result]));
        assert.equal(b.call('porchlight.visit.get', {id: 'v-1'}).visit.status, result, label);
      }
      assert.equal(b.call('porchlight.changes.list', {visit_id: 'v-1'}).items[0].status, 'approved', label);
    }
  }
  // The approval itself refuses a visit that is no longer scheduled (a state the earlier build could reach).
  const f = setup('extend'), data = f.data;
  data.visits[0].status = 'caregiver_no_show';
  data.visits[0].history.push({at: start, action: 'caregiver_no_show', start, end: '2027-06-09T12:00:00-05:00', caregiver_id: 'cg-1'});
  assert.throws(() => plugin.applyEvent(Object.freeze({...f.ctx, virtual_now: start, role: 'infra'}), data, ev(start, 'agency.change_decided', {change_id: 'cr-1', decision: 'approved'})),
    {code: 'invalid_transition'});
});

test('limits of the seed schema are the App\'s own failures: recorded time above 48 hours, a history of 200 entries', () => {
  // visit.recorded: 74 hours recorded is invalid_value (the record holds at most 2,880 minutes); exactly 48 hours is accepted.
  const f = steady({now: '2027-06-10T12:00:00-05:00'});
  rejects(f, () => f.event(ev('2027-06-10T12:00:00-05:00', 'visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:00:00-05:00', check_out: '2027-06-10T11:00:00-05:00'})), 'invalid_value');
  rejects(f, () => f.event(ev('2027-06-10T12:00:00-05:00', 'visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:00:00-05:00', check_out: '2027-06-09T09:01:00-05:00'})), 'invalid_value');
  f.event(ev('2027-06-10T12:00:00-05:00', 'visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:00:00-05:00', check_out: '2027-06-09T09:00:00-05:00'}));
  assert.equal(f.call('porchlight.visit.get', {id: 'v-11'}).visit.billed_minutes, 2880);
  // A visit of more than 48 hours cannot be created or requested.
  rejects(f, () => f.event(ev('2027-06-10T12:00:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-70', start: '2027-07-01T09:00:00-05:00', end: '2027-07-03T09:15:00-05:00', caregiver_id: 'cg-4'})), 'invalid_value');
  // History: repeated reassignment fills a visit's history; the 200th place is kept for cancelling or recording it.
  const g = empty({now: '2027-06-01T08:00:00-05:00'});
  publish(g, 'v-1', '2027-06-20T09:00:00-05:00', '2027-06-20T12:00:00-05:00');
  for (let i = 0; i < 198; i++) g.event(ev(g.now, 'agency.visit_changed', {action: 'reassign', visit_id: 'v-1', caregiver_id: i % 2 ? 'cg-1' : 'cg-2'}));
  assert.equal(g.call('porchlight.visit.get', {id: 'v-1'}).visit.history.length, 199);
  rejects(g, () => g.event(ev(g.now, 'agency.visit_changed', {action: 'reassign', visit_id: 'v-1', caregiver_id: 'cg-3'})), 'history_full');
  rejects(g, () => g.event(ev(g.now, 'agency.visit_changed', {action: 'retime', visit_id: 'v-1', start: '2027-06-20T10:00:00-05:00', end: '2027-06-20T13:00:00-05:00'})), 'history_full');
  rejects(g, () => g.call('porchlight.visit.shorten', {id: 'v-1', end: '2027-06-20T11:00:00-05:00'}), 'history_full');
  const cancelled = g.call('porchlight.visit.cancel', {id: 'v-1'}).visit;
  assert.deepEqual([cancelled.status, cancelled.history.length], ['cancelled', 200]);
});

// ---- App code under Core's transaction rules --------------------------------------------------------
// Stale versions, duplicate and conflicting request IDs, and the rollback of a rejected call or event belong to
// Core; tests/runtime.test.cjs checks them against the real Core. The tests below check what the App's own code
// must do for those rules to hold: read handlers change nothing they are given, and a handler's outcome depends
// only on the data and the clock it is given, so a discarded failed attempt leaves no trace.
test('App code: read handlers leave the data they are given unchanged, at several clocks', () => {
  const ctx = steady().ctx;
  const args = {'porchlight.visit.get': {id: 'v-12'}, 'porchlight.caregiver.get': {id: 'cg-5'}, 'porchlight.visits.list': {from: '2027-05-24', to: '2027-06-20'},
    'porchlight.records.list': {from: '2027-05-24', to: '2027-06-20'}, 'porchlight.week.get': {date: '2027-06-09'}, 'porchlight.note.get': {id: 'nt-1'}, 'porchlight.document.get': {id: 'doc-1'}, 'porchlight.message.get': {id: 'msg-2'}};
  for (const now of [CLOCK, '2027-06-08T18:00:01-05:00', '2027-06-11T13:00:01-05:00', '2027-06-20T00:00:00-05:00']) {
    const data = seedCopy();
    data.offers.push({id: 'of-9', visit_id: 'v-12', caregiver_id: 'cg-4', respond_by: '2027-06-08T18:00:00-05:00', week: '2027-06-07', agreed_minutes: 0, status: 'pending',
      answered_at: null, created_at: CLOCK, updated_at: CLOCK, history: [{at: CLOCK, action: 'offered'}]});
    data.visits.find(v => v.id === 'v-12').status = 'awaiting_substitute';
    const before = JSON.stringify(data);
    for (const name of READ_TOOLS) {
      const out = plugin.handleTool(Object.freeze({...ctx, virtual_now: now}), data, name, args[name] || {});
      assert.equal(out.data, data, name + ' returns the data it was given');
      assert.equal(JSON.stringify(data), before, name + ' at ' + now + ' changed the data');
    }
  }
});
test('App code: a failed attempt leaves no trace; the outcome depends only on the data and the clock given', () => {
  const ctxAt = (now, role = 'agent') => Object.freeze({...steady().ctx, virtual_now: now, role});
  const sequence = [
    ['event', ev('2027-06-07T08:30:00-05:00', 'agency.visit_changed', {action: 'create', visit_id: 'v-61', start: '2027-06-13T12:00:00-05:00', end: '2027-06-13T14:00:00-05:00', caregiver_id: 'cg-4'})],
    ['tool', 'porchlight.change.create', {kind: 'add', start: '2027-06-08T13:00:00-05:00', end: '2027-06-08T15:00:00-05:00', accept_private_pay: true}],
    ['event', ev('2027-06-07T15:00:00-05:00', 'agency.change_decided', {change_id: 'cr-4', decision: 'approved', caregiver_id: 'cg-2'})],
    ['tool', 'porchlight.record.dispute', {id: 'tr-9', reason: 'Left early.', claimed_check_in: '2027-06-05T10:00:00-05:00', claimed_check_out: '2027-06-05T13:00:00-05:00'}]
  ];
  // Failing attempts made on throw-away copies after every step.
  const failing = [
    ['event', ev('2027-06-07T15:00:00-05:00', 'agency.change_decided', {change_id: 'cr-3', decision: 'approved'}), 'overlap'],
    ['tool', 'porchlight.change.create', {kind: 'add', start: '2027-06-12T16:00:00-05:00', end: '2027-06-12T19:00:00-05:00'}, 'over_authorization'],
    ['event', ev('2027-06-07T15:00:00-05:00', 'visit.recorded', {visit_id: 'v-11', result: 'completed', check_in: '2027-06-07T09:00:00-05:00', check_out: '2027-06-10T11:00:00-05:00'}), 'invalid_value']
  ];
  const step = (data, [kind, a, b], now) => kind === 'event' ? plugin.applyEvent(ctxAt(a.at, 'infra'), data, a) : plugin.handleTool(ctxAt(now), data, a, b).data;
  let plain = seedCopy(), noisy = seedCopy(), now = CLOCK;
  for (const item of sequence) {
    if (item[0] === 'event') now = item[1].at;
    plain = step(plain, item, now);
    noisy = step(noisy, item, now);
    assert.equal(JSON.stringify(noisy), JSON.stringify(plain), 'state after ' + (item[0] === 'event' ? item[1].operation : item[1]));
    for (const attempt of failing) {
      const scratch = structuredClone(noisy);
      assert.throws(() => step(scratch, attempt, now), {code: attempt.at(-1)});
    }
  }
  // The IDs come from the state's counters: the add request is cr-4, its visit v-21, the dispute dp-2.
  assert.deepEqual([plain.changes.at(-1).id, plain.changes.at(-1).result_visit_id, plain.disputes.at(-1).id], ['cr-4', 'v-21', 'dp-2']);
});
