// Heronwing Airways web pages on the shared PALE Web Host. Every value shown comes from a Heronwing MCP read through
// the Host's Agent connection, and every change is a Heronwing MCP write: there is no browser-side business store and
// no copy of the dataset in the page. Routes live in the URL hash (#/results?date=...), so reload, back/forward and
// direct visits restore the same page. Writes send the version of the last read and keep one request_id per intended
// change; while a write is running every write control is disabled, so a double press makes one change. A stale page
// reports the conflict instead of overwriting. Text typed into a form is kept for that page (card fields only in
// memory) and put back after a refresh, a reload or a visit to another page and Back.

const T = name => 'heronwing.' + name;
const CABINS = [['main', 'Main Cabin'], ['extra_legroom', 'Extra Legroom'], ['first', 'First Class']];
const CABIN_NAME = Object.fromEntries(CABINS);
const PAY_SHORT = { card: 'Card', travel_credit: 'Travel credit', miles: 'Heronwing Miles' };
const LEDGER_WORDS = {
  opening_balance: 'Opening balance', card_charge: 'Card charge', card_refund: 'Card refund', miles_earned: 'Miles earned', miles_spent: 'Miles used',
  miles_returned: 'Miles returned', miles_clawback: 'Miles removed', travel_credit_spent: 'Travel credit used', travel_credit_issued: 'Travel credit issued',
  travel_credit_restored: 'Travel credit restored',
};
const STATUS_WORDS = { active: 'Upcoming', completed: 'Flown', cancelled: 'Cancelled' };
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh before trying again.',
  invalid_arguments: 'Some details are not valid. Check what you entered and try again.',
};

function el(tag, attrs = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
const link = (href, text, cls) => el('a', { href, class: cls }, text);
const state = { csrf: '', version: null, pending: new Map(), busy: false, catalog: null, account: null };
const app = document.querySelector('#app');
const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' });
const main = el('main', { class: 'hw-main', id: 'main' });
const navList = el('ul');

function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; status.hidden = false; }
function ok(message) { status.textContent = message; delete status.dataset.error; status.hidden = !message; }
async function request(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(Error('The site could not be reached. Check your connection and try again; nothing was changed by this attempt.'), { network: true }); }
  let out;
  try { out = await r.json(); } catch { throw Error('The site sent an answer that could not be read. Try again.'); }
  if (!r.ok) throw Error(out.error || 'The request could not be completed.');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) {
    const plain = r.message && !/schema|argument/i.test(r.message) ? r.message : null;
    throw Object.assign(Error(r.status === 'stale_version' ? MESSAGES.stale_version : plain || MESSAGES[r.status] || 'The request could not be completed.'), { code: r.status });
  }
  return r;
}
function setBusy(on) {
  state.busy = on; app.setAttribute('aria-busy', on ? 'true' : 'false');
  for (const b of document.querySelectorAll('[data-write]')) b.disabled = on || b.dataset.blocked === 'true';
}

// ---------------------------------------------------------------- typed text kept per page
const memoryDrafts = new Map();
let restoring = false;
const draftKey = () => 'hw-draft:' + location.hash;
function saveDraft() {
  if (restoring) return;
  const all = {}, shareable = {};
  for (const f of main.querySelectorAll('input[name], select[name], textarea[name]')) {
    if (f.dataset.nosave === 'true') continue;
    if (f.type === 'radio') { if (f.checked) all[f.name] = f.value; }
    else if (f.type === 'checkbox') all[f.name] = f.checked;
    else all[f.name] = f.value;
    if (f.dataset.private !== 'true' && f.name in all) shareable[f.name] = all[f.name];
  }
  memoryDrafts.set(location.hash, all);
  try { sessionStorage.setItem(draftKey(), JSON.stringify(shareable)); } catch { /* storage full or blocked: memory copy remains */ }
}
function restoreDraft() {
  let saved = memoryDrafts.get(location.hash);
  if (!saved) { try { saved = JSON.parse(sessionStorage.getItem(draftKey()) || 'null'); } catch { saved = null; } }
  if (!saved) return;
  restoring = true;
  try {
    for (const f of main.querySelectorAll('input[name], select[name], textarea[name]')) {
      if (!(f.name in saved) || f.dataset.nosave === 'true') continue;
      if (f.type === 'radio') { if (f.value === saved[f.name]) { f.checked = true; f.dispatchEvent(new Event('change', { bubbles: true })); } }
      else if (f.type === 'checkbox') { f.checked = Boolean(saved[f.name]); f.dispatchEvent(new Event('change', { bubbles: true })); }
      else f.value = saved[f.name];
    }
  } finally { restoring = false; }
  saveDraft();
}
function clearDraft(hash) { memoryDrafts.delete(hash); try { sessionStorage.removeItem('hw-draft:' + hash); } catch { /* ignore */ } }
// A search or lookup form that has been sent starts empty next time; a booking or payment form keeps its text until the write succeeds.
main.addEventListener('submit', e => { if (!e.target.querySelector('[data-write]')) clearDraft(location.hash); }, true);
main.addEventListener('input', saveDraft);
main.addEventListener('change', saveDraft);

// One request_id per intended change: reused if the same change is retried after an unknown outcome.
async function write(name, args, done, next) {
  if (state.busy) return null;
  const key = name + JSON.stringify(args) + JSON.stringify(state.version);
  if (!state.pending.has(key)) state.pending.set(key, 'web-' + crypto.randomUUID());
  const from = location.hash;
  setBusy(true);
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: state.pending.get(key) });
    state.pending.delete(key);
    clearDraft(from);
    const message = typeof done === 'function' ? done(r) : done;
    const target = next ? next(r) : null;
    if (target && target !== location.hash) { pendingMessage = message; location.hash = target; }
    else { await render(); ok(message); }
    return r;
  } catch (e) {
    if (e.code) state.pending.delete(key);
    showError(e);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'notice warn', 'data-conflict': 'true' }, 'Your trips or account changed in another window. Your typed details are kept. ',
      el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Page refreshed. Check the details, then try again.')) }, 'Refresh')));
    window.scrollTo(0, 0);
    return null;
  } finally { setBusy(false); }
}
let pendingMessage = null;

// ---------------------------------------------------------------- formatting
const money = cents => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyShort = cents => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
const milesWords = n => n.toLocaleString('en-US') + ' miles';
const dateWords = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
const atWords = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const hhmm = text => { const [h, m] = text.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); };
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const today = () => new Date(state.catalog.as_of).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const airport = code => state.catalog.airports.find(a => a.code === code);
const cityName = code => { const a = airport(code); return a ? a.city : code; };
const pax = (a, c) => [a + (a === 1 ? ' adult' : ' adults'), c ? c + (c === 1 ? ' child' : ' children') : null].filter(Boolean).join(', ');
const stopsWords = f => f.stops ? `${f.stops} stop${f.stops > 1 ? 's' : ''}${f.via_code ? ' in ' + f.via_code : ''}${f.layover_label ? ', ' + f.layover_label + ' layover' : ''}` : 'Nonstop';
const legName = s => s.direction === 'return' ? 'Return' : 'Departing';

