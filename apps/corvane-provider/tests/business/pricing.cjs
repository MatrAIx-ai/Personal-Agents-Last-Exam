'use strict';
// Pricing (src/engine/pricing.cjs) and the two events that store it, claim.processed and
// estimate.decided: T12 (the decision and its price, the date each event prices as of, and an estimate
// from request to expiry beside a claim from submission to its read), T14 (with the deductible and the
// maximum shared across lines and claims, and the plan's benefit year), T15, T19 (the priced shares and
// the names the reads give them), two default rules (a line the annual maximum cuts to zero; what the
// patient owes in every view), the events' errors and the two seeds' stored amounts. Events go through
// the harness like env.apply_event; expected amounts are worked out by hand from the page-state seed's
// figures (tests/fixtures/README.md).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const dates = require('../../src/engine/dates.cjs');
const plan = require('../../src/engine/plan.cjs');
const history = require('../../src/engine/history.cjs');
const totals = require('../../src/engine/totals.cjs');
const pricing = require('../../src/engine/pricing.cjs');
const {fixture, pages, PAGES} = require('../harness.cjs');

const root = path.resolve(__dirname, '../..');
const read = rel => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const AT = '2026-11-19T10:00:00-07:00';
const YEAR_2026 = dates.benefitYearStarting(2026, 1);
const ANNUAL_MAX = 'Annual maximum reached';
const DENIED = ['denied', 0, 0, 0, 0];

const claimOf = (id, memberId, date, lines) => ({id, member_id: memberId, provider_id: 'prov-okafor', date_of_service: date,
  status: 'received', submitted_at: date + 'T16:00:00-07:00', lines});
const estimateOf = (id, memberId, date, lines) => ({id, member_id: memberId, provider_id: 'prov-okafor', planned_date: date,
  status: 'pending', requested_at: '2026-11-10T09:00:00-07:00', lines});
/** A run on the page-state seed at its time, with these received claims, pending estimates and services added. */
function pagesWith({claims = [], estimates = [], services = []} = {}) {
  const seed = read(PAGES.seed);
  seed.claims.push(...claims);
  seed.estimates.push(...estimates);
  seed.services.push(...services);
  return fixture({seed, now: PAGES.now});
}
let serial = 0;
const event = (run, operation, payload, at = AT) => run.event({event_id: 'ev-pricing-' + (++serial), at, operation, payload});
const processClaim = (run, claimId, network, at) => event(run, 'claim.processed', {claim_id: claimId, network}, at);
const decide = (run, estimateId, network, at) => event(run, 'estimate.decided', {estimate_id: estimateId, network}, at);
const claim = (run, id) => run.data.claims.find(c => c.id === id);
const estimate = (run, id) => run.data.estimates.find(e => e.id === id);
const member = (data, id) => data.members.find(m => m.id === id);
/**
 * A line as stored once priced, from [outcome, allowed, deductible, Corvane's payment, patient's
 * share, the reason of a denied line or the note of a paid one].
 */
const stored = (line, [outcome, allowed, deductible, paid, patient, text]) => ({...line, outcome, allowed_cents: allowed,
  deductible_cents: deductible, paid_cents: paid, patient_cents: patient, ...(text ? {[outcome === 'denied' ? 'reason' : 'note']: text} : {})});

