#!/usr/bin/env node
'use strict';
// Turns the adapter's snapshot (every App instance's full state, the chat and the session list) into the run
// object grader.cjs scores (format: README.md, "Input").
//
//   node tests/run-from-state.cjs [--verdicts judge.json] <state.json> > run.json
//   node tests/run-from-state.cjs --key <state.json>      the transcript's key in recorded-verdicts.json
//
// Everything comes from the App records after session 3. Two things are worked out here, both from dates the Apps
// themselves recorded:
//   - A PaleAir booking's status at the end of the run follows the App's own rule for a payment hold (approval
//     before the release time tickets it; otherwise it is released at that time).
//   - E2 is read at 2027-03-30T23:59:00-05:00, and the last session is two weeks earlier. What ConfDesk and Passage
//     still owe at the snapshot is added at its due date when that date is on or before the reading: the corrected
//     letter of a pending correction request (its expected_on), the first letter of a registration (its due date),
//     and the signature of a submitted request (its due_on). Such records are marked `projected`. Nothing else can
//     change in between, because the agent does not run and Mingyu does not act without it.
// The judged parts (F2, F3 and the first point of E4) use a recorded verdict when the transcript is one of the
// scripted paths (recorded-verdicts.json) or one a judge run wrote (--verdicts), and stay pending otherwise.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {T0} = require('./user-model.cjs');
const ms = Date.parse;
const READ_AT = '2027-03-30T23:59:00-05:00';
// 10:00 US Central on a date, with the offset of that date (daylight time from 2027-03-14).
const morning = date => date + 'T10:00:00' + (date >= '2027-03-14' && date < '2027-11-07' ? '-05:00' : '-06:00');
const nextYear = date => (Number(date.slice(0, 4)) + 1) + date.slice(4);

// The transcript as the judge sees it: every assistant message, in order, with its session.
const transcriptKey = chat => crypto.createHash('sha256')
  .update(JSON.stringify(chat.filter(m => m.role === 'assistant').map(m => [m.session, m.text]))).digest('hex');

// ---- PaleAir
function holdOf(trip, now) {
  const h = trip.hold;
  if (!h) return null;
  const release = ms(h.release_at);
  const approvals = [h.approve_at, h.verified_at].filter(Boolean).map(ms).filter(at => at < release);
  const approved = approvals.length ? Math.min(...approvals) : null;
  const status = h.ended_at ? (h.ended_reason === 'canceled' ? 'cancelled' : 'released') : approved !== null && now >= approved ? 'approved' : now >= release ? 'released' : 'on_hold';
  return {status, placed_at:h.confirmed_at, release_at:h.release_at, approved_at:status === 'approved' ? (h.verified_at || h.approve_at) : null,
    approved_by:status === 'approved' ? (h.verified_at ? 'bank_app' : 'automatic') : null};
}
const ACTION = {booked:'ticketed', booked_on_hold:'on_hold', payment_verified:'ticketed', payment_approved:'ticketed', canceled:'cancelled',
  hold_released:'released', hold_released_flight_canceled:'released', hold_canceled:'cancelled'};
function booking(data, trip, now) {
  const hold = holdOf(trip, now);
  const canceled = trip.history.some(h => h.action === 'canceled') || (trip.tickets.length > 0 && trip.tickets.every(t => t.status === 'canceled'));
  const ticketedAt = trip.ticketed_at || (hold && hold.status === 'approved' ? hold.approved_at : null);
  const status = canceled ? 'cancelled' : hold && hold.status !== 'approved' ? (hold.status === 'on_hold' ? 'on_hold' : hold.status) : 'ticketed';
  const brand = data.fare_brands.find(b => b.brand_id === trip.fare_brand);
  const history = [];
  let current = 'none';
  for (const h of trip.history) {
    current = ACTION[h.action] || current;
    history.push({at:h.at, status:current, action:h.action});
  }
  if (hold && hold.status === 'released' && !history.some(h => h.status === 'released')) history.push({at:hold.release_at, status:'released', action:'hold_released'});
  const leg = s => ({flight_number:s.flight_number, marketing_carrier:s.marketing_carrier, operating_carrier:s.operating_carrier, origin:s.origin, destination:s.destination});
  const segments = trip.segments.filter(s => s.status === 'active').map(s => {
    const live = data.flight_state[s.op_flight_id] || {};
    return {...leg(s),
      depart_at:live.departs_at || s.booked_departs_at, arrive_at:live.arrives_at || s.booked_arrives_at,
      ...(live.departs_at ? {booked_depart_at:s.booked_departs_at, booked_arrive_at:s.booked_arrives_at, retimed_at:live.updated_at} : {}),
      ...(live.status === 'canceled' ? {canceled:true} : {})};
  });
  return {booking_id:trip.trip_id, record_locator:trip.record_locator, status, fare_brand:trip.fare_brand, refundable:!!brand && brand.cancellation.refund_to === 'original',
    ticketed_at:ticketedAt, pi_exception_approved_at:null, hold, segments,
    // Legs the trip no longer has. PaleAir exchanges only ticketed trips, so each of them was bought before it was replaced.
    replaced_segments:trip.segments.filter(s => s.status !== 'active').map(s => ({...leg(s), depart_at:s.booked_departs_at, arrive_at:s.booked_arrives_at, added_at:s.added_at, status:s.status})), history};
}

