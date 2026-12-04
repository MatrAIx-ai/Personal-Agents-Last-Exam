// The customer portal of one repair shop: Estimate & repair, Appointments, Invoice & payment,
// and the booking page.
//
// This file owns only presentation. Every value on the page was read through the same Agent MCP
// tools an Agent uses, every button calls one of them, and nothing is stored in the browser: the
// App's records are the single source of truth, and the address says which view of them is open.
// Each view has an address of its own, so a reload, the back button and a direct visit show it again.
//
// The page is written for the customer. It is laid out like the documents and screens it stands
// for (see evidence/reference-comparison.md): the shop's name and address at the top, an estimate
// with its lines, subtotals and total and one answer per line, an invoice with the amount due and
// a payment, and a booking page that stands alone, as the reference's does: a narrow card with a
// picture at its head, one step at a time and one button at its foot. Record IDs, stored instants
// and integer cents are not shown: a line is named by its description, a time is written as the
// shop's wall clock and an amount in the shop's currency. What a check needs to compare with the
// records is kept in attributes (data-line, data-state, data-failure, <time datetime>), not in the text.
//
// The records are shared with the MCP tools, so the page also looks at them every few seconds and
// when its window gets the focus, and follows a change made elsewhere without a click.
//
// A write carries the version the page last read. If the records changed in the meantime the App
// refuses it and the page says that it was out of date. If no answer to a payment arrives, the page
// does not claim either outcome: it offers to send the identical request once more, which the App
// answers with its first result and never stores twice.
const APP = 'auto-repair-shop';
const T = name => APP + '.' + name;
const sameVersion = (a, b) => Boolean(a && b) && a.epoch === b.epoch && a.revision === b.revision;

// ---- building blocks ---------------------------------------------------------------
// Text is always inserted as text. The Host's policy allows no inline style, so a look is a class
// in site.css, and a drawing is an SVG element with its own attributes.
const fill = (node, attrs, children) => {
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class' && !(node instanceof SVGElement)) node.className = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v);
  }
  for (const c of children.flat()) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
};
const el = (name, attrs = {}, ...children) => fill(document.createElement(name), attrs, children);
const svg = (name, attrs = {}, ...children) => fill(document.createElementNS('http://www.w3.org/2000/svg', name), attrs, children);

// ---- the connection: the Host's session and its two routes -----------------------------
let csrf = '', tools = [], version = null, aux = {account: null, policy: null};
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {}, ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
// A refusal by the App carries its code and its own sentence; a failure of the connection carries no code.
async function call(name, args) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) throw Object.assign(Error(r.message || r.status), {code: r.status});
  return r;
}
// The reads and writes under way; the page says it is busy until the last one has ended.
const app = document.querySelector('#app');
let pending = 0, writing = false;
const begin = () => { pending++; app.setAttribute('aria-busy', 'true'); };
const end = () => { pending = Math.max(0, pending - 1); if (!pending) app.setAttribute('aria-busy', 'false'); };
// One write. It carries the version the page last read, so the App refuses it when the records have
// moved on, and a request ID that stays the same for the same request until an answer has come back,
// so a request sent again after a lost answer is never stored twice.
const pendingWrites = new Map();
async function perform(name, args) {
  if (writing) throw Error('An operation is already in progress.');
  const tool = tools.find(t => t.name === name);
  if (!tool) throw Error('This is not available on this account.');
  const payload = structuredClone(args);
  let key = null;
  if (tool.inputSchema.properties.expected_version) {
    payload.expected_version = structuredClone(version);
    key = name + JSON.stringify(payload);
    if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
    payload.request_id = pendingWrites.get(key);
  }
  writing = true;
  begin();
  try {
    const result = await call(name, payload);
    if (key) pendingWrites.delete(key);
    return result;
  } finally { writing = false; end(); }
}

// ---- the page frame ----------------------------------------------------------------
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const brand = el('a', {class: 'brand', href: '/'});
const who = el('div', {class: 'who'});
const nav = el('nav', {class: 'views wrap', 'aria-label': 'Customer portal'});
const view = el('main', {id: 'view'});
const foot = el('footer', {class: 'site-foot wrap'});
function showError(error) { status.textContent = error.message; status.dataset.error = 'true'; }
app.replaceChildren(el('header', {class: 'site-head'}, el('div', {class: 'wrap top'}, brand, who), nav), status, view, foot);
// The shop's mark: a wrench on the shop's colour. The same drawing is the page's icon.
const shopMark = () => svg('svg', {class: 'mark', viewBox: '0 0 64 64', 'aria-hidden': 'true'},
  svg('rect', {width: 64, height: 64, rx: 14, fill: '#1f5a96'}),
  svg('path', {fill: '#fff', d: 'M41.6 12.5a11 11 0 0 0-13.9 13.8L13.6 40.4a5 5 0 0 0 0 7.1l2.9 2.9a5 5 0 0 0 7.1 0l14.1-14.1a11 11 0 0 0 13.8-13.9l-6.7 6.7-6.1-1.7-1.7-6.1zM19 47.3a2.3 2.3 0 1 1 0-4.6 2.3 2.3 0 0 1 0 4.6z'}));

// ---- addresses -------------------------------------------------------------------------
// One address per view and vehicle: /repair/<plate>, /appointments/<plate>, /invoice/<plate>,
// /garage/<plate>, /activity/<plate>, the review of an estimate /review/<plate>, and the booking page
// /book/<plate> with its steps /time and /details. A view without a plate shows the first vehicle.
// What is chosen and not yet sent (a booking, the answers of a review) and a filter are in the query,
// so a page can be reloaded and gone back to.
const PATHS = {orders: 'repair', appointments: 'appointments', ledger: 'invoice', garage: 'garage', activity: 'activity', review: 'review', book: 'book'};
const TITLES = {orders: 'Estimate & repair', appointments: 'Appointments', ledger: 'Invoice & payment', garage: 'My garage', activity: 'Activity', review: 'Review the estimate', book: 'Book an appointment'};
const vehicles = () => aux.account ? aux.account.vehicles : [];
const plateSlug = vehicle => vehicle.plate.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const urlOf = (section, vehicle, more = '') => '/' + PATHS[section] + (vehicle ? '/' + plateSlug(vehicle) : '') + more;
function route() {
  let parts;
  try { parts = location.pathname.split('/').filter(Boolean).map(decodeURIComponent); } catch { return {section: 'missing'}; }
  const section = parts.length ? Object.keys(PATHS).find(k => PATHS[k] === parts[0]) : 'orders';
  if (!section) return {section: 'missing'};
  const q = new URLSearchParams(location.search);
  if (section === 'review') {
    if (parts.length > 2) return {section: 'missing'};
    const lines = q.getAll('line').map(x => x.split(':')).filter(x => x.length === 2 && /^[a-z0-9-]+$/.test(x[0]) && ['authorize', 'hold', 'decline', 'revoke'].includes(x[1]));
    return {section, plate: parts[1] || null, estimate: q.get('estimate') || '', lines, returns: q.getAll('return')};
  }
  if (section === 'activity') {
    if (parts.length > 2) return {section: 'missing'};
    const more = Number(q.get('more') || 1);
    return {section, plate: parts[1] || null, show: ['shop', 'you'].includes(q.get('show')) ? q.get('show') : 'all', more: Number.isInteger(more) && more >= 1 && more <= 100 ? more : 1};
  }
  if (section !== 'book') return parts.length > 2 ? {section: 'missing'} : {section, plate: parts[1] || null};
  const step = parts.length === 2 ? 1 : parts.length === 3 ? ({time: 2, details: 3})[parts[2]] : 0;
  if (!step) return {section: 'missing'};
  const day = q.get('day') || '', time = q.get('time') || '';
  return {section, plate: parts[1], step, service: q.get('service') || '', day: /^\d{4}-\d\d-\d\d$/.test(day) ? day : '', time: /^\d\d:\d\d$/.test(time) ? time : ''};
}
const bookUrl = (vehicle, step, chosen = {}) => {
  const q = new URLSearchParams();
  for (const key of ['service', 'day', 'time']) if (chosen[key]) q.set(key, chosen[key]);
  const text = q.toString();
  return urlOf('book', vehicle, ['', '/time', '/details'][step - 1] + (text ? '?' + text : ''));
};
// What the address names, once the account has been read.
let shown = {section: 'orders', vehicle: null, route: {}};
// Where the reader was when the page read the records again by itself; a part that arrives later puts them back there.
let keep = null;
function go(path, {replace = false, top = true} = {}) {
  if (path !== location.pathname + location.search) history[replace ? 'replaceState' : 'pushState'](null, '', path);
  render();
  if (top) window.scrollTo(0, 0);
}
// A link to another view of this page changes the address and draws the view; it does not load the page again.
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const a = event.target.closest && event.target.closest('a[href]');
  if (!a || a.target || a.origin !== location.origin) return;
  event.preventDefault();
  go(a.pathname + a.search);
});
window.addEventListener('popstate', () => render());

// ---- reading the records ------------------------------------------------------------------
// The account, with its open orders and appointments, and the shop's policy, at one version; if a
// change landed between the two reads they are read again.
async function load() {
  const read = name => tools.some(t => t.name === T(name)) ? call(T(name), {}) : Promise.resolve(null);
  for (let attempt = 0; ; attempt++) {
    const [account, policy] = await Promise.all([read('account.get'), read('policy.get')]);
    const versions = [account, policy].filter(Boolean).map(r => r.version);
    if (versions.every(v => sameVersion(v, versions[0])) || attempt === 2) return {account, policy, version: versions[0] || null};
  }
}
async function refresh() {
  begin();
  try {
    tools = (await request('/api/tools')).tools;
    const got = await load();
    aux = {account: got.account, policy: got.policy};
    version = got.version;
    if (aux.account) { currency = aux.account.shop.currency; zone = aux.account.shop.timezone; }
    render();
    status.textContent = 'Up to date';
    delete status.dataset.error;
  } catch (error) { showError(error); }
  finally { end(); }
}
// The records are shared: an Agent working through MCP, or an event the shop applies, can change
// them while a page is open. So the page looks at them again every few seconds while it is visible,
// and when its window gets the focus, with one small read; only when the records have moved on does
// it read everything again, keeping the reader where they were. It does not look while the customer
// is typing, while a sheet is open, or while a read or a write is under way. The number of looks is
// kept in an attribute, for a check that must act between two.
const LOOK_EVERY = 3000;
let looking = false;
async function look() {
  const typing = document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
  if (looking || pending || writing || typing || sheet.open || !version || document.visibilityState !== 'visible') return;
  looking = true;
  try {
    const seen = await call(T('account.get'), {});
    if (!pending && !writing && !sheet.open && !sameVersion(seen.version, version)) {
      keep = window.scrollY;
      await refresh();
      window.scrollTo(0, keep);
    }
  } catch { /* a look that fails says nothing; the next thing the customer does reports the connection */ }
  finally { looking = false; app.dataset.checked = String(Number(app.dataset.checked || 0) + 1); }
}
setInterval(look, LOOK_EVERY);
window.addEventListener('focus', look);
document.addEventListener('visibilitychange', look);
// Anything the customer does next ends the wish to stay where they were.
document.addEventListener('click', () => { keep = null; }, true);

// What a view is given: the tools of this session, a read, a write, and what the page knows.
const ui = {
  has: name => tools.some(t => t.name === name), call, perform, refresh, error: showError,
  get aux() { return aux; },
  get section() { return shown.section; },
  navigate: async section => go(urlOf(section, shown.vehicle))
};

