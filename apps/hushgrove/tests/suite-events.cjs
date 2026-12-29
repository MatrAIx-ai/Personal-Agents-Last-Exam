'use strict';
// The six Infra events on the smoke fixture: each effect, each rejection code,
// and full rollback of a rejected event.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, event, item} = require('./support.cjs');

const AT = '2026-04-11T09:00:00-07:00';
const responded = (id, broker, outcome, extra = {}, kind = 'deletion_item', at = AT) => event('e-' + id, at, 'hushgrove.broker.responded',
  {response_id:'rsp-' + id, target:{kind, broker_id:broker}, outcome, ...extra});

test('identifier.confirmed confirms the selected identifier once and sends it at once', () => {
  const f = fixture();
  f.call('hushgrove.identifier.add', {kind:'email', value:'aq.second@ripple.example'});
  f.event(event('c1', AT, 'hushgrove.identifier.confirmed', {kind:'email', value:'AQ.Second@Ripple.example'}));
  const added = f.data.identifiers.find(i => i.value === 'aq.second@ripple.example');
  assert.equal(added.confirmation, 'confirmed');
  assert.deepEqual(f.data.disclosures.filter(x => x.identifier_ids.includes(added.id)).map(x => x.broker_id), ['br-02', 'br-04']);
  rejects(f, () => f.event(event('c2', AT, 'hushgrove.identifier.confirmed', {kind:'email', value:'aq.second@ripple.example'})), 'invalid_transition');
  rejects(f, () => f.event(event('c3', AT, 'hushgrove.identifier.confirmed', {kind:'phone', value:'503-555-0199'})), 'no_match');
});

test('registry.changed registers, updates and deregisters brokers', () => {
  const f = fixture();
  const reg = (id, extra = {}) => event('r-' + id, AT, 'hushgrove.registry.changed', {action:'register', broker_id:id, name:'Fallow Lane Data', kind:'marketing',
    match_kinds:['email', 'name'], required_kinds:['email'], categories:['contact'], contact:'privacy@fallow-lane.example', ...extra});
  f.event(reg('br-05'));
  assert.deepEqual([item(f, 'br-05').status, item(f, 'br-05').manifest], ['sent', ['idf-1', 'idf-2']]);
  assert.equal(f.data.notices.at(-1).type, 'broker_added');
  f.event(reg('br-06', {match_kinds:['date_of_birth', 'name'], required_kinds:['date_of_birth']}));
  assert.equal(item(f, 'br-06').status, 'held');
  rejects(f, () => f.event(reg('br-05')), 'already_exists');
  rejects(f, () => f.event(reg('br-07', {required_kinds:['phone']})), 'invalid_value');
  rejects(f, () => f.event(reg('br-07', {required_kinds:[]})), 'invalid_value');
  f.event(event('u1', AT, 'hushgrove.registry.changed', {action:'update', broker_id:'br-05', match_kinds:['email', 'name', 'phone']}));
  assert.deepEqual(item(f, 'br-05').manifest, ['idf-1', 'idf-2'], 'an update applies to later disclosures only');
  assert.equal(f.data.brokers.find(b => b.id === 'br-05').registration_history.length, 2);
  f.event(event('d1', AT, 'hushgrove.registry.changed', {action:'deregister', broker_id:'br-05'}));
  assert.equal(item(f, 'br-05').due_date, '2026-05-11', 'an open item keeps its deadline');
  rejects(f, () => f.event(event('d2', AT, 'hushgrove.registry.changed', {action:'deregister', broker_id:'br-05'})), 'invalid_transition');
  rejects(f, () => f.event(event('d3', AT, 'hushgrove.registry.changed', {action:'deregister', broker_id:'br-50'})), 'not_found');
});

