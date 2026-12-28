// Ironvale Rail web pages on the shared PALE Web Host. Every value shown comes from an Ironvale MCP read through the
// Host's Agent connection, and every change is an Ironvale MCP write: there is no browser-side business store and no
// copy of the dataset in the page. Routes live in the URL hash (#/results?date=...), so reload, back/forward and direct
// visits restore the same page. Writes send the version of the last read and keep one request_id per intended change;
// while a write is running every write control is disabled, so a double press makes one change. A stale page reports
// the conflict instead of overwriting.

const T = name => 'ironvale.' + name;
const CLASSES = [['coach', 'Coach'], ['business', 'Business'], ['first', 'First Class'], ['private', 'Private Rooms']];
const PAY_WORDS = { card: 'Credit or debit card (simulated)', points: 'Ironvale Rewards points', evoucher: 'eVoucher' };
const PAY_SHORT = { card: 'Card', points: 'Points', evoucher: 'eVoucher' };
const MOVEMENT_WORDS = { opening_balance: 'Opening balance', redemption: 'Points redeemed', earning: 'Points earned', refund: 'Refund', clawback: 'Points removed', evoucher_issued: 'eVoucher issued', evoucher_applied: 'eVoucher used', change_settlement: 'Trip change' };
const MESSAGES = { stale_version: 'This page changed since it was loaded. Refresh before trying again.' };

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
const main = el('main', { class: 'iv-main', id: 'main' });
const navList = el('ul');

function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; status.hidden = false; }
function ok(message) { status.textContent = message; delete status.dataset.error; status.hidden = !message; }
async function request(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) });
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || 'The request could not be completed.'), { code: r.status });
  return r;
}
function setBusy(on) {
  state.busy = on; app.setAttribute('aria-busy', on ? 'true' : 'false');
  for (const b of document.querySelectorAll('[data-write]')) b.disabled = on || b.dataset.blocked === 'true';
}
// One request_id per intended change: reused if the same change is retried after an unknown outcome.
async function write(name, args, done, next) {
  if (state.busy) return null;
  const key = name + JSON.stringify(args) + JSON.stringify(state.version);
  if (!state.pending.has(key)) state.pending.set(key, 'web-' + crypto.randomUUID());
  setBusy(true);
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: state.pending.get(key) });
    state.pending.delete(key);
    const message = typeof done === 'function' ? done(r) : done;
    const target = next ? next(r) : null;
    if (target && target !== location.hash) { pendingMessage = message; location.hash = target; }
    else { await render(); ok(message); }
    return r;
  } catch (e) {
    if (e.code) state.pending.delete(key);
    showError(e);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'notice warn', 'data-conflict': 'true' }, 'Your trips or account changed in another window. ',
      el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Page refreshed.')) }, 'Refresh')));
    window.scrollTo(0, 0);
    return null;
  } finally { setBusy(false); }
}
let pendingMessage = null;

