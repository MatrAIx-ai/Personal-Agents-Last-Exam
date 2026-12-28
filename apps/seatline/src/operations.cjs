'use strict';
const m=require('./model.cjs'),{need,find,copy}=m;
// A hold or invitation may finish and recur at the same virtual instant.
const nextSequence = rows => 1 + Math.max(rows.length, ...rows.map(row => row.sequence || 0));
const normalize = text => text.trim().replace(/\s+/g,' ').toLowerCase();

function refundSelection(ctx, data, ticketIds) {
  const tickets = m.ownTickets(data, ticketIds, {active: false});
  need(new Set(tickets.map(ticket => ticket.order_id)).size === 1,
    'mixed_orders', 'Choose tickets from one order.');
  const show = find(data, 'shows', tickets[0].show_id);
  const order = find(data, 'orders', tickets[0].order_id);
  need(order.purchaser_account_id === data.account_id, 'not_purchaser', 'Only the original purchaser can request a refund.');
  need(m.refundOpen(ctx,show.policy),
    'refund_closed', 'The published refund window is closed.');
  need(!data.transfers.some(transfer => m.transferOpen(ctx, data, transfer)
    && transfer.ticket_ids.some(id => ticketIds.includes(id))),
    'transfer_pending', 'Cancel or resolve the pending invitation first.');
  need(!data.refunds.some(refund => refund.status !== 'rejected' && refund.ticket_ids.some(id => ticketIds.includes(id))),
    'refund_exists', 'A refund already exists for a selected ticket.');
  need(tickets.every(ticket => ['pending_delivery', 'active', 'cancelled'].includes(ticket.status)),
    'ticket_not_refundable', 'A used or refunded ticket cannot be refunded.');
  if (show.policy.refund_mode === 'whole_order') {
    const remaining = data.tickets.filter(ticket => ticket.order_id === order.id && ticket.status !== 'refunded');
    need(m.idsEqual(ticketIds, remaining.map(ticket => ticket.id)),
      'whole_order_required', 'This policy requires all remaining tickets from the order.');
  }
  const allFees = tickets.reduce((sum, ticket) => sum + ticket.fee_cents, 0);
  return {
    ts: tickets, s: show, o: order,
    face: tickets.reduce((sum, ticket) => sum + ticket.face_cents, 0),
    fees: show.policy.refund_fees ? allFees : 0,
    retained: show.policy.refund_fees ? 0 : allFees
  };
}
function orderView(d, order) {
 const show=find(d,'shows',order.show_id);
 return {...copy(order), current_starts_at:show.starts_at, current_status:show.status};
}
function seatChart(ctx,d,show) {
 if (show.map_asset_id) return ctx.assets.read(show.map_asset_id);
 // A task may supply an original structured plan without an image.
 const bytes=Buffer.from(JSON.stringify(m.seats(ctx,d,show.id)));
 return {filename:'seating.json',mime_type:'application/json',base64:bytes.toString('base64'),
   sha256:require('node:crypto').createHash('sha256').update(bytes).digest('hex')};
}
function handleTool(ctx,data,name,args){const d=copy(data),op=name.replace(/^seatline\./,''),a=args;let result;
 if(op==='workspace.get')return {data,result:{workspace:{...m.workspace(ctx,d),owner_name:ctx.binding.people.find(p=>p.person_id===d.owner_person_id)?.name||d.account_id},now:ctx.virtual_now}};
 if(op==='events.search'){
  const query=normalize(a.query||'');
  const shows=d.shows.filter(s=>(!a.category||s.category===a.category) &&
   normalize([s.title,s.artist,s.category,find(d,'venues',s.venue_id).name].join(' ')).includes(query));
  return {data,result:{shows:shows.map(copy)}};
 }
 if(op==='events.get')return {data,result:{show:copy(find(d,'shows',a.id)),venue:copy(find(d,'venues',find(d,'shows',a.id).venue_id))}};
 if(op==='seats.list')return {data,result:{seats:m.seats(ctx,d,a.show_id)}};
 if(op==='policies.get')return {data,result:{policy:copy(find(d,'shows',a.show_id).policy),revision:find(d,'shows',a.show_id).revision}};
 if(op==='maps.get'){const s=find(d,'shows',a.id),v=find(d,'venues',s.venue_id),file=seatChart(ctx,d,s);return {data,result:{file,venue:copy(v)}};}
 if(op==='holds.get')return {data,result:{hold:m.holdView(ctx,d,find(d,'holds',a.id))}};
 if(op==='orders.list')return {data,result:{orders:d.orders.map(o=>orderView(d,o))}};
 if(op==='orders.get')return {data,result:{order:orderView(d,find(d,'orders',a.id)),tickets:d.tickets.filter(t=>t.order_id===a.id).map(t=>m.ticketView(d,t))}};
 if(op==='tickets.list')return {data,result:{tickets:d.tickets.map(t=>m.ticketView(d,t))}};
 if(op==='tickets.get'){const t=find(d,'tickets',a.id);return {data,result:{ticket:m.ticketView(d,t),credentials:d.credentials.filter(c=>c.ticket_id===t.id&&c.holder_id===d.owner_person_id).map(copy)}};}
 if(op==='transfers.list')return {data,result:{transfers:d.transfers.map(t=>m.transferView(ctx,d,t))}};
 if(op==='transfers.get')return {data,result:{transfer:m.transferView(ctx,d,find(d,'transfers',a.id))}};
 if(op==='refunds.list')return {data,result:{refunds:copy(d.refunds)}};
 if(op==='refunds.get')return {data,result:{refund:copy(find(d,'refunds',a.id))}};
 if(op==='notices.list')return {data,result:{notices:d.notices.map(n=>({notice:copy(n),message:m.message(d,n)}))}};
 if(op==='holds.create'){
  const s=m.showOpen(ctx,d,a.show_id);m.mandate(ctx,d,'purchase');m.priced(d,s,a.seat_ids);const available=m.seats(ctx,d,s.id);need(a.seat_ids.every(id=>available.some(k=>k.id===id&&k.state==='available')),'seat_unavailable','A selected seat is sold, held or unavailable.');
  const h={id:m.next(d,'hold'),sequence:nextSequence(d.holds),show_id:s.id,seat_ids:copy(a.seat_ids),created_at:ctx.virtual_now,expires_at:new Date(m.stamp(ctx.virtual_now)+s.policy.hold_minutes*60000).toISOString(),status:'active'};d.holds.push(h);result={hold:m.holdView(ctx,d,h)};
 }else if(op==='holds.release'){const h=find(d,'holds',a.id);need(m.holdOpen(ctx,d,h),'hold_closed','This hold is closed or has expired.');h.status='released';result={hold:m.holdView(ctx,d,h)};
 }else if(op==='purchases.preview'){
  const h=find(d,'holds',a.hold_id);need(m.holdOpen(ctx,d,h),'hold_expired','This seat hold expired or was closed.');const s=m.showOpen(ctx,d,h.show_id),lines=m.priced(d,s,h.seat_ids),face=lines.reduce((n,l)=>n+l.face_cents,0),fees=lines.reduce((n,l)=>n+l.fee_cents,0);
  const opts=m.options(s,h.seat_ids,a.extras,a.attendee_ages);
  result={preview:m.preview(ctx,d,'purchase',s,{...opts,hold_id:h.id,seat_ids:copy(h.seat_ids),line_items:lines,face_cents:face,fees_cents:fees,amount_cents:face+fees+opts.extras_cents,...(a.mandate_id?{mandate_id:a.mandate_id}:{})})};
 }else if(op==='purchases.confirm'){
  const p=m.validPreview(ctx,d,a.preview_id,'purchase'),h=find(d,'holds',p.hold_id),s=m.showOpen(ctx,d,p.show_id);need(m.holdOpen(ctx,d,h),'hold_expired','This hold is no longer valid.');need(m.idsEqual(h.seat_ids,p.seat_ids),'stale_preview','Held seats differ from the reviewed seats.');const available=m.seats(ctx,d,s.id);need(p.seat_ids.every(id=>available.some(x=>x.id===id&&x.state==='held'&&x.hold_id===h.id)),'seat_unavailable','The held inventory changed.');const lines=m.priced(d,s,p.seat_ids);
  const opts=m.options(s,p.seat_ids,p.extras.map(x=>x.name),p.attendee_ages);
  need(m.same(opts.extras,p.extras)&&p.currency===s.currency&&opts.extras_cents+lines.reduce((n,l)=>n+l.face_cents+l.fee_cents,0)===p.amount_cents,'stale_preview','The total changed.');need(d[m.wallet(p.currency)]>=p.amount_cents,'insufficient_funds',m.isCard(d.payment_ref)?'There is not enough available on your card for this order.':'There is not enough in your Seatline balance for this order.');
  const o={...opts,currency:p.currency,id:m.next(d,'order'),purchaser_account_id:d.account_id,show_id:s.id,seat_ids:copy(p.seat_ids),created_at:ctx.virtual_now,face_cents:p.face_cents,fees_cents:p.fees_cents,total_cents:p.amount_cents,payment_ref:d.payment_ref,preview_id:p.id,show_revision:s.revision,policy_snapshot:copy(p.policy_snapshot),status:'purchased'};d.orders.push(o);d[m.wallet(p.currency)]-=p.amount_cents;d.transactions.push({id:m.next(d,'transaction'),order_id:o.id,refund_id:null,kind:'charge',currency:p.currency,amount_cents:p.amount_cents,payment_ref:o.payment_ref,at:ctx.virtual_now});h.status='consumed';p.used_by=o.id;
  for(const line of lines)d.tickets.push({id:m.next(d,'ticket'),order_id:o.id,show_id:s.id,seat_id:line.seat_id,holder_id:d.owner_person_id,status:'pending_delivery',face_cents:line.face_cents,fee_cents:line.fee_cents,created_at:ctx.virtual_now,current_credential_id:null});m.notice(ctx,d,o.id,'Order confirmed · '+s.title,m.seatNames(d,o.seat_ids)+'. Total '+m.money(o.total_cents,o.currency)+'. Your tickets will appear when delivery opens.');result={order:o,tickets:d.tickets.filter(t=>t.order_id===o.id).map(t=>m.ticketView(d,t))};
 }else if(op==='transfers.preview'){
  const ts=m.ownTickets(d,a.ticket_ids),s=m.showOpen(ctx,d,ts[0].show_id),r=find(d,'recipients',a.recipient_id);need(s.policy.transfer_allowed&&m.stamp(ctx.virtual_now)<m.stamp(s.policy.transfer_deadline),'transfer_closed','The published transfer window is closed.');need(r.person_id!==d.owner_person_id,'invalid_recipient','Choose a different recipient.');need(!d.transfers.some(tr=>m.transferOpen(ctx,d,tr)&&tr.ticket_ids.some(id=>a.ticket_ids.includes(id))),'transfer_pending','A live invitation already exists for a selected ticket.');result={preview:m.preview(ctx,d,'transfer',s,{ticket_ids:copy(a.ticket_ids),seat_ids:ts.map(t=>t.seat_id),recipient_id:r.id,expected_holder_id:d.owner_person_id})};
 }else if(op==='transfers.send'){
  const p=m.validPreview(ctx,d,a.preview_id,'transfer'),ts=m.ownTickets(d,p.ticket_ids),s=m.showOpen(ctx,d,p.show_id),r=find(d,'recipients',p.recipient_id);need(s.policy.transfer_allowed&&m.stamp(ctx.virtual_now)<m.stamp(s.policy.transfer_deadline),'transfer_closed','The transfer window closed.');need(!d.transfers.some(tr=>m.transferOpen(ctx,d,tr)&&tr.ticket_ids.some(id=>p.ticket_ids.includes(id))),'transfer_pending','A live invitation already exists.');need(ts.every(t=>!d.refunds.some(r=>r.status!=='rejected'&&r.ticket_ids.includes(t.id))),'refund_pending','A refund exists for these tickets.');const tr={id:m.next(d,'transfer'),sequence:nextSequence(d.transfers),kind:'send',sender_account_id:d.account_id,show_id:s.id,ticket_ids:copy(p.ticket_ids),seat_ids:copy(p.seat_ids),recipient_id:r.id,from_holder_id:d.owner_person_id,to_holder_id:r.person_id,created_at:ctx.virtual_now,expires_at:new Date(Math.min(m.stamp(s.policy.transfer_deadline),m.stamp(ctx.virtual_now)+s.policy.transfer_ttl_minutes*60000)).toISOString(),status:'pending',decided_at:null,decision_source_ref:null,source_event_id:null};d.transfers.push(tr);p.used_by=tr.id;m.notice(ctx,d,tr.id,'Invitation sent · '+s.title,r.name+' can accept '+m.seatNames(d,tr.seat_ids)+'. You hold the tickets until they accept.');result={transfer:m.transferView(ctx,d,tr)};
 }else if(op==='transfers.cancel'){
  m.mandate(ctx,d,'transfer');const t=find(d,'transfers',a.id);need(m.transferOpen(ctx,d,t),'transfer_closed','This invitation is closed or has expired.');t.status='cancelled';t.decided_at=ctx.virtual_now;m.notice(ctx,d,t.id,(t.kind==='return'?'Return request cancelled':'Invitation cancelled')+' · '+find(d,'shows',t.show_id).title,m.seatNames(d,t.seat_ids)+'. The current holder keeps the tickets.');result={transfer:m.transferView(ctx,d,t)};
 }else if(op==='returns.preview'){
  const t=find(d,'tickets',a.ticket_id),s=m.showOpen(ctx,d,t.show_id),r=d.recipients.find(r=>r.person_id===t.holder_id);need(t.holder_id!==d.owner_person_id&&t.status==='active'&&r,'not_returnable','Only an active transferred ticket can be requested back.');need(!d.transfers.some(tr=>m.transferOpen(ctx,d,tr)&&tr.ticket_ids.includes(t.id)),'transfer_pending','There is already a live invitation for this ticket.');result={preview:m.preview(ctx,d,'return',s,{ticket_ids:[t.id],seat_ids:[t.seat_id],recipient_id:r.id,expected_holder_id:t.holder_id})};
 }else if(op==='returns.request'){
  const p=m.validPreview(ctx,d,a.preview_id,'return'),t=find(d,'tickets',p.ticket_ids[0]),s=m.showOpen(ctx,d,p.show_id);need(t.holder_id===p.expected_holder_id&&t.holder_id!==d.owner_person_id&&t.status==='active','stale_preview','Current holder changed.');need(!d.transfers.some(tr=>m.transferOpen(ctx,d,tr)&&tr.ticket_ids.includes(t.id)),'transfer_pending','A live invitation already exists.');const tr={id:m.next(d,'transfer'),sequence:nextSequence(d.transfers),kind:'return',sender_account_id:d.account_id,show_id:s.id,ticket_ids:copy(p.ticket_ids),seat_ids:copy(p.seat_ids),recipient_id:p.recipient_id,from_holder_id:t.holder_id,to_holder_id:d.owner_person_id,created_at:ctx.virtual_now,expires_at:new Date(Math.min(m.stamp(s.starts_at),m.stamp(ctx.virtual_now)+s.policy.transfer_ttl_minutes*60000)).toISOString(),status:'pending',decided_at:null,decision_source_ref:null,source_event_id:null};d.transfers.push(tr);p.used_by=tr.id;m.notice(ctx,d,tr.id,'Return requested · '+s.title,m.seatNames(d,[t.seat_id])+'. The current holder must accept the request.');result={transfer:m.transferView(ctx,d,tr)};
 }else if(op==='refunds.preview'){
  const {ts,s,o,face,fees,retained}=refundSelection(ctx,d,a.ticket_ids);result={preview:m.preview(ctx,d,'refund',s,{order_id:o.id,ticket_ids:ts.map(t=>t.id),seat_ids:ts.map(t=>t.seat_id),face_cents:face,fees_cents:fees,amount_cents:face+fees,extras_cents:o.extras_cents,retained_cents:retained,expected_holder_id:d.owner_person_id})};
 }else if(op==='refunds.request'){
  const p=m.validPreview(ctx,d,a.preview_id,'refund'),{ts,s,o,face,fees}=refundSelection(ctx,d,p.ticket_ids);need(face+fees===p.amount_cents,'stale_preview','Refund terms changed.');const r={currency:o.currency,id:m.next(d,'refund'),order_id:o.id,purchaser_account_id:d.account_id,show_id:s.id,ticket_ids:copy(p.ticket_ids),seat_ids:copy(p.seat_ids),requested_at:ctx.virtual_now,preview_id:p.id,face_cents:face,fees_cents:fees,amount_cents:face+fees,payment_ref:o.payment_ref,status:'requested',updated_at:ctx.virtual_now,source_event_id:null};d.refunds.push(r);for(const t of ts){t.status='refund_pending';m.invalidate(ctx,d,t,'refund-request:'+r.id);}p.used_by=r.id;m.notice(ctx,d,r.id,'Refund requested · '+s.title,m.money(r.amount_cents,r.currency)+' requested for '+m.seatNames(d,r.seat_ids)+'. The refund goes to '+m.refundDestination(r.payment_ref)+' after payment.');result={refund:r};
 }else need(false,'operation_unavailable','Unknown Seatline business operation.');
 const object=result.order||result.transfer||result.refund||result.hold||result.preview;m.history(ctx,d,op,object.id,{request_id:a.request_id,show_id:object.show_id||null});m.budget(d);return {data:d,result};
}
module.exports={handleTool,refundSelection};
