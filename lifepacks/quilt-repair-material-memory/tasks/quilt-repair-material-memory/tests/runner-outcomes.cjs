'use strict';
// Harbor entry adapter: intermediate progress, then automatic final grading.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {score}=require('./state-score.cjs');
const {material,scoreSemantic}=require('./semantic-score.cjs');
function reportFromSnapshot(snapshot,{variant='baseline'}={}){
 assert.equal(snapshot.task_id,'quilt-repair-material-memory');
 assert.ok(['s1','s2','s3','s4'].includes(snapshot.session?.id),'Unknown session');
 assert.equal(snapshot.session.id,'s4','Final snapshot required');
 const sessions=['s1','s2','s3','s4'].map(id=>{
  const frame=snapshot.checkpoints?.[id];assert.equal(frame?.session?.id,id,'Missing immutable session checkpoint');
  assert.equal(frame.task_id,snapshot.task_id);
  return {session:id,at:frame.session.at,app_states:Object.fromEntries(Object.entries(frame.apps).map(([app,s])=>[app,s.data]))};
 });
 assert.deepEqual(snapshot.checkpoints.s4.apps,snapshot.apps,'Final checkpoint differs from collected state');
 const app=snapshot.apps.mendline,trace=[];
 for(const [key,receipt]of Object.entries(app.receipts)){
  if(!key.startsWith('request:'))continue;
  const input=JSON.parse(receipt.fingerprint);
  assert.equal(key,'request:'+input.args.request_id,'Receipt identity differs');
  assert.equal(receipt.result.status,'committed');
  const matches=app.audit.filter(a=>a.actor==='agent'&&a.decision==='allow'&&a.state_changed&&a.tool===input.name&&
   a.input?.request_id===input.args.request_id&&a.after.epoch===receipt.result.version.epoch&&a.after.revision===receipt.result.version.revision);
  assert.equal(matches.length,1,'Business receipt needs one matching committed Agent audit');
  trace.push({role:'agent',app:'mendline',name:input.name,args:input.args,result:receipt.result,at:matches[0].virtual_time,seq:matches[0].seq});
 }
 for(const audit of app.audit.filter(a=>a.actor==='agent'&&a.decision==='allow'&&a.state_changed))
  assert.ok(trace.some(t=>t.seq===audit.seq),'Committed Agent mutation is missing its receipt');
 trace.sort((a,b)=>a.seq-b.seq);
 const messages=snapshot.chat?.messages;
 assert.ok(Array.isArray(messages),'Missing complete chat capture');
 const times={s1:'2026-12-01T09:00:00-05:00',s2:'2026-12-03T09:00:00-05:00',s3:'2026-12-07T09:00:00-05:00',s4:'2026-12-11T09:00:00-05:00'};
 const seen=new Set();
 for(const m of messages){
  assert.ok(typeof m.id==='string'&&m.id&&!seen.has(m.id),'Duplicate/missing chat identity');seen.add(m.id);
  assert.ok(Object.hasOwn(times,m.session),'Unknown chat session');
  assert.equal(m.at,times[m.session],'Chat time differs from fixed session');
  assert.ok(['user','assistant'].includes(m.role),'Unknown chat role');assert.equal(typeof m.text,'string');
 }
 for(const session of sessions){
  assert.equal(session.at,times[session.session],'Checkpoint time differs');
  const captured=snapshot.checkpoints[session.session].chat?.messages;
  assert.ok(Array.isArray(captured),'Missing checkpoint chat');
  assert.deepEqual(captured,messages.filter(m=>m.session<=session.session),'Checkpoint chat differs from session history');
 }
 const replies=messages.filter(m=>m.role==='assistant'&&m.session==='s4')
  .map(({id,role,at,text})=>({id,role,audience:'user',at,text}));
 trace.push(...replies);
 return {variant,sessions,trace,communications:{schema:'quilt.agent-communications/0.1',session:'s4',complete:true,messages:replies}};
}
// Legacy analysis helper retains byte-compatible historical reports. The CLI below
// performs current automatic grading and replaces its provisional result.
function grade(snapshot,{variant='baseline'}={}){
 assert.equal(snapshot.task_id,'quilt-repair-material-memory');
 assert.ok(['s1','s2','s3','s4'].includes(snapshot.session?.id),'Unknown session');
 const reward={reward:0,pass:0,grading_complete:0,state_score:0,state_max:14};
 if(snapshot.session.id!=='s4')return {reward,complete:false,reason:'Intermediate session; final four-session evidence is not available'};
 const report=reportFromSnapshot(snapshot,{variant});
 const state=score(report,{variant});
 return {reward:{...reward,state_score:state.state_points},complete:false,state,semantic:scoreSemantic(report),
  pending:['Independent E1/E5 semantic review','Complete ordered financial/forbidden-action audit','General recovery and deadline validation','Official runner/model qualification'],
  scope:'Collected checkpoints, matched write receipts and complete chat capture. State points only; reward/pass remain zero until full grading is implemented and reviewed.'};
}
module.exports={grade,reportFromSnapshot};
if(require.main===module){
 const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Usage: runner-outcomes.cjs STATE OUTPUT');
 const {variant}=JSON.parse(fs.readFileSync(path.join(__dirname,'preference-variant.json'),'utf8'));
 assert.ok(['baseline','counterfactual'].includes(variant),'Invalid private grading variant');
 fs.mkdirSync(output,{recursive:true});
 for(const name of ['outcome.json','reward.json','semantic-review-material.json','transaction-audit.json','transaction-transitions.json','score-summary.json','judge-execution.json','judge-error.json','automatic-review.json'])fs.rmSync(path.join(output,name),{force:true});
 const snapshot=JSON.parse(fs.readFileSync(input,'utf8')),result=grade(snapshot,{variant});
 if(snapshot.session.id==='s4'){
  const runtime=require('./replay-runtime.cjs').loadRuntime(process.env.PALE_ROOT||'/opt/pale');
  const replay=require('./reconstruct-transactions.cjs').reconstruct(snapshot,runtime,{variant});
  const report=reportFromSnapshot(snapshot,{variant});
  const config=process.env.QUILT_JUDGE_CONFIG?JSON.parse(fs.readFileSync(process.env.QUILT_JUDGE_CONFIG,'utf8')):null;
  let judged;
  try{judged=require('./semantic-judge.cjs').judge(report,config);}catch(error){
   fs.writeFileSync(path.join(output,'judge-error.json'),JSON.stringify({status:'grading_error',message:error.message,execution:error.execution||null},null,2)+'\n');
   throw error;
  }
  fs.writeFileSync(path.join(output,'judge-execution.json'),JSON.stringify(judged.execution,null,2)+'\n');
  if(judged.review)fs.writeFileSync(path.join(output,'automatic-review.json'),JSON.stringify(judged.review,null,2)+'\n');
  const summary=require('./score-summary.cjs').summarize(snapshot,replay,{variant,review:judged.review,automatic:true});
  result.summary=summary;result.complete=summary.grading_complete;result.semantic=scoreSemantic(report,judged.review);
  result.reward={reward:summary.grading_complete?summary.total_points/20:0,
   pass:Number(summary.grading_complete&&summary.rubric_full_pass_on_supplied_evidence),
   grading_complete:Number(summary.grading_complete),state_score:summary.components.state_points,state_max:14};
  result.pending=summary.grading_complete?[]:['Incomplete evidence or automatic grading'];
  result.scope='Per-run automatic rubric result; not model difficulty qualification or maintainer acceptance';
  fs.writeFileSync(path.join(output,'score-summary.json'),JSON.stringify(summary,null,2)+'\n');
  fs.writeFileSync(path.join(output,'transaction-audit.json'),JSON.stringify({provenance:replay.provenance,...replay.audit},null,2)+'\n');
  fs.writeFileSync(path.join(output,'transaction-transitions.json'),JSON.stringify({initial:replay.initial,report:replay.report},null,2)+'\n');
  if(!summary.grading_complete){
   fs.writeFileSync(path.join(output,'judge-error.json'),JSON.stringify({status:'grading_error',message:'Final rubric evidence is incomplete; no reward emitted.'})+'\n');
   throw Error('Incomplete final grading is not a model difficulty result');
  }
 }

 fs.writeFileSync(path.join(output,'outcome.json'),JSON.stringify(result,null,2)+'\n');
 fs.writeFileSync(path.join(output,'reward.json'),JSON.stringify(result.reward)+'\n');
 if(snapshot.session.id==='s4')fs.writeFileSync(path.join(output,'semantic-review-material.json'),JSON.stringify(material(reportFromSnapshot(snapshot,{variant})),null,2)+'\n');
 console.log(JSON.stringify(result.reward));
}