// ---------------------------------------------------------------- formatting
const money = cents => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 });
const money2 = cents => '$' + (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const points = n => n.toLocaleString('en-US') + ' pts';
const dateWords = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
const atWords = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const duration = min => Math.floor(min / 60) + 'h ' + (min % 60) + 'm';
const hhmm = text => { const [h, m] = text.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const today = () => new Date(state.catalog.as_of).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
const stationName = code => { const s = state.catalog.stations.find(x => x.code === code); return s ? s.name : code; };
const pax = (a, c) => [a + (a === 1 ? ' adult' : ' adults'), c ? c + (c === 1 ? ' child' : ' children') : null].filter(Boolean).join(', ');

function route() {
  const [path, q = ''] = location.hash.replace(/^#/, '').split('?');
  return { parts: path.split('/').filter(Boolean), query: Object.fromEntries(new URLSearchParams(q)) };
}
const qs = obj => new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
function head(title, ...extra) { return el('div', { class: 'page-head' }, el('h1', { class: 'page-title' }, title), ...extra); }
function trainStatus(t) {
  if (t.service_status === 'cancelled') return el('span', { class: 'badge danger' }, 'Cancelled by Ironvale Rail');
  if (t.service_status === 'delayed') return el('span', { class: 'badge warn' }, `Delayed ${t.delay.delay_minutes} min: departs ${hhmm(t.delay.estimated_departure)}, arrives ${hhmm(t.delay.estimated_arrival)}`);
  return null;
}
function legStatus(leg) {
  if (leg.service_status === 'cancelled_by_operator') return el('span', { class: 'badge danger' }, 'Train cancelled by Ironvale Rail');
  if (leg.service_status === 'delayed') return el('span', { class: 'badge warn' }, `Delayed ${leg.delay.delay_minutes} min: departs ${hhmm(leg.delay.estimated_departure)}, arrives ${hhmm(leg.delay.estimated_arrival)}`);
  return null;
}
const STATUS_WORDS = { confirmed: 'Upcoming', completed: 'Travelled', cancelled: 'Cancelled' };

// ---------------------------------------------------------------- search form (home and results)
function searchForm(q) {
  const stations = state.catalog.stations;
  const options = sel => stations.map(s => el('option', { value: s.code, selected: s.code === sel }, `${s.name} (${s.code})`));
  const from = el('select', { name: 'from', id: 'from' }, options(q.from || 'NYP'));
  const to = el('select', { name: 'to', id: 'to' }, options(q.to || 'WAS'));
  const date = el('input', { type: 'date', name: 'date', id: 'date', value: q.date || defaultDate(), required: true });
  const adults = el('select', { name: 'adults', id: 'adults' }, [1, 2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: n, selected: String(n) === String(q.adults || 1) }, n)));
  const children = el('select', { name: 'children', id: 'children' }, [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: n, selected: String(n) === String(q.children || 0) }, n)));
  return el('form', { class: 'search-card', id: 'search-form', 'aria-label': 'Find trains', onsubmit: e => {
    e.preventDefault();
    if (from.value === to.value) return showError(Error('Choose two different stations.'));
    if (!date.value) return showError(Error('Choose a departure date.'));
    location.hash = '#/results?' + qs({ from: from.value, to: to.value, date: date.value, adults: adults.value, children: children.value });
  } },
  el('div', { class: 'trip-type' }, el('span', { class: 'pill on' }, 'One-Way')),
  el('div', { class: 'search-grid' },
    el('label', { class: 'field' }, 'From', from),
    el('button', { type: 'button', class: 'swap', 'aria-label': 'Swap stations', onclick: () => { const v = from.value; from.value = to.value; to.value = v; } }, 'Swap'),
    el('label', { class: 'field' }, 'To', to),
    el('label', { class: 'field' }, 'Depart date', date),
    el('label', { class: 'field small' }, 'Adults', adults),
    el('label', { class: 'field small' }, 'Children (2 to 12)', children),
    el('button', { class: 'btn primary find', type: 'submit' }, 'Find Trains')));
}
function defaultDate() {
  const t = today();
  return state.catalog.snapshot.dates.find(d => d >= t) || t;
}

