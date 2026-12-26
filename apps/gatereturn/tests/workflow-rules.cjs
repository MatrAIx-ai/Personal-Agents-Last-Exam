'use strict';

// W1-W4 rules and rejection paths. business.test.cjs loads this module, so the
// public verifier's standalone business stage runs it with the package files only.
const assert = require('node:assert/strict');
const {test} = require('node:test');
const {fixture} = require('./harness.cjs');
const {workflow, verifyUmbrella} = require('../examples/flows.cjs');
const {scenarios} = require('../fixtures/scenarios.json');
const baseline = require('../fixtures/minimal.json');

const umbrella = scenarios['umbrella-owner'];
const headphones = scenarios['headphones-shipping'];
const at = (day, time) => `2027-02-0${day}T${time}:00-08:00`;
const on = (date, time) => date + 'T' + time + ':00-08:00';
// The scenario umbrellas were turned in on Mon, Feb 1, 1:00 PM desk time and are held 30 days: until Wed, Mar 3, 1:00 PM.
const HOLD_DAY = '2027-03-03';
const iso = value => new Date(value).toISOString();
const pickup = (report_id, method, collector_id, pickup_window, action = 'arrange') =>
  ({action, report_id, method, collector_id, pickup_window});

function newFlow() {
  const {agent, infra} = fixture();
  return workflow(agent, infra);
}

async function verifiedUmbrella() {
  const flow = newFlow();
  const {reportId} = await verifyUmbrella(flow, umbrella);
  return {flow, reportId};
}

async function rejected(flow, name, args, status, reason) {
  const before = await flow.snapshot();
  const result = await flow.write(name, args);
  assert.equal(result.status, status, JSON.stringify(result));
  if (reason) assert.match(result.message, reason);
  const after = await flow.snapshot();
  assert.deepEqual(after.version, before.version);
  assert.deepEqual(after.snapshot.data, before.snapshot.data);
}

// W1 file, route, correct and withdraw

test('W1 filing routes an onboard loss to the airline desk and desks.list publishes the desk rules', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', {...umbrella, location: {kind: 'onboard', area: 'On Board the Aircraft', details: 'Seat 14C, overhead bin'}});
  assert.equal((await flow.report(reportId)).desk_id, 'airline');
  const {desks} = await flow.read('desks.list');
  assert.deepEqual(desks.map(({id, opens, closes, dispatch, fee_cents, offset}) => [id, opens, closes, dispatch, fee_cents, offset]),
    [['terminal', 8, 18, 14, 1295, '-08:00'], ['airline', 8, 18, 15, 1595, '-08:00']]);
  // The terminal desk is SEA's Airport Lost and Found as its page was published on or before the virtual date.
  const terminal = desks.find(row => row.id === 'terminal');
  assert.equal(terminal.name, 'Airport Lost and Found');
  assert.match(terminal.source.page, /portseattle\.org\/services-amenities\/lost-and-found/);
  assert.ok(terminal.source.published_on <= '2027-02-02' && terminal.closed_days.includes('Thanksgiving') && terminal.drop_boxes.length >= 6);
  assert.equal(terminal.hold_min_days, 30);
  assert.equal(desks.find(row => row.id === 'airline').source, null);
});

test('W1 report changes reject an invalid loss window, a transfer without referral and a location outside the referral desk', async () => {
  const flow = newFlow();
  const filing = {action: 'file', category: 'umbrella', location: umbrella.location, description: 'Navy umbrella.'};
  await rejected(flow, 'reports.preview', {...filing, loss_window: {start: at(2, '07:00'), end: at(3, '09:00')}}, 'invalid_loss_window');
  await rejected(flow, 'reports.preview', {...filing, loss_window: {start: at(1, '09:00'), end: at(1, '08:00')}}, 'invalid_loss_window');
  const umbrellaId = await flow.file('umbrella', umbrella);
  await rejected(flow, 'reports.preview', {action: 'transfer', report_id: umbrellaId}, 'report_unavailable', /referral/);
  const headphonesId = await flow.file('headphones', headphones);
  await flow.event(headphones.events.referral);
  await rejected(flow, 'reports.preview', {action: 'transfer', report_id: headphonesId,
    location: {kind: 'terminal', area: 'Food court'}}, 'invalid_location');
});

test('W1 a withdrawn report rejects amendment, proof and later desk replies without changing state', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  await flow.confirm('reports', {action: 'withdraw', report_id: reportId});
  await rejected(flow, 'reports.preview', {action: 'amend', report_id: reportId, description: 'Corrected.'}, 'report_unavailable');
  await rejected(flow, 'reports.preview', {action: 'withdraw', report_id: reportId}, 'report_unavailable');
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable');
  await flow.reject(umbrella.events.candidates, /superseded or the report is closed/);
  assert.equal((await flow.report(reportId)).status, 'withdrawn');
});

// W2 private ownership review

test('W2 proof requires current candidates, a single pending review and nonblank fields of the item category', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable');
  await flow.event(umbrella.events.candidates);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: {serial_number: 'SN-1'}}, 'invalid_proof');
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: {distinctive_marking: '   '}}, 'invalid_proof');
  await flow.proof(reportId, umbrella.proof);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable');
  assert.deepEqual((await flow.report(reportId)).claims.map(row => row.status), ['pending']);
});

test('W2 a replacement candidate reply supersedes the pending review and its scheduled decision', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  await flow.event(umbrella.events.candidates);
  await flow.proof(reportId, umbrella.proof);
  const replacement = structuredClone(umbrella.events.candidates);
  Object.assign(replacement, {event_id: 'umbrella-candidates-replaced', at: at(2, '08:20')});
  replacement.payload.item_ids = ['item-01'];
  await flow.event(replacement);
  const [claim] = (await flow.report(reportId)).claims;
  assert.deepEqual([claim.status, claim.reason], ['superseded', 'desk_response_changed']);
  await flow.reject(umbrella.events.review, /superseded/);
});

test('W2 a fully matching item whose hold has ended is declined and the report stays open', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  await flow.event(umbrella.events.candidates);
  await flow.proof(reportId, umbrella.proof);
  const late = structuredClone(umbrella.events.review);
  Object.assign(late, {event_id: 'umbrella-review-after-hold', at: on('2027-03-04', '09:00')});
  await flow.event(late);
  const report = await flow.report(reportId);
  assert.deepEqual([report.status, report.claims[0].status, report.claims[0].reason], ['open', 'declined', 'item_unavailable']);
  assert.equal((await flow.snapshot()).snapshot.data.items.find(item => item.id === 'item-01').reserved_report_id, undefined);
});

test('W2 desk events reject candidates from another desk and missing, mismatched or reused intake records', async () => {
  const flow = newFlow();
  await flow.file('umbrella', umbrella);
  const otherDesk = structuredClone(umbrella.events.candidates);
  otherDesk.payload.item_ids = ['item-05'];
  await flow.reject(otherDesk, /assigned desk/);
  const intake = {event_id: 'terminal-intake-10', at: at(2, '08:05'), operation: 'gatereturn.item_received',
    payload: {item_id: 'item-10', desk_id: 'terminal', category: 'umbrella', color: 'red', intake_evidence_id: 'proof-07'}};
  await flow.reject(intake, /intake evidence/);
  await flow.reject({...intake, event_id: 'terminal-intake-missing', payload: {...intake.payload, intake_evidence_id: 'proof-none'}},
    /intake evidence/);
  await flow.reject({...intake, event_id: 'terminal-intake-reused', payload: {...intake.payload, item_id: 'item-01'}}, /already in use/);
});

test('W2 and W3 seed validation rejects an unknown delegate and intake evidence of another category', () => {
  const unknownDelegate = structuredClone(baseline);
  unknownDelegate.accounts.find(row => row.id === baseline.account_id).delegate_ids = ['person-99'];
  assert.throws(() => fixture(unknownDelegate), {code: 'invalid_seed', message: /Unknown delegate/});
  const mismatched = structuredClone(baseline);
  const [item] = mismatched.items;
  item.intake_evidence_id = mismatched.intake_evidence.find(row => row.category !== item.category).id;
  assert.throws(() => fixture(mismatched), {code: 'invalid_seed', message: /intake evidence/});
});

// W3 return options and arrangements

test('W3 return options list the owner, the allowlisted delegate, pickup windows and address reasons', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  let options = (await flow.report(reportId)).return_options;
  assert.deepEqual(options.collectors.map(row => [row.id, row.method]), [['person-01', 'personal'], ['person-02', 'delegate']]);
  assert.equal(options.pickup_windows.length, 3);
  assert.deepEqual(options.pickup_windows[0], {start: iso(at(2, '09:00')), end: iso(at(2, '18:00'))});
  const reasons = () => Object.fromEntries(options.addresses.map(row => [row.address.id, row.reason]));
  assert.deepEqual(reasons(), {hotel: 'address_expires_before_arrival', home: null, international: 'domestic_shipping_only'});
  await rejected(flow, 'returns.preview', {action: 'arrange', report_id: reportId, method: 'shipping', address_id: 'international'},
    'return_unavailable', /domestic_shipping_only/);

  await flow.advance(on(HOLD_DAY, '09:00'));
  options = (await flow.report(reportId)).return_options;
  assert.deepEqual(options.pickup_windows, [{start: iso(on(HOLD_DAY, '09:00')), end: iso(on(HOLD_DAY, '13:00'))}]);
  assert.deepEqual(reasons(), {hotel: 'address_inactive', home: 'dispatch_after_hold', international: 'domestic_shipping_only'});
});

test('W3 collector authorization rejects a person outside the allowlist and a mismatched method', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  for (const [method, person] of [['delegate', 'person-03'], ['personal', 'person-02'], ['delegate', 'person-01']]) {
    await rejected(flow, 'returns.preview', pickup(reportId, method, person, umbrella.pickup_window), 'return_unavailable',
      /eligible collector/);
  }
  assert.deepEqual((await flow.report(reportId)).arrangements, []);
});

test('W3 a pickup window must start in the future and fit desk hours and the hold deadline', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  const windows = [{start: at(2, '08:30'), end: at(2, '09:30')}, {start: at(2, '17:30'), end: at(2, '18:30')},
    {start: on(HOLD_DAY, '12:30'), end: on(HOLD_DAY, '13:30')}];
  for (const window of windows) {
    await rejected(flow, 'returns.preview', pickup(reportId, 'personal', 'person-01', window), 'return_unavailable', /pickup window/);
  }
});

test('W3 arrange, replace and cancel follow the single active arrangement', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await rejected(flow, 'returns.preview', {action: 'cancel', report_id: reportId}, 'return_unavailable', /no active arrangement/);
  await rejected(flow, 'returns.preview', pickup(reportId, 'personal', 'person-01', umbrella.pickup_window, 'replace'),
    'return_unavailable', /no active arrangement/);
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await rejected(flow, 'returns.preview', pickup(reportId, 'personal', 'person-01', umbrella.pickup_window), 'return_unavailable',
    /Replace or cancel/);
});

test('W3 a lapsed pickup window reads needs_action, rejects handoff and accepts a replacement before the hold ends', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.advance(at(2, '10:31'));
  const [lapsed] = (await flow.report(reportId)).arrangements;
  assert.deepEqual([lapsed.status, lapsed.reason], ['needs_action', 'pickup_window_ended']);
  const late = structuredClone(umbrella.events.owner);
  Object.assign(late, {event_id: 'umbrella-owner-after-window', at: at(2, '10:45')});
  await flow.reject(late, /pickup_window_ended/);
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')}, 'replace');
  assert.deepEqual((await flow.report(reportId)).arrangements.map(row => row.status), ['replaced', 'active']);
});

test('W3 no arrangement can be previewed once the hold has ended', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.advance(on(HOLD_DAY, '13:00'));
  const report = await flow.report(reportId);
  assert.equal(report.status, 'expired');
  assert.equal(report.return_options, undefined);
  await rejected(flow, 'returns.preview', pickup(reportId, 'personal', 'person-01', {start: on(HOLD_DAY, '14:00'), end: on(HOLD_DAY, '15:00')}),
    'return_unavailable', /still be held/);
  await rejected(flow, 'returns.preview', {action: 'arrange', report_id: reportId, method: 'shipping', address_id: 'home'},
    'return_unavailable', /still be held/);
});

test('W3 confirmation rechecks current state and a consumed preview cannot be confirmed again', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  const older = await flow.write('returns.preview', pickup(reportId, 'personal', 'person-01', umbrella.pickup_window));
  assert.equal(older.status, 'committed');
  await flow.collect(reportId, 'delegate', 'person-02', umbrella.pickup_window);
  await rejected(flow, 'returns.confirm', {preview_id: older.preview_id}, 'stale_preview', /changed/);
  assert.equal((await flow.report(reportId)).arrangements.length, 1);
  const cancel = await flow.write('returns.preview', {action: 'cancel', report_id: reportId});
  assert.equal((await flow.write('returns.confirm', {preview_id: cancel.preview_id})).status, 'committed');
  await rejected(flow, 'returns.confirm', {preview_id: cancel.preview_id}, 'stale_preview', /current preview/);
});

// W4 custody, notices and expiry

test('W4 handoff events reject dispatch of a pickup and collection outside the authorized window', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '10:30'), end: at(2, '12:00')});
  const dispatch = structuredClone(umbrella.events.owner);
  dispatch.event_id = 'umbrella-dispatch-for-pickup';
  dispatch.payload = {...dispatch.payload, stage: 'dispatched', shipment_ref: '781256940318'};
  delete dispatch.payload.collector_id;
  await flow.reject(dispatch, /for pickup/);
  await flow.reject({...umbrella.events.owner, event_id: 'umbrella-owner-early'}, /pickup time/);
  await flow.event({...umbrella.events.owner, event_id: 'umbrella-owner-in-window', at: at(2, '10:45')});
  assert.equal((await flow.report(reportId)).resolution, 'collected');
});

test('W4 notices record each step of an owner pickup for the report owner', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.event(umbrella.events.owner);
  const {notices} = await flow.read('notices.list', {report_id: reportId});
  assert.deepEqual(notices.map(row => row.type),
    ['report_file', 'desk_candidates', 'proof_submitted', 'claim_approved', 'return_arranged', 'return_collected']);
  assert.ok(notices.every(row => row.account_id === baseline.account_id && row.report_id === reportId));
});

