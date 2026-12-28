'use strict';
// Claim tools: each with a success and its named failures, and the plan's
// delay-claim and appeal traces.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, file, EXAMPLES, beforeTrip, buyTrip} = require('./support.cjs');

const DELAY = {policy_id:'pol-3', type:'trip_delay', reason:'carrier_delay', traveler_ids:['trv-1'],
  delay_starts_at:'2027-03-05T08:10:00-05:00', delay_ends_at:'2027-03-05T22:10:00-05:00'};
// From before the trip to the plan's delay claim: pol-3, its certificate, dr-1 when wanted,
// and draft cl-2 with a $260.00 lodging line and a $45.00 meal line, each pointing to its own document.
function delayDraft({kind = 'receipt', disruption = true} = {}) {
  const f = beforeTrip();
  buyTrip(f);
  f.event(EXAMPLES['evt-di-3']);
  if (disruption) f.event(EXAMPLES['evt-dr-1']);
  f.at('2027-03-06T21:00:00-05:00');
  assert.equal(f.call('tripmend.claim.create', DELAY).id, 'cl-2');
  const [hotel, meals] = f.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind, file:file('airport-hotel-receipt.pdf')},
    {kind, file:file('airport-meals-receipt.png', 'image/png')}]}).document_ids;
  f.call('tripmend.claim.update', {id:'cl-2', patch:{lines:[
    {category:'lodging', traveler_id:'trv-1', amount_cents:26000, date:'2027-03-05', document_id:hotel},
    {category:'meals', traveler_id:'trv-1', amount_cents:4500, date:'2027-03-05', document_id:meals}]}});
  return f;
}
const claim = (f, id) => f.call('tripmend.claim.get', {id}).claim;

test('trace: the delay claim is submitted because dr-1 satisfies the carrier notice; without receipts or after 3 June it is refused', () => {
  const f = delayDraft();
  const r = f.call('tripmend.claim.submit', {id:'cl-2'});
  assert.deepEqual([r.claim_status, r.submitted_at], ['submitted', '2027-03-06T21:00:00-05:00']);
  // The tool path stores the fixture's lines and document kinds for cl-2.
  const authored = require('../fixtures/minimal.json').claims[1];
  assert.deepEqual(f.data.claims[1].lines, authored.lines);
  assert.deepEqual(f.data.claims[1].documents.map(d => [d.id, d.kind]), authored.documents.map(d => [d.id, d.kind]));
  assert.ok(f.data.claims[1].documents.every(d => d.submitted_at === r.submitted_at));
  const noReceipts = delayDraft({kind:'bank_statement'});
  assert.throws(() => noReceipts.call('tripmend.claim.submit', {id:'cl-2'}), e => e.code === 'documents_missing' && /receipt/.test(e.message));
  rejects(noReceipts, () => noReceipts.call('tripmend.claim.submit', {id:'cl-2'}), 'documents_missing');
  const noNotice = delayDraft({disruption:false});
  assert.throws(() => noNotice.call('tripmend.claim.submit', {id:'cl-2'}), e => e.code === 'documents_missing' && /carrier_notice/.test(e.message));
  noNotice.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'carrier_notice', file:file('delay-letter.pdf')}]});
  assert.equal(noNotice.call('tripmend.claim.submit', {id:'cl-2'}).claim_status, 'submitted');
  const day90 = delayDraft(), day91 = delayDraft();
  day90.at('2027-06-03T23:59:59-04:00');
  assert.equal(day90.call('tripmend.claim.submit', {id:'cl-2'}).claim_status, 'submitted');
  day91.at('2027-06-04T00:00:00-04:00');
  rejects(day91, () => day91.call('tripmend.claim.submit', {id:'cl-2'}), 'notice_deadline_passed');
});

