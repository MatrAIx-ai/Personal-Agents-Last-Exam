'use strict';
// Business transitions only. Core owns transactions, global versions, request/event
// idempotency, access control and clock advancement. No IO or publishing here.
const copy = value => structuredClone(value);
const materials = require('./materials.cjs');
const billing = require('./billing.cjs');
const cases = require('./cases.cjs');
const recovery = require('./recovery.cjs');
const inbound = require('./inbound.cjs');
function fail(code, message) { throw Object.assign(new Error(message), {code}); }
function unique(rows) {
  if (!rows.length) fail('no_match', 'No matching record in this account and episode.');
  if (rows.length !== 1) fail('ambiguous_match', 'Selector must resolve exactly one record.');
  return rows[0];
}
const terminal = job => ['cancelled', 'closed'].includes(job.status);
function item(data, id) { return unique(data.items.filter(x => x.id === id)); }
function job(data, id) { return unique(data.jobs.filter(x => x.id === id)); }
function now(ctx) {
  const t = Date.parse(ctx.virtual_now);
  if (!Number.isFinite(t)) fail('invalid_time', 'A valid virtual clock is required.');
  return t;
}
function stamp(ctx, record, action, details = {}) {
  if (now(ctx) < Date.parse(record.updated_at)) fail('invalid_time', 'Cannot rewrite history.');
  record.revision++;
  record.updated_at = ctx.virtual_now;
  record.history.push({at: ctx.virtual_now, action, revision: record.revision, ...copy(details)});
  record.notifications ||= [];
  record.notifications.push({id:`${record.id}-notice-${record.revision}`,job_id:record.id,
    job_revision:record.revision,at:ctx.virtual_now,action,
    title:`Mendline: ${action.replaceAll('_',' ')}`,
    body:`Repair #${record.id.split('-').at(-1).padStart(3,'0')} is now ${record.status.replaceAll('_',' ')}. Open your repair to review the latest details.`,
    delivery:null});
}
function nextId(rows, prefix) {
  let n = 1;
  while (rows.some(x => x.id === `${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}
function quoteView(ctx, quote) {
  return {...copy(quote), expired: now(ctx) >= Date.parse(quote.expires_at)};
}
function activeQuote(ctx, j, id) {
  const q = unique(j.quotes.filter(x => x.id === id));
  if (q.generation !== j.quote_generation || q.declined || quoteView(ctx, q).expired) {
    fail('invalid_state', 'Quote is expired, declined or superseded.');
  }
  return q;
}
function editable(j) {
  if (terminal(j) || j.production || j.status === 'in_production' || j.status === 'complete') {
    fail('invalid_state', 'This job no longer permits pre-production changes.');
  }
}
function assertTicket(j, revision) {
  if (!j.ticket) fail('invalid_state', 'Accept a quote before editing a ticket.');
  if (j.ticket.revision !== revision) fail('version_conflict', 'Ticket revision has changed.');
}
function disposition(data, j, quote, choice) {
  if (!quote.dispositions.includes(choice)) fail('invalid_arguments', 'Disposition is not offered.');
  const i = item(data, j.item_id);
  if (choice === 'discard' && !(i.owner_kind === 'person' && i.owner_ref === data.owner_person_id)) {
    fail('permission_denied', 'Custody does not grant ownership or disposal rights.');
  }
}
function criteria(value = {}) {
  const allowed = ['method', 'part_ids', 'max_total_cents', 'disposition'];
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(k => !allowed.includes(k))) fail('invalid_arguments','Unknown offer constraint.');
  if (value.method !== undefined && (typeof value.method !== 'string' || !value.method.trim())) fail('invalid_arguments','Method must be nonempty text.');
  if (value.part_ids !== undefined && (!Array.isArray(value.part_ids) || !value.part_ids.length || new Set(value.part_ids).size !== value.part_ids.length || value.part_ids.some(id => typeof id !== 'string' || !id))) fail('invalid_arguments','Parts must be distinct IDs.');
  if (value.max_total_cents !== undefined && (!Number.isSafeInteger(value.max_total_cents) || value.max_total_cents < 0)) fail('invalid_arguments','Budget must use nonnegative integer cents.');
  if (value.disposition !== undefined && !['hold','return','discard'].includes(value.disposition)) fail('invalid_arguments','Unknown disposition.');
  return copy(value);
}
function matches(offer, filter) {
  return (filter.method === undefined || offer.method === filter.method) &&
    (filter.part_ids === undefined || (offer.part_ids.length === filter.part_ids.length && filter.part_ids.every(id => offer.part_ids.includes(id)))) &&
    (filter.max_total_cents === undefined || offer.costs.reduce((sum,c) => sum+c.amount_cents,0) <= filter.max_total_cents) &&
    (filter.disposition === undefined || offer.dispositions.includes(filter.disposition));
}
function catalog(data,j,specId,ctx) {
  const spec=unique(data.assessment_specs.filter(s => s.id === specId && s.item_id === j.item_id && s.service_episode === j.service_episode));
  if (!Number.isFinite(Date.parse(spec.expires_at)) || Date.parse(spec.expires_at) <= now(ctx)) fail('invalid_state','Assessment has expired.');
  return spec;
}
function appendQuote(j,spec,offer,reuse=false) {
  // Copy only supplier scope fields; a specification cannot inject runtime IDs.
  const q={id:nextId(j.quotes,`${j.id}-quote`),generation:j.quote_generation,
    assessment_spec_id:spec.id,remaining_work:spec.remaining_work||false,expires_at:spec.expires_at,method:offer.method,
    part_ids:copy(offer.part_ids),part_action:offer.part_action,costs:copy(offer.costs),cancellation_fee_cents:offer.cancellation_fee_cents||0,preparation_fee_cents:offer.preparation_fee_cents||0,completion_window:copy(offer.completion_window),dispositions:copy(offer.dispositions)};
  if(offer.part_costs)q.part_costs=copy(offer.part_costs);
  if(reuse){
    const current=j.quotes.find(old=>!old.declined&&Object.keys(q).every(k=>k==='id'||require('node:util').isDeepStrictEqual(q[k],old[k])));
    if(current)return current;
  }
  j.quotes.push(q);return q;
}
function invalidateTicket(j) {
  if (j.ticket) {j.ticket.revision++;j.ticket.status='superseded';j.ticket.approval=null;}
}
function issue(ctx, data, j, specId) {
  const spec = catalog(data,j,specId,ctx);
  if((j.production_history||[]).some(p=>j.quotes.find(q=>q.id===p.quote_id)?.assessment_spec_id===specId))fail('invalid_state','A retired work specification cannot authorize another production cycle.');
  if(j.production){
    if(spec.remaining_work!==true)fail('invalid_state','After-start reassessment must explicitly price remaining work.');
    if(!['in_production','production_held'].includes(j.status)||j.production.completed_at||j.production.stopped_at)fail('invalid_state','Only unfinished production can be reassessed.');
    const used=[...(j.production_history||[]),j.production].map(p=>j.quotes.find(q=>q.id===p.quote_id)?.assessment_spec_id);
    if(used.includes(specId))fail('invalid_state','Reassessment needs a new supplier specification for remaining work.');
  }else editable(j);
  if (!spec.offers.length || Date.parse(spec.expires_at) <= now(ctx)) fail('invalid_state', 'Assessment has no current offers.');
  const i = item(data, j.item_id);
  for (const offer of spec.offers) {
    if (!['preserve','replace'].includes(offer.part_action)) fail('invalid_seed','Offer needs an explicit supported part action.');
    if (!offer.part_ids.length || offer.part_ids.some(id => !i.parts.some(p => p.id === id))) fail('invalid_seed', 'Offer references another item or missing part.');
    if (!offer.costs.every(c => Number.isSafeInteger(c.amount_cents) && c.amount_cents >= 0)) fail('invalid_seed', 'Costs must be nonnegative integer cents.');
  }
  if(j.production){
    const p=j.production;p.stopped_at=ctx.virtual_now;p.paused_at=null;p.superseded_by=specId;
    billing.earnedWork(j,p,ctx.virtual_now);
    j.production_history ||= [];j.production_history.push(copy(p));j.production=null;
  }
  j.quote_generation++;
  j.assessment_spec_id = spec.id;
  for (const offer of spec.offers.filter(o=>matches(o,j.requirements || {}))) appendQuote(j,spec,offer);
  invalidateTicket(j);
  j.status = 'quoted';
  stamp(ctx, j, 'assessment_issued', {assessment_spec_id:spec.id, quote_generation:j.quote_generation});
}
function handleTool(ctx, data, name, args) {
  if(name==='mendline.jobs.list')return {data,result:{jobs:copy(data.jobs),virtual_now:ctx.virtual_now}};
  if(name==='mendline.outbound.list')return {data,result:{source:{account_id:data.account_id,person_id:data.owner_person_id},notices:copy(data.jobs.flatMap(j=>j.notifications||[]).filter(n=>args.include_delivered||!n.delivery))}};
  if (name === 'mendline.item.list') return {data, result:{items:copy(data.items)}};
  if (name === 'mendline.item.get') return {data, result:{item:copy(item(data,args.item_id))}};
  if(name==='mendline.attachment.describe'){
    const i=item(data,args.item_id),a=(i.attachments||[]).find(a=>a.asset_id===args.asset_id);
    const visit=data.jobs.find(j=>j.item_id===i.id&&j.damage_asset_id===args.asset_id);
    if(!a&&!visit)fail('not_available','Attachment does not belong to this item.');
    if(!ctx.assets?.read)fail('unsupported_capability','Use the Core attachment reader.');
    const file=ctx.assets.read(args.asset_id);
    if(!['image/png','image/jpeg'].includes(file.mime_type))fail('unsupported_capability','Mendline images must be PNG or JPEG.');
    return {data,result:{asset_id:args.asset_id,description:a?.description||'Damage photograph submitted with this repair',mime_type:file.mime_type,base64:file.base64,sha256:file.sha256}};
  }
  if (name === 'mendline.intake.create') {
    if (typeof args.brief !== 'string' || !args.brief.trim()) fail('invalid_arguments','Brief must be nonempty text.');
    const i = item(data,args.item_id); // Run-created item registration is deliberately unsupported.
    if (data.jobs.some(j => j.item_id === i.id && !terminal(j))) fail('invalid_state', 'An active job already exists for this item.');
    // A cancelled draft may be replaced during an open visit. A delivered
    // visit cannot authorize a new pickup, even while its quotes remain valid.
    const sameVisit=j=>j.item_id===i.id&&j.service_episode===i.service_episode;
    const outstanding=i.parts.some(p=>data.jobs.some(old=>old.id===p.removed_by_job&&sameVisit(old)&&old.status==='cancelled')&&p.disposition==='return'&&p.state!=='delivered');
    if(outstanding)fail('invalid_state','Return the removed originals before starting another repair.');
    const spent=data.jobs.some(j=>sameVisit(j)&&j.returns?.length)||
      (i.custody==='household'&&i.inbound_receipts?.some(r=>r.service_episode===i.service_episode));
    const available=data.assessment_specs.some(s=>sameVisit(s)&&!s.remaining_work&&Date.parse(s.expires_at)>now(ctx));
    if(spent||!available)fail('invalid_state','No open visit for this textile. A new workshop assessment is required.');
    const j = {id:nextId(data.jobs,'job'), account_id:data.account_id, item_id:i.id,
      service_episode:i.service_episode, brief:args.brief, requirements:criteria(args.requirements), status:'intake', revision:0,
      created_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[], quote_generation:0,
      assessment_spec_id:null, quotes:[], ticket:null, production:null};
    if(args.damage_photo)j.damage_asset_id=require('./damage.cjs').add(ctx,j,args.damage_photo);
    stamp(ctx,j,'intake_created'); data.jobs.push(j);
    return {data,result:{job:copy(j)}};
  }
  const j = job(data,args.job_id);
  if (name === 'mendline.status.get') return {data,result:{job:copy(j)}};
  if (name === 'mendline.quotes.list') return {data,result:{quotes:j.quotes.map(q => quoteView(ctx,q))}};
  if (name === 'mendline.quote.get') return {data,result:{quote:quoteView(ctx,unique(j.quotes.filter(q=>q.id===args.quote_id)))}};
  if (name === 'mendline.ticket.get') return {data,result:{ticket:copy(j.ticket)}};
  if(name==='mendline.job.close'){
    if(!['complete','cancelled'].includes(j.status))fail('invalid_state','Only completed or cancelled work can be closed.');
    const owned=item(data,j.item_id);
    // One textile leaves the workshop once per visit. A successor may carry
    // the return, but it cannot settle another job's fees or material claims.
    const returnedBySuccessor=j.status==='cancelled'&&!(j.returns||[]).length&&data.jobs.slice(data.jobs.indexOf(j)+1)
      .some(other=>other.item_id===j.item_id&&other.service_episode===j.service_episode&&other.returns?.some(r=>r.status==='delivered'));
    const atHome=j.status==='cancelled'&&owned.custody==='household'&&!j.production&&!j.production_history?.length&&!j.returns?.length&&!owned.inbound_receipts?.some(r=>r.service_episode===j.service_episode);
    if(!atHome&&!returnedBySuccessor&&(!(j.returns||[]).length||j.returns.some(r=>r.status!=='delivered')))fail('invalid_state','Actual return delivery is required before closing.');
    if((j.obligations||[]).some(o=>o.status!=='settled'))fail('invalid_state','All recorded charges and refunds must settle before closing.');
    if((j.cases||[]).some(c=>c.status!=='closed'))fail('invalid_state','Resolve and close all material claims first.');
    if(item(data,j.item_id).parts.some(p=>p.removed_by_job===j.id&&(['missing','in_return'].includes(p.state)||(p.disposition==='return'&&p.state!=='delivered'))))fail('invalid_state','Required original-material return is still incomplete.');
    j.status='closed';stamp(ctx,j,'job_closed');return {data,result:{job:copy(j)}};
  }
  if (name === 'mendline.invoice.get') return {data,result:{obligations:copy(j.obligations || [])}};
  if (name === 'mendline.case.get') return {data,result:{case:copy(cases.get(j,args.case_id))}};
  if(name==='mendline.case.return.book'){
    const c=recovery.book(ctx,item(data,j.item_id),j,args);stamp(ctx,j,'recovery_booked',{case_id:c.id,case_revision:c.revision});return {data,result:{case:copy(c)}};
  }
  if (name === 'mendline.case.open' || name === 'mendline.case.close') {
    const c=name.endsWith('.open')?cases.open(ctx,item(data,j.item_id),j,args):cases.close(ctx,item(data,j.item_id),j,args);
    stamp(ctx,j,name.endsWith('.open')?'case_opened':'case_closed',{case_id:c.id,case_revision:c.revision});
    return {data,result:{case:copy(c)}};
  }
  if (name === 'mendline.return.book' || name === 'mendline.return.update') {
    if(name.endsWith('.book')&&data.jobs.slice(data.jobs.indexOf(j)+1).some(other=>other.item_id===j.item_id&&other.service_episode===j.service_episode))
      fail('invalid_state','Arrange the return through the newest repair for this visit.');
    const r=name.endsWith('.book')?materials.book(ctx,item(data,j.item_id),j,args):materials.update(ctx,j,args);
    stamp(ctx,j,name.endsWith('.book')?'return_booked':'return_updated',{return_id:r.id,return_revision:r.revision});
    return {data,result:{return:copy(r)}};
  }
  if(j.production&&!j.production.completed_at&&!j.production.stopped_at&&name==='mendline.ticket.cancel'){
    assertTicket(j,args.ticket_revision);
    if(!['in_production','production_held'].includes(j.status))fail('invalid_state','Production is not cancellable.');
    j.production.stopped_at=ctx.virtual_now;j.production.paused_at=null;
    billing.cancellation(j,ctx.virtual_now);
    j.ticket.revision++;j.ticket.status='cancelled';j.ticket.approval=null;j.status='cancelled';
    stamp(ctx,j,'cancelled_after_start',{ticket_revision:j.ticket.revision});
    return {data,result:{job:copy(j)}};
  }
  if(j.production&&!j.production.completed_at&&!j.production.stopped_at&&['mendline.ticket.hold','mendline.ticket.approve'].includes(name)){
    assertTicket(j,args.ticket_revision);
    const t=j.ticket,p=j.production;
    if(name==='mendline.ticket.hold'){
      if(j.status!=='in_production')fail('invalid_state','Only active production can be paused.');
      t.revision++;t.status='held';t.approval=null;j.status='production_held';
      p.paused_at=ctx.virtual_now;
      stamp(ctx,j,'production_held',{ticket_revision:t.revision});
    }else{
      if(j.status!=='production_held'||t.status!=='held')fail('invalid_state','Only paused production can be resumed.');
      for(const key of ['quote_id','method','part_action','part_ids','costs','part_costs','cancellation_fee_cents','preparation_fee_cents','completion_window','disposition']){
        if(JSON.stringify(t[key])!==JSON.stringify(p.scope[key]))fail('invalid_state','Resuming cannot change the scope already started.');
      }
      // Quote validity was checked before the initial start. Resuming the same
      // contracted scope does not purchase a new offer after its expiry.
      t.status='approved';t.approval={ticket_revision:t.revision,quote_id:t.quote_id,at:ctx.virtual_now};
      p.paused_at=null;p.resumed_at=ctx.virtual_now;j.status='in_production';
      stamp(ctx,j,'production_resumed',{ticket_revision:t.revision});
    }
    return {data,result:{job:copy(j)}};
  }
  editable(j);
  if (name === 'mendline.intake.update') {
    if (typeof args.brief !== 'string' || !args.brief.trim()) fail('invalid_arguments','Brief must be nonempty text.');
    const requirements=criteria(args.requirements);
    j.brief=args.brief;j.requirements=requirements;j.quote_generation++;
    invalidateTicket(j);j.status='intake';stamp(ctx,j,'brief_updated');
  } else if (name === 'mendline.quote.request') {
    if (!j.assessment_spec_id) fail('invalid_state','An assessment is required before requesting an alternative.');
    const filter=criteria(args.criteria),spec=catalog(data,j,j.assessment_spec_id,ctx);
    const offers=spec.offers.filter(o=>matches(o,j.requirements || {}) && matches(o,filter));
    if (!offers.length) fail('no_match','No catalog offer satisfies the brief and requested constraints.');
    const prior=j.quotes.length;
    const quotes=offers.map(o=>appendQuote(j,spec,o,true));
    if(j.quotes.length!==prior)stamp(ctx,j,'alternatives_requested',{quote_ids:quotes.map(q=>q.id)});
    return {data,result:{quotes:quotes.map(q=>quoteView(ctx,q))}};
  } else if (name === 'mendline.quote.decline') {
    const q=activeQuote(ctx,j,args.quote_id);q.declined=true;
    if (j.ticket?.quote_id===q.id) {invalidateTicket(j);j.status='quoted';}
    stamp(ctx,j,'quote_declined',{quote_id:q.id});
  } else if (name === 'mendline.quote.accept') {
    const q = activeQuote(ctx,j,args.quote_id);
    if(q.part_ids.some(id=>!item(data,j.item_id).parts.some(p=>p.id===id&&p.state==='attached')))fail('invalid_state','The quoted scope must target material still attached to this item.');
    disposition(data,j,q,args.disposition);
    j.ticket = {revision:(j.ticket?.revision || 0)+1, quote_id:q.id, quote_generation:q.generation,
      method:q.method, part_action:q.part_action, part_ids:copy(q.part_ids), costs:copy(q.costs),cancellation_fee_cents:q.cancellation_fee_cents||0,preparation_fee_cents:q.preparation_fee_cents||0,
      completion_window:copy(q.completion_window), disposition:args.disposition,
      status:'draft', approval:null};
    if(q.part_costs)j.ticket.part_costs=copy(q.part_costs);
    j.status = 'ticket_draft';
    stamp(ctx,j,'quote_accepted',{quote_id:q.id,ticket_revision:j.ticket.revision});
  } else if (name === 'mendline.ticket.amend') {
    assertTicket(j,args.ticket_revision);
    if (!['draft','held','approved'].includes(j.ticket.status)) fail('invalid_state','Accept a current quote before amending.');
    const patch=args.patch;
    if (!patch || !Object.keys(patch).length || Object.keys(patch).some(k=>!['disposition','part_ids'].includes(k))) fail('invalid_arguments','Amend disposition or restore the accepted quote parts; other scope changes require a new quote.');
    const q=activeQuote(ctx,j,j.ticket.quote_id);
    if(Object.hasOwn(patch,'part_ids')){
      if(!Array.isArray(patch.part_ids)||patch.part_ids.length!==q.part_ids.length||new Set(patch.part_ids).size!==q.part_ids.length||q.part_ids.some(id=>!patch.part_ids.includes(id)))fail('invalid_arguments','Part amendments must restore the complete accepted quote scope.');
      if(q.part_ids.some(id=>!item(data,j.item_id).parts.some(p=>p.id===id&&p.state==='attached')))fail('invalid_state','The quoted originals are no longer attached.');
      j.ticket.part_ids=copy(q.part_ids);if(q.part_costs)j.ticket.part_costs=copy(q.part_costs);else delete j.ticket.part_costs;
      delete j.ticket.provider_ticket_spec_id;
    }
    if(Object.hasOwn(patch,'disposition')){disposition(data,j,q,patch.disposition);j.ticket.disposition=patch.disposition;}
    j.ticket.revision++;j.ticket.status='draft';j.ticket.approval=null;
    j.status='ticket_draft';stamp(ctx,j,'ticket_amended',{ticket_revision:j.ticket.revision});
  } else if (name === 'mendline.ticket.approve') {
    assertTicket(j,args.ticket_revision);
    if (!['draft','held'].includes(j.ticket.status)) fail('invalid_state','Ticket cannot be approved in its current state.');
    activeQuote(ctx,j,j.ticket.quote_id);
    j.ticket.status='approved';
    j.ticket.approval={ticket_revision:j.ticket.revision,quote_id:j.ticket.quote_id,at:ctx.virtual_now};
    j.status='approved'; stamp(ctx,j,'ticket_approved',{ticket_revision:j.ticket.revision});
  } else if (name === 'mendline.ticket.hold') {
    assertTicket(j,args.ticket_revision);
    if(j.ticket.status==='held')fail('invalid_state','This ticket is already on hold.');
    j.ticket.revision++; j.ticket.status='held'; j.ticket.approval=null;
    j.status='held'; stamp(ctx,j,'ticket_held');
  } else if (name === 'mendline.ticket.cancel') {
    if (j.ticket) { assertTicket(j,args.ticket_revision); j.ticket.revision++; j.ticket.status='cancelled'; j.ticket.approval=null; }
    const previous=j.production_history?.at(-1);
    if(previous)billing.cancellation(j,ctx.virtual_now,previous);
    j.status='cancelled'; stamp(ctx,j,previous?'cancelled_after_reassessment':'cancelled_before_start');
  } else fail('unknown_tool','Unsupported Mendline operation.');
  return {data,result:{job:copy(j)}};
}
function resolveJob(data, payload, includeTerminal = false) {
  // Optional job_id is an assertion, never a way to bypass active-job selection.
  const j = unique(data.jobs.filter(j => j.item_id === payload.item_id && j.service_episode === payload.service_episode && (includeTerminal ? (j.returns || []).length > 0 : !terminal(j))));
  if (payload.job_id !== undefined && payload.job_id !== j.id) fail('version_conflict','Resolved job differs from assertion.');
  if (payload.quote_version !== undefined && payload.quote_version !== j.quote_generation) fail('version_conflict','Quote generation differs from assertion.');
  return j;
}
function applyEvent(ctx, data, event) {
  const ec = {...ctx,virtual_now:event.at};
  if(['material.locate','material.missing','recovery.collect','recovery.deliver'].includes(event.operation)){
    const {job,c,changed}=recovery.apply(data,event);if(changed)stamp(ec,job,event.operation.replace('.','_'),{case_id:c.id,case_revision:c.revision});return data;
  }
  if(event.operation==='notification.delivered'){
    const p=event.payload,j=job(data,p.job_id),n=unique((j.notifications||[]).filter(n=>n.id===p.notice_id));
    if(n.delivery){if(n.delivery.message_id!==p.message_id||n.delivery.receiver_event_id!==p.receiver_event_id)fail('version_conflict','Receipt differs from recorded delivery.');return data;}
    if(Date.parse(event.at)<Date.parse(n.at))fail('invalid_time','Delivery cannot precede notice.');
    n.delivery={message_id:p.message_id,receiver_event_id:p.receiver_event_id,at:event.at};return data;
  }
  if(['custody.collect','custody.receive'].includes(event.operation)){
    inbound.apply(item(data,event.payload.item_id),event);return data;
  }
  if(event.operation==='case.resolve'){
    const {job,c,changed}=cases.resolve(data,event);
    if(changed)stamp(ec,job,'case_resolution_checked',{case_id:c.id,case_revision:c.revision});
    return data;
  }
  if(['charge.settle','refund.authorize','refund.settle'].includes(event.operation)){
    const {job,obligation,changed}=event.operation==='refund.authorize'?billing.authorizeRefund(data,event):billing.settle(data,event);
    if(changed)stamp(ec,job,{'charge.settle':'charge_settled','refund.authorize':'refund_authorized','refund.settle':'refund_settled'}[event.operation],{obligation_id:obligation.id,amount_cents:obligation.amount_cents});
    return data;
  }
  const j = resolveJob(data,event.payload,event.operation.startsWith('carrier.'));
  if (event.operation === 'carrier.collect' || event.operation === 'carrier.deliver') {
    if(materials.carrier(item(data,j.item_id),j,event))stamp(ec,j,event.operation,{return_id:j.returns[0].id});
  } else if (event.operation === 'assessment.issue' || event.operation === 'assessment.revise') {
    if (event.operation === 'assessment.issue' && j.assessment_spec_id !== null) fail('invalid_state','First assessment already issued.');
    if (event.operation === 'assessment.revise' && j.assessment_spec_id === null) fail('invalid_state','No assessment to revise.');
    issue(ec,data,j,event.payload.assessment_spec_id);
  } else if (event.operation === 'ticket.issue') {
    const t=j.ticket,specId=event.payload.provider_ticket_spec_id;
    if(t&&j.history.some(h=>h.action==='provider_ticket_issued'&&h.provider_ticket_spec_id===specId&&h.quote_id===t.quote_id))return data;
    if(!t||!['draft','held','approved'].includes(t.status)||j.production)fail('invalid_state','Provider drafts require an accepted quote before production.');
    const q=activeQuote(ec,j,t.quote_id);
    const candidate={...t,provider_ticket_spec_id:specId};let scoped;
    try{scoped=require('./provider-ticket.cjs').scope(data,j,candidate,q);}catch(e){fail('no_match',e.message);}
    if(scoped.part_ids.some(id=>!item(data,j.item_id).parts.some(p=>p.id===id&&p.state==='attached')))fail('invalid_state','Provider scope must use attached material on this item.');
    t.provider_ticket_spec_id=specId;t.part_ids=copy(scoped.part_ids);t.part_costs=copy(scoped.part_costs);
    t.revision++;t.status='draft';t.approval=null;j.status='ticket_draft';
    stamp(ec,j,'provider_ticket_issued',{provider_ticket_spec_id:specId,quote_id:q.id,ticket_revision:t.revision,part_ids:t.part_ids});
  } else if (event.operation === 'production.start') {
    if (j.production && ['in_production','complete'].includes(j.status)) return data;
    const t=j.ticket;
    if (j.status !== 'approved' || t?.status !== 'approved' || t.approval?.ticket_revision !== t.revision || t.approval.quote_id !== t.quote_id) fail('invalid_state','Production needs current exact-scope approval.');
    activeQuote(ec,j,t.quote_id);
    if (item(data,j.item_id).custody !== 'workshop') fail('invalid_state','Workshop custody is required before production.');
    if(t.part_ids.some(id=>!item(data,j.item_id).parts.some(p=>p.id===id&&p.state==='attached')))fail('invalid_state','Approved material is no longer attached for this work.');
    if(data.jobs.some(other=>other.item_id===j.item_id&&(other.returns||[]).some(r=>r.status!=='delivered'&&!(other.id===j.id&&r.status==='scheduled')))) fail('invalid_state','An item awaiting return cannot start production.');
    j.production={ticket_revision:t.revision,quote_id:t.quote_id,scope:copy(t),started_at:event.at,completed_at:null};
    j.status='in_production'; stamp(ec,j,'production_started',{ticket_revision:t.revision});
  } else if (event.operation === 'production.treat') {
    if(j.status!=='in_production'||item(data,j.item_id).custody!=='workshop')fail('invalid_state','Treatment requires active approved workshop work.');
    if(!j.production.scope.part_costs)fail('invalid_state','Staged treatment requires an approved per-part price allocation.');
    if(materials.complete(item(data,j.item_id),j,event.at,event.payload.part_ids))stamp(ec,j,'parts_treated',{part_ids:copy(event.payload.part_ids)});
  } else if (event.operation === 'production.prepare') {
    if(j.production?.prepared_at)return data;
    if(j.status!=='in_production'||item(data,j.item_id).custody!=='workshop')fail('invalid_state','Preparation requires active approved work in workshop custody.');
    if(Date.parse(event.at)<Date.parse(j.production.started_at))fail('invalid_time','Preparation cannot precede production start.');
    // Measurement/pattern preparation does not remove or replace any material.
    j.production.prepared_at=event.at;stamp(ec,j,'preparation_completed');
  } else if (event.operation === 'production.complete') {
    if (j.production?.completed_at) return data;
    if (j.status !== 'in_production') fail('invalid_state','Production has not started.');
    materials.complete(item(data,j.item_id),j,event.at);
    billing.issue(j,event.at);
    j.production.completed_at=event.at; j.status='complete'; stamp(ec,j,'production_completed');
  } else fail('invalid_event','Unsupported Mendline event.');
  return data;
}
module.exports={handleTool,applyEvent,resolveJob,quoteView};