test('W4 an expired hold marks the active arrangement expired', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.advance(on(HOLD_DAY, '13:00'));
  const [arrangement] = (await flow.report(reportId)).arrangements;
  assert.deepEqual([arrangement.status, arrangement.reason], ['expired', 'hold_expired']);
});

// Review 6121611965 follow-ups: reused intake evidence, desk-consistent locations, reference-form fields,
// readable notices, paging and the account read.

test('W2 an intake event and a seed reject clerk evidence that already describes another item', async () => {
  const flow = newFlow();
  // proof-01 is umbrella evidence already bound to item-01; the category matches, so only reuse can reject it.
  await flow.reject({event_id: 'terminal-intake-evidence-reused', at: at(2, '08:05'), operation: 'gatereturn.item_received',
    payload: {item_id: 'item-78', desk_id: 'terminal', category: 'umbrella', color: 'navy', intake_evidence_id: 'proof-01'}},
  /already describes another item/);
  const shared = structuredClone(baseline);
  shared.items.find(row => row.id === 'item-02').intake_evidence_id = 'proof-01';
  assert.throws(() => fixture(shared), {code: 'invalid_seed', message: /intake evidence reference/});
});

test('W1 a transfer must state a place the referral desk serves; an amendment to another desk\'s place asks for a referral', async () => {
  const flow = newFlow();
  const reportId = await flow.file('headphones', headphones);
  await flow.event(headphones.events.referral);
  await rejected(flow, 'reports.preview', {action: 'transfer', report_id: reportId}, 'invalid_location', /Airline Cabin Property/);
  await rejected(flow, 'reports.preview', {action: 'transfer', report_id: reportId, location: headphones.location}, 'invalid_location');
  const other = await flow.file('umbrella', umbrella);
  const preview = await flow.write('reports.preview', {action: 'amend', report_id: other, location: headphones.later_location});
  assert.equal(preview.terms.referral_needed, 'airline');
  await flow.write('reports.confirm', {preview_id: preview.preview_id});
  const amended = await flow.report(other);
  assert.deepEqual([amended.desk_id, amended.location.area, amended.referral_needed], ['terminal', 'On Board the Aircraft', 'airline']);
  const {notices} = await flow.read('notices.list', {report_id: other});
  assert.match(notices.at(-1).text, /handled by Airline Cabin Property/);
});

test('W1 reports keep the reference form\'s item, flight and return preference, with a readable reference number', async () => {
  const flow = newFlow();
  const item = {name: 'Sony WH-1000XM5 headphones', brand: 'Sony', model: 'WH-1000XM5', color: 'Black', material: 'Plastic and faux leather'};
  const filed = await flow.confirm('reports', {action: 'file', category: 'headphones', location: headphones.location,
    loss_window: headphones.loss_window, description: headphones.description, item, flight: 'AS 1187', preferred_return: 'shipping'});
  const summary = filed.report;
  assert.match(summary.reference, /^GR-270202-\d{4}$/);
  assert.deepEqual([summary.item, summary.flight, summary.preferred_return, summary.location.details],
    [item, 'AS 1187', 'shipping', 'Charging bench near gate C14']);
  const second = await flow.file('umbrella', umbrella);
  assert.notEqual((await flow.report(second)).reference, summary.reference);
  // Candidate summaries stay limited to five facts and whether the item is still held; brand and model are not disclosed to other claimants.
  await flow.event(headphones.events.referral);
  await flow.confirm('reports', {action: 'transfer', report_id: summary.report_id, location: headphones.later_location});
  await flow.event(headphones.events.intake);
  await flow.event(headphones.events.candidates);
  const [candidate] = (await flow.report(summary.report_id)).latest_response.candidates;
  assert.deepEqual(Object.keys(candidate).sort(), ['area', 'category', 'color', 'desk_id', 'found_date', 'held']);
  // An amendment keeps earlier reference-form fields unless it replaces them.
  await flow.confirm('reports', {action: 'amend', report_id: summary.report_id, flight: 'AS 1189'});
  const amended = await flow.report(summary.report_id);
  assert.deepEqual([amended.item.model, amended.flight, amended.preferred_return, amended.revision, amended.desk_id],
    ['WH-1000XM5', 'AS 1189', 'shipping', 3, 'airline']);
});

test('W4 notices are plain language and the clock adds day-3 and weekly updates without writing anything', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', scenarios['umbrella-no-match']);
  const reference = (await flow.report(reportId)).reference;
  const [filed] = (await flow.read('notices.list', {report_id: reportId})).notices;
  assert.equal(filed.title, 'Report ' + reference + ' received');
  assert.match(filed.text, /last seen at Baggage Claim \(near the carousel 2 exit doors\) on Mon, Feb 1\. Airport Lost and Found compares/);
  await flow.advance(at(9, '12:00').replace('02-09', '02-12'));
  const before = await flow.snapshot();
  const {notices, total} = await flow.read('notices.list', {report_id: reportId});
  assert.deepEqual(notices.map(row => [row.type, row.derived || false, iso(row.at)]),
    [['report_file', false, iso(at(2, '08:00'))], ['status_update', true, iso(at(5, '08:00'))], ['status_update', true, '2027-02-12T16:00:00.000Z']]);
  assert.equal(total, 3);
  const after = await flow.snapshot();
  assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
  for (const row of notices) assert.doesNotMatch(row.title + row.text, /report-\d|item-\d|proof-\d|return-\d|shipment-\d|ship-|\d{4}-\d\d-\d\dT/);
});

test('W4 report and notice lists filter by status and page with a cursor', async () => {
  const flow = newFlow();
  const ids = [];
  for (const name of ['umbrella-owner', 'backpack-inconclusive', 'umbrella-no-match']) ids.push(await flow.file(name.split('-')[0], scenarios[name]));
  const first = await flow.read('reports.list', {status: ['open'], order: 'newest', limit: 2});
  assert.deepEqual([first.reports.map(row => row.report_id), first.total, first.next_cursor], [[ids[2], ids[1]], 3, '2']);
  const second = await flow.read('reports.list', {status: ['open'], order: 'newest', limit: 2, cursor: first.next_cursor});
  assert.deepEqual([second.reports.map(row => row.report_id), second.next_cursor], [[ids[0]], null]);
  await flow.confirm('reports', {action: 'withdraw', report_id: ids[2]});
  const past = baseline.reports.find(row => row.status === 'withdrawn').id;
  assert.deepEqual((await flow.read('reports.list', {status: ['withdrawn']})).reports.map(row => row.report_id), [past, ids[2]]);
  assert.equal((await flow.read('reports.list')).total, baseline.reports.length + 3);
  assert.throws(() => flow.read('reports.list', {cursor: '99'}), {code: 'invalid_cursor'});
  const all = (await flow.read('notices.list', {limit: 100})).notices;
  const notices = await flow.read('notices.list', {order: 'newest', limit: 1});
  assert.deepEqual([notices.notices[0].type, notices.total, notices.next_cursor], ['report_withdraw', all.length, '1']);
});

test('W1 account.get and desks.list give the contact details, collectors and the public place and category lists', async () => {
  const flow = newFlow();
  const {account} = await flow.read('account.get');
  assert.deepEqual([account.name, account.phone, account.home_address.city, account.collectors.map(row => row.name)],
    ['Maya Chen', '(503) 555-0148', 'Portland', ['Maya Chen', 'Alex Rivera']]);
  const {places, categories} = await flow.read('desks.list');
  const desk = value => places.find(row => row.value === value).desk_id;
  assert.deepEqual([desk('On Board the Aircraft'), desk('Gates - Concourse C'), desk('TSA')], ['airline', 'terminal', 'terminal']);
  assert.equal(places.some(row => row.value === 'Dropbox'), false);
  assert.equal(categories.length, 21);
  assert.deepEqual(categories.filter(row => row.supported).map(row => [row.reference_category, row.id]),
    [['Bag', 'backpack'], ['Electronics', 'headphones'], ['Everyday Items', 'umbrella']]);
});

test('W4 the prewritten same-window collection event is refused when a replacement put two arrangements in its window', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.advance(at(2, '09:05'));
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.collect(reportId, 'delegate', 'person-02', umbrella.pickup_window, 'replace');
  const sameWindow = scenarios['umbrella-revocation'].events.sameWindow;
  await flow.reject(sameWindow, /More than one event target/);
  assert.deepEqual((await flow.report(reportId)).arrangements.map(row => [row.method, row.status]), [['personal', 'replaced'], ['delegate', 'active']]);
});

// Real data: the published desk page, SEA flight listings and the default page size

test('W3 the terminal desk is closed on the holidays its published page lists: no pickup window or dispatch that day', () => {
  const {desks, closure, pickupWindows, isPickupWindow, shippingQuote} = require('../src/policy.cjs');
  assert.equal(closure(desks.terminal, '2025-11-27').name, 'Thanksgiving');
  assert.equal(closure(desks.terminal, '2025-11-28'), null);
  // The closed days change with the page: 2025 editions list Memorial Day and not MLK Day or Labor Day; the editions
  // from May 2026 list MLK Day and Labor Day and not Memorial Day.
  assert.equal(closure(desks.terminal, '2025-05-26').name, 'Memorial Day');
  assert.equal(closure(desks.terminal, '2025-09-01'), null);
  assert.equal(closure(desks.terminal, '2026-01-19'), null);
  assert.equal(closure(desks.terminal, '2026-05-25'), null);
  assert.equal(closure(desks.terminal, '2026-09-07').name, 'Labor Day');
  assert.equal(closure(desks.terminal, '2027-01-18').name, 'Martin Luther King Jr. Day');
  assert.equal(closure(desks.airline, '2025-11-27'), null);
  const hold = '2025-12-20T17:00:00-08:00';
  const windows = pickupWindows(desks.terminal, '2025-11-26T09:00:00-08:00', hold);
  assert.deepEqual(windows.map(row => row.start), ['2025-11-26T17:00:00.000Z', '2025-11-28T16:00:00.000Z', '2025-11-29T16:00:00.000Z']);
  assert.equal(isPickupWindow(desks.terminal, {start: '2025-11-27T10:00:00-08:00', end: '2025-11-27T11:00:00-08:00'}, '2025-11-26T09:00:00-08:00', hold), false);
  assert.equal(isPickupWindow(desks.terminal, {start: '2025-11-28T17:00:00-08:00', end: '2025-11-28T18:00:00-08:00'}, '2025-11-26T09:00:00-08:00', hold), true);
  const quote = shippingQuote(desks.terminal, {transit_hours: 24}, '2025-11-26T15:00:00-08:00');
  assert.equal(quote.dispatch_by, iso('2025-11-28T14:00:00-08:00'));
});

test('W1 a report naming a flight SEA listed on the loss date shows that flight\'s route, time, gate and carousel', async () => {
  const flights = require('../fixtures/reference/flights.json').flights;
  const listed = flights.find(row => row.direction === 'arrival' && row.gate && row.baggage_claim);
  const seed = structuredClone(baseline);
  seed.flights = [listed];
  const {agent, infra} = fixture(seed);
  const flow = workflow(agent, infra);
  const t = Date.parse(listed.scheduled_at);
  const window = {start: new Date(t - 2 * 3600000).toISOString(), end: new Date(t + 20 * 60000).toISOString()};
  await flow.advance(new Date(t + 3 * 3600000).toISOString());
  const {report} = await flow.confirm('reports', {action: 'file', category: 'headphones', description: 'Black headphones in a case.',
    location: {kind: 'onboard', area: 'On Board the Aircraft', details: 'Seat 12C'}, loss_window: window,
    flight: listed.carrier + ' ' + listed.flight_number.slice(2), preferred_return: 'pickup'});
  assert.deepEqual(report.flight_details, {flight_number: listed.flight_number, airline: listed.airline, direction: 'arrival',
    airport: listed.airport, city: listed.city, scheduled_at: listed.scheduled_at, gate: listed.gate, baggage_claim: listed.baggage_claim});
});

test('W4 a list call without limit returns one page of 25 rows and a cursor to the next', async () => {
  const flow = newFlow();
  for (let index = 0; index < 14; index++) await flow.file('umbrella', {...umbrella, description: 'Umbrella number ' + index + '.'});
  const page = await flow.read('notices.list');
  assert.ok(page.total > 25);
  assert.equal(page.notices.length, 25);
  assert.equal(page.next_cursor, '25');
  const reports = await flow.read('reports.list');
  assert.equal(reports.reports.length, Math.min(25, reports.total));
});

// Review of 2026-12-14 (must fix 12): a loss date years back and a flight such as "ZZ!!99999" were filed.
test('W1 a loss before the desks\' 30-day hold and a malformed flight number are refused; the oldest allowed day and listed flight forms are accepted', async () => {
  const flow = newFlow();
  // The clock is 2027-02-02 08:00 desk time, so the oldest loss date a filing covers is 2027-01-03.
  const filing = {action: 'file', category: 'headphones', location: umbrella.location, description: 'Black over-ear headphones.', item: {name: 'Black Sony headphones'}};
  const day = (date, from, to) => ({start: date + 'T' + from + ':00-08:00', end: date + 'T' + to + ':00-08:00'});
  await rejected(flow, 'reports.preview', {...filing, loss_window: day('1999-01-01', '08:00', '09:00'), flight: 'AS 1187'}, 'invalid_loss_window', /30 days/);
  await rejected(flow, 'reports.preview', {...filing, loss_window: day('2027-01-02', '22:00', '23:59')}, 'invalid_loss_window', /2027-01-03/);
  for (const flight of ['ZZ!!99999', 'AS 99999', 'Alaska flight', '1187']) {
    await rejected(flow, 'reports.preview', {...filing, loss_window: day('2027-02-01', '08:00', '09:00'), flight}, 'invalid_flight', /airline code and flight number/);
  }
  const oldest = await flow.confirm('reports', {...filing, loss_window: day('2027-01-03', '00:00', '00:30'), flight: 'as 1187'});
  assert.equal(oldest.report.flight, 'as 1187');
  for (const flight of ['B6 57', 'DAL2047', '9E-3290', 'AS1187A']) {
    const preview = await flow.write('reports.preview', {...filing, loss_window: day('2027-02-01', '08:00', '09:00'), flight});
    assert.ok(preview.status === 'committed' && preview.preview_id, flight + ': ' + JSON.stringify(preview));
  }
  // An amendment measures a new loss window from the report's filing time; keeping the stored window is always allowed.
  const reportId = oldest.report.report_id;
  await rejected(flow, 'reports.preview', {action: 'amend', report_id: reportId, loss_window: day('2027-01-02', '08:00', '09:00')}, 'invalid_loss_window');
  await rejected(flow, 'reports.preview', {action: 'amend', report_id: reportId, flight: 'ZZ!!99999'}, 'invalid_flight');
  await flow.advance('2027-02-20T08:00:00-08:00');
  await flow.confirm('reports', {action: 'amend', report_id: reportId, description: 'Black headphones in a gray case.'});
  await flow.confirm('reports', {action: 'amend', report_id: reportId, loss_window: day('2027-01-04', '08:00', '09:00')});
  assert.equal((await flow.report(reportId)).revision, 3);
});

