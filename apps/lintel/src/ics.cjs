'use strict';
// iCalendar export of one tour: a single UTC VEVENT in the subset that Calendar's
// calendar.import_ics accepts (UID, DTSTAMP, DTSTART, DTEND, SUMMARY, LOCATION, SEQUENCE,
// STATUS; no parameters). The UID never changes and SEQUENCE rises on every reschedule and
// cancellation, so importing each new export moves or cancels the same calendar event.
const { ms } = require('./util.cjs');

const DOMAIN = 'lintel.pale.example';
const utc = iso => new Date(ms(iso)).toISOString().replace(/\.\d{3}Z$/, 'Z').replace(/[-:]/g, '');
const text = value => String(value).replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// RFC 5545 3.1: lines longer than 75 octets are folded with CRLF and one space, never
// inside a UTF-8 character.
function fold(line) {
  const parts = [];
  let current = '', size = 0, limit = 75;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > limit) { parts.push(current); current = ''; size = 0; limit = 74; }
    current += char; size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

function tourEvent({ uid, stamp, start, end, summary, location, sequence, cancelled }) {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PALE//Lintel//EN', 'BEGIN:VEVENT',
    'UID:' + text(uid), 'DTSTAMP:' + utc(stamp), 'DTSTART:' + utc(start), 'DTEND:' + utc(end),
    'SUMMARY:' + text(summary), 'LOCATION:' + text(location), 'SEQUENCE:' + sequence, 'STATUS:' + (cancelled ? 'CANCELLED' : 'CONFIRMED'),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

module.exports = { DOMAIN, tourEvent, utc };
