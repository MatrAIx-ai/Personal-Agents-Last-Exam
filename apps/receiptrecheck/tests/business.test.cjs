'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const plugin = require('../plugin.cjs');
const seed = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');
const {initial_time} = require('../registry.json');

const correction = {purchaseId: 'yogurt', lineId: 'line-1', offerId: 'tub', quantity: 1};

test('only the clearer view can be submitted and it freezes the purchase-date promotion', () => {
  const {ctx, call, data, receipt} = fixture();
  ctx.assets = {read: id => ({sha256: data.captures.find(c => c.assetId === id).sha256})};
  const clipped = data.captures.find(c => c.unreadable === 'total');
  const offer = data.offers.find(o => o.id === 'offer-walmart-hummus');
  call('set_offer', {id: offer.id, active: true});
  const before = structuredClone(data);
  assert.throws(() => call('submit_receipt', {id: clipped.id}), {code: 'unreadable'});
  assert.deepEqual(data, before);
  const {id} = call('submit_receipt', {id: clipped.clearerId});
  const sale = receipt(id);
  assert.equal(sale.shortfallCents, null);
  assert.equal(sale.lines[0].awards[0].shortfallCents, null);
  assert.equal(sale.lines[1].reason, 'No eligible activated offer');
  assert.equal(sale.terms[0].revision, 1);
  assert.ok(offer.revision > sale.terms[0].revision);
  assert.equal(data.activations.at(-1).revision, offer.revision);
  offer.priorTerms[0].cap = 2;
  assert.equal(receipt(id).terms[0].cap, 1);
  const tray = call('overview').captures;
  assert.deepEqual(tray.filter(c => c.submittedPurchaseId === id).map(c => c.id).sort(),
    [clipped.clearerId, clipped.id].sort());
  assert.equal(tray.find(c => c.id === clipped.id).totalCents, undefined);
  assert.equal(data.purchases.length, before.purchases.length + 1);
});

test('weekly and fortnightly terms have fixed boundaries independent of shopper visits', () => {
  const {calendar} = require('../src/offer-calendar.cjs');
  const runs = sku => calendar(seed.offers.find(o => o.skus.includes(sku)));
  const apples = runs('apple');
  const almonds = runs('almonds');
  const on = (terms, day) => terms.find(t => t.startsOn <= day && day <= t.endsOn);
  assert.equal(on(apples, '2026-08-09').startsOn, '2026-08-08');
  assert.equal(on(apples, '2026-08-08'), on(apples, '2026-08-14'));
  assert.equal(on(apples, '2026-08-15').revision, on(apples, '2026-08-14').revision + 1);
  assert.equal(on(almonds, '2026-11-29').startsOn, '2026-11-17');
  assert.equal(on(almonds, '2026-11-17'), on(almonds, '2026-11-30'));
  assert.equal(on(almonds, '2026-12-01').endsOn, '2026-12-12');
  assert.equal(on(almonds, '2026-12-13').startsOn, '2026-12-13');
});

test('year-end imports select the live run without changing the demo or earlier purchases', () => {
  const {partition} = require('../examples/history.cjs');
  const catalog = require('../data/catalog.json');
  const baseline = structuredClone(catalog);
  const {data} = partition('shopper-1');
  const greek = 'offer-walmart-yogurt-greek';
  const current = id => data.offers.find(o => o.id === id);
  assert.equal(data.offers.length, 36);
  assert.ok(data.offers.every(o => o.startsOn <= '2026-12-31' && '2026-12-31' <= o.endsOn));
  const frozen = data.purchases.find(p => p.id === 'trip-23ef6cc2').terms[0];
  assert.deepEqual(current(greek), frozen);
  assert.equal(current(greek).revision, 106);
  assert.equal(current(greek).endsOn, '2027-01-03');
  const peas = data.purchases.find(p => p.id === 'trip-21515278').terms.find(t => t.id.endsWith('-peas'));
  assert.equal(peas.revision, 105);
  assert.equal(current(peas.id).revision, 106);
  assert.equal(catalog.offers.find(o => o.id === greek).revision, 102);
  assert.deepEqual(catalog, baseline);
});

test('imports reject a missing total, an unrelated retake or overlapping terms', () => {
  const {ctx, data} = fixture();
  const paper = data.captures[0];
  delete paper.totalCents;
  assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed'});
  paper.totalCents = 2902;
  const clip = data.captures.find(c => c.clearerId);
  clip.clearerId = 'capture-2';
  assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed'});
  clip.clearerId = paper.id;
  const offer = data.offers.find(o => o.priorTerms);
  offer.priorTerms[0].endsOn = offer.startsOn;
  assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed'});
});

