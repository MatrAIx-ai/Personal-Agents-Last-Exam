'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [packageDir,normalDir,hintedDir,jobsDir,outFile]=process.argv.slice(2);
if(!outFile)throw Error('Usage: node SCRIPT PACKAGE_DIR NORMAL_BUILD HINTED_BUILD EXTRACTED_JOBS_DIR OUTPUT_JSON');
const root=path.resolve(packageDir);
const grade=require(path.join(root,'tasks/upstream-report-routing/tests/test_outcomes.cjs')).grade;
const normal=path.resolve(normalDir),hinted=path.resolve(hintedDir);
const jobs=[['pale438-dec26-version-final-batch','batch',normal],['pale438-dec26-precedent-unhinted-pilot','pilot',normal],['pale438-dec26-precedent-hinted-pilot-retry','hinted',hinted],['pale438-dec26-version-final-hinted','hinted',hinted],['pale438-dec26-version-final-hinted-replicate','hinted',hinted]];
const read=p=>JSON.parse(fs.readFileSync(p));const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const rows=[];
for(const [job,mode,build] of jobs){const dir=path.join(jobsDir,job+'-job',job),r=read(path.join(build,'tests/rules.json')),rubric=read(path.join(build,'tests/rubrics.json'));
 for(const t of fs.readdirSync(dir,{withFileTypes:true}).filter(x=>x.isDirectory())){const p=path.join(dir,t.name,'steps/s4/verifier'),s=path.join(p,'state.json'),original=read(path.join(p,'outcome.json')),uniform=grade(read(s),r,rubric);const summarize=x=>({score:x.score,pass:x.pass,expected:x.expected,forbidden:x.forbidden});rows.push({job,mode,trial:t.name,state_sha256:sha(s),original:summarize(original),uniform:summarize(uniform),identical:JSON.stringify(summarize(original))===JSON.stringify(summarize(uniform))});}
}
const batch=rows.filter(x=>x.mode==='batch'),pilot=rows.filter(x=>x.mode==='pilot'),hints=rows.filter(x=>x.mode==='hinted');
const output={schema:'pale.dec26-final-uniform-audit/0.1',model:'gpt-6-astra',effort:'medium',batch_scores:batch.map(x=>x.uniform.score),batch_full_passes:batch.filter(x=>x.uniform.pass).length,batch_mean:batch.reduce((a,x)=>a+x.uniform.score,0)/(20*batch.length),pilot_scores:pilot.map(x=>x.uniform.score),fixed_hint_scores:hints.map(x=>x.uniform.score),original_equals_uniform:rows.every(x=>x.identical),scorer_sha256:sha(path.join(root,'tasks/upstream-report-routing/tests/test_outcomes.cjs')),frozen_scorer_matches_source:sha(path.join(normal,'tests/test_outcomes.cjs'))===sha(path.join(root,'tasks/upstream-report-routing/tests/test_outcomes.cjs')),rows};
fs.writeFileSync(outFile,JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({batch:output.batch_scores,full_passes:output.batch_full_passes,mean:output.batch_mean,hints:output.fixed_hint_scores,identical:output.original_equals_uniform,frozen_matches:output.frozen_scorer_matches_source}));
