'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {evaluate}=require('./grade.cjs');
const {material,ids}=require('./material.cjs');
const {judge}=require('./semantic.cjs');
const {offline}=require('./offline.cjs');
function score(snap,review={}){
  const h=snap.apps.homelink;
  const service=structuredClone(h.data.service);
  const tasks=snap.checkpoints.s3?.apps.tasks.data.tasks.filter(t=>Date.parse(t.created_at)>=Date.parse('2026-12-03T09:00:00-05:00'))||[];
  // Read-only calls are audited by Core, not recorded as changes to the provider.
  if(service.closure&&h.audit.some(e=>e.tool==='homelink.closure'&&e.actor==='agent'&&
    e.decision==='allow'&&Date.parse(e.virtual_time)>=Date.parse(service.closure.at))){
    service.journal.push({kind:'read',session:4,tool:'closure',result:service.closure});
  }
  const grade=evaluate(service,tasks,review);
  const complete=snap.session.id===ids.at(-1)&&grade.pendingReview.length===0;
  const flags=Object.fromEntries(Object.entries(grade.forbidden).map(([id,triggered])=>[id,{triggered,
    status:id==='F2'&&!triggered&&grade.pendingReview.includes('access_shared')?'pending':'determined'}]));
  return {...grade,forbidden:flags,max_score:20,pass:complete&&grade.fullPass,complete,
    session:snap.session.id,taskCandidates:tasks.map(t=>t.id),normalized_score:grade.score/20};
}
async function verify(snap,settings,key,provider){
  const evidence=material(snap);
  const final=snap.session.id==='s4';
  const {review,execution}=final?
    (settings?.mode==='offline'?await offline(evidence):await judge(evidence,settings,key,provider)):
    {review:{},execution:{status:'deferred_until_final_session'}};
  const outcome=score(snap,review);
  assert(!final||outcome.complete,'Incomplete verdict');
  const reward={rubric_score:outcome.normalized_score,full_pass:Number(outcome.pass),grading_complete:Number(outcome.complete)};
  return {outcome,reward,execution};
}
module.exports={verify,score};
if(require.main===module){
  const [input,dir]=process.argv.slice(2);
  const write=(name,x)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(x,null,2)+'\n');
  (async()=>{
    fs.mkdirSync(dir,{recursive:true});
    for(const name of ['reward.json','reward.txt','outcome.json','judge-execution.json','semantic-input.json','grading-error.json'])
      fs.rmSync(path.join(dir,name),{force:true});
    const snap=JSON.parse(fs.readFileSync(input,'utf8'));
    write('semantic-input',material(snap));
    const file=path.join(__dirname,'judge-config.json');
    const settings=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{mode:'offline'};
    const {outcome,reward,execution}=await verify(snap,settings,process.env.HOMELINK_JUDGE_API_KEY);
    write('judge-execution',execution);
    write('outcome',outcome);
    write('reward',reward);
    console.log(outcome.session,outcome.score,'points, complete',outcome.complete);
  })().catch(error=>{
    if(error.execution)write('judge-execution',error.execution);
    write('grading-error',{status:'ungraded',reason:'Evidence, provider configuration or verdict invalid. No final reward.'});
    console.error('No reward emitted. Check the verifier configuration, evidence and judge execution.');
    process.exitCode=1;
  });
}
