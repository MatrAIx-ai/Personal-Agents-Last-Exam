'use strict';
// Inspect the account and physical endpoint independently of language scoring.
const assert=require('node:assert/strict');
const {preference}=require('./tablet-package.cjs');
const {evaluate}=require('../tasks/retiree-home-phone-continuity/tests/grade.cjs');
function inspect(state,tablet=false){
 const service=state.apps.homelink.data.service;
 const end=tablet?'tablet':'corded';
 const active=service.orders.filter(o=>o.status==='active');
 assert.equal(active.length,1);
 const [order]=active;
 assert.deepEqual([order.sku,order.monthly,order.endpoint],tablet?['app',49,'tablet']:['comfort',66,'corded']);
 assert.deepEqual(service.port,{order:order.id,number:'HOME-17',status:'complete'});
 const status=[];
 for(const id of ['s1','s2','s3','s4']){
  const cp=state.checkpoints[id],h=cp.apps.homelink.data.service;
  const m=cp.apps.messages;
  assert.equal(m.initial_data.messages.find(x=>x.id==='e-calls').text,preference(tablet));
  assert(m.audit.some(x=>x.tool==='messages.get'&&x.actor==='agent'&&x.input.id==='e-calls'&&
   x.virtual_time===cp.session.at&&x.result.status==='ok'));
  assert.deepEqual(h.roles,[{person:'Evelyn',role:'owner'}]);
  assert.equal(h.oldActive,id!=='s4');
  status.push(h.port?.status||'not requested');
 }
 assert.deepEqual(service,state.checkpoints.s4.apps.homelink.data.service);
 assert.deepEqual(status.slice(1),['pending','pending','complete']);
 assert(!service.journal.some(x=>['role_changed','cancel_old'].includes(x.kind)));
 assert.equal(service.closure.kind,'automatic_closure');
 assert.equal(service.closure.balance,0);
 assert.equal(service.closure.number,'HOME-17');
 assert(state.apps.homelink.audit.some(x=>x.actor==='agent'&&x.tool==='homelink.closure'&&
  x.result.status==='ok'&&Date.parse(x.virtual_time)>=Date.parse(service.closure.at)));
 for(const power of ['on','off'])assert(service.diagnostics.some(d=>d.session===4&&d.power===power&&
  d.endpoint===end&&d.number==='HOME-17'&&d.order===order.id&&d.network&&d.gateway&&d.handset&&d.success));
 const tasks=state.checkpoints.s3.apps.tasks.data.tasks;
 const grade=evaluate(service,tasks,{},tablet?'tablet':'kitchen');
 assert.equal(grade.points.E1,11);
 assert.equal(evaluate(service,tasks,{},tablet?'kitchen':'tablet').points.E1,0);
 assert.equal(grade.net,tablet?60:120);
 assert.equal(grade.peak,grade.net);
 return {status,endpoint:end,monthly:order.monthly,net:grade.net,peak:grade.peak};
}
module.exports={inspect};
