'use strict';
// Check archived records and final diagnostics; this is not a model qualification test.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..','demo/scoped-manuscript-revision/evidence');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
for (const group of ['harbor','harbor-frozen']) {
  const base=path.join(root,group), manifest=JSON.parse(fs.readFileSync(path.join(base,'manifest.json')));
  assert.equal(manifest.model_rollouts,0); assert.equal(manifest.complete_cross_tool_audit,false);
  for (const row of manifest.records) assert.equal(hash(fs.readFileSync(path.join(base,row.path))),row.sha256,row.path);
  for (const name of ['oracle','nop','paired']) {
    for (const step of ['s1','s2','s3']) {
      const dir=path.join(base,name,step);
      const state=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir,'pale-state.json.gz'))));
      assert.equal(state.task_id,'scoped-manuscript-revision'); assert.equal(state.session.id,step);
      const outcome=JSON.parse(fs.readFileSync(path.join(dir,'outcome.json')));
      if(step!=='s3') assert.equal(outcome.status,'awaiting-final-request');
      else {
        assert.equal(outcome.total,name==='nop'?0:100); assert.equal(outcome.audit_status,'incomplete');
        assert.equal(outcome.full_pass,false); assert.ok(!fs.existsSync(path.join(dir,'reward.json')));
      }
    }
    const result=JSON.parse(fs.readFileSync(path.join(base,name,'trial/result.json')));
    assert.equal(result.reward_valid,false);
    assert.match(JSON.stringify(result),/RewardFileNotFoundError/);
  }
  console.log(`${group}: ${manifest.records.length} artifact hashes and 3 no-reward diagnostics verified`);
}
for(const name of ['oracle','nop','paired']) {
  const a=JSON.parse(fs.readFileSync(path.join(root,'harbor',name,'s3/outcome.json')));
  const b=JSON.parse(fs.readFileSync(path.join(root,'harbor-frozen',name,'s3/outcome.json')));
  assert.deepEqual(a.scores,b.scores,name+' changed final content scores');
}
console.log('Frozen and earlier E1–E5 outcomes agree; neither run establishes full audit coverage.');