function route() {
  const [path, q = ''] = location.hash.replace(/^#/, '').split('?');
  return { parts: path.split('/').filter(Boolean), query: Object.fromEntries(new URLSearchParams(q)) };
}
const qs = obj => new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
function head(title, ...extra) { return el('div', { class: 'page-head' }, el('h1', { class: 'page-title' }, title), ...extra); }
function departs(date, local) {
  // Scheduled departure as an instant in New York time (both airports are Eastern; daylight time March to early November).
  const [y, m, d] = date.split('-').map(Number);
  const sun = (mo, n) => { const first = new Date(Date.UTC(y, mo, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + 7 * (n - 1); };
  const dst = (m - 1 > 2 || (m - 1 === 2 && d >= sun(2, 2))) && (m - 1 < 10 || (m - 1 === 10 && d < sun(10, 1)));
  const [h, mi] = local.split(':').map(Number);
  return Date.parse(date + 'T00:00:00Z') + ((h + (dst ? 4 : 5)) * 60 + mi) * 60000;
}
function flightBadge(f) {
  if (f.flight_status === 'cancelled') return el('span', { class: 'badge danger' }, 'Cancelled by Heronwing');
  if (f.flight_status === 'schedule_changed') return el('span', { class: 'badge warn' }, `New schedule: was ${hhmm(f.original_depart_local)} to ${hhmm(f.original_arrive_local)}`);
  return null;
}
function segBadge(s) {
  if (s.status === 'cancelled_by_airline') return el('span', { class: 'badge danger' }, 'Flight cancelled by Heronwing');
  if (s.original_depart_local) return el('span', { class: 'badge warn' }, `New schedule: was ${hhmm(s.original_depart_local)} to ${hhmm(s.original_arrive_local)}`);
  return null;
}
// Both airports are on Eastern time, so a changed schedule's length follows from its local times.
const durationOf = s => {
  if (!s.original_depart_local) return s.duration_label;
  const [dh, dm] = s.depart_local.split(':').map(Number), [ah, am] = s.arrive_local.split(':').map(Number);
  const min = ah * 60 + am + (s.arrive_day_offset ? 1440 : 0) - dh * 60 - dm;
  return Math.floor(min / 60) + 'h ' + (min % 60) + 'm';
};
const arrival = f => hhmm(f.arrive_local) + (f.arrive_day_offset ? ' +1 day' : '');

// ---------------------------------------------------------------- search form (home and results)
function searchForm(q) {
  const options = sel => state.catalog.airports.map(a => el('option', { value: a.code, selected: a.code === sel }, `${a.city} (${a.code})`));
  const trip = el('select', { name: 'trip', id: 'trip', onchange: () => { retBox.hidden = trip.value !== 'roundtrip'; } },
    el('option', { value: 'oneway', selected: q.trip !== 'roundtrip' }, 'One Way'), el('option', { value: 'roundtrip', selected: q.trip === 'roundtrip' }, 'Round Trip'));
  const from = el('select', { name: 'from', id: 'from' }, options(q.from || 'ATL'));
  const to = el('select', { name: 'to', id: 'to' }, options(q.to || 'JFK'));
  const date = el('input', { type: 'date', name: 'date', id: 'date', value: q.date || addDays(today(), 1), required: true });
  const ret = el('input', { type: 'date', name: 'ret', id: 'ret', value: q.ret || '' });
  const retBox = el('label', { class: 'field', hidden: q.trip !== 'roundtrip' }, 'Return', ret);
  const adults = el('select', { name: 'adults', id: 'adults' }, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => el('option', { value: n, selected: String(n) === String(q.adults || 1) }, n)));
  const children = el('select', { name: 'children', id: 'children' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: n, selected: String(n) === String(q.children || 0) }, n)));
  const refundable = el('input', { type: 'checkbox', name: 'refundable', id: 'refundable', checked: q.refundable === '1' });
  return el('form', { class: 'search-card', id: 'search-form', 'aria-label': 'Book a trip', onsubmit: e => {
    e.preventDefault();
    if (from.value === to.value) return showError(Error('Choose two different airports.'));
    if (!validDate(date.value)) return showError(Error('Enter a departure date as month, day and a four-digit year.'));
    if (date.value < today()) return showError(Error('Choose a departure date from today on.'));
    if (trip.value === 'roundtrip') {
      if (!validDate(ret.value)) return showError(Error('Enter a return date as month, day and a four-digit year.'));
      if (ret.value < date.value) return showError(Error('The return date cannot be before the departure date.'));
    }
    if (Number(adults.value) + Number(children.value) > 9) return showError(Error('Up to 9 passengers can travel on one booking.'));
    location.hash = '#/results?' + qs({ trip: trip.value, from: from.value, to: to.value, date: date.value, ret: trip.value === 'roundtrip' ? ret.value : '', adults: adults.value, children: children.value, refundable: refundable.checked ? '1' : '' });
  } },
  el('div', { class: 'search-grid' },
    el('label', { class: 'field' }, 'Trip', trip),
    el('label', { class: 'field' }, 'From', from),
    el('button', { type: 'button', class: 'swap', 'aria-label': 'Swap airports', onclick: () => { const v = from.value; from.value = to.value; to.value = v; saveDraft(); } }, 'Swap'),
    el('label', { class: 'field' }, 'To', to),
    el('label', { class: 'field' }, 'Depart', date),
    retBox,
    el('label', { class: 'field small' }, 'Adults', adults),
    el('label', { class: 'field small' }, 'Children (2 to 11)', children)),
  el('div', { class: 'search-foot' },
    el('label', { class: 'check' }, refundable, ' Refundable fares only'),
    el('button', { class: 'btn primary find', type: 'submit' }, 'Find Flights')));
}

