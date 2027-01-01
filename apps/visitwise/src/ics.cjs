'use strict';
// iCalendar export (RFC 5545). Each visit is its own file with one event in UTC, which is what Calendar's import takes, and
// one file holds them all. An event names the patient, the clinician and the place, never the visit reason.
const catalog = require('./catalog.cjs');
const {isUpcoming} = require('./appointments.cjs');
const {fail, nowMs} = require('./common.cjs');

const escape = s => String(s).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const utc = ms => new Date(ms).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
// Lines of at most 75 octets, continued with a leading space.
function fold(line) {
  let out = '', n = 0;
  for (const c of line) {
    const k = Buffer.byteLength(c);
    if (n + k > 73) { out += '\r\n '; n = 1; }
    out += c; n += k;
  }
  return out;
}
const file = events => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Visitwise//Visits//EN', ...events.flat(), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';

function event(ix, ctx, a) {
  const patient = ix.patients.get(a.patient_id), provider = ix.published.get(a.provider_id), location = ix.locations.get(a.location_id);
  const own = patient.person_id === ix.data.household.account_holder_person_id, cancelled = a.status !== 'booked' && a.status !== 'completed';
  // Every move or cancellation raises the sequence, so an earlier import is updated instead of doubled.
  const sequence = a.history.filter(h => h.action === 'moved_by_practice').length + (cancelled ? 1 : 0);
  return ['BEGIN:VEVENT', 'UID:' + escape(a.id + '.' + ix.data.account_id + '@visitwise'), 'DTSTAMP:' + utc(nowMs(ctx)), 'DTSTART:' + utc(Date.parse(a.start)), 'DTEND:' + utc(Date.parse(a.end)),
    'SUMMARY:' + escape((own ? 'Visit' : patient.first_name + '\'s visit') + ' with ' + provider.display_name),
    'LOCATION:' + escape(a.visit_type === 'video' ? 'Video visit' : catalog.practiceOf(ix, provider).name + ', ' + catalog.addressLine(location)),
    'SEQUENCE:' + sequence, 'STATUS:' + (cancelled ? 'CANCELLED' : 'CONFIRMED'), 'END:VEVENT'];
}
function exportIcs(ctx, data, args) {
  const ix = catalog.index(data);
  if (args.appointment_ids && args.patient_id) fail('invalid_arguments', 'Choose appointment_ids or patient_id, not both.');
  if (args.patient_id) catalog.patient(ix, args.patient_id);
  const chosen = args.appointment_ids ? args.appointment_ids.map(id => catalog.appointment(ix, id))
    : data.appointments.filter(a => isUpcoming(ctx, a) && (!args.patient_id || a.patient_id === args.patient_id));
  const rows = [...chosen].sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || (a.id < b.id ? -1 : 1)).map(a => ({a, lines: event(ix, ctx, a)}));
  return {files: rows.map(({a, lines}) => ({appointment_id: a.id, filename: 'visit-' + a.id + '.ics', text: file([lines])})),
    calendar: {filename: 'visitwise-visits.ics', text: file(rows.map(r => r.lines))}};
}
module.exports = {exportIcs};
