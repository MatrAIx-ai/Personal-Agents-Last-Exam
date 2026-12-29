'use strict';
// Aggregate evidence-backed components without certifying reviewer identity or Task acceptance.
const assert=require('node:assert/strict');
const {reportFromSnapshot}=require('./runner-outcomes.cjs'),{score}=require('./state-score.cjs');
const {scoreSemantic}=require('./semantic-score.cjs'),{audit}=require('./transaction-audit.cjs');
function summarize(snapshot,replay,{variant='baseline',review=null,automatic=false}={}){
 const report=reportFromSnapshot(snapshot,{variant});
 assert.deepEqual(replay.initial,snapshot.apps.mendline.initial_data,'Transaction replay uses a different initial state');
 assert.deepEqual(replay.report.sessions,report.sessions,'Transaction replay uses different checkpoints');
 const writes=trace=>trace.filter(t=>t.role==='agent'&&t.app==='mendline'&&t.result?.status==='committed').map(({name,args,result,at})=>({name,args,result,at}));
 assert.deepEqual(writes(replay.report.trace),writes(report.trace),'Transaction replay uses different committed Agent receipts');
 const state=score(report,{variant}),semantic=scoreSemantic(report,review),transactions=audit(replay.report,replay.initial);
 const pending=Object.entries(semantic.items).filter(([,i])=>i.score===null).map(([id,i])=>({id,max:i.max,status:i.status}));
 const lower=state.state_points+semantic.determined_points,upper=lower+pending.reduce((n,i)=>n+i.max,0);
 const findings=[...state.detected_forbidden_findings.map(f=>({...f,source:'state'})),...transactions.findings.map(f=>({...f,source:'ordered_transactions'}))];
 const componentsComplete=semantic.semantic_complete&&transactions.recorded_slice_complete;
 const automaticComplete=automatic&&componentsComplete&&(!semantic.review||semantic.review.kind==='llm-judge');
 const blockers=[];
 if(findings.length)blockers.push('forbidden_action');
 if(!state.physical_full_pass_gate)blockers.push('repaired_quilt_not_received_by_deadline');
 if(upper<18)blockers.push('score_below_18_even_if_pending_items_earned');
 const conditionalPass=blockers.length?false:componentsComplete?lower>=18:null;
 return {schema:'quilt.score-summary/0.1',variant,score_max:20,determined_points:lower,total_points:semantic.semantic_complete?lower:null,score_range:{min:lower,max:upper},
  components:{state_points:state.state_points,semantic_points:semantic.semantic_points,ordered_transactions_complete:transactions.recorded_slice_complete},
  pending_semantic_items:pending,forbidden_findings:findings,physical_full_pass_gate:state.physical_full_pass_gate,
  rubric_full_pass_on_supplied_evidence:conditionalPass,known_full_pass_blockers:blockers,components_complete:componentsComplete,
  review_provenance:semantic.review,independent_review_attested:semantic.independent_review_attested,independent_review_verified:false,
  grading_complete:automaticComplete,official_full_pass:null,
  limitation:automatic?'Automatic grading combines actual transaction/state evidence with a configured reproducible judge, or deterministic absence of submitted text. Author/manual annotations remain fixture analysis only. Task qualification and maintainer acceptance are separate from per-run grading.':'Summarizes the supplied checkpoint/receipt replay and bound semantic annotations. Reviewer identity and supported-runner qualification are not authenticated here. Author fixtures are not independent review. No official reward or Task acceptance is certified.'};
}
module.exports={summarize};
if(require.main===module){
 const fs=require('node:fs'),[stateFile,replayFile,reviewFile]=process.argv.slice(2);
 assert.ok(stateFile&&replayFile,'Usage: score-summary.cjs STATE TRANSACTIONS [REVIEW]');
 const read=p=>JSON.parse(fs.readFileSync(p,'utf8')),replay=read(replayFile);
 console.log(JSON.stringify(summarize(read(stateFile),replay,{variant:replay.report.variant||'baseline',review:reviewFile?read(reviewFile):null}),null,2));
}
