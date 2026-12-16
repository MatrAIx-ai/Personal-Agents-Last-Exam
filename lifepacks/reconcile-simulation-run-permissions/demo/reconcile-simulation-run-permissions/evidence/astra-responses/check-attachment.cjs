// Usage: node check-attachment.cjs /path/to/pinned/runtime < model-files.json
// Exercise only Core ingestion on two fresh in-memory bundles per upload.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {create} = require(path.resolve(process.argv[2], 'core/attachment-context.cjs'));
const {createHash} = require('node:crypto');
function add(file) {
  const bundle = {catalog:{assets:[]}, dataset:{sources:[], expected_counts:{}}, blobs:{}};
  const state = {app_id:'files', run_id:'check', data:{account_id:'test'}, resources:{bundle}};
  return create(state, {}).add({object_type:'file', object_id:'test-file', files:[file]});
}
for (const [arm, file] of Object.entries(JSON.parse(fs.readFileSync(0, 'utf8')))) {
  const sha256 = createHash('sha256').update(Buffer.from(file.base64, 'base64')).digest('hex');
  assert.equal(file.sha256, '0'.repeat(64));
  assert.throws(() => add(file), {code:'invalid_attachment', message:'Attachment hash or format mismatch'});
  assert.equal(add({...file,sha256}).length, 1);
  console.log(arm, 'recorded hash rejected, digest-only correction accepted by Core', sha256);
}