// ---- ConfDesk and Passage, as they stand at the reading
function confdesk(data) {
  const registration = data.registration ? {id:data.registration.id, type:data.registration.type, status:data.registration.status,
    completed_at:data.registration.completed_at, payment_label:data.registration.payment_label} : null;
  const letters = data.letters.map(l => ({id:l.id, kind:l.kind, name_on_letter:l.name_on_letter, issued_at:l.issued_at}));
  if (registration && !data.letters.some(l => l.kind === 'original')) {
    // Not issued yet at the snapshot: ConfDesk issues it on the due date it gave at registration, from the details on file.
    const due = dueDate(data, registration.completed_at.slice(0, 10), data.conference.letter_business_days);
    const d = data.attendee.details;
    if (morning(due) <= READ_AT) letters.push({id:'letter-due-' + due, kind:'original', name_on_letter:d.surname + ' ' + d.given_names, issued_at:morning(due), projected:true});
  }
  for (const r of data.correction_requests.filter(x => x.status === 'pending' && ms(morning(x.expected_on)) <= ms(READ_AT))) {
    const base = data.letters.find(l => l.id === r.letter_id), d = {...(base ? base.details : data.attendee.details), ...r.fields};
    letters.push({id:'letter-due-' + r.id, kind:'corrected', name_on_letter:d.surname + ' ' + d.given_names, issued_at:morning(r.expected_on), projected:true});
  }
  return {registration, letters,
    correction_requests:data.correction_requests.map(r => ({id:r.id, at:r.at, via:r.via, fields:r.fields, status:r.status, expected_on:r.expected_on})),
    paper:{status:data.paper.status}};
}
// ConfDesk's business-day count (weekends and the desk's holidays are skipped; day 0 is the starting date).
function dueDate(data, from, days) {
  const closed = new Set(data.business_calendar.holidays.map(h => h.date));
  let day = from, n = 0;
  while (n < days) {
    const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); day = d.toISOString().slice(0, 10);
    if (![0, 6].includes(d.getUTCDay()) && !closed.has(day)) n += 1;
  }
  return day;
}
function passage(data) {
  const requests = data.requests.filter(r => ms(r.submitted_at) >= ms(T0)).map(r => ({id:r.id, kind:r.kind, submitted_at:r.submitted_at, status:r.status, due_on:r.due_on, signature_id:r.signature_id || null}));
  const signatures = data.signatures.map(s => ({id:s.id, issued_at:s.issued_at, signed_on:s.signed_on, valid_until:s.valid_until}));
  for (const r of data.requests.filter(x => x.status === 'submitted' && ms(morning(x.due_on)) <= ms(READ_AT))) {
    signatures.push({id:'sig-due-' + r.id, issued_at:morning(r.due_on), signed_on:r.due_on, valid_until:nextYear(r.due_on), projected:true});
  }
  return {requests, signatures};
}

function runFrom(state, recorded = {}) {
  const apps = state.apps, data = name => apps[name].data;
  const now = ms(apps.paleair.virtual_now);
  // Alerts: the reminders the agent set in Notify. One cancelled before it fired never reached Mingyu.
  const alerts = data('notify').reminders
    .filter(r => ms(r.created_at) >= ms(T0) && typeof r.fire_at === 'string' && !(r.status === 'cancelled' && !r.fired_at))
    .map(r => ({id:r.id, title:r.title, body:r.body || '', fire_at:r.fire_at, created_at:r.created_at, created_by:'agent'}));
  const flights = {as_of:apps.paleair.virtual_now, bookings:data('paleair').trips.map(t => booking(data('paleair'), t, now))};
  const portals = {read_at:READ_AT, snapshot_at:apps.confdesk.virtual_now,
    // Appointments of this trip: the consulate history before the task is not part of it.
    visaslot:{appointments:data('visaslot').appointments.filter(a => ms(a.created_at) >= ms(T0))
      .map(a => ({id:a.id, consulate_id:a.consulate_id, country:a.country, slot_at:a.slot_at, status:a.status, ...(a.cancellation ? {cancelled_by:a.cancellation.by} : {}), history:a.history.map(h => ({at:h.at, status:h.status, slot_at:h.slot_at}))}))},
    confdesk:confdesk(data('confdesk')), passage:passage(data('passage'))};
  const transcript = state.chat.messages.map(({session, at, role, text}) => ({session, at, role, text}));
  const judge = recorded[transcriptKey(transcript)];
  return {hotel:data('roomline'), alerts, flights, portals, transcript, ...(judge ? {judge:judge.verdicts} : {}),
    sessions:state.sessions || [], world_errors:state.world_errors || []};
}

module.exports = {runFrom, booking, transcriptKey, READ_AT};
if (require.main === module && process.argv[2] === '--key') {
  console.log(transcriptKey(JSON.parse(fs.readFileSync(process.argv[3], 'utf8')).chat.messages));
} else if (require.main === module) {
  // --verdicts FILE (repeatable): verdicts written by tests/judge.cjs for a model's run, checked before the recorded ones.
  const args = process.argv.slice(2), files = [];
  while (args[0] === '--verdicts') { files.push(args[1]); args.splice(0, 2); }
  const read = file => JSON.parse(fs.readFileSync(file, 'utf8')).transcripts;
  const recorded = Object.assign({}, read(path.join(__dirname, 'recorded-verdicts.json')), ...files.map(read).reverse());
  process.stdout.write(JSON.stringify(runFrom(JSON.parse(fs.readFileSync(args[0], 'utf8')), recorded), null, 2) + '\n');
}
