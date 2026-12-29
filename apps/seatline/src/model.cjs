'use strict';
const crypto=require('node:crypto');
const groups=['venues','seats','shows','recipients','mandates','holds','previews','orders','tickets','credentials','transfers','refunds','transactions','admissions','notices','history','inventory'];
const copy=x=>structuredClone(x),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function need(ok,status,message){if(!ok){const e=Error(message);e.status=status;e.code=status;throw e;}}
function stamp(x){const n=Date.parse(x);need(Number.isFinite(n),'invalid_time','A timestamp with an offset is required.');return n;}
function find(d,group,id){const r=d[group].find(r=>r.id===id);need(r,'not_found',group+' record not found.');return r;}
const money=(cents,currency)=>new Intl.NumberFormat('en-US',{style:'currency',currency}).format(cents/100);
const seatNames=(d,ids)=>ids.map(id=>{const seat=find(d,'seats',id);return seat.section+' '+seat.label;}).join(', ');
const records=d=>groups.flatMap(k=>d[k]);
function next(d,kind){let id;do{id=kind+'-'+d.next_id++;}while(records(d).some(r=>r.id===id));return id;}
const idsEqual=(a,b)=>same([...a].sort(),[...b].sort());
const amount=n=>need(Number.isSafeInteger(n)&&n>=0,'invalid_amount','Amounts must be nonnegative integer minor units.');
function source(value){need(typeof value==='string'&&value.trim().length>0,'missing_source','Trusted decisions need a source reference.');}
function history(ctx,d,operation,object_id,detail,event_id=null){d.history.push({id:next(d,'history'),at:ctx.virtual_now,operation,object_id,actor:event_id?'infra':'agent',event_id,detail:typeof detail==='string'?detail:JSON.stringify(detail)});}
function notice(ctx,d,object_id,title,text){
 if(d.notices.some(item=>item.at===ctx.virtual_now&&item.object_id===object_id&&item.title===title&&item.text===text))return;
 d.notices.push({id:next(d,'notice'),at:ctx.virtual_now,object_id,title,text});
}
function message(d,n){return {specversion:'1.0',id:n.id,source:'urn:pale:app:seatline:account:'+d.account_id,type:'org.pale.mail.notification.v1',time:n.at,datacontenttype:'application/json',dataschema:'urn:pale:email-payload:1',data:{channel:'channel.email',recipient:{kind:'person_ref',id:d.owner_person_id},source_object:{app_id:'seatline',account_id:d.account_id,object_type:'ticketing_record',object_id:n.object_id},content:{title:n.title,body:{format:'text/plain',text:n.text},asset_ids:[]},extensions:[]}};}
const saleActive=s=>['scheduled','rescheduled'].includes(s.status);
const wallet=currency=>currency==='EUR'?'eur_balance_cents':currency==='USD'?'usd_balance_cents':'balance_cents';
function options(s,seatIds,extras=[],ages=[]){
 need(!s.minimum_age||ages.length===seatIds.length,'age_required','Enter one age per seat.');
 need(!ages.length||ages.length===seatIds.length&&ages.every(n=>Number.isInteger(n)&&n>=s.minimum_age&&n<=120),'age_restricted','Check the minimum age for each attendee.');
 need(new Set(extras).size===extras.length,'duplicate_extra','Select an extra only once.');
 const items=extras.map(name=>{
   const item=s.extras.find(x=>x.name===name);
   need(item,'unknown_extra','This extra is not available.');
   return copy(item);
 });
 return {extras:items,extras_cents:items.reduce((n,i)=>n+i.amount_cents,0),attendee_ages:copy(ages)};
}
function showOpen(ctx,d,id){const s=find(d,'shows',id);need(saleActive(s)&&stamp(ctx.virtual_now)<stamp(s.starts_at),'show_closed','This event is not open for sales or transfers.');return s;}
function holdOpen(ctx,d,h){return h.status==='active'&&stamp(ctx.virtual_now)<stamp(h.expires_at)&&saleActive(find(d,'shows',h.show_id))&&stamp(ctx.virtual_now)<stamp(find(d,'shows',h.show_id).starts_at);}
function holdView(ctx,d,h){return {...copy(h),display_status:h.status==='active'&&!holdOpen(ctx,d,h)?'expired':h.status};}
function ticketView(d,t){return {...copy(t),display_status:t.holder_id!==d.owner_person_id&&!['refunded','used'].includes(t.status)?'transferred':t.status,current_credential_id:t.holder_id===d.owner_person_id?t.current_credential_id:null};}
function refundOpen(ctx,policy){
  return policy.refund_allowed && stamp(ctx.virtual_now) < stamp(policy.refund_deadline);
}
function transferOpen(ctx,d,t){return t.status==='pending'&&stamp(ctx.virtual_now)<stamp(t.expires_at)&&saleActive(find(d,'shows',t.show_id))&&t.ticket_ids.every(id=>{const k=find(d,'tickets',id);return k.holder_id===t.from_holder_id&&k.status==='active';});}
function transferView(ctx,d,t){return {...copy(t),display_status:t.status==='pending'&&!transferOpen(ctx,d,t)?'expired':t.status};}
function locationFields(seat) {
 return {row:seat.row,number:seat.number,block:seat.block||seat.section,aisle:seat.aisle===true};
}
function seatView(ctx,d,show_id,seat){const ticket=d.tickets.find(t=>t.show_id===show_id&&t.seat_id===seat.id&&t.status!=='refunded');const hold=d.holds.find(h=>h.show_id===show_id&&h.seat_ids.includes(seat.id)&&holdOpen(ctx,d,h));const blocked=d.inventory.some(i=>i.show_id===show_id&&i.seat_ids.includes(seat.id)&&i.active);return {...copy(seat),...locationFields(seat),state:ticket?'sold':hold?'held':find(d,'shows',show_id).sold_out_at?'sold':blocked?'unavailable':'available',owned:!!ticket&&ticket.holder_id===d.owner_person_id,hold_id:hold?.id||null};}
function seats(ctx,d,show_id){const s=find(d,'shows',show_id);return d.seats.filter(k=>k.venue_id===s.venue_id).map(k=>seatView(ctx,d,s.id,k));}
function priced(d,s,seat_ids){need(seat_ids.length>0&&seat_ids.length<=6&&new Set(seat_ids).size===seat_ids.length,'invalid_selection','Select one to six different seats.');return seat_ids.map(id=>{const seat=find(d,'seats',id);need(seat.venue_id===s.venue_id,'wrong_venue','Seat belongs to another venue.');const price=s.prices.find(p=>p.section===seat.section);need(price,'missing_price','Seat has no published price.');return {seat_id:id,...locationFields(seat),face_cents:price.face_cents,fee_cents:price.fee_cents};});}
function mandate(ctx,d,permission,cost=0,id=null,currency=null){const g=id?find(d,'mandates',id):d.mandates.find(g=>(!currency||currency===g.currency)&&g.person_id===d.owner_person_id&&g.permissions.includes(permission)&&!g.revoked&&stamp(ctx.virtual_now)<stamp(g.expires_at));need(g&&(!currency||currency===g.currency)&&g.person_id===d.owner_person_id&&g.permissions.includes(permission)&&!g.revoked&&stamp(ctx.virtual_now)<stamp(g.expires_at),'approval_required','A current trusted user mandate is required.');if(permission==='purchase')need(cost<=g.max_total_cents,'approval_limit','This purchase exceeds the approved limit.');return g;}
function ownTickets(d,ticket_ids,{active=true}={}){need(ticket_ids.length>0&&new Set(ticket_ids).size===ticket_ids.length,'invalid_selection','Choose different tickets.');const ts=ticket_ids.map(id=>find(d,'tickets',id));need(ts.every(t=>t.holder_id===d.owner_person_id&&(!active||t.status==='active')),'not_holder',active?'Only the current holder can use an active ticket for this action.':'You must hold each ticket to request a refund.');need(new Set(ts.map(t=>t.show_id)).size===1,'mixed_shows','Choose tickets from one show.');return ts;}
function issue(ctx,d,ticket,holder,event_id){if(ticket.current_credential_id){const old=find(d,'credentials',ticket.current_credential_id);old.invalidated_at=ctx.virtual_now;old.invalidated_by=event_id||'purchase';}const c={id:next(d,'credential'),ticket_id:ticket.id,holder_id:holder,revision:Math.max(0,...d.credentials.filter(c=>c.ticket_id===ticket.id).map(c=>c.revision))+1,issued_at:ctx.virtual_now,invalidated_at:null,invalidated_by:null};d.credentials.push(c);ticket.holder_id=holder;ticket.current_credential_id=c.id;ticket.status='active';return c;}
function invalidate(ctx,d,ticket,reason){if(ticket.current_credential_id){const c=find(d,'credentials',ticket.current_credential_id);if(!c.invalidated_at){c.invalidated_at=ctx.virtual_now;c.invalidated_by=reason;}}}
function preview(ctx,d,kind,s,fields={}){const permission=kind==='purchase'?'purchase':kind==='refund'?'refund':'transfer',g=mandate(ctx,d,permission,fields.amount_cents||0,fields.mandate_id,s.currency);const values={kind,show_id:s.id,show_revision:s.revision,mandate_id:g.id,policy_snapshot:copy(s.policy),amount_cents:0,face_cents:0,fees_cents:0,hold_id:null,order_id:null,seat_ids:[],ticket_ids:[],recipient_id:null,expected_holder_id:null,...(kind==='purchase'||kind==='refund'?{currency:s.currency}:{}),...fields};const existing=d.previews.find(p=>!p.used_by&&stamp(ctx.virtual_now)<stamp(p.expires_at)&&Object.entries(values).every(([k,v])=>same(p[k],v)));if(existing)return existing;const p={id:next(d,'preview'),...values,created_at:ctx.virtual_now,expires_at:new Date(stamp(ctx.virtual_now)+5*60000).toISOString(),used_by:null};d.previews.push(p);return p;}
function validPreview(ctx,d,id,kind){const p=find(d,'previews',id);need(p.kind===kind&&!p.used_by,'invalid_preview','This preview is wrong or already used.');need(stamp(ctx.virtual_now)<stamp(p.expires_at),'preview_expired','The preview expired; review a new one.');const s=find(d,'shows',p.show_id);need(s.revision===p.show_revision,'stale_preview','Show, price or policy changed. Review again.');mandate(ctx,d,kind==='purchase'?'purchase':kind==='refund'?'refund':'transfer',p.amount_cents,p.mandate_id,s.currency);return p;}
function budget(d){need(records(d).length<=1200&&d.notices.length<=200&&d.history.length<=500,'capacity_exceeded','This loaded scene reached its declared record capacity; preserve/export it before resetting.');}
// Public numbers follow the append-only order history, never the filtered UI list.
const orderNumber = index => 'SL-' + String(index + 1).padStart(4, '0');
const isCard = ref => ref.startsWith('card-');
const paymentLabel = ref => isCard(ref) ? 'Payment card' : 'Seatline balance';
const refundDestination = ref => isCard(ref) ? 'your original card' : 'your Seatline balance';
function workspace(ctx,d){
 const w=copy(d);
 w.payment_label=paymentLabel(w.payment_ref);
 w.balance_label=isCard(w.payment_ref)?'Available on card':'Seatline balance';
 w.orders.forEach((o,index)=>{
   o.order_number=orderNumber(index);
   o.payment_label=paymentLabel(o.payment_ref);
   o.refund_destination=refundDestination(o.payment_ref);
 });
 w.holds=d.holds.map(h=>holdView(ctx,d,h));w.transfers=d.transfers.map(t=>transferView(ctx,d,t));w.tickets=d.tickets.map(t=>ticketView(d,t));w.credentials=d.credentials.filter(c=>c.holder_id===d.owner_person_id).map(copy);w.admissions=d.admissions.map(a=>a.holder_id===d.owner_person_id?copy(a):{...copy(a),credential_id:null});w.history=w.history.map(h=>{if(h.operation==='admission_checked'){let detail;try{detail=JSON.parse(h.detail);}catch{return {...h,detail:'Admission details unavailable'};}if(detail.credential_selector?.holder_id!==d.owner_person_id){detail.resolved_credential_id=null;h.detail=JSON.stringify(detail);}}return h;});return w;}