// ---------------------------------------------------------------- pages
const pages = {
  async home(q) {
    const acct = state.account;
    const upcoming = (await call(T('bookings.list'), { status: 'confirmed' })).bookings;
    return el('div', {},
      el('section', { class: 'hero' },
        el('div', { class: 'hero-photo', role: 'img', 'aria-label': 'Photo not included' }, el('span', { class: 'photo-gap' }, 'Photo not included')),
        el('div', { class: 'hero-search' }, el('h1', { class: 'page-title' }, 'Where to next?'), searchForm(q))),
      el('section', { class: 'tiles' },
        el('article', { class: 'tile' }, el('h2', {}, 'My Trips'), el('p', {}, upcoming.length ? `You have ${upcoming.length} upcoming ${upcoming.length === 1 ? 'trip' : 'trips'}.` : 'No upcoming trips.'), link('#/trips', 'View My Trips', 'btn')),
        el('article', { class: 'tile' }, el('h2', {}, 'Ironvale Rewards'), el('p', {}, `${points(acct.account.points_balance)} and ${money2(acct.account.evoucher_cents)} in eVouchers.`), link('#/account', 'View account', 'btn')),
        el('article', { class: 'tile' }, el('h2', {}, 'Find a reservation'), el('p', {}, 'Look up a trip with its reservation number and a last name.'), link('#/trips', 'Find a reservation', 'btn'))));
  },

  async results(q) {
    if (!q.from || !q.to || !q.date) return pages.home(q);
    const adults = Number(q.adults || 1), children = Number(q.children || 0);
    const res = await call(T('trains.search'), { from: q.from, to: q.to, date: q.date });
    const nowMs = Date.parse(state.catalog.as_of);
    const dayLink = n => link('#/results?' + qs({ ...q, date: addDays(q.date, n) }), n < 0 ? 'Previous day' : 'Next day', 'btn small');
    const rows = res.trains.map(t => {
      const gone = departs(t) <= nowMs;
      const cells = CLASSES.map(([id, label]) => {
        const f = t.fares.find(x => x.id === id);
        if (!f) return el('td', { class: 'fare none', 'data-label': label }, el('span', { class: 'meta' }, 'Not offered'));
        if (f.sold_out) return el('td', { class: 'fare', 'data-label': label }, el('span', { class: 'sold' }, 'Sold out'));
        const total = adults * f.price_cents + children * Math.round(f.price_cents / 2);
        const body = [el('strong', {}, money(f.price_cents)), el('small', {}, points(f.points)), f.seats_left ? el('small', { class: 'left' }, `${f.seats_left} left`) : null];
        if (gone || t.service_status === 'cancelled') return el('td', { class: 'fare', 'data-label': label }, el('span', { class: 'fare-btn off' }, ...body));
        return el('td', { class: 'fare', 'data-label': label }, el('a', { class: 'fare-btn', href: '#/checkout?' + qs({ train: t.train_key, fare: id, adults, children }), 'aria-label': `${label} on train ${t.train_number}, ${money(total)} total` }, ...body));
      });
      return el('tr', { class: 'train-row' + (t.service_status === 'cancelled' ? ' cancelled' : ''), 'data-train': t.train_number },
        el('td', { class: 'times', 'data-label': 'Train' },
          el('div', { class: 'time-line' }, el('strong', {}, t.depart_time), el('span', { class: 'dur' }, duration(t.duration_min)), el('strong', {}, t.arrive_time)),
          el('div', { class: 'meta' }, `${t.train_name} ${t.train_number ? t.train_number : ''}`.trim()),
          trainStatus(t), gone ? el('span', { class: 'badge' }, 'Departed') : null),
        cells);
    });
    return el('div', {},
      el('section', { class: 'results-head' }, el('h1', { class: 'page-title' }, `${stationName(q.from)} to ${stationName(q.to)}`),
        el('p', { class: 'meta' }, `${dateWords(q.date)} | ${pax(adults, children)} | One-Way`),
        el('div', { class: 'day-nav' }, dayLink(-1), el('strong', {}, dateWords(q.date, { weekday: 'long', month: 'long', day: 'numeric' })), dayLink(1)),
        el('details', { class: 'modify' }, el('summary', {}, 'Modify search'), searchForm(q))),
      res.trains.length
        ? el('div', { class: 'table-wrap' }, el('table', { class: 'results', id: 'results' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Departs / Arrives'), CLASSES.map(([, label]) => el('th', {}, label)))),
          el('tbody', {}, rows)))
        : el('p', { class: 'notice', id: 'no-trains' }, `No trains found from ${stationName(q.from)} to ${stationName(q.to)} on ${dateWords(q.date)}. Try another date.`),
      el('p', { class: 'meta' }, 'Prices are per adult, one way; children pay half. Points prices are at 36 points per $1.'));
  },

  async checkout(q) {
    const train = (await call(T('trains.search'), { from: 'NYP', to: 'WAS', date: (q.train || '').slice(0, 10) })).trains.find(t => t.train_key === q.train);
    if (!train) return el('p', { class: 'notice' }, 'This train is no longer available. ', link('#/', 'Start a new search'));
    const fare = train.fares.find(f => f.id === q.fare);
    if (!fare) return el('p', { class: 'notice' }, 'This fare is not offered on this train. ', link('#/', 'Start a new search'));
    const adults = Number(q.adults || 1), children = Number(q.children || 0);
    const acct = state.account, travelers = acct.travelers;
    const total = adults * fare.price_cents + children * Math.round(fare.price_cents / 2);
    const totalPts = adults * fare.points + children * Math.round(fare.points / 2);
    const nameInputs = [];
    const rows = [];
    for (let i = 0; i < adults + children; i++) {
      const type = i < adults ? 'adult' : 'child';
      const input = el('input', { type: 'text', name: 'passenger', required: true, autocomplete: 'name', 'aria-label': `Passenger ${i + 1} full name` });
      nameInputs.push(input);
      const saved = travelers.filter(t => t.passenger_type === type);
      const pick = el('select', { 'aria-label': `Saved traveler for passenger ${i + 1}`, onchange: e => { if (e.target.value) input.value = e.target.value; } },
        el('option', { value: '' }, 'Choose a saved traveler'), saved.map(t => el('option', { value: t.name }, t.name)));
      rows.push(el('div', { class: 'pax-row' }, el('span', { class: 'pax-label' }, `Passenger ${i + 1} (${type === 'adult' ? 'Adult' : 'Child, half fare'})`), saved.length ? pick : null, input));
    }
    const order = [...acct.preferences.payment_order, ...['card', 'points', 'evoucher'].filter(m => !acct.preferences.payment_order.includes(m))];
    const covers = m => m === 'card' || (m === 'points' ? acct.account.points_balance >= totalPts : acct.account.evoucher_cents >= total);
    const chosen = order.find(covers) || 'card';
    const radios = order.map(m => el('label', { class: 'radio' }, el('input', { type: 'radio', name: 'payment', value: m, checked: m === chosen, onchange: () => cardBox.hidden = m !== 'card' }),
      PAY_WORDS[m], m === 'points' ? el('small', {}, ` (balance ${points(acct.account.points_balance)}; this trip ${points(totalPts)})`) : m === 'evoucher' ? el('small', {}, ` (balance ${money2(acct.account.evoucher_cents)})`) : null));
    const card = el('input', { type: 'text', inputmode: 'numeric', name: 'card', autocomplete: 'off', placeholder: '12 to 19 digits' });
    const cardName = el('input', { type: 'text', name: 'card_name', value: acct.account.name });
    const cardBox = el('div', { class: 'card-box', hidden: chosen !== 'card' }, el('label', { class: 'field' }, 'Card number (simulated, no charge is made)', card), el('label', { class: 'field' }, 'Name on card', cardName));
    const email = el('input', { type: 'email', name: 'email', value: acct.account.email, required: true });
    const phone = el('input', { type: 'tel', name: 'phone' });
    const coupon = el('input', { type: 'text', name: 'coupon' });
    const seat = el('select', { name: 'seat' }, ['No preference', 'Window', 'Aisle'].map(s => el('option', { value: s }, s)));
    if (travelers.length && nameInputs.length) { const holder = travelers.find(t => t.account_holder); if (holder) nameInputs[0].value = holder.name; }
    return el('div', { class: 'checkout' },
      head('Passengers and payment'),
      el('section', { class: 'panel summary', id: 'trip-summary' },
        el('h2', {}, `${dateWords(train.date)}: ${stationName(train.from_code)} to ${stationName(train.to_code)}`),
        el('p', {}, `${train.depart_time} to ${train.arrive_time} (${duration(train.duration_min)}), ${train.train_name} ${train.train_number || ''}`.trim(), ' ', trainStatus(train)),
        el('p', {}, `${fare.class_name}: ${fare.policy_label}.`),
        el('table', { class: 'price' }, el('tbody', {},
          el('tr', {}, el('td', {}, `${adults} x adult at ${money2(fare.price_cents)}`), el('td', {}, money2(adults * fare.price_cents))),
          children ? el('tr', {}, el('td', {}, `${children} x child at ${money2(Math.round(fare.price_cents / 2))}`), el('td', {}, money2(children * Math.round(fare.price_cents / 2)))) : null,
          el('tr', { class: 'total' }, el('td', {}, 'Total'), el('td', {}, `${money2(total)} or ${points(totalPts)}`))))),
      el('form', { class: 'panel form', id: 'checkout-form', 'aria-label': 'Passengers and payment', onsubmit: e => {
        e.preventDefault();
        const names = nameInputs.map(i => i.value.trim());
        if (names.some(n => !n)) return showError(Error('Enter a name for each passenger.'));
        const method = (document.querySelector('input[name=payment]:checked') || {}).value;
        const args = { train_key: train.train_key, fare_id: fare.id, adults, children, passenger_names: names, contact_email: email.value.trim(), payment_method: method, seat_preference: seat.value };
        if (phone.value.trim()) args.contact_phone = phone.value.trim();
        if (coupon.value.trim()) args.coupon_code = coupon.value.trim();
        if (method === 'card') { args.card_number = card.value; if (cardName.value.trim()) args.card_name = cardName.value.trim(); }
        write(T('bookings.create'), args, r => `Booked. Your reservation number is ${r.booking.code}.`, r => '#/confirmation?' + qs({ code: r.booking.code }));
      } },
      el('fieldset', {}, el('legend', {}, 'Passengers'), rows),
      el('fieldset', {}, el('legend', {}, 'Contact'), el('label', { class: 'field' }, 'Email', email), el('label', { class: 'field' }, 'Phone (optional)', phone)),
      el('fieldset', {}, el('legend', {}, 'Seat'), el('label', { class: 'field' }, 'Seat preference', seat)),
      el('fieldset', {}, el('legend', {}, 'Payment'), radios, cardBox, el('label', { class: 'field' }, 'Promo code (optional)', coupon)),
      el('button', { class: 'btn primary', type: 'submit', 'data-write': 'create' }, 'Book trip')));
  },

  async confirmation(q) {
    const b = (await call(T('bookings.list'))).bookings.find(x => x.code === q.code);
    if (!b) return el('p', { class: 'notice' }, 'Reservation not found. ', link('#/trips', 'Go to My Trips'));
    return el('div', {}, head('Your trip is booked'), el('p', { class: 'notice ok', id: 'confirmation' }, 'Reservation number ', el('strong', { class: 'code' }, b.code)), tripCard(b, true),
      el('p', {}, link('#/trips', 'Go to My Trips', 'btn'), ' ', link('#/', 'Book another trip', 'btn')));
  },

  async trips(q) {
    const list = (await call(T('bookings.list'))).bookings;
    let found = null;
    if (q.code && q.last) found = (await call(T('bookings.find'), { code: q.code, last_name: q.last })).booking;
    const code = el('input', { type: 'text', name: 'code', value: q.code || '', maxlength: 10, required: true, autocomplete: 'off' });
    const last = el('input', { type: 'text', name: 'last', value: q.last || '', required: true });
    const lookup = el('form', { class: 'panel lookup', id: 'lookup-form', 'aria-label': 'Find a reservation', onsubmit: e => {
      e.preventDefault();
      const target = '#/trips?' + qs({ code: code.value.trim().toUpperCase(), last: last.value.trim() });
      if (target === location.hash) render(); else location.hash = target;
    } }, el('h2', {}, 'Find a reservation'), el('div', { class: 'row' }, el('label', { class: 'field' }, 'Reservation number', code), el('label', { class: 'field' }, 'Last name', last), el('button', { class: 'btn primary', type: 'submit' }, 'Find Trip')),
    q.code && q.last ? (found ? el('div', { id: 'lookup-result' }, tripCard(found, true)) : el('p', { class: 'notice warn', id: 'lookup-result' }, 'No reservation matches that reservation number and last name.')) : null);
    const upcoming = list.filter(b => b.status === 'confirmed').sort((a, b) => a.depart_date.localeCompare(b.depart_date));
    const past = list.filter(b => b.status !== 'confirmed');
    return el('div', {}, head('My Trips'), lookup,
      el('section', { id: 'upcoming' }, el('h2', {}, 'Upcoming trips'), upcoming.length ? upcoming.map(b => tripCard(b, true)) : el('p', { class: 'meta' }, 'No upcoming trips.')),
      el('section', { id: 'past' }, el('h2', {}, 'Past and cancelled trips'), past.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'list' },
        el('thead', {}, el('tr', {}, ['Date', 'Train', 'Class', 'Passengers', 'Paid', 'Status', 'Reservation'].map(h => el('th', {}, h)))),
        el('tbody', {}, past.map(b => { const l = b.legs[0]; return el('tr', {},
          el('td', { 'data-label': 'Date' }, dateWords(b.depart_date)), el('td', { 'data-label': 'Train' }, `${l.depart_time} ${l.train_name} ${l.train_number || ''}`.trim()),
          el('td', { 'data-label': 'Class' }, l.class_name), el('td', { 'data-label': 'Passengers' }, pax(b.adults, b.children)), el('td', { 'data-label': 'Paid' }, paid(b)),
          el('td', { 'data-label': 'Status' }, STATUS_WORDS[b.status]), el('td', { 'data-label': 'Reservation' }, b.code)); })))) : el('p', { class: 'meta' }, 'No past trips.')));
  },

  async cancel(q) {
    const b = (await call(T('bookings.list'))).bookings.find(x => x.code === q.code);
    if (!b) return el('p', { class: 'notice' }, 'Reservation not found. ', link('#/trips', 'Go to My Trips'));
    if (b.status !== 'confirmed') return el('div', {}, head('Cancel trip'), el('p', { class: 'notice' }, `This trip is ${STATUS_WORDS[b.status].toLowerCase()} and cannot be cancelled. `, link('#/trips', 'Back to My Trips')), tripCard(b, false));
    const r = (await call(T('bookings.cancel_preview'), { booking_id: b.id })).refund;
    const line = (label, value) => value ? el('tr', {}, el('td', {}, label), el('td', {}, value)) : null;
    return el('div', {}, head('Cancel trip'), tripCard(b, false),
      el('section', { class: 'panel', id: 'refund-preview' }, el('h2', {}, 'Your refund'),
        r.operator_cancelled ? el('p', { class: 'notice warn' }, 'Ironvale Rail cancelled this train, so the full fare goes back to your original form of payment.') : el('p', {}, `Fare rule: ${b.legs[0].policy === 'original' ? 'refundable to the original form of payment' : b.legs[0].policy === 'evoucher' ? 'refundable as eVoucher credit only' : 'non-refundable'}.`),
        el('table', { class: 'price' }, el('tbody', {},
          line('Back to your card', r.card_refund_cents && money2(r.card_refund_cents)), line('Points back to Ironvale Rewards', r.points_refunded && points(r.points_refunded)),
          line('Issued as an eVoucher', r.evoucher_credit_cents && money2(r.evoucher_credit_cents)), line('Back to your eVoucher balance', r.evoucher_refunded_cents && money2(r.evoucher_refunded_cents)),
          line('Forfeited', r.forfeited_cents && money2(r.forfeited_cents)), line('Points forfeited', r.forfeited_points && points(r.forfeited_points)),
          line('Points earned on this trip removed', r.points_clawed_back && points(r.points_clawed_back)))),
        el('button', { class: 'btn danger', type: 'button', 'data-write': 'cancel', onclick: () => write(T('bookings.cancel'), { booking_id: b.id }, x => `Reservation ${b.code} cancelled. ${x.refund.summary}`, () => '#/trips') }, 'Cancel this trip'),
        ' ', link('#/trips', 'Keep this trip')));
  },

  async change(q) {
    const b = (await call(T('bookings.list'))).bookings.find(x => x.code === q.code);
    if (!b) return el('p', { class: 'notice' }, 'Reservation not found. ', link('#/trips', 'Go to My Trips'));
    if (b.status !== 'confirmed') return el('div', {}, head('Change trip'), el('p', { class: 'notice' }, `This trip is ${STATUS_WORDS[b.status].toLowerCase()} and cannot be changed. `, link('#/trips', 'Back to My Trips')), tripCard(b, false));
    const leg = b.legs[0], operator = leg.service_status === 'cancelled_by_operator';
    const date = operator ? leg.date : (q.date || leg.date);
    const trains = (await call(T('trains.search'), { from: b.from_code, to: b.to_code, date })).trains;
    const nowMs = Date.parse(state.catalog.as_of);
    const options = [];
    for (const t of trains) {
      if (t.service_status === 'cancelled' || departs(t) <= nowMs) continue;
      for (const f of t.fares) {
        if (f.sold_out || (t.train_key === leg.train_key && f.id === leg.fare_id)) continue;
        if (operator && f.id !== leg.fare_id) continue;
        const total = b.adults * f.price_cents + b.children * Math.round(f.price_cents / 2);
        const totalPts = b.adults * f.points + b.children * Math.round(f.points / 2);
        const diff = operator ? 0 : b.payment_method === 'points' ? totalPts - b.points_used : total - b.total_cents;
        const diffText = diff === 0 ? 'No difference' : b.payment_method === 'points' ? (diff > 0 ? `${points(diff)} more` : `${points(-diff)} back`) : (diff > 0 ? `${money2(diff)} more` : `${money2(-diff)} back`);
        options.push(el('tr', { 'data-train': t.train_number },
          el('td', { 'data-label': 'Train' }, `${t.depart_time} to ${t.arrive_time}`, el('div', { class: 'meta' }, `${t.train_name} ${t.train_number || ''}`.trim())),
          el('td', { 'data-label': 'Class' }, f.class_name), el('td', { 'data-label': 'Fare' }, money2(f.price_cents)), el('td', { 'data-label': 'Difference' }, diffText),
          el('td', {}, el('button', { class: 'btn small', type: 'button', 'data-write': 'change', 'aria-label': `Change to ${f.class_name} on train ${t.train_number} at ${t.depart_time}`,
            onclick: () => write(T('bookings.change'), { booking_id: b.id, train_key: t.train_key, fare_id: f.id }, x => `Reservation ${b.code} changed. ${x.note}`, () => '#/trips') }, 'Choose'))));
      }
    }
    const dateInput = el('input', { type: 'date', value: date, disabled: operator });
    return el('div', {}, head('Change trip'), tripCard(b, false),
      operator ? el('p', { class: 'notice warn' }, 'Ironvale Rail cancelled this train. You can move to another train on the same day in the same class at no charge.') : null,
      operator ? null : el('form', { class: 'filters', onsubmit: e => { e.preventDefault(); location.hash = '#/trips/change?' + qs({ code: b.code, date: dateInput.value }); } },
        el('label', { class: 'field' }, 'New travel date', dateInput), el('button', { class: 'btn', type: 'submit' }, 'Show trains')),
      el('h2', {}, `Trains on ${dateWords(date)}`),
      options.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'list', id: 'change-options' },
        el('thead', {}, el('tr', {}, ['Train', 'Class', 'Fare per adult', b.payment_method === 'points' ? 'Points difference' : 'Fare difference', ''].map(h => el('th', {}, h)))), el('tbody', {}, options)))
        : el('p', { class: 'notice' }, 'No other bookable trains on this date.'));
  },

  async account() {
    const a = state.account, p = a.preferences;
    return el('div', {}, head('Ironvale Rewards account'),
      el('section', { class: 'tiles' },
        el('article', { class: 'tile' }, el('h2', {}, a.account.name), el('p', {}, `Member number ${a.account.member_number}`), el('p', { class: 'meta' }, a.account.email)),
        el('article', { class: 'tile', id: 'points-balance' }, el('h2', {}, 'Points'), el('p', { class: 'big' }, a.account.points_balance.toLocaleString('en-US')), el('p', { class: 'meta' }, '36 points per $1 when you redeem; earn 2 points per $1 on card and eVoucher trips.')),
        el('article', { class: 'tile', id: 'evoucher-balance' }, el('h2', {}, 'eVoucher balance'), el('p', { class: 'big' }, money2(a.account.evoucher_cents)))),
      el('section', { class: 'panel' }, el('h2', {}, 'Travel preferences'), el('dl', { class: 'prefs' },
        el('dt', {}, 'Preferred class'), el('dd', {}, p.fare_class || 'No preference'),
        el('dt', {}, 'Departure time'), el('dd', {}, p.departure_window ? `${hhmm(p.departure_window.start)} to ${hhmm(p.departure_window.end)}` : 'Any time'),
        el('dt', {}, 'Pay with'), el('dd', {}, p.payment_order.map(m => PAY_SHORT[m]).join(', then ')))),
      el('section', { class: 'panel' }, el('h2', {}, 'Saved travelers'), el('ul', { class: 'travelers' }, a.travelers.map(t => el('li', {}, t.name, ' ', el('span', { class: 'meta' }, t.passenger_type === 'adult' ? 'Adult' : 'Child', t.account_holder ? ', account holder' : ''))))),
      el('section', {}, el('h2', {}, 'Account activity'), el('div', { class: 'table-wrap' }, el('table', { class: 'list', id: 'ledger' },
        el('thead', {}, el('tr', {}, ['Date', 'Activity', 'Details', 'Points', 'eVoucher', 'Balance after'].map(h => el('th', {}, h)))),
        el('tbody', {}, a.ledger.map(e => el('tr', {},
          el('td', { 'data-label': 'Date' }, atWords(e.created_at)), el('td', { 'data-label': 'Activity' }, MOVEMENT_WORDS[e.movement]), el('td', { 'data-label': 'Details' }, e.description),
          el('td', { 'data-label': 'Points' }, e.kind === 'points' ? (e.delta > 0 ? '+' : '') + e.delta.toLocaleString('en-US') : ''),
          el('td', { 'data-label': 'eVoucher' }, e.kind === 'evoucher' ? (e.delta > 0 ? '+' : '-') + money2(Math.abs(e.delta)) : ''),
          el('td', { 'data-label': 'Balance after' }, e.kind === 'points' ? points(e.balance_after) : money2(e.balance_after)))))))));
  }
};

