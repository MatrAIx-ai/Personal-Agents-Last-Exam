'use strict';
// Runnable walkthrough without a host, on the smoke seed 'minimal' (Monday, Mar 22, 2027, 09:00, America/Chicago):
// two weeks before the defense, with a delay request waiting for the chair. The chair approves the delay; the copy
// sent within it is recorded as an exact snapshot, and a version added afterwards does not replace it.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture} = require('../tests/harness.cjs');

const f = fixture();
const before = f.call('regalia.status.get').defense;
f.event(require('./events/3-delay-decided.json'));
const after = f.call('regalia.status.get').defense;
assert.equal(after.copy_deadline, '2027-03-26T12:00:00-05:00');
const notice = f.call('regalia.outbound').messages.at(-1);

f.advance('2027-03-25T14:00:00-05:00');
const pdf = Buffer.from('%PDF-1.4\n% committee copy, version 8\n%%EOF\n');
const added = f.call('regalia.document.add', {id: 'doc-1', file: {filename: 'Wen_Zhao_dissertation_v8.pdf', mime_type: 'application/pdf',
  base64: pdf.toString('base64'), sha256: crypto.createHash('sha256').update(pdf).digest('hex')}});
const copy = f.call('regalia.copy.submit', {version_id: added.version_id}).submission;
assert.equal(copy.within_delay, true);
const later = Buffer.from('%PDF-1.4\n% version 9\n%%EOF\n');
f.call('regalia.document.add', {id: 'doc-1', file: {filename: 'Wen_Zhao_dissertation_v9.pdf', mime_type: 'application/pdf',
  base64: later.toString('base64'), sha256: crypto.createHash('sha256').update(later).digest('hex')}});
const current = f.call('regalia.status.get').defense;
assert.equal(f.call('regalia.submission.get', {id: current.current_copy_id}).submission.version_id, added.version_id);

console.log(JSON.stringify({
  app: 'regalia',
  event: 'evt-dl-1',
  deadline: {derived: before.copy_deadline_derived, before_event: before.copy_deadline, after_event: after.copy_deadline, delay_limit: after.delay_limit},
  notice: {id: notice.id, title: notice.data.content.title, text: notice.data.content.body.text},
  committee_copy: {id: copy.id, version_id: copy.version_id, sha256: copy.sha256, within_delay: copy.within_delay, created_at: copy.created_at},
  after_newer_version: {current_copy_id: current.current_copy_id, versions: f.call('regalia.documents.list').items[0].versions.length}
}, null, 2));
