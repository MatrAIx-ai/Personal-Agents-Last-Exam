'use strict';
// The eight notice types: which tool or event records each one, their texts,
// the outbound queue that a host reads, and examples/notices.json.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('./schema-validator.cjs');
const notices = require('../src/notices.cjs');
const {fixture, rejects, event, file, EXAMPLES, beforeTrip, buyTrip} = require('./support.cjs');
const wireValid = compile(require('../schemas/router-message.schema.json'), path.resolve(__dirname, '../schemas'));
const EXAMPLE_FILE = path.join(__dirname, '../examples/notices.json');
const added = (f, run) => { const before = f.data.notices.length; run(); return f.data.notices.slice(before); };

test('tripmend.outbound: the fixture\'s notices as stable CloudEvents in Mail\'s wire shape, all or after an ID', () => {
  const f = fixture(), list = f.call('tripmend.outbound').notices;
  assert.deepEqual(list.map(n => [n.data.source_object.object_id, n.time]), [['pol-1', '2026-10-15T19:30:00-04:00'],
    ['pol-1', '2026-11-20T07:00:00-05:00'], ['pol-3', '2027-01-20T09:00:00-05:00'], ['pol-3', '2027-01-20T09:05:00-05:00'],
    ['pol-3', '2027-02-20T10:00:00-05:00'], ['cl-3', '2027-03-10T15:00:00-05:00']]);
  assert.ok(list.every(n => wireValid(n) && /^tripmend-[0-9a-f]{8}$/.test(n.id)));
  assert.deepEqual(f.call('tripmend.outbound', {after:list[3].id}).notices, list.slice(4));
  assert.deepEqual(f.call('tripmend.outbound', {after:list.at(-1).id}).notices, []);
  assert.deepEqual(f.call('tripmend.outbound').notices, list, 'repeated reads are identical');
  rejects(f, () => f.call('tripmend.outbound', {after:'tripmend-00000000'}), 'not_found');
});

test('notices: the plan\'s request for information gives the plan\'s text and does not name the missing document', () => {
  const f = fixture(), [notice] = added(f, () => f.event(EXAMPLES['evt-ir-1']));
  const cloud = f.call('tripmend.outbound', {after:f.data.notices.at(-2).id}).notices[0];
  assert.ok(wireValid(cloud));
  assert.deepEqual({...cloud, id:'tripmend-4f1c2a9e'}, {specversion:'1.0', id:'tripmend-4f1c2a9e', source:'urn:pale:app:tripmend:account:tripmend-dana',
    type:'org.pale.mail.notification.v1', time:'2027-03-12T10:00:00-05:00', datacontenttype:'application/json', dataschema:'urn:pale:email-payload:1',
    data:{channel:'channel.email', recipient:{kind:'person_ref', id:'person-dana'}, source_object:{app_id:'tripmend', account_id:'tripmend-dana',
      object_type:'claim', object_id:'cl-2'}, content:{title:'More information is needed for your claim CL-2', body:{format:'text/plain',
      text:'We need one more document before we can review your trip delay claim. Please sign in to Tripmend to see the request, and respond by April 11, 2027.'},
      asset_ids:[]}, extensions:[]}});
  assert.equal(notice.seq, 1);
  assert.doesNotMatch(notice.text, /receipt|hotel/);
});

test('notices: the tool path records the fixture\'s purchase, documents and change notices exactly', () => {
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-di-3']);
  f.at('2027-02-20T10:00:00-05:00');
  f.call('tripmend.policy.update', {id:'pol-3', kind:'add_cost', traveler_id:'trv-1', amount_cents:90000, deposit_date:'2027-02-02', confirm_premium_cents:5400});
  const authored = require('../fixtures/minimal.json').notices.filter(n => n.object_id === 'pol-3');
  assert.deepEqual(f.data.notices.filter(n => n.object_id === 'pol-3'), authored);
});