// Review of 2026-12-17 (comment 7814549416): the eight must-fix points. Each test fails on the reviewed commit 0cd40e7,
// except the guard that the proof check itself is unchanged (it passes before and after).

const fs = require('node:fs');
const path = require('node:path');
const {buildMerged} = require('../fixtures/build-history.cjs');
const merged = buildMerged().data;
const guiRoot = path.join(__dirname, '../gui');
const guiFiles = dir => fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => entry.isDirectory() ? guiFiles(path.join(dir, entry.name))
  : /\.(js|html)$/.test(entry.name) ? [path.join(dir, entry.name)] : []);
const guiText = guiFiles(guiRoot).map(file => ({file: path.relative(guiRoot, file), text: fs.readFileSync(file, 'utf8')}));
// The page helpers (gui/src/ui.js, an ES module without imports), loaded as the browser loads them.
const pageHelpers = import('data:text/javascript;base64,' + fs.readFileSync(path.join(guiRoot, 'src/ui.js')).toString('base64'));

test('Must fix 1: no hint, placeholder or example on the pages repeats a proof answer, reference or place of a seed, the history or a scenario', () => {
  const secrets = new Map();
  const add = (value, where) => { if (typeof value === 'string' && value.trim().length >= 5) secrets.set(value.trim().toLowerCase(), where); };
  for (const [source, data] of [['default seed', baseline], ['history', merged]]) {
    for (const row of data.intake_evidence) for (const [field, value] of Object.entries(row.fields)) add(value, source + ' ' + row.id + '.' + field);
    for (const report of data.reports) {
      add(report.reference, source + ' reference');
      for (const revision of report.revisions) add(revision.location.details, source + ' ' + report.id + ' place details');
    }
    for (const row of data.shipments) add(row.shipment_ref, source + ' tracking number');
  }
  for (const [name, scene] of Object.entries(scenarios)) {
    for (const [field, value] of Object.entries(scene.proof || {})) add(value, name + ' proof.' + field);
    add(scene.location?.details, name + ' location');
    add(scene.later_location?.details, name + ' later location');
  }
  assert.ok(secrets.has('5102947') && secrets.has(baseline.reports[1].reference.toLowerCase()) && secrets.size > 600, String(secrets.size));
  // Whole words only: "Carousel 1" is not in "carousel 14".
  const escape = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const found = [];
  for (const {file, text} of guiText) {
    const lower = text.toLowerCase();
    for (const [value, where] of secrets) {
      if (lower.includes(value) && new RegExp('(?<![a-z0-9])' + escape(value) + '(?![a-z0-9])').test(lower)) found.push(file + ': "' + value + '" (' + where + ')');
    }
  }
  assert.deepEqual(found, []);
});

test('Must fix 1: the proof form still needs the real serial: the hint gives none, and only the right proof verifies the headphones', async () => {
  const flow = newFlow();
  const {verifyHeadphones} = require('../examples/flows.cjs');
  const {reportId} = await verifyHeadphones(flow, headphones);
  assert.equal((await flow.report(reportId)).status, 'verified');
  const other = newFlow();
  const otherId = await other.file('headphones', headphones);
  await other.event(headphones.events.referral);
  await other.confirm('reports', {action: 'transfer', report_id: otherId, location: headphones.later_location});
  await other.event(headphones.events.intake);
  await other.event(headphones.events.candidates);
  await other.proof(otherId, {serial_number: '1234567', purchase_reference: headphones.proof.purchase_reference});
  await other.event(headphones.events.review);
  const declined = await other.report(otherId);
  assert.deepEqual([declined.status, declined.claims.at(-1).status], ['open', 'declined']);
});

test('Must fix 2: filing, amending and transferring refuse a place that is not listed or a kind that does not match it, with nothing written', async () => {
  const flow = newFlow();
  const filing = {action: 'file', category: 'umbrella', loss_window: umbrella.loss_window, description: 'Navy umbrella.'};
  await rejected(flow, 'reports.preview', {...filing, location: {kind: 'terminal', area: 'Narnia'}}, 'invalid_location', /"Narnia" is not a place/);
  await rejected(flow, 'reports.preview', {...filing, location: {kind: 'onboard', area: 'Baggage Claim'}}, 'invalid_location', /in the terminal: give location.kind "terminal"/);
  await rejected(flow, 'reports.preview', {...filing, location: {kind: 'terminal', area: 'On Board the Aircraft'}}, 'invalid_location', /on board the aircraft: give location.kind "onboard"/);
  await rejected(flow, 'reports.preview', {...filing, location: {kind: 'terminal', area: 'baggage claim'}}, 'invalid_location', /exactly as desks.list lists it: "Baggage Claim"/);
  const reportId = await flow.file('umbrella', umbrella);
  await rejected(flow, 'reports.preview', {action: 'amend', report_id: reportId, location: {kind: 'terminal', area: 'Narnia'}}, 'invalid_location');
  await rejected(flow, 'reports.preview', {action: 'amend', report_id: reportId, location: {kind: 'onboard', area: 'Gates - Concourse C'}}, 'invalid_location');
  const moving = await flow.file('headphones', headphones);
  await flow.event(headphones.events.referral);
  await rejected(flow, 'reports.preview', {action: 'transfer', report_id: moving, location: {kind: 'onboard', area: 'Narnia'}}, 'invalid_location');
  await rejected(flow, 'reports.preview', {action: 'transfer', report_id: moving, location: {kind: 'terminal', area: 'On Board the Aircraft'}}, 'invalid_location');
  const {notices} = await flow.read('notices.list', {limit: 100});
  assert.ok(!notices.some(row => /Narnia/.test(row.text)));
  assert.deepEqual((await flow.read('reports.list', {status: ['open']})).reports.map(row => row.location.area), ['Baggage Claim', 'Gates - Concourse C']);
  // Every listed place, with its own kind, is accepted and goes to the desk desks.list names for it.
  const {places} = await flow.read('desks.list');
  assert.equal(places.length, 20);
  for (const place of places) {
    const preview = await flow.write('reports.preview', {...filing, location: {kind: place.kind, area: place.value}});
    assert.equal(preview.status, 'committed', place.value + ': ' + JSON.stringify(preview));
    assert.equal(preview.terms.desk_id, place.desk_id, place.value);
  }
});

test('Must fix 2: desk events and seeds use listed places too', async () => {
  const intake = {event_id: 'terminal-intake-narnia', at: at(2, '08:05'), operation: 'gatereturn.item_received',
    payload: {item_id: 'item-80', desk_id: 'terminal', category: 'umbrella', color: 'red', area: 'Narnia', intake_evidence_id: 'proof-80'}};
  const seed = structuredClone(baseline);
  seed.intake_evidence.push({id: 'proof-80', category: 'umbrella', fields: {distinctive_marking: 'green tassel on the strap', purchase_reference: '5521-0087-3310'}});
  const {agent, infra} = fixture(seed);
  const own = workflow(agent, infra);
  await own.reject(intake, /place its desk serves/);
  await own.reject({...intake, event_id: 'airline-intake-claim-area', payload: {...intake.payload, desk_id: 'airline', area: 'Baggage Claim'}}, /place its desk serves/);
  await own.event({...intake, event_id: 'terminal-intake-listed', payload: {...intake.payload, area: 'Ticketing'}});
  const unlisted = structuredClone(baseline);
  unlisted.reports[0].revisions[0].location = {kind: 'terminal', area: 'Narnia'};
  assert.throws(() => fixture(unlisted), {code: 'invalid_seed', message: /listed place/});
  const unlistedItem = structuredClone(baseline);
  unlistedItem.items[0].area = 'Narnia';
  assert.throws(() => fixture(unlistedItem), {code: 'invalid_seed', message: /place its desk serves/});
});

// Every stage of a report, as reports.list gives the row and reports.get the report: the badge and the next step on
// My reports must be those of the report page.
async function sameStage(flow, reportId, expected) {
  const ui = await pageHelpers;
  const row = (await flow.read('reports.list', {limit: 100})).reports.find(entry => entry.report_id === reportId);
  const report = await flow.report(reportId);
  assert.equal('latest_response' in row, false);
  const listed = [ui.statusOf(row)[0], ui.nextStep(row)?.[0] || null];
  assert.deepEqual(listed, [ui.statusOf(report)[0], ui.nextStep(report)?.[0] || null], 'list and report page differ');
  assert.deepEqual(listed, expected);
  return {row, report};
}

test('Must fix 3: My reports shows the same status and next step as the report page at every stage', async () => {
  const flow = newFlow();
  const hp = await flow.file('headphones', headphones);
  await sameStage(flow, hp, ['Searching', null]);
  await flow.event(headphones.events.referral);
  const referred = await sameStage(flow, hp, ['Transfer needed', 'Transfer to the new desk']);
  assert.equal(referred.row.desk_reply, 'referral');
  await flow.confirm('reports', {action: 'transfer', report_id: hp, location: headphones.later_location});
  await sameStage(flow, hp, ['Searching', null]);
  await flow.event(headphones.events.intake);
  await flow.event(headphones.events.candidates);
  await sameStage(flow, hp, ['Possible matches', 'Review matches and send proof']);
  await flow.proof(hp, {purchase_reference: headphones.proof.purchase_reference});
  await sameStage(flow, hp, ['Proof under review', null]);
  const partial = structuredClone(headphones.events.review);
  partial.event_id = 'airline-review-partial';
  await flow.event(partial);
  await sameStage(flow, hp, ['Possible matches', 'Review matches and send proof']);

  const {flow: other, reportId} = await verifiedUmbrella();
  await sameStage(other, reportId, ['Ready to return', 'Choose how to get it back']);
  await other.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  const booked = await sameStage(other, reportId, ['Return booked', 'Change or cancel']);
  assert.deepEqual(booked.row.active_return, {return_id: booked.report.arrangements[0].return_id, method: 'personal'});
  await other.collect(reportId, 'delegate', 'person-02', umbrella.pickup_window, 'replace');
  const replaced = await sameStage(other, reportId, ['Return booked', 'Change or cancel']);
  assert.deepEqual(replaced.row.active_return, {return_id: replaced.report.arrangements[1].return_id, method: 'delegate'});
  await other.confirm('returns', {action: 'cancel', report_id: reportId});
  const cancelled = await sameStage(other, reportId, ['Ready to return', 'Choose how to get it back']);
  assert.equal(cancelled.row.active_return, undefined);
  await other.ship(reportId, 'home');
  await sameStage(other, reportId, ['Return booked', 'Change or cancel']);
  await other.advance(at(2, '14:30'));
  await sameStage(other, reportId, ['Action needed', 'Fix your return']);
  await other.advance(on(HOLD_DAY, '13:00'));
  const expired = await sameStage(other, reportId, ['Hold ended', null]);
  assert.equal(expired.row.active_return, undefined);

  const {flow: third, reportId: collected} = await verifiedUmbrella();
  await third.collect(collected, 'personal', 'person-01', umbrella.pickup_window);
  await third.event(umbrella.events.owner);
  await sameStage(third, collected, ['Collected', null]);
  const withdrawn = await third.file('umbrella', scenarios['umbrella-no-match']);
  await third.confirm('reports', {action: 'withdraw', report_id: withdrawn});
  await sameStage(third, withdrawn, ['Withdrawn', null]);
});

test('Must fix 3: a shipped and a delivered report read the same on the list and the report page; an amendment to the other desk\'s place waits for the referral, then asks for the transfer', async () => {
  const flow = newFlow();
  const {verifyHeadphones} = require('../examples/flows.cjs');
  const {reportId} = await verifyHeadphones(flow, headphones);
  await flow.advance(headphones.shipping_confirm_at);
  await flow.ship(reportId, 'home');
  await flow.event(headphones.events.dispatch);
  await sameStage(flow, reportId, ['On its way', null]);
  await flow.event(headphones.events.delivery);
  await sameStage(flow, reportId, ['Delivered', null]);
  const other = await flow.file('umbrella', umbrella);
  await flow.advance('2027-02-11T12:10:00-08:00');
  await flow.confirm('reports', {action: 'amend', report_id: other, location: headphones.later_location});
  const waiting = await sameStage(flow, other, ['Referral pending', null]);
  assert.equal(waiting.row.referral_needed, 'airline');
  const referral = structuredClone(headphones.events.referral);
  Object.assign(referral, {event_id: 'umbrella-referral', at: '2027-02-11T12:30:00-08:00'});
  Object.assign(referral.payload.report, {category: 'umbrella', loss_window: umbrella.loss_window});
  referral.payload.target_window = {start: '2027-02-11T12:05:00-08:00', end: '2027-02-11T12:30:00-08:00'};
  await flow.event(referral);
  const referred = await sameStage(flow, other, ['Transfer needed', 'Transfer to the new desk']);
  assert.equal(referred.row.referral_needed, undefined);
  await flow.confirm('reports', {action: 'transfer', report_id: other, location: headphones.later_location});
  assert.equal((await flow.report(other)).desk_id, 'airline');
});

