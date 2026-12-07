// PaleAir web. Every value on these pages comes from PaleAir's Agent tools
// through the Host's MCP bridge (/api/call); nothing business-related is kept
// in the browser. Writes, when a page makes them, carry request_id and
// expected_version like any other MCP client.

import {
  parts, fmtTime, fmtDateShort, fmtDateLong, fmtDuration, money, dayOf, addDays, fmtWhen, dayDiff, fmtDateYear,
  tripDates, bagFee, tripLookup, travelersParam, safeDecode,
} from '/format.mjs';

// ---------- DOM helpers ----------
const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
};
// replaceChildren with the same handling of empty children as el().
const fill = (node, ...children) => node.replaceChildren(...children.flat().filter((c) => c != null && c !== false));

// ---------- Host session and MCP bridge ----------
let csrf = '';
async function hostRequest(url, method = 'GET', value) {
  const r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': csrf } : {}, ...(method === 'POST' ? { body: JSON.stringify(value) } : {}) });
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function openSession() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  if (token) {
    history.replaceState(null, '', location.pathname + location.search);
    ({ csrf } = await hostRequest('/session', 'POST', { token }));
  } else ({ csrf } = await hostRequest('/session'));
}
class ToolError extends Error { constructor(r) { super(r.message || r.error?.message || r.code || r.status || 'The request failed.'); this.code = r.code || r.status; this.result = r; } }
let lastVersion = null;
async function call(name, args = {}) {
  const r = await hostRequest('/api/call', 'POST', { name: 'paleair.' + name, arguments: args });
  if (r.version) lastVersion = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw new ToolError(r);
  return r;
}
// Writes carry the version of the latest read and a new request id. If an agent
// or an event changed PaleAir in between, the write is refused as stale_version
// and is sent once more at the current version; business checks still apply
// (a confirm whose preview no longer matches is refused as preview_stale).
// If the connection drops before the answer arrives, PaleAir may already have
// committed the write. Trying again then resends the identical request (same
// request_id, version and arguments), so PaleAir replays its first answer and
// nothing is done twice.
const requestId = () => 'gui-' + crypto.randomUUID();
const unanswered = new Map();
async function write(name, args) {
  const key = name + ' ' + JSON.stringify(args);
  let sent = unanswered.get(key) || { ...args, expected_version: lastVersion, request_id: requestId() };
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await call(name, sent);
      unanswered.delete(key);
      return r;
    } catch (e) {
      if (!(e instanceof ToolError)) {
        unanswered.set(key, sent);
        throw new Error('The connection was interrupted before PaleAir answered. Try again: the same request is sent, so nothing is done twice.');
      }
      unanswered.delete(key);
      if (e.code !== 'stale_version' || attempt > 0) throw e;
      sent = { ...args, expected_version: e.result.current_version || lastVersion, request_id: requestId() };
    }
  }
}

// ---------- Shared reference data (re-read on every page load) ----------
const ref = { airports: [], byCode: new Map(), travelers: [], labels: [], window: null };
async function loadReference() {
  const [ap, tv] = await Promise.all([call('airports.list'), call('travelers.list')]);
  ref.airports = ap.airports;
  ref.byCode = new Map(ap.airports.map((a) => [a.code, a]));
  ref.travelers = tv.travelers;
  ref.labels = tv.payment_labels || [];
  // The schedule window comes with every search; an empty search on a date
  // outside it returns the window without listing anything.
  const probe = await call('flights.search', { origin: ap.airports[0].code, destination: ap.airports[1].code, depart_date: '2000-01-01' });
  ref.window = probe.schedule_window;
}
const airportLabel = (code) => { const a = ref.byCode.get(code); return a ? a.city + ' ' + a.code : code; };

// ---------- Router ----------
const routes = [];
const route = (pattern, render) => routes.push({ pattern, render });
function go(path, replace = false) {
  if (replace) history.replaceState(null, '', path); else history.pushState(null, '', path);
  render().catch(showFatal);
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
window.addEventListener('popstate', () => render().catch(showFatal));

let stopLive = null;
// Pages re-read PaleAir when the tab regains focus and every few seconds, so a
// change made through MCP or by an event shows up without a reload.
function live(refresh, everyMs = 8000) {
  let busy = false;
  const tick = async () => {
    if (busy || document.hidden || document.querySelector('dialog[open]')) return;
    busy = true;
    try { await refresh(); } catch (e) { setStatus(e.message, true); } finally { busy = false; }
  };
  const timer = setInterval(tick, everyMs);
  window.addEventListener('focus', tick);
  stopLive = () => { clearInterval(timer); window.removeEventListener('focus', tick); };
}

const app = () => document.querySelector('#app');
let statusLine;
function setStatus(text, error = false) { if (statusLine) { statusLine.textContent = text; statusLine.classList.toggle('page-error', error); } }
function showFatal(error) {
  app().replaceChildren(header(''), el('main', { class: 'page' }, el('h1', {}, 'Something went wrong'), el('p', { class: 'page-error', role: 'alert' }, error.message)));
  if (!rendering) app().setAttribute('aria-busy', 'false');
}

function header(current) {
  const owner = ref.travelers[0];
  const link = (href, label, id) => el('a', { href, 'data-link': true, 'aria-current': current === id ? 'page' : false }, label);
  return el('header', { class: 'site-header' }, el('div', { class: 'bar' },
    el('a', { class: 'brand', href: '/', 'data-link': true }, el('img', { src: '/logo.svg', alt: '' }), 'PaleAir'),
    el('nav', { class: 'main-nav', 'aria-label': 'Main' },
      link('/', 'Book', 'book'), link('/trips', 'My trips', 'trips'), link('/status', 'Flight status', 'status'), link('/account', 'Account', 'account')),
    owner ? el('div', { class: 'account-chip' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }, owner.first_name[0] + owner.last_name[0]), owner.first_name + ' ' + owner.last_name) : null));
}
function footer() {
  return el('footer', { class: 'site-footer' }, el('div', {}, 'PaleAir is a simulated airline for agent evaluation. Flights, fares and people are invented.'));
}
function frame(current, ...main) {
  statusLine = el('p', { class: 'status-line sr-only', role: 'status', 'aria-live': 'polite' });
  app().replaceChildren(header(current), el('main', {}, ...main), statusLine, footer());
}

async function renderOnce() {
  if (stopLive) { stopLive(); stopLive = null; }
  const path = location.pathname;
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) return r.render(...m.slice(1));
  }
  frame('', el('div', { class: 'page' }, el('h1', {}, 'Page not found'), el('p', {}, el('a', { href: '/', 'data-link': true }, 'Go to flight search'))));
}
// One page renders at a time. A navigation during a render (a quick click, back
// or forward) renders again for the latest address once the current render is
// done, so a slow earlier page never replaces a later one. #app is aria-busy
// until the page has drawn its first data.
let rendering = null, renderAgain = false;
function render() {
  app().setAttribute('aria-busy', 'true');
  if (rendering) { renderAgain = true; return rendering; }
  rendering = (async () => {
    try {
      do {
        renderAgain = false;
        try { await renderOnce(); } catch (e) { if (!renderAgain) showFatal(e); }
      } while (renderAgain);
    } finally { rendering = null; app().setAttribute('aria-busy', 'false'); }
  })();
  return rendering;
}

// A page address with values the page cannot use, for example one edited by hand.
function badLink(current, message) {
  frame(current, el('div', { class: 'page' }, el('h1', {}, 'This link does not work'), el('p', { class: 'page-error', role: 'alert' }, message),
    el('p', {}, el('a', { href: '/', 'data-link': true }, 'Start a new search'))));
}
// Search fields shared by the results and review pages, or an error message.
function searchParams(q) {
  const travelers = travelersParam(q.get('travelers'));
  const search = { from: q.get('from'), to: q.get('to'), depart: q.get('depart'), ret: q.get('return') || '', travelers };
  if (!search.from || !search.to || !search.depart) return { error: 'The link is missing where or when to fly.' };
  if (travelers == null) return { error: 'The number of travelers must be a whole number from 1 to 6.' };
  return { search };
}

