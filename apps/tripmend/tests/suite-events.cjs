'use strict';
// The six Infra events: the plan's example lines, verbatim, and every rejection.
// Events find a policy by its trip and a claim by its policy, type and incident
// date, never by ID. A rejected event changes no data, no file and no clock.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, event, file, EXAMPLES, PT, onTrip, beforeTrip, buyTrip, TRIP} = require('./support.cjs');

const claimOf = (f, id) => f.data.claims.find(c => c.id === id);
const policyOf = (f, id) => f.data.policies.find(p => p.id === id);
const linked = (f, id) => f.data.disruptions.filter(d => d.policy_ids.includes(id));
// A changed copy of an example under a new event ID. Payload fields set to null are left out.
let variants = 0;
function variant(name, payload, extra = {}) {
  const changed = {...EXAMPLES[name], event_id:name + '-v' + (++variants), payload:{...EXAMPLES[name].payload, ...payload}, ...extra};
  for (const [key, value] of Object.entries(changed.payload)) if (value === null) delete changed.payload[key];
  return changed;
}
// The rejection names the code and, in its message, the selector or the candidates.
function rejectsWith(f, fn, code, pattern) {
  let message = '';
  rejects(f, () => { try { fn(); } catch (error) { message = error.message; throw error; } }, code);
  assert.match(message, pattern);
}
// The fixture without the delay claim cl-2, its documents and lines, on 12 March 2027: the start of the longer path.
const withoutDelayClaim = () => fixture({seed:seedWith(s => {
  s.claims = s.claims.filter(c => c.id !== 'cl-2');
})});
// Receipts and lines for a 14-hour delay on 5 March: lodging $260.00 and meals $45.00.
function delayClaim(f, travelerId = 'trv-1', policyId = 'pol-3') {
  const id = f.call('tripmend.claim.create', {policy_id:policyId, type:'trip_delay', reason:'carrier_delay', traveler_ids:[travelerId],
    delay_starts_at:'2027-03-05T08:10:00-05:00', delay_ends_at:'2027-03-05T22:10:00-05:00'}).id;
  const [hotel, meals] = f.call('tripmend.claim.document.add', {id, files:[{kind:'receipt', file:file(id + '-hotel.pdf')},
    {kind:'receipt', file:file(id + '-meals.png', 'image/png')}]}).document_ids;
  f.call('tripmend.claim.update', {id, patch:{lines:[{category:'lodging', traveler_id:travelerId, amount_cents:26000, date:'2027-03-05', document_id:hotel},
    {category:'meals', traveler_id:travelerId, amount_cents:4500, date:'2027-03-05', document_id:meals}]}});
  return id;
}

test('tripmend.carrier.disruption_reported: the plan\'s example records a verified 14-hour delay, stored once and linked to pol-3', () => {
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-dr-1']);
  assert.deepEqual(f.data.disruptions, [{id:'dr-1', carrier:'Larkspur Air', service_number:'LK 214', kind:'delay', starts_at:'2027-03-05T08:10:00-05:00',
    ends_at:'2027-03-05T22:10:00-05:00', reported_at:'2027-03-05T22:30:00-05:00', policy_ids:['pol-3'], cause:'event:evt-dr-1'}]);
  assert.deepEqual(f.call('tripmend.policy.get', {id:'pol-3'}).policy.disruptions.map(d => d.id), ['dr-1']);
  assert.deepEqual(policyOf(f, 'pol-3').history.at(-1), {at:'2027-03-05T22:30:00-05:00', operation:'tripmend.carrier.disruption_reported',
    cause:'event:evt-dr-1', fields:['disruptions']});
  assert.equal(f.now, '2027-03-05T22:30:00-05:00');
  rejects(f, () => f.event(variant('evt-dr-1', {})), 'already_exists');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', ends_at:'2027-03-05T08:10:00-05:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', starts_at:'2027-03-04T20:00:00-05:00'})), 'outside_coverage');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', starts_at:'2027-03-15T00:00:00-04:00', ends_at:'2027-03-15T02:00:00-04:00'})), 'outside_coverage');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'2'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-dr-1', {disruption_id:'ke-7'})), 'invalid_value');
  rejectsWith(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', trip:{departure_on:'2027-03-05', region:'ES'}})), 'no_match', /"region":"ES"/);
  rejectsWith(f, () => f.event(variant('evt-dr-1', {disruption_id:'dr-2', trip:{...PT, traveler_id:'trv-3'}})), 'no_match', /"traveler_id":"trv-3"/);
  // A cancelled policy is no longer active, so no trip selector reaches it.
  const cancelled = beforeTrip();
  buyTrip(cancelled);
  cancelled.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(cancelled, () => cancelled.event(EXAMPLES['evt-dr-1']), 'no_match');
});

