'use strict';
// What the family member and their Agent see. Every view carries the status read now (statusOf) beside the
// stored one, and the family's mark wherever a caregiver appears. Views never change the state.
const {copy, ms, member} = require('./util.cjs');
const rules = require('./rules.cjs');
const time = require('./time.cjs');

// ShiftCare's family portal writes staff as a first name and the initial of the last name ("Tamsin O").
function displayName(name) {
  const parts = name.trim().split(/\s+/);
  return parts.length < 2 ? parts[0] : parts[0] + ' ' + parts[parts.length - 1][0].toUpperCase();
}
function caregiverRef(data, id) {
  if (id === null) return null;
  const caregiver = data.caregivers.find(c => c.id === id);
  return {id, name: caregiver.name, display_name: displayName(caregiver.name), mark: caregiver.mark, note: caregiver.note};
}
// A care note as the signed-in member may see it: only shared notes, and their attachments only with that access.
function noteView(data, note) {
  const access = member(data).access;
  if (!note || !note.shared || !access.view_shift_notes) return null;
  return {id: note.id, text: note.text, created_at: note.created_at, caregiver: caregiverRef(data, note.caregiver_id),
    attachments: access.view_attachments ? copy(note.attachments) : [], attachments_hidden: access.view_attachments ? 0 : note.attachments.length};
}
// What was recorded for a completed visit: actual start and end, the tasks done and the shared note. Shown with the
// view_timeline access, as the reference portal shows it on the Timeline.
function careLog(data, timeRecord) {
  if (!timeRecord || !member(data).access.view_timeline) return null;
  const note = timeRecord.note_id === null ? null : data.notes.find(n => n.id === timeRecord.note_id);
  return {check_in: timeRecord.check_in, check_out: timeRecord.check_out, tasks_done: copy(timeRecord.tasks_done), note: noteView(data, note)};
}
const pendingChange = (data, visitId, now) => data.changes.find(c => c.visit_id === visitId && rules.statusOf(data, 'change', c, now) === 'pending') || null;
const pendingOffer = (data, visitId, now) => data.offers.find(o => o.visit_id === visitId && rules.statusOf(data, 'offer', o, now) === 'pending') || null;

