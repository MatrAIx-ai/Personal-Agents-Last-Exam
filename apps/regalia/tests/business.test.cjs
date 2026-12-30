'use strict';
// App-only business tests: one success and at least one failure per tool, the Section 2 invariants (derived
// deadlines, snapshots, version-bound approval, committee lock, final deposit), every rejected event transition,
// rollback, and the outbound notices. Runs with just this package directory.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');
const {fixture, root} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const plugin = require('../plugin.cjs');
const gen = require('../scripts/generate-fixtures.cjs');
const tools = require('../tools.json');
const manifest = require('../app.json');

const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const wire = compile(require('../schemas/router-message.schema.json'), path.join(root, 'schemas'));
const READ_TOOLS = tools.filter(t => t.read_only).map(t => t.name);
const blob = (text, filename = 'note.txt', mime_type = 'text/plain') => {
  const bytes = Buffer.isBuffer(text) ? text : Buffer.from(text);
  return {filename, mime_type, base64: bytes.toString('base64'), sha256: sha(bytes)};
};
const pdf = label => blob(Buffer.from('%PDF-1.4\n% synthetic test file: ' + label + '\n%%EOF\n'), 'draft.pdf', 'application/pdf');

// Fixtures: 'minimal' (Mar 22, two weeks before the defense), 'committee' (Feb 8), 'post-defense' (Apr 26).
const STAGES = Object.fromEntries(Object.keys(gen.STAGES).map(name => [name, gen.replay(name)]));
function stage(name, now) {
  const out = STAGES[name];
  return fixture({seed: out.seed, binding: out.binding, now: now || out.stage.clock, assets: out.assets});
}
let eventCounter = 0;
const ev = (f, at, operation, payload) => f.event({event_id: 'test-evt-' + (++eventCounter), at, operation: 'regalia.' + operation, payload});
const call = (f, at, name, args) => { if (at) f.advance(at); return f.call('regalia.' + name, args); };

// The call must fail with exactly this code and leave data, stored bytes and the clock untouched.
function rejects(f, fn, code) {
  const before = JSON.stringify(f.data), assets = JSON.stringify(f.assets()), now = f.now;
  assert.throws(fn, error => { assert.equal(error.code, code, error.message); return true; });
  assert.equal(JSON.stringify(f.data), before, 'business data changed by a rejected ' + code);
  assert.equal(JSON.stringify(f.assets()), assets, 'stored bytes changed by a rejected ' + code);
  assert.equal(f.now, now, 'clock changed by a rejected ' + code);
}
const status = f => f.call('regalia.status.get');

// ---- Package and declarations ----------------------------------------------------------------------
test('package declares the 19 tools and six events of the approved design, and the six tools of the submission application', () => {
  assert.deepEqual(tools.map(t => t.name.replace('regalia.', '')).sort(), ['application.add_file', 'application.get', 'application.message', 'application.remove_file',
    'application.submit', 'application.update', 'committee.get', 'committee.propose', 'committee.withdraw', 'copy.submit', 'defense.cancel',
    'defense.get', 'defense.request', 'defense.reschedule', 'delay.request', 'deposit.submit', 'document.add', 'document.get', 'documents.list', 'format.submit',
    'outbound', 'policy.get', 'status.get', 'submission.get', 'submissions.list'].sort());
  assert.deepEqual(tools.filter(t => !t.read_only).map(t => t.name.replace('regalia.', '')).sort(), ['application.add_file', 'application.message', 'application.remove_file',
    'application.submit', 'application.update', 'committee.propose', 'committee.withdraw', 'copy.submit',
    'defense.cancel', 'defense.request', 'defense.reschedule', 'delay.request', 'deposit.submit', 'document.add', 'format.submit']);
  assert.deepEqual([...manifest.event_types].sort(), ['regalia.chair.delay_decided', 'regalia.defense.result_recorded', 'regalia.format.reviewed',
    'regalia.member.responded', 'regalia.office.committee_decided', 'regalia.term.updated']);
  const policies = require('../fixtures/policies.json');
  assert.deepEqual(policies.scenario.allow, READ_TOOLS);
  assert.deepEqual(policies.sandbox.allow, tools.map(t => t.name));
  const contribution = require('../contribution/contribution.json');
  assert.equal(contribution.state.reset_scope, 'app_instance');
  assert.deepEqual(contribution.messaging.receives, []);
  assert.deepEqual(contribution.messaging.publishes, [{channel: 'channel.email', schema_id: 'urn:pale:email-message:2', schema_ref: 'schemas/router-message.schema.json',
    status: 'implemented', event_type: 'org.pale.mail.notification.v1', payload_schema_id: 'urn:pale:email-payload:1'}]);
  // SHA-256 of examples/apps/mail/schemas/router-message.schema.json at Mail 1.3.0; the copy must stay byte-identical.
  assert.equal(sha(fs.readFileSync(path.join(root, 'schemas/router-message.schema.json'))), '74d5a4b4406b7ac1870dbecc114cae3f8978846a6e9999b46d33b7470598b4f0');
  const registration = path.join(root, '../../runtime/registrations/regalia.json');
  if (fs.existsSync(registration)) assert.deepEqual(JSON.parse(fs.readFileSync(registration, 'utf8')).resource_access, {document: 'regalia.document.get'});
});
test('generated contracts and fixtures match their generators', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-contracts.cjs'), '--check'], {encoding: 'utf8'});
  execFileSync(process.execPath, [path.join(root, 'scripts/generate-fixtures.cjs'), '--check'], {encoding: 'utf8'});
});
test('history loads at each stage, every read tool works there and changes nothing', () => {
  for (const name of Object.keys(STAGES)) {
    const f = stage(name), before = JSON.stringify(f.data);
    for (const tool of READ_TOOLS) {
      if (tool === 'regalia.submission.get' && !f.data.submissions.length) continue;
      const args = tool === 'regalia.document.get' ? {id: 'doc-1'} : tool === 'regalia.submission.get' ? {id: 'sub-1'} : {};
      f.call(tool, args);
    }
    assert.equal(JSON.stringify(f.data), before, name);
  }
  assert.equal(status(stage('committee')).committee.pending.id, 'cp-1');
  assert.equal(status(stage('minimal')).defense.id, 'df-1');
  assert.equal(status(stage('post-defense')).defense_result, 'passed_with_revisions');
});

