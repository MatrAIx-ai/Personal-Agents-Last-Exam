'use strict';
// Each of the 26 tools: at least one success and one failure, on the smoke
// fixture at its clock (10 April 2026, verified until 2 March 2027). Every
// rejected write leaves the data unchanged; the harness also checks schemas,
// read-only reads and validateSeed after each commit.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, item} = require('./support.cjs');
const {baseSeed} = require('../scripts/simulate.cjs');

const ADA = {legal_name:'Ada Quenby', date_of_birth:'1979-11-03', address:'77 Fennel Court, Ashby Cross, Norhaven 90311'};
// The fixture before submission: brokers and identifiers, no deletion request.
const unsubmitted = () => seedWith(s => {
  s.deletion = null; s.items = []; s.disclosures = []; s.notices = s.notices.filter(n => n.object_type === 'identifier');
  s.verification_attempts = []; s.counters.va = 0; s.counters.del = 0; s.counters.dsc = 0;
});

test('reads: account, policy, registry, identifiers, deletion request, requests, disclosures, complaints, authorizations and notices', () => {
  const f = fixture();
  const account = f.call('hushgrove.account.get');
  assert.equal(account.verification.status, 'verified');
  assert.equal(account.verification.expires_on, '2027-03-02');
  assert.equal(account.agency.time_zone, 'America/Los_Angeles');
  const policy = f.call('hushgrove.policy.get');
  assert.equal(policy.consent_statement.version, '2025.1');
  assert.ok(policy.rules.length >= 10 && policy.rules.every(r => r.text.length > 40));
  assert.equal(f.call('hushgrove.brokers.list', {identifier_kind:'date_of_birth'}).brokers.length, 2);
  assert.equal(f.call('hushgrove.brokers.list', {kind:'screening'}).brokers[0].id, 'br-03');
  rejects(f, () => f.call('hushgrove.brokers.list', {status:'paused'}), 'invalid_value');
  assert.equal(f.call('hushgrove.identifiers.list').identifiers.find(i => i.kind === 'phone').value, '+15035550190');
  const deletion = f.call('hushgrove.deletion.get');
  assert.deepEqual(deletion.counts, {info_requested:1, deleted:1, held:1, overdue:1});
  assert.deepEqual(item(f, 'br-03').missing_kinds, ['date_of_birth']);
  rejects(f, () => f.call('hushgrove.requests.list', {kind:'opt_out'}), 'invalid_value');
  assert.deepEqual(f.call('hushgrove.disclosures.list', {broker_id:'br-02'}).disclosures[0].identifier_ids, ['idf-2', 'idf-3']);
  rejects(f, () => f.call('hushgrove.disclosures.list', {broker_id:'br-99'}), 'not_found');
  rejects(f, () => f.call('hushgrove.disclosures.list', {identifier_id:'idf-99'}), 'not_found');
  assert.deepEqual(f.call('hushgrove.complaints.list').complaints, []);
  assert.deepEqual(f.call('hushgrove.authorizations.list'), {authorizations:[], agent_requests:[]});
  const notices = f.call('hushgrove.outbound').notices;
  assert.equal(notices.length, 4);
  assert.deepEqual(f.call('hushgrove.outbound', {after:notices[1].id}).notices.map(n => n.id), notices.slice(2).map(n => n.id));
  rejects(f, () => f.call('hushgrove.outbound', {after:'hushgrove-00000000'}), 'not_found');
  const none = fixture({seed:unsubmitted()});
  assert.deepEqual(none.call('hushgrove.deletion.get'), {request:null, items:[], counts:{}});
});

