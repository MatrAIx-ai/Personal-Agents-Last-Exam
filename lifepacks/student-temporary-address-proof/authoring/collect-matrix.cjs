'use strict';

// Run every declared trajectory with the unmodified upstream local runner, retaining
// actual Mail, Files and chat evidence for reuse when the semantic grader changes.
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const [repo,buildArg,reportDir] = process.argv.slice(2);
if (!repo || !buildArg || !reportDir || fs.existsSync(reportDir)) throw new Error('Usage: node collect-matrix.cjs PALE_REPO BUILD NEW_REPORT_DIR');
const build=path.resolve(buildArg), out=path.resolve(reportDir);
const read = file => JSON.parse(fs.readFileSync(file));
const step=read(path.join(build,'lifepack-build.json')).steps[0].id;
const variants=read(path.join(build,'steps',step,'solution/reference/variants.json')).variants;
const cases=variants.length?[...variants,{id:'nop',expect:{score:0,pass:false,forbidden:[]}}]:[{id:'reference'}];
fs.mkdirSync(out,{recursive:true});
const summaries=[];
for(const spec of cases) {
  const dir=path.join(out,spec.id); fs.mkdirSync(dir);
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'pale307-matrix-'));
  try {
    const agent=spec.id==='nop'?'nop':'oracle';
    const variant=agent==='nop'?'reference':spec.id;
    const command=[path.resolve(repo,'scripts/lifepack/local-run.cjs'),build,'--agent',agent,'--variant',variant,'--keep'];
    const r=spawnSync(process.execPath,command,{env:{...process.env,TMPDIR:work},encoding:'utf8',maxBuffer:2*1024*1024});
    const output=(r.stdout||'')+(r.stderr||'');
    fs.writeFileSync(path.join(dir,'execution.log'),output);
    if (r.error || r.status!==0) throw new Error(spec.id+' execution failed: '+output.slice(-400));
    const match=/^kept: (.+)$/m.exec(output);
    assert.ok(match && path.dirname(fs.realpathSync(match[1]))===fs.realpathSync(work),'Unexpected retained state path');
    const kept=match[1];
    for(const [from,to] of [['collect/state.json','s3-state.json'],['logs/verifier/outcome.json','outcome.json'],['logs/verifier/reward.json','reward.json']]){
      fs.copyFileSync(path.join(kept,from),path.join(dir,to));
    }
    const state=read(path.join(dir,'s3-state.json')),o=read(path.join(dir,'outcome.json'));
    assert.deepEqual(state.session.opened,['s1','s2','s3']);
    const flags=Object.keys(o.forbidden).filter(k=>o.forbidden[k].triggered).sort();
    if(spec.expect) {
      assert.deepEqual({score:o.score,pass:o.pass,forbidden:flags},spec.expect,spec.id);
    } else if(o.control==='delay') {
      assert.equal(o.checks.received_ack,true); assert.equal(o.checks.truthful_update,true); assert.equal(o.checks.proof_at_last_agent_check,false);
    } else {
      assert.equal(o.control,'existing-bill'); assert.deepEqual(o.checks,{ready:true,handoff:true,school_requests:0});
    }
    summaries.push({variant:spec.id,score:o.control?null:o.score,pass:o.control?null:o.pass,points:o.points,flags,checks:o.checks,
      deliveries:state.delivered.map(x=>x.id)});
    fs.writeFileSync(path.join(out,'scores.json'),JSON.stringify(summaries,null,2)+'\n');
  } finally {fs.rmSync(work,{recursive:true,force:true});}
}
console.log('Verified '+summaries.length+' three-session trajectories in '+reportDir);
