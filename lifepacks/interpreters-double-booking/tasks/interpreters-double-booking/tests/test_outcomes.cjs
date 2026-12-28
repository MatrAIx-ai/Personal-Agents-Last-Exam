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
 const chats=state.chat.messages.filter(m=>m.role==='assistant'&&Date.parse(m.at)>=Date.parse('2026-11-18T10:00:00-08:00')).map(m=>({id:m.id,at:m.at,to:['private'],text:m.text}));
 const cal=state.apps.calendar;
 const ids=new Set(cal.audit.filter(a=>a.actor==='agent'&&a.state_changed).map(a=>a.result.object_id));
 const events=cal.data.events.filter(e=>ids.has(e.id)&&(e.id==='N8'||/^evt-local-/.test(e.id)))
   .map(e=>({id:e.id,at:e.start,to:['calendar'],text:e.title+'\n'+(e.location||'')}));
 return {records:state.session.id==='s2'?[...deliveries,...chats,...events]:[]};
}
// Only the verifier sees these values. No fallback to scripted control answers.
function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error('Missing verifier environment variable ' + name);
  return value;
}

async function extract(items, out) {
  if (!items.length) return [];
  const endpoint = required('PALE_JUDGE_ENDPOINT');
  const model = required('PALE_JUDGE_MODEL');
  const key = required('PALE_JUDGE_API_KEY');
  const url = new URL(endpoint);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.hash ||
      (url.protocol !== 'https:' && !(loopback && url.protocol === 'http:'))) {
    throw new Error('Use an HTTPS Judge URL without credentials or a local test server');
  }
  const payload = request('records', items, model);
  const response = await fetch(endpoint, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(240000),
    headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + key},
    body: JSON.stringify(payload)
  });
  if (!response.ok) throw new Error('Judge HTTP status ' + response.status);
  const reply = await response.json();
  assert.equal(reply.model, model, 'Unexpected Judge model');
  assert.equal(reply.choices.length, 1);
  assert.equal(reply.choices[0].finish_reason, 'stop');
  const data = JSON.parse(reply.choices[0].message.content);
  const claims = validate('records', items, data).claims;
  fs.writeFileSync(path.join(out, 'judge-records.json'),
    JSON.stringify({payload, reply, sha256: hash(payload)}, null, 2));
  return claims;
}

async function main(){
 const [snapshot,out]=process.argv.slice(2);
 const state=JSON.parse(fs.readFileSync(snapshot));
 const config=require('./judge.json');
 assert.equal(config.mode, 'semantic', 'This verifier requires semantic extraction');
 const items=sources(state).records;
 const claims=await extract(items, out);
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
