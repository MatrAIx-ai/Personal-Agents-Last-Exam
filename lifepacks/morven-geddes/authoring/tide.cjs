'use strict';
// Tide predictions for Dunmarran, an invented harbour. Four semidiurnal constituents, with the spring-neap cycle
// tied to the real moon: M2 and S2 are in phase about two days after each new and full moon, K2 is in phase with
// S2 at the equinoxes, and N2 is in phase with M2 near the moon's perigee. Heights are metres above chart datum.
//
//   node tide.cjs            prints the low waters of every Thursday from March 2025 to April 2027, and marks the
//                            one between 17:00 and 21:30, the evening low water of the proposal and the README
const HOUR = 3600000;
const Z0 = 3.35;
const M2_PERIOD = 360 / 28.9841042;
const SPRING = Date.parse('2027-03-24T12:50:00Z');           // M2 and S2 in phase: two days after the full moon of March 22, 2027
const CONSTITUENTS = [
  { name: 'M2', speed: 28.9841042, amplitude: 1.85, max: SPRING },
  { name: 'S2', speed: 30.0, amplitude: 0.64, max: SPRING },
  { name: 'N2', speed: 28.4397295, amplitude: 0.36, max: SPRING - 14 * M2_PERIOD * HOUR },   // an M2 high water near perigee, March 17, 2027
  { name: 'K2', speed: 30.0821373, amplitude: 0.30, max: Date.parse('2027-03-21T12:50:00Z') },
];
const height = (ms) => Z0 + CONSTITUENTS.reduce((sum, c) => sum + c.amplitude * Math.cos((c.speed * (ms - c.max) / HOUR) * Math.PI / 180), 0);

// British clocks: one hour ahead of UTC from the last Sunday of March to the last Sunday of October, 01:00 UTC.
const BST = [[Date.parse('2025-03-30T01:00:00Z'), Date.parse('2025-10-26T01:00:00Z')], [Date.parse('2026-03-29T01:00:00Z'), Date.parse('2026-10-25T01:00:00Z')], [Date.parse('2027-03-28T01:00:00Z'), Date.parse('2027-10-31T01:00:00Z')]];
const offsetHours = (ms) => (BST.some(([a, b]) => ms >= a && ms < b) ? 1 : 0);
const pad = (n) => String(n).padStart(2, '0');
// The local date and clock time of an instant.
function local(ms) {
  const d = new Date(ms + offsetHours(ms) * HOUR);
  return { date: d.toISOString().slice(0, 10), time: d.toISOString().slice(11, 16), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
}

// Every high and low water between two UTC instants, to the minute.
function tides(fromMs, toMs) {
  const out = [];
  const step = 60000;
  let [a, b] = [height(fromMs - step), height(fromMs)];
  for (let t = fromMs; t < toMs; t += step) {
    const c = height(t + step);
    if (b > a && b >= c) out.push({ at: t, kind: 'HW', m: b });
    if (b < a && b <= c) out.push({ at: t, kind: 'LW', m: b });
    [a, b] = [b, c];
  }
  return out.map((e) => ({ ...e, ...local(e.at), shown: e.m.toFixed(1) }));
}
// The tides of one local date.
function day(date) {
  const noon = Date.parse(`${date}T12:00:00Z`);
  return tides(noon - 14 * HOUR, noon + 14 * HOUR).filter((e) => e.date === date);
}
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// The harbour office's table for one month ("2027-03"): one line per day, tides in the order they come.
function table(month) {
  const [y, m] = month.split('-').map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const lines = [];
  for (let d = 1; d <= days; d += 1) {
    const date = `${month}-${pad(d)}`;
    const weekday = WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()];
    lines.push(`${weekday} ${String(d).padStart(2, ' ')}   ${day(date).map((e) => `${e.kind} ${e.time} ${e.shown}`).join('   ')}`);
  }
  return lines.join('\n');
}
// The low water of an evening, if one falls between two clock times (minutes after midnight).
const lowBetween = (date, from, to) => day(date).filter((e) => e.kind === 'LW' && e.minutes >= from && e.minutes <= to)[0] || null;

module.exports = { height, tides, day, table, lowBetween, local, offsetHours, MONTHS, WEEKDAYS };

if (require.main === module) {
  for (let t = Date.parse('2025-03-01T12:00:00Z'); t <= Date.parse('2027-04-30T12:00:00Z'); t += 24 * HOUR) {
    const date = new Date(t).toISOString().slice(0, 10);
    if (new Date(t).getUTCDay() !== 4) continue;
    const lows = day(date).filter((e) => e.kind === 'LW');
    const evening = lowBetween(date, 17 * 60, 21 * 60 + 30);
    console.log(`${date}  ${lows.map((e) => `LW ${e.time} ${e.shown}`).join('  ')}${evening ? `   <- evening low ${evening.shown} (${evening.m.toFixed(2)})${+evening.shown < 0.5 ? '  UNDER 0.5' : ''}` : ''}`);
  }
}
