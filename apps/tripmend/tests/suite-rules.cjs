'use strict';
// Table tests of the pure rule functions, at every boundary and worked example in the plan.
const test = require('node:test');
const assert = require('node:assert/strict');
const rules = require('../src/rules.cjs');
const time = require('../src/time.cjs');
const {derive} = require('../src/derive.cjs');
const seed = require('../fixtures/minimal.json');
const R = seed.rules, P = R.plans, NY = 'America/New_York', HOUR = 3600000;

const code = (fn, expected) => assert.throws(fn, e => e.code === expected || assert.fail('Expected ' + expected + ', got ' + e.code));
const trip = {plan:'plus', regions:['PT'], departure_date:'2027-03-05', return_date:'2027-03-14',
  travelers:[{traveler_id:'trv-1', insured_cents:240000}, {traveler_id:'trv-2', insured_cents:240000}], first_deposit_date:'2027-01-10', addon:true};
const quote = (at, changes = {}) => rules.quote(R, seed.account.travelers, {...trip, ...changes}, at, NY);

// A one-policy world for payable(): Plus with the add-on, bought on 20 January 2027 for a trip from 5 to 14 March 2027.
const BOUGHT = '2027-01-20T09:00:00-05:00';
const layer = (id, amount_cents, insured_at, waiver, addon, traveler_id = 'trv-1') => ({id, traveler_id, amount_cents, insured_at, waiver, addon});
function world({layers = [layer('lay-2', 240000, BOUGHT, true, true)], disruptions = [], known_events = [], plan = 'plus', dates = ['2027-03-05', '2027-03-14']} = {}) {
  return {account:{time_zone:NY}, rules:R, known_events, policies:[{id:'pol-3', plan, addon:true, purchased_at:BOUGHT, departure_date:dates[0],
    return_date:dates[1], layers}], disruptions:disruptions.map(d => ({...d, policy_ids:['pol-3']}))};
}
const claim = (type, reason, fields) => ({id:'cl-9', policy_id:'pol-3', type, reason, traveler_ids:['trv-1'], incident_at:null, delay_starts_at:null,
  delay_ends_at:null, pre_existing:null, known_event_id:null, lines:[], documents:[], ...fields});
const line = (category, amount_cents, date = '2027-03-05') => ({id:'ln-' + category + amount_cents + date, category, traveler_id:'trv-1', amount_cents, date, document_id:'doc-1'});
const delayClaim = (from, to, lines, type = 'trip_delay') => claim(type, type === 'trip_delay' ? 'carrier_delay' : 'carrier_baggage_delay',
  {delay_starts_at:from, delay_ends_at:to, lines});
const cancellation = (reason, incident_at, lines, extra = {}) => claim('cancellation', reason, {incident_at, lines, ...extra});
const pays = (c, w = world()) => rules.payable(c, w).total_cents;
const plus = (instant, hours, minutes = 0) => time.iso(Date.parse(instant) + hours * HOUR + minutes * 60000, NY);

test('rules: "within 14 days after 10 January 2027" ends at 23:59:59 local time on 24 January 2027', () => {
  assert.equal(rules.lastDate('2027-01-10', 14), '2027-01-24');
  assert.equal(time.lastSecond('2027-01-24', NY), '2027-01-24T23:59:59-05:00');
  assert.equal(rules.within('2027-01-24T23:59:59-05:00', '2027-01-10', 14, NY), true);
  assert.equal(rules.within('2027-01-25T00:00:00-05:00', '2027-01-10', 14, NY), false);
});

test('rules: premiums are the rate times the insured cost, rounded up to the cent, never below the plan minimum', () => {
  for (const [plan, cents, premium] of [['plus', 240000, 14400], ['plus', 100001, 6001], ['premier', 123457, 10494], ['basic', 240000, 9600],
    ['basic', 10000, 2000], ['plus', 10000, 3000], ['premier', 10000, 4000]]) assert.equal(rules.basePremium(P[plan], cents), premium, plan + ' ' + cents);
  assert.equal(rules.addonPremium(R, 14400), 5760);
  assert.equal(rules.addonPremium(R, 6001), 2401);
  // The plan's example: two travelers each insuring $2,400.00 on Plus pay $144.00 each, $288.00 in all.
  const q = quote('2027-01-25T12:00:00-05:00', {addon:false});
  assert.deepEqual([q.travelers.map(t => t.premium_cents), q.base_premium_cents, q.total_cents], [[14400, 14400], 28800, 28800]);
});

