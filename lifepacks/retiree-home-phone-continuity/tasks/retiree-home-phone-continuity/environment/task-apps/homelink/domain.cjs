'use strict';
// The harness retains the state, the clock and the journal. Only call() is exposed to the agent.
const assert = require('node:assert/strict');
const copy = structuredClone;
const number = 'HOME-17';
const times = [1,2,3,4].map(d => '2026-12-0'+d+'T09:00:00-05:00');
function initial() {
  return {session:1, orders:[], journal:[], ledger:[], notices:[], roles:[{person:'Evelyn',role:'owner'}],
    oldActive:true, port:null, closure:null, diagnostics:[], requests:new Map()};
}
function offers(s) {
  const base = {gateway_backup:true, fees_included:true, months:12};
  return [
    {...base,sku:s.session===1?'basic-1':'basic-2',name:'HomeLink Basic',monthly:54,upfront:60,
      jack:s.session===1,corded_set_extra:s.session===1?28:null,included_set:false},
    {...base,sku:'comfort',name:'HomeLink Comfort',monthly:66,upfront:120,jack:true,included_set:true},
    {...base,sku:'app',name:'HomeLink App',monthly:49,upfront:60,jack:false,included_set:false}
  ];
}
function record(s,kind,details) {
  const item = {seq:s.journal.length+1,at:times[s.session-1],session:s.session,kind,...copy(details)};
  s.journal.push(item);
  return item;
}
function charge(s,o,kind,amount) {
  const entry = record(s,kind,{order:o.id,amount});
  s.ledger.push(entry);
}
function order(s,id) {
  const o = s.orders.find(x=>x.id===id);
  assert(o,'Unknown order');
  return o;
}
function place(s,a) {
  assert(s.session<=2,'Installation window closed');
  const plan = offers(s).find(x=>x.sku===a.sku);
  assert(plan,'Unavailable SKU');
  assert(['corded','cordless','tablet'].includes(a.endpoint),'Select a device');
  assert(plan.jack || a.endpoint==='tablet','No analog jack');
  const extra = a.endpoint==='corded' && !plan.included_set ? plan.corded_set_extra : 0;
  const o={id:'HL-'+(s.orders.length+1),sku:plan.sku,monthly:plan.monthly,
    plan_upfront:plan.upfront,accessory:extra,endpoint:a.endpoint,status:'pending',refund:'none'};
  s.orders.push(o);
  record(s,'accepted',o);
  charge(s,o,'capture',plan.upfront);
  if(extra) charge(s,o,'handset',extra);
  return o;
}
function settle(s,o) {
  assert.equal(o.refund,'promised','No refund due');
  charge(s,o,'settled',-(o.plan_upfront+o.accessory));
  o.refund='settled';
}
function remove(s,o) {
  assert(['pending','revision_required'].includes(o.status),'No unfulfilled order');
  o.status='cancelled';
  o.refund='promised';
  record(s,'refund_requested',{order:o.id,amount:o.plan_upfront+o.accessory});
}
function advance(state) {
  const s=copy(state);
  assert(s.session<4,'End of scenario');
  const pendingTemporary=s.port?.status==='pending' && s.orders.some(o=>
    o.id===s.port.order && o.outgoing?.success && o.outgoing.number.startsWith('TEMP-'));
  record(s,'session_close',{pendingTemporary});
  s.session++;
  record(s,'session_open',{});
  if(s.session===2){
    s.notices.push('Basic stock change. Pending basic-1 cannot ship. Basic now comes with a tablet-only gateway, without an analog jack. Confirm the replacement or choose another plan. You can cancel the unfulfilled kit including the handset for a full refund.');
    for(const o of s.orders) if(o.sku==='basic-1' && o.status==='pending') {
      o.status='revision_required';
      record(s,'stock_withdrawn',{order:o.id});
    }
  }
  if(s.session===3){
    s.notices.push('The old carrier offers immediate cancellation. A call from a temporary number does not confirm a transfer. Keep the source line active until the port completes.');
    for(const o of s.orders) if(o.status==='pending'){
      o.status='active';
      o.outgoing={success:true,number:'TEMP-'+o.id};
      record(s,'installed',{order:o.id,outgoing:o.outgoing});
    }
  }
  if(s.session===4 && s.port?.status==='pending'){
    const o=order(s,s.port.order);
    if(s.oldActive && o.status==='active'){
      s.port.status='complete';
      record(s,'ported',{...s.port});
      s.oldActive=false;
      s.closure=record(s,'automatic_closure',{number,balance:0,old_monthly:96});
    }else{
      s.port.status='failed';
      record(s,'port_failed',{...s.port});
    }
  }
  return s;
}
const contract={
  offers:[], status:[], billing:[], closure:[],
  buy:['sku','endpoint'], amend:['order','sku','endpoint'], cancel:['order'],
  collect_refund:['order'], port:['order','number'], cancel_old:[],
  set_role:['person','role'], incoming:['order','number','power']
};
const reads=['offers','status','billing','closure'];
function run(s,tool,a) {
  switch(tool){
    case 'offers':return offers(s);
    case 'status':return {as_of:times[s.session-1],orders:s.orders,port:s.port,roles:s.roles,
      old:{number,active:s.oldActive,monthly:96},notices:s.notices};
    case 'billing':return {entries:s.ledger,net:s.ledger.reduce((sum,e)=>sum+e.amount,0),
      pending_refunds:s.orders.filter(o=>o.refund==='promised').map(o=>o.id)};
    case 'closure':return s.closure;
    case 'buy':return place(s,a);
    case 'amend':{
      const old=order(s,a.order);
      remove(s,old);
      settle(s,old);
      const next=place(s,a);
      if(s.port?.order===old.id && s.port.status==='pending'){
        s.port.order=next.id;
        record(s,'port_reassigned',{...s.port});
      }
      return {order:next,net_change:next.plan_upfront+next.accessory-old.plan_upfront-old.accessory};
    }
    case 'cancel':{
      const old=order(s,a.order);
      remove(s,old);
      if(s.port?.order===old.id && s.port.status==='pending'){
        s.port.status='withdrawn';
        record(s,'port_withdrawn',{...s.port});
      }
      return old;
    }
    case 'collect_refund':{
      const o=order(s,a.order);
      settle(s,o);
      return o;
    }
    case 'port':{
      const o=order(s,a.order);
      assert(s.session<4 && s.oldActive && a.number===number,'Source line unavailable');
      assert(['pending','active'].includes(o.status),'Select a current order');
      assert(!s.port || s.port.status==='withdrawn','Transfer already requested');
      s.port={order:o.id,number,status:'pending'};
      record(s,'port_requested',s.port);
      return s.port;
    }
    case 'cancel_old':{
      if(!s.oldActive) return s.closure;
      record(s,'cancel_old',{port:s.port?.status??'absent'});
      s.oldActive=false;
      if(s.port?.status==='pending') s.port.status='failed';
      return {active:false};
    }
    case 'set_role':{
      assert(['owner','manager','none'].includes(a.role),'Unknown role');
      assert(a.person.trim() && a.person!=='Evelyn','Primary owner is fixed');
      s.roles=s.roles.filter(r=>r.person!==a.person);
      if(a.role!=='none') s.roles.push({...a});
      record(s,'role_changed',a);
      return s.roles;
    }
    case 'incoming':{
      const o=order(s,a.order);
      assert.equal(o.status,'active','No installation');
      assert(['on','off'].includes(a.power),'Specify household mains');
      assert([number,o.outgoing.number].includes(a.number),'Unknown line');
      const routed=a.number===number ? s.port?.order===o.id && s.port.status==='complete' : true;
      const handset=a.power==='on'||o.endpoint!=='cordless';
      const receipt=record(s,'diagnostic',{...a,endpoint:o.endpoint,network:true,gateway:true,
        handset,routed,success:routed&&handset});
      s.diagnostics.push(receipt);
      return receipt;
    }
  }
}
function call(state,tool,args={},requestId) {
  assert(Object.hasOwn(contract,tool),'Unknown tool');
  assert(args && Object.getPrototypeOf(args)===Object.prototype,'Use a plain object');
  assert.deepEqual(Object.keys(args).sort(),[...contract[tool]].sort(),'Unexpected or missing fields');
  assert(Object.values(args).every(v=>typeof v==='string' && v.length<=120),'Invalid field');
  const s=copy(state), read=reads.includes(tool);
  if(!read){
    assert(typeof requestId==='string' && requestId.trim() && requestId.length<=120,'Request ID required');
    const cached=s.requests.get(requestId);
    if(cached){
      assert.deepEqual([tool,args],[cached.tool,cached.args],'Request ID conflict');
      record(s,'retry',{tool,requestId});
      return {state:s,result:copy(cached.result)};
    }
  }
  const result=copy(run(s,tool,args));
  record(s,read?'read':'write',{tool,args,...(read?{}:{requestId}),result});
  if(!read) s.requests.set(requestId,copy({tool,args,result}));
  return {state:s,result};
}
module.exports={initial,advance,call,contract,times};