// ---------- Home: booking card ----------
function airportSelect(id, value) {
  const s = el('select', { id, name: id, required: true },
    ...ref.airports.map((a) => el('option', { value: a.code, selected: a.code === value }, a.city + ' (' + a.code + ')')));
  return s;
}
function bookForm(initial, { compact = false } = {}) {
  const w = ref.window;
  const today = w.first_date;
  const v = { from: 'HBC', to: 'PNR', depart: addDays(today, 7 <= dayDiff(today, w.last_date) ? 7 : 0), ret: '', travelers: 1, ...initial };
  if (!initial.ret && !initial.oneway) v.ret = addDays(v.depart, Math.min(3, dayDiff(v.depart, w.last_date)));
  const roundtrip = !initial.oneway && Boolean(v.ret);
  const from = airportSelect('from', v.from), to = airportSelect('to', v.to);
  const depart = el('input', { type: 'date', id: 'depart', name: 'depart', value: v.depart, min: w.first_date, max: w.last_date, required: true });
  const ret = el('input', { type: 'date', id: 'return', name: 'return', value: roundtrip ? v.ret : '', min: v.depart, max: w.last_date, disabled: !roundtrip });
  const travelers = el('select', { id: 'travelers', name: 'travelers' }, ...[1, 2, 3, 4, 5, 6].map((n) => el('option', { value: n, selected: n === Number(v.travelers) }, n + (n === 1 ? ' Adult' : ' Adults'))));
  const error = el('p', { class: 'form-error', role: 'alert' });
  const rt = el('input', { type: 'radio', name: 'trip', value: 'roundtrip', checked: roundtrip });
  const ow = el('input', { type: 'radio', name: 'trip', value: 'oneway', checked: !roundtrip });
  const sync = () => { ret.disabled = ow.checked; if (ow.checked) ret.value = ''; else if (!ret.value) ret.value = addDays(depart.value, Math.min(3, dayDiff(depart.value, w.last_date))); ret.min = depart.value; };
  rt.addEventListener('change', sync); ow.addEventListener('change', sync); depart.addEventListener('change', sync);
  const swap = el('button', { type: 'button', class: 'swap', 'aria-label': 'Swap origin and destination', onclick: () => { const x = from.value; from.value = to.value; to.value = x; } }, '⇄');
  const field = (label, input) => el('div', { class: 'field' }, el('label', { for: input.id }, label), input);
  const submit = (e) => {
    e.preventDefault();
    error.textContent = '';
    if (from.value === to.value) { error.textContent = 'Choose different airports for From and To.'; return; }
    if (!ow.checked && ret.value && ret.value < depart.value) { error.textContent = 'The return date is before the departure date.'; return; }
    const q = new URLSearchParams({ from: from.value, to: to.value, depart: depart.value, travelers: travelers.value });
    if (!ow.checked && ret.value) q.set('return', ret.value);
    go('/flights?' + q);
  };
  if (compact) {
    return el('form', { onsubmit: submit, 'aria-label': 'Change search' },
      el('div', {}, field('From', from), el('div', { class: 'hint' }, ref.byCode.get(v.from)?.name)),
      swap,
      el('div', {}, field('To', to), el('div', { class: 'hint' }, ref.byCode.get(v.to)?.name)),
      el('div', {}, field('Depart', depart), el('div', { class: 'hint' }, el('label', {}, rt, ' Roundtrip'), ' ', el('label', {}, ow, ' One-way'))),
      el('div', {}, field('Return', ret), el('div', { class: 'hint' })),
      el('div', {}, field('Travelers', travelers), el('div', { class: 'hint' })),
      el('div', {}, el('button', { class: 'btn', type: 'submit' }, 'Update'), el('div', { class: 'hint' })),
      error);
  }
  return el('form', { onsubmit: submit, 'aria-label': 'Book a flight' },
    el('div', { class: 'trip-type', role: 'radiogroup', 'aria-label': 'Trip type' }, el('label', {}, rt, 'Roundtrip'), el('label', {}, ow, 'One-way')),
    el('div', { class: 'grid2' }, field('From', from), swap, field('To', to)),
    el('div', { class: 'grid2b' }, field('Depart', depart), field('Return', ret)),
    el('div', { class: 'grid2b' }, field('Travelers', travelers), el('div')),
    error,
    el('div', { class: 'card-actions' },
      el('button', { class: 'btn', type: 'submit' }, 'Find flights'),
      el('a', { class: 'btn secondary', href: '/account#credits', 'data-link': true }, 'Find your travel credits')),
    el('p', { class: 'form-note' }, 'Flights are on sale from ' + fmtDateShort(w.first_date) + ' to ' + fmtDateShort(w.last_date) + '. Prices include taxes and fees.'));
}

function statusForm() {
  const number = el('input', { id: 'flight-number', name: 'flight', placeholder: 'PA218', required: true, pattern: '[A-Za-z0-9]{2}[0-9]{1,4}', autocomplete: 'off' });
  const date = el('input', { type: 'date', id: 'status-date', name: 'date', value: ref.window.first_date, min: ref.window.first_date, max: ref.window.last_date, required: true });
  return el('form', { onsubmit: (e) => { e.preventDefault(); go('/status?' + new URLSearchParams({ flight: number.value.toUpperCase(), date: date.value })); } },
    el('div', { class: 'grid2b' }, el('div', { class: 'field' }, el('label', { for: 'flight-number' }, 'Flight number'), number), el('div', { class: 'field' }, el('label', { for: 'status-date' }, 'Date'), date)),
    el('div', { class: 'card-actions' }, el('button', { class: 'btn', type: 'submit' }, 'Check status')));
}
function tripsShortcut(label, note) {
  return el('div', {}, el('p', {}, note), el('div', { class: 'card-actions' }, el('a', { class: 'btn', href: '/trips', 'data-link': true }, label)));
}

route(/^\/$/, async () => {
  await loadReference();
  const body = el('div', { class: 'card-body' });
  const tabs = [
    ['Book', () => bookForm({})],
    ['Flight status', statusForm],
    ['Check-in', () => tripsShortcut('Go to my trips', 'Check-in opens 24 hours before departure. Choose the trip to check in from My trips.')],
    ['My trips', () => tripsShortcut('View my trips', 'See upcoming and past trips, change or cancel a flight, and get receipts.')],
  ];
  const tabButtons = tabs.map(([label, make], i) => el('button', { type: 'button', role: 'tab', 'aria-selected': i === 0 ? 'true' : 'false', onclick: (e) => {
    for (const b of tabButtons) b.setAttribute('aria-selected', String(b === e.currentTarget));
    body.replaceChildren(make());
  } }, label));
  body.append(tabs[0][1]());
  frame('book', el('section', { class: 'hero' }, el('div', { class: 'inner' },
    el('div', { class: 'booking-card' }, el('div', { class: 'card-tabs', role: 'tablist' }, tabButtons), body),
    el('div', { class: 'hero-copy' }, el('h1', {}, 'Where to next?'), el('p', {}, 'Fly PaleAir and our partner Lumora Airways to 12 cities across the United States, Portugal and beyond.')))));
});

// ---------- Search results ----------
const TIME_BANDS = { any: null, morning: [0, 12], afternoon: [12, 18], evening: [18, 24] };
function optionStops(o) { return o.stops === 0 ? 'Nonstop' : o.stops === 1 ? '1 stop' : o.stops + ' stops'; }

