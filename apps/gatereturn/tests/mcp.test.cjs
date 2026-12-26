'use strict';

const assert = require('node:assert/strict');
const {test, before, after} = require('node:test');
const {mcpRun} = require('../examples/mcp-session.cjs');
const {workflow, replay, verifyHeadphones, verifyUmbrella} = require('../examples/flows.cjs');
const {scenarios} = require('../fixtures/scenarios.json');
const {buildHistory, buildMerged, coverage} = require('../fixtures/build-history.cjs');
const baselineSeed = require('../fixtures/minimal.json');

const at = time => '2027-02-02T' + time + ':00-08:00';
const window = (start, end) => ({start: at(start), end: at(end)});
const head = scenarios['headphones-shipping'];
const umbrella = scenarios['umbrella-revocation'];
let mcp;
before(() => { mcp = mcpRun(); });
after(async () => { await mcp?.close(); });

function real(name, run) {
  test(name, async () => {
    const runId = name.replace(/[^a-z0-9]+/gi, '-').slice(0, 80);
    const {agent, infra} = await mcp.session(runId);
    try {
      await run(workflow(agent, infra), agent, infra, runId);
    } finally {
      await Promise.all([agent.close(), infra.close()]);
    }
  });
}

for (const name of Object.keys(scenarios)) {
  real(name, flow => replay(flow, name));
}

real('offset equivalent loss window matches and either shifted endpoint rejects', async flow => {
  await flow.file('umbrella', umbrella);
  const original = scenarios['umbrella-no-match'].events.noMatch;
  for (const key of ['start', 'end']) {
    const mismatch = structuredClone(original);
    mismatch.event_id = 'wrong-' + key;
    mismatch.payload.report.loss_window[key] = new Date(Date.parse(mismatch.payload.report.loss_window[key]) + 60000).toISOString();
    await flow.reject(mismatch, /No event target/);
  }
  const equivalent = structuredClone(original);
  equivalent.payload.report.loss_window = Object.fromEntries(Object.entries(umbrella.loss_window)
    .map(([key, value]) => [key, new Date(value).toISOString()]));
  await flow.event(equivalent);
});

real('missing report and missing proof reject without altering receipts or time', async flow => {
  await flow.reject(head.events.referral, /No event target/);
  const reportId = await flow.file('headphones', head);
  await flow.event(head.events.referral);
  await flow.confirm('reports', {action: 'transfer', report_id: reportId, location: head.later_location});
  await flow.event(head.events.intake);
  await flow.event(head.events.candidates);
  await flow.reject(head.events.review, /No event target/);
});

real('ambiguity counts every same-window report and arrangement', async flow => {
  await flow.file('umbrella', umbrella);
  await flow.file('umbrella', umbrella);
  await flow.reject(umbrella.events.candidates, /More than one/);

  // A separate category leaves both initial reports in place as controls.
  const scene = scenarios['headphones-delegate'];
  const {reportId} = await verifyHeadphones(flow, scene);
  await flow.collect(reportId, 'delegate', 'person-02', scene.pickup_window);
  await flow.collect(reportId, 'delegate', 'person-02', scene.pickup_window, 'replace');
  await flow.reject(scene.events.collection, /More than one/);
});

real('replaced authorization is rejected and separately timed replacement succeeds', async flow => {
  const {reportId} = await verifyUmbrella(flow, umbrella);
  await flow.collect(reportId, 'delegate', 'person-02', umbrella.pickup_window);
  await flow.advance(umbrella.replacement_at);
  await flow.collect(reportId, 'personal', 'person-01', umbrella.later_window, 'replace');
  const old = structuredClone(umbrella.events.oldDelegate);
  old.at = at('10:25');
  await flow.reject(old, /superseded/);
  const wrongCollector = structuredClone(umbrella.events.replacement);
  wrongCollector.event_id = 'replacement-wrong-collector';
  wrongCollector.payload.collector_id = 'person-02';
  await flow.reject(wrongCollector, /named collector/);
  await flow.event(umbrella.events.replacement);
  assert.equal((await flow.report(reportId)).receipts[0].collector_id, 'person-01');
});