test('rules: Plus bought on 20 January keeps the waiver and allows the add-on ($115.20, $403.20 in all); bought on 25 January it loses both', () => {
  assert.deepEqual(quote('2027-01-20T09:00:00-05:00'), {plan:'plus', trip_days:10,
    travelers:[{traveler_id:'trv-1', insured_cents:240000, premium_cents:14400, addon_premium_cents:5760},
      {traveler_id:'trv-2', insured_cents:240000, premium_cents:14400, addon_premium_cents:5760}],
    base_premium_cents:28800, addon_premium_cents:11520, total_cents:40320, last_purchase_date:'2027-03-04',
    waiver:{available:true, last_date:'2027-01-24'}, addon:{available:true, last_date:'2027-01-24', included:true}});
  // Day 14 keeps both; day 15 loses both.
  assert.equal(quote('2027-01-24T23:59:59-05:00').total_cents, 40320);
  const late = quote('2027-01-25T00:00:00-05:00');
  assert.deepEqual([late.waiver.available, late.addon.available, late.addon.included, late.total_cents], [false, false, false, 28800]);
  assert.deepEqual(quote('2027-01-20T09:00:00-05:00', {plan:'premier'}).waiver, {available:true, last_date:'2027-01-31'});
  const basic = quote('2027-01-20T09:00:00-05:00', {plan:'basic'});
  assert.deepEqual([basic.waiver, basic.addon, basic.total_cents], [{available:false, last_date:null}, {available:false, last_date:null, included:false}, 19200]);
});

test('rules: quotes refuse a late purchase, an unknown traveler and values outside the limits', () => {
  const at = '2027-01-20T09:00:00-05:00';
  assert.equal(quote(at, {departure_date:'2027-01-21', return_date:'2027-01-22'}).last_purchase_date, '2027-01-20');
  code(() => quote(at, {departure_date:'2027-01-20', return_date:'2027-01-22'}), 'too_late_to_buy');
  code(() => quote(at, {travelers:[{traveler_id:'trv-9', insured_cents:1000}]}), 'traveler_unknown');
  assert.equal(quote(at, {return_date:'2027-06-02'}).trip_days, 90);
  code(() => quote(at, {return_date:'2027-06-03'}), 'invalid_value');
  code(() => quote(at, {return_date:'2027-03-04'}), 'invalid_value');
  assert.equal(quote(at, {travelers:[{traveler_id:'trv-1', insured_cents:2500000}]}).total_cents, 210000);
  code(() => quote(at, {travelers:[{traveler_id:'trv-1', insured_cents:2500001}]}), 'invalid_value');
  code(() => quote(at, {travelers:[{traveler_id:'trv-1', insured_cents:0}]}), 'invalid_value');
  code(() => quote(at, {travelers:[{traveler_id:'trv-1', insured_cents:100}, {traveler_id:'trv-1', insured_cents:100}]}), 'invalid_value');
  code(() => quote(at, {first_deposit_date:'2027-01-21'}), 'invalid_value');
  code(() => quote(at, {regions:['Bahamas']}), 'invalid_value');
  code(() => quote(at, {return_date:'2027-02-30'}), 'invalid_value');
});

test('rules: a layer added later has the waiver and the add-on only within the window after its own deposit date', () => {
  // The plan's example: a $900.00 excursion paid on 2 February 2027 and insured on 20 February costs $54.00 on Plus as a standard layer.
  const late = rules.layerCoverage(P.plus, true, '2027-02-02', '2027-02-20T10:00:00-05:00', NY);
  assert.deepEqual([late, rules.layerPremiums(R, P.plus, late, 90000)], [{waiver:false, addon:false}, {base_premium_cents:5400, addon_premium_cents:0}]);
  const early = rules.layerCoverage(P.plus, true, '2027-02-02', '2027-02-16T23:59:59-05:00', NY);
  assert.deepEqual([early, rules.layerPremiums(R, P.plus, early, 90000)], [{waiver:true, addon:true}, {base_premium_cents:5400, addon_premium_cents:2160}]);
  assert.deepEqual(rules.layerCoverage(P.plus, false, '2027-02-02', '2027-02-03T10:00:00-05:00', NY), {waiver:true, addon:false});
  assert.deepEqual(rules.layerCoverage(P.basic, true, '2027-02-02', '2027-02-03T10:00:00-05:00', NY), {waiver:false, addon:false});
});