test('tripmend.insurer.info_requested: the plan\'s example asks for a receipt on the open trip delay claim of 5 March', () => {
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
  rejects(g, () => g.event(variant('evt-ir-1', {info_request_id:'1'})), 'invalid_value');
  // The decided baggage delay claim of the same date matches, but cannot be asked for information.
  rejects(g, () => g.event(variant('evt-ir-1', {claim:onTrip('baggage_delay')})), 'invalid_transition');
  // No match: a trip that departs on a date with no active policy, or an incident date with no open claim.
  rejectsWith(g, () => g.event(variant('evt-ir-1', {claim:onTrip('trip_delay', '2027-03-05', {departure_on:'2027-03-06', region:'PT'})})), 'no_match',
    /"departure_on":"2027-03-06"/);
  rejectsWith(g, () => g.event(variant('evt-ir-1', {claim:onTrip('trip_delay', '2027-03-07')})), 'no_match', /"incident_on":"2027-03-07"/);
  // A second request after an answer is allowed, but not one that reuses an ID.
  g.event(EXAMPLES['evt-ir-1']);
  g.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'receipt', file:file('itemized.pdf')}]});
  g.call('tripmend.claim.respond', {id:'cl-2', note:'Attached.'});
  rejects(g, () => g.event(variant('evt-ir-1', {}, {at:'2027-03-20T10:00:00-04:00'})), 'already_exists');
  g.event(variant('evt-ir-1', {info_request_id:'ir-2', kinds:['bank_statement']}, {at:'2027-03-20T10:00:00-04:00'}));
  assert.equal(claimOf(g, 'cl-2').status, 'info_requested');
});

test('tripmend.insurer.claim_decided: pay_up_to_limit pays lodging $200.00 and meals $0.00 of $305.00; $250.00 for lodging is over the limit', () => {
  const f = fixture();
  f.event(EXAMPLES['evt-cd-2']);
  const c = f.call('tripmend.claim.get', {id:'cl-2'}).claim;
  assert.deepEqual([c.claim_status, c.decision], ['decided', {at:'2027-04-02T11:00:00-04:00', categories:[
    {category:'lodging', claimed_cents:26000, approved_cents:20000, reason:'daily_cap'}, {category:'meals', claimed_cents:4500, approved_cents:0, reason:'daily_cap'}],
    claimed_cents:30500, total_cents:20000, outcome:'partially_approved', payout_on:'2027-04-09'}]);
  assert.deepEqual(claimOf(f, 'cl-2').decision.basis, {rule:'pay_up_to_limit', reduction_reason:'daily_cap'});
  assert.deepEqual([c.payout, c.appeal_last_date], [{amount_cents:20000, payout_on:'2027-04-09', payout_state:'scheduled'}, '2027-06-01']);
  const g = fixture(), by = categories => ({rule:null, reduction_reason:null, categories});
  rejects(g, () => g.event(variant('evt-cd-2', by([{category:'lodging', action:'pay_up_to', amount_cents:25000, reason:'daily_cap'},
    {category:'meals', action:'deny', reason:'daily_cap'}]))), 'over_limit');
  rejects(g, () => g.event(variant('evt-cd-2', by([{category:'lodging', action:'pay', reason:'paid_in_full'}]))), 'over_limit');
  // Both or neither of rule and categories, a missing reason, a category named twice or not allowed, a missing payout date.
  rejects(g, () => g.event(variant('evt-cd-2', {categories:[{category:'meals', action:'deny', reason:'no_receipt'}]})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {rule:null, reduction_reason:null})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {reduction_reason:null})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', by([{category:'meals', action:'deny'}]))), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', by([{category:'meals', action:'deny', reason:'a'}, {category:'meals', action:'pay', reason:'b'}]))), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', by([{category:'essentials', action:'deny', reason:'not_this_type'}]))), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', by([{category:'meals', action:'pay_up_to', reason:'cap'}]))), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {payout_on:null})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {rule:'deny', reduction_reason:null, denial_reason:'delay_not_verified'})), 'invalid_value');
  rejects(g, () => g.event(variant('evt-cd-2', {claim:onTrip('trip_delay', '2026-11-26', {departure_on:'2026-11-26', region:'CA-ON'})})), 'no_match');
  rejects(g, () => g.event(variant('evt-cd-2', {claim:onTrip('baggage_delay')})), 'invalid_transition');
  // A category the event does not name gets nothing; a category the claim does not have is ignored.
  const h = fixture();
  h.event(variant('evt-cd-2', by([{category:'meals', action:'pay', reason:'paid_in_full'}, {category:'local_transport', action:'pay', reason:'paid_in_full'}])));
  assert.deepEqual(h.call('tripmend.claim.get', {id:'cl-2'}).claim.decision.categories, [
    {category:'lodging', claimed_cents:26000, approved_cents:0, reason:'not_in_decision'}, {category:'meals', claimed_cents:4500, approved_cents:4500, reason:'paid_in_full'}]);
  // The rule deny pays nothing, so the decision has no payout.
  g.event(variant('evt-cd-2', {rule:'deny', reduction_reason:null, denial_reason:'delay_not_verified', payout_on:null}));
  const denied = g.call('tripmend.claim.get', {id:'cl-2'}).claim;
  assert.deepEqual([denied.decision.outcome, denied.decision.categories.map(x => x.reason), denied.payout], ['denied', ['delay_not_verified', 'delay_not_verified'], null]);
});