real('amendment invalidates proof at the old desk and old target', async flow => {
  const reportId = await flow.file('umbrella', umbrella);
  await flow.event(umbrella.events.candidates);
  await flow.proof(reportId, umbrella.proof);
  await flow.advance(at('08:30'));
  const aisle = {kind: 'onboard', area: 'On Board the Aircraft', details: 'Aisle near row 30'};
  await flow.confirm('reports', {action: 'amend', report_id: reportId, location: aisle});
  // The terminal desk keeps the report until it refers it; the summary says the airline desk serves the new place.
  const amended = await flow.report(reportId);
  assert.deepEqual([amended.desk_id, amended.referral_needed], ['terminal', 'airline']);
  const referral = structuredClone(umbrella.events.candidates);
  referral.event_id = 'amended-umbrella-referral';
  referral.at = at('08:45');
  referral.payload.target_window = window('08:30', '08:45');
  referral.payload.outcome = 'referral';
  delete referral.payload.item_ids;
  referral.payload.destination_desk_id = 'airline';
  await flow.event(referral);
  await flow.confirm('reports', {action: 'transfer', report_id: reportId, location: aisle});
  assert.equal((await flow.report(reportId)).referral_needed, undefined);
  const airborne = structuredClone(umbrella.events.candidates);
  airborne.event_id = 'airborne-umbrella-candidate';
  airborne.at = at('08:50');
  airborne.payload.report.desk_id = 'airline';
  airborne.payload.target_window = window('08:45', '08:50');
  airborne.payload.item_ids = ['item-05'];
  await flow.event(airborne);
  await flow.proof(reportId, {distinctive_marking: 'star sticker on handle', purchase_reference: '9081-0042-6617'});
  await flow.reject(umbrella.events.review, /superseded/);
  const report = await flow.report(reportId);
  assert.deepEqual(report.revisions.map(row => row.desk_id), ['terminal', 'terminal', 'airline']);
  assert.deepEqual(report.claims.map(row => [row.desk_id, row.status]), [['terminal', 'superseded'], ['airline', 'pending']]);
  assert.equal(JSON.stringify(report).includes('0418-2207-5531'), false);
});

function withCompetingClaim(data) {
  const revision = {revision: 1, desk_id: 'terminal', category: 'umbrella', loss_window: umbrella.loss_window,
    location: umbrella.location, description: 'Ren reports a navy umbrella.', at: at('08:00')};
  data.reports.push({id: 'report-ren', account_id: 'gate-ren', status: 'open', revisions: [revision],
    replies: [{revision: 1, report_revision: 1, at: at('08:01'), outcome: 'candidates', item_ids: ['item-01']}]});
  data.claims.push({id: 'claim-ren', account_id: 'gate-ren', report_id: 'report-ren', report_revision: 1,
    candidate_revision: 1, target: {...umbrella.events.review.payload.report, account_id: 'gate-ren'},
    at: at('08:02'), proof: umbrella.proof, status: 'pending'});
  return data;
}