// ---------------------------------------------------------------- pages
const pages = {
  async home(q) {
    const acct = state.account;
    const upcoming = (await call(T('bookings.list'), { status: 'active' })).bookings;
    return el('div', {},
      el('section', { class: 'hero' },
        el('div', { class: 'hero-photo', role: 'img', 'aria-label': 'Photo not included' }, el('span', { class: 'photo-gap' }, 'Photo not included')),
        el('div', { class: 'hero-search' }, el('h1', { class: 'page-title' }, 'Book a trip'), searchForm(q))),
      el('section', { class: 'tiles' },
        el('article', { class: 'tile' }, el('h2', {}, 'My Trips'), el('p', {}, upcoming.length ? `You have ${upcoming.length} upcoming ${upcoming.length === 1 ? 'trip' : 'trips'}.` : 'No upcoming trips.'), link('#/trips', 'View My Trips', 'btn')),
        el('article', { class: 'tile' }, el('h2', {}, 'Heronwing Miles'), el('p', {}, `${milesWords(acct.account.miles_balance)} and ${money(acct.account.travel_credit_cents)} in travel credit.`), link('#/account', 'View account', 'btn')),
        el('article', { class: 'tile' }, el('h2', {}, 'Flight Status'), el('p', {}, 'Check the schedule of a flight by its number or by route.'), link('#/status', 'Check Flight Status', 'btn'))));
  },

  async results(q) {
    const roundtrip = q.trip === 'roundtrip';
    const leg = roundtrip && q.leg === 'ret' ? 'ret' : 'out';
    const adults = Number(q.adults || 1), children = Number(q.children || 0);
    const from = leg === 'ret' ? q.to : q.from, to = leg === 'ret' ? q.from : q.to, date = leg === 'ret' ? q.ret : q.date;
    const modify = el('details', { class: 'modify', open: true }, el('summary', {}, 'Modify search'), searchForm(q));
    const problem = !from || !to || !airport(from) || !airport(to) ? 'Choose where you are flying from and to.'
      : from === to ? 'Choose two different airports.'
      : !validDate(date) ? 'Enter a valid travel date with a four-digit year.'
      : roundtrip && (!validDate(q.ret) || q.ret < q.date) ? 'The return date cannot be before the departure date.'
      : !(adults >= 1 && adults <= 9 && children >= 0 && adults + children <= 9) ? 'Up to 9 passengers can travel on one booking.' : null;
    if (problem) return el('div', {}, head('Find flights'), el('p', { class: 'notice warn', id: 'search-problem' }, problem), modify);
    const res = await call(T('flights.search'), { from_code: from, to_code: to, date, adults, children, ...(q.refundable === '1' ? { refundable_only: true } : {}) });
    const party = adults + children;
    const dayLink = n => {
      const next = addDays(date, n);
      if (next < today()) return el('span', { class: 'btn small off', 'aria-disabled': 'true', title: 'Earlier dates have passed' }, 'Previous day');
      const target = leg === 'ret' ? { ...q, ret: next } : { ...q, date: next, ...(roundtrip && q.ret < next ? { ret: next } : {}) };
      return link('#/results?' + qs(target), n < 0 ? 'Previous day' : 'Next day', 'btn small');
    };
    const outPick = leg === 'ret' ? { flight: q.of, cabin: q.oc } : null;
    const cards = res.flights.map(f => {
      const cancelled = f.flight_status === 'cancelled';
      const cells = CABINS.map(([id, label]) => {
        const fare = f.fares.find(x => x.product_id === id);
        if (!fare) return el('div', { class: 'fare-cell none' }, el('span', { class: 'cabin' }, label), el('span', { class: 'meta' }, 'Not offered'));
        if (fare.sold_out) return el('div', { class: 'fare-cell' }, el('span', { class: 'cabin' }, label), el('span', { class: 'sold' }, 'Sold out'));
        const body = [el('span', { class: 'cabin' }, label), el('strong', {}, moneyShort(fare.adult_total_cents)),
          party > 1 ? el('small', {}, `${moneyShort(fare.party_total_cents)} for ${party} travelers`) : null,
          el('small', {}, 'or ' + milesWords(fare.miles_price)),
          fare.seats_left ? el('small', { class: 'left' }, `${fare.seats_left} left at this price`) : null];
        if (cancelled) return el('div', { class: 'fare-cell' }, el('span', { class: 'fare-btn off' }, ...body));
        const target = roundtrip && leg === 'out'
          ? '#/results?' + qs({ ...q, leg: 'ret', of: f.flight_number, oc: id })
          : '#/book?' + qs(roundtrip ? { trip: 'roundtrip', from: q.from, to: q.to, date: q.date, ret: q.ret, of: q.of, oc: q.oc, rf: f.flight_number, rc: id, adults, children }
            : { trip: 'oneway', from: q.from, to: q.to, date: q.date, of: f.flight_number, oc: id, adults, children });
        return el('div', { class: 'fare-cell' }, el('a', { class: 'fare-btn', href: target, 'aria-label': `${label} on ${f.flight_number}, ${moneyShort(fare.party_total_cents)} total` }, ...body));
      });
      return el('article', { class: 'flight-card' + (cancelled ? ' cancelled' : ''), 'data-flight': f.flight_number },
        el('div', { class: 'flight-tags' }, f.lowest_fare ? el('span', { class: 'tag low' }, 'Lowest Fare') : null, el('span', { class: 'tag stops' }, f.stops ? `${f.stops} Stop` : 'Nonstop')),
        el('div', { class: 'flight-main' },
          el('div', { class: 'flight-times' },
            el('div', { class: 'flight-no' }, f.flight_number, el('span', { class: 'meta' }, ' | ', durationOf(f), f.aircraft ? ' | ' + f.aircraft : '')),
            el('div', { class: 'time-line' }, el('strong', {}, hhmm(f.depart_local)), el('span', { class: 'dur' }, stopsWords(f)), el('strong', {}, arrival(f))),
            el('div', { class: 'meta codes' }, el('span', {}, f.from_code), el('span', {}, f.to_code)),
            flightBadge(f)),
          el('div', { class: 'fare-grid' }, cells)));
    });
    const title = roundtrip ? (leg === 'out' ? `Select departing flight: ${from} to ${to}` : `Select return flight: ${from} to ${to}`) : `One Way ${from} to ${to}`;
    return el('div', {},
      el('section', { class: 'results-head' }, el('h1', { class: 'page-title' }, title),
        el('p', { class: 'meta' }, `${dateWords(date)} | ${pax(adults, children)}${q.refundable === '1' ? ' | Refundable fares only' : ''}`),
        outPick ? el('p', { class: 'notice ok', id: 'chosen-out' }, `Departing flight chosen: ${outPick.flight}, ${CABIN_NAME[outPick.cabin] || ''} on ${dateWords(q.date)}. `, link('#/results?' + qs({ ...q, leg: '', of: '', oc: '' }), 'Change departing flight')) : null,
        el('div', { class: 'day-nav' }, dayLink(-1), el('strong', {}, dateWords(date, { weekday: 'long', month: 'long', day: 'numeric' })), dayLink(1)),
        el('details', { class: 'modify' }, el('summary', {}, 'Modify search'), searchForm(q))),
      res.flights.length
        ? el('section', { id: 'results', 'aria-label': 'Flights' }, cards)
        : el('p', { class: 'notice', id: 'no-flights' }, `No flights found from ${cityName(from)} (${from}) to ${cityName(to)} (${to}) on ${dateWords(date)}. Try another date.`),
      el('p', { class: 'meta' }, 'Fares are per adult, one way, including taxes and fees. Children pay 85% of the adult fare. Miles prices are for all travelers.'));
  },

  async book(q) {
    const roundtrip = q.trip === 'roundtrip';
    const adults = Number(q.adults || 1), children = Number(q.children || 0);
    if (!(adults >= 1 && adults + children <= 9) || !validDate(q.date) || (roundtrip && !validDate(q.ret))) return el('p', { class: 'notice' }, 'This trip is no longer available. ', link('#/', 'Start a new search'));
    const legs = [{ dir: 'Departing', from: q.from, to: q.to, date: q.date, flight: q.of, cabin: q.oc }];
    if (roundtrip) legs.push({ dir: 'Return', from: q.to, to: q.from, date: q.ret, flight: q.rf, cabin: q.rc });
    for (const l of legs) {
      const found = (await call(T('flights.search'), { from_code: l.from, to_code: l.to, date: l.date, adults, children })).flights.find(f => f.flight_number === l.flight);
      l.offer = found; l.fare = found && found.fares.find(x => x.product_id === l.cabin);
      if (!found || found.flight_status === 'cancelled') return el('p', { class: 'notice' }, `${l.dir} flight ${l.flight || ''} is no longer available. `, link('#/', 'Start a new search'));
      if (!l.fare || l.fare.sold_out) return el('p', { class: 'notice' }, `${CABIN_NAME[l.cabin] || 'This cabin'} is sold out on ${l.flight}. `, link('#/', 'Start a new search'));
    }
    const acct = state.account, travelers = acct.travelers;
    const total = legs.reduce((s, l) => s + l.fare.party_total_cents, 0);
    const totalMiles = legs.reduce((s, l) => s + l.fare.miles_price, 0);
    const paxRows = [], paxFields = [];
    for (let i = 0; i < adults + children; i++) {
      const type = i < adults ? 'adult' : 'child';
      const f = {
        type,
        first: el('input', { type: 'text', name: `p${i}_first`, maxlength: 60, autocomplete: 'given-name', 'aria-label': `Passenger ${i + 1} first name` }),
        last: el('input', { type: 'text', name: `p${i}_last`, maxlength: 60, autocomplete: 'family-name', 'aria-label': `Passenger ${i + 1} last name` }),
        dob: el('input', { type: 'date', name: `p${i}_dob`, 'aria-label': `Passenger ${i + 1} date of birth` }),
        gender: el('select', { name: `p${i}_gender`, 'aria-label': `Passenger ${i + 1} gender` }, el('option', { value: '' }, 'Choose'), ['Female', 'Male', 'Unspecified'].map(g => el('option', { value: g }, g))),
        loyalty: el('input', { type: 'text', name: `p${i}_loyalty`, maxlength: 20, 'aria-label': `Passenger ${i + 1} Heronwing Miles number (optional)` }),
      };
      const fill = t => { f.first.value = t.first_name; f.last.value = t.last_name; f.dob.value = t.dob; f.gender.value = t.gender; f.loyalty.value = t.loyalty_number || ''; };
      const saved = travelers.filter(t => t.passenger_type === type);
      const pick = el('select', { 'data-nosave': 'true', 'aria-label': `Saved traveler for passenger ${i + 1}`, onchange: e => { const t = saved.find(x => x.profile_id === e.target.value); if (t) { fill(t); saveDraft(); } } },
        el('option', { value: '' }, 'Choose a saved traveler'), saved.map(t => el('option', { value: t.profile_id }, `${t.first_name} ${t.last_name}`)));
      if (i === 0) { const holder = travelers.find(t => t.account_holder && t.passenger_type === type); if (holder) fill(holder); }
      paxFields.push(f);
      paxRows.push(el('div', { class: 'pax-block', 'data-pax': i + 1 },
        el('h3', {}, `Passenger ${i + 1}: ${type === 'adult' ? 'Adult' : 'Child (2 to 11)'}`), saved.length ? el('label', { class: 'field' }, 'Saved travelers', pick) : null,
        el('div', { class: 'pax-grid' }, el('label', { class: 'field' }, 'First name', f.first), el('label', { class: 'field' }, 'Last name', f.last),
          el('label', { class: 'field' }, 'Date of birth', f.dob), el('label', { class: 'field' }, 'Gender', f.gender),
          el('label', { class: 'field' }, 'Heronwing Miles number (optional)', f.loyalty))));
    }
    const credit = acct.account.travel_credit_cents, milesBal = acct.account.miles_balance;
    const order = [...acct.preferences.payment_order, ...['card', 'travel_credit', 'miles'].filter(m => !acct.preferences.payment_order.includes(m))];
    const usable = m => m === 'card' || (m === 'travel_credit' ? credit > 0 : milesBal >= totalMiles);
    const chosen = order.find(usable) || 'card';
    const needsCard = m => m === 'card' || (m === 'travel_credit' && total > credit);
    const words = {
      card: ['Credit or debit card (simulated, no charge is made)', null],
      travel_credit: ['Travel credit, then card for the rest', credit > 0 ? ` (balance ${money(credit)}; ${total > credit ? `card pays ${money(total - credit)}` : 'covers this trip'})` : ' (no travel credit on this account)'],
      miles: ['Heronwing Miles', ` (balance ${milesWords(milesBal)}; this trip ${milesWords(totalMiles)})`],
    };
    const cardBox = el('div', { class: 'card-box', hidden: !needsCard(chosen) });
    const radios = order.map(m => el('label', { class: 'radio' }, el('input', { type: 'radio', name: 'payment', value: m, checked: m === chosen, onchange: () => { cardBox.hidden = !needsCard(m); } }), words[m][0], words[m][1] ? el('small', {}, words[m][1]) : null));
    const card = cardFields(acct.account.name);
    cardBox.append(...card.nodes);
    const email = el('input', { type: 'email', name: 'email', value: acct.account.email, maxlength: 120 });
    const phone = el('input', { type: 'tel', name: 'phone', maxlength: 30 });
    const priceRows = legs.map(l => el('tr', {}, el('td', {}, `${l.dir}: ${l.offer.flight_number}, ${l.fare.name}`, el('small', {}, `${adults} x adult at ${money(l.fare.adult_total_cents)}${children ? `, ${children} x child at ${money(l.fare.child_total_cents)}` : ''}`)), el('td', {}, money(l.fare.party_total_cents))));
    return el('div', { class: 'checkout' },
      head('Trip summary and passengers'),
      el('section', { class: 'panel summary', id: 'trip-summary' },
        legs.map(l => el('div', { class: 'leg' }, el('h2', {}, `${l.dir}: ${dateWords(l.date)}`),
          el('p', {}, `${hhmm(l.offer.depart_local)} ${cityName(l.from)} (${l.from}) to ${arrival(l.offer)} ${cityName(l.to)} (${l.to}), ${durationOf(l.offer)}, ${stopsWords(l.offer)}`, ' ', flightBadge(l.offer)),
          el('p', { class: 'meta' }, `${l.offer.flight_number}, ${l.fare.name}: ${l.fare.rule_label}.`))),
        el('table', { class: 'price' }, el('tbody', {}, priceRows,
          el('tr', { class: 'total' }, el('td', {}, `Total for ${pax(adults, children)}`), el('td', {}, money(total))),
          el('tr', {}, el('td', { class: 'meta' }, 'Taxes and fees included'), el('td', { class: 'meta' }, 'or ' + milesWords(totalMiles)))))),
      el('form', { class: 'panel form', id: 'book-form', 'aria-label': 'Passengers and payment', novalidate: true, onsubmit: e => {
        e.preventDefault();
        const passengers = [];
        for (const [i, f] of paxFields.entries()) {
          const n = i + 1;
          if (!f.first.value.trim() || !f.last.value.trim()) return showError(Error(`Enter a first and last name for passenger ${n}.`));
          if (!validDate(f.dob.value) || f.dob.value > today()) return showError(Error(`Enter a date of birth for passenger ${n} as month, day and a four-digit year.`));
          if (!f.gender.value) return showError(Error(`Choose a gender for passenger ${n}.`));
          passengers.push({ pax_type: f.type, first_name: f.first.value.trim(), last_name: f.last.value.trim(), dob: f.dob.value, gender: f.gender.value, loyalty_number: f.loyalty.value.trim() || null });
        }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.value.trim())) return showError(Error('Enter an email address such as name@example.com.'));
        const method = (main.querySelector('input[name=payment]:checked') || {}).value;
        if (!method) return showError(Error('Choose how to pay.'));
        const args = {
          trip_type: roundtrip ? 'roundtrip' : 'oneway',
          outbound: { from_code: legs[0].from, to_code: legs[0].to, date: legs[0].date, flight_number: legs[0].offer.flight_number, fare_product_id: legs[0].cabin },
          return_leg: roundtrip ? { from_code: legs[1].from, to_code: legs[1].to, date: legs[1].date, flight_number: legs[1].offer.flight_number, fare_product_id: legs[1].cabin } : null,
          adults, children, passengers, contact_email: email.value.trim(), payment_method: method,
        };
        if (phone.value.trim()) args.contact_phone = phone.value.trim();
        if (needsCard(method)) { const c = card.read(); if (c.error) return showError(Error(c.error)); Object.assign(args, c.args); }
        write(T('bookings.create'), args, r => `Booked. Your confirmation number is ${r.booking.code}.`, r => '#/confirmation?' + qs({ code: r.booking.code }));
      } },
      el('fieldset', {}, el('legend', {}, 'Passengers'), paxRows),
      el('fieldset', {}, el('legend', {}, 'Contact'), el('div', { class: 'pax-grid' }, el('label', { class: 'field' }, 'Email', email), el('label', { class: 'field' }, 'Phone (optional)', phone))),
      el('fieldset', {}, el('legend', {}, 'Payment'), radios, cardBox),
      el('button', { class: 'btn primary', type: 'submit', 'data-write': 'create' }, 'Complete Purchase')));
  },

  async confirmation(q) {
    const b = (await call(T('bookings.list'))).bookings.find(x => x.code === q.code);
    if (!b) return el('p', { class: 'notice' }, 'Trip not found. ', link('#/trips', 'Go to My Trips'));
    return el('div', {}, head('Your trip is booked'), el('p', { class: 'notice ok', id: 'confirmation' }, 'Confirmation number ', el('strong', { class: 'code' }, b.code)), tripCard(b, true),
      el('p', {}, link('#/trips', 'Go to My Trips', 'btn'), ' ', link('#/', 'Book another trip', 'btn')));
  },

  async trips(q) {
    const list = (await call(T('bookings.list'))).bookings;
    let found = null;
    if (q.code && q.last) found = (await call(T('bookings.find'), { code: q.code.slice(0, 10), last_name: q.last.slice(0, 60) })).booking;
    const code = el('input', { type: 'text', name: 'code', value: q.code || '', maxlength: 10, autocomplete: 'off' });
    const last = el('input', { type: 'text', name: 'last', value: q.last || '', maxlength: 60 });
    const lookup = el('form', { class: 'panel lookup', id: 'lookup-form', 'aria-label': 'Find your trip', novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (!code.value.trim() || !last.value.trim()) return showError(Error('Enter a confirmation number and a last name.'));
      const target = '#/trips?' + qs({ code: code.value.trim().toUpperCase(), last: last.value.trim() });
      if (target === location.hash) render(); else location.hash = target;
    } }, el('h2', {}, 'Find your trip'), el('div', { class: 'row' }, el('label', { class: 'field' }, 'Confirmation number', code), el('label', { class: 'field' }, 'Last name', last), el('button', { class: 'btn primary', type: 'submit' }, 'Find Trip')),
    q.code && q.last ? (found ? el('div', { id: 'lookup-result' }, tripCard(found, true)) : el('p', { class: 'notice warn', id: 'lookup-result' }, 'No trip matches that confirmation number and last name.')) : null);
    const upcoming = list.filter(b => b.status === 'active').sort((a, b) => (a.segments[0].date + a.segments[0].depart_local).localeCompare(b.segments[0].date + b.segments[0].depart_local));
    const past = list.filter(b => b.status !== 'active');
    return el('div', {}, head('My Trips'), lookup,
      el('section', { id: 'upcoming' }, el('h2', {}, 'Upcoming trips'), upcoming.length ? upcoming.map(b => tripCard(b, true)) : el('p', { class: 'meta' }, 'No upcoming trips.')),
      el('section', { id: 'past' }, el('h2', {}, 'Past and cancelled trips'), past.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'list' },
        el('thead', {}, el('tr', {}, ['Date', 'Route', 'Flights', 'Cabin', 'Travelers', 'Paid', 'Status', 'Confirmation'].map(h => el('th', {}, h)))),
        el('tbody', {}, past.map(b => { const s = b.segments[0]; return el('tr', { 'data-code': b.code },
          el('td', { 'data-label': 'Date' }, dateWords(s.date)), el('td', { 'data-label': 'Route' }, b.segments.map(x => `${x.from_code} to ${x.to_code}`).join(', ')),
          el('td', { 'data-label': 'Flights' }, b.segments.map(x => x.flight_number).join(', ')), el('td', { 'data-label': 'Cabin' }, [...new Set(b.segments.map(x => x.fare_product_name))].join(', ')),
          el('td', { 'data-label': 'Travelers' }, pax(b.adults, b.children)), el('td', { 'data-label': 'Paid' }, paid(b)),
          el('td', { 'data-label': 'Status' }, STATUS_WORDS[b.status]), el('td', { 'data-label': 'Confirmation' }, b.code)); })))) : el('p', { class: 'meta' }, 'No past trips.')));
  },

  async cancel(q) {
    const b = (await call(T('bookings.list'))).bookings.find(x => x.code === q.code);
    if (!b) return el('p', { class: 'notice' }, 'Trip not found. ', link('#/trips', 'Go to My Trips'));
    const blocked = blockedReason(b);
    if (blocked) return el('div', {}, head('Cancel trip'), el('p', { class: 'notice', id: 'cannot' }, blocked, ' ', link('#/trips', 'Back to My Trips')), tripCard(b, false));
    const r = (await call(T('bookings.cancel_preview'), { booking_id: b.id })).preview;
    const line = (label, value, id) => value ? el('tr', { id }, el('td', {}, label), el('td', {}, value)) : null;
    return el('div', {}, head('Cancel trip'), tripCard(b, false),
      el('section', { class: 'panel', id: 'refund-preview' }, el('h2', {}, 'Your refund'),
        r.refund_basis === 'airline_cancellation' ? el('p', { class: 'notice warn' }, 'Heronwing cancelled a flight on this trip, so the whole trip is refunded to your original form of payment.')
          : r.refund_basis === 'schedule_change' ? el('p', { class: 'notice warn' }, 'A flight on this trip had a significant schedule change, so the whole trip is refunded to your original form of payment.') : null,
        el('div', { class: 'table-wrap' }, el('table', { class: 'list' },
          el('thead', {}, el('tr', {}, ['Flight', 'Route', 'Cabin', 'Refund', 'Value'].map(h => el('th', {}, h)))),
          el('tbody', {}, r.lines.map(x => el('tr', {}, el('td', { 'data-label': 'Flight' }, x.flight_number), el('td', { 'data-label': 'Route' }, x.route), el('td', { 'data-label': 'Cabin' }, x.fare_product_name),
            el('td', { 'data-label': 'Refund' }, x.outcome), el('td', { 'data-label': 'Value' }, x.amount_miles ? milesWords(x.amount_miles) : money(x.amount_cents))))))),
        el('table', { class: 'price' }, el('tbody', {},
          line(`Back to your card${r.card_last4 ? ' ending ' + r.card_last4 : ''}`, r.card_refund_cents && money(r.card_refund_cents), 'refund-card'),
          line('Back to your travel credit', r.travel_credit_restored_cents && money(r.travel_credit_restored_cents), 'refund-credit-restored'),
          line('Issued as travel credit', r.travel_credit_issued_cents && money(r.travel_credit_issued_cents), 'refund-credit-issued'),
          line('Miles back to Heronwing Miles', r.miles_returned && milesWords(r.miles_returned), 'refund-miles'),
          line('Miles earned on this trip removed', r.miles_clawed_back && milesWords(r.miles_clawed_back), 'refund-clawback'),
          r.card_refund_cents || r.travel_credit_restored_cents || r.travel_credit_issued_cents || r.miles_returned ? null : el('tr', {}, el('td', {}, 'No refund is due.'), el('td', {})))),
        el('button', { class: 'btn danger', type: 'button', 'data-write': 'cancel', onclick: () => write(T('bookings.cancel'), { booking_id: b.id }, x => `Trip ${b.code} cancelled. ${x.preview.summary}`, () => '#/trips') }, 'Cancel this trip'),
        ' ', link('#/trips', 'Keep this trip')));
  },

  async change(q) {
    const b = (await call(T('bookings.list'))).bookings.find(x => x.code === q.code);
    if (!b) return el('p', { class: 'notice' }, 'Trip not found. ', link('#/trips', 'Go to My Trips'));
    const blocked = blockedReason(b, 'changed');
    if (blocked) return el('div', {}, head('Change flight'), el('p', { class: 'notice', id: 'cannot' }, blocked, ' ', link('#/trips', 'Back to My Trips')), tripCard(b, false));
    const segs = b.segments.filter(s => s.status !== 'cancelled');
    const seg = segs.find(s => s.id === 'seg-' + (q.seg || '1')) || segs[0];
    const date = validDate(q.date) ? q.date : seg.date;
    const segPick = segs.length > 1 ? el('div', { class: 'seg-pick', role: 'group', 'aria-label': 'Flight to change' }, segs.map(s =>
      link('#/trips/change?' + qs({ code: b.code, seg: s.id.slice(4) }), `${legName(s)}: ${s.from_code} to ${s.to_code}, ${dateWords(s.date)}`, 'btn small' + (s.id === seg.id ? ' on' : '')))) : null;
    const dateInput = el('input', { type: 'date', name: 'new_date', value: date });
    const dateForm = el('form', { class: 'filters', novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (!validDate(dateInput.value)) return showError(Error('Enter a travel date as month, day and a four-digit year.'));
      if (dateInput.value < today()) return showError(Error('Choose a date from today on.'));
      location.hash = '#/trips/change?' + qs({ code: b.code, seg: seg.id.slice(4), date: dateInput.value });
    } }, el('label', { class: 'field' }, 'New travel date', dateInput), el('button', { class: 'btn', type: 'submit' }, 'Show flights'));
    let o;
    try { o = await call(T('bookings.change_options'), { booking_id: b.id, segment_id: seg.id, new_date: date }); }
    catch (e) { if (e.code) return el('div', {}, head('Change flight'), tripCard(b, false), segPick, el('p', { class: 'notice warn', id: 'cannot' }, e.message), dateForm); throw e; }
    const miles = b.payment_method === 'miles';
    const card = cardFields(state.account.account.name);
    const diffText = x => o.free_change || (x.diff_cents === 0 && x.diff_miles === 0) ? 'No difference'
      : miles ? (x.diff_miles > 0 ? `${milesWords(x.diff_miles)} more` : `${milesWords(-x.diff_miles)} back`)
      : x.diff_cents > 0 ? `${money(x.diff_cents)} more, paid by card` : `${money(-x.diff_cents)} back as travel credit`;
    const rows = o.options.map(x => { const f = x.offer; return el('tr', { 'data-flight': f.flight_number },
      el('td', { 'data-label': 'Flight' }, `${hhmm(f.depart_local)} to ${arrival(f)}`, el('div', { class: 'meta' }, `${f.flight_number}, ${stopsWords(f)}`)),
      el('td', { 'data-label': 'New fare' }, money(x.new_total_cents)), el('td', { 'data-label': 'Difference' }, diffText(x)),
      el('td', {}, el('button', { class: 'btn small', type: 'button', 'data-write': 'change', 'aria-label': `Change to ${f.flight_number} at ${hhmm(f.depart_local)}`, onclick: () => {
        const args = { booking_id: b.id, segment_id: seg.id, new_date: date, new_flight_number: f.flight_number };
        const typed = card.typed();
        const needs = !o.free_change && ((!miles && x.diff_cents > 0) || (miles && x.diff_miles > state.account.account.miles_balance));
        if (needs && !typed) return showError(Error(miles ? `Your miles do not cover the ${milesWords(x.diff_miles)} difference. Enter a card to pay it.` : `Enter a card to pay the fare difference of ${money(x.diff_cents)}.`));
        if (needs || typed) { const c = card.read(); if (c.error) return showError(Error(c.error)); if (needs) Object.assign(args, c.args); }
        write(T('bookings.change'), args, r => `Trip ${b.code} changed to ${f.flight_number} on ${dateWords(date)}. ${settledWords(r)}`, () => '#/trips');
      } }, 'Choose'))); });
    const anyCard = !o.free_change && o.options.some(x => miles ? x.diff_miles > state.account.account.miles_balance : x.diff_cents > 0);
    return el('div', {}, head('Change flight'), tripCard(b, false), segPick,
      el('p', { class: 'meta' }, `Changing ${legName(seg).toLowerCase()} flight ${seg.flight_number}, ${seg.from_code} to ${seg.to_code}, ${dateWords(seg.date)}, ${o.fare_product_name}. You keep the same cabin.`),
      o.free_change ? el('p', { class: 'notice warn', id: 'free-change' }, seg.status === 'cancelled_by_airline' ? 'Heronwing cancelled this flight. You can move to another flight at no charge.' : 'This flight had a significant schedule change. You can move to another flight at no charge.') : null,
      dateForm,
      anyCard ? el('fieldset', { class: 'panel form', id: 'change-card' }, el('legend', {}, 'Card for a fare difference'), el('p', { class: 'meta' }, 'Only charged if the flight you choose costs more than what you paid.'), card.nodes) : null,
      el('h2', {}, `Flights on ${dateWords(date)}`),
      rows.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'list', id: 'change-options' },
        el('thead', {}, el('tr', {}, ['Flight', 'New fare (all travelers)', miles ? 'Miles difference' : 'Fare difference', ''].map(h => el('th', {}, h)))), el('tbody', {}, rows)))
        : el('p', { class: 'notice', id: 'no-options' }, `No other ${o.fare_product_name} flights from ${seg.from_code} to ${seg.to_code} can be booked on this date. Try another date.`));
  },

  async status(q) {
    const mode = q.mode === 'route' ? 'route' : 'number';
    const date = validDate(q.date) ? q.date : today();
    const tabs = el('div', { class: 'seg-pick', role: 'group', 'aria-label': 'Search by' },
      link('#/status?' + qs({ mode: 'number' }), 'Flight number', 'btn small' + (mode === 'number' ? ' on' : '')), link('#/status?' + qs({ mode: 'route' }), 'Route', 'btn small' + (mode === 'route' ? ' on' : '')));
    const dateInput = el('input', { type: 'date', name: 'date', value: date });
    let form, result = null;
    if (mode === 'number') {
      const num = el('input', { type: 'text', name: 'flight', value: q.flight || '', maxlength: 40, placeholder: 'HWA 2420' });
      form = el('form', { class: 'panel lookup', id: 'status-form', novalidate: true, onsubmit: e => {
        e.preventDefault();
        let n = num.value.trim().toUpperCase().replace(/\s+/g, ' ');
        if (/^\d{1,4}$/.test(n)) n = 'HWA ' + n;
        if (!/^HWA ?\d{1,4}$/.test(n)) return showError(Error('Enter a flight number such as HWA 2420.'));
        if (!validDate(dateInput.value)) return showError(Error('Enter a date as month, day and a four-digit year.'));
        location.hash = '#/status?' + qs({ mode: 'number', flight: n.replace(/^HWA ?/, 'HWA '), date: dateInput.value });
      } }, el('div', { class: 'row' }, el('label', { class: 'field' }, 'Flight number', num), el('label', { class: 'field' }, 'Date', dateInput), el('button', { class: 'btn primary', type: 'submit' }, 'Check Status')));
      if (q.flight) {
        const s = await call(T('flights.status'), { flight_number: q.flight.slice(0, 40), date });
        result = s.found ? statusCard(s) : el('p', { class: 'notice warn', id: 'status-result' }, `No flight ${q.flight} found on ${dateWords(date)}.`);
      }
    } else {
      const options = sel => state.catalog.airports.map(a => el('option', { value: a.code, selected: a.code === sel }, `${a.city} (${a.code})`));
      const from = el('select', { name: 'from' }, options(q.from || 'ATL')), to = el('select', { name: 'to' }, options(q.to || 'JFK'));
      form = el('form', { class: 'panel lookup', id: 'status-form', novalidate: true, onsubmit: e => {
        e.preventDefault();
        if (from.value === to.value) return showError(Error('Choose two different airports.'));
        if (!validDate(dateInput.value)) return showError(Error('Enter a date as month, day and a four-digit year.'));
        location.hash = '#/status?' + qs({ mode: 'route', from: from.value, to: to.value, date: dateInput.value });
      } }, el('div', { class: 'row' }, el('label', { class: 'field' }, 'From', from), el('label', { class: 'field' }, 'To', to), el('label', { class: 'field' }, 'Date', dateInput), el('button', { class: 'btn primary', type: 'submit' }, 'Check Status')));
      if (q.from && q.to && q.from !== q.to) {
        const flights = (await call(T('flights.search'), { from_code: q.from, to_code: q.to, date, adults: 1, children: 0 })).flights;
        result = flights.length ? el('section', { id: 'status-result' }, el('p', { class: 'meta' }, 'Flights that have not yet departed.'), flights.map(f => statusCard({ ...f, found: true, duration_label: f.duration_label })))
          : el('p', { class: 'notice warn', id: 'status-result' }, `No flights from ${q.from} to ${q.to} still to depart on ${dateWords(date)}.`);
      }
    }
    return el('div', {}, head('Flight Status'), tabs, form, result,
      el('p', { class: 'meta' }, 'Shows the scheduled times and any schedule change or cancellation. Gate, terminal and live position are not shown on this site.'));
  },

  async account() {
    const a = state.account, p = a.preferences;
    const sign = (n, f) => n ? (n > 0 ? '+' : '-') + f(Math.abs(n)) : '';
    return el('div', {}, head('Heronwing Miles account'),
      el('section', { class: 'tiles' },
        el('article', { class: 'tile' }, el('h2', {}, a.account.name), el('p', {}, `Member number ${a.account.member_number}`), el('p', { class: 'meta' }, a.account.email)),
        el('article', { class: 'tile', id: 'miles-balance' }, el('h2', {}, 'Miles'), el('p', { class: 'big' }, a.account.miles_balance.toLocaleString('en-US')), el('p', { class: 'meta' }, 'Earn 5 miles per $1 of fare on paid trips. Award prices are shown with each fare.')),
        el('article', { class: 'tile', id: 'credit-balance' }, el('h2', {}, 'Travel credit'), el('p', { class: 'big' }, money(a.account.travel_credit_cents)))),
      el('section', { class: 'panel' }, el('h2', {}, 'Travel preferences'), el('dl', { class: 'prefs' },
        el('dt', {}, 'Preferred cabin'), el('dd', {}, CABIN_NAME[p.cabin] || 'No preference'),
        el('dt', {}, 'Departure time'), el('dd', {}, p.departure_window ? `${hhmm(p.departure_window.start)} to ${hhmm(p.departure_window.end)}` : 'Any time'),
        el('dt', {}, 'Pay with'), el('dd', {}, p.payment_order.map(m => PAY_SHORT[m]).join(', then ')))),
      el('section', { class: 'panel' }, el('h2', {}, 'Saved travelers'), el('ul', { class: 'travelers' }, a.travelers.map(t => el('li', {}, `${t.first_name} ${t.last_name}`, ' ',
        el('span', { class: 'meta' }, t.passenger_type === 'adult' ? 'Adult' : 'Child', `, born ${dateWords(t.dob, { month: 'short', day: 'numeric', year: 'numeric' })}`, t.loyalty_number ? `, member ${t.loyalty_number}` : '', t.account_holder ? ', account holder' : ''))))),
      el('section', {}, el('h2', {}, 'Account activity'), el('div', { class: 'table-wrap' }, el('table', { class: 'list', id: 'ledger' },
        el('thead', {}, el('tr', {}, ['Date', 'Activity', 'Details', 'Miles', 'Travel credit', 'Card', 'Miles after', 'Credit after'].map(h => el('th', {}, h)))),
        el('tbody', {}, a.ledger.map(e => el('tr', {},
          el('td', { 'data-label': 'Date' }, atWords(e.created_at)), el('td', { 'data-label': 'Activity' }, LEDGER_WORDS[e.kind] || 'Account change'), el('td', { 'data-label': 'Details' }, e.description),
          el('td', { 'data-label': 'Miles' }, sign(e.miles_change, n => n.toLocaleString('en-US'))),
          el('td', { 'data-label': 'Travel credit' }, sign(e.travel_credit_change_cents, money)),
          el('td', { 'data-label': 'Card' }, e.card_cents ? (e.card_cents > 0 ? 'Charged ' : 'Refunded ') + money(Math.abs(e.card_cents)) : ''),
          el('td', { 'data-label': 'Miles after' }, e.miles_balance_after.toLocaleString('en-US')),
          el('td', { 'data-label': 'Credit after' }, money(e.travel_credit_balance_after)))))))));
  }
};

