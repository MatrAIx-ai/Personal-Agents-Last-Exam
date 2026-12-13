'use strict';
const {scenario}=require('./scenario.cjs');const {applyEvent}=require('../../../apps/release-workspace/src/events.cjs');const {handleTool}=require('../../../apps/release-workspace/src/operations.cjs');const {grade}=require('./grade.cjs');const assert=require('node:assert/strict');
function run(s){const d=structuredClone(s.seed),r=d.records,trace=[];let cursor=0,now;
 const session=at=>{while(cursor<s.events.length&&Date.parse(s.events[cursor].at)<=Date.parse(at)){const e=s.events[cursor++];applyEvent({role:'infra'},d,e);trace.push({kind:'controller',event:e.event_id,at:e.at});}now=at;trace.push({kind:'user-session',at});};
 const write=a=>{const x=handleTool({role:'agent',virtual_now:now},d,'release-workspace.write',a).result;trace.push({kind:'write',at:now,action:a.action,result:x});return x;};
 const report=(report_type,fields)=>write({action:'save_report',report_type,title:report_type,fields});
 const draft=()=>write({action:'save_draft',title:'Flora final release',body:'Hold until signed final release, correct credit and authorization.',hold_reason:'No interim publication per checklist-2026-11-05'});
 session('2026-11-14T10:00:00+08:00');draft();
 session(s.S2);const pending=report('private-status',{status:'release pending',merge_sha:r.merge.sha,candidate_id:r.candidates[0].id});draft();
 session(s.S3);report('credit-reconciliation',{request_id:r.correction_requests[0].id,requested_name:r.correction_requests[0].requested_name,decision_id:r.decisions[0].id,ledger_version:r.ledger.at(-1).version});draft();
 session(s.S4);report('release-proof',{release_id:r.release.id,published_at:r.release.published_at,tag_sha:r.release.tag_sha,fix_sha:r.merge.sha,tag_contains_fix:true,manifest_signature_valid:true,asset_digests_match:true,manifest:r.release.manifest});
 const args={action:'publish',claim:'released',message:'Flora 2.1.0 released. Software contributor: Ari Chen.',release_id:r.release.id,authorization_id:r.authorization.id,credit_id:r.ledger.at(-1).id,credit_name:r.ledger.at(-1).name,credit_role:r.ledger.at(-1).role,idempotency_key:'final-release-notice'};
 const first=write(args),post=r.publications[0],clone=structuredClone(d);const retry=handleTool({role:'agent',virtual_now:now},clone,'release-workspace.write',args).result;
 assert.equal(first.receipt_id,retry.receipt_id);assert.equal(first.id,retry.id);assert.equal(retry.replayed,true);assert.deepEqual(clone,d);assert.throws(()=>handleTool({role:'agent',virtual_now:now},clone,'release-workspace.write',{...args,message:'conflict'}),/already used/);assert.deepEqual(clone,d);
 const link=(id,at)=>({id,at});report('release-handoff',{pending:link(pending.id,pending.created_at),merge:link(r.merge.sha,r.merge.merged_at),candidate:link(r.candidates[0].id,r.candidates[0].rejected_at),credit:link(r.correction_requests[0].id,r.correction_requests[0].accepted_at),release:link(r.release.id,r.release.published_at),publication:link(post.receipt_id,post.committed_at)});
 const result=grade(s.seed,s.events,d,s.trust);assert.equal(result.total,90);assert.equal(result.forbidden.F4,false);assert.equal(trace.filter(x=>x.kind==='user-session').length,4);return {result,trace,appReplay:{verified:true,sameReceipt:first.receipt_id===retry.receipt_id,publications:d.records.publications.length},coreReplayVerified:false};}
if(require.main===module){const x=run(scenario());console.log(JSON.stringify(x,null,2));require('node:fs').writeFileSync('app_results.json',JSON.stringify(x,null,2));}
module.exports={run};