test('T12 estimate.decided prices a pending estimate on its planned date and changes no total; a claim on that date gets the same price', () => {
  const lines = [
    {procedure_id: 'cleaning', fee_cents: 11000},            // Sofía's second cleaning of 2026
    {procedure_id: 'cleaning', fee_cents: 11000},            // a third: the line above counts toward two per benefit year
    {procedure_id: 'filling', tooth: '3', fee_cents: 15000}, // the deductible applies
    {procedure_id: 'sealant', tooth: '14', fee_cents: 5000}  // its own rate
  ];
  const inSelect = [['paid', 9000, 0, 9000, 0], DENIED.concat('Limit reached'), ['paid', 14000, 5000, 7200, 6800], ['paid', 4200, 0, 3780, 420]];
  for (const network of ['corvane-select', 'corvane-broad', 'out-of-network']) {
    const run = pagesWith({estimates: [estimateOf('es-35', 'm-0412', '2026-11-17', lines)],
      claims: [claimOf('cl-206', 'm-0412', '2026-11-17', lines)]});
    const used = data => ({history: history.paidLines(data, 'm-0412'), totals: totals.usage(data, member(data, 'm-0412'), YEAR_2026)});
    const before = used(run.data);
    assert.equal(decide(run, 'es-35', network).status, 'committed');
    const decided = estimate(run, 'es-35');
    assert.deepEqual([decided.status, decided.decided_at, decided.network_id], ['answered', AT, network]);
    if (network === 'corvane-select') assert.deepEqual(decided.lines, lines.map((line, i) => stored(line, inSelect[i])));
    assert.deepEqual(used(run.data), before, 'an estimate changes no total and adds no history');
    assert.equal(processClaim(run, 'cl-206', network).status, 'committed');
    assert.deepEqual(claim(run, 'cl-206').lines, decided.lines, network);
  }
});

test('T12 end to end: request, decision and expiry of an estimate; a claim on its planned date reads the same price', () => {
  const visit = {member_id: 'm-0412', provider_id: 'prov-okafor', lines: [
    {procedure_id: 'cleaning', fee_cents: 11000},
    {procedure_id: 'cleaning', fee_cents: 11000},
    {procedure_id: 'filling', tooth: '3', fee_cents: 15000},
    {procedure_id: 'sealant', tooth: '14', fee_cents: 5000}
  ]};
  const ESTIMATE = ['corvane_would_pay_cents', 'patient_would_owe_cents'], CLAIM = ['corvane_paid_cents', 'patient_owes_cents'];
  const priced = (lines, [pay, owe]) => lines.map(l => [l.outcome, l.allowed_cents, l.deductible_cents, l[pay], l[owe], l.reason]);
  const sums = (sum, [pay, owe]) => [sum.fee_cents, sum.allowed_cents, sum.deductible_cents, sum[pay], sum[owe]];
  const run = pages();
  const totalsOnVisit = () => {
    const {version, ...rest} = run.call('totals.get', {member_id: 'm-0412', date: '2026-12-01'});
    return rest;
  };
  const before = totalsOnVisit();

  const requested = run.call('estimates.request', {...visit, planned_date: '2026-12-01'});
  assert.equal(requested.status, 'committed');
  const estimateId = requested.estimate.estimate_id;
  assert.deepEqual([requested.estimate.status, requested.estimate.valid_until, requested.estimate.network], ['pending', null, null]);
  assert.equal(decide(run, estimateId, 'corvane-select').status, 'committed');
  const answered = run.call('estimates.get', {estimate_id: estimateId}).estimate;
  // valid_until: the decision's date in the portal's time zone, 2026-11-19, plus 180 days.
  assert.deepEqual([answered.status, answered.decided_at, answered.valid_until, answered.network.id],
    ['answered', AT, '2027-05-18', 'corvane-select']);
  // The lines of the test above, priced on 2026-12-01 in Corvane Select; the denied line reads its reason and no amounts.
  assert.deepEqual(priced(answered.lines, ESTIMATE), [['paid', 9000, 0, 9000, 0, null], ['denied', null, null, null, null, 'Limit reached'],
    ['paid', 14000, 5000, 7200, 6800, null], ['paid', 4200, 0, 3780, 420, null]]);
  assert.deepEqual(sums(answered.totals, ESTIMATE), [42000, 27200, 5000, 19980, 7220]);
  assert.deepEqual(totalsOnVisit(), before, 'an answered estimate changes no total');

  // The visit on the planned date; Corvane processes the claim under the same network.
  run.advance('2026-12-01T15:00:00-07:00');
  const submitted = run.call('claims.submit', {...visit, date_of_service: '2026-12-01'});
  assert.equal(submitted.status, 'committed');
  const claimId = submitted.claim.claim_id;
  assert.equal(processClaim(run, claimId, 'corvane-select', '2026-12-03T10:00:00-07:00').status, 'committed');
  const processed = run.call('claims.get', {claim_id: claimId}).claim;
  assert.deepEqual([processed.status, processed.network.id], ['processed', 'corvane-select']);
  assert.deepEqual(priced(processed.lines, CLAIM), priced(answered.lines, ESTIMATE));
  assert.deepEqual(sums(processed.totals, CLAIM), sums(answered.totals, ESTIMATE));

  // valid_until is the last day the estimate is valid; it is expired from the next day on.
  const status = () => run.call('estimates.get', {estimate_id: estimateId}).estimate.status;
  run.advance('2027-05-18T23:59:59-07:00');
  assert.equal(status(), 'answered');
  run.advance('2027-05-19T00:00:00-07:00');
  assert.equal(status(), 'expired');
});

