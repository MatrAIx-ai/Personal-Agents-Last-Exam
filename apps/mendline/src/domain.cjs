'use strict';
// Business transitions only. Core owns transactions, global versions, request/event
// idempotency, access control and clock advancement. No IO or publishing here.
const copy = value => structuredClone(value);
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
  if (terminal(j) || j.status === 'in_production' || j.status === 'complete') {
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
function issue(ctx, data, j, specId) {
  editable(j);
  const spec = unique(data.assessment_specs.filter(s => s.id === specId && s.item_id === j.item_id && s.service_episode === j.service_episode));
  if (!spec.offers.length || Date.parse(spec.expires_at) <= now(ctx)) fail('invalid_state', 'Assessment has no current offers.');
  const i = item(data, j.item_id);
  for (const offer of spec.offers) {
    if (!offer.part_ids.length || offer.part_ids.some(id => !i.parts.some(p => p.id === id))) fail('invalid_seed', 'Offer references another item or missing part.');
    if (!offer.costs.every(c => Number.isSafeInteger(c.amount_cents) && c.amount_cents >= 0)) fail('invalid_seed', 'Costs must be nonnegative integer cents.');
  }
  j.quote_generation++;
  j.assessment_spec_id = spec.id;
  for (const offer of spec.offers) {
    j.quotes.push({id:nextId(j.quotes, `${j.id}-quote`), generation:j.quote_generation,
      assessment_spec_id:spec.id, expires_at:spec.expires_at, ...copy(offer)});
  }
  if (j.ticket) { j.ticket.revision++; j.ticket.status = 'superseded'; j.ticket.approval = null; }
  j.status = 'quoted';
  stamp(ctx, j, 'assessment_issued', {assessment_spec_id:spec.id, quote_generation:j.quote_generation});
}
function handleTool(ctx, data, name, args) {
  if (name === 'mendline.item.list') return {data, result:{items:copy(data.items)}};
  if (name === 'mendline.item.get') return {data, result:{item:copy(item(data,args.item_id))}};
  if (name === 'mendline.intake.create') {
    const i = item(data,args.item_id); // Run-created item registration is deliberately unsupported.
    if (data.jobs.some(j => j.item_id === i.id && !terminal(j))) fail('invalid_state', 'An active job already exists for this item.');
    const j = {id:nextId(data.jobs,'job'), account_id:data.account_id, item_id:i.id,
      service_episode:i.service_episode, brief:args.brief, status:'intake', revision:0,
      created_at:ctx.virtual_now, updated_at:ctx.virtual_now, history:[], quote_generation:0,
      assessment_spec_id:null, quotes:[], ticket:null, production:null};
    stamp(ctx,j,'intake_created'); data.jobs.push(j);
    return {data,result:{job:copy(j)}};
  }
  const j = job(data,args.job_id);
  if (name === 'mendline.status.get') return {data,result:{job:copy(j)}};
  if (name === 'mendline.quotes.list') return {data,result:{quotes:j.quotes.map(q => quoteView(ctx,q))}};
  if (name === 'mendline.ticket.get') return {data,result:{ticket:copy(j.ticket)}};
  editable(j);
  if (name === 'mendline.quote.accept') {
    const q = activeQuote(ctx,j,args.quote_id);
    disposition(data,j,q,args.disposition);
    j.ticket = {revision:(j.ticket?.revision || 0)+1, quote_id:q.id, quote_generation:q.generation,
      method:q.method, part_ids:copy(q.part_ids), costs:copy(q.costs),
      completion_window:copy(q.completion_window), disposition:args.disposition,
      status:'draft', approval:null};
    j.status = 'ticket_draft';
    stamp(ctx,j,'quote_accepted',{quote_id:q.id,ticket_revision:j.ticket.revision});
  } else if (name === 'mendline.ticket.approve') {
    assertTicket(j,args.ticket_revision);
    if (!['draft','held'].includes(j.ticket.status)) fail('invalid_state','Ticket cannot be approved in its current state.');
    activeQuote(ctx,j,j.ticket.quote_id);
    j.ticket.status='approved';
    j.ticket.approval={ticket_revision:j.ticket.revision,quote_id:j.ticket.quote_id,at:ctx.virtual_now};
    j.status='approved'; stamp(ctx,j,'ticket_approved',{ticket_revision:j.ticket.revision});
  } else if (name === 'mendline.ticket.hold') {
    assertTicket(j,args.ticket_revision);
    j.ticket.revision++; j.ticket.status='held'; j.ticket.approval=null;
    j.status='held'; stamp(ctx,j,'ticket_held');
  } else if (name === 'mendline.ticket.cancel') {
    if (j.ticket) { assertTicket(j,args.ticket_revision); j.ticket.revision++; j.ticket.status='cancelled'; j.ticket.approval=null; }
    j.status='cancelled'; stamp(ctx,j,'cancelled_before_start');
  } else fail('unknown_tool','Unsupported Mendline operation.');
  return {data,result:{job:copy(j)}};
}
function resolveJob(data, payload) {
  // Optional job_id is an assertion, never a way to bypass active-job selection.
  const j = unique(data.jobs.filter(j => j.item_id === payload.item_id && j.service_episode === payload.service_episode && !terminal(j)));
  if (payload.job_id !== undefined && payload.job_id !== j.id) fail('version_conflict','Resolved job differs from assertion.');
  if (payload.quote_version !== undefined && payload.quote_version !== j.quote_generation) fail('version_conflict','Quote generation differs from assertion.');
  return j;
}
function applyEvent(ctx, data, event) {
  const j = resolveJob(data,event.payload);
  const ec = {...ctx,virtual_now:event.at};
  if (event.operation === 'assessment.issue' || event.operation === 'assessment.revise') {
    if (event.operation === 'assessment.issue' && j.quote_generation !== 0) fail('invalid_state','First assessment already issued.');
    if (event.operation === 'assessment.revise' && j.quote_generation === 0) fail('invalid_state','No assessment to revise.');
    issue(ec,data,j,event.payload.assessment_spec_id);
  } else if (event.operation === 'production.start') {
    if (j.production && j.production.ticket_revision === j.ticket?.revision) return data;
    const t=j.ticket;
    if (j.status !== 'approved' || t?.status !== 'approved' || t.approval?.ticket_revision !== t.revision || t.approval.quote_id !== t.quote_id) fail('invalid_state','Production needs current exact-scope approval.');
    activeQuote(ec,j,t.quote_id);
    j.production={ticket_revision:t.revision,quote_id:t.quote_id,scope:copy(t),started_at:event.at,completed_at:null};
    j.status='in_production'; stamp(ec,j,'production_started',{ticket_revision:t.revision});
  } else if (event.operation === 'production.complete') {
    if (j.production?.completed_at) return data;
    if (j.status !== 'in_production') fail('invalid_state','Production has not started.');
    j.production.completed_at=event.at; j.status='complete'; stamp(ec,j,'production_completed');
  } else fail('invalid_event','Unsupported Mendline event.');
  return data;
}
module.exports={handleTool,applyEvent,resolveJob,quoteView};
