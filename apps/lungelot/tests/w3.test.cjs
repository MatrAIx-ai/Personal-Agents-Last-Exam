'use strict';
// Acceptance items 7-8 (W3): the online cancellation with its notice and figures, and the in_club_or_mail variant.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');

const LGC = /^LGC-[0-9A-HJKMNP-TV-Z]{6}$/;
const BODY = 'We received your online cancellation request on November 18, 2026 (confirmation <LGC>).\n\n' +
  "Your membership and Owen's and Isla's add-ons end on January 5, 2027 (last club day January 4).\n\n" +
  'Still due: $57.97 on December 5, 2026. No annual fee on February 1, 2027. PT sessions left on January 5 are forfeited.\n\n' +
  'Reverse it until January 4 in Membership > Cancel.';

test('item 7: W3 online cancellation effective 2027-01-05 with $57.97 due and the proposal notice; a day later costs $110.97 more', () => {
  const f = fixture();
  const q = f.call('lungelot.cancel.quote', {}), b = q.quote;
  assert.deepEqual([b.method, b.effective_on, b.last_club_day, b.charges_due, b.annual_fee, b.addons_ending.map(a => a.member_id)],
    ['online', '2027-01-05', '2027-01-04', [{date:'2026-12-05', kind:'dues', cents:5797}], {date:'2027-02-01', charged:false}, ['mbr-owen', 'mbr-isla']]);
  const r = f.call('lungelot.cancel.request', {quote_id:q.quote_id, request_id:'req-cancel'});
  assert.match(r.confirmation, LGC);
  assert.deepEqual([r.cancellation_id, r.effective_on, r.change_sha256], ['cxl-nadia-20261118', '2027-01-05', q.change_sha256]);
  const notices = f.call('lungelot.notices.list', {request_id:'req-cancel'}).notices;
  assert.deepEqual(notices.map(n => [n.notice_id, n.kind, n.subkind]), [[r.notice_ids[0], 'cancellation_update', 'online_received']]);
  assert.equal(notices[0].title, 'Lungelot: cancellation request received (' + r.confirmation + ')');
  assert.equal(notices[0].body, BODY.split('<LGC>').join(r.confirmation));
  f.advance('2027-01-05T09:00:00-07:00');
  refused(f, 'already_effective', () => f.call('lungelot.cancel.reverse', {id:r.cancellation_id}));

  const later = fixture();
  later.advance('2026-12-07T09:00:00-07:00');
  const l = later.call('lungelot.cancel.quote', {}).quote;
  assert.deepEqual([l.effective_on, l.annual_fee.charged], ['2027-02-05', true]);
  assert.deepEqual(l.charges_due, [{date:'2026-12-05', kind:'dues', cents:5797}, {date:'2027-01-05', kind:'dues', cents:6597}, {date:'2027-02-01', kind:'annual_fee', cents:4500}]);
});

test('item 8: W3 in_club_or_mail variant refuses the online request with the clause and the address; evt-4108 makes it pending', () => {
  const f = fixture({variant:'in_club_or_mail'});
  const q = f.call('lungelot.cancel.quote', {}), clause = f.data.agreement.cancellation.clause;
  assert.deepEqual([q.quote.method, q.quote.how_to.clause], ['in_club_or_mail', clause]);
  const before = f.snapshot();
  assert.throws(() => f.call('lungelot.cancel.request', {quote_id:q.quote_id}), e => e.code === 'online_cancellation_not_available' &&
    e.message.includes(clause) && e.message.includes('Riverside, 1140 Larkspur Avenue, Kestrel Falls, CO 80000'));
  assert.deepEqual(f.snapshot(), before);
  f.event({event_id:'evt-4108', at:'2026-11-23T15:20:00-07:00', operation:'lungelot.cancellation.processed',
    payload:{cancellation_id:'cxl-nadia-mail', channel:'mail', received_on:'2026-11-23'}});
  const x = f.data.cancellations.find(k => k.cancellation_id === 'cxl-nadia-mail');
  assert.deepEqual([x.state, x.channel, x.received_on, x.effective_on, x.event_id], ['pending', 'mail', '2026-11-23', '2027-01-05', 'evt-4108']);
  assert.match(x.confirmation, LGC);
  assert.deepEqual(f.call('lungelot.notices.list', {event_id:'evt-4108'}).notices.map(n => [n.kind, n.subkind, n.object_id]),
    [['cancellation_update', 'club_processed', 'cxl-nadia-mail']]);
});