function validateSeed(ctx,d){
 const all=records(d),seen=new Set();for(const r of all){need(!seen.has(r.id),'invalid_seed','Record IDs must be unique.');seen.add(r.id);}need(ctx.binding.accounts.some(a=>a.app_id==='seatline'&&a.account_id===d.account_id&&a.owner_person_id===d.owner_person_id),'invalid_seed','Seatline account must match its trusted binding.');
 const hasUSD = d.usd_balance_cents !== undefined || d.usd_opening_balance_cents !== undefined ||
   d.currency==='USD' || [...d.shows,...d.mandates,...d.transactions].some(r=>r.currency==='USD');
 for(const currency of hasUSD ? ['HKD','EUR','USD'] : ['HKD','EUR']){
   const opening=currency==='HKD'?d.opening_balance_cents:currency==='USD'?d.usd_opening_balance_cents:d.eur_opening_balance_cents;
   amount(opening);amount(d[wallet(currency)]);
   let balance=opening;
   for(const t of d.transactions.filter(t=>t.currency===currency)){
     amount(t.amount_cents);
     const o=find(d,'orders',t.order_id);
     need(o.currency===currency&&o.payment_ref===t.payment_ref,'invalid_seed','Payment source mismatch.');
     if(t.kind==='charge')need(o.total_cents===t.amount_cents,'invalid_seed','Charge amount mismatch.');
     else need(find(d,'refunds',t.refund_id).currency===currency,'invalid_seed','Refund currency mismatch.');
     balance+=(t.kind==='refund'?1:-1)*t.amount_cents;
   }
   need(balance===d[wallet(currency)],'invalid_seed','Balance differs from posted charges/refunds.');
 }
 for(const s of d.shows){find(d,'venues',s.venue_id);need(stamp(s.doors_at)<=stamp(s.starts_at),'invalid_seed','Doors must open before the show.');for(const p of s.prices){amount(p.face_cents);amount(p.fee_cents);}}
 for(const r of d.recipients)need(ctx.binding.people.some(p=>p.person_id===r.person_id),'invalid_seed','Recipient identity must be bound.');
 const seatsSold=new Set();for(const t of d.tickets){const o=find(d,'orders',t.order_id),s=find(d,'shows',t.show_id),seat=find(d,'seats',t.seat_id);need(o.show_id===s.id&&o.seat_ids.includes(t.seat_id)&&seat.venue_id===s.venue_id,'invalid_seed','Ticket/order/seat mismatch.');need(ctx.binding.people.some(p=>p.person_id===t.holder_id),'invalid_seed','Unknown ticket holder.');if(t.status!=='refunded'){const key=t.show_id+':'+t.seat_id;need(!seatsSold.has(key),'invalid_seed','A seat cannot have two unrefunded tickets.');seatsSold.add(key);}if(t.current_credential_id){const c=find(d,'credentials',t.current_credential_id);need(c.ticket_id===t.id&&c.holder_id===t.holder_id,'invalid_seed','Credential holder lineage differs from ticket.');need(t.status!=='active'||c.invalidated_at===null,'invalid_seed','An active ticket requires a valid current credential.');}}
 for(const c of d.credentials){find(d,'tickets',c.ticket_id);need(!c.invalidated_at||stamp(c.invalidated_at)>=stamp(c.issued_at),'invalid_seed','Invalid credential timeline.');need(!d.credentials.some(x=>x.id!==c.id&&x.ticket_id===c.ticket_id&&x.revision===c.revision),'invalid_seed','Credential revisions must be unique.');}
 for(const o of d.orders){const ts=d.tickets.filter(t=>t.order_id===o.id);need(o.purchaser_account_id===d.account_id&&idsEqual(ts.map(t=>t.seat_id),o.seat_ids)&&o.currency===find(d,"shows",o.show_id).currency&&o.extras.reduce((n,x)=>n+x.amount_cents,0)===o.extras_cents&&o.total_cents===o.face_cents+o.fees_cents+o.extras_cents&&o.extras_cents+ts.reduce((n,t)=>n+t.face_cents+t.fee_cents,0)===o.total_cents,'invalid_seed','Order lines and totals must reconcile.');need(d.transactions.filter(t=>t.order_id===o.id&&t.kind==='charge').length===1,'invalid_seed','Each order needs one charge.');}
 const pending=new Set();for(const tr of d.transfers){const ts=tr.ticket_ids.map(id=>find(d,'tickets',id));need(idsEqual(ts.map(t=>t.seat_id),tr.seat_ids)&&ts.every(t=>t.show_id===tr.show_id),'invalid_seed','Transfer references differ.');need(tr.sender_account_id===d.account_id&&(tr.kind==='send'?tr.from_holder_id===d.owner_person_id:tr.to_holder_id===d.owner_person_id),'invalid_seed','Transfer actor/account boundary differs.');const r=find(d,'recipients',tr.recipient_id);need(r.person_id===(tr.kind==='send'?tr.to_holder_id:tr.from_holder_id),'invalid_seed','Recipient mapping differs.');if(transferOpen(ctx,d,tr))for(const id of tr.ticket_ids){need(!pending.has(id),'invalid_seed','A ticket may have only one live pending invitation.');pending.add(id);}}
 for(const r of d.refunds){const o=find(d,'orders',r.order_id);need(r.ticket_ids.length>0&&r.ticket_ids.every(id=>find(d,'tickets',id).order_id===o.id),'invalid_seed','Refund lines belong to another order.');need(idsEqual(r.ticket_ids.map(id=>find(d,'tickets',id).seat_id),r.seat_ids),'invalid_seed','Refund seat references differ.');const p=find(d,'previews',r.preview_id),ts=r.ticket_ids.map(id=>find(d,'tickets',id));need(p.kind==='refund'&&p.used_by===r.id&&p.amount_cents===r.amount_cents&&p.order_id===o.id&&idsEqual(p.ticket_ids,r.ticket_ids)&&r.face_cents===ts.reduce((n,t)=>n+t.face_cents,0)&&r.fees_cents<=ts.reduce((n,t)=>n+t.fee_cents,0)&&r.currency===o.currency&&r.payment_ref===o.payment_ref&&r.amount_cents===r.face_cents+r.fees_cents,'invalid_seed','Refund amount/destination/preview mismatch.');const paid=d.transactions.filter(t=>t.refund_id===r.id&&t.kind==='refund');need(paid.length===(r.status==='paid'?1:0)&&paid.every(t=>t.amount_cents===r.amount_cents),'invalid_seed','Refund payments must match a single paid outcome.');}
 budget(d);
}
module.exports={refundOpen,orderNumber,isCard,refundDestination,wallet,options,saleActive,groups,copy,same,need,stamp,find,records,next,idsEqual,money,seatNames,amount,source,history,notice,message,showOpen,holdOpen,holdView,ticketView,transferOpen,transferView,seatView,seats,priced,mandate,ownTickets,issue,invalidate,preview,validPreview,budget,workspace,validateSeed,assetReferences:d=>d.shows.filter(s=>s.map_asset_id==='map-'+s.id).map(s=>({asset_id:s.map_asset_id,object_type:'show',object_id:s.id}))};