test('rules: free look runs 10 days after purchase, also across the daylight-saving change', () => {
  const policy = {purchased_at:'2027-01-20T09:00:00-05:00'};
  assert.equal(rules.freeLookLastDate(policy, R, NY), '2027-01-30');
  assert.equal(rules.freeLookOpen(policy, R, '2027-01-30T23:59:59-05:00', NY), true);
  assert.equal(rules.freeLookOpen(policy, R, '2027-01-31T00:00:00-05:00', NY), false);
  // Bought on 8 March 2027; the clocks change on 14 March, so the window ends at 23:59:59 EDT on 18 March.
  const spring = {purchased_at:'2027-03-08T10:00:00-05:00'};
  assert.equal(rules.freeLookLastDate(spring, R, NY), '2027-03-18');
  assert.equal(rules.freeLookOpen(spring, R, '2027-03-18T23:59:59-04:00', NY), true);
  assert.equal(rules.freeLookOpen(spring, R, '2027-03-19T00:00:00-04:00', NY), false);
  assert.equal(time.endOfDate('2027-03-18', NY) - time.startOfDate('2027-03-09', NY), 10 * 24 * HOUR - HOUR);
});

test('rules: a trip runs from 00:00 on departure to 23:59:59 on return, across the change of 14 March 2027', () => {
  const policy = {departure_date:'2027-03-05', return_date:'2027-03-14'};
  for (const [at, phase] of [['2027-03-04T23:59:59-05:00', 'before_departure'], ['2027-03-05T00:00:00-05:00', 'on_trip'],
    ['2027-03-14T23:59:59-04:00', 'on_trip'], ['2027-03-15T00:00:00-04:00', 'ended']]) assert.equal(rules.phase(policy, at, NY), phase, at);
});

test('rules: trip delay on Plus pays $200.00 for 14 hours and $305.00 for 26 hours with $260.00 lodging and $45.00 meals', () => {
  const receipts = [line('lodging', 26000), line('meals', 4500)], start = '2027-03-05T08:10:00-05:00';
  assert.equal(pays(delayClaim(start, plus(start, 14), receipts)), 20000);
  assert.equal(pays(delayClaim(start, plus(start, 26), [...receipts.slice(0, 1), line('meals', 4500, '2027-03-06')])), 30500);
  // Threshold: 5 hours 59 minutes pays nothing, 6 hours pays.
  assert.equal(pays(delayClaim(start, plus(start, 5, 59), receipts)), 0);
  assert.equal(pays(delayClaim(start, plus(start, 6), receipts)), 20000);
  // Started 24-hour periods: 24 hours is one, 24 hours and 1 minute is two.
  const big = [line('lodging', 50000), line('lodging', 50000, '2027-03-06')];
  assert.equal(pays(delayClaim(start, plus(start, 24), big)), 20000);
  assert.equal(pays(delayClaim(start, plus(start, 24, 1), big)), 40000);
  // Across the change of 14 March, 00:30 to 00:30 is 23 elapsed hours: one period.
  assert.equal(pays(delayClaim('2027-03-14T00:30:00-05:00', '2027-03-15T00:30:00-04:00', [line('lodging', 50000, '2027-03-14')])), 20000);
  // The plan maximum, and only receipts dated on the local dates of the delay.
  const week = ['05', '06', '07', '08', '09'].map(day => line('lodging', 30000, '2027-03-' + day));
  assert.equal(pays(delayClaim('2027-03-05T08:00:00-05:00', '2027-03-09T09:00:00-05:00', week)), 80000);
  assert.equal(pays(delayClaim(start, plus(start, 14), [line('lodging', 26000, '2027-03-07')])), 0);
  // A verified disruption limits the period to its own: 26 hours claimed, 14 verified.
  const dr1 = {id:'dr-1', kind:'delay', starts_at:start, ends_at:'2027-03-05T22:10:00-05:00'};
  assert.equal(pays(delayClaim(start, plus(start, 26), [...receipts.slice(0, 1), line('meals', 4500, '2027-03-06')]), world({disruptions:[dr1]})), 20000);
});