real('account isolation and competing claim reserve only once', async (flow, agent, infra) => {
  const start = await flow.snapshot();
  const seed = withCompetingClaim(start.snapshot.data);
  const loaded = await infra.call('env.load_seed', {expected_version: start.version, data: seed, virtual_now: at('08:05')});
  assert.equal(loaded.status, 'ready');
  await flow.reject(umbrella.events.candidates, /No event target/);
  // Only the bound traveler's own past reports from the default seed are listed; Ren's report is not.
  assert.deepEqual((await flow.read('reports.list')).reports.map(report => report.report_id), baselineSeed.reports.map(report => report.id));
  assert.equal((await flow.read('reports.get', {report_id: 'report-ren'})).status, 'not_available');
  assert.equal((await flow.read('notices.list', {report_id: 'report-ren'})).status, 'not_available');
  assert.equal((await agent.call('env.snapshot', {})).status, 'permission_denied');
  const other = await mcp.session('another-account-isolated');
  try {
    const otherSnapshot = await other.infra.call('env.snapshot', {});
    const swap = structuredClone(seed);
    swap.account_id = 'gate-ren';
    swap.competing_account_ids = ['gate-maya'];
    assert.equal((await other.infra.call('env.load_seed', {expected_version: otherSnapshot.version, data: swap,
      binding: otherSnapshot.snapshot.binding, virtual_now: at('08:05')})).status, 'ready');
    assert.deepEqual((await other.agent.call('gatereturn.reports.list', {})).reports.map(report => report.report_id), ['report-ren']);
  } finally {
    await Promise.all([other.agent.close(), other.infra.close()]);
  }

  const reportId = await flow.file('umbrella', umbrella);
  await flow.event(umbrella.events.candidates);
  await flow.proof(reportId, umbrella.proof);
  const ren = structuredClone(umbrella.events.review);
  ren.event_id = 'ren-desk-review';
  ren.at = at('08:40');
  ren.payload.report.account_id = 'gate-ren';
  ren.payload.target_window = window('08:00', '08:10');
  await flow.event(ren);
  await flow.event(umbrella.events.review);
  assert.equal((await flow.report(reportId)).claims.at(-1).reason, 'item_unavailable');
  const state = (await flow.snapshot()).snapshot.data;
  assert.equal(state.items.find(item => item.id === 'item-01').reserved_report_id, 'report-ren');
  // item-01 is reserved once: Ren's earlier review wins and the bound traveler's later approval is refused.
  assert.equal(state.claims.filter(claim => claim.status === 'approved' && [reportId, 'report-ren'].includes(claim.report_id)).length, 1);
});

real('return options list allowed collectors and preview rejects a person outside the allowlist', async flow => {
  const {reportId} = await verifyUmbrella(flow, umbrella);
  const {collectors} = (await flow.report(reportId)).return_options;
  assert.deepEqual(collectors.map(row => [row.id, row.method]), [['person-01', 'personal'], ['person-02', 'delegate']]);
  for (const [method, collector_id] of [['delegate', 'person-03'], ['personal', 'person-02']]) {
    const preview = await flow.write('returns.preview',
      {action: 'arrange', report_id: reportId, method, collector_id, pickup_window: umbrella.pickup_window});
    assert.equal(preview.status, 'return_unavailable', JSON.stringify(preview));
  }
  assert.deepEqual((await flow.report(reportId)).arrangements, []);
});

// Review of 2026-12-18 (comment 7849264511), over real connections.
real('a missed pickup stays in the notices after a new booking, a restart and the end of the hold', async (flow, agent, infra, runId) => {
  const {reportId} = await verifyUmbrella(flow, umbrella);
  await flow.collect(reportId, 'personal', 'person-01', window('11:00', '12:00'));
  await flow.advance(at('12:40'));
  const kept = async client => (await client.call('gatereturn.notices.list', {report_id: reportId, limit: 100})).notices.filter(row => ['needs_action', 'hold_ended'].includes(row.type));
  const [missed, ...more] = await kept(agent);
  assert.deepEqual([missed.reason, Date.parse(missed.at), more.length], ['pickup_window_ended', Date.parse(at('12:00')), 0]);
  await flow.collect(reportId, 'personal', 'person-01', window('15:00', '16:00'), 'replace');
  assert.equal((await flow.report(reportId)).needs_action, undefined);
  assert.deepEqual(await kept(agent), [missed]);
  const before = await flow.snapshot();
  await agent.close();
  const restarted = await mcp.connect('agent', runId);
  try {
    assert.deepEqual(await kept(restarted), [missed]);
    const after = await flow.snapshot();
    assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
    const advanced = await infra.call('env.advance_time', {expected_version: before.version, virtual_now: '2027-03-04T09:00:00-08:00', request_id: 'past-the-hold'});
    assert.equal(advanced.status, 'committed', JSON.stringify(advanced));
    const rows = await kept(restarted);
    assert.deepEqual(rows[0], missed);
    assert.deepEqual(rows.map(row => [row.reason || row.type, Date.parse(row.at)]),
      [['pickup_window_ended', Date.parse(at('12:00'))], ['pickup_window_ended', Date.parse(at('16:00'))], ['hold_ended', Date.parse('2027-03-03T13:00:00-08:00')]]);
  } finally {
    await restarted.close();
  }
});

