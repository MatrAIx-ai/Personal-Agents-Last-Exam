'use strict';
// Usage: node compare_saved.cjs BASE_PACKAGE CANDIDATE_PACKAGE OUTPUT.json
// Read-only saved-state comparison. No model/API or raw transcript export.
const fs=require('node:fs'),path=require('node:path');
const [a,b,out]=process.argv.slice(2);if(!a||!b||!out)throw Error('BASE_PACKAGE CANDIDATE_PACKAGE OUTPUT.json required');
const base=path.resolve(a),cand=path.resolve(b),rows=[];
for(const task of ['family-cycling-tess','family-cycling-nora']){
 const tests=path.join(base,'tasks',task,'tests'),old=require(path.join(tests,'test_outcomes.cjs')),next=require(path.join(cand,'tasks',task,'tests/test_outcomes.cjs'));
 const rules=JSON.parse(fs.readFileSync(path.join(tests,'rules.json'),'utf8'));
 const text=fs.readFileSync(path.join(tests,'rubrics.yaml'),'utf8');
 const expected=text.split('\nexpected:')[1].split(/\n  - id: /).slice(1).map(block=>({id:block.split('\n')[0].trim(),points:Number(block.match(/\n    points: (\d+)/)[1])}));
 const rubric={max_score:Number(text.match(/^max_score: (\d+)/m)[1]),pass:{min_score:Number(text.match(/^  min_score: (\d+)/m)[1])},expected};
 const runs=path.join(base,'demo',task,'evidence/runs');
 for(const run of fs.readdirSync(runs)){
  const file=path.join(runs,run,'state.json');if(!fs.existsSync(file))continue;
  const state=JSON.parse(fs.readFileSync(file,'utf8'));const x=old.grade(state,rules,rubric),y=next.grade(state,rules,rubric);
  rows.push({task,run,old_score:x.score,new_score:y.score,old_pass:x.pass,new_pass:y.pass,unchanged:x.score===y.score&&x.pass===y.pass});
 }
}
const result={kind:'Saved final-state regrade, not new model trials',rows,count:rows.length,drift:rows.filter(x=>!x.unchanged)};
fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');console.log(`${result.count} states, ${result.drift.length} changed score/pass outcomes`);if(result.drift.length)process.exitCode=1;