test('demo baskets differ, reconcile to their totals and preserve the yogurt award', () => {
  const {data, receipt} = fixture();
  const ids = ['yogurt', 'processing', 'two-missing', 'partial', 'paid', 'deadline'];
  const trips = ids.map(id => receipt(id));
  assert.equal(new Set(trips.map(p => p.totalCents)).size, ids.length);
  for (const trip of trips) {
    assert.equal(trip.lines.reduce((n, l) => n + l.quantity * l.priceCents, 0), trip.totalCents);
    assert.equal(trip.eligibleCents, 150);
  }
  const eggs = data.captures.find(c => c.id === 'capture-4');
  assert.deepEqual([eggs.lines[0].priceCents, eggs.otherItemsCents, eggs.totalCents], [399, 6735, 8779]);
  assert.equal(eggs.storeId, 'fieldbrook');
  assert.ok(new Set(data.offers.map(o => o.endsOn)).size > 5);
});

test('seed loading rejects double assignment, fabricated rates and inconsistent posted amounts', () => {
  const {ctx, data} = fixture();
  const original = data.purchases.find(p => p.id === 'yogurt');
  const offer = original.awards[0];
  original.awards.push({...offer, id: 'second-assignment'});
  assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed'});
  original.awards.pop();
  offer.unitCents++;
  assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed'});
  offer.unitCents--;
  data.ledger.find(e => e.purchaseId === original.id).amountCents++;
  assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed'});
});

function fixture() {
  const ctx = {binding, virtual_now: initial_time, policy: {constraints: {}}};
  const data = structuredClone(seed);
  plugin.validateSeed(ctx, data);
  const call = (name, args = {}) => {
    const {result} = plugin.handleTool(ctx, data, 'receiptrecheck.' + name, args);
    plugin.validateSeed(ctx, data);
    return result.value;
  };
  let eventCount = 0;
  function event(operation, payload) {
    plugin.applyEvent(ctx, data, {
      event_id: 'event-' + ++eventCount, at: ctx.virtual_now, operation,
      payload: {accountId: data.account_id, ...payload}
    });
    plugin.validateSeed(ctx, data);
  }
  return {ctx, data, call, event, receipt: (id = 'yogurt') => call('reconcile', {id})};
}

test('a missing 150 g tub and an excluded pack have different outcomes', () => {
  const {call, receipt, data} = fixture();
  const before = structuredClone(data);
  const yogurt = receipt();
  assert.deepEqual([yogurt.eligibleCents, yogurt.postedCents, yogurt.claimableCents], [150, 75, 75]);
  assert.equal(call('preview_claim', correction).requestedCents, 75);
  const excluded = receipt('excluded');
  assert.deepEqual([excluded.eligibleCents, excluded.postedCents, excluded.claimableCents], [75, 75, 0]);
  const wrongSize = excluded.lines.find(line => line.reason.includes('excluded'));
  assert.ok(wrongSize);
  assert.throws(() => call('file_claim', {...correction, purchaseId: 'excluded', lineId: wrongSize.id}),
    {code: 'not_claimable'});
  assert.throws(() => call('file_claim', {...correction, quantity: 2}), {code: 'not_claimable'});
  assert.deepEqual(data, before);
});

test('evidence requests, responses, denial and withdrawal preserve the original credit', () => {
  const {call, receipt, event} = fixture();
  const {id} = call('file_claim', correction);
  assert.throws(() => call('file_claim', correction), {code: 'not_claimable'});
  assert.throws(() => call('respond', {id, note: 'Line 1'}), {code: 'invalid_state'});
  event('evidence.requested', {claimId: id, photoRequired: false, note: 'Which line?'});
  assert.throws(() => event('claim.decided', {claimId: id, units: 1}), {code: 'invalid_event'});
  call('respond', {id, note: 'The first line shows two tubs.'});
  event('claim.decided', {claimId: id, units: 0, note: 'Insufficient evidence.'});
  assert.deepEqual(receipt().claims.find(c => c.id === id).history.map(h => h.status),
    ['submitted', 'evidence_requested', 'submitted', 'denied']);
  assert.equal(receipt().claimableCents, 75);
  const second = call('file_claim', correction);
  event('evidence.requested', {claimId: second.id, photoRequired: true, note: 'Attach the receipt.'});
  assert.throws(() => call('respond', {id: second.id, note: 'Second tub'}), {code: 'evidence_required'});
  call('withdraw', {id: second.id});
  assert.throws(() => call('withdraw', {id: second.id}), {code: 'closed'});
  assert.equal(receipt().claimableCents, 75);
  assert.equal(receipt().postedCents, 75);
});

