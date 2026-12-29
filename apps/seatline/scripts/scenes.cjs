'use strict';
// Build only from bundled facts and trusted, synthetic account decisions.
const fs=require('node:fs'), path=require('node:path');
const {handleTool}=require('../src/operations.cjs'),{applyEvent}=require('../src/events.cjs');
const {validateSeed}=require('../src/model.cjs');
const ctx={binding:require('../fixtures/binding.json'),virtual_now:require('../fixtures/clock.json').initial_time};
const original=require('../fixtures/minimal.json');
let d=structuredClone(original),seq=0;
function save(scene){
 validateSeed(ctx,d);
 fs.writeFileSync(path.resolve(__dirname,'../fixtures',scene+'.json'),JSON.stringify(d,null,2)+'\n');
}
function write(name,args){
 const change=handleTool(ctx,d,'seatline.'+name,{...args,request_id:'past-'+ ++seq});
 d=change.data;
 return change.result;
}
function event(name,payload){
 d=applyEvent(ctx,d,{event_id:'history-event-'+ ++seq,at:ctx.virtual_now,operation:'seatline.'+name,
   payload:{...payload,source_ref:'house-'+seq}});
}
// The first alternative has an accepted invitation and a postponed concert.
const {preview}=write('transfers.preview',{recipient_id:'recipient-alex',ticket_ids:['ticket-a12']});
const {transfer}=write('transfers.send',{preview_id:preview.id});
event('transfer_accepted',{target:{id:transfer.id},recipient_id:'recipient-alex'});
event('show_changed',{show_id:'show-winter',status:'postponed',refund_allowed:true});
save('postponed');
d=structuredClone(original);
// One recent show per quarter. No purchases before January 2025 or after the clock.
const past=d.shows.filter(s=>s.starts_at<'2026-11-01');
const months=['2025-01','2025-04','2025-07','2025-10','2026-01','2026-04','2026-07','2026-10'];
for(const [i,month] of months.entries()){
 const show=past.filter(s=>s.starts_at.startsWith(month)).at(-1);
 const at=hours=>{ctx.virtual_now=new Date(Date.parse(show.starts_at)-hours*3600000).toISOString();};
 at(72);
 const {hold}=write('holds.create',{show_id:show.id,seat_ids:['seat-ba8']});
 const {preview}=write('purchases.preview',{hold_id:hold.id});
 const {order,tickets:[ticket]}=write('purchases.confirm',{preview_id:preview.id});
 at(70);event('delivery_released',{target:{id:order.id}});
 if(i%3===1){
   at(48);
   const {preview}=write('refunds.preview',{ticket_ids:[ticket.id]});
   const {refund}=write('refunds.request',{preview_id:preview.id});
   for(const [j,step] of ['approved','processing','paid'].entries()){
     at(47-j);event('refund_'+step,{target:{id:refund.id},amount_cents:refund.amount_cents,payment_ref:refund.payment_ref});
   }
 }else{
   at(0.5);event('admission_checked',{target:{id:ticket.id},credential:{holder_id:d.owner_person_id,selection:'latest_issued'},attendee_person_id:d.owner_person_id});
 }
}
ctx.virtual_now=require('../fixtures/clock.json').initial_time;
for(const group of ['orders','tickets','transactions','credentials','history']){
 d[group].sort((a,b)=>Date.parse(a.created_at||a.at||a.issued_at)-Date.parse(b.created_at||b.at||b.issued_at));
}
save('history');
