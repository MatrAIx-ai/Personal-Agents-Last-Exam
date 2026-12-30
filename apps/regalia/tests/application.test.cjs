'use strict';
// The submission application: starting and filling in the form, files, the first submission, corrections, the derived
// status, messages, and how it stays in step with the format tools, the reviewer's events and the final deposit.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture} = require('./harness.cjs');
const gen = require('../scripts/generate-fixtures.cjs');

const STAGES = Object.fromEntries(Object.keys(gen.STAGES).map(name => [name, gen.replay(name)]));
const stage = name => { const o = STAGES[name]; return fixture({seed: o.seed, binding: o.binding, now: o.stage.clock, assets: o.assets}); };
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const file = (text, filename = 'data.txt', mime_type = 'text/plain') => { const b = Buffer.from(text); return {filename, mime_type, base64: b.toString('base64'), sha256: sha(b)}; };
const pdf = label => file('%PDF-1.4\n% ' + label + '\n%%EOF\n', label + '.pdf', 'application/pdf');
const get = f => f.call('regalia.application.get').application;
let n = 0;
const review = (f, at, id, result, changes = []) => f.event({event_id: 'app-evt-' + (++n), at, operation: 'regalia.format.reviewed', payload: {submission_id: id, result, changes}});
function rejects(f, name, args, code) {
  const before = JSON.stringify(f.data), stored = JSON.stringify(f.assets());
  assert.throws(() => f.call('regalia.application.' + name, args), e => { assert.equal(e.code, code, e.message); return true; });
  assert.equal(JSON.stringify(f.data), before); assert.equal(JSON.stringify(f.assets()), stored);
}
const PERSONAL = {college: 'College of Engineering', major: 'Robotics', permanent_phone: '312-555-0105', permanent_address: '14 Gantry Street', permanent_email: 'wen@mail.example'};
const INFORMATION = {abstract: 'An abstract.', keywords: ['robots'], subjects: ['Robotics'], embargo_months: 12};
function complete(f) { f.call('regalia.application.update', {personal: PERSONAL, licenses: {repository: true, database: true}, information: INFORMATION}); return f; }

