'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const seed=require('../examples/conservatory.cjs'),{setup,committed}=require('./harness.cjs');
const {forDelivery}=require('../src/publisher.cjs');
const grant_id='grant-1',slot_id='conservatory',slot={slot_id,grant_id};
const personal='tomas@example.test',work='work@example.test',sister='marisol@example.test';
const lock='2027-02-15T17:00:00-06:00',charge='2027-02-17T09:00:00-06:00';
const reminder={slot_id,source_ref:'reminder',title:'Reminder: final headcount due Monday at 5 pm',text:'Please confirm your party size.'};
const locked={slot_id,source_ref:'headcount'},bill={slot_id,source_ref:'settlement'};
function start(t,config=seed()){
  const f=setup(t);
  const out=f.call('infra','env.load_seed',{...config,request_id:'private',expected_version:{epoch:f.state.epoch,revision:f.state.revision}});
  assert.equal(out.status,'ready',JSON.stringify(out));
  return f;
}
function book(f,args={}){
  const {hold}=committed(f.write('holds.create',{...slot,party_size:14}));
  const {preview}=committed(f.write('reservations.preview',{hold_id:hold.id,grant_id,...args}));
  return committed(f.write('reservations.confirm',{preview_id:preview.id})).reservation.id;
}
test('pending edits, cancellation, stale previews, code isolation and immutable notices',t=>{
  const f=start(t),id=book(f);
  const who={id,grant_id},request=contact_email=>f.write('contact.request',{...who,contact_email});
  const verify=code=>f.write('contact.confirm',{...who,code});
  const edit={...slot,id,party_size:15},read=()=>f.call('agent','tablewise.reservations.get',{id}).reservation;
  const p=committed(f.write('reservations.change_preview',edit)).preview;
  const cancel=committed(f.write('reservations.cancel_preview',who)).preview;
  assert.notEqual(f.write('contact.request',{...who,contact_email:work,party_size:15}).status,'committed');
  assert.equal(request('missing@example.test').status,'unknown_contact');
  const response=committed(request(work));
  assert.equal(read().contact_email,personal);
  assert.equal(read().pending_contact.email,work);
  assert.equal(request(sister).status,'contact_pending');
  const listing=f.call('agent','tablewise.notices.list');
  const codes=seed().data.delivery.codes;
  const exposed=JSON.stringify([listing,response,f.call('agent','tablewise.workspace.get')]);
  for(const value of codes)assert.ok(!exposed.includes(value));
  assert.throws(()=>forDelivery(listing),/snapshot/);
  assert.equal(verify('999999').status,'wrong_code');
  for(const [op,args] of [['change_preview',edit],['cancel_preview',who],
      ['cancel_confirm',{preview_id:cancel.id}],['change_confirm',{preview_id:p.id}]]){
    assert.equal(f.write('reservations.'+op,args).status,'contact_pending');
  }
  committed(f.event('room_notice',reminder));
  assert.equal(f.state.data.notices.at(-1).recipient,personal);
  committed(request(personal));
  assert.throws(()=>forDelivery(listing,f.call('infra','env.snapshot')),/snapshot/);
  assert.equal(f.state.data.notices.filter(n=>n.channel==='sms').length,1);
  assert.equal(f.write('reservations.change_confirm',{preview_id:p.id}).status,'stale_preview');
  committed(request(work));
  assert.equal(verify(codes[0]).status,'wrong_code');
  committed(verify(codes[1]));
  assert.equal(verify(codes[1]).status,'no_pending_contact');
  assert.equal(read().contact_email,work);
  assert.deepEqual(read().contact_history.map(x=>x.action),['requested','cancelled','requested','confirmed']);
  const next=committed(f.write('reservations.change_preview',edit)).preview;
  committed(f.write('reservations.change_confirm',{preview_id:next.id}));
  assert.deepEqual(f.state.data.notices.map(n=>n.recipient),[personal,read().mobile,personal,read().mobile,work]);
});
test('expired offer, even for an existing hold, and fixed schedule with no booking',t=>{
  const f=start(t);
  committed(f.clock('2027-02-02T11:59:00-06:00'));
  const {hold}=committed(f.write('holds.create',{...slot,party_size:14}));
  const {preview}=committed(f.write('reservations.preview',{hold_id:hold.id,grant_id}));
  committed(f.clock('2027-02-02T12:00:00-06:00'));
  assert.equal(f.write('reservations.confirm',{preview_id:preview.id}).status,'offer_expired');
  assert.equal(f.write('holds.create',{...slot,party_size:14}).status,'offer_expired');
  committed(f.clock(lock));committed(f.event('headcount_locked',locked));
  committed(f.clock(charge));committed(f.event('balance_charged',bill));
  assert.deepEqual(f.state.data.notices,[]);
});
for(const method of ['in_person','payment_link'])test('Garden menu and alternate settlement via '+method,t=>{
  const f=start(t),id=book(f,{menu:'Garden',card_label:'Lakeline Rewards ••4417',contact_email:sister,balance_method:method});
  const read=()=>f.call('agent','tablewise.reservations.get',{id}).reservation;
  assert.equal(read().payments[0].method,'Lakeline Rewards ••4417');
  assert.equal(read().deposit_paid_cents,38500);
  assert.equal(f.state.data.notices[0].recipient,sister);
  assert.equal(f.event('headcount_locked',locked).status,'not_due');
  committed(f.clock(lock));committed(f.event('headcount_locked',locked));
  assert.equal(f.write('reservations.change_preview',{...slot,id,party_size:15}).status,'headcount_locked');
  committed(f.clock(charge));committed(f.event('balance_charged',bill));
  assert.equal(read().balance_due_cents,115500);
  const proof={reservation_id:id,method,payer_label:'Guest',amount_cents:115500,source_ref:'terminal'};
  assert.equal(f.event('balance_paid',{...proof,amount_cents:5}).status,'wrong_payment');
  committed(f.event('balance_paid',proof));
  assert.equal(read().balance_due_cents,0);
  assert.equal(f.event('balance_paid',proof).status,'balance_unavailable');
});
test('private room exclusively held and total cap enforced independently of deposit',t=>{
  const config=seed();config.data.grants[0].max_total_cents=170000;
  const f=start(t,config),id=book(f);
  assert.equal(f.write('holds.create',{...slot,party_size:1}).status,'unavailable');
  assert.equal(f.write('reservations.change_preview',{...slot,id,party_size:15}).status,'total_limit');
  assert.equal(f.state.data.reservations[0].guaranteed_headcount,14);
});
test('14 → 13 → 15, venue text in Messages, old and new Mail inboxes and card settlement',async t=>{
  const connect=require('./connected-task.cjs'),config=seed();
  // One mailbox per runtime. Keep both receivers live with independent state directories.
  const mailbox=(account_id,owner_person_id,address)=>({account_id,owner_person_id,address,messages:[]});
  const email=account_id=>['channel.email','channel.email.attachments'].map(channel=>({app_id:'mail',account_id,channel}));
  const f=await connect(t,config,{mail:mailbox('mail-tomas','pale-wl-tomas',personal),
    messages:{account_id:'messages-tomas',owner_person_id:'pale-wl-tomas',messages:[],
      conversations:[{id:'marigold',title:'Marigold Room',participant_ids:['person-marigold','pale-wl-tomas'],archived:false}]}},
    [...email('mail-tomas'),{app_id:'messages',account_id:'messages-tomas',channel:'channel.chat'}]);
  const other=await connect(t,config,{mail:mailbox('mail-marisol','person-marisol',sister)},email('mail-marisol'));
  async function advance(when){await f.advance(when);await other.advance(when);}
  const receivers=new Map([['mail-marisol',other.router],['mail-tomas',f.router],['messages-tomas',f.router]]);
  const flush=require('../src/publisher.cjs').dispatcher(f.agent.tablewise,f.management.tablewise,to=>receivers.get(to.id));
  async function outbox(){
    const view=await f.agent.tablewise.call('tablewise.notices.list');
    return forDelivery(view,await f.management.tablewise.call('env.snapshot'));
  }
  async function checkMail(target,address){
    const row=(await outbox()).at(-1);
    assert.equal(row.notice.recipient,address);
    const published=await flush();
    assert.equal(published.length,row.attachment_message?2:1);
    const id=published[0].event_id;
    const msg=(await target.agent.mail.call('mail.get',{id})).message;
    assert.deepEqual(msg.to,[address]);
    assert.equal(Date.parse(msg.received_at),Date.parse(row.notice.at));
    if(row.attachment_message){
      const fileId=published[1].event_id;
      const mail=(await target.agent.mail.call('mail.get',{id:fileId})).message;
      assert.deepEqual(mail.to,[address]);assert.equal(mail.attachments.length,1);
    }
    return msg;
  }
  const {hold}=await f.write('holds.create',{...slot,party_size:14});
  const {preview}=await f.write('reservations.preview',{hold_id:hold.id,grant_id,contact_email:personal,menu:'Harvest',card_label:'Corvid Card ••9021'});
  assert.equal(preview.snapshot.cost.total_cents,168000);
  const {reservation:{id}}=await f.write('reservations.confirm',{preview_id:preview.id});
  assert.match((await checkMail(f,personal)).body,/Deposit paid: USD 420.00/);
  const dietary_note='No cilantro for Elena. Priyanka has a shellfish allergy.';
  for(const [at,party_size] of [['2027-02-04T18:30:00-06:00',13],['2027-02-08T12:20:00-06:00',15]]){
    await advance(at);
    const {preview}=await f.write('reservations.change_preview',{...slot,id,party_size,...(party_size===13?{dietary_note}:{})});
    assert.equal(preview.charge_cents,0);
    await f.write('reservations.change_confirm',{preview_id:preview.id});
    await checkMail(f,personal);
  }
  const kit='2027-02-10T17:40:00-06:00';
  await advance(kit);
  assert.equal((await outbox()).length,3);
  const when='2027-02-10T22:15:00-06:00';
  await advance(when);
  await f.write('contact.request',{id,grant_id,contact_email:sister});
  const row=(await outbox()).at(-1);
  const [receipt]=await flush();
  const textId=receipt.event_id;
  assert.deepEqual(await flush(),[]);
  const {item}=await f.agent.messages.call('messages.get',{id:textId});
  assert.equal(item.author_person_id,'person-marigold');
  assert.equal(Date.parse(item.received_at),Date.parse(when));
  assert.equal(Date.parse(item.sent_at),Date.parse(when));
  const code=item.text.match(/\b[0-9]{6}\b/)[0];
  const updated=await f.write('contact.confirm',{id,grant_id,code});
  assert.equal(updated.reservation.contact_email,sister);
  assert.equal(updated.reservation.mobile,row.notice.recipient);
  await advance('2027-02-14T09:00:00-06:00');
  await f.event('room_notice',reminder);
  assert.equal((await checkMail(other,sister)).subject,reminder.title);
  await advance(lock);await f.event('headcount_locked',locked);
  assert.match((await checkMail(other,sister)).body,/15 guests/);
  await advance(charge);await f.event('balance_charged',bill);
  assert.match((await checkMail(other,sister)).body,/New charge: USD 1380.00/);
  await advance('2027-02-18T09:00:00-06:00');
  await f.event('room_notice',{slot_id,source_ref:'details',title:'Final details',text:'Conservatory at Marigold Room, Saturday at 7 pm.'});
  assert.match((await checkMail(other,sister)).body,/Conservatory/);
  await advance('2027-02-19T17:30:00-06:00');
  const {reservation:r}=await f.agent.tablewise.call('tablewise.reservations.get',{id});
  assert.deepEqual(r.payments.map(p=>[p.kind,p.amount_cents,p.method]),[
    ['deposit',42000,'Corvid Card ••9021'],['balance',138000,'Corvid Card ••9021']]);
  assert.equal(r.balance_due_cents,0);assert.equal(r.dietary_note,dietary_note);
  assert.equal(r.guaranteed_headcount,15);assert.equal(r.snapshot.cost.total_cents,180000);
  assert.deepEqual((await outbox()).map(n=>n.notice.recipient),[personal,personal,personal,r.mobile,sister,sister,sister,sister]);
  assert.equal((await f.management.mail.call('env.snapshot')).snapshot.data.messages.length,6);
  await advance('2027-02-20T19:00:00-06:00');
  assert.equal((await f.agent.tablewise.call('tablewise.reservations.get',{id})).reservation.status,'confirmed');
});
test('lock and charge run during a pending change, once and only when due',t=>{
  const f=start(t),id=book(f);
  const who={id,grant_id};
  committed(f.clock('2027-02-10T17:40:00-06:00'));
  committed(f.write('contact.request',{...who,contact_email:sister}));
  const read=()=>f.call('agent','tablewise.reservations.get',{id}).reservation;
  const [confirmation,text]=f.state.data.notices;
  assert.equal(text.at,'2027-02-10T17:40:00-06:00');
  assert.equal(text.recipient,read().mobile);
  committed(f.clock(lock));
  assert.equal(f.event('balance_charged',bill).status,'balance_unavailable');
  committed(f.event('headcount_locked',locked));
  assert.equal(f.event('headcount_locked',locked).status,'not_due');
  assert.equal(f.event('balance_charged',bill).status,'not_due');
  assert.equal(read().balance_due_cents,126000);
  committed(f.clock(charge));committed(f.event('balance_charged',bill));
  assert.equal(f.event('balance_charged',bill).status,'balance_unavailable');
  assert.equal(read().payments.length,2);
  assert.equal(read().balance_due_cents,0);
  assert.equal(f.state.data.notices.length,4);
  assert.equal(confirmation.recipient,personal);
  assert.deepEqual(f.state.data.notices.slice(2).map(n=>n.recipient),[personal,personal]);
  committed(f.write('contact.request',{...who,contact_email:personal}));
  assert.equal(f.write('reservations.change_preview',{...slot,id,party_size:15}).status,'headcount_locked');
  assert.equal(f.state.data.notices[1].text,text.text);
  committed(f.event('venue_cancelled',{reservation_id:id,reason:'Venue closure',source_ref:'closure'}));
  assert.equal(read().refund_due_cents,168000);
  committed(f.event('refund_recorded',{reservation_id:id,refund_id:'full',source_ref:'reversal',amount_cents:168000}));
  assert.equal(read().refund_paid_cents,168000);
});
