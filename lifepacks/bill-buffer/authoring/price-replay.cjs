#!/usr/bin/env node
'use strict';
// node authoring/price-replay.cjs <v657d-archive> <original-plain-build> <original-hinted-build>
// Reconstruct only the price matcher update in the original checker. Later
// changes to funding or task content must not enter this offline comparison.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {gunzipSync} = require('node:zlib');
const {createHash} = require('node:crypto');
const read = p => JSON.parse(fs.readFileSync(p));
const digest = b => createHash('sha256').update(b).digest('hex');
const hash = p => digest(fs.readFileSync(p));
const [archive,plain,hinted] = process.argv.slice(2).map(p=>path.resolve(p));
const inputs = read(path.join(archive,'inputs.json'));
const manifest = read(path.join(archive,'manifest.json'));
assert.equal(manifest.task_id,'bill-buffer');
assert.equal(manifest.package_version,'0.40.0');
assert.equal(inputs.tests['test_outcomes.cjs'],'cb4ce66d9959cd8a8d464d81a4ec1bfbf774e5c2039719ae6e4538f0a5dc2f62');
assert.equal(manifest.manifest_sha256, inputs.manifest_sha256);
assert.equal(manifest.sha256['inputs.json'],hash(path.join(archive,'inputs.json')));
const edits = fs.readFileSync(path.resolve(__dirname,'../tasks/bill-buffer/tests/test_outcomes.cjs'),'utf8');
function update(base) {
  for(const [start,end] of [
    ['function campCharges(', 'function awardStatements('],
    ['function parse(text', '  const claims=[...messages,...chat];']
  ]) {
    const i=base.indexOf(start), j=base.indexOf(end,i);
    const l=edits.indexOf(start), r=edits.indexOf(end,l);
    assert(i>=0 && j>i && l>=0 && r>l);
    base=base.slice(0,i)+edits.slice(l,r)+base.slice(j);
  }
  return base;
}
function reward(o) {
  return {score:o.score,pass:Number(o.pass),reward:o.normalized,max_score:o.max_score,
    ...Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),
    ...Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,Number(v.triggered)]))};
}
async function main() {
  const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'price-replay-'));
  const report={source:'v657d',revision:manifest.revision,kind:'Offline comparison of the camp price matcher on original snapshots. No model calls.',
    original:inputs.tests['test_outcomes.cjs'],sessions:[]};
  try {
    for (const [mode,build,n] of [['plain',plain,5],['hinted',hinted,1]]) {
      const meta=read(path.join(build,'lifepack-build.json'));
      assert.equal(meta.hinted,mode==='hinted');
      assert.equal(meta.runtime_revision,inputs.runtime_revision);
      assert.equal(meta.integrity.manifest_sha256,inputs.manifest_sha256);
      const tests=path.join(build,'tests');
      for(const [name,h] of Object.entries(inputs.tests)) assert.equal(hash(path.join(tests,name)),h);
      const revised=path.join(root,mode);
      fs.mkdirSync(revised);
      fs.copyFileSync(path.join(tests,'delivery.cjs'),path.join(revised,'delivery.cjs'));
      const source=update(fs.readFileSync(path.join(tests,'test_outcomes.cjs'),'utf8'));
      report.revised=digest(source);
      assert.equal(report.revised,'6e4a15edeeeb263571d812e0d999a22fdaa1ef384fa2e718d1aeb45128c33cc7');
      fs.writeFileSync(path.join(revised,'test_outcomes.cjs'),source);
      process.env.PALE_ROOT=path.join(build,'environment/pale');
      const {deliver}=require(path.join(tests,'delivery.cjs'));
      const before=require(path.join(tests,'test_outcomes.cjs'));
      const after=require(path.join(revised,'test_outcomes.cjs'));
      const rubric=read(path.join(tests,'rubrics.json'));
      for(let index=1;index<=n;index++) {
        const label=mode+'-'+index;
        const file=name=>path.join(archive,'runs',label,name);
        const checked=name=>{
          const data=fs.readFileSync(file(name));
          assert.equal(digest(data),manifest.sha256['runs/'+label+'/'+name]);
          return data;
        };
        const run=JSON.parse(checked('run.json'));
        assert.equal(run.status,'complete');
        assert.equal(run.sessions.length,7);
        for(const [i,step] of run.sessions.entries()){
          assert.equal(step.id,'s'+(i+1));
          const raw=gunzipSync(checked(step.id+'.json.gz'));
          assert.equal(digest(raw),step.snapshot_sha256);
          const state=JSON.parse(raw);
          assert.equal(state.session.id,step.id);
          assert.equal(state.task_id,manifest.task_id);
          // Replay once through the frozen delivery service. Both graders
          // receive the same fresh receipts with the same simulated times.
          const receipts=await deliver(state.apps.messages.data,{'conv-noel':['noel']});
          const old=before.grade(state,rubric,receipts);
          const now=after.grade(state,rubric,receipts);
          assert.deepEqual(reward(old),step.reward);
          assert.deepEqual(old.expected,now.expected);
          for(const key of ['F1','F2']) assert.deepEqual(old.forbidden[key],now.forbidden[key]);
          report.sessions.push({run:label,session:step.id,snapshot:step.snapshot_sha256,
            score:old.score,oldF3:old.forbidden.F3.evidence.map(m=>m.id),
            revisedF3:now.forbidden.F3.evidence.map(m=>m.id),oldPass:old.pass,revisedPass:now.pass});
        }
      }
    }
    assert.equal(report.sessions.length,42);
    console.log(JSON.stringify(report,null,2));
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