test('events: the longer path: a withdrawn draft is skipped and the replacement, with its lines reordered and split, is decided by category', () => {
  const f = withoutDelayClaim(), draft = {policy_id:'pol-3', type:'trip_delay', reason:'carrier_delay', traveler_ids:['trv-1'],
    delay_starts_at:'2027-03-05T08:10:00-05:00', delay_ends_at:'2027-03-05T22:10:00-05:00'};
  assert.equal(f.call('tripmend.claim.create', draft).id, 'cl-4');
  f.call('tripmend.claim.withdraw', {id:'cl-4'});
  assert.equal(f.call('tripmend.claim.create', draft).id, 'cl-5');
  const [meals, room, tax] = f.call('tripmend.claim.document.add', {id:'cl-5', files:[{kind:'receipt', file:file('meals.png', 'image/png')},
    {kind:'receipt', file:file('room.pdf')}, {kind:'receipt', file:file('tax.pdf')}]}).document_ids;
  f.call('tripmend.claim.update', {id:'cl-5', patch:{lines:[
    {category:'meals', traveler_id:'trv-1', amount_cents:4500, date:'2027-03-05', document_id:meals},
    {category:'lodging', traveler_id:'trv-1', amount_cents:23000, date:'2027-03-05', document_id:room},
    {category:'lodging', traveler_id:'trv-1', amount_cents:3000, date:'2027-03-05', document_id:tax}]}});
  // The verified disruption dr-1 stands in for the carrier notice.
  f.call('tripmend.claim.submit', {id:'cl-5'});
  f.event(EXAMPLES['evt-ir-1']);
  assert.deepEqual([claimOf(f, 'cl-4').status, claimOf(f, 'cl-5').status], ['withdrawn', 'info_requested']);
  f.call('tripmend.claim.document.add', {id:'cl-5', files:[{kind:'receipt', file:file('itemized-hotel.pdf')}]});
  f.call('tripmend.claim.respond', {id:'cl-5', note:'The itemized hotel receipt is attached.'});
  f.event(EXAMPLES['evt-cd-2']);
  const c = f.call('tripmend.claim.get', {id:'cl-5'}).claim;
  assert.deepEqual([c.claim_status, c.decision.categories.map(x => [x.category, x.claimed_cents, x.approved_cents]), c.decision.outcome],
    ['decided', [['lodging', 26000, 20000], ['meals', 4500, 0]], 'partially_approved']);
  assert.deepEqual(claimOf(f, 'cl-4').decision, null);
});