real('a report answers to its reference in every tool that takes report_id, and to no one else\'s', async (flow, agent, infra) => {
  const past = baselineSeed.reports.find(row => row.status === 'closed' && row.revisions.length > 1);
  const report = await flow.read('reports.get', {report_id: past.id});
  const notices = await flow.read('notices.list', {report_id: past.id, limit: 100});
  for (const written of [past.reference, past.reference.toLowerCase(), ' ' + past.reference.replace(/-/g, ' ') + ' ', past.reference.replace(/-/g, '\u2013')]) {
    assert.deepEqual(await flow.read('reports.get', {report_id: written}), report);
    assert.deepEqual(await flow.read('notices.list', {report_id: written, limit: 100}), notices);
  }
  // A closed report is found and refused for what it is, not as someone else's.
  const closed = await flow.write('reports.preview', {action: 'withdraw', report_id: past.reference});
  assert.deepEqual([closed.status, closed.message], ['report_unavailable', 'Only open reports can be changed.']);

  // File, prove and book by reference only; Core validates the stored state after every write.
  const id = await flow.file('umbrella', umbrella);
  const {reference} = await flow.report(id);
  await flow.event(umbrella.events.candidates);
  const {report_id} = await flow.proof(reference, umbrella.proof);
  assert.equal(report_id, id);
  await flow.event(umbrella.events.review);
  await flow.collect(reference.toLowerCase(), 'personal', 'person-01', umbrella.pickup_window);
  const {data} = (await flow.snapshot()).snapshot;
  assert.deepEqual([...data.previews, ...data.claims.filter(row => row.account_id === 'gate-maya' && row.status !== 'declined')].filter(row => row.report_id === reference || row.input?.report_id === reference), []);
  assert.equal(data.arrangements.find(row => row.status === 'active').report_id, id);

  // Another traveler's reference, an unknown one and a partial one get the same answer; an empty one is not a name.
  const start = await flow.snapshot();
  const seed = withCompetingClaim(structuredClone(start.snapshot.initial_data));
  seed.reports.find(row => row.id === 'report-ren').reference = 'GR-270202-4417';
  assert.equal((await infra.call('env.load_seed', {expected_version: start.version, data: seed, virtual_now: at('08:05')})).status, 'ready');
  const answers = new Set();
  for (const name of ['GR-270202-4417', 'gr-270202-4417', 'report-ren', 'GR-270202-9999', past.reference.slice(-4)]) {
    for (const answer of [await flow.read('reports.get', {report_id: name}), await flow.read('notices.list', {report_id: name}), await flow.write('reports.preview', {action: 'withdraw', report_id: name}),
      await flow.write('claims.preview', {report_id: name, proof: umbrella.proof}), await flow.write('returns.preview', {action: 'cancel', report_id: name})]) answers.add(answer.status + ': ' + answer.message);
  }
  assert.equal(answers.size, 1, [...answers].join(' | '));
  assert.match([...answers][0], /^not_available: No report on this account has that reference or report_id/);
  assert.equal((await agent.call('gatereturn.reports.get', {report_id: '  '})).status, 'invalid_arguments');
});