function flightCard(o, open, toggle) {
  const first = o.flights[0], last = o.flights[o.flights.length - 1];
  const plusDays = dayDiff(dayOf(o.departs_at), dayOf(o.arrives_at));
  const numbers = o.flights.map((f) => f.flight_number + (f.operating_carrier.code !== f.marketing_carrier.code ? ' (operated by ' + f.operating_carrier.name + ')' : '')).join(' · ');
  const details = open ? el('div', { class: 'details', 'data-details': o.option_id }, 'Loading flight details…') : null;
  return el('div', { class: 'flight-card' },
    el('div', { class: 'stops' }, optionStops(o) + (o.connections.length ? ' · ' + o.connections.map((c) => fmtDuration(c.minutes) + ' in ' + c.airport.code).join(', ') : '')),
    el('div', { class: 'times' }, el('span', {}, fmtTime(o.departs_at)), el('span', {}, fmtTime(o.arrives_at), plusDays > 0 ? el('sup', {}, ' +' + plusDays) : null)),
    el('div', { class: 'route' }, el('span', {}, first.origin.code), el('div', { class: 'line' }, el('span', {}, fmtDuration(o.duration_minutes))), el('span', {}, last.destination.code)),
    el('div', { class: 'flight-meta' }, numbers),
    el('button', { type: 'button', class: 'details-toggle', 'aria-expanded': String(open), onclick: toggle }, (open ? '▴ ' : '▾ ') + 'Details'),
    details);
}
async function fillDetails(box, o, travelers, roundTrip) {
  const rows = [];
  for (const f of o.flights) {
    const r = await call('fares.get', { listing_id: f.listing_id, travelers, trip_type: roundTrip ? 'round_trip' : 'one_way' });
    const fl = r.flight;
    rows.push(el('tr', {}, el('td', {}, fl.flight_number), el('td', {}, fl.origin.city + ' (' + fl.origin.code + ') ' + fmtTime(fl.departs_at) + ' → ' + fl.destination.city + ' (' + fl.destination.code + ') ' + fmtTime(fl.arrives_at))));
    rows.push(el('tr', {}, el('td', {}, 'Operated by'), el('td', {}, fl.operating_carrier.name + ' (' + fl.operating_carrier.country + ')' + (r.other_listings?.length ? ' · also sold as ' + r.other_listings.map((x) => x.split('-')[0]).join(', ') : ''))));
    rows.push(el('tr', {}, el('td', {}, 'Aircraft'), el('td', {}, fl.aircraft || '—')));
    rows.push(el('tr', {}, el('td', {}, 'Flight time'), el('td', {}, fmtDuration(fl.duration_minutes))));
  }
  box.replaceChildren(el('table', {}, el('tbody', {}, rows)));
}
function fareCell(o, fare, { chosenBrand, lockedBrand, onPick }) {
  const locked = lockedBrand && fare.fare_brand !== lockedBrand;
  const usable = fare.offered && fare.available && !locked;
  const label = !fare.offered ? (fare.not_offered_reason || 'Not offered') : !fare.available ? 'Sold out' : locked ? 'Your trip uses one fare for every flight' : null;
  return el('button', { type: 'button', class: 'fare-cell', disabled: !usable, 'aria-pressed': chosenBrand === fare.fare_brand ? 'true' : 'false',
    'aria-label': fare.name + ' fare ' + (usable ? money(fare.price_per_traveler_cents) : label) + ', ' + optionStops(o) + ' departing ' + fmtTime(o.departs_at),
    onclick: usable ? () => onPick(fare) : null },
  usable ? [el('span', {}, 'From'), el('span', { class: 'price' }, money(fare.price_per_traveler_cents)), fare.seats_left <= 5 ? el('span', { class: 'left' }, fare.seats_left + (fare.seats_left === 1 ? ' seat' : ' seats') + ' left at this price') : null, el('span', {}, fare.name)]
    : [el('span', {}, label)]);
}

route(/^\/flights$/, async () => {
  await loadReference();
  const q = new URLSearchParams(location.search);
  const { search, error: linkError } = searchParams(q);
  if (linkError) return badLink('book', linkError);
  const out = q.get('out'), brand = q.get('brand');
  const roundTrip = Boolean(search.ret);
  const leg = roundTrip && out ? 'return' : 'outbound';
  const filters = { stops: q.get('stops') || 'any', carrier: q.get('carrier') || 'any', time: q.get('time') || 'any', sort: q.get('sort') || 'departure' };
  const opened = new Set();
  const strip = el('div', { class: 'search-strip' }, bookForm({ from: search.from, to: search.to, depart: search.depart, ret: search.ret, oneway: !roundTrip, travelers: search.travelers }, { compact: true }));
  const body = el('div', { class: 'results' });
  frame('book', strip, body);
  let lastJson = '';
  let brands = [];
  try { brands = (await call('policies.get')).fare_brands; } catch (e) { /* the compare table is optional */ }

  const setQuery = (changes) => { for (const [k, v] of Object.entries(changes)) { if (v == null || v === 'any' || (k === 'sort' && v === 'departure')) q.delete(k); else q.set(k, v); } go('/flights?' + q, true); };
  const chip = (label, key, choices) => el('label', { class: 'chip' }, label, el('select', { 'aria-label': label, onchange: (e) => setQuery({ [key]: e.target.value }) },
    ...choices.map(([v, t]) => el('option', { value: v, selected: filters[key] === v }, t))));

  function compareDialog() {
    const d = el('dialog', { 'aria-label': 'Compare fare types' },
      el('header', {}, el('h2', {}, 'Compare fare types'), el('button', { type: 'button', class: 'close-x', 'aria-label': 'Close', onclick: () => d.close() }, '×')),
      el('div', { class: 'dialog-body' }, el('table', { class: 'compare' },
        el('thead', {}, el('tr', {}, el('th', {}, ''), ...brands.map((b) => el('th', {}, b.name)))),
        el('tbody', {}, ...[['Changes', 'changes'], ['Close-in changes', 'late_change'], ['Cancellation', 'cancellation'], ['Seat selection', 'seat_selection'], ['Bags', 'bags'], ['Round trip only', 'round_trip_only']]
          .map(([label, key]) => el('tr', {}, el('th', { scope: 'row' }, label), ...brands.map((b) => el('td', {}, b[key] || '—'))))))));
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
  }

  async function draw(force) {
    const args = { origin: search.from, destination: search.to, depart_date: search.depart, travelers: search.travelers };
    if (roundTrip) args.return_date = search.ret;
    let r;
    try { r = await call('flights.search', args); } catch (e) {
      body.replaceChildren(el('p', { class: 'page-error', role: 'alert' }, e.message));
      return;
    }
    const json = JSON.stringify(r[leg === 'return' ? 'return' : 'outbound']) + JSON.stringify(r.outbound?.options.find((o) => o.option_id === out));
    if (!force && json === lastJson) return;
    lastJson = json;
    const slice = leg === 'return' ? r.return : r.outbound;
    const chosenOut = out ? r.outbound.options.find((o) => o.option_id === out) : null;
    const brandList = (slice.options[0]?.fares || []).map((f) => ({ id: f.fare_brand, name: f.name }));
    const carriers = [...new Map(slice.options.flatMap((o) => o.flights.map((f) => [f.marketing_carrier.code, f.marketing_carrier.name]))).entries()];
    let shown = slice.options.filter((o) => {
      if (filters.stops === 'nonstop' && o.stops !== 0) return false;
      if (filters.stops === 'one' && o.stops > 1) return false;
      if (filters.carrier !== 'any' && !o.flights.every((f) => f.marketing_carrier.code === filters.carrier)) return false;
      const band = TIME_BANDS[filters.time];
      if (band) { const h = parts(o.departs_at).h; if (h < band[0] || h >= band[1]) return false; }
      return true;
    });
    const cheapest = (o) => Math.min(...o.fares.filter((f) => f.offered && f.available).map((f) => f.price_per_traveler_cents), Infinity);
    const sorters = { departure: (a, b) => a.departs_at.localeCompare(b.departs_at), price: (a, b) => cheapest(a) - cheapest(b), duration: (a, b) => a.duration_minutes - b.duration_minutes, arrival: (a, b) => Date.parse(a.arrives_at) - Date.parse(b.arrives_at) };
    shown = shown.slice().sort(sorters[filters.sort] || sorters.departure);

    const onPick = (o) => (fare) => {
      if (roundTrip && leg === 'outbound') { setQueryPush({ out: o.option_id, brand: fare.fare_brand }); return; }
      const sel = new URLSearchParams({ from: search.from, to: search.to, depart: search.depart, travelers: String(search.travelers), brand: fare.fare_brand });
      if (roundTrip) { sel.set('return', search.ret); sel.set('out', out); sel.set('back', o.option_id); } else sel.set('out', o.option_id);
      go('/book/review?' + sel);
    };
    const setQueryPush = (changes) => { for (const [k, v] of Object.entries(changes)) q.set(k, v); go('/flights?' + q); };

    const grid = el('div', { class: 'fare-grid', role: 'list' });
    grid.style.setProperty('--brands', String(brandList.length || 3));
    grid.append(el('div', {}), ...brandList.map((b) => {
      const info = brands.find((x) => x.brand_id === b.id);
      return el('div', { class: 'fare-head' }, el('strong', {}, 'PaleAir ' + b.name), el('small', {}, info ? info.bags.split('.')[0] : ''));
    }));
    for (const o of shown) {
      const isOpen = opened.has(o.option_id);
      const card = flightCard(o, isOpen, () => { if (opened.has(o.option_id)) opened.delete(o.option_id); else opened.add(o.option_id); draw(true).catch((e) => setStatus(e.message, true)); });
      grid.append(card, ...o.fares.map((f) => fareCell(o, f, { chosenBrand: null, lockedBrand: leg === 'return' ? brand : null, onPick: onPick(o) })));
      if (isOpen) fillDetails(card.querySelector('[data-details]'), o, search.travelers, roundTrip).catch((e) => { card.querySelector('[data-details]').textContent = e.message; });
    }
    const date = leg === 'return' ? search.ret : search.depart;
    body.replaceChildren(...[
      el('div', { class: 'chips' },
        chip('Sort', 'sort', [['departure', 'Departure time'], ['arrival', 'Arrival time'], ['price', 'Lowest price'], ['duration', 'Shortest travel time']]),
        chip('Stops', 'stops', [['any', 'Any'], ['nonstop', 'Nonstop only'], ['one', '1 stop or fewer']]),
        chip('Airline', 'carrier', [['any', 'Any'], ...carriers.map(([c, n]) => [c, n])]),
        chip('Departure', 'time', [['any', 'Any time'], ['morning', 'Before noon'], ['afternoon', 'Noon to 6 PM'], ['evening', 'After 6 PM']]),
        el('button', { type: 'button', class: 'chip-reset', onclick: () => setQuery({ sort: null, stops: null, carrier: null, time: null }) }, 'Reset all')),
      chosenOut ? el('div', { class: 'selected-out' },
        el('div', {}, el('strong', {}, 'Departing flight: '), fmtDateShort(dayOf(chosenOut.departs_at)) + ', ' + fmtTime(chosenOut.departs_at) + ' ' + chosenOut.flights[0].origin.code + ' → ' + fmtTime(chosenOut.arrives_at) + ' ' + chosenOut.flights[chosenOut.flights.length - 1].destination.code + ' · ' + (brands.find((b) => b.brand_id === brand)?.name || brand)),
        el('button', { type: 'button', class: 'btn secondary', onclick: () => { q.delete('out'); q.delete('brand'); go('/flights?' + q); } }, 'Change')) : null,
      el('div', { class: 'leg-head' },
        el('h1', {}, (leg === 'return' ? 'Return on: ' : 'Depart on: ') + fmtDateLong(date)),
        el('span', { class: 'leg-progress' }, roundTrip ? (leg === 'return' ? 'Step 2 of 2: choose your return flight' : 'Step 1 of 2: choose your departing flight') : 'One-way')),
      el('p', { class: 'info-note' }, airportLabel(slice.origin) + ' to ' + airportLabel(slice.destination) + '. ' + 'Prices are per traveler for this flight and include taxes and fees' + (roundTrip ? '; the review page shows the round-trip total.' : '.') + ' ' + shown.length + ' of ' + slice.options.length + ' itineraries shown.'),
      el('div', { class: 'tool-links' }, el('button', { type: 'button', onclick: compareDialog, disabled: !brands.length }, 'Compare fare types')),
      el('div', { class: 'info-note' }),
      shown.length ? grid : el('div', { class: 'empty' }, slice.options.length ? 'No flights match these filters. ' : 'No flights are on sale for this date. ', slice.options.length ? el('button', { type: 'button', class: 'chip-reset', onclick: () => setQuery({ sort: null, stops: null, carrier: null, time: null }) }, 'Reset all') : null)].filter(Boolean));
    setStatus('Updated');
  }
  await draw(true);
  live(() => draw(false));
});

