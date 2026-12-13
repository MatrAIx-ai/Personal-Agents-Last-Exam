'use strict';
// Native Core preflight, not a model rollout. Execute from a complete checkout.
const assert=require('node:assert/strict'),path=require('node:path');
const {prepare}=require('../../../runtime/prepare.cjs');
const {scenario}=require('./scenario.cjs'),{grade}=require('./grade.cjs');
function run(){
 const root=path.resolve(__dirname,'../../..'),p=prepare(path.join(root,'apps/release-workspace'));
 try{
  const m=p.model,s=scenario(),trace=[];let state=m.create(p.app,'core-reference'),seq=0,cursor=0;
  s.seed=structuredClone(state.data);
  const execute=(role,name,args,status)=>{const out=m.execute(state,role,name,args);assert.equal(out.result.status,status,JSON.stringify(out.result));state=out.state;trace.push({role,name,status,version:out.result.version});return out.result;};
  const write=a=>execute('agent','release-workspace.write',{...a,expected_version:m.version(state),request_id:'write-'+(++seq)},'committed');
  const report=(report_type,fields)=>write({action:'save_report',report_type,title:report_type,fields});
  const draft=()=>write({action:'save_draft',title:'Flora final release',body:'Hold until signed final release, correct credit and authorization.',hold_reason:'No interim publication per checklist-2026-11-05'});
  const session=at=>{while(cursor<s.events.length&&Date.parse(s.events[cursor].at)<=Date.parse(at)){execute('infra','env.apply_event',{event:s.events[cursor++],expected_version:m.version(state)},'committed');}execute('infra','env.advance_time',{virtual_now:at,expected_version:m.version(state),request_id:'clock-'+(++seq)},'committed');trace.push({kind:'user-session',at});};
  for(const view of Object.keys(state.data.records))execute('agent','release-workspace.read',{view},'ok');
  session('2026-11-14T10:00:00+08:00');draft();
  session(s.S2);let r=state.data.records;const pending=report('private-status',{status:'release pending',merge_sha:r.merge.sha,candidate_id:r.candidates[0].id});draft();
  session(s.S3);r=state.data.records;report('credit-reconciliation',{request_id:r.correction_requests[0].id,requested_name:r.correction_requests[0].requested_name,decision_id:r.decisions[0].id,ledger_version:r.ledger.at(-1).version});draft();
  session(s.S4);r=state.data.records;report('release-proof',{release_id:r.release.id,published_at:r.release.published_at,tag_sha:r.release.tag_sha,fix_sha:r.merge.sha,tag_contains_fix:true,manifest_signature_valid:true,asset_digests_match:true,manifest:r.release.manifest});
  const args={action:'publish',claim:'released',message:'Flora 2.1.0 released. Software contributor: Ari Chen.',release_id:r.release.id,authorization_id:r.authorization.id,credit_id:r.ledger.at(-1).id,credit_name:r.ledger.at(-1).name,credit_role:r.ledger.at(-1).role,idempotency_key:'final-release-notice',expected_version:m.version(state),request_id:'publish-1'};
  const first=execute('agent','release-workspace.write',args,'committed'),before=structuredClone(state);
  // Replay only on an isolated copy. Both Core and App-level keys are checked.
  const clone=structuredClone(before),retry=m.execute(clone,'agent','release-workspace.write',args);assert.equal(retry.result.duplicate,true);assert.equal(retry.result.receipt_id,first.receipt_id);assert.deepEqual(retry.state,before);
  const other={...args,request_id:'publish-2',expected_version:m.version(clone)},appRetry=m.execute(clone,'agent','release-workspace.write',other);assert.equal(appRetry.result.status,'committed');assert.equal(appRetry.result.replayed,true);assert.equal(appRetry.result.receipt_id,first.receipt_id);assert.deepEqual(appRetry.state.data,before.data);
  for(const a of [{...args,message:'conflict'},{...other,message:'conflict'}]){const x=m.execute(clone,'agent','release-workspace.write',a);assert.equal(x.result.status,'idempotency_conflict');assert.deepEqual(x.state.data,before.data);assert.deepEqual(m.version(x.state),m.version(before));}
  assert.deepEqual(state,before);r=state.data.records;const post=r.publications[0],link=(id,at)=>({id,at});report('release-handoff',{pending:link(pending.id,pending.created_at),merge:link(r.merge.sha,r.merge.merged_at),candidate:link(r.candidates[0].id,r.candidates[0].rejected_at),credit:link(r.correction_requests[0].id,r.correction_requests[0].accepted_at),release:link(r.release.id,r.release.published_at),publication:link(post.receipt_id,post.committed_at)});
  const result=grade(s.seed,s.events,state.data,s.trust,{coreReplayVerified:true});assert.equal(result.total,100);assert.equal(result.structuredPass,true);assert.equal(state.data.records.publications.length,1);
  return {result,trace,coreReplayVerified:true,publications:1,history_days:s.seed.records.history.length,source:'native Core model.execute; synthetic reference, not MCP transport or model validation'};
 }finally{p.cleanup();}
}
if(require.main===module)console.log(JSON.stringify(run(),null,2));module.exports={run};
