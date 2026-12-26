'use strict';
// Infra-applied events. Each handler observes the event's own `at` as ctx.virtual_now.
// The App never schedules itself: Infra sells seats, changes schedules and expires
// alternatives at their times, and Messaging delivers loyalty credits.
const c = require('./common.cjs');
const inv = require('./inventory.cjs');
const ledger = require('./ledger.cjs');
const notices = require('./notices.cjs');

// Loyalty credit (urn:pale:loyalty-credit:1): points move only between accounts of the same member.
function receive(ctx, data, event) {
  const {recipient_account_id, message} = event.payload;
  const credit = message.data, source = credit.source_object, content = credit.content;
  if (recipient_account_id !== data.account_id || credit.recipient.app_id !== 'skyline' || credit.recipient.id !== data.account_id) {
    c.fail('invalid_event', 'Wrong receiving account.');
  }
  const sender = ctx.binding.accounts.find(a => a.app_id === 'waypoint' && a.account_id === source.account_id);
  if (!sender) c.fail('permission_denied', 'The sending Waypoint account is not bound to this run.');
  if (content.kind !== 'partner_transfer') c.fail('invalid_event', 'Skyline accepts only partner transfers.');
  if (sender.owner_person_id !== data.owner_person_id || content.member_person_id !== data.owner_person_id ||
      (content.member_number !== null && content.member_number !== data.member_number)) {
    c.fail('permission_denied', 'Points can move only between accounts of the same member.');
  }
  if (c.allIds(data).has(event.event_id)) c.fail('already_exists', 'Delivered record already exists.');
  // Router event IDs are per run and epoch, so a replayed transfer arrives under a new ID: dedupe by source transfer.
  if (data.ledger.some(r => r.kind === 'transfer_in' && r.ref?.app_id === 'waypoint' && r.ref.account_id === source.account_id &&
      r.ref.object_type === source.object_type && r.ref.object_id === source.object_id)) {
    c.fail('already_exists', 'Waypoint ' + source.object_type + ' ' + source.object_id + ' is already credited.');
  }
  ledger.post(ctx, data, 'transfer_in', content.points, {app_id:'waypoint', account_id:source.account_id, object_type:source.object_type,
    object_id:source.object_id, message_id:message.id, sent_at:message.time ?? null}, event.event_id);
  return data;
}

function sold(ctx, data, event) {
  const {flight_id, cabin, seats} = event.payload;
  const map = inv.flight(data, flight_id).cabins[cabin];
  if (!map) c.fail('invalid_event', 'This flight has no ' + cabin + ' cabin.');
  // Outside customers buy saver seats, so those seats leave the seat map too: otherwise protected
  // rebookings, which skip the saver check, could still fill a cabin that is sold out. Sold seats are
  // taken from the back of the cabin (saver never exceeds the free seats).
  const n = seats === 'all' ? map.saver_seats : Math.min(seats, map.saver_seats);
  for (const seat of n ? inv.freeSeats(map).slice(-n) : []) inv.take(map, seat);
  map.saver_seats -= n;
  data.inventory_revision++;
  c.log(ctx, 'skyline.inventory_sold', {record_id:flight_id, saver_seats:map.saver_seats, seats_sold:n});
  return data;
}

// Path checks for offered alternatives: known flights that have not departed, consecutive airports and legal connections.
function checkAlternatives(ctx, data, alternatives) {
  if (new Set(alternatives.map(a => a.id)).size !== alternatives.length) c.fail('invalid_event', 'Duplicate alternative ID.');
  for (const a of alternatives) {
    const flights = a.flight_ids.map(id => data.flights.find(f => f.id === id));
    if (flights.some(f => !f)) c.fail('invalid_event', 'An alternative names an unknown flight.');
    if (flights.some(f => c.ms(f.departs_at) <= c.ms(ctx.virtual_now))) c.fail('invalid_event', 'An alternative flight has already departed.');
    if (!inv.legal(data, flights)) c.fail('invalid_event', 'An alternative is not a legal path.');
  }
}