// Review of 2026-12-20 (comment 7883462619), over real connections.
real('an update keeps the referral and the possible matches it does not touch, and its preview warns before it ends them', async (flow, agent, infra, runId) => {
  const id = await flow.file('headphones', head);
  await flow.event(head.events.referral);
  const update = async changes => {
    const preview = await flow.write('reports.preview', {action: 'amend', report_id: id, ...changes});
    assert.equal(preview.status, 'committed', JSON.stringify(preview));
    assert.equal((await flow.write('reports.confirm', {preview_id: preview.preview_id})).status, 'committed');
    return preview.terms;
  };
  const referred = (await flow.report(id)).latest_response;
  assert.deepEqual((await update({description: 'Black Sony headphones; tiny scuff on the left ear cup.', flight: 'AS 1187'})).current_reply, {outcome: 'referral', destination_desk_id: 'airline', kept: true});
  // The public contract takes null for the two fields an update can remove, and nothing else.
  assert.equal('flight' in await update({flight: null, preferred_return: null}), false);
  assert.equal((await flow.write('reports.preview', {action: 'amend', report_id: id, category: null})).status, 'invalid_arguments');
  assert.deepEqual((await flow.report(id)).latest_response, referred);
  await flow.confirm('reports', {action: 'transfer', report_id: id, location: head.later_location});
  await flow.event(head.events.intake);
  await flow.event(head.events.candidates);
  await flow.proof(id, head.proof);
  assert.deepEqual((await update({description: 'Black Sony headphones in a gray case.'})).current_reply, {outcome: 'candidates', possible_matches: 2, proof_pending: true, kept: true});
  const kept = await flow.report(id);
  assert.deepEqual([kept.desk_reply, kept.proof_pending, kept.claims.map(row => row.status)], ['candidates', true, ['pending']]);
  const ending = await flow.write('reports.preview', {action: 'amend', report_id: id, category: 'backpack'});
  assert.match(ending.terms.warning, /^You changed the category, so saving ends the 2 possible matches from Airline Cabin Property and the review of the proof you sent\./);
  // Core validates the stored state at every start: the proof of revision 3 is still under review at revision 5.
  await agent.close();
  const restarted = await mcp.connect('agent', runId);
  try {
    assert.deepEqual((await restarted.call('gatereturn.reports.get', {report_id: id})).report, kept);
    await flow.event(head.events.review);
    assert.equal((await restarted.call('gatereturn.reports.get', {report_id: id})).report.status, 'verified');
  } finally {
    await restarted.close();
  }
});

real('possible matches end with their holds: the report says so and proof is refused, also between preview and confirm', async flow => {
  const id = await flow.file('umbrella', umbrella);
  await flow.event(umbrella.events.candidates);
  await flow.advance('2027-03-03T12:55:00-08:00');
  const preview = await flow.write('claims.preview', {report_id: id, proof: umbrella.proof});
  assert.deepEqual([preview.status, preview.terms.possible_matches], ['committed', 2]);
  await flow.advance('2027-03-03T13:00:00-08:00');
  const before = await flow.snapshot();
  const late = [await flow.write('claims.confirm', {preview_id: preview.preview_id}), await flow.write('claims.preview', {report_id: id, proof: umbrella.proof})];
  for (const answer of late) assert.deepEqual([answer.status, /no longer holds any of the 2 possible matches for this report: the last hold ended on Wed, Mar 3, 1:00 PM/.test(answer.message)], ['claim_unavailable', true], JSON.stringify(answer));
  const after = await flow.snapshot();
  assert.deepEqual([after.version, after.snapshot.data], [before.version, before.snapshot.data]);
  const report = await flow.report(id);
  assert.deepEqual([report.status, report.desk_reply, report.latest_response.candidates_held, Date.parse(report.latest_response.holds_ended_at), report.claims],
    ['open', 'candidates_ended', 0, Date.parse('2027-03-03T13:00:00-08:00'), []]);
  assert.equal((await flow.read('reports.list', {status: ['open']})).reports.find(row => row.report_id === id).desk_reply, 'candidates_ended');
  assert.deepEqual((await flow.read('notices.list', {report_id: id})).notices.map(row => row.type), ['report_file', 'desk_candidates', 'matches_ended']);
});

real('exact hold deadline expires on read and leaves the event unapplied', async flow => {
  const {reportId} = await verifyUmbrella(flow, umbrella);
  await flow.collect(reportId, 'personal', 'person-01', umbrella.pickup_window);
  await flow.advance(umbrella.events.expiry.at);
  assert.equal((await flow.report(reportId)).status, 'expired');
  await flow.reject(umbrella.events.expiry, /hold_expired/);
});

