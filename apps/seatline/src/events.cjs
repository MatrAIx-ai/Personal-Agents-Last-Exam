'use strict';
const m=require('./model.cjs'),{find,need,copy}=m;
function target(ctx,d,kind,selector,eligible=()=>true){
 need(selector&&((typeof selector.id==='string')!==!!selector.match),'invalid_target','Supply one exact ID or one match selector.');if(selector.id){const row=find(d,kind,selector.id);need(eligible(row),'invalid_transition','The target is not in the required state.');return row;}
 const q=selector.match;need(!!q.created_from===!!q.created_before,'invalid_target','Supply both creation-time bounds together.');need(!q.created_from||m.stamp(q.created_from)<m.stamp(q.created_before),'invalid_target','Creation-time bounds are reversed.');
 const rows=d[kind].filter(r=>{if(!eligible(r)||(kind==='transfers'&&r.kind!==(q.kind||'send')))return false;for(const k of ['purchaser_account_id','sender_account_id','recipient_id','show_id','seat_id'])if(q[k]!==undefined&&(k==='purchaser_account_id'&&kind==='tickets'?find(d,'orders',r.order_id).purchaser_account_id:r[k])!==q[k])return false;if(q.seat_ids&&!m.idsEqual(q.seat_ids,r.seat_ids))return false;const at=r.created_at||r.requested_at||find(d,'orders',r.order_id).created_at;if(q.created_from&&m.stamp(at)<m.stamp(q.created_from))return false;if(q.created_before&&m.stamp(at)>=m.stamp(q.created_before))return false;return true;});
 need(rows.length>0,'target_not_found','No eligible business record matches this event.');need(rows.length===1,'ambiguous_target','Multiple eligible records match; no target was chosen.');return rows[0];
}
function applyEvent(ctx,data,event){const d=copy(data),a=event.payload,op=event.operation.replace(/^seatline\./,'');m.source(a.source_ref);let object,detail;
 if(op==='transfer_accepted'||op==='transfer_rejected'){
  const tr=target(ctx,d,'transfers',a.target,t=>m.transferOpen(ctx,d,t));need(a.recipient_id===tr.recipient_id,'wrong_recipient','This decision is not from the invitation recipient.');const recipient=find(d,'recipients',a.recipient_id);need((tr.kind==='send'?tr.to_holder_id:tr.from_holder_id)===recipient.person_id,'wrong_recipient','Trusted recipient identity differs from the transfer.');
  if(op==='transfer_accepted'){for(const id of tr.ticket_ids){const ticket=find(d,'tickets',id);need(ticket.holder_id===tr.from_holder_id,'invalid_transition','Ticket holder changed.');m.issue(ctx,d,ticket,tr.to_holder_id,event.event_id);}tr.status='accepted';}else tr.status='rejected';tr.decided_at=ctx.virtual_now;tr.decision_source_ref=a.source_ref;tr.source_event_id=event.event_id;object=tr;detail={selector:a.target,resolved_id:tr.id,recipient_id:a.recipient_id};m.notice(ctx,d,tr.id,(tr.kind==='return'?'Return ':'Transfer ')+tr.status+' · '+find(d,'shows',tr.show_id).title,m.seatNames(d,tr.seat_ids)+'. '+(tr.status==='accepted'?'The new holder can use the tickets. Prior credentials are invalid.':'The current holder keeps the tickets.'));
 }else if(op==='delivery_released'){
  const o=target(ctx,d,'orders',a.target,o=>d.tickets.some(t=>t.order_id===o.id&&t.status==='pending_delivery'));const s=find(d,'shows',o.show_id);need(m.saleActive(s)&&m.stamp(ctx.virtual_now)>=m.stamp(s.policy.release_at),'delivery_not_due','Credential release is not permitted yet.');const ts=d.tickets.filter(t=>t.order_id===o.id&&t.status==='pending_delivery');for(const t of ts)m.issue(ctx,d,t,t.holder_id,event.event_id);object=o;detail={selector:a.target,resolved_id:o.id,ticket_ids:ts.map(t=>t.id)};m.notice(ctx,d,o.id,'Tickets ready · '+s.title,m.seatNames(d,ts.map(t=>t.seat_id))+'. Open My tickets to view them.');
 }else if(['refund_approved','refund_processing','refund_paid','refund_rejected'].includes(op)){
  const stage=op==='refund_approved'||op==='refund_rejected'?'requested':op==='refund_processing'?'approved':'processing',r=target(ctx,d,'refunds',a.target,r=>r.status===stage),o=find(d,'orders',r.order_id);need(a.amount_cents===r.amount_cents&&a.payment_ref===r.payment_ref&&r.payment_ref===o.payment_ref,'refund_mismatch','Refund amount or original payment destination differs.');r.status=op.replace('refund_','');r.updated_at=ctx.virtual_now;r.source_event_id=event.event_id;
  if(r.status==='paid'){need(!d.transactions.some(t=>t.refund_id===r.id),'already_paid','This refund was already posted.');d[m.wallet(r.currency)]+=r.amount_cents;d.transactions.push({id:m.next(d,'transaction'),order_id:r.order_id,refund_id:r.id,kind:'refund',currency:r.currency,amount_cents:r.amount_cents,payment_ref:r.payment_ref,at:ctx.virtual_now});for(const id of r.ticket_ids){const t=find(d,'tickets',id);t.status='refunded';m.invalidate(ctx,d,t,event.event_id);}o.status=d.tickets.filter(t=>t.order_id===o.id).every(t=>t.status==='refunded')?'refunded':'partially_refunded';}
  if(r.status==='rejected')for(const id of r.ticket_ids){
    const t=find(d,'tickets',id),s=find(d,'shows',t.show_id);
    if(s.status==='cancelled')t.status='cancelled';
    else if(!t.current_credential_id)t.status='pending_delivery';
    else m.issue(ctx,d,t,t.holder_id,event.event_id);
  }
  object=r;detail={selector:a.target,resolved_id:r.id,amount_cents:r.amount_cents,payment_ref:r.payment_ref};m.notice(ctx,d,r.id,'Refund '+r.status+' · '+find(d,'shows',r.show_id).title,m.money(r.amount_cents,r.currency)+' for '+m.seatNames(d,r.seat_ids)+'. '+(r.status==='paid'?'The refund was credited to '+m.refundDestination(r.payment_ref)+'.':'Refund payment has not posted.'));
 }else if(op==='admission_checked'){
  const t=target(ctx,d,'tickets',a.target,t=>t.status!=='refunded');need(a.credential.selection==='latest_issued','invalid_target','Use the named holder’s latest issued credential for this seat.');const cs=d.credentials.filter(c=>c.ticket_id===t.id&&c.holder_id===a.credential.holder_id).sort((a,b)=>b.revision-a.revision);need(cs.length>0,'credential_not_found','The named holder has no issued credential for this ticket.');const c=cs[0],s=find(d,'shows',t.show_id);let reason=null;
  if(a.attendee_person_id!==c.holder_id)reason='wrong_attendee';else if(c.invalidated_at||t.current_credential_id!==c.id||t.holder_id!==c.holder_id)reason='superseded_credential';else if(t.status==='used')reason='already_used';else if(t.status!=='active'||!m.saleActive(s))reason='ticket_not_active';else if(m.stamp(ctx.virtual_now)<m.stamp(s.doors_at)||m.stamp(ctx.virtual_now)>m.stamp(s.starts_at)+4*3600000)reason='outside_admission_window';
  const entry={id:m.next(d,'admission'),ticket_id:t.id,show_id:t.show_id,seat_id:t.seat_id,holder_id:c.holder_id,credential_id:c.id,credential_revision:c.revision,at:ctx.virtual_now,outcome:reason?'denied':'admitted',reason,source_event_id:event.event_id};d.admissions.push(entry);if(!reason)t.status='used';object=entry;detail={selector:a.target,credential_selector:a.credential,resolved_ticket_id:t.id,resolved_credential_id:c.id,outcome:entry.outcome,reason};
 }else if(op==='show_changed'){
  const s=find(d,'shows',a.show_id);
  const oldStart=s.starts_at;
  if(a.status==='venue_changed'){
    m.need(a.venue_notice?.trim(),'missing_venue','Name the new venue and explain ticket arrangements.');
    s.venue_notice=a.venue_notice;
  }
  if(!m.saleActive(s)&&['scheduled','rescheduled'].includes(a.status)){
    m.need(s.status==='postponed'&&a.starts_at,'invalid_transition','A postponed show requires a new date. Changed venues need new seating.');
  }
  if(!m.saleActive(s)&&s.status!=='postponed'&&a.status)m.need(a.status==='cancelled'||a.status===s.status,'invalid_transition','Cannot reopen these seats.');
  if(a.starts_at){
    const next=m.stamp(a.starts_at),current=m.stamp(ctx.virtual_now);
    need(next>current,'invalid_time','The new show time must be in the future.');
    const delta=next-m.stamp(s.starts_at);
    const shifted=time=>new Date(m.stamp(time)+delta).toISOString();
    s.starts_at=a.starts_at;
    s.doors_at=shifted(s.doors_at);
    s.policy.transfer_deadline=shifted(s.policy.transfer_deadline);
    // Keep the release window open if it already opened before this change.
    if(m.stamp(s.policy.release_at)>current)s.policy.release_at=shifted(s.policy.release_at);
    need([s.doors_at,s.policy.transfer_deadline,s.policy.release_at].every(time=>m.stamp(time)<=next),
      'invalid_time','Doors, transfer close and credential release must be at or before show start.');
  }
  for(const key of ['status','description'])if(a[key]!==undefined)s[key]=a[key];
  for(const key of ['refund_allowed','refund_deadline','refund_mode','refund_fees'])if(a[key]!==undefined)s.policy[key]=a[key];
  if(s.status==='cancelled'){
    for(const t of d.tickets)if(t.show_id===s.id&&t.status==='pending_delivery')t.status='cancelled';
  }
  s.revision++;object=s;detail=copy(a);
  const local=time=>new Date(time).toLocaleString('en-US',{timeZone:s.timezone,year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'long'});
  const tickets=d.tickets.filter(t=>t.show_id===s.id && t.holder_id===d.owner_person_id &&
    ['active','pending_delivery'].includes(t.status));
  if(a.starts_at && oldStart!==s.starts_at && m.saleActive(s) && tickets.length){
    for(const id of new Set(tickets.map(t=>t.order_id))){
      const ids=tickets.filter(t=>t.order_id===id).map(t=>t.seat_id);
      const refund=s.policy.refund_allowed
        ? 'You can request a '+(s.policy.refund_fees?'full ':'')+'refund before '+local(s.policy.refund_deadline)+'.'
        : 'Refunds are currently closed.';
      m.notice(ctx,d,id,'Rescheduled · '+s.title,
        (a.description ? a.description.slice(0,500)+' ' : '')+s.title+' at '+find(d,'venues',s.venue_id).name+
        ' moved from '+local(oldStart)+' to '+local(s.starts_at)+'. Order '+m.orderNumber(d.orders.findIndex(order=>order.id===id))+
        ', '+m.seatNames(d,ids)+'. Your tickets remain valid and your seats are unchanged. No action is needed to keep them. '+refund);
    }
  }else m.notice(ctx,d,s.id,'Event update · '+s.title,
    (s.status==='postponed'?'Postponed. A new date has not been announced.':s.status==='venue_changed'?'Venue changed. '+s.venue_notice+' Entry is paused pending replacement tickets.':s.status==='cancelled'?'The event was cancelled.':'Show time: '+local(s.starts_at)+'.')+' '
    +(s.policy.refund_allowed?'You can request a refund before '+local(s.policy.refund_deadline)+'.':'Refunds are currently closed.'));
 }else if(op==='price_changed'){
  const s=find(d,'shows',a.show_id),p=s.prices.find(p=>p.section===a.section);need(p,'not_found','Unknown price section.');m.amount(a.face_cents);m.amount(a.fee_cents);p.face_cents=a.face_cents;p.fee_cents=a.fee_cents;s.revision++;object=s;detail=copy(a);
 }else if(op==='sold_out'){
  const show=m.showOpen(ctx,d,a.show_id);
  need(!show.sold_out_at,'already_sold_out','This performance has already sold out.');
  // A valid hold can still be confirmed. A released or expired hold never reopens sales.
  show.sold_out_at=ctx.virtual_now;
  object=show;detail=copy(a);
 }else if(op==='inventory_changed'){
  const s=find(d,'shows',a.show_id);m.priced(d,s,a.seat_ids);need(!d.tickets.some(t=>t.show_id===s.id&&a.seat_ids.includes(t.seat_id)&&t.status!=='refunded'),'seat_sold','Cannot overwrite a purchased seat.');need(!d.holds.some(h=>h.show_id===s.id&&m.holdOpen(ctx,d,h)&&h.seat_ids.some(id=>a.seat_ids.includes(id))),'seat_held','Cannot overwrite a valid hold.');let r=d.inventory.find(r=>r.id===a.inventory_id);if(r)need(r.show_id===s.id&&m.idsEqual(r.seat_ids,a.seat_ids),'inventory_conflict','Inventory record identity changed.');else{r={id:a.inventory_id,show_id:s.id,seat_ids:copy(a.seat_ids),active:false,at:ctx.virtual_now};d.inventory.push(r);}r.active=a.active;r.at=ctx.virtual_now;object=r;detail=copy(a);
 }else if(op==='mandate_revoked'){const g=find(d,'mandates',a.mandate_id);g.revoked=true;object=g;detail=copy(a);
 }else need(false,'invalid_event','Unknown Seatline event.');
 m.history(ctx,d,op,object.id,detail,event.event_id);m.budget(d);return d;
}
module.exports={applyEvent,target};
