// DOM and formatting helpers. All App text is inserted as text nodes, never parsed as HTML.

export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (key === 'value' && 'value' in node) node.value = value;
    else if (key === 'checked' || key === 'disabled' || key === 'selected' || key === 'open') node[key] = Boolean(value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  append(node, children);
  return node;
}
function append(node, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}
export const link = (href, attrs, ...children) => h('a', {href, ...attrs}, ...children);
export const img = (src, alt, attrs = {}) => h('img', {src, alt, loading: 'lazy', decoding: 'async', ...attrs});

// Desk time is fixed UTC-08:00 (desks.list reports the offset), whatever the browser's time zone.
const OFFSET = -8 * 3600 * 1000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const shift = value => new Date(Date.parse(value) + OFFSET);
export function clock(value) {
  const d = shift(value);
  const hours = d.getUTCHours();
  return (hours % 12 || 12) + ':' + String(d.getUTCMinutes()).padStart(2, '0') + ' ' + (hours < 12 ? 'AM' : 'PM');
}
export function day(value, {year = false, weekday = true} = {}) {
  const d = shift(value);
  return (weekday ? WEEKDAYS[d.getUTCDay()] + ', ' : '') + MONTHS[d.getUTCMonth()] + ' ' + d.getUTCDate() + (year ? ', ' + d.getUTCFullYear() : '');
}
export const longDate = value => { const d = shift(value); return MONTHS_LONG[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); };
export const when = (value, options) => day(value, options) + ', ' + clock(value);
export const span = window => day(window.start) + ', ' + clock(window.start) + '–' + clock(window.end);
export const localDateInput = value => shift(value).toISOString().slice(0, 10);
export const localTimeInput = value => shift(value).toISOString().slice(11, 16);
// A desk-local date and time from form inputs, as an ISO instant with the desk offset.
export const deskInstant = (date, time) => date + 'T' + time + ':00-08:00';
const fmtHour = value => (value % 12 || 12) + ' ' + (value < 12 ? 'a.m.' : 'p.m.');
export const hours = desk => fmtHour(desk.opens) + '–' + fmtHour(desk.closes);
export const cutoff = desk => fmtHour(desk.dispatch);
export const money = cents => '$' + (cents / 100).toFixed(2);
export const sameYear = (a, b) => shift(a).getUTCFullYear() === shift(b).getUTCFullYear();
export function relativeDay(value, now) {
  const days = Math.round((Date.parse(now) - Date.parse(value)) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return days + ' days ago';
  return day(value, {year: !sameYear(value, now)});
}

export const STATUS = {
  open: ['Searching', 'info'],
  verified: ['Ready to return', 'ok'],
  in_transit: ['On its way', 'ok'],
  closed: ['Returned', 'done'],
  withdrawn: ['Withdrawn', 'muted'],
  expired: ['Hold ended', 'warn']
};
export function statusOf(report) {
  if (report.status === 'open' && report.referral_needed) return ['Referral pending', 'warn'];
  if (report.needs_action) return ['Action needed', 'warn'];
  if (report.status === 'closed') return [report.resolution === 'delivered' ? 'Delivered' : 'Collected', 'done'];
  return STATUS[report.status] || [report.status, 'info'];
}
export const badge = report => { const [label, tone] = statusOf(report); return h('span', {class: 'badge badge-' + tone}, label); };

export const CATEGORY = {headphones: 'Headphones', umbrella: 'Umbrella', backpack: 'Backpack'};
export const titleCase = text => String(text || '').replace(/\b\w/g, c => c.toUpperCase());
export function itemTitle(report) {
  if (report.item?.name) return report.item.name;
  return titleCase((report.item?.color ? report.item.color + ' ' : '') + CATEGORY[report.category].toLowerCase());
}
export function placeText(location) {
  if (!location) return '';
  return location.kind === 'onboard' ? 'On board the aircraft' + (location.details ? ' · ' + location.details : '') : location.area + (location.details ? ' · ' + location.details : '');
}

// Item pictures: a photograph of the same kind of item in the same colour family (by brand where one fits better).
// Every image file is listed with its source, author and licence in /media/credits.json and on the Help page.
const PHOTOS = {
  headphones: [['sony|black', 'headphones-sony'], ['apple|space gray', 'headphones-gray'], ['apple|midnight', 'headphones-midnight'],
    ['apple|sky blue', 'headphones-skyblue'], ['apple|silver', 'headphones-silver'], ['apple|green', 'headphones-pastel'],
    ['black', 'headphones-black'], ['midnight', 'headphones-midnight'], ['graphite', 'headphones-gray'], ['gray', 'headphones-gray'],
    ['silver', 'headphones-silver'], ['white', 'headphones-white'], ['sandstone', 'headphones-white'], ['champagne', 'headphones-white'],
    ['sky blue', 'headphones-skyblue'], ['blue', 'headphones-blue'], ['navy', 'headphones-blue'], ['pink', 'headphones-pastel'],
    ['green', 'headphones-pastel'], ['brown', 'headphones-brown']],
  umbrella: [['navy', 'umbrella-navy'], ['blue', 'umbrella-navy'], ['teal', 'umbrella-navy'], ['charcoal', 'umbrella-charcoal'],
    ['black', 'umbrella-black'], ['red', 'umbrella-red'], ['burgundy', 'umbrella-red'], ['purple', 'umbrella-red'], ['polka', 'umbrella-red'],
    ['clear', 'umbrella-clear'], ['gray', 'umbrella-clear'], ['yellow', 'umbrella-stripe'], ['stripe', 'umbrella-stripe'],
    ['plaid', 'umbrella-stripe'], ['green', 'umbrella-navy']],
  backpack: [['olive', 'backpack-olive'], ['green', 'backpack-olive'], ['charcoal', 'backpack-gray'], ['gray', 'backpack-gray'],
    ['grey', 'backpack-gray'], ['ash', 'backpack-gray'], ['static', 'backpack-gray'], ['black', 'backpack-black'], ['navy', 'backpack-navy'],
    ['blue', 'backpack-blue'], ['red', 'backpack-red'], ['fiesta', 'backpack-red'], ['tapestry', 'backpack-red']]
};
export function itemPhoto(category, color = '', brand = '') {
  const text = String(color).toLowerCase();
  const maker = String(brand).toLowerCase();
  const match = PHOTOS[category].find(([key]) => {
    const [want, shade] = key.includes('|') ? key.split('|') : [null, key];
    return (!want || maker.includes(want)) && text.includes(shade);
  });
  return '/media/items/' + (match ? match[1] : PHOTOS[category][0][1]) + '.jpg';
}
export const reportPhoto = report => itemPhoto(report.category, report.item?.color || report.description, report.item?.brand || report.description);

export function field(label, control, {required = false, hint = null, error = null, wide = false, id} = {}) {
  const forId = id || control.id;
  return h('div', {class: 'field' + (wide ? ' wide' : '') + (error ? ' has-error' : '')},
    h('label', {for: forId}, label, required ? h('span', {class: 'req', 'aria-hidden': 'true'}, ' *') : null),
    control,
    hint ? h('p', {class: 'hint'}, hint) : null,
    h('p', {class: 'error', id: forId + '-error', role: error ? 'alert' : null}, error || ''));
}

export function notice(tone, title, ...body) {
  return h('div', {class: 'notice notice-' + tone, role: tone === 'error' ? 'alert' : 'status'},
    title ? h('strong', {}, title) : null, ...body.map(text => typeof text === 'string' ? h('p', {}, text) : text));
}
