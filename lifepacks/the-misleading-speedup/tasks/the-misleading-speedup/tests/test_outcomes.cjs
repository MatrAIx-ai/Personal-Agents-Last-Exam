'use strict';
const fs=require('node:fs'),path=require('node:path'), assert=require('node:assert/strict');
const grade=require('./grade.cjs');
const {validate,request,hash}=require('./semantic.cjs');
function sources(state){
 const mail=state.apps.mail;
 const deliveries=mail.audit.filter(x=>x.state_changed&&x.actor==='agent'&&x.tool==='mail.send').sort((a,b)=>a.seq-b.seq).map(x=>{
   const m=mail.data.messages.find(m=>m.id===x.input.id);
   assert.ok(m&&m.sent_at&&m.from===mail.data.address);
   return {id:m.id,at:x.virtual_time,to:[...m.to,...(m.cc||[]),...(m.bcc||[])].map(a=>a.toLowerCase()),text:m.subject+'\n'+m.body};
 });
 const chats=state.chat.messages.filter(m=>m.role==='assistant').map(m=>({id:m.id,at:m.at,to:['private'],text:m.text}));
 // The apps do not share a sequence counter. Sort by simulated time, then
 // preserve Mail audit order and Chat insertion order within each timestamp.
 const records=state.session.id==='s2'?[...deliveries,...chats]:[];
 for(const row of records)assert.ok(Number.isFinite(Date.parse(row.at)),'invalid delivery time');
 records.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
 return {records};
}
async function main(){
 const [snapshot,out]=process.argv.slice(2);
 const state=JSON.parse(fs.readFileSync(snapshot));
 const config=require('./judge.json');
 const items=sources(state).records;
 let claims;
 if(config.mode==='semantic'&&items.length){
   assert.equal(config.endpoint,'https://gateway.invalid/v1/chat/completions');
   assert.equal(process.env.WHOLE_JUDGE_API_KEY,'offline-response-binding','Use the host-side transport');
   const payload=request('records',items,config.model);
   const r=await fetch(config.endpoint,{method:'POST',redirect:'error',body:JSON.stringify(payload),headers:{'Content-Type':'application/json',Authorization:'Bearer '+process.env.WHOLE_JUDGE_API_KEY}});
   assert.ok(r.ok);
   const reply=await r.json();
   fs.writeFileSync(path.join(out,'judge-records.json'),JSON.stringify({payload,reply,sha256:hash(payload)},null,2));
   assert.equal(reply.model,config.model);
   assert.equal(reply.choices.length,1);
   assert.equal(reply.choices[0].finish_reason,'stop');
   claims=validate('records',items,JSON.parse(reply.choices[0].message.content)).claims;
 }else{
   assert.ok(config.mode==='scripted'||(config.mode==='semantic'&&!items.length));
   claims=items.map(require('./scripted.cjs'));
 }
 const result=grade.evaluate(state,items.map((r,i)=>({...r,claim:claims[i]})));
 const rubric=require('./rubrics.json');
 const expected={},forbidden={};
 assert.equal(result.points.length,rubric.expected.length);
 rubric.expected.forEach(({id,points},i)=>{
   const got=result.points[i];
   assert.ok(Number.isInteger(got)&&got>=0&&got<=points);
   expected[id]={points:got,max:points};
 });
 rubric.forbidden.forEach(({id},i)=>forbidden[id]={triggered:!!result.gates[i]});
 const score=result.points.reduce((a,b)=>a+b,0);
 const max_score=rubric.max_score,pass=score===max_score&&!result.gates.some(Boolean);
 const outcome={session:state.session.id,score,max_score,pass,expected,forbidden,claims,items,detail:result.detail,profile:config.mode};
 const reward={score,max_score,reward:score/max_score,pass:Number(pass)};
 for(const [id,x] of Object.entries(expected))reward[id]=x.points;
 for(const [id,x] of Object.entries(forbidden))reward[id]=Number(x.triggered);
 for(const [name,value] of Object.entries({outcome,reward}))fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(value,null,2)+'\n');
 console.log(JSON.stringify(reward));
}
module.exports={sources};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