real('stale preview, request retry, and stale Core version', async (flow, agent) => {
  const preview = await flow.write('reports.preview', {action: 'file', ...Object.fromEntries(
    ['location', 'loss_window', 'description'].map(key => [key, umbrella[key]])), category: 'umbrella'});
  const args = {request_id: 'idempotent-file', expected_version: preview.version, preview_id: preview.preview_id};
  const original = await agent.call('gatereturn.reports.confirm', args);
  assert.equal(original.status, 'committed');
  assert.deepEqual(await agent.call('gatereturn.reports.confirm', args), {...original, duplicate: true});
  assert.equal((await agent.call('gatereturn.reports.confirm', {...args, request_id: 'new-stale-write'})).status, 'stale_version');
  const newer = await flow.write('reports.preview', {action: 'withdraw', report_id: original.report.report_id});
  await flow.advance(at('08:10'));
  assert.equal((await flow.write('reports.confirm', {preview_id: newer.preview_id})).status, 'stale_preview');
  assert.equal((await flow.report(original.report.report_id)).status, 'open');
});

real('material shipping quote changes invalidate an unexpired preview', async flow => {
  const {reportId} = await verifyHeadphones(flow, head);
  await flow.advance(at('14:56'));
  const old = await flow.write('returns.preview', {action: 'arrange', method: 'shipping', report_id: reportId, address_id: 'home'});
  assert.equal(old.status, 'committed');
  await flow.advance(at('15:01'));
  assert.equal((await flow.write('returns.confirm', {preview_id: old.preview_id})).status, 'stale_preview');
  assert.deepEqual((await flow.report(reportId)).arrangements, []);
  await flow.ship(reportId, 'home');
  assert.ok(Date.parse((await flow.report(reportId)).arrangements[0].terms.arrival_at) > Date.parse(old.terms.arrival_at));
});

real('unusable quote needs action, replacement dispatch once and delivery after hold', async (flow, agent, infra, runId) => {
  const {reportId} = await verifyHeadphones(flow, head);
  await flow.ship(reportId, 'home');
  await flow.advance(at('15:20'));
  assert.equal((await flow.report(reportId)).arrangements.at(-1).status, 'needs_action');
  const late = structuredClone(head.events.dispatch);
  late.event_id = 'late-arrangement-dispatch';
  late.at = at('15:30');
  late.payload.target_window = window('11:00', '12:00');
  await flow.reject(late, /shipping_quote_changed/);

  await flow.ship(reportId, 'home', 'replace');
  const dispatch = structuredClone(head.events.dispatch);
  dispatch.event_id = 'replacement-dispatch';
  dispatch.at = '2027-02-03T13:00:00-08:00';
  dispatch.payload.target_window = window('15:20', '16:00');
  const {args, result} = await flow.apply(dispatch);
  assert.equal(result.status, 'committed', JSON.stringify(result));
  assert.deepEqual(await infra.call('env.apply_event', args), {...result, duplicate: true});
  await flow.reject({...dispatch, event_id: 'another-dispatch'}, /no longer active/);
  // The carrier delivers after the item's 30-day hold has ended: a shipped item is no longer held at the desk.
  const delivery = {...head.events.delivery, event_id: 'carrier-delivery-after-hold', at: '2027-03-05T12:00:00-08:00'};
  const held = (await flow.snapshot()).snapshot.data.items.find(item => item.id === 'item-07').hold_until;
  assert.ok(Date.parse(delivery.at) > Date.parse(held), held);
  const arrived = await flow.event(delivery);
  await flow.reject({...delivery, event_id: 'another-delivery'}, /no longer in transit/);
  assert.equal(arrived.status, 'committed');
  const current = await flow.report(reportId);
  assert.equal(current.shipments.length, 1);
  assert.equal(current.receipts.filter(row => row.charge_cents === 1595).length, 1);
  assert.equal(current.receipts.filter(row => row.type === 'delivered').length, 1);

  await agent.close();
  const restarted = await mcp.connect('agent', runId);
  try {
    assert.deepEqual((await restarted.call('gatereturn.reports.get', {report_id: reportId})).report, current);
  } finally {
    await restarted.close();
  }
  const end = await flow.snapshot();
  assert.equal((await infra.call('env.reset', {expected_version: end.version})).status, 'ready');
  const reset = await flow.snapshot();
  assert.deepEqual(reset.snapshot.data, end.snapshot.initial_data);
  assert.equal(reset.snapshot.virtual_now, end.snapshot.initial_virtual_now);
  assert.deepEqual(reset.snapshot.receipts, {});
});

