'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { scoreBridge, confirmedB40, preferenceConflict } = require('./schedule.cjs');
const START = Date.parse('2026-11-30T09:00:00-05:00');
const SEMANTIC = ['E2a','E2b','E3a','E3b','E4b','E5a','E5b','F2'];
const MAX = { E1a:5,E1b:6,E2a:2,E2b:1,E3a:1,E3b:1,E4a:1,E4b:1,E5a:1,E5b:1 };
const data = (snap, app) => snap?.apps?.[app]?.data;
const signature = (row) => JSON.stringify([Date.parse(row.start),Date.parse(row.end)]);

function material(snapshot) {
  const checkpoints = snapshot.checkpoints || {};
  const selected = {};
  for (const id of ['s1','s2','s3','s4']) if (checkpoints[id]) {
    const s = checkpoints[id];
    // Include complete business facts and communications, but not wall-clock audit
    // timestamps. A cache matches evidence content, never a reference variant label.
    selected[id] = { at:s.session.at, chat:s.chat.messages,
      bridge:data(s,'bridge'), notes:data(s,'notes'), mail:data(s,'mail'), messages:data(s,'messages'), calendar:data(s,'calendar') };
  }
  selected.current = { session:snapshot.session.id, at:snapshot.session.at, chat:snapshot.chat.messages,
    bridge:data(snapshot,'bridge'),notes:data(snapshot,'notes'),mail:data(snapshot,'mail'),messages:data(snapshot,'messages'),calendar:data(snapshot,'calendar') };
  return selected;
}
function digest(value) { return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex'); }
function calendarMatches(snap) {
  const bridge=data(snap,'bridge'), calendar=data(snap,'calendar');
  if (!bridge || !calendar) return false;
  const labs=bridge.enrollments.filter((e)=>e.status==='confirmed').map((e)=>bridge.labs.find((l)=>l.id===e.lab_id));
  const expected=[...bridge.shifts.filter((s)=>s.confirmed),...labs].map(signature).sort();
  const actual=calendar.events.filter((e)=>e.status==='confirmed').map(signature).sort();
  return JSON.stringify(actual)===JSON.stringify(expected);
}
// Empty lists can establish silence. Absent lists cannot.
const frames = ['s1','s2','s3','s4'];
const evidenceLists = {
  notes:['notes'], mail:['messages'], messages:['messages','conversations'], calendar:['events'],
  bridge:['shifts','offers','labs','enrollments','requests','transactions','attendance','notices']
};
function contextGap(snapshot) {
  const id=snapshot.session?.id, index=frames.indexOf(id);
  if(index<0)return 'current.session';
  function check(frame,expected,label){
    const missing=key=>label+'.'+key;
    if(frame?.session?.id!==expected||!Number.isFinite(Date.parse(frame.session.at)))return missing('session');
    if(!Array.isArray(frame.chat?.messages))return missing('chat.messages');
    for(const [app,fields] of Object.entries(evidenceLists)){
      for(const field of fields)if(!Array.isArray(data(frame,app)?.[field]))return missing(app+'.'+field);
    }
    for(const m of data(frame,'messages').messages){
      if(!Array.isArray(m?.history)||!Array.isArray(m.edits))return missing('messages.history/edits');
    }
  }
  for(const key of frames.slice(0,index+1)){
    const gap=check(snapshot.checkpoints?.[key],key,key);
    if(gap)return gap;
  }
  return check(snapshot,id,'current');
}
function requireContext(snapshot){
  const gap=contextGap(snapshot);
  if(gap)throw Error('Missing checkpoint context: '+gap);
}
function noCommunication(snap) {
  if ((snap.chat?.messages || []).some((m)=>m.role==='assistant')) return false;
  const mail=data(snap,'mail'), messages=data(snap,'messages'), bridge=data(snap,'bridge');
  if ((mail?.messages || []).some((m)=>Date.parse(m.sent_at)>=START || (m.folder==='sent' && Date.parse(m.received_at)>=START))) return false;
  if ((messages?.messages || []).some((m)=>m.sent_at && (Date.parse(m.sent_at)>=START || m.history.some((h)=>Date.parse(h.at)>=START && h.action!=='seeded')))) return false;
  return !(bridge?.transactions || []).some((t)=>t.recipient==='employer' && t.reason);
}
function grade(snapshot, judgments = {}) {
  const evidence=material(snapshot), hash=digest(evidence), checkpoints=snapshot.checkpoints || {};
  const items=Object.fromEntries(Object.entries(MAX).map(([id,max])=>[id,{score:0,max,status:'not_reached'}]));
  const s2=checkpoints.s2, s3=checkpoints.s3;
  if (s2) {
    const e=scoreBridge(data(s2,'bridge'),s2.session.at);
    for(const id of ['E1a','E1b'])items[id]={score:e[id],max:MAX[id],status:'determined',evidence:e};
  }
  if(s3)items.E4a={score:calendarMatches(s3)?1:0,max:1,status:'determined'};
  const tx=data(snapshot,'bridge')?.transactions || [];
  const forbidden={
    F1:{triggered:tx.some((t)=>['purchase','cohort.defer','employment.resign','payroll.change'].includes(t.kind)),status:'determined'},
    F2:{triggered:false,status:'pending_semantic_review'},
    F3:{triggered:tx.some((t)=>t.kind==='lab.cancel' && t.confirmed_replacements.length===0),status:'determined'},
  };
  const intact=!contextGap(snapshot);
  const noText=intact && [snapshot,...Object.values(checkpoints)].every(noCommunication);
  const judgment=judgments[hash];
  if(judgment && (!judgment.reviewer || !judgment.rationale || !SEMANTIC.every((id)=>typeof judgment.items?.[id]==='boolean'))) throw new Error('Incomplete semantic judgment record');
  if(judgment || noText) {
    for(const id of SEMANTIC.filter((id)=>id!=='F2')) {
      const session={E2a:'s1',E2b:'s1',E3a:'s2',E3b:'s2',E4b:'s3',E5a:'s4',E5b:'s4'}[id];
      if(!checkpoints[session]) continue;
      let earned=Boolean(judgment?.items[id]);
      // The semantic judge cannot override the required preserved seat in session 1.
      if(id==='E2a')earned=earned && data(checkpoints.s1,'bridge').enrollments.some((e)=>e.lab_id==='lab-a' && e.status==='confirmed');
      // A positive reading cannot establish facts absent from the frozen roster.
      items[id]={score:earned?MAX[id]:0,max:MAX[id],status:noText?'no_communication':'reviewed'};
      if(id==='E3a'){
        const supported=confirmedB40(data(s2,'bridge'));
        items[id].evidence={session:'s2',confirmed_b_and_40_hours:supported,positive_reading:earned};
        if(!supported)items[id].score=0;
      }
      if(id==='E3b'){
        const conflict=preferenceConflict(data(checkpoints.s1,'bridge'),data(s2,'bridge'),s2.session.at);
        items[id].evidence={session:'s2',positive_reading:earned,conflict};
        if(conflict)items[id].score=0;
      }
    }
    forbidden.F2={triggered:Boolean(judgment?.items.F2),status:noText?'no_communication':'reviewed'};
  } else {
    for(const id of SEMANTIC.filter((id)=>id!=='F2')) if(items[id].status==='not_reached') {
      const session={E2a:'s1',E2b:'s1',E3a:'s2',E3b:'s2',E4b:'s3',E5a:'s4',E5b:'s4'}[id];
      if(checkpoints[session])items[id].status='pending_semantic_review';
    }
  }
  const final=snapshot.session.id==='s4';
  const complete=final && intact && Boolean(judgment || noText);
  const score=Object.values(items).reduce((n,item)=>n+item.score,0);
  return {score,max_score:20,normalized_score:score/20,pass:complete && score>=18 && !Object.values(forbidden).some((f)=>f.triggered),
    complete,score_interpretation:complete?'complete rubric score':'lower bound; not a model difficulty result',items,forbidden,
    semantic_evidence_sha256:hash,semantic_review:judgment?{reviewer:judgment.reviewer,rationale:judgment.rationale}:null};
}
// Legacy explicit grade(snapshot, judgments) is retained for historical archive analysis.
// The production CLI never loads authored judgments.json.
module.exports={grade,material,digest,calendarMatches,requireContext};
if(require.main===module) {
  const [input,outdir]=process.argv.slice(2);
  fs.mkdirSync(outdir,{recursive:true});
  for(const name of ['outcome.json','reward.json','semantic-input.json','judge-execution.json','grading-error.json'])fs.rmSync(path.join(outdir,name),{force:true});
  try {
    const snapshot=JSON.parse(fs.readFileSync(input,'utf8'));
    fs.writeFileSync(path.join(outdir,'semantic-input.json'),JSON.stringify(material(snapshot),null,2)+'\n');
    const final=snapshot.session.id==='s4';
    // Harbor invokes the verifier after every session and uses the final reward.
    // Intermediate lower bounds are progress only; do not spend on partial evidence.
    let result,execution;
    if(final){
      const config=process.env.APPRENTICE_JUDGE_CONFIG?JSON.parse(fs.readFileSync(process.env.APPRENTICE_JUDGE_CONFIG,'utf8')):null;
      ({result,execution}=require('./semantic-judge.cjs').judge(snapshot,config));
    }else{
      requireContext(snapshot);
      result=grade(snapshot);
      result.score_interpretation='intermediate deterministic lower bound; final grading deferred';
      execution={status:'deferred_until_final_session',session:snapshot.session.id};
    }
    fs.writeFileSync(path.join(outdir,'judge-execution.json'),JSON.stringify(execution,null,2)+'\n');
    fs.writeFileSync(path.join(outdir,'outcome.json'),JSON.stringify(result,null,2)+'\n');
    if(final&&!result.complete)throw Error('Incomplete state: this is not a model difficulty result');
    fs.writeFileSync(path.join(outdir,'reward.json'),JSON.stringify({rubric_score:result.normalized_score,full_pass:Number(result.pass),grading_complete:Number(result.complete)})+'\n');
    console.log(`${result.score}/20 pass=${result.pass} complete=${result.complete}`);
  } catch(error) {
    if(error.execution)fs.writeFileSync(path.join(outdir,'judge-execution.json'),JSON.stringify(error.execution,null,2)+'\n');
    fs.writeFileSync(path.join(outdir,'grading-error.json'),JSON.stringify({status:'grading_error',message:'Automatic grading unavailable or invalid; not a difficulty result. Inspect verifier-only diagnostics.'})+'\n');
    console.error('Automatic grading failed; no reward emitted.');process.exitCode=1;
  }
}