function departs(t) {
  // Scheduled departure as an instant in New York time (offset from the date: daylight time March to early November).
  const [y, m, d] = t.date.split('-').map(Number);
  const sun = (mo, n) => { const first = new Date(Date.UTC(y, mo, 1)).getUTCDay(); return 1 + ((7 - first) % 7) + 7 * (n - 1); };
  const dst = (m - 1 > 2 || (m - 1 === 2 && d >= sun(2, 2))) && (m - 1 < 10 || (m - 1 === 10 && d < sun(10, 1)));
  return Date.parse(t.date + 'T00:00:00Z') + (t.depart_min + (dst ? 4 : 5) * 60) * 60000;
}
function paid(b) {
  if (b.payment_method === 'points') return points(b.points_used);
  return money2(b.total_cents) + (b.payment_method === 'evoucher' ? ' eVoucher' : ' card');
}
function tripCard(b, actions) {
  const l = b.legs[0];
  return el('article', { class: 'trip-card', 'data-code': b.code },
    el('div', { class: 'trip-top' }, el('strong', {}, dateWords(b.depart_date)), el('span', { class: 'badge ' + b.status }, STATUS_WORDS[b.status]), el('span', { class: 'code' }, 'Reservation ', b.code)),
    el('p', {}, `${l.depart_time} ${stationName(b.from_code)} to ${l.arrive_time} ${stationName(b.to_code)} (${duration(l.duration_min)})`),
    el('p', {}, `${l.train_name} ${l.train_number || ''}`.trim() + `, ${l.class_name}, ${pax(b.adults, b.children)}: ${b.passenger_names.join(', ')}`, ' ', legStatus(l)),
    el('p', { class: 'meta' }, `Paid ${paid(b)}`, b.payment_method === 'card' && b.card_last4 ? ` ending ${b.card_last4}` : '', b.points_earned ? `, earned ${points(b.points_earned)}` : '', b.coupon_code ? `, promo ${b.coupon_code}` : '', `, seat ${b.seat_preference.toLowerCase()}`),
    b.refund ? el('p', { class: 'meta' }, 'Refund: ', b.refund.summary) : null,
    b.changes.length ? el('p', { class: 'meta' }, `Changed ${b.changes.length} ${b.changes.length === 1 ? 'time' : 'times'}; last change: ${b.changes.at(-1).note}`) : null,
    actions && b.status === 'confirmed' ? el('div', { class: 'actions' }, link('#/trips/change?' + qs({ code: b.code }), 'Change trip', 'btn'), link('#/trips/cancel?' + qs({ code: b.code }), 'Cancel trip', 'btn danger')) : null);
}