// ---------- Review and pay ----------
function sliceSummary(title, o, brandName) {
  const first = o.flights[0], last = o.flights[o.flights.length - 1];
  const plusDays = dayDiff(dayOf(o.departs_at), dayOf(o.arrives_at));
  return el('div', { class: 'slice-summary' },
    el('div', { class: 'slice-title' }, el('strong', {}, title), el('span', {}, fmtDateLong(dayOf(o.departs_at)))),
    el('div', { class: 'times' }, el('span', {}, fmtTime(o.departs_at)), el('span', {}, fmtTime(o.arrives_at), plusDays > 0 ? el('sup', {}, ' +' + plusDays) : null)),
    el('div', { class: 'route' }, el('span', {}, first.origin.city + ' (' + first.origin.code + ')'), el('div', { class: 'line' }, el('span', {}, fmtDuration(o.duration_minutes))), el('span', {}, last.destination.city + ' (' + last.destination.code + ')')),
    el('div', { class: 'flight-meta' }, optionStops(o) + (o.connections.length ? ' (' + o.connections.map((c) => fmtDuration(c.minutes) + ' in ' + c.airport.code).join(', ') + ')' : '') + ' · ' +
      o.flights.map((f) => f.flight_number + (f.operating_carrier.code !== f.marketing_carrier.code ? ' operated by ' + f.operating_carrier.name : '')).join(', ') + ' · ' + brandName));
}
const panel = (title, ...children) => el('section', { class: 'panel' }, el('h2', {}, title), ...children);
const row = (label, value, cls) => el('tr', { class: cls || false }, el('th', { scope: 'row' }, label), el('td', {}, value));