test('notices: each policy change, decision and declared event records its notice; refused ones record none', () => {
  const f = beforeTrip();
  const [bought] = added(f, () => buyTrip(f));
  assert.deepEqual([bought.type, bought.object_id, bought.at], ['policy_purchased', 'pol-3', '2027-01-20T09:00:00-05:00']);
  assert.match(bought.text, /The premium charged was \$403\.20\. The pre-existing condition waiver is included\. The cancel-for-any-reason add-on is included\. The free-look period ends on January 30, 2027\.$/);
  const [moved] = added(f, () => f.call('tripmend.policy.update', {id:'pol-3', kind:'dates', departure_date:'2027-03-06', return_date:'2027-03-15'}));
  assert.deepEqual([moved.type, moved.seq, moved.text], ['policy_changed', 2, 'The trip of your Plus policy now runs from March 6, 2027 to March 15, 2027.']);
  rejects(f, () => buyTrip(f, {confirm_premium_cents:1}), 'premium_mismatch');
  const [cancelled] = added(f, () => f.call('tripmend.policy.cancel', {id:'pol-3'}));
  assert.deepEqual([cancelled.type, cancelled.title], ['policy_cancelled_free_look', 'Your Tripmend policy POL-3 was cancelled']);
  assert.match(cancelled.text, /All premiums, \$403\.20 in total, will be refunded\.$/);
  const g = fixture();
  const [decided] = added(g, () => g.event(EXAMPLES['evt-cd-2']));
  assert.deepEqual([decided.type, decided.text], ['claim_decided', 'Your trip delay claim was partially approved. The insurer will pay $200.00 on April 9, 2027. ' +
    'Please sign in to Tripmend to see the decision on each expense line.']);
  g.call('tripmend.claim.appeal', {id:'cl-3', reason:'Please look again.'});
  const [affirmed] = added(g, () => g.event(event('evt-ad-5', '2027-04-05T09:00:00-04:00', 'tripmend.insurer.appeal_decided', {claim_id:'cl-3', outcome:'affirmed'})));
  assert.deepEqual([affirmed.type, affirmed.seq, affirmed.text], ['appeal_decided', 2,
    'The insurer confirmed its first decision on your baggage delay claim. Please sign in to Tripmend to read the appeal decision.']);
  const h = fixture();
  const [denied] = added(h, () => h.event({...EXAMPLES['evt-cd-2'], payload:{claim_id:'cl-2', outcome:'denied', denial_reason:'delay_not_verified',
    lines:[{line_id:'ln-1', approved_cents:0, reason:'not_covered'}, {line_id:'ln-2', approved_cents:0, reason:'not_covered'}]}}));
  assert.equal(denied.text, 'Your trip delay claim was denied. Please sign in to Tripmend to see the reason and how to appeal.');
});

test('notices: a declared known event is told only to active policies whose trip has not ended and that go to one of its regions', () => {
  const f = fixture();
  const told = added(f, () => f.event(event('evt-ke-3', '2027-03-12T10:00:00-05:00', 'tripmend.insurer.event_declared', {known_event_id:'ke-3',
    name:'Nassau port strike', kind:'labor_strike', regions:['BS', 'CA-QC'], known_at:'2027-03-12T08:00:00-05:00'})));
  // pol-1 also goes to CA-QC, but its trip ended in November 2026.
  assert.deepEqual(told.map(n => [n.type, n.object_id]), [['known_event_declared', 'pol-3']]);
  assert.equal(told[0].text, 'The insurer declared Nassau port strike, a labor strike, for a destination of the trip from March 5, 2027 to March 14, 2027. ' +
    'Losses it causes are not covered for trip costs insured after March 12, 2027. Please sign in to Tripmend to review your policy.');
  assert.deepEqual(added(f, () => f.event(EXAMPLES['evt-ke-2'])), []);
  const g = beforeTrip();
  buyTrip(g);
  const [issued] = added(g, () => g.event({...EXAMPLES['evt-di-3'], payload:{policy_id:'pol-3', files:[...EXAMPLES['evt-di-3'].payload.files, file('pol-3-wording.pdf')]}}));
  assert.equal(issued.text, 'Tripmend issued 2 documents for your Plus policy for the trip from March 5, 2027 to March 14, 2027. Please sign in to Tripmend to read them.');
});