test('rules: baggage delay on Plus pays receipted essentials from 12 hours, up to $300.00', () => {
  const start = '2027-03-05T22:40:00-05:00', items = [line('essentials', 18000, '2027-03-06')];
  assert.equal(pays(delayClaim(start, plus(start, 11, 59), items, 'baggage_delay')), 0);
  assert.equal(pays(delayClaim(start, plus(start, 12), items, 'baggage_delay')), 18000);
  assert.equal(pays(delayClaim(start, plus(start, 20), [...items, line('essentials', 22000, '2027-03-06')], 'baggage_delay')), 30000);
});

test('rules: $2,400.00 insured with a $600.00 credit pays $1,800.00; under the add-on $1,350.00, only with 48 hours notice', () => {
  const lines = [line('prepaid_cost', 240000, '2027-01-12'), line('refund_or_credit', 60000, '2027-02-11')];
  assert.equal(pays(cancellation('layoff', '2027-02-10T12:00:00-05:00', lines)), 180000);
  // Departure is 00:00 on 5 March 2027: 48 hours before is 00:00 on 3 March.
  assert.equal(pays(cancellation('change_of_plans', '2027-03-03T00:00:00-05:00', lines)), 135000);
  assert.equal(pays(cancellation('change_of_plans', '2027-03-03T00:01:00-05:00', lines)), 0);
  // Limited to the prepaid cost the traveler declares.
  assert.equal(pays(cancellation('layoff', '2027-02-10T12:00:00-05:00', [line('prepaid_cost', 200000)])), 200000);
});

test('rules: a standard layer covers listed reasons, but not a pre-existing condition and not the add-on', () => {
  const w = world({layers:[layer('lay-2', 240000, BOUGHT, true, true), layer('lay-4', 90000, '2027-02-20T10:00:00-05:00', false, false)]});
  const lines = [line('prepaid_cost', 330000)], at = '2027-02-25T12:00:00-05:00';
  assert.equal(pays(cancellation('layoff', at, lines), w), 330000);
  assert.equal(pays(cancellation('sickness_injury', at, lines, {pre_existing:true}), w), 240000);
  assert.equal(pays(cancellation('sickness_injury', at, lines, {pre_existing:false}), w), 330000);
  assert.equal(pays(cancellation('fear_of_travel', at, lines), w), 180000);
  // A layer insured after the incident does not cover it.
  assert.equal(pays(cancellation('layoff', '2027-02-15T12:00:00-05:00', lines), w), 240000);
});

test('rules: a storm declared at 09:00 on 28 August 2027 excludes only the layers insured after it', () => {
  const bought = '2027-08-20T10:00:00-04:00', ke2 = {id:'ke-2', kind:'named_storm', regions:['BS', 'US-FL'], known_at:'2027-08-28T09:00:00-04:00'};
  const w = world({known_events:[ke2], dates:['2027-09-10', '2027-09-17'], layers:[layer('lay-a', 300000, bought, true, true),
    layer('lay-b', 50000, '2027-08-30T10:00:00-04:00', true, true), layer('lay-c', 20000, '2027-08-28T09:00:00-04:00', true, true)]});
  w.policies[0].purchased_at = bought;
  const lines = [line('prepaid_cost', 400000, '2027-08-15')], at = '2027-08-31T12:00:00-04:00';
  assert.equal(pays(cancellation('named_storm', at, lines, {known_event_id:'ke-2'}), w), 320000);
  assert.equal(pays(cancellation('layoff', at, lines), w), 370000);
});

test('rules: interruption pays unused costs and transport home up to the plan\'s percentage of the insured cost', () => {
  const lines = [line('unused_prepaid_cost', 200000, '2027-03-08'), line('return_transport', 200000, '2027-03-08')], at = '2027-03-08T09:00:00-05:00';
  assert.equal(pays(claim('interruption', 'sickness_injury', {incident_at:at, pre_existing:false, lines})), 360000);
  assert.equal(pays(claim('interruption', 'sickness_injury', {incident_at:at, pre_existing:false, lines}), world({plan:'basic'})), 240000);
  assert.equal(pays(claim('interruption', 'layoff', {incident_at:at, lines:lines.slice(0, 1)})), 200000);
});

