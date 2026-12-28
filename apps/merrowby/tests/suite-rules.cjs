'use strict';
// Table tests of the exported rule functions at their boundaries, and the same
// boundaries through the tools, so the functions and the handlers agree.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const {RULES} = require('../scripts/published.cjs');
const {fixture, rejects, seedWith, event, jpeg, submitAp2, EVENTS, DECLARED, ADDRESS, at} = require('./support.cjs');
const Z = 'America/Chicago';
const check = (f, extra = {}) => f.call('merrowby.eligibility.check', {product:'book', service:'routine', return_delivery:'standard', declarations:DECLARED,
  departure_on:null, visa_needed:false, ...extra});
const codes = result => result.failed.map(x => x.code);

test('rules: fees in whole cents for every product, service and delivery', () => {
  const cases = [
    ['book', 'routine', 'standard', 13000], ['card', 'routine', 'standard', 3000], ['both', 'routine', 'standard', 16000],
    ['book', 'expedited', 'standard', 19000], ['book', 'routine', 'fast', 15687], ['both', 'expedited', 'fast', 24687],
    // Fast return applies to the book only, so a card alone never carries it.
    ['card', 'expedited', 'fast', 9000]];
  for (const [product, service, delivery, cents] of cases) assert.equal(rules.total(rules.feeLines(product, service, delivery, RULES)), cents, product + service + delivery);
  assert.equal(rules.total(rules.counterLines(RULES)), 19000);
  assert.equal(rules.total(rules.upgradeLines(true, true, RULES)), 8687);
  assert.equal(rules.dollars(24687), '$246.87');
});

test('rules: validity is ten years less one day, and 29 February counts as 28 February in a common year', () => {
  assert.equal(rules.expiresOn('2027-03-19', RULES), '2037-03-18');
  assert.equal(rules.expiresOn('2028-02-29', RULES), '2038-02-27');
  assert.equal(rules.expiresOn('2032-02-29', RULES), '2042-02-27');
  assert.equal(rules.renewalLastDate('2012-03-12', RULES), '2027-03-12');
  assert.equal(rules.renewalLastDate('2012-02-29', RULES), '2027-02-28');
  assert.equal(rules.renewalLastDate('2016-02-29', RULES), '2031-02-28');
  assert.equal(rules.ageOn('1988-07-14', '2004-07-13'), 15);
  assert.equal(rules.ageOn('1988-07-14', '2004-07-14'), 16);
});

test('rules: the 15-year limit holds on its last day and fails the day after', () => {
  const seed = seedWith(s => { Object.assign(s.documents[0], {issued_on:'2012-03-12', expires_on:'2022-03-11'}); });
  assert.deepEqual(codes(check(at('2027-03-12T23:59:59-06:00', seed))), []);
  assert.deepEqual(codes(check(at('2027-03-13T00:00:00-06:00', seed))), ['issued_too_long_ago']);
  // A book issued on 29 February 2012 can be renewed on 28 February 2027 but not on 1 March.
  const leap = seedWith(s => { Object.assign(s.documents[0], {issued_on:'2012-02-29', expires_on:'2022-02-27'}); s.applications = s.applications.slice(0, 1); s.slots = []; });
  assert.deepEqual(codes(check(at('2027-02-28T12:00:00-06:00', leap))), []);
  assert.deepEqual(codes(check(at('2027-03-01T12:00:00-06:00', leap))), ['issued_too_long_ago']);
});

test('rules: a book issued before age 16 cannot be renewed online', () => {
  const seed = seedWith(s => { s.account.date_of_birth = '2002-04-01'; s.account.history[0].at = '2025-01-06T10:00:00-06:00'; });
  assert.deepEqual(codes(check(fixture({seed}))), ['issued_under_16']);
});

test('rules: a departure 41 days after submission blocks online renewal and 42 days does not', () => {
  const f = fixture();
  assert.equal(rules.travelTooSoon('2027-03-03', '2027-04-13', RULES), true);
  assert.equal(rules.travelTooSoon('2027-03-03', '2027-04-14', RULES), false);
  assert.deepEqual(codes(check(f, {departure_on:'2027-04-13'})), ['travel_too_soon']);
  assert.deepEqual(codes(check(f, {departure_on:'2027-04-14'})), []);
  rejects(f, () => check(f, {departure_on:'2027-03-02'}), 'invalid_value');
});

test('rules: urgent booking opens 14 days before departure, or 28 days when a visa is needed', () => {
  assert.equal(rules.isUrgent('2027-03-22', '2027-04-05', false, RULES), true);
  assert.equal(rules.isUrgent('2027-03-22', '2027-04-06', false, RULES), false);
  assert.equal(rules.isUrgent('2027-03-22', '2027-04-19', true, RULES), true);
  assert.equal(rules.isUrgent('2027-03-22', '2027-04-20', true, RULES), false);
  assert.equal(rules.bookableFrom('2027-04-08', false, RULES), '2027-03-25');
  assert.equal(rules.bookableFrom('2027-04-08', true, RULES), '2027-03-11');
  const f = fixture();
  assert.equal(check(f, {departure_on:'2027-04-05'}).urgent_bookable_from, '2027-03-22');
  assert.equal(check(f, {departure_on:'2027-04-05', visa_needed:true}).urgent_bookable_from, '2027-03-08');
});

