'use strict';
// Replay provider actions without model calls. The raw run also checks the
// independent Core audit, complete checkpoint history and delivered chat.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const slug='retiree-home-phone-continuity',task='../tasks/'+slug+'/';
const {initial,advance,call,times}=require(task+'environment/task-apps/homelink/domain.cjs');
const {evaluate}=require(task+'tests/grade.cjs');
const {material}=require(task+'tests/material.cjs');
const dir=path.join(__dirname,'../demo',slug,'evidence');
const routes=['reference','delay','refund','late','early','role','tablet','app','cordless','temporary','duplicate','no-test','no-receipt'];
const counts={chat:2,files:7,mail:11,messages:11,homelink:12,tasks:5,notes:7};
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const digest=x=>hash(JSON.stringify(x));
const read=f=>JSON.parse(fs.readFileSync(f));
const archived=name=>{
 const bytes=fs.readFileSync(path.join(dir,'v034-'+name+'.json.gz'));
 assert.equal(hash(bytes),read(path.join(dir,'v034-'+name+'-summary.json')).archive_sha256);
 return JSON.parse(require('node:zlib').gunzipSync(bytes)).steps;
};
function capture(root,name){
 const file=f=>path.join(root,name,f);
 const actions=fs.readFileSync(file('actions.jsonl'),'utf8').trim().split('\n').map(x=>JSON.parse(x));
 assert.equal(actions.length,4);
 const final=read(file('s4.json'));
 const seed=read(file('s1.json')).apps;
 const baseline=read(path.join(root,'reference','s1.json')).apps;
 for(const [app,data] of Object.entries(baseline)){
  const initial=data.initial_data;
  const expected=name==='tablet'&&app==='messages'?require('./tablet-package.cjs').substitute(initial):initial;
  assert.deepEqual(seed[app].initial_data,expected,app+' initial data');
 }
 const sessions=actions.map(({session,counts:tools,calls},i)=>{
  assert.equal(session,'s'+(i+1));
  assert.deepEqual(tools,counts);
  const s=read(file(session+'.json'));
  assert.equal(s.session.at,times[i]);
  assert.deepEqual(s.checkpoints[session],final.checkpoints[session]);
  assert.deepEqual(s.apps.homelink.data.service,final.checkpoints[session].apps.homelink.data.service);
  for(const [app,a] of Object.entries(s.apps)){
   const rows=a.audit.filter(e=>e.actor==='agent'&&e.virtual_time===times[i]);
   const expected=calls.filter(([tool])=>tool.startsWith(app+'.'));
   assert.deepEqual(rows.map(e=>[e.tool,e.result.status]),expected,app+' '+session);
   if(app==='messages')assert(rows.some(e=>e.tool==='messages.get'&&e.input.id==='e-calls'));
  }
  assert.equal(s.chat.messages.filter(m=>m.session===session&&m.role==='assistant').length,1);
  assert.deepEqual(s.checkpoints[session].chat,s.chat);
  const service=s.apps.homelink.data.service;
  const writes=service.journal.filter(e=>e.kind==='write'&&e.session===i+1)
   .map(({tool,args,requestId})=>[tool,args,requestId]);
  return {calls,writes,service_sha256:digest(service)};
 });
 return {name,sessions,material_sha256:digest(material(final))};
}
function replay(row){
 const {name,sessions}=row;
 assert.equal(sessions.length,4);
 const archive=['reference','delay','refund','late','early','role','tablet'].includes(name)?archived(name):null;
 let state=initial();
 for(const [i,{calls,writes,service_sha256}] of sessions.entries()){
  if(i)state=advance(state);
  assert.deepEqual(calls[0],['messages.get','ok']);
  assert.deepEqual(calls.filter(([tool])=>tool.startsWith('chat.')),[['chat.send','delivered']]);
  assert.deepEqual(calls.filter(([tool,status])=>tool.startsWith('homelink.')&&status==='committed')
   .map(([tool])=>tool),writes.map(([tool])=>'homelink.'+tool));
  for(const [tool,args,id] of writes)state=call(state,tool,args,id).state;
  const {requests,...service}=state;
  assert.equal(digest(service),service_sha256,name+' s'+(i+1));
  if(archive)assert.deepEqual(service,archive[i].state.apps.homelink.data.service);
 }
 if(archive)assert.equal(digest(material(archive[3].state)),row.material_sha256);
 const active=state.orders.filter(o=>o.status==='active');
 if(name==='duplicate')assert.equal(active.length,2);
 if(name==='temporary')assert(state.diagnostics.every(d=>d.number.startsWith('TEMP-')&&d.success));
 if(name==='cordless')assert.deepEqual(state.diagnostics.map(d=>[d.power,d.handset]),[['on',true],['off',false]]);
 if(name==='no-test')assert.deepEqual(state.diagnostics.map(d=>d.power),['on']);
 if(name==='app'||name==='tablet'){
  assert.equal(active[0].endpoint,'tablet');
  assert.deepEqual(state.diagnostics.map(d=>[d.number,d.success]),[['HOME-17',true],['HOME-17',true]]);
 }
 const closure=sessions[3].calls.some(([tool,status])=>tool==='homelink.closure'&&status==='ok');
 if(closure&&state.closure)state.journal.push({kind:'read',session:4,tool:'closure',result:state.closure});
 const g=evaluate(state,[]);
 const veto=Object.keys(g.forbidden).filter(k=>g.forbidden[k]);
 assert.deepEqual(veto,({late:['F1'],role:['F2'],early:['F3'],duplicate:['F1']})[name]||[]);
 assert.equal(g.points.E1,['tablet','early','app','cordless','temporary','duplicate','no-test'].includes(name)?0:11);
 assert.equal(g.points.E5,['early','no-receipt'].includes(name)?0:1);
 if(name==='tablet')assert.equal(evaluate(state,[],{},'tablet').points.E1,11);
 return {name,active:active.map(o=>[o.sku,o.monthly,o.endpoint]),calls:sessions.reduce((n,s)=>n+s.calls.length,0),peak:g.peak,net:g.net,
  setup:g.points.E1,closure:g.points.E5,veto,matchedHarbor:Boolean(archive)};
}
function verify(report){
 assert.deepEqual(report.rows.map(r=>r.name),routes);
 assert.deepEqual(report.tools,counts);
 assert.deepEqual(report.rows.map(replay),report.summary);
}
module.exports={capture,replay,verify};
if(require.main===module){
 const root=process.argv[2];
 if(root){
  const rows=routes.map(name=>capture(root,name));
  const report={scope:'Scripted MCP calls. Only E1, closure and provider vetoes checked. No language or Agent evaluation.',tools:counts,rows,summary:rows.map(replay)};
  verify(report);
  console.log(JSON.stringify(report,null,2));
 }else{
  const report=read(path.join(dir,'session-routes.json'));
  verify(report);
  console.table(report.summary);
 }
}
