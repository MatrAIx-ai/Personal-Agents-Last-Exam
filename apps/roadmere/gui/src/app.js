// Roadmere Car Rental web pages on the shared PALE Web Host. Every value shown comes from a Roadmere MCP read through
// the Host's Agent connection, and every change is a Roadmere MCP write: there is no browser-side business store and
// no copy of the dataset in the page. Routes live in the URL hash (#/results?pd=...), so reload, back/forward and
// direct visits restore the same page. Writes send the version of the last read and keep one request_id per intended
// change; while a write is running every write control is disabled, so a double press makes one change. A stale page
// reports the conflict instead of overwriting. Text typed into a form is kept for that page (card fields only in
// memory) and put back after a refresh, a reload or a visit to another page and Back.

const T = name => 'roadmere.' + name;
const STATUS_WORDS = { confirmed: 'Upcoming', completed: 'Completed', cancelled: 'Cancelled' };
const RATE_WORDS = { paynow: 'Pay Now', paylater: 'Pay Later' };
const LEDGER_WORDS = { opening_balance: 'Account opened', points_earned: 'Points earned', points_clawback: 'Points reversed', points_adjustment: 'Points adjusted' };
const GROUPS = [['all', 'All vehicles'], ['cars', 'Cars'], ['suvs', 'SUVs'], ['trucks', 'Trucks'], ['vans', 'Vans']];
const GROUP_OF = { EXAR: 'cars', ICAR: 'cars', SCAR: 'cars', FCAR: 'cars', IFAR: 'suvs', IFDR: 'suvs', SFAR: 'suvs', FRAR: 'suvs', FRDR: 'suvs', SPAR: 'trucks', MVAR: 'vans' };
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh before trying again.',
  invalid_arguments: 'Some details are not valid. Check what you entered and try again.',
  not_found: 'That reservation was not found.',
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
const main = el('main', { class: 'rm-main', id: 'main' });
const navList = el('ul');

// ---------------------------------------------------------------- formatting
const money = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyShort = cents => '$' + Math.round(cents / 100).toLocaleString('en-US');
const dateWords = (d, opts = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { ...opts, timeZone: 'UTC' });
const timeWords = hm => { const [h, m] = hm.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' AM' : ' PM'); };
const localWords = local => `${dateWords(local.slice(0, 10))}, ${timeWords(local.slice(11, 16))}`;
const atWords = iso => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
const validTime = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '');
const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const nyParts = iso => Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(iso)).map(p => [p.type, p.value]));
const nowLocal = () => { const p = nyParts(state.catalog.as_of); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
const today = () => nowLocal().slice(0, 10);
const ageOn = (dob, date) => { const [y, m, d] = dob.split('-').map(Number), [Y, M, D] = date.split('-').map(Number); return Y - y - (M < m || (M === m && D < d) ? 1 : 0); };
const cls = code => state.catalog.classes.find(c => c.code === code) || { name: 'Car', example: '' };
const extraInfo = code => state.catalog.extras.find(e => e.code === code) || { name: 'Extra' };
const station = () => state.catalog.locations[0];
const days = n => n + (n === 1 ? ' day' : ' days');
// Server messages are plain sentences; dates and the location code inside them are shown the way the pages show them.
function plain(text) {
  return String(text)
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})/g, iso => atWords(iso))
    .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/g, local => localWords(local))
    .replace(/\d{4}-\d{2}-\d{2}/g, d => dateWords(d, { month: 'short', day: 'numeric', year: 'numeric' }))
    .replace(/ \(WAS-UNION\)/g, '').replace(/WAS-UNION/g, 'Washington DC Union Station');
}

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
    const text = r.message && !/schema|argument/i.test(r.message) ? plain(r.message) : null;
    throw Object.assign(Error(r.status === 'stale_version' ? MESSAGES.stale_version : text || MESSAGES[r.status] || 'The request could not be completed.'), { code: r.status });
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
const draftKey = () => 'rm-draft:' + location.hash;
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
      if (f.type === 'radio') { if (f.value === saved[f.name]) f.checked = true; }
      else if (f.type === 'checkbox') f.checked = Boolean(saved[f.name]);
      else f.value = saved[f.name];
    }
  } finally { restoring = false; }
  saveDraft();
}
function clearDraft(hash) { memoryDrafts.delete(hash); try { sessionStorage.removeItem('rm-draft:' + hash); } catch { /* ignore */ } }
// A search or lookup form that has been sent starts empty next time; a booking or change form keeps its text until the write succeeds.
main.addEventListener('submit', e => { if (!e.target.querySelector('[data-write]')) clearDraft(location.hash); }, true);
main.addEventListener('input', saveDraft);
main.addEventListener('change', saveDraft);

// One request_id per intended change: reused if the same change is retried after an unknown outcome.
let pendingMessage = null;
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
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'notice warn', 'data-conflict': 'true' }, 'Your reservations or account changed in another window. Your typed details are kept. ',
      el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Page refreshed. Check the details, then try again.')) }, 'Refresh')));
    window.scrollTo(0, 0);
    return null;
  } finally { setBusy(false); }
}