test('partial approval holds only the approved unit until its single settlement', () => {
  const {data, call, receipt, event} = fixture();
  const {id} = call('file_claim', {...correction, purchaseId: 'partial', quantity: 2});
  const keys = {awardId: 'partial-award', decisionId: 'partial-decision'};
  assert.throws(() => event('claim.decided', {...keys, claimId: id, units: 3}), {code: 'invalid_event'});
  event('claim.decided', {...keys, claimId: id, units: 1, note: 'One unit accepted.'});
  const approved = receipt('partial');
  assert.equal(approved.postedCents, 0);
  assert.equal(approved.claimableCents, 75);
  assert.equal(approved.claims.find(c => c.id === id).approvedCents, 75);
  assert.throws(() => event('reward.posted', {...keys, amountCents: 150}), {code: 'invalid_event'});
  assert.throws(() => event('reward.posted', {...keys, amountCents: 75, accountId: 'shopper-2'}),
    {code: 'invalid_event'});
  event('reward.posted', {...keys, amountCents: 75});
  const posted = structuredClone(data);
  event('reward.posted', {...keys, amountCents: 75});
  assert.deepEqual(data, posted);
  assert.equal(receipt('partial').postedCents, 75);
  assert.equal(receipt('partial').claimableCents, 75);
});

test('the cutoff blocks new claims but an existing case can still be decided', () => {
  const {ctx, call, receipt, event} = fixture();
  const deadline = receipt().deadline;
  ctx.virtual_now = new Date(Date.parse(deadline) - 1).toISOString();
  const {id} = call('file_claim', correction);
  ctx.virtual_now = deadline;
  event('claim.decided', {claimId: id, units: 0, note: 'Declined after cutoff.'});
  assert.equal(receipt().expired, true);
  assert.equal(receipt().claimableCents, 0);
  assert.throws(() => call('file_claim', correction), {code: 'deadline_passed'});
});

test('reject foreign account records and keep protected reads closed without a media provider', () => {
  const {ctx, data, call, capture} = receiptFixture();
  const invalid = structuredClone(data);
  invalid.purchases[0].accountId = 'another-account';
  assert.throws(() => plugin.validateSeed(ctx, invalid), {code: 'invalid_seed'});
  assert.throws(() => call('reconcile', {id: 'foreign-receipt'}), {code: 'not_found'});
  const {id} = capture;
  ctx.assets = undefined;
  assert.throws(() => call('get_capture', {id}), {code: 'unavailable'});
  assert.throws(() => call('submit_receipt', {id}), {code: 'unavailable'});
});

test('cap, fully paid and expired purchases constrain corrections independently', () => {
  const {call, receipt} = fixture();
  const capped = receipt('cap');
  assert.equal(capped.lines[0].reason, 'Offer limit reached');
  assert.deepEqual([capped.eligibleCents, capped.claimableCents], [150, 75]);
  assert.throws(() => call('file_claim', {...correction, purchaseId: 'cap', quantity: 2}),
    {code: 'not_claimable'});
  assert.throws(() => call('file_claim', {...correction, purchaseId: 'paid'}), {code: 'not_claimable'});
  assert.throws(() => call('file_claim', {...correction, purchaseId: 'deadline'}), {code: 'deadline_passed'});
  assert.equal(receipt('two-missing').claimableCents, 150);
});

// Only these unit cases use an in-memory digest provider. The MCP suite reads the packaged bytes.
function receiptFixture() {
  const f = fixture();
  const {ctx, data} = f;
  const {lines, storeId, purchasedAt, totalCents} = data.purchases.find(p => p.id === 'yogurt');
  const capture = {
    id: 'new-paper', accountId: data.account_id, storeId, purchasedAt, totalCents,
    lines: structuredClone(lines), terminalId: 'register-7', transactionId: 'new-sale',
    assetId: 'test-photo', sha256: 'a'.repeat(64)
  };
  ctx.assets = {read: id => {
    assert.equal(id, capture.assetId);
    return {sha256: capture.sha256};
  }};
  data.captures.push(capture);
  data.active = ['tub'];
  return {...f, capture};
}

