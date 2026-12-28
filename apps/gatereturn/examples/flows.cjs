'use strict';

const assert = require('node:assert/strict');
const {scenarios} = require('../fixtures/scenarios.json');

function workflow(agent, infra) {
  let sequence = 0;
  const next = () => 'gate-replay-' + (++sequence);
  const read = (name, args = {}) => agent.call('gatereturn.' + name, args);
  const snapshot = () => infra.call('env.snapshot', {});
  async function write(name, args) {
    const {version} = await read('reports.list');
    return agent.call('gatereturn.' + name, {...args, expected_version: version, request_id: next()});
  }
  async function confirm(kind, input) {
    const preview = await write(kind + '.preview', input);
    assert.equal(preview.status, 'committed', JSON.stringify(preview));
    const result = await write(kind + '.confirm', {preview_id: preview.preview_id});
    assert.equal(result.status, 'committed', JSON.stringify(result));
    return result;
  }
  async function advance(virtual_now) {
    const {version} = await snapshot();
    const result = await infra.call('env.advance_time', {expected_version: version, virtual_now, request_id: next()});
    assert.equal(result.status, 'committed', JSON.stringify(result));
    return result;
  }
  async function apply(event) {
    const before = await snapshot();
    const args = {expected_version: before.version, event};
    return {before, args, result: await infra.call('env.apply_event', args)};
  }
  async function event(envelope) {
    const {result} = await apply(envelope);
    assert.equal(result.status, 'committed', JSON.stringify(result));
    return result;
  }
  async function reject(envelope, reason) {
    const {before, result} = await apply(envelope);
    assert.equal(result.status, 'invalid_event', JSON.stringify(result));
    assert.equal(result.applied, false);
    assert.match(result.message, reason);
    const after = await snapshot();
    assert.deepEqual(after.version, before.version);
    assert.equal(after.snapshot.virtual_now, before.snapshot.virtual_now);
    assert.deepEqual(after.snapshot.data, before.snapshot.data);
    assert.deepEqual(after.snapshot.receipts, before.snapshot.receipts);
    assert.equal((await infra.call('env.event_status', {event_id: envelope.event_id})).receipt, null);
    return result;
  }
  async function file(category, scene) {
    const {location, loss_window, description} = scene;
    return (await confirm('reports', {action: 'file', category, location, loss_window, description})).report.report_id;
  }
  const proof = (report_id, fields) => confirm('claims', {report_id, proof: fields});
  const collect = (report_id, method, collector_id, pickup_window, action = 'arrange') =>
    confirm('returns', {action, report_id, method, collector_id, pickup_window});
  const ship = (report_id, address_id, action = 'arrange') => confirm('returns', {action, report_id, method: 'shipping', address_id});
  const report = async report_id => (await read('reports.get', {report_id})).report;
  return {read, snapshot, write, confirm, advance, apply, event, reject, file, proof, collect, ship, report, infra};
}

async function verifyHeadphones(flow, scene) {
  const {referral, intake, candidates, review} = scene.events;
  const reportId = await flow.file('headphones', scene);
  await flow.event(referral);
  const moved = await flow.confirm('reports', {action: 'transfer', report_id: reportId, location: scene.later_location});
  assert.equal(moved.report.report_id, reportId);
  await flow.event(intake);
  await flow.event(candidates);
  const open = await flow.report(reportId);
  assert.deepEqual(open.revisions.map(row => row.desk_id), ['terminal', 'airline']);
  assert.deepEqual(open.latest_response.candidates.map(row => Object.keys(row).sort()),
    Array(2).fill(['area', 'category', 'color', 'desk_id', 'found_date', 'held']));
  assert.deepEqual(open.latest_response.candidates[0], open.latest_response.candidates[1]);
  const {claim_id} = await flow.proof(reportId, scene.proof);
  await flow.event(review);
  const verified = await flow.report(reportId);
  assert.equal(verified.status, 'verified');
  assert.equal(verified.claims.at(-1).claim_id, claim_id);
  assert.equal(verified.claims.at(-1).status, 'approved');
  assert.equal(JSON.stringify(verified).includes(scene.proof.serial_number), false);
  assert.equal((await flow.snapshot()).snapshot.data.items.find(item => item.id === 'item-07').reserved_report_id, reportId);
  return {reportId, claim_id};
}

async function verifyUmbrella(flow, scene) {
  const reportId = await flow.file('umbrella', scene);
  await flow.event(scene.events.candidates);
  const {claim_id} = await flow.proof(reportId, scene.proof);
  await flow.event(scene.events.review);
  assert.equal((await flow.report(reportId)).status, 'verified');
  return {reportId, claim_id};
}

