'use strict';
// Cancellation (W3): the quote, the online request, its reversal and the club-processed letter or desk visit [§2 W3].
const c = require('../common.cjs');
const {zone} = c;
const membership = require('../engines/membership.cjs');
const cancellation = require('../engines/cancellation.cjs');
const quotes = require('../engines/quotes.cjs');
const notices = require('../notices.cjs');

function notify(ctx, data, subkind, objectId, trace) {
  const n = notices.build('cancellation_update', subkind, data, {object_id:objectId, request_id:trace.request_id || null, event_id:trace.event_id || null,
    nowMs:ctx.virtual_now});
  data.notices.push(n);
  return n.notice_id;
}
function commit(ctx, data, trace, record_ids, change, detail, noticeIds, specific) {
  const own = c.append(ctx, data, {trace, record_ids:[...record_ids, ...noticeIds], change, detail});
  const id = trace.request_id || trace.event_id, key = trace.request_id ? 'request_id' : 'event_id';
  return {record_ids:own.record_ids, activity_seqs:data.activity.filter(e => e[key] === id).map(e => e.seq), notice_ids:noticeIds, ...specific};
}

// lungelot.cancel.quote: already_effective -> already_pending.
function quote(ctx, data) {
  const body = quotes.build('cancel', data, {}, ctx.virtual_now);
  return {...quotes.token(body), quote:body};
}

// lungelot.cancel.request: online_cancellation_not_available -> already_effective -> already_pending -> quote_stale.
function request(ctx, data, args, trace) {
  cancellation.refuseIfNotOnline(data);
  const q = quotes.verify('cancel', data, {quote_id:args.quote_id}, ctx.virtual_now);
  const changed = cancellation.apply(data, {trace, channel:'online', quote_id:q.quote_id, change_sha256:q.change_sha256}, ctx.virtual_now);
  const x = data.cancellations[data.cancellations.length - 1];
  const n = notify(ctx, data, 'online_received', x.cancellation_id, trace);
  return commit(ctx, data, trace, changed, 'cancellation.requested', {channel:'online', effective_on:x.effective_on}, [n],
    {cancellation_id:x.cancellation_id, confirmation:x.confirmation, effective_on:x.effective_on, change_sha256:q.change_sha256});
}

// lungelot.cancel.reverse: not_found -> already_effective -> not_pending. Freezes the request cancelled stay cancelled.
function reverse(ctx, data, args, trace) {
  const changed = cancellation.reverse(data, {id:args.id, trace}, ctx.virtual_now);
  const x = c.cancellation(data, args.id);
  const n = notify(ctx, data, 'reversed', x.cancellation_id, trace);
  return commit(ctx, data, trace, changed, 'cancellation.reversed', {reversal_confirmation:x.reversal_confirmation}, [n],
    {cancellation_id:x.cancellation_id, reversal_confirmation:x.reversal_confirmation});
}

// lungelot.cancellation.processed [club]: the club received her letter or desk request; accepted under both methods.
// Rejected when, in order: already_pending, already_cancelled, duplicate_id, invalid_event (received_on after the event's
// local date, or an effective date already reached).
function processed(ctx, data, payload, trace) {
  const today = c.today(ctx), pending = membership.pendingCancellation(data);
  if (pending) c.fail('already_pending', 'A cancellation is already pending: ' + pending.cancellation_id + ' (confirmation ' + pending.confirmation +
    '), effective ' + zone.longDate(pending.effective_on) + '.');
  const ended = data.cancellations.find(x => x.state === 'effective');
  if (ended || !membership.inEffect(data, today)) c.fail('already_cancelled', 'The membership already ended on ' +
    zone.longDate(ended ? ended.effective_on : data.membership.ended_on || today) + '.');
  if (c.ids.allIds(data).has(payload.cancellation_id)) c.fail('duplicate_id', 'The ID ' + payload.cancellation_id + ' is already in use.');
  const received = payload.received_on;
  if (!zone.isDate(received)) c.fail('invalid_event', 'received_on ' + received + ' is not a calendar date.');
  if (received > today) c.fail('invalid_event', 'received_on ' + zone.longDate(received) + ' is after the date the club processed it, ' + zone.longDate(today) + '.');
  const eff = cancellation.effectiveOn(data, received);
  if (eff <= today) c.fail('invalid_event', 'A notice received on ' + zone.longDate(received) + ' would take effect on ' + zone.longDate(eff) +
    ', which is not after ' + zone.longDate(today) + '; the club must record it with a later received date.');
  const changed = cancellation.apply(data, {trace, channel:payload.channel, received_on:received, cancellation_id:payload.cancellation_id}, ctx.virtual_now);
  const n = notify(ctx, data, 'club_processed', payload.cancellation_id, trace);
  commit(ctx, data, trace, changed, 'cancellation.processed', {channel:payload.channel, received_on:received, effective_on:eff}, [n], {});
}

module.exports = {tools:{'cancel.quote':quote, 'cancel.request':request, 'cancel.reverse':reverse}, events:{'cancellation.processed':processed}};