route(/^\/book\/review$/, async () => {
  await loadReference();
  const q = new URLSearchParams(location.search);
  const { search, error: linkError } = searchParams(q);
  const brand = q.get('brand'), outId = q.get('out'), backId = q.get('back');
  const roundTrip = Boolean(search?.ret);
  if (linkError || !brand || !outId || (roundTrip && !backId)) return badLink('book', linkError || 'The link is missing the chosen flight or fare.');
  const backQuery = new URLSearchParams({ from: search.from, to: search.to, depart: search.depart, travelers: String(search.travelers) });
  if (roundTrip) { backQuery.set('return', search.ret); backQuery.set('out', outId); backQuery.set('brand', brand); }
  const backHref = '/flights?' + backQuery;
  const policies = await call('policies.get');

  // What the person chooses on this page. Any change drops the preview, which
  // froze the earlier choice.
  const chosen = new Set(ref.travelers.slice(0, search.travelers).map((t) => t.traveler_id));
  const credits = new Set();
  let label = ref.labels[0]?.label_id || '';
  let preview = null, previewNote = '', acting = false;
  let options = [], usableCredits = [];
  const tripBox = el('div'), travelersBox = el('div'), creditsBox = el('div'), paymentBox = el('div'), rulesBox = el('div'), priceBox = el('div');
  const error = el('p', { class: 'form-error', role: 'alert' });
  const drop = (note = '') => { preview = null; previewNote = note; };

  async function read() {
    const args = { origin: search.from, destination: search.to, depart_date: search.depart, travelers: search.travelers };
    if (roundTrip) args.return_date = search.ret;
    const [r, c] = await Promise.all([call('flights.search', args), call('credits.list')]);
    const picks = [r.outbound.options.find((o) => o.option_id === outId)];
    if (roundTrip) picks.push(r.return?.options.find((o) => o.option_id === backId));
    options = picks.map((o) => o ? { option: o, fare: o.fares.find((f) => f.fare_brand === brand) } : null);
    usableCredits = c.credits.filter((x) => x.status === 'usable');
  }
  const bookable = () => options.length && options.every((x) => x && x.fare && x.fare.offered && x.fare.available && x.fare.seats_left >= search.travelers);
  const perTraveler = () => options.reduce((n, x) => n + x.fare.price_per_traveler_cents, 0);
  function unbookableReason() {
    const x = options.find((o) => !o.fare || !o.fare.offered);
    if (x && !x.fare) return 'PaleAir does not sell a fare called "' + brand + '" on this flight.';
    if (x) return x.fare.not_offered_reason || 'The ' + x.fare.name + ' fare is not offered on this flight.';
    return 'There are not enough seats left at this fare for ' + search.travelers + (search.travelers === 1 ? ' traveler.' : ' travelers.');
  }
  const rules = () => options.find((x) => x?.fare)?.fare.rules;

  function drawTrip() {
    const titles = roundTrip ? ['Departing', 'Returning'] : ['Departing'];
    tripBox.replaceChildren(panel('Your trip',
      ...options.map((x, i) => x ? sliceSummary(titles[i], x.option, x.fare?.name || brand) : el('p', { class: 'page-error' }, titles[i] + ' flight is no longer on sale. ', el('a', { href: backHref, 'data-link': true }, 'Choose another flight'))),
      options.every(Boolean) && !bookable() ? el('p', { class: 'page-error' }, unbookableReason(), ' ', el('a', { href: backHref, 'data-link': true }, 'Choose another flight')) : null,
      el('p', {}, el('a', { href: backHref, 'data-link': true }, 'Change flights'))));
  }
  function drawTravelers() {
    const full = chosen.size >= search.travelers;
    travelersBox.replaceChildren(panel('Travelers',
      el('p', { class: 'panel-note' }, 'Choose ' + search.travelers + ' saved ' + (search.travelers === 1 ? 'traveler' : 'travelers') + ' (' + chosen.size + ' chosen). Names must match the travel ID.'),
      el('fieldset', { class: 'check-list' }, el('legend', { class: 'sr-only' }, 'Travelers'),
        ...ref.travelers.map((t) => {
          const on = chosen.has(t.traveler_id);
          return el('label', {}, el('input', { type: 'checkbox', checked: on, disabled: !on && full, onchange: (e) => {
            if (e.target.checked) chosen.add(t.traveler_id); else chosen.delete(t.traveler_id);
            for (const id of [...credits]) { const cr = usableCredits.find((x) => x.credit_id === id); if (cr?.traveler_id && !chosen.has(cr.traveler_id)) credits.delete(id); }
            drop(); drawAll();
          } }), el('span', {}, el('strong', {}, t.first_name + ' ' + t.last_name), el('small', {}, 'Born ' + fmtDateLong(t.date_of_birth).replace(/^\w+, /, '') + (t.known_traveler_number ? ' · Known Traveler Number on file' : ''))));
        })),
      ref.travelers.length < search.travelers ? el('p', { class: 'page-error' }, 'Only ' + ref.travelers.length + ' travelers are saved. ', el('a', { href: '/account#travelers', 'data-link': true }, 'Add a traveler')) : el('p', { class: 'panel-note' }, el('a', { href: '/account#travelers', 'data-link': true }, 'Add or edit travelers'))));
  }
  function drawCredits() {
    const name = (id) => { const t = ref.travelers.find((x) => x.traveler_id === id); return t ? t.first_name + ' ' + t.last_name : id; };
    creditsBox.replaceChildren(panel('Travel credits',
      usableCredits.length ? el('fieldset', { class: 'check-list' }, el('legend', { class: 'sr-only' }, 'Travel credits'),
        ...usableCredits.map((c) => {
          const blocked = c.traveler_id && !chosen.has(c.traveler_id);
          return el('label', {}, el('input', { type: 'checkbox', checked: credits.has(c.credit_id), disabled: blocked, onchange: (e) => { if (e.target.checked) credits.add(c.credit_id); else credits.delete(c.credit_id); drop(); drawAll(); } }),
            el('span', {}, el('strong', {}, money(c.remaining_cents) + ' travel credit'), el('small', {}, c.reason + (c.traveler_id ? ' · for ' + name(c.traveler_id) : '') + ' · expires ' + fmtDateShort(dayOf(c.expires_at)) + ', ' + parts(c.expires_at).y + (blocked ? ' · usable only when ' + name(c.traveler_id) + ' travels' : ''))));
        })) : el('p', { class: 'panel-note' }, 'You have no travel credits to use.')));
  }
  function drawPayment() {
    paymentBox.replaceChildren(panel('Payment',
      el('fieldset', { class: 'check-list' }, el('legend', { class: 'sr-only' }, 'Saved cards'),
        ...ref.labels.map((l) => el('label', {}, el('input', { type: 'radio', name: 'payment', value: l.label_id, checked: l.label_id === label, onchange: () => { label = l.label_id; drop(); drawAll(); } }), el('span', {}, el('strong', {}, l.display))))),
      el('p', { class: 'panel-note' }, 'PaleAir charges a saved card; no card number is entered here. ' + policies.payment_holds)));
  }
  function drawRules() {
    const r = rules();
    if (!r) { rulesBox.replaceChildren(); return; }
    rulesBox.replaceChildren(panel('Fare rules: PaleAir ' + r.name,
      el('ul', { class: 'rules' }, ...[r.changes, r.late_change, r.cancellation, r.seat_selection, r.bags, r.round_trip_only].filter(Boolean).map((t) => el('li', {}, t))),
      el('p', { class: 'panel-note' }, 'Any booking can be canceled for a full refund within ' + policies.free_cancellation_hours + ' hours of ticketing.')));
  }
  function drawPrice() {
    const n = search.travelers;
    const ready = bookable() && chosen.size === n && label;
    if (!preview) {
      fill(priceBox, el('h2', {}, 'Trip total'),
        bookable() ? el('table', { class: 'price-table' }, el('tbody', {},
          row('Price per traveler', money(perTraveler())),
          row('Travelers', '× ' + n),
          row('Total', money(perTraveler() * n), 'total'))) : el('p', {}, 'Not available'),
        el('p', { class: 'panel-note' }, 'Includes taxes and fees. Review the price to see the exact amount, any travel credit and the amount charged to your card.'),
        previewNote ? el('p', { class: 'form-error', role: 'alert' }, previewNote) : null,
        el('button', { type: 'button', class: 'btn wide', disabled: !ready || acting, onclick: review }, 'Review price'),
        chosen.size !== n ? el('p', { class: 'panel-note' }, 'Choose ' + n + (n === 1 ? ' traveler' : ' travelers') + ' first.') : null,
        error);
      return;
    }
    const p = preview;
    fill(priceBox, el('h2', {}, 'Price details'),
      el('table', { class: 'price-table' }, el('tbody', {},
        row('Fare per traveler', money(p.per_traveler.base_cents)),
        row('Taxes and fees per traveler', money(p.per_traveler.tax_cents)),
        row('Travelers', '× ' + p.traveler_ids.length),
        row('Trip total', money(p.total_cents), 'total'),
        ...p.credit_applied.map((c) => row('Travel credit', '−' + money(c.amount_cents))),
        row('Charged to ' + p.payment_display, money(p.card_cents), 'total'))),
      el('p', { class: 'panel-note' }, 'This is the price for ' + p.fare_brand_name + ' on these flights now. If the price, schedule or seats change before you purchase, nothing is charged and you review the price again.'),
      el('button', { type: 'button', class: 'btn wide', disabled: acting, onclick: purchase }, 'Purchase'),
      el('button', { type: 'button', class: 'btn secondary wide', disabled: acting, onclick: () => { drop(); drawAll(); } }, 'Edit choices'),
      error);
  }
  function drawAll() { drawTrip(); drawTravelers(); drawCredits(); drawPayment(); drawRules(); drawPrice(); }

  async function act(fn) {
    acting = true; error.textContent = ''; drawPrice();
    try { await fn(); } catch (e) { error.textContent = e.message; } finally { acting = false; }
    drawPrice();
  }
  const review = () => act(async () => {
    const order = ref.travelers.map((t) => t.traveler_id).filter((id) => chosen.has(id));
    const r = await write('bookings.preview', {
      slices: options.map((x) => ({ listing_ids: x.option.flights.map((f) => f.listing_id) })),
      fare_brand: brand, traveler_ids: order, payment_label_id: label, credit_ids: usableCredits.map((c) => c.credit_id).filter((id) => credits.has(id)),
    });
    preview = r.preview; previewNote = '';
    setStatus('Price reviewed');
  });
  const purchase = () => act(async () => {
    try {
      const r = await write('bookings.confirm', { preview_id: preview.preview_id });
      go('/trips/' + encodeURIComponent(r.trip.trip_id) + '/confirmation');
    } catch (e) {
      if (!['preview_stale', 'preview_consumed', 'not_found'].includes(e.code)) throw e;
      drop(e.message);
      await read(); drawAll();
    }
  });

  frame('book', el('div', { class: 'page' },
    el('p', {}, el('a', { href: backHref, 'data-link': true }, '‹ Back to flights')),
    el('h1', {}, 'Review trip and pay'),
    el('div', { class: 'review-layout' },
      el('div', { class: 'review-main' }, tripBox, travelersBox, creditsBox, paymentBox, rulesBox),
      el('aside', { class: 'price-box', 'aria-label': 'Price' }, priceBox))));
  try { await read(); } catch (e) {
    if (!(e instanceof ToolError)) throw e;
    return badLink('book', e.message);
  }
  drawAll();
  let last = JSON.stringify([options, usableCredits]);
  live(async () => {
    if (acting) return;
    await read();
    const now = JSON.stringify([options, usableCredits]);
    if (now === last) return;
    last = now;
    if (preview && (!bookable() || perTraveler() !== preview.per_traveler.total_cents)) drop('The price or seats changed since you reviewed the price. Review it again.');
    drawAll();
    setStatus('Updated');
  });
});