test('tripmend.claim.submit: a claim without lines, one already submitted, and one on a cancelled policy are refused', () => {
  const f = fixture();
  const id = f.call('tripmend.claim.create', {...DELAY, traveler_ids:['trv-2'], delay_starts_at:'2027-03-10T09:00:00-05:00',
    delay_ends_at:'2027-03-10T20:00:00-05:00'}).id;
  rejects(f, () => f.call('tripmend.claim.submit', {id}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.submit', {id:'cl-2'}), 'invalid_transition');
  rejects(f, () => f.call('tripmend.claim.submit', {id:'cl-9'}), 'not_found');
  const g = beforeTrip();
  buyTrip(g);
  g.at('2027-01-22T10:00:00-05:00');
  const draft = g.call('tripmend.claim.create', {policy_id:'pol-3', type:'cancellation', reason:'layoff', traveler_ids:['trv-1'], incident_at:'2027-01-21T12:00:00-05:00'}).id;
  g.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(g, () => g.call('tripmend.claim.submit', {id:draft}), 'policy_cancelled');
});

test('tripmend.claim.create: a draft with its deadline, and every named failure', () => {
  const f = fixture();
  const r = f.call('tripmend.claim.create', {policy_id:'pol-3', type:'interruption', reason:'sickness_injury', traveler_ids:['trv-2'],
    incident_at:'2027-03-11T16:00:00-05:00', pre_existing:false, description:'Marcus fell ill on 11 March.'});
  assert.deepEqual([r.id, r.claim_status], ['cl-4', 'draft']);
  const c = claim(f, 'cl-4');
  assert.deepEqual([c.claim_status, c.incident_date, c.submit_last_date, c.pre_existing], ['draft', '2027-03-11', '2027-06-09', false]);
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, policy_id:'pol-9'}), 'not_found');
  rejects(f, () => f.call('tripmend.claim.create', DELAY), 'duplicate_claim');
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, traveler_ids:['trv-3']}), 'traveler_unknown');
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, delay_starts_at:'2027-03-04T10:00:00-05:00', delay_ends_at:'2027-03-04T20:00:00-05:00'}), 'outside_coverage');
  rejects(f, () => f.call('tripmend.claim.create', {policy_id:'pol-3', type:'cancellation', reason:'layoff', traveler_ids:['trv-1'],
    incident_at:'2027-03-06T10:00:00-05:00'}), 'outside_coverage');
  rejects(f, () => f.call('tripmend.claim.create', {policy_id:'pol-1', type:'cancellation', reason:'change_of_plans', traveler_ids:['trv-1'],
    incident_at:'2026-11-01T10:00:00-05:00'}), 'addon_not_purchased');
  const sick = {policy_id:'pol-3', type:'interruption', reason:'sickness_injury', traveler_ids:['trv-1'], incident_at:'2027-03-10T10:00:00-05:00'};
  rejects(f, () => f.call('tripmend.claim.create', sick), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...sick, reason:'carrier_delay', pre_existing:false}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...sick, reason:'layoff', pre_existing:false}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...sick, reason:'named_storm'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...sick, reason:'named_storm', known_event_id:'ke-1'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...sick, reason:'layoff', known_event_id:'ke-9'}), 'not_found');
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, traveler_ids:['trv-2'], delay_ends_at:'2027-03-05T08:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, traveler_ids:['trv-2'], delay_ends_at:'2027-03-12T10:00:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, incident_at:'2027-03-05T08:10:00-05:00'}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.create', {...DELAY, type:'flight_delay'}), 'invalid_arguments');
  // A withdrawn claim no longer blocks a new one for the same incident date.
  f.call('tripmend.claim.withdraw', {id:'cl-2'});
  assert.equal(f.call('tripmend.claim.create', DELAY).id, 'cl-5');
  const g = beforeTrip();
  buyTrip(g);
  g.call('tripmend.policy.cancel', {id:'pol-3'});
  rejects(g, () => g.call('tripmend.claim.create', {policy_id:'pol-3', type:'cancellation', reason:'layoff', traveler_ids:['trv-1'],
    incident_at:'2027-01-20T09:00:00-05:00'}), 'policy_cancelled');
});

test('tripmend.claim.create: a named storm claim names a declared storm for the destination', () => {
  const f = fixture({now:'2027-08-20T10:00:00-04:00'});
  f.call('tripmend.policy.purchase', {plan:'premier', regions:['BS'], departure_date:'2027-09-10', return_date:'2027-09-17',
    travelers:[{traveler_id:'trv-1', insured_cents:300000}], first_deposit_date:'2027-08-15', addon:false, confirm_premium_cents:25500});
  f.event(EXAMPLES['evt-ke-2']);
  f.at('2027-08-31T12:00:00-04:00');
  const r = f.call('tripmend.claim.create', {policy_id:'pol-4', type:'cancellation', reason:'named_storm', traveler_ids:['trv-1'],
    incident_at:'2027-08-31T11:00:00-04:00', known_event_id:'ke-2'});
  assert.equal(claim(f, r.id).known_event_id, 'ke-2');
});