// ---- words --------------------------------------------------------------------------
let zone = 'UTC', currency = 'USD';
const plural = (n, word) => n + ' ' + word + (n === 1 ? '' : 's');
const words = value => String(value).replace(/_/g, ' ');
const capital = text => text.charAt(0).toUpperCase() + text.slice(1);
const money = cents => new Intl.NumberFormat('en-US', {style: 'currency', currency}).format(cents / 100);
const parts = (stamp, options) => Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone: zone, ...options}).formatToParts(new Date(stamp)).map(p => [p.type, p.value]));
// A stored instant as the shop's wall clock: "Tue, Mar 3, 2026, 10:00 AM".
function when(stamp) {
  const p = parts(stamp, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'});
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year + ', ' + p.hour + ':' + p.minute + ' ' + p.dayPeriod;
}
function dayOf(stamp) {
  const p = parts(stamp, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'});
  return p.weekday + ', ' + p.month + ' ' + p.day + ', ' + p.year;
}
function clockOf(stamp) {
  const p = parts(stamp, {hour: 'numeric', minute: '2-digit'});
  return p.hour + ':' + p.minute + ' ' + p.dayPeriod;
}
// A calendar date of the shop ("2026-03-02") in words.
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function dateWords(date, year = true) {
  const [y, m, d] = date.split('-').map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ', ' + MONTHS[m - 1] + ' ' + d + (year ? ', ' + y : '');
}
const hourWords = hhmm => { const [h, m] = hhmm.split(':').map(Number); return (h % 12 || 12) + ':' + String(m).padStart(2, '0') + ' ' + (h < 12 ? 'AM' : 'PM'); };
// The shop's calendar date of an instant, and the instant of a date and time of day at the shop.
const shopDate = stamp => { const p = parts(stamp, {year: 'numeric', month: '2-digit', day: '2-digit'}); return p.year + '-' + p.month + '-' + p.day; };
function shopInstant(date, hhmm) {
  const [y, m, d] = date.split('-').map(Number), [h, min] = hhmm.split(':').map(Number);
  const wanted = Date.UTC(y, m - 1, d, h, min);
  let guess = wanted;
  for (let i = 0; i < 3; i++) {
    const p = parts(guess, {year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
    guess += wanted - Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  }
  return new Date(guess).toISOString();
}
// Business hours in a line: "Mon to Fri 8:00 AM to 6:00 PM; Sat 9:00 AM to 1:00 PM".
function hoursWords(hours) {
  const order = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'], runs = [];
  for (const day of order) {
    const h = hours.find(x => x.day === day);
    if (!h) continue;
    const text = hourWords(h.open) + ' to ' + hourWords(h.close), last = runs[runs.length - 1];
    if (last && last.text === text && order.indexOf(last.to) === order.indexOf(day) - 1) last.to = day; else runs.push({from: day, to: day, text});
  }
  const name = day => day.charAt(0) + day.slice(1).toLowerCase();
  return runs.map(r => (r.from === r.to ? name(r.from) : name(r.from) + ' to ' + name(r.to)) + ' ' + r.text).join('; ');
}
const moment = stamp => el('time', {datetime: stamp}, when(stamp));
const vehicleName = v => v.year + ' ' + v.make + ' ' + v.model;
// The number a customer quotes at the counter: the repair order's own number.
const orderNumber = id => { const digits = /(\d+)$/.exec(id); return 'RO #' + (digits ? digits[1] : id.toUpperCase()); };
const GRADES = {oem: 'New OEM part', aftermarket: 'New aftermarket part', recycled: 'Recycled part'};
const KINDS = {labor: 'Labor', sublet: 'Sublet work', fee: 'Fee'};
const kindWords = l => l.kind === 'part' ? GRADES[l.grade] || 'Part' : KINDS[l.kind] || capital(words(l.kind));
const lineLabel = l => l.description + (l.kind === 'part' && l.grade ? ' (' + (l.grade === 'oem' ? 'OEM' : l.grade) + ')' : '');
const PART_STATUS = {not_ordered: 'Part not ordered yet', ordered: 'Part ordered', backordered: 'Part on backorder', received: 'Part received'};
const ORDER_STATE = {open: 'In the shop', ready: 'Ready for pickup', released: 'Collected'};
const REASONS = {awaiting_estimate: 'Waiting for the shop\'s estimate', awaiting_authorization: 'Waiting for your answer', waiting_parts: 'Waiting for parts',
  work_in_progress: 'Work authorized', awaiting_completion: 'Waiting for the shop to finish', payment_due: 'Payment due', ready_for_pickup: 'Ready for pickup'};
const APPOINTMENT_STATE = {booked: 'Booked', checked_in: 'Checked in', cancelled: 'Cancelled', no_show: 'Missed'};
const ENTRY_LABELS = {invoice: 'Invoice issued', storage: 'Storage charged', online_payment: 'Your payment here', counter_payment: 'Your payment at the counter', deposit: 'Your deposit',
  remittance: 'Payment by', refund: 'Refund to you', reversal: 'Taken back by'};
// What a refusal is called. The sentence under it is the App's own.
const REFUSALS = {not_found: 'Not found', invalid_state: 'Not possible now', slot_unavailable: 'That time is not available', outside_hours: 'Outside business hours',
  too_late: 'Too late for that', superseded_estimate: 'This estimate was replaced', estimate_expired: 'This estimate has expired', alternative_conflict: 'Choose one of the two',
  warranty_expired: 'The warranty has ended', already_requested: 'Already requested', nothing_due: 'Nothing to pay', amount_exceeds_balance: 'More than the balance',
  permission_denied: 'Not available on this account'};

// ---- small pieces -------------------------------------------------------------------
const heading = text => el('h3', {}, text);
const note = text => el('p', {class: 'muted'}, text);
const chip = (text, tone) => el('span', {class: 'tag' + (tone ? ' ' + tone : '')}, text);
const tags = (...items) => el('div', {class: 'tags'}, ...items.filter(Boolean));
const fact = (label, ...content) => el('div', {}, el('span', {}, label), el('span', {}, ...content));
const total = (label, value, cls) => el('div', {class: cls || ''}, el('span', {}, label), el('span', {}, value));
// Children that may be absent: unlike el(), the DOM's own append would write the word "null".
const add = (parent, ...nodes) => { parent.append(...nodes.filter(Boolean)); return parent; };
const put = (parent, ...nodes) => { parent.replaceChildren(...nodes.filter(Boolean)); return parent; };
const panel = (tone, title, text, attrs = {}) => el('div', {class: 'panel ' + tone, role: tone === 'bad' ? 'alert' : 'status', ...attrs}, el('strong', {}, title), text ? el('p', {}, text) : null);

// ---- what the page knows, all of it read from the App ----------------------------
const account = ui => ui.aux.account;
const policy = ui => ui.aux.policy;
const ordersFor = (ui, vehicle) => account(ui) ? account(ui).open_orders.filter(o => o.vehicle_id === vehicle.id) : [];
const appointmentsFor = (ui, vehicle) => account(ui) ? account(ui).appointments.filter(a => a.vehicle_id === vehicle.id) : [];
const serviceType = (ui, id) => policy(ui) ? policy(ui).service_types.find(t => t.id === id) : null;
const personName = (ui, person) => {
  if (person === null) return 'nobody named';
  if (person === 'account_holder') return 'you';
  const found = account(ui) && account(ui).authorized_persons.find(p => p.id === person);
  return found ? found.display_name + ' (' + found.relationship + ')' : 'a person no longer on file';
};
const payerName = p => p.kind === 'shop_warranty' ? 'The shop\'s repair warranty' : (p.name || 'A payer') + (p.reference ? ' (' + p.reference + ')' : '');
const pickupWords = (ui, pickup) => pickup ? (pickup.time ? when(pickup.time) : 'No time set') + ', collected by ' + personName(ui, pickup.person) : 'Not arranged yet';

// What the last action did, shown once at the top of the view.
let flash = null;

// Run one write, then re-read the App. A refusal is shown in the App's own words and changes nothing.
async function act(ui, vehicle, tool, args, done) {
  flash = null;
  try {
    const result = await ui.perform(T(tool), args, {refreshAfter: false});
    flash = {tone: 'good', title: 'Saved', text: done(result)};
  } catch (error) {
    flash = failure(error, 'saved');
  }
  await ui.refresh(vehicle.id);
  return flash.tone === 'good';
}
// A refusal in the App's own words; a page that was out of date; or no answer at all.
function failure(error, done) {
  if (error.code === 'stale_version') {
    return {tone: 'hold', code: error.code, title: 'This page was out of date', text: 'Something changed at the shop after this page was loaded, so nothing was ' + done
      + '. The page now shows the latest; please look again and repeat your choice if it still applies.'};
  }
  if (error.code) return {tone: 'bad', code: error.code, title: REFUSALS[error.code] || 'That did not go through', text: error.message};
  return {tone: 'bad', code: 'no_answer', title: 'No answer came back', text: error instanceof TypeError
    ? 'The request may not have arrived. Nothing is shown as ' + done + ' unless it appears below; if it does not, try again.' : error.message};
}
const flashPanel = () => flash ? panel(flash.tone, flash.title, flash.text, {'data-flash': flash.tone, ...(flash.code ? {'data-failure': flash.code} : {})}) : null;

// Part of a view that needs one more read.
function later(ui, read, render) {
  const box = el('div', {}, note('Loading…'));
  begin();
  read().then(result => {
    if (!box.isConnected) return;
    box.replaceChildren(...render(result).filter(Boolean));
    if (keep != null) window.scrollTo(0, keep);
  }).catch(ui.error).finally(end);
  return box;
}

// ---- the shop's own form sheet ---------------------------------------------------------
// One dialog, filled by whoever opens it. Its buttons are the form's own; closing it sends nothing.
const sheet = el('dialog', {class: 'sheet', 'aria-label': 'Form'});
document.body.append(sheet);
function openSheet(operation, title, ...body) {
  sheet.dataset.operation = operation;
  sheet.replaceChildren(el('h2', {}, title), ...body.filter(Boolean));
  if (!sheet.open) sheet.showModal();
}
const closeSheet = () => { if (sheet.open) sheet.close(); };
const closeButton = (label = 'Cancel') => el('button', {type: 'button', 'data-action': 'close', onclick: closeSheet}, label);
const field = (label, input, help) => el('label', {class: 'field'}, el('span', {}, label), input, help ? el('small', {}, help) : null);

// A set of buttons of which one is chosen. The page uses these in place of the browser's own drop-down
// lists, so every choice is in the page, readable at a glance and the same on every system.
function choices(name, options, value, onPick, cls = '') {
  return el('div', {class: 'choices ' + cls, role: 'group', 'data-field': name, 'data-value': value === null ? '' : String(value)}, ...options.map(o => {
    const button = el('button', {type: 'button', class: 'choice', 'data-option': String(o.value), 'aria-pressed': String(o.value === value)}, el('strong', {}, o.label), o.help ? el('span', {}, o.help) : null);
    button.addEventListener('click', () => onPick(o.value));
    return button;
  }));
}

// ---- the list: the customer's vehicles ----------------------------------------------------
function vehicleState(ui, vehicle) {
  const orders = ordersFor(ui, vehicle), booked = appointmentsFor(ui, vehicle).find(a => a.status === 'booked');
  if (ui.section === 'appointments') return booked ? 'Appointment on ' + when(booked.slot_start) : 'No appointment booked';
  if (ui.section === 'ledger') return orders.length ? orders.map(o => o.customer_due_cents ? 'You owe ' + money(o.customer_due_cents) : 'Nothing to pay now').join(' · ') : 'No invoice';
  return orders.length ? orders.map(o => o.status_reasons.map(r => REASONS[r] || capital(words(r))).join(', ') || ORDER_STATE[o.state]).join(' · ') : 'Not in the shop';
}
// The time that matters for a vehicle in the shop: since when it is ready, or the time the shop has promised.
function vehicleTime(ui, vehicle) {
  if (ui.section === 'appointments') return null;
  return ordersFor(ui, vehicle).map(o => o.state === 'ready' ? 'Ready since ' + when(o.ready_at) : o.promise_time ? 'Promised for ' + when(o.promise_time) : null).filter(Boolean).join(' · ') || null;
}
// A drawing of the vehicle, in its paint: the side view of its kind of body, facing right, with its
// windows, pillars, doors, handles, mirror, lamps and wheels, and a light from above. The records name
// a make, a model and a colour; the kind of body is known here for the shop's own models and is drawn
// from the model's name for any other, so two vehicles of one model look alike and others differ.
// Every body stands on the same ground (y 108) with its wheel centres at y 92; `top` runs from the
// tail over the roof to the front, and the outline is closed along the sills around the wheel arches.
const BODIES = {
  sedan: {rear: 17, rw: 58, fw: 186, crease: 73,
    top: 'M12 90L11 79Q11 71 18 69L56 65C68 62 80 43 99 39L148 38C161 39 174 51 186 61L220 66Q231 68 232 77L233 89Q233 96 226 96',
    glass: 'M66 63C76 53 88 43 101 42L146 41C157 42 168 52 177 62Z', pillars: ['M119 41h5v22h-5z'],
    doors: ['M84 64V95', 'M122 63V95', 'M174 63C170 70 168 76 167 84'], handles: [[89, 70], [128, 70]],
    head: 'M218 67L230 70Q232 72 231 75L219 73Q216 70 218 67Z', tail: 'M11 74L24 71L23 76L11 79Z',
    mirror: 'M176 60L184 57Q188 57 188 61L187 64H177Z'},
  hatchback: {rear: 26, rw: 62, fw: 180, crease: 72,
    top: 'M22 90L21 75Q21 67 27 63L36 56C44 48 52 43 66 41L132 40C146 41 160 53 170 61L208 66Q220 68 221 77L222 89Q222 96 216 96',
    glass: 'M39 60C47 51 55 46 68 44L130 43C141 44 152 52 161 61Z', pillars: ['M66 44h8l3 17h-8z', 'M106 43h5v18h-5z'],
    doors: ['M78 62V79', 'M108 62V95', 'M163 62C162 70 161 78 161 86'], handles: [[84, 68], [115, 68]],
    head: 'M207 66L219 69Q221 71 220 74L208 72Q205 69 207 66Z', tail: 'M21 64L29 62L28 74L21 76Z',
    mirror: 'M164 59L172 56Q176 56 176 60L175 63H165Z'},
  suv: {rear: 18, rw: 58, fw: 184, crease: 64, cladding: true,
    top: 'M14 88L13 58Q13 50 18 46L26 27Q28 22 34 22L140 21C152 22 164 35 174 47L214 54Q228 57 229 66L230 88Q230 96 223 96',
    glass: 'M22 47L30 30Q31 27 35 27L138 26C148 27 158 37 166 47Z', pillars: ['M56 27h9v20h-9z', 'M108 26h5v21h-5z'],
    doors: ['M66 47V74', 'M110 47V95', 'M168 48C167 60 166 72 166 83'], handles: [[72, 54], [116, 54]],
    head: 'M214 54L227 57Q229 59 228 62L216 60Q212 57 214 54Z', tail: 'M13 51L21 49L20 63L13 65Z',
    mirror: 'M168 45L177 42Q181 42 181 46L180 50H169Z', rails: 'M36 20L136 19'},
  wagon: {rear: 16, rw: 58, fw: 188, crease: 71,
    top: 'M12 88L11 64Q11 56 15 52L22 40Q24 36 30 36L150 35C162 36 176 49 188 59L220 65Q231 67 232 76L233 88Q233 96 226 96',
    glass: 'M20 57L27 43Q28 40 32 40L148 39C158 40 169 49 179 59Z', pillars: ['M56 40h8l1 18h-8z', 'M114 39h5v20h-5z'],
    doors: ['M66 58V74', 'M116 58V95', 'M180 59C176 66 172 74 170 83'], handles: [[72, 65], [122, 65]],
    head: 'M220 65L230 68Q232 70 231 73L221 71Q218 68 220 65Z', tail: 'M11 60L18 58L18 70L11 72Z',
    mirror: 'M180 57L188 54Q192 54 192 58L191 61H181Z', rails: 'M32 34L146 33'},
  pickup: {rear: 14, rw: 52, fw: 186, crease: 62, cladding: true, bumpers: true,
    top: 'M10 86L10 54Q10 50 14 50L92 50L95 27Q96 22 102 22L146 22C156 23 166 35 174 46L216 52Q229 55 230 64L231 86Q231 96 224 96',
    glass: 'M100 46L103 29Q104 26 108 26L144 26C152 27 160 36 166 45Z', pillars: ['M124 26h5v20h-5z'],
    doors: ['M93 50V95', 'M127 46V95', 'M168 47C167 60 167 72 167 85', 'M12 53H90'], handles: [[100, 54], [133, 54]],
    head: 'M216 52L228 55Q230 57 229 60L218 58Q214 55 216 52Z', tail: 'M10 55H16V67H10Z',
    mirror: 'M170 43L180 40Q184 40 184 44L183 49H171Z'},
  van: {rear: 16, rw: 46, fw: 184, crease: 67,
    top: 'M12 88L11 36Q11 26 20 25L150 23C162 24 178 37 190 50L218 58Q229 61 230 70L231 88Q231 96 224 96',
    glass: 'M17 51L18 34Q19 30 24 30L148 28C158 29 170 39 180 50Z', pillars: ['M58 30h7v21h-7z', 'M106 29h5v22h-5z'],
    doors: ['M68 51V95', 'M108 51V95', 'M178 51C172 60 167 72 165 85', 'M20 56H64'], handles: [[98, 58], [115, 58]],
    head: 'M216 58L227 61Q229 63 228 66L218 64Q214 61 216 58Z', tail: 'M11 38H17V62H11Z',
    mirror: 'M178 48L187 45Q191 45 191 49L190 53H179Z'}
};
const MODEL_BODIES = {lumen: 'van', strada: 'sedan', tarn: 'suv', pace: 'hatchback', ridge: 'pickup', vale: 'wagon'};
const PAINTS = {silver: '#b9c2ce', blue: '#2f6fb5', white: '#f2f5f9', red: '#c2402f', gray: '#7d8794', grey: '#7d8794', green: '#2e7d5b', black: '#2b313b'};
function bodyOf(vehicle) {
  const known = MODEL_BODIES[String(vehicle.model).toLowerCase()];
  if (known) return known;
  const kinds = Object.keys(BODIES), text = vehicle.make + ' ' + vehicle.model;
  let n = 0;
  for (const ch of text) n = (n * 31 + ch.codePointAt(0)) % 9973;
  return kinds[n % kinds.length];
}
const WHEEL_Y = 92, TIRE = 17, WELL = 20, WELL_SIDE = 19.6;
const outlineOf = b => b.top + [b.fw, b.rw].map(cx => `L${cx + WELL_SIDE} 96A${WELL} ${WELL} 0 1 0 ${cx - WELL_SIDE} 96`).join('') + `L${b.rear} 96Z`;
const frontOf = b => Math.max(...b.top.match(/[\d.]+/g).map(Number).filter((v, i) => i % 2 === 0));
// A level line at height y from one x to another, broken where it would cross a wheel arch.
function levelLine(b, y, from, to) {
  let x = from, d = '';
  for (const cx of [b.rw, b.fw]) {
    const rise = WHEEL_Y - y;
    if (rise >= WELL) continue;
    const half = Math.sqrt(WELL * WELL - rise * rise) + 1.5;
    if (cx - half > x) d += `M${x} ${y}H${(cx - half).toFixed(1)}`;
    x = Math.max(x, cx + half);
  }
  return to > x ? d + `M${x.toFixed(1)} ${y}H${to}` : d;
}
const wheelOf = cx => [
  svg('circle', {cx, cy: WHEEL_Y, r: TIRE, fill: '#1f2227'}),
  svg('circle', {cx, cy: WHEEL_Y, r: 14.3, fill: 'none', stroke: '#33383f', 'stroke-width': 1.2}),
  svg('circle', {cx, cy: WHEEL_Y, r: 11.2, fill: '#cdd3da', stroke: '#7d8794', 'stroke-width': 0.8}),
  svg('circle', {cx, cy: WHEEL_Y, r: 9.3, fill: '#4f5761'}),
  svg('path', {d: [0, 1, 2, 3, 4].map(k => { const a = (k * 72 - 90) * Math.PI / 180; return `M${cx} ${WHEEL_Y}L${(cx + 9.3 * Math.cos(a)).toFixed(2)} ${(WHEEL_Y + 9.3 * Math.sin(a)).toFixed(2)}`; }).join(''),
    stroke: '#cdd3da', 'stroke-width': 2.8, 'stroke-linecap': 'round'}),
  svg('circle', {cx, cy: WHEEL_Y, r: 3.4, fill: '#dfe4e9', stroke: '#7d8794', 'stroke-width': 0.6})];
const stops = (id, x2, list) => svg('linearGradient', {id, x1: 0, y1: 0, x2, y2: 1},
  ...list.map(([offset, color, opacity]) => svg('stop', {offset, 'stop-color': color, 'stop-opacity': opacity})));
let drawings = 0;
function carPicture(vehicle) {
  const b = BODIES[bodyOf(vehicle)], paint = PAINTS[String(vehicle.color).toLowerCase()] || '#8fa0b5';
  const outline = outlineOf(b), front = frontOf(b), n = ++drawings, light = 'car-light-' + n, glass = 'car-glass-' + n;
  const trim = '#30353c', edge = {stroke: '#3f4954', 'stroke-opacity': 0.6, 'stroke-width': 1, 'stroke-linejoin': 'round'};
  return svg('svg', {class: 'car', viewBox: '4 12 236 102', role: 'img', 'aria-label': vehicle.color + ' ' + vehicleName(vehicle)},
    svg('defs', {},
      stops(light, 0, [[0, '#fff', 0.42], [0.4, '#fff', 0], [0.62, '#000', 0], [1, '#000', 0.32]]),
      stops(glass, 0.7, [[0, '#2f3c49', 1], [0.46, '#6e8296', 1], [0.5, '#b4c4d1', 1], [0.57, '#5a6e82', 1], [1, '#2a3541', 1]])),
    svg('ellipse', {cx: (b.rear + front) / 2, cy: 108.6, rx: (front - b.rear) / 2 + 4, ry: 3.6, fill: '#000', 'fill-opacity': 0.2}),
    [b.rw, b.fw].map(cx => svg('path', {d: `M${cx - WELL_SIDE} 96A${WELL} ${WELL} 0 1 1 ${cx + WELL_SIDE} 96Z`, fill: '#15181c'})),
    svg('path', {d: outline, fill: paint, ...edge}),
    b.cladding ? [svg('path', {d: levelLine(b, 92.5, b.rear + 2, front - 4), stroke: trim, 'stroke-width': 7}),
      [b.rw, b.fw].map(cx => svg('path', {d: `M${cx - 20.6} 95A21 21 0 1 1 ${cx + 20.6} 95`, fill: 'none', stroke: trim, 'stroke-width': 3}))] : null,
    svg('path', {d: outline, fill: `url(#${light})`}),
    svg('path', {d: levelLine(b, b.crease, b.rear + 4, front - 6), stroke: '#fff', 'stroke-opacity': 0.35, 'stroke-width': 1.2}),
    svg('path', {d: b.glass, fill: `url(#${glass})`, stroke: '#22272d', 'stroke-width': 1.3, 'stroke-linejoin': 'round'}),
    b.pillars.map(d => svg('path', {d, fill: '#22272d'})),
    b.rails ? svg('path', {d: b.rails, stroke: '#2a2f35', 'stroke-width': 2.6, 'stroke-linecap': 'round'}) : null,
    svg('path', {d: b.doors.join(''), fill: 'none', stroke: '#15181c', 'stroke-opacity': 0.5, 'stroke-width': 1}),
    b.handles.map(([x, y]) => svg('rect', {x: x - 4.5, y: y - 1.3, width: 9, height: 2.6, rx: 1.3, fill: '#15181c', 'fill-opacity': 0.45})),
    svg('path', {d: b.mirror, fill: paint, ...edge, 'stroke-opacity': 0.7, 'stroke-width': 0.9}),
    svg('path', {d: b.head, fill: '#eef2f5', stroke: '#6f7984', 'stroke-width': 0.8}),
    svg('path', {d: b.tail, fill: '#b3262d', stroke: '#6e161b', 'stroke-width': 0.8}),
    b.bumpers ? [svg('rect', {x: front - 8, y: 84, width: 10, height: 8, rx: 2, fill: '#a3acb6'}), svg('rect', {x: b.rear - 7, y: 84, width: 8, height: 8, rx: 2, fill: '#a3acb6'})] : null,
    wheelOf(b.rw), wheelOf(b.fw));
}
// The customer's vehicles, each a link to the same view for that vehicle.
function vehicleCards(current) {
  return el('section', {id: 'vehicles', 'aria-label': 'Your vehicles'}, el('span', {class: 'kicker'}, 'Your vehicles'), ...vehicles().map(vehicle => {
    const time = vehicleTime(ui, vehicle);
    return el('a', {class: 'record', href: urlOf(ui.section, vehicle), 'data-record-id': vehicle.id, 'aria-current': vehicle.id === current.id ? 'true' : false},
      carPicture(vehicle),
      el('span', {class: 'record-text'},
        el('span', {class: 'record-title'}, vehicleName(vehicle)),
        el('span', {class: 'record-subtitle'}, vehicle.color + ' · plate ' + vehicle.plate + ' · ' + vehicle.mileage.toLocaleString('en-US') + ' miles'),
        el('span', {class: 'state'}, vehicleState(ui, vehicle)), time ? el('span', {class: 'due'}, time) : null));
  }));
}

// ---- the head of a document: the shop, the customer, the vehicle -----------------------------------
function documentHead(ui, vehicle, title, number, dated) {
  const shop = account(ui).shop, customer = account(ui).customer;
  return [
    el('div', {class: 'doc-head'},
      el('div', {}, el('h3', {}, shop.name), el('p', {}, shop.address), el('p', {}, shop.phone)),
      el('div', {class: 'doc-title'}, el('strong', {}, title), el('p', {}, number), dated ? el('p', {}, dated) : null)),
    el('div', {class: 'parties'},
      el('div', {}, el('h4', {}, 'Customer'), el('p', {}, customer.name)),
      el('div', {}, el('h4', {}, 'Vehicle'), el('p', {}, vehicleName(vehicle) + ', ' + vehicle.color.toLowerCase()), el('p', {}, 'Plate ' + vehicle.plate)))
  ];
}
// One line of an estimate or an invoice, in the columns of a repair document.
function lineRow(l, attrs, extra = [], actions = null) {
  const amount = money(l.amount_cents);
  return el('div', {class: 'row', role: 'row', ...attrs},
    el('div', {class: 'what', role: 'cell'}, el('strong', {}, l.description), el('span', {}, kindWords(l)), ...extra.filter(Boolean)),
    el('div', {class: 'num parts', role: 'cell'}, l.kind === 'part' ? amount : ''),
    el('div', {class: 'num labor', role: 'cell'}, l.kind === 'part' ? '' : amount),
    el('div', {class: 'num price', role: 'cell'}, amount),
    actions);
}
const rowsHead = () => el('div', {class: 'row head', role: 'row'}, el('div', {role: 'columnheader'}, 'Labor operation or part'), el('div', {class: 'num parts', role: 'columnheader'}, 'Parts'),
  el('div', {class: 'num labor', role: 'columnheader'}, 'Labor'), el('div', {class: 'num', role: 'columnheader'}, 'Price'));
const sum = (list, pick = l => l.amount_cents) => list.reduce((n, l) => n + pick(l), 0);
function coverageLines(l) {
  const out = l.coverage.map(c => el('span', {}, payerName(c.payer) + ': ' + (c.state === 'approved' ? 'approved ' + money(c.approved_cents) : c.state === 'pending' ? 'answer pending' : 'denied')
    + (c.reason ? '. ' + c.reason : '')));
  if (l.covered_cents) out.push(el('span', {}, 'You pay ' + money(l.customer_share_cents) + ' of this line'));
  if (l.exposed_cents) out.push(el('span', {}, money(l.exposed_cents) + ' stays with you if the pending answer is a denial'));
  return out;
}

// ---- view 1: Estimate & repair ----------------------------------------------------------------------
const DECISIONS = {authorize: 'Authorize', hold: 'Hold', decline: 'Decline', revoke: 'Withdraw authorization'};
const DECIDED = {authorize: 'authorized', hold: 'put on hold', decline: 'declined', revoke: 'withdrew your authorization of'};
const GROUPS = [
  ['pending', 'Waiting for your answer', l => l.state === 'pending'],
  ['held', 'On hold: not started, decision pending', l => l.state === 'held'],
  ['authorized', 'Authorized', l => ['authorized', 'in_progress', 'completed'].includes(l.state)],
  ['declined', 'Declined', l => l.state === 'declined']
];
const PROGRESS = {authorized: ['Not started', ''], in_progress: ['In progress', 'hold'], completed: ['Completed', 'good']};
function estimateLine(ui, vehicle, order, estimate, l, all) {
  const alternatives = l.alternative_line_ids.map(id => all.find(x => x.id === id)).filter(Boolean);
  const extra = [
    l.special_order ? chip('Special order') : null,
    PROGRESS[l.state] ? chip(PROGRESS[l.state][0], PROGRESS[l.state][1]) : null,
    l.return_parts ? chip('Replaced parts returned to you') : null,
    alternatives.length ? el('span', {}, 'Offered instead of “' + alternatives.map(lineLabel).join('”, “') + '”: only one of the two can be authorized') : null,
    ...coverageLines(l),
    l.part && l.state !== 'declined' && l.state !== 'pending' && l.state !== 'held'
      ? el('span', {}, PART_STATUS[l.part.status] + (l.part.status === 'received' || l.part.status === 'not_ordered' ? '' : l.part.eta ? ', expected ' + when(l.part.eta) : ', no arrival date yet')) : null
  ];
  let actions = null;
  if (l.open_decisions.length && order.state === 'open' && ui.has(T('authorization.submit'))) {
    actions = el('div', {class: 'actions'}, ...['authorize', 'hold', 'decline', 'revoke'].filter(d => l.open_decisions.includes(d)).map(decision => {
      const button = el('button', {type: 'button', class: decision === 'authorize' ? 'primary' : '', 'data-operation': 'authorization.submit', 'data-decision': decision,
        'aria-label': DECISIONS[decision] + ': ' + lineLabel(l)}, DECISIONS[decision]);
      button.addEventListener('click', () => act(ui, vehicle, 'authorization.submit', {id: l.estimate_id, decisions: [{line_id: l.id, decision}]}, result =>
        'You ' + DECIDED[decision] + ' “' + lineLabel(l) + '”. Your share of the authorized work is now ' + money(result.customer_share_cents)
        + (result.exposure_cents ? ', of which ' + money(result.exposure_cents) + ' depends on a payer answer that is still pending' : '')
        + (result.restocking_fee_cents ? '. A restocking fee of ' + money(result.restocking_fee_cents) + ' was charged' : '') + '.'));
      return button;
    }));
  }
  return lineRow(l, {'data-line': l.id, 'data-state': l.state, 'data-replaced': String(l.replaced)}, extra, actions);
}
function estimateBox(ui, vehicle, order, estimate, lines) {
  const mine = lines.filter(l => l.estimate_id === estimate.id), live = mine.filter(l => !l.replaced), replaced = mine.filter(l => l.replaced);
  const title = estimate.kind === 'initial' ? 'Estimate' : estimate.kind === 'supplement' ? 'Additional work found during the repair' : 'Revised estimate';
  const rows = [rowsHead()];
  for (const [id, label, test] of GROUPS) {
    const group = live.filter(test);
    if (!group.length) continue;
    rows.push(el('div', {class: 'row group', role: 'row', 'data-group': id}, el('div', {role: 'cell'}, label + ' · ' + money(sum(group)))));
    for (const l of group) rows.push(estimateLine(ui, vehicle, order, estimate, l, lines));
  }
  if (replaced.length) {
    rows.push(el('div', {class: 'row group', role: 'row', 'data-group': 'replaced'}, el('div', {role: 'cell'}, 'Replaced by the revised estimate')));
    for (const l of replaced) rows.push(lineRow(l, {'data-line': l.id, 'data-state': l.state, 'data-replaced': 'true'}));
  }
  return el('section', {class: 'revision', 'data-estimate': estimate.id},
    heading(title + ' · ' + money(estimate.total_cents)),
    el('p', {}, 'Issued ', moment(estimate.issued_at), '. ', estimate.superseded ? 'Replaced by a revised estimate.'
      : estimate.expired ? 'It expired on ' + when(estimate.valid_until) + ': a line can no longer be authorized on it.' : 'Prices are held until ' + when(estimate.valid_until) + '.',
    estimate.respond_by ? ' The shop asks for your answer by ' + when(estimate.respond_by) + (estimate.respond_by_overdue ? ', which has passed.' : '.') : ''),
    estimate.note ? el('p', {}, 'From the shop: ' + estimate.note) : null,
    el('div', {class: 'rows', role: 'table', 'aria-label': title}, ...rows));
}
// Where a repair stands, as a customer follows it: the one thing that matters now, the time the
// shop has promised (or since when the car is ready), and six stages.
const STAGES = ['Checked in', 'Estimate', 'Your answer', 'Repair', 'Ready for pickup', 'Collected'];
function standing(ui, order, estimates, live, m) {
  const count = state => live.filter(l => l.state === state).length, waiting = count('pending'), held = count('held');
  const working = count('authorized') + count('in_progress');
  let current, title, text, action = null;
  if (order.state === 'ready') {
    current = 4;
    title = 'Ready for pickup';
    text = m.customer_due_cents ? 'You owe ' + money(m.customer_due_cents) + '. The vehicle is released once it is paid.' : 'Nothing is owed. The vehicle can be collected.';
    action = 'Invoice & payment';
  } else if (!estimates.length) {
    current = 1;
    title = 'Waiting for the shop\u2019s estimate';
    text = 'Your vehicle is checked in. Nothing is charged and no work starts before you have seen and answered the estimate.';
  } else if (waiting || held) {
    current = 2;
    title = waiting ? plural(waiting, 'line') + (waiting === 1 ? ' waits' : ' wait') + ' for your answer' : plural(held, 'line') + (held === 1 ? ' is' : ' are') + ' on hold';
    const asked = estimates.filter(e => !e.superseded && e.respond_by).map(e => e.respond_by).sort()[0];
    text = (asked ? 'The shop asks for your answer by ' + when(asked) + '. ' : '') + (working ? 'The lines you have authorized go ahead meanwhile.' : 'No work starts on a line until you authorize it.');
  } else {
    current = 3;
    title = working ? (count('in_progress') ? 'Repair in progress' : 'Authorized, waiting for the shop to start') : count('completed') ? 'Work completed' : 'Nothing is authorized';
    text = working || count('completed') ? 'Every line has your answer. The shop tells you here when the vehicle is ready.' : 'Every line is declined. The shop will close the visit and invoice what is due.';
  }
  const go = action && el('button', {type: 'button', class: 'primary', 'data-go': 'ledger'}, 'Go to ' + action);
  if (go) go.addEventListener('click', () => ui.navigate('ledger').catch(ui.error));
  const key = order.state === 'ready' ? ['Ready since', when(order.ready_at)] : ['Promised for', order.promise_time ? when(order.promise_time) : 'No time promised yet'];
  return el('div', {class: 'now', 'data-now': String(current)},
    el('div', {class: 'now-head'},
      el('div', {class: 'now-what'}, el('strong', {}, title), el('p', {}, text), go ? el('div', {class: 'actions'}, go) : null),
      el('div', {class: 'now-when' + (order.state !== 'ready' && !order.promise_time ? ' none' : ''), 'data-key': key[0]}, el('span', {}, key[0]), el('strong', {}, key[1]))),
    el('ol', {class: 'stages', 'aria-label': 'Where the repair stands'}, ...STAGES.map((label, i) =>
      el('li', {'data-stage': i < current ? 'done' : i === current ? 'current' : 'todo', 'aria-current': i === current ? 'step' : false}, label))));
}
function orderDetail(ui, vehicle, result) {
  const {order, estimates, lines, fees, money: m, timeline} = result, live = lines.filter(l => !l.replaced);
  const customer = account(ui).customer, shop = account(ui).shop, waiting = live.filter(l => l.state === 'pending').length;
  const out = [];
  out.push(el('h2', {}, (estimates.length ? 'Estimate for ' : 'Repair order for ') + customer.name + '’s ' + vehicleName(vehicle)));
  out.push(el('p', {class: 'lead'}, 'Hello ' + customer.name.split(' ')[0] + ', thanks for being a customer of ' + shop.name + '. '
    + (!estimates.length ? 'Your vehicle is checked in. The estimate will appear here as soon as the shop has written it.'
      : order.state !== 'open' ? 'The work on this repair order is finished. What you authorized is listed below; the invoice is under Invoice & payment.'
        : waiting ? 'Please review the estimate below and authorize, hold or decline each line. No work starts on a line until you authorize it.'
          : 'Every line has your answer. You can change an answer until the shop starts the work on that line.')));
  out.push(flashPanel());
  out.push(standing(ui, order, estimates, live, m));
  const answerable = order.state === 'open' && ui.has(T('authorization.preview')) ? estimates.find(e => !e.superseded && live.some(l => l.estimate_id === e.id && l.open_decisions.length)) : null;
  if (answerable) out.push(el('div', {class: 'card review-offer', 'data-review': answerable.id}, heading('Answer several lines at once'),
    note('Choose an answer for each line, see what you would pay before anything is sent, ask for a line under the repair warranty, and send all your answers together.'),
    el('div', {class: 'actions'}, el('a', {class: 'button primary', href: reviewUrl(vehicle, answerable.id), 'data-go': 'review'}, 'Review and answer the estimate'))));
  const doc = el('div', {class: 'doc', 'data-order': order.id, 'data-state': order.state},
    ...documentHead(ui, vehicle, estimates.length ? 'ESTIMATE' : 'REPAIR ORDER', orderNumber(order.id), 'Opened ' + dayOf(order.opened_at)),
    tags(chip(ORDER_STATE[order.state], order.state === 'ready' ? 'good' : ''), ...order.status_reasons.map(r => chip(REASONS[r] || capital(words(r)), r === 'payment_due' ? 'bad' : r === 'awaiting_authorization' ? 'hold' : '')),
      order.diagnostic ? chip('Diagnosis visit') : null),
    el('div', {class: 'facts'},
      fact('Arrived', moment(order.opened_at), ' with ' + order.mileage.toLocaleString('en-US') + ' miles on the odometer'),
      fact('Your concerns', order.concerns || 'None recorded'),
      fact('Pickup', pickupWords(ui, order.pickup)),
      order.released_at ? fact('Collected', moment(order.released_at), ' by ' + personName(ui, order.released_to)) : null));
  for (const estimate of estimates) doc.append(estimateBox(ui, vehicle, order, estimate, lines));
  if (estimates.length) {
    const by = kind => sum(live.filter(l => l.kind === kind)), authorized = live.filter(l => ['authorized', 'in_progress', 'completed'].includes(l.state));
    doc.append(el('div', {class: 'totals', 'data-totals': 'estimate'},
      total('Subtotal labor', money(by('labor'))), total('Subtotal parts', money(by('part'))), by('sublet') ? total('Subtotal sublet work', money(by('sublet'))) : null,
      total('Everything on the estimate', money(sum(live)), 'sum'),
      total('Waiting for your answer', money(sum(live.filter(l => l.state === 'pending'))), 'sub'),
      total('On hold', money(sum(live.filter(l => l.state === 'held'))), 'sub'),
      total('Declined', money(sum(live.filter(l => l.state === 'declined'))), 'sub'),
      total('Authorized', money(sum(authorized)), 'sum'),
      ...fees.map(fee => total(fee.description + (fee.projected ? ' (as it stands)' : ''), fee.waived ? 'Waived' : money(fee.amount_cents))),
      m.payer_approved_cents ? total('Approved by your payers', '−' + money(m.payer_approved_cents)) : null,
      m.shop_warranty_cents ? total('Covered by the shop’s repair warranty', '−' + money(m.shop_warranty_cents)) : null,
      total('You pay', money(m.customer_share_cents), 'grand'),
      m.exposure_cents ? total('of which depends on a payer answer still pending', money(m.exposure_cents), 'sub') : null));
    if (fees.some(fee => fee.kind === 'diagnostic')) {
      const p = policy(ui).policy;
      doc.append(el('p', {class: 'note'}, 'The diagnostic fee of ' + money(p.diagnostic_fee_cents) + ' is waived when the repair work completed on this visit comes to ' + money(p.diagnostic_waiver_threshold_cents) + ' or more.'));
    }
  }
  if (policy(ui)) doc.append(el('p', {class: 'note'}, policy(ui).policy.liability_statement));
  out.push(doc);
  if (timeline.length) {
    out.push(el('div', {class: 'card', 'data-history': order.id}, heading('What has happened on this repair'),
      el('div', {class: 'history'}, ...timeline.map(entry => el('div', {'data-timeline': entry.id, 'data-kind': entry.type}, moment(entry.at), el('span', {}, entry.text))))));
  }
  return out;
}
function ordersView(vehicle, ui) {
  const orders = ordersFor(ui, vehicle), box = el('article', {'data-view': 'orders'});
  if (!orders.length) {
    add(box, el('h2', {}, vehicleName(vehicle)), flashPanel(),
      el('div', {class: 'empty'}, el('h3', {}, 'This vehicle is not in the shop'), el('p', {}, 'A repair order, with its estimate, appears here when the shop checks the vehicle in. To bring it in, book a drop-off under Appointments.')));
  }
  for (const summary of orders) box.append(later(ui, () => ui.call(T('order.get'), {id: summary.id}), result => orderDetail(ui, vehicle, result)));
  return box;
}

// ---- view 2: Appointments --------------------------------------------------------------------------
// Slots by day, the way a calendar is read: a day, then a time of day.
function daysOf(slots) {
  const days = new Map();
  for (const slot of slots) {
    const date = shopDate(slot.start);
    if (!days.has(date)) days.set(date, []);
    days.get(date).push(slot);
  }
  return [...days.entries()].map(([date, list]) => ({date, slots: list, free: list.filter(s => s.remaining > 0).length}));
}
// A day picker and a time picker over the slots the App lists. `state` holds the chosen date and slot; `changed` redraws.
function slotPicker(slots, state, changed) {
  const days = daysOf(slots);
  if (!days.length) return [note('No drop-off time of this kind is open in the next four weeks.')];
  if (!days.some(d => d.date === state.date)) { state.date = (days.find(d => d.free) || days[0]).date; state.slot_id = null; }
  const out = [el('div', {class: 'choices days', 'data-days': ''}, ...days.map(d => {
    const button = el('button', {type: 'button', class: 'choice', 'data-day': d.date, 'aria-pressed': String(d.date === state.date)},
      el('strong', {}, dateWords(d.date, false)), el('span', {}, d.free ? plural(d.free, 'time') + ' open' : 'Full'));
    button.addEventListener('click', () => { state.date = d.date; state.slot_id = null; changed(); });
    return button;
  }))];
  const day = days.find(d => d.date === state.date);
  out.push(el('p', {class: 'week'}, 'Drop-off times on ' + dateWords(day.date) + ':'));
  out.push(el('div', {class: 'choices times', 'data-times': day.date}, ...day.slots.map(slot => {
    const button = el('button', {type: 'button', class: 'choice', 'data-slot': slot.id, 'data-remaining': String(slot.remaining), 'aria-pressed': String(slot.id === state.slot_id), disabled: slot.remaining <= 0},
      el('strong', {}, clockOf(slot.start)), el('span', {}, slot.remaining > 0 ? plural(slot.remaining, 'place') + ' left' : 'Full'));
    button.addEventListener('click', () => { state.slot_id = slot.id; changed(); });
    return button;
  })));
  return out;
}
function appointmentCard(ui, vehicle, a) {
  const type = serviceType(ui, a.service_type_id);
  const card = el('section', {class: 'card', 'data-appointment': a.id, 'data-status': a.status},
    heading((type ? type.name : 'Drop-off') + ' · ' + when(a.slot_start)),
    tags(chip(APPOINTMENT_STATE[a.status], a.status === 'booked' ? 'good' : a.status === 'no_show' ? 'bad' : ''), chip(a.stay === 'waits' ? 'You wait at the shop' : 'You leave the car')),
    el('div', {class: 'facts'},
      fact('What to look at', a.concerns),
      fact('Booked', moment(a.booked_at)),
      // The booked time and the arrival are both shown: check-in does not compare them.
      a.arrived_at ? fact('Arrived', moment(a.arrived_at)) : null,
      ...a.history.map(h => fact('Earlier time', h.slot_start ? when(h.slot_start) : 'A time no longer listed', ', moved on ' + when(h.replaced_at))),
      a.closed_at ? fact(a.status === 'no_show' ? 'Marked as missed' : 'Cancelled', moment(a.closed_at)) : null));
  if (a.status !== 'booked') return card;
  if (a.slot_started) { card.append(note('The drop-off time has passed: this appointment can no longer be moved or cancelled here.')); return card; }
  const move = el('button', {type: 'button', 'data-form': 'appointment.reschedule'}, 'Change time');
  move.addEventListener('click', () => rescheduleSheet(ui, vehicle, a));
  const cancel = el('button', {type: 'button', 'data-operation': 'appointment.cancel'}, 'Cancel appointment');
  cancel.addEventListener('click', () => act(ui, vehicle, 'appointment.cancel', {id: a.id}, () => 'Your appointment on ' + when(a.slot_start) + ' is cancelled.'));
  card.append(el('div', {class: 'actions'}, ui.has(T('appointment.reschedule')) ? move : null, ui.has(T('appointment.cancel')) ? cancel : null));
  return card;
}
async function rescheduleSheet(ui, vehicle, a) {
  const state = {date: null, slot_id: null}, body = el('div', {}), error = el('p', {class: 'form-error', role: 'alert'});
  const submit = el('button', {type: 'button', class: 'primary', 'data-action': 'submit', disabled: true}, 'Move appointment');
  let slots = [];
  const draw = () => {
    body.replaceChildren(...slotPicker(slots, state, draw));
    submit.disabled = !state.slot_id;
  };
  submit.addEventListener('click', async () => {
    const slot = slots.find(s => s.id === state.slot_id);
    submit.disabled = true;
    closeSheet();
    await act(ui, vehicle, 'appointment.reschedule', {id: a.id, slot_id: slot.id}, () => 'Your appointment is moved to ' + when(slot.start) + '.');
  });
  openSheet('appointment.reschedule', 'Change the time of your appointment', el('p', {class: 'muted'}, 'Now booked for ' + when(a.slot_start) + '.'), body, error,
    el('div', {class: 'form-actions'}, closeButton('Keep this time'), submit));
  body.replaceChildren(note('Loading…'));
  try {
    slots = (await ui.call(T('slots.search'), {service_type_id: a.service_type_id})).slots.filter(s => s.id !== a.slot_id);
    draw();
  } catch (e) { error.textContent = e.message; }
}
function appointmentsView(vehicle, ui) {
  const list = appointmentsFor(ui, vehicle), booked = list.some(a => a.status === 'booked');
  const box = el('article', {'data-view': 'appointments'}, el('h2', {}, 'Appointments for ' + vehicleName(vehicle)),
    el('p', {class: 'lead'}, booked ? 'A vehicle has one booked appointment at a time. Change its time or cancel it to pick another.' : 'This vehicle has no appointment booked.'), flashPanel());
  if (!booked) {
    const can = policy(ui) && policy(ui).service_types.length && ui.has(T('slots.search')) && ui.has(T('appointment.book'));
    box.append(el('section', {class: 'card', 'data-book': vehicle.id}, heading('Book your appointment'),
      note(can ? 'Bring ' + vehicleName(vehicle) + ' in for service: pick a service, a day and a drop-off time.' : 'Booking is not available on this account.'),
      can ? el('div', {class: 'actions'}, el('a', {class: 'button primary', href: bookUrl(vehicle, 1), 'data-go': 'book'}, 'Book an appointment')) : null));
  }
  for (const a of list.slice().reverse()) box.append(appointmentCard(ui, vehicle, a));
  return box;
}

// ---- the booking page ---------------------------------------------------------------------------
// It stands alone, as the reference's booking page does: a narrow card in the middle of the window
// with a picture and the shop at its head, one step at a time in the middle, and the step's one
// button at its foot. Three steps: a service, a day and a drop-off time, and what the shop should
// look at. What is chosen is in the address; what is typed is kept here until it is sent.
const draft = new Map();
const SERVICE_ICONS = [
  [/oil/, 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z'],
  [/tire/, 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'],
  [/season/, 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9'],
  [/engine/, 'M5 9h3l2-2h5v2h2l2 3v5h-3l-1 1H9l-2-2H5z'],
  [/brake/, 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 6v2M12 16v2M6 12h2M16 12h2'],
  [/electric/, 'M13 3L5 14h6l-1 7 8-11h-6z'],
  [/noise/, 'M3 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0'],
  [/cool/, 'M10 5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z'],
  [/collision/, 'M4 15l2-6h12l2 6v4h-3v-2H7v2H4zM7 15h2M15 15h2'],
  [/suspension/, 'M7 4l10 3-10 3 10 3-10 3 10 3'],
  [/./, 'M15 5a4 4 0 0 0-4.5 5.3L4 16.8 7.2 20l6.5-6.5A4 4 0 0 0 19 9l-2.5 2.5-2-.5-.5-2z']
];
const serviceIcon = type => svg('svg', {class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': 'true'},
  svg('path', {d: SERVICE_ICONS.find(([test]) => test.test(type.id))[1], fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
// The time of day of a stored instant at the shop, as the address carries it: "08:00".
const shopClock = stamp => { const p = parts(stamp, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}); return p.hour + ':' + p.minute; };
function bookPage(vehicle, r) {
  const a = account(ui), types = policy(ui) ? policy(ui).service_types : [], type = types.find(t => t.id === r.service) || null;
  const chosen = {service: type ? type.id : '', day: r.day, time: r.time}, home = urlOf('appointments', vehicle);
  const booked = appointmentsFor(ui, vehicle).find(x => x.status === 'booked');
  const can = types.length && ui.has(T('slots.search')) && ui.has(T('appointment.book'));
  const body = el('div', {class: 'step-body detail'}), footer = el('div', {class: 'step-foot'});
  const back = (href, label) => el('a', {class: 'back', href}, '← ' + label);
  const next = (label, attrs = {}) => el('button', {type: 'button', class: 'primary', ...attrs}, label);
  // A step that cannot be shown says why and leads back; it never shows a step with a part missing.
  const stop = (title, text) => { add(body, back(home, 'Back to appointments'), flashPanel(), el('h2', {}, title), note(text)); };
  let step = r.step;
  if (!can) { step = 0; stop('Booking is not available', 'This account cannot book an appointment here.'); }
  else if (booked) { step = 0; stop('Already booked', vehicleName(vehicle) + ' has an appointment on ' + when(booked.slot_start) + '. A vehicle has one booked appointment at a time: change its time or cancel it under Appointments.'); }
  else if (step > 1 && !type) { step = 0; stop('Start with a service', 'This step needs a service first.'); footer.append(next('Select a service', {onclick: () => go(bookUrl(vehicle, 1))})); }
  if (step === 1) {
    const proceed = next('Continue', {'data-action': 'continue', disabled: !type, onclick: () => go(bookUrl(vehicle, 2, {service: chosen.service}))});
    add(body, back(home, 'Back to appointments'), flashPanel(), el('h2', {}, 'Select a service'), note('Pick the one that fits best. You tell the shop more in the last step.'),
      el('div', {class: 'services', 'data-services': ''}, ...types.map(t => el('button', {type: 'button', class: 'service', 'data-service': t.id, 'aria-pressed': String(t.id === chosen.service),
        onclick: () => go(bookUrl(vehicle, 1, {service: t.id}), {replace: true, top: false})},
      serviceIcon(t), el('span', {class: 'what'}, el('strong', {}, t.name), el('span', {}, t.description)), el('span', {class: 'mark', 'aria-hidden': 'true'})))));
    footer.append(proceed);
    // A service chosen further down the list stays in sight when the step is drawn again.
    const picked = body.querySelector('.service[aria-pressed=true]');
    if (picked) queueMicrotask(() => picked.scrollIntoView({block: 'nearest'}));
  } else if (step === 2) {
    const state = {date: chosen.day || null, slot_id: null};
    const proceed = next('Continue', {'data-action': 'continue', disabled: true});
    const picker = el('div', {'data-picker': ''}, note('Loading…'));
    add(body, back(bookUrl(vehicle, 1, {service: chosen.service}), 'Back'), flashPanel(), el('h2', {}, 'Pick a day and a time'), note(type.name + ' for ' + vehicleName(vehicle) + '. The time is when you bring the vehicle in.'), picker);
    footer.append(proceed);
    begin();
    ui.call(T('slots.search'), {service_type_id: type.id}).then(result => {
      if (!picker.isConnected) return;
      const slots = result.slots, at = slot => ({day: shopDate(slot.start), time: shopClock(slot.start)});
      const named = slots.find(s => at(s).day === chosen.day && at(s).time === chosen.time && s.remaining > 0);
      if (named) state.slot_id = named.id;
      const draw = () => {
        picker.replaceChildren(...slotPicker(slots, state, () => {
          const slot = slots.find(s => s.id === state.slot_id);
          // The choice goes into the address, so a reload and the back button keep it.
          history.replaceState(null, '', bookUrl(vehicle, 2, {service: chosen.service, day: state.date, time: slot ? at(slot).time : ''}));
          draw();
        }));
        proceed.disabled = !state.slot_id;
      };
      proceed.addEventListener('click', () => { const slot = slots.find(s => s.id === state.slot_id); go(bookUrl(vehicle, 3, {service: chosen.service, ...at(slot)})); });
      draw();
    }).catch(ui.error).finally(end);
  } else if (step === 3) {
    if (!draft.has(vehicle.id)) draft.set(vehicle.id, {concerns: '', stay: 'leaves'});
    const typed = draft.get(vehicle.id), form = el('div', {'data-details': ''}, note('Loading…'));
    const submit = next('Book appointment', {'data-operation': 'appointment.book', disabled: true});
    add(body, back(bookUrl(vehicle, 2, chosen), 'Back'), flashPanel(), el('h2', {}, 'Tell the shop what to look at'), form);
    footer.append(submit);
    begin();
    ui.call(T('slots.search'), {service_type_id: type.id, ...(chosen.day ? {from: chosen.day, to: chosen.day} : {})}).then(result => {
      if (!form.isConnected) return;
      const slot = result.slots.find(s => shopDate(s.start) === chosen.day && shopClock(s.start) === chosen.time);
      if (!slot || slot.remaining <= 0) {
        form.replaceChildren(panel('hold', 'That time is not open any more', 'Go back and pick another day or time.'));
        return;
      }
      const concerns = el('textarea', {'data-field': 'concerns', maxlength: 1000, required: true, 'aria-label': 'What should the shop look at?'});
      concerns.value = typed.concerns;
      const ready = () => { submit.disabled = !typed.concerns.trim(); };
      concerns.addEventListener('input', () => { typed.concerns = concerns.value; ready(); });
      const stay = () => choices('stay', [{value: 'leaves', label: 'I leave the car'}, {value: 'waits', label: 'I wait at the shop'}], typed.stay, value => { typed.stay = value; where.replaceChildren(stay()); }, 'stay');
      const where = el('div', {}, stay());
      form.replaceChildren(el('div', {class: 'summary', 'data-summary': ''}, el('strong', {}, type.name), el('span', {}, when(slot.start) + ' · ' + vehicleName(vehicle))),
        el('div', {class: 'fields'}, field('What should the shop look at?', concerns), el('div', {class: 'field'}, el('span', {}, 'Will you wait or leave the car?'), where)));
      submit.addEventListener('click', async () => {
        const ok = await act(ui, vehicle, 'appointment.book', {vehicle_id: vehicle.id, slot_id: slot.id, service_type_id: type.id, concerns: typed.concerns.trim(), stay: typed.stay},
          () => 'Your ' + type.name.toLowerCase() + ' is booked for ' + when(slot.start) + '. ' + (typed.stay === 'waits' ? 'You wait at the shop.' : 'You leave the car.'));
        if (ok) { draft.delete(vehicle.id); go(home, {replace: true}); }
      });
      ready();
    }).catch(ui.error).finally(end);
  }
  return el('div', {class: 'booking', 'data-booking': vehicle.id, 'data-step': String(step)},
    el('div', {class: 'hero'}, el('img', {class: 'hero-picture', src: '/art/service-bay.svg', alt: ''}),
      el('a', {class: 'close', href: home, 'aria-label': 'Close the booking'}, '×'),
      el('div', {class: 'hero-text'}, el('h1', {}, a.shop.name),
        el('span', {class: 'contact'}, el('strong', {}, 'Contact shop'), ' · ' + a.shop.phone),
        el('p', {class: 'for'}, 'Booking for ' + vehicleName(vehicle) + ', plate ' + vehicle.plate))),
    el('div', {class: 'progress', 'data-step': String(step || 1), role: 'img', 'aria-label': step ? 'Step ' + step + ' of 3' : 'Booking'}, el('span', {})),
    body, footer);
}

// ---- view 3: Invoice & payment -----------------------------------------------------------------------
// The payment sheet. Nothing is paid before the App has said what the amount would do (payment.preview).
function paymentSheet(ui, vehicle, order, totals) {
  const methods = account(ui).payment_methods, due = totals.customer_due_cents, balance = totals.balance_cents;
  const amount = el('input', {type: 'text', inputmode: 'decimal', 'data-field': 'amount', autocomplete: 'off', 'aria-label': 'Amount in dollars'});
  amount.value = ((due || balance) / 100).toFixed(2);
  let chosenMethod = methods.length ? methods[0].id : null;
  const methodBox = el('div', {});
  const drawMethods = () => methodBox.replaceChildren(choices('payment_method', methods.map(m => ({value: m.id, label: m.label})), chosenMethod, id => { chosenMethod = id; drawMethods(); }));
  drawMethods();
  const explain = el('div', {'data-preview': ''}), error = el('p', {class: 'form-error', role: 'alert'});
  const review = el('button', {type: 'button', 'data-action': 'review'}, 'Review payment');
  const pay = el('button', {type: 'button', class: 'primary', 'data-action': 'submit', disabled: true}, 'Pay');
  let reviewed = null;   // the amount in cents the explanation on screen is for
  const cents = () => { const text = amount.value.trim().replace(/^\$/, '').replace(/,/g, ''); return /^\d+(\.\d{1,2})?$/.test(text) ? Math.round(Number(text) * 100) : null; };
  const stale = () => { reviewed = null; pay.disabled = true; pay.textContent = 'Pay'; explain.replaceChildren(note('Review the payment to see what it does before you pay.')); };
  async function preview() {
    error.textContent = '';
    const value = cents();
    if (!value) { stale(); error.textContent = 'Enter an amount in dollars, for example 195.75.'; return; }
    review.disabled = true;
    try {
      const seen = await ui.call(T('payment.preview'), {id: order.id, amount_cents: value});
      if (cents() !== value) return;
      if (!seen.acceptable) {
        stale();
        explain.replaceChildren(panel('bad', REFUSALS[seen.refusal.code] || 'This payment would not be accepted', seen.refusal.message, {'data-failure': seen.refusal.code}));
        return;
      }
      const payer = seen.payer_outstanding_cents ? 'a payer that has approved it and not yet paid' : 'a payer';
      explain.replaceChildren(el('p', {class: 'week'}, 'What this payment of ' + money(value) + ' does:'), el('ul', {class: 'explain'},
        el('li', {'data-toward': String(seen.toward_customer_due_cents)}, money(seen.toward_customer_due_cents) + ' pays what you owe now' + (seen.customer_due_before_cents ? ' (' + money(seen.customer_due_before_cents) + ').' : '.')),
        seen.fronting_payer_cents ? el('li', {'data-fronting': String(seen.fronting_payer_cents)}, money(seen.fronting_payer_cents) + ' is paid ahead for ' + payer
          + '. You do not owe it. When the payer pays, it becomes your credit and the shop refunds it.') : null,
        seen.storage_to_post_cents ? el('li', {}, 'Storage of ' + money(seen.storage_to_post_cents) + ' for ' + plural(seen.storage_days_to_post, 'day') + ', already counted in what you owe, is added to the invoice with this payment.') : null,
        el('li', {}, 'Afterwards you owe ' + money(seen.customer_due_after_cents) + (seen.balance_after_cents ? '; ' + money(seen.balance_after_cents) + ' is still to come from a payer.' : ' and nothing is outstanding.')
          + (seen.credit_after_cents ? ' Your credit is ' + money(seen.credit_after_cents) + '.' : ''))));
      reviewed = value;
      pay.disabled = false;
      pay.textContent = 'Pay ' + money(value);
    } catch (e) { stale(); error.textContent = e.message; } finally { review.disabled = false; }
  }
  amount.addEventListener('input', stale);
  review.addEventListener('click', preview);
  pay.addEventListener('click', async () => {
    const value = reviewed, chosen = methods.find(m => m.id === chosenMethod);
    pay.disabled = true;
    error.textContent = '';
    flash = null;
    try {
      const result = await ui.perform(T('payment.submit'), {id: order.id, amount_cents: value, payment_method_id: chosen.id}, {refreshAfter: false});
      flash = {tone: 'good', title: 'Payment received', text: 'You paid ' + money(result.amount_cents) + ' from ' + chosen.label + '. ' + money(result.toward_customer_due_cents) + ' went to what you owed'
        + (result.fronting_payer_cents ? ' and ' + money(result.fronting_payer_cents) + ' was paid ahead for a payer' : '') + '. You now owe ' + money(result.customer_due_after_cents) + '.'};
      closeSheet();
      await ui.refresh(vehicle.id);
    } catch (e) {
      if (e.code || !(e instanceof TypeError)) {
        flash = failure(e, 'paid');
        closeSheet();
        await ui.refresh(vehicle.id);
      } else {
        // No answer came back. The payment may or may not have been taken: say so, and offer the identical request once more.
        // The App answers a repeated request with its first result, so it is never taken twice.
        error.dataset.code = 'no_answer';
        error.textContent = 'No answer came back, so this page cannot tell whether the payment was taken. Press Pay again to send the same payment once more: it is never taken twice.';
        pay.disabled = false;
      }
    }
  });
  const quick = (label, value) => { const b = el('button', {type: 'button', 'data-amount': String(value)}, label + ': ' + money(value)); b.addEventListener('click', () => { amount.value = (value / 100).toFixed(2); preview(); }); return b; };
  openSheet('payment.submit', 'Make a payment', el('p', {class: 'muted'}, orderNumber(order.id) + ' · ' + vehicleName(vehicle)),
    el('div', {class: 'fields'},
      field('Amount', amount, 'In dollars.'),
      el('div', {class: 'quick'}, due ? quick('What you owe now', due) : null, balance > due ? quick('The whole balance', balance) : null),
      el('div', {class: 'field'}, el('span', {}, 'Pay from'), methodBox)),
    explain, error, el('div', {class: 'form-actions'}, closeButton(), review, pay));
  preview();
}
// The pickup sheet: a day, a time of day at the shop, and who collects the vehicle.
function pickupSheet(ui, vehicle, order) {
  const a = account(ui), hours = policy(ui).policy.business_hours, today = shopDate(a.now);
  const state = {day: null, time: '10:00', person: 'account_holder'};
  if (order.pickup) {
    if (order.pickup.time) { state.day = shopDate(order.pickup.time); const p = parts(order.pickup.time, {hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}); state.time = p.hour + ':' + p.minute; }
    state.person = order.pickup.person;
  }
  const days = [{value: null, label: 'No time'}];
  for (let i = 0; i < 14; i++) {
    const date = new Date(Date.parse(today + 'T12:00:00Z') + i * 86400000).toISOString().slice(0, 10);
    days.push({value: date, label: dateWords(date, false)});
  }
  const times = [];
  for (let minutes = 7 * 60; minutes <= 19 * 60; minutes += 30) {
    const hhmm = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0');
    times.push({value: hhmm, label: hourWords(hhmm)});
  }
  const people = [{value: 'account_holder', label: 'I collect it myself'}, ...a.authorized_persons.map(p => ({value: p.id, label: p.display_name, help: capital(p.relationship)})), {value: null, label: 'Nobody named'}];
  const body = el('div', {class: 'fields'});
  const submit = el('button', {type: 'button', class: 'primary', 'data-action': 'submit'}, 'Save pickup');
  const draw = () => {
    body.replaceChildren();
    add(body,
      el('div', {class: 'field'}, el('span', {}, 'Day'), choices('day', days, state.day, value => { state.day = value; draw(); }, 'days')),
      state.day ? el('div', {class: 'field'}, el('span', {}, 'Time at the shop'), choices('time', times, state.time, value => { state.time = value; draw(); }, 'days'),
        el('small', {}, 'The shop is open ' + hoursWords(hours) + '.')) : null,
      el('div', {class: 'field'}, el('span', {}, 'Who collects the vehicle'), choices('person', people, state.person, value => { state.person = value; draw(); }),
        el('small', {}, 'A person you name here can collect the vehicle only while this pickup names them. You can always collect it yourself.')));
  };
  submit.addEventListener('click', async () => {
    const at = state.day ? shopInstant(state.day, state.time) : null;
    closeSheet();
    await act(ui, vehicle, 'pickup.set', {id: order.id, time: at, person: state.person},
      result => result.pickup ? 'Pickup saved: ' + pickupWords(ui, result.pickup) + '.' : 'The pickup arrangement is cleared.');
  });
  draw();
  openSheet('pickup.set', 'Arrange the pickup', el('p', {class: 'muted'}, orderNumber(order.id) + ' · ' + vehicleName(vehicle)), body,
    el('div', {class: 'form-actions'}, closeButton(), submit));
}
function ledgerDetail(ui, vehicle, summary, read) {
  const [detail, ledger] = read, {order, lines} = detail, t = ledger.totals, s = ledger.storage, invoiced = t.basis === 'invoice';
  const byId = new Map(lines.map(l => [l.id, l])), out = [];
  out.push(el('h2', {}, (invoiced ? 'Invoice for ' : 'Charges so far for ') + account(ui).customer.name + '’s ' + vehicleName(vehicle)), flashPanel());
  // The amount due, with the one thing to do about it.
  const pay = el('button', {type: 'button', class: 'primary', 'data-form': 'payment.submit'}, t.customer_due_cents ? 'Make a payment' : 'Pay ahead');
  pay.addEventListener('click', () => paymentSheet(ui, vehicle, order, t));
  out.push(el('div', {class: 'panel due', 'data-due': String(t.customer_due_cents), 'data-balance': String(t.balance_cents)},
    el('div', {}, el('small', {}, 'Amount due'), el('span', {class: 'amount'}, money(t.customer_due_cents))),
    invoiced && t.balance_cents > 0 && ui.has(T('payment.submit')) ? pay : null,
    el('p', {}, !invoiced ? 'There is no invoice yet. The amounts below are the work you have authorized so far; a payment can be made here once the vehicle is ready.'
      : t.customer_due_cents ? 'This is your share of the invoice, less what you have paid' + (t.storage_accrued_cents ? ', with storage of ' + money(t.storage_accrued_cents) + ' through today' : '') + '. The vehicle is released once it is paid.'
        : t.payer_outstanding_cents ? 'You owe nothing now. ' + money(t.payer_outstanding_cents) + ' approved by a payer has not been paid yet; you can collect the vehicle without waiting for it.'
          : 'You owe nothing on this repair.')));
  if (t.credit_cents) out.push(panel('good', 'You have a credit of ' + money(t.credit_cents), 'You paid ahead for a payer that has now paid. The shop refunds this amount to you.', {'data-credit': String(t.credit_cents)}));
  if (t.payer_overpaid_cents) out.push(panel('hold', 'A payer has paid ' + money(t.payer_overpaid_cents) + ' more than it now approves',
    'That money goes back to the payer. It does not reduce what you owe.', {'data-overpaid': String(t.payer_overpaid_cents)}));
  const doc = el('div', {class: 'doc', 'data-ledger': ledger.order_id, 'data-basis': t.basis},
    ...documentHead(ui, vehicle, invoiced ? 'INVOICE' : 'NOT INVOICED YET', orderNumber(order.id), invoiced ? 'Invoiced ' + dayOf(ledger.invoice.issued_at) : 'Opened ' + dayOf(order.opened_at)));
  const charged = ledger.charges.filter(c => c.kind === 'line').map(c => ({...(byId.get(c.line_id) || {}), id: c.line_id, description: c.description, amount_cents: c.amount_cents, kind: (byId.get(c.line_id) || {kind: 'labor'}).kind,
    grade: (byId.get(c.line_id) || {}).grade, covered_cents: c.covered_cents, customer_share_cents: c.customer_share_cents}));
  const others = ledger.charges.filter(c => c.kind !== 'line');
  doc.append(el('div', {class: 'rows', role: 'table', 'aria-label': 'Charges'}, rowsHead(),
    ...charged.map(l => lineRow(l, {'data-charge': l.id}, [l.covered_cents ? el('span', {}, 'Covered ' + money(l.covered_cents) + ' · you pay ' + money(l.customer_share_cents)) : null])),
    ...others.map(c => el('div', {class: 'row', role: 'row', 'data-charge': c.kind},
      el('div', {class: 'what', role: 'cell'}, el('strong', {}, c.description), el('span', {}, c.kind === 'storage' ? 'Storage' : 'Fee')), el('div', {class: 'num parts', role: 'cell'}, ''), el('div', {class: 'num labor', role: 'cell'}, ''),
      el('div', {class: 'num price', role: 'cell'}, c.waived ? 'Waived' : money(c.amount_cents)))),
    !charged.length && !others.length ? el('div', {class: 'row', role: 'row'}, el('div', {class: 'what', role: 'cell'}, el('span', {}, 'Nothing has been charged yet.'))) : null));
  const by = kind => sum(charged.filter(l => l.kind === kind));
  doc.append(el('div', {class: 'totals', 'data-totals': 'invoice'},
    total('Subtotal labor', money(by('labor'))), total('Subtotal parts', money(by('part'))), by('sublet') ? total('Subtotal sublet work', money(by('sublet'))) : null,
    t.fees_cents ? total('Fees', money(t.fees_cents)) : null,
    t.storage_posted_cents ? total('Storage', money(t.storage_posted_cents)) : null,
    t.storage_accrued_cents ? total('Storage through today, not yet on the invoice', money(t.storage_accrued_cents)) : null,
    total('Total', money(t.charges_cents + t.storage_accrued_cents), 'sum'),
    ...ledger.payers.filter(p => p.approved_cents || p.received_cents).flatMap(p => [
      total((p.name || 'A payer') + ' pays', '−' + money(p.approved_cents)),
      total((p.reference ? 'Claim or contract ' + p.reference + ': ' : '') + 'paid ' + money(p.received_cents)
        + (p.outstanding_cents ? ', still to pay ' + money(p.outstanding_cents) : p.overpaid_cents ? ', ' + money(p.overpaid_cents) + ' more than approved' : ', in full'), '', 'sub')]),
    t.shop_warranty_cents ? total('The shop’s repair warranty covers', '−' + money(t.shop_warranty_cents)) : null,
    total('You pay', money(t.customer_share_cents), 'sum'),
    total('You have paid', '−' + money(t.customer_paid_cents)),
    total('Amount due', money(t.customer_due_cents), 'grand')));
  if (s.ready_day) doc.append(el('p', {class: 'note'}, 'Storage: free through ' + dateWords(s.free_through) + ', then ' + money(s.daily_rate_cents) + ' for each day from ' + dateWords(s.first_charged_day) + ' through the day the vehicle is collected.'));
  out.push(doc);
  // Pickup.
  const change = el('button', {type: 'button', 'data-form': 'pickup.set'}, order.pickup ? 'Change pickup' : 'Arrange pickup');
  change.addEventListener('click', () => pickupSheet(ui, vehicle, order));
  out.push(el('div', {class: 'card', 'data-pickup': order.id}, heading('Pickup'),
    el('div', {class: 'facts'}, fact('Arranged', pickupWords(ui, order.pickup)), order.released_at ? fact('Collected', moment(order.released_at), ' by ' + personName(ui, order.released_to)) : null),
    order.state !== 'released' && ui.has(T('pickup.set')) ? el('div', {class: 'actions'}, change) : null));
  // Payment history.
  const entries = ledger.entries.filter(e => e.kind !== 'invoice');
  out.push(el('div', {class: 'card', 'data-payments': order.id}, heading('Payment history'),
    entries.length ? el('div', {class: 'history money'}, ...entries.map(e => {
      const payer = e.payer_reference ? (ledger.payers.find(p => p.reference === e.payer_reference) || {}).name || 'a payer' : null;
      const method = e.payment_method_id ? (account(ui).payment_methods.find(m => m.id === e.payment_method_id) || {}).label : null;
      return el('div', {'data-entry': e.id, 'data-kind': e.kind}, moment(e.at),
        el('span', {}, (ENTRY_LABELS[e.kind] || capital(words(e.kind))) + (payer ? ' ' + payer : '') + (method ? ', ' + method : '') + (e.days ? ', ' + plural(e.days, 'day') : '')),
        el('span', {class: 'num'}, (e.type === 'charge' ? '' : e.type === 'payment' ? '−' : '+') + money(e.amount_cents)));
    })) : note('No payment has been recorded yet.')));
  return out;
}
function ledgerView(vehicle, ui) {
  const orders = ordersFor(ui, vehicle), box = el('article', {'data-view': 'ledger'});
  if (!orders.length) {
    add(box, el('h2', {}, vehicleName(vehicle)), flashPanel(),
      el('div', {class: 'empty'}, el('h3', {}, 'Nothing to pay for this vehicle'), el('p', {}, 'An invoice appears here when a repair is finished. Paid invoices of earlier visits are in the service history.'),
      el('div', {class: 'actions'}, el('a', {class: 'button', href: urlOf('garage', vehicle)}, 'See the service history'))));
  }
  for (const summary of orders) {
    box.append(later(ui, () => Promise.all([ui.call(T('order.get'), {id: summary.id}), ui.call(T('ledger.get'), {id: summary.id})]), read => ledgerDetail(ui, vehicle, summary, read)));
  }
  return box;
}

// ---- view 4: Review the estimate: several answers at once ---------------------------------------
// The customer's screen of the reference products: every line of an estimate with its choice, a
// running total, and one button that sends them all. Each change is previewed by the App before it is
// sent; nothing is stored until the button is pressed. What is chosen and not yet sent is in the
// address, so the page can be reloaded or shared without losing it. A line repeating an earlier repair
// can be asked for under the shop's repair warranty, and a replaced part asked back, from here.
const reviewUrl = (vehicle, estimateId, chosen = new Map(), returns = new Set()) => {
  const q = new URLSearchParams();
  if (estimateId) q.set('estimate', estimateId);
  for (const [line, decision] of chosen) q.append('line', line + ':' + decision);
  for (const line of returns) q.append('return', line);
  const text = q.toString();
  return urlOf('review', vehicle) + (text ? '?' + text : '');
};
const REVIEW_CHOICES = {authorize: 'Authorize', hold: 'Hold', decline: 'Decline', revoke: 'Withdraw'};
function reviewView(vehicle, ui) {
  const open = ordersFor(ui, vehicle).filter(o => o.state === 'open'), box = el('article', {'data-view': 'review'});
  box.append(el('h2', {}, 'Review the estimate for ' + vehicleName(vehicle)));
  if (!open.length) {
    add(box, flashPanel(), el('div', {class: 'empty'}, el('h3', {}, 'Nothing waits for your answer'),
      el('p', {}, 'This vehicle has no repair in the shop. An estimate to review appears here when the shop has written one.'),
      el('div', {class: 'actions'}, el('a', {class: 'button', href: urlOf('orders', vehicle)}, 'Go to Estimate & repair'))));
    return box;
  }
  box.append(later(ui, () => Promise.all(open.map(o => ui.call(T('order.get'), {id: o.id}))), results => reviewDetail(ui, vehicle, results)));
  return box;
}
function reviewDetail(ui, vehicle, results) {
  const r = shown.route, out = [];
  const estimates = results.flatMap(res => res.estimates.filter(e => !e.superseded)
    .map(estimate => ({res, estimate, lines: res.lines.filter(l => l.estimate_id === estimate.id && !l.replaced)})));
  const answerable = estimates.filter(x => x.lines.some(l => l.open_decisions.length));
  const chosen = answerable.find(x => x.estimate.id === r.estimate) || answerable[0];
  out.push(el('p', {class: 'lead'}, 'Choose an answer for each line, check the total, then send all your answers at once. Nothing is sent until you press the button; a line you leave alone keeps its answer.'));
  out.push(flashPanel());
  if (!chosen) {
    out.push(el('div', {class: 'empty'}, el('h3', {}, 'Every line has your answer'), el('p', {}, 'There is nothing left to decide on this repair. You can still follow it under Estimate & repair.'),
      el('div', {class: 'actions'}, el('a', {class: 'button primary', href: urlOf('orders', vehicle)}, 'Go to Estimate & repair'))));
    return out;
  }
  const {res, estimate, lines} = chosen, order = res.order;
  if (answerable.length > 1) {
    out.push(el('nav', {class: 'choices estimates', 'aria-label': 'Estimates with lines to answer'}, ...answerable.map(x =>
      el('a', {class: 'choice', href: reviewUrl(vehicle, x.estimate.id), 'aria-current': x === chosen ? 'page' : false, 'data-estimate-link': x.estimate.id},
        el('strong', {}, (x.estimate.kind === 'initial' ? 'Estimate' : x.estimate.kind === 'supplement' ? 'Additional work' : 'Revised estimate') + ' · ' + orderNumber(x.res.order.id)),
        el('span', {}, 'Issued ' + dayOf(x.estimate.issued_at) + ' · ' + money(x.estimate.total_cents))))));
  }
  // What the address says is chosen, as far as it still applies to the lines.
  const draft = new Map((r.lines || []).filter(([id]) => lines.some(l => l.id === id)));
  const returns = new Set((r.returns || []).filter(id => draft.get(id) === 'authorize' && lines.some(l => l.id === id && l.kind === 'part')));
  const list = el('div', {class: 'rows review-lines', role: 'table', 'aria-label': 'Lines to answer'});
  const summary = el('aside', {class: 'card review-total', 'aria-live': 'polite', 'data-review-total': estimate.id});
  const title = estimate.kind === 'initial' ? 'Estimate' : estimate.kind === 'supplement' ? 'Additional work found during the repair' : 'Revised estimate';
  let asked = 0;
  const decisions = () => [...draft].map(([line_id, decision]) => ({line_id, decision}));
  // What can be chosen on a line: what the App offers now, and authorizing a line whose alternative these answers give up.
  const offered = l => {
    const own = new Set(l.open_decisions);
    if (!own.has('authorize') && !estimate.expired && ['pending', 'held', 'declined'].includes(l.state)
      && l.alternative_line_ids.length && l.alternative_line_ids.every(id => ['revoke', 'decline'].includes(draft.get(id)) || !lines.some(x => x.id === id && ['authorized', 'in_progress', 'completed'].includes(x.state)))) own.add('authorize');
    return ['authorize', 'hold', 'decline', 'revoke'].filter(d => own.has(d));
  };
  // A choice that no longer applies after another changed is taken back.
  const settle = () => { for (const [id, d] of [...draft]) { const l = lines.find(x => x.id === id); if (!offered(l).includes(d)) draft.delete(id); } for (const id of [...returns]) if (draft.get(id) !== 'authorize') returns.delete(id); };
  function drawLines() {
    list.replaceChildren(rowsHead(), ...lines.map(l => {
      const picked = draft.get(l.id), extra = [chip(LINE_STATE[l.state] || capital(words(l.state)), l.state === 'pending' ? 'hold' : l.state === 'declined' ? '' : 'good'), ...coverageLines(l)];
      if (l.special_order) extra.push(chip('Special order'));
      if (l.alternative_line_ids.length) extra.push(el('span', {}, 'Offered instead of “' + l.alternative_line_ids.map(id => lineLabel(lines.find(x => x.id === id) || {description: 'another line'})).join('”, “') + '”'));
      const can = offered(l);
      const buttons = can.length ? el('div', {class: 'actions', role: 'group', 'aria-label': 'Answer for ' + lineLabel(l)}, ...can.map(d => {
        const b = el('button', {type: 'button', class: 'choice-button', 'data-choice': d, 'aria-pressed': String(picked === d)}, REVIEW_CHOICES[d]);
        b.addEventListener('click', () => { if (draft.get(l.id) === d) draft.delete(l.id); else draft.set(l.id, d); sync(); });
        return b;
      })) : el('div', {class: 'actions'}, note(l.state === 'in_progress' || l.state === 'completed' ? 'The work has started; the answer can no longer change.' : 'No answer can be given on this line now.'));
      if (picked === 'authorize' && l.kind === 'part') {
        const back = el('button', {type: 'button', class: 'choice-button', 'data-return': l.id, 'aria-pressed': String(returns.has(l.id))}, 'Give me the replaced part');
        back.addEventListener('click', () => { if (returns.has(l.id)) returns.delete(l.id); else returns.add(l.id); sync(); });
        buttons.append(back);
      }
      if (['pending', 'held'].includes(l.state) && ui.has(T('warranty.request')) && !l.coverage.some(c => c.payer.kind === 'shop_warranty')) {
        const w = el('button', {type: 'button', class: 'link-button', 'data-form': 'warranty.request', 'data-warranty': l.id}, 'Ask under the repair warranty');
        w.addEventListener('click', () => warrantySheet(ui, vehicle, order, l));
        buttons.append(w);
      }
      return lineRow(l, {'data-line': l.id, 'data-state': l.state, 'data-picked': picked || ''}, extra, buttons);
    }));
  }
  async function preview() {
    const mine = ++asked;
    if (!draft.size) {
      put(summary, heading('Your answers'), note('Choose an answer for at least one line. The total of what you would pay is worked out here before anything is sent.'), sendButton(false));
      return;
    }
    put(summary, heading('Your answers'), note('Working out the total…'));
    try {
      const p = await ui.call(T('authorization.preview'), {id: estimate.id, decisions: decisions(), ...(returns.size ? {return_parts: [...returns]} : {})});
      if (mine !== asked || !summary.isConnected) return;
      const count = d => [...draft.values()].filter(x => x === d).length;
      put(summary, heading('Your answers'),
        el('p', {class: 'muted'}, [['authorize', 'to authorize'], ['hold', 'to hold'], ['decline', 'to decline'], ['revoke', 'to withdraw']].filter(([d]) => count(d)).map(([d, w]) => plural(count(d), 'line') + ' ' + w).join(', ') + '.'),
        el('div', {class: 'totals', 'data-totals': 'review'},
          total('You pay now', money(p.before.customer_share_cents)),
          total('You pay after these answers', money(p.after.customer_share_cents), 'grand'),
          p.after.exposure_cents ? total('of which depends on a payer answer still pending', money(p.after.exposure_cents), 'sub') : null,
          p.lines.some(l => l.restocking_fee_cents) ? total('Restocking fee for withdrawing an ordered part', money(sum(p.lines, l => l.restocking_fee_cents))) : null,
          returns.size ? total('Replaced parts given back to you', plural(returns.size, 'part')) : null),
        p.after.exposure_cents ? el('p', {class: 'note'}, 'If the pending payer answer is a denial, you pay ' + money(p.after.exposure_cents) + ' more.') : null,
        p.acceptable ? null : panel('bad', REFUSALS[p.refusal.code] || 'These answers cannot be sent', p.refusal.message, {'data-failure': p.refusal.code}),
        sendButton(p.acceptable));
    } catch (error) {
      if (mine !== asked) return;
      put(summary, heading('Your answers'), panel('bad', 'The total could not be worked out', error.message), sendButton(false));
    }
  }
  function sendButton(enabled) {
    const b = el('button', {type: 'button', class: 'primary', 'data-operation': 'authorization.submit', disabled: !enabled}, draft.size ? 'Send ' + plural(draft.size, 'answer') : 'Send answers');
    b.addEventListener('click', async () => {
      b.disabled = true;
      const sent = decisions(), back = [...returns];
      const ok = await act(ui, vehicle, 'authorization.submit', {id: estimate.id, decisions: sent, ...(back.length ? {return_parts: back} : {})}, result =>
        'Your ' + plural(sent.length, 'answer') + ' on the ' + title.toLowerCase() + ' of ' + orderNumber(order.id) + (sent.length === 1 ? ' is' : ' are') + ' recorded. Your share of the authorized work is now ' + money(result.customer_share_cents)
        + (result.exposure_cents ? ', of which ' + money(result.exposure_cents) + ' depends on a payer answer that is still pending' : '')
        + (result.restocking_fee_cents ? '. A restocking fee of ' + money(result.restocking_fee_cents) + ' was charged' : '') + '.');
      if (ok) go(urlOf('orders', vehicle), {replace: true});
    });
    return b;
  }
  function sync() {
    settle();
    history.replaceState(null, '', reviewUrl(vehicle, estimate.id, draft, returns));
    drawLines();
    preview();
  }
  settle();
  drawLines();
  preview();
  out.push(el('div', {class: 'review', 'data-estimate': estimate.id},
    el('section', {class: 'doc'}, ...documentHead(ui, vehicle, title.toUpperCase(), orderNumber(order.id), 'Issued ' + dayOf(estimate.issued_at)),
      el('p', {}, estimate.expired ? 'This estimate expired on ' + when(estimate.valid_until) + ': a line can no longer be authorized on it; hold and decline are still accepted.'
        : 'Prices are held until ' + when(estimate.valid_until) + '.', estimate.respond_by ? ' The shop asks for your answer by ' + when(estimate.respond_by) + '.' : ''),
      estimate.note ? el('p', {}, 'From the shop: ' + estimate.note) : null, list),
    summary));
  return out;
}
const LINE_STATE = {pending: 'Waiting for your answer', held: 'On hold', authorized: 'Authorized', in_progress: 'In progress', completed: 'Completed', declined: 'Declined'};
// Ask for one line under the warranty of an earlier repair of this vehicle at this shop.
async function warrantySheet(ui, vehicle, order, l) {
  openSheet('warranty.request', 'Ask under the repair warranty', note('Loading the earlier repairs of ' + vehicleName(vehicle) + '…'));
  let history;
  try { history = await ui.call(T('vehicle.history'), {id: vehicle.id}); } catch (error) { openSheet('warranty.request', 'Ask under the repair warranty', panel('bad', 'The earlier repairs could not be read', error.message), el('div', {class: 'form-actions'}, closeButton('Close'))); return; }
  const p = policy(ui).policy, past = history.orders.slice().reverse();
  let prior = null, priorLine = null;
  const submit = el('button', {type: 'button', class: 'primary', 'data-operation': 'warranty.request', disabled: true}, 'Send the request');
  const body = el('div', {class: 'fields'});
  const draw = () => {
    const o = past.find(x => x.id === prior);
    put(body,
      el('p', {}, 'Which earlier repair does “' + lineLabel(l) + '” repeat? The shop\'s repair warranty runs ' + p.warranty_months + ' months or ' + p.warranty_miles.toLocaleString('en-US') + ' miles from the day the vehicle was collected, whichever comes first.'),
      past.length ? choices('prior', past.map(x => ({value: x.id, label: orderNumber(x.id) + ' · collected ' + dayOf(x.released_at),
        help: (x.warranty.in_force ? 'Under warranty until ' + dateWords(x.warranty.expires_on) + ' or ' + x.warranty.expires_at_mileage.toLocaleString('en-US') + ' miles' : 'Warranty ended')}))
        , prior, value => { prior = value; priorLine = null; draw(); }) : note('This vehicle has no earlier repair at this shop.'),
      o ? choices('prior_line', o.lines.filter(x => x.state === 'completed').map(x => ({value: x.id, label: x.description, help: kindWords(x) + ' · ' + money(x.amount_cents)})), priorLine, value => { priorLine = value; draw(); }) : null,
      o && !o.warranty.in_force ? panel('hold', 'This repair is outside the warranty', 'The shop will refuse the request. Its warranty ended on ' + dateWords(o.warranty.expires_on) + ' or at ' + o.warranty.expires_at_mileage.toLocaleString('en-US') + ' miles.') : null);
    submit.disabled = !(prior && priorLine);
  };
  submit.addEventListener('click', async () => {
    closeSheet();
    await act(ui, vehicle, 'warranty.request', {id: order.id, line_id: l.id, prior_order_id: prior, prior_line_id: priorLine}, () =>
      'You asked for “' + lineLabel(l) + '” under the repair warranty of ' + orderNumber(prior) + '. The shop\'s answer appears on the line; until then, you may hold the line.');
  });
  draw();
  openSheet('warranty.request', 'Ask under the repair warranty', el('p', {class: 'muted'}, orderNumber(order.id) + ' · ' + vehicleName(vehicle)), body, el('div', {class: 'form-actions'}, closeButton(), submit));
}

// ---- view 5: My garage: the vehicle, its service history at this shop, and the shop's rules ------------
function garageView(vehicle, ui) {
  const box = el('article', {'data-view': 'garage'}), now = ordersFor(ui, vehicle)[0], booked = appointmentsFor(ui, vehicle).find(a => a.status === 'booked');
  add(box, el('h2', {}, vehicleName(vehicle)), flashPanel(),
    el('section', {class: 'card garage-head', 'data-garage': vehicle.id}, el('div', {class: 'garage-picture'}, carPicture(vehicle)),
      el('div', {class: 'facts'}, fact('Plate', vehicle.plate), fact('Color', vehicle.color), fact('Odometer', vehicle.mileage.toLocaleString('en-US') + ' miles, as last recorded by the shop'),
        fact('In the shop', now ? el('a', {href: urlOf('orders', vehicle)}, orderNumber(now.id) + ' · ' + (now.status_reasons.map(r => REASONS[r] || capital(words(r))).join(', ') || ORDER_STATE[now.state])) : 'Not now'),
        fact('Next appointment', booked ? el('a', {href: urlOf('appointments', vehicle)}, when(booked.slot_start)) : 'None booked'))));
  box.append(later(ui, () => ui.call(T('vehicle.history'), {id: vehicle.id}), history => [serviceHistory(ui, vehicle, history), shopRules(ui)]));
  return box;
}
function serviceHistory(ui, vehicle, history) {
  const visits = history.orders.slice().reverse();
  const card = el('section', {class: 'card', 'data-service-history': vehicle.id}, heading('Service history'),
    note(visits.length ? plural(visits.length, 'visit') + ' at ' + account(ui).shop.name + ', the latest first. Open a visit to see its invoice.' : 'No earlier visit at this shop.'));
  for (const o of visits) {
    const type = serviceType(ui, o.service_type_id), m = o.money, inv = o.invoice;
    const done = o.lines.filter(l => l.state === 'completed');
    card.append(el('details', {class: 'visit', id: o.id, 'data-visit': o.id},
      el('summary', {},
        el('span', {class: 'visit-date'}, dayOf(o.released_at)),
        el('span', {class: 'visit-what'}, el('strong', {}, type ? type.name : 'Repair'), el('span', {}, orderNumber(o.id) + ' · ' + o.mileage.toLocaleString('en-US') + ' miles · ' + plural(done.length, 'line') + ' done')),
        el('span', {class: 'visit-flag'}, o.warranty.in_force ? chip('Under warranty', 'good') : null),
        el('span', {class: 'num'}, money(inv ? inv.total_cents : 0))),
      el('div', {class: 'visit-body'},
        el('div', {class: 'facts'}, fact('Brought in', moment(o.opened_at)), fact('Your concerns', o.concerns || 'None recorded'),
          fact('Collected', moment(o.released_at), ' by ' + personName(ui, o.released_to)),
          fact('Repair warranty', o.warranty.in_force ? 'In force until ' + dateWords(o.warranty.expires_on) + ' or ' + o.warranty.expires_at_mileage.toLocaleString('en-US') + ' miles'
            : 'Ended ' + dateWords(o.warranty.expires_on) + ' or at ' + o.warranty.expires_at_mileage.toLocaleString('en-US') + ' miles, whichever came first')),
        el('div', {class: 'rows', role: 'table', 'aria-label': 'Invoice of ' + orderNumber(o.id)}, rowsHead(),
          ...(inv ? inv.lines : []).map(l => lineRow(l, {'data-charge': l.line_id})),
          ...(inv ? inv.fees : []).map(f => el('div', {class: 'row', role: 'row'}, el('div', {class: 'what', role: 'cell'}, el('strong', {}, f.description || capital(words(f.kind))), el('span', {}, 'Fee')),
            el('div', {class: 'num parts', role: 'cell'}, ''), el('div', {class: 'num labor', role: 'cell'}, ''), el('div', {class: 'num price', role: 'cell'}, f.waived ? 'Waived' : money(f.amount_cents))))),
        el('div', {class: 'totals'}, total('Invoice total', money(m.charges_cents), 'sum'),
          m.payer_approved_cents ? total('Paid by your payers', '−' + money(m.payer_approved_cents)) : null,
          m.shop_warranty_cents ? total('Covered by the shop’s repair warranty', '−' + money(m.shop_warranty_cents)) : null,
          total('Your share', money(m.customer_share_cents), 'grand'),
          m.credit_cents ? total('Credit owed to you', money(m.credit_cents), 'sub') : null))));
  }
  return card;
}
const DAY_NAMES = {MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday'};
function shopRules(ui) {
  const got = policy(ui);
  if (!got) return null;
  const p = got.policy, list = got.price_list, catalog = got.catalog || [];
  const group = (kind, label) => {
    const items = catalog.filter(i => i.kind === kind);
    return items.length ? [el('div', {class: 'row group', role: 'row'}, el('div', {role: 'cell'}, label)),
      ...items.map(i => el('div', {class: 'row', role: 'row', 'data-item': i.id}, el('div', {class: 'what', role: 'cell'}, el('strong', {}, i.name),
        el('span', {}, kind === 'labor' ? (i.minutes ? 'Book time ' + (i.minutes >= 60 ? (i.minutes / 60).toLocaleString('en-US', {maximumFractionDigits: 1}) + ' h' : i.minutes + ' min') : 'Labor') : kind === 'part' ? GRADES[i.grade] || 'Part' : 'Sublet work')),
        el('div', {class: 'num price', role: 'cell'}, money(i.price_cents))))] : [];
  };
  return el('section', {class: 'card', 'data-shop-rules': p.id}, heading('How ' + got.shop.name + ' works'),
    el('div', {class: 'facts'},
      fact('Estimates', 'Prices are held for ' + plural(p.estimate_validity_days, 'day') + ' from the day an estimate is issued. No work starts on a line until you authorize it.'),
      fact('Diagnosis', 'A diagnosis visit costs ' + money(p.diagnostic_fee_cents) + ', waived when the repair work done on that visit comes to ' + money(p.diagnostic_waiver_threshold_cents) + ' or more.'),
      fact('Special orders', 'Withdrawing a special-order part after the shop has ordered it costs a restocking fee of ' + p.restocking_percent + '% of its price.'),
      fact('Storage', 'Free on the day the vehicle is ready and for ' + plural(p.storage_free_days, 'day') + ' after; then ' + money(p.storage_daily_rate_cents) + ' a day until it is collected.'),
      fact('Repair warranty', p.warranty_months + ' months or ' + p.warranty_miles.toLocaleString('en-US') + ' miles from collection, whichever comes first.'),
      fact('Hours', el('span', {class: 'hours'}, ...p.business_hours.map(h => el('span', {}, DAY_NAMES[h.day] + ' ' + hourWords(h.open) + ' to ' + hourWords(h.close)))))),
    el('p', {class: 'note'}, p.liability_statement),
    list ? el('details', {class: 'visit price-list', 'data-price-list': list.id},
      el('summary', {}, el('span', {class: 'visit-what'}, el('strong', {}, 'Price list'), el('span', {}, 'In force from ' + dateWords(list.effective_from) + ' · labor ' + money(list.labor_rate_cents) + ' an hour'))),
      el('div', {class: 'visit-body'}, list.note ? el('p', {class: 'note'}, list.note) : null,
        el('div', {class: 'rows', role: 'table', 'aria-label': 'Price list'}, ...group('labor', 'Labor'), ...group('part', 'Parts'), ...group('sublet', 'Sublet work')))) : null);
}

// ---- view 6: Activity: what the shop told the customer, and what the customer did ---------------------
const NOTICE_TITLES = {checked_in: 'Checked in', estimate_issued: 'New estimate', work_updated: 'Work update', order_ready: 'Ready for pickup', payment_posted: 'Payment recorded',
  vehicle_released: 'Collected', coverage_updated: 'Answer from a payer', no_show: 'Missed appointment'};
const RECEIPT_TITLES = {'authorization.submit': 'Your answers on an estimate', 'pickup.set': 'Pickup arranged', 'payment.submit': 'Your payment', 'warranty.request': 'Warranty request',
  'appointment.book': 'Appointment booked', 'appointment.reschedule': 'Appointment moved', 'appointment.cancel': 'Appointment cancelled'};
const ACTIVITY_FILTERS = [['all', 'Everything'], ['shop', 'From the shop'], ['you', 'Your actions']];
const PAGE = 20;
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const activityUrl = (vehicle, show, more) => {
  const q = new URLSearchParams();
  if (show && show !== 'all') q.set('show', show);
  if (more > 1) q.set('more', String(more));
  const text = q.toString();
  return urlOf('activity', vehicle) + (text ? '?' + text : '');
};
function activityView(vehicle, ui) {
  const r = shown.route, show = r.show || 'all', box = el('article', {'data-view': 'activity'});
  add(box, el('h2', {}, 'Activity for ' + vehicleName(vehicle)), el('p', {class: 'lead'}, 'Everything the shop has told you about this vehicle, and everything you have done here, the latest first.'), flashPanel(),
    el('nav', {class: 'choices filters', 'aria-label': 'Show'}, ...ACTIVITY_FILTERS.map(([id, label]) =>
      el('a', {class: 'choice', href: activityUrl(vehicle, id, 1), 'data-filter': id, 'aria-current': id === show ? 'page' : false}, el('strong', {}, label)))));
  box.append(later(ui, () => Promise.all([ui.call(T('activity.list'), {}), ui.call(T('vehicle.history'), {id: vehicle.id})]), ([activity, history]) => {
    const orders = new Set([...history.orders.map(o => o.id), ...ordersFor(ui, vehicle).map(o => o.id)]);
    const appointments = new Set(appointmentsFor(ui, vehicle).map(a => a.id));
    const mine = item => item.refs.vehicle_id === vehicle.id || orders.has(item.refs.order_id) || appointments.has(item.refs.appointment_id);
    const items = [...(show === 'you' ? [] : activity.notices.filter(mine).map(n => ({...n, from: 'shop'}))), ...(show === 'shop' ? [] : activity.receipts.filter(mine).map(x => ({...x, from: 'you'})))]
      .sort((a, b) => b.seq - a.seq);
    const visible = items.slice(0, PAGE * (r.more || 1)), open = new Set(ordersFor(ui, vehicle).map(o => o.id));
    const list = el('ol', {class: 'activity', 'aria-label': 'Activity'});
    let month = null;
    for (const item of visible) {
      const [year, mon] = shopDate(item.at).split('-'), label = MONTH_NAMES[Number(mon) - 1] + ' ' + year;
      if (label !== month) { month = label; list.append(el('li', {class: 'month', 'aria-hidden': 'true'}, label)); }
      const order = item.refs.order_id, link = order ? el('a', {href: open.has(order) ? urlOf('orders', vehicle) : urlOf('garage', vehicle) + '#' + order}, open.has(order) ? 'Open the repair' : 'See the visit') : null;
      list.append(el('li', {class: 'entry ' + item.from, 'data-activity': item.id, 'data-from': item.from},
        el('span', {class: 'who-icon', 'aria-hidden': 'true'}, item.from === 'shop' ? shopMark() : el('span', {}, (account(ui).customer.name || '?').charAt(0))),
        el('div', {}, el('div', {class: 'entry-head'}, el('strong', {}, item.from === 'shop' ? NOTICE_TITLES[item.kind] || 'From the shop' : RECEIPT_TITLES[item.action] || 'Your action'), moment(item.at)),
          el('p', {}, item.text), link)));
    }
    return [
      note(items.length ? 'Showing ' + visible.length + ' of ' + items.length + '.' : 'Nothing yet.'),
      list,
      visible.length < items.length ? el('div', {class: 'actions'}, el('a', {class: 'button', href: activityUrl(vehicle, show, (r.more || 1) + 1), 'data-more': ''}, 'Show earlier activity')) : null
    ];
  }));
  return box;
}

// ---- drawing the view the address names ---------------------------------------------------
const VIEWS = {orders: ordersView, appointments: appointmentsView, ledger: ledgerView, garage: garageView, activity: activityView, review: reviewView};
const NAV = ['orders', 'appointments', 'ledger', 'garage', 'activity'];
// The head of every portal page names the shop and the customer; the links keep the vehicle.
function dress(section, vehicle) {
  const a = account(ui);
  brand.replaceChildren(shopMark(), el('span', {}, el('h1', {}, a.shop.name), el('p', {class: 'shop-lines'}, a.shop.address + ' · ' + a.shop.phone)));
  who.replaceChildren(el('strong', {}, a.customer.name), el('small', {}, 'Customer account'),
    el('button', {type: 'button', 'data-action': 'refresh', onclick: () => { flash = null; refresh(); }}, 'Check for updates'));
  nav.replaceChildren(...NAV.map(id => el('a', {href: urlOf(id, vehicle), 'data-nav': id, 'aria-current': id === section ? 'page' : false}, TITLES[id])));
  foot.replaceChildren(a.shop.name + ' · ' + a.shop.address + ' · ' + a.shop.phone + ' · All times are ' + a.shop.timezone.replace(/^.*\//, '').replace(/_/g, ' ') + ' time.');
}
const missing = (title, text) => el('div', {class: 'wrap'}, el('section', {class: 'detail'}, el('div', {class: 'empty'}, el('h3', {}, title), el('p', {}, text),
  el('div', {class: 'actions'}, el('a', {class: 'button primary', href: '/'}, 'Go to Estimate & repair')))));
function render() {
  document.body.dataset.app = APP;
  const a = account(ui), r = route();
  if (!a) { document.body.dataset.view = 'none'; view.replaceChildren(); return; }
  const named = r.section === 'missing' ? null : r.plate ? vehicles().find(v => plateSlug(v) === String(r.plate).toLowerCase()) || null : vehicles()[0] || null;
  const section = r.section !== 'missing' && (named || (!r.plate && !vehicles().length)) ? r.section : 'missing';
  shown = {section, vehicle: named, route: r};
  document.body.dataset.view = section;
  document.title = (TITLES[section] || 'Page not found') + ' · ' + a.shop.name;
  dress(section === 'book' ? 'appointments' : section === 'review' ? 'orders' : section, named);
  if (section === 'missing') view.replaceChildren(missing('Page not found', 'This address is not a page of the customer portal.'));
  else if (!named) view.replaceChildren(el('div', {class: 'wrap'}, el('section', {class: 'detail'}, el('div', {class: 'empty'}, el('h3', {}, 'No vehicle on file'), el('p', {}, 'Ask the shop to add your vehicle to this account.')))));
  else if (section === 'book') view.replaceChildren(bookPage(named, r));
  else view.replaceChildren(el('div', {class: 'wrap'}, vehicleCards(named), el('section', {class: 'detail', 'aria-label': TITLES[section]}, VIEWS[section](named, ui))));
}

// What the last action did is said once. The next thing the customer does anywhere on the page takes it away.
document.addEventListener('click', event => {
  if (!(event.target.closest && event.target.closest('button, a[href]'))) return;
  flash = null;
  for (const said of document.querySelectorAll('.detail [data-flash]')) said.remove();
}, true);

// ---- start --------------------------------------------------------------------------------
begin();
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await refresh();
  } catch (error) { showError(Error('This page needs its access link. Open the link you were given for this session.')); }
  finally { end(); }
})();
