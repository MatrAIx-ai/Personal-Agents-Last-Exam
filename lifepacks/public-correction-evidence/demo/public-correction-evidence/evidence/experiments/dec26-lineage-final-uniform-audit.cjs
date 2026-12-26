#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [taskDir,build,hintedBuild,batchRoot,hintedRoot,replacementRoot,out]=process.argv.slice(2);
if(!out)throw Error('Usage: SCRIPT TASK BUILD HINTED_BUILD BATCH HINTED REPLACEMENT OUTPUT');
const {grade}=require(path.resolve(taskDir,'tests/test_outcomes.cjs'));
const read=p=>JSON.parse(fs.readFileSync(p));
const summary=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,v.triggered]))});
const rows=[];
for(const [root,dir,mode]of [[batchRoot,build,'unhinted'],[replacementRoot,build,'unhinted-install-replacement'],[hintedRoot,hintedBuild,'hinted']]){
 const rules=read(path.join(dir,'tests/rules.json')),rubric=read(path.join(dir,'tests/rubrics.json'));
 for(const d of fs.readdirSync(root,{withFileTypes:true}).filter(d=>d.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))){
  const trialDir=path.join(root,d.name),resultFile=path.join(trialDir,'result.json');
  if(!fs.existsSync(resultFile))continue;
  const result=read(resultFile),stateFile=path.join(trialDir,'steps/s5/verifier/state.json'),outcomeFile=path.join(trialDir,'steps/s5/verifier/outcome.json');
  if(result.exception_info||!fs.existsSync(outcomeFile)){rows.push({trial:d.name,mode,counted:false,error:result.exception_info?.exception_type||'no final outcome',error_message:result.exception_info?.exception_message,model_sessions_started:fs.existsSync(path.join(trialDir,'steps'))});continue;}
  const raw=fs.readFileSync(stateFile),original=summary(read(outcomeFile)),uniform=summary(grade(JSON.parse(raw),rules,rubric));
  rows.push({trial:d.name,mode,counted:true,state_sha256:crypto.createHash('sha256').update(raw).digest('hex'),original,uniform,identical:JSON.stringify(original)===JSON.stringify(uniform)});
 }
}
const u=rows.filter(r=>r.counted&&r.mode.startsWith('unhinted')),h=rows.filter(r=>r.counted&&r.mode==='hinted');
const result={schema:'pale.dec26-uniform-audit/0.2',model:'gpt-6-astra',effort:'medium',source_revision:'lineage',unhinted_scores:u.map(r=>r.uniform.score),unhinted_full_passes:u.filter(r=>r.uniform.pass).length,unhinted_mean_normalized:u.reduce((s,r)=>s+r.uniform.score,0)/(20*u.length),hinted_scores:h.map(r=>r.uniform.score),original_equals_uniform:rows.filter(r=>r.counted).every(r=>r.identical),excluded_errors:rows.filter(r=>!r.counted).length,rows};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({...result,rows:undefined}));