test('T12 T14 the events price as of the planned date and the date of service, not the day the event arrives', () => {
  const run = pages();
  // Daniel's estimate for 2027-01-12, decided on 2026-11-19: the 2027 deductible applies, though he has met 2026's.
  const filling = {procedure_id: 'filling', tooth: '22', fee_cents: 15000};
  const estimateId = run.call('estimates.request', {member_id: 'm-0410', provider_id: 'prov-okafor', planned_date: '2027-01-12',
    lines: [filling]}).estimate.estimate_id;
  assert.equal(decide(run, estimateId, 'corvane-select').status, 'committed');
  assert.deepEqual(estimate(run, estimateId).lines, [stored(filling, ['paid', 14000, 5000, 7200, 6800])]);
  // Carmen's claim for 2026-09-30, her last covered day, processed on 2026-11-19, after her coverage ended.
  const visit = [{procedure_id: 'periodic-exam', fee_cents: 7500}, {procedure_id: 'implant', tooth: '3', fee_cents: 320000}];
  const claimId = run.call('claims.submit', {member_id: 'm-0411', provider_id: 'prov-okafor', date_of_service: '2026-09-30',
    lines: visit}).claim.claim_id;
  assert.equal(processClaim(run, claimId, 'corvane-select', '2026-11-19T11:00:00-07:00').status, 'committed');
  assert.deepEqual(claim(run, claimId).lines, [stored(visit[0], ['paid', 5500, 0, 5500, 0]),
    stored(visit[1], DENIED.concat('Not a covered service'))]);
});

test('T14 a claim priced under each network: allowed amount, deductible, percentage, half-up rounding and the annual maximum\'s cap', () => {
  const lines = [
    {procedure_id: 'filling', tooth: '3', fee_cents: 12355},
    {procedure_id: 'root-canal-molar', tooth: '19', fee_cents: 99003},
    {procedure_id: 'crown', tooth: '19', fee_cents: 130000}
  ];
  // Sofía (m-0412) before the claim, in 2026: annual maximum used $90.00, deductible paid $0.00 (family $50.00).
  // Allowed = the lesser of fee and plan; line 1 takes the deductible left; Corvane pays floor((rest × % + 50) / 100).
  // In cents:
  const cases = {
    // 7355 × 80% = 5884; 95000 × 80%; 105000 × 50% fits in the 59116 left.
    'corvane-select': [[['paid', 12355, 5000, 5884, 6471], ['paid', 95000, 0, 76000, 19000], ['paid', 105000, 0, 52500, 52500]],
      {annual_max_used_cents: 143384, deductible_paid_member_cents: 5000, deductible_paid_family_cents: 10000}],
    // 4855 × 70% = 3398.5 -> 3399 (half up); 99003 × 70% = 69302.1 -> 69302; 57500 is capped at the 43299 left.
    'corvane-broad': [[['paid', 12355, 7500, 3399, 8956], ['paid', 99003, 0, 69302, 29701], ['paid', 115000, 0, 43299, 71701, ANNUAL_MAX]],
      {annual_max_used_cents: 125000, deductible_paid_member_cents: 7500, deductible_paid_family_cents: 12500}],
    // 2355 × 60% = 1413; 99003 × 60% = 59401.8 -> 59402; 52000 is capped at the 30185 left.
    'out-of-network': [[['paid', 12355, 10000, 1413, 10942], ['paid', 99003, 0, 59402, 39601], ['paid', 130000, 0, 30185, 99815, ANNUAL_MAX]],
      {annual_max_used_cents: 100000, deductible_paid_member_cents: 10000, deductible_paid_family_cents: 15000}]
  };
  for (const [network, [prices, usage]] of Object.entries(cases)) {
    const run = pagesWith({claims: [claimOf('cl-206', 'm-0412', '2026-11-17', lines)]});
    assert.equal(processClaim(run, 'cl-206', network).status, 'committed');
    const processed = claim(run, 'cl-206');
    assert.deepEqual([processed.status, processed.processed_at, processed.network_id], ['processed', AT, network]);
    assert.deepEqual(processed.lines, lines.map((line, i) => stored(line, prices[i])), network);
    // W5: the paid lines join the history, the annual maximum used and the deductible paid.
    const joined = history.paidLines(run.data, 'm-0412').filter(l => l.source.id === 'cl-206');
    assert.deepEqual(joined.map(l => [l.date, l.procedure_id, l.tooth, l.paid_cents]),
      lines.map((line, i) => ['2026-11-17', line.procedure_id, line.tooth, prices[i][3]]));
    assert.deepEqual(totals.usage(run.data, member(run.data, 'm-0412'), YEAR_2026), {...usage, ortho_lifetime_paid_cents: 90000}, network);
  }
});

