'use strict';
const c = require('./common.cjs');
// Incoming events: {event_id, at, operation, payload}. Preconditions are checked
// before any Mail; a rejected event changes nothing and sends no Mail.
function affectedGuests(data, predicate) {
  const ids = new Set();
  for (const l of data.lessons) if (l.status === 'booked' && predicate(l.lesson_date, l)) ids.add(l.guest_id);
  for (const r of data.rentals) if (r.status === 'reserved' && predicate(r.pickup_date, r)) ids.add(r.guest_id);
  return [...ids];
}
function applyEvent(ctx, data, event) {
  const p = event.payload || {}, ectx = { ...ctx, virtual_now: event.at };
  if (event.operation === 'snowline.lift.closed') {
    const lift = c.find(data, 'lifts', p.lift_id); // unknown lift: rejected, no Mail
    if (lift.status === 'closed') c.fail('precondition_failed', 'Lift is already closed; no state change, no Mail.');
    lift.status = 'closed'; lift.closed_reason = p.reason || null;
    lift.expected_reopen_at = p.expected_reopen_at || null; lift.status_date = c.dateOf(event.at);
    lift.change_log = [...(lift.change_log || []), { at: event.at, from: 'open', to: 'closed', reason: p.reason || null }];
    c.stamp(ectx, lift, 'closed');
    for (const l of data.lessons) if (l.status === 'booked' && l.lift_id === lift.id && l.lesson_date >= c.dateOf(event.at)) {
      l.needs_move = true; c.stamp(ectx, l, 'needs_move');
    }
    const guests = affectedGuests(data, (date, rec) => date >= c.dateOf(event.at) && rec.lift_id === lift.id);
    for (const gid of guests) c.notify(ectx, data, { kind: 'lift', target: lift, resulting_status: 'closed',
      dedup_key: event.event_id + ':' + gid, recipient_person_id: c.personFor(data, gid),
      title: 'Snowline lift closed', text: lift.name + ' is closed' + (p.reason ? ' (' + p.reason + ')' : '') +
        (p.expected_reopen_at ? '; expected to reopen ' + p.expected_reopen_at : '') + '. Bookings using it may need to move.' });
  } else if (event.operation === 'snowline.lift.reopened') {
    const lift = c.find(data, 'lifts', p.lift_id);
    if (lift.status === 'open') c.fail('precondition_failed', 'Lift is already open; no state change, no Mail.');
    lift.status = 'open'; lift.closed_reason = null; lift.expected_reopen_at = null; lift.status_date = c.dateOf(event.at);
    lift.change_log = [...(lift.change_log || []), { at: event.at, from: 'closed', to: 'open', reason: null }];
    c.stamp(ectx, lift, 'reopened'); // lessons are not automatically moved back
  } else if (event.operation === 'snowline.weather.warning') {
    // Exactly-once: a retried warning event is a no-op (no second Mail per guest).
    if (data.warnings.some(w => w.id === p.warning_id)) return data;
    if (!p.warning_id || !p.window_start || !p.window_end || Date.parse(p.window_start) >= Date.parse(p.window_end))
      c.fail('precondition_failed', 'Warning window is invalid; no state change, no Mail.');
    for (const id of p.affected_lift_ids || []) c.find(data, 'lifts', id); // unknown lift: rejected, no Mail
    const warning = c.create(ectx, data, 'warnings', 'warning', {
      id: p.warning_id, severity: p.severity || 'storm', status: 'active',
      window_start: p.window_start, window_end: p.window_end,
      affected_lift_ids: p.affected_lift_ids || [], headline: p.headline || 'Storm warning in effect'
    });
    const guests = affectedGuests(data, date => c.dateOf(p.window_start) <= date && date <= c.dateOf(p.window_end));
    for (const gid of guests) c.notify(ectx, data, { kind: 'weather_warning', target: warning,
      resulting_status: 'active', dedup_key: p.warning_id + ':' + gid,
      recipient_person_id: c.personFor(data, gid), title: 'Snowline storm warning',
      text: 'A ' + warning.severity + ' warning is in effect ' + p.window_start + ' to ' + p.window_end +
        ' America/Los_Angeles. Your lesson/rental booking may be at risk; check Snowline for lift status and move options.' });
  } else c.fail('invalid_event', 'Unsupported Snowline event.');
  return data;
}
module.exports = { applyEvent };