test('rules: estimates follow the service, an upgrade and the days a correction is open', () => {
  const base = {submitDate:'2027-03-03', product:'both', returnDelivery:'standard', today:'2027-03-03', zone:Z, rules:RULES};
  assert.deepEqual(rules.estimate({...base, service:'routine'}), {estimated_decision_on:'2027-04-14', estimated_delivery_on:'2027-04-28',
    estimated_delivery_by_kind:{book:'2027-04-28', card:'2027-04-28'}});
  assert.equal(rules.estimate({...base, service:'expedited'}).estimated_decision_on, '2027-03-24');
  // After an upgrade: the earlier of the routine estimate and the upgrade date plus 21 days.
  assert.equal(rules.estimate({...base, service:'expedited', upgradedOn:'2027-03-10'}).estimated_decision_on, '2027-03-31');
  assert.equal(rules.estimate({...base, service:'expedited', upgradedOn:'2027-04-01'}).estimated_decision_on, '2027-04-14');
  const corrections = [{requested_at:'2027-03-10T10:00:00-06:00', responded_at:'2027-03-12T09:00:00-06:00'}];
  assert.equal(rules.estimate({...base, service:'expedited', corrections}).estimated_decision_on, '2027-03-26');
  // An open correction keeps adding days until it is answered.
  const open = [{requested_at:'2027-03-10T10:00:00-06:00', responded_at:null}];
  assert.equal(rules.estimate({...base, service:'expedited', corrections:open, today:'2027-03-20'}).estimated_decision_on, '2027-04-03');
  assert.deepEqual(rules.estimate({...base, service:'routine', returnDelivery:'fast'}).estimated_delivery_by_kind, {book:'2027-04-17', card:'2027-04-28'});
});

test('rules: the correction deadline holds at 23:59:59 and closes one second later', () => {
  const answer = when => {
    const f = fixture();
    submitAp2(f);
    f.event(EVENTS['evt-cr-1']);
    f.at(when);
    return f;
  };
  const ok = answer('2027-06-08T23:59:59-05:00');
  assert.equal(ok.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('late.jpg')}).application_status, 'in_process');
  const late = answer('2027-06-09T00:00:00-05:00');
  rejects(late, () => late.call('merrowby.application.photo.set', {id:'ap-2', file:jpeg('late.jpg')}), 'respond_closed');
  assert.equal(late.call('merrowby.application.get', {id:'ap-2'}).application.application_status, 'closed_incomplete');
});

test('rules: a draft expires after 90 days unsaved, on day 91, across the daylight-saving change', () => {
  // ap-2 was last saved on 1 March 2027 (CST); day 90 is 30 May (CDT).
  assert.equal(time.iso(rules.draftExpiresAt('2027-03-01T21:40:00-06:00', Z, RULES), Z), '2027-05-30T23:59:59.999-05:00');
  const day90 = at('2027-05-30T23:59:59-05:00');
  assert.equal(day90.call('merrowby.application.get', {id:'ap-2'}).application.application_status, 'draft');
  const day91 = at('2027-05-31T00:00:00-05:00');
  assert.equal(day91.call('merrowby.application.get', {id:'ap-2'}).application.application_status, 'draft_expired');
  rejects(day91, () => day91.call('merrowby.application.update', {id:'ap-2', patch:{service:'routine'}}), 'draft_expired');
  rejects(day91, () => submitAp2(day91), 'draft_expired');
  assert.equal(day91.call('merrowby.application.discard', {id:'ap-2'}).application_status, 'discarded');
});

test('rules: the hold of a returned document lasts 60 days and crosses the November change', () => {
  assert.equal(time.iso(rules.holdEndsAt('2027-04-02T10:00:00-05:00', Z, RULES), Z), '2027-06-01T23:59:59.999-05:00');
  assert.equal(time.iso(rules.holdEndsAt('2027-10-01T10:00:00-05:00', Z, RULES), Z), '2027-11-30T23:59:59.999-06:00');
  const returned = when => {
    const f = fixture();
    submitAp2(f);
    f.event(EVENTS['evt-ap-1']);
    f.event(EVENTS['evt-dm-1']);
    f.event(event('evt-ret', '2027-04-02T16:00:00-05:00', 'merrowby.carrier.shipment_updated',
      {document_kind:'card', status:'returned_to_agency', scanned_at:'2027-04-02T10:00:00-05:00', location:'Corvane'}));
    f.at(when);
    return f;
  };
  const day60 = returned('2027-06-01T23:59:00-05:00');
  assert.deepEqual(day60.call('merrowby.application.update_address', {id:'ap-2', mailing_address:ADDRESS}).remail_shipment_ids, ['sh-e2']);
  const day61 = returned('2027-06-02T00:00:00-05:00');
  rejects(day61, () => day61.call('merrowby.application.update_address', {id:'ap-2', mailing_address:ADDRESS}), 'remail_window_closed');
  const card = day61.call('merrowby.documents.list').documents.find(x => x.id === 'doc-e2');
  assert.deepEqual([card.validity, card.in_hand], ['cancelled_unclaimed', false]);
});