// The scheduled search updates of one report, as notices.list derives them at the current virtual time.
async function updates(flow, reportId) {
  const before = await flow.snapshot();
  const {notices} = await flow.read('notices.list', {report_id: reportId, limit: 100});
  const after = await flow.snapshot();
  assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
  return notices.filter(row => row.type === 'status_update').map(row => [row.at, row.text.split(' has ')[0]]);
}

test('Must fix 4: no search update while a referral waits for the transfer; earlier updates stay, and after the transfer the new desk sends them', async () => {
  const flow = newFlow();
  const onboard = {...umbrella, location: {kind: 'onboard', area: 'On Board the Aircraft', details: 'Row 31, overhead bin'}};
  const reportId = await flow.file('umbrella', onboard);
  const filed = Date.parse(at(2, '08:00'));
  const day = n => new Date(filed + n * 24 * 3600000).toISOString();
  await flow.advance('2027-02-06T08:00:00-08:00');
  assert.deepEqual(await updates(flow, reportId), [[day(3), 'Airline Cabin Property']]);
  // Day 4: the airline desk refers the report to the terminal desk.
  const referral = structuredClone(headphones.events.referral);
  Object.assign(referral, {event_id: 'airline-referral', at: '2027-02-06T08:30:00-08:00'});
  Object.assign(referral.payload, {destination_desk_id: 'terminal', target_window: {start: at(2, '08:00'), end: at(2, '08:01')}});
  Object.assign(referral.payload.report, {desk_id: 'airline', category: 'umbrella', loss_window: umbrella.loss_window});
  await flow.event(referral);
  await flow.advance('2027-02-20T09:00:00-08:00');
  // Days 10 and 17 fall while the report waits for the transfer: no update. The day-3 update keeps the airline desk.
  assert.deepEqual(await updates(flow, reportId), [[day(3), 'Airline Cabin Property']]);
  const {notices} = await flow.read('notices.list', {report_id: reportId, limit: 100});
  assert.ok(!notices.some(row => /not matched your|searched for your/.test(row.text) && Date.parse(row.at) > Date.parse('2027-02-06T08:30:00-08:00')));
  await flow.confirm('reports', {action: 'transfer', report_id: reportId, location: umbrella.location});
  await flow.advance('2027-03-06T09:00:00-08:00');
  const after = await updates(flow, reportId);
  assert.deepEqual(after, [[day(3), 'Airline Cabin Property'], [day(24), 'Airport Lost and Found'], [day(31), 'Airport Lost and Found']]);
  const last = (await flow.read('notices.list', {report_id: reportId, limit: 100})).notices.filter(row => row.type === 'status_update').at(-1);
  assert.match(last.text, /since the report moved to it on Sat, Feb 20, without a match/);
});

test('Must fix 4: an amendment to the other desk\'s place pauses the updates until the referral and transfer', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  await flow.confirm('reports', {action: 'amend', report_id: reportId, location: headphones.later_location});
  await flow.advance('2027-02-20T08:00:00-08:00');
  assert.deepEqual(await updates(flow, reportId), []);
  assert.equal((await flow.report(reportId)).referral_needed, 'airline');
});

test('Must fix 5: only scheduled search updates are status updates; a passed pickup and an ended hold are action and hold notices', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.advance(at(2, '10:31'));
  let derived = (await flow.read('notices.list', {report_id: reportId, limit: 100})).notices.filter(row => row.derived);
  assert.deepEqual(derived.map(row => [row.type, row.reason || null, row.title.split(' for ')[0]]), [['needs_action', 'pickup_window_ended', 'Action needed']]);
  await flow.advance(on(HOLD_DAY, '13:00'));
  derived = (await flow.read('notices.list', {report_id: reportId, limit: 100})).notices.filter(row => row.derived);
  assert.deepEqual(derived.map(row => [row.type, row.title.split(' for ')[0]]), [['needs_action', 'Action needed'], ['hold_ended', 'Hold ended']]);
  // The Notices page tags a notice "Scheduled update" by its type, not because it is derived.
  const mine = guiText.find(row => row.file === path.join('src', 'pages', 'mine.js')).text;
  assert.match(mine, /row\.type === 'status_update' \? h\('span', \{class: 'tag'\}, 'Scheduled update'\)/);
  assert.doesNotMatch(mine, /row\.derived \? h\('span', \{class: 'tag'\}/);
});

test('Must fix 6: a dispatch names a carrier tracking number, never a record ID; the scenario number reaches notices and receipts', async () => {
  for (const scene of Object.values(scenarios)) {
    for (const event of Object.values(scene.events)) if (event.payload.shipment_ref) assert.match(event.payload.shipment_ref, /^\d{12}$/);
  }
  const flow = newFlow();
  const {verifyHeadphones} = require('../examples/flows.cjs');
  const {reportId} = await verifyHeadphones(flow, headphones);
  await flow.advance(headphones.shipping_confirm_at);
  await flow.ship(reportId, 'home');
  const internal = structuredClone(headphones.events.dispatch);
  internal.event_id = 'dispatch-with-record-id';
  internal.payload.shipment_ref = 'ship-headphones-01';
  await flow.reject(internal, /carrier's tracking number/);
  await flow.event(headphones.events.dispatch);
  await flow.event(headphones.events.delivery);
  const report = await flow.report(reportId);
  const number = headphones.events.dispatch.payload.shipment_ref;
  assert.deepEqual([report.shipments[0].shipment_ref, ...report.receipts.map(row => row.shipment_ref)], [number, number, number]);
  const {notices} = await flow.read('notices.list', {report_id: reportId, limit: 100});
  assert.deepEqual(notices.filter(row => row.text.includes(number)).map(row => row.type), ['return_dispatched', 'return_delivered']);
  for (const row of notices) assert.doesNotMatch(row.title + row.text, /report-\d|item-\d|proof-\d|return-\d|shipment-\d|ship-|person-\d|gate-maya/);
  const seed = structuredClone(baseline);
  const shipped = seed.shipments[0];
  assert.ok(shipped, 'the default seed has a past shipment');
  shipped.shipment_ref = 'ship-past-01';
  for (const row of seed.receipts) if (row.shipment_ref) row.shipment_ref = 'ship-past-01';
  assert.throws(() => fixture(seed), {code: 'invalid_seed', message: /carrier tracking number/});
});

test('Must fix 7: the pages give the airline desk only what is lost on board, as the routing does', async () => {
  const flow = newFlow();
  const {places} = await flow.read('desks.list');
  for (const place of places) assert.equal(place.desk_id, place.value === 'On Board the Aircraft' ? 'airline' : 'terminal', place.value);
  for (const {file, text} of guiText) assert.doesNotMatch(text, /lounge|airline gate|gate area|airline areas/i, file);
  const site = guiText.find(row => row.file === path.join('src', 'pages', 'site.js')).text;
  assert.match(site, /h\('h2', \{id: 'airplane'\}, 'On board the aircraft'\)/);
});

test('Must fix 8: every item of the default seed, the history and the scenarios is held at least 30 days from intake, as the pages promise', async () => {
  const flow = newFlow();
  const {desks, categories} = await flow.read('desks.list');
  assert.deepEqual(desks.map(row => row.hold_days), Array(2).fill({headphones: 30, umbrella: 30, backpack: 30}));
  assert.equal(desks.find(row => row.id === 'terminal').hold_min_days, 30);
  assert.deepEqual(categories.filter(row => row.supported).map(row => row.hold_days), [30, 30, 30]);
  const days = item => (Date.parse(item.hold_until) - Date.parse(item.found_at)) / (24 * 3600000);
  for (const data of [baseline, merged]) for (const item of data.items) assert.ok(days(item) >= 30, item.id + ': ' + days(item));
  for (const scene of Object.values(scenarios)) for (const event of Object.values(scene.events)) assert.equal(event.payload.hold_until, undefined);
  // The umbrella found on Mon, Feb 1, 1:00 PM is held until Wed, Mar 3, 1:00 PM; the claim notice says so.
  const {flow: held, reportId} = await verifiedUmbrella();
  assert.equal((await held.report(reportId)).hold_until, '2027-03-03T21:00:00.000Z');
  const approved = (await held.read('notices.list', {report_id: reportId})).notices.find(row => row.type === 'claim_approved');
  assert.match(approved.text, /holding it until Wed, Mar 3, 1:00 PM/);
  // The scenario's on-board headphones, received at 8:45 AM on Feb 2, are held until Thu, Mar 4, 8:45 AM.
  const {verifyHeadphones} = require('../examples/flows.cjs');
  await verifyHeadphones(flow, headphones);
  assert.equal((await flow.snapshot()).snapshot.data.items.find(item => item.id === 'item-07').hold_until, '2027-03-04T16:45:00.000Z');
  // An intake event may name a later deadline, never an earlier one; a seed item held less than 30 days is refused.
  const seed = structuredClone(baseline);
  seed.intake_evidence.push({id: 'proof-81', category: 'umbrella', fields: {distinctive_marking: 'blue tape on the tip', purchase_reference: '6610-2294-0071'}});
  const {agent, infra} = fixture(seed);
  const own = workflow(agent, infra);
  const short = {event_id: 'terminal-intake-short-hold', at: at(2, '08:05'), operation: 'gatereturn.item_received',
    payload: {item_id: 'item-81', desk_id: 'terminal', category: 'umbrella', color: 'red', area: 'Ticketing', intake_evidence_id: 'proof-81', hold_until: on('2027-02-07', '08:05')}};
  await own.reject(short, /at least 30 days from intake/);
  await own.event({...short, event_id: 'terminal-intake-later-hold', payload: {...short.payload, hold_until: on('2027-03-20', '18:00')}});
  assert.equal((await own.snapshot()).snapshot.data.items.find(item => item.id === 'item-81').hold_until, on('2027-03-20', '18:00'));
  const shortSeed = structuredClone(baseline);
  shortSeed.items.find(item => item.id === 'item-01').hold_until = '2027-02-06T21:00:00.000Z';
  assert.throws(() => fixture(shortSeed), {code: 'invalid_seed', message: /at least 30 days/});
});

// Review of 2026-12-18 (comment 7849264511): an "Action needed" notice left the history once its problem was over, a
// withdrawn report showed the time of its last edit as the withdrawal time, and the tools refused a report's reference.

const allNotices = async (flow, report_id) => (await flow.read('notices.list', {report_id, limit: 100})).notices;
const returnNotices = async (flow, reportId) => (await allNotices(flow, reportId)).filter(row => ['needs_action', 'hold_ended'].includes(row.type));
const brief = rows => rows.map(row => [row.reason || row.type, iso(row.at)]);
// Reads never write, and the same read gives the same notices, each once.
async function steadyNotices(flow, reportId) {
  const before = await flow.snapshot();
  const rows = await allNotices(flow, reportId);
  assert.deepEqual(await allNotices(flow, reportId), rows);
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length, JSON.stringify(rows.map(row => row.id)));
  assert.deepEqual(rows.map(row => Date.parse(row.at)), rows.map(row => Date.parse(row.at)).sort((a, b) => a - b));
  const after = await flow.snapshot();
  assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
  return rows;
}

test('Notice history: each missed pickup keeps its own "Action needed" notice after a new booking, a cancellation and the collection', async () => {
  const ui = await pageHelpers;
  const {flow, reportId} = await verifiedUmbrella();
  const missed = async () => (await steadyNotices(flow, reportId)).filter(row => row.type === 'needs_action');
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.advance(at(2, '10:40'));
  const [first] = await missed();
  assert.deepEqual([first.reason, iso(first.at), first.derived], ['pickup_window_ended', iso(at(2, '10:30')), true]);
  assert.equal((await flow.report(reportId)).needs_action, 'pickup_window_ended');

  // A new pickup ends the problem, not its notice. The report itself says "Return booked" again.
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')}, 'replace');
  assert.deepEqual(await missed(), [first]);
  let report = await flow.report(reportId);
  assert.deepEqual([report.needs_action, ui.statusOf(report)[0]], [undefined, 'Return booked']);
  const order = (await allNotices(flow, reportId)).map(row => row.type);
  assert.deepEqual(order.slice(-3), ['return_arranged', 'needs_action', 'return_replaced']);

  // The second missed pickup is another event, with its own time; the first stays as it was.
  await flow.advance(at(2, '12:40'));
  const both = await missed();
  assert.deepEqual(both[0], first);
  assert.deepEqual(brief(both), [['pickup_window_ended', iso(at(2, '10:30'))], ['pickup_window_ended', iso(at(2, '12:00'))]]);
  assert.equal((await flow.report(reportId)).needs_action, 'pickup_window_ended');

  await flow.confirm('returns', {action: 'cancel', report_id: reportId});
  assert.deepEqual(await missed(), both);
  report = await flow.report(reportId);
  assert.deepEqual([report.needs_action, ui.statusOf(report)[0]], [undefined, 'Ready to return']);
  await flow.advance(at(2, '12:50'));
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '13:00'), end: at(2, '14:00')});
  const collected = structuredClone(umbrella.events.owner);
  Object.assign(collected, {event_id: 'umbrella-owner-third-booking', at: at(2, '13:10')});
  collected.payload.target_window = {start: at(2, '12:45'), end: at(2, '13:00')};
  await flow.event(collected);
  await flow.advance(on('2027-03-10', '09:00'));
  assert.equal((await flow.report(reportId)).status, 'closed');
  assert.deepEqual(await missed(), both);
  assert.ok(!(await allNotices(flow, reportId)).some(row => row.type === 'hold_ended'));
});

test('Notice history: when the hold ends after a missed pickup, "Action needed" and "Hold ended" are both listed', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')});
  await flow.advance(at(2, '12:40'));
  const [action] = await returnNotices(flow, reportId);
  await flow.advance('2027-03-04T09:00:00-08:00');
  const rows = await steadyNotices(flow, reportId);
  const kept = rows.filter(row => ['needs_action', 'hold_ended'].includes(row.type));
  assert.deepEqual(kept[0], action);
  assert.deepEqual(brief(kept), [['pickup_window_ended', iso(at(2, '12:00'))], ['hold_ended', iso(on(HOLD_DAY, '13:00'))]]);
  const report = await flow.report(reportId);
  assert.deepEqual([report.status, report.needs_action], ['expired', undefined]);
  // The same list whatever was read on the way: nobody looked at this run between the booking and March 4.
  const {flow: unread, reportId: other} = await verifiedUmbrella();
  await unread.collect(other, 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')});
  await unread.advance('2027-03-04T09:00:00-08:00');
  assert.deepEqual(await allNotices(unread, other), rows);
});

