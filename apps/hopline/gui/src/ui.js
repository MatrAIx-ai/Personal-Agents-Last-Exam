// DOM helpers, formatting and icons shared by the Hopline pages. No business rules live here.
export const TZ = 'America/New_York'; // the Ashford network's time zone (fixtures settings.time_zone)

export function h(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value' && 'value' in n) n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
const NS = 'http://www.w3.org/2000/svg';
export function s(tag, attrs = {}, ...children) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v != null && v !== false) n.setAttribute(k, v);
  for (const c of children.flat(Infinity)) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
export const link = (href, attrs, ...children) => h('a', {href, ...attrs}, ...children);

// ---- Formatting ----
const fmt = opts => new Intl.DateTimeFormat('en-US', {timeZone: TZ, ...opts});
const at = t => new Date(t);
export const money = c => (c < 0 ? '−' : '') + '$' + (Math.abs(c || 0) / 100).toFixed(2);
export const clock = t => (t ? fmt({hour: 'numeric', minute: '2-digit'}).format(at(t)) : '');
export const day = t => (t ? fmt({weekday: 'short', month: 'short', day: 'numeric'}).format(at(t)) : '');
export const longDay = t => (t ? fmt({weekday: 'long', month: 'long', day: 'numeric'}).format(at(t)) : '');
export const dateTime = t => (t ? `${day(t)}, ${clock(t)}` : '');
export const fullDate = t => (t ? fmt({month: 'long', day: 'numeric', year: 'numeric'}).format(at(t)) : '');
export const monthName = ym => new Intl.DateTimeFormat('en-US', {month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(ym + '-15T12:00:00Z'));
export const miles = m => { const mi = (m || 0) / 1609.34; return mi < 0.1 ? `${Math.round(m)} m` : `${mi.toFixed(1)} mi`; };
export const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;
export const minutesBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 60000);
export const duration = min => (min >= 60 ? `${Math.floor(min / 60)} hr ${min % 60 ? (min % 60) + ' min' : ''}`.trim() : `${min} min`);
export const words = s => String(s || '').replace(/_/g, ' ');
export const sentence = s => { const w = words(s); return w.charAt(0).toUpperCase() + w.slice(1); };
// Parts of an instant in the network zone: {date: 'YYYY-MM-DD', time: 'HH:MM', ym: 'YYYY-MM', weekday: 1..7}
export function parts(t) {
  const p = Object.fromEntries(fmt({year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'short'})
    .formatToParts(at(t)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`, ym: `${p.year}-${p.month}`, weekday: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1};
}
// A local date and time in the network zone, as an ISO instant with its offset.
export function zoned(date, time) {
  const guess = new Date(`${date}T${time}:00Z`);
  const off = fmt({timeZoneName: 'longOffset'}).formatToParts(guess).find(x => x.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  const first = new Date(`${date}T${time}:00${off}`);
  const off2 = fmt({timeZoneName: 'longOffset'}).formatToParts(first).find(x => x.type === 'timeZoneName').value.replace('GMT', '') || '+00:00';
  return `${date}T${time}:00${off2}`;
}
export const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400e3).toISOString().slice(0, 10);
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const daysText = days => (days.length === 7 ? 'Every day' : days.join() === '1,2,3,4,5' ? 'Weekdays' : days.join() === '6,7' ? 'Weekends' : days.map(d => DAYS[d - 1]).join(', '));
export const ampm = hhmm => { const [H, M] = hhmm.split(':').map(Number); return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };
// Payment methods are named by their account IDs (pm-visa → Visa).
export const methodName = id => sentence(String(id || '').replace(/^pm-/, '')).replace(/^Visa$/, 'Visa card').replace(/^Debit$/, 'Debit card');

// ---- Routes ----
const LINE_COLORS = {blue: 'blue', red: 'red', green: 'green', orange: 'orange', purple: 'purple', silver: 'silver'};
export const routeTone = r => (r.mode === 'bus' ? 'bus' : LINE_COLORS[r.short_name] || 'rail');
export const routeShort = r => (r.mode === 'bus' ? r.short_name : r.name.split(/\s+/).filter(w => !/^line$/i.test(w)).map(w => w[0]).join('').toUpperCase() + 'L');
export const pill = (r, big = false) => h('span', {class: `pill tone-${routeTone(r)}${big ? ' big' : ''}`, title: r.name}, routeShort(r));
export const badge = (text, tone = 'neutral') => h('span', {class: `badge badge-${tone}`}, text);

// ---- Icons (inline SVG, drawn for Hopline) ----
const P = {
  rail: 'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-2.2 2.9L19.5 21h-2.2l-1.4-2.8H8.1L6.7 21H4.5l1.7-3.1A3 3 0 0 1 4 15V6a3 3 0 0 1 3-3zm-.5 3.5v4h11v-4zm1.5 7.3a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm8 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z',
  bus: 'M6 2h12a3 3 0 0 1 3 3v12a2 2 0 0 1-1 1.7V21h-3v-2H7v2H4v-2.3A2 2 0 0 1 3 17V5a3 3 0 0 1 3-3zm-.5 4v6h13V6zm1.8 8.5a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm9.4 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z',
  access: 'M12 2.2a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 8h3.5v4.3h4.2V14H13v3.4h-2V9.9A5.3 5.3 0 1 0 16 18h2a7.2 7.2 0 1 1-8-8.2z',
  elevator: 'M5 2h14v20H5zm2 2v16h10V4zm5 1.5 2.6 3.2H9.4zm0 13-2.6-3.2h5.2zM9.5 10.5h5v3h-5z',
  escalator: 'M17 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM3 19h4.2l8-9H21v3h-4.4l-8 9H3zm9.6-9.4 1.6 1.4-4 4.5L8.6 14z',
  ramp: 'M2 20 22 9v11zm4-1.5h14.5v-7.4z',
  walk: 'M13 2.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM9.8 8.3l3.4-.6 2.3 3.8 3 .9-.5 1.8-3.8-1.1-1-1.6-.9 3.6 2.7 2.6V22h-2v-3.4l-2.4-2.2-1 4.4-2-.4 2-9.1-1.8.8V14H6V9.9z',
  alert: 'M12 2 23 21H1zm-1 6v6h2V8zm0 8v2h2v-2z',
  info: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1 8v7h2v-7zm0-4v2h2V6z',
  swap: 'M7 4 2.5 8.5 7 13v-3.2h10V7.2H7zm10 7v3.2H7v2.6h10V20l4.5-4.5z',
  search: 'M10 3a7 7 0 0 1 5.6 11.2l5.6 5.6-1.4 1.4-5.6-5.6A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  chevron: 'm8.6 4.6 7.4 7.4-7.4 7.4L7.2 18l6-6-6-6z',
  down: 'M4.6 8.6 12 16l7.4-7.4L18 7.2l-6 6-6-6z',
  card: 'M2 5h20v14H2zm2 2v2h16V7zm0 5v5h16v-5zm2 2h6v1.5H6z',
  star: 'M12 2.5 14.9 9l7 .6-5.3 4.6 1.6 6.9L12 17.4 5.8 21.1l1.6-6.9L2.1 9.6l7-.6z',
  bell: 'M12 2a2 2 0 0 1 2 2v.6a6.5 6.5 0 0 1 4.5 6.2V16l2 2v1H3.5v-1l2-2v-5.2A6.5 6.5 0 0 1 10 4.6V4a2 2 0 0 1 2-2zm-2.5 18.5h5a2.5 2.5 0 0 1-5 0z',
  mail: 'M2 5h20v14H2zm2.4 2L12 12.3 19.6 7zM4 9.2V17h16V9.2l-8 5.6z',
  map: 'M9 3 15 5.5 21 3v16.5L15 22l-6-2.5L3 22V5.5zm1 2.7v12.6l4 1.7V7.4z',
  ticket: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zm9 1v2h1.5V7zm0 4v2h1.5v-2zm0 4v2h1.5v-2z',
  pin: 'M12 2a7 7 0 0 1 7 7c0 5.2-7 13-7 13S5 14.2 5 9a7 7 0 0 1 7-7zm0 4.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v4.6l3.2 3.2-1.4 1.4L11 12.4z',
  user: 'M12 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM3.5 21c.6-4.4 4.2-7 8.5-7s7.9 2.6 8.5 7z',
  refresh: 'M12 4a8 8 0 0 1 7.4 5H22l-3.5 4.5L15 9h2.2A6 6 0 1 0 18 14.5l1.8.9A8 8 0 1 1 12 4z',
  check: 'm9.5 16.2-4.7-4.7-1.4 1.4 6.1 6.1L21 7.5l-1.4-1.4z',
  pause: 'M6 4h4v16H6zm8 0h4v16h-4z',
  play: 'M7 4v16l13-8z',
  edit: 'M3 17.3V21h3.7L17.8 9.9l-3.7-3.7zM20.7 7a1 1 0 0 0 0-1.4l-2.3-2.3a1 1 0 0 0-1.4 0l-1.8 1.8 3.7 3.7z',
  trash: 'M9 3h6l1 2h4v2H4V5h4zm-3 6h12l-1 12H7z',
  globe: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm-1.8 2.3A8 8 0 0 0 4.1 11h3.4c.2-2.5.9-4.8 2.7-6.7zm3.6 0c1.8 1.9 2.5 4.2 2.7 6.7h3.4a8 8 0 0 0-6.1-6.7zM9.5 11h5c-.2-2.3-1-4.3-2.5-5.8-1.5 1.5-2.3 3.5-2.5 5.8zm-5.4 2a8 8 0 0 0 6.1 6.7c-1.8-1.9-2.5-4.2-2.7-6.7zm5.4 0c.2 2.3 1 4.3 2.5 5.8 1.5-1.5 2.3-3.5 2.5-5.8zm7 0c-.2 2.5-.9 4.8-2.7 6.7a8 8 0 0 0 6.1-6.7z',
  phone: 'M6.6 2 10 5.4 8.2 8.2a12 12 0 0 0 7.6 7.6l2.8-1.8L22 17.4 19.6 21C10.4 21.4 2.6 13.6 3 4.4z'
};
export const icon = (name, cls = '') => s('svg', {viewBox: '0 0 24 24', class: `icon ${cls}`.trim(), 'aria-hidden': 'true', focusable: 'false'}, s('path', {d: P[name] || P.info, fill: 'currentColor'}));
export const modeIcon = mode => icon(mode === 'bus' ? 'bus' : 'rail');
export const facilityIcon = kind => icon(kind === 'elevator' ? 'elevator' : kind === 'ramp' ? 'ramp' : 'escalator');

// ---- Small page parts ----
export const section = (title, ...children) => h('section', {class: 'section'}, title ? h('h2', {}, title) : null, ...children);
export const empty = (title, text) => h('div', {class: 'empty-state'}, h('strong', {}, title), text ? h('p', {}, text) : null);
export const field = (label, control, hint) => h('label', {class: 'field'}, h('span', {class: 'field-label'}, label), control, hint ? h('small', {class: 'hint'}, hint) : null);
export const errorBox = () => h('p', {class: 'form-error', role: 'alert', hidden: true});
export function showError(box, error) { box.textContent = error.message; box.hidden = false; box.dataset.code = error.code || 'error'; }
export const picture = (src, alt, cls = '') => h('img', {src, alt, class: `picture ${cls}`.trim(), loading: 'lazy', decoding: 'async'});