test('broker.responded moves items and requests and enforces each rule', () => {
  const f = fixture();
  rejects(f, () => f.event(responded('x', 'br-04', 'answered', {categories:[{category:'contact', record_count:1, source:'x'}]})), 'invalid_value');
  rejects(f, () => f.event(responded('x', 'br-02', 'deleted', {records_deleted:1, categories:['contact']})), 'invalid_transition');
  rejects(f, () => f.event(responded('x', 'br-04', 'deleted', {records_deleted:0, categories:['contact']})), 'invalid_value');
  rejects(f, () => f.event(responded('x', 'br-04', 'deleted', {records_deleted:1, categories:['court_records']})), 'invalid_value', 'a category the broker does not hold');
  rejects(f, () => f.event(responded('x', 'br-01', 'more_info_needed', {kinds:['email'], message:'Again.'})), 'already_used');
  rejects(f, () => f.event(responded('x', 'br-09', 'no_record_found')), 'not_found');
  rejects(f, () => f.event(responded('x', 'br-04', 'no_record_found', {}, 'access_request')), 'no_match');
  f.event(responded('a', 'br-04', 'partially_exempt', {records_deleted:2, categories:['contact'], kept:[{category:'financial_indicators', reason:'fraud_prevention', explanation:'Kept to detect fraud.'}]}));
  const done = item(f, 'br-04');
  assert.deepEqual([done.status, done.responses[0].late, done.missed_due_dates], ['partially_exempt', true, ['2026-04-01']], 'a late answer keeps its missed deadline');
  rejects(f, () => f.event(responded('a', 'br-01', 'no_record_found')), 'already_exists');
  f.call('hushgrove.access.submit', {broker_id:'br-01'});
  f.event(responded('b', 'br-01', 'more_info_needed', {kinds:['date_of_birth', 'email'], message:'Two details, please.'}, 'access_request'));
  const ar = f.data.requests[0];
  assert.deepEqual([ar.status, ar.info_request.outside_registration], ['info_requested', ['email']]);
  f.call('hushgrove.info_request.decline', {target:ar.id});
  const g = f.call('hushgrove.requests.list').requests[0].grounds.map(x => x.ground);
  assert.deepEqual(g, ['excessive_information_request'], 'asking for an unregistered kind gives a complaint ground');
  f.call('hushgrove.correction.submit', {broker_id:'br-01', category:'household', requested_change:'Remove the people I never lived with.'});
  f.event(responded('c', 'br-01', 'extension', {reason:'Records are being merged.'}, 'correction_request'));
  rejects(f, () => f.event(responded('d', 'br-01', 'extension', {reason:'Again.'}, 'correction_request')), 'already_used');
  f.event(responded('e', 'br-01', 'correction_declined', {reason:'The record matches its source.'}, 'correction_request'));
  assert.equal(f.data.requests[1].status, 'correction_declined');
});

test('broker.rechecked stores reports on finished items only', () => {
  const f = fixture();
  f.event(event('k1', AT, 'hushgrove.broker.rechecked', {report_id:'rck-1', broker_id:'br-02', result:'deleted_new', records_deleted:2}));
  assert.equal(item(f, 'br-02').rechecks[0].due_date, '2026-05-19');
  assert.equal(f.data.notices.at(-1).type, 'recheck_deleted');
  rejects(f, () => f.event(event('k2', AT, 'hushgrove.broker.rechecked', {report_id:'rck-1', broker_id:'br-02', result:'none_found'})), 'already_exists');
  rejects(f, () => f.event(event('k3', AT, 'hushgrove.broker.rechecked', {report_id:'rck-3', broker_id:'br-04', result:'none_found'})), 'invalid_transition');
  rejects(f, () => f.event(event('k4', AT, 'hushgrove.broker.rechecked', {report_id:'rck-4', broker_id:'br-02', result:'deleted_new'})), 'invalid_value');
  f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-02']});
  rejects(f, () => f.event(event('k5', AT, 'hushgrove.broker.rechecked', {report_id:'rck-5', broker_id:'br-02', result:'none_found'})), 'invalid_transition');
});