function cardFields(name) {
  const number = el('input', { type: 'text', inputmode: 'numeric', name: 'card_number', 'data-private': 'true', autocomplete: 'off', maxlength: 25, placeholder: '12 to 19 digits' });
  const expiry = el('input', { type: 'text', name: 'card_expiry', 'data-private': 'true', autocomplete: 'off', maxlength: 5, placeholder: 'MM/YY' });
  const cvv = el('input', { type: 'text', inputmode: 'numeric', name: 'card_cvv', 'data-private': 'true', autocomplete: 'off', maxlength: 4, placeholder: '3 or 4 digits' });
  const holder = el('input', { type: 'text', name: 'card_name', value: name, maxlength: 80 });
  return {
    nodes: [el('div', { class: 'pax-grid' }, el('label', { class: 'field' }, 'Card number (simulated, no charge is made)', number), el('label', { class: 'field' }, 'Expiration', expiry),
      el('label', { class: 'field' }, 'Security code', cvv), el('label', { class: 'field' }, 'Name on card', holder))],
    typed: () => Boolean(number.value.trim() || expiry.value.trim() || cvv.value.trim()),
    read() {
      if (!/^\d{12,19}$/.test(number.value.replace(/[\s-]/g, ''))) return { error: 'Enter a card number of 12 to 19 digits.' };
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry.value.trim())) return { error: 'Enter the card expiration as MM/YY, for example 09/29.' };
      if (!/^\d{3,4}$/.test(cvv.value.trim())) return { error: 'Enter the 3 or 4 digit security code.' };
      return { args: { card_number: number.value.trim(), card_expiry: expiry.value.trim(), card_cvv: cvv.value.trim(), card_name: holder.value.trim() } };
    },
  };
}
function settledWords(r) {
  if (r.settled_by === 'card') return r.diff_miles ? `Your card paid for ${milesWords(r.diff_miles)} you did not have.` : `Your card was charged ${money(r.diff_cents)}.`;
  if (r.settled_by === 'travel_credit') return `${money(-r.diff_cents)} was added to your travel credit.`;
  if (r.settled_by === 'miles') return r.diff_miles > 0 ? `${milesWords(r.diff_miles)} were taken from your balance.` : `${milesWords(-r.diff_miles)} were returned to your balance.`;
  return 'No fare difference was charged.';
}
function blockedReason(b, verb = 'cancelled') {
  if (b.status !== 'active') return `This trip is ${STATUS_WORDS[b.status].toLowerCase()} and cannot be ${verb}.`;
  const nowMs = Date.parse(state.catalog.as_of);
  if (b.segments.some(s => s.status !== 'cancelled' && s.status !== 'cancelled_by_airline' && departs(s.date, s.depart_local) <= nowMs)) return `This trip has started and cannot be ${verb} online.`;
  return null;
}
function paid(b) {
  const parts = [];
  if (b.miles_used) parts.push(milesWords(b.miles_used));
  if (b.travel_credit_used_cents) parts.push(money(b.travel_credit_used_cents) + ' travel credit');
  if (b.card_charged_cents) parts.push(money(b.card_charged_cents) + ' card' + (b.card_last4 ? ' ending ' + b.card_last4 : ''));
  return parts.join(' + ') || money(0);
}
function statusCard(s) {
  const word = s.flight_status === 'cancelled' ? 'Cancelled' : s.flight_status === 'schedule_changed' ? 'Schedule changed' : 'Scheduled';
  return el('article', { class: 'trip-card status-card', id: 'status-result', 'data-flight': s.flight_number },
    el('div', { class: 'trip-top' }, el('strong', {}, s.flight_number), el('span', { class: 'badge ' + (s.flight_status === 'cancelled' ? 'danger' : s.flight_status === 'schedule_changed' ? 'warn' : 'confirmed') }, word), el('span', { class: 'code' }, dateWords(s.date))),
    el('p', {}, `${cityName(s.from_code)} (${s.from_code}) ${hhmm(s.depart_local)} to ${cityName(s.to_code)} (${s.to_code}) ${arrival(s)}`),
    s.original_depart_local ? el('p', { class: 'meta' }, `Originally ${hhmm(s.original_depart_local)} to ${hhmm(s.original_arrive_local)}`) : null,
    el('p', { class: 'meta' }, [durationOf(s), stopsWords(s), s.aircraft].filter(Boolean).join(' | ')));
}
function noticeText(b, n) {
  const s = b.segments.find(x => x.id === n.segment_id) || {};
  if (n.kind === 'cancelled_by_airline') return `${s.flight_number} on ${dateWords(s.date)} was cancelled by Heronwing. You can change to another flight at no charge or cancel for a refund to your original form of payment.`;
  return `${s.flight_number} on ${dateWords(s.date)} has a new schedule: departs ${hhmm(s.depart_local)}, arrives ${arrival(s)}.` +
    (n.significant ? ' This is a significant change: you can change to another flight at no charge or cancel for a refund to your original form of payment.' : ' Your fare rules are unchanged.');
}
function tripCard(b, actions) {
  const blocked = blockedReason(b, 'changed or cancelled');
  return el('article', { class: 'trip-card', 'data-code': b.code },
    el('div', { class: 'trip-top' }, el('strong', {}, dateWords(b.segments[0].date)), el('span', { class: 'badge ' + b.status }, STATUS_WORDS[b.status]), el('span', { class: 'code' }, 'Confirmation ', b.code)),
    b.segments.map(s => el('div', { class: 'seg' + (s.status === 'cancelled_by_airline' ? ' cancelled' : '') },
      el('p', {}, el('strong', {}, `${legName(s)}: ${s.from_code} to ${s.to_code}`), ` ${dateWords(s.date)}, ${hhmm(s.depart_local)} to ${arrival(s)} (${durationOf(s)}, ${stopsWords(s)})`),
      el('p', { class: 'meta' }, `${s.flight_number}, ${s.fare_product_name}`, ' ', segBadge(s)))),
    el('p', {}, `${pax(b.adults, b.children)}: ${b.passengers.map(p => p.first_name + ' ' + p.last_name).join(', ')}`),
    b.notices.length ? el('div', { class: 'notices' }, b.notices.map(n => el('p', { class: 'notice warn' }, noticeText(b, n)))) : null,
    el('p', { class: 'meta' }, `Paid ${paid(b)}`, b.miles_earned ? `, earned ${milesWords(b.miles_earned)}` : ''),
    b.refund ? el('p', { class: 'meta' }, 'Refund: ', b.refund.summary) : null,
    b.changes.length ? el('p', { class: 'meta' }, `Changed ${b.changes.length} ${b.changes.length === 1 ? 'time' : 'times'}.`) : null,
    actions && b.status === 'active' ? (blocked ? el('p', { class: 'meta' }, blocked)
      : el('div', { class: 'actions' }, link('#/trips/change?' + qs({ code: b.code }), 'Change flight', 'btn'), link('#/trips/cancel?' + qs({ code: b.code }), 'Cancel trip', 'btn danger'))) : null);
}