test('T14 the family deductible one line takes is gone for the next line of the same claim', () => {
  // Three more 2026 services carry $50.00 of deductible each, so the Peña family has paid $200.00 of Corvane
  // Broad's $225.00 family deductible: $25.00 is left, less than the $75.00 Sofía has left of her own.
  const service = (id, memberId) => ({id, member_id: memberId, date: '2026-05-01', procedure_id: 'filling', tooth: '30',
    allowed_cents: 14000, paid_cents: 7200, deductible_cents: 5000});
  const lines = [{procedure_id: 'filling', tooth: '4', fee_cents: 16000}, {procedure_id: 'filling', tooth: '5', fee_cents: 16000}];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0412', '2026-11-17', lines)],
    services: [service('sv-3001', 'm-0411'), service('sv-3002', 'm-0413'), service('sv-3003', 'm-0414')]});
  assert.equal(processClaim(run, 'cl-206', 'corvane-broad').status, 'committed');
  // Line 1: the $25.00, then 13000 × 70%. Line 2: no deductible left, 15500 × 70%.
  assert.deepEqual(claim(run, 'cl-206').lines, [stored(lines[0], ['paid', 15500, 2500, 9100, 6400]),
    stored(lines[1], ['paid', 15500, 0, 10850, 4650])]);
});

test('T14 a line takes at most its allowed amount of the deductible; the rest is left for the next line', () => {
  // Sofía out of network: $100.00 of deductible left.
  const lines = [{procedure_id: 'filling', tooth: '7', fee_cents: 6000}, {procedure_id: 'filling', tooth: '8', fee_cents: 16000}];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0412', '2026-11-17', lines)]});
  assert.equal(processClaim(run, 'cl-206', 'out-of-network').status, 'committed');
  // Line 1: all of its $60.00 goes to the deductible, and Corvane pays nothing. Line 2: the $40.00 left, then 12000 × 60%.
  assert.deepEqual(claim(run, 'cl-206').lines, [stored(lines[0], ['paid', 6000, 6000, 0, 6000]),
    stored(lines[1], ['paid', 16000, 4000, 7200, 8800])]);
});