test('tripmend.claim.update: lines keep their IDs when named, and the named failures', () => {
  const f = fixture();
  const id = f.call('tripmend.claim.create', {...DELAY, traveler_ids:['trv-2'], delay_starts_at:'2027-03-10T09:00:00-05:00',
    delay_ends_at:'2027-03-10T20:00:00-05:00'}).id;
  const [taxi, dinner] = f.call('tripmend.claim.document.add', {id, files:[{kind:'receipt', file:file('taxi.png', 'image/png')},
    {kind:'receipt', file:file('dinner.pdf')}]}).document_ids;
  const first = f.call('tripmend.claim.update', {id, patch:{description:'Ferry delay.', lines:[
    {category:'local_transport', traveler_id:'trv-2', amount_cents:3500, date:'2027-03-10', document_id:taxi},
    {category:'meals', traveler_id:'trv-2', amount_cents:2800, date:'2027-03-10', document_id:dinner}]}});
  assert.deepEqual([first.claim_status, first.line_ids], ['draft', ['ln-7', 'ln-8']]);
  const second = f.call('tripmend.claim.update', {id, patch:{lines:[{id:'ln-8', category:'meals', traveler_id:'trv-2', amount_cents:3100,
    date:'2027-03-10', document_id:dinner}]}});
  assert.deepEqual(second.line_ids, ['ln-8']);
  assert.deepEqual([claim(f, id).description, claim(f, id).claimed_cents], ['Ferry delay.', 3100]);
  const row = {category:'meals', traveler_id:'trv-2', amount_cents:100, date:'2027-03-10', document_id:dinner};
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, document_id:'doc-77'}]}}), 'line_unsupported');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, document_id:'doc-1'}]}}), 'line_unsupported');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, category:'essentials'}]}}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, traveler_id:'trv-1'}]}}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, amount_cents:0}]}}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, date:'2027-02-30'}]}}), 'invalid_value');
  // An expense date lies between the first trip deposit and today.
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, date:'2028-05-01'}]}}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, date:'1900-01-01'}]}}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, date:'2027-01-09'}]}}), 'invalid_value');
  assert.deepEqual(f.call('tripmend.claim.update', {id, patch:{lines:[{...row, date:'2027-01-10'}]}}).line_ids.length, 1);
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{}}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.update', {id, patch:{lines:[{...row, id:'ln-1'}]}}), 'not_found');
  rejects(f, () => f.call('tripmend.claim.update', {id:'cl-2', patch:{description:'Late edit.'}}), 'claim_closed');
  // A request for information opens the claim for edits again.
  f.event(EXAMPLES['evt-ir-1']);
  assert.equal(f.call('tripmend.claim.update', {id:'cl-2', patch:{description:'Itemized receipt to follow.'}}).claim_status, 'info_requested');
});

test('tripmend.claim.respond: answers a request with a document of each requested kind; refused when missing or late', () => {
  const f = fixture();
  rejects(f, () => f.call('tripmend.claim.respond', {id:'cl-2', note:'Here it is.'}), 'invalid_transition');
  f.event(EXAMPLES['evt-ir-1']);
  assert.deepEqual([claim(f, 'cl-2').claim_status, claim(f, 'cl-2').info_requests[0].respond_by], ['info_requested', '2027-04-11T23:59:59-04:00']);
  rejects(f, () => f.call('tripmend.claim.respond', {id:'cl-2', note:'Here it is.'}), 'documents_missing');
  const [itemized] = f.call('tripmend.claim.document.add', {id:'cl-2', files:[{kind:'receipt', file:file('hotel-itemized.pdf')}]}).document_ids;
  rejects(f, () => f.call('tripmend.claim.respond', {id:'cl-2', note:'   '}), 'invalid_value');
  const r = f.call('tripmend.claim.respond', {id:'cl-2', note:'The itemized hotel receipt is attached.'});
  assert.deepEqual([r.claim_status, r.info_request_id, r.document_ids], ['under_review', 'ir-1', [itemized]]);
  const c = claim(f, 'cl-2');
  assert.deepEqual([c.info_requests[0].response.document_ids, c.documents.at(-1).submitted_at], [[itemized], f.now]);
  // Past respond_by the claim reads closed_incomplete; a new claim can still be filed within 90 days.
  const late = fixture();
  late.event(EXAMPLES['evt-ir-1']);
  late.at('2027-04-12T00:00:00-04:00');
  assert.equal(claim(late, 'cl-2').claim_status, 'closed_incomplete');
  rejects(late, () => late.call('tripmend.claim.respond', {id:'cl-2', note:'Too late.'}), 'respond_closed');
  rejects(late, () => late.call('tripmend.claim.withdraw', {id:'cl-2'}), 'claim_closed');
  assert.equal(late.call('tripmend.claim.create', DELAY).id, 'cl-4');
});

