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
  Object.assign(late, {event_id: 'umbrella-review-after-hold', at: at(7, '09:00')});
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

  await flow.advance(at(6, '09:00'));
  options = (await flow.report(reportId)).return_options;
  assert.deepEqual(options.pickup_windows, [{start: iso(at(6, '09:00')), end: iso(at(6, '13:00'))}]);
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
    {start: at(6, '12:30'), end: at(6, '13:30')}];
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
  await flow.advance(at(6, '13:00'));
  const report = await flow.report(reportId);
  assert.equal(report.status, 'expired');
  assert.equal(report.return_options, undefined);
  await rejected(flow, 'returns.preview', pickup(reportId, 'personal', 'person-01', {start: at(6, '14:00'), end: at(6, '15:00')}),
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
  dispatch.payload = {...dispatch.payload, stage: 'dispatched', shipment_ref: 'ship-umbrella-01'};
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
  await flow.advance(at(6, '13:00'));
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
  // Candidate summaries stay limited to five fields; brand and model are not disclosed to other claimants.
  await flow.event(headphones.events.referral);
  await flow.confirm('reports', {action: 'transfer', report_id: summary.report_id, location: headphones.later_location});
  await flow.event(headphones.events.intake);
  await flow.event(headphones.events.candidates);
  const [candidate] = (await flow.report(summary.report_id)).latest_response.candidates;
  assert.deepEqual(Object.keys(candidate).sort(), ['area', 'category', 'color', 'desk_id', 'found_date']);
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
  for (const row of notices) assert.doesNotMatch(row.title + row.text, /report-\d|item-\d|proof-\d|\d{4}-\d\d-\d\dT/);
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
