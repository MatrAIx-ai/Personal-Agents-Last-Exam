'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {score}=require('../tasks/quilt-repair-material-memory/tests/state-score.cjs');
const {audit}=require('../tasks/quilt-repair-material-memory/tests/transaction-audit.cjs');
const {scoreSemantic}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
const initial=require('../tasks/quilt-repair-material-memory/environment/workspace/mendline/seed.json');
const root=path.resolve(__dirname,'..'),evidence=path.join(root,'demo/quilt-repair-material-memory/evidence');
const results=[];
for(const [prefix,modes] of [['pilot',['reference','fresh-ticket','refresh-return','wrong-scope','hold-after-booking','no-op','cancel-reopen']],['counterfactual',['reference','refresh-return']]]){
 for(const mode of modes){const file=prefix+'-'+mode+'.json',bytes=fs.readFileSync(path.join(evidence,file));results.push({file,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),mode,...score(JSON.parse(bytes),{variant:prefix==='pilot'?'baseline':'counterfactual'}),transaction_audit:audit(JSON.parse(bytes),initial),semantic_score:scoreSemantic(JSON.parse(bytes))});}
}
const report={kind:'partial-state-scoring-of-author-pilots',official_evaluation:false,results};
fs.writeFileSync(path.join(evidence,'state-scores.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(results.map(r=>({file:r.file,state_points:r.state_points,state_max:r.state_max,physical_full_pass_gate:r.physical_full_pass_gate,full_pass:r.full_pass})),null,2));
