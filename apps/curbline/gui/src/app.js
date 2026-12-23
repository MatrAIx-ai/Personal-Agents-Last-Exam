// Curbline's business page on the shared Web Host. It follows the flow of a scheduled-ride website:
// get a ride (where from and to), when to be picked up, choose a ride class, confirm, then trips, trip
// detail with its change, flight, share and cancel pages, the receipt with tip and expense, help and activity.
// Every page has its own address; the booking draft lives in the address, as on the original, so reload,
// back/forward and a direct visit return the same page. All values come from the Agent MCP connection;
// nothing is stored in the browser. Raw IDs, cents and ISO times are never shown.
import {draw} from './src/map.js';
import {CARS, PEOPLE} from './src/assets.js';

// ---------- elements ----------
function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value' && (tag === 'input' || tag === 'textarea' || tag === 'select')) n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
const link = (href, attrs, ...children) => el('a', {href, 'data-link': '', ...attrs}, ...children);
const icon = name => el('span', {class: 'cb-ico cb-ico-' + name, 'aria-hidden': 'true'});

// ---------- presentation catalog ----------
const OPTIONS = {
  standard: {name: 'Standard', seats: 4, bags: 3, blurb: 'Affordable everyday rides', car: 'sedan-white'},
  comfort: {name: 'Comfort', seats: 4, bags: 3, blurb: 'Newer cars with extra legroom', car: 'hybrid-sedan-black'},
  xl: {name: 'XL', seats: 6, bags: 5, blurb: 'Rides for groups up to 6', car: 'minivan-silver'},
  wheelchair_accessible: {name: 'Wheelchair accessible', seats: 3, bags: 2, blurb: 'Ramp-equipped vans, trained drivers', car: 'wheelchair-van-red'}};
const ORDER = ['standard', 'comfort', 'xl', 'wheelchair_accessible'];
const STATUS = {scheduled: 'Reserved', driver_assigned: 'Driver assigned', driver_arrived: 'Driver has arrived', on_trip: 'On the trip',
  needs_attention: 'Needs your attention', completed: 'Completed', cancelled: 'Cancelled', rider_no_show: 'Missed pickup', lapsed: 'Expired'};
const ACTIVE = ['scheduled', 'driver_assigned', 'driver_arrived', 'on_trip', 'needs_attention'];
const FINISHED = ['completed', 'cancelled', 'rider_no_show', 'lapsed'];
const ATTENTION = {large_shift: 'Your flight now lands more than 6 hours from the booked pickup.',
  no_vehicle_after_shift: 'No vehicle of this class is free at the new pickup time.', flight_cancelled: 'Your flight was cancelled.',
  airport_changed: 'Your flight now lands at a different airport. We never move a pickup to another airport.',
  driver_cancelled: 'Your driver cancelled and no replacement was found.'};
const FLIGHT = {scheduled: 'Scheduled', on_time: 'On time', delayed: 'Delayed', early: 'Early', cancelled: 'Cancelled', diverted: 'Diverted', landed: 'Landed', unknown: 'Status unknown'};
const SUPPORT = {fare_review: 'Review my fare', wait_fee_review: 'Review the waiting fee', lost_item: 'I lost an item', driver_no_show: 'My driver didn’t show up'};
const CASE = {submitted: 'Open', resolved_adjusted: 'Resolved with a refund', resolved_no_change: 'Resolved, no change'};
const LEDGER = {fare: 'Trip fare', wait_fee: 'Waiting time', toll: 'Tolls', cancellation_fee: 'Cancellation fee', no_show_fee: 'No-show fee', tip: 'Tip', adjustment: 'Refund'};
const DELIVERY = {delivered: 'Sent by email', pending_delivery: 'Waiting to send', delivery_failed: 'Email not delivered', no_recipient_channel: 'In the app only'};
const CANCEL_REASONS = ['Plans changed', 'Booked by mistake', 'Found another ride', 'Trip postponed', 'Other'];
const WAITS = [0, 10, 20, 30, 45, 60, 90];
const TZ = 'America/New_York';
const ERRORS = {
  pickup_too_soon: 'Scheduled pickups must be at least 30 minutes from now. Choose a later time.',
  pickup_too_far: 'You can schedule up to 30 days ahead. Choose an earlier date.',
  invalid_passengers: 'Check the number of riders, bags and child seats (up to 2 child seats, no more than the riders).',
  outside_service_area: 'That place is outside the Curbline service area.',
  invalid_flight: 'We couldn’t match that flight to this pickup. Check the flight number, date and arrival terminal.',
  already_shared: 'You’re already sharing this ride with that person.',
  quote_expired: 'This price has expired. Get a new price to continue.',
  quote_stale: 'Prices or availability changed since you looked. Get a new price to continue.',
  payment_declined: 'Your card was declined. Choose another payment method.',
  rider_not_found: 'That rider isn’t on your account.',
  change_token_expired: 'This change preview has expired. Preview the change again.',
  change_token_stale: 'The trip or prices changed since the preview. Preview the change again.',
  modify_not_allowed: 'This ride can’t be changed any more.',
  airport_change_requires_new_booking: 'A pickup can’t move to another airport. Book a new ride from that airport instead.',
  not_cancellable: 'This ride can no longer be cancelled.', already_cancelled: 'This ride is already cancelled.',
  tip_window_closed: 'Tips can be added within 72 hours of the ride.', expense_window_closed: 'The expense profile can be changed within 30 days of the ride.',
  case_already_open: 'You already have an open request for this ride.', not_eligible: 'That kind of request doesn’t apply to this ride.',
  invalid_amount: 'Enter a tip between $0.01 and $100.00.', person_not_found: 'That person isn’t on your account.', invalid_until: 'Sharing must end in the future.',
  share_not_found: 'That share has already ended.', no_change: 'Nothing changed. Pick a different time, ride or number of riders.',
  stale_version: 'Something changed since this page loaded. Refresh to see the latest, then try again.',
  permission_denied: 'This action isn’t allowed for your account.', no_vehicle_for_requirements: 'No vehicle of this class is available then.',
  not_found: 'We couldn’t find that ride on your account.', place_not_found: 'We couldn’t find that place. Choose it again.'};

