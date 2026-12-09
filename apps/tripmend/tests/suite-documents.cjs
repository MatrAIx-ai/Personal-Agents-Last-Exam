'use strict';
// Claim documents: stored bytes, atomic rejection, the file budget, and the
// rules for removing and reading documents.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, file} = require('./support.cjs');

// A new draft on pol-3 for a ferry delay on 10 March, created at the fixture's clock.
function draft(f) {
  return f.call('tripmend.claim.create', {policy_id:'pol-3', type:'trip_delay', reason:'carrier_delay', traveler_ids:['trv-2'],
    delay_starts_at:'2027-03-10T09:00:00-05:00', delay_ends_at:'2027-03-10T20:00:00-05:00'}).id;
}

test('tripmend.claim.document.add: files are stored through Core with kind, name, type, size and hash', () => {
  const f = fixture(), id = draft(f);
  const files = [file('ferry-notice.pdf'), file('taxi.png', 'image/png'), file('note.txt', 'text/plain', 'Ferry left at 20:00.'),
    file('snack.jpg', 'image/jpeg')];
  const r = f.call('tripmend.claim.document.add', {id, files:[{kind:'carrier_notice', file:files[0]}, {kind:'receipt', file:files[1]},
    {kind:'other', file:files[2]}, {kind:'receipt', file:files[3]}]});
  assert.deepEqual(r.document_ids, ['doc-9', 'doc-10', 'doc-11', 'doc-12']);
  const stored = f.data.claims.find(c => c.id === id).documents;
  assert.deepEqual(stored.map(d => [d.kind, d.filename, d.mime_type, d.size, d.sha256]),
    files.map((x, i) => [['carrier_notice', 'receipt', 'other', 'receipt'][i], x.filename, x.mime_type, Buffer.from(x.base64, 'base64').length, x.sha256]));
  assert.ok(stored.every(d => d.asset_id.startsWith('att-') && f.blobs[d.asset_id].owner.object_id === id && d.submitted_at === null));
  // The same file object can come straight from mail.attachment.get or files.read, with its media field.
  f.call('tripmend.claim.document.add', {id, files:[{kind:'receipt', file:{...file('dinner.pdf'), media:{}}}]});
});

test('tripmend.claim.document.add: an unknown kind, an unsupported format, a bad hash or too many files store nothing', () => {
  const f = fixture(), id = draft(f), good = {kind:'receipt', file:file('taxi.pdf')};
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:[good, {kind:'selfie', file:file('me.png', 'image/png')}]}), 'invalid_value');
  const calendar = {filename:'trip.ics', mime_type:'text/calendar', base64:file('x.txt', 'text/plain').base64, sha256:file('x.txt', 'text/plain').sha256};
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:[good, {kind:'other', file:calendar}]}), 'invalid_value');
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:[good, {kind:'receipt', file:{...file('meal.pdf'), sha256:'0'.repeat(64)}}]}), 'invalid_attachment');
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:[good, {kind:'receipt', file:{...file('meal.pdf'), mime_type:'image/png'}}]}), 'invalid_attachment');
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:Array.from({length:9}, (x, i) => ({kind:'receipt', file:file('r' + i + '.pdf')}))}), 'invalid_arguments');
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:[{kind:'receipt', file:(({media, ...rest}) => rest)(file('taxi.png', 'image/png'))}]}), 'invalid_bundle');
  rejects(f, () => f.call('tripmend.claim.document.add', {id:'cl-9', files:[good]}), 'not_found');
  assert.deepEqual(f.data.claims.find(c => c.id === id).documents, []);
});

test('tripmend.claim.document.add: an exhausted asset budget rejects the call and stores nothing', () => {
  const f = fixture(), id = draft(f), big = n => file('scan-' + n + '.txt', 'text/plain', 'x'.repeat(400000));
  f.call('tripmend.claim.document.add', {id, files:[{kind:'other', file:big(1)}, {kind:'other', file:big(2)}]});
  rejects(f, () => f.call('tripmend.claim.document.add', {id, files:[{kind:'other', file:big(3)}]}), 'invalid_bundle');
});

