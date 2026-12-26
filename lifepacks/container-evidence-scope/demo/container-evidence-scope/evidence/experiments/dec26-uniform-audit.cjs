'use strict';
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const [taskDir,unhintedBuild,hintedBuild,batchRoot,hintedRoot,step,outFile]=process.argv.slice(2);
if(!outFile)throw Error('Usage: node SCRIPT TASK_DIR UNHINTED_BUILD HINTED_BUILD BATCH_ROOT HINTED_ROOT LAST_STEP OUTFILE');
const {grade}=require(path.join(taskDir,'tests/test_outcomes.cjs'));
const read=p=>JSON.parse(fs.readFileSync(p));
const one=(root,build,mode)=>{
 const rules=read(path.join(build,'tests/rules.json')), rubric=read(path.join(build,'tests/rubrics.json'));
 return fs.readdirSync(root,{withFileTypes:true}).filter(x=>x.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name)).map(x=>{
  const dir=path.join(root,x.name,'steps',step,'verifier'),stateFile=path.join(dir,'state.json'),outcomeFile=path.join(dir,'outcome.json');
  if(!fs.existsSync(outcomeFile))return {trial:x.name,mode,error:'no final outcome'};
  const stateBytes=fs.readFileSync(stateFile),original=read(outcomeFile),uniform=grade(JSON.parse(stateBytes),rules,rubric);
  const summarize=o=>({score:o.score,pass:o.pass,items:Object.fromEntries(Object.entries(o.expected).map(([k,v])=>[k,v.points])),forbidden:Object.fromEntries(Object.entries(o.forbidden).map(([k,v])=>[k,v.triggered]))});
  return {trial:x.name,mode,state_sha256:crypto.createHash('sha256').update(stateBytes).digest('hex'),original:summarize(original),uniform:summarize(uniform),identical:JSON.stringify(summarize(original))===JSON.stringify(summarize(uniform))};
 });
};
const rows=[...one(batchRoot,unhintedBuild,'unhinted'),...one(hintedRoot,hintedBuild,'hinted')];
const unhinted=rows.filter(x=>x.mode==='unhinted'),hinted=rows.filter(x=>x.mode==='hinted');
const output={schema:'pale.dec26-uniform-audit/0.1',task_id:path.basename(taskDir),model:'gpt-6-astra',effort:'medium',n_unhinted:unhinted.length,n_hinted:hinted.length,unhinted_scores:unhinted.map(x=>x.uniform?.score??null),unhinted_full_passes:unhinted.filter(x=>x.uniform?.pass).length,unhinted_mean_normalized:unhinted.reduce((n,x)=>n+(x.uniform?.score??0),0)/(20*unhinted.length),hinted_scores:hinted.map(x=>x.uniform?.score??null),original_equals_uniform:rows.every(x=>x.identical),rows};
fs.writeFileSync(outFile,JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({unhinted_scores:output.unhinted_scores,hinted_scores:output.hinted_scores,unhinted_full_passes:output.unhinted_full_passes,mean:output.unhinted_mean_normalized,identical:output.original_equals_uniform}));