// What cancelling the visit now would do: whether the tool would accept it, and the fee it would store.
function cancellation(data, visit, status, now) {
  const policy = data.agency;
  const allowed = ['scheduled', 'awaiting_substitute', 'unfilled'].includes(status) && !rules.started(visit, now);
  if (!allowed) return {allowed: false, late: false, fee_minutes: 0, fee_cents: 0, needs_representative: false};
  const cost = rules.cancellationCost(visit, status, now, policy);
  return {allowed: true, ...cost, needs_representative: cost.late};
}
// A visit the family can cancel now: it reads scheduled, awaiting_substitute or unfilled and has not started.
const cancellable = (data, record, now) => ['scheduled', 'awaiting_substitute', 'unfilled'].includes(rules.statusOf(data, 'visit', record, now)) && !rules.started(record, now);
// The later visits of a repeating visit's series that "this and all future" cancels with it, oldest first. A later visit
// that is already cancelled, or that has started, stays as it is.
function followingVisits(data, record, now) {
  return data.visits.filter(v => v.series_id === record.series_id && ms(v.start) > ms(record.start) && cancellable(data, v, now)).sort((a, b) => ms(a.start) - ms(b.start));
}
// How a repeating visit repeats, and what cancelling it with all later ones would cancel and cost now.
function repeats(data, record, now) {
  if (record.series_id === undefined) return null;
  const {id, ...series} = data.series.find(s => s.id === record.series_id);
  let future = null;
  if (cancellable(data, record, now)) {
    const all = [record, ...followingVisits(data, record, now)], costs = all.map(v => rules.cancellationCost(v, rules.statusOf(data, 'visit', v, now), now, data.agency));
    future = {visit_ids: all.map(v => v.id), fee_minutes: costs.reduce((n, c) => n + c.fee_minutes, 0), fee_cents: costs.reduce((n, c) => n + c.fee_cents, 0),
      needs_representative: costs.some(c => c.late),
      withdrawn_offer_ids: all.map(v => pendingOffer(data, v.id, now)?.id).filter(Boolean), withdrawn_change_ids: all.map(v => pendingChange(data, v.id, now)?.id).filter(Boolean)};
  }
  return {series_id: id, ...copy(series), cancelled_from: series.cancelled_from ?? null, this_and_future: future};
}
// When the visit came to the status it reads now. An unfilled visit has read so since its last offer closed.
function statusSince(data, record, status) {
  if (status === 'unfilled') {
    const last = data.offers.filter(o => o.visit_id === record.id).at(-1);
    if (last) return last.status === 'pending' ? last.respond_by : last.answered_at ?? last.updated_at;
  }
  const actions = {scheduled: ['created', 'substitute_accepted', 'reassigned'], awaiting_substitute: ['substitute_needed'], unfilled: ['substitute_needed']}[status] || [status];
  const entry = record.history.filter(h => actions.includes(h.action)).at(-1);
  return entry ? entry.at : record.updated_at;
}
function visit(data, record, now, recordsByVisit) {
  const zone = data.agency.time_zone, status = rules.statusOf(data, 'visit', record, now);
  const timeRecord = recordsByVisit ? recordsByVisit.get(record.id) || null : data.records.find(r => r.visit_id === record.id) || null;
  const change = pendingChange(data, record.id, now), offer = pendingOffer(data, record.id, now);
  const request = data.changes.find(c => c.kind === 'add' && c.result_visit_id === record.id) || null;
  const recorded = member(data).access.view_timeline;
  return {
    id: record.id, start: record.start, end: record.end,
    service: record.service, shift_name: record.shift_name ?? '', address: record.address ?? data.client.address, description: record.description,
    tasks: copy(record.tasks), requested_by_family: request ? request.id : null, repeats: repeats(data, record, now),
    local_date: time.localDate(zone, record.start), local_start: time.localTime(zone, record.start).slice(11),
    local_end: time.localTime(zone, record.end).slice(11), week_start: time.weekOf(zone, record.start),
    length_minutes: rules.minutesBetween(record.start, record.end),
    status, status_since: time.format(zone, ms(statusSince(data, record, status))), stored_status: record.status, final: rules.visitFinal(data, record, now),
    caregiver: caregiverRef(data, record.caregiver_id),
    cancelled_by: record.cancelled_by, cancel_reason: record.cancel_reason, late: record.late, fee_minutes: record.fee_minutes, fee_cents: record.fee_cents,
    counted_minutes: rules.countedMinutes(data, record, now, recordsByVisit),
    // What was recorded at the visit is the Timeline's: without view_timeline, neither the record nor its billed time.
    record_id: timeRecord && recorded ? timeRecord.id : null, billed_minutes: timeRecord && recorded ? timeRecord.billed_minutes : null, care_log: careLog(data, timeRecord),
    notice_limit: time.format(zone, rules.noticeLimit(record.start, data.agency)),
    cancel_now: cancellation(data, record, status, now),
    pending_change_id: change ? change.id : null, pending_offer_id: offer ? offer.id : null,
    created_at: record.created_at, updated_at: record.updated_at, history: copy(record.history)
  };
}
function change(data, record, now) {
  const target = record.visit_id === null ? null : data.visits.find(v => v.id === record.visit_id);
  return {...copy(record), shift_name: (target || record).shift_name ?? '', address: (target || record).address ?? data.client.address, status: rules.statusOf(data, 'change', record, now), stored_status: record.status,
    request_by: time.format(data.agency.time_zone, rules.changeLimits(record.previous_start, record.start, data.agency).request_by),
    caregiver: caregiverRef(data, record.caregiver_id)};
}
function offer(data, record, now) {
  const target = data.visits.find(v => v.id === record.visit_id);
  return {...copy(record), status: rules.statusOf(data, 'offer', record, now), stored_status: record.status,
    caregiver: caregiverRef(data, record.caregiver_id),
    visit: {id: target.id, start: target.start, end: target.end, status: rules.statusOf(data, 'visit', target, now)}};
}
function dispute(data, record) {
  return copy(record);
}
function timeRecord(data, record, now) {
  const target = data.visits.find(v => v.id === record.visit_id);
  const disputed = record.dispute_id === null ? null : data.disputes.find(d => d.id === record.dispute_id);
  const status = rules.statusOf(data, 'record', record, now);
  return {...copy(record), status, stored_status: record.status,
    can_dispute: status === 'recorded' && record.dispute_id === null && ms(now) <= ms(record.dispute_until),
    caregiver: caregiverRef(data, target.caregiver_id),
    visit: {id: target.id, start: target.start, end: target.end, scheduled_minutes: rules.minutesBetween(target.start, target.end)},
    dispute: disputed ? dispute(data, disputed) : null};
}
function caregiver(data, record, now) {
  const upcoming = data.visits.filter(v => v.caregiver_id === record.id && rules.statusOf(data, 'visit', v, now) === 'scheduled' && ms(v.start) >= ms(now));
  return {...copy(record), display_name: displayName(record.name), upcoming_visit_ids: upcoming.map(v => v.id),
    services_completed: data.visits.filter(v => v.caregiver_id === record.id && v.status === 'completed').length,
    pending_offer_ids: data.offers.filter(o => o.caregiver_id === record.id && rules.statusOf(data, 'offer', o, now) === 'pending').map(o => o.id)};
}
// One week: totals, the authorization that applies, and the visits of each local day, so a week page is thin.
function week(data, monday, now) {
  const totals = rules.weekTotals(data, monday, now);
  const recordsByVisit = new Map(data.records.map(r => [r.visit_id, r]));
  const zone = data.agency.time_zone;
  const views = totals.visit_ids.map(id => visit(data, data.visits.find(v => v.id === id), now, recordsByVisit)).sort((a, b) => ms(a.start) - ms(b.start));
  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = time.addDays(monday, i), list = views.filter(v => v.local_date === date);
    days.push({date, weekday: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][i],
      counted_minutes: list.reduce((n, v) => n + v.counted_minutes, 0), visits: list});
  }
  const period = rules.authorizationPeriodFor(data.authorization, monday);
  const {visit_ids, ...rest} = totals;
  return {...rest, time_zone: zone, hourly_rate_cents: data.agency.hourly_rate_cents,
    authorization_period_id: period ? period.id : null, previous_week_start: time.addDays(monday, -7), next_week_start: time.addDays(monday, 7), days};
}

