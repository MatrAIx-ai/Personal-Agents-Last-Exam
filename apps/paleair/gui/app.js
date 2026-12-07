// PaleAir web. Every value on these pages comes from PaleAir's Agent tools
// through the Host's MCP bridge (/api/call); nothing business-related is kept
// in the browser. Writes, when a page makes them, carry request_id and
// expected_version like any other MCP client.

// ---------- DOM and formatting helpers ----------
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
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Times are shown as the airport's local time carried in the ISO string, never
// converted to the browser's time zone.
function parts(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(iso);
  return { y: +m[1], mo: +m[2], d: +m[3], h: m[4] === undefined ? null : +m[4], mi: m[5] === undefined ? null : +m[5] };
}
const weekday = (date) => { const p = parts(date); return new Date(Date.UTC(p.y, p.mo - 1, p.d)).getUTCDay(); };
const fmtTime = (iso) => { const p = parts(iso); const h = p.h % 12 || 12; return h + ':' + String(p.mi).padStart(2, '0') + (p.h < 12 ? ' AM' : ' PM'); };
const fmtDateShort = (date) => { const p = parts(date); return DAYS[weekday(date)].slice(0, 3) + ', ' + MONTHS[p.mo - 1] + ' ' + p.d; };
const fmtDateLong = (date) => { const p = parts(date); return DAYS[weekday(date)] + ', ' + MONTHS_LONG[p.mo - 1] + ' ' + p.d + ', ' + p.y; };
const fmtDuration = (min) => Math.floor(min / 60) + 'h ' + String(min % 60).padStart(2, '0') + 'm';
const money = (cents) => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dayOf = (iso) => iso.slice(0, 10);
const addDays = (date, n) => { const p = parts(date); const d = new Date(Date.UTC(p.y, p.mo - 1, p.d + n)); return d.toISOString().slice(0, 10); };
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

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
async function call(name, args = {}) {
  const r = await hostRequest('/api/call', 'POST', { name: 'paleair.' + name, arguments: args });
  if (!['ok', 'committed'].includes(r.status)) throw new ToolError(r);
  return r;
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
  app().setAttribute('aria-busy', 'false');
}

async function render() {
  if (stopLive) { stopLive(); stopLive = null; }
  app().setAttribute('aria-busy', 'true');
  const path = location.pathname;
  for (const r of routes) {
    const m = path.match(r.pattern);
    if (m) return r.render(...m.slice(1));
  }
  frame('', el('div', { class: 'page' }, el('h1', {}, 'Page not found'), el('p', {}, el('a', { href: '/', 'data-link': true }, 'Go to flight search'))));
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
  const search = { from: q.get('from'), to: q.get('to'), depart: q.get('depart'), ret: q.get('return') || '', travelers: Number(q.get('travelers') || 1) };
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

// ---------- Pages still to come in M5 (listed so navigation never dead-ends) ----------
function comingPage(current, title, text) {
  return async () => {
    await loadReference();
    frame(current, el('div', { class: 'page' }, el('h1', {}, title), el('p', {}, text), el('p', {}, el('a', { href: '/', 'data-link': true }, 'Back to flight search'))));
  };
}
route(/^\/book\/review$/, comingPage('book', 'Review and pay', 'This page is being built: it will preview the fare, taxes and total for the chosen travelers and payment label, then confirm the booking.'));
route(/^\/trips(?:\/.*)?$/, comingPage('trips', 'My trips', 'This page is being built: it will list upcoming and past trips with their details, seats, changes, cancellation, offers and check-in.'));
route(/^\/status$/, comingPage('status', 'Flight status', 'This page is being built: it will show a flight\'s current times, status and gate.'));
route(/^\/account$/, comingPage('account', 'Account', 'This page is being built: it will show saved travelers, payment labels, travel credits and notice settings.'));

openSession().then(render).catch(showFatal);