test('identity.verify stores attempts, never says which field differed, and locks after three mismatches', () => {
  const f = fixture({seed:unsubmitted()});
  rejects(f, () => f.call('hushgrove.identity.verify', {...ADA, date_of_birth:'03/11/1979'}), 'invalid_value');
  const miss = f.call('hushgrove.identity.verify', {...ADA, address:'77 Fennel Ct, Ashby Cross'});
  assert.deepEqual([miss.result, miss.attempts_left, miss.verified_until], ['not_matched', 2, null]);
  f.call('hushgrove.identity.verify', {...ADA, legal_name:'A. Quenby'});
  const third = f.call('hushgrove.identity.verify', {...ADA, legal_name:'Ada Q'});
  assert.equal(third.locked_until, '2026-04-11T09:00:00-07:00');
  rejects(f, () => f.call('hushgrove.identity.verify', ADA), 'verification_locked');
  f.at('2026-04-11T09:00:00-07:00');
  const ok = f.call('hushgrove.identity.verify', {legal_name:'  ada   QUENBY ', date_of_birth:'1979-11-03', address:'77 fennel court, ashby cross, norhaven 90311'});
  assert.deepEqual([ok.result, ok.verified_until], ['verified', '2027-04-12T00:00:00-07:00']);
  assert.equal(f.data.verification_attempts.length, 4);
});

test('identifier.add, remove and set_sharing', () => {
  const f = fixture();
  const added = f.call('hushgrove.identifier.add', {kind:'name', value:'Ada  B. Quenby'});
  assert.deepEqual([added.id, added.value, added.sent_to], ['idf-6', 'Ada B. Quenby', ['br-01', 'br-04']], 'a new name is sent at once to the brokers that may receive it');
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'name', value:'ada b. quenby'}), 'already_exists');
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'postal_address', value:'5 Elm Row'}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'date_of_birth', value:'1979-11-04'}), 'limit_reached');
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'fax', value:'1'}), 'invalid_value');
  const email = f.call('hushgrove.identifier.add', {kind:'email', value:'aq@ripple.example'});
  assert.deepEqual([email.confirmation, email.sent_to], ['unconfirmed', []], 'an unconfirmed email is not sent');
  assert.equal(f.call('hushgrove.outbound').notices.at(-1).data.content.title, 'Confirm your new email address');
  for (let n = 0; n < 8; n++) f.call('hushgrove.identifier.add', {kind:'name', value:'Alias Number ' + n});
  rejects(f, () => f.call('hushgrove.identifier.add', {kind:'name', value:'An Eleventh Name'}), 'limit_reached');
  assert.deepEqual(f.call('hushgrove.identifier.remove', {id:'idf-6'}).identifier_status, 'removed');
  rejects(f, () => f.call('hushgrove.identifier.remove', {id:'idf-6'}), 'identifier_closed');
  rejects(f, () => f.call('hushgrove.identifier.remove', {id:'idf-404'}), 'not_found');
  // Sharing the date of birth with br-03 releases its held item.
  const shared = f.call('hushgrove.identifier.set_sharing', {id:'idf-5', scope:'brokers', broker_ids:['br-03']});
  assert.deepEqual([shared.released_item_ids, shared.sent_to], [['di-br-03-1'], ['br-03']]);
  assert.equal(item(f, 'br-03').status, 'sent');
  rejects(f, () => f.call('hushgrove.identifier.set_sharing', {id:'idf-5', scope:'brokers', broker_ids:[]}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.identifier.set_sharing', {id:'idf-5', scope:'brokers', broker_ids:['br-77']}), 'not_found');
  rejects(f, () => f.call('hushgrove.identifier.set_sharing', {id:'idf-5', scope:'brokers', broker_ids:['br-03']}), 'already_set');
  f.call('hushgrove.identifier.set_sharing', {id:'idf-5', scope:'none'});
  assert.deepEqual(f.call('hushgrove.disclosures.list', {identifier_id:'idf-5'}).disclosures.map(x => x.broker_id), ['br-03'], 'withholding does not recall a disclosure');
});

