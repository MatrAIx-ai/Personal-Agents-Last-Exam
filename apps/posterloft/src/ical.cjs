'use strict';
// One VCALENDAR with one VEVENT, in the bounded form the platform Calendar imports: UTC times,
// no property parameters, text escaped, lines folded at 75 octets.
// A backslash, a comma and a semicolon each get a backslash in front; a line break becomes "\n".
const escape = text => String(text).replace(/[\\,;]/g, char => '\\' + char).replace(/\r?\n/g, '\\n');
const stamp = iso => new Date(Date.parse(iso)).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
const encoder = new TextEncoder();
function fold(line) {
  let out = '', octets = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (octets + size > 73) { out += '\r\n '; octets = 1; }
    out += char;
    octets += size;
  }
  return out;
}
function event({uid, updated_at, start, end, summary, location, sequence, status}) {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PALE//Posterloft 0.1//EN', 'BEGIN:VEVENT', 'UID:' + escape(uid), 'DTSTAMP:' + stamp(updated_at),
    'DTSTART:' + stamp(start), 'DTEND:' + stamp(end), 'SUMMARY:' + escape(summary), 'LOCATION:' + escape(location), 'SEQUENCE:' + sequence,
    'STATUS:' + status.toUpperCase(), 'END:VEVENT', 'END:VCALENDAR'];
  return lines.map(fold).join('\r\n') + '\r\n';
}
module.exports = {event};