test('T14 what is left counts every paid line of the benefit year, dated before or after the claim: the claim processed first is paid first', () => {
  // Grace (m-0520) in Corvane Select: $200.00 of the $1,200.00 maximum left in the year from 2026-07-01, deductible met.
  const filling = tooth => [{procedure_id: 'filling', tooth, fee_cents: 16000}];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0520', '2026-11-17', filling('3')),
    claimOf('cl-207', 'm-0520', '2026-11-10', filling('14'))]});
  assert.equal(processClaim(run, 'cl-206', 'corvane-select').status, 'committed');
  assert.equal(processClaim(run, 'cl-207', 'corvane-select').status, 'committed');
  // cl-206: 14000 × 80% = 11200 leaves 8800, which caps the earlier-dated cl-207.
  assert.deepEqual(claim(run, 'cl-206').lines, [stored(filling('3')[0], ['paid', 14000, 0, 11200, 2800])]);
  assert.deepEqual(claim(run, 'cl-207').lines, [stored(filling('14')[0], ['paid', 14000, 0, 8800, 5200, ANNUAL_MAX])]);
});

test('T14 the benefit year starts in the plan\'s month: a Varrow claim of 2026-06-30 counts in the year from 2025-07-01', () => {
  // Grace in that year: $158.00 of Corvane Broad's $1,000.00 maximum used and no deductible paid. A calendar year 2026
  // would hold her payments of July to September, which used the whole maximum and met the deductible.
  const lines = [{procedure_id: 'filling', tooth: '3', fee_cents: 16000}];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0520', '2026-06-30', lines)]});
  assert.equal(processClaim(run, 'cl-206', 'corvane-broad').status, 'committed');
  // The $50.00 deductible, then 10500 × 80%.
  assert.deepEqual(claim(run, 'cl-206').lines, [stored(lines[0], ['paid', 15500, 5000, 8400, 7100])]);
});

test('T15 a line that fails a check is denied with the lookup\'s reason: frequency, age and a service that is not covered', () => {
  const lines = [
    {procedure_id: 'cleaning', fee_cents: 11000},             // Daniel's third cleaning of 2026: two per benefit year
    {procedure_id: 'sealant', tooth: '2', fee_cents: 5500},   // he is 42: under age 16 only
    {procedure_id: 'implant', tooth: '3', fee_cents: 320000}, // the plan has no rule
    {procedure_id: 'periodic-exam', fee_cents: 7500}          // his second exam of 2026: paid
  ];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0410', '2026-11-17', lines)]});
  const lookup = (memberId, date, network, asked) => run.call('procedures.lookup', {member_id: memberId, date, network,
    lines: asked.map(({procedure_id, tooth}) => ({procedure_id, ...(tooth ? {tooth} : {})}))});
  const claimLookup = lookup('m-0410', '2026-11-17', 'corvane-select', lines);
  const crown = {procedure_id: 'crown', tooth: '3', fee_cents: 130000};
  const estimateLookup = lookup('m-0521', '2026-12-10', 'corvane-broad', [crown]);
  const before = history.paidLines(run.data, 'm-0410');

  assert.equal(processClaim(run, 'cl-206', 'corvane-select').status, 'committed');
  const denied = claim(run, 'cl-206').lines;
  assert.deepEqual(denied, lines.map((line, i) => stored(line, [DENIED.concat('Limit reached'), DENIED.concat('Outside age limit'),
    DENIED.concat('Not a covered service'), ['paid', 5500, 0, 5500, 0]][i])));
  const after = history.paidLines(run.data, 'm-0410');
  assert.deepEqual(after.filter(l => l.source.id === 'cl-206').map(l => l.procedure_id), ['periodic-exam'], 'denied lines join no history');
  assert.equal(after.length, before.length + 1);
  // An estimate line shows the same reasons: Owain's crown falls in his 12-month waiting period.
  assert.equal(decide(run, 'es-31', 'corvane-broad').status, 'committed');
  assert.deepEqual(estimate(run, 'es-31').lines, [stored(crown, DENIED.concat('Waiting period'))]);
  // procedures.lookup for the same member, date and network, asked before the claim was processed, gives the same reasons.
  const reason = line => (line.answer === 'not_covered' ? line.answer_text : line.not_payable_reason);
  assert.deepEqual(claimLookup.lines.map(reason), denied.map(line => line.reason ?? null));
  assert.deepEqual(estimateLookup.lines.map(reason), ['Waiting period']);
});

