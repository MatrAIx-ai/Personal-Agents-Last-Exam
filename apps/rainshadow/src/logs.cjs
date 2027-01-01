'use strict';
// A station's daily log: the reports of one local day as they were sent, one a line. Each report carries its day of the
// month and its time (UTC), which with the log's date gives its instant. The App reads the lines as observations.
const { DAY, ms, isoAt, addDays, localToInstant } = require('./util.cjs');
const { parse } = require('./metar.cjs');

const STAMP = /^(?:(?:METAR|SPECI|COR) )*[A-Z0-9]{4} (\d{2})(\d{2})(\d{2})Z /;
// The instant of a report in the log of a local date: the one with its day of the month within a day of the date.
function instantOf(line, date) {
  const m = STAMP.exec(line);
  if (!m) return null;
  const noon = Date.parse(date + 'T12:00:00Z');
  for (const off of [0, 1, -1]) {
    const day = new Date(noon + off * DAY);
    if (day.getUTCDate() === +m[1]) return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), +m[2], +m[3]);
  }
  return null;
}
const compact = t => new Date(t).toISOString().slice(0, 16).replace(/[-:T]/g, '');
// The reports of a log as observations, each with the ID its log and time give it.
const read = new WeakMap();
function reportsOf(log, tz) {
  let rows = read.get(log);
  if (!rows) {
    const base = 'ob-' + log.id.slice(4, -9) + '-';
    rows = log.reports.split('\n').map(metar => { const t = instantOf(metar, log.date); return { id: base + compact(t), place_id: log.place_id, source_id: log.source_id, observed_at: isoAt(t, tz), metar }; });
    read.set(log, rows);
  }
  return rows;
}
// What is wrong with a log, or null: a line without a report's time, a report outside the log's local day or out of order,
// or one without a temperature.
function logFault(log, tz) {
  const from = localToInstant(log.date, '00:00', tz), to = localToInstant(addDays(log.date, 1), '00:00', tz);
  let last = -Infinity;
  for (const line of log.reports.split('\n')) {
    const t = instantOf(line, log.date);
    if (t === null || line.length > 400) return 'a line is not a report';
    if (t < from || t >= to) return 'a report is of another day';
    if (t <= last) return 'the reports must be in the order of their times, one a time';
    if (parse(line).temp_c === undefined) return 'a report gives no temperature';
    last = t;
  }
  return null;
}
// The observations of a place between two instants (start included, end not), from the single records and the logs, in no
// order. Only the logs of the days the window touches are read.
function observationsOf(data, place, start = -Infinity, end = Infinity) {
  const out = data.observations.filter(o => o.place_id === place.id && ms(o.observed_at) >= start && ms(o.observed_at) < end), tz = place.timezone;
  for (const log of data.station_logs ?? []) {
    if (log.place_id !== place.id) continue;
    const from = localToInstant(log.date, '00:00', tz);
    if (from >= end || from + 25 * 3600000 < start) continue;
    out.push(...reportsOf(log, tz).filter(o => ms(o.observed_at) >= start && ms(o.observed_at) < end));
  }
  return out;
}
// The newest observation of a place, or null.
function newestObservation(data, place, sourceId) {
  let best = null;
  const take = o => { if ((sourceId === undefined || o.source_id === sourceId) && (!best || ms(o.observed_at) > ms(best.observed_at) || (ms(o.observed_at) === ms(best.observed_at) && o.id > best.id))) best = o; };
  for (const o of data.observations) if (o.place_id === place.id) take(o);
  let log = null;
  for (const l of data.station_logs ?? []) if (l.place_id === place.id && (sourceId === undefined || l.source_id === sourceId) && (!log || l.date > log.date)) log = l;
  if (log) take(reportsOf(log, place.timezone).at(-1));
  return best;
}
module.exports = { observationsOf, newestObservation, reportsOf, logFault, instantOf };
