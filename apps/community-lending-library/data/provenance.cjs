'use strict';
const fixture=require('../fixtures/minimal.json'),history=require('./evaluation-v1.json');
const coreDataset=require('../contribution/dataset.json'), evaluationDataset=require('./dataset-v1.json');
const arrays=['members','items','copies','holds','loans','attempts','queue','queue_history'];
const count=data=>arrays.reduce((n,k)=>n+(data[k]?.length||0),0);
function datasetFor(data,source=evaluationDataset){
 const out=structuredClone(source);out.expected_counts.records=count(data);return out;
}
if(require.main===module){
 const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
 for(const [name,data,source] of [['../contribution/dataset.json',fixture,coreDataset],['dataset-v1.json',history,evaluationDataset]]){
  const file=path.join(__dirname,name),expected=JSON.stringify(datasetFor(data,source),null,2)+'\n';
  if(process.argv.includes('--check'))assert.equal(fs.readFileSync(file,'utf8'),expected);
  else fs.writeFileSync(file,expected);
 }
}
module.exports={count,datasetFor};