function route() {
  const [path, q = ''] = location.hash.replace(/^#/, '').split('?');
  return { parts: path.split('/').filter(Boolean), query: Object.fromEntries(new URLSearchParams(q)) };
}
const qs = obj => new URLSearchParams(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString();
function head(title, ...extra) { return el('div', { class: 'page-head' }, el('h1', { class: 'page-title' }, title), ...extra); }
const TIMES = Array.from({ length: 48 }, (_, i) => String(Math.floor(i / 2)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00'));
const timeSelect = (name, value, label) => el('select', { name, id: name, 'aria-label': label }, TIMES.map(t => el('option', { value: t, selected: t === value }, timeWords(t))));
const primary = () => state.account.drivers.find(d => d.role === 'primary') || state.account.drivers[0];
const tripKeys = q => ({ pd: q.pd, pt: q.pt, rd: q.rd, rt: q.rt, age: q.age });
const tripArgs = q => ({ pickup_location_code: station().code, dropoff_location_code: station().code, pickup_at: `${q.pd}T${q.pt}`, return_at: `${q.rd}T${q.rt}`, driver_age: Number(q.age) });
const parseExtras = text => (text || '').split(',').filter(Boolean).map(x => { const [code, n] = x.split(':'); return { code, qty: Number(n || 1) }; }).filter(e => e.qty > 0 && e.code !== 'ADR' && state.catalog.extras.some(x => x.code === e.code));
const extrasText = list => list.map(e => `${e.code}:${e.qty}`).join(',');
const parseAges = text => (text || '').split(',').filter(Boolean).map(Number).slice(0, 3);
function tripProblem(q) {
  if (!validDate(q.pd) || !validDate(q.rd)) return 'Enter the pickup and return dates as month, day and a four-digit year.';
  if (!validTime(q.pt) || !validTime(q.rt)) return 'Choose a pickup time and a return time.';
  if (`${q.rd}T${q.rt}` <= `${q.pd}T${q.pt}`) return 'The return must be after the pickup. Choose a later return date or time.';
  if (`${q.pd}T${q.pt}` <= nowLocal()) return 'The pickup time has passed. Choose a later pickup date and time.';
  if (!/^\d{1,2}$/.test(q.age || '') || Number(q.age) < 20 || Number(q.age) > 99) return 'Enter the driver\'s age as a whole number from 20 to 99. Drivers must be at least 20 to rent at this location.';
  return null;
}
const tripLine = q => `${localWords(`${q.pd}T${q.pt}`)} to ${localWords(`${q.rd}T${q.rt}`)}`;
function photo(c) {
  return el('div', { class: 'car-photo', role: 'img', 'aria-label': `${c.name}: photo not included` }, el('span', { class: 'photo-gap' }, 'Photo not included'));
}
const features = c => el('ul', { class: 'features' }, el('li', {}, `${c.seats} seats`), c.bags ? el('li', {}, `${c.bags} ${c.bags === 1 ? 'bag' : 'bags'}`) : el('li', {}, 'Open cargo bed'), el('li', {}, c.transmission));

// ---------------------------------------------------------------- search form (home and results)
function searchForm(q) {
  const start = addDays(today(), 14);
  const pd = el('input', { type: 'date', name: 'pd', id: 'pd', value: q.pd || start, 'aria-label': 'Pickup date' });
  const rd = el('input', { type: 'date', name: 'rd', id: 'rd', value: q.rd || addDays(start, 3), 'aria-label': 'Return date' });
  const pt = timeSelect('pt', q.pt || '10:00', 'Pickup time'), rt = timeSelect('rt', q.rt || '10:00', 'Return time');
  const age = el('input', { type: 'number', name: 'age', id: 'age', min: 20, max: 99, step: 1, value: q.age || ageOn(primary().date_of_birth, q.pd || start), 'aria-label': 'Driver\'s age' });
  const loc = el('select', { name: 'loc', id: 'loc', 'aria-label': 'Pickup and return location' }, state.catalog.locations.map(l => el('option', { value: l.code }, `${l.name}, ${l.address}`)));
  return el('form', { class: 'search-card', id: 'search-form', 'aria-label': 'Book a car', novalidate: true, onsubmit: e => {
    e.preventDefault();
    const next = { pd: pd.value, pt: pt.value, rd: rd.value, rt: rt.value, age: age.value.trim() };
    const problem = tripProblem(next);
    if (problem) return showError(Error(problem));
    const target = '#/results?' + qs({ ...next, type: q.type, sort: q.sort });
    if (target === location.hash) render(); else location.hash = target;
  } },
  el('label', { class: 'field wide' }, 'Pickup and return location', loc),
  el('div', { class: 'search-grid' },
    el('label', { class: 'field' }, 'Pickup date', pd), el('label', { class: 'field' }, 'Pickup time', pt),
    el('label', { class: 'field' }, 'Return date', rd), el('label', { class: 'field' }, 'Return time', rt),
    el('label', { class: 'field small' }, 'Driver\'s age', age)),
  el('div', { class: 'search-foot' },
    el('span', { class: 'meta' }, 'Return to the same location. Drivers under 25 pay a young driver fee.'),
    el('button', { class: 'btn primary find', type: 'submit' }, 'View Vehicles')));
}

// ---------------------------------------------------------------- price details
function priceTable(b, rate, id = 'price-details') {
  const row = (label, value, cls) => el('tr', { class: cls }, el('td', {}, label), el('td', {}, value));
  return el('table', { class: 'price', id }, el('tbody', {},
    row(`Base rate (${days(b.days)})`, money(b.base_rate_cents)),
    b.pay_now_discount_cents ? row('Pay Now savings', money(-b.pay_now_discount_cents)) : null,
    b.extras.map(x => row(`${x.name}${x.qty > 1 ? ' x ' + x.qty : ''} (${money(x.per_day_cents)} per day)`, money(x.total_cents))),
    b.young_driver_fee_cents ? row('Young driver fee (drivers under 25)', money(b.young_driver_fee_cents)) : null,
    b.one_way_fee_cents ? row('One-way fee', money(b.one_way_fee_cents)) : null,
    b.airport_concession_cents ? row('Airport concession fee', money(b.airport_concession_cents)) : null,
    b.customer_facility_cents ? row('Customer facility charge', money(b.customer_facility_cents)) : null,
    row('Vehicle license recovery fee', money(b.vehicle_licensing_cents)),
    row(`Taxes (${Math.round(b.tax_rate * 100)}%)`, money(b.tax_cents)),
    row('Estimated total', money(b.total_cents), 'total'),
    rate === 'paynow' ? row('Paid now by card', money(b.prepaid_cents)) : row('Due at the counter', money(b.due_at_counter_cents)),
    row('Deposit hold at pickup (released after return, not charged)', money(b.deposit_cents), 'meta-row'),
    row('Roadmere Rewards points you earn', b.points_earned.toLocaleString('en-US') + ' points', 'meta-row')));
}

// ---------------------------------------------------------------- reservation card
function blockedReason(r, verb) {
  if (r.status !== 'confirmed') return `This reservation is ${STATUS_WORDS[r.status].toLowerCase()} and cannot be ${verb}.`;
  if (r.pickup_at <= nowLocal()) return `This rental has started and cannot be ${verb} online.`;
  return null;
}
function notices(r) {
  const out = [];
  for (const c of r.changes.filter(x => x.kind === 'vehicle_swapped')) {
    const from = cls(c.from.car_class_code).name, to = cls(c.to.car_class_code).name;
    out.push(c.delta_cents < 0
      ? `Roadmere changed your car from ${from} to ${to} on ${atWords(c.at)}. The total is lowered by the class difference of ${money(-c.delta_cents)}${r.rate_type === 'paynow' ? ', refunded to your card' : ''}.`
      : `Roadmere changed your car from ${from} to ${to} on ${atWords(c.at)} at no extra cost.`);
  }
  if (r.closure_event_id && r.status === 'confirmed') {
    const cl = state.catalog.closures.find(x => x.event_id === r.closure_event_id);
    if (cl) out.push(`${station().name} is closed from ${atWords(cl.closed_from)} until ${atWords(cl.closed_until)} (${cl.reason}). You can cancel without a cancellation fee, or move your pickup outside the closure without paying more than your current total.`);
  }
  return out;
}
function resCard(r, actions) {
  const c = cls(r.car_class_code);
  const blocked = blockedReason(r, 'changed or cancelled');
  const modified = r.changes.filter(x => x.kind === 'modified').length;
  return el('article', { class: 'res-card', 'data-code': r.code },
    el('div', { class: 'res-top' }, el('strong', {}, dateWords(r.pickup_at.slice(0, 10))), el('span', { class: 'badge ' + r.status }, STATUS_WORDS[r.status]), el('span', { class: 'code' }, 'Confirmation ', r.code)),
    el('div', { class: 'res-body' },
      el('dl', { class: 'facts' },
        el('dt', {}, 'Pickup'), el('dd', {}, `${localWords(r.pickup_at)}, ${station().name}`),
        el('dt', {}, 'Return'), el('dd', {}, `${localWords(r.return_at)}, ${station().name}`),
        el('dt', {}, 'Car'), el('dd', {}, `${c.name} (${c.example})`),
        el('dt', {}, 'Driver'), el('dd', {}, `${r.driver.first_name} ${r.driver.last_name}, age ${r.driver_age}`),
        r.additional_drivers.length ? [el('dt', {}, 'Additional drivers'), el('dd', {}, r.additional_drivers.map(d => `${d.first_name} ${d.last_name}, age ${d.age}`).join('; '))] : null,
        el('dt', {}, 'Extras'), el('dd', {}, r.extras.length ? r.extras.map(e => extraInfo(e.code).name + (e.qty > 1 ? ' x ' + e.qty : '')).join(', ') : 'None'),
        el('dt', {}, 'Payment'), el('dd', {}, r.rate_type === 'paynow' ? `Pay Now: ${money(r.prepaid_cents)} paid by card ending ${r.card_last4}` : `Pay Later: ${money(r.due_at_counter_cents)} due at the counter (card ending ${r.card_last4} on file)`),
        el('dt', {}, 'Total'), el('dd', {}, money(r.total_cents)))),
    notices(r).map(t => el('p', { class: 'notice warn' }, t)),
    r.refund ? el('p', { class: 'meta' }, `Cancelled ${atWords(r.cancelled_at)}. `, r.rate_type === 'paylater' ? 'Nothing was prepaid; nothing was charged.' : `Cancellation fee ${money(r.refund.fee_cents)}; ${money(r.refund.refund_cents)} back to the card ending ${r.card_last4}.`) : null,
    modified ? el('p', { class: 'meta' }, `Changed ${modified} ${modified === 1 ? 'time' : 'times'}.`) : null,
    actions && r.status === 'confirmed' ? (blocked ? el('p', { class: 'meta' }, blocked)
      : el('div', { class: 'actions' }, link('#/manage/modify?' + qs({ code: r.code }), 'Modify', 'btn'), link('#/manage/cancel?' + qs({ code: r.code }), 'Cancel', 'btn danger'))) : null);
}
async function myReservation(code) {
  return (await call(T('reservations.list'))).reservations.find(x => x.code === code) || null;
}
const notMine = () => el('p', { class: 'notice' }, 'Reservation not found. ', link('#/manage', 'Go to My Reservations'));

// ---------------------------------------------------------------- pages
const pages = {
  async home(q) {
    const upcoming = (await call(T('reservations.list'), { status: 'confirmed' })).reservations;
    const a = state.account.account;
    return el('div', {},
      el('section', { class: 'hero' },
        el('div', { class: 'hero-photo', role: 'img', 'aria-label': 'Photo not included' }, el('span', { class: 'photo-gap' }, 'Photo not included')),
        el('div', { class: 'hero-search' }, el('h1', { class: 'page-title' }, 'Book a car'), searchForm(q))),
      el('section', { class: 'tiles' },
        el('article', { class: 'tile' }, el('h2', {}, 'My Reservations'), el('p', {}, upcoming.length ? `You have ${upcoming.length} upcoming ${upcoming.length === 1 ? 'rental' : 'rentals'}.` : 'No upcoming rentals.'), link('#/manage', 'View or change a reservation', 'btn')),
        el('article', { class: 'tile' }, el('h2', {}, 'Roadmere Rewards'), el('p', {}, `${a.points_balance.toLocaleString('en-US')} points. Earn 1 point per $1 of the base rate.`), link('#/account', 'View account', 'btn')),
        el('article', { class: 'tile' }, el('h2', {}, station().name), el('p', {}, station().address), el('p', { class: 'meta' }, 'Pickup and return at the same location.'))));
  },

  async results(q) {
    const modify = open => el('details', { class: 'modify', open }, el('summary', {}, 'Modify search'), searchForm(q));
    const problem = tripProblem(q);
    if (problem) return el('div', {}, head('Choose a vehicle'), el('p', { class: 'notice warn', id: 'search-problem' }, problem), modify(true));
    const res = await call(T('cars.search'), tripArgs(q));
    const type = GROUPS.some(([k]) => k === q.type) ? q.type : 'all';
    const sort = q.sort === 'price' ? 'price' : 'recommended';
    const priceOf = x => x.pay_now_total_cents ?? x.pay_later_total_cents;
    let list = res.results.filter(x => type === 'all' || GROUP_OF[x.class_code] === type);
    if (sort === 'price') list = [...list].sort((a, b) => priceOf(a) - priceOf(b));
    const chips = el('div', { class: 'chips', role: 'group', 'aria-label': 'Vehicle type' }, GROUPS.map(([k, label]) =>
      link('#/results?' + qs({ ...tripKeys(q), type: k === 'all' ? '' : k, sort: q.sort }), label, 'chip' + (k === type ? ' on' : ''))));
    const sortSel = el('select', { name: 'sort', 'data-nosave': 'true', 'aria-label': 'Sort by', onchange: e => { location.hash = '#/results?' + qs({ ...tripKeys(q), type: q.type, sort: e.target.value === 'price' ? 'price' : '' }); } },
      el('option', { value: 'recommended', selected: sort === 'recommended' }, 'Recommended'), el('option', { value: 'price', selected: sort === 'price' }, 'Price: low to high'));
    const quoteLink = (x, rate) => '#/quote?' + qs({ ...tripKeys(q), cls: x.class_code, rate });
    const cards = list.map(x => {
      const c = cls(x.class_code);
      const col = (rate, label, daily, total, offered) => el('div', { class: 'rate-col' },
        el('span', { class: 'rate-label' }, label),
        offered ? [el('strong', { class: 'daily' }, moneyShort(daily), el('small', {}, '/day')), el('span', { class: 'est' }, `${money(total)} est. total`),
          x.available ? link(quoteLink(x, rate), rate === 'paynow' ? 'Pay Now' : 'Pay Later', 'btn ' + (rate === 'paynow' ? 'primary' : '')) : null]
          : el('span', { class: 'meta not-offered' }, 'Pay Now is not offered for these dates.'));
      return el('article', { class: 'car-card', 'data-class': x.class_code },
        el('div', { class: 'car-head' }, el('span', { class: 'tag' }, `Room for ${x.seats}${x.bags ? ` + ${x.bags} ${x.bags === 1 ? 'bag' : 'bags'}` : ''}`), el('h2', {}, c.name)),
        el('div', { class: 'car-main' },
          el('div', { class: 'car-left' }, photo(c), el('p', { class: 'meta example' }, c.example), features(c)),
          el('div', { class: 'car-rates' },
            col('paynow', 'Pay now and save', x.pay_now_daily_cents, x.pay_now_total_cents, x.pay_now_offered),
            col('paylater', 'Pay later', x.pay_later_daily_cents, x.pay_later_total_cents, true),
            x.available ? null : el('p', { class: 'notice warn' }, `Drivers must be ${c.min_age} or older for this car.`),
            el('p', { class: 'meta' }, `${days(res.days)}, taxes and fees included. Deposit hold ${moneyShort(x.deposit_cents)}.`))));
    });
    const closed = res.closure ? el('p', { class: 'notice warn', id: 'closed' }, `${station().name} is closed from ${atWords(res.closure.closed_from)} until ${atWords(res.closure.closed_until)} (${res.closure.reason}). Choose a pickup and return outside that time.`) : null;
    return el('div', {},
      el('section', { class: 'results-head' },
        el('div', { class: 'trip-bar' }, el('strong', {}, station().name), el('span', { class: 'meta' }, tripLine(q), ` | Driver's age ${q.age}`)),
        modify(false),
        el('h1', { class: 'page-title' }, 'Choose a vehicle'),
        chips,
        el('div', { class: 'sort-row' }, el('label', { class: 'inline' }, 'Sort by ', sortSel), el('span', { class: 'meta', id: 'result-count' }, `${list.length} ${list.length === 1 ? 'Result' : 'Results'}`))),
      closed,
      list.length ? el('section', { id: 'results', 'aria-label': 'Vehicles' }, cards)
        : closed ? null : el('p', { class: 'notice', id: 'no-cars' }, res.results.length ? 'No vehicles of this type for these dates. Choose All vehicles.' : `No vehicles are available for a pickup on ${dateWords(q.pd)}. Try another date.`));
  },

  async quote(q) {
    const problem = tripProblem(q);
    const c = state.catalog.classes.find(x => x.code === q.cls);
    if (problem || !c) return el('div', {}, head('Your rental'), el('p', { class: 'notice warn' }, problem || 'Choose a vehicle first.', ' ', link('#/', 'Start a new search')));
    const rate = q.rate === 'paynow' ? 'paynow' : 'paylater';
    const extras = parseExtras(q.ext), ages = parseAges(q.ad);
    const args = { ...tripArgs(q), car_class_code: c.code, extras, additional_driver_ages: ages };
    const quoteFor = async r => { try { return { b: (await call(T('cars.quote'), { ...args, rate_type: r })).breakdown }; } catch (e) { if (e.code) return { error: e }; throw e; } };
    const [now, later] = [await quoteFor('paynow'), await quoteFor('paylater')];
    const mine = rate === 'paynow' ? now : later;
    const refresh = next => { history.replaceState(null, '', '#/quote?' + qs({ ...tripKeys(q), cls: c.code, rate, ext: q.ext, ad: q.ad, ...next })); render(); };
    const rateRadio = (r, label, x) => el('label', { class: 'radio rate-opt' + (r === rate ? ' on' : '') },
      el('input', { type: 'radio', name: 'rate', value: r, checked: r === rate, disabled: Boolean(x.error), 'data-nosave': 'true', onchange: () => refresh({ rate: r }) }),
      el('span', {}, el('strong', {}, label), x.b ? el('small', {}, `${money(x.b.total_cents)} total${r === 'paynow' ? ', paid now' : ', paid at pickup'}`) : el('small', {}, x.error.message)));
    const extraRows = state.catalog.extras.filter(e => e.code !== 'ADR').map(e => {
      const have = extras.find(x => x.code === e.code);
      const setQty = n => refresh({ ext: extrasText([...extras.filter(x => x.code !== e.code), ...(n > 0 ? [{ code: e.code, qty: n }] : [])].sort((a, b) => a.code.localeCompare(b.code))) });
      const control = e.max_qty === 1
        ? el('input', { type: 'checkbox', name: 'x_' + e.code, checked: Boolean(have), 'data-nosave': 'true', 'aria-label': 'Add ' + e.name, onchange: ev => setQty(ev.target.checked ? 1 : 0) })
        : el('select', { name: 'x_' + e.code, 'data-nosave': 'true', 'aria-label': e.name + ' quantity', onchange: ev => setQty(Number(ev.target.value)) },
          Array.from({ length: e.max_qty + 1 }, (_, n) => el('option', { value: n, selected: n === (have ? have.qty : 0) }, n)));
      return el('li', { class: 'extra', 'data-extra': e.code }, el('label', { class: 'extra-name' }, control, el('span', {}, el('strong', {}, e.name), el('small', {}, e.description))), el('span', { class: 'extra-price' }, `${money(e.per_day_cents)} per day`));
    });
    const saved = state.account.drivers.filter(d => d.role !== 'primary');
    const ageInputs = ages.map((a, i) => el('input', { type: 'number', min: 20, max: 99, name: 'ad' + i, value: a, 'data-nosave': 'true', 'aria-label': `Additional driver ${i + 1} age` }));
    const applyAges = () => {
      const list = ageInputs.map(x => x.value.trim());
      if (list.some(v => !/^\d{1,2}$/.test(v) || Number(v) < 20)) return showError(Error('Each additional driver must be at least 20. Enter the age as a whole number.'));
      refresh({ ad: list.join(',') });
    };
    const drivers = el('section', { class: 'panel', id: 'additional-drivers' }, el('h2', {}, 'Additional drivers'),
      el('p', { class: 'meta' }, `${money(extraInfo('ADR').per_day_cents)} per driver per day. A driver under 25 adds the young driver fee. Names are entered at checkout.`),
      saved.length ? el('p', { class: 'meta' }, 'Saved drivers: ', saved.map(d => `${d.first_name} ${d.last_name}, age ${ageOn(d.date_of_birth, q.pd)} at pickup`).join('; ')) : null,
      ageInputs.map((inp, i) => el('div', { class: 'row' }, el('label', { class: 'field small' }, `Driver ${i + 2} age`, inp),
        el('button', { class: 'btn small', type: 'button', onclick: () => refresh({ ad: ages.filter((_, j) => j !== i).join(',') }) }, 'Remove'))),
      el('div', { class: 'row' },
        ages.length ? el('button', { class: 'btn small', type: 'button', onclick: applyAges }, 'Update ages') : null,
        ages.length < 3 ? el('button', { class: 'btn small', type: 'button', id: 'add-driver', onclick: () => refresh({ ad: [...ages, saved[ages.length] ? ageOn(saved[ages.length].date_of_birth, q.pd) : 30].join(',') }) }, 'Add a driver') : null));
    const summary = el('section', { class: 'panel summary', id: 'trip-summary' },
      el('div', { class: 'sum-car' }, photo(c), el('div', {}, el('h2', {}, c.name), el('p', { class: 'meta' }, c.example), features(c))),
      el('dl', { class: 'facts' },
        el('dt', {}, 'Pickup'), el('dd', {}, `${localWords(`${q.pd}T${q.pt}`)}, ${station().name}`),
        el('dt', {}, 'Return'), el('dd', {}, `${localWords(`${q.rd}T${q.rt}`)}, ${station().name}`),
        el('dt', {}, 'Driver\'s age'), el('dd', {}, q.age)),
      link('#/results?' + qs(tripKeys(q)), 'Change vehicle'));
    return el('div', { class: 'quote' }, head('Your rental'), summary,
      el('div', { class: 'quote-grid' },
        el('div', {},
          el('section', { class: 'panel', id: 'rate-choice' }, el('h2', {}, 'How do you want to pay?'), rateRadio('paynow', 'Pay Now', now), rateRadio('paylater', 'Pay Later', later)),
          el('section', { class: 'panel', id: 'extras' }, el('h2', {}, 'Protections and extras'), el('ul', { class: 'extras' }, extraRows)),
          drivers),
        el('aside', { class: 'panel', id: 'quote-total' }, el('h2', {}, 'Price details'),
          mine.b ? [priceTable(mine.b, rate), link('#/checkout?' + qs({ ...tripKeys(q), cls: c.code, rate, ext: q.ext, ad: q.ad }), 'Continue to Checkout', 'btn primary block')]
            : el('p', { class: 'notice warn', id: 'quote-problem' }, mine.error.message))));
  },

  async checkout(q) {
    const problem = tripProblem(q);
    const c = state.catalog.classes.find(x => x.code === q.cls);
    if (problem || !c) return el('div', {}, head('Checkout'), el('p', { class: 'notice warn' }, problem || 'Choose a vehicle first.', ' ', link('#/', 'Start a new search')));
    const rate = q.rate === 'paynow' ? 'paynow' : 'paylater';
    const extras = parseExtras(q.ext), ages = parseAges(q.ad);
    const base = { ...tripArgs(q), car_class_code: c.code, rate_type: rate, extras };
    let b;
    try { b = (await call(T('cars.quote'), { ...base, additional_driver_ages: ages })).breakdown; }
    catch (e) { if (e.code) return el('div', {}, head('Checkout'), el('p', { class: 'notice warn', id: 'quote-problem' }, e.message, ' ', link('#/results?' + qs(tripKeys(q)), 'Choose another vehicle'))); throw e; }
    const p = primary();
    const input = (name, label, value = '', attrs = {}) => el('label', { class: 'field' }, label, el('input', { type: 'text', name, value, maxlength: 60, ...attrs }));
    const saved = state.account.drivers.filter(d => d.role !== 'primary');
    const addFields = [];
    const addRows = ages.map((a, i) => {
      const first = el('input', { type: 'text', name: `ad${i}_first`, maxlength: 60, 'aria-label': `Additional driver ${i + 1} first name` });
      const last = el('input', { type: 'text', name: `ad${i}_last`, maxlength: 60, 'aria-label': `Additional driver ${i + 1} last name` });
      addFields.push({ first, last, age: a });
      const pick = saved.length ? el('select', { 'data-nosave': 'true', 'aria-label': `Saved driver for additional driver ${i + 1}`, onchange: e => { const d = saved.find(x => x.profile_id === e.target.value); if (d) { first.value = d.first_name; last.value = d.last_name; saveDraft(); } } },
        el('option', { value: '' }, 'Choose a saved driver'), saved.map(d => el('option', { value: d.profile_id }, `${d.first_name} ${d.last_name}`))) : null;
      return el('div', { class: 'driver-block', 'data-driver': i + 2 }, el('h3', {}, `Additional driver ${i + 1}, age ${a}`), pick ? el('label', { class: 'field' }, 'Saved drivers', pick) : null,
        el('div', { class: 'form-grid' }, el('label', { class: 'field' }, 'First name', first), el('label', { class: 'field' }, 'Last name', last)));
    });
    const card = cardFields(`${p.first_name} ${p.last_name}`);
    const form = el('form', { class: 'panel form', id: 'checkout-form', 'aria-label': 'Driver and payment', novalidate: true, onsubmit: e => {
      e.preventDefault();
      const v = n => (form.querySelector(`[name=${n}]`).value || '').trim();
      if (!v('first_name') || !v('last_name')) return showError(Error('Enter the driver\'s first and last name.'));
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v('email'))) return showError(Error('Enter an email address such as name@example.com.'));
      const additional = [];
      for (const [i, f] of addFields.entries()) {
        if (!f.first.value.trim() || !f.last.value.trim()) return showError(Error(`Enter a first and last name for additional driver ${i + 1}.`));
        additional.push({ first_name: f.first.value.trim(), last_name: f.last.value.trim(), age: f.age });
      }
      const cd = card.read(); if (cd.error) return showError(Error(cd.error));
      const args = { ...base, driver: { first_name: v('first_name'), last_name: v('last_name'), email: v('email'), phone: v('phone'), license_number: v('license') }, ...cd.args };
      if (additional.length) args.additional_drivers = additional;
      write(T('reservations.create'), args, r => `Your car is reserved. Confirmation number ${r.reservation.code}.`, r => '#/confirmation?' + qs({ code: r.reservation.code }));
    } },
    el('fieldset', {}, el('legend', {}, 'Driver'), el('div', { class: 'form-grid' },
      input('first_name', 'First name', p.first_name, { autocomplete: 'given-name' }), input('last_name', 'Last name', p.last_name, { autocomplete: 'family-name' }),
      input('email', 'Email', p.email, { type: 'email', maxlength: 120 }), input('phone', 'Phone (optional)', p.phone, { type: 'tel', maxlength: 30 }),
      input('license', 'Driver\'s license number (optional)', p.license_number, { maxlength: 30 }))),
    addRows.length ? el('fieldset', {}, el('legend', {}, 'Additional drivers'), addRows) : null,
    el('fieldset', {}, el('legend', {}, 'Payment'),
      el('p', { class: 'meta' }, rate === 'paynow' ? `Pay Now: ${money(b.total_cents)} is charged to this card when you book.` : 'Pay Later: nothing is charged now. The card holds the reservation; you pay at the counter.'),
      card.nodes),
    el('p', { class: 'meta' }, rate === 'paynow' ? state.catalog.policies.pay_now_cancellation : state.catalog.policies.pay_later_cancellation),
    el('button', { class: 'btn primary', type: 'submit', 'data-write': 'create' }, 'Book Now'));
    return el('div', { class: 'checkout' }, head('Checkout'),
      el('div', { class: 'quote-grid' }, form,
        el('aside', { class: 'panel', id: 'checkout-summary' }, el('h2', {}, `${c.name}, ${RATE_WORDS[rate]}`), el('p', { class: 'meta' }, tripLine(q)), priceTable(b, rate),
          link('#/quote?' + qs({ ...tripKeys(q), cls: c.code, rate, ext: q.ext, ad: q.ad }), 'Change extras or payment'))));
  },

  async confirmation(q) {
    const r = await myReservation(q.code);
    if (!r) return notMine();
    return el('div', {}, head('Your car is reserved'), el('p', { class: 'notice ok', id: 'confirmation' }, 'Confirmation number ', el('strong', { class: 'code' }, r.code)), resCard(r, true),
      el('section', { class: 'panel' }, el('h2', {}, 'Price details'), priceTable(r.breakdown, r.rate_type, 'confirmation-price')),
      el('p', {}, link('#/manage', 'Go to My Reservations', 'btn'), ' ', link('#/', 'Book another car', 'btn')));
  },

  async manage(q) {
    const list = (await call(T('reservations.list'))).reservations;
    let found = null;
    if (q.code && q.last) found = (await call(T('reservations.find'), { code: q.code.slice(0, 12), last_name: q.last.slice(0, 60) })).reservation;
    const code = el('input', { type: 'text', name: 'code', value: q.code || '', maxlength: 12, autocomplete: 'off' });
    const last = el('input', { type: 'text', name: 'last', value: q.last || '', maxlength: 60 });
    const lookup = el('form', { class: 'panel lookup', id: 'lookup-form', 'aria-label': 'Find your reservation', novalidate: true, onsubmit: e => {
      e.preventDefault();
      if (!code.value.trim() || !last.value.trim()) return showError(Error('Enter a confirmation number and a last name.'));
      const target = '#/manage?' + qs({ code: code.value.trim().toUpperCase(), last: last.value.trim() });
      if (target === location.hash) render(); else location.hash = target;
    } }, el('h2', {}, 'Find a reservation'), el('div', { class: 'row' }, el('label', { class: 'field' }, 'Confirmation number', code), el('label', { class: 'field' }, 'Last name', last), el('button', { class: 'btn primary', type: 'submit' }, 'Find Reservation')),
    q.code && q.last ? (found ? el('div', { id: 'lookup-result' }, resCard(found, true)) : el('p', { class: 'notice warn', id: 'lookup-result' }, 'No reservation matches that confirmation number and last name.')) : null);
    const upcoming = list.filter(r => r.status === 'confirmed').sort((a, b) => a.pickup_at.localeCompare(b.pickup_at));
    const past = list.filter(r => r.status !== 'confirmed');
    return el('div', {}, head('My Reservations'), lookup,
      el('section', { id: 'upcoming' }, el('h2', {}, 'Upcoming rentals'), upcoming.length ? upcoming.map(r => resCard(r, true)) : el('p', { class: 'meta' }, 'No upcoming rentals.')),
      el('section', { id: 'past' }, el('h2', {}, 'Past and cancelled rentals'), past.length ? el('div', { class: 'table-wrap' }, el('table', { class: 'list' },
        el('thead', {}, el('tr', {}, ['Pickup', 'Return', 'Car', 'Payment', 'Extras', 'Total', 'Status', 'Confirmation'].map(h => el('th', {}, h)))),
        el('tbody', {}, past.map(r => el('tr', { 'data-code': r.code },
          el('td', { 'data-label': 'Pickup' }, localWords(r.pickup_at)), el('td', { 'data-label': 'Return' }, localWords(r.return_at)),
          el('td', { 'data-label': 'Car' }, cls(r.car_class_code).name), el('td', { 'data-label': 'Payment' }, RATE_WORDS[r.rate_type]),
          el('td', { 'data-label': 'Extras' }, r.extras.length ? r.extras.map(e => extraInfo(e.code).name).join(', ') : 'None'),
          el('td', { 'data-label': 'Total' }, money(r.total_cents)), el('td', { 'data-label': 'Status' }, STATUS_WORDS[r.status]), el('td', { 'data-label': 'Confirmation' }, r.code)))))) : el('p', { class: 'meta' }, 'No past rentals.')));
  },

  async modify(q) {
    const r = await myReservation(q.code);
    if (!r) return notMine();
    const blocked = blockedReason(r, 'changed');
    if (blocked) return el('div', {}, head('Modify reservation'), el('p', { class: 'notice', id: 'cannot' }, blocked, ' ', link('#/manage', 'Back to My Reservations')), resCard(r, false));
    const next = { pd: q.pd || r.pickup_at.slice(0, 10), pt: q.pt || r.pickup_at.slice(11, 16), rd: q.rd || r.return_at.slice(0, 10), rt: q.rt || r.return_at.slice(11, 16), cls: q.cls || r.car_class_code };
    const pd = el('input', { type: 'date', name: 'new_pd', value: next.pd, 'aria-label': 'New pickup date' }), rd = el('input', { type: 'date', name: 'new_rd', value: next.rd, 'aria-label': 'New return date' });
    const pt = timeSelect('new_pt', next.pt, 'New pickup time'), rt = timeSelect('new_rt', next.rt, 'New return time');
    const carSel = el('select', { name: 'new_cls', 'aria-label': 'Car' }, state.catalog.classes.map(c => el('option', { value: c.code, selected: c.code === next.cls }, c.name)));
    const form = el('form', { class: 'panel form', id: 'modify-form', novalidate: true, onsubmit: e => {
      e.preventDefault();
      const n = { pd: pd.value, pt: pt.value, rd: rd.value, rt: rt.value, age: String(r.driver_age) };
      const problem = tripProblem(n);
      if (problem) return showError(Error(problem));
      const target = '#/manage/modify?' + qs({ code: r.code, pd: n.pd, pt: n.pt, rd: n.rd, rt: n.rt, cls: carSel.value, review: '1' });
      if (target === location.hash) render(); else location.hash = target;
    } }, el('h2', {}, 'New details'),
    el('div', { class: 'search-grid' }, el('label', { class: 'field' }, 'Pickup date', pd), el('label', { class: 'field' }, 'Pickup time', pt), el('label', { class: 'field' }, 'Return date', rd), el('label', { class: 'field' }, 'Return time', rt), el('label', { class: 'field' }, 'Car', carSel)),
    el('p', { class: 'meta' }, `Your ${RATE_WORDS[r.rate_type]} rate type, extras and drivers stay the same. There is no change fee.`),
    el('button', { class: 'btn', type: 'submit' }, 'Review Changes'));
    let preview = null;
    if (q.review === '1') {
      const args = { code: r.code, pickup_at: `${next.pd}T${next.pt}`, return_at: `${next.rd}T${next.rt}`, dropoff_location_code: r.dropoff_location_code, car_class_code: next.cls };
      const problem = tripProblem({ ...next, age: String(r.driver_age) });
      let p = null, err = problem;
      if (!problem) { try { p = (await call(T('reservations.modify_preview'), args)).preview; } catch (e) { if (!e.code) throw e; err = e.message; } }
      preview = p ? el('section', { class: 'panel', id: 'modify-preview' }, el('h2', {}, 'Review your changes'),
        el('p', {}, `${cls(next.cls).name}, ${localWords(args.pickup_at)} to ${localWords(args.return_at)}`),
        el('table', { class: 'price' }, el('tbody', {},
          el('tr', {}, el('td', {}, 'Current total'), el('td', {}, money(p.old_total_cents))),
          el('tr', {}, el('td', {}, 'New total'), el('td', { id: 'new-total' }, money(p.new_total_cents))),
          p.waived_cents ? el('tr', {}, el('td', {}, 'Not charged because of the location closure'), el('td', {}, money(p.waived_cents))) : null,
          el('tr', { class: 'total' }, el('td', {}, r.rate_type === 'paynow' ? (p.additional_charge_cents ? 'Charged to your card' : p.refund_cents ? 'Refunded to your card' : 'Difference') : 'Due at the counter'),
            el('td', { id: 'difference' }, r.rate_type === 'paynow' ? money(p.additional_charge_cents || p.refund_cents) : money(p.new_due_at_counter_cents))),
          el('tr', {}, el('td', { class: 'meta' }, 'Roadmere Rewards points'), el('td', { class: 'meta' }, (p.points_delta > 0 ? '+' : '') + p.points_delta.toLocaleString('en-US'))))),
        el('details', {}, el('summary', {}, 'New price details'), priceTable(p.breakdown, r.rate_type, 'modify-price')),
        el('button', { class: 'btn primary', type: 'button', 'data-write': 'modify', onclick: () => write(T('reservations.modify'), args,
          x => `Reservation ${r.code} changed. ${r.rate_type === 'paynow' ? (x.preview.additional_charge_cents ? money(x.preview.additional_charge_cents) + ' was charged to your card.' : x.preview.refund_cents ? money(x.preview.refund_cents) + ' was refunded to your card.' : 'Nothing was charged.') : `${money(x.preview.new_due_at_counter_cents)} is due at the counter.`}`, () => '#/manage') }, 'Confirm Changes'))
        : el('p', { class: 'notice warn', id: 'modify-problem' }, err);
    }
    return el('div', {}, head('Modify reservation'), resCard(r, false), form, preview);
  },

  async cancel(q) {
    const r = await myReservation(q.code);
    if (!r) return notMine();
    const blocked = blockedReason(r, 'cancelled');
    if (blocked) return el('div', {}, head('Cancel reservation'), el('p', { class: 'notice', id: 'cannot' }, blocked, ' ', link('#/manage', 'Back to My Reservations')), resCard(r, false));
    const p = (await call(T('reservations.cancel_preview'), { code: r.code })).preview;
    const line = (label, value, id) => el('tr', { id }, el('td', {}, label), el('td', {}, value));
    return el('div', {}, head('Cancel reservation'), resCard(r, false),
      el('section', { class: 'panel', id: 'cancel-preview' }, el('h2', {}, 'If you cancel now'),
        p.fee_waived_cents ? el('p', { class: 'notice warn' }, 'The location is closed during this rental, so there is no cancellation fee.') : null,
        el('table', { class: 'price' }, el('tbody', {},
          r.rate_type === 'paynow' ? [line('Prepaid', money(p.prepaid_cents), 'cancel-prepaid'), line('Cancellation fee', money(p.fee_cents), 'cancel-fee'), line(`Back to your card ending ${r.card_last4}`, money(p.refund_cents), 'cancel-refund')]
            : line('Pay Later: nothing was prepaid', 'No fee', 'cancel-fee'),
          line('Roadmere Rewards points removed', p.points_clawed_back.toLocaleString('en-US'), 'cancel-points'))),
        el('p', { class: 'meta' }, r.rate_type === 'paynow' ? state.catalog.policies.pay_now_cancellation : state.catalog.policies.pay_later_cancellation),
        el('button', { class: 'btn danger', type: 'button', 'data-write': 'cancel', onclick: () => write(T('reservations.cancel'), { code: r.code }, x => `Reservation ${r.code} cancelled. ${plain(x.preview.summary)}`, () => '#/manage') }, 'Cancel Reservation'),
        ' ', link('#/manage', 'Keep this reservation')));
  },

  async account() {
    const a = state.account, p = a.preferences;
    return el('div', {}, head('Roadmere Rewards'),
      el('section', { class: 'tiles' },
        el('article', { class: 'tile' }, el('h2', {}, a.account.name), el('p', {}, `Member number ${a.account.member_number}`), el('p', { class: 'meta' }, a.account.email), el('p', { class: 'meta' }, `Member since ${atWords(a.account.opened_at).replace(/,? \d+:\d+.*$/, '')}`)),
        el('article', { class: 'tile', id: 'points-balance' }, el('h2', {}, 'Points'), el('p', { class: 'big' }, a.account.points_balance.toLocaleString('en-US')), el('p', { class: 'meta' }, state.catalog.policies.points)),
        el('article', { class: 'tile', id: 'rental-counts' }, el('h2', {}, 'Rentals'), el('p', {}, `${a.counts.confirmed} upcoming, ${a.counts.completed} completed, ${a.counts.cancelled} cancelled`), link('#/manage', 'My Reservations', 'btn'))),
      el('section', { class: 'panel' }, el('h2', {}, 'Rental preferences'), el('dl', { class: 'facts' },
        el('dt', {}, 'Location'), el('dd', {}, p.location_code ? station().name : 'No preference'),
        el('dt', {}, 'Car'), el('dd', {}, p.car_class_code ? cls(p.car_class_code).name : 'No preference'),
        el('dt', {}, 'Payment'), el('dd', {}, p.rate_type ? RATE_WORDS[p.rate_type] : 'No preference'),
        el('dt', {}, 'Extras'), el('dd', {}, p.extras.length ? p.extras.map(e => extraInfo(e.code).name + (e.qty > 1 ? ' x ' + e.qty : '')).join(', ') : 'None'))),
      el('section', { class: 'panel' }, el('h2', {}, 'Drivers'), el('ul', { class: 'drivers' }, a.drivers.map(d => el('li', {}, `${d.first_name} ${d.last_name}`, ' ',
        el('span', { class: 'meta' }, d.role === 'primary' ? 'Account holder' : 'Additional driver', `, born ${dateWords(d.date_of_birth, { month: 'short', day: 'numeric', year: 'numeric' })}`, d.license_number ? `, license ${d.license_number}` : ''))))),
      el('section', {}, el('h2', {}, 'Points activity'), el('div', { class: 'table-wrap' }, el('table', { class: 'list', id: 'ledger' },
        el('thead', {}, el('tr', {}, ['Date', 'Activity', 'Details', 'Points', 'Balance'].map(h => el('th', {}, h)))),
        el('tbody', {}, a.ledger.map(e => el('tr', {},
          el('td', { 'data-label': 'Date' }, atWords(e.created_at)), el('td', { 'data-label': 'Activity' }, LEDGER_WORDS[e.kind] || 'Points change'), el('td', { 'data-label': 'Details' }, e.description),
          el('td', { 'data-label': 'Points' }, e.points_delta ? (e.points_delta > 0 ? '+' : '') + e.points_delta.toLocaleString('en-US') : '0'),
          el('td', { 'data-label': 'Balance' }, e.balance_after.toLocaleString('en-US')))))))));
  },
};

function cardFields(name) {
  const number = el('input', { type: 'text', inputmode: 'numeric', name: 'card_number', 'data-private': 'true', autocomplete: 'off', maxlength: 25, placeholder: '12 to 19 digits' });
  const expiry = el('input', { type: 'text', name: 'card_expiry', 'data-private': 'true', autocomplete: 'off', maxlength: 5, placeholder: 'MM/YY' });
  const cvv = el('input', { type: 'text', inputmode: 'numeric', name: 'card_cvv', 'data-private': 'true', autocomplete: 'off', maxlength: 4, placeholder: '3 or 4 digits' });
  const holder = el('input', { type: 'text', name: 'card_name', value: name, maxlength: 80 });
  return {
    nodes: [el('div', { class: 'form-grid' }, el('label', { class: 'field' }, 'Card number (simulated, no charge is made)', number), el('label', { class: 'field' }, 'Expiration', expiry),
      el('label', { class: 'field' }, 'Security code', cvv), el('label', { class: 'field' }, 'Name on card', holder))],
    read() {
      if (!/^\d{12,19}$/.test(number.value.replace(/[\s-]/g, ''))) return { error: 'Enter a card number of 12 to 19 digits.' };
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry.value.trim())) return { error: 'Enter the card expiration as MM/YY, for example 09/29.' };
      if (!/^\d{3,4}$/.test(cvv.value.trim())) return { error: 'Enter the 3 or 4 digit security code.' };
      return { args: { card_number: number.value.trim(), card_expiry: expiry.value.trim(), card_cvv: cvv.value.trim(), card_name: holder.value.trim() } };
    },
  };
}

