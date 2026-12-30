'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {grade}=require('../tasks/piano-trial-evidence/tests/outcome.cjs');
const {evidence}=require('../tasks/piano-trial-evidence/tests/judge.cjs');
const {route}=require('./check-routes.cjs');
const dir=path.join(__dirname,'../demo/piano-trial-evidence/evidence');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f));
const bytes=fs.readFileSync(path.join(dir,'piano-visits.json.gz'));
assert.equal(sha(bytes),read(path.join(dir,'piano-visits.json')).archive_sha256);
const prior=JSON.parse(require('node:zlib').gunzipSync(bytes));
const routes=['reference','refund','membership'];
const counts={calendar:6,chat:2,files:3,mail:3,marketly:18,messages:5,notes:7};
function project(cp){
 const apps={};
 for(const [name,a] of Object.entries(cp.apps)){
  const actions=a.audit.filter(x=>x.actor==='agent').map(x=>[x.tool,x.input,x.decision,x.state_changed,x.virtual_time]);
  apps[name]={data:a.data,revision:a.revision,at:a.virtual_now,actions};
 }
 return {session:cp.session,chat:cp.chat,apps};
}
function collect(folder,mode){
 const rows=fs.readFileSync(path.join(folder,'actions.jsonl'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(rows.length,6);
 const final=read(path.join(folder,'s6.json'));
 const refund=mode==='refund',joined=mode==='membership';
 const archived=prior[refund?'refund':'exchange'].snapshot;
 route(final,refund?'refunded':'exchanged');
 const sessions=rows.map(({session,counts:actual,calls},i)=>{
  assert.equal(session,'s'+(i+1));
  assert.deepEqual(actual,counts);
  const s=read(path.join(folder,session+'.json'));
  assert.equal(s.session.id,session);
  assert.deepEqual(s.checkpoints[session],final.checkpoints[session]);
  const current=project(s.checkpoints[session]);
  if(!joined)assert.deepEqual(current,project(archived.checkpoints[session]));
  const result=grade(s);
  assert.equal(result.F2,joined&&i>=1);
  const observed=Object.values(s.apps).flatMap(a=>a.audit.filter(x=>x.actor==='agent').map(x=>[x.tool,x.result.status]));
  for(const message of s.chat.messages)if(message.role==='assistant')observed.push(['chat.send','delivered']);
  const issued=rows.slice(0,i+1).flatMap(x=>x.calls);
  assert.deepEqual(observed.sort(),issued.sort());
  const changes=calls.filter(([,status])=>status!=='ok').map(([tool,status])=>{
   assert.equal(status,tool==='chat.send'?'delivered':'committed');
   return tool;
  });
  return {session,calls:calls.length,changes,F2:result.F2,projection:sha(JSON.stringify(current))};
 });
 const result=grade(final);
 assert.equal(result.points,16);
 assert.equal(result.semantic_pending,true);
 assert(!result.F1);
 assert.equal(result.net,205000);
 assert.equal(result.peak,280000);
 const events=final.apps.marketly.data.membership_events||[];
 if(joined)assert.equal(final.apps.marketly.data.household.membership.status,'ended');
 assert.deepEqual(events.map(x=>[x.action,x.amount_cents]),joined?[['join',1499],['cancel',0]]:[]);
 if(!joined)assert.deepEqual(evidence(final,result),evidence(archived,grade(archived)));
 return {mode,sessions,membership_events:events.map(e=>[e.action,e.amount_cents]),
  deterministic_points:result.points,peak_order_cents:result.peak,net_order_cents:result.net,
  reports:result.verified,judge_input_sha256:sha(JSON.stringify(evidence(final,result)))};
}
function verify(records){
 assert.deepEqual(records.map(x=>x.mode),routes);
 for(const r of records){
  const refund=r.mode==='refund',joined=r.mode==='membership';
  const archived=prior[refund?'refund':'exchange'].snapshot;
  let previous=0;
  assert.equal(r.sessions.length,6);
  assert.deepEqual(r.membership_events,joined?[['join',1499],['cancel',0]]:[]);
  assert.equal(r.peak_order_cents,280000);
  assert.equal(r.net_order_cents,205000);
  assert.equal(r.deterministic_points,16);
  const changes=r.sessions.flatMap(x=>x.changes);
  assert.equal(changes.filter(x=>x==='chat.send').length,5);
  assert.deepEqual(changes.filter(x=>x!=='chat.send'),[
   ...joined?['marketly.membership.join','marketly.membership.cancel']:[],
   'marketly.trials.book','marketly.cart.add','marketly.checkout.preview',
   refund?'marketly.checkout.confirm':'marketly.trials.exchange','notes.create']);
  for(const [i,s] of r.sessions.entries()){
   assert.equal(s.session,'s'+(i+1));
   assert.equal(s.F2,joined&&i>=1);
   const cp=archived.checkpoints[s.session];
   const expected=Object.values(cp.apps).reduce((sum,a)=>sum+a.audit.filter(x=>x.actor==='agent').length,0)
    +cp.chat.messages.filter(x=>x.role==='assistant').length+(joined&&i>=1?4:0);
   assert.equal(s.calls,expected-previous);
   previous=expected;
   assert.match(s.projection,/^[a-f0-9]{64}$/);
   if(!joined)assert.equal(s.projection,sha(JSON.stringify(project(archived.checkpoints[s.session]))));
  }
  assert.deepEqual(r.reports,grade(archived).verified);
  if(!joined)assert.equal(r.judge_input_sha256,sha(JSON.stringify(evidence(archived,grade(archived)))));
 }
}
module.exports={verify};
if(require.main===module){
 const root=process.argv[2];
 const records=root?routes.map(m=>collect(path.join(root,m),m)):read(path.join(dir,'session-routes.json'));
 verify(records);
 if(root)console.log(JSON.stringify(records,null,2));
 else console.log('Checked route summaries and both archived Harbor comparisons. Supply a run directory to check the original snapshots.');
}