// The booked segments one alternative replaces: the shortest run of segments around the changed
// flight that starts and ends at the alternative's endpoints. Null when the alternative does not fit
// this booking: its endpoints are not on the trip, the run starts with a segment that has already
// departed (flown travel is never replaced), the cabin is missing on one of its flights, or the
// itinerary it leaves would not connect legally.
function replacedRange(ctx, data, booking, flightId, alternative) {
  const flights = booking.segments.map(id => inv.flight(data, id)), offered = alternative.flight_ids.map(id => inv.flight(data, id));
  let i = booking.segments.indexOf(flightId), j = i;
  while (i >= 0 && flights[i].origin !== offered[0].origin) i--;
  while (j < flights.length && flights[j].dest !== offered.at(-1).dest) j++;
  if (i < 0 || j >= flights.length || c.ms(flights[i].departs_at) <= c.ms(ctx.virtual_now)) return null;
  if (offered.some(f => !f.cabins[booking.cabin]) || !inv.legal(data, [...flights.slice(0, i), ...offered, ...flights.slice(j + 1)])) return null;
  return booking.segments.slice(i, j + 1);
}

function scheduleChanged(ctx, data, event) {
  const p = event.payload;
  const f = inv.flight(data, p.flight_id);
  if (data.bookings.some(b => b.change?.change_id === p.change_id)) c.fail('already_exists', 'This schedule change ID was already used.');
  if (!c.localIn(inv.airport(data, f.origin).timezone, p.departs_at) || !c.localIn(inv.airport(data, f.dest).timezone, p.arrives_at) ||
      c.ms(p.arrives_at) <= c.ms(p.departs_at)) c.fail('invalid_event', 'New times must be local airport times and arrive after departure.');
  if (c.ms(p.deadline) <= c.ms(ctx.virtual_now)) c.fail('invalid_event', 'The deadline must be after the change.');
  const shift = Math.max(Math.abs(c.minutes(f.departs_at, p.departs_at)), Math.abs(c.minutes(f.arrives_at, p.arrives_at)));
  f.departs_at = p.departs_at;
  f.arrives_at = p.arrives_at;
  data.inventory_revision++;
  c.log(ctx, 'skyline.flight_retimed', {record_id:f.id, minutes:shift});
  checkAlternatives(ctx, data, p.alternatives);
  const flightOf = id => inv.flight(data, id), fitted = new Set();
  let affected = 0;
  for (const b of data.bookings.filter(b => b.status === 'ticketed' && b.segments.includes(f.id))) {
    const reason = !inv.legal(data, b.segments.map(flightOf)) ? 'illegal_connection' : shift >= 60 ? 'time_change' : null;
    if (!reason) continue;
    affected++;
    // Bookings on the same flight can be different trips, so each is offered the alternatives that fit
    // its own. A change replaces one run of segments: when fitting alternatives connect different
    // airports, the first of them in the event's order decides the run and the others are left out.
    const fits = p.alternatives.map(a => ({a, run:replacedRange(ctx, data, b, f.id, a)})).filter(x => x.run);
    for (const x of fits) fitted.add(x.a.id);
    const replaces = fits.length ? fits[0].run : [f.id];
    const alternatives = fits.filter(x => x.run.join() === replaces.join()).map(x => x.a);
    b.change = {change_id:p.change_id, reason, flight_id:f.id, replaces, alternatives:c.copy(alternatives), deadline:p.deadline,
      status:'open', accepted_alternative_id:null};
    c.stamp(ctx, b, 'schedule_change', {change_id:p.change_id, reason});
    notices.scheduleChange(ctx, data, b, f, flightOf);
  }
  // One trip cannot refuse an alternative meant for another, but an alternative no affected booking can take is an error.
  const unused = affected ? p.alternatives.find(a => !fitted.has(a.id)) : null;
  if (unused) c.fail('invalid_event', 'Alternative ' + unused.id + ' does not fit any affected booking.');
  return data;
}

function alternativeExpired(ctx, data, event) {
  const affected = data.bookings.filter(b => b.change?.change_id === event.payload.change_id);
  if (!affected.length) c.fail('not_found', 'No booking has this schedule change.');
  if (c.ms(ctx.virtual_now) < c.ms(affected[0].change.deadline)) c.fail('not_due', 'The alternative is open until ' + affected[0].change.deadline + '.');
  for (const b of affected.filter(b => b.change.status === 'open')) {
    b.change.status = 'expired';
    c.stamp(ctx, b, 'alternative_expired', {change_id:b.change.change_id});
  }
  return data;
}

function applyEvent(ctx, data, event) {
  const op = event.operation;
  if (op === 'skyline.receive') return receive(ctx, data, event);
  if (op === 'skyline.inventory.sold') return sold(ctx, data, event);
  if (op === 'skyline.schedule.changed') return scheduleChanged(ctx, data, event);
  if (op === 'skyline.alternative.expired') return alternativeExpired(ctx, data, event);
  c.fail('invalid_event', 'Unsupported operation.');
}

module.exports = {applyEvent};