test('preferences.set_disclosure_mode applies to later disclosures only', () => {
  const f = fixture();
  assert.equal(f.call('hushgrove.preferences.set_disclosure_mode', {mode:'required_only'}).previous_mode, 'all_matching');
  rejects(f, () => f.call('hushgrove.preferences.set_disclosure_mode', {mode:'required_only'}), 'already_set');
  rejects(f, () => f.call('hushgrove.preferences.set_disclosure_mode', {mode:'everything'}), 'invalid_value');
  assert.deepEqual(item(f, 'br-04').manifest, ['idf-1', 'idf-2', 'idf-3', 'idf-4'], 'earlier disclosures stay');
  assert.deepEqual(f.call('hushgrove.identifier.add', {kind:'name', value:'A. Quenby'}).sent_to, ['br-01', 'br-04'], 'a name is a required kind of br-01 and br-04');
  f.call('hushgrove.identifier.set_sharing', {id:'idf-5', scope:'all'});
  assert.equal(item(f, 'br-03').status, 'sent');
  assert.deepEqual(item(f, 'br-03').manifest, ['idf-1', 'idf-5', 'idf-6'], 'required_only sends the name and date of birth but not the address');
});

test('deletion.submit and deletion.set_broker', () => {
  const f = fixture({seed:unsubmitted()});
  rejects(f, () => f.call('hushgrove.deletion.submit'), 'verification_required');
  f.call('hushgrove.identity.verify', ADA);
  rejects(f, () => f.call('hushgrove.deletion.submit', {exclude_broker_ids:['br-50']}), 'not_found');
  const out = f.call('hushgrove.deletion.submit', {exclude_broker_ids:['br-02']});
  assert.deepEqual([out.item_count, out.sent_count, out.held_count, out.due_date], [3, 2, 1, '2026-05-10']);
  assert.deepEqual(out.held, [{broker_id:'br-03', missing_kinds:['date_of_birth']}]);
  rejects(f, () => f.call('hushgrove.deletion.submit'), 'request_exists');
  rejects(f, () => f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-02']}), 'already_set');
  const ex = f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-03']});
  assert.deepEqual(ex.withdrawn_item_ids, ['di-br-03-1']);
  const inc = f.call('hushgrove.deletion.set_broker', {action:'include', brokers:['br-02']});
  assert.deepEqual(inc.item_ids, ['di-br-02-1']);
  rejects(f, () => f.call('hushgrove.deletion.set_broker', {action:'include', brokers:[]}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.deletion.set_broker', {action:'pause', brokers:'all'}), 'invalid_value');
  const all = f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:'all'});
  assert.deepEqual(all.broker_ids, ['br-01', 'br-02', 'br-04']);
  rejects(f, () => f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:'all'}), 'already_set');
  const empty = fixture({seed:seedWith(s => { s.deletion = null; s.items = []; s.disclosures = []; s.counters.dsc = 0; s.identifiers.forEach(i => { i.sharing = {scope:'none', broker_ids:[]}; i.sharing_history.push({at:'2026-02-11T00:00:00-08:00', scope:'none', broker_ids:[], cause:'seed'}); }); })});
  rejects(empty, () => empty.call('hushgrove.deletion.submit'), 'no_identifiers');
  const none = fixture({seed:unsubmitted()});
  rejects(none, () => none.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-01']}), 'no_request');
});

test('including a deregistered broker is refused', () => {
  const f = fixture();
  f.call('hushgrove.deletion.set_broker', {action:'exclude', brokers:['br-04']});
  f.event({event_id:'d1', at:'2026-04-11T09:00:00-07:00', operation:'hushgrove.registry.changed', payload:{action:'deregister', broker_id:'br-04'}});
  rejects(f, () => f.call('hushgrove.deletion.set_broker', {action:'include', brokers:['br-04']}), 'broker_deregistered');
  rejects(f, () => f.call('hushgrove.access.submit', {broker_id:'br-04'}), 'broker_deregistered');
});

