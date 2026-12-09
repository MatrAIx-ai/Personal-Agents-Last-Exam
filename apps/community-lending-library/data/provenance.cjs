'use strict';
const fixture=require('../fixtures/minimal.json'),history=require('./evaluation-v1.json');
const coreDataset=require('../contribution/dataset.json'), evaluationDataset=require('./dataset-v1.json');
const arrays=['members','items','copies','holds','loans','attempts','queue','queue_history','tool_categories','training_records','training_history','condition_reports'];
const count=data=>arrays.reduce((n,k)=>n+(data[k]?.length||0),0);
function datasetFor(data,source=evaluationDataset){
 const out=structuredClone(source);out.expected_counts.records=count(data);return out;
}
function borrowLoopDatasetFor(data){
 const {seed,source}=require('./borrowloop.cjs'), out=datasetFor(data);
 out.dataset_id='community-lending-library-borrowloop-v1';
 out.version='1.0.0';
 out.description='Shared lending evaluation history with synthetic BorrowLoop training and copy condition changes.';
 out.record_source_ids.push(source);
 out.sources.push({source_id:source,kind:'synthetic',description:'Fictional staff verifications and inspection reports linked to the existing lending inventory and members.',uri:null,license:'MIT',usage:'permitted',collection:null,
  generation:{method:'Deterministic scheduling and replay of Infra staff events',tool:'data/generate.cjs --borrowloop',tool_version:'1.0.0',seed,parameters:{months:24,timezone:'Asia/Shanghai',rules:'Varied staffed appointment dates, training validity and revocations, inspection findings and repair delays.'}}});
 out.transformations.push('Replay staff and lending operations in chronological order. Core counts category rules, current training records, training changes and condition reports; activity coverage counts each transition once from the journal.');
 out.review.notes='Synthetic BorrowLoop extension only. Existing catalog provenance is unchanged; no Berkeley source anchor is claimed by this dataset.';
 return out;
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
 for(const [name,data,source] of [['../contribution/dataset.json',fixture,coreDataset],['dataset-v1.json',history,evaluationDataset]]){
  const file=path.join(__dirname,name),expected=JSON.stringify(datasetFor(data,source),null,2)+'\n';
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),expected);
  else fs.writeFileSync(file,expected);
 }
}
module.exports={count,datasetFor,borrowLoopDatasetFor};