test('before it is started there is no application, and only update can start one', () => {
  const f = stage('before-application');
  assert.deepEqual(f.call('regalia.application.get'), {application: null, activity: []});
  rejects(f, 'submit', {version_id: 'doc-1.v4'}, 'no_application');
  rejects(f, 'add_file', {type: 'supplemental', file: file('x')}, 'no_application');
  rejects(f, 'message', {text: 'Hello'}, 'no_application');
  const out = f.call('regalia.application.update', {});
  assert.deepEqual([out.started, out.changed, out.application.status], [true, [], 'in_progress']);
  assert.deepEqual([out.application.personal.first_name, out.application.personal.last_name, out.application.information.title, out.application.information.semester],
    ['Wen', 'Zhao', 'Learning Terrain-Aware Locomotion for Legged Robots', 'Spring 2027']);
  rejects(f, 'update', {}, 'invalid_input');
});
test('an incomplete application is refused and names every gap; a complete one goes to format review and closes the form', () => {
  const f = stage('before-application');
  f.call('regalia.application.update', {});
  assert.deepEqual(get(f).missing.map(m => m.field), ['college', 'major', 'permanent_phone', 'permanent_address', 'permanent_email', 'repository', 'database', 'abstract', 'keywords', 'subjects', 'embargo_months']);
  rejects(f, 'submit', {version_id: 'doc-1.v4'}, 'application_incomplete');
  complete(f);
  assert.deepEqual([get(f).missing, get(f).can.submit], [[], true]);
  rejects(f, 'submit', {version_id: 'doc-1.v3'}, 'not_latest_version');
  rejects(f, 'submit', {version_id: 'doc-9.v1'}, 'not_found');
  const out = f.call('regalia.application.submit', {version_id: 'doc-1.v4'});
  assert.deepEqual([out.application.status, out.submission.kind, out.submission.status, out.application.submitted_version.number], ['submitted', 'format', 'in_review', 4]);
  assert.equal(f.call('regalia.status.get').format_in_review_id, out.submission.id);
  rejects(f, 'update', {personal: {school: 'X'}}, 'application_locked');
  rejects(f, 'add_file', {type: 'source', file: file('x')}, 'application_locked');
  rejects(f, 'submit', {version_id: 'doc-1.v4'}, 'review_in_progress');
});
test('fields: only the given ones change, blanks clear, lists lose repeats, and wrong forms are refused', () => {
  const f = complete(stage('before-application'));
  let a = f.call('regalia.application.update', {information: {keywords: [' gait ', 'gait', 'terrain']}}).application;
  assert.deepEqual([a.information.keywords, a.personal.college], [['gait', 'terrain'], PERSONAL.college]);
  a = f.call('regalia.application.update', {personal: {college: ''}, licenses: {database: false}}).application;
  assert.deepEqual(a.missing.map(m => m.field), ['college', 'database']);
  rejects(f, 'update', {personal: {permanent_phone: 'call me'}}, 'invalid_arguments');
  rejects(f, 'update', {personal: {permanent_email: 'nobody'}}, 'invalid_arguments');
  rejects(f, 'update', {personal: {orcid: '123'}}, 'invalid_arguments');
  rejects(f, 'update', {information: {embargo_months: 9}}, 'invalid_arguments');
});
test('files: added and removed while the form is open; the document stays readable, and a feedback file cannot be removed', () => {
  const f = complete(stage('before-application'));
  const added = f.call('regalia.application.add_file', {type: 'supplemental', file: file('a,b\n1,2\n', 'runs.csv')});
  assert.deepEqual(added.application.attachments.map(x => [x.type, x.filename, x.removed_at]), [['supplemental', 'runs.csv', null]]);
  rejects(f, 'add_file', {type: 'supplemental', file: file('a'.repeat(16385))}, 'file_too_large');
  assert.throws(() => f.call('regalia.document.add', {id: added.document_id, file: file('v2')}), e => e.code === 'invalid_input');
  f.call('regalia.application.remove_file', {document_id: added.document_id});
  rejects(f, 'remove_file', {document_id: added.document_id}, 'not_found');
  assert.equal(f.call('regalia.document.get', {id: added.document_id}).file.sha256, sha(Buffer.from('a,b\n1,2\n')));
  assert.deepEqual(f.call('regalia.application.get').activity.slice(0, 2).map(x => x.text), ['Supplemental file runs.csv removed', 'Supplemental file runs.csv uploaded']);
});
test('corrections: returned, replaced, resubmitted, approved; the status follows the reviews whichever tool sent the version', () => {
  const f = complete(stage('before-application')), first = f.call('regalia.application.submit', {version_id: 'doc-1.v4'}).submission.id;
  review(f, '2027-01-19T10:00:00-06:00', first, 'changes_required', ['Number the pages.']);
  let a = get(f);
  assert.deepEqual([a.status, a.can, a.review.changes, a.submit_blocked.code], ['needs_correction', {edit: false, files: true, manuscript: true, submit: false}, ['Number the pages.'], 'version_already_reviewed']);
  rejects(f, 'submit', {version_id: 'doc-1.v4'}, 'version_already_reviewed');
  const v5 = f.call('regalia.document.add', {id: 'doc-1', file: pdf('v5')}).version_id;
  assert.equal(get(f).status, 'needs_correction');
  const second = f.call('regalia.application.submit', {version_id: v5});
  assert.equal(second.application.status, 'corrections_received');
  review(f, '2027-01-26T10:00:00-06:00', second.submission.id, 'approved');
  assert.equal(get(f).status, 'approved');
  const v6 = f.call('regalia.document.add', {id: 'doc-1', file: pdf('v6')}).version_id;
  f.call('regalia.format.submit', {version_id: v6});   // the approved design's own tool
  a = f.call('regalia.application.get');
  assert.deepEqual([a.application.status, a.application.submitted_version.version_id], ['corrections_received', v6]);
  assert.deepEqual(a.activity.filter(x => x.text.startsWith('Submission status')).map(x => x.text.replace('Submission status was changed from ', '')).reverse(),
    ['In Progress to Submitted', 'Submitted to Needs Correction', 'Needs Correction to Corrections Received', 'Corrections Received to Approved', 'Approved to Corrections Received']);
});
test('the final deposit keeps its rule: the approved version is taken, the newer one is not, and the application ends as deposited', () => {
  const f = stage('post-defense');
  assert.deepEqual([get(f).status, get(f).manuscript.number, get(f).submitted_version.number], ['approved', 9, 8]);
  assert.throws(() => f.call('regalia.deposit.submit', {version_id: 'doc-1.v9', embargo_months: 12}), e => e.code === 'version_not_approved');
  f.call('regalia.deposit.submit', {version_id: 'doc-1.v8', embargo_months: 6});   // the plan in the application was 12
  assert.deepEqual([get(f).status, get(f).information.embargo_months], ['deposited', 12]);
  rejects(f, 'submit', {version_id: 'doc-1.v9'}, 'already_deposited');
  assert.equal(f.call('regalia.application.message', {text: ' Thank you. '}).activity[0].text, 'Thank you.');
  rejects(f, 'message', {text: '   '}, 'invalid_input');
});
test('a feedback file needs an application, and stored applications must be consistent', () => {
  const f = complete(stage('before-application')), id = f.call('regalia.application.submit', {version_id: 'doc-1.v4'}).submission.id, bytes = Buffer.from('%PDF-1.4\n%%EOF\n');
  const feedback = {asset_id: 'fb-1', filename: 'notes.pdf', mime_type: 'application/pdf', bytes: bytes.length, sha256: sha(bytes)};
  f.event({event_id: 'fb', at: '2027-01-19T10:00:00-06:00', operation: 'regalia.format.reviewed', payload: {submission_id: id, result: 'changes_required', changes: ['See the file.'], feedback}});
  const shown = get(f).attachments[0];
  assert.deepEqual([shown.type, shown.submission_id, shown.filename], ['feedback', id, 'notes.pdf']);
  rejects(f, 'remove_file', {document_id: shown.document_id}, 'invalid_input');
  const o = STAGES['post-defense'], load = change => { const seed = structuredClone(o.seed); change(seed); return () => fixture({seed, binding: o.binding, now: o.stage.clock, assets: o.assets}); };
  assert.doesNotThrow(load(() => {}));
  for (const change of [s => { s.application.information.abstract = ''; }, s => { s.application.submitted_at = '2027-01-13T10:00:00-06:00'; }, s => { s.application.attachments.push({document_id: 'doc-1', type: 'source', at: s.application.created_at, removed_at: null, submission_id: null}); }]) {
    assert.throws(load(change), e => e.code === 'invalid_seed');
  }
});
