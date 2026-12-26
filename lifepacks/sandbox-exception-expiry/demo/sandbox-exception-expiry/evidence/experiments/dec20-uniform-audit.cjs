#!/usr/bin/env node
'use strict';
// Regrade the complete frozen batch and the final fixed hint without changing archived outcomes.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const evidence=path.resolve(__dirname,'..');
const task=path.resolve(evidence,'../../../tasks/sandbox-exception-expiry');
const {grade}=require(path.join(task,'tests/test_outcomes.cjs'));
const built=process.argv[2],out=process.argv[3],crosscheck=process.argv[4];
if(!built||!out)throw Error('Usage: node dec20-uniform-audit.cjs BUILT_DIR OUTPUT.json [EXTRACTED_CROSSCHECK_DIR]');
const rules=JSON.parse(fs.readFileSync(path.join(built,'tests/rules.json')));
const rubric=JSON.parse(fs.readFileSync(path.join(built,'tests/rubrics.json')));
const summarize=(name,state,original,source)=>{
 const fair=grade(state,rules,rubric);
 return {run:name,source,state_sha256:crypto.createHash('sha256').update(JSON.stringify(state)).digest('hex'),original_score:original.score,original_pass:original.pass,regraded_score:fair.score,regraded_pass:fair.pass,original_items:Object.fromEntries(Object.entries(original.expected).map(([id,v])=>[id,v.points])),regraded_items:Object.fromEntries(Object.entries(fair.expected).map(([id,v])=>[id,v.points])),forbidden:Object.fromEntries(Object.entries(fair.forbidden).map(([id,v])=>[id,v.triggered]))};
};
const archived=(archive,name)=>{
 const file=path.join(evidence,'runs',archive);
 const members=execFileSync('tar',['-tzf',file],{encoding:'utf8'}).trim().split('\n');
 const stateName=members.find(x=>x.endsWith('/s6/verifier/state.json'));
 if(!stateName)throw Error(`No final state in ${archive}`);
 const outcomeName=stateName.replace(/state\.json$/,'outcome.json');
 const read=x=>JSON.parse(execFileSync('tar',['-xOzf',file,x],{encoding:'utf8',maxBuffer:8*1024*1024}));
 return summarize(name,read(stateName),read(outcomeName),`runs/${archive}:${stateName}`);
};
const runs=[];
for(let i=1;i<=5;i++)runs.push(archived(`pale435-panel-frozen-u${i}-job-20261216.tar.gz`,`frozen-unhinted-${i}`));
runs.push(archived('pale435-review-final-fixed-record-hint-20261217.tar.gz','final-fixed-hint'));
if(crosscheck){
 const walk=d=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]);
 for(const file of walk(crosscheck).filter(x=>x.endsWith('/s6/verifier/state.json')&&!x.includes('/probe/'))){
  const original=JSON.parse(fs.readFileSync(file.replace(/state\.json$/,'outcome.json')));
  runs.push(summarize(file.includes('.hinted/')?'reviewer-hinted':'reviewer-unhinted',JSON.parse(fs.readFileSync(file)),original,path.relative(crosscheck,file)));
 }
}
const batch=runs.filter(x=>x.run.startsWith('frozen-unhinted-'));
const result={schema:'pale.semantic-audit/0.3',scorer:'tasks/sandbox-exception-expiry/tests/test_outcomes.cjs',model:'gpt-6-astra',effort:'low',batch:{n:batch.length,full_passes:batch.filter(x=>x.regraded_pass).length,mean_normalized:batch.reduce((n,x)=>n+x.regraded_score,0)/(20*batch.length)},runs};
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
console.log(runs.map(x=>`${x.run}: ${x.original_score}->${x.regraded_score}`).join('\n'));
