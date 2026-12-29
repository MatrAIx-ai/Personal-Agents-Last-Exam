// DOM and formatting helpers. App text is always inserted as text, never as HTML.
export function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
export const link = (href, ...children) => el('a', {href, 'data-link': ''}, ...children);
const ZONE = 'America/Los_Angeles';
const dateFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: 'short', day: 'numeric', year: 'numeric'});
const numFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, month: '2-digit', day: '2-digit', year: 'numeric'});
const timeFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, hour: 'numeric', minute: '2-digit'});
const longFmt = new Intl.DateTimeFormat('en-US', {timeZone: ZONE, weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'});
const asDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(v + 'T12:00:00-08:00') : new Date(v);
export const fmtDate = v => v ? dateFmt.format(asDate(v)) : '—';
export const fmtNumDate = v => v ? numFmt.format(asDate(v)) : '—';
export const fmtLong = v => v ? longFmt.format(asDate(v)) : '—';
export const fmtTime = v => v ? timeFmt.format(new Date(v)) : '';
export const fmtDateTime = v => v ? fmtDate(v) + ', ' + fmtTime(v) : '—';
// The last day a half-open validity covers.
export const lastDay = until => fmtNumDate(new Date(new Date(until).getTime() - 60000));
export const money = cents => '$' + (cents / 100).toFixed(2);
export const SPECIES = {chinook: 'Chinook salmon', coho: 'Coho salmon', chum: 'Chum salmon', pink: 'Pink salmon', sockeye: 'Sockeye salmon', steelhead: 'Steelhead',
  rainbow_trout: 'Rainbow trout', cutthroat_trout: 'Cutthroat trout', brown_trout: 'Brown trout', brook_trout: 'Eastern brook trout', tiger_trout: 'Tiger trout',
  kokanee: 'Kokanee', largemouth_bass: 'Largemouth bass', smallmouth_bass: 'Smallmouth bass', yellow_perch: 'Yellow perch', channel_catfish: 'Channel catfish',
  white_sturgeon: 'White sturgeon', pacific_halibut: 'Pacific halibut', lingcod: 'Lingcod', dungeness_crab: 'Dungeness crab',
  salmon: 'Salmon', trout: 'Trout', game_fish: 'All game fish', warmwater: 'Warmwater fish', crab: 'Crab', all: 'All species'};
export const species = s => SPECIES[s] || String(s).replace(/_/g, ' ');
export const speciesList = list => (list || []).map(species).join(', ');
export const ACTIONS = {close: 'Closure', open: 'Opening', limit_change: 'Limit change', gear_change: 'Gear rule', retention_change: 'Retention change'};
export const STATUS = {usable: 'Usable', in_mail: 'In the mail', not_yet_valid: 'Not yet valid', full: 'Full', report_due: 'Report due', overdue: 'Overdue', reported: 'Reported',
  active: 'Active', upcoming: 'Upcoming', expired: 'Expired', planned: 'Planned', affected: 'Affected by a rule change', done: 'Done', cancelled: 'Cancelled', in_effect: 'In effect', ended: 'Ended'};
export const status = s => el('span', {class: 'badge badge-' + s}, STATUS[s] || s);
export const KINDS = {lake: 'Lake', river: 'River', marine_area: 'Marine area'};
export function field(label, input, hint) {
  const id = 'f-' + Math.random().toString(36).slice(2, 9);
  input.id = id;
  return el('div', {class: 'field'}, el('label', {for: id}, label), input, hint ? el('small', {class: 'hint'}, hint) : null);
}
export function select(options, value, attrs = {}) {
  return el('select', attrs, options.map(([v, label]) => el('option', {value: v, selected: String(v) === String(value)}, label)));
}
export const errorBox = message => el('div', {class: 'alert alert-error', role: 'alert'}, message);
export const noticeBox = (message, kind = 'info') => el('div', {class: 'alert alert-' + kind, role: 'status'}, message);
