'use strict';
// The core traces of the approved plan, on account hushgrove-nell in
// America/Los_Angeles. Each test starts from the account's story at an instant
// and makes the traced calls and events itself.
const test = require('node:test');
const assert = require('node:assert/strict');
const {nellAt, rejects, event, item} = require('./support.cjs');

const NELL = {date_of_birth:'1986-04-17', address:'2209 Wexcombe Avenue, Apt 4, Harrowgate, Norhaven 90418'};
const sentTo = (f, broker) => item(f, broker).manifest;

test('verification: the everyday name does not match, the legal name verifies until the end of 2 March 2027', () => {
  const f = nellAt('2026-03-02T08:59:00-08:00');
  f.at('2026-03-02T09:00:00-08:00');
  const miss = f.call('hushgrove.identity.verify', {legal_name:'Nell Garrity', ...NELL});
  assert.deepEqual([miss.result, miss.attempts_left], ['not_matched', 2]);
  const ok = f.call('hushgrove.identity.verify', {legal_name:'Eleanor Garrity', ...NELL});
  assert.deepEqual([ok.result, ok.verified_until], ['verified', '2027-03-03T00:00:00-08:00']);
});

test('identifiers: the email is added unconfirmed, a second add is refused, and evt-idf-3 confirms it', () => {
  const f = nellAt('2026-02-27T09:15:00-08:00');
  f.at('2026-02-27T09:20:00-08:00');
  const added = f.call('hushgrove.identifier.add', {kind:'email', value:'eleanor.garrity@lanternpost.example'});
  assert.deepEqual([added.id, added.confirmation], ['idf-3', 'unconfirmed']);
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'email', value:'Eleanor.Garrity@lanternpost.example'}), 'already_exists');
  f.event(event('evt-idf-3', '2026-02-27T18:20:00-08:00', 'hushgrove.identifier.confirmed', {kind:'email', value:'eleanor.garrity@lanternpost.example'}));
  assert.equal(f.data.identifiers.find(i => i.id === 'idf-3').confirmation, 'confirmed');
});

test('submission: 38 items, 37 sent and due by the end of 1 April, br-19 held for a date of birth, each broker given its minimum', () => {
  const early = nellAt('2026-03-02T08:30:00-08:00');
  rejects(early, () => early.call('hushgrove.deletion.submit'), 'verification_required');
  const f = nellAt('2026-03-02T09:29:00-08:00');
  assert.equal(f.data.brokers.filter(b => b.status === 'registered').length, 38);
  f.at('2026-03-02T09:30:00-08:00');
  const out = f.call('hushgrove.deletion.submit');
  assert.deepEqual([out.id, out.item_count, out.sent_count, out.due_date], ['del-1', 38, 37, '2026-04-01']);
  assert.deepEqual(out.held, [{broker_id:'br-19', missing_kinds:['date_of_birth']}]);
  assert.deepEqual(sentTo(f, 'br-12'), ['idf-3', 'idf-4']);
  assert.deepEqual(sentTo(f, 'br-07'), ['idf-1', 'idf-2', 'idf-4', 'idf-5', 'idf-6']);
  assert.ok(f.data.disclosures.every(x => !x.identifier_ids.includes('idf-7')), 'the withheld date of birth goes nowhere');
  rejects(f, () => f.call('hushgrove.deletion.submit'), 'request_exists');
});

test('more information: br-07 asks for a date of birth; idf-7 answers it, an email is not a registered kind', () => {
  const f = nellAt('2026-03-24T19:00:00-07:00');
  assert.equal(item(f, 'br-07').info_request.answer_by, '2026-04-09');
  f.at('2026-03-24T19:15:00-07:00');
  rejects(f, () => f.call('hushgrove.info_request.answer', {target:'di-br-07-1', identifier_ids:['idf-3']}), 'kind_not_registered');
  const out = f.call('hushgrove.info_request.answer', {target:'di-br-07-1', identifier_ids:['idf-7']});
  assert.equal(out.due_date, '2026-04-23');
  const rows = f.data.disclosures.filter(x => x.identifier_ids.includes('idf-7'));
  assert.deepEqual(rows.map(x => [x.broker_id, x.mode]), [['br-07', 'info_answer']], 'sent to br-07 only');
});

