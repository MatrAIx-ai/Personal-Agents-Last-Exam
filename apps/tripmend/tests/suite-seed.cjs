'use strict';
// What validateSeed refuses, on load and after every commit.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const notices = require('../src/notices.cjs');
const {compile} = require('./schema-validator.cjs');
const {fixture, seedWith, file, EXAMPLES} = require('./support.cjs');
const seedValid = compile(require('../schemas/seed.schema.json'), path.resolve(__dirname, '../schemas'));

function refused(edit, pattern) {
  const f = fixture();
  assert.throws(() => plugin.validateSeed(f.ctx, seedWith(edit)), e => (e.code === 'invalid_seed' && pattern.test(e.message)) ||
    assert.fail('Expected invalid_seed matching ' + pattern + ', got ' + e.code + ': ' + e.message));
}
const schemaRefused = edit => assert.equal(seedValid(seedWith(edit)), false);

test('seed: derived values are never stored', () => {
  refused(s => { s.claims[1].status = 'closed_incomplete'; }, /derived status closed_incomplete/);
  schemaRefused(s => { s.claims[1].status = 'closed_incomplete'; });
  schemaRefused(s => { s.policies[1].phase = 'on_trip'; });
  schemaRefused(s => { s.claims[2].appeal_open = true; });
  schemaRefused(s => { s.claims[2].decision.payout_state = 'scheduled'; });
});

test('seed: premiums and coverage must equal the rules at their purchase time', () => {
  refused(s => { s.policies[1].layers[0].base_premium_cents = 14000; }, /differs from the rules at its purchase time/);
  refused(s => { s.policies[1].layers[2].waiver = true; }, /differs from the rules at its purchase time/);
  refused(s => { s.policies[1].layers[2].addon_premium_cents = 2160; }, /differs from the rules at its purchase time/);
  refused(s => { s.policies[1].charges[0].amount_cents = 40000; }, /premium charge that differs/);
  refused(s => { s.policies[0].addon = true; }, /outside the add-on window/);
  refused(s => { s.policies[1].charges.pop(); }, /each layer exactly once/);
  refused(s => { s.policies[1].status = 'cancelled_free_look'; }, /cancellation time/);
});

test('seed: a line pointing to a missing document, a decision above payable() and dates out of order are refused', () => {
  refused(s => { s.claims[1].lines[0].document_id = 'doc-9'; }, /points to a missing document/);
  refused(s => {
    Object.assign(s.claims[1], {status:'decided', decision:{at:'2027-03-10T10:00:00-05:00',
      basis:{categories:[{category:'lodging', action:'pay_up_to', amount_cents:25000, reason:'daily_cap'}, {category:'meals', action:'deny', reason:'daily_cap'}]},
      categories:[{category:'lodging', claimed_cents:26000, approved_cents:25000, reason:'daily_cap'}, {category:'meals', claimed_cents:4500, approved_cents:0, reason:'daily_cap'}],
      claimed_cents:30500, total_cents:25000, outcome:'partially_approved', payout_on:'2027-03-17', cause:'seed'}});
  }, /decision: The decision pays more than the claim can pay/);
  refused(s => { s.claims[2].decision.total_cents = 15000; }, /amounts differ/);
  refused(s => { s.claims[2].decision.outcome = 'approved'; }, /amounts differ/);
  refused(s => { s.claims[2].decision.categories[0].reason = 'paid_in_full'; }, /amounts differ/);
  refused(s => { s.disruptions[0].policy_ids = ['pol-9']; }, /linked to a missing policy/);
  refused(s => { s.disruptions[0].policy_ids = ['pol-1']; }, /disruption dr-1 does not start during the trip/);
  refused(s => { s.claims[1].submitted_at = '2027-03-06T20:00:00-05:00'; }, /out of order/);
  refused(s => { s.known_events[0].known_at = '2027-04-01T00:00:00-04:00'; }, /after the current time/);
  refused(s => { s.disruptions[0].ends_at = '2027-03-05T08:00:00-05:00'; }, /Disruption dr-1 ends before it starts/);
  refused(s => { s.policies[1].departure_date = '2027-01-20'; }, /purchase window|trip dates/);
  refused(s => { s.claims[1].delay_starts_at = '2027-03-04T08:10:00-05:00'; }, /outside the coverage period/);
  refused(s => { s.claims[2].history[1].at = '2027-03-06T08:05:00-05:00'; }, /history/);
});

test('seed: binding, time zone, travelers, statuses and bookkeeping are checked', () => {
  refused(s => { s.account_id = 'tripmend-other'; }, /binding/);
  refused(s => { s.account.time_zone = 'Mars/Olympus'; }, /time zone/);
  refused(s => { s.account.travelers[2].person_id = 'person-zed'; }, /outside the binding/);
  refused(s => { s.account.travelers[1].relationship = 'self'; }, /relationship self/);
  refused(s => { s.counters.ln = 5; }, /Counter ln is behind/);
  refused(s => { s.claims[2].documents[0].id = 'doc-1'; }, /Duplicate document/);
  refused(s => { s.claims[1].withdrawn_at = '2027-03-07T09:00:00-05:00'; }, /withdrawal time/);
  refused(s => { s.claims[1].status = 'info_requested'; }, /requests for information/);
  refused(s => { s.claims[1].reason = 'layoff'; }, /reason/);
  refused(s => { s.claims[1].pre_existing = false; }, /pre_existing/);
  const notice = {type:'claim_decided', at:'2027-03-10T15:00:00-05:00', object_type:'claim', object_id:'cl-3', seq:1, title:'Your claim was decided', text:'Read it.'};
  notice.id = notices.noticeId(notice);
  plugin.validateSeed(fixture().ctx, seedWith(s => { s.notices.push(notice); }));
  refused(s => { s.notices.push({...notice, text:'Edited.'}); }, /does not match its content/);
  schemaRefused(s => { s.account.payment_card.masked_number = '4*** **** **** 4821'; });
  schemaRefused(s => { s.account.payment_card.masked_number = '9123 4567 8901 4821'; });
});

test('seed: every rule value is required, and the rule tables must refer to each other', () => {
  schemaRefused(s => { delete s.rules.plans.plus.waiver_days; });
  schemaRefused(s => { delete s.rules.appeal_days; });
  schemaRefused(s => { delete s.rules.claim_types.baggage_delay; });
  refused(s => { s.rules.claim_types.trip_delay.line_documents.lodging = 'selfie'; }, /unknown document kind/);
  refused(s => { s.rules.plans.basic.addon_available = true; }, /add-on without a window/);
  refused(s => { s.rules.addon.reasons.push('carrier_delay'); }, /add-on reason/);
});

test('seed: a seed with no claims, no known events and no disruptions is valid', () => {
  const seed = seedWith(s => {
    s.claims = [];
    s.known_events = [];
    s.disruptions = [];
    s.policies[1].history.pop();
  });
  assert.ok(seedValid(seed));
  plugin.validateSeed(fixture().ctx, seed);
});

test('seed: data kept by a run is itself a loadable seed', () => {
  const f = fixture();
  f.event(EXAMPLES['evt-ir-1']);
  f.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'receipt', file:file('itemized.pdf')}]});
  f.call('tripmend.claim.respond', {id:'cl-2', note:'Attached.'});
  f.call('tripmend.claim.appeal', {id:'cl-3', reason:'Please look again.'});
  f.event(EXAMPLES['evt-ke-2']);
  const g = fixture({seed:f.data, now:f.now});
  assert.deepEqual(g.call('tripmend.claims.list').claims, f.call('tripmend.claims.list').claims);
});
