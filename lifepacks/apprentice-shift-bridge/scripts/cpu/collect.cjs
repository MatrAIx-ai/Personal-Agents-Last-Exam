'use strict';
// Run after check-retained. The adapter creates one directory per variant in
// variants.json order, then one for nop. Check actual state identity as well.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {variants}=require('../../tasks/apprentice-shift-bridge/solution/variants.json');
const {grade}=require('../../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
const [build,root,out]=process.argv.slice(2);
const folders=fs.readdirSync(root).filter(p=>p.startsWith('lifepack-local-')).map(p=>path.join(root,p))
 .sort((a,b)=>fs.statSync(a).birthtimeMs-fs.statSync(b).birthtimeMs);
const cases=[...variants,{id:'nop',expect:{score:0,pass:false,forbidden:[]}}];
assert.equal(folders.length,cases.length,'Wait for all cases to finish');
fs.mkdirSync(out);
const summaries=[];
for(const [i,{id,expect}] of cases.entries()){
 if(i)assert(fs.statSync(folders[i-1]).birthtimeMs<fs.statSync(folders[i]).birthtimeMs);
 const logs=path.join(folders[i],'logs/verifier');
 const read=name=>JSON.parse(fs.readFileSync(path.join(logs,name+'.json')));
 const result=read('outcome');
 assert(result.complete);
 if(id==='nop'){
  assert.deepEqual(read('judge-execution'),{status:'not_needed'});
  assert.deepEqual(grade(read('state')),result);
 }else{
  const variant=({'reference':'adapter-050-control','unconfirmed-lab':'unconfirmed-lab-reviewed'})[id]||id;
  const bytes=execFileSync(process.execPath,[path.join(__dirname,'verify.cjs'),'check-'+id,variant,logs,build],{maxBuffer:4*1024*1024});
  fs.writeFileSync(path.join(out,id+'.json'),bytes,{flag:'wx'});
 }
 const actual={score:result.score,pass:result.pass,forbidden:Object.keys(result.forbidden).filter(k=>result.forbidden[k].triggered)};
 assert.deepEqual(read('reward'),{rubric_score:actual.score/20,full_pass:Number(actual.pass),grading_complete:1});
 summaries.push({id,expected:expect,actual,matches:JSON.stringify(actual)===JSON.stringify(expect),digest:result.semantic_evidence_sha256});
}
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summaries,null,2)+'\n');
console.log(summaries.filter(r=>r.matches).length,'of',cases.length,'matched');
if(summaries.some(r=>!r.matches))process.exitCode=1;