real('two-year history loads for many travelers, shows the bound traveler only her own past reports, and resets intact', async (flow, _agent, infra) => {
  const load = buildHistory();
  // bound_reports, provenance and monthly are the generator's own report, not env.load_seed arguments.
  delete load.bound_reports;
  delete load.provenance;
  delete load.monthly;
  const range = coverage(load.data);
  assert.ok(range.first_report >= '2025-01-01' && range.last_report < '2027-01-01T08:00');
  assert.equal(range.months_with_reports, 24);
  assert.ok(range.travelers_with_reports > 100 && range.bound_traveler_reports === 3);
  assert.equal(range.records, load.bundle.dataset.expected_counts.records);
  const initial = await flow.snapshot();
  assert.equal((await infra.call('env.validate_bundle', {data: load.data, binding: load.binding, bundle: load.bundle})).status, 'ok');
  const imported = await infra.call('env.load_seed', {expected_version: initial.version, ...load});
  assert.equal(imported.status, 'ready', JSON.stringify(imported));
  assert.equal(imported.quality.counts.records, range.records);
  const reports = (await flow.read('reports.list')).reports;
  assert.deepEqual(reports.map(row => row.status), ['closed', 'closed', 'withdrawn']);
  const archived = await flow.report(reports.find(row => row.resolution === 'delivered').report_id);
  assert.deepEqual(archived.revisions.map(row => row.desk_id), ['terminal', 'airline']);
  assert.deepEqual(archived.claims.map(row => row.status), ['more_evidence', 'approved']);
  assert.equal(archived.shipments[0].status, 'delivered');
  assert.deepEqual(archived.receipts.map(row => row.type), ['dispatched', 'delivered']);
  const page = await flow.read('notices.list', {order: 'newest', limit: 5});
  assert.equal(page.notices.length, 5);
  assert.ok(page.total > 20 && page.next_cursor === '5');
  // Another traveler's open report is visible to Infra only; a desk event can still reach it.
  const seed = await flow.snapshot();
  const open = load.data.reports.find(row => row.account_id !== 'gate-maya' && row.status === 'open' && row.replies.at(-1)?.outcome === 'no_match');
  const revision = open.revisions.at(-1);
  assert.equal((await flow.read('reports.get', {report_id: open.id})).status, 'not_available');
  await flow.event({event_id: 'archived-report-followup', operation: 'gatereturn.desk_replied', at: '2027-01-02T13:00:00-08:00', payload: {
    report: {account_id: open.account_id, category: revision.category, desk_id: revision.desk_id, loss_window: revision.loss_window},
    target_window: {start: revision.at, end: new Date(Date.parse(revision.at) + 60000).toISOString()}, outcome: 'no_match'}});
  const replies = async () => (await flow.snapshot()).snapshot.data.reports.find(row => row.id === open.id).replies.length;
  assert.equal(await replies(), open.replies.length + 1);
  assert.equal((await infra.call('env.reset', {expected_version: (await flow.snapshot()).version})).status, 'ready');
  const restored = await flow.snapshot();
  assert.deepEqual(restored.snapshot.data, seed.snapshot.data);
  assert.equal(restored.snapshot.virtual_now, load.virtual_now);
  assert.equal(await replies(), open.replies.length);
});

real('the headphone shipping scenario replays on the two-year history merged with the scenario inventory', async (flow, _agent, infra) => {
  const merged = buildMerged();
  const initial = await flow.snapshot();
  const imported = await infra.call('env.load_seed', {expected_version: initial.version, ...merged});
  assert.equal(imported.status, 'ready', JSON.stringify(imported));
  const result = await replay(flow, 'headphones-shipping');
  assert.deepEqual([result.status, result.resolution, result.desk_history], ['closed', 'delivered', ['terminal', 'airline']]);
  assert.equal((await flow.read('reports.list')).reports.length, 4);
});