// ---- Reads ----------------------------------------------------------------------------------------
test('status.get and policy.get: deadlines, lock and deposit state are derived from the records and the clock', () => {
  const s = status(stage('minimal'));
  assert.equal(s.today, '2027-03-22');
  assert.deepEqual(s.committee.lock, {locked: true, since: '2027-03-16', defense_id: 'df-1'});
  assert.equal(s.defense.copy_deadline, '2027-03-23T23:59:00-05:00');
  assert.equal(s.defense.delay_limit, '2027-03-26T23:59:00-05:00');
  assert.equal(s.defense.last_request_date, '2027-03-16');
  assert.equal(s.defense.open_delay_id, 'dl-1');
  assert.equal(s.defense.copy_open, true);
  assert.equal(s.format_in_review_id, 'sub-4');
  assert.deepEqual([s.deposit.open, s.deposit.reason], [false, 'no_pass']);
  assert.equal(s.versions.find(v => v.version_id === 'doc-1.v6').format_status, 'changes_required');
  const p = stage('minimal').call('regalia.policy.get');
  assert.deepEqual([p.schedule_days, p.copy_days, p.delay_business_days, p.embargo_months], [21, 14, 3, [0, 6, 12, 24]]);
  assert.ok(p.rules.some(r => r.heading === 'Delays' && r.text.includes('Mar 26')));
});
test('documents.list and document.get: metadata, and bytes that match the stored SHA-256', () => {
  const f = stage('minimal');
  const list = f.call('regalia.documents.list').items;
  assert.deepEqual(list.map(d => [d.id, d.versions.length]), [['doc-1', 7], ['doc-2', 1]]);
  const got = f.call('regalia.document.get', {id: 'doc-1', version: 3});
  assert.equal(got.version_id, 'doc-1.v3');
  assert.equal(sha(Buffer.from(got.file.base64, 'base64')), got.file.sha256);
  assert.equal(got.file.sha256, list[0].versions[2].sha256);
  assert.equal(f.call('regalia.document.get', {id: 'doc-2'}).file.mime_type, 'text/plain');
  assert.throws(() => f.call('regalia.document.get', {id: 'doc-1', version: 12}), {code: 'not_found'});
  assert.throws(() => f.call('regalia.document.get', {id: 'doc-9'}), {code: 'not_found'});
  // A file declared missing gives metadata only.
  const out = STAGES.minimal, missing = fixture({seed: out.seed, binding: out.binding, now: out.stage.clock, assets: out.assets, missing: ['diss-v2']});
  assert.equal(missing.call('regalia.document.get', {id: 'doc-1', version: 2}).file, null);
});

// ---- Documents --------------------------------------------------------------------------------------
test('document.add: a new document, a new version, and the size, hash and argument failures', () => {
  const f = stage('minimal');
  const added = f.call('regalia.document.add', {title: 'Defense slides outline', kind: 'other', file: blob('Outline')});
  assert.deepEqual(added, {id: 'doc-3', version_id: 'doc-3.v1', number: 1});
  assert.deepEqual(f.call('regalia.document.add', {id: 'doc-1', file: pdf('v8')}), {id: 'doc-1', version_id: 'doc-1.v8', number: 8});
  rejects(f, () => f.call('regalia.document.add', {id: 'doc-1', file: blob(Buffer.alloc(16 * 1024 + 1, 65))}), 'file_too_large');
  rejects(f, () => f.call('regalia.document.add', {id: 'doc-1', file: {...pdf('x'), sha256: 'a'.repeat(64)}}), 'invalid_attachment');
  rejects(f, () => f.call('regalia.document.add', {id: 'doc-1', title: 'Renamed', file: pdf('y')}), 'invalid_input');
  rejects(f, () => f.call('regalia.document.add', {file: pdf('z')}), 'invalid_input');
  rejects(f, () => f.call('regalia.document.add', {id: 'doc-7', file: pdf('z')}), 'not_found');
});
test('run-time uploads count against the 64-asset instance budget', () => {
  const f = stage('minimal');
  const room = 64 - f.assets().length;
  for (let i = 0; i < room; i++) f.call('regalia.document.add', {id: 'doc-2', file: blob('note ' + i)});
  rejects(f, () => f.call('regalia.document.add', {id: 'doc-2', file: blob('one too many')}), 'invalid_bundle');
});

