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
// The capture predated a second privacy pass on one reference screenshot.
if (browser.package_sha256 !== digest) {
  const proof = require('./capture-provenance.json');
  assert.equal(browser.package_sha256, proof.captured_package_sha256);
  assert.equal(digest, proof.published_package_sha256);
  const hash = () => require('node:crypto').createHash('sha256');
  const outsideLayout = hash();
  function visit(dir) {
    const entries = fs.readdirSync(dir, {withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name));
    for (const entry of entries) {
      const file = path.join(dir,entry.name);
      const relative = path.relative(app,file).split(path.sep).join('/');
      if (relative === 'evidence/layout') continue;
      if (entry.isDirectory()) visit(file);
      else outsideLayout.update(relative).update('\0').update(fs.readFileSync(file));
    }
  }
  visit(app);
  assert.equal(outsideLayout.digest('hex'),proof.unchanged_outside_layout_sha256);
  for (const item of proof.layout_changes) {
    assert.ok(item.path.startsWith('evidence/layout/') && !item.path.includes('..'));
    assert.equal(hash().update(fs.readFileSync(path.join(app,item.path))).digest('hex'),item.after);
  }
  console.log('Browser capture preceded reference masking. Verified both recorded digests and all non-layout inputs.');
}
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
