'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {score}=require('../tasks/quilt-repair-material-memory/tests/state-score.cjs');
const {audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
const {scoreSemantic,material,digest}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
const initial=require('../tasks/quilt-repair-material-memory/environment/workspace/mendline/seed.json');
const root=path.resolve(__dirname,'..'),evidence=path.join(root,'demo/quilt-repair-material-memory/evidence');
const reviews=JSON.parse(fs.readFileSync(path.join(evidence,'author-semantic-reviews.json'),'utf8')).judgments;
const results=[];
for(const [prefix,modes] of [['pilot',['reference','fresh-ticket','refresh-return','wrong-scope','hold-after-booking','no-op','cancel-reopen']],['counterfactual',['reference','refresh-return']]]){
 for(const mode of modes){
  const file=prefix+'-'+mode+'.json',bytes=fs.readFileSync(path.join(evidence,file)),report=JSON.parse(bytes);
  const state=score(report,{variant:prefix==='pilot'?'baseline':'counterfactual'});
  const semantic=scoreSemantic(report,reviews[digest(material(report))]||null);
  results.push({file,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),mode,...state,
   transaction_audit:audit(report,initial),semantic_score:semantic,
   author_fixture_rubric_points:semantic.semantic_complete?state.state_points+semantic.semantic_points:null,
   author_fixture_rubric_max:20,score_interpretation:'Authored fixture components only; independent semantic review, full audit and official runner provenance remain pending. Not a model score or full-pass certification.'});
 }
}
const report={kind:'partial-state-scoring-of-author-pilots',official_evaluation:false,results};
fs.writeFileSync(path.join(evidence,'state-scores.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(results.map(r=>({file:r.file,state_points:r.state_points,state_max:r.state_max,physical_full_pass_gate:r.physical_full_pass_gate,full_pass:r.full_pass})),null,2));