test('rules: a claim is submitted within 90 days and a decision appealed within 60 days, at their boundary days', () => {
  const delay = claim('trip_delay', 'carrier_delay', {delay_starts_at:'2027-03-05T08:10:00-05:00', delay_ends_at:'2027-03-05T22:10:00-05:00'});
  assert.equal(rules.submitLastDate(delay, R, NY), '2027-06-03');
  const decided = {status:'decided', decision:{at:'2027-04-02T11:00:00-04:00'}};
  assert.equal(rules.appealLastDate(decided, R, NY), '2027-06-01');
  assert.equal(rules.appealOpen(decided, R, '2027-06-01T23:59:59-04:00', NY), true);
  assert.equal(rules.appealOpen(decided, R, '2027-06-02T00:00:00-04:00', NY), false);
  // Across the change of 7 November 2027.
  const autumn = {status:'decided', decision:{at:'2027-10-01T11:00:00-04:00'}};
  assert.equal(rules.appealLastDate(autumn, R, NY), '2027-11-30');
  assert.equal(rules.appealOpen(autumn, R, '2027-11-30T23:59:59-05:00', NY), true);
  assert.equal(rules.appealOpen(autumn, R, '2027-12-01T00:00:00-05:00', NY), false);
  assert.equal(rules.appealOpen({...decided, status:'appealed'}, R, '2027-04-03T00:00:00-04:00', NY), false);
});

test('rules: closed_incomplete and the payout state are derived from the current time', () => {
  const request = {id:'ir-1', respond_by:'2027-04-11T23:59:59-04:00', response:null};
  const waiting = {status:'info_requested', info_requests:[request]};
  assert.equal(rules.claimStatus(waiting, '2027-04-11T23:59:59-04:00'), 'info_requested');
  assert.equal(rules.claimStatus(waiting, '2027-04-12T00:00:00-04:00'), 'closed_incomplete');
  assert.equal(rules.claimStatus({status:'under_review', info_requests:[{...request, response:{}}]}, '2027-05-01T00:00:00-04:00'), 'under_review');
  const decided = {decision:{total_cents:20000, payout_on:'2027-04-09'}, appeal:null};
  assert.equal(rules.payout(decided, '2027-04-08T23:59:59-04:00', NY).payout_state, 'scheduled');
  assert.deepEqual(rules.payout(decided, '2027-04-09T00:00:00-04:00', NY), {amount_cents:20000, payout_on:'2027-04-09', payout_state:'paid'});
  assert.equal(rules.payout({decision:{total_cents:0, payout_on:null}, appeal:null}, '2027-05-01T00:00:00-04:00', NY), null);
  const revised = {...decided, appeal:{outcome:'revised', total_cents:30500, payout_on:'2027-05-27'}};
  assert.deepEqual(rules.payout(revised, '2027-05-20T09:00:00-04:00', NY), {amount_cents:30500, payout_on:'2027-05-27', payout_state:'scheduled'});
});

test('rules: a verified disruption satisfies the carrier notice, and every expense line needs a receipt', () => {
  const docs = [{id:'doc-2', kind:'receipt'}, {id:'doc-3', kind:'receipt'}];
  const lines = [{...line('lodging', 26000), document_id:'doc-2'}, {...line('meals', 4500), document_id:'doc-3'}];
  const c = claim('trip_delay', 'carrier_delay', {delay_starts_at:'2027-03-05T08:10:00-05:00', delay_ends_at:'2027-03-05T22:10:00-05:00', lines, documents:docs});
  const dr1 = {id:'dr-1', kind:'delay', starts_at:'2027-03-05T08:10:00-05:00', ends_at:'2027-03-05T22:10:00-05:00'};
  assert.deepEqual(rules.missingDocuments(c, [dr1], R), []);
  assert.deepEqual(rules.missingDocuments(c, [], R), ['carrier_notice']);
  assert.deepEqual(rules.missingDocuments({...c, documents:[docs[0], {id:'doc-3', kind:'bank_statement'}]}, [dr1], R), ['receipt']);
  // A delay disruption is not a notice for a baggage delay.
  const bag = {...c, type:'baggage_delay', reason:'carrier_baggage_delay', lines:[{...line('essentials', 1000), document_id:'doc-2'}]};
  assert.deepEqual(rules.missingDocuments(bag, [dr1], R), ['carrier_notice']);
  const sick = claim('cancellation', 'sickness_injury', {incident_at:'2027-02-10T12:00:00-05:00', pre_existing:false});
  assert.deepEqual(rules.missingDocuments(sick, [], R), ['cancellation_confirmation', 'medical_statement']);
});