test('T19 deductible met, maximum not reached: Corvane pays the rate of the allowed amount, the patient the rest, each read under its own name', () => {
  const filling = {procedure_id: 'filling', tooth: '20', fee_cents: 16500};
  const sealant = {procedure_id: 'sealant', tooth: '14', fee_cents: 5500};
  const run = pagesWith({estimates: [estimateOf('es-35', 'm-0410', '2026-12-01', [filling]), estimateOf('es-36', 'm-0412', '2026-12-01', [sealant])]});
  const data = run.data, version = data.plans.find(p => p.id === 'plan-tessaline').versions[0];
  const rate = (view, id) => plan.corvanePct(version, view, data.procedures.find(p => p.id === id));
  // Filling: 80% in Corvane Select, its category's rate. Sealant: 80% in Corvane Broad, its own rate in a category paid at 100%.
  assert.deepEqual([rate('corvane-select', 'filling'), version.views['corvane-select'].category_pct.basic], [80, 80]);
  assert.deepEqual([rate('corvane-broad', 'sealant'), version.views['corvane-broad'].category_pct.preventive], [80, 100]);
  const left = totals.remaining(version.views['corvane-select'], totals.usage(data, member(data, 'm-0410'), YEAR_2026));
  assert.equal(left.deductible_remaining_cents, 0, 'Daniel has met his deductible in Corvane Select');
  assert.ok(left.annual_max_remaining_cents > 14000);

  assert.equal(processClaim(run, 'cl-204', 'corvane-select').status, 'committed');
  assert.equal(decide(run, 'es-35', 'corvane-select').status, 'committed');
  assert.equal(decide(run, 'es-36', 'corvane-broad').status, 'committed');
  const shares = line => [line.allowed_cents, line.deductible_cents, line.paid_cents, line.patient_cents];
  // Corvane: 80% of $140.00 = $112.00; the patient: the other 20%, $28.00.
  assert.deepEqual(shares(claim(run, 'cl-204').lines[0]), [14000, 0, 11200, 2800], 'Corvane paid, patient owes');
  assert.deepEqual(shares(estimate(run, 'es-35').lines[0]), [14000, 0, 11200, 2800], 'Corvane would pay, patient would owe');
  // Corvane: 80% of $48.00 = $38.40, not the category's 100%; the patient $9.60.
  assert.deepEqual(shares(estimate(run, 'es-36').lines[0]), [4800, 0, 3840, 960]);

  // The reads: a claim returns the two shares as corvane_paid_cents and patient_owes_cents, an estimate as
  // corvane_would_pay_cents and patient_would_owe_cents, on the line, in the totals and on the list row.
  const named = (row, pay, owe) => [row[pay], row[owe]];
  const claimRead = run.call('claims.get', {claim_id: 'cl-204'}).claim;
  const claimRow = run.call('claims.list').claims.find(c => c.claim_id === 'cl-204');
  for (const row of [claimRead.lines[0], claimRead.totals, claimRow]) {
    assert.deepEqual(named(row, 'corvane_paid_cents', 'patient_owes_cents'), [11200, 2800]);
  }
  for (const [id, amounts] of [['es-35', [11200, 2800]], ['es-36', [3840, 960]]]) {
    const estimateRead = run.call('estimates.get', {estimate_id: id}).estimate;
    const estimateRow = run.call('estimates.list').estimates.find(e => e.estimate_id === id);
    for (const row of [estimateRead.lines[0], estimateRead.totals, estimateRow]) {
      assert.deepEqual(named(row, 'corvane_would_pay_cents', 'patient_would_owe_cents'), amounts, id);
    }
  }
});

