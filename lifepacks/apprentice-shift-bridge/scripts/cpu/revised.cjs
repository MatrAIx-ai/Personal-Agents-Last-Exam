'use strict';
// Cross-check the revised scripted controls. No model calls or trial launches.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const folder=path.resolve(__dirname,'../../demo/apprentice-shift-bridge/evidence');
const read=name=>JSON.parse(fs.readFileSync(path.join(folder,name)));
const invoke=(script,...args)=>execFileSync(process.execPath,[path.join(__dirname,script),...args],{stdio:'inherit'});
function compare(installation,silent,local,reference){
 const harbor=reference.harbor;
 assert(harbor);
 assert.equal(new Set([installation.install.trial,silent.trial,harbor.trial]).size,3);
 assert.equal(silent.task_checksum,installation.install.checksum);
 assert.equal(harbor.task_checksum,installation.install.checksum);
 assert.equal(reference.variant,'adapter-050-control');
 assert.equal(reference.run,'revised-reference-harbor');
 assert.deepEqual(reference.reward,{rubric_score:1,full_pass:1,grading_complete:1});
 require('./control-items.cjs').checkItems('reference',reference.outcome);
 const row=id=>local.summary.find(x=>x.id===id);
 assert.equal(row('nop').digest,silent.rows.at(-1).evidence_sha256);
 assert.equal(row('reference').digest,reference.execution.evidence_sha256);
 assert.deepEqual(harbor.steps.map(r=>r.id),['s1','s2','s3','s4']);
 assert.deepEqual(harbor.steps.map(r=>r.at),silent.rows.map(r=>r.at));
 assert.deepEqual(harbor.steps.map(r=>r.reward),[0,11,12,20].map((points,i)=>({
  rubric_score:points/20,full_pass:Number(i===3),grading_complete:Number(i===3)
 })));
 assert.deepEqual(harbor.steps,read('cpu-reference-harbor.json').harbor.steps);
}
module.exports={compare};
if(require.main===module){
 const name='cpu-revised-harbor.json';
 invoke('preflight.cjs','--match',path.join(folder,name));
 invoke('../check-silent-control.cjs','--revised');
 invoke('batch.cjs','--revised');
 compare(read('cpu-preflight.json'),read('cpu-revised-silent.json'),read('cpu-revised-controls.json'),read(name));
 console.log('One Harbor checksum, distinct installation and control trials, matching local and Harbor evidence.');
}
