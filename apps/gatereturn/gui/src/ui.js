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
// "Open daily 8 a.m.–6 p.m." plus the holidays the desk's published page lists as closed days.
export const openText = desk => 'Open daily ' + hours(desk) + (desk.closed_days?.length ? '; closed ' + listText(desk.closed_days) : '');
export const listText = list => list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list.at(-1);
// A real flight a report names, as SEA listed it: "Alaska AS1187 from Newark (EWR), scheduled 9:28 PM PDT (8:28 PM desk
// time), gate N7, carousel 3". SEA lists local time; the desks keep fixed UTC-08:00, so summer times give both.
export function flightText(details) {
  if (!details) return '';
  return details.airline + ' ' + details.flight_number + (details.direction === 'arrival' ? ' from ' : ' to ') + details.city + ' (' + details.airport + ')' +
    (details.scheduled_at ? ', scheduled ' + clockLocal(details.scheduled_at) + (details.scheduled_at.endsWith('-07:00') ? ' PDT' : ' PST') +
      (details.scheduled_at.endsWith('-07:00') ? ' (' + clock(details.scheduled_at) + ' desk time)' : '') : '') + (details.gate ? ', gate ' + details.gate : '') +
    (details.baggage_claim ? ', carousel ' + details.baggage_claim : '');
}
// Wall-clock time as written in an ISO string with its own offset (SEA local time for flights).
const clockLocal = value => { const [h, m] = value.slice(11, 16).split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
export const cutoff = desk => fmtHour(desk.dispatch);
// Ends a sentence once: "before 2 p.m." + "." stays "before 2 p.m.".
export const sentence = text => /[.!?]$/.test(String(text).trim()) ? String(text).trim() : String(text).trim() + '.';
// Plural item labels for running text ("headphones", "umbrellas", "backpacks").
export const PLURAL = {headphones: 'headphones', umbrella: 'umbrellas', backpack: 'backpacks'};
export const money = cents => '$' + (cents / 100).toFixed(2);
// Country names for the ISO codes saved addresses carry ("CA" → "Canada"); the stored code is unchanged.
const REGIONS = typeof Intl !== 'undefined' && Intl.DisplayNames ? new Intl.DisplayNames(['en'], {type: 'region'}) : null;
export function countryName(code) {
  try { return (code && REGIONS?.of(code)) || code || ''; } catch { return code || ''; }
}
// One line of a saved address. Desks ship within the United States, so a US address needs no country; any other
// address ends with its country written out.
export const addressText = address => [address.line1, address.city, [address.region, address.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ') +
  (address.country && address.country !== 'US' ? ', ' + countryName(address.country) : '');
export const sameYear = (a, b) => shift(a).getUTCFullYear() === shift(b).getUTCFullYear();
// Days by the desk's calendar: 9 PM yesterday is "yesterday" at 8 AM, not "today".
const deskDay = value => Math.floor(shift(value).getTime() / 86400000);
export function relativeDay(value, now) {
  const days = deskDay(now) - deskDay(value);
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
// A report row of reports.list and a report of reports.get name the same facts differently: the desk's current answer
// is desk_reply in a row (and in a report beside latest_response), "candidates_ended" once no possible match is held any
// more; a pending proof is proof_pending or a pending claim, and the
// booked return is active_return or an active arrangement. The badge and the next step read both, so My reports, the
// home page and the report page always agree.
const deskReply = report => report.status === 'open' ? report.desk_reply || report.latest_response?.outcome || null : null;
const proofPending = report => Boolean(report.proof_pending || report.claims?.some(row => row.status === 'pending'));
const returnBooked = report => Boolean(report.active_return || report.arrangements?.some(row => ['active', 'needs_action'].includes(row.status)));
export function statusOf(report) {
  if (report.status === 'open' && report.referral_needed) return ['Referral pending', 'warn'];
  // Same stage as the report page's progress bar ("Desk reply", "Proof review").
  const reply = deskReply(report);
  if (report.status === 'open' && proofPending(report)) return ['Proof under review', 'info'];
  if (reply === 'candidates') return ['Possible matches', 'ok'];
  if (reply === 'candidates_ended') return ['Matches ended', 'warn'];
  if (reply === 'referral') return ['Transfer needed', 'warn'];
  if (report.needs_action) return ['Action needed', 'warn'];
  if (report.status === 'verified' && returnBooked(report)) return ['Return booked', 'ok'];
  if (report.status === 'closed') return [report.resolution === 'delivered' ? 'Delivered' : 'Collected', 'done'];
  return STATUS[report.status] || [report.status, 'info'];
}
// The button a report offers next, as [label, address under /reports/<reference>], or null when the traveler has
// nothing to do.
export function nextStep(report) {
  const reply = deskReply(report);
  if (report.status === 'open' && !report.referral_needed && reply === 'referral') return ['Transfer to the new desk', '/transfer'];
  if (reply === 'candidates' && !proofPending(report)) return ['Review matches and send proof', '/matches'];
  if (report.status !== 'verified') return null;
  if (report.needs_action) return ['Fix your return', '/return'];
  return returnBooked(report) ? ['Change or cancel', '/return'] : ['Choose how to get it back', '/return'];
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

// Item pictures: a photograph of the same kind of item in the same colour family. A photo that shows a maker's name or
// logo is keyed to that maker only ('maker|colour'); any other record gets a photo with no visible brand.
// Every image file is listed with its source, author and licence in /media/credits.json and on the Help page.
const PHOTOS = {
  // AirPods Max photos (gray, midnight, sky blue, silver, pastel) are Apple's and keyed to Apple only.
  headphones: [['sony|black', 'headphones-sony'], ['bose|black', 'headphones-bose'], ['beats|black', 'headphones-beats'],
    ['sennheiser|black', 'headphones-sennheiser'], ['apple|space gray', 'headphones-gray'], ['apple|midnight', 'headphones-midnight'],
    ['apple|sky blue', 'headphones-skyblue'], ['apple|blue', 'headphones-skyblue'], ['apple|silver', 'headphones-silver'],
    ['apple|starlight', 'headphones-pastel'], ['apple|purple', 'headphones-pastel'], ['apple|orange', 'headphones-pastel'],
    ['apple|pink', 'headphones-pastel'], ['apple|green', 'headphones-pastel'],
    ['graphite', 'headphones-graphite'], ['gray', 'headphones-graphite'], ['grey', 'headphones-graphite'], ['plum', 'headphones-graphite'],
    ['violet', 'headphones-graphite'], ['green', 'headphones-graphite'], ['brown', 'headphones-darkbrown'], ['copper', 'headphones-darkbrown'],
    ['black', 'headphones-black'], ['silver', 'headphones-white'], ['white', 'headphones-white'], ['sand', 'headphones-beige'],
    ['champagne', 'headphones-beige'], ['pink', 'headphones-beige'], ['blue', 'headphones-blue'], ['navy', 'headphones-blue'],
    ['denim', 'headphones-blue'], ['dusk', 'headphones-blue']],
  umbrella: [['navy', 'umbrella-navy'], ['blue', 'umbrella-navy'], ['teal', 'umbrella-navy'], ['charcoal', 'umbrella-charcoal'],
    ['black', 'umbrella-black'], ['red', 'umbrella-red'], ['burgundy', 'umbrella-red'], ['purple', 'umbrella-purple'], ['polka', 'umbrella-print'],
    ['clear', 'umbrella-clear'], ['gray', 'umbrella-clear'], ['yellow', 'umbrella-yellow'], ['stripe', 'umbrella-stripe'],
    ['plaid', 'umbrella-plaid'], ['green', 'umbrella-green']],
  backpack: [['fjällräven|olive', 'backpack-kanken-olive'], ['fjällräven|green', 'backpack-kanken-olive'], ['fjallraven|olive', 'backpack-kanken-olive'],
    ['fjallraven|green', 'backpack-kanken-olive'], ['fjällräven|red', 'backpack-kanken-red'], ['fjallraven|red', 'backpack-kanken-red'],
    ['high sierra|black', 'backpack-highsierra'], ['herschel|blue', 'backpack-herschel'], ['herschel|navy', 'backpack-herschel'],
    ['olive', 'backpack-green'], ['green', 'backpack-green'], ['charcoal', 'backpack-gray'], ['gray', 'backpack-gray'],
    ['grey', 'backpack-gray'], ['ash', 'backpack-gray'], ['static', 'backpack-gray'], ['black', 'backpack-black'], ['navy', 'backpack-navy'],
    ['blue', 'backpack-navy'], ['midnight', 'backpack-navy'], ['bone', 'backpack-gray'], ['letterman', 'backpack-gray'],
    ['fiesta', 'backpack-multicolor'], ['tapestry', 'backpack-multicolor'], ['cada', 'backpack-multicolor'], ['ochre', 'backpack-multicolor'],
    ['red', 'backpack-red'], ['rose', 'backpack-red']]
};
const FALLBACK = {headphones: 'headphones-black', umbrella: 'umbrella-navy', backpack: 'backpack-gray'};
// A colour or maker counts only at the start of a word: "red" matches "Red" and "reddish", not "covered" or "tired".
const atWordStart = (text, word) => new RegExp('(?:^|[^\\p{L}\\p{N}])' + word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'u').test(text);
export function itemPhoto(category, color = '', brand = '') {
  const text = String(color).toLowerCase();
  const maker = String(brand).toLowerCase();
  const match = PHOTOS[category].find(([key]) => {
    const [want, shade] = key.includes('|') ? key.split('|') : [null, key];
    return (!want || atWordStart(maker, want)) && atWordStart(text, shade);
  });
  return '/media/items/' + (match ? match[1] : FALLBACK[category]) + '.jpg';
}
// The photo follows what the report says about the item itself: its colour (else its name, "Black Osprey backpack")
// and its brand (else its name). The description is never used: it mentions tags, contents and other things whose
// colour or maker is not the item's ("Laptop inside, red tag").
export const reportPhoto = report => itemPhoto(report.category, report.item?.color || report.item?.name || '', report.item?.brand || report.item?.name || '');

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