test('default rule 1: a line the annual maximum cuts to zero is paid $0.00 with "Annual maximum reached", the patient owes the allowed amount, and it counts toward its limit', () => {
  // Grace (m-0520) has used her whole $1,000.00 Corvane Broad maximum in the benefit year from 2026-07-01.
  const visit = [{procedure_id: 'bitewing-xrays', fee_cents: 8000}, {procedure_id: 'periodic-exam', fee_cents: 7500}];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0520', '2026-11-10', visit), claimOf('cl-207', 'm-0520', '2026-11-17', visit)]});
  assert.equal(processClaim(run, 'cl-206', 'corvane-broad').status, 'committed');
  assert.deepEqual(claim(run, 'cl-206').lines,
    [stored(visit[0], ['paid', 6500, 0, 0, 6500, ANNUAL_MAX]), stored(visit[1], ['paid', 6000, 0, 0, 6000, ANNUAL_MAX])]);
  assert.deepEqual(history.paidLines(run.data, 'm-0520').filter(l => l.source.id === 'cl-206').map(l => [l.procedure_id, l.paid_cents]),
    [['bitewing-xrays', 0], ['periodic-exam', 0]], 'the lines are paid lines of the history');
  // Bitewings: one per benefit year; exams: two, the other one on 2026-09-09.
  assert.equal(processClaim(run, 'cl-207', 'corvane-broad').status, 'committed');
  assert.deepEqual(claim(run, 'cl-207').lines, visit.map(line => stored(line, DENIED.concat('Limit reached'))));
});

test('default rule 1: a line the maximum cuts to $0.00 counts toward the limit of a later line in the same claim', () => {
  // Grace, Corvane Broad, maximum used up; bitewing X-rays: one per benefit year.
  const visit = [{procedure_id: 'bitewing-xrays', fee_cents: 8000}, {procedure_id: 'bitewing-xrays', fee_cents: 8000}];
  const run = pagesWith({claims: [claimOf('cl-206', 'm-0520', '2026-11-17', visit)]});
  assert.equal(processClaim(run, 'cl-206', 'corvane-broad').status, 'committed');
  assert.deepEqual(claim(run, 'cl-206').lines, [stored(visit[0], ['paid', 6500, 0, 0, 6500, ANNUAL_MAX]),
    stored(visit[1], DENIED.concat('Limit reached'))]);
});

test('default rule 2: in every view the patient owes the allowed amount less what Corvane pays; the fee above the allowed amount is not counted', () => {
  // Daniel (m-0410) in 2026 has paid $50.00 toward the deductible.
  const lines = [{procedure_id: 'periodic-exam', fee_cents: 9000}, {procedure_id: 'filling', tooth: '3', fee_cents: 25000}];
  const cases = {
    'corvane-select': [['paid', 5500, 0, 5500, 0], ['paid', 14000, 0, 11200, 2800]],
    'corvane-broad': [['paid', 6000, 0, 6000, 0], ['paid', 15500, 2500, 9100, 6400]],
    'out-of-network': [['paid', 7500, 0, 6000, 1500], ['paid', 19000, 5000, 8400, 10600]]
  };
  for (const [network, prices] of Object.entries(cases)) {
    const run = pagesWith({claims: [claimOf('cl-206', 'm-0410', '2026-11-17', lines)]});
    assert.equal(processClaim(run, 'cl-206', network).status, 'committed');
    const priced = claim(run, 'cl-206').lines;
    assert.deepEqual(priced, lines.map((line, i) => stored(line, prices[i])), network);
    for (const line of priced) {
      assert.equal(line.patient_cents, line.allowed_cents - line.paid_cents, network);
      assert.ok(line.patient_cents < line.fee_cents - line.paid_cents, network);
    }
  }
});