test('info_request.answer and info_request.decline', () => {
  const f = fixture();
  rejects(f, () => f.call('hushgrove.info_request.answer', {target:'di-br-01-1', identifier_ids:['idf-2']}), 'kind_not_registered');
  rejects(f, () => f.call('hushgrove.info_request.answer', {target:'di-br-01-1', identifier_ids:['idf-3']}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.info_request.answer', {target:'di-br-01-1', identifier_ids:[]}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.info_request.answer', {target:'di-br-04-1', identifier_ids:['idf-5']}), 'item_closed');
  rejects(f, () => f.call('hushgrove.info_request.answer', {target:'di-br-99-1', identifier_ids:['idf-5']}), 'not_found');
  const out = f.call('hushgrove.info_request.answer', {target:'di-br-01-1', identifier_ids:['idf-5']});
  assert.deepEqual([out.target_status, out.due_date], ['sent', '2026-05-10']);
  const row = f.call('hushgrove.disclosures.list', {identifier_id:'idf-5'}).disclosures[0];
  assert.deepEqual([row.broker_id, row.mode, row.reason], ['br-01', 'info_answer', 'info_answer'], 'a withheld date of birth may answer a request for it');
  const g = fixture();
  assert.equal(g.call('hushgrove.info_request.decline', {target:'di-br-01-1'}).target_status, 'declined_info');
  rejects(g, () => g.call('hushgrove.info_request.decline', {target:'di-br-01-1'}), 'item_closed');
});

test('access.submit, correction.submit and request.withdraw', () => {
  const f = fixture();
  const ar = f.call('hushgrove.access.submit', {broker_id:'br-01'});
  assert.deepEqual([ar.id, ar.due_date, ar.identifier_ids], ['ar-1', '2026-05-10', ['idf-1', 'idf-3', 'idf-4']]);
  rejects(f, () => f.call('hushgrove.access.submit', {broker_id:'br-01'}), 'request_exists');
  rejects(f, () => f.call('hushgrove.access.submit', {broker_id:'br-03'}), 'missing_identifiers');
  rejects(f, () => f.call('hushgrove.access.submit', {broker_id:'br-09'}), 'not_found');
  rejects(f, () => f.call('hushgrove.correction.submit', {broker_id:'br-02', category:'contact', requested_change:'Fix it.'}), 'already_deleted');
  rejects(f, () => f.call('hushgrove.correction.submit', {broker_id:'br-04', category:'court_records', requested_change:'Fix it.'}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.correction.submit', {broker_id:'br-04', category:'contact', requested_change:' '}), 'invalid_value');
  const cr = f.call('hushgrove.correction.submit', {broker_id:'br-04', category:'contact', requested_change:'My contact record lists a business I never owned.'});
  assert.equal(cr.id, 'cr-1');
  // The refusal's message takes the article its request kind needs.
  const message = fn => { try { fn(); } catch (error) { return error.message; } };
  assert.match(message(() => f.call('hushgrove.access.submit', {broker_id:'br-01'})), /^An access request to /);
  assert.match(message(() => f.call('hushgrove.correction.submit', {broker_id:'br-04', category:'contact', requested_change:'Again.'})), /^A correction request to /);
  assert.equal(f.call('hushgrove.request.withdraw', {id:'ar-1'}).request_status, 'withdrawn');
  rejects(f, () => f.call('hushgrove.request.withdraw', {id:'ar-1'}), 'request_closed');
  rejects(f, () => f.call('hushgrove.request.withdraw', {id:'ar-9'}), 'not_found');
  const later = fixture({now:'2027-03-03T00:00:00-08:00'});
  rejects(later, () => later.call('hushgrove.access.submit', {broker_id:'br-01'}), 'verification_required');
});

test('complaint.file and complaint.withdraw', () => {
  const f = fixture();
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-01-1', ground:'missed_deadline', statement:'No answer.'}), 'not_overdue');
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-02-1', ground:'disputed_exemption', statement:'Kept data.'}), 'ground_not_met');
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-04-1', ground:'rude_reply', statement:'Rude.'}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-04-1', ground:'missed_deadline', statement:''}), 'invalid_value');
  const cp = f.call('hushgrove.complaint.file', {target:'di-br-04-1', ground:'missed_deadline', statement:'Quarry Signals has not answered.'});
  assert.deepEqual([cp.id, cp.window_ends_on], ['cp-1', '2026-06-30']);
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-04-1', ground:'missed_deadline', statement:'Again.'}), 'complaint_exists');
  assert.equal(f.call('hushgrove.complaint.withdraw', {id:'cp-1'}).complaint_status, 'withdrawn');
  rejects(f, () => f.call('hushgrove.complaint.withdraw', {id:'cp-1'}), 'complaint_closed');
  f.at('2026-07-01T00:00:00-07:00');
  rejects(f, () => f.call('hushgrove.complaint.file', {target:'di-br-04-1', ground:'missed_deadline', statement:'Late.'}), 'complaint_window_closed');
});

