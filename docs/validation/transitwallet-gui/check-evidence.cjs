'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '../../..');
const id = path.basename(__dirname).replace(/-gui$/, '');
const app = path.join(root, 'apps', id);
const data = path.join(root, 'datasets', id, '2025-2026');
const corpus = require(path.join(data, 'data.json'));
const digest = require(path.join(root, 'runtime/verify.cjs')).digestTree(app);
const browser = require('./screenshots/browser-checks.json');
assert.equal(digest, corpus.app_package_sha256);
assert.equal(digest, browser.package_sha256);
assert.equal(browser.passed, true);
for (const shot of browser.screenshots) assert.ok(fs.statSync(path.join(__dirname, 'screenshots', shot.file)).size);
for (const report of ['app-public', 'app-base', 'app-workflow', 'mcp', 'base-mcp', 'standalone-mcp']) {
  const result = require(path.join(data, report + '-readback.json'));
  assert.equal(result.passed, true, report);
  assert.equal(result.package_sha256, digest, report);
}
const layout = path.join(app, 'evidence/layout');
const referencePages = require(path.join(layout,'reference.json'));
const appPages = require(path.join(layout,'candidate.json'));
const required = id==='transitwallet' ? ['planner'] : ['choice','coverage','estimate','home'];
assert.deepEqual(Object.keys(referencePages).sort(),required);
assert.deepEqual(Object.keys(appPages).sort(),required);
const extra = id==='transitwallet' ? require(path.join(layout,'additional.json')) : {};
if (id==='transitwallet') {
  assert.deepEqual(Object.keys(extra).sort(),Object.keys(require(path.join(layout,'exclusions.json'))).sort());
  assert.equal(Object.keys(extra).length,7);
}
for (const view of [...Object.values(appPages),...Object.values(extra),...Object.values(referencePages)]) {
  assert.ok(!view.measurement_error && view.viewport === 1280);
  assert.ok(fs.statSync(path.join(layout, view.shot)).size);
}
const {seeds} = corpus;
const defaults = require(path.join(app, 'fixtures/nia.json'));
const start = Date.parse(require(path.join(app,'fixtures/clock.json')).initial_time);
const nia = seeds.find(s=>s.account_id === defaults.account_id).data;
assert.deepEqual({...defaults, services: defaults.services.slice(0, nia.services.length)}, nia);
const extras = defaults.services.slice(nia.services.length);
assert.equal(extras.length, 12);
assert.ok(extras.every(s=>Date.parse(s.reserve_from)<=start && start<Date.parse(s.reserve_before)));
let alternatives=0;
for (const {data:d} of seeds) {
  for (const route of d.services.filter(s=>s.id.endsWith('-alternative'))) {
    const sibling = suffix => d.services.find(s=>s.id===route.id.replace(/alternative$/,suffix));
    assert.deepEqual(route.stops,sibling('out').stops);
    if(sibling('return')) assert.equal(route.destination,sibling('return').origin);
    alternatives++;
  }
}
assert.equal(alternatives,9);
const jo=seeds.find(s=>s.account_id==='wallet-jo').data;
const request=jo.records.find(r=>r.body.includes('November 9') && r.body.includes('County Center'));
assert.ok(request && request.created_at.startsWith('2026-11-05'));
console.log({id,digest,alternatives,departures:extras.length,shots:browser.screenshots.length});
