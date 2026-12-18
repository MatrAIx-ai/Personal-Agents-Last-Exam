'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),os=require('node:os'),{spawnSync}=require('node:child_process');
const [built,snapshot]=process.argv.slice(2);assert.ok(built&&snapshot,'Usage: check-verifier-source-guard.cjs BUILT FINAL_SNAPSHOT');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-verifier-source-guard-'));
try{
 const fake=path.join(temp,'unmatched-source'),output=path.join(temp,'output');fs.mkdirSync(path.join(fake,'runtime'),{recursive:true});fs.writeFileSync(path.join(fake,'runtime','unexpected.cjs'),'module.exports={};\n');fs.mkdirSync(output);
 for(const name of ['reward.json','outcome.json','transaction-audit.json','transaction-transitions.json','semantic-review-material.json','score-summary.json'])fs.writeFileSync(path.join(output,name),'OLD RESULT');
 const run=spawnSync(process.execPath,[path.resolve(built,'tests/runner-outcomes.cjs'),path.resolve(snapshot),output],{env:{...process.env,PALE_ROOT:fake},encoding:'utf8'});
 assert.notEqual(run.status,0);assert.match(run.stderr,/Runtime source differs from assembled lock/);
 assert.deepEqual(fs.readdirSync(output),[],'Failed source verification must not leave stale grading artifacts');
 console.log('PASS: unmatched runtime source rejects final verification and removes all six stale result files.');
}finally{fs.rmSync(temp,{recursive:true,force:true});}