test('tripmend.claim.withdraw: open claims can be withdrawn; decided and final claims cannot', () => {
  const f = fixture();
  const r = f.call('tripmend.claim.withdraw', {id:'cl-2'});
  assert.deepEqual([r.claim_status, r.withdrawn_at], ['withdrawn', f.now]);
  rejects(f, () => f.call('tripmend.claim.withdraw', {id:'cl-2'}), 'claim_closed');
  rejects(f, () => f.call('tripmend.claim.withdraw', {id:'cl-3'}), 'claim_closed');
  rejects(f, () => f.call('tripmend.claim.withdraw', {id:'cl-0'}), 'not_found');
});

test('tripmend.claim.appeal: a partly denied line is appealed once with a new receipt; the named failures', () => {
  const f = fixture();
  // The plan's situation: a line denied for a missing itemized receipt, which arrives later.
  const [receipt] = f.call('tripmend.claim.document.add', {id:'cl-3', files:[{kind:'receipt', file:file('swimsuit-itemized.jpg', 'image/jpeg')}]}).document_ids;
  rejects(f, () => f.call('tripmend.claim.appeal', {id:'cl-3', reason:' '}), 'invalid_value');
  const r = f.call('tripmend.claim.appeal', {id:'cl-3', reason:'The itemized receipt for the swimsuit is attached.'});
  assert.deepEqual([r.claim_status, r.appealed_at], ['appealed', f.now]);
  const c = claim(f, 'cl-3');
  assert.deepEqual([c.appeal_open, c.appeal.reason, c.documents.find(d => d.id === receipt).submitted_at],
    [false, 'The itemized receipt for the swimsuit is attached.', f.now]);
  rejects(f, () => f.call('tripmend.claim.appeal', {id:'cl-3', reason:'Again.'}), 'already_appealed');
  rejects(f, () => f.call('tripmend.claim.appeal', {id:'cl-2', reason:'Not decided yet.'}), 'invalid_transition');
  const approved = fixture({seed:seedWith(s => {
    const c3 = s.claims[2];
    Object.assign(c3.decision, {basis:{categories:[{category:'essentials', action:'pay', reason:'paid_in_full'}]},
      categories:[{category:'essentials', claimed_cents:18000, approved_cents:18000, reason:'paid_in_full'}], total_cents:18000, outcome:'approved'});
  })});
  rejects(approved, () => approved.call('tripmend.claim.appeal', {id:'cl-3', reason:'More please.'}), 'nothing_to_appeal');
});

test('trace: after a decision on 2 April an appeal on 1 June succeeds, and one on 2 June is too late', () => {
  for (const [at, ok] of [['2027-06-01T23:59:59-04:00', true], ['2027-06-02T00:00:00-04:00', false]]) {
    const f = fixture();
    f.event(EXAMPLES['evt-cd-2']);
    f.at(at);
    const appeal = () => f.call('tripmend.claim.appeal', {id:'cl-2', reason:'The meal receipt shows the airport restaurant.'});
    if (ok) assert.equal(appeal().claim_status, 'appealed');
    else rejects(f, appeal, 'appeal_window_closed');
  }
});

test('tripmend.claims.list and tripmend.claim.get: statuses, deadlines, decisions and payouts', () => {
  const f = fixture();
  assert.deepEqual(f.call('tripmend.claims.list').claims.map(c => [c.id, c.claim_status, c.claimed_cents, c.submit_last_date]),
    [['cl-1', 'withdrawn', 0, '2027-02-24'], ['cl-2', 'submitted', 30500, '2027-06-03'], ['cl-3', 'decided', 18000, '2027-06-03']]);
  const c = claim(f, 'cl-3');
  assert.deepEqual([c.decision.total_cents, c.decision.categories, c.decision.outcome, c.appeal_open, c.appeal_last_date, c.payout],
    [14000, [{category:'essentials', claimed_cents:18000, approved_cents:14000, reason:'receipt_not_itemized'}], 'partially_approved', true, '2027-05-09',
      {amount_cents:14000, payout_on:'2027-03-17', payout_state:'scheduled'}]);
  assert.deepEqual(c.documents.map(d => [d.id, d.kind, d.available]).slice(0, 2), [['doc-3', 'carrier_notice', true], ['doc-4', 'receipt', true]]);
  f.at('2027-03-17T00:00:00-04:00');
  assert.equal(claim(f, 'cl-3').payout.payout_state, 'paid');
  rejects(f, () => f.call('tripmend.claim.get', {id:'cl-8'}), 'not_found');
  rejects(f, () => f.call('tripmend.claims.list', {status:'draft'}), 'invalid_arguments');
  // The history records each change with its time, operation and fields.
  assert.deepEqual(f.data.claims[2].history.map(h => h.operation), ['tripmend.claim.create', 'tripmend.claim.document.add',
    'tripmend.claim.update', 'tripmend.claim.submit', 'tripmend.insurer.claim_decided']);
});
