'use strict';
// The six Infra events: the plan's example lines, verbatim, and every rejection.
// A rejected event changes no data, no file and no clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, event, file, EXAMPLES, beforeTrip, buyTrip} = require('./support.cjs');

const claimOf = (f, id) => f.data.claims.find(c => c.id === id);
const policyOf = (f, id) => f.data.policies.find(p => p.id === id);
// A changed copy of an example under a new event ID. Payload fields set to null are left out.
let variants = 0;
function variant(name, payload, extra = {}) {
  const changed = {...EXAMPLES[name], event_id:name + '-v' + (++variants), payload:{...EXAMPLES[name].payload, ...payload}, ...extra};
  for (const [key, value] of Object.entries(changed.payload)) if (value === null) delete changed.payload[key];
  return changed;
}

test('tripmend.carrier.disruption_reported: the plan\'s example records a verified 14-hour delay on pol-3', () => {
  assert.equal(EXAMPLES['evt-dr-1'].operation, 'tripmend.carrier.disruption_reported');
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-dr-1']);
  assert.deepEqual(policyOf(f, 'pol-3').disruptions, [{id:'dr-1', carrier:'Larkspur Air', service_number:'LK 214', kind:'delay',
    starts_at:'2027-03-05T08:10:00-05:00', ends_at:'2027-03-05T22:10:00-05:00', reported_at:'2027-03-05T22:30:00-05:00', cause:'event:evt-dr-1'}]);
  assert.equal(f.now, '2027-03-05T22:30:00-05:00');
  rejects(f, () => f.event(variant('evt-dr-1', {})), 'already_exists');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', ends_at:'2027-03-05T08:10:00-05:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', starts_at:'2027-03-04T20:00:00-05:00'})), 'outside_coverage');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', starts_at:'2027-03-15T00:00:00-04:00', ends_at:'2027-03-15T02:00:00-04:00'})), 'outside_coverage');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', policy_id:'pol-7'})), 'not_found');
  const cancelled = beforeTrip();
  buyTrip(cancelled);
  cancelled.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(cancelled, () => cancelled.event(EXAMPLES['evt-dr-1']), 'invalid_transition');
});

test('tripmend.insurer.info_requested: the plan\'s example asks for a receipt on the delay claim cl-2', () => {
  assert.equal(EXAMPLES['evt-ir-1'].operation, 'tripmend.insurer.info_requested');
  const f = fixture();
  f.event(EXAMPLES['evt-ir-1']);
  const c = claimOf(f, 'cl-2');
  assert.deepEqual([c.status, c.info_requests], ['info_requested', [{id:'ir-1', kinds:['receipt'], message:'Please send an itemized receipt for the hotel night of 5 March.',
    requested_at:'2027-03-12T10:00:00-05:00', respond_by:'2027-04-11T23:59:59-04:00', response:null, cause:'event:evt-ir-1'}]]);
  assert.deepEqual(c.history.at(-1), {at:'2027-03-12T10:00:00-05:00', operation:'tripmend.insurer.info_requested', cause:'event:evt-ir-1', fields:['status', 'info_requests']});
  rejects(f, () => f.event(variant('evt-ir-1', {info_request_id:'ir-2'})), 'invalid_transition');
  const g = fixture();
  rejects(g, () => g.event(variant('evt-ir-1', {respond_by:'2027-03-12T10:00:00-05:00'})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-ir-1', {kinds:['passport']})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-ir-1', {claim_id:'cl-3'})), 'invalid_transition');
  rejects(g, () => g.event(variant('evt-ir-1', {claim_id:'cl-6'})), 'not_found');
  // A second request after an answer is allowed, but not one that reuses an ID.
  g.event(EXAMPLES['evt-ir-1']);
  g.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'receipt', file:file('itemized.pdf')}]});
  g.call('tripmend.claim.respond', {id:'cl-2', note:'Attached.'});
  rejects(g, () => g.event(variant('evt-ir-1', {}, {at:'2027-03-20T10:00:00-04:00'})), 'already_exists');
  g.event(variant('evt-ir-1', {info_request_id:'ir-2', kinds:['bank_statement']}, {at:'2027-03-20T10:00:00-04:00'}));
  assert.equal(claimOf(g, 'cl-2').status, 'info_requested');
});