function planChange(data, record) {
  return copy(record);
}
// A reminder on the bell for a service the family asked for, from 72 hours before it starts until it starts, as ShiftCare's
// portal shows one. It is worked out when the bell is read: Core runs no App code when the clock moves, so there is no
// moment at which a notice could be recorded and sent by email.
const REMINDER_HOURS = 72;
function upcoming(data, now) {
  const zone = data.agency.time_zone, items = [];
  for (const c of data.changes) {
    if (c.kind !== 'add') continue;
    const target = c.status === 'approved' ? data.visits.find(v => v.id === c.result_visit_id) : c;
    const live = c.status === 'approved' ? cancellable(data, target, now) : rules.statusOf(data, 'change', c, now) === 'pending';
    const from = Math.max(ms(target.start) - REMINDER_HOURS * 3600000, ms(c.created_at));
    if (!live || from > ms(now) || ms(target.start) <= ms(now)) continue;
    const days = Math.round((ms(target.start) - from) / 86400000), date = time.localDate(zone, target.start);
    // Named after the request, also once it is approved, so that a reminder that was deleted stays deleted.
    items.push({id: 'upcoming-' + c.id, type: 'upcoming_service', title: 'Upcoming Service happens in ' + (days === 1 ? '1 day' : days + ' days'),
      text: 'The service is on ' + time.dayName(date).slice(0, 3) + ', ' + time.shortDate(date) + ', ' + time.clock(zone, target.start) + '-' + time.clock(zone, target.end) + '.',
      at: time.format(zone, from), object_type: target === c ? 'change_request' : 'visit', object_id: target.id});
  }
  return items;
}
// Messages with the conversation's staff member, the sender's name, the reactions with who gave them, and who has read
// each: everyone but its sender whose read marker is on this message or a later one of the conversation.
function messages(data, records) {
  const place = new Map(data.messages.map((m, k) => [m.id, k]));
  const people = new Map([...data.family, ...data.agency.staff].map(p => [p.id, p.name]));
  return records.map(record => {
    const staff = data.agency.staff.find(s => s.id === record.staff_id), sender = record.sender === 'family' ? record.member_id : record.staff_id;
    return {...copy(record), attachments: copy(record.attachments ?? []), staff: {id: staff.id, name: staff.name, title: staff.title}, sender_name: people.get(sender),
      reactions: (record.reactions ?? []).map(r => ({by: r.by, name: people.get(r.by), reaction: r.reaction, at: r.at})),
      read_by: data.message_reads.filter(r => r.staff_id === record.staff_id && r.member_id === record.member_id && r.reader_id !== sender && place.get(r.message_id) >= place.get(record.id)).map(r => ({id: r.reader_id, name: people.get(r.reader_id)}))};
  });
}
const message = (data, record) => messages(data, [record])[0];
// The agency's messages a family member has not read yet, by conversation: those after the member's read marker in it.
function unread(data, memberId) {
  const place = new Map(data.messages.map((m, k) => [m.id, k])), marker = new Map(data.message_reads.filter(r => r.reader_id === memberId).map(r => [r.staff_id, place.get(r.message_id)]));
  const count = new Map();
  data.messages.forEach((m, k) => { if (m.member_id === memberId && m.sender === 'agency' && k > (marker.get(m.staff_id) ?? -1)) count.set(m.staff_id, (count.get(m.staff_id) || 0) + 1); });
  return data.agency.staff.filter(s => count.has(s.id)).map(s => ({staff_id: s.id, count: count.get(s.id)}));
}

module.exports = {displayName, noteView, careLog, planChange, message, messages, unread, upcoming, cancellable, followingVisits, caregiverRef, pendingChange, pendingOffer, visit, change, offer, dispute, timeRecord, caregiver, week};
