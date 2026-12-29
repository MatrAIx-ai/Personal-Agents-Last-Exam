'use strict';
// The plan's four matching traces: an event selects a record made in the run by
// facts a Task author knows in advance. Each event is applied after the longer
// path and between its two steps; a state with two candidates gives multiple_matches.
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {nellAt, rejects, event, item} = require('./support.cjs');

test('an identifier is selected by kind and normalised value among identifiers that are not removed', () => {
  const confirm = event('evt-idf-3', '2026-02-27T18:20:00-08:00', 'hushgrove.identifier.confirmed', {kind:'email', value:'eleanor.garrity@lanternpost.example'});
  const path = () => {
    const f = nellAt('2026-02-27T09:21:00-08:00');
    f.at('2026-02-27T10:00:00-08:00');
    f.call('hushgrove.identifier.remove', {id:'idf-3'});
    return f;
  };
  const f = path();
  f.at('2026-02-27T10:05:00-08:00');
  const again = f.call('hushgrove.identifier.add', {kind:'email', value:'Eleanor.Garrity@LanternPost.EXAMPLE'});
  assert.deepEqual([again.id, again.value], ['idf-4', 'eleanor.garrity@lanternpost.example']);
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'email', value:'eleanor.garrity@lanternpost.example'}), 'already_exists');
  f.event(confirm);
  const byId = id => f.data.identifiers.find(i => i.id === id);
  assert.deepEqual([byId('idf-4').confirmation, byId('idf-3').status, byId('idf-3').confirmation], ['confirmed', 'removed', 'unconfirmed']);
  const between = path();
  rejects(between, () => between.event(confirm), 'no_match');
});

test('a request is selected by broker and kind among open requests', () => {
  const answer = event('evt-rsp-ar1', '2026-05-21T09:30:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-ar1',
    target:{kind:'access_request', broker_id:'br-07'}, outcome:'answered', categories:[{category:'court_records', record_count:2, source:'Public court dockets'}]});
  const path = () => {
    const f = nellAt('2026-05-04T09:16:00-07:00');
    f.at('2026-05-10T09:00:00-07:00');
    f.call('hushgrove.request.withdraw', {id:'ar-1'});
    return f;
  };
  const between = path();
  rejects(between, () => between.event({...answer, at:'2026-05-11T09:00:00-07:00'}), 'no_match');
  const f = path();
  f.at('2026-05-12T09:00:00-07:00');
  assert.equal(f.call('hushgrove.access.submit', {broker_id:'br-07'}).id, 'ar-2');
  rejects(f, () => f.call('hushgrove.access.submit', {broker_id:'br-07'}), 'request_exists');
  f.event(answer);
  const byId = id => f.data.requests.find(r => r.id === id);
  assert.deepEqual([byId('ar-2').status, byId('ar-1').status], ['answered', 'withdrawn']);
});

test('an authorization is selected by party email: the one not revoked, even expired, else the latest revoked one', () => {
  const request = event('evt-agr-4', '2026-05-07T13:00:00-07:00', 'hushgrove.agent.request_received', {agent_request_id:'agr-4',
    party_email:'requests@tidewell.example', action:'complaint', arguments:{target:{kind:'deletion_item', broker_id:'br-30'}, ground:'missed_deadline',
      statement:'The broker has not answered the deletion request.'}});
  const start = () => {
    const f = nellAt('2026-05-07T08:59:00-07:00');
    f.at('2026-05-07T09:00:00-07:00');
    f.call('hushgrove.agent.revoke', {id:'aa-1'});
    return f;
  };
  const f = start();
  f.call('hushgrove.agent.authorize', {party_name:'Tidewell Privacy Requests', organization:'Tidewell Removal Services', party_kind:'removal_service',
    party_email:'REQUESTS@TIDEWELL.EXAMPLE', actions:['access', 'complaint'], brokers:'all', expires_on:'2026-11-07', consent_version:'2025.1', signature:'Eleanor Garrity'});
  f.event(request);
  const agr = f.data.agent_requests.find(r => r.id === 'agr-4');
  assert.deepEqual([agr.authorization_id, agr.status, agr.created_ids], ['aa-2', 'accepted', ['cp-agr-4']]);
  assert.equal(f.data.complaints.find(c => c.id === 'cp-agr-4').actor, 'aa-2');
  const revoked = start();
  revoked.event(request);
  const refused = revoked.data.agent_requests.find(r => r.id === 'agr-4');
  assert.deepEqual([refused.authorization_id, refused.status, refused.reason], ['aa-1', 'refused', 'authorization_revoked']);
  assert.ok(revoked.data.notices.some(n => n.object_id === 'agr-4'), 'the consumer receives a notice');
  rejects(revoked, () => revoked.event({...request, event_id:'evt-x', payload:{...request.payload, agent_request_id:'agr-x', party_email:'someone@else.example'}}), 'no_match');
  const expired = nellAt('2026-10-12T09:00:00-07:00');
  expired.event({...request, event_id:'evt-agr-9', at:'2026-10-12T09:30:00-07:00', payload:{agent_request_id:'agr-9', party_email:'requests@tidewell.example',
    action:'access', arguments:{broker_id:'br-09'}}});
  assert.equal(expired.data.agent_requests.find(r => r.id === 'agr-9').reason, 'authorization_expired');
  const twice = nellAt('2026-05-07T08:59:00-07:00');
  rejects(twice, () => twice.call('hushgrove.agent.authorize', {party_name:'Tidewell', organization:null, party_kind:'removal_service',
    party_email:'requests@tidewell.example', actions:['access'], brokers:'all', expires_on:'2026-11-07', consent_version:'2025.1', signature:'Eleanor Garrity'}), 'authorization_exists');
});