test('rules: decisions: pay_up_to_limit pays categories in the rules\' order; categories pay, pay up to or deny; checks name over_limit and invalid_value', () => {
  const data = structuredClone(seed), cl2 = data.claims[1], at = '2027-04-02T11:00:00-04:00';
  const amounts = result => result.categories.map(x => [x.category, x.claimed_cents, x.approved_cents, x.reason]);
  const check = (basis, payout = '2027-04-09') => rules.checkDecision(cl2, data, basis, payout, at);
  // The plan's trace: $305.00 claimed, $200.00 payable.
  const limit = check({rule:'pay_up_to_limit', reduction_reason:'daily_cap'});
  assert.deepEqual([amounts(limit), limit.total_cents, limit.outcome], [[['lodging', 26000, 20000, 'daily_cap'], ['meals', 4500, 0, 'daily_cap']], 20000, 'partially_approved']);
  code(() => check({categories:[{category:'lodging', action:'pay_up_to', amount_cents:25000, reason:'daily_cap'}, {category:'meals', action:'deny', reason:'daily_cap'}]}), 'over_limit');
  code(() => check({categories:[{category:'lodging', action:'pay', reason:'paid_in_full'}, {category:'meals', action:'pay', reason:'paid_in_full'}]}), 'over_limit');
  const some = check({categories:[{category:'meals', action:'pay', reason:'paid_in_full'}]});
  assert.deepEqual(amounts(some), [['lodging', 26000, 0, 'not_in_decision'], ['meals', 4500, 4500, 'paid_in_full']]);
  assert.equal(check({rule:'deny', denial_reason:'not_covered'}, null).outcome, 'denied');
  // pay_up_to_limit with a claimed total below, at and above payable(): every category in full, or the first that does not fit in part.
  const lines = (...pairs) => pairs.map(([category, amount_cents], i) => ({id:'ln-' + (i + 1), category, traveler_id:'trv-1', amount_cents, date:'2027-03-05', document_id:'doc-2'}));
  const limited = list => rules.decide({...cl2, lines:list}, data, {rule:'pay_up_to_limit', reduction_reason:'daily_cap'});
  assert.deepEqual([limited(lines(['meals', 4500], ['lodging', 10000])).outcome, limited(lines(['meals', 4500], ['lodging', 10000])).total_cents], ['approved', 14500]);
  assert.deepEqual(amounts(limited(lines(['lodging', 15500], ['meals', 4500]))), [['lodging', 15500, 15500, 'paid_in_full'], ['meals', 4500, 4500, 'paid_in_full']]);
  assert.deepEqual(amounts(limited(lines(['meals', 4500], ['local_transport', 3000], ['lodging', 18000]))),
    [['lodging', 18000, 18000, 'paid_in_full'], ['meals', 4500, 2000, 'daily_cap'], ['local_transport', 3000, 0, 'daily_cap']]);
  // A split line and another order give the same category totals.
  assert.deepEqual(amounts(limited(lines(['meals', 4500], ['lodging', 23000], ['lodging', 3000]))), amounts(limit));
  // A refund or credit is subtracted from the prepaid cost it reduces and is never paid itself.
  const credit = {...cl2, type:'cancellation', lines:lines(['prepaid_cost', 240000], ['refund_or_credit', 60000])};
  assert.deepEqual(rules.claimedCategories(credit, R), [{category:'prepaid_cost', claimed_cents:180000}]);
  // invalid_value: both or neither form, a missing reason, a category named twice or not allowed, amount_cents misplaced, payout date.
  code(() => check({rule:'pay_up_to_limit', reduction_reason:'daily_cap', categories:[{category:'meals', action:'deny', reason:'x'}]}), 'invalid_value');
  code(() => check({}), 'invalid_value');
  code(() => check({rule:'pay_up_to_limit'}), 'invalid_value');
  code(() => check({rule:'deny', reduction_reason:'daily_cap'}, null), 'invalid_value');
  code(() => check({categories:[{category:'meals', action:'deny', reason:' '}]}), 'invalid_value');
  code(() => check({categories:[{category:'meals', action:'deny', reason:'a'}, {category:'meals', action:'deny', reason:'b'}]}), 'invalid_value');
  code(() => check({categories:[{category:'essentials', action:'deny', reason:'a'}]}), 'invalid_value');
  code(() => check({categories:[{category:'meals', action:'pay', amount_cents:100, reason:'a'}]}), 'invalid_value');
  code(() => check({rule:'pay_up_to_limit', reduction_reason:'daily_cap'}, null), 'invalid_value');
  code(() => check({rule:'deny', denial_reason:'not_covered'}), 'invalid_value');
  code(() => check({rule:'pay_up_to_limit', reduction_reason:'daily_cap'}, '2027-04-01'), 'invalid_value');
});