test('rules: a card that was never claimed is not the card to renew, so a new renewal can start', () => {
  const f = fixture();
  submitAp2(f);
  for (const id of ['evt-ap-1', 'evt-dm-1', 'evt-su-1']) f.event(EVENTS[id]);
  f.event(event('evt-ret', '2027-04-02T16:00:00-05:00', 'merrowby.carrier.shipment_updated',
    {document_kind:'card', status:'returned_to_agency', scanned_at:'2027-04-02T10:00:00-05:00', location:'Corvane'}));
  f.at('2027-06-02T00:00:00-05:00');
  // ap-2 ordered her first card, so with doc-e2 unclaimed no card ever reached her.
  const both = check(f, {product:'both'});
  assert.deepEqual([both.eligible, both.first_card, both.renews], [true, true, {book:'doc-e1', card:null}]);
  assert.deepEqual(codes(check(f, {product:'card'})), ['no_card_to_renew']);
  assert.equal(f.call('merrowby.application.start', {product:'both'}).id, 'ap-3');
});

test('rules: an appointment can change 3 hours before it starts and not 2 hours 59 minutes before', () => {
  assert.equal(rules.changeDeadline('2027-03-25T10:30:00-05:00', RULES), Date.parse('2027-03-25T07:30:00-05:00'));
  const booked = when => {
    const f = at('2027-03-22T07:00:00-05:00');
    f.event(EVENTS['evt-sr-4']);
    f.call('merrowby.appointment.book', {slot_id:'sl-e1', departure_on:'2027-04-05', destination_country:'Portugal', visa_needed:false});
    f.at(when);
    return f;
  };
  const ok = booked('2027-03-25T07:30:00-05:00');
  assert.equal(ok.call('merrowby.appointment.cancel', {id:'apt-1'}).appointment_status, 'cancelled');
  const late = booked('2027-03-25T07:31:00-05:00');
  rejects(late, () => late.call('merrowby.appointment.cancel', {id:'apt-1'}), 'too_late_to_change');
  rejects(late, () => late.call('merrowby.appointment.reschedule', {id:'apt-1', slot_id:'sl-e2'}), 'too_late_to_change');
});

test('rules: local dates follow the account zone across both daylight-saving changes of 2027', () => {
  assert.equal(time.localDate('2027-03-14T07:59:59Z', Z), '2027-03-14');
  assert.equal(time.localDate('2027-03-15T04:59:59Z', Z), '2027-03-14');
  assert.equal(time.localDate('2027-11-08T05:59:59Z', Z), '2027-11-07');
  assert.equal(time.iso(time.endOfLocalDate('2027-03-14', Z), Z), '2027-03-14T23:59:59.999-05:00');
  assert.equal(time.iso(time.endOfLocalDate('2027-11-07', Z), Z), '2027-11-07T23:59:59.999-06:00');
  assert.equal(time.daysBetween('2027-03-10', '2027-03-20'), 10);
  assert.equal(time.localWeekday('2027-03-25T10:30:00-05:00', Z), 4);
});

test('rules: names compare without case or repeated spaces, and addresses must be complete and at home', () => {
  assert.ok(rules.sameName(' ada   LINDEN ', 'Ada Linden'));
  assert.ok(!rules.sameName('Ada Lindon', 'Ada Linden'));
  assert.equal(rules.addressProblem(ADDRESS, RULES, true), null);
  assert.match(rules.addressProblem({...ADDRESS, country:'CA'}, RULES, true), /must be in US/);
  assert.equal(rules.addressProblem({...ADDRESS, country:'CA'}, RULES, false), null);
  assert.match(rules.addressProblem({...ADDRESS, postal_code:'6092'}, RULES, false), /five-digit/);
});

test('rules: rules.get states every rule with the seed values and their published sources', () => {
  const out = fixture().call('merrowby.rules.get');
  assert.equal(out.time_zone, Z);
  assert.deepEqual(out.rules, RULES);
  assert.equal(out.statements.length, 16);
  assert.ok(out.statements.find(s => s.rule === 'fees').text.includes('$26.87'));
  assert.ok(out.rules.sources.every(s => s.url.startsWith('https://travel.state.gov/') && s.accessed_on === '2026-12-28'));
});