test('agent.authorize and agent.revoke', () => {
  const f = fixture();
  const base = {party_name:'Tobias Quenby', organization:null, party_kind:'family_member', party_email:'Tobias.Q@Ashby.example', actions:['access'],
    brokers:'all', expires_on:'2026-10-01', consent_version:'2025.1', signature:'Ada Quenby', person_id:'person-tobias'};
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, consent_version:'2024.9'}), 'version_mismatch');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, signature:'Tobias Quenby'}), 'signature_mismatch');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, expires_on:'2027-04-11'}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, expires_on:'2026-04-10'}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, actions:['delete_everything']}), 'invalid_value');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, brokers:['br-90']}), 'not_found');
  rejects(f, () => f.call('hushgrove.agent.authorize', {...base, person_id:'person-zed'}), 'not_found');
  const a = f.call('hushgrove.agent.authorize', {...base, expires_on:'2027-04-10'});
  assert.deepEqual([a.id, a.expires_on], ['aa-1', '2027-04-10'], '365 days ahead is the latest expiry');
  assert.equal(f.data.authorizations[0].party.email, 'tobias.q@ashby.example');
  rejects(f, () => f.call('hushgrove.agent.authorize', base), 'authorization_exists');
  assert.equal(f.call('hushgrove.agent.revoke', {id:'aa-1'}).authorization_status, 'revoked');
  rejects(f, () => f.call('hushgrove.agent.revoke', {id:'aa-1'}), 'authorization_closed');
  assert.equal(f.call('hushgrove.agent.authorize', base).id, 'aa-2', 'after revocation the same email may be authorized again');
  const later = fixture({now:'2026-07-01T09:00:00-07:00'});
  assert.equal(later.call('hushgrove.policy.get').consent_statement.version, '2026.2');
  rejects(later, () => later.call('hushgrove.agent.authorize', base), 'version_mismatch');
  const unverified = fixture({seed:unsubmitted()});
  rejects(unverified, () => unverified.call('hushgrove.agent.authorize', base), 'verification_required');
});

test('an unknown operation is refused, and diagnostics name record IDs only', () => {
  const f = fixture();
  rejects(f, () => require('../plugin.cjs').handleTool(f.ctx, f.data, 'hushgrove.env.reset', {}), 'unknown_tool');
  f.call('hushgrove.identifier.add', {kind:'name', value:'Ada Quenby-Hart'});
  const text = JSON.stringify(f.logs);
  assert.ok(f.logs.length >= 1 && !/Quenby/.test(text), 'no identifier value in diagnostics');
  const plain = fixture({logging:false, seed:baseSeed({account_id:'hushgrove-ada', owner_person_id:'person-ada', legal_name:'Ada Quenby', date_of_birth:'1979-11-03',
    residential_address:'77 Fennel Court', notice_email:'ada.quenby@mail.example'})});
  assert.equal(plain.call('hushgrove.identifier.add', {kind:'name', value:'Ada Quenby'}).id, 'idf-1', 'a missing log hook changes nothing');
});