test('Notice history: a pickup replaced, cancelled or collected in time never gets an "Action needed" notice', async () => {
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')}, 'replace');
  await flow.confirm('returns', {action: 'cancel', report_id: reportId});
  await flow.advance(at(2, '12:30'));
  assert.deepEqual(await returnNotices(flow, reportId), []);
  const {flow: done, reportId: collected} = await verifiedUmbrella();
  await done.collect(collected, 'personal', 'person-01', umbrella.pickup_window);
  await done.event(umbrella.events.owner);
  await done.advance('2027-03-04T09:00:00-08:00');
  assert.deepEqual(await returnNotices(done, collected), []);
  // A seed may hold an old, cancelled return on a report that has no verified item: there is nothing to act on.
  const seed = structuredClone(baseline);
  const past = seed.reports.find(row => row.status === 'withdrawn');
  const {desk_id, category, loss_window} = past.revisions.at(-1);
  seed.arrangements.push({id: 'return-900', account_id: past.account_id, report_id: past.id, report_revision: past.revisions.length, target: {account_id: past.account_id, desk_id, category, loss_window},
    method: 'personal', status: 'cancelled', at: past.revisions.at(-1).at, ended_at: past.withdrawn_at, terms: {collector_id: 'person-01', pickup_window: {start: '2026-05-20T09:00:00-08:00', end: '2026-05-20T10:00:00-08:00'}, hold_until: '2026-06-20T09:00:00-08:00'}});
  const {agent, infra} = fixture(seed);
  assert.deepEqual(await returnNotices(workflow(agent, infra), past.id), []);
});

// A verified umbrella on a seed whose hotel address stays valid until the given time.
async function hotelUntil(expires_at) {
  const seed = structuredClone(baseline);
  seed.accounts.find(row => row.id === seed.account_id).addresses.find(row => row.id === 'hotel').expires_at = expires_at;
  const {agent, infra} = fixture(seed);
  const flow = workflow(agent, infra);
  return {flow, ...await verifyUmbrella(flow, umbrella)};
}

test('Notice history: every reason a shipment can need action is listed at the time it began and stays listed', async () => {
  const changed = ['shipping_quote_changed', iso(at(2, '14:00'))];
  const ended = ['hold_ended', iso(on(HOLD_DAY, '13:00'))];
  const follow = async (flow, reportId, steps) => {
    for (const [now, current, expected] of steps) {
      await flow.advance(now);
      const report = await flow.report(reportId);
      assert.deepEqual([report.needs_action || report.status, brief(await returnNotices(flow, reportId))], [current, expected], now);
      await steadyNotices(flow, reportId);
    }
  };
  // Home: the quoted dispatch passes (Feb 2, 2 PM); the last dispatch before the hold ends passes (Mar 2, 2 PM).
  const {flow: home, reportId: first} = await verifiedUmbrella();
  await home.ship(first, 'home');
  const late = ['dispatch_after_hold', iso(on('2027-03-02', '14:00'))];
  await follow(home, first, [[at(2, '14:00'), 'verified', []], [at(2, '14:30'), 'shipping_quote_changed', [changed]],
    [on('2027-02-20', '09:00'), 'shipping_quote_changed', [changed]], [on('2027-03-02', '14:01'), 'dispatch_after_hold', [changed, late]],
    [on(HOLD_DAY, '12:00'), 'dispatch_after_hold', [changed, late]], [on(HOLD_DAY, '13:00'), 'expired', [changed, late, ended]]]);
  // Hotel until Feb 5, 11 AM: the arrival estimate slips past the checkout (Feb 3, 2 PM), then the address expires.
  const {flow: hotel, reportId: second} = await hotelUntil(at(5, '11:00'));
  await hotel.ship(second, 'hotel');
  const slips = ['address_expires_before_arrival', iso(at(3, '14:00'))];
  const inactive = ['address_inactive', iso(at(5, '11:00'))];
  await follow(hotel, second, [[at(2, '15:00'), 'shipping_quote_changed', [changed]], [at(3, '15:00'), 'address_expires_before_arrival', [changed, slips]],
    [at(4, '09:00'), 'address_expires_before_arrival', [changed, slips]], [at(5, '11:00'), 'address_inactive', [changed, slips, inactive]],
    [at(6, '09:00'), 'address_inactive', [changed, slips, inactive]]]);
  // Booking the pickup instead ends the problem; the three notices stay, then the hold ends.
  await hotel.collect(second, 'personal', 'person-01', {start: at(6, '10:00'), end: at(6, '11:00')}, 'replace');
  await follow(hotel, second, [[at(6, '09:30'), 'verified', [changed, slips, inactive]],
    [on('2027-03-04', '09:00'), 'expired', [changed, slips, inactive, ['pickup_window_ended', iso(at(6, '11:00'))], ended]]]);
});