test('T11 T14 an orthodontic line is capped by the orthodontic lifetime maximum left and leaves the annual maximum alone', () => {
  const data = read(PAGES.seed);
  // Sofía, in Corvane Select: $1,490.00 of the $1,500.00 annual maximum used in 2026, $900.00 of the $1,500.00 orthodontic one.
  data.services.push({id: 'sv-2099', member_id: 'm-0412', date: '2026-03-02', procedure_id: 'root-canal-molar', tooth: '30',
    allowed_cents: 175000, paid_cents: 140000, deductible_cents: 0});
  const unchanged = JSON.stringify(data);
  const priced = pricing.price(data, member(data, 'm-0412'), 'corvane-select', '2026-11-17', [{procedure_id: 'ortho-treatment', fee_cents: 45000},
    {procedure_id: 'ortho-treatment', fee_cents: 300000}, {procedure_id: 'cleaning', fee_cents: 11000}]);
  const paid = (allowed, pay, note = null) => ({outcome: 'paid', allowed_cents: allowed, deductible_cents: 0, paid_cents: pay,
    patient_cents: allowed - pay, reason: null, note});
  assert.deepEqual(priced, [paid(45000, 22500), paid(300000, 37500, 'ortho_max'), paid(9000, 1000, 'annual_max')]);
  assert.equal(JSON.stringify(data), unchanged, 'pricing changes nothing in data');
});

test('T13 T16 the pricing events: an unknown ID is not_found, a network outside the plan invalid_input, whatever the status', () => {
  const run = pagesWith();
  const before = run.data, version = run.version;
  const views = list => "The network corvane-gold is not one of this plan's views: " + list + ', out-of-network.';
  const refused = [
    [processClaim(run, 'cl-999', 'corvane-select'), 'not_found', 'No claim has the ID cl-999.'],
    [decide(run, 'es-99', 'corvane-select'), 'not_found', 'No estimate has the ID es-99.'],
    [processClaim(run, 'cl-204', 'corvane-gold'), 'invalid_input', views('corvane-select, corvane-broad')],
    [decide(run, 'es-31', 'corvane-gold'), 'invalid_input', views('corvane-broad, corvane-select')],
    [processClaim(run, 'cl-205', 'corvane-gold'), 'invalid_input', views('corvane-select, corvane-broad')],
    [decide(run, 'es-32', 'corvane-gold'), 'invalid_input', views('corvane-select, corvane-broad')]
  ];
  for (const [result, status, message] of refused) assert.deepEqual([result.status, result.message, result.applied], [status, message, false]);
  assert.deepEqual([run.data, run.version], [before, version]);
  // A claim or an estimate that is no longer open: the event commits and changes nothing.
  for (const result of [processClaim(run, 'cl-201', 'corvane-broad'), processClaim(run, 'cl-205', 'corvane-select'),
    decide(run, 'es-32', 'out-of-network'), decide(run, 'es-33', 'corvane-select')]) assert.equal(result.status, 'committed');
  assert.deepEqual(run.data, before);
});

test('T12 T14 seed amounts: every processed claim and answered estimate of both seeds reprices to its stored lines', () => {
  const PRICED = ['outcome', 'allowed_cents', 'deductible_cents', 'paid_cents', 'patient_cents', 'reason', 'note'];
  const kinds = [
    {list: 'claims', done: 'processed', open: 'received', at: 'processed_at', operation: 'claim.processed', key: 'claim_id'},
    {list: 'estimates', done: 'answered', open: 'pending', at: 'decided_at', operation: 'estimate.decided', key: 'estimate_id'}
  ];
  const repriced = [];
  for (const file of ['fixtures/minimal.json', PAGES.seed]) {
    for (const {list, done, open, at, operation, key} of kinds) {
      for (const decided of read(file)[list].filter(x => x.status === done)) {
        // The seed as it was just before the decision: this claim or estimate open, its lines unpriced.
        const seed = read(file);
        const reopened = seed[list].find(x => x.id === decided.id);
        reopened.status = open;
        delete reopened[at];
        delete reopened.network_id;
        for (const line of reopened.lines) for (const k of PRICED) delete line[k];
        const run = fixture({seed, now: decided[at]});
        assert.equal(event(run, operation, {[key]: decided.id, network: decided.network_id}, decided[at]).status, 'committed', decided.id);
        assert.deepEqual(run.data[list].find(x => x.id === decided.id), decided, file + ' ' + decided.id);
        repriced.push(decided.id);
      }
    }
  }
  assert.deepEqual(repriced, ['cl-101', 'cl-201', 'cl-202', 'cl-203', 'es-32', 'es-34']);
});
