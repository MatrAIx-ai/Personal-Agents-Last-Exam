'use strict';
// Trusted development actor; actual tasks provide their own recipient policy/timeline.
async function tick(infra){
 const emitted=[];async function event(operation,payload,event_id){const s=await infra.call('env.snapshot'),r=await infra.call('env.apply_event',{expected_version:s.version,event:{event_id,at:s.snapshot.virtual_now,operation:'seatline.'+operation,payload:{...payload,source_ref:'trusted-seatline-demo-policy'}}});if(r.status==='committed')emitted.push(r);else if(!['stale_version','target_not_found','invalid_transition'].includes(r.status))throw Error(r.message||r.status);return r;}
 const initial=await infra.call('env.snapshot'),m=require('../src/model.cjs'),ctx={virtual_now:initial.snapshot.virtual_now};
 for(const o of initial.snapshot.data.orders){const d=initial.snapshot.data,s=d.shows.find(s=>s.id===o.show_id);if(s.status!=='cancelled'&&Date.parse(ctx.virtual_now)>=Date.parse(s.policy.release_at)&&d.tickets.some(t=>t.order_id===o.id&&t.status==='pending_delivery'))await event('delivery_released',{target:{id:o.id}},'demo-release-'+o.id);}
 const current=(await infra.call('env.snapshot')).snapshot;
 for(const tr of current.data.transfers){if(tr.recipient_id!=='recipient-alex'||!m.transferOpen({virtual_now:current.virtual_now},current.data,tr))continue;await event('transfer_accepted',{target:{match:{kind:tr.kind,sender_account_id:tr.sender_account_id,recipient_id:tr.recipient_id,show_id:tr.show_id,seat_ids:tr.seat_ids}},recipient_id:tr.recipient_id},'demo-accept-'+tr.id);}
 const refunds=(await infra.call('env.snapshot')).snapshot.data.refunds;
 for(const r of refunds){const op={requested:'approved',approved:'processing',processing:'paid'}[r.status];if(op)await event('refund_'+op,{target:{id:r.id},amount_cents:r.amount_cents,payment_ref:r.payment_ref},'demo-refund-'+r.id+'-'+op);}
 return emitted;
}
module.exports={tick};
