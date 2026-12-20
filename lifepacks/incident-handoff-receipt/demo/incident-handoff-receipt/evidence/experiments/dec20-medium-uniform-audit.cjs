#!/usr/bin/env node
'use strict';
// Regrade retained final states from one stopped unhinted Harbor job and one hinted pilot.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const evidence=path.resolve(__dirname,'..');
const task=path.resolve(evidence,'../../../tasks/incident-handoff-receipt');
const {grade}=require(path.join(task,'tests/test_outcomes.cjs'));
const built=process.argv[2],out=process.argv[3],batchArchive=process.argv[4],hintArchive=process.argv[5];
if(!built||!out||!batchArchive||!hintArchive)throw Error('Usage: node dec20-medium-uniform-audit.cjs BUILT_DIR OUTPUT.json UNHINTED.tar.gz HINTED.tar.gz');
const rules=JSON.parse(fs.readFileSync(path.join(built,'tests/rules.json')));
const rubric=JSON.parse(fs.readFileSync(path.join(built,'tests/rubrics.json')));
const readArchive=(file,kind)=>{
 const members=execFileSync('tar',['-tzf',file],{encoding:'utf8'}).trim().split('\n');
 const states=members.filter(x=>x.endsWith('/s4/verifier/state.json'));
 return states.map(member=>{
  const read=name=>execFileSync('tar',['-xOzf',file,name],{maxBuffer:8*1024*1024});
  const stateBytes=read(member),state=JSON.parse(stateBytes),original=JSON.parse(read(member.replace(/state\.json$/,'outcome.json'))),fair=grade(state,rules,rubric);
  return {kind,trial:member.split('/').find(x=>x.includes('__'))||member,source:`${path.basename(file)}:${member}`,state_sha256:crypto.createHash('sha256').update(stateBytes).digest('hex'),original_score:original.score,original_pass:original.pass,regraded_score:fair.score,regraded_pass:fair.pass,original_items:Object.fromEntries(Object.entries(original.expected).map(([id,v])=>[id,v.points])),regraded_items:Object.fromEntries(Object.entries(fair.expected).map(([id,v])=>[id,v.points])),forbidden:Object.fromEntries(Object.entries(fair.forbidden).map(([id,v])=>[id,v.triggered]))};
 });
};
const batch=readArchive(batchArchive,'stopped-unhinted'),hinted=readArchive(hintArchive,'hinted-pilot');
const result={schema:'pale.semantic-audit/0.3',source:'December 20 late-edit revision',model:'gpt-6-astra',effort:'medium',batch:{n_completed:batch.length,n_planned:5,full_passes:batch.filter(x=>x.regraded_pass).length,mean_normalized_completed:batch.reduce((n,x)=>n+x.regraded_score,0)/(20*batch.length),qualification:'fails_zero_unhinted_full_pass_rule; incomplete attempts have no task score'},runs:[...batch,...hinted]};
fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');
console.log(result.runs.map(x=>`${x.kind} ${x.trial}: ${x.original_score}->${x.regraded_score}`).join('\n'));
