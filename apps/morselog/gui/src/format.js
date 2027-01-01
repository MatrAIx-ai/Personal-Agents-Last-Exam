// Formatting for dates, instants, amounts and food names, in the style the reference product uses.
// Calendar dates are App dates (YYYY-MM-DD) and are formatted in UTC so the browser's zone never shifts them.
// Instants are shown in the account's time zone, the zone the App counts its dates in. The App reports it
// (account.timezone in morselog.diary.get, profile.timezone in morselog.targets.get) and the router sets it with
// setZone() before the first page renders; the browser's own zone is never used.
let ZONE = 'UTC';
export function setZone(tz) {
  if (typeof tz !== 'string' || !tz || tz === ZONE) return;
  try { new Intl.DateTimeFormat('en-US', {timeZone: tz}); ZONE = tz; } catch { /* an unknown zone name keeps the last one */ }
}
export const zone = () => ZONE;

const cache = new Map();
function dtf(options) {
  const key = JSON.stringify(options);
  if (!cache.has(key)) cache.set(key, new Intl.DateTimeFormat('en-US', options));
  return cache.get(key);
}
export function parseDate(d) {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, day));
}
const utc = options => dtf({timeZone: 'UTC', ...options});
export const dateLong = d => utc({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(parseDate(d));
export const dateMedium = d => utc({weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'}).format(parseDate(d));
export const dateNoYear = d => utc({weekday: 'short', month: 'short', day: 'numeric'}).format(parseDate(d));
export const dateShort = d => utc({month: 'short', day: 'numeric'}).format(parseDate(d));
export const dateDay = d => utc({month: 'short', day: 'numeric', year: 'numeric'}).format(parseDate(d));
export const weekdayShort = d => utc({weekday: 'short'}).format(parseDate(d));
export const monthYear = d => utc({month: 'long', year: 'numeric'}).format(parseDate(d));
export const weekday = d => parseDate(d).getUTCDay();

export function addDays(d, n) {
  const t = parseDate(d);
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}
export function addMonths(d, n) {
  const t = parseDate(d);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + n, 1)).toISOString().slice(0, 10);
}
export function monthBounds(d) {
  const t = parseDate(d);
  const first = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0));
  return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
}
export const isDate = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && parseDate(d).toISOString().slice(0, 10) === d;

// Instants ("2026-11-16T07:20:00-08:00") in the account's zone.
export const time = iso => dtf({timeZone: ZONE, hour: 'numeric', minute: '2-digit'}).format(new Date(iso));
export const instant = iso => dtf({timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(iso));
export const instantDay = iso => dtf({timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric'}).format(new Date(iso));
export const instantDate = iso => dtf({timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit'}).formatToParts(new Date(iso))
  .reduce((o, p) => ({...o, [p.type]: p.value}), {});
export function localParts(iso) {
  const p = dtf({timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'})
    .formatToParts(new Date(iso)).reduce((o, x) => ({...o, [x.type]: x.value}), {});
  return {date: p.year + '-' + p.month + '-' + p.day, time: p.hour + ':' + p.minute};
}
// The UTC offset (minutes) of the account's zone at an instant, and the "-08:00" offset of a local date and time.
function offsetMinutes(ms) {
  const name = dtf({timeZone: ZONE, timeZoneName: 'longOffset'}).formatToParts(new Date(ms)).find(p => p.type === 'timeZoneName').value;
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
}
export function zoneOffset(date, hhmm) {
  const wall = Date.parse(date + 'T' + hhmm + ':00Z');
  let off = offsetMinutes(wall);
  off = offsetMinutes(wall - off * 60000);
  const a = Math.abs(off);
  return (off < 0 ? '-' : '+') + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
export const localInstant = (date, hhmm) => date + 'T' + hhmm + ':00' + zoneOffset(date, hhmm);

// Numbers as they are read: 1,480.5. `num` gives up to one decimal, `grouped` none; `plain` is the value of a field, without separators.
export function num(x, max = 1, min = 0) {
  if (x === null || x === undefined || Number.isNaN(x)) return '—';
  return Number(x).toLocaleString('en-US', {maximumFractionDigits: max, minimumFractionDigits: min});
}
export const plain = (x, digits = 1) => (x === null || x === undefined ? '' : String(Number(x.toFixed(digits))));
export const grouped = (x, max = 0) => x === null || x === undefined ? '—' : Number(x).toLocaleString('en-US', {maximumFractionDigits: max});
// The one sign of Morselog for a sum that may be higher in truth, see Help, "missing-values": "≥" before the number, where the foods that
// do not report the value hold 10% or more of the energy (`lacking`, a share from 0 to 1). A sum of 0 says nothing then: "n/a".
const LACKING = 0.1;
export const atLeast = (text, lacking) => (!(lacking >= LACKING) ? text : /[1-9]/.test(text.split(' ')[0]) ? '≥ ' + text : 'n/a');
export const pct = (value, target) => (value === null || value === undefined || !target) ? null : Math.round(value / target * 100);

// "15:40" as the pages write a time: "3:40 PM".
export const clockText = t => { const [hh, mm] = t.split(':').map(Number); return (hh % 12 || 12) + ':' + String(mm).padStart(2, '0') + (hh < 12 ? ' AM' : ' PM'); };

// The tags typed in one field, with commas between them; `null` when there are too many or one is too long for the App.
export const TAG_RULE = 'Give at most 10 tags of at most 30 letters each, with a comma between them.';
export function tagsOf(text) {
  const list = text.split(',').map(x => x.trim()).filter(Boolean);
  return list.length > 10 || list.some(x => x.length > 30) ? null : list;
}

// Food names: FDC descriptions as published, minus a distribution-program note that only adds length.
export const foodName = name => String(name || '').replace(/\s*\(Includes foods for USDA's Food Distribution Program\)/i, '');

const MASS = {g: 1, kg: 1000, oz: 28.349523125, lb: 453.59237};
export const isMass = unit => Object.hasOwn(MASS, unit);
export const massGrams = unit => MASS[unit];
// "cup — 234 g" for a portion, "g" for a mass unit (the portion's own weight, as the reference shows it). A portion
// whose label starts with a number ("0.5 cup, chopped") gets a "×", so the amount and unit read "2 × 0.5 cup, chopped"
// rather than "2 0.5 cup, chopped".
// Some restaurants publish no weight: such a food is counted in servings, its grams are null, and that is what the text says.
// The survey foods count a package that is named by its size: "1 5.3 oz container" is a 5.3 oz container.
export const sized = label => label.replace(/^1 (?=\d)/, '');
export const unitName = unit => (/^[\d.½¼¾⅓⅔⅛]/.test(unit) ? '× ' : '') + sized(unit);
export function unitText(unit, grams, amount) {
  if (isMass(unit)) return unit;
  return unitName(unit) + (grams === null ? ', weight\u00a0not\u00a0listed' : ' —\u00a0' + grouped(amount ? grams / amount : grams, 1) + '\u00a0g');
}
export const portionText = p => sized(p.label) + (p.grams === null ? ' (weight not listed)' : ' (' + num(p.grams, 1) + ' g)');
// What a saved meal weighs. One food without a weight leaves the whole without one.
export const mealWeight = (grams, times = 1) => (grams === null ? 'total weight not available' : grouped(grams * times, 1) + ' g');
// "salt, oil and pepper"
export const listed = words => words.length < 2 ? words.join('') : words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
