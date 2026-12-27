'use strict';
// Freezes (W2): the cap and start options, request and end quotes, the request with an optional provider note, ending or
// cancelling a freeze, and the club's decision on the note. Checks, figures and effects come from src/engines/freeze.cjs;
// the note is checked before ctx.assets.add, so the business code wins over Core's own attachment check.
const c = require('../common.cjs');
const freeze = require('../engines/freeze.cjs');
const quotes = require('../engines/quotes.cjs');
const membership = require('../engines/membership.cjs');
const notices = require('../notices.cjs');

const {written} = c;
function notice(ctx, data, subkind, freezeId, trace) {
  const n = notices.build('freeze_update', subkind, data, {object_id:freezeId, request_id:trace.request_id || null, event_id:trace.event_id || null, nowMs:ctx.virtual_now});
  data.notices.push(n);
  return n.notice_id;
}
const requestInputs = args => ({start:args.start, cycles:args.cycles, kind:args.kind === undefined ? 'standard' : args.kind});

// lungelot.freeze.list: every freeze (note metadata only), the cap of this and next year, the earliest start, the next
// three billing dates as start options, and the membership flags.
function list(ctx, data) {
  const year = Number(c.today(ctx).slice(0, 4));
  return {freezes:data.freezes.slice().sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : 0)).map(f => structuredClone(f)),
    cap:[freeze.cap(data, year), freeze.cap(data, year + 1)], earliest_start:freeze.earliestStart(data, ctx.virtual_now),
    start_options:freeze.startOptions(data, ctx.virtual_now), flags:membership.flags(data, ctx.virtual_now)};
}

// lungelot.freeze.quote: with id, the end quote of that freeze (not_found, not_active); otherwise the request quote
// (start defaults to the earliest start, cycles to the minimum, kind to standard), with freeze.request's checks 1-7.
function quote(ctx, data, args) {
  const body = args.id !== undefined ? quotes.build('freeze_end', data, {id:args.id}, ctx.virtual_now)
    : quotes.build('freeze_request', data, {start:args.start, cycles:args.cycles, kind:args.kind}, ctx.virtual_now);
  return {...quotes.token(body), quote:body};
}

// lungelot.freeze.request. Errors in order: not_active, cancellation_pending, not_in_good_standing, invalid_length,
// deadline_passed, overlaps_freeze, yearly_cap_reached, (medical) note_required, attachment_invalid, attachment_limit,
// quote_stale. A note with a standard freeze is invalid_arguments.
function request(ctx, data, args, trace) {
  const now = ctx.virtual_now, inputs = requestInputs(args), note = args.note === undefined ? null : args.note;
  if (inputs.kind !== 'medical' && note) c.fail('invalid_arguments', 'A provider note goes only with a medical freeze.');
  freeze.checkRequest(data, inputs, now);
  const checked = freeze.checkNote(data, {kind:inputs.kind, note}, now);
  const q = quotes.verify('freeze_request', data, {...inputs, quote_id:args.quote_id}, now);
  const freeze_id = freeze.freezeId(data, inputs.start);
  let stored = null;
  if (checked) {
    const [assetId] = ctx.assets.add({object_type:'freeze', object_id:freeze_id, files:[checked.file]});
    stored = freeze.noteRecord(checked, assetId, now);
  }
  const changed = freeze.apply(data, {...inputs, freeze_id, note:stored, quote_id:q.quote_id, change_sha256:q.change_sha256}, now);
  const n = notice(ctx, data, 'scheduled', freeze_id, trace);
  return written(ctx, data, trace, {record_ids:[...changed, n, ...(stored ? [stored.asset_id] : [])], change:'freeze.requested', notice_ids:[n],
    detail:{start:inputs.start, cycles:inputs.cycles, kind:inputs.kind}},
  {freeze_id, state:'scheduled', change_sha256:q.change_sha256,
    note:stored && {asset_id:stored.asset_id, sha256:stored.sha256, bytes:stored.bytes, mime_type:stored.mime_type}});
}

// lungelot.freeze.end. Errors in order: not_found, not_active, (active) quote_stale, payment_method_expired,
// payment_declined. A scheduled freeze is cancelled free; an active one ends today and the prorated dues minus this
// cycle's fee are charged at once to the default card.
function end(ctx, data, args, trace) {
  const now = ctx.virtual_now, body = quotes.build('freeze_end', data, {id:args.id}, now);
  if (body.mode === 'cancel') {
    const changed = freeze.end(data, {id:args.id, trace}, now);
    return written(ctx, data, trace, {record_ids:changed, change:'freeze.cancelled', detail:{start:c.freeze(data, args.id).start}},
      {freeze_id:args.id, state:'cancelled', charge_id:null, change_sha256:null});
  }
  const q = quotes.verify('freeze_end', data, {id:args.id, quote_id:args.quote_id}, now);
  const changed = freeze.end(data, {id:args.id, trace}, now);
  const charge = data.charges.find(x => x.kind === 'freeze_end' && changed.includes(x.charge_id)) || null;
  const n = notice(ctx, data, 'ended_early', args.id, trace);
  return written(ctx, data, trace, {record_ids:[...changed, n], change:'freeze.ended_early', notice_ids:[n],
    detail:{ended_on:body.end_on, charge_cents:body.charge_cents}},
  {freeze_id:args.id, state:'ended_early', charge_id:charge && charge.charge_id, change_sha256:q.change_sha256});
}

// lungelot.freeze.processed: the club's decision on a provider note. approved keeps the fee waived; note_rejected
// restores the fee for later postings, with a freeze_update notice. Rejected when, in order: not_found, no_note,
// invalid_event (the freeze is not scheduled or active, or the note is already decided).
function processed(ctx, data, payload, trace) {
  const f = c.freeze(data, payload.freeze_id);
  if (!f.note) c.fail('no_note', 'Freeze ' + f.freeze_id + ' has no provider note to decide on.');
  if (f.state !== 'scheduled' && f.state !== 'active') c.fail('invalid_event', 'Freeze ' + f.freeze_id + ' is ' + f.state.replace('_', ' ') + '; only a scheduled or active freeze takes a decision.');
  if (f.note.state !== 'on_file') c.fail('invalid_event', 'The note of freeze ' + f.freeze_id + ' was already ' + f.note.state + ' on ' + c.zone.longDate(f.note.decided_at) + '.');
  const rejected = payload.decision === 'note_rejected';
  Object.assign(f.note, {state:rejected ? 'rejected' : 'approved', decided_at:c.nowIso(ctx), decision_event_id:trace.event_id});
  const out = [f.freeze_id, f.note.asset_id];
  if (rejected) out.push(notice(ctx, data, 'note_rejected', f.freeze_id, trace));
  c.append(ctx, data, {trace, record_ids:out, change:rejected ? 'freeze.note_rejected' : 'freeze.note_approved', detail:{decision:payload.decision}});
}

module.exports = {tools:{'freeze.list':list, 'freeze.quote':quote, 'freeze.request':request, 'freeze.end':end}, events:{'freeze.processed':processed}};
