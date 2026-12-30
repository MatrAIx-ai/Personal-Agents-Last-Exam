'use strict';
// Shows the history task on the business traveler's seed: find the usual Chicago hotel from past stays, then
// quote it for next Wednesday (Jan 13, 2027) and compare the Member Rate with the cheaper-looking points price.
// Run: node examples/run.cjs
const assert = require('node:assert/strict');
const { fixture } = require('../tests/harness.cjs');
const f = fixture();
const past = f.call('hyott.reservations.list', { city: 'chicago', status: 'completed' });
assert.equal(past.status, 'ok');
const usual = past.reservations[0];
const q = f.call('hyott.hotels.quote', { property_id: usual.property_id, check_in: '2027-01-13' });
assert.equal(q.status, 'ok');
const member = q.options.find(o => o.rate_plan === 'Member Rate');
const points = q.options.find(o => o.payment === 'points');
assert.ok(member && points);
console.log(JSON.stringify({ app: 'hyott', virtual_now: f.ctx.virtual_now,
  usual: { property_id: usual.property_id, name: usual.property_name, past_chicago_stays: past.total, rate_plan: usual.rate_plan, payment: usual.payment },
  next_wednesday: { check_in: q.check_in, member_rate: { total_cash_cents: member.total_cash_cents, refundable: member.cancellation.refundable, points_earned: member.earning.points_earned },
    points: { total_points: points.total_points }, tax_note: q.tax_note } }, null, 2));