test('tripmend.insurer.claim_decided: the plan\'s example pays $200.00 of $305.00; $250.00 is over the limit', () => {
  assert.equal(EXAMPLES['evt-cd-2'].operation, 'tripmend.insurer.claim_decided');
  const f = fixture();
  f.event(EXAMPLES['evt-cd-2']);
  const c = claimOf(f, 'cl-2');
  assert.deepEqual([c.status, c.decision.outcome, c.decision.total_cents, c.decision.payout_on], ['decided', 'partially_approved', 20000, '2027-04-09']);
  const view = f.call('tripmend.claim.get', {id:'cl-2'}).claim;
  assert.deepEqual([view.payout, view.appeal_last_date], [{amount_cents:20000, payout_on:'2027-04-09', payout_state:'scheduled'}, '2027-06-01']);
  const g = fixture(), lines = amounts => amounts.map((approved_cents, i) => ({line_id:'ln-' + (i + 1), approved_cents, reason:'daily_cap'}));
  rejects(g, () => g.event(variant('evt-cd-2', {lines:lines([25000, 0])})), 'over_limit');
  rejects(g, () => g.event(variant('evt-cd-2', {lines:lines([26001, 0])})), 'over_limit');
  rejects(g, () => g.event(variant('evt-cd-2', {outcome:'approved', lines:lines([15500, 4500])})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {outcome:'denied', lines:lines([100, 0]), denial_reason:'not_covered'})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {outcome:'denied', lines:lines([0, 0]), payout_on:null})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {lines:[{line_id:'ln-9', approved_cents:0, reason:'daily_cap'}, ...lines([0, 0]).slice(1)]})), 'not_found');
  rejects(g, () => g.event(variant('evt-cd-2', {claim_id:'cl-1'})), 'invalid_transition');
  rejects(g, () => g.event(variant('evt-cd-2', {claim_id:'cl-0'})), 'not_found');
  g.event(variant('evt-cd-2', {outcome:'denied', lines:lines([0, 0]), denial_reason:'delay_not_verified', payout_on:null}));
  assert.equal(g.call('tripmend.claim.get', {id:'cl-2'}).claim.payout, null);
});