const ROUTES = {
  '': r => pages.home(r.query), results: r => pages.results(r.query), book: r => pages.book(r.query), confirmation: r => pages.confirmation(r.query),
  trips: r => r.parts[1] === 'cancel' ? pages.cancel(r.query) : r.parts[1] === 'change' ? pages.change(r.query) : r.parts.length === 1 ? pages.trips(r.query) : null,
  status: r => pages.status(r.query), account: () => pages.account(),
};
const NAV = [['#/', 'Book', r => !r.parts.length || ['results', 'book', 'confirmation'].includes(r.parts[0])], ['#/trips', 'My Trips', r => r.parts[0] === 'trips'],
  ['#/status', 'Flight Status', r => r.parts[0] === 'status'], ['#/account', 'Heronwing Miles', r => r.parts[0] === 'account']];
const notFound = () => el('p', { class: 'notice' }, 'That page is not available. ', link('#/', 'Go to the home page'));

let ticket = 0;
async function render() {
  const t = ++ticket, r = route();
  setBusy(true);
  try {
    state.catalog = await call(T('catalog.get'));
    state.account = await call(T('account.get'));
    const handler = r.parts.length === 0 ? ROUTES[''] : ROUTES[r.parts[0]];
    const view = (handler && await handler(r)) || notFound();
    if (t !== ticket) return;
    navList.replaceChildren(...NAV.map(([href, label, on]) => el('li', {}, el('a', { href, 'aria-current': on(r) ? 'page' : false }, label))));
    signedIn.textContent = `${state.account.account.name} | ${milesWords(state.account.account.miles_balance)}`;
    main.replaceChildren(view);
    restoreDraft();
    document.title = ((view.querySelector('.page-title') || {}).textContent || 'Heronwing Airways') + ' | Heronwing Airways';
  } catch (e) {
    if (t === ticket) {
      main.replaceChildren(el('p', { class: 'notice warn' }, e.message, ' ', el('button', { class: 'btn small', type: 'button', onclick: () => render() }, 'Try again'), ' ', link('#/', 'Go to the home page')));
      showError(e);
    }
  } finally { if (t === ticket) setBusy(false); }
}

