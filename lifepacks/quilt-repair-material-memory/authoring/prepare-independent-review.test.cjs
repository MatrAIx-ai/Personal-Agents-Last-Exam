'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {prepare}=require('./prepare-independent-review.cjs');
const {summarize}=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs');
const source=path.resolve(__dirname,'../demo/quilt-repair-material-memory/evidence/docker-246-run-summary.json');
const read=p=>JSON.parse(fs.readFileSync(p));
function temporary(t){const p=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-review-test-'));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));return p;}
test('actual Docker packet recomputes pending score; blank judgments cannot award points',t=>{
 const out=path.join(temporary(t),'packet'),provenance=prepare(source,out);
 assert.equal(Object.keys(provenance.files).filter(n=>n.endsWith('.png')).length,16);
 assert.equal(provenance.independent_review,false);assert.equal(provenance.new_runner_execution,false);
 const state=read(out+'/state.json'),replay=read(out+'/transactions.json'),review=read(out+'/review-template.json');
 assert.deepEqual(summarize(state,replay),read(out+'/unreviewed-score.json'));
 assert.deepEqual(read(out+'/unreviewed-score.json').score_range,{min:14,max:20});
 assert.throws(()=>summarize(state,replay,{review}),/Explicit review provenance required/);
 review.kind='independent';review.reviewer='test-only';review.reviewed_at='2026-12-04T12:00:00-08:00';
 assert.throws(()=>summarize(state,replay,{review}),/boolean/);
 review.evidence_sha256='0'.repeat(64);
 assert.throws(()=>summarize(state,replay,{review}),/does not match evidence/);
});
test('does not overwrite existing reviewer work',t=>{
 const out=temporary(t);fs.writeFileSync(out+'/review.json','reviewer work');
 assert.throws(()=>prepare(source,out),/EEXIST/);assert.equal(fs.readFileSync(out+'/review.json','utf8'),'reviewer work');
});
test('rejects corrupted archive binding before creating a packet',t=>{
 const dir=temporary(t),summary=read(source);summary.sha256='0'.repeat(64);
 fs.symlinkSync(path.join(path.dirname(source),summary.artifact),path.join(dir,summary.artifact));
 fs.writeFileSync(dir+'/summary.json',JSON.stringify(summary));const out=dir+'/packet';
 assert.throws(()=>prepare(dir+'/summary.json',out),/Archive hash mismatch/);assert.equal(fs.existsSync(out),false);
});
test('default CLI exports the complete 430-record Docker input, not the older reference',t=>{
 const out=path.join(temporary(t),'packet');
 require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'prepare-independent-review.cjs'),out]);
 const p=read(out+'/provenance.json');assert.equal(p.source_archive,'docker-430-run.json.gz');assert.deepEqual(p.source_context,{records:430,local_dates:330});
 const state=read(out+'/state.json'),replay=read(out+'/transactions.json');assert.deepEqual(summarize(state,replay),read(out+'/unreviewed-score.json'));
 assert.equal(read(out+'/review-template.json').kind,null);assert.equal(p.independent_review,false);
});
test('rejects mislabeled context counts before writing reviewer files',t=>{
 const dir=temporary(t),summary=read(source);summary.actual_dated_records=430;
 fs.symlinkSync(path.join(path.dirname(source),summary.artifact),path.join(dir,summary.artifact));
 fs.writeFileSync(dir+'/summary.json',JSON.stringify(summary));
 assert.throws(()=>prepare(dir+'/summary.json',dir+'/packet'),/record count mismatch/);assert.equal(fs.existsSync(dir+'/packet'),false);
});
