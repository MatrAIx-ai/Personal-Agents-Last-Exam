'use strict';
// Runnable walkthrough without a host: the third letter arrives after the first delivery.
// It shows that the earlier delivery is unchanged and that a new delivery can now be complete.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');

const f = fixture();
const before = f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery;
f.event(require('./events/2-writer-uploaded.json'));
const request = f.call('vouchfile.requests.list', {status: 'uploaded'}).items.find(r => r.id === 'req-3');
const after = f.call('vouchfile.delivery.get', {id: 'd-1'}).delivery;
assert.equal(request.status, 'uploaded');
assert.deepEqual(after, before);

const packet = {program_id: 'prog-kestrel', document_version_ids: ['doc-1.v2', 'doc-2.v1'], letter_ids: f.call('vouchfile.letters.list').items.map(l => l.id)};
const preview = f.call('vouchfile.delivery.preview', packet);
const sent = f.call('vouchfile.delivery.send', packet);
console.log(JSON.stringify({
  app: 'vouchfile',
  event: 'evt-req3-upload',
  request: {id: request.id, status: request.status, letter_id: request.letter_id},
  first_delivery: {id: after.id, letters: after.letters.map(l => l.letter_id), unchanged: true},
  preview: {complete: preview.complete, gaps: preview.gaps, blocked_by: preview.blocked_by},
  new_delivery: {...sent, letters: f.call('vouchfile.delivery.get', {id: sent.id}).delivery.letters.map(l => l.letter_id)},
  notices: f.call('vouchfile.outbound').messages.map(m => ({id: m.id, title: m.data.content.title}))
}, null, 2));
