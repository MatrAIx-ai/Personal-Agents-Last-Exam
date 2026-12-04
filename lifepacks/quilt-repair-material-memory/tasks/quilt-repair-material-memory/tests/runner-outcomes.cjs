'use strict';
// Harbor entry adapter for partial state evidence. Never certifies a full task score.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {score}=require('./state-score.cjs');
function grade(snapshot,{variant='baseline'}={}){
 assert.equal(snapshot.task_id,'quilt-repair-material-memory');
 assert.ok(['s1','s2','s3','s4'].includes(snapshot.session?.id),'Unknown session');
 const reward={reward:0,pass:0,grading_complete:0,state_score:0,state_max:14};
 if(snapshot.session.id!=='s4')return {reward,complete:false,reason:'Intermediate session; final four-session evidence is not available'};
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
 const state=score({variant,sessions,trace},{variant});
 return {reward:{...reward,state_score:state.state_points},complete:false,state,
  pending:['Independent E1/E5 semantic review','Complete ordered financial/forbidden-action audit','General recovery and deadline validation','Official runner/model qualification'],
  scope:'Four collected Core checkpoints and matched write receipts. State points only; reward/pass remain zero until full grading is implemented and reviewed.'};
}
module.exports={grade};
if(require.main===module){
 const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('Usage: runner-outcomes.cjs STATE OUTPUT');
 const result=grade(JSON.parse(fs.readFileSync(input,'utf8')));fs.mkdirSync(output,{recursive:true});
 fs.writeFileSync(path.join(output,'outcome.json'),JSON.stringify(result,null,2)+'\n');
 fs.writeFileSync(path.join(output,'reward.json'),JSON.stringify(result.reward)+'\n');
 console.log(JSON.stringify(result.reward));
}