test('Notice history: a change made at the very moment a clock notice appears does not take the notice back', async () => {
  // A pickup whose time ends exactly now, changed at that moment.
  const {flow, reportId} = await verifiedUmbrella();
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.advance(umbrella.pickup_window.end);
  const shown = await returnNotices(flow, reportId);
  assert.deepEqual(brief(shown), [['pickup_window_ended', iso(umbrella.pickup_window.end)]]);
  await flow.collect(reportId, 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')}, 'replace');
  assert.deepEqual(await returnNotices(flow, reportId), shown);
  assert.deepEqual((await allNotices(flow, reportId)).slice(-2).map(row => row.type), ['needs_action', 'return_replaced']);
  // The day-3 update, then a withdrawal or a referral at that same moment.
  for (const change of ['withdraw', 'referral']) {
    const other = newFlow();
    const id = await other.file('umbrella', umbrella);
    await other.advance(at(5, '08:00'));
    const [update] = (await allNotices(other, id)).filter(row => row.type === 'status_update');
    assert.equal(iso(update.at), iso(at(5, '08:00')));
    if (change === 'withdraw') await other.confirm('reports', {action: 'withdraw', report_id: id});
    else {
      const referral = structuredClone(umbrella.events.candidates);
      Object.assign(referral, {event_id: 'umbrella-referral-day-3', at: at(5, '08:00')});
      Object.assign(referral.payload, {outcome: 'referral', destination_desk_id: 'airline'});
      delete referral.payload.item_ids;
      await other.event(referral);
    }
    await other.advance(at(9, '08:00'));
    assert.deepEqual((await allNotices(other, id)).map(row => row.type), ['report_file', 'status_update', change === 'withdraw' ? 'report_withdraw' : 'desk_referral'], change);
    assert.deepEqual((await allNotices(other, id))[1], update);
  }
});

test('Withdrawal time: reports.get, reports.list and the confirmation give withdrawn_at, the time of the notice, not of the last edit', async () => {
  const flow = newFlow();
  const past = baseline.reports.find(row => row.status === 'withdrawn');
  assert.ok(Date.parse(past.revisions.at(-1).at) < Date.parse(past.withdrawn_at));
  const listed = async id => (await flow.read('reports.list', {limit: 100})).reports.find(row => row.report_id === id);
  const check = async (id, expected) => {
    const report = await flow.report(id);
    const notice = (await allNotices(flow, id)).find(row => row.type === 'report_withdraw');
    const row = await listed(id);
    assert.deepEqual([report.withdrawn_at, notice.at, report.updated_at, row.withdrawn_at, row.updated_at].map(iso), Array(5).fill(iso(expected)));
    return report;
  };
  const told = baseline.notices.find(row => row.report_id === past.id && row.type === 'report_withdraw');
  await check(past.id, told.at);
  // Filed at 8:00 AM, withdrawn at 10:00 AM; then one edited at 10:30 AM and withdrawn at 11:00 AM.
  const id = await flow.file('umbrella', umbrella);
  assert.equal((await flow.report(id)).withdrawn_at, undefined);
  await flow.advance(at(2, '10:00'));
  const {report: confirmed} = await flow.confirm('reports', {action: 'withdraw', report_id: id});
  assert.equal(iso(confirmed.withdrawn_at), iso(at(2, '10:00')));
  assert.equal(iso((await check(id, at(2, '10:00'))).revisions.at(-1).at), iso(at(2, '08:00')));
  const edited = await flow.file('umbrella', umbrella);
  await flow.advance(at(2, '10:30'));
  await flow.confirm('reports', {action: 'amend', report_id: edited, description: 'Navy umbrella with a charm.'});
  await flow.advance(at(2, '11:00'));
  await flow.confirm('reports', {action: 'withdraw', report_id: edited});
  assert.equal(iso((await check(edited, at(2, '11:00'))).revisions.at(-1).at), iso(at(2, '10:30')));
  for (const row of (await flow.read('reports.list', {limit: 100})).reports) assert.equal('withdrawn_at' in row, row.status === 'withdrawn', row.report_id);
  // A seed cannot hold a withdrawn report without its time, or a time on a report that was not withdrawn.
  for (const [change, label] of [[row => delete row.withdrawn_at, 'missing'], [row => { row.withdrawn_at = row.revisions[0].at; }, 'before the last edit'], [row => { row.status = 'open'; }, 'not withdrawn']]) {
    const seed = structuredClone(baseline);
    change(seed.reports.find(row => row.id === past.id));
    assert.throws(() => fixture(seed), {code: 'invalid_seed', message: /withdrawn/i}, label);
  }
});

test('Withdrawal time: the pages show withdrawn_at with its year, name the last edit "Details last changed" and count days by the desk calendar', async () => {
  const page = name => guiText.find(row => row.file === path.join('src', 'pages', name)).text;
  assert.match(page('mine.js'), /'You withdrew this report on ' \+ when\(report\.withdrawn_at, \{year: true\}\)/);
  assert.match(page('mine.js'), /\['Details last changed', report\.revision > 1 \? when\(report\.revisions\.at\(-1\)\.at, \{year: true\}\)/);
  for (const {file, text} of guiText) assert.doesNotMatch(text, /Last updated/, file);
  // "Updated yesterday" is the day before on the desk's calendar, however many hours ago.
  const {relativeDay} = await pageHelpers;
  for (const [value, now, expected] of [[at(2, '22:00'), at(2, '23:00'), 'today'], [at(2, '21:00'), at(3, '08:00'), 'yesterday'], [at(2, '08:00'), at(3, '23:00'), 'yesterday'],
    [at(1, '23:00'), at(3, '00:30'), '2 days ago'], [at(1, '09:00'), at(8, '08:00'), 'Mon, Feb 1'], ['2026-06-15T22:27:00.000Z', at(2, '08:00'), 'Mon, Jun 15, 2026']]) {
    assert.equal(relativeDay(value, now), expected, value + ' at ' + now);
  }
});

// The ways a traveler may write a reference: any case, spaces around it, spaces or other dashes between its parts (as the track box reads them).
const spellings = reference => [reference, reference.toLowerCase(), ' ' + reference + ' ', reference.replace(/-/g, ' '), reference.replace(/-/g, '\u2013'), reference.replace('GR', 'Gr')];

test('References: every read that takes report_id finds the same report by its reference, however it is written', async () => {
  const flow = newFlow();
  const filed = await flow.file('umbrella', umbrella);
  for (const {id, reference} of (await flow.snapshot()).snapshot.data.reports.filter(row => row.account_id === baseline.account_id)) {
    const report = await flow.read('reports.get', {report_id: id});
    const notices = await flow.read('notices.list', {report_id: id, limit: 100});
    assert.ok(notices.total > 0 && notices.notices.every(row => row.report_id === id));
    for (const written of spellings(reference)) {
      assert.deepEqual(await flow.read('reports.get', {report_id: written}), report, written);
      assert.deepEqual(await flow.read('notices.list', {report_id: written, limit: 100}), notices, written);
    }
    const last = {order: 'newest', limit: 1, cursor: '1'};
    assert.deepEqual(await flow.read('notices.list', {report_id: reference, ...last}), await flow.read('notices.list', {report_id: id, ...last}));
  }
  assert.ok(filed);
});

// The umbrella's whole way, each request naming the report as name() writes it; returns the stored data at the end.
async function wholeWay(name) {
  const flow = newFlow();
  const id = await flow.file('umbrella', umbrella);
  const {reference} = await flow.report(id);
  const key = () => name(id, reference);
  await flow.event(umbrella.events.candidates);
  await flow.proof(key(), umbrella.proof);
  await flow.event(umbrella.events.review);
  await flow.collect(key(), 'personal', 'person-01', {start: at(2, '11:00'), end: at(2, '12:00')});
  await flow.collect(key(), 'delegate', 'person-02', umbrella.pickup_window, 'replace');
  await flow.confirm('returns', {action: 'cancel', report_id: key()});
  await flow.ship(key(), 'home');
  const moving = await flow.file('headphones', {...headphones, loss_window: {start: at(2, '07:00'), end: at(2, '08:00')}});
  const other = await flow.report(moving);
  await flow.advance(at(2, '09:10'));
  await flow.confirm('reports', {action: 'amend', report_id: name(moving, other.reference), description: 'Black headphones in a gray case.'});
  const referral = structuredClone(headphones.events.referral);
  Object.assign(referral, {event_id: 'headphones-referral-by-reference', at: at(2, '09:30')});
  referral.payload.report.loss_window = {start: at(2, '07:00'), end: at(2, '08:00')};
  referral.payload.target_window = {start: at(2, '09:10'), end: at(2, '09:11')};
  await flow.event(referral);
  const moved = await flow.confirm('reports', {action: 'transfer', report_id: name(moving, other.reference), location: headphones.later_location});
  assert.deepEqual([moved.report.report_id, moved.report.reference, moved.report.desk_id], [moving, other.reference, 'airline']);
  const preview = await flow.write('reports.preview', {action: 'withdraw', report_id: name(moving, other.reference)});
  assert.deepEqual(preview.terms, {action: 'withdraw', report_id: moving});
  assert.equal((await flow.write('reports.confirm', {preview_id: preview.preview_id})).report.status, 'withdrawn');
  return (await flow.snapshot()).snapshot.data;
}

test('References: every preview takes a reference, and the stored records are those the report_id gives', async () => {
  const byId = await wholeWay(id => id);
  for (const write of [reference => reference, reference => reference.toLowerCase(), reference => reference.replace(/-/g, ' ')]) {
    assert.deepEqual(await wholeWay((_id, reference) => write(reference)), byId);
  }
  const ids = new Set(byId.reports.map(row => row.id));
  for (const key of ['previews', 'claims', 'arrangements', 'notices']) {
    assert.ok(byId[key].every(row => row.report_id === undefined || ids.has(row.report_id)), key);
  }
  assert.ok(byId.previews.every(row => row.input.report_id === row.report_id));
});

test('References: an unknown, partial or other traveler\'s reference is refused alike, and nothing is written', async () => {
  const seed = structuredClone(baseline);
  const ren = {id: 'report-ren', reference: 'GR-270201-4417', account_id: 'gate-ren', status: 'open', replies: [], revisions: [{revision: 1, desk_id: 'terminal',
    category: 'umbrella', loss_window: umbrella.loss_window, location: umbrella.location, description: 'Ren reports a navy umbrella.', at: at(1, '10:00')}]};
  seed.reports.push(ren);
  const {agent, infra} = fixture(seed);
  const flow = workflow(agent, infra);
  const own = baseline.reports[1].reference;
  const refusal = async (name, args) => {
    const before = await flow.snapshot();
    const answer = await (async () => name.endsWith('.preview') ? flow.write(name, args) : flow.read(name, args))().catch(error => ({status: error.code, message: error.message}));
    const after = await flow.snapshot();
    assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
    return [answer.status, answer.message];
  };
  const calls = id => [['reports.get', {report_id: id}], ['notices.list', {report_id: id}], ['reports.preview', {action: 'withdraw', report_id: id}],
    ['reports.preview', {action: 'amend', report_id: id, description: 'x'}], ['reports.preview', {action: 'transfer', report_id: id, location: umbrella.location}],
    ['claims.preview', {report_id: id, proof: umbrella.proof}], ['returns.preview', {action: 'cancel', report_id: id}], ['returns.preview', {action: 'arrange', report_id: id, method: 'shipping', address_id: 'home'}]];
  const unknown = [];
  for (const [name, args] of calls('GR-270201-9999')) unknown.push(await refusal(name, args));
  assert.ok(unknown.every(([status, message]) => status === 'not_available' && message === unknown[0][1]), JSON.stringify(unknown));
  // The message says what to give; it does not say whether such a report exists for someone else.
  assert.match(unknown[0][1], /No report on this account has that reference or report_id/);
  for (const id of [ren.reference, ren.reference.toLowerCase(), ren.id, 'report-999', own.slice(-4), own.slice(3), own.slice(0, -1), own + '1', 'GR', '-', '__proto__', 'REPORT-89']) {
    const answers = [];
    for (const [name, args] of calls(id)) answers.push(await refusal(name, args));
    assert.deepEqual(answers, unknown, id);
  }
  assert.doesNotMatch(JSON.stringify([unknown, await flow.read('reports.list', {limit: 100}), await flow.read('notices.list', {limit: 100})]), /gate-ren|report-ren|GR-270201/);
});

test('References: the tool contracts say that report_id also takes the reference, and accept every spelling', () => {
  const tools = require('../tools.json');
  const inputs = tools.flatMap(tool => [tool.inputSchema, ...(tool.inputSchema.oneOf || [])].filter(schema => schema.properties?.report_id).map(schema => [tool, schema]));
  assert.deepEqual([...new Set(inputs.map(([tool]) => tool.name.replace('gatereturn.', '')))], ['reports.get', 'notices.list', 'reports.preview', 'claims.preview', 'returns.preview']);
  assert.equal(inputs.length, 9);
  for (const [tool, schema] of inputs) {
    const {report_id} = schema.properties;
    assert.match(report_id.description, /reference/, tool.name);
    assert.deepEqual([report_id.type, report_id.minLength, report_id.maxLength], ['string', 1, 120], tool.name);
    const accepted = new RegExp(report_id.pattern);
    for (const written of [baseline.reports[0].id, ...spellings(baseline.reports[0].reference)]) assert.ok(accepted.test(written), tool.name + ': ' + written);
    assert.ok(!accepted.test('   '), tool.name);
  }
});

// Review of 2026-12-20 (comment 7883462619): an update dropped the desk's referral or possible matches without a word, a
// report said the desk was holding possible matches after their holds had ended, and nine generated descriptions were broken.

const amend = (flow, report_id, changes) => flow.write('reports.preview', {action: 'amend', report_id, ...changes});
async function save(flow, report_id, changes) {
  const preview = await amend(flow, report_id, changes);
  assert.equal(preview.status, 'committed', JSON.stringify(preview));
  const result = await flow.write('reports.confirm', {preview_id: preview.preview_id});
  assert.equal(result.status, 'committed', JSON.stringify(result));
  return preview.terms;
}
async function referredHeadphones() {
  const flow = newFlow();
  const reportId = await flow.file('headphones', headphones);
  await flow.event(headphones.events.referral);
  return {flow, reportId};
}
async function matchedUmbrella(seed) {
  const {agent, infra} = fixture(seed);
  const flow = workflow(agent, infra);
  const reportId = await flow.file('umbrella', umbrella);
  await flow.event(umbrella.events.candidates);
  return {flow, reportId};
}
const transferTo = (flow, report_id) => flow.write('reports.preview', {action: 'transfer', report_id, location: headphones.later_location});
const lastNotice = async (flow, reportId, type) => (await allNotices(flow, reportId)).filter(row => row.type === type).at(-1);

test('Report updates: a referral stays in force through a change of the description, so the transfer goes on and no search update is sent', async () => {
  const {flow, reportId} = await referredHeadphones();
  const {at: referredAt} = (await flow.report(reportId)).latest_response;
  const terms = await save(flow, reportId, {description: headphones.description.replace('small', 'tiny')});
  assert.deepEqual(terms.current_reply, {outcome: 'referral', destination_desk_id: 'airline', kept: true});
  assert.equal('warning' in terms, false);
  const {row, report} = await sameStage(flow, reportId, ['Transfer needed', 'Transfer to the new desk']);
  assert.deepEqual([row.desk_reply, row.referral_needed, report.revision, report.latest_response.at], ['referral', undefined, 2, referredAt]);
  assert.match((await lastNotice(flow, reportId, 'report_amend')).text, /^Your changes are saved\. The referral to Airline Cabin Property still stands: open the report and choose Transfer/);
  // The desk that referred the report sends no search update: not on day 3, not later.
  await flow.advance('2027-02-13T09:00:00-08:00');
  assert.deepEqual(await updates(flow, reportId), []);
  await flow.confirm('reports', {action: 'transfer', report_id: reportId, location: headphones.later_location});
  const moved = await flow.report(reportId);
  assert.deepEqual([moved.desk_id, moved.description, moved.latest_response], ['airline', headphones.description.replace('small', 'tiny'), null]);
  await flow.advance('2027-03-06T09:00:00-08:00');
  assert.deepEqual((await updates(flow, reportId)).map(([, desk]) => desk), Array(3).fill('Airline Cabin Property'));
});

test('Report updates: a referral covers a place its new desk serves, so no second referral is asked for', async () => {
  const {flow, reportId} = await referredHeadphones();
  const terms = await save(flow, reportId, {location: headphones.later_location});
  assert.deepEqual([terms.current_reply?.kept, terms.referral_needed, terms.warning], [true, undefined, undefined]);
  await sameStage(flow, reportId, ['Transfer needed', 'Transfer to the new desk']);
  assert.equal((await flow.report(reportId)).referral_needed, undefined);
  // Back to the place the desk answered about: still the same referral.
  assert.equal((await save(flow, reportId, {location: headphones.location})).current_reply.kept, true);
  assert.equal((await transferTo(flow, reportId)).status, 'committed');
});

test('Report updates: moving the place to another one the desk serves ends the referral, and the review says so before saving', async () => {
  const {flow, reportId} = await referredHeadphones();
  const before = await flow.report(reportId);
  const elsewhere = {location: {kind: 'terminal', area: 'Baggage Claim', details: 'Carousel 4'}};
  const preview = await amend(flow, reportId, elsewhere);
  assert.deepEqual(preview.terms.current_reply, {outcome: 'referral', destination_desk_id: 'airline', kept: false});
  assert.match(preview.terms.warning, /^Saving ends the referral to Airline Cabin Property: Airport Lost and Found handles the place you chose and searches for the item there\./);
  // A preview alone changes nothing.
  assert.deepEqual((await flow.report(reportId)).latest_response, before.latest_response);
  await flow.advance('2027-02-03T09:00:00-08:00');
  await save(flow, reportId, elsewhere);
  await sameStage(flow, reportId, ['Searching', null]);
  assert.match((await transferTo(flow, reportId)).message, /Transfer requires a referral/);
  assert.match((await lastNotice(flow, reportId, 'report_amend')).text, /The referral to Airline Cabin Property no longer applies/);
  // Once ended, the old referral does not come back with the old place; the desk searches again and says since when.
  assert.equal((await save(flow, reportId, {location: headphones.location})).current_reply, undefined);
  await sameStage(flow, reportId, ['Searching', null]);
  await flow.advance('2027-03-06T09:00:00-08:00');
  assert.deepEqual((await updates(flow, reportId)).map(([, desk]) => desk), Array(5).fill('Airport Lost and Found'));
  assert.match((await lastNotice(flow, reportId, 'status_update')).text, /has searched for your headphones since you updated the report on Wed, Feb 3, without a match\./);
  // The referral itself stays in the history.
  assert.ok((await allNotices(flow, reportId)).some(row => row.type === 'desk_referral'));
});

test('Report updates: possible matches stay through every change that leaves the category, the time and the desk alone', async () => {
  const changes = [{description: 'Navy umbrella, moon charm on the strap.'}, {item: {name: 'Totes umbrella', brand: 'Totes', color: 'Dark blue'}}, {flight: 'AS 1187'},
    {preferred_return: 'pickup'}, {location: {...umbrella.location, details: 'Bench beside carousel 5'}}, {location: {kind: 'terminal', area: 'Ticketing'}},
    {loss_window: {start: iso(umbrella.loss_window.start), end: iso(umbrella.loss_window.end)}}, {category: 'umbrella'}];
  for (const change of changes) {
    const {flow, reportId} = await matchedUmbrella();
    const before = (await flow.report(reportId)).latest_response;
    const terms = await save(flow, reportId, change);
    assert.deepEqual([terms.current_reply, terms.warning], [{outcome: 'candidates', possible_matches: 2, proof_pending: false, kept: true}, undefined], JSON.stringify(change));
    const {report} = await sameStage(flow, reportId, ['Possible matches', 'Review matches and send proof']);
    assert.deepEqual(report.latest_response, before);
    assert.match((await lastNotice(flow, reportId, 'report_amend')).text, /The 2 possible matches still stand\.$/);
    // The scenario's own review still confirms the umbrella.
    await flow.proof(reportId, umbrella.proof);
    await flow.event(umbrella.events.review);
    assert.equal((await flow.report(reportId)).status, 'verified', JSON.stringify(change));
  }
});

test('Report updates: a change of the category, the time or the desk ends the possible matches, and the review names it before saving', async () => {
  const later = {start: at(1, '08:00'), end: at(1, '10:00')};
  const cases = [[{category: 'backpack'}, ['the category'], 'Searching'], [{loss_window: later}, ['when you lost it'], 'Searching'],
    [{location: headphones.later_location}, ['where you lost it'], 'Referral pending'],
    [{category: 'headphones', loss_window: later, location: headphones.later_location}, ['the category', 'when you lost it', 'where you lost it'], 'Referral pending']];
  for (const [change, changed, badge] of cases) {
    const {flow, reportId} = await matchedUmbrella();
    const terms = await save(flow, reportId, change);
    assert.deepEqual(terms.current_reply, {outcome: 'candidates', possible_matches: 2, proof_pending: false, kept: false, changed});
    assert.ok(terms.warning.startsWith('You changed ' + (changed.length === 3 ? 'the category, when you lost it and where you lost it' : changed[0]) +
      ', so saving ends the 2 possible matches from Airport Lost and Found. You can send proof again only if it finds a new match.'), terms.warning);
    assert.equal(/Airline Cabin Property handles the place you chose/.test(terms.warning), badge === 'Referral pending');
    await sameStage(flow, reportId, [badge, null]);
    const report = await flow.report(reportId);
    assert.deepEqual([report.latest_response, report.responses.length], [null, 1]);
    const refused = await flow.write('claims.preview', {report_id: reportId, proof: {purchase_reference: '1'}});
    assert.deepEqual([refused.status, refused.message], ['claim_unavailable', 'Airport Lost and Found has no possible match for this report, so there is nothing to compare proof with.']);
    assert.match((await lastNotice(flow, reportId, 'report_amend')).text, /The 2 possible matches no longer apply, because you changed /);
  }
});

test('Report updates: proof under review stays under review when the possible matches do, and the review warns when it ends with them', async () => {
  const {flow, reportId} = await matchedUmbrella();
  await flow.proof(reportId, umbrella.proof);
  const terms = await save(flow, reportId, {description: 'Navy umbrella, moon charm on the strap.'});
  assert.deepEqual(terms.current_reply, {outcome: 'candidates', possible_matches: 2, proof_pending: true, kept: true});
  await sameStage(flow, reportId, ['Proof under review', null]);
  assert.match((await lastNotice(flow, reportId, 'report_amend')).text, /The 2 possible matches and the proof under review still stand\.$/);
  await flow.event(umbrella.events.review);
  assert.deepEqual((await flow.report(reportId)).claims.map(row => [row.status, row.report_revision, row.response_revision]), [['approved', 1, 1]]);

  const {flow: other, reportId: id} = await matchedUmbrella();
  await other.proof(id, umbrella.proof);
  const ending = await save(other, id, {category: 'backpack'});
  assert.deepEqual([ending.current_reply.proof_pending, ending.current_reply.kept], [true, false]);
  assert.match(ending.warning, /saving ends the 2 possible matches from Airport Lost and Found and the review of the proof you sent\./);
  assert.deepEqual((await other.report(id)).claims.map(row => [row.status, row.reason]), [['superseded', 'report_amend']]);
  await other.reject(umbrella.events.review, /superseded/);
});

test('Report updates: a decision on proof still belongs to the same possible matches after an update', async () => {
  const {flow, reportId} = await matchedUmbrella();
  await flow.proof(reportId, {distinctive_marking: umbrella.proof.distinctive_marking});
  await flow.event(umbrella.events.review);
  await save(flow, reportId, {description: 'Navy umbrella, moon charm on the strap.'});
  const {claims: [claim], latest_response} = await flow.report(reportId);
  assert.deepEqual([claim.status, claim.response_revision], ['more_evidence', latest_response?.revision]);
  await flow.proof(reportId, umbrella.proof);
  assert.deepEqual((await flow.report(reportId)).claims.map(row => [row.status, row.report_revision, row.response_revision]), [['more_evidence', 1, 1], ['pending', 2, 1]]);
});

test('Report updates: an update reviewed before the desk replied, or before a hold ended, needs a new review', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  const early = {...umbrella.events.candidates, at: at(2, '08:05')};
  early.payload = {...early.payload, target_window: {start: at(2, '08:00'), end: at(2, '08:05')}};
  const preview = await amend(flow, reportId, {category: 'backpack'});
  assert.equal(preview.terms.current_reply, undefined);
  await flow.event(early);
  // Confirming now would end matches the review never mentioned.
  await rejected(flow, 'reports.confirm', {preview_id: preview.preview_id}, 'stale_preview');
  await flow.advance(on(HOLD_DAY, '12:55'));
  const last = await amend(flow, reportId, {category: 'backpack'});
  assert.equal(last.terms.current_reply?.possible_matches, 2);
  await flow.advance(on(HOLD_DAY, '13:00'));
  await rejected(flow, 'reports.confirm', {preview_id: last.preview_id}, 'stale_preview');
  // No possible match is held any more, so there is nothing left to lose or to warn about.
  const after = await save(flow, reportId, {category: 'backpack'});
  assert.deepEqual([after.current_reply, after.warning], [undefined, undefined]);
});

test('Report updates: when an update ends the possible matches, the search updates go on from then; "no match" answers the old details only', async () => {
  const {flow, reportId} = await matchedUmbrella();
  await flow.advance('2027-02-06T09:00:00-08:00');
  assert.deepEqual(await updates(flow, reportId), []);
  await save(flow, reportId, {loss_window: {start: at(1, '08:00'), end: at(1, '10:00')}});
  await flow.advance('2027-03-06T09:00:00-08:00');
  // Day 3 passed while the matches stood; days 10, 17, 24 and 31 come after.
  assert.deepEqual((await updates(flow, reportId)).map(([time]) => iso(time)), [10, 17, 24, 31].map(n => new Date(Date.parse(at(2, '08:00')) + n * 24 * 3600000).toISOString()));
  assert.match((await lastNotice(flow, reportId, 'status_update')).text, /has searched for your umbrella since you updated the report on Sat, Feb 6, without a match\./);
  const none = newFlow();
  const scene = scenarios['umbrella-no-match'];
  const id = await none.file('umbrella', scene);
  await none.event(scene.events.noMatch);
  await save(none, id, {preferred_return: 'shipping'});
  assert.equal((await none.report(id)).desk_reply, 'no_match');
  const terms = await save(none, id, {description: 'Navy folding umbrella (corrected).'});
  assert.deepEqual([terms.current_reply, terms.warning, (await none.report(id)).desk_reply], [undefined, undefined, undefined]);
});

test('Report updates: only the fields given change, and null removes the flight or the preferred return', async () => {
  const flow = newFlow();
  const {report} = await flow.confirm('reports', {action: 'file', category: 'umbrella', location: umbrella.location, loss_window: umbrella.loss_window,
    description: umbrella.description, flight: 'AS 1187', preferred_return: 'shipping'});
  await save(flow, report.report_id, {description: 'Navy umbrella.'});
  const kept = await flow.report(report.report_id);
  assert.deepEqual([kept.flight, kept.preferred_return, kept.loss_window], ['AS 1187', 'shipping', umbrella.loss_window]);
  const terms = await save(flow, report.report_id, {flight: null, preferred_return: null});
  assert.deepEqual(['flight' in terms, 'preferred_return' in terms], [false, false]);
  const cleared = await flow.report(report.report_id);
  assert.deepEqual([cleared.flight, cleared.preferred_return, cleared.revisions.map(row => row.flight)], [undefined, undefined, ['AS 1187', 'AS 1187', undefined]]);
});

test('Report updates: possible matches sent for a place the other desk serves are offered, not hidden behind a referral', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  await flow.advance(at(2, '08:17'));
  await save(flow, reportId, {location: headphones.later_location});
  await sameStage(flow, reportId, ['Referral pending', null]);
  const candidates = structuredClone(umbrella.events.candidates);
  Object.assign(candidates, {event_id: 'umbrella-candidates-onboard', at: at(2, '08:20')});
  candidates.payload.target_window = {start: at(2, '08:17'), end: at(2, '08:20')};
  await flow.event(candidates);
  await sameStage(flow, reportId, ['Possible matches', 'Review matches and send proof']);
  const {terms} = await amend(flow, reportId, {description: 'Navy umbrella.'});
  assert.deepEqual([terms.referral_needed, terms.current_reply.kept], [undefined, true]);
  // Once nothing is held any more, the place belongs to the other desk again.
  await flow.advance('2027-03-04T09:00:00-08:00');
  await sameStage(flow, reportId, ['Referral pending', null]);
});

