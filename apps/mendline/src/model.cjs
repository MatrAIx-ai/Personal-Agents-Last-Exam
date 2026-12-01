'use strict';
function fail(message){throw Object.assign(new Error(message),{code:'invalid_seed'});}
function unique(rows,label){if(new Set(rows.map(r=>r.id)).size!==rows.length)fail('Duplicate '+label+' ID.');}
function validateSeed(ctx,data){
  if(!ctx.binding.people.some(p=>p.person_id===data.owner_person_id)||!ctx.binding.accounts.some(a=>a.app_id==='mendline'&&a.account_id===data.account_id&&a.owner_person_id===data.owner_person_id))fail('Account must match trusted binding.');
  unique(data.items,'item');unique(data.jobs,'job');unique(data.assessment_specs,'assessment');unique(data.resolution_specs,'resolution');
  for(const i of data.items){
    unique(i.parts,'part');
    if(data.jobs.filter(j=>j.item_id===i.id&&!['closed','cancelled'].includes(j.status)).length>1)fail('Only one nonterminal job per item.');
    for(const p of i.parts)if(p.origin==='replacement'&&!i.parts.some(old=>old.id===p.replaces_part_id))fail('Replacement must retain the replaced material identity.');
  }
  for(const s of data.assessment_specs){
    const i=data.items.find(i=>i.id===s.item_id);if(!i)fail('Assessment references missing item.');
    for(const q of s.offers){
      if(new Set(q.part_ids).size!==q.part_ids.length||q.part_ids.some(id=>!i.parts.some(p=>p.id===id)))fail('Offer part scope is invalid.');
      if(!Number.isSafeInteger(q.costs.reduce((sum,c)=>sum+c.amount_cents,0)))fail('Offer cost total exceeds safe integer range.');
    }
  }
  for(const j of data.jobs){
    const i=data.items.find(i=>i.id===j.item_id);if(!i||j.account_id!==data.account_id)fail('Job item/account mismatch.');
    unique(j.quotes,'quote');unique(j.returns||[],'return');unique(j.obligations||[],'obligation');unique(j.cases||[],'case');
    if((j.returns||[]).filter(r=>r.status!=='delivered').length>1||(j.cases||[]).filter(c=>c.status==='open').length>1)fail('Multiple active returns or cases.');
    if(j.ticket&&!j.quotes.some(q=>q.id===j.ticket.quote_id))fail('Ticket quote is missing.');
    if(j.ticket?.approval&&(j.ticket.approval.ticket_revision!==j.ticket.revision||j.ticket.approval.quote_id!==j.ticket.quote_id))fail('Approval must bind current ticket.');
    let previous=Date.parse(j.created_at);
    for(const h of j.history){if(Date.parse(h.at)<previous||Date.parse(h.at)>Date.parse(j.updated_at))fail('Invalid job history chronology.');previous=Date.parse(h.at);}
    if(!j.history.length||previous!==Date.parse(j.updated_at))fail('History must contain the current update.');
    for(const o of j.obligations||[])if(o.kind==='repair_invoice'&&o.amount_cents!==o.lines.reduce((sum,c)=>sum+c.amount_cents,0))fail('Invoice lines do not match total.');
  }
}
module.exports={validateSeed,records:d=>[...d.items,...d.jobs],objects:d=>[...d.items,...d.jobs].map(r=>r.id),references:()=>[]};