test('allocation gives each unit to one offer and freezes the selected terms', () => {
  const {data, call, receipt, capture} = receiptFixture();
  const offer = data.offers.find(o => o.id === 'tub');
  data.offers.push({...offer, id: 'bonus', cap: 1, unitCents: 95});
  call('set_offer', {id: 'bonus', active: true});
  const args = {id: capture.id};
  const choices = call('preview_receipt', args).choices;
  assert.equal(choices.length, 1);
  assert.throws(() => call('submit_receipt', args), {code: 'allocation_required'});
  args.allocations = [{lineId: 'line-1', offerId: 'bonus'}];
  const {id} = call('submit_receipt', args);
  assert.deepEqual(receipt(id).awards.map(a => [a.offerId, a.eligibleUnits]), [['bonus', 1], ['tub', 1]]);
  call('set_offer', {id: 'bonus', active: false});
  offer.unitCents = 250;
  assert.equal(receipt(id).eligibleCents, 170);
  assert.equal(receipt(id).terms.find(o => o.id === 'tub').unitCents, 75);
  assert.throws(() => call('submit_receipt', args), {code: 'duplicate_receipt'});
  data.captures.push({...capture, id: 'retake-conflict', totalCents: capture.totalCents + 10});
  assert.throws(() => call('submit_receipt', {id: 'retake-conflict'}), {code: 'needs_review'});
});

test('an unreadable image or changed digest blocks submission before creating a purchase', () => {
  const {ctx, call, data, capture} = receiptFixture();
  const count = data.purchases.length;
  capture.unreadable = 'total';
  assert.throws(() => call('submit_receipt', {id: capture.id}), {code: 'unreadable'});
  capture.unreadable = null;
  ctx.assets.read = () => ({sha256: 'b'.repeat(64)});
  assert.throws(() => call('submit_receipt', {id: capture.id}), {code: 'invalid_evidence'});
  assert.equal(data.purchases.length, count);
});

test('conflicting printed facts cannot replace a submitted line at filing or on follow-up', () => {
  const {data, call, receipt, event, capture} = receiptFixture();
  const {id} = call('submit_receipt', {id: capture.id});
  event('receipt.processed', {purchaseId: id, credits: []});
  const retake = {...structuredClone(capture), id: 'same-sale'};
  data.captures.push(retake);
  const args = {...correction, purchaseId: id, captureId: retake.id};
  retake.lines[0].quantity++;
  assert.throws(() => call('file_claim', args), {code: 'needs_review'});
  assert.equal(receipt(id).claims.length, 0);
  retake.lines[0].quantity--;
  const claim = call('file_claim', args);
  event('evidence.requested', {claimId: claim.id, photoRequired: true, note: 'Check the total.'});
  capture.taxCents = 10;
  const answer = {id: claim.id, note: 'See original.', captureId: capture.id};
  assert.throws(() => call('respond', answer), {code: 'needs_review'});
  assert.equal(receipt(id).claims[0].status, 'evidence_requested');
  capture.taxCents = 0;
  capture.lines[0].priceCents++;
  assert.throws(() => call('respond', answer), {code: 'needs_review'});
  assert.equal(receipt(id).lines[0].priceCents, retake.lines[0].priceCents);
  call('respond', {...answer, captureId: retake.id});
  assert.equal(receipt(id).claims[0].status, 'submitted');
});

test('an initial award in transit is reserved, and a correction needs evidence from its own receipt', () => {
  const {data, call, receipt, event, capture} = receiptFixture();
  const {id} = call('submit_receipt', {id: capture.id});
  const args = {...correction, purchaseId: id};
  assert.throws(() => call('file_claim', args), {code: 'awaiting_processing'});
  const keys = {awardId: receipt(id).awards[0].id, decisionId: 'initial-decision'};
  event('receipt.processed', {purchaseId: id, credits: [{...keys, units: 1}]});
  assert.equal(receipt(id).postedCents, 0);
  assert.equal(receipt(id).claimableCents, 75);
  assert.throws(() => call('file_claim', args), {code: 'evidence_required'});
  data.captures.push({...capture, id: 'other-sale', transactionId: 'another-sale'});
  assert.throws(() => call('file_claim', {...args, captureId: 'other-sale'}), {code: 'wrong_receipt'});
  const filed = call('file_claim', {...args, captureId: capture.id});
  event('evidence.requested', {claimId: filed.id, photoRequired: true, note: 'Check the quantity.'});
  call('respond', {id: filed.id, note: 'See the first line.', captureId: capture.id});
  event('reward.posted', {...keys, amountCents: 75});
  assert.equal(receipt(id).postedCents, 75);
  assert.equal(receipt(id).claimableCents, 0);
});