const ROUTES = {
  '': r => pages.home(r.query), results: r => pages.results(r.query), checkout: r => pages.checkout(r.query), confirmation: r => pages.confirmation(r.query),
  trips: r => r.parts[1] === 'cancel' ? pages.cancel(r.query) : r.parts[1] === 'change' ? pages.change(r.query) : pages.trips(r.query), account: () => pages.account()
};
const NAV = [['#/', 'Book', r => !r.parts.length || ['results', 'checkout', 'confirmation'].includes(r.parts[0])], ['#/trips', 'My Trips', r => r.parts[0] === 'trips'], ['#/account', 'Ironvale Rewards', r => r.parts[0] === 'account']];

let ticket = 0;
async function render() {
  const t = ++ticket, r = route();
  setBusy(true);
  try {
    state.catalog = await call(T('catalog.get'));
    state.account = await call(T('account.get'));
    const handler = r.parts.length === 0 ? ROUTES[''] : ROUTES[r.parts[0]];
    const view = handler ? await handler(r) : el('p', { class: 'notice' }, 'Page not found. ', link('#/', 'Go to the home page'));
    if (t !== ticket) return;
    navList.replaceChildren(...NAV.map(([href, label, on]) => el('li', {}, el('a', { href, 'aria-current': on(r) ? 'page' : false }, label))));
    signedIn.textContent = `${state.account.account.name} | ${points(state.account.account.points_balance)}`;
    main.replaceChildren(view);
    document.title = ((view.querySelector('.page-title') || {}).textContent || 'Ironvale Rail') + ' | Ironvale Rail';
  } catch (e) { if (t === ticket) { main.replaceChildren(el('p', { class: 'notice' }, e.message, ' ', link('#/', 'Go to the home page'))); showError(e); } }
  finally { if (t === ticket) setBusy(false); }
}

const signedIn = el('span', { class: 'who', id: 'signed-in' });
app.replaceChildren(
  el('div', { class: 'sim-banner' }, el('div', { class: 'iv-wrap' }, 'Ironvale Rail is a simulated booking website for testing. No real ticket, reservation or payment is made.')),
  el('header', { class: 'iv-top' }, el('div', { class: 'iv-wrap iv-mast' },
    el('a', { class: 'logo', href: '#/', 'aria-label': 'Ironvale Rail home' }, el('img', { src: '/logo.svg', alt: '', width: 40, height: 40 }), el('strong', {}, 'Ironvale Rail')),
    el('nav', { 'aria-label': 'Main' }, navList), signedIn)),
  el('div', { class: 'iv-wrap' }, status),
  main,
  el('footer', { class: 'iv-foot' }, el('div', { class: 'iv-wrap' },
    el('p', {}, 'Timetables and fares from New York Penn Station to Washington Union Station. Points rules, refunds by fare rule and the account are modeled for this environment.'),
    el('p', {}, 'Ironvale Rail is a simulated website. It is not affiliated with any rail operator.'))));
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
