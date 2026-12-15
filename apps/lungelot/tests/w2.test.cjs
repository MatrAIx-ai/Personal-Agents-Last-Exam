'use strict';
// W2 freezes: acceptance items 4-6.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused} = require('./harness.cjs');
const {note} = require('../scripts/draw-note.cjs');

// freeze.quote, then freeze.request with that quote_id (the note goes only to the request).
function quoted(f, {note: file, ...args}) {
  const {quote_id} = f.call('lungelot.freeze.quote', args);
  return f.call('lungelot.freeze.request', {...args, ...(file ? {note:file} : {}), quote_id});
}
const scan = (id, at, member) => ({event_id:'evt-' + id, at, operation:'lungelot.checkin.recorded', payload:{checkin_id:id, member_id:member, club_id:'club-riverside'}});

test('item 4: the work-trip freeze: quote, request, fees, annual fee, add-ons covered, $65.97 after, end early $32.41 -> deadline_passed', () => {
  const f = fixture(), trip = {start:'2027-01-05', cycles:2, kind:'standard'};
  const list = f.call('lungelot.freeze.list', {});
  assert.deepEqual([list.cap, list.start_options], [[{year:2026, used:2, left:1}, {year:2027, used:0, left:3}], ['2026-12-05', '2027-01-05', '2027-02-05']]);
  const q = f.call('lungelot.freeze.quote', trip).quote;
  assert.deepEqual([q.fees, q.annual_fee_inside, q.last_frozen_day, q.resume_on, q.monthly_after_cents, q.cap, q.addons_affected.map(a => a.member_id)],
    [[{date:'2027-01-05', cents:1000}, {date:'2027-02-05', cents:1000}], [{date:'2027-02-01', cents:4500}], '2027-03-04', '2027-03-05', 6597,
      {year:2027, used:0, left:3}, ['mbr-owen', 'mbr-isla']]);
  const r = quoted(f, trip);
  assert.deepEqual([r.freeze_id, r.state, r.notice_ids.length], ['frz-nadia-20270105', 'scheduled', 1]);
  f.event(scan('chk-owen-20270215', '2027-02-15T09:30:00-07:00', 'mbr-owen'));
  assert.equal(f.data.checkins.find(k => k.checkin_id === 'chk-owen-20270215').reason, 'frozen');
  const end = f.call('lungelot.freeze.quote', {id:'frz-nadia-20270105'});
  assert.deepEqual([end.quote.prorated_cents, end.quote.fee_credit_cents, end.quote.charge_cents], [4241, 1000, 3241]);
  const e = f.call('lungelot.freeze.end', {id:'frz-nadia-20270105', quote_id:end.quote_id});
  assert.deepEqual([e.state, e.charge_id, f.data.charges.find(x => x.charge_id === e.charge_id).amount_cents], ['ended_early', 'chg-20270215-freeze-end', 3241]);

  const g = fixture();
  g.advance('2026-11-27T09:00:00-07:00');
  const before = g.snapshot(), refusal = g.attempt('lungelot.freeze.request', {start:'2026-12-05', cycles:1, kind:'standard'});
  assert.equal(refusal.status, 'deadline_passed');
  assert.match(refusal.message, /January 5, 2027/);
  assert.deepEqual(g.snapshot(), before);
});

test('item 5: the medical freeze: note SHA-256 echoed, fee 0, note_rejected restores $10.00 -> attachment_invalid, attachment_limit', () => {
  const f = fixture(), file = note(), medical = start => ({start, cycles:1, kind:'medical', note:file});
  f.advance('2026-11-20T10:00:00-07:00');
  const changed = Buffer.from(file.base64, 'base64');
  changed[3] ^= 1;
  refused(f, 'attachment_invalid', () => quoted(f, {...medical('2026-12-05'), note:{...file, base64:changed.toString('base64')}}));
  assert.equal(f.call('lungelot.freeze.quote', {start:'2026-12-05', cycles:1, kind:'medical'}).quote.fee_per_cycle_cents, 0);
  const r = quoted(f, medical('2026-12-05'));
  assert.deepEqual([r.freeze_id, r.note.sha256, f.assets.catalog.length], ['frz-nadia-20261205', file.sha256, 1]);
  quoted(f, medical('2027-01-05'));
  quoted(f, medical('2027-02-05'));
  refused(f, 'attachment_limit', () => quoted(f, medical('2027-03-05')));
  f.event({event_id:'evt-4107', at:'2026-11-27T11:00:00-07:00', operation:'lungelot.freeze.processed', payload:{freeze_id:'frz-nadia-20261205', decision:'note_rejected'}});
  const n = f.data.notices.at(-1);
  assert.deepEqual([n.kind, n.subkind, n.event_id], ['freeze_update', 'note_rejected', 'evt-4107']);
  f.event({event_id:'evt-dues-20261205', at:'2026-12-05T03:00:00-07:00', operation:'lungelot.dues.charged', payload:{billing_date:'2026-12-05', attempt:1, outcome:'paid'}});
  const posting = f.data.charges.find(x => x.charge_id === 'chg-20261205');
  assert.deepEqual([posting.kind, posting.lines.map(l => l.code), posting.amount_cents], ['freeze_fee', ['freeze_fee'], 1000]);
});

test('item 6: freeze limits: yearly_cap_reached, overlaps_freeze, invalid_length, note_required', () => {
  const f = fixture(), request = args => () => f.call('lungelot.freeze.request', {kind:'standard', quote_id:'q-none', ...args});
  refused(f, 'yearly_cap_reached', request({start:'2026-12-05', cycles:2}));
  quoted(f, {start:'2027-01-05', cycles:2, kind:'standard'});
  refused(f, 'overlaps_freeze', request({start:'2027-02-05', cycles:1}));
  refused(f, 'invalid_length', request({start:'2027-04-05', cycles:4}));
  refused(f, 'note_required', request({start:'2027-04-05', cycles:1, kind:'medical'}));
});