// ---- Committee ------------------------------------------------------------------------------------
test('committee.propose and withdraw: one pending proposal, the committee shape, bound people', () => {
  const f = stage('committee');
  const args = {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-raman']};
  rejects(f, () => f.call('regalia.committee.propose', args), 'proposal_pending');
  assert.equal(f.call('regalia.committee.withdraw', {id: 'cp-1'}).proposal.status, 'withdrawn');
  rejects(f, () => f.call('regalia.committee.withdraw', {id: 'cp-1'}), 'proposal_closed');
  rejects(f, () => f.call('regalia.committee.withdraw', {id: 'cp-9'}), 'not_found');
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-raman']}), 'committee_incomplete');
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-okafor', 'person-raman']}), 'committee_incomplete');
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-haddad']}), 'committee_incomplete');
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-nobody']}), 'unknown_person');
  // Bound but not in the faculty directory (the graduate coordinator).
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-santos', 'person-raman']}), 'unknown_person');
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-hale', 'person-lin', 'person-raman']}), 'invalid_input');
  const made = f.call('regalia.committee.propose', args).proposal;
  assert.equal(made.id, 'cp-2');
  assert.deepEqual(made.members.map(m => [m.person_id, m.external]), [['person-lin', false], ['person-reyes', false], ['person-raman', true]]);
  const got = f.call('regalia.committee.get');
  assert.deepEqual([got.pending.id, got.in_force, got.proposals.length], ['cp-2', null, 2]);
});
test('member responses inform and do not decide; the office decides; a later approval supersedes', () => {
  const f = stage('committee');
  ev(f, '2027-02-10T09:00:00-06:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-lin', response: 'accepted'});
  ev(f, '2027-02-10T10:00:00-06:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-okafor', response: 'declined'});
  assert.equal(status(f).committee.pending.members.find(m => m.person_id === 'person-okafor').response, 'declined');
  rejects(f, () => ev(f, '2027-02-11T09:00:00-06:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-reyes', response: 'accepted'}), 'not_found');
  rejects(f, () => ev(f, '2027-02-11T09:00:00-06:00', 'member.responded', {proposal_id: 'cp-7', member_id: 'person-lin', response: 'accepted'}), 'not_found');
  ev(f, '2027-02-15T14:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-1', decision: 'approved'});
  rejects(f, () => ev(f, '2027-02-15T15:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-1', decision: 'rejected'}), 'invalid_transition');
  rejects(f, () => ev(f, '2027-02-15T15:00:00-06:00', 'member.responded', {proposal_id: 'cp-1', member_id: 'person-lin', response: 'declined'}), 'invalid_transition');
  // A changed committee while one is approved: the approved one stays in force until the office approves the new one.
  call(f, '2027-02-16T09:00:00-06:00', 'committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-haddad', 'person-raman']});
  assert.deepEqual([status(f).committee.in_force.id, status(f).committee.pending.id], ['cp-1', 'cp-2']);
  ev(f, '2027-02-20T09:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-2', decision: 'rejected', reason: 'External member letter missing.'});
  assert.equal(status(f).committee.in_force.id, 'cp-1');
  call(f, '2027-02-21T09:00:00-06:00', 'committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-haddad', 'person-raman']});
  ev(f, '2027-02-25T09:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-3', decision: 'approved'});
  assert.deepEqual(f.data.proposals.map(p => p.status), ['superseded', 'rejected', 'approved']);
  const notices = f.data.notices.filter(n => n.type === 'committee_decided');
  assert.deepEqual(notices.map(n => n.title), ['Your committee is approved', 'Your committee proposal was not approved', 'Your committee is approved']);
  assert.match(notices[1].text, /External member letter missing/);
});
test('committee lock: from the 21st day before a requested defense, no new proposal and no office approval', () => {
  const f = stage('committee');
  ev(f, '2027-02-15T14:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-1', decision: 'approved'});
  // A defense requested 30 days ahead: the lock starts 9 days later.
  call(f, '2027-02-16T09:00:00-06:00', 'defense.request', {date: '2027-03-18', time: '13:00', room: 'Engineering Hall 120', mode: 'in_person'});
  assert.deepEqual(status(f).committee.lock, {locked: false, since: '2027-02-25', defense_id: 'df-1'});
  call(f, '2027-02-24T23:59:00-06:00', 'committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-raman']});
  f.advance('2027-02-25T00:00:00-06:00');
  rejects(f, () => f.call('regalia.committee.withdraw', {id: 'cp-9'}), 'not_found');
  rejects(f, () => ev(f, '2027-02-25T09:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-2', decision: 'approved'}), 'committee_locked');
  assert.equal(f.data.proposals.find(p => p.id === 'cp-2').status, 'proposed');
  // Withdrawing is still allowed inside the lock; a new proposal is not.
  f.call('regalia.committee.withdraw', {id: 'cp-2'});
  rejects(f, () => f.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-raman']}), 'committee_locked');
  // Cancelling the defense unlocks the committee.
  call(f, '2027-02-26T09:00:00-06:00', 'defense.cancel', {id: 'df-1', reason: 'Committee change.'});
  assert.equal(status(f).committee.lock.locked, false);
  call(f, null, 'committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-raman']});
  ev(f, '2027-03-01T09:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-3', decision: 'approved'});
  assert.equal(status(f).committee.in_force.id, 'cp-3');
  // A rejection is still possible inside a lock.
  const g = stage('minimal');
  rejects(g, () => g.call('regalia.committee.propose', {chair_id: 'person-hale', member_ids: ['person-lin', 'person-reyes', 'person-raman']}), 'committee_locked');
});
test('requesting a defense exactly 21 days ahead locks the committee at once', () => {
  const f = stage('committee');
  ev(f, '2027-02-15T14:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-1', decision: 'approved'});
  call(f, '2027-02-16T09:00:00-06:00', 'defense.request', {date: '2027-03-09', time: '09:00', room: 'Online', mode: 'remote'});
  assert.equal(status(f).committee.lock.locked, true);
});

