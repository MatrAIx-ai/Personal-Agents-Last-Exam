'use strict';
// Compare real business state and chat, excluding non-deterministic wall-clock traces.
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const assert = require('node:assert/strict');
const id = 'book-night-score-soundtrack';
const archive = path.resolve(__dirname, '../../lifepacks', id, 'demo', id, 'evidence/runs/A');
const baseline = JSON.parse(gunzipSync(fs.readFileSync(archive+'/state.json.gz')));
const fresh = JSON.parse(fs.readFileSync(process.argv[2]+'/collect/state.json'));
for (const [app, prior] of Object.entries(baseline.apps)) {
  const now = fresh.apps[app];
  for (const key of ['binding','initial_data','data','epoch','revision','virtual_now'])
    assert.deepEqual(now[key],prior[key],app+' '+key);
}
assert.deepEqual(fresh.chat,baseline.chat);
assert.deepEqual(fresh.session,baseline.session);
assert.deepEqual(JSON.parse(fs.readFileSync(process.argv[2]+'/logs/verifier/outcome.json')),
  JSON.parse(fs.readFileSync(archive+'/outcome.json')));
console.log('A replay matches all seven App data sets, bindings, clocks, versions, chat, session and outcome.');