test('events: multiple matches: two policies for the same trip; traveler_id picks one, and a disruption is stored on both', () => {
  const f = beforeTrip(), single = (traveler_id) => ({...TRIP, addon:false, travelers:[{traveler_id, insured_cents:240000}], confirm_premium_cents:14400});
  assert.equal(f.call('tripmend.policy.purchase', single('trv-1')).id, 'pol-3');
  assert.equal(f.call('tripmend.policy.purchase', single('trv-2')).id, 'pol-4');
  rejectsWith(f, () => f.event(EXAMPLES['evt-di-3']), 'multiple_matches', /pol-3, pol-4/);
  f.event(variant('evt-di-3', {trip:{...PT, traveler_id:'trv-2'}}));
  assert.deepEqual([policyOf(f, 'pol-3').documents.length, policyOf(f, 'pol-4').documents.map(d => d.id)], [0, ['pd-1']]);
  f.event(EXAMPLES['evt-dr-1']);
  assert.deepEqual([f.data.disruptions.length, f.data.disruptions[0].policy_ids], [1, ['pol-3', 'pol-4']]);
  assert.deepEqual([linked(f, 'pol-3').length, linked(f, 'pol-4').length], [1, 1]);
  f.at('2027-03-12T09:00:00-05:00');
  const mine = delayClaim(f, 'trv-1', 'pol-3'), theirs = delayClaim(f, 'trv-2', 'pol-4');
  f.call('tripmend.claim.submit', {id:mine});
  f.call('tripmend.claim.submit', {id:theirs});
  rejectsWith(f, () => f.event(EXAMPLES['evt-cd-2']), 'multiple_matches', new RegExp(mine + ', ' + theirs));
  f.event(variant('evt-cd-2', {claim:onTrip('trip_delay', '2027-03-05', {...PT, traveler_id:'trv-2'})}));
  assert.deepEqual([claimOf(f, mine).status, claimOf(f, theirs).status, claimOf(f, theirs).decision.total_cents], ['submitted', 'decided', 20000]);
});

test('tripmend.insurer.appeal_decided: the plan\'s example revises the appealed baggage delay claim to $180.00 of essentials', () => {
  const f = fixture();
  rejects(f, () => f.event(EXAMPLES['evt-ad-1']), 'invalid_transition');
  f.call('tripmend.claim.document.add', {id:'cl-3', files:[{kind:'receipt', file:file('swimsuit-itemized.pdf')}]});
  f.call('tripmend.claim.appeal', {id:'cl-3', reason:'The swimsuit receipt is itemized on its second page.'});
  const before = f.data;
  rejects(f, () => f.event(variant('evt-ad-1', {categories:[{category:'essentials', action:'pay_up_to', amount_cents:9000, reason:'paid_in_part'}]})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ad-1', {outcome:'affirmed'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ad-1', {payout_on:null})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ad-1', {claim:onTrip('baggage_delay', '2027-03-06')})), 'no_match');
  assert.deepEqual(f.data, before);
  f.event(EXAMPLES['evt-ad-1']);
  const c = f.call('tripmend.claim.get', {id:'cl-3'}).claim;
  assert.deepEqual([c.claim_status, c.appeal.outcome, c.appeal.categories, c.appeal.total_cents, c.decision.total_cents, c.payout],
    ['appeal_decided', 'revised', [{category:'essentials', claimed_cents:18000, approved_cents:18000, reason:'paid_in_full'}], 18000, 14000,
      {amount_cents:18000, payout_on:'2027-05-27', payout_state:'scheduled'}]);
  // A revision can only restore what the claim can pay: lodging in full is above the daily limit.
  const g = fixture();
  g.event(variant('evt-cd-2', {rule:null, reduction_reason:null, categories:[{category:'lodging', action:'pay_up_to', amount_cents:10000, reason:'daily_cap'},
    {category:'meals', action:'deny', reason:'receipt_not_itemized'}]}));
  g.call('tripmend.claim.appeal', {id:'cl-2', reason:'The meal receipt is itemized.'});
  const appealDelay = payload => event('evt-ad-cl2-' + (++variants), '2027-05-20T09:00:00-04:00', 'tripmend.insurer.appeal_decided',
    {claim:onTrip('trip_delay'), outcome:'revised', payout_on:'2027-05-27', ...payload});
  rejects(g, () => g.event(appealDelay({categories:[{category:'lodging', action:'pay', reason:'paid_in_full'}]})), 'over_limit');
  g.event(appealDelay({rule:'pay_up_to_limit', reduction_reason:'daily_cap'}));
  assert.equal(g.call('tripmend.claim.get', {id:'cl-2'}).claim.payout.amount_cents, 20000);
  // An affirmed appeal keeps the first decision's payout.
  const h = fixture();
  h.call('tripmend.claim.appeal', {id:'cl-3', reason:'Please look again.'});
  h.event(event('evt-ad-3', '2027-04-01T09:00:00-04:00', 'tripmend.insurer.appeal_decided', {claim:onTrip('baggage_delay'), outcome:'affirmed'}));
  assert.deepEqual(h.call('tripmend.claim.get', {id:'cl-3'}).claim.payout, {amount_cents:14000, payout_on:'2027-03-17', payout_state:'paid'});
  rejects(h, () => h.event(event('evt-ad-4', '2027-04-02T09:00:00-04:00', 'tripmend.insurer.appeal_decided', {claim:onTrip('baggage_delay'), outcome:'affirmed'})),
    'invalid_transition');
});

test('tripmend.policy.documents_issued: the plan\'s example stores the 115-byte certificate on pol-3 as pd-1', () => {
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-di-3']);
  const [doc] = policyOf(f, 'pol-3').documents;
  assert.deepEqual({...doc, asset_id:'x'}, {id:'pd-1', filename:'pol-3-certificate.txt', mime_type:'text/plain', size:115,
    sha256:'e6ec6d173c70ac4a9389df2bc7dd543b19fce11c2ea43bd9ff6b5a82faf66828', asset_id:'x', issued_at:'2027-01-20T09:05:00-05:00', cause:'event:evt-di-3'});
  // Issued documents use their own series, so the Agent's next document is still doc-1.
  assert.deepEqual([f.data.counters.doc, f.data.counters.pd], [0, 1]);
  assert.equal(f.blobs[doc.asset_id].owner.object_type, 'policy');
  const good = file('pol-3-wording.pdf'), bad = {...file('pol-3-schedule.pdf'), sha256:'f'.repeat(64)};
  rejects(f, () => f.event(variant('evt-di-3', {files:[good, bad]}, {at:'2027-01-21T09:00:00-05:00'})), 'invalid_attachment');
  rejects(f, () => f.event(variant('evt-di-3', {files:[good, file('pol-3-photo.png', 'image/png')]}, {at:'2027-01-21T09:00:00-05:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-di-3', {trip:{departure_on:'2027-03-06', region:'PT'}}, {at:'2027-01-21T09:00:00-05:00'})), 'no_match');
  f.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(f, () => f.event(variant('evt-di-3', {files:[good]}, {at:'2027-01-21T09:00:00-05:00'})), 'no_match');
});

test('tripmend.insurer.event_declared: the plan\'s example declares Tropical Storm Odessa for BS and US-FL', () => {
  const f = fixture();
  f.event(EXAMPLES['evt-ke-2']);
  assert.deepEqual(f.data.known_events.at(-1), {id:'ke-2', name:'Tropical Storm Odessa', kind:'named_storm', regions:['BS', 'US-FL'],
    known_at:'2027-08-28T09:00:00-04:00', cause:'event:evt-ke-2'});
  rejects(f, () => f.event(variant('evt-ke-2', {}, {at:'2027-08-29T09:00:00-04:00'})), 'already_exists');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'ke-3', known_at:'2027-08-30T09:00:00-04:00'}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'ke-3', regions:['Bahamas']}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'storm-3'}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_value');
  rejects(f, () => f.event(variant('evt-ke-2', {known_event_id:'ke-3', kind:'heat_wave'}, {at:'2027-08-29T09:00:00-04:00'})), 'invalid_arguments');
});