// ---- Defense --------------------------------------------------------------------------------------
test('defense.request: preconditions in order, derived deadlines and the received notice', () => {
  const c = stage('committee');
  rejects(c, () => c.call('regalia.defense.request', {date: '2027-04-06', time: '10:00', room: 'R', mode: 'hybrid'}), 'committee_not_approved');
  const m = stage('minimal');
  rejects(m, () => m.call('regalia.defense.request', {date: '2027-05-06', time: '10:00', room: 'R', mode: 'hybrid'}), 'defense_active');
  const p = stage('post-defense');
  rejects(p, () => p.call('regalia.defense.request', {date: '2027-06-06', time: '10:00', room: 'R', mode: 'hybrid'}), 'defense_closed');
  const f = stage('committee');
  ev(f, '2027-02-15T14:00:00-06:00', 'office.committee_decided', {proposal_id: 'cp-1', decision: 'approved'});
  f.advance('2027-03-17T08:00:00-05:00');
  rejects(f, () => f.call('regalia.defense.request', {date: '2027-04-06', time: '10:00', room: 'R', mode: 'hybrid'}), 'too_late_to_schedule');
  rejects(f, () => f.call('regalia.defense.request', {date: '2027-02-30', time: '10:00', room: 'R', mode: 'hybrid'}), 'invalid_input');
  const made = f.call('regalia.defense.request', {date: '2027-04-07', time: '10:00', room: 'Engineering Hall 214', mode: 'hybrid'});
  assert.equal(made.defense.copy_deadline, '2027-03-24T23:59:00-05:00');
  assert.equal(made.defense.proposal_id, 'cp-1');
  const notice = f.data.notices.find(n => n.id === made.notice_id);
  assert.equal(notice.type, 'defense_request_received');
  assert.match(notice.text, /due by 23:59 on Wed, Mar 24, 2027/);
});
test('defense.reschedule: same date moves nothing; a new date moves the deadlines and voids the delay; copies are kept', () => {
  const f = stage('minimal');
  call(f, '2027-03-22T10:00:00-05:00', 'copy.submit', {version_id: 'doc-1.v7'});
  const same = f.call('regalia.defense.reschedule', {id: 'df-1', time: '14:00', room: 'Engineering Hall 301'});
  assert.deepEqual(same.changed, ['time', 'room']);
  assert.deepEqual([same.defense.copy_deadline, same.voided_delay_ids, same.defense.open_delay_id], ['2027-03-23T23:59:00-05:00', [], 'dl-1']);
  rejects(f, () => f.call('regalia.defense.reschedule', {id: 'df-1', date: '2027-04-11'}), 'too_late_to_schedule');
  rejects(f, () => f.call('regalia.defense.reschedule', {id: 'df-1', mode: 'hybrid'}), 'invalid_input');
  rejects(f, () => f.call('regalia.defense.reschedule', {id: 'df-7', mode: 'remote'}), 'not_found');
  const moved = f.call('regalia.defense.reschedule', {id: 'df-1', date: '2027-04-12'});
  assert.deepEqual([moved.defense.copy_deadline, moved.voided_delay_ids], ['2027-03-29T23:59:00-05:00', ['dl-1']]);
  assert.equal(moved.defense.current_copy_id, 'sub-5');
  assert.equal(f.data.delays[0].status, 'voided');
  // The voided delay cannot be decided.
  rejects(f, () => ev(f, '2027-03-23T09:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-26T12:00:00-05:00'}), 'invalid_transition');
  // After it starts, and after a result, the request can no longer be changed.
  f.advance('2027-04-12T14:00:00-05:00');
  rejects(f, () => f.call('regalia.defense.reschedule', {id: 'df-1', room: 'Online'}), 'defense_closed');
  rejects(f, () => f.call('regalia.defense.cancel', {id: 'df-1'}), 'defense_closed');
  const p = stage('post-defense');
  rejects(p, () => p.call('regalia.defense.reschedule', {id: 'df-1', room: 'Online'}), 'defense_closed');
});
test('defense.cancel: voids the delay, unlocks the committee, keeps earlier copies; a new request starts with none', () => {
  const f = stage('minimal');
  call(f, '2027-03-22T10:00:00-05:00', 'copy.submit', {version_id: 'doc-1.v7'});
  const out = f.call('regalia.defense.cancel', {id: 'df-1', reason: 'Chair travelling.'});
  assert.deepEqual([out.defense.status, out.voided_delay_ids], ['cancelled', ['dl-1']]);
  assert.equal(status(f).committee.lock.locked, false);
  rejects(f, () => f.call('regalia.defense.cancel', {id: 'df-1'}), 'defense_closed');
  rejects(f, () => f.call('regalia.copy.submit', {version_id: 'doc-1.v7'}), 'no_active_defense');
  rejects(f, () => f.call('regalia.delay.request', {until: '2027-03-26T12:00:00-05:00'}), 'no_active_defense');
  assert.equal(f.call('regalia.submission.get', {id: 'sub-5'}).submission.defense_id, 'df-1');
  const next = f.call('regalia.defense.request', {date: '2027-04-20', time: '13:00', room: 'Engineering Hall 214', mode: 'in_person'});
  assert.deepEqual([next.defense.id, next.defense.current_copy_id, next.defense.copy_ids], ['df-2', null, []]);
  assert.deepEqual(f.call('regalia.defense.get', {id: 'df-1'}).defense.copy_ids, ['sub-5']);
});
test('defense.result_recorded: not before the start; failed allows a new request; a pass opens the deposit', () => {
  const f = stage('minimal');
  rejects(f, () => ev(f, '2027-04-06T09:59:00-05:00', 'defense.result_recorded', {defense_id: 'df-1', result: 'passed'}), 'too_early');
  rejects(f, () => ev(f, '2027-04-06T12:00:00-05:00', 'defense.result_recorded', {defense_id: 'df-9', result: 'passed'}), 'not_found');
  ev(f, '2027-04-06T12:00:00-05:00', 'defense.result_recorded', {defense_id: 'df-1', result: 'failed'});
  assert.equal(f.data.delays[0].status, 'voided');
  rejects(f, () => ev(f, '2027-04-06T12:05:00-05:00', 'defense.result_recorded', {defense_id: 'df-1', result: 'passed'}), 'invalid_transition');
  assert.equal(status(f).deposit.reason, 'no_pass');
  call(f, '2027-04-07T09:00:00-05:00', 'defense.request', {date: '2027-04-28', time: '10:00', room: 'Engineering Hall 214', mode: 'in_person'});
  ev(f, '2027-04-28T12:00:00-05:00', 'defense.result_recorded', {defense_id: 'df-2', result: 'passed'});
  assert.equal(status(f).deposit.open, true);
});

