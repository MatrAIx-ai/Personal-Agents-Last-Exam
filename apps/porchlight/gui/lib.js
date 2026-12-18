// Porchlight family portal: DOM and formatting helpers. Text is always inserted as text nodes (content policy text_only).

export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected') n[k] = !!v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}

// ---- Time, in the agency's zone ------------------------------------------------------------------
let ZONE = 'America/Chicago';
let YEAR = null; // the run's current year in the agency's zone; dates in other years show their year
export const setZone = z => { ZONE = z || ZONE; };
export const setToday = d => { YEAR = d ? String(d).slice(0, 4) : null; };
export const zone = () => ZONE;
const fmt = (opts) => new Intl.DateTimeFormat('en-US', {timeZone: ZONE, ...opts});
// A date, time or length never breaks across two lines: its spaces are no-break spaces (U+00A0).
const NB = '\u00a0', keep = s => String(s).replace(/ /g, NB);
const parts = (iso, opts) => Object.fromEntries(fmt(opts).formatToParts(new Date(iso)).map(p => [p.type, p.value]));

export const dayShort = iso => keep(fmt({weekday: 'short', month: 'short', day: 'numeric', ...(YEAR && localDate(iso).slice(0, 4) !== YEAR ? {year: 'numeric'} : {})}).format(new Date(iso))); // Tue, Jun 8 (Tue, Jun 8, 2025 in another year)
export const dayLong = iso => keep(fmt({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(new Date(iso))); // Tuesday, June 8, 2027
export const clock = iso => keep(fmt({hour: 'numeric', minute: '2-digit'}).format(new Date(iso)));                               // 9:00 AM
// The zone's name for readers, from Intl: America/Chicago is "Central Time", America/Denver "Mountain Time".
export const zoneName = () => fmt({timeZoneName: 'longGeneric'}).formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value || ZONE;
export const zoneAbbr = iso => parts(iso || new Date().toISOString(), {hour: 'numeric', timeZoneName: 'short'}).timeZoneName;
export function timeRange(start, end) {
  const a = parts(start, {hour: 'numeric', minute: '2-digit'}), b = parts(end, {hour: 'numeric', minute: '2-digit'});
  const sameDay = localDate(start) === localDate(end);
  if (sameDay && a.dayPeriod === b.dayPeriod) return a.hour + ':' + a.minute + '–' + b.hour + ':' + b.minute + NB + b.dayPeriod;
  return clock(start) + '–' + (sameDay ? clock(end) : dayShort(end) + NB + clock(end));
}
export const when = (start, end) => dayShort(start) + ' · ' + timeRange(start, end);            // Tue, Jun 8 · 9:00–11:00 AM
// A deadline at local midnight is the end of the day before: "the end of Tue, Jan 21"; any other time is a stamp.
export function endOf(iso) {
  if (!iso) return '';
  return localHM(iso) === '00:00' ? 'the end of ' + dayShort(new Date(Date.parse(iso) - 60000).toISOString()) : stamp(iso);
}
// The dispute window of a time record, worded by the run's current time (ms), not by can_dispute: a window that has
// not ended reads "Until the end of …" even when this record cannot be disputed again (the reason says why).
export function disputeWindow(record, now) {
  const running = now <= Date.parse(record.dispute_until), at = endOf(record.dispute_until);
  if (!running) return {running, text: 'Closed at ' + at, reason: null};
  const reason = record.can_dispute ? null : record.dispute ? (DISPUTE_STATUS[record.dispute.status] || ['Already disputed'])[0] : 'Not open for review';
  return {running, text: 'Until ' + at, reason};
}
export const stamp = iso => iso ? dayShort(iso) + ' · ' + clock(iso) : '';                      // Tue, Jun 8 · 9:00 AM
export function localDate(iso) { const p = parts(iso, {year: 'numeric', month: '2-digit', day: '2-digit'}); return p.year + '-' + p.month + '-' + p.day; }
export function localHM(iso) { const p = parts(iso, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}); return p.hour + ':' + p.minute; }

// Calendar dates (YYYY-MM-DD) carry no zone; format them at noon UTC so no zone shifts the day.
const civil = d => new Date(d + 'T12:00:00Z');
const cfmt = opts => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...opts});
export const dateShort = d => keep(cfmt({weekday: 'short', month: 'short', day: 'numeric', ...(YEAR && String(d).slice(0, 4) !== YEAR ? {year: 'numeric'} : {})}).format(civil(d)));
export const dateLong = d => keep(cfmt({weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'}).format(civil(d)));
const otherYear = d => !!YEAR && String(d).slice(0, 4) !== YEAR;
export const dateMonthDay = d => keep(cfmt({month: 'short', day: 'numeric', ...(otherYear(d) ? {year: 'numeric'} : {})}).format(civil(d))); // Jan 13 (Jan 13, 2025 in another year)
// A month name for a pager or a tile: "December", or "December 2024" when the month is in another year.
export const monthName = (ym, style = 'long') => keep(cfmt({month: style, ...(otherYear(ym) ? {year: 'numeric'} : {})}).format(civil(String(ym).slice(0, 7) + '-01')));
export const weekdayName = d => cfmt({weekday: 'short'}).format(civil(d));
export const dayNumber = d => Number(d.slice(8, 10));
export const monthTitle = ym => keep(cfmt({month: 'long', year: 'numeric'}).format(civil(ym + '-01')));
export function addDays(d, n) { const t = civil(d); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); }
export function weekRange(from, to) {
  const a = civil(from), b = civil(to);
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return keep(cfmt({month: 'short', day: 'numeric', year: 'numeric'}).format(a)) + ' – ' + keep(cfmt({month: 'short', day: 'numeric', year: 'numeric'}).format(b));
  if (a.getUTCMonth() === b.getUTCMonth()) return cfmt({month: 'long'}).format(a) + NB + a.getUTCDate() + ' – ' + b.getUTCDate() + ',' + NB + b.getUTCFullYear();
  return keep(cfmt({month: 'short', day: 'numeric'}).format(a)) + ' – ' + keep(cfmt({month: 'short', day: 'numeric'}).format(b)) + ',' + NB + b.getUTCFullYear();
}
export function monthBounds(ym) {
  const [y, m] = ym.split('-').map(Number), last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {from: ym + '-01', to: ym + '-' + String(last).padStart(2, '0')};
}
export function shiftMonth(ym, n) { const [y, m] = ym.split('-').map(Number), t = new Date(Date.UTC(y, m - 1 + n, 1)); return t.toISOString().slice(0, 7); }

// The instant of a local date and wall time in the agency zone, written with its offset (2027-06-08T09:00:00-05:00).
function offsetMinutes(ms) {
  const name = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, timeZoneName: 'longOffset'}).formatToParts(new Date(ms)).find(p => p.type === 'timeZoneName').value;
  const m = /GMT([+-])(\d{2}):?(\d{2})?/.exec(name);
  return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] || 0)) : 0;
}
export function instant(date, hm) {
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = hm.split(':').map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  let off = offsetMinutes(wall);
  off = offsetMinutes(wall - off * 60000);
  const sign = off < 0 ? '-' : '+', a = Math.abs(off);
  return date + 'T' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + ':00' + sign + String(Math.floor(a / 60)).padStart(2, '0') + ':' + String(a % 60).padStart(2, '0');
}
export const minutesBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);
export function hmLabel(hm) { const [h, m] = hm.split(':').map(Number); return ((h + 11) % 12 + 1) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); }
export function quarterHours(fromHM = '00:00', toHM = '23:45') {
  const out = [], [fh, fm] = fromHM.split(':').map(Number), [th, tm] = toHM.split(':').map(Number);
  for (let t = fh * 60 + fm; t <= th * 60 + tm; t += 15) out.push(String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'));
  return out;
}

// ---- Amounts -------------------------------------------------------------------------------------
export const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents || 0) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
export function hours(min) {
  min = Math.round(min || 0);
  const h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60, sign = min < 0 ? '−' : '';
  if (!h) return sign + m + NB + 'm';
  return sign + h + NB + 'h' + (m ? NB + m + NB + 'm' : '');
}
export const hoursDecimal = min => (Math.round((min || 0) / 6) / 10).toLocaleString('en-US', {maximumFractionDigits: 1});
export const plural = (n, one, many) => n + ' ' + (n === 1 ? one : (many || one + 's'));
export const phone = p => String(p || '').replace(/^\+1-(\d{3})-(\d{3})-(\d{4})$/, '($1) $2-$3').replace(/^\+1-/, '');