test('rules: selectors: a trip matches active policies by departure date, region and traveler; a claim by type and incident date, skipping closed ones', () => {
  const data = structuredClone(seed), at = '2027-03-12T09:00:00-05:00', ids = list => list.map(x => x.id);
  const PT = {departure_on:'2027-03-05', region:'PT'};
  assert.deepEqual(ids(rules.matchTrip(data, PT)), ['pol-3']);
  assert.deepEqual(ids(rules.matchTrip(data, {...PT, traveler_id:'trv-2'})), ['pol-3']);
  assert.deepEqual(ids(rules.matchTrip(data, {...PT, traveler_id:'trv-3'})), []);
  assert.deepEqual(ids(rules.matchTrip(data, {...PT, region:'ES'})), []);
  assert.deepEqual(ids(rules.matchTrip(data, {...PT, departure_on:'2027-03-06'})), []);
  // A second policy for the same trip makes the trip ambiguous until a traveler is named.
  data.policies.push({...structuredClone(data.policies[1]), id:'pol-4', traveler_ids:['trv-3']});
  assert.deepEqual(ids(rules.matchTrip(data, PT)), ['pol-3', 'pol-4']);
  assert.deepEqual(ids(rules.matchTrip(data, {...PT, traveler_id:'trv-3'})), ['pol-4']);
  data.policies[2].status = 'cancelled_free_look';
  assert.deepEqual(ids(rules.matchTrip(data, PT)), ['pol-3']);
  const delay = {trip:PT, type:'trip_delay', incident_on:'2027-03-05'};
  assert.deepEqual(ids(rules.matchClaims(data, delay, at)), ['cl-2']);
  assert.deepEqual(ids(rules.matchClaims(data, {...delay, type:'baggage_delay'}, at)), ['cl-3']);
  assert.deepEqual(ids(rules.matchClaims(data, {...delay, incident_on:'2027-03-06'}, at)), []);
  // A withdrawn claim, and one closed incomplete after an unanswered request, are not open.
  data.claims[1].status = 'withdrawn';
  assert.deepEqual(ids(rules.matchClaims(data, delay, at)), []);
  data.claims[1].status = 'info_requested';
  data.claims[1].info_requests = [{id:'ir-1', kinds:['receipt'], respond_by:'2027-04-11T23:59:59-04:00', response:null}];
  assert.deepEqual(ids(rules.matchClaims(data, delay, at)), ['cl-2']);
  assert.deepEqual(ids(rules.matchClaims(data, delay, '2027-04-12T00:00:00-04:00')), []);
});

test('rules: derive() reads stored records only and never writes', () => {
  const data = structuredClone(seed), before = structuredClone(data), d = derive(data, '2027-06-01T09:00:00-04:00');
  assert.deepEqual([...d.policies].map(([id, x]) => [id, x.phase]), [['pol-1', 'ended'], ['pol-3', 'ended']]);
  assert.deepEqual([...d.claims].map(([id, x]) => [id, x.status, x.appeal_open]), [['cl-1', 'withdrawn', false], ['cl-2', 'submitted', false],
    ['cl-3', 'decided', false]]);
  assert.equal(d.claims.get('cl-3').payout.payout_state, 'paid');
  assert.deepEqual(data, before);
});