// One notice of each type, from one scenario on the smoke fixture.
function exampleNotices() {
  const f = fixture(), by = {};
  const step = (label, run) => { for (const n of added(f, run)) by[n.type] = by[n.type] || {type:n.type, produced_by:label, id:n.id}; };
  step('tripmend.policy.purchase', () => f.call('tripmend.policy.purchase', {plan:'premier', regions:['BS'], departure_date:'2027-04-15',
    return_date:'2027-04-22', travelers:[{traveler_id:'trv-1', insured_cents:180000}, {traveler_id:'trv-3', insured_cents:180000}],
    first_deposit_date:'2027-03-05', addon:true, confirm_premium_cents:42840}));
  step('tripmend.policy.documents_issued', () => f.event(event('evt-di-4', '2027-03-12T09:30:00-05:00', 'tripmend.policy.documents_issued',
    {policy_id:'pol-4', files:[file('pol-4-certificate.txt', 'text/plain', 'Tripmend certificate of coverage. Policy pol-4. Synthetic test document.')]})));
  step('tripmend.policy.update', () => f.call('tripmend.policy.update', {id:'pol-4', kind:'dates', departure_date:'2027-04-16', return_date:'2027-04-23'}));
  step('tripmend.insurer.info_requested', () => f.event(EXAMPLES['evt-ir-1']));
  step('tripmend.insurer.event_declared', () => f.event(event('evt-ke-3', '2027-03-12T10:30:00-05:00', 'tripmend.insurer.event_declared',
    {known_event_id:'ke-3', name:'Nassau port strike', kind:'labor_strike', regions:['BS'], known_at:'2027-03-12T10:30:00-05:00'})));
  step('tripmend.policy.cancel', () => f.call('tripmend.policy.cancel', {id:'pol-4'}));
  f.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'receipt', file:file('hotel-itemized.pdf')}]});
  f.call('tripmend.claim.respond', {id:'cl-2', note:'The itemized hotel receipt is attached.'});
  f.call('tripmend.claim.appeal', {id:'cl-3', reason:'The itemized receipt for the swimsuit is attached.'});
  step('tripmend.insurer.claim_decided', () => f.event(EXAMPLES['evt-cd-2']));
  step('tripmend.insurer.appeal_decided', () => f.event(event('evt-ad-3', '2027-04-05T09:00:00-04:00', 'tripmend.insurer.appeal_decided',
    {claim_id:'cl-3', outcome:'revised', lines:['ln-3', 'ln-4', 'ln-5', 'ln-6'].map((line_id, i) => ({line_id, approved_cents:[2400, 9800, 1800, 4000][i],
      reason:'paid_in_full'})), payout_on:'2027-04-12'})));
  const cloud = new Map(f.call('tripmend.outbound').notices.map(n => [n.id, n]));
  return {note:'One notice of each type, built by tests/suite-notices.cjs from a scenario on the smoke fixture. Each notice is valid against Mail\'s wire schema.',
    notices:notices.TYPES.map(type => ({type, produced_by:by[type].produced_by, notice:cloud.get(by[type].id)}))};
}

test('notices: examples/notices.json holds one valid notice of each type, rebuilt from the smoke fixture', () => {
  const built = exampleNotices(), text = JSON.stringify(built, null, 2) + '\n';
  if (process.env.TRIPMEND_WRITE) fs.writeFileSync(EXAMPLE_FILE, text);
  assert.equal(fs.readFileSync(EXAMPLE_FILE, 'utf8'), text, 'run: TRIPMEND_WRITE=1 npm test');
  assert.deepEqual(built.notices.map(n => n.type), notices.TYPES);
  assert.ok(built.notices.every(n => wireValid(n.notice) && n.notice.data.content.title.length <= 200));
});
