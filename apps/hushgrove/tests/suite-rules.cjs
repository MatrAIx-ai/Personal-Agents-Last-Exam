'use strict';
// Table tests: each rule at its boundary, in the agency's zone.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const {POLICY} = require('../scripts/simulate.cjs');
const {fixture, rejects, event, item} = require('./support.cjs');

const Z = 'America/Los_Angeles';
const status = (target, now) => rules.targetStatus(target, now, Z, POLICY);
const sent = (sent_at, extra = {}) => ({status:'sent', sent_at, due_date:rules.dueAfter(sent_at, 30, Z), info_request:null, responses:[], missed_due_dates:[], ...extra});

test('deadlines run to the end of the Nth local day, across both daylight-saving changes of 2026', () => {
  const cases = [
    ['2026-03-02T09:30:00-08:00', 30, '2026-04-01'],   // the plan's example
    ['2026-02-20T10:00:00-08:00', 30, '2026-03-22'],   // spring change on 8 March
    ['2026-10-15T10:00:00-07:00', 30, '2026-11-14'],   // autumn change on 1 November
    ['2026-03-02T23:59:59-08:00', 30, '2026-04-01'],
    ['2026-03-03T00:00:00-08:00', 30, '2026-04-02']
  ];
  for (const [at, days, due] of cases) assert.equal(rules.dueAfter(at, days, Z), due, at);
  assert.equal(time.iso(time.endOfLocalDate('2026-03-22', Z), Z), '2026-03-23T00:00:00-07:00');
  assert.equal(time.iso(time.endOfLocalDate('2026-11-14', Z), Z), '2026-11-15T00:00:00-08:00');
});

test('an item is overdue only after the end of day 30, and an extension adds 15 days to the original date', () => {
  const t = sent('2026-03-02T09:30:00-08:00');
  assert.equal(status(t, '2026-04-01T23:59:59-07:00'), 'sent', 'day 30 is still on time');
  assert.equal(status(t, '2026-04-02T00:00:00-07:00'), 'overdue', 'day 31 is overdue');
  const f = fixture();
  // br-04 was sent on 2 March 2026 and is due by the end of 1 April; the fixture clock is 10 April.
  const ext = id => event(id, '2026-04-01T23:59:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-' + id, target:{kind:'deletion_item', broker_id:'br-04'},
    outcome:'extension', reason:'Records are being merged.'});
  const g = fixture({now:'2026-03-31T12:00:00-07:00'});
  g.event(ext('e1'));
  assert.equal(item(g, 'br-04').due_date, '2026-04-16', 'an extension on the due date moves it to the end of 16 April');
  rejects(f, () => f.event({...ext('e2'), at:'2026-04-10T09:00:00-07:00'}), 'too_late');
  const h = fixture({now:'2026-04-01T12:00:00-07:00'});
  rejects(h, () => h.event({...ext('e3'), at:'2026-04-02T00:00:00-07:00'}), 'too_late');
});

test('an answer to a request for more information is accepted on day 20 and refused on day 21', () => {
  // br-01 asked on 25 March 2026, so the answer is due by the end of 14 April.
  const day20 = fixture({now:'2026-04-14T23:59:00-07:00'});
  const out = day20.call('hushgrove.info_request.answer', {target:'di-br-01-1', identifier_ids:['idf-5']});
  assert.equal(out.due_date, '2026-05-14');
  const day21 = fixture({now:'2026-04-15T00:00:00-07:00'});
  assert.equal(day21.call('hushgrove.deletion.get').items.find(i => i.id === 'di-br-01-1').derived_status, 'answer_lapsed');
  rejects(day21, () => day21.call('hushgrove.info_request.answer', {target:'di-br-01-1', identifier_ids:['idf-5']}), 'too_late');
  rejects(day21, () => day21.call('hushgrove.info_request.decline', {target:'di-br-01-1'}), 'too_late');
});

