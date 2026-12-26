import { el as element } from '/shared/client.js';
export const el = (tag, attrs, ...children) => element(tag, attrs, ...children.flat(Infinity).filter(child => typeof child !== 'boolean'));
export const box = (className, ...children) => el('div', { class: className }, ...children);
export const p = text => el('p', { class: 'muted' }, text);
export const btn = (text, action, cls = '') => el('button', { type: 'button', class: cls, onclick: action }, text);
export const link = (text, href, cls = '') => el('a', { href, class: cls }, text);
export const path = (section, id) => '/' + section + '/' + encodeURIComponent(id);
export const panel = (title, ...children) => el('section', { class: 'panel' }, el('h2', {}, title), ...children);
export const heading = (title, subtitle, action) => box('page-head', box('', el('h1', {}, title), subtitle && p(subtitle)), action);
export const empty = (title, message, action) => box('empty', el('strong', {}, title), p(message), action);
export const fact = (label, value) => box('fact', el('span', {}, label), el('strong', {}, value));
export const brand = () => box('wordmark', el('span', { class: 'sail', 'aria-hidden': 'true' }), 'Keelcard');
let fieldId = 0;
export function field(label, control) {
  control.id = 'field-' + ++fieldId;
  return box('field', el('label', { for: control.id }, label), control);
}
export const input = (attrs = {}) => el('input', attrs);
export const select = (entries, value) => el('select', {}, entries.map(([id, label]) =>
  el('option', { value: id, selected: id === value }, label)));
export const labels = {
  active: 'Open', general: 'Open use', merchant_locked: 'Merchant locked', category_locked: 'Category locked',
  single_use: 'Single use', per_transaction: 'Per transaction', per_day: 'Daily', per_month: 'Monthly', lifetime: 'Lifetime',
  captured: 'Approved', pending: 'Pending hold', expired_hold: 'Expired hold', pending_owner: 'Awaiting owner approval',
  card_events: 'Card activity', codes: 'Verification codes', domains_hosting: 'Domains and hosting',
  alert_disable: 'Turn off alert', alert_threshold: 'Decline threshold', unpause: 'Resume card',
  merchant_unblock: 'Unblock merchant', category_unblock: 'Unblock category'
};
export function human(value) {
  if (!value) return 'Unavailable';
  return labels[value] || value.replaceAll('_', ' ').replace(/^./, char => char.toUpperCase());
}
export const options = values => values.map(value => [value, human(value)]);
export const limits = ['per_transaction', 'per_day', 'per_month', 'lifetime'];
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = cents => cents == null ? 'Unlimited' : currency.format(cents / 100);
export const dollars = value => input({ type: 'number', min: '0', step: '0.01', inputmode: 'decimal', required: true, value });
export function cents(control) {
  if (!/^\d+(\.\d{1,2})?$/.test(control.value)) throw new Error('Enter a dollar amount with up to two decimal places.');
  const amount = Math.round(Number(control.value) * 100);
  if (!Number.isSafeInteger(amount)) throw new Error('Enter a smaller dollar amount.');
  return amount;
}
const dateFormats = new Map();
export function date(value, opts = { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) {
  const key = JSON.stringify(opts);
  if (!dateFormats.has(key)) dateFormats.set(key, new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', ...opts }));
  return dateFormats.get(key).format(new Date(value));
}
export const month = value => date(value, { month: 'long', year: 'numeric' });
export const chip = status => el('span', { class: 'chip ' + status }, human(status));
export function avatar(name) {
  let hash = 0;
  for (const char of name) hash = (31 * hash + char.codePointAt(0)) >>> 0;
  const letters = name.split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('').toUpperCase();
  return el('span', { class: 'avatar tone-' + hash % 6, 'aria-hidden': 'true' }, letters);
}
