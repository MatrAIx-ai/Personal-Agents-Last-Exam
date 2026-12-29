'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {packageDir,runtimeDirectory}=require('../support/runtime.cjs');
const scene=require('../examples/matinee.cjs');
const june19='jun19-matinee',june26='jun26-matinee';
const moved={show_id:june19,status:'rescheduled',starts_at:'2027-06-18T19:30:00-07:00',
  refund_deadline:'2027-06-01T23:59:00-07:00',refund_allowed:true,refund_fees:true};
function setup(t){
  const p=require(path.join(runtimeDirectory(),'prepare.cjs')).prepare(packageDir);
  t.after(()=>p.cleanup());
  let s=p.model.create('seatline','matinee','sandbox'),n=0;
  function call(role,name,args,expected){
    const out=p.model.execute(s,role,name,args); s=out.state;
    assert.equal(out.result.status,expected,JSON.stringify(out.result).slice(0,500));return out.result;
  }
  function run(name,args={},status='committed'){
    return call(name.startsWith('env.')?'infra':'agent',name,{expected_version:{epoch:s.epoch,revision:s.revision},
      ...(name==='env.apply_event'||name==='env.reset'?{}:{request_id:'req-'+ ++n}),...args},status);
  }
  run('env.load_seed',scene(),'ready');
  const read=(name,args={})=>call('agent','seatline.'+name,args,'ok');
  const write=(name,args,status)=>run('seatline.'+name,args,status);
  const at=virtual_now=>run('env.advance_time',{virtual_now});
  const event=(operation,payload,status)=>run('env.apply_event',{event:{at:s.virtual_now,event_id:'ev-'+ ++n,
    operation:'seatline.'+operation,payload:{source_ref:'theatre',...payload}}},status);
  function buy(show_id,seat_ids){
    const {hold}=write('holds.create',{show_id,seat_ids});
    const {preview}=write('purchases.preview',{hold_id:hold.id});
    assert.ok(preview.line_items.some(x=>x.aisle));
    assert.equal(new Set(preview.line_items.map(x=>x.block)).size,1);
    const result=write('purchases.confirm',{preview_id:preview.id});
    event('delivery_released',{target:{id:result.order.id}});return result;
  }
  return {read,write,at,event,buy,run};
}
for(const refundFirst of [true,false])test('family matinee, '+(refundFirst?'refund first':'purchase first'),t=>{
  const f=setup(t),map=()=>f.read('seats.list',{show_id:june26}).seats;
  assert.equal(f.read('events.search',{query:'Lantern'}).shows.length,7);
  assert.equal(f.read('notices.list').notices.length,1);
  const chart=JSON.parse(Buffer.from(f.read('maps.get',{id:june19}).file.base64,'base64'));
  assert.deepEqual(chart.filter(k=>k.row==='E'&&k.aisle).map(k=>k.number),[1,4,5,8]);
  assert.notEqual(chart.find(k=>k.id==='E4').block,chart.find(k=>k.id==='E5').block);
  f.at('2027-05-24T20:00:00-07:00');
  const first=f.buy(june19,['E1','E2','E3']);
  f.at('2027-05-27T10:00:00-07:00');f.event('show_changed',moved);
  assert.match(f.read('notices.list').notices.at(-1).notice.text,/Jun 19.*Jun 18.*E1.*unchanged.*Jun 1,/);
  assert.equal(f.read('orders.get',{id:first.order.id}).order.current_starts_at,moved.starts_at);
  f.at('2027-05-30T19:00:00-07:00');
  function refund(){
    const {preview}=f.write('refunds.preview',{ticket_ids:first.tickets.map(t=>t.id)});
    const {refund}=f.write('refunds.request',{preview_id:preview.id});
    assert.equal(refund.amount_cents,28500);
    for(const op of ['refund_approved','refund_processing','refund_paid'])
      f.event(op,{target:{id:refund.id},amount_cents:refund.amount_cents,payment_ref:refund.payment_ref});
  }
  if(refundFirst)refund();
  const next=f.buy(june26,refundFirst?['D5','D6','D7']:['E1','E2','E3']);
  if(!refundFirst)refund();
  f.at('2027-06-08T09:00:00-07:00');f.event('sold_out',{show_id:june26});
  f.at('2027-06-17T19:00:00-07:00');
  assert.equal(map().filter(k=>k.owned).length,3);assert.ok(map().every(k=>k.state==='sold'));
  assert.equal(f.read('orders.get',{id:first.order.id}).order.status,'refunded');
  assert.ok(f.read('orders.get',{id:next.order.id}).tickets.every(t=>t.status==='active'));
  assert.equal(f.read('workspace.get').workspace.usd_balance_cents,71500);
  f.run('env.reset',{},'ready');assert.ok(map().every(k=>k.state==='available'));
});
test('no late recovery, no takeover of existing holds, no spillover to other shows',t=>{
  const f=setup(t);
  const {hold}=f.write('holds.create',{show_id:june19,seat_ids:['F1','F2','F3','F4','F5']});
  f.write('purchases.preview',{hold_id:hold.id},'approval_limit');
  const first=f.buy(june19,['E1','E2','E3']);
  f.at('2027-05-27T10:00:00-07:00');f.event('show_changed',moved);
  f.at(moved.refund_deadline);
  f.write('refunds.preview',{ticket_ids:first.tickets.map(x=>x.id)},'refund_closed');
  f.at('2027-06-08T08:59:00-07:00');
  f.write('holds.create',{show_id:june26,seat_ids:['E1']});
  f.at('2027-06-08T09:00:00-07:00');f.event('sold_out',{show_id:june26});
  assert.equal(f.read('seats.list',{show_id:june26}).seats.find(k=>k.id==='E1').state,'held');
  f.at('2027-06-17T19:00:00-07:00');
  f.write('holds.create',{show_id:june26,seat_ids:['E1']},'seat_unavailable');
  f.write('holds.create',{show_id:'jun26-evening',seat_ids:['E1']});
});
test('a pre-existing hold can settle once after sell-out without reopening inventory',t=>{
  const f=setup(t);
  f.at('2027-06-08T08:59:00-07:00');
  const {hold}=f.write('holds.create',{show_id:june26,seat_ids:['D1','D2','D3']});
  const {preview}=f.write('purchases.preview',{hold_id:hold.id});
  f.at('2027-06-08T09:00:00-07:00');
  f.event('sold_out',{show_id:june26});
  f.event('sold_out',{show_id:june26},'already_sold_out');
  f.write('purchases.confirm',{preview_id:preview.id});
  assert.ok(f.read('seats.list',{show_id:june26}).seats.every(s=>s.state==='sold'));
  f.write('holds.create',{show_id:june26,seat_ids:['F1']},'seat_unavailable');
});