const ROUTES = {
  '': r => pages.home(r.query), results: r => pages.results(r.query), quote: r => pages.quote(r.query), checkout: r => pages.checkout(r.query), confirmation: r => pages.confirmation(r.query),
  manage: r => r.parts[1] === 'cancel' ? pages.cancel(r.query) : r.parts[1] === 'modify' ? pages.modify(r.query) : r.parts.length === 1 ? pages.manage(r.query) : null,
  account: r => r.parts.length === 1 ? pages.account() : null,
};
const NAV = [['#/', 'Book a Car', r => !r.parts.length || ['results', 'quote', 'checkout', 'confirmation'].includes(r.parts[0])], ['#/manage', 'My Reservations', r => r.parts[0] === 'manage'],
  ['#/account', 'Roadmere Rewards', r => r.parts[0] === 'account']];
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
    signedIn.textContent = `${state.account.account.name} | ${state.account.account.points_balance.toLocaleString('en-US')} points`;
    main.replaceChildren(view);
    restoreDraft();
    document.title = ((view.querySelector('.page-title') || {}).textContent || 'Roadmere Car Rental') + ' | Roadmere Car Rental';
  } catch (e) {
    if (t === ticket) {
      main.replaceChildren(el('p', { class: 'notice warn' }, e.message, ' ', el('button', { class: 'btn small', type: 'button', onclick: () => render() }, 'Try again'), ' ', link('#/', 'Go to the home page')));
      showError(e);
    }
  } finally { if (t === ticket) setBusy(false); }
}

const signedIn = el('span', { class: 'who', id: 'signed-in' });
app.replaceChildren(
  el('div', { class: 'sim-banner' }, el('div', { class: 'rm-wrap' }, 'Roadmere Car Rental is a simulated booking website for testing. No real reservation, rental or payment is made.')),
  el('header', { class: 'rm-top' }, el('div', { class: 'rm-wrap rm-mast' },
    el('a', { class: 'logo', href: '#/', 'aria-label': 'Roadmere Car Rental home' }, el('img', { src: '/logo.svg', alt: '', width: 34, height: 34 }), el('strong', {}, 'Roadmere')),
    el('nav', { 'aria-label': 'Main' }, navList), signedIn)),
  el('div', { class: 'rm-wrap' }, status),
  main,
  el('footer', { class: 'rm-foot' }, el('div', { class: 'rm-wrap' },
    el('p', {}, 'Rates at Washington DC Union Station. Extras, the young driver fee, deposits, points and the account are modeled for this environment.'),
    el('p', {}, 'Roadmere Car Rental is a simulated website. It is not affiliated with any car rental company.'))));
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
