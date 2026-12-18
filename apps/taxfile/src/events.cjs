'use strict';
const c=require('./common.cjs');
// Each authority-side transition: precondition checked first; failure = no state change, no Mail.
// Success sends exactly one Mail notification (recorded in state.notifications, published via Messaging).
function applyEvent(ctx,data,event){
  const p=event.payload,ectx={...ctx,virtual_now:event.at};
  const need=(cond)=>{if(!cond)c.fail('precondition_failed','Event precondition does not hold; no state change, no Mail.');};
  if(event.operation==='taxfile.document.received'){
    need(!data.documents.some(d=>d.id===p.document.id));
    data.documents.push(c.copy(p.document));
    for(const r of data.returns)if(r.status==='draft'&&r.tax_year===p.document.tax_year)r.stale=true;
  }else if(event.operation==='taxfile.return.accepted'){
    const r=c.find(data,'returns',p.return_id);need(r.status==='filed'&&!r.amended_of);
    r.status='accepted';r.accepted_at=event.at;r.confirmation_id=p.confirmation_id;c.stamp(ectx,r,'accepted');
    c.notify(ectx,data,'return',r,'accepted','TaxFile return accepted','Your '+r.tax_year+' return ('+r.filing_status+') was accepted at '+event.at+'. Confirmation '+p.confirmation_id+'.');
  }else if(event.operation==='taxfile.return.rejected'){
    const r=c.find(data,'returns',p.return_id);need(r.status==='filed');
    r.status='rejected';r.rejection_reason=p.reason_code;c.stamp(ectx,r,'rejected');
    c.notify(ectx,data,'return',r,'rejected','TaxFile return rejected','Your '+r.tax_year+' return was rejected: '+p.reason_code+'.');
  }else if(event.operation==='taxfile.refund.issued'){
    const r=c.find(data,'refunds',p.refund_id);need(r.status==='pending');
    r.status='issued';r.amount_cents=p.amount_cents;r.issued_at=event.at;c.stamp(ectx,r,'issued');
    c.notify(ectx,data,'refund',r,'issued','TaxFile refund issued','A refund of '+p.amount_cents+' cents was issued at '+event.at+'.');
  }else if(event.operation==='taxfile.notice.received'){
    need(!data.notices.some(n=>n.id===p.notice.id));
    data.notices.push(c.copy(p.notice));
    c.notify(ectx,data,'notice',p.notice,'open','TaxFile agency notice received','A synthetic agency notice ('+p.notice.type+') was received; respond by '+p.notice.deadline+'.');
  }else if(event.operation==='taxfile.extension.granted'){
    const e=c.find(data,'extensions',p.extension_id);need(e.status==='requested');
    e.status='granted';e.new_deadline=p.new_deadline;c.stamp(ectx,e,'granted');
    const r=c.find(data,'returns',e.return_id);r.deadline=p.new_deadline;
    c.notify(ectx,data,'extension',e,'granted','TaxFile extension granted','Your '+e.tax_year+' filing extension was granted; new deadline '+p.new_deadline+'.');
  }else if(event.operation==='taxfile.amended_return.accepted'){
    const a=c.find(data,'returns',p.amended_return_id),o=c.find(data,'returns',p.original_return_id);
    need(a.status==='filed'&&a.amended_of===o.id);
    a.status='accepted';a.accepted_at=event.at;a.confirmation_id=p.confirmation_id;c.stamp(ectx,a,'accepted');
    o.status='superseded';c.stamp(ectx,o,'superseded');
    c.notify(ectx,data,'return',a,'accepted','TaxFile amended return accepted','Your amended '+a.tax_year+' return was accepted at '+event.at+'. Confirmation '+p.confirmation_id+'.');
  }else c.fail('invalid_event','Unsupported TaxFile event.');
  c.log(ctx,'taxfile.event_applied',{event_id:event.event_id,operation:event.operation});
  return data;
}
module.exports={applyEvent};