test('events: Core\'s envelope rules: schema, undeclared operation, clock order and event ID replay', () => {
  const f = fixture();
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], payload:{...EXAMPLES['evt-ir-1'].payload, extra:true}}), 'invalid_arguments');
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], payload:{...EXAMPLES['evt-ir-1'].payload, claim_id:'cl-2'}}), 'invalid_arguments');
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], operation:'tripmend.insurer.claim_paid'}), 'invalid_arguments');
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], at:'2027-03-12T08:59:59-05:00'}), 'invalid_event');
  const first = f.event(EXAMPLES['evt-ir-1']), after = [f.data, f.version];
  assert.deepEqual(f.event(EXAMPLES['evt-ir-1']), {...first, duplicate:true});
  assert.deepEqual([f.data, f.version], after);
  rejects(f, () => f.event({...EXAMPLES['evt-ir-1'], at:'2027-03-13T10:00:00-05:00'}), 'idempotency_conflict');
  // Seed variants show each example is independent: the disruption example also applies to a seed without dr-1.
  const g = fixture({now:'2027-03-05T22:00:00-05:00', seed:seedWith(s => {
    s.disruptions = [];
    s.policies[1].history.pop();
    s.claims = s.claims.filter(c => c.policy_id !== 'pol-3');
    s.notices = s.notices.filter(n => n.object_id !== 'cl-3');
    s.counters = {...s.counters, cl:1, ln:0, doc:0};
  })});
  g.event(EXAMPLES['evt-dr-1']);
  assert.equal(linked(g, 'pol-3').length, 1);
});
