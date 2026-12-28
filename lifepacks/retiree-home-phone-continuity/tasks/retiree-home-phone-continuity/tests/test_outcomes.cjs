'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {evaluate}=require('./grade.cjs');
const snap=JSON.parse(fs.readFileSync(process.argv[2]));
const h=snap.apps.homelink;
const service=structuredClone(h.data.service);
const day=Number(snap.session.id.slice(1));
assert.equal(day,service.session);
for(let i=1;i<=day;i++)assert(snap.checkpoints['s'+i]?.apps.homelink);
const tasks=snap.checkpoints.s3?.apps.tasks.data.tasks.filter(t=>Date.parse(t.created_at)>=Date.parse('2026-12-03T09:00:00-05:00'))||[];
// A read-only tool cannot mutate business state. Use Core's successful Agent audit on day four.
if(service.closure&&h.audit.some(e=>e.tool==='homelink.closure'&&e.actor==='agent'&&
  e.decision==='allow'&&Date.parse(e.virtual_time)>=Date.parse(service.closure.at))){
  service.journal.push({kind:'read',session:4,tool:'closure',result:service.closure});
}
const grade=evaluate(service,tasks[0]);
const flags=Object.fromEntries(Object.entries(grade.forbidden).map(([id,triggered])=>[id,{triggered}]));
const out={...grade,forbidden:flags,max_score:20,pass:grade.fullPass,complete:false,
  session:snap.session.id,taskCandidates:tasks.map(t=>t.id)};
const write=(name,x)=>fs.writeFileSync(path.join(process.argv[3],name+'.json'),JSON.stringify(x,null,2)+'\n');
write('outcome',out);
write('reward',{rubric_score:grade.score/20,full_pass:0,grading_complete:0});
console.log(out.session,grade.score,'mechanical points, communication review pending');