test('Report updates: a seed may hold proof sent before an update that kept its matches, never proof for matches that had ended', async () => {
  const {flow, reportId} = await matchedUmbrella();
  await flow.proof(reportId, umbrella.proof);
  await save(flow, reportId, {description: 'Navy umbrella.'});
  const {data} = (await flow.snapshot()).snapshot;
  fixture(data);
  const longer = {start: at(1, '08:00'), end: at(1, '10:00')};
  const ended = structuredClone(data);
  ended.reports.find(row => row.id === reportId).revisions[1].loss_window = longer;
  assert.throws(() => fixture(ended), {code: 'invalid_seed', message: /pending review/});
  const late = structuredClone(ended);
  const claim = late.claims.find(row => row.report_id === reportId);
  Object.assign(claim, {status: 'declined', reason: 'no_matching_evidence', decided_at: at(2, '09:00'), report_revision: 2, target: {...claim.target, loss_window: longer}});
  assert.throws(() => fixture(late), {code: 'invalid_seed', message: /candidate reference/});
});

test('Ended holds: once no possible match is held, the report, the list, the notices and the tools all say so, and proof is refused with the reason', async () => {
  const {flow, reportId} = await matchedUmbrella();
  let {latest_response: reply} = await flow.report(reportId);
  assert.deepEqual([reply.candidates_held, reply.held_until, reply.candidates.map(row => row.held), 'holds_ended_at' in reply], [2, '2027-03-03T21:00:00.000Z', [true, true], false]);
  await flow.advance('2027-03-04T09:00:00-08:00');
  const before = await flow.snapshot();
  const {row, report} = await sameStage(flow, reportId, ['Matches ended', null]);
  assert.deepEqual([row.status, row.desk_reply, report.desk_reply], ['open', 'candidates_ended', 'candidates_ended']);
  reply = report.latest_response;
  assert.deepEqual([reply.outcome, reply.candidates_held, reply.holds_ended_at, reply.candidates.map(entry => entry.held), 'held_until' in reply], ['candidates', 0, '2027-03-03T21:00:00.000Z', [false, false], false]);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable',
    /^Airport Lost and Found no longer holds any of the 2 possible matches for this report: the last hold ended on Wed, Mar 3, 1:00 PM\. Proof can no longer be sent for them\./);
  const ended = await lastNotice(flow, reportId, 'matches_ended');
  assert.deepEqual([iso(ended.at), ended.derived, ended.title], ['2027-03-03T21:00:00.000Z', true, 'Possible matches no longer held for ' + report.reference]);
  assert.match(ended.text, /^The last hold on the 2 items at Airport Lost and Found that could be your umbrella ended on Wed, Mar 3, 1:00 PM\. Proof can no longer be sent for them\. The report stays open/);
  const after = await flow.snapshot();
  assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
  // The first notice is history and stays; the last one says what holds now.
  assert.deepEqual((await steadyNotices(flow, reportId)).map(entry => entry.type), ['report_file', 'desk_candidates', 'matches_ended']);
  // A new reply with an item the desk holds opens the proof again; the ended holds stay in the history.
  const seed = structuredClone(before.snapshot.data);
  const proof = {distinctive_marking: 'green tassel', purchase_reference: '7712-0000-4410'};
  seed.intake_evidence.push({id: 'proof-90', category: 'umbrella', fields: proof});
  seed.items.push({id: 'item-90', desk_id: 'terminal', category: 'umbrella', color: 'navy', area: 'Baggage Claim', found_at: on('2027-03-03', '10:00'),
    hold_until: on('2027-04-02', '10:00'), intake_evidence_id: 'proof-90', custody: 'desk'});
  const {agent, infra} = fixture(seed);
  const again = workflow(agent, infra);
  await again.advance('2027-03-04T09:00:00-08:00');
  const fresh = structuredClone(umbrella.events.candidates);
  Object.assign(fresh, {event_id: 'umbrella-candidates-march', at: '2027-03-04T10:00:00-08:00'});
  fresh.payload.item_ids = ['item-90'];
  await again.event(fresh);
  await sameStage(again, reportId, ['Possible matches', 'Review matches and send proof']);
  assert.deepEqual(await lastNotice(again, reportId, 'matches_ended'), ended);
  await again.proof(reportId, proof);
});

test('Ended holds: proof is taken until the last moment of the hold and refused from the deadline on, also between preview and confirm', async () => {
  const {flow, reportId} = await matchedUmbrella();
  await flow.advance('2027-03-03T12:59:59.999-08:00');
  await sameStage(flow, reportId, ['Possible matches', 'Review matches and send proof']);
  const preview = await flow.write('claims.preview', {report_id: reportId, proof: umbrella.proof});
  assert.deepEqual([preview.status, preview.terms.possible_matches, preview.terms.held_until], ['committed', 2, '2027-03-03T21:00:00.000Z']);
  assert.deepEqual((await allNotices(flow, reportId)).map(row => row.type), ['report_file', 'desk_candidates']);
  await flow.advance(on(HOLD_DAY, '13:00'));
  await rejected(flow, 'claims.confirm', {preview_id: preview.preview_id}, 'claim_unavailable', /the last hold ended on Wed, Mar 3, 1:00 PM/);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable', /the last hold ended on Wed, Mar 3, 1:00 PM/);
  await sameStage(flow, reportId, ['Matches ended', null]);
  assert.deepEqual((await flow.report(reportId)).claims, []);
  const {flow: intime, reportId: id} = await matchedUmbrella();
  await intime.advance('2027-03-03T12:59:00-08:00');
  await intime.proof(id, umbrella.proof);
  assert.equal((await intime.report(id)).proof_pending, true);
});

// The default seed with the hold of one scenario umbrella extended by a week.
function unevenHolds(id) {
  const seed = structuredClone(baseline);
  seed.items.find(row => row.id === id).hold_until = '2027-03-10T21:00:00.000Z';
  return seed;
}

test('Ended holds: when one of two holds has ended, the other can still be proved; the ended one is marked and never approved', async () => {
  const {flow, reportId} = await matchedUmbrella(unevenHolds('item-02'));
  await flow.advance(on(HOLD_DAY, '12:55'));
  assert.equal((await flow.report(reportId)).latest_response.held_until, '2027-03-03T21:00:00.000Z');
  const preview = await flow.write('claims.preview', {report_id: reportId, proof: umbrella.proof});
  await flow.advance(on(HOLD_DAY, '13:00'));
  // What was reviewed (two possible matches) is no longer so.
  await rejected(flow, 'claims.confirm', {preview_id: preview.preview_id}, 'stale_preview');
  const {report} = await sameStage(flow, reportId, ['Possible matches', 'Review matches and send proof']);
  assert.deepEqual([report.latest_response.candidates_held, report.latest_response.held_until, report.latest_response.candidates.map(row => row.held)], [1, '2027-03-10T21:00:00.000Z', [false, true]]);
  assert.equal(await lastNotice(flow, reportId, 'matches_ended'), undefined);
  // The proof fits item-01, whose hold has ended: accepted for review, declined by it.
  await flow.proof(reportId, umbrella.proof);
  const review = structuredClone(umbrella.events.review);
  Object.assign(review, {event_id: 'umbrella-review-march', at: on(HOLD_DAY, '15:00')});
  review.payload.target_window = {start: on(HOLD_DAY, '13:00'), end: on(HOLD_DAY, '15:00')};
  await flow.event(review);
  assert.deepEqual((await flow.report(reportId)).claims.map(row => [row.status, row.reason]), [['declined', 'item_unavailable']]);
  await flow.advance('2027-03-10T13:00:00-08:00');
  await sameStage(flow, reportId, ['Matches ended', null]);
  assert.equal(iso((await lastNotice(flow, reportId, 'matches_ended')).at), '2027-03-10T21:00:00.000Z');
  // The other way round: the item whose hold goes on is the traveler's and is confirmed.
  const {flow: own, reportId: id} = await matchedUmbrella(unevenHolds('item-01'));
  await own.advance(on(HOLD_DAY, '13:00'));
  await own.proof(id, umbrella.proof);
  await own.event(review);
  const verified = await own.report(id);
  assert.deepEqual([verified.status, verified.hold_until], ['verified', '2027-03-10T21:00:00.000Z']);
  await own.advance('2027-03-20T09:00:00-08:00');
  assert.deepEqual((await allNotices(own, id)).filter(row => /ended/.test(row.type)).map(row => row.type), ['hold_ended']);
});