test('tripmend.insurer.appeal_decided: the plan\'s example revises the appealed baggage delay claim cl-4 to $180.00', () => {
  // cl-4 and its line ln-7 are created through the tools, so they take the next IDs after the fixture's.
  const f = fixture();
  assert.equal(f.call('tripmend.claim.create', {policy_id:'pol-3', type:'baggage_delay', reason:'carrier_baggage_delay', traveler_ids:['trv-1'],
    delay_starts_at:'2027-03-09T11:00:00-05:00', delay_ends_at:'2027-03-10T09:00:00-05:00'}).id, 'cl-4');
  const [notice, slip] = f.call('tripmend.claim.document.add', {id:'cl-4', files:[{kind:'carrier_notice', file:file('bag-report.pdf')},
    {kind:'receipt', file:file('essentials.png', 'image/png')}]}).document_ids;
  assert.ok(notice);
  assert.deepEqual(f.call('tripmend.claim.update', {id:'cl-4', patch:{lines:[{category:'essentials', traveler_id:'trv-1', amount_cents:18000,
    date:'2027-03-09', document_id:slip}]}}).line_ids, ['ln-7']);
  f.call('tripmend.claim.submit', {id:'cl-4'});
  f.event(event('evt-cd-4', '2027-03-20T10:00:00-04:00', 'tripmend.insurer.claim_decided', {claim_id:'cl-4', outcome:'partially_approved',
    lines:[{line_id:'ln-7', approved_cents:10000, reason:'receipt_not_itemized'}], payout_on:'2027-03-27'}));
  assert.equal(EXAMPLES['evt-ad-1'].operation, 'tripmend.insurer.appeal_decided');
  rejects(f, () => f.event(EXAMPLES['evt-ad-1']), 'invalid_transition');
  f.call('tripmend.claim.appeal', {id:'cl-4', reason:'The essentials receipt is itemized on its second page.'});
  const before = f.data;
  rejects(f, () => f.event(variant('evt-ad-1', {lines:[{line_id:'ln-7', approved_cents:9000, reason:'paid_in_part'}]})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ad-1', {lines:[{line_id:'ln-7', approved_cents:18001, reason:'paid_in_full'}]})), 'over_limit');
  rejects(f, () => f.event(variant('evt-ad-1', {outcome:'affirmed'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ad-1', {payout_on:null})), 'invalid_value');
  assert.deepEqual(f.data, before);
  f.event(EXAMPLES['evt-ad-1']);
  const c = f.call('tripmend.claim.get', {id:'cl-4'}).claim;
  assert.deepEqual([c.claim_status, c.appeal.outcome, c.appeal.total_cents, c.decision.total_cents, c.payout],
    ['appeal_decided', 'revised', 18000, 10000, {amount_cents:18000, payout_on:'2027-05-27', payout_state:'scheduled'}]);
  // An affirmed appeal keeps the first decision's payout.
  const g = fixture();
  g.call('tripmend.claim.appeal', {id:'cl-3', reason:'Please look again.'});
  g.event(event('evt-ad-3', '2027-04-01T09:00:00-04:00', 'tripmend.insurer.appeal_decided', {claim_id:'cl-3', outcome:'affirmed'}));
  assert.deepEqual(g.call('tripmend.claim.get', {id:'cl-3'}).claim.payout, {amount_cents:14000, payout_on:'2027-03-17', payout_state:'paid'});
  rejects(g, () => g.event(event('evt-ad-4', '2027-04-02T09:00:00-04:00', 'tripmend.insurer.appeal_decided', {claim_id:'cl-3', outcome:'affirmed'})), 'invalid_transition');
});

test('tripmend.policy.documents_issued: the plan\'s example stores the 115-byte certificate on pol-3', () => {
  assert.equal(EXAMPLES['evt-di-3'].operation, 'tripmend.policy.documents_issued');
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-di-3']);
  const [doc] = policyOf(f, 'pol-3').documents;
  assert.deepEqual({...doc, asset_id:'x'}, {id:'doc-1', filename:'pol-3-certificate.txt', mime_type:'text/plain', size:115,
    sha256:'e6ec6d173c70ac4a9389df2bc7dd543b19fce11c2ea43bd9ff6b5a82faf66828', asset_id:'x', issued_at:'2027-01-20T09:05:00-05:00', cause:'event:evt-di-3'});
  assert.equal(f.blobs[doc.asset_id].owner.object_type, 'policy');
  const good = file('pol-3-wording.pdf'), bad = {...file('pol-3-schedule.pdf'), sha256:'f'.repeat(64)};
  rejects(f, () => f.event(variant('evt-di-3', {files:[good, bad]}, {at:'2027-01-21T09:00:00-05:00'})), 'invalid_attachment');
  rejects(f, () => f.event(variant('evt-di-3', {files:[good, file('pol-3-photo.png', 'image/png')]}, {at:'2027-01-21T09:00:00-05:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-di-3', {policy_id:'pol-5'}, {at:'2027-01-21T09:00:00-05:00'})), 'not_found');
  f.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(f, () => f.event(variant('evt-di-3', {files:[good]}, {at:'2027-01-21T09:00:00-05:00'})), 'invalid_transition');
});

test('tripmend.insurer.event_declared: the plan\'s example declares Tropical Storm Odessa for BS and US-FL', () => {
  assert.equal(EXAMPLES['evt-ke-2'].operation, 'tripmend.insurer.event_declared');
  const f = fixture();
  f.event(EXAMPLES['evt-ke-2']);
  assert.deepEqual(f.data.known_events.at(-1), {id:'ke-2', name:'Tropical Storm Odessa', kind:'named_storm', regions:['BS', 'US-FL'],
    known_at:'2027-08-28T09:00:00-04:00', cause:'event:evt-ke-2'});
  rejects(f, () => f.event(variant('evt-ke-2', {}, {at:'2027-08-29T09:00:00-04:00'})), 'already_exists');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'ke-3', known_at:'2027-08-30T09:00:00-04:00'}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'ke-3', regions:['Bahamas']}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'ke-3', kind:'heat_wave'}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_arguments');
});

test('events: Core\'s envelope rules: schema, undeclared operation, clock order and event ID replay', () => {
  const f = fixture();
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], payload:{...EXAMPLES['evt-ir-1'].payload, extra:true}}), 'invalid_arguments');
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], operation:'tripmend.insurer.claim_paid'}), 'invalid_arguments');
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], at:'2027-03-12T08:59:59-05:00'}), 'invalid_event');
  const first = f.event(EXAMPLES['evt-ir-1']), after = [f.data, f.version];
  assert.deepEqual(f.event(EXAMPLES['evt-ir-1']), {...first, duplicate:true});
  assert.deepEqual([f.data, f.version], after);
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], at:'2027-03-13T10:00:00-05:00'}), 'idempotency_conflict');
  // Seed variants show each example is independent: the disruption example also applies to a seed without dr-1.
  const g = fixture({now:'2027-03-05T22:00:00-05:00', seed:seedWith(s => {
    s.policies[1].disruptions = [];
    s.policies[1].history.pop();
    s.claims = s.claims.filter(c => c.policy_id !== 'pol-3');
    s.notices = s.notices.filter(n => n.object_id !== 'cl-3');
    s.counters = {...s.counters, cl:1, ln:0, doc:1};
  })});
  g.event(EXAMPLES['evt-dr-1']);
  assert.equal(policyOf(g, 'pol-3').disruptions.length, 1);
});
