'use strict';
// Account, rules, quotes, policies, known events and the outbound queue: each
// tool with a success and its named failures, and the plan's purchase, change
// and free-look traces.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const {fixture, rejects, seedWith, EXAMPLES, beforeTrip, TRIP, buyTrip, file} = require('./support.cjs');
const notices = require('../src/notices.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.resolve(__dirname, '../schemas'));
const strip = ({cause, ...rest}) => rest;

// A cancellation claim on pol-3, submitted on 22 January 2027 with its documents.
function submittedCancellation(f) {
  f.at('2027-01-22T10:00:00-05:00');
  const id = f.call('tripmend.claim.create', {policy_id:'pol-3', type:'cancellation', reason:'layoff', traveler_ids:['trv-1'],
    incident_at:'2027-01-21T12:00:00-05:00'}).id;
  const [confirmation, letter, invoice] = f.call('tripmend.claim.document.add', {id, files:[{kind:'cancellation_confirmation', file:file('cancelled.pdf')},
    {kind:'termination_letter', file:file('letter.pdf')}, {kind:'invoice', file:file('resort-invoice.pdf')}]}).document_ids;
  f.call('tripmend.claim.update', {id, patch:{lines:[{category:'prepaid_cost', traveler_id:'trv-1', amount_cents:240000, date:'2027-01-10', document_id:invoice}]}});
  assert.ok(confirmation && letter);
  return f.call('tripmend.claim.submit', {id});
}

test('tripmend.account.get: the holder, time zone, travelers and masked payment details', () => {
  const f = fixture(), {account, now} = f.call('tripmend.account.get');
  assert.deepEqual([account.account_id, account.holder, account.time_zone, account.state_of_residence],
    ['tripmend-dana', {person_id:'person-dana', name:'Dana Whitfield'}, 'America/New_York', 'NY']);
  assert.deepEqual(account.travelers.map(t => [t.id, t.name, t.relationship]),
    [['trv-1', 'Dana Whitfield', 'self'], ['trv-2', 'Marcus Whitfield', 'spouse'], ['trv-3', 'Ruth Whitfield', 'parent']]);
  assert.match(account.payment_card.masked_number, /^9\*{3} \*{4} \*{4} \d{4}$/);
  assert.equal(now, '2027-03-12T09:00:00-05:00');
  rejects(f, () => f.call('tripmend.account.get', {role:'infra'}), 'invalid_arguments');
});

test('tripmend.rules.get: every plan value, the claim tables and every rule in words', () => {
  const f = fixture(), r = f.call('tripmend.rules.get');
  assert.deepEqual(r.rules, f.data.rules);
  assert.deepEqual(['basic', 'plus', 'premier'].map(p => [r.rules.plans[p].rate_basis_points, r.rules.plans[p].min_premium_cents, r.rules.plans[p].waiver_days]),
    [[400, 2000, null], [600, 3000, 14], [850, 4000, 21]]);
  const text = r.statements.map(s => s.text).join('\n');
  for (const phrase of ['premium rate 6.0%', 'minimum of $30.00', '$200.00 per started 24-hour period, up to $800.00', 'up to 175%',
    'available within 14 days after the first trip deposit', 'within 10 days after purchase', 'at least 48 hours before departure', 'pays 75%',
    'within 90 days after its incident date', 'within 60 days after it', 'America/New_York']) assert.ok(text.includes(phrase), phrase);
  rejects(f, () => f.call('tripmend.rules.get', {plan:'plus'}), 'invalid_arguments');
});

test('tripmend.quote.price: the plan\'s purchase trace prices $403.20, and the named failures', () => {
  const f = beforeTrip(), q = f.call('tripmend.quote.price', TRIP);
  assert.deepEqual([q.base_premium_cents, q.addon_premium_cents, q.total_cents, q.waiver, q.addon],
    [28800, 11520, 40320, {available:true, last_date:'2027-01-24'}, {available:true, last_date:'2027-01-24', included:true}]);
  rejects(f, () => f.call('tripmend.quote.price', {...TRIP, departure_date:'2027-01-20', return_date:'2027-01-24'}), 'too_late_to_buy');
  rejects(f, () => f.call('tripmend.quote.price', {...TRIP, travelers:[{traveler_id:'trv-7', insured_cents:1000}]}), 'traveler_unknown');
  rejects(f, () => f.call('tripmend.quote.price', {...TRIP, return_date:'2027-06-03'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.quote.price', {...TRIP, travelers:[{traveler_id:'trv-1', insured_cents:2500001}]}), 'invalid_value');
  rejects(f, () => f.call('tripmend.quote.price', {...TRIP, plan:'gold'}), 'invalid_arguments');
});

test('tripmend.policy.purchase: the plan\'s trace: 40320 buys an active policy with the waiver and the add-on; 40000 stores nothing', () => {
  const f = beforeTrip();
  assert.throws(() => buyTrip(f, {confirm_premium_cents:40000}), e => e.code === 'premium_mismatch' && /40320/.test(e.message));
  rejects(f, () => buyTrip(f, {confirm_premium_cents:40000}), 'premium_mismatch');
  const r = buyTrip(f);
  assert.deepEqual([r.id, r.policy_status, r.waiver, r.addon, r.layer_ids, r.premium_cents], ['pol-3', 'active', true, true, ['lay-2', 'lay-3'], 40320]);
  const p = f.call('tripmend.policy.get', {id:'pol-3'}).policy;
  assert.deepEqual([p.phase, p.free_look_last_date, p.free_look_open, p.premium_paid_cents, p.waiver, p.addon],
    ['before_departure', '2027-01-30', true, 40320, true, true]);
  // The tool path stores the same policy as the fixture, apart from causes and later changes.
  const stored = f.data.policies.find(x => x.id === 'pol-3'), authored = require('../fixtures/minimal.json').policies.find(x => x.id === 'pol-3');
  assert.deepEqual(stored.layers.map(strip), authored.layers.slice(0, 2).map(strip));
  assert.deepEqual(strip(stored.charges[0]), strip(authored.charges[0]));
});

test('tripmend.policy.purchase: the add-on outside its window, and the quote failures', () => {
  const f = beforeTrip('2027-01-25T09:00:00-05:00');
  rejects(f, () => buyTrip(f), 'addon_not_available');
  rejects(f, () => buyTrip(f, {plan:'basic', confirm_premium_cents:19200}), 'addon_not_available');
  rejects(f, () => buyTrip(f, {departure_date:'2027-01-25', return_date:'2027-01-28'}), 'too_late_to_buy');
  rejects(f, () => buyTrip(f, {travelers:[{traveler_id:'trv-4', insured_cents:240000}]}), 'traveler_unknown');
  const r = buyTrip(f, {addon:false, confirm_premium_cents:28800});
  assert.deepEqual([r.waiver, r.addon, r.premium_cents], [false, false, 28800]);
});

test('tripmend.policies.list and tripmend.policy.get: phase, free-look end, layers, premium history, disruptions and documents', () => {
  const f = fixture();
  assert.deepEqual(f.call('tripmend.policies.list').policies.map(p => [p.id, p.plan_name, p.phase, p.policy_status, p.free_look_open]),
    [['pol-1', 'Basic', 'ended', 'active', false], ['pol-3', 'Plus', 'on_trip', 'active', false]]);
  const p = f.call('tripmend.policy.get', {id:'pol-3'}).policy;
  assert.deepEqual(p.layers.map(l => [l.id, l.traveler_id, l.amount_cents, l.base_premium_cents + l.addon_premium_cents, l.waiver, l.addon]),
    [['lay-2', 'trv-1', 240000, 20160, true, true], ['lay-3', 'trv-2', 240000, 20160, true, true], ['lay-4', 'trv-1', 90000, 5400, false, false]]);
  assert.deepEqual([p.trip_days, p.insured_cents, p.premium_paid_cents, p.charges.length], [10, 570000, 45720, 2]);
  assert.deepEqual(p.disruptions.map(d => [d.id, d.kind, d.carrier]), [['dr-1', 'delay', 'Larkspur Air']]);
  assert.deepEqual(p.documents, [{id:'doc-1', filename:'pol-3-certificate.txt', mime_type:'text/plain', size:115,
    sha256:'e6ec6d173c70ac4a9389df2bc7dd543b19fce11c2ea43bd9ff6b5a82faf66828', issued_at:'2027-01-20T09:05:00-05:00', available:false}]);
  rejects(f, () => f.call('tripmend.policy.get', {id:'pol-2'}), 'not_found');
  rejects(f, () => f.call('tripmend.policies.list', {id:'pol-1'}), 'invalid_arguments');
});

test('tripmend.policy.update: the plan\'s trace: a $900.00 cost paid on 2 February and insured on 20 February costs $54.00; on 6 March the trip has started', () => {
  const f = beforeTrip();
  buyTrip(f);
  f.at('2027-02-20T10:00:00-05:00');
  const add = {id:'pol-3', kind:'add_cost', traveler_id:'trv-1', amount_cents:90000, deposit_date:'2027-02-02', confirm_premium_cents:5400};
  rejects(f, () => f.call('tripmend.policy.update', {...add, confirm_premium_cents:7560}), 'premium_mismatch');
  const r = f.call('tripmend.policy.update', add);
  assert.deepEqual([r.kind, r.layer_id, r.premium_cents], ['add_cost', 'lay-4', 5400]);
  const layer = f.call('tripmend.policy.get', {id:'pol-3'}).policy.layers.at(-1);
  assert.deepEqual([layer.waiver, layer.addon, layer.deposit_date], [false, false, '2027-02-02']);
  assert.deepEqual(strip(f.data.policies[1].layers[2]), strip(require('../fixtures/minimal.json').policies[1].layers[2]));
  assert.deepEqual(f.data.policies[1].history.at(-1).fields, ['layers', 'charges']);
  f.at('2027-03-06T09:00:00-05:00');
  rejects(f, () => f.call('tripmend.policy.update', {...add, deposit_date:'2027-03-01'}), 'trip_started');
});

test('tripmend.policy.update: new dates, a layer inside its window, and the named failures', () => {
  const f = beforeTrip();
  buyTrip(f);
  const dates = {id:'pol-3', kind:'dates', departure_date:'2027-03-06', return_date:'2027-03-15'};
  assert.deepEqual(f.call('tripmend.policy.update', dates).layer_id, null);
  assert.deepEqual(f.call('tripmend.policy.get', {id:'pol-3'}).policy.departure_date, '2027-03-06');
  rejects(f, () => f.call('tripmend.policy.update', dates), 'invalid_value');
  rejects(f, () => f.call('tripmend.policy.update', {...dates, departure_date:'2027-01-20'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.policy.update', {...dates, return_date:'2027-06-04'}), 'invalid_value');
  // Paid on 15 January and insured on 20 January: inside the window, so the layer has the waiver and the add-on.
  const add = {id:'pol-3', kind:'add_cost', traveler_id:'trv-2', amount_cents:50000, deposit_date:'2027-01-15', confirm_premium_cents:4200};
  const layer = f.call('tripmend.policy.update', add);
  assert.deepEqual(f.call('tripmend.policy.get', {id:'pol-3'}).policy.layers.find(l => l.id === layer.layer_id).addon, true);
  rejects(f, () => f.call('tripmend.policy.update', {...add, deposit_date:'2027-01-21'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.policy.update', {...add, traveler_id:'trv-3'}), 'traveler_unknown');
  rejects(f, () => f.call('tripmend.policy.update', {...add, amount_cents:2210001}), 'invalid_value');
  rejects(f, () => f.call('tripmend.policy.update', {id:'pol-3', kind:'add_cost', traveler_id:'trv-2'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.policy.update', {...add, id:'pol-8'}), 'not_found');
  submittedCancellation(f);
  rejects(f, () => f.call('tripmend.policy.update', {...add, deposit_date:'2027-01-21'}), 'claim_exists');
  const g = beforeTrip();
  buyTrip(g);
  g.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(g, () => g.call('tripmend.policy.update', dates), 'policy_cancelled');
});

test('tripmend.policy.cancel: the plan\'s trace: on 30 January all $403.20 is refunded; on 31 January the free look has ended', () => {
  const f = beforeTrip();
  buyTrip(f);
  f.at('2027-01-30T23:59:59-05:00');
  const r = f.call('tripmend.policy.cancel', {id:'pol-3'});
  assert.deepEqual([r.policy_status, r.refunded_cents, r.cancelled_at], ['cancelled_free_look', 40320, '2027-01-30T23:59:59-05:00']);
  const p = f.call('tripmend.policy.get', {id:'pol-3'}).policy;
  assert.deepEqual([p.policy_status, p.premium_paid_cents, p.charges.map(c => c.kind)], ['cancelled_free_look', 0, ['premium', 'refund']]);
  rejects(f, () => f.call('tripmend.policy.cancel', {id:'pol-3'}), 'policy_cancelled');
  const late = beforeTrip();
  buyTrip(late);
  late.at('2027-01-31T00:00:00-05:00');
  rejects(late, () => late.call('tripmend.policy.cancel', {id:'pol-3'}), 'free_look_ended');
  const claimed = beforeTrip();
  buyTrip(claimed);
  submittedCancellation(claimed);
  rejects(claimed, () => claimed.call('tripmend.policy.cancel', {id:'pol-3'}), 'claim_exists');
  const travelling = fixture();
  rejects(travelling, () => travelling.call('tripmend.policy.cancel', {id:'pol-3'}), 'trip_started');
  rejects(travelling, () => travelling.call('tripmend.policy.cancel', {id:'pol-4'}), 'not_found');
});

test('tripmend.policy.document.get: the bytes of an issued document; metadata-only documents are unavailable', () => {
  const f = fixture();
  rejects(f, () => f.call('tripmend.policy.document.get', {id:'pol-3', document_id:'doc-1'}), 'document_unavailable');
  rejects(f, () => f.call('tripmend.policy.document.get', {id:'pol-1', document_id:'doc-1'}), 'not_found');
  rejects(f, () => f.call('tripmend.policy.document.get', {id:'pol-3', document_id:'doc-99'}), 'not_found');
  const g = beforeTrip();
  buyTrip(g);
  g.event(EXAMPLES['evt-di-3']);
  const r = g.call('tripmend.policy.document.get', {id:'pol-3', document_id:'doc-1'});
  assert.deepEqual([r.document.size, r.document.available, r.file.sha256], [115, true, 'e6ec6d173c70ac4a9389df2bc7dd543b19fce11c2ea43bd9ff6b5a82faf66828']);
  assert.match(Buffer.from(r.file.base64, 'base64').toString(), /^Tripmend certificate of coverage\. Policy pol-3/);
});

test('tripmend.known_events.list: declared events with kind, regions and the time they became known', () => {
  const f = fixture();
  assert.deepEqual(f.call('tripmend.known_events.list').known_events,
    [{id:'ke-1', name:'Harbor workers strike', kind:'labor_strike', regions:['CA-QC'], known_at:'2026-11-20T07:00:00-05:00'}]);
  f.event(EXAMPLES['evt-ke-2']);
  assert.deepEqual(f.call('tripmend.known_events.list').known_events.map(e => e.id), ['ke-1', 'ke-2']);
  rejects(f, () => f.call('tripmend.known_events.list', {kind:'named_storm'}), 'invalid_arguments');
});

test('tripmend.outbound: stored notices leave as stable CloudEvents in Mail\'s wire shape', () => {
  const f = fixture();
  assert.deepEqual(f.call('tripmend.outbound').notices, []);
  rejects(f, () => f.call('tripmend.outbound', {after:'tripmend-00000000'}), 'not_found');
  // The plan's notice example, stored as a record.
  const notice = {type:'info_requested', at:'2027-03-12T10:00:00-05:00', object_type:'claim', object_id:'cl-2', seq:1,
    title:'More information is needed for your claim CL-2', text:'We need one more document before we can review your trip delay claim. ' +
      'Please sign in to Tripmend to see the request, and respond by April 11, 2027.'};
  notice.id = notices.noticeId(notice);
  const g = fixture({now:'2027-03-12T10:00:00-05:00', seed:seedWith(s => { s.notices.push(notice); })});
  const [cloud] = g.call('tripmend.outbound').notices;
  assert.ok(wireValid(cloud), 'Mail wire schema');
  assert.match(cloud.id, /^tripmend-[0-9a-f]{8}$/);
  assert.deepEqual({...cloud, id:'tripmend-4f1c2a9e'}, {specversion:'1.0', id:'tripmend-4f1c2a9e', source:'urn:pale:app:tripmend:account:tripmend-dana',
    type:'org.pale.mail.notification.v1', time:'2027-03-12T10:00:00-05:00', datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-dana'}, source_object:{app_id:'tripmend', account_id:'tripmend-dana',
      object_type:'claim', object_id:'cl-2'}, content:{title:notice.title, body:{format:'text/plain', text:notice.text}, asset_ids:[]}, extensions:[]}});
  assert.deepEqual(g.call('tripmend.outbound', {after:cloud.id}).notices, []);
  assert.deepEqual(g.call('tripmend.outbound').notices, [cloud], 'repeated reads are identical');
});
