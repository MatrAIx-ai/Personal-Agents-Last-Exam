'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {isDeepStrictEqual} = require('node:util');
const schema = 'pale.address-proof.handoff/v1';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// The chat wrapper samples a Files revision while holding its state lock. Use
// the trusted write receipts to corroborate the contents of that revision.
function inventoryAt(files, revision, bytesFor) {
  const rows = new Map(files.initial_data.files.map(item => [item.id,{
    id:item.id, name:item.name, kind:item.kind, parent_id:item.parent_id, trashed:item.trashed,
    version:item.versions.length,
  }]));
  let last = 0;
  let at = files.initial_virtual_now;
  for (const a of files.audit) {
    if (!a.state_changed || a.after.epoch !== files.epoch || a.after.revision === 0) continue;
    if (a.after.revision > revision) break;
    assert.equal(a.after.revision,++last,'Gap in Files revision history');
    at = a.virtual_time;
    if (a.tool === 'env.advance_time') continue;
    const receipt = files.receipts['request:' + a.input.request_id];
    assert.ok(receipt && receipt.result.status === 'committed' && isDeepStrictEqual(receipt.result.version,a.after),'Missing Files write receipt');
    const {name,args} = JSON.parse(receipt.fingerprint);
    assert.equal(name,a.tool);
    const id = receipt.result.id;
    if (name === 'files.mkdir' || (name === 'files.put' && !args.id)) {
      rows.set(id,{id,kind:name === 'files.mkdir' ? 'folder' : 'file',
        name:name === 'files.mkdir' ? args.name : args.file.filename,
        parent_id:args.parent_id ?? null,trashed:false,version:0});
    }
    const item = rows.get(id);
    assert.ok(item,'Unknown Files object in write receipt');
    if (name === 'files.put') {
      item.version += 1;
      const version = files.data.files.find(f => f.id === id)?.versions.find(v => v.number === item.version);
      assert.ok(version && version.at === a.virtual_time,'File version missing at committed write');
      const bytes = bytesFor(version.asset_id);
      assert.ok(bytes && args.file.sha256 === digest(bytes) &&
        Buffer.from(args.file.base64,'base64').equals(bytes),'Files receipt disagrees with stored bytes');
    }
    else if (name === 'files.move') Object.assign(item,args.patch);
    else if (name === 'files.trash') item.trashed = args.trashed;
    else assert.equal(name,'files.mkdir','Unsupported Files change');
  }
  assert.equal(last,revision,'Files revision missing');
  const folder = rows.get('folder-appointment');
  const available = folder && folder.kind === 'folder' && !folder.trashed && folder.parent_id === null;
  const members = [];
  if (available) {
    for (const row of rows.values()) {
      if (row.parent_id !== folder.id || row.trashed || row.kind !== 'file') continue;
      const actual = files.data.files.find(i => i.id === row.id);
      const version = actual?.versions.find(v => v.number === row.version);
      assert.ok(version,'Missing historical Files version');
      const bytes = bytesFor(version.asset_id);
      assert.ok(bytes,'Missing bytes for handoff-time file');
      members.push({id:row.id,name:row.name,version:version.number,asset_id:version.asset_id,sha256:digest(bytes)});
    }
  }
  return {at,folder:available ? {id:folder.id,name:folder.name} : null,files:members};
}
function readObservations(state, bytesFor, archive) {
  const messages = state.chat.messages.filter(m => m.role === 'assistant' && m.session === 's3');
  const rows = new Map();
  const marked = Object.hasOwn(state.chat,'handoff_observer');
  const witnessed = state.chat.messages.some(m => Object.hasOwn(m,'appointment_witness'));
  if (!marked && !witnessed && archive) return {mode:'archived-final-snapshot',rows};
  if (!marked && !witnessed && !messages.length) return {mode:'no-handoff',rows};
  try {
    assert.equal(state.chat.handoff_observer,schema,'Missing or unsupported handoff observer');
    assert.ok(!state.chat.messages.some(m => Object.hasOwn(m,'appointment_witness') &&
      (m.role !== 'assistant' || m.session !== 's3')), 'Witness on an unexpected message');
    const cache = new Map();
    let previousRevision = -1;
    const files = state.apps.files;
    for (const m of messages) {
      const w = m.appointment_witness;
      assert.ok(w && !rows.has(m.id),'Missing witness or duplicate chat ID');
      assert.equal(w.schema,schema);
      assert.equal(w.session,m.session);
      assert.equal(w.message_id,m.id);
      assert.equal(w.at,m.at);
      assert.equal(w.text_sha256,digest(m.text));
      assert.equal(w.files_virtual_now,m.at);
      assert.equal(w.files_epoch,files.epoch);
      assert.ok(Number.isSafeInteger(w.files_revision) && w.files_revision >= 0 &&
        w.files_revision >= previousRevision && w.files_revision <= files.revision,'Invalid Files revision');
      previousRevision = w.files_revision;
      if (!cache.has(w.files_revision)) cache.set(w.files_revision,inventoryAt(files,w.files_revision,bytesFor));
      const actual = cache.get(w.files_revision);
      assert.equal(actual.at,m.at,'Witness time disagrees with Files clock');
      assert.deepEqual(w.folder,actual.folder,'Witness folder disagrees with Files receipts');
      const byId = entries => [...entries].sort((a,b) => a.id.localeCompare(b.id));
      assert.deepEqual(byId(w.files),byId(actual.files),'Witness files disagree with Files receipts');
      rows.set(m.id,w);
    }
    return {mode:messages.length ? 'witnessed' : 'no-handoff',rows};
  } catch (err) {
    return {mode:'missing-or-invalid',reason:err.message.split('\n')[0],rows:new Map()};
  }
}
module.exports = {readObservations};