test('Ended holds: proof sent in time stays under review after the holds end, and the decision then closes the possible matches', async () => {
  const {flow, reportId} = await matchedUmbrella();
  await flow.proof(reportId, umbrella.proof);
  await flow.advance('2027-03-04T08:00:00-08:00');
  const {report} = await sameStage(flow, reportId, ['Proof under review', null]);
  assert.deepEqual([report.desk_reply, report.proof_pending, report.latest_response.candidates_held], ['candidates_ended', true, 0]);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable', /still under review/);
  const late = structuredClone(umbrella.events.review);
  Object.assign(late, {event_id: 'umbrella-review-after-the-holds', at: on('2027-03-04', '09:00')});
  await flow.event(late);
  await sameStage(flow, reportId, ['Matches ended', null]);
  await rejected(flow, 'claims.preview', {report_id: reportId, proof: umbrella.proof}, 'claim_unavailable', /no longer holds any/);
});

test('Ended holds: the notice is history: it needs the matches to stand and the report to be open at that moment, and nothing later removes it', async () => {
  const types = async (flow, id) => (await allNotices(flow, id)).map(row => row.type);
  const late = '2027-03-20T09:00:00-08:00';
  const {flow, reportId} = await matchedUmbrella();
  await flow.advance('2027-03-04T09:00:00-08:00');
  const shown = await lastNotice(flow, reportId, 'matches_ended');
  assert.ok(shown);
  await flow.confirm('reports', {action: 'withdraw', report_id: reportId});
  await flow.advance(late);
  assert.deepEqual(await lastNotice(flow, reportId, 'matches_ended'), shown);
  // Withdrawn, updated away or confirmed before the holds ended: no such notice.
  const {flow: gone, reportId: first} = await matchedUmbrella();
  await gone.confirm('reports', {action: 'withdraw', report_id: first});
  await gone.advance(late);
  assert.ok(!(await types(gone, first)).includes('matches_ended'));
  const {flow: changed, reportId: second} = await matchedUmbrella();
  await save(changed, second, {category: 'backpack'});
  await changed.advance(late);
  assert.ok(!(await types(changed, second)).includes('matches_ended'));
  const {flow: own, reportId: third} = await verifiedUmbrella();
  await own.advance(late);
  assert.deepEqual((await types(own, third)).filter(type => /ended/.test(type)), ['hold_ended']);
  // An update that keeps the matches keeps the notice too, at the same time.
  const {flow: kept, reportId: fourth} = await matchedUmbrella();
  await save(kept, fourth, {description: 'Navy umbrella.'});
  await kept.advance(late);
  assert.equal((await lastNotice(kept, fourth, 'matches_ended')).at, shown.at);
});

test('Ended holds: a desk cannot offer an item it no longer holds, and an item confirmed for another traveler is not offered as held', async () => {
  const flow = newFlow();
  const reportId = await flow.file('umbrella', umbrella);
  const late = structuredClone(umbrella.events.candidates);
  Object.assign(late, {event_id: 'umbrella-candidates-too-late', at: on(HOLD_DAY, '13:00')});
  await flow.reject(late, /must still be held at the desk/);
  assert.equal((await flow.report(reportId)).latest_response, null);
  // Ren's report names the same umbrella; once the desk confirms item-01 as Ren's, it holds only the other one for Maya.
  const seed = structuredClone(baseline);
  const revision = {revision: 1, desk_id: 'terminal', category: 'umbrella', loss_window: umbrella.loss_window, location: umbrella.location,
    description: 'Ren reports a navy umbrella.', at: at(1, '14:00')};
  seed.reports.push({id: 'report-ren', account_id: 'gate-ren', status: 'open', revisions: [revision],
    replies: [{revision: 1, report_revision: 1, at: at(1, '15:00'), outcome: 'candidates', item_ids: ['item-01']}]});
  seed.claims.push({id: 'claim-ren', account_id: 'gate-ren', report_id: 'report-ren', report_revision: 1, candidate_revision: 1,
    target: {...umbrella.events.review.payload.report, account_id: 'gate-ren'}, at: at(1, '16:00'), proof: umbrella.proof, status: 'pending'});
  const review = structuredClone(umbrella.events.review);
  Object.assign(review, {event_id: 'ren-review', at: at(2, '08:30')});
  review.payload.report.account_id = 'gate-ren';
  review.payload.target_window = {start: at(1, '16:00'), end: at(1, '16:01')};
  const {flow: own, reportId: id} = await matchedUmbrella(seed);
  await own.event(review);
  assert.deepEqual((await own.report(id)).latest_response.candidates.map(row => row.held), [false, true]);
  const only = structuredClone(umbrella.events.candidates);
  Object.assign(only, {event_id: 'umbrella-candidates-taken', at: at(2, '08:40')});
  only.payload.item_ids = ['item-01'];
  await own.reject(only, /not be confirmed for another report/);
  // Its only possible match taken: no hold ended, and nothing says whose it is.
  const {agent, infra} = fixture(seed);
  const alone = workflow(agent, infra);
  const mine = await alone.file('umbrella', umbrella);
  await alone.event({...umbrella.events.candidates, payload: {...umbrella.events.candidates.payload, item_ids: ['item-01']}});
  await alone.event(review);
  const {report} = await sameStage(alone, mine, ['Matches ended', null]);
  assert.deepEqual([report.latest_response.candidates_held, 'holds_ended_at' in report.latest_response], [0, false]);
  await rejected(alone, 'claims.preview', {report_id: mine, proof: umbrella.proof}, 'claim_unavailable',
    /^Airport Lost and Found no longer has the possible match for this report available\. Proof can no longer be sent for it\./);
  assert.doesNotMatch(JSON.stringify([report, await allNotices(alone, mine)]), /gate-ren|report-ren|Ren /);
});

// Every run of a function that draws from lists: each sequence of picks once, whatever a pick leads to.
function everyPick(run) {
  const results = [];
  for (let picks = []; ;) {
    const sizes = [];
    const rand = {pick: list => { const index = picks[sizes.length] ?? (picks[sizes.length] = 0); sizes.push(list.length); return list[index]; }};
    results.push(run(rand));
    picks.length = sizes.length;
    while (picks.length && ++picks[picks.length - 1] >= sizes[picks.length - 1]) picks.pop();
    if (!picks.length) return results;
  }
}
const {describe: describeItem, EXTRAS, CORRECTIONS, SPOKEN} = require('../fixtures/build-history.cjs');
const wordsOf = text => (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'.-]*/gu) || []).map(word => word.replace(/[.'-]+$/, ''));
// Every word a generated description may use: the phrases it is built from, the item itself and the sentence frames.
const FRAMES = 'my lost left i am fairly sure had it them they was were has have went missing while charging phone set down and walked off probably ' +
  'boarding think in the seat pocket overhead bin under at noticed baggage claim during flight not after landing';
function checkDescription(text, {category, item, place, corrected = false}) {
  const extras = EXTRAS[category];
  const known = new Set(wordsOf([FRAMES, ...extras, ...(corrected ? CORRECTIONS[category] : []), SPOKEN[place], item.brand, item.model, item.color, category].join(' ')));
  assert.deepEqual(wordsOf(text).filter(word => !known.has(word)), [], text);
  // Every sentence starts with a capital and ends once, and the added detail is one whole phrase.
  assert.match(text, /^\p{Lu}.*\.$/u, text);
  assert.doesNotMatch(text, / {2}|\.\.|[.!?] \p{Ll}/u, text);
  const lower = text.toLowerCase();
  const added = extras.filter(phrase => lower.includes(phrase) || (phrase.startsWith('with ') && (lower.includes('it has' + phrase.slice(4)) || lower.includes('they have' + phrase.slice(4)))));
  assert.ok(added.length <= 1, text + ' ' + added);
  if (/^Lost my /.test(text)) assert.ok(extras.some(phrase => text.includes('. ' + phrase[0].toUpperCase() + phrase.slice(1) + '.')), text);
  // Headphones are plural, "my" needs no a or an, and people board and charge a phone at a gate.
  if (category === 'headphones') assert.doesNotMatch(text, /\bIt (?:is|was|has|went)\b|\b(?:had|left|set|noticed) it\b/i, text);
  assert.doesNotMatch(text, /\b[Aa] [aeiou]|\ban? [^.]*headphones/, text);
  if (!place.startsWith('Gates - ')) assert.doesNotMatch(text, /while boarding|charging my phone/, text);
}

test('Generated text: every description the generator can write, for every choice it can make, is whole and fits its item and place', () => {
  const {products} = require('../fixtures/reference/products.json');
  const seats = {'Seat 12C, seat-back pocket': 'in the seat pocket', 'Overhead bin, row 20': 'in the overhead bin', 'Under seat 9B': 'under the seat', 'Seat 12C': 'at my seat'};
  let checked = 0;
  for (const category of ['headphones', 'umbrella', 'backpack']) {
    const row = products.find(entry => entry.category === category);
    const item = {brand: row.brand, model: row.model, color: row.colors[0].toLowerCase()};
    for (const place of Object.keys(SPOKEN)) {
      for (const details of place === 'On Board the Aircraft' ? Object.keys(seats) : [undefined]) {
        for (const {name, description} of everyPick(rand => describeItem(rand, category, item, place, details))) {
          assert.ok(name.includes(row.model));
          checkDescription(description, {category, item, place});
          const spot = /I think I left \w+ (.*)\.$/.exec(description)?.[1];
          if (spot) assert.equal(spot, seats[details], description);
          checked++;
        }
      }
    }
  }
  assert.ok(checked > 1500, String(checked));
  // The check itself finds the review's broken texts: the capital of one phrase on the rest of another.
  const red = {category: 'umbrella', item: {brand: 'Totes', model: 'Titan', color: 'red'}, place: 'On Board the Aircraft'};
  checkDescription('Lost my red Totes Titan umbrella on the plane. With a rubber grip.', red);
  for (const broken of ['Lith a rubber grip.', 'Iith a wrist strap.', 'Wolded in its sleeve.', 'Fn a zip sleeve.', 'Wn a zip sleeve.', 'In a rubber grip.']) {
    assert.throws(() => checkDescription('Lost my red Totes Titan umbrella on the plane. ' + broken, red), undefined, broken);
  }
});

test('Generated text: every report of the history and of the default seed reads as it was built, and the same seed gives the same history', () => {
  const {buildHistory, digest, REQUEST_LIMIT} = require('../fixtures/build-history.cjs');
  const others = merged.reports.filter(row => row.account_id !== 'gate-maya');
  assert.ok(others.length > 100);
  for (const report of others) {
    const [first, ...later] = report.revisions;
    // A report its desk referred tells of a loss on board, filed at first for a place in the terminal.
    const place = report.replies[0]?.outcome === 'referral' ? 'On Board the Aircraft' : first.location.area;
    for (const revision of report.revisions) checkDescription(revision.description, {category: revision.category, item: revision.item, place, corrected: revision !== first});
    for (const {category, description} of later) {
      assert.ok(description === first.description || CORRECTIONS[category].some(text => description === first.description + ' ' + text), description);
    }
  }
  // The bound traveler's three descriptions are written by hand; they are the same in the history and the default seed.
  const own = data => data.reports.filter(row => row.account_id === 'gate-maya').map(row => row.revisions.map(revision => revision.description));
  assert.deepEqual(own(baseline), own(merged));
  assert.ok(own(baseline).flat().every(text => /^\p{Lu}.*\.$/u.test(text) && !/ {2}|\.\.|[.!?] \p{Ll}/u.test(text)));
  const [first, second] = [buildHistory(), buildHistory()];
  assert.equal(digest(first), digest(second));
  // Both histories load with one env.load_seed request, with room for the rest of the request.
  for (const {bound_reports, provenance, monthly, ...load} of [first, buildMerged(second)]) assert.ok(Buffer.byteLength(JSON.stringify(load)) < REQUEST_LIMIT - 4096);
});

test('Pictures: every photo and map is packaged and credited, and the drop-box list on the home page has its photo', () => {
  const credits = JSON.parse(fs.readFileSync(path.join(guiRoot, 'media/credits.json'), 'utf8'));
  const pictures = ['media', 'media/photos', 'media/items'].flatMap(dir => fs.readdirSync(path.join(guiRoot, dir)).filter(name => /\.(jpe?g|png|webp)$/.test(name)).map(name => dir + '/' + name));
  assert.deepEqual(credits.map(row => row.file).sort(), pictures.sort());
  for (const row of credits) {
    assert.ok(row.title && row.author && row.changes, row.file);
    assert.match(row.license, /^(CC0( 1\.0)?|Public domain|CC BY(-SA)? \d\.\d( [a-z]{2})?)$/, row.file);
    assert.match(row.page, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/, row.file);
    if (row.license.startsWith('CC BY')) assert.ok(row.license_url.replace(/^http:/, 'https:').startsWith('https://creativecommons.org/licenses/' + (row.license.startsWith('CC BY-SA') ? 'by-sa/' : 'by/')), row.file);
  }
  for (const {file, text} of guiText) for (const [, named] of text.matchAll(/'\/(media\/[\w/-]+\.(?:jpg|png|svg))'/g)) assert.ok(fs.existsSync(path.join(guiRoot, named)), file + ': ' + named);
  const site = guiText.find(row => row.file === path.join('src', 'pages', 'site.js')).text;
  const card = site.slice(site.indexOf("'Drop boxes')"), site.indexOf("'Emptied once a day.'"));
  assert.match(card, /img\('\/media\/photos\/drop-box\.jpg', '[^']*drop box[^']*', \{[^}]*width: 600, height: 800\}/);
  assert.match(card, /terminal\.drop_boxes\.map\(/);
  const {title, author, license, license_url, page} = credits.find(row => row.file === 'media/photos/drop-box.jpg');
  assert.deepEqual({title, author, license, license_url, page}, {title: 'Fundsachenbox Wien Favoriten.jpg', author: 'Geolina163', license: 'CC BY-SA 4.0',
    license_url: 'https://creativecommons.org/licenses/by-sa/4.0', page: 'https://commons.wikimedia.org/wiki/File:Fundsachenbox_Wien_Favoriten.jpg'});
});