// ---------- Booking confirmation ----------
function segmentLine(s) {
  const plusDays = dayDiff(dayOf(s.departs_at), dayOf(s.arrives_at));
  const moved = s.booked_departs_at && s.booked_departs_at !== s.departs_at;
  return el('div', { class: 'segment' },
    el('div', { class: 'segment-head' }, el('strong', {}, s.flight_number), el('span', {}, fmtDateShort(dayOf(s.departs_at))),
      s.operating_carrier.code !== s.marketing_carrier.code ? el('span', {}, 'Operated by ' + s.operating_carrier.name) : null),
    el('div', { class: 'times' }, el('span', {}, fmtTime(s.departs_at)), el('span', {}, fmtTime(s.arrives_at), plusDays > 0 ? el('sup', {}, ' +' + plusDays) : null)),
    el('div', { class: 'route' }, el('span', {}, s.origin.city + ' (' + s.origin.code + ')'), el('div', { class: 'line' }), el('span', {}, s.destination.city + ' (' + s.destination.code + ')')),
    el('div', { class: 'flight-meta' }, 'Status: ' + s.flight_status.replace(/_/g, ' ') + (s.gate ? ' · Gate ' + s.gate : '') + (moved ? ' · Booked for ' + fmtTime(s.booked_departs_at) : '')));
}
// The confirmation page puts the banner heading at h1; trip details keeps h1 for
// the trip itself and passes 'h2'.
function tripBanner(t, h = 'h1') {
  const when = t.hold?.release_at ? fmtWhen(t.hold.release_at) : '';
  switch (t.status) {
    case 'ticketed': return el('div', { class: 'banner ok' }, el(h, {}, 'Your trip is booked'), el('p', {}, 'Your tickets are issued. ' + money(t.paid_cents) + ' was charged to ' + t.payment.display + '.'));
    case 'on_hold': return el('div', { class: 'banner warn' }, el(h, {}, 'Your booking is on hold: not ticketed yet'),
      el('p', {}, 'Your bank is verifying this booking. Your seats and fare are held, but nothing is charged and no ticket is issued until the bank approves. If it has not approved by ' + when + ', the booking is released and nothing is charged.'));
    case 'released': return el('div', { class: 'banner bad' }, el(h, {}, 'This booking was released'), el('p', {}, 'The bank did not approve it by ' + when + '. Nothing was charged, no ticket was issued and the seats are no longer held.'));
    case 'canceled': return el('div', { class: 'banner bad' }, el(h, {}, 'This trip is canceled'), el('p', {}, 'Refunds and travel credit from the cancellation are listed under Payment and receipts.'));
    case 'completed': return el('div', { class: 'banner' }, el(h, {}, 'This trip is complete'), el('p', {}, 'Its flights have departed. Receipts stay available below.'));
    default: return el('div', { class: 'banner' }, el(h, {}, t.status_label));
  }
}

route(/^\/trips\/([^/]+)\/confirmation$/, async (id) => {
  await loadReference();
  const tripId = safeDecode(id);
  const brands = (await call('policies.get')).fare_brands;
  const box = el('div', { class: 'page' });
  frame('trips', box);
  let last = '';
  async function draw() {
    let t;
    try { t = (await call('trips.get', { trip_id: tripLookup(tripId) })).trip; } catch (e) {
      if (!['not_found', 'invalid_arguments'].includes(e.code)) throw e;
      box.replaceChildren(el('h1', {}, 'Trip not found'), el('p', { class: 'page-error', role: 'alert' }, e.message), el('p', {}, el('a', { href: '/trips', 'data-link': true }, 'Go to my trips')));
      return;
    }
    const json = JSON.stringify(t);
    if (json === last) return;
    last = json;
    const b = brands.find((x) => x.brand_id === t.fare_brand);
    const seats = t.status === 'ticketed' && b?.settings.seat_selection !== 'not_offered';
    const base = '/trips/' + encodeURIComponent(t.trip_id);
    fill(box,
      tripBanner(t),
      el('p', { class: 'locator' }, 'Confirmation number ', el('strong', {}, t.record_locator)),
      el('div', { class: 'review-layout' },
        el('div', { class: 'review-main' },
          ...t.slices.map((s) => panel((s.slice_index === 0 ? 'Departing' : 'Returning') + ': ' + airportLabel(s.origin) + ' to ' + airportLabel(s.destination), ...s.segments.map(segmentLine))),
          panel('Travelers', el('ul', { class: 'plain' }, ...t.travelers.map((x) => el('li', {}, el('strong', {}, x.name), x.ticket_number ? ' · Ticket ' + x.ticket_number : ' · Ticket not issued yet'))))),
        el('aside', { class: 'price-box', 'aria-label': 'Trip summary' },
          el('h2', {}, 'Trip summary'),
          el('table', { class: 'price-table' }, el('tbody', {},
            row('Status', t.status_label),
            row('Fare', 'PaleAir ' + (b?.name || t.fare_brand)),
            row('Payment', t.payment.display),
            row('Charged', money(t.paid_cents)),
            ...(t.travel_credit_used || []).map((c) => row('Travel credit used', money(c.amount_cents))))),
          seats ? el('a', { class: 'btn wide', href: base + '/seats', 'data-link': true }, 'Choose seats') : null,
          el('a', { class: 'btn secondary wide', href: base, 'data-link': true }, 'View trip details'),
          el('a', { class: 'btn secondary wide', href: '/', 'data-link': true }, 'Book another trip'))));
    setStatus('Updated');
  }
  await draw();
  live(draw);
});

// ---------- My trips ----------
const LIVE_STATUSES = ['on_hold', 'ticketed'];
const STATUS_TONE = { ticketed: 'ok', on_hold: 'warn', released: 'bad', canceled: 'bad', completed: 'muted' };
const statusBadge = (t) => el('span', { class: 'badge ' + (STATUS_TONE[t.status] || 'muted') }, t.status_label);
const tripHref = (t, page = '') => '/trips/' + encodeURIComponent(t.trip_id) + (page ? '/' + page : '');
const cityOf = (code) => ref.byCode.get(code)?.city || code;
function tripTitle(t) {
  const s = t.slices[0];
  return s ? cityOf(s.origin) + ' to ' + cityOf(s.destination) : 'Trip ' + t.record_locator;
}
const seatsAllowed = (t, brands) => t.status === 'ticketed' && brands.find((b) => b.brand_id === t.fare_brand)?.settings.seat_selection === 'included';

function tripCard(t, brands) {
  const b = brands.find((x) => x.brand_id === t.fare_brand);
  const flights = t.slices.map((s) => s.segments.map((g) => g.flight_number).join(', ') + ' ' + s.origin + ' → ' + s.destination).join(' · ');
  return el('article', { class: 'trip-card', 'data-trip': t.trip_id },
    el('div', { class: 'trip-card-head' },
      el('h2', {}, el('a', { href: tripHref(t), 'data-link': true }, tripTitle(t) + (t.trip_type === 'round_trip' ? ' (round trip)' : ''))),
      statusBadge(t)),
    el('p', { class: 'trip-dates' }, tripDates(t)),
    el('dl', { class: 'facts' },
      el('dt', {}, 'Confirmation number'), el('dd', {}, el('strong', {}, t.record_locator)),
      el('dt', {}, 'Flights'), el('dd', {}, flights || '—'),
      el('dt', {}, 'Travelers'), el('dd', {}, t.travelers.map((x) => x.name).join(', ')),
      el('dt', {}, 'Fare'), el('dd', {}, 'PaleAir ' + (b?.name || t.fare_brand))),
    t.status === 'on_hold' && t.hold ? el('p', { class: 'panel-note' }, 'Waiting for your bank. If it has not approved by ' + fmtWhen(t.hold.release_at) + ', the booking is released and nothing is charged.') : null,
    el('div', { class: 'card-actions' },
      el('a', { class: 'btn', href: tripHref(t), 'data-link': true }, 'View trip details'),
      seatsAllowed(t, brands) ? el('a', { class: 'btn secondary', href: tripHref(t, 'seats'), 'data-link': true }, 'Choose seats') : null));
}

route(/^\/trips$/, async () => {
  await loadReference();
  const brands = (await call('policies.get')).fare_brands;
  const view = new URLSearchParams(location.search).get('view') === 'past' ? 'past' : 'upcoming';
  const list = el('div', { class: 'trip-list' });
  const tabs = el('nav', { class: 'tabs', 'aria-label': 'Trips' });
  const input = el('input', { id: 'find-trip', name: 'trip', maxlength: 100, autocomplete: 'off', spellcheck: 'false', placeholder: 'For example K7ZQ2M' });
  const findError = el('p', { class: 'form-error', role: 'alert' });
  const find = async (e) => {
    e.preventDefault();
    findError.textContent = '';
    const v = input.value.trim();
    if (!v) { findError.textContent = 'Enter a confirmation number.'; return; }
    try { go(tripHref((await call('trips.get', { trip_id: tripLookup(v) })).trip)); } catch (err) {
      findError.textContent = ['not_found', 'invalid_arguments'].includes(err.code) ? 'No trip on this account has confirmation number ' + v + '.' : err.message;
    }
  };
  let last = '';
  async function draw() {
    const trips = (await call('trips.list', { include_past: true })).trips;
    const json = JSON.stringify(trips);
    if (json === last) return;
    last = json;
    // trips.list is sorted by first departure; past trips read newest first.
    const upcoming = trips.filter((t) => LIVE_STATUSES.includes(t.status));
    const past = trips.filter((t) => !LIVE_STATUSES.includes(t.status)).reverse();
    const tab = (id, label, n) => el('a', { href: id === 'past' ? '/trips?view=past' : '/trips', 'data-link': true, 'aria-current': view === id ? 'page' : false }, label + ' (' + n + ')');
    fill(tabs, tab('upcoming', 'Upcoming', upcoming.length), tab('past', 'Past and canceled', past.length));
    const shown = view === 'past' ? past : upcoming;
    fill(list, shown.length ? shown.map((t) => tripCard(t, brands))
      : el('div', { class: 'empty' }, view === 'past' ? 'You have no past or canceled trips.' : ['You have no upcoming trips. ', el('a', { href: '/', 'data-link': true }, 'Book a flight')]));
    setStatus('Updated');
  }
  frame('trips', el('div', { class: 'page' },
    el('h1', {}, 'My trips'),
    el('form', { class: 'find-trip', onsubmit: find, 'aria-label': 'Find a trip', novalidate: true },
      el('div', { class: 'field' }, el('label', { for: 'find-trip' }, 'Find a trip by confirmation number'), input),
      el('button', { class: 'btn', type: 'submit' }, 'Find trip'), findError),
    tabs, list));
  await draw();
  live(draw);
});