test('agent.request_received accepts requests within scope and records refusals for the rest', () => {
  const f = fixture();
  f.call('hushgrove.agent.authorize', {party_name:'Tobias Quenby', organization:null, party_kind:'family_member', party_email:'tobias@ashby.example',
    actions:['access', 'deletion_management'], brokers:['br-01', 'br-04'], expires_on:'2026-12-31', consent_version:'2025.1', signature:'Ada Quenby'});
  const party = (id, action, args) => event('p-' + id, AT, 'hushgrove.agent.request_received', {agent_request_id:'agr-' + id, party_email:'Tobias@Ashby.example', action, arguments:args});
  f.event(party('1', 'access', {broker_id:'br-01'}));
  assert.equal(f.data.requests[0].id, 'ar-agr-1');
  f.event(party('2', 'access', {broker_id:'br-01'}));
  f.event(party('3', 'access', {broker_id:'br-02'}));
  f.event(party('4', 'complaint', {target:{kind:'deletion_item', broker_id:'br-04'}, ground:'missed_deadline', statement:'No answer.'}));
  f.event(party('5', 'answer_info', {target:{kind:'deletion_item', broker_id:'br-01'}, identifiers:[{kind:'date_of_birth', value:'1979-11-03'}]}));
  f.event(party('6', 'exclude_broker', {broker_id:'br-04'}));
  const rows = f.data.agent_requests.map(r => [r.id, r.status, r.reason]);
  assert.deepEqual(rows, [['agr-1', 'accepted', null], ['agr-2', 'refused', 'request_exists'], ['agr-3', 'refused', 'outside_scope'],
    ['agr-4', 'refused', 'outside_scope'], ['agr-5', 'accepted', null], ['agr-6', 'accepted', null]]);
  assert.equal(item(f, 'br-01').info_request.answered_at, AT);
  assert.equal(f.data.disclosures.at(-1).actor, 'aa-1');
  assert.equal(item(f, 'br-04').status, 'withdrawn');
  assert.equal(f.data.notices.filter(n => n.type === 'party_request').length, 6);
  rejects(f, () => f.event(party('1', 'access', {broker_id:'br-04'})), 'already_exists');
  rejects(f, () => f.event(party('7', 'access', {broker_id:'br-99'})), 'not_found');
  rejects(f, () => f.event(party('8', 'access', {})), 'invalid_value');
  rejects(f, () => f.event(party('9', 'answer_info', {target:{kind:'deletion_item', broker_id:'br-01'}, identifiers:[{kind:'name', value:'Nobody Here'}]})), 'no_match');
  rejects(f, () => f.event({...party('10', 'access', {broker_id:'br-01'}), payload:{agent_request_id:'agr-10', party_email:'stranger@ashby.example', action:'access', arguments:{broker_id:'br-01'}}}), 'no_match');
});

test('complaint.updated reviews and decides the selected complaint', () => {
  const f = fixture();
  f.call('hushgrove.complaint.file', {target:'di-br-04-1', ground:'missed_deadline', statement:'No answer.'});
  const upd = (id, payload, at = AT) => event('u-' + id, at, 'hushgrove.complaint.updated', {target:{kind:'deletion_item', broker_id:'br-04'}, ...payload});
  rejects(f, () => f.event(upd('1', {status:'resolved'})), 'invalid_value');
  rejects(f, () => f.event(upd('2', {status:'under_review', outcome:'no_violation'})), 'invalid_value');
  f.event(upd('3', {status:'under_review'}));
  rejects(f, () => f.event(upd('4', {status:'under_review'})), 'invalid_transition');
  f.event(upd('5', {status:'resolved', outcome:'broker_directed_to_comply', note:'Answer within 15 days.'}));
  assert.deepEqual([item(f, 'br-04').status, item(f, 'br-04').due_date], ['sent', '2026-04-26']);
  assert.equal(f.data.complaints[0].status, 'resolved');
  rejects(f, () => f.event(upd('6', {status:'under_review'})), 'no_match');
  rejects(f, () => f.event({...upd('7', {status:'under_review'}), payload:{target:{kind:'access_request', broker_id:'br-04'}, status:'under_review'}}), 'no_match');
});

test('an unsupported operation and an event that would move the clock backwards are rejected', () => {
  const f = fixture();
  rejects(f, () => require('../plugin.cjs').applyEvent(f.ctx, f.data, event('z', AT, 'hushgrove.reset', {})), 'invalid_event');
  assert.throws(() => f.event(event('z2', '2026-04-01T00:00:00-07:00', 'hushgrove.broker.rechecked', {report_id:'rck-z', broker_id:'br-02', result:'none_found'})),
    e => e.code === 'invalid_event');
});