// ---- People --------------------------------------------------------------------------------------
const AVATAR_COLORS = 12;
export function initials(name) {
  const words = String(name || '?').split(/[\s]+/).filter(Boolean);
  const first = words[0]?.[0] || '?', last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}
export function avatarIndex(person) {
  const id = person?.id || person?.name || '';
  const n = /(\d+)$/.exec(id);
  if (n) return (Number(n[1]) - 1) % AVATAR_COLORS;
  let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % AVATAR_COLORS;
}
export function avatar(person, size = '') {
  return el('span', {class: 'avatar av-' + avatarIndex(person) + (size ? ' avatar-' + size : ''), 'aria-hidden': 'true'}, initials(person?.name));
}
export const firstName = name => String(name || '').split(/\s+/)[0];

// ---- Words for states ----------------------------------------------------------------------------
export const VISIT_STATUS = {
  scheduled: ['Scheduled', 'blue'], awaiting_substitute: ['Finding a substitute', 'amber'], cancelled: ['Cancelled', 'grey'],
  completed: ['Completed', 'green'], caregiver_no_show: ['Caregiver did not arrive', 'red'], unfilled: ['Not covered', 'red']
};
export const CHANGE_STATUS = {
  pending: ['Waiting for the agency', 'amber'], approved: ['Approved', 'green'], declined: ['Declined', 'red'], withdrawn: ['Withdrawn', 'grey'],
  lapsed: ['Lapsed', 'grey'], superseded: ['Replaced by an agency change', 'grey']
};
export const OFFER_STATUS = {
  pending: ['Needs your answer', 'amber'], accepted: ['Accepted', 'green'], declined: ['Declined', 'grey'], withdrawn: ['Withdrawn by the agency', 'grey'], expired: ['Expired', 'red']
};
export const RECORD_STATUS = {recorded: ['Open for review', 'blue'], final: ['Final', 'grey']};
export const DISPUTE_STATUS = {open: ['Dispute open', 'amber'], upheld: ['Dispute upheld', 'green'], rejected: ['Dispute rejected', 'red'], withdrawn: ['Dispute withdrawn', 'grey']};
export const CHANGE_KIND = {move: 'Move', extend: 'Extend', add: 'Extra visit'};
export const MARK = {preferred: ['Preferred', 'pref'], do_not_send: ['Do not send', 'dns'], none: ['No preference', 'none']};
export const ROLE = {representative: 'Authorized representative', scheduler: 'Scheduler'};