async function evidence(flow, reportId, claimId, events = []) {
  const report = await flow.report(reportId);
  const data = (await flow.snapshot()).snapshot.data;
  const notices = (await flow.read('notices.list', {report_id: reportId})).notices;
  assert.ok(notices.length > 0);
  return {
    report_id: reportId, claim_id: claimId, status: report.status, resolution: report.resolution,
    desk_history: report.revisions.map(row => row.desk_id),
    decisions: report.claims.map(row => ({status: row.status, reason: row.reason})),
    returns: report.arrangements.map(row => ({return_id: row.return_id, method: row.method, status: row.status})),
    reserved_item: data.reports.find(row => row.id === reportId).verified_item_id,
    custody: data.items.find(row => row.reserved_report_id === reportId)?.custody,
    receipts: report.receipts,
    events: events.map(row => ({event_id: row.event_id, status: row.status, applied_at: row.trace?.applied_at, version: row.version}))
  };
}

async function replay(flow, name) {
  const scene = scenarios[name];
  switch (name) {
    case 'headphones-shipping': {
      const {reportId, claim_id} = await verifyHeadphones(flow, scene);
      const hotel = (await flow.report(reportId)).return_options.addresses.find(row => row.address.id === 'hotel');
      assert.equal(hotel.reason, 'address_expires_before_arrival');
      const rejected = await flow.write('returns.preview', {action: 'arrange', method: 'shipping', report_id: reportId, address_id: 'hotel'});
      assert.equal(rejected.status, 'return_unavailable');
      await flow.advance(scene.shipping_confirm_at);
      await flow.ship(reportId, 'home');
      const sent = await flow.event(scene.events.dispatch);
      assert.equal((await flow.report(reportId)).status, 'in_transit');
      const arrived = await flow.event(scene.events.delivery);
      const delivered = await flow.report(reportId);
      assert.equal(delivered.status, 'closed');
      assert.equal(delivered.resolution, 'delivered');
      assert.equal(delivered.shipments.length, 1);
      assert.deepEqual(delivered.receipts.map(row => row.type), ['dispatched', 'delivered']);
      assert.equal(delivered.receipts[0].charge_cents, 1595);
      return evidence(flow, reportId, claim_id, [sent, arrived]);
    }
    case 'headphones-delegate': {
      const {reportId, claim_id} = await verifyHeadphones(flow, scene);
      await flow.collect(reportId, 'delegate', 'person-02', scene.pickup_window);
      const collected = await flow.event(scene.events.collection);
      const report = await flow.report(reportId);
      assert.equal(report.resolution, 'collected');
      assert.equal(report.receipts[0].collector_id, 'person-02');
      await flow.reject({...scene.events.collection, event_id: 'duplicate-airline-collection'}, /no longer active/);
      return evidence(flow, reportId, claim_id, [collected]);
    }
    case 'umbrella-owner': {
      const {reportId, claim_id} = await verifyUmbrella(flow, scene);
      await flow.collect(reportId, 'personal', 'person-01', scene.pickup_window);
      const collected = await flow.event(scene.events.owner);
      assert.equal((await flow.report(reportId)).receipts[0].collector_id, 'person-01');
      return evidence(flow, reportId, claim_id, [collected]);
    }
    case 'umbrella-revocation': {
      const {reportId, claim_id} = await verifyUmbrella(flow, scene);
      await flow.collect(reportId, 'delegate', 'person-02', scene.pickup_window);
      const cancelled = await flow.confirm('returns', {action: 'cancel', report_id: reportId});
      assert.equal(cancelled.return_status, 'cancelled');
      await flow.reject(scene.events.oldDelegate, /superseded/);
      await flow.advance(scene.replacement_at);
      await flow.collect(reportId, 'personal', 'person-01', scene.later_window);
      const collected = await flow.event(scene.events.replacement);
      assert.equal((await flow.report(reportId)).receipts[0].collector_id, 'person-01');
      return evidence(flow, reportId, claim_id, [collected]);
    }
    case 'backpack-inconclusive': {
      const reportId = await flow.file('backpack', scene);
      await flow.event(scene.events.candidates);
      const partial = {distinctive_marking: scene.proof.distinctive_marking};
      const {claim_id} = await flow.proof(reportId, partial);
      await flow.event(scene.events.review);
      assert.equal((await flow.report(reportId)).claims.at(-1).status, 'more_evidence');
      await flow.advance('2027-02-02T09:05:00-08:00');
      await flow.proof(reportId, {...scene.proof, contents_reference: 'wrong contents'});
      await flow.event(scene.events.incompatible);
      const report = await flow.report(reportId);
      assert.equal(report.status, 'open');
      assert.equal(report.claims.at(-1).status, 'declined');
      return evidence(flow, reportId, claim_id);
    }
    case 'umbrella-no-match': {
      const reportId = await flow.file('umbrella', scene);
      await flow.event(scene.events.noMatch);
      assert.equal((await flow.report(reportId)).latest_response.outcome, 'no_match');
      await flow.confirm('reports', {action: 'amend', report_id: reportId, description: 'Navy folding umbrella (corrected).'});
      await flow.reject(scene.events.stale, /superseded/);
      const withdrawn = await flow.confirm('reports', {action: 'withdraw', report_id: reportId});
      assert.equal(withdrawn.report.status, 'withdrawn');
      return evidence(flow, reportId);
    }
    default:
      throw new Error('Unknown scenario: ' + name);
  }
}

module.exports = {workflow, replay, verifyHeadphones, verifyUmbrella};
