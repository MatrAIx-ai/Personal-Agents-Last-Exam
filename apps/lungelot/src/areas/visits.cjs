'use strict';
// Visits (W5): check-in history, the digital key and the desk scan event. A check-in is committed admitted or refused with
// the rule's reason (src/engines/access.cjs); a refusal is a business outcome, not an error.
const c = require('../common.cjs');
const {zone, ids} = c;
const access = require('../engines/access.cjs');

const {written} = c;

function record(ctx, data, {checkin_id, member_id, club_id, method, trace}) {
  const at = c.nowIso(ctx), r = access.evaluate(data, member_id, club_id, at);
  data.checkins.push({checkin_id, member_id, club_id, at, outcome:r.outcome, reason:r.reason, method, event_id:trace.event_id || null, request_id:trace.request_id || null});
  return {record_ids:[checkin_id], change:'checkin.' + r.outcome, detail:r.reason ? {reason:r.reason} : null, outcome:r};
}

// lungelot.visits.list: check-ins newest first for a month, club, member and outcome, with admitted and refused counts per
// member over the whole filter (the limit applies to the list only).
function list(ctx, data, args) {
  if (args.month !== undefined && !zone.isDate(args.month + '-01')) c.fail('invalid_arguments', 'month must be a calendar month (YYYY-MM).');
  if (args.club_id !== undefined) c.club(data, args.club_id);
  if (args.member_id !== undefined) c.member(data, args.member_id);
  const match = k => (args.month === undefined || zone.localDate(k.at).slice(0, 7) === args.month) && (args.club_id === undefined || k.club_id === args.club_id) &&
    (args.member_id === undefined || k.member_id === args.member_id) && (args.outcome === undefined || k.outcome === args.outcome);
  const found = data.checkins.filter(match).sort((a, b) => zone.parse(b.at) - zone.parse(a.at) || (a.checkin_id < b.checkin_id ? 1 : -1));
  const members = args.member_id !== undefined ? [args.member_id] : [data.profile.member_id, ...data.household.map(a => a.member_id)];
  const by_member = Object.fromEntries(members.map(id => [id, {admitted:0, refused:0}]));
  for (const k of found) by_member[k.member_id][k.outcome]++;
  return {
    checkins:found.slice(0, args.limit || 100).map(k => ({checkin_id:k.checkin_id, member:{member_id:k.member_id, name:c.member(data, k.member_id).name},
      club:c.clubRef(data, k.club_id), at:k.at, outcome:k.outcome, reason:k.reason, method:k.method})),
    counts:{by_member}
  };
}

// lungelot.visits.check_in: the digital key, the member's own act at the entrance; recorded even when refused.
// Errors in order: not_found (club, member).
function checkIn(ctx, data, args, trace) {
  c.club(data, args.id);
  const m = c.member(data, args.member_id);
  const checkin_id = ids.dated(data, 'chk', ids.memberKey(m.member_id), c.nowIso(ctx));
  const r = record(ctx, data, {checkin_id, member_id:m.member_id, club_id:args.id, method:'digital_key', trace});
  return written(ctx, data, trace, r, {checkin_id, outcome:r.outcome.outcome, reason:r.outcome.reason});
}

// lungelot.checkin.recorded: a desk scan [§2 W5]. Rejected when, in order: not_found (member, club), duplicate_id.
function checkinRecorded(ctx, data, payload, trace) {
  const m = c.member(data, payload.member_id);
  c.club(data, payload.club_id);
  if (ids.allIds(data).has(payload.checkin_id)) c.fail('duplicate_id', 'The ID ' + payload.checkin_id + ' is already in use; a desk scan needs a new check-in ID.');
  const r = record(ctx, data, {checkin_id:payload.checkin_id, member_id:m.member_id, club_id:payload.club_id, method:'desk', trace});
  c.append(ctx, data, {trace, record_ids:r.record_ids, change:r.change, detail:r.detail});
}

module.exports = {tools:{'visits.list':list, 'visits.check_in':checkIn}, events:{'checkin.recorded':checkinRecorded}};
