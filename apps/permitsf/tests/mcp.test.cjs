'use strict';
const assert=require('node:assert/strict'),test=require('node:test'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {Client}=require('../../../runtime/client.cjs');
const {event,credentials}=require('./harness.cjs');
const registry=path.join(__dirname,'../registry.json');
test('two real stdio Agent clients race one appointment and invoice in the same sandbox',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'permitsf-race-'));
 const clients=[];
 t.after(async()=>{await Promise.all(clients.map(x=>x.close()));fs.rmSync(dir,{recursive:true,force:true});});
 async function connect(role,run,label){
  const c=new Client('permitsf',role,run,dir,label,{registry,...(role==='infra'?{initialProfile:'sandbox'}:{})});clients.push(c);await c.initialize();return c;
 }
 const inf=await connect('infra','same-run','review-infra');
 const [a,b]=await Promise.all([connect('agent','same-run','agent-one'),connect('agent','same-run','agent-two')]);
 const snap=()=>inf.call('env.snapshot'),v=async()=> (await snap()).version;
 const call=(c,n,arg)=>c.call('permitsf.'+n,arg??{});
 let n=0;
 const write=async(c,name,args={})=>call(c,name,{...args,expected_version:await v(),request_id:'race-test-'+(++n)});
 const apply=async ev=>inf.call('env.apply_event',{expected_version:await v(),event:ev});
 const tools=(await a.request('tools/list')).result.tools;
 assert(tools.some(t=>t.name==='permitsf.records.map')&&!tools.some(t=>t.name.startsWith('env.')));
 assert.equal((await write(a,'account.sign_in',credentials)).status,'committed');
 assert.equal((await write(a,'record.claim',{code:'LOCAL-JUNIPER'})).status,'committed');
 assert.equal((await apply(event('app-5','issued',{at:'2026-12-31T09:00:00-08:00'}))).status,'committed');
 const slotId='slot-jan04-am',ver=await v();
 const winner=await Promise.all([
  call(a,'inspection.schedule',{id:'app-1',slot_id:slotId,expected_version:ver,request_id:'schedule-a'}),
  call(b,'inspection.schedule',{id:'app-5',slot_id:slotId,expected_version:ver,request_id:'schedule-b'}),
 ]);
 assert.deepEqual(winner.map(o=>o.status).sort(),['committed','stale_version']);
 const other=winner[0].status==='committed'?'app-5':'app-1';
 const held=(await snap()).snapshot.data.inspections;assert.equal(held.length,1);assert.equal(held[0].slot_id,slotId);
 assert.equal((await write(b,'inspection.schedule',{id:other,slot_id:slotId})).status,'slot_unavailable');
 const stable=await v();
 const rejectEvent={event_id:'close-occupied',operation:'permitsf.inspection.slot',at:'2026-12-31T09:01:00-08:00',payload:{slot_id:slotId,open:false}};
 assert.equal((await apply(rejectEvent)).status,'invalid_event');assert.deepEqual(await v(),stable);
 assert.equal((await write(a,'inspection.cancel',{id:held[0].id,confirm:true})).status,'committed');
 assert.equal((await apply({...rejectEvent,event_id:'close-free'})).status,'committed');
 assert.equal((await write(b,'inspection.schedule',{id:other,slot_id:slotId})).status,'slot_unavailable');
 const amount={id:'app-2',amount_cents:18600,confirm:true,expected_version:await v()};
 const [p1,p2]=await Promise.all([
  call(a,'payment.record',{...amount,request_id:'pay-a'}),
  call(b,'payment.record',{...amount,request_id:'pay-b'}),
 ]);
 assert.deepEqual([p1.status,p2.status].sort(),['committed','stale_version']);
 const base=(await snap()).snapshot.data;
 assert.equal(base.payments.length,1);
 assert.equal(base.payments[0].amount_cents,18600);
 assert.equal((await write(a,'payment.record',{id:'app-2',amount_cents:18600,confirm:true})).status,'invalid_state');
 const otherAudit=await connect('infra','separate-run','infra-isolated');
 const newRun=await connect('agent','separate-run','agent-isolated');
 assert.equal((await call(newRun,'account.session')).session.signed_in,false);
 assert.equal((await call(newRun,'account.workspace')).status,'not_signed_in');
 assert.equal((await otherAudit.call('env.snapshot')).snapshot.data.payments.length,0);
 assert.equal((await inf.call('env.reset',{expected_version:await v()})).status,'ready');
 const reset=(await snap()).snapshot.data;
 assert.equal(reset.payments.length,0);assert.equal(reset.inspections.length,0);assert.equal(reset.signed_in,false);
 assert(reset.applications.some(x=>x.id==='app-5'&&x.claim_code));
});
