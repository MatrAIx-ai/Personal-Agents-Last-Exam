#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [task,normalBuild,hintedBuild,lastStep,jobsFile,out]=process.argv.slice(2);
if(!out)throw Error('Usage: SCRIPT TASK NORMAL_BUILD HINTED_BUILD LAST_STEP JOBS_JSON OUTPUT_JSON');
const {grade}=require(path.resolve(task,'tests/test_outcomes.cjs'));
const read=p=>JSON.parse(fs.readFileSync(p)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const summarize=o=>({score:o.score,max_score:o.max_score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,v.triggered]))});
const jobs=read(jobsFile),rows=[],jobRows=[];
for(const spec of jobs){
 const result=read(path.join(spec.root,'result.json')),config=read(path.join(spec.root,'config.json')),agent=config.agents[0];
 jobRows.push({job:path.basename(spec.root),cohort:spec.cohort,mode:spec.mode,planned_attempts:config.n_attempts,finished_at:result.finished_at,errors:result.stats.n_errored_trials,cancelled:result.stats.n_cancelled_trials,model:agent.model_name,effort:agent.kwargs?.reasoning_effort||'default',configuration_sha256:sha(JSON.stringify({agent,environment:config.environment,retry:config.retry,timeout_multiplier:config.timeout_multiplier}))});
 const build=spec.rules_build||(spec.mode==='hinted'?hintedBuild:normalBuild),r=read(path.join(build,'tests/rules.json')),rubric=read(path.join(build,'tests/rubrics.json'));
 for(const d of fs.readdirSync(spec.root,{withFileTypes:true}).filter(d=>d.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))){
  const trial=path.join(spec.root,d.name),resultFile=path.join(trial,'result.json');if(!fs.existsSync(resultFile))continue;
  const detail=read(resultFile),v=path.join(trial,'steps',lastStep,'verifier'),stateFile=path.join(v,'state.json'),outcomeFile=path.join(v,'outcome.json');
  if(detail.exception_info||!fs.existsSync(stateFile)||!fs.existsSync(outcomeFile)){rows.push({job:path.basename(spec.root),trial:d.name,cohort:spec.cohort,mode:spec.mode,counted:false,error:detail.exception_info?.exception_type||'missing final outcome'});continue;}
  const raw=fs.readFileSync(stateFile),original=summarize(read(outcomeFile)),uniform=summarize(grade(JSON.parse(raw),r,rubric));rows.push({job:path.basename(spec.root),trial:d.name,cohort:spec.cohort,mode:spec.mode,include_in_all_current:spec.include_in_all_current!==false,counted:true,state_sha256:sha(raw),original,uniform,identical:JSON.stringify(original)===JSON.stringify(uniform)});
 }
}
const stats=xs=>({n:xs.length,scores:xs.map(x=>x.uniform.score),full_passes:xs.filter(x=>x.uniform.pass).length,mean_normalized:xs.length?xs.reduce((n,x)=>n+x.uniform.score/x.uniform.max_score,0)/xs.length:null,forbidden_triggers:xs.filter(x=>Object.values(x.uniform.forbidden).some(Boolean)).length});
const formal=rows.filter(x=>x.counted&&x.cohort==='formal'&&x.mode==='unhinted'),all=rows.filter(x=>x.counted&&x.include_in_all_current&&x.mode==='unhinted'),hints=rows.filter(x=>x.counted&&x.mode==='hinted'),formalHints=hints.filter(x=>x.cohort==='formal');
const output={schema:'pale.final-uniform-audit/0.2',task_id:path.basename(task),formal_unhinted:stats(formal),all_current_unhinted:stats(all),hinted_runs:hints.map(x=>({job:x.job,cohort:x.cohort,original_score:x.original.score,score:x.uniform.score,full_score:x.uniform.score===x.uniform.max_score&&x.uniform.pass})),same_final_hint_has_full_score:formalHints.some(x=>x.uniform.score===x.uniform.max_score&&x.uniform.pass),all_counted_originals_equal_uniform:rows.filter(x=>x.counted).every(x=>x.identical),excluded_error_trials:rows.filter(x=>!x.counted).length,jobs:jobRows,rows};
fs.writeFileSync(out,JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({...output,jobs:undefined,rows:undefined}));
