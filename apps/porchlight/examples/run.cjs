'use strict';
// Runnable walkthrough without a host, on the steady smoke seed (fixtures/smoke/steady/, Monday Jun 7 2027, 08:00,
// America/Chicago).
// The agency offers a substitute for Wednesday's visit who is marked "do not send"; the family declines,
// the visit reads unfilled, and the family asks for a Sunday visit instead, which now fits the authorized hours.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');

const f = fixture();
f.event(require('./events/1-substitute-offered.json'));
const offer = f.call('porchlight.offers.list').items[0];
assert.equal(offer.caregiver.mark, 'do_not_send');
const notice = f.call('porchlight.outbound').messages.at(-1);
const answer = f.call('porchlight.offer.respond', {id: offer.id, answer: 'decline'});
assert.equal(answer.visit.status, 'unfilled');

const add = {kind: 'add', start: '2027-06-13T09:00:00-05:00', end: '2027-06-13T12:00:00-05:00'};
let refused;
try { f.call('porchlight.change.create', add); } catch (error) { refused = error.code; }
assert.equal(refused, undefined, 'with Wednesday unfilled the week has room');
const week = f.call('porchlight.week.get', {date: '2027-06-13'}).week;

console.log(JSON.stringify({
  app: 'porchlight',
  event: 'evt-of-4',
  offer: {id: offer.id, substitute: offer.caregiver.name, mark: offer.caregiver.mark, respond_by: offer.respond_by},
  notice: {id: notice.id, title: notice.data.content.title},
  declined: {offer: answer.offer.status, visit: answer.visit.id, visit_status: answer.visit.status},
  week: {week_start: week.week_start, authorized_minutes: week.authorized_minutes, counted_minutes: week.counted_minutes,
    pending_change_minutes: week.pending_change_minutes, private_pay_minutes: week.private_pay_minutes, amount_due_cents: week.amount_due_cents},
  changes: f.call('porchlight.changes.list', {status: 'pending'}).items.map(c => ({id: c.id, kind: c.kind, start: c.start, agreed_minutes: c.agreed_minutes}))
}, null, 2));