test('a re-check is due by the end of day 60 after the final answer or the last report', () => {
  const item = {status:'deleted', excluded_at:null, rechecks:[], responses:[{outcome:'deleted', at:'2026-03-16T10:00:00-07:00'}], due_date:'2026-04-01', info_request:null, missed_due_dates:[]};
  assert.equal(rules.nextRecheckDate(item, Z, POLICY), '2026-05-15');
  assert.equal(status(item, '2026-05-15T23:59:59-07:00'), 'deleted');
  assert.equal(status(item, '2026-05-16T00:00:00-07:00'), 'recheck_overdue');
  item.rechecks.push({at:'2026-05-12T10:00:00-07:00'});
  assert.equal(rules.nextRecheckDate(item, Z, POLICY), '2026-07-11');
  assert.equal(status(item, '2026-07-12T00:00:00-07:00'), 'recheck_overdue');
  assert.equal(rules.nextRecheckDate({...item, excluded_at:'2026-06-01T00:00:00-07:00'}, Z, POLICY), null, 'an excluded item has no re-checks');
});

test('a complaint window is open through day 90 and closed on day 91', () => {
  const t = sent('2026-03-02T09:30:00-08:00');
  const on = rules.grounds(t, {}, '2026-06-30T23:59:59-07:00', Z, POLICY).find(g => g.ground === 'missed_deadline');
  assert.deepEqual([on.date, on.window_ends_on, on.open], ['2026-04-01', '2026-06-30', true]);
  assert.equal(rules.grounds(t, {}, '2026-07-01T00:00:00-07:00', Z, POLICY).find(g => g.ground === 'missed_deadline').open, false);
  assert.equal(rules.grounds(t, {}, '2026-04-01T12:00:00-07:00', Z, POLICY).length, 0, 'no ground before the deadline passes');
});

test('verification locks after three mismatches within 24 hours, until 24 hours after the third', () => {
  const a = [['2026-03-02T09:00:00-08:00', 'not_matched'], ['2026-03-02T09:05:00-08:00', 'not_matched'], ['2026-03-02T10:00:00-08:00', 'not_matched']]
    .map(([at, result], n) => ({id:'va-' + (n + 1), at, result}));
  assert.equal(rules.verificationState(a.slice(0, 1), '2026-03-02T09:01:00-08:00', POLICY, Z).attempts_left, 2);
  const s = at => rules.verificationState(a, at, POLICY, Z);
  assert.equal(s('2026-03-03T09:59:00-08:00').locked_until, '2026-03-03T10:00:00-08:00', 'locked at 23 hours 59 minutes');
  assert.equal(s('2026-03-03T10:00:00-08:00').locked_until, null, 'open again at 24 hours');
  assert.equal(s('2026-03-03T10:00:00-08:00').attempts_left, 3);
  const spread = [{id:'va-1', at:'2026-03-01T09:00:00-08:00', result:'not_matched'}, {id:'va-2', at:'2026-03-01T20:00:00-08:00', result:'not_matched'},
    {id:'va-3', at:'2026-03-02T09:00:00-08:00', result:'not_matched'}];
  assert.equal(rules.verificationState(spread, '2026-03-02T09:01:00-08:00', POLICY, Z).locked_until, null, 'three mismatches over 24 hours apart do not lock');
  const ok = [{id:'va-1', at:'2026-03-02T09:04:00-08:00', result:'verified'}];
  assert.equal(rules.verificationState(ok, '2027-03-02T23:59:59-08:00', POLICY, Z).status, 'verified', 'day 365 is still verified');
  assert.equal(rules.verificationState(ok, '2027-03-03T00:00:00-08:00', POLICY, Z).status, 'expired');
});

test('an authorization reads expired after the end of its expiry date', () => {
  const a = {status:'active', expires_on:'2026-10-10'};
  assert.equal(rules.authorizationStatus(a, '2026-10-10T23:59:59-07:00', Z), 'active');
  assert.equal(rules.authorizationStatus(a, '2026-10-11T00:00:00-07:00', Z), 'expired');
  assert.equal(rules.authorizationStatus({...a, status:'revoked'}, '2026-05-01T00:00:00-07:00', Z), 'revoked');
});

