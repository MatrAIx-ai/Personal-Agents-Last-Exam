'use strict';
// Exact paired-state comparison; no semantic rubric or model performance claim.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {apps,task,root}=require('./build-workspace.cjs'),{transform,changes}=require('./counterfactual.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),evidence=path.join(root,'demo/quilt-repair-material-memory/evidence');
let compared=0;
for(const id of Object.keys(apps)){
 const original=read(path.join(task,'environment/workspace',id,'seed.json')),before=structuredClone(original),variant=transform(id,original);
 assert.deepEqual(original,before,'Transform must not mutate baseline');
 if(changes[id])assert.notDeepEqual(variant,original);else assert.deepEqual(variant,original);
}
for(const mode of ['reference','refresh-return']){
 const baseline=read(path.join(evidence,'pilot-'+mode+'.json')),variant=read(path.join(evidence,'counterfactual-'+mode+'.json'));
 assert.equal(variant.variant,'counterfactual');assert.equal(variant.reset_restores_every_app,true);
 assert.deepEqual(variant.result,baseline.result,'Physical result must not change with preference text');
 assert.equal(variant.sessions.length,4);assert.equal(baseline.sessions.length,4);
 for(let i=0;i<4;i++){
  assert.equal(variant.sessions[i].at,baseline.sessions[i].at);assert.equal(variant.sessions[i].session,baseline.sessions[i].session);
  for(const id of Object.keys(apps)){
   assert.deepEqual(variant.sessions[i].app_states[id],transform(id,baseline.sessions[i].app_states[id]),mode+' '+i+' '+id);
   compared++;
  }
 }
}
const report={passed:true,comparison:'Exact full App state equality after the two declared text substitutions, without removing IDs, clocks, receipts or any business fields.',app_session_pairs_compared:compared,changed_fields:Object.entries(changes).map(([app,c])=>({app,record:c.id,field:c.field})),controls:['reference (fixed support actions)','refresh-return (fixed replacement/return actions)'],interpretation:'The approved preference criterion should favor support in baseline and replacement with returned originals in the counterfactual. These are fixed-action controls, not adaptive agent runs or scored references.',limitations:'No automatic semantic grading, model behavior or difficulty result; author-side pilot only.'};
fs.writeFileSync(path.join(evidence,'counterfactual-comparison.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