// ---------- formatting ----------
const money = c => (c < 0 ? '−' : '') + '$' + (Math.abs(c) / 100).toFixed(2);
const fmt = (iso, o) => new Intl.DateTimeFormat('en-US', {timeZone: TZ, ...o}).format(new Date(iso));
const when = iso => iso ? fmt(iso, {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : '—';
const clock = iso => iso ? fmt(iso, {hour: 'numeric', minute: '2-digit'}) : '—';
const thisYear = iso => !S.asOf || fmt(iso, {year: 'numeric'}) === fmt(S.asOf, {year: 'numeric'});
const longDay = iso => fmt(iso, {weekday: 'long', month: 'long', day: 'numeric', ...(thisYear(iso) ? {} : {year: 'numeric'})});
const shortDay = iso => fmt(iso, {weekday: 'short', month: 'short', day: 'numeric', ...(thisYear(iso) ? {} : {year: 'numeric'})});
const person = id => String(id || '').replace(/^person-/, '').replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Someone';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function wall(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).formatToParts(new Date(iso)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`};
}
function isoAt(date, time) {
  const offsetAt = t => { const n = new Intl.DateTimeFormat('en-US', {timeZone: TZ, timeZoneName: 'longOffset'}).formatToParts(new Date(t)).find(x => x.type === 'timeZoneName').value; return n === 'GMT' ? '+00:00' : n.slice(3); };
  let off = offsetAt(Date.parse(`${date}T${time}:00Z`));
  off = offsetAt(Date.parse(`${date}T${time}:00${off}`));
  return `${date}T${time}:00${off}`;
}
const plusMinutes = (iso, m) => new Date(Date.parse(iso) + m * 60000).toISOString();
const timeLabel = t => { const [h, m] = t.split(':').map(Number); return `${(h % 12) || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };
function parseFlight(code, date) {
  const m = /^\s*([A-Za-z0-9]{2})\s*-?\s*(\d{1,4})\s*$/.exec(code || '');
  if (!m) throw Object.assign(Error('Enter the flight as airline code and number, for example AA 2178.'), {code: 'invalid_flight'});
  return {carrier: m[1].toUpperCase(), number: m[2], local_date: date};
}

// ---------- connection (shared Host session, versioned writes) ----------
let csrf = '', tools = new Set(), version = null;
const pending = new Map();
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.version) version = r.version;
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(ERRORS[r.status] || r.message || 'Something went wrong.'), {code: r.status});
  return r;
}
// A write carries the version last read. An identical retry reuses its request ID, so a lost response
// never books, cancels or tips twice.
async function write(name, args) {
  const payload = {...args, expected_version: version};
  const key = name + JSON.stringify(payload);
  if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
  const r = await call(name, {...payload, request_id: pending.get(key)});
  pending.delete(key);
  return r;
}

// ---------- state read from the App ----------
const S = {places: [], methods: [], bookings: [], notifications: [], people: [], asOf: null, quotes: null, trip: null, flash: null, notice: null, zoom: 0};
const placeOf = id => S.places.find(p => p.place_id === id);
const placeName = id => placeOf(id)?.name || 'Unknown place';
const placeLine = id => { const p = placeOf(id); return !p ? '' : p.kind === 'airport_terminal' ? `${p.airport_name} · Terminal ${p.terminal}` : p.address || ''; };
const isAirport = id => placeOf(id)?.kind === 'airport_terminal';
const methodLine = m => m ? `${m.brand} ••${m.last4}` : 'Card';
const owner = () => S.people[0];

async function load() {
  const discovered = await request('/api/tools');
  tools = new Set(discovered.tools.map(t => t.name));
  const [places, methods, list, notes] = await Promise.all([call('curbline.places.search', {}), call('curbline.payment_methods.list'),
    call('curbline.bookings.list', {}), call('curbline.notifications.list', {})]);
  S.places = places.places; S.methods = methods.payment_methods; S.bookings = list.bookings; S.asOf = list.as_of; S.notifications = notes.notifications;
  const riders = new Map();
  for (const b of S.bookings) riders.set(b.rider_person_id, (riders.get(b.rider_person_id) || 0) + 1);
  for (const n of S.notifications) if (!riders.has(n.recipient_person_id)) riders.set(n.recipient_person_id, 0);
  S.people = [...riders.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  seen = JSON.stringify([version, S.asOf]);
}
async function loadTrip(id) {
  const [b, shares, cases, notes] = await Promise.all([call('curbline.bookings.get', {booking_id: id}), call('curbline.shares.list', {booking_id: id}),
    call('curbline.support.list', {booking_id: id}), call('curbline.notifications.list', {booking_id: id})]);
  const booking = b.booking;
  const receipt = FINISHED.includes(booking.status) ? (await call('curbline.receipts.get', {booking_id: id})).receipt : null;
  if (booking.flight?.arrival_place_id && !placeOf(booking.flight.arrival_place_id)) S.places.push((await call('curbline.places.get', {place_id: booking.flight.arrival_place_id})).place);
  S.trip = {id, booking, shares: shares.shares, cases: cases.cases, notes: notes.notifications, receipt, asOf: b.as_of};
}

// ---------- the booking draft, kept in the address ----------
const DRAFT_KEYS = ['from', 'to', 'date', 'time', 'riders', 'bags', 'seats', 'rider', 'mode', 'flight', 'wait', 'ride', 'pay'];
function defaultWhen() { const w = wall(new Date(Math.ceil((Date.parse(S.asOf) + 75 * 60000) / 300000) * 300000).toISOString()); return w; }
function draft() {
  const q = new URLSearchParams(location.search), d = defaultWhen();
  return {from: q.get('from'), to: q.get('to'), date: q.get('date') || d.date, time: q.get('time') || d.time, timeSet: q.has('date') && q.has('time'),
    riders: Math.min(6, Math.max(1, +q.get('riders') || 1)), bags: Math.min(5, Math.max(0, +q.get('bags') || 0)), seats: Math.min(2, Math.max(0, +q.get('seats') || 0)),
    rider: q.get('rider') || owner(), mode: q.get('mode') === 'flight' ? 'flight' : '', flight: q.get('flight') || '', wait: q.has('wait') ? +q.get('wait') : 20, ride: q.get('ride'),
    pay: q.get('pay') || S.methods.find(m => !m.declines)?.payment_method_id || S.methods[0]?.payment_method_id};
}
function draftQuery(d, keep = DRAFT_KEYS) {
  const q = new URLSearchParams();
  for (const k of keep) {
    const v = d[k];
    if (v === null || v === undefined || v === '') continue;
    if ((k === 'date' || k === 'time') && !d.timeSet) continue;
    if ((k === 'riders' && v === 1) || ((k === 'bags' || k === 'seats') && v === 0) || (k === 'rider' && v === owner()) || (['flight', 'wait'].includes(k) && d.mode !== 'flight')) continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? '?' + s : '';
}
function setDraft(patch, rerender = true) {
  const d = {...draft(), ...patch};
  history.replaceState(history.state, '', location.pathname + draftQuery(d));
  if (rerender) render();
}
function quoteRequest(d) {
  const flight = d.mode === 'flight' && isAirport(d.from) ? parseFlight(d.flight, d.date) : null;
  return {pickup_place_id: d.from, dropoff_place_id: d.to, pickup_at: isoAt(d.date, d.time), passengers: d.riders, bags: d.bags, child_seats: d.seats,
    ...(flight ? {flight, pickup_buffer_min: d.wait} : {})};
}

// ---------- routing ----------
const ROUTES = [
  [/^\/$/, () => homePage()], [/^\/reserve$/, () => reservePage()], [/^\/choose$/, () => choosePage()], [/^\/confirm$/, () => confirmPage()],
  [/^\/trips$/, () => tripsPage('upcoming')], [/^\/trips\/past$/, () => tripsPage('past')],
  [/^\/trips\/([^/]+)$/, id => tripPage(id)], [/^\/trips\/([^/]+)\/(change|flight|share|cancel|receipt|help)$/, (id, sub) => tripSubPage(id, sub)],
  [/^\/activity$/, () => activityPage()]];
// Each page visit re-reads the run, so a page shows what other clients and Infra did meanwhile.
function navigate(href, {replace = false, notice = null} = {}) {
  S.flash = null; S.notice = notice; S.trip = null; S.reload = true;
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  window.scrollTo(0, 0);
  return render();
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); navigate(a.getAttribute('href'));
});
window.addEventListener('popstate', () => { S.flash = null; S.notice = null; S.trip = null; S.reload = true; render(); });
// The page re-reads the run when it comes back into view, as other clients and Infra may have changed it.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && csrf) refresh(); });
// An open page also follows changes made elsewhere (an agent over MCP, Infra moving the clock): every few seconds it
// asks the App for its version and time, and re-reads the page when either moved. This check never updates the
// version a write carries, so a write from a page that hasn't re-read yet still gets "Something changed". It waits
// while someone is typing or a dialog is open.
let seen = null;
const typing = () => document.activeElement?.matches?.('input:not([type=radio]):not([type=checkbox]), textarea') || !!document.querySelector('dialog[open]');
setInterval(async () => {
  if (!csrf || seen === null || document.hidden || acting || painting || typing()) return;
  let r;
  try { r = await request('/api/call', 'POST', {name: 'curbline.bookings.list', arguments: {from: '2100-01-01T00:00:00Z'}}); } catch { return; }
  if (r.status !== 'ok' || JSON.stringify([r.version, r.as_of]) === seen || acting || painting || typing()) return;
  const y = window.scrollY;
  await refresh();
  window.scrollTo(0, y);
}, 4000);

// ---------- shell ----------
const root = document.querySelector('#app');
let busy = 0, acting = false, painting = null, again = false;
function setBusy(v) { busy += v ? 1 : -1; root.setAttribute('aria-busy', busy > 0 ? 'true' : 'false'); }
// One write at a time; a failure is shown on the page it came from.
async function act(fn) {
  if (acting) return;
  acting = true; setBusy(true);
  try { await fn(); } catch (e) { S.flash = {error: e.message, code: e.code, retry: S.flash?.retry, retryLabel: S.flash?.retryLabel}; await render(); } finally { acting = false; setBusy(false); }
}
async function refresh() { S.reload = true; S.trip = null; S.flash = null; await render(); }
// Renders the current address; a render asked for while one runs is done once more afterwards.
function render() {
  if (painting) { again = true; return painting; }
  setBusy(true);
  painting = (async () => {
    try { do { again = false; await paint(); } while (again); }
    catch (e) { root.replaceChildren(shell(el('section', {class: 'cb-single cb-empty'}, el('h1', {class: 'cb-h1'}, 'Something went wrong'), el('p', {}, e.message),
      el('button', {type: 'button', class: 'cb-primary', onclick: () => refresh()}, 'Try again')), location.pathname)); }
    finally { painting = null; setBusy(false); }
  })();
  return painting;
}
async function paint() {
  if (S.reload) { S.reload = false; await load(); }
  const p = location.pathname.replace(/\/+$/, '') || '/';
  let view = null;
  for (const [re, fn] of ROUTES) { const m = re.exec(p); if (m) { view = await fn(...m.slice(1).map(decodeURIComponent)); break; } }
  const focus = document.activeElement?.dataset?.field;
  root.replaceChildren(shell(view || notFound(), p));
  for (const c of root.querySelectorAll('canvas[data-map]')) paintMap(c);
  if (focus) root.querySelector(`select[data-field="${focus}"]`)?.focus();
}
function shell(view, p) {
  const section = p === '/' || ['/reserve', '/choose', '/confirm'].includes(p) ? 'ride' : p.startsWith('/trips') ? 'trips' : p === '/activity' ? 'activity' : '';
  const me = owner();
  const tab = (href, id, label, ico) => link(href, {class: 'cb-tab', 'aria-current': section === id ? 'page' : false}, icon(ico), el('span', {}, label));
  return el('div', {class: 'cb-shell'},
    el('header', {class: 'cb-top'},
      link('/', {class: 'cb-brand', 'aria-label': 'Curbline home'}, el('img', {src: '/img/logo.svg', alt: '', class: 'cb-logo'}), el('span', {}, 'Curbline')),
      el('nav', {class: 'cb-nav', 'aria-label': 'Main'}, tab('/', 'ride', 'Ride', 'car'), tab('/trips', 'trips', 'Trips', 'clock')),
      el('div', {class: 'cb-top-right'},
        link('/activity', {class: 'cb-pillbtn', 'aria-current': section === 'activity' ? 'page' : false}, icon('receipt'), el('span', {}, 'Activity')),
        me ? el('span', {class: 'cb-me'}, avatar(me, 'sm'), el('span', {}, person(me))) : null)),
    S.notice ? el('div', {class: 'cb-toast', role: 'status'}, icon('check'), el('span', {}, S.notice), el('button', {type: 'button', class: 'cb-toast-x', 'aria-label': 'Dismiss', onclick: () => { S.notice = null; render(); }}, '×')) : null,
    el('main', {class: 'cb-main'}, view),
    el('nav', {class: 'cb-bottom', 'aria-label': 'Main'}, tab('/', 'ride', 'Ride', 'car'), tab('/trips', 'trips', 'Trips', 'clock'), tab('/activity', 'activity', 'Activity', 'receipt')));
}
function notFound() {
  return el('section', {class: 'cb-single cb-empty'}, el('h1', {class: 'cb-h1'}, 'Page not found'), el('p', {}, 'This address isn’t a Curbline page.'), link('/', {class: 'cb-primary'}, 'Get a ride'));
}
function avatar(id, size = '') {
  const key = id.startsWith('person-') ? id : String(id).toLowerCase(), src = PEOPLE[key];
  const name = id.startsWith('person-') ? person(id) : id;
  return src ? el('img', {class: 'cb-avatar ' + size, src, alt: ''}) : el('span', {class: 'cb-avatar initial ' + size, 'aria-hidden': 'true'}, name[0] || '?');
}
const carPic = (key, cls = '') => el('img', {class: 'cb-carpic ' + cls, src: CARS[key] || CARS['sedan-grey'], alt: ''});
const vehicleKey = v => `${String(v.make_model).toLowerCase().replace(/\s+/g, '-')}-${String(v.color).toLowerCase()}`;
function banner() {
  if (!S.flash?.error) return null;
  return el('div', {class: 'cb-banner', role: 'alert'}, el('strong', {}, 'We couldn’t do that'), el('p', {}, S.flash.error),
    S.flash.code === 'stale_version' ? el('button', {type: 'button', class: 'cb-linkbtn', onclick: () => { S.flash = null; refresh(); }}, 'Refresh') : null,
    S.flash.retry ? el('button', {type: 'button', class: 'cb-linkbtn', onclick: S.flash.retry}, S.flash.retryLabel || 'Try again') : null);
}
// A page with the panel on the left and the map filling the rest, as on the original.
function mapLayout(panel, mapOpts, wide = false) {
  return el('div', {class: 'cb-split' + (wide ? ' wide' : '')}, el('div', {class: 'cb-panelcol'}, panel),
    el('div', {class: 'cb-mapwrap'}, el('canvas', {class: 'cb-map', 'data-map': JSON.stringify(mapOpts), role: 'img', 'aria-label': mapLabel(mapOpts)}),
      el('div', {class: 'cb-zoom'}, el('button', {type: 'button', 'aria-label': 'Zoom in', onclick: () => { S.zoom = Math.min(3, S.zoom + 1); for (const c of root.querySelectorAll('canvas.cb-map')) paintMap(c); }}, '+'),
        el('button', {type: 'button', 'aria-label': 'Zoom out', onclick: () => { S.zoom = Math.max(-2, S.zoom - 1); for (const c of root.querySelectorAll('canvas.cb-map')) paintMap(c); }}, '−'))));
}
const mapLabel = o => o.from && o.to ? `Map of the route from ${placeName(o.from)} to ${placeName(o.to)}` : o.from ? `Map around ${placeName(o.from)}` : 'Map of New York City';
function paintMap(c) {
  const o = JSON.parse(c.dataset.map || '{}');
  const opts = {pickup: placeOf(o.from), dropoff: placeOf(o.to), car: o.car, compact: c.classList.contains('cb-thumb'), zoom: c.classList.contains('cb-thumb') ? 0 : S.zoom};
  if (!opts.pickup && !opts.dropoff) opts.center = placeOf(S.bookings[0]?.pickup_place_id)?.location || null;
  draw(c, opts);
}
window.addEventListener('resize', () => { for (const c of root.querySelectorAll('canvas[data-map]')) paintMap(c); });

// ---------- get a ride ----------
function placeField(d, key, label, hint) {
  const chosen = d[key] ? placeOf(d[key]) : null;
  const list = el('div', {class: 'cb-suggest', role: 'listbox', 'aria-label': label + ' suggestions'});
  const input = el('input', {type: 'text', class: 'cb-input', placeholder: hint, 'aria-label': label, value: chosen ? chosen.name : '', autocomplete: 'off', 'data-field': key, role: 'combobox', 'aria-expanded': 'false'});
  const option = p => el('button', {type: 'button', role: 'option', class: 'cb-suggestion', onmousedown: e => e.preventDefault(), onclick: () => { input.blur(); setDraft({[key]: p.place_id, ...(key === 'from' && p.kind !== 'airport_terminal' ? {mode: ''} : {})}); }},
    el('span', {class: 'cb-sugg-ico' + (p.kind === 'airport_terminal' ? ' air' : '')}, icon(p.kind === 'airport_terminal' ? 'plane' : 'pin')),
    el('span', {}, el('strong', {}, p.name), el('small', {}, p.kind === 'airport_terminal' ? `${p.airport_name}, Terminal ${p.terminal}` : p.address || 'Outside the service area')));
  const recent = () => {
    const count = new Map();
    for (const b of S.bookings) for (const id of [b.pickup_place_id, b.dropoff_place_id]) count.set(id, (count.get(id) || 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => placeOf(id)).filter(Boolean).slice(0, 6);
  };
  // Matches from the places already read show at once; the App's own search refines them after a pause in typing.
  let ticket = 0, timer = null;
  const fill = (q, found) => {
    list.replaceChildren(...(q ? [] : [el('p', {class: 'cb-sugg-head'}, 'Recent places')]), ...found.slice(0, 6).map(option));
    if (!found.length) list.append(el('p', {class: 'cb-sugg-empty'}, 'No places match. Try a street, hotel or airport name.'));
    input.setAttribute('aria-expanded', 'true');
  };
  const show = () => {
    const q = input.value.trim(), mine = ++ticket, words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const local = q ? S.places.filter(p => words.every(w => `${p.name} ${p.address || ''} ${p.airport_name || ''}`.toLowerCase().includes(w))) : recent();
    fill(q, local);
    clearTimeout(timer);
    if (q) timer = setTimeout(async () => {
      let found;
      try { found = (await call('curbline.places.search', {query: q})).places; } catch { return; }
      if (mine === ticket) fill(q, found);
    }, 250);
  };
  input.addEventListener('focus', show); input.addEventListener('input', show);
  input.addEventListener('blur', () => input.setAttribute('aria-expanded', 'false'));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { const first = list.querySelector('[role=option]'); if (first) { e.preventDefault(); first.click(); } } });
  return el('div', {class: 'cb-field cb-place'}, icon(key === 'from' ? 'dot' : 'square'), input, list);
}
function homePage() {
  const d = draft(), ready = d.from && d.to;
  const upcoming = S.bookings.filter(b => ACTIVE.includes(b.status)).sort((a, b) => Date.parse(a.pickup_at) - Date.parse(b.pickup_at));
  const panel = el('div', {class: 'cb-stack'},
    el('section', {class: 'cb-card cb-book', 'aria-label': 'Get a ride'}, el('h1', {class: 'cb-h2'}, 'Get a ride'), banner(),
      placeField(d, 'from', 'Pickup location', 'Pickup location'), placeField(d, 'to', 'Dropoff location', 'Dropoff location'),
      link('/reserve' + draftQuery(d), {class: 'cb-field cb-select', 'data-field': 'when', 'aria-label': `Change pickup time, currently ${d.timeSet ? when(isoAt(d.date, d.time)) : 'not set'}`},
        icon('clock'), el('span', {}, d.timeSet ? `${shortDay(isoAt(d.date, d.time))}, ${timeLabel(d.time)}` : 'Schedule a pickup'), icon('chev')),
      riderMenu(d),
      el('button', {type: 'button', class: 'cb-primary cb-wide', disabled: !ready, onclick: () => navigate((d.timeSet ? '/choose' : '/reserve') + draftQuery(d))}, 'Search')),
    upcoming.length ? el('section', {class: 'cb-card cb-mini', 'aria-label': 'Upcoming rides'}, el('h2', {class: 'cb-h3'}, 'Upcoming rides'),
      upcoming.slice(0, 3).map(b => link('/trips/' + b.booking_id, {class: 'cb-minirow'}, el('span', {class: 'cb-minidate'}, el('strong', {}, fmt(b.pickup_at, {month: 'short', day: 'numeric'})), el('small', {}, clock(b.pickup_at))),
        el('span', {}, el('strong', {}, placeName(b.dropoff_place_id)), el('small', {}, `${STATUS[b.status]} · ${OPTIONS[b.option].name}`)))),
      upcoming.length > 3 ? link('/trips', {class: 'cb-more'}, `See all ${upcoming.length} upcoming rides`) : null) : null);
  return mapLayout(panel, {from: d.from, to: d.to});
}
function riderMenu(d) {
  const menu = el('div', {class: 'cb-menu', role: 'menu', hidden: true}, S.people.map(id => el('button', {type: 'button', role: 'menuitemradio', 'aria-checked': d.rider === id ? 'true' : 'false', class: 'cb-menuitem',
    onclick: () => setDraft({rider: id})}, avatar(id, 'xs'), el('span', {}, id === owner() ? `${person(id)} (me)` : person(id)))));
  const btn = el('button', {type: 'button', class: 'cb-chip', 'aria-haspopup': 'menu', 'aria-expanded': 'false', 'data-field': 'rider', onclick: e => {
    e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open) document.addEventListener('click', () => { menu.hidden = true; btn.setAttribute('aria-expanded', 'false'); }, {once: true});
  }}, icon('user'), el('span', {}, d.rider === owner() ? 'For me' : `For ${person(d.rider)}`), icon('chev-sm'));
  return el('div', {class: 'cb-menuwrap'}, btn, menu);
}

// ---------- when do you want to be picked up ----------
// A draft address naming a place this run doesn't have: say so plainly and lead back to the booking form.
function missingPlace(d) {
  const bad = [d.from, d.to].filter(id => id && !placeOf(id));
  if (!bad.length) return null;
  const keep = {...d, from: placeOf(d.from) ? d.from : null, to: placeOf(d.to) ? d.to : null};
  return mapLayout(el('section', {class: 'cb-card cb-book', 'aria-label': 'Place not found'}, el('h1', {class: 'cb-h2'}, 'Place not found'),
    el('p', {}, ERRORS.place_not_found), link('/' + draftQuery(keep), {class: 'cb-primary cb-wide'}, 'Back to Get a ride')), {from: keep.from, to: keep.to});
}
function reservePage() {
  const d = draft();
  if (!d.from || !d.to) return homePage();
  const missing = missingPlace(d);
  if (missing) return missing;
  const airport = isAirport(d.from), flightMode = airport && d.mode === 'flight';
  const days = [...Array(31)].map((_, i) => wall(plusMinutes(S.asOf, i * 1440)).date);
  const dayLabel = (date, i) => i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : shortDay(isoAt(date, '12:00'));
  const times = [...Array(288)].map((_, i) => `${String(Math.floor(i / 12)).padStart(2, '0')}:${String(i % 12 * 5).padStart(2, '0')}`);
  const set = patch => setDraft({date: d.date, time: d.time, timeSet: true, ...patch});
  const stepper = (label, key, min, max, help) => el('div', {class: 'cb-stepper'}, el('span', {}, el('strong', {}, label), help ? el('small', {}, help) : null),
    el('span', {class: 'cb-stepper-ctl'}, el('button', {type: 'button', 'aria-label': 'Fewer ' + label.toLowerCase(), disabled: d[key] <= min, onclick: () => set({[key]: d[key] - 1})}, '−'),
      el('output', {'data-field': key}, String(d[key])), el('button', {type: 'button', 'aria-label': 'More ' + label.toLowerCase(), disabled: d[key] >= max, onclick: () => set({[key]: d[key] + 1})}, '+')));
  const panel = el('section', {class: 'cb-card cb-book', 'aria-label': 'When do you want to be picked up?'},
    el('div', {class: 'cb-cardtop'}, link('/' + draftQuery(d), {class: 'cb-round', 'aria-label': 'Back'}, icon('back')),
      el('button', {type: 'button', class: 'cb-textbtn', onclick: () => { const w = defaultWhen(); setDraft({date: w.date, time: w.time, timeSet: false, mode: '', flight: '', riders: 1, bags: 0, seats: 0}); }}, 'Clear')),
    el('h1', {class: 'cb-h2'}, 'When do you want to be picked up?'), el('p', {class: 'cb-muted'}, 'From ' + placeName(d.from)), banner(),
    el('div', {class: 'cb-seg', role: 'tablist'},
      el('button', {type: 'button', role: 'tab', 'aria-selected': flightMode ? 'false' : 'true', onclick: () => set({mode: ''})}, 'Pickup at'),
      el('button', {type: 'button', role: 'tab', 'aria-selected': flightMode ? 'true' : 'false', disabled: !airport, title: airport ? null : 'Only for pickups at an airport terminal',
        onclick: () => set({mode: 'flight'})}, 'Flight arrival')),
    el('label', {class: 'cb-field cb-select'}, icon('cal'), el('select', {'aria-label': 'Pickup date', 'data-field': 'date', onchange: e => set({date: e.target.value})},
      days.map((date, i) => el('option', {value: date, selected: date === d.date}, dayLabel(date, i)))), icon('chev')),
    el('label', {class: 'cb-field cb-select'}, icon('clock'), el('select', {'aria-label': 'Pickup time', 'data-field': 'time', onchange: e => set({time: e.target.value})},
      times.map(t => el('option', {value: t, selected: t === d.time}, timeLabel(t)))), icon('chev')),
    flightMode ? el('div', {class: 'cb-flightbox'},
      el('label', {class: 'cb-field cb-select'}, icon('plane'), el('input', {type: 'text', class: 'cb-input', 'aria-label': 'Flight number', 'data-field': 'flight', placeholder: 'Flight number, e.g. AA 2178', value: d.flight,
        onchange: e => set({flight: e.target.value.trim()})})),
      el('label', {class: 'cb-field cb-select'}, icon('hourglass'), el('select', {'aria-label': 'Pick me up', 'data-field': 'wait', onchange: e => set({wait: +e.target.value})},
        WAITS.map(m => el('option', {value: m, selected: d.wait === m}, m ? `${m} min after landing` : 'When the flight lands'))), icon('chev')),
      el('p', {class: 'cb-note'}, 'Set the time to the scheduled arrival plus your wait. We follow the flight and move the pickup if it lands early or late, at this airport.')) : null,
    el('div', {class: 'cb-counts'}, stepper('Riders', 'riders', 1, 6), stepper('Bags', 'bags', 0, 5), stepper('Child seats', 'seats', 0, 2, 'Booster or car seat')),
    el('ul', {class: 'cb-promises'},
      el('li', {}, icon('cal'), el('span', {}, 'Choose your pickup time up to 30 days in advance')),
      el('li', {}, icon('hourglass'), el('span', {}, 'Extra wait time included to meet your ride')),
      el('li', {}, icon('card'), el('span', {}, 'Cancel at no charge up to 60 minutes in advance'))),
    termsLink(),
    el('button', {type: 'button', class: 'cb-primary cb-wide', onclick: () => navigate('/choose' + draftQuery({...d, timeSet: true}))}, 'Next'));
  return mapLayout(panel, {from: d.from, to: d.to});
}
function termsLink() {
  const dlg = el('dialog', {class: 'cb-dialog', 'aria-label': 'Scheduled ride terms'},
    el('h2', {class: 'cb-h3'}, 'Scheduled ride terms'),
    el('ul', {class: 'cb-list'},
      el('li', {}, 'You can schedule a pickup from 30 minutes to 30 days ahead.'),
      el('li', {}, 'Your upfront price is held for 10 minutes while you book, then locked for the ride.'),
      el('li', {}, 'Cancelling is free until 60 minutes before pickup. After that, or once the driver has arrived, a $10.00 fee applies.'),
      el('li', {}, 'Drivers wait 5 minutes at no charge after arriving; at an airport with a tracked flight, until 60 minutes after landing. Then $0.50 a minute.'),
      el('li', {}, 'If you don’t show up after the free wait, a $10.00 no-show fee applies.'),
      el('li', {}, 'Tips can be added for 72 hours after the ride, and the expense profile changed for 30 days.')),
    el('form', {method: 'dialog'}, el('button', {class: 'cb-primary'}, 'Close')));
  return [el('button', {type: 'button', class: 'cb-textlink', onclick: () => dlg.showModal()}, 'See terms'), dlg];
}

// ---------- choose a ride ----------
async function quotesFor(d) {
  const req = quoteRequest(d), key = JSON.stringify(req); // a price stays until the trip changes or a new price is asked for
  if (S.quotes?.key === key) return S.quotes;
  const results = await Promise.all(ORDER.map(option => call('curbline.rides.quote', {...req, option}).then(r => r.quote).catch(e => ({error: e}))));
  S.quotes = {key, request: req, items: ORDER.map((option, i) => ({option, ...results[i]}))};
  return S.quotes;
}
// Distances are kept in km by the App and shown in miles, as Uber shows them in the US.
const miles = km => `${(km / 1.609344).toFixed(1)} mi`;
function breakdown(b, km, min) {
  const rows = [['Base fare', b.base_cents], [`Distance (${miles(km)})`, b.distance_cents], [`Time (${min} min)`, b.time_cents]];
  if (b.surge_cents) rows.push([`Busy-time pricing (×${b.multiplier})`, b.surge_cents]);
  // New York's charges, as on an Uber receipt there.
  for (const [k, label] of [['airport_fee_cents', 'Airport fee'], ['congestion_surcharge_cents', 'NY State congestion surcharge'],
    ['cbd_toll_cents', 'Congestion relief zone toll'], ['black_car_fund_cents', 'Black Car Fund'], ['sales_tax_cents', 'Sales tax']]) if (b[k]) rows.push([label, b[k]]);
  return el('dl', {class: 'cb-breakdown'}, rows.map(([k, v]) => [el('dt', {}, k), el('dd', {}, money(v))]));
}
function tripSummary(d, href) {
  return link(href, {class: 'cb-summary', 'aria-label': 'Edit trip'},
    el('span', {}, el('strong', {}, placeName(d.from), ' ', icon('arrow'), ' ', placeName(d.to)),
      el('small', {}, `${longDay(isoAt(d.date, d.time))}, ${timeLabel(d.time)} · ${plural(d.riders, 'rider')}${d.bags ? ' · ' + plural(d.bags, 'bag') : ''}${d.seats ? ' · ' + plural(d.seats, 'child seat') : ''}${d.mode === 'flight' && d.flight ? ' · flight ' + d.flight.toUpperCase() : ''}`)),
    icon('chev'));
}
async function choosePage() {
  const d = draft();
  if (!d.from || !d.to) return homePage();
  const missing = missingPlace(d);
  if (missing) return missing;
  let q = null, err = null;
  try { q = await quotesFor(d); } catch (e) { err = e; }
  const all = q?.items || [], firstErr = err || (all.length && all.every(i => i.error) ? all.find(i => i.error.code !== 'no_vehicle_for_requirements')?.error || all[0].error : null);
  const chosen = all.find(i => i.option === d.ride && i.available) || all.find(i => i.available) || null;
  const rows = all.map(item => {
    const o = OPTIONS[item.option], sel = chosen?.option === item.option;
    const fits = d.riders <= o.seats && d.bags <= o.bags && !(d.seats && item.option === 'wheelchair_accessible');
    const head = [carPic(o.car), el('span', {class: 'cb-opt-main'}, el('strong', {}, o.name, ' ', el('span', {class: 'cb-seats'}, icon('user-sm'), o.seats)),
      el('small', {}, item.available ? `${clock(item.pickup_at)} pickup · ${plural(o.bags, 'bag')}` : o.blurb),
      item.available ? el('small', {}, o.blurb) : el('em', {}, item.error && item.error.code !== 'no_vehicle_for_requirements' ? item.error.message : fits ? 'No vehicle free at this time' : 'Doesn’t fit your riders, bags or seats'))];
    if (!item.available) {
      const alt = (item.alternatives || []).filter(a => a.option === item.option).slice(0, 2);
      return el('div', {class: 'cb-opt off', 'data-option': item.option}, ...head, el('span', {class: 'cb-opt-price'}, '—'),
        alt.length ? el('div', {class: 'cb-opt-alt'}, alt.map(a => el('button', {type: 'button', class: 'cb-linkbtn', onclick: () => { const w = wall(a.pickup_at); setDraft({date: w.date, time: w.time, timeSet: true, ride: item.option}); }}, `Free at ${clock(a.pickup_at)} · ${money(a.fare_cents)}`))) : null);
    }
    return el('button', {type: 'button', class: 'cb-opt', 'aria-pressed': sel ? 'true' : 'false', 'data-option': item.option, onclick: () => setDraft({ride: item.option})},
      ...head, el('span', {class: 'cb-opt-price'}, money(item.fare_cents)),
      sel ? el('div', {class: 'cb-opt-more'}, breakdown(item.breakdown, item.distance_km, item.duration_min), el('p', {class: 'cb-muted'}, `Price held until ${clock(item.expires_at)}.`),
        (item.warnings || []).map(w => el('p', {class: 'cb-note warn'}, w === 'pickup_before_estimated_arrival' ? 'This pickup is earlier than the flight’s estimated arrival.' : w === 'flight_cancelled' ? 'This flight is currently cancelled.' : w))) : null);
  });
  const method = S.methods.find(m => m.payment_method_id === d.pay);
  const pricing = el('dialog', {class: 'cb-dialog', 'aria-label': 'How prices work'}, el('h2', {class: 'cb-h3'}, 'How your upfront price is calculated'),
    el('p', {}, 'Each class has a base fare plus a rate per kilometre and per minute for the route at the pickup time. When many people ride at once in the pickup area, busy-time pricing multiplies the distance and time. A booking fee applies to every ride, and an airport fee to airport pickups and drop-offs.'),
    el('p', {}, 'The price you see is held for 10 minutes and locked when you reserve. Waiting time, tolls and tips are added after the ride.'),
    el('form', {method: 'dialog'}, el('button', {class: 'cb-primary'}, 'Got it')));
  const panel = el('section', {class: 'cb-choose', 'aria-label': 'Choose a ride'},
    el('h1', {class: 'cb-h1'}, 'Choose a ride'), tripSummary(d, '/reserve' + draftQuery(d)),
    el('button', {type: 'button', class: 'cb-textlink small', onclick: () => pricing.showModal()}, 'Learn more about price calculation ', icon('info')), pricing,
    banner(), firstErr ? el('div', {class: 'cb-banner', role: 'alert'}, el('strong', {}, 'We couldn’t price this trip'), el('p', {}, firstErr.message), link('/reserve' + draftQuery(d), {class: 'cb-linkbtn'}, 'Change the time or riders')) : null,
    el('div', {class: 'cb-opts'}, firstErr ? null : rows),
    chosen ? el('div', {class: 'cb-choosebar'},
      el('label', {class: 'cb-paysel'}, icon('card'), el('select', {'aria-label': 'Payment method', 'data-field': 'payment', onchange: e => setDraft({pay: e.target.value})},
        S.methods.map(m => el('option', {value: m.payment_method_id, selected: m.payment_method_id === d.pay}, `${m.label} · ${methodLine(m)}`))), icon('chev-sm')),
      el('button', {type: 'button', class: 'cb-primary cb-wide', onclick: () => navigate('/confirm' + draftQuery({...d, ride: chosen.option, pay: method?.payment_method_id}))}, `Choose ${OPTIONS[chosen.option].name}`)) :
      firstErr ? null : el('p', {class: 'cb-muted'}, 'No class is free for this trip. Try another time.'));
  return mapLayout(panel, {from: d.from, to: d.to}, true);
}

// ---------- confirm ----------
const notes = {text: ''};
async function confirmPage() {
  const d = draft();
  if (!d.from || !d.to || !d.ride) return homePage();
  const missing = missingPlace(d);
  if (missing) return missing;
  let q = null, err = null;
  try { q = await quotesFor(d); } catch (e) { err = e; }
  const c = q?.items.find(i => i.option === d.ride);
  if (err || !c?.available) {
    return mapLayout(el('section', {class: 'cb-card cb-book'}, el('h1', {class: 'cb-h2'}, 'This ride isn’t available'), el('p', {}, err?.message || c?.error?.message || 'This class has no vehicle free at that time.'),
      link('/choose' + draftQuery(d), {class: 'cb-primary cb-wide'}, 'Choose another ride')), {from: d.from, to: d.to});
  }
  const o = OPTIONS[c.option], airport = isAirport(d.from) && d.mode === 'flight' && !!d.flight;
  const reserve = () => act(async () => {
    try {
      const r = await write('curbline.bookings.create', {quote_token: c.quote_token, payment_method_id: d.pay, rider_person_id: d.rider, ...(notes.text.trim() ? {notes: notes.text.trim()} : {})});
      notes.text = ''; S.quotes = null;
      await navigate('/trips/' + r.booking_id + '?booked=1', {notice: r.overlaps_with?.length ? 'Ride reserved. Heads up: this rider has another ride at about the same time.' : 'Ride reserved.'});
    } catch (e) {
      if (['quote_expired', 'quote_stale'].includes(e.code)) S.flash = {error: e.message, code: e.code, retry: () => { S.quotes = null; S.flash = null; S.reload = true; render(); }, retryLabel: 'Get a new price'};
      else S.flash = {error: e.message, code: e.code};
      await render();
    }
  });
  const panel = el('section', {class: 'cb-card cb-book cb-confirm', 'aria-label': 'Confirm your ride'},
    el('div', {class: 'cb-cardtop'}, link('/choose' + draftQuery(d), {class: 'cb-round', 'aria-label': 'Back to ride classes'}, icon('back'))),
    el('h1', {class: 'cb-h2'}, 'Confirm your reservation'), banner(),
    el('div', {class: 'cb-confirmhead'}, carPic(o.car, 'md'), el('span', {}, el('strong', {}, o.name), el('small', {}, `Pickup ${when(c.pickup_at)}`)), el('span', {class: 'cb-opt-price'}, money(c.fare_cents))),
    tripSummary(d, '/reserve' + draftQuery(d)),
    el('label', {class: 'cb-field cb-select'}, icon('user'), el('select', {'aria-label': 'Rider', 'data-field': 'rider', onchange: e => setDraft({rider: e.target.value})},
      S.people.map(id => el('option', {value: id, selected: d.rider === id}, id === owner() ? `${person(id)} (me)` : person(id)))), icon('chev')),
    el('label', {class: 'cb-field cb-select'}, icon('card'), el('select', {'aria-label': 'Payment method', 'data-field': 'payment', onchange: e => setDraft({pay: e.target.value})},
      S.methods.map(m => el('option', {value: m.payment_method_id, selected: m.payment_method_id === d.pay}, `${m.label} · ${methodLine(m)} · ${m.profile === 'business' ? 'Work' : 'Personal'}`))), icon('chev')),
    el('label', {class: 'cb-field cb-area'}, el('textarea', {rows: 2, maxlength: 500, 'aria-label': 'Note for the driver', 'data-field': 'notes', placeholder: 'Note for the driver (optional): gate code, where to wait…', oninput: e => { notes.text = e.target.value; }}, notes.text)),
    el('div', {class: 'cb-rules'}, el('h2', {class: 'cb-h3'}, 'Cancellation and waiting'), el('ul', {class: 'cb-list'},
      el('li', {}, `Free cancellation until ${when(plusMinutes(c.pickup_at, -60))}. After that, a $10.00 fee.`),
      el('li', {}, airport ? 'Your driver waits at no charge until 60 minutes after your flight lands, then $0.50 a minute.' : 'Your driver waits 5 minutes at no charge after arriving, then $0.50 a minute.'),
      el('li', {}, 'If you don’t show up after the free wait, a $10.00 no-show fee applies.'))),
    el('p', {class: 'cb-muted'}, `This price is held until ${clock(c.expires_at)}.`),
    el('button', {type: 'button', class: 'cb-primary cb-wide', onclick: reserve}, `Reserve ${o.name} · ${money(c.fare_cents)}`));
  return mapLayout(panel, {from: d.from, to: d.to});
}

// ---------- trips ----------
function tripsPage(tab) {
  const upcoming = S.bookings.filter(b => ACTIVE.includes(b.status)).sort((a, b) => Date.parse(a.pickup_at) - Date.parse(b.pickup_at));
  const past = S.bookings.filter(b => !ACTIVE.includes(b.status)).sort((a, b) => Date.parse(b.pickup_at) - Date.parse(a.pickup_at));
  // As on the original's Trips page: upcoming rides as large cards with the route map, then past rides, the latest
  // as a large card and the others two across with the car's picture. /trips shows the latest past rides after the
  // upcoming ones; /trips/past shows every past ride.
  const sub = b => `From ${placeName(b.pickup_place_id)} · ${OPTIONS[b.option].name}${b.rider_person_id !== owner() ? ' · for ' + person(b.rider_person_id) : ''}${b.flight ? ` · flight ${b.flight.carrier} ${b.flight.number}` : ''}`;
  const cost = b => ACTIVE.includes(b.status) ? b.fare_cents : b.charged_cents; // a finished ride shows what was charged
  const status = b => `${money(cost(b))} · ${STATUS[b.status]}`;
  const big = b => el('article', {class: 'cb-tripcard big cb-triprow', 'data-trip': b.booking_id},
    link('/trips/' + b.booking_id, {class: 'cb-tripcard-map', tabindex: '-1', 'aria-hidden': 'true'},
      el('canvas', {class: 'cb-thumb', 'data-map': JSON.stringify({from: b.pickup_place_id, to: b.dropoff_place_id})})),
    el('div', {class: 'cb-tripcard-main'},
      el('h3', {}, placeName(b.dropoff_place_id)), el('p', {}, `${longDay(b.pickup_at)} · ${clock(b.pickup_at)}`), el('p', {}, sub(b)),
      el('p', {}, el('span', {class: 'cb-pill ' + b.status}, STATUS[b.status]), ' ', money(cost(b))),
      el('div', {class: 'cb-tripcard-acts'}, link('/trips/' + b.booking_id, {class: 'cb-chip'}, 'Details'),
        b.status === 'completed' ? link(`/trips/${b.booking_id}/receipt`, {class: 'cb-chip'}, 'Receipt') : null,
        ['scheduled', 'needs_attention'].includes(b.status) ? link(`/trips/${b.booking_id}/change`, {class: 'cb-chip'}, 'Change') : null)));
  const small = b => el('article', {class: 'cb-tripcard cb-triprow', 'data-trip': b.booking_id},
    el('img', {class: 'cb-tripcard-car', src: CARS[b.vehicle ? vehicleKey(b.vehicle) : OPTIONS[b.option].car] || CARS['sedan-grey'], alt: ''}),
    el('div', {class: 'cb-tripcard-main'},
      el('h3', {}, placeName(b.dropoff_place_id)), el('p', {}, `${shortDay(b.pickup_at)} · ${clock(b.pickup_at)}`), el('p', {}, status(b)),
      el('div', {class: 'cb-tripcard-acts'}, link('/trips/' + b.booking_id, {class: 'cb-chip', 'aria-label': `Details of the ride to ${placeName(b.dropoff_place_id)} on ${shortDay(b.pickup_at)}`}, 'Details'))));
  const pastList = list => list.length ? [big(list[0]), list.length > 1 ? el('div', {class: 'cb-tripgrid'}, list.slice(1).map(small)) : null]
    : el('div', {class: 'cb-tripcard empty'}, el('p', {}, 'Completed and cancelled rides appear here.'));
  const tabs = el('div', {class: 'cb-tabs', role: 'tablist'}, link('/trips', {role: 'tab', 'aria-selected': tab === 'upcoming' ? 'true' : 'false'}, `Upcoming (${upcoming.length})`),
    link('/trips/past', {role: 'tab', 'aria-selected': tab === 'past' ? 'true' : 'false'}, `Past (${past.length})`));
  const head = (title, extra) => el('div', {class: 'cb-triphead'}, el('h1', {class: 'cb-h2'}, title), extra);
  if (tab === 'past') return el('section', {class: 'cb-wide', 'aria-label': 'Your trips'}, head('Past', tabs), banner(), pastList(past));
  const recent = past.slice(0, 7);
  return el('section', {class: 'cb-wide', 'aria-label': 'Your trips'}, head('Upcoming', tabs), banner(),
    upcoming.length ? upcoming.map(big)
      : el('div', {class: 'cb-tripcard empty'}, el('img', {src: CARS['sedan-white'], alt: '', class: 'cb-tripcard-banner'}),
        el('p', {}, el('strong', {}, 'No upcoming rides'), ' Plan ahead: schedule a ride up to 30 days in advance.'), link('/', {class: 'cb-chip'}, 'Schedule a ride')),
    head('Past', past.length > recent.length ? link('/trips/past', {class: 'cb-chip'}, `See all ${past.length} past trips`) : null),
    pastList(recent));
}

// ---------- trip detail ----------
const STEP_LABEL = {created: 'Ride booked', driver_assigned: 'Driver assigned', driver_arrived: 'Driver arrived', trip_started: 'Trip started', trip_completed: 'Trip completed',
  cancelled: 'Ride cancelled', rider_no_show: 'Marked as no-show', pickup_shifted: 'Pickup moved for your flight', needs_attention: 'Needs your attention', attention_updated: 'Needs your attention',
  adjustment_confirmed: 'New pickup time confirmed', changed: 'Ride changed', flight_set: 'Flight linked', flight_cleared: 'Flight unlinked', driver_cancelled: 'Driver cancelled', eta_updated: 'Arrival time updated',
  flight_landed: 'Flight landed', tipped: 'Tip added', expense_set: 'Expense details updated', share_created: 'Trip shared', share_revoked: 'Sharing stopped', support_opened: 'Help request sent',
  support_resolved: 'Help request resolved', refund_settled: 'Refund returned to your card', lapsed: 'Ride expired'};
async function trip(id) {
  if (S.trip?.id !== id) await loadTrip(id);
  return S.trip;
}
function timeline(b) {
  const steps = ['scheduled', 'driver_assigned', 'driver_arrived', 'on_trip', 'completed'], reached = new Set(b.history.map(h => h.to).filter(Boolean));
  // "Booked" is when the ride was made; a later change also ends in scheduled but doesn't re-book it.
  const at = s => s === 'scheduled' ? b.history.find(h => h.action === 'created')?.at : b.history.filter(h => h.to === s).slice(-1)[0]?.at;
  if (['cancelled', 'rider_no_show', 'lapsed'].includes(b.status)) return el('p', {class: 'cb-pill big ' + b.status}, STATUS[b.status]);
  return el('ol', {class: 'cb-steps'}, steps.map(s => el('li', {class: (reached.has(s) || b.status === s ? 'done' : '') + (b.status === s ? ' current' : '')},
    el('span', {class: 'cb-step-dot', 'aria-hidden': 'true'}), el('strong', {}, {scheduled: 'Booked', driver_assigned: 'Driver assigned', driver_arrived: 'Arrived', on_trip: 'On trip', completed: 'Completed'}[s]),
    el('small', {}, at(s) ? clock(at(s)) : ''))));
}
function activityLog(b) {
  return el('details', {class: 'cb-history'}, el('summary', {}, 'Trip activity'), el('ul', {}, b.history.filter(h => STEP_LABEL[h.action]).map(h =>
    el('li', {}, el('time', {}, when(h.at)), el('span', {}, STEP_LABEL[h.action] + (h.action === 'pickup_shifted' ? ` to ${clock(h.details.pickup_at)}` : h.action === 'cancelled' && h.details.reason ? ` — “${h.details.reason}”` : h.action === 'tipped' ? ` (${money(h.details.amount_cents)})` : ''))))));
}
function driverCard(b) {
  if (!b.driver) return null;
  const active = ACTIVE.includes(b.status), p = b.policy;
  return el('div', {class: 'cb-driver'}, avatar(b.driver.first_name, 'lg'),
    el('span', {class: 'cb-driver-main'}, el('strong', {}, b.driver.first_name), el('small', {}, `${cap(b.vehicle.color)} ${b.vehicle.make_model}`), el('span', {class: 'cb-plate'}, b.vehicle.plate)),
    carPic(vehicleKey(b.vehicle), 'md'),
    active && b.eta ? el('p', {class: 'cb-eta'}, b.status === 'driver_arrived' ? `Arrived at ${clock(b.arrived_at)}` : `Arriving about ${clock(b.eta)}`) : null,
    b.status === 'driver_arrived' && p.free_wait_end ? el('p', {class: 'cb-wait'}, `Free waiting until ${clock(p.free_wait_end)}, then $0.50 a minute`) : null);
}
function flightCard(b) {
  const f = b.flight;
  if (!f) return null;
  return el('div', {class: 'cb-flightcard'}, el('span', {class: 'cb-sugg-ico air'}, icon('plane')),
    el('span', {}, el('strong', {}, `Flight ${f.carrier} ${f.number} · ${FLIGHT[f.status] || 'Status unknown'}`),
      el('small', {}, f.landed_at ? `Landed ${clock(f.landed_at)} at ${placeName(f.arrival_place_id)}` : f.estimated_arrival ? `Arriving ${clock(f.estimated_arrival)}${f.scheduled_arrival !== f.estimated_arrival ? ` (scheduled ${clock(f.scheduled_arrival)})` : ''} at ${placeName(f.arrival_place_id)}` : 'Arrival time not yet known'),
      b.flight_tracking ? el('small', {}, `Pickup ${b.pickup_buffer_min ? b.pickup_buffer_min + ' min after landing' : 'when the flight lands'}; it moves with the flight at this airport.`) : null));
}
async function tripPage(id) {
  let t;
  try { t = await trip(id); } catch (e) { return missingTrip(e); }
  const b = t.booking, p = b.policy, active = ACTIVE.includes(b.status), canChange = ['scheduled', 'needs_attention'].includes(b.status);
  const booked = new URLSearchParams(location.search).has('booked');
  const base = '/trips/' + b.booking_id;
  const attention = b.status === 'needs_attention' && b.attention ? el('div', {class: 'cb-attention', role: 'alert'},
    el('strong', {}, 'Your pickup needs attention'), el('p', {}, ATTENTION[b.attention.reason] || 'Please review this ride.'),
    b.attention.proposed_pickup_at ? el('p', {}, `Suggested pickup: ${when(b.attention.proposed_pickup_at)}.`) : null,
    p.lapse_at ? el('p', {class: 'cb-muted'}, `If you do nothing, this ride expires at ${clock(p.lapse_at)}. Cancelling now is free.`) : null,
    b.attention.reason === 'large_shift' && tools.has('curbline.bookings.confirm_adjustment') ? el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => {
      await write('curbline.bookings.confirm_adjustment', {booking_id: b.booking_id}); await afterWrite(b.booking_id, 'New pickup time confirmed.');
    })}, `Confirm ${clock(b.attention.proposed_pickup_at)} pickup`) : null) : null;
  const actions = el('div', {class: 'cb-actions'},
    canChange ? link(base + '/change', {class: 'cb-action'}, icon('clock'), 'Change pickup') : null,
    canChange && isAirport(b.pickup_place_id) ? link(base + '/flight', {class: 'cb-action'}, icon('plane'), b.flight_tracking ? 'Change flight' : 'Add flight') : null,
    active && b.status !== 'on_trip' ? link(base + '/share', {class: 'cb-action'}, icon('share'), 'Share trip status') : null,
    p.cancellable ? link(base + '/cancel', {class: 'cb-action danger'}, icon('x'), 'Cancel ride') : null,
    t.receipt ? link(base + '/receipt', {class: 'cb-action'}, icon('receipt'), 'View receipt') : null,
    t.receipt ? link(base + '/help', {class: 'cb-action'}, icon('help'), 'Get help') : null);
  if (!active) return pastTrip(t, actions);
  const panel = el('div', {class: 'cb-stack'},
    el('section', {class: 'cb-card cb-book', 'aria-label': 'Trip details'},
      el('div', {class: 'cb-cardtop'}, link('/trips', {class: 'cb-round', 'aria-label': 'All trips'}, icon('back'))),
      booked ? el('div', {class: 'cb-booked'}, icon('check'), el('span', {}, el('strong', {}, 'You’re booked'), el('small', {}, `${money(b.fare.fare_cents)} is held on your ${methodLine(b.payment_method)} until the ride is complete.`))) : null,
      el('h1', {class: 'cb-h2'}, longDay(b.pickup_at)), el('p', {class: 'cb-muted'}, `${clock(b.pickup_at)} pickup · ${OPTIONS[b.option].name} · ${STATUS[b.status]}`),
      banner(), attention, timeline(b), driverCard(b), flightCard(b),
      el('div', {class: 'cb-route'},
        el('div', {}, icon('dot'), el('span', {}, el('strong', {}, placeName(b.pickup_place_id)), el('small', {}, b.pickup_point && b.pickup_point !== placeName(b.pickup_place_id) ? 'Meet at ' + b.pickup_point : placeLine(b.pickup_place_id)))),
        el('div', {}, icon('square'), el('span', {}, el('strong', {}, placeName(b.dropoff_place_id)), el('small', {}, placeLine(b.dropoff_place_id))))),
      el('div', {class: 'cb-facts'}, fact('Rider', person(b.rider_person_id)), fact('Riders', `${b.passengers}${b.bags ? ` · ${plural(b.bags, 'bag')}` : ''}${b.child_seats ? ` · ${plural(b.child_seats, 'child seat')}` : ''}`),
        fact('Payment', `${b.payment_method.label} · ${methodLine(b.payment_method)}`), fact(t.receipt ? 'Total' : 'Upfront price', money(t.receipt ? t.receipt.net_cents : b.fare.fare_cents)), b.notes ? fact('Note', b.notes) : null,
        b.anchor_pickup_at !== b.pickup_at ? fact('Originally booked for', when(b.anchor_pickup_at)) : null,
        p.free_until && Date.parse(p.free_until) > Date.parse(t.asOf) ? fact('Free cancellation until', when(p.free_until)) : null, p.cancel_fee_cents ? fact('Cancelling now costs', money(p.cancel_fee_cents)) : null),
      actions, activityLog(b)),
    sharesCard(t), messagesCard(t));
  return mapLayout(panel, {from: b.pickup_place_id, to: b.dropoff_place_id, car: b.driver && active ? {arrived: b.status === 'driver_arrived'} : null});
}
// A finished, cancelled or expired ride, laid out as the original's trip page: one column with the route map,
// the driver and car, the trip's figures, receipt and help, and the route with its times.
function pastTrip(t, actions) {
  const b = t.booking, p = b.policy;
  const done = b.status === 'completed';
  const at = s => b.history.filter(h => h.to === s).slice(-1)[0]?.at;
  return el('div', {class: 'cb-doc'},
    link('/trips/past', {class: 'cb-backpill'}, icon('back'), 'Back to trips'),
    el('section', {class: 'cb-doc-main', 'aria-label': 'Trip details'},
      el('h1', {class: 'cb-h1'}, 'Your trip'),
      el('p', {class: 'cb-doc-when'}, `${clock(b.pickup_at)}, ${longDay(b.pickup_at)}${b.driver ? ` (driver: ${b.driver.first_name})` : ''}`),
      banner(),
      el('canvas', {class: 'cb-thumb cb-docmap', 'data-map': JSON.stringify({from: b.pickup_place_id, to: b.dropoff_place_id}), role: 'img', 'aria-label': mapLabel({from: b.pickup_place_id, to: b.dropoff_place_id})}),
      done ? null : timeline(b),
      b.driver ? el('div', {class: 'cb-driver'}, avatar(b.driver.first_name, 'lg'),
        el('span', {class: 'cb-driver-main'}, el('strong', {}, `You rode with ${b.driver.first_name}`), el('small', {}, `${cap(b.vehicle.color)} ${b.vehicle.make_model}`), el('span', {class: 'cb-plate'}, b.vehicle.plate)),
        carPic(vehicleKey(b.vehicle), 'md')) : null,
      el('h2', {class: 'cb-h3'}, 'Trip details'),
      el('ul', {class: 'cb-doc-facts'},
        b.trip ? el('li', {}, icon('pin'), miles(b.trip.distance_km)) : null,
        b.trip ? el('li', {}, icon('clock'), `${b.trip.duration_min} min`) : null,
        el('li', {}, icon('card'), `${money(t.receipt ? t.receipt.net_cents : b.fare.fare_cents)} · ${b.payment_method.label} · ${methodLine(b.payment_method)}`),
        el('li', {}, icon('car'), `${OPTIONS[b.option].name} · ${plural(b.passengers, 'rider')}${b.bags ? ` · ${plural(b.bags, 'bag')}` : ''}${b.rider_person_id !== owner() ? ` · for ${person(b.rider_person_id)}` : ''}`),
        done ? null : el('li', {}, el('span', {class: 'cb-pill big ' + b.status}, STATUS[b.status]))),
      el('div', {class: 'cb-doc-acts'}, actions),
      el('h2', {class: 'cb-h3'}, 'Route'),
      el('div', {class: 'cb-route timed'},
        el('div', {}, icon('dot'), el('span', {}, el('strong', {}, placeName(b.pickup_place_id)), el('small', {}, `${placeLine(b.pickup_place_id)} · ${clock(b.started_at || at('on_trip') || b.pickup_at)}`))),
        el('div', {}, icon('square'), el('span', {}, el('strong', {}, placeName(b.dropoff_place_id)), el('small', {}, `${placeLine(b.dropoff_place_id)}${b.completed_at ? ' · ' + clock(b.completed_at) : ''}`)))),
      b.anchor_pickup_at !== b.pickup_at ? el('p', {class: 'cb-muted'}, `Originally booked for ${when(b.anchor_pickup_at)}.`) : null,
      p.cancel_fee_cents ? el('p', {class: 'cb-muted'}, `Cancellation fee ${money(p.cancel_fee_cents)}.`) : null,
      activityLog(b), link('/activity', {class: 'cb-chip'}, 'Messages about your rides')),
    sharesCard(t));
}
function missingTrip(e) {
  return el('section', {class: 'cb-single cb-empty'}, el('h1', {class: 'cb-h1'}, 'Ride not found'), el('p', {}, e.code === 'not_found' || /not.found/i.test(e.message) ? ERRORS.not_found : e.message), link('/trips', {class: 'cb-primary'}, 'See your trips'));
}
const fact = (k, v) => el('div', {class: 'cb-kv'}, el('span', {}, k), el('strong', {}, v));
const afterWrite = (id, notice, page = '') => navigate('/trips/' + id + page, {replace: true, notice});
function sharesCard(t) {
  if (!t.shares.length) return null;
  return el('section', {class: 'cb-card', 'aria-label': 'Shared with'}, el('h2', {class: 'cb-h3'}, 'Shared with'), t.shares.map(s => el('div', {class: 'cb-share'}, avatar(s.person_id, 'sm'),
    el('span', {}, el('strong', {}, person(s.person_id)), el('small', {}, `${s.scope === 'status' ? 'Ride status' : 'Status, car and arrival time'} · ${s.status === 'active' ? 'until ' + when(s.until) : s.status === 'revoked' ? 'stopped ' + when(s.ended_at) : 'ended ' + when(s.ended_at)}`)),
    s.status === 'active' ? el('button', {type: 'button', class: 'cb-linkbtn', onclick: () => act(async () => { await write('curbline.shares.revoke', {share_id: s.share_id}); await afterWrite(t.booking.booking_id, `Stopped sharing with ${person(s.person_id)}.`); })}, 'Stop') : null)));
}
// Notification text is shown as plain text, with internal references replaced by words.
const readable = text => String(text || '')
  .replace(/\b([Yy]our) (pickup|ride|booking) bk-\d+/g, '$1 $2').replace(/\b(?:Booking|Ride) bk-\d+/g, 'Your ride')
  .replace(/\b(booking|ride|pickup) bk-\d+/g, 'your $1').replace(/\bbk-\d+\b/g, 'your ride')
  .replace(/\b(wheelchair_accessible|standard|comfort|xl)\b/g, o => OPTIONS[o].name).replace(/\bpassenger\(s\)/g, 'rider(s)');
function message(n) {
  return [el('div', {class: 'cb-msg-top'}, el('strong', {}, readable(n.title)), el('time', {}, when(n.created_at))),
    el('p', {}, readable(n.body)), el('small', {}, `To ${person(n.recipient_person_id)}${n.recipient_role !== 'booker' ? ` (${n.recipient_role === 'rider' ? 'rider' : 'following the ride'})` : ''} · ${DELIVERY[n.status]}`)];
}
function messagesCard(t) {
  if (!t.notes.length) return null;
  return el('section', {class: 'cb-card', 'aria-label': 'Messages about this ride'}, el('h2', {class: 'cb-h3'}, 'Messages about this ride'), [...t.notes].reverse().map(n => el('article', {class: 'cb-msg'}, message(n))));
}

// ---------- trip pages: change, flight, share, cancel, receipt, help ----------
const forms = {};
function form(key, init) { if (!forms[key]) forms[key] = init(); return forms[key]; }
async function tripSubPage(id, sub) {
  let t;
  try { t = await trip(id); } catch (e) { return missingTrip(e); }
  const b = t.booking, base = '/trips/' + b.booking_id;
  const frame = (title, ...body) => mapLayout(el('section', {class: 'cb-card cb-book', 'aria-label': title},
    el('div', {class: 'cb-cardtop'}, link(base, {class: 'cb-round', 'aria-label': 'Back to the trip'}, icon('back'))),
    el('h1', {class: 'cb-h2'}, title), el('p', {class: 'cb-muted'}, `${placeName(b.pickup_place_id)} to ${placeName(b.dropoff_place_id)} · ${when(b.pickup_at)}`), banner(), ...body),
    {from: b.pickup_place_id, to: b.dropoff_place_id});
  // The receipt and ride help open once a ride is over; other pages close when the ride can no longer change.
  const closed = (text, later = false) => frame(text, el('p', {}, later && ACTIVE.includes(b.status) ? 'Not available yet. It opens once the ride is over.' : 'This isn’t available for this ride any more.'), link(base, {class: 'cb-primary cb-wide'}, 'Back to the trip'));
  const canChange = ['scheduled', 'needs_attention'].includes(b.status);
  if (sub === 'change') {
    if (!canChange) return closed('Change pickup');
    const w = wall(b.pickup_at), c = form('change-' + id, () => ({date: w.date, time: w.time, passengers: b.passengers, bags: b.bags, option: b.option, preview: null}));
    const reset = () => { c.preview = null; render(); };
    const times = [...Array(288)].map((_, i) => `${String(Math.floor(i / 12)).padStart(2, '0')}:${String(i % 12 * 5).padStart(2, '0')}`);
    const days = [...Array(31)].map((_, i) => wall(plusMinutes(t.asOf, i * 1440)).date);
    const pv = c.preview;
    return frame('Change pickup',
      el('label', {class: 'cb-field cb-select'}, icon('cal'), el('select', {'aria-label': 'Pickup date', onchange: e => { c.date = e.target.value; reset(); }}, days.map((dt, i) => el('option', {value: dt, selected: dt === c.date}, i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : shortDay(isoAt(dt, '12:00'))))), icon('chev')),
      el('label', {class: 'cb-field cb-select'}, icon('clock'), el('select', {'aria-label': 'Pickup time', 'data-field': 'change-time', onchange: e => { c.time = e.target.value; reset(); }}, times.map(x => el('option', {value: x, selected: x === c.time}, timeLabel(x)))), icon('chev')),
      el('label', {class: 'cb-field cb-select'}, icon('car'), el('select', {'aria-label': 'Ride', onchange: e => { c.option = e.target.value; reset(); }}, ORDER.map(o => el('option', {value: o, selected: c.option === o}, OPTIONS[o].name))), icon('chev')),
      el('div', {class: 'cb-counts'}, ['passengers', 'bags'].map(k => el('div', {class: 'cb-stepper'}, el('strong', {}, k === 'passengers' ? 'Riders' : 'Bags'),
        el('span', {class: 'cb-stepper-ctl'}, el('button', {type: 'button', 'aria-label': `Fewer ${k === 'passengers' ? 'riders' : 'bags'}`, disabled: c[k] <= (k === 'bags' ? 0 : 1), onclick: () => { c[k]--; reset(); }}, '−'), el('output', {}, String(c[k])),
          el('button', {type: 'button', 'aria-label': `More ${k === 'passengers' ? 'riders' : 'bags'}`, disabled: c[k] >= (k === 'bags' ? 5 : 6), onclick: () => { c[k]++; reset(); }}, '+'))))),
      pv ? el('div', {class: 'cb-preview'}, pv.available
        ? [el('p', {}, el('strong', {}, `New pickup ${when(pv.pickup_at)}`), ` · ${OPTIONS[pv.option].name} · ${money(pv.fare_cents)}`),
          el('p', {class: 'cb-muted'}, pv.fare_difference_cents === 0 ? 'Same price as now.' : `${money(Math.abs(pv.fare_difference_cents))} ${pv.fare_difference_cents > 0 ? 'more' : 'less'} than now. This price is held until ${clock(pv.expires_at)}.`)]
        : [el('p', {}, ERRORS.no_vehicle_for_requirements), (pv.alternatives || []).map(a => el('p', {class: 'cb-muted'}, `${OPTIONS[a.option].name} at ${when(a.pickup_at)} · ${money(a.fare_cents)}`))]) : null,
      el('div', {class: 'cb-row'},
        el('button', {type: 'button', class: pv?.available ? 'cb-secondary' : 'cb-primary', onclick: () => act(async () => {
          const changes = {}, at = isoAt(c.date, c.time);
          if (Date.parse(at) !== Date.parse(b.pickup_at)) changes.pickup_at = at;
          for (const k of ['option', 'passengers', 'bags']) if (c[k] !== b[k]) changes[k] = c[k];
          S.flash = null; c.preview = await call('curbline.bookings.preview_change', {booking_id: b.booking_id, changes}); await render();
        })}, 'Preview change'),
        pv?.available ? el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => {
          await write('curbline.bookings.update', {booking_id: b.booking_id, change_token: pv.change_token}); delete forms['change-' + id]; await afterWrite(b.booking_id, `Pickup changed to ${when(pv.pickup_at)}.`);
        })}, 'Confirm change') : null));
  }
  if (sub === 'flight') {
    if (!canChange || !isAirport(b.pickup_place_id)) return closed('Flight');
    const f = form('flight-' + id, () => ({code: b.flight ? `${b.flight.carrier} ${b.flight.number}` : '', date: b.flight?.local_date || wall(b.pickup_at).date, buffer: b.pickup_buffer_min ?? 20, preview: null}));
    const reset = () => { if (f.preview) { f.preview = null; render(); } };
    // A new wait on the tracked flight moves the pickup now: landing (or expected landing) plus the wait, priced first.
    const landing = b.flight && (b.flight.landed_at || b.flight.estimated_arrival || b.flight.scheduled_arrival);
    const save = () => act(async () => {
      const flight = parseFlight(f.code, f.date), same = b.flight_tracking && b.flight && flight.carrier === b.flight.carrier && flight.number === b.flight.number && flight.local_date === b.flight.local_date;
      S.flash = null;
      if (same && landing && f.buffer !== b.pickup_buffer_min) {
        f.preview = await call('curbline.bookings.preview_change', {booking_id: b.booking_id, changes: {pickup_buffer_min: f.buffer, pickup_at: plusMinutes(landing, f.buffer)}});
        return render();
      }
      await write('curbline.bookings.set_flight', {booking_id: b.booking_id, flight, pickup_buffer_min: f.buffer}); delete forms['flight-' + id]; await afterWrite(b.booking_id, 'Flight saved. The pickup now follows it.');
    });
    const pv = f.preview;
    return frame(b.flight_tracking ? 'Change flight' : 'Add your flight', el('p', {}, 'We’ll move the pickup when your flight’s arrival time changes, at this airport only.'),
      el('label', {class: 'cb-field cb-select'}, icon('plane'), el('input', {type: 'text', class: 'cb-input', 'aria-label': 'Flight number', value: f.code, placeholder: 'Flight number, e.g. AA 2178', oninput: e => { f.code = e.target.value; }, onchange: reset})),
      el('label', {class: 'cb-field cb-select'}, icon('cal'), el('input', {type: 'date', class: 'cb-input', 'aria-label': 'Arrival date', value: f.date, onchange: e => { f.date = e.target.value; reset(); }})),
      el('label', {class: 'cb-field cb-select'}, icon('hourglass'), el('select', {'aria-label': 'Pick me up', onchange: e => { f.buffer = +e.target.value; reset(); }}, WAITS.map(m => el('option', {value: m, selected: f.buffer === m}, m ? `${m} min after landing` : 'At landing'))), icon('chev')),
      pv ? el('div', {class: 'cb-preview'}, pv.available
        ? [el('p', {}, el('strong', {}, `New pickup ${when(pv.pickup_at)}`), ` · ${f.buffer ? f.buffer + ' min after landing' : 'at landing'} · ${money(pv.fare_cents)}`),
          el('p', {class: 'cb-muted'}, pv.fare_difference_cents === 0 ? 'Same price as now.' : `${money(Math.abs(pv.fare_difference_cents))} ${pv.fare_difference_cents > 0 ? 'more' : 'less'} than now. This price is held until ${clock(pv.expires_at)}.`)]
        : [el('p', {}, ERRORS.no_vehicle_for_requirements)]) : null,
      el('div', {class: 'cb-row'},
        pv?.available ? el('button', {type: 'button', class: 'cb-primary', onclick: () => act(async () => {
          await write('curbline.bookings.update', {booking_id: b.booking_id, change_token: pv.change_token}); delete forms['flight-' + id]; await afterWrite(b.booking_id, `Pickup moved to ${when(pv.pickup_at)}.`);
        })}, 'Confirm new pickup') : el('button', {type: 'button', class: 'cb-primary', onclick: save}, 'Save flight'),
        b.flight_tracking ? el('button', {type: 'button', class: 'cb-secondary', onclick: () => act(async () => { await write('curbline.bookings.set_flight', {booking_id: b.booking_id, flight: null}); delete forms['flight-' + id]; await afterWrite(b.booking_id, 'Flight tracking stopped.'); })}, 'Stop tracking') : null));
  }
  if (sub === 'share') {
    if (!ACTIVE.includes(b.status) || b.status === 'on_trip') return closed('Share trip status');
    const sharing = new Set((t.shares || []).filter(x => x.status === 'active').map(x => x.person_id));
    const others = S.people.filter(p => p !== b.rider_person_id && !sharing.has(p)), sh = form('share-' + id, () => ({person: others[0] || S.people.find(p => !sharing.has(p)), scope: 'status', hours: 3}));
    return frame('Share trip status', el('p', {}, 'They’ll get updates when a driver is assigned, arrives and the ride ends. They never see the price or payment.'),
      el('fieldset', {class: 'cb-people'}, el('legend', {class: 'cb-h3'}, 'Share with'), S.people.map(p => el('label', {class: 'cb-personopt'},
        el('input', {type: 'radio', name: 'share-person', value: p, checked: sh.person === p, disabled: sharing.has(p), onchange: () => { sh.person = p; }}), avatar(p, 'sm'), el('span', {}, person(p), sharing.has(p) ? el('small', {class: 'cb-muted'}, ' · Already sharing') : null)))),
      el('fieldset', {class: 'cb-radios'}, el('legend', {class: 'cb-h3'}, 'What they see'),
        [['status', 'Ride status only'], ['status_and_eta', 'Status, car and arrival time']].map(([v, label]) => el('label', {class: 'cb-check'}, el('input', {type: 'radio', name: 'scope', value: v, checked: sh.scope === v, onchange: () => { sh.scope = v; }}), el('span', {}, label)))),
      el('label', {class: 'cb-field cb-select'}, icon('clock'), el('select', {'aria-label': 'Stop sharing', onchange: e => { sh.hours = +e.target.value; }}, [1, 3, 6, 24].map(h => el('option', {value: h, selected: sh.hours === h}, `Stop ${plural(h, 'hour')} after pickup`))), icon('chev')),
      el('button', {type: 'button', class: 'cb-primary cb-wide', onclick: () => act(async () => { await write('curbline.shares.create', {booking_id: b.booking_id, person_id: sh.person, scope: sh.scope, until: plusMinutes(b.pickup_at, sh.hours * 60)}); delete forms['share-' + id]; await afterWrite(b.booking_id, `Sharing with ${person(sh.person)}.`); })}, 'Start sharing'));
  }
  if (sub === 'cancel') {
    if (!b.policy.cancellable) return closed('Cancel ride');
    const pv = await call('curbline.bookings.preview_cancel', {booking_id: b.booking_id}), cf = form('cancel-' + id, () => ({reason: CANCEL_REASONS[0]}));
    return frame('Cancel this ride?', el('p', {class: pv.fee_cents ? 'cb-note warn' : 'cb-note'}, pv.fee_cents ? `A ${money(pv.fee_cents)} fee applies${pv.reason === 'driver_arrived' ? ' because your driver has already arrived' : ' because it’s less than 60 minutes before pickup'}.` : pv.reason === 'needs_attention_free' ? 'Cancelling is free while this ride needs your attention.' : `Cancelling is free${pv.free_until ? ` until ${when(pv.free_until)}` : ''}.`),
      el('fieldset', {class: 'cb-radios'}, el('legend', {class: 'cb-h3'}, 'Why are you cancelling?'), CANCEL_REASONS.map(r => el('label', {class: 'cb-check'}, el('input', {type: 'radio', name: 'reason', value: r, checked: cf.reason === r, onchange: () => { cf.reason = r; }}), el('span', {}, r)))),
      el('div', {class: 'cb-row'}, el('button', {type: 'button', class: 'cb-danger', onclick: () => act(async () => { await write('curbline.bookings.cancel', {booking_id: b.booking_id, reason: cf.reason}); delete forms['cancel-' + id]; await afterWrite(b.booking_id, pv.fee_cents ? `Ride cancelled. A ${money(pv.fee_cents)} fee was charged.` : 'Ride cancelled at no charge.'); })}, pv.fee_cents ? `Cancel and pay ${money(pv.fee_cents)}` : 'Cancel ride'),
        link(base, {class: 'cb-secondary'}, 'Keep ride')));
  }
  if (sub === 'receipt') {
    if (!t.receipt) return closed('Receipt', true);
    return receiptPage(t);
  }
  if (sub === 'help') {
    if (!t.receipt) return closed('Help with this ride', true);
    return helpPage(t, frame);
  }
  return notFound();
}
function receiptPage(t) {
  const r = t.receipt, b = t.booking, p = b.policy, now = Date.parse(t.asOf), base = '/trips/' + b.booking_id;
  const lines = r.entries.filter(e => !(e.type === 'hold' && e.status !== 'captured')).map(e => {
    const label = e.type === 'refund' ? (e.status === 'refunded' ? 'Refund' : 'Refund (on its way)') : LEDGER[e.kind];
    return el('div', {class: 'cb-kv' + (e.type === 'refund' ? ' refund' : '')}, el('span', {}, label), el('strong', {}, (e.type === 'refund' ? '−' : '') + money(e.amount_cents)));
  });
  const extra = [];
  const tipped = r.entries.some(e => e.kind === 'tip');
  if (b.status === 'completed' && !tipped && p.tip_until && now <= Date.parse(p.tip_until) && tools.has('curbline.trips.tip')) {
    const total = b.fare.fare_cents, tip = form('tip-' + b.booking_id, () => ({custom: ''}));
    const give = cents => act(async () => { await write('curbline.trips.tip', {booking_id: b.booking_id, amount_cents: cents}); delete forms['tip-' + b.booking_id]; await afterWrite(b.booking_id, `Thanks! ${money(cents)} goes to ${b.driver?.first_name || 'your driver'}.`, '/receipt'); });
    extra.push(el('section', {class: 'cb-card', 'aria-label': 'Add a tip'}, el('div', {class: 'cb-tiphead'}, b.driver ? avatar(b.driver.first_name, 'md') : null, el('span', {}, el('h2', {class: 'cb-h3'}, `Add a tip for ${b.driver?.first_name || 'your driver'}`), el('small', {class: 'cb-muted'}, `You can tip until ${when(p.tip_until)}. 100% goes to your driver.`))),
      el('div', {class: 'cb-tips'}, [15, 18, 20, 25].map(pct => el('button', {type: 'button', class: 'cb-tip', onclick: () => give(Math.round(total * pct / 100))}, el('strong', {}, pct + '%'), el('small', {}, money(Math.round(total * pct / 100)))))),
      el('div', {class: 'cb-inline'}, el('input', {type: 'number', class: 'cb-input boxed', min: 0.01, max: 100, step: 0.01, placeholder: 'Other amount ($)', 'aria-label': 'Other tip amount in dollars', value: tip.custom, oninput: e => { tip.custom = e.target.value; }}),
        el('button', {type: 'button', class: 'cb-secondary', onclick: () => give(Math.round(parseFloat(tip.custom) * 100) || 0)}, 'Add tip'))));
  }
  if (b.status === 'completed' && p.expense_until && now <= Date.parse(p.expense_until)) {
    const ex = form('expense-' + b.booking_id, () => ({profile: b.expense.profile, memo: b.expense.memo || ''}));
    extra.push(el('section', {class: 'cb-card', 'aria-label': 'Expense details'}, el('h2', {class: 'cb-h3'}, 'Expense details'),
      el('div', {class: 'cb-seg', role: 'tablist'}, ['personal', 'business'].map(v => el('button', {type: 'button', role: 'tab', 'aria-selected': ex.profile === v ? 'true' : 'false', onclick: () => { ex.profile = v; render(); }}, v === 'business' ? 'Work' : 'Personal'))),
      el('label', {class: 'cb-field cb-select'}, icon('edit'), el('input', {type: 'text', class: 'cb-input', maxlength: 200, 'aria-label': 'Expense memo', value: ex.memo, placeholder: 'Expense memo, e.g. Client visit', oninput: e => { ex.memo = e.target.value; }})),
      el('button', {type: 'button', class: 'cb-secondary', onclick: () => act(async () => { await write('curbline.trips.set_expense', {booking_id: b.booking_id, profile: ex.profile, ...(ex.memo.trim() ? {memo: ex.memo.trim()} : {})}); delete forms['expense-' + b.booking_id]; await afterWrite(b.booking_id, 'Expense details saved.', '/receipt'); })}, 'Save expense details')));
  }
  const panel = el('div', {class: 'cb-stack'},
    el('section', {class: 'cb-card cb-book cb-receipt', 'aria-label': 'Receipt'},
      el('div', {class: 'cb-cardtop'}, link(base, {class: 'cb-round', 'aria-label': 'Back to the trip'}, icon('back'))),
      el('p', {class: 'cb-muted'}, longDay(b.pickup_at)), el('h1', {class: 'cb-h2'}, `Thanks for riding, ${person(b.rider_person_id)}`),
      el('div', {class: 'cb-total'}, el('span', {}, 'Total'), el('strong', {}, money(r.net_cents))), banner(),
      b.trip ? el('p', {class: 'cb-muted'}, `${miles(b.trip.distance_km)} · ${b.trip.duration_min} min · ${clock(b.started_at)}–${clock(b.completed_at)}`) : null,
      lines.length ? lines : el('p', {class: 'cb-muted'}, 'Nothing was charged for this ride.'),
      r.refund_pending_cents ? el('p', {class: 'cb-note'}, `${money(r.refund_pending_cents)} is on its way back to your card.`) : null,
      el('h2', {class: 'cb-h3'}, 'Payments'),
      el('div', {class: 'cb-kv'}, el('span', {}, `${r.payment_method.label} · ${methodLine(r.payment_method)}`), el('strong', {}, money(r.net_cents))),
      el('p', {class: 'cb-muted'}, `${r.expense.profile === 'business' ? 'Work' : 'Personal'} profile${r.expense.memo ? ' · ' + r.expense.memo : ''}`),
      b.status === 'completed' ? el('details', {class: 'cb-history'}, el('summary', {}, 'How the fare was calculated'), breakdown(b.fare.breakdown, b.fare.distance_km, b.fare.minutes)) : null,
      b.driver ? el('div', {class: 'cb-driver small'}, avatar(b.driver.first_name, 'md'), el('span', {class: 'cb-driver-main'}, el('strong', {}, `You rode with ${b.driver.first_name}`), el('small', {}, `${cap(b.vehicle.color)} ${b.vehicle.make_model} · ${b.vehicle.plate}`))) : null,
      link(base + '/help', {class: 'cb-action'}, icon('help'), 'Get help with this ride')),
    extra);
  return mapLayout(panel, {from: b.pickup_place_id, to: b.dropoff_place_id});
}
function helpPage(t, frame) {
  const b = t.booking, help = form('help-' + b.booking_id, () => ({reason: b.status === 'completed' ? 'fare_review' : 'driver_no_show', note: ''}));
  const send = el('button', {type: 'button', class: 'cb-primary cb-wide', disabled: !help.note.trim(), onclick: () => act(async () => {
    await write('curbline.support.open', {booking_id: b.booking_id, reason: help.reason, note: help.note.trim()}); delete forms['help-' + b.booking_id]; await afterWrite(b.booking_id, 'Request sent. We’ll reply by email.', '/help');
  })}, 'Send request');
  const open = t.cases.some(c => c.status === 'submitted');
  return frame('Help with this ride',
    t.cases.map(c => el('div', {class: 'cb-case'}, el('strong', {}, SUPPORT[c.reason]), el('small', {}, `${CASE[c.status]} · sent ${when(c.created_at)}`),
      c.note ? el('p', {}, `“${c.note}”`) : null, c.resolution_note ? el('p', {}, c.resolution_note) : null, c.adjustment_cents ? el('p', {class: 'cb-muted'}, `Refund ${money(-c.adjustment_cents)}`) : null)),
    open ? el('p', {class: 'cb-note'}, 'We’re looking into your request.') : [
      el('fieldset', {class: 'cb-radios'}, el('legend', {class: 'cb-h3'}, 'What went wrong?'), Object.entries(SUPPORT).map(([v, label]) => el('label', {class: 'cb-check'},
        el('input', {type: 'radio', name: 'help-reason', value: v, checked: help.reason === v, onchange: () => { help.reason = v; }}), el('span', {}, label)))),
      el('label', {class: 'cb-field cb-area'}, el('textarea', {rows: 4, maxlength: 1000, 'aria-label': 'Tell us more', placeholder: 'Tell us what happened', oninput: e => { help.note = e.target.value; send.disabled = !help.note.trim(); }}, help.note)),
      send]);
}

// ---------- activity ----------
function activityPage() {
  const list = [...S.notifications].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return el('section', {class: 'cb-single', 'aria-label': 'Activity'}, el('h1', {class: 'cb-h1'}, 'Activity'), banner(),
    el('p', {class: 'cb-muted'}, 'Messages sent about your rides.'),
    list.length ? list.map(n => link('/trips/' + n.booking_id, {class: 'cb-msg row'}, message(n)))
      : el('div', {class: 'cb-empty'}, el('strong', {}, 'No messages yet'), el('p', {}, 'Booking confirmations, driver updates and receipts appear here.'), link('/', {class: 'cb-primary'}, 'Get a ride')));
}

// ---------- start ----------
document.title = 'Curbline';
document.body.dataset.app = 'curbline';
(async () => {
  setBusy(true);
  root.replaceChildren(el('p', {class: 'cb-connecting'}, 'Connecting…'));
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await load();
    await render();
  } catch (e) { root.replaceChildren(el('section', {class: 'cb-single cb-empty'}, el('h1', {class: 'cb-h1'}, 'Can’t connect'), el('p', {}, e.message))); }
  setBusy(false);
})();