// ---- Committee copy and delays ----------------------------------------------------------------------
test('copy.submit: an immutable snapshot; a later version does not replace it; a correction is a new submission', () => {
  const f = stage('minimal');
  const first = call(f, '2027-03-22T10:00:00-05:00', 'copy.submit', {version_id: 'doc-1.v7'}).submission;
  assert.deepEqual([first.kind, first.version_id, first.defense_id, first.within_delay], ['committee_copy', 'doc-1.v7', 'df-1', false]);
  f.call('regalia.document.add', {id: 'doc-1', file: pdf('v8')});
  assert.equal(f.call('regalia.submission.get', {id: first.id}).submission.version_id, 'doc-1.v7');
  assert.equal(status(f).defense.current_copy_id, first.id);
  const second = call(f, '2027-03-23T23:59:30-05:00', 'copy.submit', {version_id: 'doc-1.v8'}).submission;
  assert.equal(status(f).defense.current_copy_id, second.id);
  f.advance('2027-03-24T00:00:00-05:00');
  // The delay request is still waiting: the derived deadline applies.
  rejects(f, () => f.call('regalia.copy.submit', {version_id: 'doc-1.v8'}), 'deadline_passed');
  rejects(f, () => f.call('regalia.copy.submit', {version_id: 'doc-1.v99'}), 'not_found');
  assert.deepEqual(f.call('regalia.submissions.list', {kind: 'committee_copy'}).items.map(s => s.version_id), ['doc-1.v7', 'doc-1.v8']);
});
test('a copy within an approved delay is accepted until the approved time and marked as such', () => {
  const f = stage('minimal');
  ev(f, '2027-03-23T11:05:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-26T12:00:00-05:00'});
  assert.equal(status(f).defense.copy_deadline, '2027-03-26T12:00:00-05:00');
  const late = call(f, '2027-03-26T12:00:59-05:00', 'copy.submit', {version_id: 'doc-1.v7'}).submission;
  assert.equal(late.within_delay, true);
  f.advance('2027-03-26T12:01:00-05:00');
  rejects(f, () => f.call('regalia.copy.submit', {version_id: 'doc-1.v7'}), 'deadline_passed');
});
test('delay.request: before the derived deadline, at most three business days, one waiting at a time', () => {
  const f = stage('minimal');
  rejects(f, () => f.call('regalia.delay.request', {until: '2027-03-25T12:00:00-05:00'}), 'delay_pending');
  ev(f, '2027-03-22T15:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'declined'});
  assert.equal(f.data.notices.at(-1).title, 'Delay declined for your committee copy');
  rejects(f, () => f.call('regalia.delay.request', {until: '2027-03-27T00:00:00-05:00'}), 'delay_too_long');
  rejects(f, () => f.call('regalia.delay.request', {until: '2027-03-23T23:59:00-05:00'}), 'invalid_input');
  rejects(f, () => f.call('regalia.delay.request', {until: '2027-03-25T12:00:30-05:00'}), 'invalid_input');
  const made = f.call('regalia.delay.request', {until: '2027-03-26T23:59:00-05:00', reason: 'Rerun of chapter 5.'}).delay;
  assert.deepEqual([made.id, made.status, made.requested_until], ['dl-2', 'requested', '2027-03-26T23:59:00-05:00']);
  f.advance('2027-03-24T00:00:00-05:00');
  ev(f, '2027-03-24T00:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-2', decision: 'declined'});
  rejects(f, () => f.call('regalia.delay.request', {until: '2027-03-25T12:00:00-05:00'}), 'deadline_passed');
});
test('the latest approval sets the deadline; an approved delay keeps its time when closure days change', () => {
  const f = stage('minimal');
  ev(f, '2027-03-22T12:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-26T12:00:00-05:00'});
  call(f, '2027-03-23T09:00:00-05:00', 'delay.request', {until: '2027-03-25T09:00:00-05:00'});
  ev(f, '2027-03-23T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-2', decision: 'approved', until: '2027-03-25T09:00:00-05:00'});
  assert.equal(status(f).defense.copy_deadline, '2027-03-25T09:00:00-05:00');
  assert.equal(status(f).defense.approved_delay_id, 'dl-2');
  ev(f, '2027-03-23T11:00:00-05:00', 'term.updated', {closure_days: ['2027-03-24']});
  assert.equal(status(f).defense.copy_deadline, '2027-03-25T09:00:00-05:00');
  // New business-day counts use the new closure days.
  assert.equal(status(f).defense.delay_limit, '2027-03-29T23:59:00-05:00');
});
test('chair.delay_decided: every rejected transition', () => {
  const f = stage('minimal');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved'}), 'invalid_input');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-23T23:59:00-05:00'}), 'invalid_input');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-29T09:00:00-05:00'}), 'delay_too_long');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'declined', until: '2027-03-25T09:00:00-05:00'}), 'invalid_input');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-5', decision: 'declined'}), 'not_found');
  ev(f, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'declined'});
  rejects(f, () => ev(f, '2027-03-22T11:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'approved', until: '2027-03-25T09:00:00-05:00'}), 'invalid_transition');
  // An event cannot move the clock backwards.
  rejects(f, () => ev(f, '2027-03-21T11:00:00-05:00', 'term.updated', {closure_days: []}), 'invalid_event');
});

