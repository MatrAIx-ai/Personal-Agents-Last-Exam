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
for (const view of Object.values(require(path.join(layout, 'candidate.json')))) {
  assert.ok(!view.measurement_error && view.viewport === 1280);
  assert.ok(fs.statSync(path.join(layout, view.shot)).size);
}
const plan = require(path.join(data,'support-plan.json'));
const counts={};
for(const seed of corpus.seeds) {
  const d=seed.data;
  for(const [key,list] of Object.entries(d)) if(Array.isArray(list)) counts[key]=(counts[key]||0)+list.length;
  for(const r of d.records) {
    assert.equal(r.record_type,seed.source_catalog[r.id].type);
    if(r.case_id) assert.ok(d.cases.some(c=>c.id===r.case_id));
  }
  for(const c of d.cases) {
    const decision = d.records.filter(r=>r.case_id===c.id && ['eligibility_decision','remedy_offer'].includes(r.record_type));
    assert.equal(decision.length,1,c.id);
  }
  for(const contact of plan[d.account_id.slice('warranty-'.length)]) {
    const question=d.records.find(r=>r.id===contact.id+'-question');
    assert.equal(question.record_type,'support_contact');
    assert.equal(question.case_id??null,contact.case_id);
    if (!contact.purchase_record_id) continue;
    const receipt=d.records.find(r=>r.id===contact.purchase_record_id);
    const paid=new Date(receipt.created_at);
    const date=month=>paid.toLocaleDateString('en-US',{month,day:'numeric',year:'numeric',timeZone:'UTC'});
    assert.ok(receipt.body.includes(date('short')),receipt.id);
    if(!contact.id.endsWith('-work-registration') || /January/.test(question.body)) {
      assert.ok(question.body.includes(date('long').split(',')[0]),question.id);
    }
    assert.ok(paid.getTime()<Date.parse(question.created_at));
  }
}
const table = fs.readFileSync(path.join(app,'evidence/data/record-kinds.md'),'utf8');
for (const [name,total] of Object.entries(counts)) assert.ok(table.includes('| '+name+' | '+total+' |'));
console.log({id,digest,counts,shots:browser.screenshots.length});