test('the minimum manifest under both modes, every sharing scope, unconfirmed and removed identifiers, and held brokers', () => {
  const idf = (id, kind, extra = {}) => ({id, kind, status:'active', confirmation:rules.CONFIRMABLE.includes(kind) ? 'confirmed' : null,
    sharing:{scope:'all', broker_ids:[]}, ...extra});
  const people = {id:'br-07', match_kinds:['name', 'postal_address', 'phone', 'date_of_birth'], required_kinds:['name', 'postal_address']};
  const audience = {id:'br-12', match_kinds:['email', 'phone'], required_kinds:['email']};
  const screening = {id:'br-19', match_kinds:['name', 'date_of_birth', 'postal_address'], required_kinds:['name', 'date_of_birth']};
  const list = [idf('idf-1', 'name'), idf('idf-2', 'name'), idf('idf-3', 'email'), idf('idf-4', 'phone'), idf('idf-5', 'postal_address'),
    idf('idf-6', 'postal_address'), idf('idf-7', 'date_of_birth', {sharing:{scope:'none', broker_ids:[]}})];
  assert.deepEqual(rules.manifest(audience, list, 'all_matching').identifier_ids, ['idf-3', 'idf-4'], 'br-12 gets the email and the old phone');
  assert.deepEqual(rules.manifest(audience, list, 'required_only').identifier_ids, ['idf-3'], 'required_only sends the email only');
  assert.deepEqual(rules.manifest(people, list, 'all_matching').identifier_ids, ['idf-1', 'idf-2', 'idf-4', 'idf-5', 'idf-6']);
  assert.deepEqual(rules.manifest(screening, list, 'all_matching'), {identifier_ids:[], missing_kinds:['date_of_birth']}, 'held without a date of birth');
  const shared = list.map(i => i.id === 'idf-7' ? {...i, sharing:{scope:'brokers', broker_ids:['br-19']}} : i);
  assert.deepEqual(rules.manifest(screening, shared, 'all_matching').identifier_ids, ['idf-1', 'idf-2', 'idf-5', 'idf-6', 'idf-7']);
  assert.deepEqual(rules.manifest(people, shared, 'all_matching').identifier_ids, ['idf-1', 'idf-2', 'idf-4', 'idf-5', 'idf-6'], 'a list scope excludes other brokers');
  const unconfirmed = list.map(i => i.id === 'idf-3' ? {...i, confirmation:'unconfirmed'} : i);
  assert.deepEqual(rules.manifest(audience, unconfirmed, 'all_matching').missing_kinds, ['email'], 'an unconfirmed email is not sent');
  const removed = list.map(i => i.id === 'idf-4' ? {...i, status:'removed'} : i);
  assert.deepEqual(rules.manifest(audience, removed, 'all_matching').identifier_ids, ['idf-3'], 'a removed phone is not sent');
});

test('identifiers are normalised before they are compared', () => {
  assert.equal(rules.normalizeIdentifier('email', '  Eleanor.Garrity@LanternPost.example ').value, 'eleanor.garrity@lanternpost.example');
  for (const raw of ['(541) 555-0137', '541.555.0137', '+1 541 555 0137', '15415550137']) assert.equal(rules.normalizeIdentifier('phone', raw).value, '+15415550137', raw);
  assert.ok(rules.normalizeIdentifier('phone', '555-0137').problem);
  assert.ok(rules.normalizeIdentifier('email', 'someone@real-company.com').problem, 'only .example addresses');
  assert.ok(rules.normalizeIdentifier('date_of_birth', '2030-01-01', {today:'2026-03-02'}).problem);
  assert.equal(rules.identifierKey('name', 'Eleanor  Garrity'), rules.identifierKey('name', 'eleanor garrity'));
});

test('the confirmation notice takes the article its kind of identifier needs', () => {
  const notices = require('../src/notices.cjs');
  assert.match(notices.identifierConfirmation('email').text, /^You added an email address to your Hushgrove profile\./);
  assert.match(notices.identifierConfirmation('phone').text, /^You added a phone number to your Hushgrove profile\./);
});