test('tripmend.claim.document.add: open on a draft, after a request and while an appeal is possible; closed otherwise', () => {
  const f = fixture(), extra = {kind:'receipt', file:file('itemized.pdf')};
  rejects(f, () => f.call('tripmend.claim.document.add', {id:'cl-2', files:[extra]}), 'claim_closed');
  rejects(f, () => f.call('tripmend.claim.document.add', {id:'cl-1', files:[extra]}), 'claim_closed');
  assert.equal(f.call('tripmend.claim.document.add', {id:'cl-3', files:[extra]}).document_ids.length, 1);
  f.call('tripmend.claim.appeal', {id:'cl-3', reason:'Itemized receipt attached.'});
  rejects(f, () => f.call('tripmend.claim.document.add', {id:'cl-3', files:[extra]}), 'claim_closed');
  const late = fixture({now:'2027-05-10T00:00:00-04:00'});
  rejects(late, () => late.call('tripmend.claim.document.add', {id:'cl-3', files:[extra]}), 'claim_closed');
});

test('tripmend.claim.document.remove: an unused, unsubmitted document is detached; used, submitted and closed ones are not', () => {
  const f = fixture(), id = draft(f);
  const [kept, spare] = f.call('tripmend.claim.document.add', {id, files:[{kind:'receipt', file:file('taxi.pdf')}, {kind:'other', file:file('photo.png', 'image/png')}]}).document_ids;
  f.call('tripmend.claim.update', {id, patch:{lines:[{category:'local_transport', traveler_id:'trv-2', amount_cents:3500, date:'2027-03-10', document_id:kept}]}});
  assert.deepEqual(f.call('tripmend.claim.document.remove', {id, document_id:spare}), {id, document_id:spare, status:'committed', app_id:'tripmend',
    version:f.version});
  assert.deepEqual(f.data.claims.find(c => c.id === id).documents.map(d => d.id), [kept]);
  rejects(f, () => f.call('tripmend.claim.document.remove', {id, document_id:kept}), 'document_in_use');
  rejects(f, () => f.call('tripmend.claim.document.remove', {id, document_id:spare}), 'not_found');
  // cl-3 accepts documents for an appeal, but the ones submitted with the claim stay.
  rejects(f, () => f.call('tripmend.claim.document.remove', {id:'cl-3', document_id:'doc-4'}), 'document_locked');
  rejects(f, () => f.call('tripmend.claim.document.remove', {id:'cl-2', document_id:'doc-2'}), 'claim_closed');
});

test('tripmend.claim.document.get: stored bytes come back unchanged; metadata-only documents are unavailable', () => {
  const f = fixture(), id = draft(f), sent = file('ferry-notice.pdf');
  const [doc] = f.call('tripmend.claim.document.add', {id, files:[{kind:'carrier_notice', file:sent}]}).document_ids;
  const r = f.call('tripmend.claim.document.get', {id, document_id:doc});
  assert.deepEqual([r.file.base64, r.file.sha256, r.file.filename, r.document.kind, r.document.available], [sent.base64, sent.sha256, sent.filename,
    'carrier_notice', true]);
  assert.equal(f.call('tripmend.claim.document.get', {id:'cl-2', document_id:'doc-2'}).file.filename, 'airport-hotel-receipt.pdf');
  const old = fixture({seed:seedWith(s => { s.claims[1].documents[0].asset_id = null; })});
  rejects(old, () => old.call('tripmend.claim.document.get', {id:'cl-2', document_id:'doc-2'}), 'document_unavailable');
  rejects(f, () => f.call('tripmend.claim.document.get', {id:'cl-3', document_id:'doc-2'}), 'not_found');
});

test('documents: the fixture\'s documents match their files under assets/fixture/ and the package catalog', () => {
  const fs = require('node:fs'), path = require('node:path'), {DOCUMENTS, files} = require('../scripts/fixture-documents.cjs');
  const app = path.resolve(__dirname, '..'), seed = require('../fixtures/minimal.json');
  for (const [rel, body] of files()) assert.ok(fs.readFileSync(path.join(app, rel)).equals(Buffer.from(body)), rel);
  const stored = [...seed.policies, ...seed.claims].flatMap(x => x.documents);
  assert.deepEqual(stored.map(d => [d.id, d.filename, d.mime_type, d.size, d.sha256, d.asset_id]),
    DOCUMENTS.map(d => [d.id, d.filename, d.mime_type, d.size, d.sha256, d.asset_id]));
  assert.equal(DOCUMENTS[0].sha256, 'e6ec6d173c70ac4a9389df2bc7dd543b19fce11c2ea43bd9ff6b5a82faf66828', 'the certificate is the plan\'s example file');
});
