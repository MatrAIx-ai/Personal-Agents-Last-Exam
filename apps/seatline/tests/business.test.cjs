'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{fixture,invitation,match,fails}=require('./support.cjs');
test('reads expose actual state without changing data or another holder’s live credential',()=>{const f=fixture(),before=structuredClone(f.data);f.read('events.search');f.read('workspace.get');assert.deepEqual(f.data,before);const tr=invitation(f);f.event('transfer_accepted',{target:match(tr),recipient_id:tr.recipient_id});const w=f.read('workspace.get').workspace;assert.equal(w.tickets.find(t=>t.id==='ticket-a12').current_credential_id,null);assert.ok(!w.credentials.some(c=>c.holder_id==='person-alex'));});
test('hold expiry is derived without a cleanup event and prevents purchase',()=>{const f=fixture(),h=f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11']}).hold,p=f.write('purchases.preview',{hold_id:h.id}).preview;f.time(h.expires_at);assert.equal(f.read('seats.list',{show_id:'show-winter'}).seats.find(s=>s.id==='seat-b11').state,'available');fails(()=>f.write('purchases.confirm',{preview_id:p.id}),'preview_expired');assert.equal(f.data.orders.length,1);});
test('exact price and fees create one charge and delivery remains pending until an explicit event',()=>{const f=fixture(),h=f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11','seat-b12']}).hold,p=f.write('purchases.preview',{hold_id:h.id}).preview;assert.equal(p.amount_cents,119000);const o=f.write('purchases.confirm',{preview_id:p.id}).order;assert.equal(f.data.balance_cents,362000);assert.equal(f.data.transactions.length,2);assert.ok(f.data.tickets.filter(t=>t.order_id===o.id).every(t=>t.status==='pending_delivery'));fails(()=>f.write('purchases.confirm',{preview_id:p.id}),'invalid_preview');f.event('delivery_released',{target:{match:{purchaser_account_id:'seatline-maya',show_id:'show-winter',seat_ids:o.seat_ids}}});assert.ok(f.data.tickets.filter(t=>t.order_id===o.id).every(t=>t.status==='active'));});
test('price changes and revoked mandate reject confirmation without charge',()=>{const f=fixture(),h=f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11']}).hold,p=f.write('purchases.preview',{hold_id:h.id}).preview;f.event('price_changed',{show_id:'show-winter',section:'Front Stalls',face_cents:12000,fee_cents:1500});fails(()=>f.write('purchases.confirm',{preview_id:p.id}),'stale_preview');const fresh=f.write('purchases.preview',{hold_id:h.id}).preview;f.event('mandate_revoked',{mandate_id:'mandate-main'});fails(()=>f.write('purchases.confirm',{preview_id:fresh.id}),'approval_required');assert.equal(f.data.transactions.length,1);});
test('runtime transfer matching accepts exactly the recipient and invalidates the old credential',()=>{const f=fixture(),tr=invitation(f),before=structuredClone(f.data);fails(()=>f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-jo'}),'wrong_recipient');assert.deepEqual(f.data,before);f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-alex'});const t=f.data.tickets.find(t=>t.id==='ticket-a12');assert.equal(t.holder_id,'person-alex');assert.ok(f.data.credentials.find(c=>c.id==='credential-a12-maya').invalidated_at);assert.equal(f.data.credentials.find(c=>c.id===t.current_credential_id).holder_id,'person-alex');fails(()=>f.write('transfers.cancel',{id:tr.id}),'transfer_closed');});
test('cancel and resend excludes the closed invitation from matching',()=>{const f=fixture(),old=invitation(f);f.write('transfers.cancel',{id:old.id});const current=invitation(f);f.event('transfer_accepted',{target:match(current),recipient_id:'recipient-alex'});assert.equal(f.data.transfers[0].status,'cancelled');assert.equal(f.data.transfers[1].status,'accepted');});
test('missing and ambiguous event targets fail without choosing a record',()=>{const f=fixture();fails(()=>f.event('transfer_accepted',{target:{match:{sender_account_id:'seatline-maya',recipient_id:'recipient-alex',show_id:'show-winter',seat_ids:['seat-a12']}},recipient_id:'recipient-alex'}),'target_not_found');const tr=invitation(f),bad=structuredClone(f.data);bad.transfers.push({...tr,id:'duplicate-pending'});fails(()=>require('../src/events.cjs').applyEvent(f.ctx,bad,{event_id:'ambiguous',operation:'seatline.transfer_accepted',payload:{target:match(tr),recipient_id:'recipient-alex',source_ref:'trusted'}}),'ambiguous_target');fails(()=>require('../src/model.cjs').validateSeed(f.ctx,bad),'invalid_seed');});
test('expiry makes the invitation ineligible without changing stored pending history',()=>{const f=fixture(),tr=invitation(f);f.time(tr.expires_at);assert.equal(f.read('transfers.list').transfers[0].display_status,'expired');assert.equal(f.data.transfers[0].status,'pending');fails(()=>f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-alex'}),'target_not_found');});
test('a return request cannot take a ticket back without the current holder’s separate decision',()=>{const f=fixture(),tr=invitation(f);f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-alex'});const p=f.write('returns.preview',{ticket_id:'ticket-a12'}).preview,r=f.write('returns.request',{preview_id:p.id}).transfer;assert.equal(f.data.tickets[1].holder_id,'person-alex');fails(()=>f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-alex'}),'target_not_found');f.event('transfer_accepted',{target:match(r),recipient_id:'recipient-alex'});assert.equal(f.data.tickets[1].holder_id,'person-maya');assert.equal(f.data.credentials.filter(c=>c.ticket_id==='ticket-a12').length,3);});
test('admission selectors use known holder/show/seat and distinguish invalid sender from valid recipient',()=>{const f=fixture(),tr=invitation(f);f.event('transfer_accepted',{target:match(tr),recipient_id:'recipient-alex'});f.time('2026-12-05T19:05:00+08:00');const target={match:{purchaser_account_id:'seatline-maya',show_id:'show-winter',seat_id:'seat-a12'}};f.event('admission_checked',{target,credential:{holder_id:'person-maya',selection:'latest_issued'},attendee_person_id:'person-maya'});assert.equal(f.data.admissions[0].reason,'superseded_credential');f.event('admission_checked',{target,credential:{holder_id:'person-alex',selection:'latest_issued'},attendee_person_id:'person-alex'});assert.equal(f.data.admissions[1].outcome,'admitted');assert.equal(f.data.tickets[1].status,'used');const other=f.data.credentials.find(c=>c.ticket_id==='ticket-a12'&&c.holder_id==='person-alex');assert.ok(!JSON.stringify(f.read('workspace.get')).includes(other.id));});
test('refund request, approved, processing and paid remain separate; original fees are explicit',()=>{const f=fixture(),r=f.write('refunds.request',{preview_id:f.write('refunds.preview',{ticket_ids:['ticket-a11']}).preview.id}).refund,before=f.data.balance_cents;assert.equal(r.amount_cents,58000);assert.equal(r.fees_cents,0);assert.equal(f.data.tickets[0].status,'refund_pending');for(const stage of ['approved','processing']){f.event('refund_'+stage,{target:{id:r.id},amount_cents:r.amount_cents,payment_ref:r.payment_ref});assert.equal(f.data.balance_cents,before);}f.event('refund_paid',{target:{id:r.id},amount_cents:r.amount_cents,payment_ref:r.payment_ref});assert.equal(f.data.balance_cents,before+58000);assert.equal(f.data.tickets[0].status,'refunded');fails(()=>f.event('refund_paid',{target:{id:r.id},amount_cents:r.amount_cents,payment_ref:r.payment_ref}),'invalid_transition');});
test('wrong refund destination rolls back and the exact deadline rejects a new request',()=>{const f=fixture(),r=f.write('refunds.request',{preview_id:f.write('refunds.preview',{ticket_ids:['ticket-a11']}).preview.id}).refund,before=structuredClone(f.data);fails(()=>f.event('refund_approved',{target:{id:r.id},amount_cents:r.amount_cents,payment_ref:'wrong-payment'}),'refund_mismatch');assert.deepEqual(f.data,before);f.time(f.data.shows[0].policy.refund_deadline);fails(()=>f.write('refunds.preview',{ticket_ids:['ticket-a12']}),'refund_closed');});
test('whole-order policy rejects selecting only one line',()=>{const f=fixture();f.event('show_changed',{show_id:'show-winter',refund_mode:'whole_order'});fails(()=>f.write('refunds.preview',{ticket_ids:['ticket-a11']}),'whole_order_required');assert.equal(f.write('refunds.preview',{ticket_ids:['ticket-a11','ticket-a12']}).preview.amount_cents,116000);});
test('bad history, double ownership and balance mismatch cannot become a seed baseline',()=>{const f=fixture(),m=require('../src/model.cjs');for(const mutate of [d=>d.balance_cents++,d=>d.tickets.push({...d.tickets[0],id:'duplicate-ticket'}),d=>d.credentials[0].holder_id='person-alex']){const bad=structuredClone(f.data);mutate(bad);fails(()=>m.validateSeed(f.ctx,bad),'invalid_seed');}});

test('an insufficient synthetic balance rejects the purchase without a charge or ticket',()=>{const f=fixture();f.data.opening_balance_cents=119000;f.data.balance_cents=0;const h=f.write('holds.create',{show_id:'show-winter',seat_ids:['seat-b11']}).hold,p=f.write('purchases.preview',{hold_id:h.id}).preview,before=structuredClone(f.data);fails(()=>f.write('purchases.confirm',{preview_id:p.id}),'insufficient_funds');assert.deepEqual(f.data,before);});

test('age policy, optional extras and currency-specific approval survive the entire sale and refund',()=>{
 const f=fixture();
 const {hold}=f.write('holds.create',{show_id:'chicago',seat_ids:['seat-p1-7','seat-p1-8']});
 const args={hold_id:hold.id,extras:['Printed programme']};
 fails(()=>f.write('purchases.preview',args),'age_required');
 fails(()=>f.write('purchases.preview',{...args,attendee_ages:[15,17]}),'age_restricted');
 args.attendee_ages=[16,20];
 fails(()=>f.write('purchases.preview',{...args,extras:['Unknown']}),'unknown_extra');
 fails(()=>f.write('purchases.preview',{...args,extras:[...args.extras,...args.extras]}),'duplicate_extra');
 fails(()=>f.write('purchases.preview',{...args,mandate_id:'mandate-main'}),'approval_required');
 const p=f.write('purchases.preview',args).preview;
 assert.equal(p.currency,'EUR');assert.equal(p.amount_cents,24000);
 const {order,tickets}=f.write('purchases.confirm',{preview_id:p.id});
 assert.equal(order.extras_cents,600);assert.equal(f.data.eur_balance_cents,66000);
 const rp=f.write('refunds.preview',{ticket_ids:tickets.map(t=>t.id)}).preview;
 assert.equal(rp.currency,'EUR');assert.equal(rp.amount_cents,22400);assert.equal(rp.extras_cents,600);
 const {refund}=f.write('refunds.request',{preview_id:rp.id});
 for(const stage of ['approved','processing','paid'])f.event('refund_'+stage,{target:{id:refund.id},amount_cents:refund.amount_cents,payment_ref:refund.payment_ref});
 assert.equal(f.data.eur_balance_cents,88400);assert.equal(f.data.balance_cents,481000);
});

test('postponement and relocation pause entry, notify holders and preserve refund options',()=>{
 const f=fixture(),show_id='show-winter';
 f.event('show_changed',{show_id,status:'postponed'});
 assert.match(f.data.notices.at(-1).text,/Postponed/);
 fails(()=>f.write('holds.create',{show_id,seat_ids:['seat-b11']}),'show_closed');
 f.event('show_changed',{show_id,status:'rescheduled',starts_at:'2026-12-06T20:00:00+08:00'});
 fails(()=>f.event('show_changed',{show_id,status:'venue_changed'}),'missing_venue');
 f.event('show_changed',{show_id,status:'venue_changed',venue_notice:'Moved to the Cultural Centre. Check your new seating before travelling.'});
 assert.match(f.data.notices.at(-1).text,/Cultural Centre/);
 assert.equal(f.write('refunds.preview',{ticket_ids:['ticket-a11']}).preview.amount_cents,58000);
 f.time('2026-12-06T19:15:00+08:00');
 f.event('admission_checked',{target:{id:'ticket-a11'},credential:{holder_id:'person-maya',selection:'latest_issued'},attendee_person_id:'person-maya'});
 assert.equal(f.data.admissions.at(-1).reason,'ticket_not_active');
});

test('programme keeps source, time, bounds and all 24 venue months',()=>{
 const {data}=fixture();
 const programme=require('../fixtures/programme.json');
 assert.equal(programme.length,data.shows.length);
 const months=new Set();
 for(const [at,title,prices,url] of programme){
   const s=data.shows.find(x=>x.starts_at===at&&x.title===title);
   assert.equal(s.source_url,url);
   assert.deepEqual(s.published_prices,prices.map(n=>n*100));
   assert.ok(s.prices.every(p=>s.published_prices.includes(p.face_cents)));
   assert.equal(s.currency,at.endsWith('+08:00')?'HKD':'EUR');
   months.add(at.slice(0,7));
 }
 assert.equal(months.size,24);
 assert.equal(data.shows.filter(s=>s.starts_at>'2026-12-01').length,6);
});

test('change notices use the same refund cutoff as preview, including an explicit extension',()=>{
  const show_id='show-winter', starts_at='2026-12-12T20:00:00+08:00';
  for(const [at,open] of [['2026-12-04T19:59:59+08:00',true],
    ['2026-12-04T20:00:00+08:00',false],['2026-12-05T02:30:00-08:00',false]]){
    const f=fixture();
    f.time(at);
    const preview=()=>f.write('refunds.preview',{ticket_ids:['ticket-a11']});
    for(const change of [{status:'rescheduled',starts_at},
      {status:'venue_changed',venue_notice:'Moved to the Cultural Centre.'}]){
      f.event('show_changed',{show_id,...change});
      const text=f.data.notices.at(-1).text;
      if(open){
        assert.match(text,/request a refund before Dec 4/);
        assert.ok(preview().preview.id);
      }else{
        assert.match(text,/Refunds are currently closed\.$/);
        assert.doesNotMatch(text,/request a refund/i);
        fails(preview,'refund_closed');
      }
    }
    f.event('show_changed',{show_id,refund_deadline:'2026-12-09T20:00:00+08:00'});
    assert.match(f.data.notices.at(-1).text,/request a refund before Dec 9/);
    assert.ok(preview().preview.id);
    f.time(new Date(Date.parse(at)+60000).toISOString());
    f.event('show_changed',{show_id,refund_allowed:false});
    assert.match(f.data.notices.at(-1).text,/Refunds are currently closed/);
    fails(preview,'refund_closed');
  }
});
