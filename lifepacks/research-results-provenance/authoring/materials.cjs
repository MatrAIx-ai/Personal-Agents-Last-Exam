'use strict';
// The compiler and the verifier use the same bytes as the Files service.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const task = path.join(__dirname,'../tasks/research-results-provenance');
const {reconstruct} = require(path.join(task,'tests/reconstruct.cjs'));
const preferences = require(path.join(task,'tests/preferences.json'));
const events = require(path.join(task,'tests/event-fingerprints.json'));
const read = p => fs.readFileSync(path.join(task,p),'utf8');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

function makeHistory() {
  const history = JSON.parse(read('context/user/history.json'));
  assert.deepEqual(history.messages.map(m=>m.id), preferences.history);
  return history;
}

// Both controls change the issued register alone. The latest monthly slide,
// raw counts, service metadata, June records and user requests remain fixed.
function issued(text, variant) {
  assert.equal(digest(text), preferences.meeting.strict, 'Unexpected base weekly register');
  const signature = '2026-05-25,R13,weekly,B\n';
  assert.equal(text.split(signature).length, 2);
  const line = {strict:signature, inclusive:signature.replace(',B\n',',A\n'), missing:''};
  assert.ok(Object.hasOwn(line,variant));
  const result = text.replace(signature, line[variant]);
  assert.equal(digest(result), preferences.meeting[variant]);
  return result;
}

function getFiles(variant = 'strict') {
  const root = 'environment/workspace/files/';
  const seed = JSON.parse(read(root+'seed.json'));
  const files = {};
  for (const row of seed.files.filter(f => f.kind==='file')) {
    files[row.id] = row.versions.map(v=>read(root+'assets/'+v.asset_id+'.txt'));
  }
  files.meeting[1] = issued(files.meeting[1],variant);
  for (const {id,at} of events) {
    const event = JSON.parse(read('context/events/release-'+id+'.json'));
    assert.equal(event.at,at);
    assert.equal(event.payload.id,id);
    assert.ok(!Object.hasOwn(files,id));
    files[id] = [read('context/events/assets/'+event.payload.name)];
  }
  return files;
}

function setRegister(seed,variant) {
  const asset = seed.bundle.catalog.assets.find(a=>a.asset_id==='meeting-v2');
  const bytes = Buffer.from(seed.bundle.blobs[asset.asset_id],'base64');
  const value = Buffer.from(issued(bytes.toString('utf8'),variant),'utf8');
  asset.integrity = {bytes:value.length,sha256:digest(value)};
  seed.bundle.blobs[asset.asset_id] = value.toString('base64');
}

function getKey(variant = 'strict') {
  const key = reconstruct(getFiles(variant));
  assert.equal(key.variant,variant);
  return key;
}
module.exports = {makeHistory,getFiles,getKey,setRegister};