export function chip(map, key, extra = '') {
  const [label, tone] = map[key] || [String(key || '').replace(/_/g, ' '), 'grey'];
  return el('span', {class: 'chip chip-' + tone + (extra ? ' ' + extra : ''), 'data-status': key}, label);
}
export function markBadge(mark) {
  if (!mark || mark === 'none') return null;
  const [label, tone] = MARK[mark] || [mark, 'none'];
  return el('span', {class: 'mark mark-' + tone, 'data-mark': mark}, mark === 'preferred' ? '★ ' + label : '⊘ ' + label);
}

// Agency notes sometimes name internal records ("Request cr-3 approved."); keep only plain words.
const INTERNAL = /\b(?:cr|tr|dp|of|v|au|cg)-\d+\b|\d{4}-\d{2}-\d{2}T[\d:]+(?:[+-]\d{2}:\d{2}|Z)?/;
export const plainNote = note => (note && !INTERNAL.test(note) ? note : null);
export function readable(message, {minutes = true} = {}) {
  const out = String(message || '')
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:[+-]\d{2}:\d{2}|Z)/g, m => stamp(m))
    .replace(/\b(?:visit\s+)?v-\d+\b/gi, 'this visit').replace(/\b(?:change request|request)\s+cr-\d+\b/gi, 'a change request')
    .replace(/\b(?:record\s+)?tr-\d+\b/gi, 'this time record').replace(/\b(?:dispute\s+)?dp-\d+\b/gi, 'the dispute')
    .replace(/\b(?:offer\s+)?of-\d+\b/gi, 'this offer').replace(/\bcg-\d+\b/g, 'this caregiver')
    .replace(/\bdo_not_send\b/g, 'do not send').replace(/\baccept_private_pay\b/g, 'an agreement to private pay');
  return minutes ? out.replace(/\b(\d+) minutes\b/g, (m, n) => hours(Number(n))) : out;
}