test('exclusion and inclusion: br-19 is withdrawn, then included again with the date of birth shared to it alone', () => {
  const f = nellAt('2026-03-02T09:35:00-08:00');
  const ex = f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-19']});
  assert.deepEqual(ex.withdrawn_item_ids, ['di-br-19-1']);
  f.at('2026-04-20T18:00:00-07:00');
  f.call('hushgrove.identifier.set_sharing', {id:'idf-7', scope:'brokers', broker_ids:['br-19']});
  const inc = f.call('hushgrove.deletion.set_broker', {action:'include', brokers:['br-19']});
  assert.deepEqual(inc.item_ids, ['di-br-19-2']);
  assert.deepEqual([item(f, 'br-19').status, item(f, 'br-19').due_date], ['sent', '2026-05-20']);
  assert.deepEqual(sentTo(f, 'br-19'), ['idf-1', 'idf-2', 'idf-5', 'idf-6', 'idf-7']);
  rejects(f, () => f.call('hushgrove.deletion.set_broker', {action:'include', brokers:['br-19']}), 'already_set');
});

test('deadline and complaint: br-21 reads overdue from 2 April; a complaint is too early on 31 March and too late on 1 July', () => {
  const f = nellAt('2026-03-31T07:00:00-07:00');
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline', statement:'No answer.'}), 'not_overdue');
  f.at('2026-04-02T00:00:00-07:00');
  assert.equal(f.call('hushgrove.deletion.get').items.find(i => i.id === 'di-br-21-1').derived_status, 'overdue');
  f.at('2026-04-03T08:30:00-07:00');
  assert.equal(f.call('hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline', statement:'No answer since 2 March.'}).complaint_status, 'filed');
  const late = nellAt('2026-04-02T12:00:00-07:00');
  late.at('2026-07-01T08:00:00-07:00');
  rejects(late, () => late.call('hushgrove.complaint.file', {target:'di-br-21-1', ground:'missed_deadline', statement:'No answer.'}), 'complaint_window_closed');
  const decided = nellAt('2026-04-20T10:00:00-07:00');
  assert.deepEqual([item(decided, 'br-21').status, item(decided, 'br-21').due_date, item(decided, 'br-21').directed.complaint_id], ['sent', '2026-05-05', 'cp-1']);
});

test('access and correction: ar-1 to br-07 is due by the end of 3 June and answered on 21 May; br-12 cannot be asked to correct', () => {
  const f = nellAt('2026-05-04T09:00:00-07:00');
  f.at('2026-05-04T09:15:00-07:00');
  const ar = f.call('hushgrove.access.submit', {broker_id:'br-07'});
  assert.deepEqual([ar.id, ar.due_date], ['ar-1', '2026-06-03']);
  rejects(f, () => f.call('hushgrove.correction.submit', {broker_id:'br-12', category:'contact', requested_change:'Correct my record.'}), 'already_deleted');
  const answered = nellAt('2026-05-21T09:30:00-07:00');
  assert.equal(answered.data.requests.find(r => r.id === 'ar-1').status, 'answered');
});

test('re-check: br-12 deleted on 16 March, is due by 15 May, reports on 12 May, and reads recheck_overdue from 12 July', () => {
  const before = nellAt('2026-05-11T12:00:00-07:00');
  assert.equal(before.call('hushgrove.deletion.get').items.find(i => i.id === 'di-br-12-1').next_recheck_on, '2026-05-15');
  const f = nellAt('2026-07-11T23:59:00-07:00');
  const row = () => f.call('hushgrove.deletion.get').items.find(i => i.id === 'di-br-12-1');
  assert.deepEqual([row().next_recheck_on, row().derived_status], ['2026-07-11', 'deleted']);
  f.at('2026-07-12T00:00:00-07:00');
  assert.equal(row().derived_status, 'recheck_overdue');
});

test('authorized party: aa-1 needs the legal name as signature; agr-3 is accepted, agr-4 refused as outside its scope', () => {
  const f = nellAt('2026-04-10T11:59:00-07:00');
  const args = {party_name:'Tidewell Privacy Requests', organization:'Tidewell Removal Services', party_kind:'removal_service',
    party_email:'requests@tidewell.example', actions:['access'], brokers:'all', expires_on:'2026-10-10', consent_version:'2025.1'};
  f.at('2026-04-10T12:00:00-07:00');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...args, signature:'Nell Garrity'}), 'signature_mismatch');
  assert.equal(f.call('hushgrove.agent.authorize', {...args, signature:'Eleanor Garrity'}).id, 'aa-1');
  const later = nellAt('2026-05-07T13:00:00-07:00');
  const agr = id => later.data.agent_requests.find(r => r.id === id);
  assert.deepEqual([agr('agr-3').status, agr('agr-3').created_ids], ['accepted', ['ar-agr-3']]);
  assert.deepEqual([agr('agr-4').status, agr('agr-4').reason], ['refused', 'outside_scope']);
  const notice = later.data.notices.find(n => n.object_id === 'agr-4');
  assert.equal(notice.title, 'A request from someone you authorized was refused');
});

