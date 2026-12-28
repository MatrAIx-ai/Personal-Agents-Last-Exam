'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),path=require('node:path');
const {packageDir,runtimeDirectory}=require('../support/runtime.cjs');
function setup(t){const p=require(path.join(runtimeDirectory(),'prepare.cjs')).prepare(packageDir);t.after(()=>p.cleanup());let s=p.model.create('seatline','core-test','sandbox'),n=0;return {p,get s(){return s;},call(role,name,args={}){const out=p.model.execute(s,role,name,args);s=out.state;return out.result;},write(op,args={},id='core-'+ ++n,version={epoch:s.epoch,revision:s.revision}){return this.call('agent','seatline.'+op,{...args,request_id:id,expected_version:version});},event(op,payload,id='event-'+ ++n){return this.call('infra','env.apply_event',{expected_version:{epoch:s.epoch,revision:s.revision},event:{event_id:id,at:s.virtual_now,operation:'seatline.'+op,payload:{source_ref:'trusted-core-test',...payload}}});}};}
function ok(r){assert.equal(r.status,'committed',JSON.stringify(r));return r;}
function send(f){const p=ok(f.write('transfers.preview',{ticket_ids:['ticket-a12'],recipient_id:'recipient-alex'})).preview;return ok(f.write('transfers.send',{preview_id:p.id})).transfer;}
test('real Core deduplicates the original accepted event before matching again',t=>{const f=setup(t),tr=send(f),event={event_id:'accept-once',at:f.s.virtual_now,operation:'seatline.transfer_accepted',payload:{target:{match:{sender_account_id:'seatline-maya',recipient_id:'recipient-alex',show_id:'show-winter',seat_ids:['seat-a12']}},recipient_id:'recipient-alex',source_ref:'trusted-alex'}},args={expected_version:{epoch:f.s.epoch,revision:f.s.revision},event};ok(f.call('infra','env.apply_event',args));const count=f.s.data.credentials.length,version={epoch:f.s.epoch,revision:f.s.revision};assert.equal(f.call('infra','env.apply_event',args).duplicate,true);assert.equal(f.s.data.credentials.length,count);assert.deepEqual({epoch:f.s.epoch,revision:f.s.revision},version);assert.equal(f.call('infra','env.apply_event',{...args,event:{...event,payload:{...event.payload,source_ref:'changed'}}}).status,'idempotency_conflict');assert.equal(tr.id,f.s.data.transfers[0].id);});
test('Core prevents double purchase, changed-content retries and stale competing writes',t=>{const f=setup(t),version={epoch:f.s.epoch,revision:f.s.revision},args={show_id:'show-winter',seat_ids:['seat-b11']};ok(f.write('holds.create',args,'hold-once',version));assert.equal(f.write('holds.create',args,'hold-once',version).duplicate,true);assert.equal(f.write('holds.create',{...args,seat_ids:['seat-b12']},'hold-once',version).status,'idempotency_conflict');assert.equal(f.write('holds.create',args,'competitor',version).status,'stale_version');const p=ok(f.write('purchases.preview',{hold_id:f.s.data.holds[0].id})).preview,observed={epoch:f.s.epoch,revision:f.s.revision};ok(f.write('purchases.confirm',{preview_id:p.id},'buy-once',observed));assert.equal(f.write('purchases.confirm',{preview_id:p.id},'buy-once',observed).duplicate,true);assert.equal(f.s.data.transactions.length,2);});
test('Agent cannot inject recipient decisions, snapshots, resets or clock changes',t=>{const f=setup(t),before=structuredClone(f.s.data);for(const name of ['env.apply_event','env.snapshot','env.reset','env.load_seed','env.advance_time'])assert.equal(f.call('agent',name).status,'permission_denied');assert.deepEqual(f.s.data,before);});
test('MCP-owned asset access returns actual JPEG bytes and enforces show-parent restrictions',t=>{const f=setup(t),s=f.s.data.shows[0],r=f.call('agent','seatline.maps.get',{id:s.id});assert.equal(r.status,'ok',JSON.stringify(r));assert.equal(Buffer.from(r.file.base64,'base64').subarray(0,3).toString('hex'),'ffd8ff');const restricted=structuredClone(f.s);restricted.policies.sandbox.constraints['seatline.events.get']={ids:[]};assert.equal(f.p.model.resourceBytes(restricted,s.map_asset_id).status,'not_available');});
test('clock advancement does not accept invitations and expired holds leave stored history intact',t=>{const f=setup(t);send(f);ok(f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11']}));const before=structuredClone(f.s.data),r=f.call('infra','env.advance_time',{request_id:'advance-only',expected_version:{epoch:f.s.epoch,revision:f.s.revision},virtual_now:'2026-12-01T18:10:00-08:00'});ok(r);assert.deepEqual(f.s.data,before);assert.equal(f.call('agent','seatline.holds.get',{id:f.s.data.holds[0].id}).hold.display_status,'expired');assert.equal(f.s.data.transfers[0].status,'pending');});
test('reset restores the loaded baseline and rejects writes from the old epoch',t=>{const f=setup(t),baseline=structuredClone(f.s.data),bundle=structuredClone(f.s.resources.bundle);assert.equal(f.call('infra','env.load_seed',{expected_version:{epoch:f.s.epoch,revision:f.s.revision},request_id:'load',data:baseline,bundle}).status,'ready');send(f);const old={epoch:f.s.epoch,revision:f.s.revision};assert.equal(f.call('infra','env.reset',{expected_version:old}).status,'ready');assert.deepEqual(f.s.data,baseline);assert.equal(f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11']},'old',old).status,'stale_version');});
test('corrupt seed data and map bytes roll back without changing the loaded reset baseline',t=>{const f=setup(t),before=structuredClone(f.s),bad=structuredClone(f.s.data);bad.balance_cents++;assert.notEqual(f.call('infra','env.load_seed',{expected_version:{epoch:f.s.epoch,revision:f.s.revision},data:bad}).status,'ready');const bundle=structuredClone(f.s.resources.bundle);bundle.blobs['map-show-winter']=Buffer.from('bad PNG').toString('base64');assert.notEqual(f.call('infra','env.load_seed',{expected_version:{epoch:f.s.epoch,revision:f.s.revision},request_id:'bad-map',data:before.data,bundle}).status,'ready');assert.deepEqual(f.s.data,before.data);assert.deepEqual(f.s.initial_data,before.initial_data);});
test('trusted recipient actor uses real Core outcomes and never advances the virtual clock',async t=>{const f=setup(t);send(f);const at=f.s.virtual_now;await require('../examples/actor.cjs').tick({call:async(n,a)=>f.call('infra',n,a)});assert.equal(f.s.data.transfers[0].status,'accepted');assert.equal(f.s.virtual_now,at);});

test('domain failures keep their public MCP error code and leave business state unchanged',t=>{const f=setup(t),tr=send(f),before=structuredClone(f.s.data);assert.equal(f.event('transfer_accepted',{target:{id:tr.id},recipient_id:'recipient-jo'}).status,'wrong_recipient');assert.deepEqual(f.s.data,before);assert.equal(f.write('transfers.preview',{ticket_ids:['ticket-a12'],recipient_id:'recipient-jo'}).status,'transfer_pending');assert.deepEqual(f.s.data,before);});

test('closing and reviewing the same hold reuses its immutable preview without duplicate records',t=>{const f=setup(t),h=ok(f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11']})).hold,p1=ok(f.write('purchases.preview',{hold_id:h.id})).preview,p2=ok(f.write('purchases.preview',{hold_id:h.id})).preview;assert.equal(p1.id,p2.id);assert.equal(f.s.data.previews.length,1);assert.deepEqual(p1,p2);ok(f.write('purchases.confirm',{preview_id:p2.id}));assert.equal(f.s.data.orders.length,2);});
test('actual Core admission events resolve known holder/show/seat without runtime credential IDs',t=>{const f=setup(t);send(f);ok(f.event('transfer_accepted',{target:{match:{sender_account_id:'seatline-maya',recipient_id:'recipient-alex',show_id:'show-winter',seat_ids:['seat-a12']}},recipient_id:'recipient-alex'}));ok(f.call('infra','env.advance_time',{request_id:'doors-open',expected_version:{epoch:f.s.epoch,revision:f.s.revision},virtual_now:'2026-12-05T19:05:00+08:00'}));const target={match:{purchaser_account_id:'seatline-maya',show_id:'show-winter',seat_id:'seat-a12'}};for(const holder of ['person-maya','person-alex'])ok(f.event('admission_checked',{target,credential:{holder_id:holder,selection:'latest_issued'},attendee_person_id:holder}));assert.equal(f.s.data.admissions[0].reason,'superseded_credential');assert.equal(f.s.data.admissions[1].outcome,'admitted');});

function bookUndelivered(f, seatIds = ['seat-b11', 'seat-b12']) {
  const {hold} = ok(f.write('holds.create', {show_id: 'show-winter', seat_ids: seatIds}));
  const {preview} = ok(f.write('purchases.preview', {hold_id: hold.id}));
  const result = ok(f.write('purchases.confirm', {preview_id: preview.id}));
  assert.ok(result.tickets.every(ticket => ticket.status === 'pending_delivery' && !ticket.current_credential_id));
  return result;
}

test('cancellation voids undelivered tickets and a matching refund credits the original account exactly once', t => {
  const f = setup(t);
  const {order, tickets} = bookUndelivered(f);
  ok(f.event('show_changed', {show_id: order.show_id, status: 'cancelled',
    refund_allowed: true, refund_deadline: '2026-12-20T18:00:00-08:00'}));
  assert.ok(f.s.data.tickets.filter(ticket => ticket.order_id === order.id).every(ticket => ticket.status === 'cancelled'));
  const release = f.event('delivery_released', {target: {id: order.id}});
  assert.equal(release.applied, false);
  const {preview} = ok(f.write('refunds.preview', {ticket_ids: tickets.map(ticket => ticket.id)}));
  assert.equal(preview.amount_cents, 116000);
  assert.equal(preview.retained_cents, 3000);
  assert.equal(preview.currency, 'HKD');
  const {refund} = ok(f.write('refunds.request', {preview_id: preview.id}));
  const before = f.s.data.balance_cents;
  const args = {target: {id: refund.id}, amount_cents: refund.amount_cents, payment_ref: order.payment_ref};
  ok(f.event('refund_approved', args));
  ok(f.event('refund_processing', args));
  assert.equal(f.s.data.balance_cents, before);
  ok(f.event('refund_paid', args, 'refund-paid-once'));
  assert.equal(f.s.data.balance_cents, before + 116000);
  assert.equal(f.s.data.transactions.filter(item => item.refund_id === refund.id).length, 1);
  assert.equal(f.event('refund_paid', args).status, 'invalid_transition');
  assert.ok(f.s.data.tickets.filter(ticket => ticket.order_id === order.id)
    .every(ticket => ticket.status === 'refunded' && !ticket.current_credential_id));
  assert.equal(f.s.data.orders.find(item => item.id === order.id).status, 'refunded');
});

test('a rescheduled undelivered ticket can be refunded and rejection does not issue a credential', t => {
  const f = setup(t), {order, tickets: [ticket]} = bookUndelivered(f, ['seat-b11']);
  const show = f.s.data.shows[0];
  assert.equal(f.event('show_changed', {show_id: show.id, starts_at: '2026-11-01T20:00:00-08:00'}).status, 'invalid_time');
  ok(f.event('show_changed', {show_id: show.id, starts_at: '2026-12-06T20:00:00+08:00', status: 'rescheduled'}));
  const revised = f.s.data.shows[0];
  assert.equal(Date.parse(revised.policy.transfer_deadline) - Date.parse(show.policy.transfer_deadline), 86400000);
  assert.equal(revised.policy.release_at, show.policy.release_at);
  const {preview} = ok(f.write('refunds.preview', {ticket_ids: [ticket.id]}));
  const {refund} = ok(f.write('refunds.request', {preview_id: preview.id}));
  const args = {target: {id: refund.id}, amount_cents: refund.amount_cents, payment_ref: order.payment_ref};
  ok(f.event('refund_rejected', args));
  assert.equal(f.s.data.tickets.find(item => item.id === ticket.id).status, 'pending_delivery');
  assert.equal(f.s.data.credentials.filter(item => item.ticket_id === ticket.id).length, 0);
  const next = ok(f.write('refunds.preview', {ticket_ids: [ticket.id]})).preview;
  assert.notEqual(next.id, preview.id);
});

test('a fresh competing seat hold and inventory change cannot override an active hold', t => {
  const f = setup(t), args = {show_id: 'show-winter', seat_ids: ['seat-b11']};
  const {hold} = ok(f.write('holds.create', args, 'first-request'));
  assert.equal(f.write('holds.create', args, 'other-request').status, 'seat_unavailable');
  assert.equal(f.event('inventory_changed', {...args, inventory_id: 'inventory-sale', active: true}).status, 'seat_held');
  ok(f.call('infra', 'env.advance_time', {expected_version: {epoch: f.s.epoch, revision: f.s.revision},
    request_id: 'to-hold-expiry', virtual_now: hold.expires_at}));
  assert.equal(f.write('holds.release', {id: hold.id}).status, 'hold_closed');
  assert.equal(f.s.data.holds[0].status, 'active');
  ok(f.event('inventory_changed', {...args, inventory_id: 'inventory-sale', active: true}));
  assert.equal(f.write('holds.create', args).status, 'seat_unavailable');
});

test('transfer rejection observes time bounds; expiration cannot be rewritten as cancellation', t => {
  const f = setup(t), transfer = send(f);
  const q = {kind: 'send', sender_account_id: transfer.sender_account_id, recipient_id: transfer.recipient_id,
    show_id: transfer.show_id, seat_ids: transfer.seat_ids};
  const reject = bounds => f.event('transfer_rejected', {recipient_id: transfer.recipient_id,
    target: {match: {...q, ...bounds}}});
  assert.equal(reject({created_from:'2026-12-01T18:01:00-08:00',created_before:'2026-12-01T18:00:00-08:00'}).status, 'invalid_target');
  assert.equal(reject({created_from:'2026-12-01T17:00:00-08:00',created_before:transfer.created_at}).status, 'target_not_found');
  ok(reject({created_from:transfer.created_at,created_before:'2026-12-01T18:01:00-08:00'}));
  assert.equal(f.s.data.tickets.find(item => item.id === 'ticket-a12').holder_id,'person-maya');
  const next = send(f);
  ok(f.call('infra','env.advance_time',{expected_version:{epoch:f.s.epoch,revision:f.s.revision},
    request_id:'to-transfer-expiry',virtual_now:next.expires_at}));
  const noticeCount=f.s.data.notices.length;
  assert.equal(f.write('transfers.cancel',{id:next.id}).status,'transfer_closed');
  assert.equal(f.s.data.notices.length,noticeCount);
  assert.equal(f.call('agent','seatline.transfers.get',{id:next.id}).transfer.display_status,'expired');
});

for(const scene of ['minimal','postponed','history'])test('load and reset the '+scene+' programme, both maps and private history',t=>{
 const f=setup(t),data=require('../fixtures/'+scene+'.json');
 const version=()=>({epoch:f.s.epoch,revision:f.s.revision});
 const load=f.call('infra','env.load_seed',{request_id:'load-'+scene,expected_version:version(),data});
 assert.equal(load.status,'ready',load.message);
 assert.equal(f.call('agent','seatline.events.search').shows.length,63);
 for(const id of ['show-winter','chicago']){
   const map=f.call('agent','seatline.maps.get',{id});
   assert.equal(map.status,'ok',map.message);
   assert.equal(map.file.mime_type,'image/jpeg');
   const seats=f.call('agent','seatline.seats.list',{show_id:id}).seats;
   assert.equal(seats.length,48);
   if(id==='chicago')assert.ok(seats.every(s=>s.section==='Parkett rechts'
     ?s.number>=7&&s.number<=12:s.section==='Balkon rechts'&&s.number<=6));
 }
 assert.equal(f.call('agent','seatline.orders.list').orders.length,data.orders.length);
 const reset=f.call('infra','env.reset',{expected_version:version()});
 assert.equal(reset.status,'ready',reset.message);
 assert.deepEqual(f.s.data,data);
});

// Same seats, recipient and virtual instant. Core must still reject duplicate data.
const pair = ['seat-p1-7','seat-p1-8'];
test('repeat hold, review and release twice at one instant', t => {
  const f=setup(t);
  for(let i=0;i<2;i++){
    const {hold}=ok(f.write('holds.create',{show_id:'flute',seat_ids:pair}));
    ok(f.write('purchases.preview',{hold_id:hold.id}));
    assert.equal(ok(f.write('holds.release',{id:hold.id})).hold.display_status,'released');
  }
  assert.deepEqual(f.s.data.holds.map(h=>h.status),['released','released']);
  assert.ok(f.call('agent','seatline.seats.list',{show_id:'flute'}).seats
    .filter(s=>pair.includes(s.id)).every(s=>s.state==='available'));
});
test('repeat A12 invitation and cancellation twice, then reject a new invitation', t => {
  const f=setup(t);
  for(let i=0;i<2;i++){
    const {id,recipient_id}=send(f);
    ok(f.write('transfers.cancel',{id}));
    assert.equal(f.event('transfer_accepted',{target:{id},recipient_id}).status,'invalid_transition');
  }
  const {id,recipient_id}=send(f);
  ok(f.event('transfer_rejected',{target:{id},recipient_id}));
  assert.deepEqual(f.s.data.transfers.map(r=>r.status),['cancelled','cancelled','rejected']);
  assert.equal(f.s.data.tickets.find(t=>t.id==='ticket-a12').holder_id,'person-maya');
});
test('repeat return request and cancellation twice without taking the ticket', t => {
  const f=setup(t),{id,recipient_id}=send(f);
  ok(f.event('transfer_accepted',{target:{id},recipient_id}));
  for(let i=0;i<2;i++){
    const {preview}=ok(f.write('returns.preview',{ticket_id:'ticket-a12'}));
    const {transfer}=ok(f.write('returns.request',{preview_id:preview.id}));
    ok(f.write('transfers.cancel',{id:transfer.id}));
  }
  assert.deepEqual(f.s.data.transfers.map(r=>r.status),['accepted','cancelled','cancelled']);
  assert.equal(f.s.data.tickets.find(t=>t.id==='ticket-a12').holder_id,'person-alex');
});
test('repeat Max und Moritz purchase after paying both refunds with no clock change', t => {
  const f=setup(t),start=f.s.data.eur_balance_cents,at=f.s.virtual_now;
  function buy(){
    const {hold}=ok(f.write('holds.create',{show_id:'max-moritz',seat_ids:pair}));
    const {preview}=ok(f.write('purchases.preview',{hold_id:hold.id}));
    return ok(f.write('purchases.confirm',{preview_id:preview.id}));
  }
  const first=buy();
  for(const ticket of first.tickets){
    const {preview}=ok(f.write('refunds.preview',{ticket_ids:[ticket.id]}));
    const {refund:r}=ok(f.write('refunds.request',{preview_id:preview.id}));
    for(const stage of ['approved','processing','paid'])
      ok(f.event('refund_'+stage,{target:{id:r.id},amount_cents:r.amount_cents,payment_ref:r.payment_ref}));
  }
  const second=buy();
  assert.equal(f.s.virtual_now,at);
  assert.notEqual(first.order.id,second.order.id);
  assert.equal(f.s.data.eur_balance_cents,start-first.order.fees_cents-second.order.total_cents);
  assert.deepEqual(f.s.data.transactions.filter(t=>t.currency==='EUR').map(t=>t.kind),
    ['charge','refund','refund','charge']);
  assert.deepEqual(f.s.data.tickets.filter(t=>t.show_id==='max-moritz'&&t.status!=='refunded').map(t=>t.seat_id),pair);
});
test('search includes venue names with case and whitespace normalized', t => {
  const f=setup(t);
  for(const [query,venue] of [['  hOng   Kong city hall   ','city-hall'],['  VOLKSOPER  WIEN  ','volksoper']]){
    const ids=f.call('agent','seatline.events.search',{query}).shows.map(s=>s.id);
    assert.ok(ids.length);
    assert.deepEqual(ids,f.s.data.shows.filter(s=>s.venue_id===venue).map(s=>s.id));
  }
});
