'use strict';
// The PT session export (lungelot.pt.ics) [§3 Calendar]: one UTC VEVENT in Calendar 1.3.0's import subset, with UID,
// DTSTAMP, DTSTART, DTEND, SUMMARY, LOCATION, SEQUENCE and STATUS only (no parameters, DESCRIPTION or TZID), CRLF line
// endings and a final CRLF. A cancelled session exports STATUS:CANCELLED with its newer SEQUENCE.
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');
const pdf = require('./pdf.cjs');

const LIVE = new Set(['booked', 'completed']);
const find = (list, key, id) => (list || []).find(r => r[key] === id) || null;
const text = value => pdf.ascii(value).replace(/[\\;,]/g, ch => '\\' + ch);
// Content lines longer than 75 octets continue on a line starting with a space.
function fold(line) {
  const out = [line.slice(0, 75)];
  for (let i = 75; i < line.length; i += 74) out.push(' ' + line.slice(i, i + 74));
  return out.join('\r\n');
}

function ics(data, sessionId) {
  const s = find(data.pt_sessions, 'session_id', sessionId);
  if (!s) fail('not_found', 'There is no PT session ' + sessionId + '.');
  const trainer = find(data.trainers, 'trainer_id', s.trainer_id), club = find(data.clubs, 'club_id', s.club_id);
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lungelot//Member Portal//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    'UID:' + s.session_id + '@lungelot.example',
    'DTSTAMP:' + zone.utcStamp(s.changed_at || s.cancelled_at || s.booked_at),
    'DTSTART:' + zone.utcStamp(s.start),
    'DTEND:' + zone.utcStamp(s.end),
    'SUMMARY:' + text('Personal training with ' + (trainer ? trainer.name : s.trainer_id)),
    'LOCATION:' + text('Lungelot ' + (club ? club.name : s.club_id)),
    'SEQUENCE:' + s.ics_sequence,
    'STATUS:' + (LIVE.has(s.state) ? 'CONFIRMED' : 'CANCELLED'),
    'END:VEVENT', 'END:VCALENDAR'
  ];
  const out = lines.map(fold).join('\r\n') + '\r\n';
  return {file:pdf.fileOf(s.session_id + '.ics', 'text/calendar', Buffer.from(out, 'utf8')), text:out};
}

module.exports = {ics};