// ---------- Trip details ----------
const COUPON_LABEL = { booked: 'Booked', changed: 'Changed', canceled: 'Canceled', flown: 'Flown', no_show: 'Not flown (no-show)', not_ticketed: 'Not ticketed' };
const OFFER_TEXT = { schedule_changed: 'PaleAir changed the time of a flight on this trip.', flight_canceled: 'PaleAir canceled a flight on this trip.', offered: 'PaleAir is offering to move you to another flight.' };
const KIND_LABEL = { booking: 'Booking', change: 'Flight change', bags: 'Checked bags', cancellation: 'Cancellation refund', disruption: 'Refund after a canceled flight' };
// Files from PaleAir (receipt PDF, calendar file) arrive as base64 and are
// saved through a temporary blob link; nothing is fetched from another origin.
function saveFile(file) {
  const bytes = Uint8Array.from(atob(file.base64), (c) => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: file.mime_type }));
  const a = el('a', { href: url, download: file.filename, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

route(/^\/trips\/([^/]+)$/, async (id) => {
  await loadReference();
  const asked = safeDecode(id);
  const policies = await call('policies.get');
  const box = el('div', { class: 'page' });
  frame('trips', box);
  // Edits in progress survive the periodic refresh, which redraws the page.
  const bagDraft = new Map(), serviceDraft = new Map(), notes = new Map();
  let trip = null, last = '', acting = false;

  async function act(key, fn) {
    if (acting) return;
    acting = true; notes.delete(key); draw();
    try { notes.set(key, await fn()); } catch (e) { notes.set(key, { error: e.message }); } finally { acting = false; }
    await read(true).catch((e) => setStatus(e.message, true));
  }
  const note = (key) => { const n = notes.get(key); return n ? el('p', { class: n.error ? 'form-error' : 'ok-note', role: n.error ? 'alert' : 'status' }, n.error || n.text) : null; };

  function bagsControl(t, x, settings) {
    const draft = bagDraft.get(x.traveler_id);
    const fee = draft == null ? 0 : Math.max(0, bagFee(settings, draft) - bagFee(settings, x.checked_bags));
    const select = el('select', { 'aria-label': 'Checked bags for ' + x.name, disabled: acting, onchange: (e) => { const n = Number(e.target.value); if (n === x.checked_bags) bagDraft.delete(x.traveler_id); else bagDraft.set(x.traveler_id, n); notes.delete('bags:' + x.traveler_id); draw(); } },
      ...Array.from({ length: settings.max_checked + 1 }, (_, n) => el('option', { value: n, selected: n === (draft ?? x.checked_bags) }, String(n))));
    return el('div', { class: 'inline-edit' },
      el('label', {}, 'Checked bags ', select),
      el('span', { class: 'panel-note' }, settings.checked_included ? 'Your fare includes ' + settings.checked_included + ' checked bag' + (settings.checked_included === 1 ? '' : 's') + ' per traveler.' : 'Your fare includes no checked bags.'),
      draft != null ? el('div', { class: 'confirm-row' },
        el('p', {}, draft > x.checked_bags
          ? (fee ? money(fee) + ' will be charged to ' + t.payment.display + ' now.' : 'No charge: these bags are included in your fare.') + ' Bag fees are not refunded if you remove bags later.'
          : 'Removing bags refunds nothing.'),
        el('button', { type: 'button', class: 'btn', disabled: acting, onclick: () => act('bags:' + x.traveler_id, async () => {
          const r = await write('bags.set', { trip_id: t.trip_id, traveler_id: x.traveler_id, checked_bags: draft });
          bagDraft.delete(x.traveler_id);
          return { text: x.name + ' now has ' + r.checked_bags + ' checked bag' + (r.checked_bags === 1 ? '' : 's') + '. ' + (r.fee_charged_cents ? money(r.fee_charged_cents) + ' was charged to ' + t.payment.display + '.' : 'Nothing was charged.') };
        }) }, 'Confirm bags'),
        el('button', { type: 'button', class: 'btn secondary', disabled: acting, onclick: () => { bagDraft.delete(x.traveler_id); draw(); } }, 'Keep ' + x.checked_bags)) : null,
      note('bags:' + x.traveler_id));
  }
  function servicesControl(t, x, editable) {
    const requested = x.services.filter((s) => s.status === 'requested');
    const flightsOf = (s) => s.segment_ids.map((sid) => t.slices.flatMap((sl) => sl.segments).find((g) => g.segment_id === sid)?.flight_number || sid).join(', ');
    const choice = serviceDraft.get(x.traveler_id) || '';
    return el('div', { class: 'inline-edit' },
      el('strong', {}, 'Special services'),
      requested.length ? el('ul', { class: 'plain' }, ...requested.map((s) => el('li', {}, s.name + ' on ' + flightsOf(s) + ' ',
        editable ? el('button', { type: 'button', class: 'link-btn', disabled: acting, onclick: () => act('svc:' + x.traveler_id, async () => {
          await write('services.cancel', { trip_id: t.trip_id, service_id: s.service_id });
          return { text: s.name + ' was canceled for ' + x.name + '.' };
        }) }, 'Cancel request') : null))) : el('p', { class: 'panel-note' }, 'None requested.'),
      editable ? el('div', { class: 'confirm-row' },
        el('select', { 'aria-label': 'Special service for ' + x.name, disabled: acting, onchange: (e) => { serviceDraft.set(x.traveler_id, e.target.value); } },
          el('option', { value: '' }, 'Choose a service'), ...policies.services.map((s) => el('option', { value: s.code, selected: s.code === choice }, s.name))),
        el('button', { type: 'button', class: 'btn secondary', disabled: acting, onclick: () => {
          const code = serviceDraft.get(x.traveler_id);
          if (!code) { notes.set('svc:' + x.traveler_id, { error: 'Choose a service first.' }); draw(); return; }
          act('svc:' + x.traveler_id, async () => {
            const r = await write('services.request', { trip_id: t.trip_id, traveler_id: x.traveler_id, service_code: code });
            serviceDraft.delete(x.traveler_id);
            return { text: r.service.name + ' is requested for ' + x.name + ' on ' + flightsOf(r.service) + '.' };
          });
        } }, 'Request')) : null,
      note('svc:' + x.traveler_id));
  }
  function segmentBlock(t, s) {
    return el('div', { class: 'segment-block' }, segmentLine(s),
      el('table', { class: 'mini' },
        el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Traveler'), el('th', { scope: 'col' }, 'Seat'), el('th', { scope: 'col' }, 'Ticket'), el('th', { scope: 'col' }, 'Check-in'))),
        el('tbody', {}, ...t.travelers.map((x) => {
          const c = x.coupons.find((k) => k.segment_id === s.segment_id);
          return c ? el('tr', {}, el('td', {}, x.name), el('td', {}, c.seat || 'Not chosen'), el('td', {}, COUPON_LABEL[c.status] || c.status), el('td', {}, c.checked_in ? 'Checked in' : 'Not checked in')) : null;
        }))),
      LIVE_STATUSES.includes(t.status) ? el('button', { type: 'button', class: 'link-btn', disabled: acting, onclick: () => act('file:' + s.segment_id, async () => {
        saveFile((await call('itinerary.get', { trip_id: t.trip_id, segment_id: s.segment_id })).files[0]);
        return { text: 'Calendar file for ' + s.flight_number + ' saved.' };
      }) }, 'Add ' + s.flight_number + ' to calendar (.ics)') : null,
      note('file:' + s.segment_id));
  }
  function paymentPanel(t) {
    const rows = [
      ...t.charges.map((c) => row(KIND_LABEL[c.kind] + ' charge, ' + fmtDateYear(c.at), money(c.amount_cents))),
      ...t.refunds.map((r) => row((KIND_LABEL[r.kind] || 'Refund') + ' to your card, ' + fmtDateYear(r.at), money(-r.amount_cents))),
    ];
    const creditUsed = t.travel_credit_used.reduce((n, c) => n + c.amount_cents, 0);
    return panel('Payment and receipts',
      rows.length ? el('table', { class: 'price-table' }, el('tbody', {}, ...rows, row('Paid to ' + t.payment.display, money(t.paid_cents), 'total'))) : el('p', {}, t.status === 'on_hold' ? 'Nothing is charged while your bank verifies the booking.' : 'Nothing was charged.'),
      creditUsed ? el('p', { class: 'panel-note' }, money(creditUsed) + ' of this trip was paid with travel credit.') : null,
      t.credits_issued.length ? el('p', { class: 'panel-note' }, 'Travel credit issued from this trip: ' + t.credits_issued.join(', ') + '. ', el('a', { href: '/account#credits', 'data-link': true }, 'See your travel credits')) : null,
      t.receipts.length ? el('ul', { class: 'plain receipts' }, ...t.receipts.map((r) => el('li', {},
        el('span', {}, KIND_LABEL[r.kind] + ' receipt, ' + fmtDateYear(r.issued_at) + ' · ' + money(r.total_cents)),
        el('button', { type: 'button', class: 'link-btn', disabled: acting, onclick: () => act('receipt', async () => {
          const out = await call('receipts.get', { trip_id: t.trip_id, receipt_id: r.receipt_id });
          saveFile(out.file);
          return { text: 'Receipt ' + r.receipt_id + ' saved.' };
        }) }, 'Download PDF')))) : el('p', { class: 'panel-note' }, t.status === 'on_hold' ? 'A receipt is issued when the trip is ticketed.' : 'No receipts.'),
      note('receipt'));
  }
  function manageBox(t) {
    const b = policies.fare_brands.find((x) => x.brand_id === t.fare_brand);
    const live = LIVE_STATUSES.includes(t.status);
    const open = t.offers.filter((o) => o.status === 'open');
    const link = (page, label, cls = 'btn secondary wide') => el('a', { class: cls, href: tripHref(t, page), 'data-link': true }, label);
    const alert = (key, label) => el('label', {}, el('input', { type: 'checkbox', checked: t.alerts[key], disabled: acting, onchange: (e) => act('alerts', async () => {
      await write('alerts.set', { trip_id: t.trip_id, [key]: e.target.checked });
      return { text: label + (e.target.checked ? ' on.' : ' off.') };
    }) }), ' ' + label);
    return el('aside', { class: 'price-box', 'aria-label': 'Manage trip' },
      el('h2', {}, 'Trip summary'),
      el('table', { class: 'price-table' }, el('tbody', {},
        row('Status', t.status_label),
        row('Fare', 'PaleAir ' + (b?.name || t.fare_brand)),
        row('Payment', t.payment.display),
        row('Booked', fmtDateYear(t.created_at)),
        t.ticketed_at ? row('Ticketed', fmtDateYear(t.ticketed_at)) : null)),
      open.length ? link('offer', 'Review PaleAir\'s offer', 'btn wide') : null,
      seatsAllowed(t, policies.fare_brands) ? link('seats', 'Choose seats') : null,
      t.status === 'ticketed' && b?.settings.change_allowed ? link('change', 'Change flight') : null,
      t.status === 'ticketed' && b && !b.settings.change_allowed ? el('p', { class: 'panel-note' }, 'PaleAir ' + b.name + ' fares cannot be changed.') : null,
      t.status === 'ticketed' ? link('checkin', 'Check in') : null,
      live ? link('cancel', t.status === 'on_hold' ? 'Cancel booking' : 'Cancel trip') : null,
      t.status === 'ticketed' ? el('p', { class: 'panel-note' }, 'Check-in opens ' + policies.checkin.opens_hours_before + ' hours before each flight and closes ' + policies.checkin.closes_minutes_before + ' minutes before departure.') : null,
      live ? el('fieldset', { class: 'alerts' }, el('legend', {}, 'Text and email notices'), alert('flight_delayed', 'Delay notices'), alert('gate_changed', 'Gate change notices'), note('alerts')) : null,
      el('a', { class: 'btn secondary wide', href: '/trips', 'data-link': true }, 'Back to My trips'));
  }

  function draw() {
    const t = trip;
    if (!t) return;
    const settings = policies.fare_brands.find((x) => x.brand_id === t.fare_brand)?.settings;
    const editable = t.status === 'ticketed';
    const open = t.offers.filter((o) => o.status === 'open');
    const notices = t.notices.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
    fill(box,
      el('p', {}, el('a', { href: '/trips', 'data-link': true }, '‹ My trips')),
      el('div', { class: 'trip-head' }, el('h1', {}, tripTitle(t)), statusBadge(t)),
      el('p', { class: 'locator' }, 'Confirmation number ', el('strong', {}, t.record_locator), ' · ' + tripDates(t)),
      t.status !== 'ticketed' ? tripBanner(t, 'h2') : null,
      ...open.map((o) => el('div', { class: 'banner warn' }, el('h2', {}, OFFER_TEXT[o.reason] || 'PaleAir has an offer for this trip.'),
        el('p', {}, 'Respond by ' + fmtWhen(o.expires_at) + '. ', el('a', { href: tripHref(t, 'offer'), 'data-link': true }, 'Review your options')))),
      el('div', { class: 'review-layout' },
        el('div', { class: 'review-main' },
          ...t.slices.map((s) => panel((t.trip_type === 'round_trip' ? (s.slice_index === 0 ? 'Departing: ' : 'Returning: ') : 'Flight: ') + airportLabel(s.origin) + ' to ' + airportLabel(s.destination), ...s.segments.map((g) => segmentBlock(t, g)))),
          panel('Travelers', ...t.travelers.map((x) => el('div', { class: 'traveler-block' },
            el('div', { class: 'segment-head' }, el('strong', {}, x.name), el('span', {}, x.ticket_number ? 'Ticket ' + x.ticket_number + (x.ticket_status === 'canceled' ? ' (canceled)' : '') : 'Ticket not issued yet')),
            editable && settings && x.ticket_status !== 'canceled' ? bagsControl(t, x, settings) : el('p', { class: 'panel-note' }, 'Checked bags: ' + x.checked_bags),
            servicesControl(t, x, editable && x.ticket_status !== 'canceled')))),
          paymentPanel(t),
          notices.length ? panel('Notices', ...notices.map((n) => el('details', { class: 'notice' }, el('summary', {}, n.title + ' · ' + fmtWhen(n.created_at)), el('p', {}, n.text)))) : null),
        manageBox(t)));
  }
  async function read(force = false) {
    let t;
    try { t = (await call('trips.get', { trip_id: tripLookup(asked) })).trip; } catch (e) {
      if (!['not_found', 'invalid_arguments'].includes(e.code)) throw e;
      fill(box, el('h1', {}, 'Trip not found'), el('p', { class: 'page-error', role: 'alert' }, 'No trip on this account matches ' + asked + '.'), el('p', {}, el('a', { href: '/trips', 'data-link': true }, 'Go to my trips')));
      trip = null;
      return;
    }
    // A visit by confirmation number shows the trip's own address.
    if (t.trip_id !== asked && location.pathname === '/trips/' + id) history.replaceState(null, '', tripHref(t));
    const json = JSON.stringify(t);
    if (!force && json === last) return;
    last = json;
    trip = t;
    draw();
    setStatus('Updated');
  }
  await read(true);
  live(() => (acting ? null : read()));
});

// ---------- Pages still to come in M5 (listed so navigation never dead-ends) ----------
function comingPage(current, title, text) {
  return async () => {
    await loadReference();
    frame(current, el('div', { class: 'page' }, el('h1', {}, title), el('p', {}, text), el('p', {}, el('a', { href: '/', 'data-link': true }, 'Back to flight search'))));
  };
}
route(/^\/trips\/[^/]+\/(?:seats|change|cancel|offer|checkin)$/, comingPage('trips', 'Manage trip', 'This page is being built: seats, changes, cancellation, airline offers and check-in will be handled here.'));
route(/^\/status$/, comingPage('status', 'Flight status', 'This page is being built: it will show a flight\'s current times, status and gate.'));
route(/^\/account$/, comingPage('account', 'Account', 'This page is being built: it will show saved travelers, payment labels, travel credits and notice settings.'));

openSession().then(render).catch(showFatal);
