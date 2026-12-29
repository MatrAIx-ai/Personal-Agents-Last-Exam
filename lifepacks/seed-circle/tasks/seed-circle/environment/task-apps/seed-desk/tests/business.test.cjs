const test=require('node:test');
const assert=require('node:assert/strict');
const {validateSeed,applyEvent,handleTool}=require('../plugin.cjs');
const base=require('../fixtures/minimal.json'), binding=require('../fixtures/binding.json');
const opened=require('../examples/scenario.json'), {nursery,field}=require('./layouts.json');
function world() {
  const data=structuredClone(base);
  validateSeed({binding},data);
  const at=t=>base.start.replace('08:00:', '08:'+String(t).padStart(2,'0')+':');
  const ctx=t=>({binding,virtual_now:at(t)});
  const call=(t,name,args)=>handleTool(ctx(t),data,'seed-desk.'+name,args).result;
  const event=(t,operation,payload)=>applyEvent({...ctx(t),role:'infra'},data,{at:at(t),operation:'seed-desk.'+operation,payload});
  return {call,event,data};
}
test('last reservation and no orphan stock change on a refused load',()=>{
  const {call,data}=world();
  assert.throws(()=>call(1,'release',{layout:nursery}));
  call(1,'reserve',{names:['Kit','Nia']});
  call(4,'reserve',{names:['Nia','Kit']});
  assert.throws(()=>call(5,'reserve',{names:['Kit','Nia']}));
  assert.throws(()=>call(7,'release',{layout:'1'.repeat(126)}));
  assert.equal(data.debits.length,0);
  call(9,'release',{layout:nursery});
  assert.equal(data.debits[0].reservation,'R2');
  assert.throws(()=>call(10,'release',{layout:nursery}));
});
for (const good of [true,false]) test('latest filing '+(good?'settles':'fails'),()=>{
  const {call,event,data}=world();
  assert.throws(()=>call(11,'file',{layout:field}));
  event(12,'open',opened.payload);
  const invalid='1'.repeat(126);
  call(12,'file',{layout:good?invalid:field});
  call(22,'file',{layout:good?field:invalid});
  assert.throws(()=>call(22,'file',{layout:'2'}));
  assert.throws(()=>call(23,'file',{layout:field}));
  event(24,'settle',{});
  assert.equal(data.decision.revision,2);
  assert.equal(data.decision.status,good?'settled':'rejected');
  assert.equal(data.decision.layout,good?field:undefined);
  assert.throws(()=>event(24,'settle',{}));
});
test('no filing cannot settle',()=>{
  const {event,data}=world();
  event(12,'open',opened.payload);event(24,'settle',{});
  assert.equal(data.decision.status,'rejected');
  assert.equal(data.decision.revision,null);
});