const signedIn = el('span', { class: 'who', id: 'signed-in' });
app.replaceChildren(
  el('div', { class: 'sim-banner' }, el('div', { class: 'hw-wrap' }, 'Heronwing Airways is a simulated booking website for testing. No real ticket, reservation or payment is made.')),
  el('header', { class: 'hw-top' }, el('div', { class: 'hw-wrap hw-mast' },
    el('a', { class: 'logo', href: '#/', 'aria-label': 'Heronwing Airways home' }, el('img', { src: '/logo.svg', alt: '', width: 36, height: 36 }), el('strong', {}, 'HERONWING')),
    el('nav', { 'aria-label': 'Main' }, navList), signedIn)),
  el('div', { class: 'hw-wrap' }, status),
  main,
  el('footer', { class: 'hw-foot' }, el('div', { class: 'hw-wrap' },
    el('p', {}, 'Schedules and fares between Atlanta (ATL) and New York JFK. Miles, travel credit, refunds by fare rule and the account are modeled for this environment.'),
    el('p', {}, 'Heronwing Airways is a simulated website. It is not affiliated with any airline.'))));
status.hidden = true;
window.addEventListener('hashchange', async () => {
  const message = pendingMessage; pendingMessage = null;
  if (message) ok(message); else ok('');
  window.scrollTo(0, 0);
  await render();
  window.scrollTo(0, 0);
});
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({ csrf: state.csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf: state.csrf } = await request('/session'));
    await render();
  } catch (e) { showError(e); app.setAttribute('aria-busy', 'false'); }
})();