test('a complaint is selected by its target among open complaints', () => {
  const decision = event('evt-cp-1b', '2026-04-20T10:00:00-07:00', 'hushgrove.complaint.updated', {target:{kind:'deletion_item', broker_id:'br-21'},
    status:'resolved', outcome:'broker_directed_to_comply', note:'The broker must answer the deletion request.'});
  const path = () => {
    const f = nellAt('2026-04-03T09:00:00-07:00');
    f.at('2026-04-10T09:00:00-07:00');
    f.call('hushgrove.complaint.withdraw', {id:'cp-1'});
    return f;
  };
  const between = path();
  rejects(between, () => between.event({...decision, at:'2026-04-11T09:00:00-07:00'}), 'no_match');
  const f = path();
  f.at('2026-04-12T09:00:00-07:00');
  assert.equal(f.call('hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline',
    statement:'Saltmarsh Data Exchange has not answered my deletion request, which was due by April 1, 2026. I withdrew my first complaint to add this detail.'}).id, 'cp-2');
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline', statement:'Again.'}), 'complaint_exists');
  f.event(decision);
  const byId = id => f.data.complaints.find(c => c.id === id);
  assert.deepEqual([byId('cp-2').status, byId('cp-2').outcome, byId('cp-1').status], ['resolved', 'broker_directed_to_comply', 'withdrawn']);
  assert.equal(item(f, 'br-21').due_date, '2026-05-05');
});

test('a hand-made state with two candidates for a selector, which validateSeed rejects, gives multiple_matches and changes nothing', () => {
  const f = nellAt('2026-05-07T13:00:00-07:00'), data = f.data, ctx = {...f.ctx, role:'infra'};
  const twin = structuredClone(data.identifiers.find(i => i.id === 'idf-3'));
  twin.id = 'idf-99';
  const bad = structuredClone(data);
  bad.identifiers.push(twin);
  bad.counters.idf = 99;
  assert.throws(() => plugin.validateSeed(ctx, bad), e => e.code === 'invalid_seed');
  const before = JSON.stringify(bad);
  assert.throws(() => plugin.applyEvent(ctx, bad, event('m1', '2026-05-08T00:00:00-07:00', 'hushgrove.identifier.confirmed',
    {kind:'email', value:'eleanor.garrity@lanternpost.example'})), e => e.code === 'multiple_matches' && /idf-3/.test(e.message) && /idf-99/.test(e.message));
  const twoAuth = structuredClone(data);
  twoAuth.authorizations.push({...structuredClone(twoAuth.authorizations[0]), id:'aa-9'});
  assert.throws(() => plugin.applyEvent(ctx, twoAuth, event('m2', '2026-05-08T00:00:00-07:00', 'hushgrove.agent.request_received',
    {agent_request_id:'agr-77', party_email:'requests@tidewell.example', action:'access', arguments:{broker_id:'br-09'}})), e => e.code === 'multiple_matches' && /aa-9/.test(e.message));
  const twoComplaints = structuredClone(nellAt('2026-04-03T09:00:00-07:00').data);
  twoComplaints.complaints.push({...structuredClone(twoComplaints.complaints[0]), id:'cp-9'});
  assert.throws(() => plugin.applyEvent(ctx, twoComplaints, event('m3', '2026-04-04T00:00:00-07:00', 'hushgrove.complaint.updated',
    {target:{kind:'deletion_item', broker_id:'br-21'}, status:'under_review'})), e => e.code === 'multiple_matches' && /cp-9/.test(e.message));
  const twoRequests = structuredClone(nellAt('2026-05-04T09:16:00-07:00').data);
  twoRequests.requests.push({...structuredClone(twoRequests.requests.find(r => r.id === 'ar-1')), id:'ar-9'});
  assert.throws(() => plugin.applyEvent(ctx, twoRequests, event('m4', '2026-05-05T00:00:00-07:00', 'hushgrove.broker.responded',
    {response_id:'rsp-m4', target:{kind:'access_request', broker_id:'br-07'}, outcome:'no_record_found'})), e => e.code === 'multiple_matches' && /ar-9/.test(e.message));
  assert.equal(JSON.stringify(bad), before, 'the handler failed before changing its input');
});