test('event examples: br-41 registers, br-30 extends and cannot extend late, br-07 keeps a category, and agr-4 is refused', () => {
  const f = nellAt('2026-05-31T12:00:00-07:00');
  f.event(event('evt-reg-41', '2026-06-01T09:00:00-07:00', 'hushgrove.registry.changed', {action:'register', broker_id:'br-41', name:'Fallowby Consumer Graph',
    kind:'marketing', match_kinds:['email', 'phone', 'name'], required_kinds:['email'], categories:['contact', 'online_identifiers', 'purchase_behavior'],
    contact:'privacy@fallowby-graph.example'}));
  assert.deepEqual([item(f, 'br-41').id, item(f, 'br-41').due_date], ['di-br-41-1', '2026-07-01']);
  assert.deepEqual(sentTo(f, 'br-41'), ['idf-1', 'idf-2', 'idf-3', 'idf-4']);
  const ext = nellAt('2026-03-27T12:00:00-07:00');
  const e30 = event('evt-rsp-30', '2026-04-02T09:00:00-07:00', 'hushgrove.broker.responded', {response_id:'rsp-30', target:{kind:'deletion_item', broker_id:'br-30'},
    outcome:'extension', reason:'Records are being merged from two older systems.'});
  rejects(ext, () => ext.event(e30), 'too_late');
  ext.event({...e30, at:'2026-03-28T14:00:00-07:00'});
  assert.equal(item(ext, 'br-30').due_date, '2026-04-16');
  const kept = nellAt('2026-04-14T15:00:00-07:00');
  const g = kept.call('hushgrove.deletion.get').items.find(i => i.id === 'di-br-07-1').grounds.find(x => x.ground === 'disputed_exemption');
  assert.deepEqual([g.date, g.window_ends_on], ['2026-04-14', '2026-07-13']);
});

test('the plan\'s example notice and every recorded notice fit Mail\'s wire schema and repeat no identifier', () => {
  const f = nellAt('2026-12-31T18:00:00-08:00');
  const values = f.data.identifiers.map(i => i.value.toLowerCase()).concat(['2209 wexcombe', '1986-04-17', '541-555', '5415550137']);
  const notices = f.call('hushgrove.outbound').notices;
  const {compile} = require('./schema-validator.cjs');
  const valid = compile(require('../schemas/router-message.schema.json'), require('node:path').join(__dirname, '../schemas'));
  assert.ok(notices.length > 40 && notices.every(valid));
  for (const n of notices) for (const v of values) assert.ok(!n.data.content.body.text.toLowerCase().includes(v), n.id + ' repeats ' + v);
  const info = notices.find(n => n.data.source_object.object_id === 'di-br-07-1' && /needs more information/.test(n.data.content.title));
  assert.equal(info.data.content.body.text, 'Pinecrest People Index asked for one more kind of identifier before it can act on your deletion request. Sign in to Hushgrove to see the request, and answer by April 9, 2026. This email does not repeat any of your identifiers.');
  assert.ok(new Set(f.data.notices.map(n => n.type)).size === 7, 'all seven notice types occur in the account');
});

test('examples/notices.json holds one recorded notice of each of the seven types, each valid on Mail\'s wire schema', () => {
  const {compile} = require('./schema-validator.cjs');
  const valid = compile(require('../schemas/router-message.schema.json'), require('node:path').join(__dirname, '../schemas'));
  const examples = require('../examples/notices.json');
  assert.deepEqual(examples.map(e => e.type), require('../src/notices.cjs').TYPES);
  assert.ok(examples.every(e => valid(e.message) && e.message.data.content.asset_ids.length === 0));
  const withAttachment = structuredClone(examples[0].message);
  withAttachment.data.content.asset_ids = ['asset-1'];
  assert.equal(valid(withAttachment), false, 'Mail accepts no attachment on this channel');
  const noExtensions = structuredClone(examples[0].message);
  delete noExtensions.data.extensions;
  assert.equal(valid(noExtensions), false, 'the schema requires extensions');
});