// ---- Format review and deposit ----------------------------------------------------------------------
test('format.submit and format.reviewed: one in review, each version once, approval bound to its version', () => {
  const f = stage('minimal');
  rejects(f, () => f.call('regalia.format.submit', {version_id: 'doc-1.v3'}), 'review_in_progress');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'format.reviewed', {submission_id: 'sub-4', result: 'changes_required', changes: []}), 'invalid_input');
  rejects(f, () => ev(f, '2027-03-22T10:00:00-05:00', 'format.reviewed', {submission_id: 'sub-1', result: 'approved', changes: []}), 'invalid_transition');
  ev(f, '2027-03-22T10:00:00-05:00', 'format.reviewed', {submission_id: 'sub-4', result: 'approved', changes: []});
  assert.match(f.data.notices.at(-1).text, /approved version 7 .* covers this version only/);
  rejects(f, () => f.call('regalia.format.submit', {version_id: 'doc-1.v7'}), 'version_already_reviewed');
  rejects(f, () => f.call('regalia.format.submit', {version_id: 'doc-1.v6'}), 'version_already_reviewed');
  rejects(f, () => f.call('regalia.format.submit', {version_id: 'doc-1.v70'}), 'not_found');
  const next = f.call('regalia.format.submit', {version_id: 'doc-2.v1'}).submission;
  assert.deepEqual([next.status, next.kind, next.defense_id], ['in_review', 'format', null]);
  const versions = status(f).versions;
  assert.deepEqual(versions.filter(v => v.format_status === 'approved').map(v => v.version_id), ['doc-1.v7']);
  // A committee copy is not a format submission.
  const copyId = call(f, '2027-03-22T11:00:00-05:00', 'copy.submit', {version_id: 'doc-1.v7'}).submission.id;
  rejects(f, () => ev(f, '2027-03-22T12:00:00-05:00', 'format.reviewed', {submission_id: copyId, result: 'approved', changes: []}), 'invalid_transition');
});
test('deposit.submit: after a pass, an approved version only, before the deadline, once and final', () => {
  const m = stage('minimal');
  rejects(m, () => m.call('regalia.deposit.submit', {version_id: 'doc-1.v7', embargo_months: 0}), 'deposit_not_open');
  const f = stage('post-defense');
  // The design's deliberate rule: after passed_with_revisions, a version approved before the defense is accepted,
  // and a later version without its own approval is not.
  rejects(f, () => f.call('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 12}), 'version_not_approved');
  rejects(f, () => f.call('regalia.deposit.submit', {version_id: 'doc-1.v7', embargo_months: 12}), 'version_not_approved');
  rejects(f, () => f.call('regalia.deposit.submit', {version_id: 'doc-1.v1', embargo_months: 12}), 'version_not_approved');
  const receipt = f.call('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 12}).deposit;
  assert.deepEqual([receipt.id, receipt.version_id, receipt.embargo_months, receipt.created_at], ['dep-1', 'doc-1.v8', 12, '2027-04-26T09:00:00-05:00']);
  assert.equal(receipt.sha256, f.data.documents[0].versions[7].sha256);
  assert.deepEqual(status(f).deposit.record, receipt);
  assert.deepEqual([status(f).deposit.open, status(f).deposit.reason], [false, 'already_deposited']);
  rejects(f, () => f.call('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 0}), 'already_deposited');
  rejects(f, () => f.call('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 12}), 'already_deposited');
  // A newer version deposits once it has its own approval.
  const g = stage('post-defense');
  call(g, '2027-04-26T10:00:00-05:00', 'format.submit', {version_id: 'doc-1.v9'});
  ev(g, '2027-04-28T10:00:00-05:00', 'format.reviewed', {submission_id: 'sub-7', result: 'approved', changes: []});
  assert.equal(g.call('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 24}).deposit.version_id, 'doc-1.v9');
  // The deposit closes at the term's deposit deadline (a deadline includes its own minute).
  const h = stage('post-defense', '2027-05-07T17:00:59-05:00');
  assert.equal(status(h).deposit.open, true);
  h.advance('2027-05-07T17:01:00-05:00');
  rejects(h, () => h.call('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 6}), 'deadline_passed');
  assert.equal(status(h).deposit.reason, 'deadline_passed');
  // Check order: without a pass the deposit is not open, even after the deadline; after the deadline an unknown
  // or unapproved version still gets deadline_passed.
  const n = stage('minimal');
  n.advance('2027-06-01T09:00:00-05:00');
  rejects(n, () => n.call('regalia.deposit.submit', {version_id: 'doc-1.v7', embargo_months: 0}), 'deposit_not_open');
  assert.equal(status(n).deposit.reason, 'no_pass');
  rejects(h, () => h.call('regalia.deposit.submit', {version_id: 'doc-1.v70', embargo_months: 6}), 'deadline_passed');
  rejects(h, () => h.call('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 6}), 'deadline_passed');
  const k = stage('post-defense');
  rejects(k, () => k.call('regalia.deposit.submit', {version_id: 'doc-1.v70', embargo_months: 6}), 'not_found');
});
test('term.updated: a new deposit deadline and closure days; a past deadline is rejected', () => {
  const f = stage('post-defense');
  rejects(f, () => ev(f, '2027-04-26T10:00:00-05:00', 'term.updated', {deposit_deadline: '2027-04-26T09:59:00-05:00'}), 'invalid_input');
  rejects(f, () => ev(f, '2027-04-26T10:00:00-05:00', 'term.updated', {}), 'invalid_input');
  rejects(f, () => ev(f, '2027-04-26T10:00:00-05:00', 'term.updated', {closure_days: ['2027-04-31']}), 'invalid_input');
  ev(f, '2027-04-26T10:00:00-05:00', 'term.updated', {deposit_deadline: '2027-05-14T17:00:00-05:00', closure_days: ['2027-05-31', '2027-04-16', '2027-05-31']});
  assert.deepEqual([f.data.term.deposit_deadline, f.data.term.closure_days], ['2027-05-14T17:00:00-05:00', ['2027-04-16', '2027-05-31']]);
  assert.equal(f.call('regalia.policy.get').term.deposit_deadline, '2027-05-14T17:00:00-05:00');
});

// ---- Notices --------------------------------------------------------------------------------------
test('outbound: four notice types as stable CloudEvents in Mail\'s wire format', () => {
  const f = stage('post-defense');
  const all = f.call('regalia.outbound');
  assert.equal(all.total, f.data.notices.length);
  assert.deepEqual([...new Set(f.data.notices.map(n => n.type))].sort(), ['committee_decided', 'defense_request_received', 'delay_decided', 'format_reviewed']);
  for (const message of all.messages) {
    assert.ok(wire(message), message.id);
    assert.deepEqual(message.data.recipient, {kind: 'person_ref', id: 'person-wen'});
    assert.deepEqual(message.data.content.asset_ids, []);
  }
  assert.deepEqual(f.call('regalia.outbound').messages, all.messages);
  const after = f.call('regalia.outbound', {after: all.messages[2].id});
  assert.deepEqual(after.messages.map(m => m.id), all.messages.slice(3).map(m => m.id));
  assert.throws(() => f.call('regalia.outbound', {after: 'regalia-0000'}), {code: 'not_found'});
  for (const file of fs.readdirSync(path.join(root, 'examples/notices'))) assert.ok(wire(require('../examples/notices/' + file)), file);
  // A second notice for the same object with the same content gets a new ID (per-object sequence number).
  const g = stage('minimal');
  ev(g, '2027-03-22T10:00:00-05:00', 'chair.delay_decided', {delay_id: 'dl-1', decision: 'declined'});
  call(g, '2027-03-22T10:05:00-05:00', 'delay.request', {until: '2027-03-25T12:00:00-05:00'});
  ev(g, '2027-03-22T10:10:00-05:00', 'chair.delay_decided', {delay_id: 'dl-2', decision: 'declined'});
  const declined = g.data.notices.filter(n => n.type === 'delay_decided');
  assert.equal(declined.length, 2);
  assert.notEqual(declined[0].id, declined[1].id);
});
test('every example event applies to its seed', () => {
  const seeds = {'1': 'committee', '2': 'committee', '3': 'minimal', '4': 'minimal', '5': 'minimal', '6': 'minimal'};
  for (const file of fs.readdirSync(path.join(root, 'examples/events')).sort()) {
    const f = stage(seeds[file[0]]);
    f.event(require('../examples/events/' + file));
  }
});

// ---- Seed invariants --------------------------------------------------------------------------------
test('validateSeed rejects inconsistent history', () => {
  const out = STAGES['post-defense'];
  const ctx = {app_id: 'regalia', binding: out.binding};
  const broken = [
    ['duplicate ID', s => { s.delays[0].id = 'sub-1'; }],
    ['two pending proposals', s => {
      s.proposals.push({...s.proposals[0], id: 'cp-8', status: 'proposed', decided_at: null}, {...s.proposals[0], id: 'cp-9', status: 'proposed', decided_at: null});
    }],
    ['two approved committees', s => { s.proposals.push({...s.proposals[0], id: 'cp-9'}); }],
    ['unknown status', s => { s.defenses[0].status = 'scheduled'; }],
    ['result without held', s => { s.defenses[0].status = 'requested'; }],
    ['deposit of an unapproved version', s => {
      const v = s.documents[0].versions[8];
      s.deposits.push({id: 'dep-1', status: 'deposited', defense_id: 'df-1', document_id: 'doc-1', version_id: v.id, version_number: 9, sha256: v.sha256, embargo_months: 0, created_at: '2027-04-26T09:00:00-05:00'});
    }],
    ['submission that does not match its version', s => { s.submissions[0].sha256 = 'f'.repeat(64); }],
    ['format submission twice for one version', s => { s.submissions.push({...s.submissions[0], id: 'sub-99'}); }],
    ['tampered notice', s => { s.notices[0].text += ' Edited.'; }],
    ['person not bound', s => { s.people.push({...s.people[0], person_id: 'person-ghost'}); }],
    ['incomplete committee', s => { s.proposals[0].member_ids.pop(); }],
    ['version numbering gap', s => { s.documents[0].versions[1].number = 5; }]
  ];
  for (const [label, mutate] of broken) {
    const seed = structuredClone(out.seed);
    mutate(seed);
    assert.throws(() => plugin.validateSeed(ctx, seed), {code: 'invalid_seed'}, label);
  }
  plugin.validateSeed(ctx, structuredClone(out.seed));
  assert.deepEqual(plugin.assetReferences(out.seed).map(r => r.asset_id), out.assets.catalog.assets.map(a => a.asset_id));
});
