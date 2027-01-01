import {el} from '/shared/client.js';
// Crossway's pages, as views of one controller on real path routes. The shared
// Web Host serves gui/index.html for every route (pale.web "spa"), this file at
// /app.js, gui/crossway.css at /style.css and the pictures in gui/public.
// Every value shown comes from a Crossway tool call over the Host's fixed Agent
// MCP connection; the page keeps no business data between renders and applies
// no business rule. Choices the tools leave to the caller (which notices to
// preselect for payment, which card to offer first) use fields the tools
// return, such as a notice's `payable` flag.

const P = 'crossway.';
// Each page: its route, its title and the account section it belongs to.
const VIEWS = [
  {id: 'account', label: 'Overview', title: 'Account Overview', path: '/account', menu: 'account'},
  {id: 'tolls', label: 'Toll activity', title: 'Toll Activity', path: '/account/tolls', menu: 'account'},
  {id: 'statements', label: 'Statements', title: 'Monthly Statements', path: '/account/statements', menu: 'account'},
  {id: 'vehicles', label: 'Vehicles and tags', title: 'Vehicles and Tags', path: '/account/vehicles', menu: 'account'},
  {id: 'topup', label: 'Add funds', title: 'Add Funds to the Balance', path: '/account/add-funds', menu: 'account'},
  {id: 'notices', label: 'Violation notices', title: 'Violation Notices', path: '/notices', menu: 'violations'},
  {id: 'pay', label: 'Pay notices', title: 'Manage and Pay Violation Notices', path: '/pay', menu: 'violations', back: true},
  {id: 'disputes', label: 'Disputes', title: 'Disputes', path: '/disputes', menu: 'violations'},
  {id: 'policies', label: 'Rates and policies', title: 'Rates and Policies', path: '/rates', menu: 'rates'},
];
const HOME = {id: 'home', title: 'Crossway Toll Authority', path: '/'};
const NOT_FOUND = {id: 'not_found', title: 'Page not found'};
// Path patterns. A capture is the page's own state: a statement month, a
// vehicle's plate or a notice number, so reload and a direct visit reopen it.
const ROUTES = [
  ['home', /^\/$/], ['account', /^\/account\/?$/], ['topup', /^\/account\/add-funds\/?$/],
  ['statements', /^\/account\/statements(?:\/(\d{4}-\d{2}))?\/?$/], ['vehicles', /^\/account\/vehicles(?:\/([A-Za-z0-9-]+))?\/?$/],
  ['tolls', /^\/account\/tolls\/?$/], ['notices', /^\/notices(?:\/(\d{11}))?\/?$/], ['pay', /^\/pay\/?$/],
  ['disputes', /^\/disputes\/?$/], ['policies', /^\/rates\/?$/],
];
// Tools each page calls, so the page can say which ones the current profile lacks.
const TOOLS = {
  home: ['crossway.account.get', 'crossway.notices.list', 'crossway.vehicles.list'],
  account: ['crossway.account.get', 'crossway.tolls.list', 'crossway.transponders.list', 'crossway.notices.list', 'crossway.account.replenish.set'],
  topup: ['crossway.account.get', 'crossway.account.topup.preview', 'crossway.account.topup.confirm'],
  statements: ['crossway.account.statements', 'crossway.tolls.list', 'crossway.transponders.list'],
  vehicles: ['crossway.vehicles.list', 'crossway.transponders.list', 'crossway.policies.get', 'crossway.vehicles.add',
    'crossway.vehicles.update', 'crossway.vehicles.end', 'crossway.transponders.assign'],
  tolls: ['crossway.tolls.list', 'crossway.policies.get', 'crossway.transponders.list'],
  notices: ['crossway.notices.list', 'crossway.notices.get'],
  pay: ['crossway.notices.list', 'crossway.account.get', 'crossway.notices.pay.preview', 'crossway.notices.pay.confirm'],
  disputes: ['crossway.disputes.reasons', 'crossway.notices.list', 'crossway.disputes.get', 'crossway.policies.get', 'crossway.account.get',
    'crossway.transponders.list', 'crossway.disputes.preview', 'crossway.disputes.confirm', 'crossway.disputes.withdraw'],
  policies: ['crossway.policies.get'],
};

// ---- Presentation helpers (formatting only) ------------------------------------

const money = cents => (cents < 0 ? '-' : '') + '$' + (Math.abs(cents) / 100).toFixed(2).replace(/\B(?=(\d{3})+\.)/g, ',');
// Authority time as the tools return it (an offset timestamp in US Eastern),
// read from the string itself, so the browser's own time zone never applies.
// Shown in a US format with the zone: "Nov 2, 2026, 9:15 AM EST".
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
function day(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date || ''));
  return m ? `${MONTHS[Number(m[2]) - 1]} ${Number(m[3])}, ${m[1]}` : 'none';
}
function zone(offset) { return offset === '-05:00' ? 'EST' : offset === '-04:00' ? 'EDT' : offset === 'Z' ? 'UTC' : 'UTC' + offset; }
function when(s) {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.exec(String(s || ''));
  if (!m) return s ? String(s) : 'none';
  const h = Number(m[2]), hour = h % 12 || 12;
  return `${day(m[1])}, ${hour}:${m[3]} ${h < 12 ? 'AM' : 'PM'} ${zone(m[4])}`;
}
const period = p => { const m = /^(\d{4})-(\d{2})$/.exec(p); return m ? `${MONTH_NAMES[Number(m[2]) - 1]} ${m[1]}` : p; };
// Calendar arithmetic on the date strings the tools use, for date pickers and month pages only.
const addDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const monthEnd = p => new Date(Date.UTC(Number(p.slice(0, 4)), Number(p.slice(5, 7)), 0)).toISOString().slice(0, 10);
const human = s => String(s).replace(/_/g, ' ');
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

// Printed numbers. A holder knows an account, a notice and a payment by the
// number printed on the statement, the mailed notice and the receipt, never by
// the tools' record keys. Each number is a fixed hash of the account and the
// record key, so it is the same on every page, every reload and every run.
function hash53(text) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507); h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507); h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
const digits = (key, n) => String(hash53(key) % (9 * 10 ** (n - 1)) + 10 ** (n - 1));
let accountKey = '';
const accountNo = id => digits('account:' + id, 9);
const noticeNo = id => digits(accountKey + ':notice:' + id, 11);
const confirmationNo = id => digits(accountKey + ':receipt:' + id, 8);

// The words a holder reads for each value the tools return. The value itself
// stays on the element as data-value.
const WORDS = {
  account: {active: 'Active', low_balance: 'Low balance', suspended: 'Suspended'},
  card: {active: 'Active', declined: 'Declined', closed: 'Closed'},
  vehicle: {active: 'Active', ended: 'Ended'},
  read: {transponder: 'Tag', plate: 'Plate image'},
  rate: {account: 'account rate', mail: 'mail rate'},
  disposition: {debited: 'Paid from balance', noticed: 'Billed by mail', unmatched: 'Not billed'},
  notice: {issued: 'Issued', escalated: 'Late fee added', collections: 'In collections', paid: 'Paid', disputed: 'In dispute', dismissed: 'Dismissed'},
  dispute: {submitted: 'Under review', granted: 'Granted', denied: 'Denied', withdrawn: 'Withdrawn'},
  history: {issued: 'Notice issued', escalated: 'Late fee added', sent_to_collections: 'Sent to collections', paid: 'Paid', disputed: 'Dispute filed',
    dismissed: 'Dismissed after a granted dispute', dispute_denied: 'Dispute denied', dispute_withdrawn: 'Dispute withdrawn'},
  collects: {both_directions: 'Both directions', one_direction: 'One direction'},
  app: {mail: 'Mail', calendar: 'Calendar'},
};
const word = (group, value) => (WORDS[group] && WORDS[group][value]) || human(value);
function badge(group, value, tone = String(value)) { return el('span', {class: 'cw-badge ' + tone, 'data-value': String(value)}, word(group, value)); }
// A yes/no flag whose colour says whether the answer is good news for the holder.
const flag = (v, {yes = 'good', no = 'bad'} = {}) => el('span', {class: 'cw-badge ' + (v ? yes : no), 'data-value': v ? 'yes' : 'no'}, v ? 'Yes' : 'No');
const expiry = c => `${String(c.exp_month).padStart(2, '0')}/${c.exp_year}`;
// A supporting document, as the holder gives it: where it is and its ID there.
const evidenceText = e => (e.app_id === 'mail' ? `Email ${e.object_id} in my Mail inbox` : `Record ${e.object_id} in my ${word('app', e.app_id)}`);
function stat(label, value, extra = {}) { return el('div', {class: 'cw-stat', ...extra}, el('small', {}, label), el('strong', {}, value)); }
// A table. A column may give `raw`, the tool's own value, kept on the cell as
// data-value; `expand` opens one row to a detail row beneath it.
function table(columns, rows, {onRow, selected, id, expand, wrap, label} = {}) {
  const head = el('tr', {}, ...columns.map(c => el('th', {class: c.num ? 'num' : ''}, c.label)));
  const body = el('tbody', {});
  for (const row of rows) {
    const key = id ? id(row) : row.id;
    const tr = el('tr', {'data-record-id': key, class: onRow ? 'cw-click' : '', 'aria-selected': selected && selected === key ? 'true' : false},
      ...columns.map(c => { const v = c.value(row); return el('td', {class: c.num ? 'num' : '', 'data-col': c.key || null, 'data-label': c.label || null, 'data-value': c.raw ? String(c.raw(row) ?? '') : null}, v instanceof Node ? v : String(v ?? '')); }));
    if (onRow) {
      tr.tabIndex = 0;
      tr.addEventListener('click', () => onRow(row));
      tr.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRow(row); } });
    }
    body.append(tr);
    if (expand && expand.id === key) body.append(el('tr', {class: 'cw-detail', 'data-detail-for': key}, el('td', {colspan: String(columns.length)}, expand.node)));
  }
  if (!rows.length) body.append(el('tr', {'data-empty': 'true'}, el('td', {colspan: String(columns.length), class: 'cw-note'}, 'Nothing to show.')));
  return el('div', {class: 'cw-table-wrap'}, el('table', {class: wrap ? 'cw-table cw-wrap' : 'cw-table', 'aria-label': label || null}, el('thead', {}, head), body));
}
function input(field, attrs = {}) { return el('input', {'data-field': field, ...attrs}); }
function select(field, options, value, attrs = {}) {
  const s = el('select', {'data-field': field, ...attrs});
  for (const o of options) s.append(el('option', {value: o.value}, o.label));
  if (value !== undefined && value !== null) s.value = String(value);
  return s;
}
const labelled = (text, control, cls = '') => el('label', {class: cls}, el('span', {}, text), control);
// Marks one field as wrong, with the reason under it, and stops the submission
// before anything is sent. The form's own alert repeats the reason.
function fieldError(control, message) {
  control.setAttribute('aria-invalid', 'true');
  control.after(el('small', {class: 'cw-field-error', 'data-field-error': control.dataset.field || ''}, message));
  control.focus();
  throw Object.assign(Error(message), {code: 'invalid_field'});
}
// A note at the top of a page whose address names a record this account does not have.
const notFound = text => el('p', {class: 'cw-alert cw-panel', role: 'status', 'data-key': 'not-found'}, text);
const cents = text => Math.round(Number(text) * 100);
const dollars = c => (c / 100).toFixed(2);
const picture = (src, alt, attrs = {}) => el('img', {src, alt, ...attrs});
// An in-page link: a real address, followed without reloading the page.
const link = (href, text, attrs = {}) => el('a', {href, 'data-link': '', ...attrs}, ...[].concat(text));

// A photograph of each vehicle, chosen by the body style its description names
// (sedan or hatchback, SUV, minivan, van, pickup, box truck). Each style has its
// own set of photographs (gui/PICTURES.md); a fixed hash of the plate and label
// picks one, and vehicles of one style on the same account get different ones
// while the set lasts.
function bodyStyle(label) {
  if (/box truck|\bNPR\b/i.test(label)) return 'box';
  if (/Transit|ProMaster|Sprinter|Express/i.test(label)) return 'van';
  if (/F-[1-3]50|Silverado|Tacoma|Tundra|Ram 1500|Frontier/i.test(label)) return 'pickup';
  if (/Sienna|Carnival|Odyssey|Pacifica|minivan/i.test(label)) return 'minivan';
  if (/Outback|Forester|CR-V|Niro|RAV4|Highlander|Explorer|Tucson|SUV|Rogue/i.test(label)) return 'suv';
  return 'sedan';
}
const PHOTOS = {sedan: 5, suv: 4, minivan: 2, van: 3, pickup: 2, box: 1};
const STYLE_WORDS = {sedan: 'car', suv: 'SUV', minivan: 'minivan', van: 'van', pickup: 'pickup truck', box: 'box truck'};
let photoOf = new Map();
// Assigns a photograph to every vehicle of the account, in a fixed order.
function assignPhotos(vehicles) {
  photoOf = new Map();
  const used = {}, same = new Map();  // one plate and description is one vehicle, even over two possession intervals
  for (const v of [...vehicles].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const key = v.plate + ':' + v.label;
    if (!same.has(key)) {
      const style = bodyStyle(v.label), n = PHOTOS[style], taken = used[style] = used[style] || new Set();
      let i = hash53('photo:' + key) % n;
      for (let k = 0; k < n && taken.has(i); k++) i = (i + 1) % n;
      taken.add(i);
      same.set(key, `/vehicles/${style}-${i + 1}.jpg`);
    }
    photoOf.set(v.id, same.get(key));
  }
}
function vehiclePicture(v, size = 'small') {
  const style = bodyStyle(v.label);
  const src = photoOf.get(v.id) || `/vehicles/${style}-${hash53('photo:' + v.plate + ':' + v.label) % PHOTOS[style] + 1}.jpg`;
  return el('img', {src, alt: `A ${STYLE_WORDS[style]} like ${v.label.replace(/^(Rental|Loaner|Temporary plate): /, '').replace(/ \(.*\)$/, '')}`,
    class: 'cw-car-' + size, 'data-style': style, width: size === 'large' ? '248' : '84', height: size === 'large' ? '104' : '36'});
}
const plateBadge = plate => el('span', {class: 'cw-plate'}, plate);

// ---- Connection ---------------------------------------------------------------

const MESSAGES = {
  stale_version: 'This page is out of date: the account changed since it was loaded. Refresh and try again.',
  permission_denied: 'This action is not allowed for this account\'s permission profile.',
};
let csrf = '', tools = [], busy = false, renderTicket = 0, renders = 0, asOf = '';
const pendingWrites = new Map();  // unchanged form submission -> request ID, so a retry after a lost response is not repeated
const app = document.querySelector('#app');

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || readable(r.message || r.status)), {code: r.status});
  return r;
}
// A business error in the holder's words. The tools write their messages for
// an agent too, with record keys, field names and ISO times; the page shows
// the notice number, the field as it is labelled and US dates instead.
const FIELD_WORDS = {transfer_date: 'the date the vehicle was sold or handed over', agency_id: 'the rental agency', transponder_id: 'the tag that was in the vehicle',
  explanation: 'what happened', evidence: 'a supporting document'};
function readable(message) {
  const m = /^Reason \w+ requires (\w+)\.$/.exec(message);
  if (m) return `This reason needs ${FIELD_WORDS[m[1]] || human(m[1])}.`;
  if (/\{app_id, account_id, object_id\}/.test(message)) return 'Give each supporting document by its document ID.';
  if (/YYYY-MM-DD/.test(message)) return 'Enter a valid date.';
  if (/inputSchema/.test(message)) return 'A field is empty or not valid. Check each field and try again.';
  return String(message).replace(/\b(n-\d{4})\b/g, (x, id) => noticeNo(id)).replace(/ as v-\d{4}/g, '').replace(/ with vehicles\.end/g, ' from the vehicle list')
    .replace(/\b(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2}))/g, x => when(x)).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, x => day(x))
    .replace(/\b(?:card|tp|v|dp|rc)-[\w-]+\b/g, 'it');
}
const can = name => tools.some(t => t.name === P + name);
const read = (name, args = {}) => call(P + name, args);
async function write(name, args, version) {
  const payload = {...args, expected_version: version};
  const key = name + JSON.stringify(payload);
  if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
  payload.request_id = pendingWrites.get(key);
  const r = await call(P + name, payload);
  pendingWrites.delete(key);
  return r;
}
// Every toll the filter matches, newest first. The tool returns at most 500
// rows a call, so a longer period is read in steps that end where the last
// one stopped.
async function allTolls(filter) {
  const rows = [], seen = new Set();
  let to = filter.to, total = null;
  for (let step = 0; step < 60; step++) {
    const r = await read('tolls.list', {...filter, ...(to ? {to} : {}), limit: 500});
    if (total === null) total = r.total;
    let added = 0;
    for (const t of r.tolls) if (!seen.has(t.id)) { seen.add(t.id); rows.push(t); added++; }
    if (rows.length >= total || !added) break;
    to = r.tolls[r.tolls.length - 1].at.slice(0, 10);
  }
  return {total, tolls: rows};
}
// Scrolls a result into view when any of it is outside the window.
function reveal(node) {
  if (!node) return;
  const r = node.getBoundingClientRect();
  if (r.top >= 0 && r.bottom <= innerHeight) return;
  node.scrollIntoView({block: r.top < 0 || r.height > innerHeight ? 'start' : 'nearest'});
}
// What the holder typed, chose or ticked, so Cancel on a preview and Refresh
// re-read the account without losing it. Changed fields are kept, and with them
// every choice in the same form, so typed text stays with what it was typed for.
const fieldKey = f => [f.closest('section')?.getAttribute('aria-label') || '', f.dataset.field, f.type === 'checkbox' ? f.value : ''].join('|');
const fieldState = f => (f.type === 'checkbox' ? String(f.checked) : f.value);
const changed = f => 'initial' in f.dataset && fieldState(f) !== f.dataset.initial;
const changedFields = () => {
  const fields = [...view.querySelectorAll('[data-field]')];
  const edited = new Set(fields.filter(changed).map(f => f.closest('form')).filter(Boolean));
  return new Map(fields.filter(f => changed(f) || (f.tagName === 'SELECT' && edited.has(f.closest('form'))))
    .map(f => [fieldKey(f), {state: fieldState(f), label: f.dataset.lost || f.selectedOptions?.[0]?.textContent || ''}]));
};
// A kept choice that the account no longer offers is never swapped for another
// one: the box is left empty, says which choice went, and asks again.
function loseChoice(box, label) {
  box.prepend(el('option', {value: '', disabled: true}, 'Choose again'));
  box.value = '';
  box.dataset.lost = label;
  const note = el('span', {class: 'cw-alert', role: 'alert', 'data-lost-note': ''}, `No longer available: ${label}. Choose again.`);
  box.after(note);
  box.addEventListener('change', () => { delete box.dataset.lost; note.remove(); }, {once: true});
}
function restoreFields(draft) {
  for (const f of view.querySelectorAll('[data-field]')) {
    f.dataset.initial = fieldState(f);
    const kept = draft && draft.get(fieldKey(f));
    if (!kept || f.disabled) continue;
    if (f.type === 'checkbox') f.checked = kept.state === 'true';
    else if (f.tagName === 'SELECT') {
      const option = [...f.options].find(o => o.value === kept.state && !o.disabled);
      if (!option) { loseChoice(f, [...f.options].find(o => o.value === kept.state)?.textContent || kept.label); continue; }
      f.value = kept.state;
    } else f.value = kept.state;
    f.dispatchEvent(new Event('change', {bubbles: true}));
  }
}
function setBusy(value) {
  busy = value;
  app.setAttribute('aria-busy', String(value));
  for (const b of app.querySelectorAll('#view button')) b.disabled = value || b.dataset.locked === 'true';
}

// A form whose submit runs one action and reports a business error in place.
// A new submission first removes the outcome of the previous one (a receipt
// banner or an error), so the page only ever shows the latest outcome.
function form(fields, {submit, run, wide = [], cancel = null, cls = ''}) {
  const alert = el('p', {role: 'alert', class: 'cw-alert'});
  const button = el('button', {type: 'submit', class: 'primary'}, submit);
  const actions = el('div', {class: 'cw-row cw-wide'}, button, cancel ? el('button', {type: 'button', 'data-action': 'cancel', onclick: cancel}, 'Cancel') : null);
  const f = el('form', {class: 'cw-form ' + cls}, ...fields, actions, alert);
  for (const w of wide) w.classList.add('cw-wide');
  f.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    clearOutcome();
    const lost = f.querySelector('select[data-lost]');
    if (lost) { alert.textContent = 'Choose again where a choice is no longer available.'; lost.focus(); return; }
    setBusy(true);
    try { await run(); reveal(view.querySelector('.cw-preview')); } catch (e) { alert.textContent = e.message; alert.dataset.code = e.code || 'request_failed'; } finally { setBusy(false); }
  });
  return f;
}
// Removes the last receipt banner and every in-place error on the page.
function clearOutcome() {
  ui.flash = null;
  for (const node of view.querySelectorAll('[data-outcome]')) node.remove();
  for (const a of view.querySelectorAll('form [role=alert]')) { a.textContent = ''; delete a.dataset.code; }
  for (const node of view.querySelectorAll('[data-field-error]')) node.remove();
  for (const node of view.querySelectorAll('[aria-invalid=true]')) node.removeAttribute('aria-invalid');
}
const missing = id => (TOOLS[id] || []).filter(name => !tools.some(t => t.name === name));
// Labelled facts, for previews and confirmations: never a raw key/value dump.
const facts = (pairs, cls = null) => el('dl', cls ? {class: cls} : {}, ...pairs.filter(Boolean).flatMap(([k, v, key]) => [el('dt', {}, k), el('dd', key ? {'data-key': key} : {}, v)]));
// A confirmation step shown in place of a one-click destructive action.
function confirmStep({title, lines, confirm, keep = 'Cancel', run, slot}) {
  const alert = el('p', {role: 'alert', class: 'cw-alert'});
  const yes = el('button', {type: 'button', class: 'primary', 'data-action': 'confirm'}, confirm);
  const no = el('button', {type: 'button', 'data-action': 'cancel', onclick: () => slot.replaceChildren()}, keep);
  yes.addEventListener('click', async () => {
    if (busy) return;
    clearOutcome();
    setBusy(true);
    try { await run(); } catch (e) { alert.textContent = e.message; alert.dataset.code = e.code || 'request_failed'; } finally { setBusy(false); }
  });
  slot.replaceChildren(el('section', {class: 'cw-confirm', role: 'dialog', 'aria-label': title}, el('h3', {}, title), ...lines, el('div', {class: 'cw-row'}, yes, no), alert));
  yes.focus();
  reveal(slot.firstElementChild);
}
// Card choices. A card that cannot be charged stays listed but is disabled,
// with the reason in its label, so no choice on the page is certain to fail.
function cardReason(c) {
  if (c.expired) return `expired ${expiry(c)}`;
  if (!c.chargeable) return word('card', c.status).toLowerCase();
  return '';
}
function cardSelect(field, cards, {current = null, offerDefault = null} = {}) {
  const s = el('select', {'data-field': field});
  if (offerDefault) {
    const r = cardReason(offerDefault);
    s.append(el('option', {value: '', disabled: r ? true : null}, `Auto-replenish card (${offerDefault.label}, ${offerDefault.holder_name})${r ? ': ' + r : ''}`));
  }
  const firstOk = cards.find(c => !cardReason(c));
  if (offerDefault && cardReason(offerDefault)) s.prepend(el('option', {value: 'choose', disabled: true}, 'Choose a card'));
  for (const c of cards) {
    const r = cardReason(c);
    s.append(el('option', {value: c.id, disabled: r && c.id !== current ? true : null}, `${c.label}, ${c.holder_name}${r ? ' (' + r + ', cannot be charged)' : ''}`));
  }
  if (current) s.value = current;
  else if (offerDefault) s.value = cardReason(offerDefault) ? 'choose' : '';
  else if (firstOk) s.value = firstOk.id;
  return s;
}
// Cancel on a preview: the preview record stays unused and expires on its own;
// the page re-reads, so the next action uses the account's current version.
function closePreview() { render({keep: true}); }
function requireCard(select) {
  if (select.value === 'choose') throw Object.assign(Error('Choose a card that can be charged.'), {code: 'choose_card'});
  return select.value ? {card_id: select.value} : {};
}

// ---- Views ----------------------------------------------------------------------
// Each view reads what it shows, then renders. The page's own state (an open
// statement, a selected vehicle or notice, the toll filters and page, a notice
// search) lives in the address, so reload, back and forward return to it. `ui`
// carries only the receipt shown after an action.

const ui = {flash: null};
const PAGE = 50;
const NOT_PAYABLE = {
  disputed: 'In dispute: fees and the due date are frozen until the decision.',
  collections: 'In collections: no longer payable here.',
  paid: 'Already paid.',
  dismissed: 'Dismissed: nothing is due.',
};
const PERIODS = [['last30', 'Last 30 days'], ['last90', 'Last 90 days'], ['this_year', 'This year'], ['last_year', 'Last year'], ['all', 'All activity'], ['custom', 'Custom dates']];
// Toll status words in the address, for the tool's disposition values.
const STATUS_WORDS = {paid: 'debited', mailed: 'noticed', unbilled: 'unmatched'};
const statusWord = d => Object.keys(STATUS_WORDS).find(k => STATUS_WORDS[k] === d) || '';
// The dates a period choice stands for, counted from the account's own date.
function periodRange(f, today) {
  const year = Number(today.slice(0, 4));
  if (f.period === 'last30') return {from: addDays(today, -29), to: today};
  if (f.period === 'last90') return {from: addDays(today, -89), to: today};
  if (f.period === 'this_year') return {from: `${year}-01-01`, to: today};
  if (f.period === 'last_year') return {from: `${year - 1}-01-01`, to: `${year - 1}-12-31`};
  if (f.period === 'custom') return {from: f.from || undefined, to: f.to || undefined};
  return {};
}
// How a toll was read, by its tag's serial number or as a plate image.
const readBy = (t, tags) => (t.read === 'transponder' ? `Tag ${tags.get(t.transponder_id) || ''}`.trim() : word('read', t.read));
const classText = t => (t.class_charged === null ? 'None' : t.class_charged === t.class_seen ? `Class ${t.class_charged}` : `Class ${t.class_charged}, vehicle class ${t.class_seen}`);
// The columns of a toll row, shared by the activity page, a statement and the overview.
function tollColumns(tags, {short = false} = {}) {
  const columns = [
    {label: 'Date and time', key: 'time', value: t => when(t.at)}, {label: 'Plaza', key: 'plaza', value: t => t.plaza_name},
    {label: 'Read by', key: 'read', raw: t => t.read, value: t => readBy(t, tags)}, {label: 'Plate', key: 'plate', value: t => t.plate_seen},
    {label: 'Class charged', key: 'class', value: classText},
    {label: 'Amount', key: 'amount', num: true, value: t => money(t.amount_cents)},
    {label: 'Balance after', key: 'balance', num: true, value: t => (t.balance_after_cents === null ? '' : money(t.balance_after_cents))},
    {label: 'Status', key: 'disposition', raw: t => t.disposition, value: t => badge('disposition', t.disposition)},
  ];
  return short ? columns.filter(c => !['plate', 'class'].includes(c.key)) : columns;
}
const sum = (rows, pick) => rows.reduce((s, x) => s + pick(x), 0);
const tollTotals = rows => {
  const paid = rows.filter(t => t.disposition === 'debited'), mailed = rows.filter(t => t.disposition === 'noticed');
  return {count: rows.length, paid: sum(paid, t => t.amount_cents), mailed: sum(mailed, t => t.amount_cents), mailedCount: mailed.length,
    unbilled: rows.filter(t => t.disposition === 'unmatched').length};
};
const tollSentence = x => `${x.count} toll${x.count === 1 ? '' : 's'}, ${money(x.paid)} paid from the balance` +
  (x.mailedCount ? `, ${money(x.mailed)} billed by mail (${x.mailedCount})` : '') + (x.unbilled ? `, ${x.unbilled} not billed` : '');
// A rule as the holder reads it. The tools word their rules for an agent too:
// tool terms in parentheses, 24-hour midnight, ISO dates, and one rule about how
// the account's clock moves, which a holder never needs.
function holderRule(text) {
  if (/does not move its clock/.test(text)) return null;
  return text.replace(/\s*\((?:Infra )?[a-z]+[._][a-z_.]+\)/g, '').replace(/America\/New_York/g, 'US Eastern').replace(/\b00:00\b/g, '12:00 AM')
    .replace(/\b(\d{4}-\d{2}-\d{2})\b/g, d => day(d)).replace(/\btransponder('s)?\b/g, 'tag$1');
}
const holderRules = list => list.map(holderRule).filter(Boolean);
const noticeWhat = n => `${n.plaza_name} toll of ${day(n.toll_date)}, plate ${n.plate}`;
// A dispute is open before 00:00 on the closing date the tools give, so the last day to dispute is the day before.
const lastDisputeDay = n => day(addDays(n.dispute_window_closes, -1));
// A vehicle's address key: its plate, and a count when the plate came back
// on the account later (a rental plate returned and rented again).
function vehicleKeys(vehicles) {
  const seen = new Map(), keys = new Map();
  for (const v of vehicles) { const n = (seen.get(v.plate) || 0) + 1; seen.set(v.plate, n); keys.set(v.id, n === 1 ? v.plate : `${v.plate}-${n}`); }
  return keys;
}
const panel = (title, ...children) => el('section', {class: 'cw-panel', 'aria-label': title}, el('h2', {}, title), ...children);

const V = {
  async home() {
    const a = (await read('account.get')).account, open = (await read('notices.list', {open_only: true})).notices;
    const vehicles = (await read('vehicles.list')).vehicles.filter(v => v.status === 'active');
    const due = sum(open, n => n.amount_due_cents), next = open.filter(n => n.payable).map(n => n.due_date).sort()[0];
    const out = [];
    // The alert band: the one thing on the account that needs action now.
    const alert = a.status === 'suspended' ? {key: 'suspended:' + a.suspended_at, title: 'Account suspended',
      text: `Your account has been suspended since ${when(a.suspended_at)}. Tolls are billed by violation notice until a payment to the balance succeeds.`, href: '/account/add-funds', go: 'Add funds'}
      : open.length ? {key: 'notices:' + open.map(n => n.id + n.state).join(','), title: 'Attention: open violation notices',
        text: `You have ${plural(open.length, 'open violation notice')} totalling ${money(due)}.${next ? ` The next payment is due ${day(next)}.` : ''}`, href: '/pay', go: 'Pay notices'}
        : a.status === 'low_balance' ? {key: 'low:' + a.balance_cents, title: 'Low balance', text: `Your balance is ${money(a.balance_cents)}.`, href: '/account/add-funds', go: 'Add funds'} : null;
    if (alert && sessionStorage.getItem('crossway-alert-closed') !== alert.key) {
      const band = el('section', {class: 'cw-notice-band', 'aria-label': 'Account alert', 'data-key': 'home-alert'},
        el('div', {class: 'cw-alert-icon'}, picture('/icons/alert.svg', ''), 'Alert'),
        el('div', {class: 'cw-msg'}, el('h2', {}, alert.title), el('p', {}, alert.text, ' ', link(alert.href, alert.go + '.'))),
        el('button', {type: 'button', 'aria-label': 'Close', 'data-action': 'close-alert', onclick: () => { sessionStorage.setItem('crossway-alert-closed', alert.key); band.remove(); }}, '×'));
      out.push(band);
    }
    out.push(el('section', {class: 'cw-hero', 'aria-label': 'Welcome'},
      el('h1', {}, 'Welcome to ', el('b', {}, 'Crossway')),
      el('p', {}, 'Pay violation notices and manage your Crossway toll account'),
      el('nav', {class: 'cw-actions', 'aria-label': 'Quick actions'},
        link('/pay', [picture('/icons/pay.svg', ''), el('span', {}, 'Pay Violation Notices')], {'data-action': 'home-pay'}),
        link('/account', [picture('/icons/account.svg', ''), el('span', {}, 'My Account')], {'data-action': 'home-account'}),
        link('/account/add-funds', [picture('/icons/funds.svg', ''), el('span', {}, 'Add Funds')], {'data-action': 'home-funds'}),
        link('/account/vehicles', [picture('/icons/vehicles.svg', ''), el('span', {}, 'Vehicles and Tags')], {'data-action': 'home-vehicles'}))));
    out.push(el('section', {class: 'cw-reminder', 'aria-label': 'Reminder'}, picture('/icons/reminder.svg', ''),
      el('p', {}, el('b', {}, 'Reminders: '), `Check the license plates listed on your account. ${plural(vehicles.length, 'vehicle is', 'vehicles are')} listed as active (${vehicles.map(v => v.plate).join(', ')}). A listed plate read without a tag is billed by mail as a violation notice, at the higher mail rate. A toll on a plate that is not listed is not billed to this account. `,
        link('/account/vehicles', 'Review your vehicles.'))));
    const rule = a.replenish;
    out.push(el('section', {class: 'cw-glance', 'aria-label': 'Your account'},
      el('div', {},
        el('h2', {}, 'Your account at a glance'),
        el('p', {'data-key': 'home-balance'}, `Balance ${money(a.balance_cents)} on account ${accountNo(a.account_id)}, held by ${a.holder.display_name}.`),
        el('p', {}, rule.enabled ? `Auto-replenish is on: ${money(rule.amount_cents)} is charged to ${rule.card.label} when the balance falls below ${money(rule.threshold_cents)}.` : 'Auto-replenish is off: add funds before the balance runs out.'),
        el('p', {}, `${plural(a.vehicles_active, 'active vehicle')}, ${plural(a.open_notices, 'open notice')}. `, link('/account/tolls', 'See your toll activity.'))),
      picture('/img/toll-gantry-bridge.jpg', 'Cars passing under an open-road tolling gantry', {width: '420', height: '280'})));
    return out;
  },

  async account() {
    const r = await read('account.get'), a = r.account, rule = a.replenish;
    const recent = await read('tolls.list', {limit: 6}), tags = new Map((await read('transponders.list')).transponders.map(t => [t.id, t.serial]));
    const open = (await read('notices.list', {open_only: true})).notices;
    const out = [];
    if (a.status === 'suspended') out.push(el('div', {class: 'cw-banner', role: 'note'}, `Suspended since ${when(a.suspended_at)}. Tolls are billed by violation notice until a payment to the balance succeeds.`));
    // The balance first, then how it is refilled, then what happened last.
    out.push(el('section', {class: 'cw-summary', 'aria-label': 'Balance', 'data-key': 'summary'},
      el('div', {'data-key': 'balance', 'data-value': String(a.balance_cents)}, el('strong', {class: 'cw-balance'}, money(a.balance_cents)), el('span', {class: 'cw-sub'}, 'Account balance')),
      el('div', {}, el('strong', {}, a.holder.display_name), el('span', {class: 'cw-sub', 'data-key': 'account-number'}, `Account ${accountNo(a.account_id)}, opened ${day(a.opened_on)}`)),
      el('div', {'data-key': 'status', 'data-value': a.status}, badge('account', a.status)),
      el('div', {class: 'cw-row'}, el('button', {type: 'button', class: 'primary', 'data-action': 'add-funds', onclick: () => go('/account/add-funds')}, 'Add funds'))));
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Replenishment'}, el('h2', {}, 'Replenishment'),
      el('div', {class: 'cw-grid'},
        stat('Replenishment amount', money(rule.amount_cents)), stat('Replenishment threshold', money(rule.threshold_cents)),
        stat('Method', rule.enabled ? 'Auto-replenish: on' : 'Auto-replenish: off', {'data-key': 'replenish', 'data-value': String(rule.enabled)}),
        stat('Card', `${rule.card.label}, ${rule.card.holder_name}`, {'data-key': 'replenish-card'})),
      cardReason(rule.card) ? el('p', {class: 'cw-alert', 'data-key': 'replenish-problem'}, `The auto-replenish card cannot be charged: ${cardReason(rule.card)}.`) : null));
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Recent transactions'},
      el('div', {class: 'cw-row'}, el('h2', {}, 'Recent transactions'), el('button', {type: 'button', 'data-action': 'view-tolls', onclick: () => go('/account/tolls')}, 'View all')),
      table(tollColumns(tags, {short: true}), recent.tolls)));
    const due = sum(open, n => n.amount_due_cents), next = open.filter(n => n.payable).map(n => n.due_date).sort()[0];
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Open notices'}, el('h2', {}, 'Violation notices'),
      el('div', {class: 'cw-grid'}, stat('Open notices', String(a.open_notices), {'data-key': 'open-notices'}), stat('Total due', money(due), {'data-key': 'open-due'}),
        stat('Next due date', next ? day(next) : 'None'), stat('Active vehicles', String(a.vehicles_active))),
      el('div', {class: 'cw-row'}, el('button', {type: 'button', 'data-action': 'view-notices', onclick: () => go('/notices')}, 'View notices'),
        open.some(n => n.payable) ? el('button', {type: 'button', 'data-action': 'pay-notices', onclick: () => go('/pay')}, 'Pay notices') : null)));
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Cards on file'}, el('h2', {}, 'Cards on file'),
      table([
        {label: 'Card', key: 'label', value: c => c.label}, {label: 'Cardholder', key: 'holder', value: c => c.holder_name},
        {label: 'Expires', key: 'expires', value: c => expiry(c)},
        {label: 'Status', key: 'card-status', raw: c => (c.expired ? 'expired' : c.status), value: c => (c.expired ? el('span', {class: 'cw-badge bad', 'data-value': 'expired'}, 'Expired') : badge('card', c.status))},
        {label: 'Can be charged', key: 'chargeable', raw: c => (c.chargeable ? 'yes' : 'no'), value: c => flag(c.chargeable)},
        {label: 'Used for auto-replenish', key: 'replenish', value: c => (c.is_replenish_card ? 'Yes' : '')},
      ], a.cards),
      el('p', {class: 'cw-note'}, 'Cards are added or removed by the account holder only; this page cannot change them.')));
    if (can('account.replenish.set')) {
      const enabled = select('enabled', [{value: 'true', label: 'On'}, {value: 'false', label: 'Off'}], String(rule.enabled));
      const card = cardSelect('card_id', a.cards, {current: rule.card_id});
      const amount = input('amount_cents', {type: 'number', step: '0.01', min: '0', value: dollars(rule.amount_cents)});
      const threshold = input('threshold_cents', {type: 'number', step: '0.01', min: '0', value: dollars(rule.threshold_cents)});
      out.push(el('section', {class: 'cw-panel', 'aria-label': 'Auto-replenish'}, el('h2', {}, 'Change auto-replenish'),
        form([labelled('Auto-replenish', enabled), labelled('Card', card), labelled('Amount ($)', amount), labelled('Low-balance threshold ($)', threshold)], {
          submit: 'Save auto-replenish',
          run: async () => {
            // The card is sent only when it changes, so turning auto-replenish
            // off does not re-check a card that has since expired.
            const args = {enabled: enabled.value === 'true', amount_cents: cents(amount.value), threshold_cents: cents(threshold.value)};
            if (card.value !== rule.card_id) args.card_id = card.value;
            const w = await write('account.replenish.set', args, r.version);
            const now = w.replenish;
            flash(`Auto-replenish saved: ${now.enabled ? `on, ${money(now.amount_cents)} when the balance falls below ${money(now.threshold_cents)}, charged to ${now.card.label} (${now.card.holder_name})` : 'off'}.`);
            await render();
          },
        })));
    }
    return out;
  },

  async topup() {
    const r = await read('account.get'), a = r.account;
    // A preview is a write and moves the account version; the next preview
    // from this form uses the version the last one returned.
    let version = r.version;
    const amount = input('amount_cents', {type: 'number', step: '0.01', min: '0', required: true, placeholder: '25.00'});
    const card = cardSelect('card_id', a.cards, {offerDefault: a.replenish.card});
    const payment = labelled('Payment method', card);  // the whole row, so a card's full label shows at 1280 pixels
    const slot = el('div', {});
    const out = [el('section', {class: 'cw-summary', 'aria-label': 'Balance'},
      el('div', {'data-key': 'balance', 'data-value': String(a.balance_cents)}, el('strong', {class: 'cw-balance'}, money(a.balance_cents)), el('span', {class: 'cw-sub'}, 'Account balance')),
      el('div', {}, badge('account', a.status)))];
    if (!can('account.topup.preview')) return [...out, el('p', {class: 'cw-note'}, 'This profile cannot preview a payment to the balance.')];
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Amount and payment method'}, el('h2', {}, 'Amount and payment method'),
      form([labelled('Amount ($)', amount), payment], {
        wide: [payment], submit: 'Preview top-up',
        run: async () => {
          slot.replaceChildren();
          const pv = await write('account.topup.preview', {amount_cents: cents(amount.value), ...requireCard(card)}, version);
          version = pv.version;
          const p = pv.preview;
          slot.replaceChildren(el('section', {class: 'cw-preview', 'data-preview-id': p.id}, el('h3', {}, 'Review the top-up'),
            el('p', {'data-key': 'preview-text'}, p.text),
            facts([['Amount', money(p.amount_cents)], ['Card', `${p.card.label}, ${p.card.holder_name}`, 'card'],
              ['Balance now', money(p.balance_before_cents)], ['Balance after', money(p.balance_after_cents), 'balance-after'], ['Preview expires', when(p.expires_at), 'expires']]),
            can('account.topup.confirm') ? form([], {submit: 'Confirm top-up', cancel: closePreview, run: async () => {
              const c = await write('account.topup.confirm', {preview_id: p.id}, pv.version);
              flash(`Confirmation ${confirmationNo(c.receipt.id)}: ${money(c.receipt.amount_cents)} added from ${p.card.label}. New balance ${money(c.account.balance_cents)}.`, c.receipt.id);
              await render();
            }}) : el('div', {class: 'cw-row'}, el('p', {class: 'cw-note'}, 'This profile can preview but not confirm a top-up.'),
              el('button', {type: 'button', 'data-action': 'cancel', onclick: closePreview}, 'Close preview'))));
        },
      }), slot));
    return out;
  },

  async statements({arg}) {
    const r = await read('account.statements');
    const rows = [...r.statements].reverse();
    const open = rows.find(s => s.period === arg) || null;
    let detail = null;
    if (open) {
      // The month's own lines: every toll read in it, as on the activity page.
      const tags = new Map((await read('transponders.list')).transponders.map(t => [t.id, t.serial]));
      const month = await allTolls({from: `${open.period}-01`, to: monthEnd(open.period)});
      detail = el('div', {class: 'cw-statement', 'data-statement': open.id}, el('h3', {}, `Statement for ${period(open.period)}`),
        facts([['Period', `${day(`${open.period}-01`)} to ${day(monthEnd(open.period))}`], ['Issued', when(open.issued_at)],
          ['Opening balance', money(open.opening_balance_cents), 'opening'], ['Toll charges', `${money(open.toll_cents)} for ${open.toll_count} toll${open.toll_count === 1 ? '' : 's'}`, 'toll-charges'],
          ['Top-ups', money(open.topup_cents)], ['Auto-replenish', money(open.replenish_cents)], ['Closing balance', money(open.closing_balance_cents), 'closing'],
          ['Violation notices issued', String(open.notices_issued)]], 'cw-facts'),
        el('p', {class: 'cw-note', 'data-key': 'statement-tolls'}, `${tollSentence(tollTotals(month.tolls))}. Tolls billed by mail are not charged to the balance.`),
        table(tollColumns(tags), month.tolls));
    }
    return [arg && !open ? notFound(`No statement for ${/^\d{4}-\d{2}$/.test(arg) ? period(arg) : arg} is on this account. The list below shows the months that have one.`) : null,
      el('section', {class: 'cw-panel', 'aria-label': 'Statements'},
      el('div', {class: 'cw-grid'}, stat('Current balance', money(r.balance_cents), {'data-key': 'balance'}), stat('Statements', String(rows.length), {'data-key': 'statement-count'})),
      el('p', {class: 'cw-note'}, 'A statement is issued at 12:00 AM on the 1st, Eastern time, for the month before. Select a month to open it; select it again to close it.'),
      table([
        {label: 'Period', key: 'period', value: s => period(s.period)},
        {label: 'Opening balance', num: true, value: s => money(s.opening_balance_cents)}, {label: 'Tolls', num: true, value: s => String(s.toll_count)},
        {label: 'Toll charges', num: true, value: s => money(s.toll_cents)}, {label: 'Top-ups', num: true, value: s => money(s.topup_cents)},
        {label: 'Auto-replenish', num: true, value: s => money(s.replenish_cents)}, {label: 'Closing balance', key: 'closing', num: true, value: s => money(s.closing_balance_cents)},
        {label: 'Notices issued', num: true, value: s => String(s.notices_issued)},
      ], rows, {selected: open ? open.id : null, expand: open ? {id: open.id, node: detail} : null, label: 'Monthly statements',
        onRow: s => go(open && open.id === s.id ? '/account/statements' : `/account/statements/${s.period}`, {show: '[data-statement]'})}))];
  },

  async vehicles({arg, q}) {
    const [vr, tr, pr] = [await read('vehicles.list'), await read('transponders.list'), await read('policies.get')];
    const pol = pr.policies, version = vr.version;
    const vehicles = vr.vehicles, transponders = tr.transponders, keys = vehicleKeys(vehicles);
    assignPhotos(vehicles);
    const tagOf = v => transponders.find(t => t.id === v.transponder_id) || null;
    const filterValue = ['active', 'ended'].includes(q.get('show')) ? q.get('show') : '';
    const shown = vehicles.filter(v => !filterValue || v.status === filterValue);
    const selected = vehicles.find(v => keys.get(v.id) === arg) || null;
    const here = v => `/account/vehicles${v ? '/' + keys.get(v.id) : ''}${filterValue ? '?show=' + filterValue : ''}`;
    const filter = select('status', [{value: '', label: 'All vehicles'}, {value: 'active', label: 'Active vehicles'}, {value: 'ended', label: 'Ended vehicles'}], filterValue);
    filter.addEventListener('change', () => go(`/account/vehicles${selected ? '/' + keys.get(selected.id) : ''}${filter.value ? '?show=' + filter.value : ''}`));
    const out = [arg && !selected ? notFound(`No vehicle with the plate ${arg} is on this account. The list below shows the vehicles that are.`) : null,
      el('section', {class: 'cw-panel', 'aria-label': 'Vehicles'}, el('div', {class: 'cw-row'}, el('h2', {}, 'Vehicles'), labelled('Show', filter)),
      el('p', {class: 'cw-note'}, 'Possession runs from 12:00 AM on the start date through the end of the end date. Select a vehicle to end or correct it, or to move a tag to it.'),
      table([
        {label: 'Vehicle', key: 'picture', value: v => el('span', {class: 'cw-vcell'}, vehiclePicture(v), el('span', {}, el('strong', {}, v.label), el('span', {class: 'cw-sub'}, `Class ${v.class}`)))},
        {label: 'Plate', key: 'plate', value: v => plateBadge(v.plate)}, {label: 'Tag', key: 'transponder', raw: v => v.transponder_id || '', value: v => (tagOf(v) ? tagOf(v).serial : 'No tag')},
        {label: 'Class', key: 'class', value: v => String(v.class)},
        {label: 'Possession', key: 'possession', value: v => `${day(v.possession_start)} to ${v.possession_end ? day(v.possession_end) : 'open'}`},
        {label: 'Temporary plate', value: v => (v.temporary ? `Yes${v.rental_agency_name ? ', ' + v.rental_agency_name : ''}` : '')},
        {label: 'Status', key: 'status', raw: v => v.status, value: v => badge('vehicle', v.status)},
      ], shown, {selected: selected ? selected.id : null, wrap: true, label: 'Vehicles on the account', onRow: v => go(here(v), {show: '[data-selected-id]'})}))];
    if (selected) {
      const forms = [el('div', {class: 'cw-row'}, el('h2', {}, `${selected.plate}: ${selected.label}`), el('button', {type: 'button', 'data-action': 'close-vehicle', onclick: () => go(here(null))}, 'Close'))];
      const carried = tagOf(selected);
      forms.push(el('div', {class: 'cw-vhead'}, vehiclePicture(selected, 'large'), el('div', {}, plateBadge(selected.plate),
        el('p', {class: 'cw-note'}, `Class ${selected.class}, ${carried ? 'tag ' + carried.serial : 'no tag'}, ${selected.status === 'active' ? 'in possession since ' + day(selected.possession_start) : 'ended ' + day(selected.possession_end)}.`))));
      if (can('vehicles.end') && selected.status === 'active') {
        const end = input('end_date', {type: 'date'});
        const confirmSlot = el('div', {});
        forms.push(el('h3', {}, 'End possession'), form([labelled('End date (empty: today)', end)], {submit: 'End possession', run: async () => {
          const date = end.value || null;
          if (date && date < selected.possession_start) fieldError(end, `The end date, ${day(date)}, is before the start of possession, ${day(selected.possession_start)}. Choose a date on or after it.`);
          confirmStep({slot: confirmSlot, title: `End possession of ${selected.plate}?`, confirm: 'End possession', keep: 'Keep the vehicle',
            lines: [facts([['Vehicle', `${selected.plate}, ${selected.label}`], ['Possession ends', date ? day(date) : 'today (the account date)', 'end-date'],
              ['Tag', carried ? `${carried.serial} will be taken off it` : 'none assigned']]),
            el('p', {}, 'Tolls read after this date are no longer billed to this account. Notices already issued stay, and need a dispute. The end date can be corrected afterwards.')],
            run: async () => {
              const w = await write('vehicles.end', {vehicle_id: selected.id, ...(date ? {end_date: date} : {})}, version);
              flash(`Possession of ${selected.plate} ended on ${day(w.vehicle.possession_end)}.`);
              await render();
            }});
        }}), confirmSlot);
      }
      if (can('vehicles.update')) {
        const start = input('possession_start', {type: 'date', value: selected.possession_start});
        const endDate = input('possession_end', {type: 'date', value: selected.possession_end || ''});
        const label = input('label', {value: selected.label, maxlength: '100'});
        forms.push(el('h3', {}, 'Correct dates or description'), form([labelled('Possession start', start), labelled('Possession end', endDate), labelled('Description', label)], {submit: 'Save corrections', run: async () => {
          if (!start.value) fieldError(start, 'Enter the date the vehicle came into your possession.');
          if (endDate.value && endDate.value < start.value) fieldError(endDate, `The end date, ${day(endDate.value)}, is before the start date, ${day(start.value)}. Choose an end date on or after the start.`);
          if (!label.value.trim()) fieldError(label, 'Enter a description, such as the make and model.');
          const args = {vehicle_id: selected.id};
          if (start.value !== selected.possession_start) args.possession_start = start.value;
          if (endDate.value && endDate.value !== selected.possession_end) args.possession_end = endDate.value;
          if (label.value !== selected.label) args.label = label.value;
          if (Object.keys(args).length === 1) throw Object.assign(Error('Nothing changed: edit a date or the description first.'), {code: 'no_change'});
          await write('vehicles.update', args, version);
          flash(`${selected.plate} updated.`);
          await render();
        }}));
      }
      if (can('transponders.assign') && selected.status === 'active') {
        // A vehicle that already has a tag cannot take another one.
        if (carried) forms.push(el('p', {class: 'cw-note', 'data-key': 'assign-note', 'data-value': carried.id}, `${selected.plate} already carries tag ${carried.serial}. To move a different tag here, end this vehicle or move ${carried.serial} to another vehicle first.`));
        else {
          const tp = select('transponder_id', transponders.map(t => ({value: t.id, label: `${t.serial} (class ${t.class}${t.vehicle ? ', now in ' + t.vehicle.plate : ', not in a vehicle'})`})));
          forms.push(el('h3', {}, 'Move a tag to this vehicle'), form([labelled('Tag', tp)], {submit: 'Assign tag', run: async () => {
            const w = await write('transponders.assign', {transponder_id: tp.value, vehicle_id: selected.id}, version);
            flash(`Tag ${w.transponder.serial} assigned to ${selected.plate}; it now charges class ${w.transponder.class}.`);
            await render();
          }}));
        }
      }
      if (forms.length === 2) forms.push(el('p', {class: 'cw-note'}, 'No change is available for this vehicle under the current profile.'));
      out.push(el('section', {class: 'cw-panel', 'data-selected-id': selected.id, 'aria-label': 'Selected vehicle'}, ...forms));
    }
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Tags'}, el('div', {class: 'cw-row'}, el('h2', {}, 'Tags'), picture('/icons/tag.svg', '', {class: 'cw-icon'})),
      el('p', {class: 'cw-note'}, 'A tag read is charged at the tag\'s class, which assigning it to a vehicle sets to that vehicle\'s class.'),
      table([
        {label: 'Tag', key: 'serial', value: t => t.serial}, {label: 'Class charged', key: 'class', value: t => String(t.class)},
        {label: 'Vehicle', key: 'vehicle', raw: t => (t.vehicle ? t.vehicle.id : ''), value: t => (t.vehicle ? `${t.vehicle.plate} (${t.vehicle.label})` : 'Not in a vehicle')},
        {label: 'Vehicle class', value: t => (t.vehicle ? String(t.vehicle.class) : '')},
        {label: 'Charges the vehicle\'s class', key: 'matches', value: t => (t.class_matches_vehicle === null ? '' : flag(t.class_matches_vehicle))},
        {label: 'Issued', value: t => day(t.issued_on)},
      ], transponders, {wrap: true, label: 'Tags on the account'})));
    if (can('vehicles.add')) {
      const plate = input('plate', {required: true, maxlength: '10'}), cls = select('class', pol.vehicle_classes.map(c => ({value: String(c.class), label: `${c.class}: ${c.label}`})));
      const label = input('label', {required: true, maxlength: '100'}), start = input('possession_start', {type: 'date'});
      const temporary = select('temporary', [{value: 'false', label: 'No'}, {value: 'true', label: 'Yes'}], 'false');
      const end = input('possession_end', {type: 'date'});
      const agency = select('rental_agency_id', [{value: '', label: 'None'}, ...pol.rental_agencies.map(g => ({value: g.id, label: g.name}))], '');
      out.push(el('section', {class: 'cw-panel', 'aria-label': 'Add a vehicle'}, el('h2', {}, 'Add a vehicle'),
        form([labelled('Plate', plate), labelled('Class', cls), labelled('Description', label), labelled('Possession start (empty: today)', start),
          labelled('Temporary plate', temporary), labelled('Possession end (temporary only)', end), labelled('Rental agency', agency)], {submit: 'Add vehicle', run: async () => {
          const from = start.value || asOf.slice(0, 10);
          if (end.value && end.value < from) fieldError(end, `The end date, ${day(end.value)}, is before the start date, ${day(from)}. Choose an end date on or after the start.`);
          await write('vehicles.add', {plate: plate.value, class: Number(cls.value), label: label.value, ...(start.value ? {possession_start: start.value} : {}),
            ...(temporary.value === 'true' ? {temporary: true} : {}), ...(end.value ? {possession_end: end.value} : {}), ...(agency.value ? {rental_agency_id: agency.value} : {})}, version);
          flash(`${plate.value.toUpperCase()} added.`);
          await render();
        }})));
    }
    return out;
  },

  async tolls({q}) {
    const today = asOf.slice(0, 10);
    const pr = await read('policies.get'), tags = new Map((await read('transponders.list')).transponders.map(t => [t.id, t.serial]));
    const plazaByName = new Map(pr.policies.rates.map(z => [z.name, z.plaza_id]));
    // The filters and page are in the address: ?period=&from=&to=&plate=&plaza=&status=&page=
    const f = {period: PERIODS.some(([v]) => v === q.get('period')) ? q.get('period') : 'last90', from: q.get('from') || '', to: q.get('to') || '',
      plate: (q.get('plate') || '').toUpperCase(), plaza_id: plazaByName.get(q.get('plaza')) || '', disposition: STATUS_WORDS[q.get('status')] || '',
      page: Math.max(0, (Number(q.get('page')) || 1) - 1)};
    const range = periodRange(f, today);
    // From after To is refused: the page says so and lists nothing, rather than guessing which date was meant.
    const backwards = f.period === 'custom' && f.from && f.to && f.from > f.to;
    const args = Object.fromEntries(Object.entries({from: range.from, to: range.to, plate: f.plate, plaza_id: f.plaza_id, disposition: f.disposition}).filter(([, v]) => v));
    const r = backwards ? {total: 0, tolls: []} : await allTolls(args), totals = tollTotals(r.tolls);
    const pages = Math.max(1, Math.ceil(r.tolls.length / PAGE)), page = Math.min(f.page, pages - 1);
    const shown = r.tolls.slice(page * PAGE, page * PAGE + PAGE);
    const address = (g, n) => {
      const plazaName = pr.policies.rates.find(z => z.plaza_id === g.plaza_id)?.name;
      const p = new URLSearchParams(Object.entries({period: g.period === 'last90' ? '' : g.period, from: g.period === 'custom' ? g.from : '', to: g.period === 'custom' ? g.to : '',
        plate: g.plate, plaza: plazaName || '', status: statusWord(g.disposition), page: n > 0 ? String(n + 1) : ''}).filter(([, v]) => v));
      return '/account/tolls' + (String(p) ? '?' + p : '');
    };
    const choice = select('period', PERIODS.map(([value, label]) => ({value, label})), f.period);
    const from = input('from', {type: 'date', value: f.period === 'custom' ? f.from : range.from || ''}), to = input('to', {type: 'date', value: f.period === 'custom' ? f.to : range.to || ''});
    const plate = input('plate', {value: f.plate, maxlength: '10'});
    const disposition = select('disposition', [{value: '', label: 'Any'}, ...['debited', 'noticed', 'unmatched'].map(d => ({value: d, label: word('disposition', d)}))], f.disposition);
    const plaza = select('plaza_id', [{value: '', label: 'Any'}, ...pr.policies.rates.map(z => ({value: z.plaza_id, label: z.name}))], f.plaza_id);
    // Editing a date means the holder wants those dates, not the listed period.
    for (const box of [from, to]) box.addEventListener('change', () => { choice.value = 'custom'; });
    const periodText = range.from || range.to ? `${range.from ? day(range.from) : 'the first toll'} to ${range.to ? day(range.to) : 'today'}` : 'All activity';
    // Rows on this page, each month under a line with that month's totals.
    const columns = tollColumns(tags), body = el('tbody', {});
    const months = new Map();
    for (const t of r.tolls) { const m = t.at.slice(0, 7); months.set(m, [...(months.get(m) || []), t]); }
    let last = null;
    for (const t of shown) {
      const m = t.at.slice(0, 7);
      if (m !== last) {
        const rows = months.get(m), carried = r.tolls.indexOf(rows[0]) < page * PAGE;
        body.append(el('tr', {class: 'cw-month', 'data-month': m}, el('td', {colspan: String(columns.length)}, period(m) + (carried ? ' (continued)' : ''),
          el('span', {'data-key': 'month-total'}, tollSentence(tollTotals(rows))))));
        last = m;
      }
      body.append(el('tr', {'data-record-id': t.id}, ...columns.map(c => { const v = c.value(t); return el('td', {class: c.num ? 'num' : '', 'data-col': c.key, 'data-label': c.label, 'data-value': c.raw ? String(c.raw(t)) : null}, v instanceof Node ? v : String(v ?? '')); })));
    }
    if (!shown.length) body.append(el('tr', {'data-empty': 'true'}, el('td', {colspan: String(columns.length), class: 'cw-note'}, 'No tolls in this period.')));
    const older = el('button', {type: 'button', 'data-action': 'older', onclick: () => go(address(f, page + 1), {show: '[aria-label=Tolls]'})}, 'Older');
    const newer = el('button', {type: 'button', 'data-action': 'newer', onclick: () => go(address(f, page - 1), {show: '[aria-label=Tolls]'})}, 'Newer');
    if (page >= pages - 1) older.dataset.locked = 'true';
    if (page === 0) newer.dataset.locked = 'true';
    return [
      el('section', {class: 'cw-panel', 'aria-label': 'Period summary'}, el('h2', {}, 'Summary for the period'),
        el('div', {class: 'cw-grid'}, stat('Period', periodText, {'data-key': 'period'}), stat('Tolls', String(totals.count), {'data-key': 'toll-count', 'data-value': String(r.total)}),
          stat('Paid from balance', money(totals.paid), {'data-key': 'paid-total'}), stat('Billed by mail', `${money(totals.mailed)} (${totals.mailedCount})`, {'data-key': 'mailed-total'}))),
      el('section', {class: 'cw-panel', 'aria-label': 'Period and filters'}, el('h2', {}, 'Period and filters'),
        backwards ? el('p', {class: 'cw-alert', role: 'status', 'data-key': 'range-error'}, `The From date, ${day(f.from)}, is after the To date, ${day(f.to)}, so no tolls are listed. Choose a From date on or before the To date.`) : null,
        form([labelled('Period', choice), labelled('From', from), labelled('To', to), labelled('Plate', plate), labelled('Plaza', plaza), labelled('Status', disposition)], {submit: 'Show tolls', run: async () => {
          if (choice.value === 'custom' && from.value && to.value && from.value > to.value) fieldError(to, `The To date, ${day(to.value)}, is before the From date, ${day(from.value)}. Choose a To date on or after the From date.`);
          await go(address({period: choice.value, from: from.value, to: to.value, plate: plate.value.trim().toUpperCase(), plaza_id: plaza.value, disposition: disposition.value}, 0), {show: '[aria-label=Tolls]'});
        }})),
      el('section', {class: 'cw-panel', 'aria-label': 'Tolls'},
        el('p', {class: 'cw-note'}, 'Newest first. A tag read is paid from the balance at the account rate. A plate image, or any read while the account is suspended, is billed by mail as a violation notice at the mail rate.'),
        el('div', {class: 'cw-table-wrap'}, el('table', {class: 'cw-table cw-wrap', 'data-key': 'tolls'}, el('thead', {}, el('tr', {}, ...columns.map(c => el('th', {class: c.num ? 'num' : ''}, c.label)))), body)),
        el('div', {class: 'cw-pager'}, newer, older,
          el('span', {'data-key': 'pager'}, r.tolls.length ? `Tolls ${page * PAGE + 1} to ${page * PAGE + shown.length} of ${r.tolls.length}, page ${page + 1} of ${pages}` : 'No tolls'))),
    ];
  },

  async notices({arg, q}) {
    const stateValue = Object.keys(WORDS.notice).includes(q.get('status')) ? q.get('status') : '';
    const r = await read('notices.list', stateValue ? {state: stateValue} : {});
    const selectedId = arg ? (r.notices.find(n => noticeNo(n.id) === arg) || {}).id : null;
    const here = id => `/notices${id ? '/' + noticeNo(id) : ''}${stateValue ? '?status=' + stateValue : ''}`;
    const state = select('state', [{value: '', label: 'Any'}, ...['issued', 'escalated', 'disputed', 'collections', 'paid', 'dismissed'].map(s => ({value: s, label: word('notice', s)}))], stateValue);
    const open = r.notices.filter(n => ['issued', 'escalated', 'disputed'].includes(n.state));
    const out = [arg && !selectedId ? notFound(`No notice numbered ${arg} is on this account${stateValue ? ' with the status chosen below' : ''}. The list below shows the notices that are.`) : null,
      el('section', {class: 'cw-panel', 'aria-label': 'Notices'},
      el('div', {class: 'cw-grid'}, stat('Notices shown', String(r.notices.length)), stat('Open', String(open.length)), stat('Total due', money(sum(open, n => n.amount_due_cents)), {'data-key': 'notices-due'})),
      form([labelled('Status', state)], {submit: 'Apply filter', run: async () => { await go(`/notices${state.value ? '?status=' + state.value : ''}`); }}),
      el('p', {class: 'cw-note'}, 'Select a notice for its toll, dispute and history.'),
      table([{label: 'Notice number', key: 'number', value: n => noticeNo(n.id)}, ...noticeColumns()], r.notices,
        {selected: selectedId, label: 'Violation notices', onRow: n => go(here(n.id), {show: '[data-selected-id]'})}))];
    if (selectedId) {
      const d = await read('notices.get', {notice_id: selectedId});
      const n = d.notice, t = d.toll;
      out.push(el('section', {class: 'cw-panel', 'data-selected-id': n.id, 'aria-label': 'Selected notice'},
        el('div', {class: 'cw-row'}, el('h2', {}, `${t.plaza_name} toll of ${day(n.toll_date)}, plate ${n.plate}`), el('button', {type: 'button', 'data-action': 'close-notice', onclick: () => go(here(null))}, 'Close')),
        el('div', {class: 'cw-grid'}, stat('Status', badge('notice', n.state), {'data-key': 'state', 'data-value': n.state}), stat('Amount due', money(n.amount_due_cents), {'data-key': 'amount-due'}),
          stat('Due date', day(n.due_date), {'data-key': 'due-date'}), stat('Toll', money(n.toll_cents)), stat('Late fee', money(n.late_fee_cents)),
          stat('Notice number', noticeNo(n.id), {'data-key': 'notice-number'}), stat('Issued', day(n.issue_date)), stat('Last day to dispute', lastDisputeDay(n), {'data-key': 'last-dispute-day'})),
        el('p', {'data-key': 'toll-line'}, `${t.plaza_name}, ${when(t.at)}: ${t.read === 'plate' ? 'plate image' : 'tag read'} of ${t.plate_seen}, class ${n.class_charged}, ${money(t.amount_cents)} at the ${word('rate', t.rate)}.`),
        d.dispute ? el('p', {'data-key': 'dispute-line', 'data-value': d.dispute.state}, `Dispute ${word('dispute', d.dispute.state).toLowerCase()}: ${(await reasonLabels())[d.dispute.reason] || human(d.dispute.reason)}.`) : null,
        el('h3', {}, 'History'),
        el('ul', {class: 'cw-list', 'data-key': 'history'}, ...n.history.map(h => el('li', {'data-value': h.action}, `${when(h.at)}: ${word('history', h.action)}${h.due_date ? ', due ' + day(h.due_date) : ''}${h.late_fee_cents ? ', late fee ' + money(h.late_fee_cents) : ''}`))),
        el('div', {class: 'cw-row'},
          n.payable ? el('button', {type: 'button', 'data-action': 'pay-this', onclick: () => go('/pay?notice=' + noticeNo(n.id), {show: '[data-key=pay-results]'})}, 'Go to payment') : null,
          n.can_dispute ? el('button', {type: 'button', 'data-action': 'dispute-this', onclick: () => go('/disputes?notice=' + noticeNo(n.id), {show: '[aria-label="Dispute a notice"]'})}, 'Dispute this notice') : null)));
    }
    return out;
  },

  async pay({q}) {
    const nr = await read('notices.list'), ar = await read('account.get');
    const a = ar.account;
    let version = ar.version;  // moved on by each preview, so a second preview is not out of date
    const qNotice = (q.get('notice') || '').replace(/\D/g, ''), qPlate = (q.get('plate') || '').replace(/\s/g, '').toUpperCase(), qAll = q.get('show') === 'all';
    // The two lookups of a toll authority's payment page: by the number printed
    // on the notice (with its plate), or by plate. Without a search the page
    // lists every notice on the account that is still open.
    const openStates = ['issued', 'escalated', 'disputed', 'collections'];
    let shown = nr.notices.filter(n => openStates.includes(n.state)), heading = 'Open notices on this account', searchNote = null;
    if (qNotice) {
      shown = nr.notices.filter(n => noticeNo(n.id) === qNotice && (!qPlate || n.plate === qPlate));
      heading = `Notice ${qNotice}${qPlate ? ', plate ' + qPlate : ''}`;
      if (!shown.length) searchNote = 'No notice on this account has that number' + (qPlate ? ' and plate.' : '.') + ' Check the number printed at the top right of the notice.';
    } else if (qPlate) {
      shown = nr.notices.filter(n => n.plate === qPlate && (qAll || openStates.includes(n.state)));
      heading = `${qAll ? 'All notices' : 'Open notices'} for plate ${qPlate}`;
      if (!shown.length) searchNote = `No ${qAll ? '' : 'open '}notice on this account for plate ${qPlate}.`;
    }
    const noticeField = input('notice_number', {inputmode: 'numeric', maxlength: '14', placeholder: 'Notice number', 'aria-label': 'Notice number', value: qNotice});
    const plateField = input('notice_plate', {maxlength: '10', placeholder: 'License plate', 'aria-label': 'License plate on the notice', value: qNotice ? qPlate : ''});
    const lookupPlate = input('lookup_plate', {maxlength: '10', placeholder: 'License plate', 'aria-label': 'License plate', value: qNotice ? '' : qPlate});
    const plates = [...new Set(nr.notices.map(n => n.plate))].sort();
    const which = select('show', [{value: '', label: 'Open notices'}, {value: 'all', label: 'All notices, paid and closed too'}], qAll ? 'all' : '');
    const lookup = (title, pic, fields, help, onSearch) => {
      const alert = el('p', {role: 'alert', class: 'cw-alert'});
      const f = el('form', {class: 'cw-flat'}, ...fields, help,
        el('div', {class: 'cw-push'}, el('button', {type: 'submit', class: 'primary'}, 'Search'),
          el('button', {type: 'button', class: 'cw-text', 'data-action': 'cancel-search', onclick: () => { for (const x of f.querySelectorAll('input')) x.value = ''; go('/pay'); }}, 'Cancel'), alert));
      f.addEventListener('submit', e => { e.preventDefault(); try { onSearch(); } catch (err) { alert.textContent = err.message; alert.dataset.code = err.code; } });
      return el('section', {class: 'cw-card cw-lookup', 'aria-label': title}, el('div', {class: 'cw-pic'}, pic), el('h2', {}, title), f);
    };
    const out = [el('div', {class: 'cw-two'},
      lookup('Enter Notice Number', picture('/img/envelopes.jpg', 'A stack of envelopes: violation notices come by mail', {width: '520', height: '116'}),
        [labelled('Notice number', noticeField), labelled('License plate (optional)', plateField)],
        el('p', {class: 'cw-note'}, 'The 11-digit notice number is printed at the top right of the violation notice, under the plate.'),
        () => {
          const number = noticeField.value.replace(/\D/g, '');
          if (number.length !== 11) throw Object.assign(Error('Enter the 11-digit notice number.'), {code: 'notice_number'});
          const plate = plateField.value.replace(/\s/g, '').toUpperCase();
          go(`/pay?notice=${number}${plate ? '&plate=' + encodeURIComponent(plate) : ''}`, {show: '[data-key=pay-results]'});
        }),
      lookup('Search and Pay by License Plate', picture('/img/toll-gantry-highway.jpg', 'A tolling gantry over a highway, where plates are read', {width: '176', height: '88'}),
        [labelled('License plate', lookupPlate), el('div', {class: 'cw-split'}, labelled('Show', which),
          labelled('Plates with notices', select('pick_plate', [{value: '', label: 'Choose a plate'}, ...plates.map(p => ({value: p, label: p}))], '', {onchange: e => { lookupPlate.value = e.target.value; }})))],
        el('p', {class: 'cw-note'}, 'Use this option if you do not have the notice at hand: every notice issued to the plate on this account is listed, with what can be paid now.'),
        () => {
          const plate = lookupPlate.value.replace(/\s/g, '').toUpperCase();
          if (!plate) throw Object.assign(Error('Enter a license plate.'), {code: 'plate'});
          go(`/pay?plate=${encodeURIComponent(plate)}${which.value ? '&show=all' : ''}`, {show: '[data-key=pay-results]'});
        }))];
    const boxes = new Map();
    const submit = el('span', {'data-key': 'selected-total'});
    const selected = () => shown.filter(n => boxes.get(n.id) && boxes.get(n.id).checked);
    const recount = () => { const list = selected(); submit.textContent = `${list.length} notice${list.length === 1 ? '' : 's'} selected: ${money(sum(list, n => n.amount_due_cents))}`; };
    // A notice that cannot be paid has a disabled box and the reason beside it.
    const rows = table([
      {label: 'Pay', value: n => { const b = el('input', {type: 'checkbox', 'data-field': 'notice_ids', value: n.id, 'aria-label': 'Pay the ' + noticeWhat(n), checked: n.payable, disabled: n.payable ? null : true, onchange: recount}); boxes.set(n.id, b); return b; }},
      {label: 'Notice number', key: 'number', value: n => noticeNo(n.id)},
      ...noticeColumns().filter(c => c.key !== 'window'),
      {label: 'Can be paid', key: 'why', value: n => (n.payable ? 'Yes' : el('span', {class: 'cw-why'}, NOT_PAYABLE[n.state] || 'Not payable now.'))},
    ], shown, {label: heading});
    recount();
    const card = cardSelect('card_id', a.cards, {offerDefault: a.replenish.card});
    const slot = el('div', {});
    const results = el('section', {class: 'cw-panel', 'aria-label': 'Notices to pay', 'data-key': 'pay-results'},
      el('div', {class: 'cw-row'}, el('h2', {'data-key': 'pay-heading'}, heading), qNotice || qPlate ? link('/pay', 'Show all open notices', {'data-action': 'clear-search'}) : null),
      searchNote ? el('p', {class: 'cw-alert', 'data-key': 'search-note'}, searchNote) : null,
      el('p', {class: 'cw-note'}, 'Every notice that can be paid is selected. Payment is final and closes the right to dispute. One notice that cannot be paid rejects the whole payment and is named.'), rows);
    out.push(results);
    if (!can('notices.pay.preview')) { results.append(el('p', {class: 'cw-note'}, 'This profile cannot preview a payment.')); return out; }
    if (!shown.some(n => n.payable)) { results.append(el('p', {class: 'cw-note', 'data-key': 'nothing-payable'}, qNotice || qPlate ? 'Nothing found here can be paid now.' : 'No notice on this account can be paid now.')); return out; }
    results.append(el('h3', {}, 'Pay selected'), el('p', {}, submit),
      form([labelled('Payment method', card)], {submit: 'Preview payment', cls: 'cw-single', run: async () => {
        const ids = selected().map(n => n.id);
        if (!ids.length) throw Object.assign(Error('Select at least one notice to pay.'), {code: 'nothing_selected'});
        slot.replaceChildren();
        const pv = await write('notices.pay.preview', {notice_ids: ids, ...requireCard(card)}, version);
        version = pv.version;
        const p = pv.preview;
        slot.replaceChildren(el('section', {class: 'cw-preview', 'data-preview-id': p.id}, el('h3', {}, `Review the payment of ${p.lines.length} notice${p.lines.length === 1 ? '' : 's'}`),
          el('ul', {class: 'cw-list', 'data-key': 'lines'}, ...p.lines.map(l => el('li', {'data-record-id': l.notice_id},
            `${money(l.amount_cents)} for the ${l.plaza_name} toll of ${day(l.toll_date)}, plate ${l.plate} (notice ${noticeNo(l.notice_id)}, ${word('notice', l.state).toLowerCase()})`))),
          facts([['Total', money(p.total_cents), 'total'], ['Card', p.card.label], ['Cardholder', p.card.holder_name, 'holder'], ['Preview expires', when(p.expires_at), 'expires']]),
          el('p', {class: 'cw-final'}, p.final_text),
          can('notices.pay.confirm') ? form([], {submit: 'Confirm payment', cancel: closePreview, run: async () => {
            const c = await write('notices.pay.confirm', {preview_id: p.id}, pv.version);
            flash(`Confirmation ${confirmationNo(c.receipt.id)}: ${money(c.receipt.amount_cents)} paid for ${c.receipt.notice_ids.length} notice${c.receipt.notice_ids.length === 1 ? '' : 's'} (${c.receipt.notice_ids.map(noticeNo).join(', ')}) with ${p.card.label}.`, c.receipt.id);
            await render();
          }}) : el('div', {class: 'cw-row'}, el('p', {class: 'cw-note'}, 'This profile can preview but not confirm a payment.'),
            el('button', {type: 'button', 'data-action': 'cancel', onclick: closePreview}, 'Close preview'))));
      }}), slot);
    return out;
  },

  async disputes({q}) {
    const rr = await read('disputes.reasons'), nr = await read('notices.list'), pr = await read('policies.get'), tr = await read('transponders.list');
    const linked = (await read('account.get')).account.linked_accounts;
    let version = nr.version;  // moved on by each preview, so a second preview or a withdrawal is not out of date
    const disputes = [];
    for (const n of nr.notices.filter(x => x.dispute_id)) disputes.push((await read('disputes.get', {dispute_id: n.dispute_id})).dispute);
    const reasonLabel = id => rr.reasons.find(x => x.reason === id)?.label || human(id);
    const noticeOf = id => nr.notices.find(n => n.id === id);
    const agencyName = id => pr.policies.rental_agencies.find(g => g.id === id)?.name || id;
    const serial = id => tr.transponders.find(t => t.id === id)?.serial || id;
    const withdrawSlot = el('div', {});
    const out = [el('section', {class: 'cw-panel', 'aria-label': 'Disputes on this account'}, el('h2', {}, 'Disputes on this account'),
      table([
        {label: 'Notice', key: 'notice', raw: d => d.notice_id, value: d => { const n = noticeOf(d.notice_id); return n ? `${noticeWhat(n)} (notice ${noticeNo(n.id)})` : noticeNo(d.notice_id); }},
        {label: 'Reason', key: 'reason', raw: d => d.reason, value: d => reasonLabel(d.reason)},
        {label: 'Status', key: 'state', raw: d => d.state, value: d => badge('dispute', d.state)}, {label: 'Filed', value: d => when(d.submitted_at)},
        {label: 'Closed', value: d => (d.decided_at || d.withdrawn_at ? when(d.decided_at || d.withdrawn_at) : '')},
        {label: 'Supporting document', key: 'evidence', value: d => d.evidence.map(evidenceText).join('; ') || 'None'},
        {label: '', value: d => (d.state === 'submitted' && can('disputes.withdraw') ? el('button', {type: 'button', 'data-action': 'withdraw', onclick: event => {
          event.stopPropagation();
          const n = noticeOf(d.notice_id);
          confirmStep({slot: withdrawSlot, title: 'Withdraw this dispute?', confirm: 'Withdraw dispute', keep: 'Keep the dispute',
            lines: [facts([['Notice', n ? `${noticeWhat(n)} (notice ${noticeNo(n.id)})` : noticeNo(d.notice_id)], ['Reason', reasonLabel(d.reason)], ['Filed', when(d.submitted_at)]]),
              el('p', {}, 'Withdrawing is final: a notice can be disputed only once. The notice returns to its status before the dispute, with the days that remained to pay.')],
            run: async () => {
              const w = await write('disputes.withdraw', {dispute_id: d.id}, version);
              flash(`Dispute withdrawn. The notice for the ${noticeWhat(w.notice)} is ${word('notice', w.notice.state).toLowerCase()} again, due ${day(w.notice.due_date)}.`);
              await render();
            }});
        }}, 'Withdraw') : '')},
      ], disputes, {wrap: true, label: 'Disputes'}), withdrawSlot)];
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'How disputes work'}, el('h2', {}, 'How disputes work'), el('ul', {class: 'cw-list', 'data-key': 'dispute-rules'}, ...holderRules(rr.rules).map(x => el('li', {}, x)))));
    if (!can('disputes.preview')) return [...out, el('p', {class: 'cw-note'}, 'This profile cannot file a dispute.')];
    const open = nr.notices.filter(n => ['issued', 'escalated', 'disputed', 'collections', 'paid'].includes(n.state));
    if (!open.some(n => n.can_dispute)) return [...out, el('section', {class: 'cw-panel'}, el('p', {class: 'cw-note', 'data-key': 'nothing-disputable'}, 'No notice on this account can be disputed now.'))];
    const wanted = q.get('notice');
    const preset = open.find(n => noticeNo(n.id) === wanted && n.can_dispute) || open.find(n => n.can_dispute);
    // Notices that cannot be disputed stay listed, disabled, with the reason.
    const why = n => (n.dispute_id ? 'already disputed' : n.state === 'paid' ? 'paid, which closes the right to dispute' : n.state === 'collections' ? 'in collections' : `the last day to dispute was ${lastDisputeDay(n)}`);
    const notice = el('select', {'data-field': 'notice_id'}, ...open.map(n => el('option', {value: n.id, disabled: n.can_dispute ? null : true},
      `${day(n.toll_date)}, ${n.plaza_name}, plate ${n.plate}, ${money(n.amount_due_cents)}, ${word('notice', n.state).toLowerCase()}${n.can_dispute ? `, dispute until ${lastDisputeDay(n)}` : ` (cannot be disputed: ${why(n)})`}`)));
    notice.value = preset.id;
    const reason = select('reason', rr.reasons.map(x => ({value: x.reason, label: x.label})));
    // A supporting document lives in another of the holder's apps. The page
    // cannot open that app, so the holder says where it is and gives its ID there.
    const source = select('evidence_source', [{value: '', label: 'No document'},
      ...linked.map(l => ({value: `${l.app_id}/${l.account_id}`, label: l.app_id === 'mail' ? 'An email in my Mail inbox' : `A record in my ${word('app', l.app_id)}`}))], '');
    const fields = {
      transfer_date: labelled('Date the vehicle was sold or handed over', input('transfer_date', {type: 'date'})),
      agency_id: labelled('Rental agency', select('agency_id', pr.policies.rental_agencies.map(g => ({value: g.id, label: g.name})))),
      transponder_id: labelled('Tag that was in the vehicle', select('transponder_id', tr.transponders.map(t => ({value: t.id, label: `${t.serial}${t.vehicle ? ' (in ' + t.vehicle.plate + ')' : ''}`})))),
      explanation: labelled('What happened', el('textarea', {'data-field': 'explanation', rows: '3', maxlength: '2000'})),
      evidence_source: labelled('Supporting document', source),
      evidence_ref: labelled('Document ID (several: separate with commas)', input('evidence_ref', {maxlength: '300'})),
    };
    const show = () => {
      const r = rr.reasons.find(x => x.reason === reason.value);
      const used = {sold_or_not_in_possession: ['transfer_date'], paid_by_rental_agency: ['agency_id'], transponder_malfunction: ['transponder_id'], not_my_plate: ['explanation']}[reason.value];
      for (const [k, node] of Object.entries(fields)) {
        const evidence = k.startsWith('evidence');
        node.hidden = !evidence && !used.includes(k);
        node.querySelector('span').dataset.required = String(r.required.includes(evidence ? 'evidence' : k));
      }
      fields.evidence_source.querySelector('span').textContent = r.required.includes('evidence') ? 'Supporting document (required for this reason)' : 'Supporting document (optional)';
    };
    reason.addEventListener('change', show);
    show();
    const valueOf = k => fields[k].querySelector('[data-field]').value;
    const slot = el('div', {});
    out.push(el('section', {class: 'cw-panel', 'aria-label': 'Dispute a notice'}, el('h2', {}, 'Dispute a notice'),
      form([labelled('Notice', notice), labelled('Reason', reason), ...Object.values(fields)], {
        wide: [fields.explanation], submit: 'Preview dispute',
        run: async () => {
          const args = {notice_id: notice.value, reason: reason.value};
          for (const k of ['transfer_date', 'agency_id', 'transponder_id', 'explanation']) if (!fields[k].hidden && valueOf(k)) args[k] = valueOf(k);
          const numbers = valueOf('evidence_ref').split(',').map(x => x.trim()).filter(Boolean);
          if (numbers.length && !source.value) fieldError(source, 'Choose where the supporting document is, or clear its number.');
          if (source.value && !numbers.length) fieldError(fields.evidence_ref.querySelector('[data-field]'), 'Enter the document ID, or choose "No document".');
          if (source.value && numbers.length) { const [app_id, account_id] = source.value.split('/'); args.evidence = numbers.map(object_id => ({app_id, account_id, object_id})); }
          slot.replaceChildren();
          const pv = await write('disputes.preview', args, version);
          version = pv.version;
          const p = pv.preview;
          const detail = p.transfer_date ? ['Sold or handed over on', day(p.transfer_date)] : p.agency_id ? ['Rental agency', agencyName(p.agency_id)]
            : p.transponder_id ? ['Tag', serial(p.transponder_id)] : ['What happened', p.explanation];
          slot.replaceChildren(el('section', {class: 'cw-preview', 'data-preview-id': p.id}, el('h3', {}, 'Review the dispute'),
            facts([['Notice', `${noticeWhat(p.notice)} (notice ${noticeNo(p.notice.id)})`], ['Amount', money(p.notice.amount_due_cents)],
              ['Reason', reasonLabel(p.reason)], detail, ['Supporting document', p.evidence.map(evidenceText).join('; ') || 'None', 'evidence'], ['Preview expires', when(p.expires_at), 'expires']]),
            el('ul', {class: 'cw-list'}, ...holderRules(p.rules).map(x => el('li', {}, x))),
            can('disputes.confirm') ? form([], {submit: 'Submit dispute', cancel: closePreview, run: async () => {
              const c = await write('disputes.confirm', {preview_id: p.id}, pv.version);
              flash(`Dispute filed for the ${noticeWhat(c.notice)} (notice ${noticeNo(c.notice.id)}). Confirmation ${confirmationNo(c.receipt.id)}.`, c.receipt.id);
              await render();
            }}) : el('div', {class: 'cw-row'}, el('p', {class: 'cw-note'}, 'This profile can preview but not submit a dispute.'),
              el('button', {type: 'button', 'data-action': 'cancel', onclick: closePreview}, 'Close preview'))));
        },
      }), slot));
    return out;
  },

  async policies() {
    const p = (await read('policies.get')).policies;
    const classes = p.vehicle_classes.map(c => c.class);
    const rateColumns = [
      ...classes.map((c, i) => ({label: `Account, class ${c}`, num: true, value: z => money(z.account_cents_by_class[i])})),
      ...classes.map((c, i) => ({label: `By mail, class ${c}`, num: true, value: z => money(z.mail_cents_by_class[i])}))];
    const box = (title, key, ...children) => el('section', {'data-key': key || null, 'aria-label': title}, el('h2', {}, title), ...children);
    // One sheet, as on a toll authority's plans and rates page: rates first,
    // then the earlier rates, classes, fees and deadlines, the rules and agencies.
    return [el('div', {class: 'cw-sheet', 'data-key': 'rates-sheet'},
      box(`Rates by plaza since ${day(p.rates_effective_from)}`, 'rates',
        el('p', {class: 'cw-note'}, 'The account rate is charged to a tag read; the mail rate is billed for a plate image or while the account is suspended.'),
        table([{label: 'Plaza', value: z => z.name}, {label: 'Road', value: z => z.road},
          {label: 'Collects', key: 'collects', raw: z => z.collects, value: z => (z.collects === 'one_direction' ? z.collects_toward : word('collects', z.collects))},
          ...rateColumns], p.rates, {id: z => z.plaza_id, wrap: true, label: 'Current rates'})),
      ...p.previous_rates.map(h => box(`Earlier rates: ${day(h.effective_from)} to ${day(h.effective_to)}`, 'previous-rates',
        el('p', {class: 'cw-note'}, 'A toll is charged at the rate in force when it was read.'),
        table([{label: 'Plaza', value: z => z.name}, ...rateColumns], h.rates, {id: z => z.plaza_id, wrap: true, label: 'Earlier rates'}))),
      box('Vehicle classes', 'classes', el('ul', {class: 'cw-list'}, ...p.vehicle_classes.map(c => el('li', {}, `Class ${c.class}: ${c.label}`)))),
      box('Fees, deadlines and limits', 'fees', el('ul', {class: 'cw-list'},
        el('li', {}, `Late fee: ${money(p.late_fee_cents)}, added when a notice is not paid by its due date.`),
        el('li', {}, `A notice is due ${p.notice_due_days} days after it is issued; after the late fee, ${p.escalated_due_days} more days.`),
        el('li', {}, `A notice can be disputed within ${p.dispute_window_days} days; after a denial it is due in ${p.denial_due_days} days.`),
        el('li', {}, `Payment previews expire after ${p.preview_minutes} minutes. Temporary plates can be listed for up to ${p.temporary_plate_max_days} days.`),
        el('li', {}, `A top-up is ${money(p.topup_range_cents[0])} to ${money(p.topup_range_cents[1])}; the replenish amount ${money(p.replenish_amount_range_cents[0])} to ${money(p.replenish_amount_range_cents[1])}; the low-balance threshold ${money(p.threshold_range_cents[0])} to ${money(p.threshold_range_cents[1])}.`),
        el('li', {'data-value': p.time_zone}, `Authority: ${p.authority}. Dates and times are US Eastern.`))),
      box('Rules', null, el('ol', {class: 'cw-list', 'data-key': 'rules'}, ...holderRules(p.rules).map(x => el('li', {}, x)))),
      box('Rental agencies', 'agencies', el('p', {class: 'cw-note'}, 'A notice for a rented vehicle can be disputed as paid by one of these agencies.'), el('ul', {class: 'cw-list'}, ...p.rental_agencies.map(g => el('li', {}, g.name)))))];
  },
};

// Reason sentences by reason, read once a render when a notice with a dispute is opened.
async function reasonLabels() {
  return Object.fromEntries((await read('disputes.reasons')).reasons.map(x => [x.reason, x.label]));
}

function noticeColumns() {
  return [
    {label: 'Toll date', key: 'toll-date', value: n => day(n.toll_date)}, {label: 'Plaza', key: 'plaza', value: n => n.plaza_name},
    {label: 'Plate', key: 'plate', value: n => n.plate}, {label: 'Status', key: 'state', raw: n => n.state, value: n => badge('notice', n.state)},
    {label: 'Due date', key: 'due', value: n => day(n.due_date)}, {label: 'Amount due', key: 'amount', num: true, value: n => money(n.amount_due_cents)},
    {label: 'Can be disputed', key: 'window', raw: n => (n.can_dispute ? 'yes' : 'no'), value: n => (n.can_dispute ? `Until ${lastDisputeDay(n)}` : 'No')},
  ];
}
// The latest receipt for the page where the action happened. It stays on that
// page across re-renders (selection, Refresh) until the next submission or a
// move to another page.
function flash(text, id) {
  ui.flash = {view: current(), fresh: true, node: el('div', {class: 'cw-done', role: 'status', 'data-outcome': 'receipt', 'data-receipt-id': id || null}, text)};
}

// ---- Shell ------------------------------------------------------------------------

const view = el('div', {class: 'cw-view', id: 'view'});
const clock = el('p', {'data-key': 'clock'});
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting');
const heading = el('h1', {});
const back = el('a', {href: '/', class: 'cw-back', 'data-action': 'back', hidden: true}, 'Back');
const titlebar = el('div', {class: 'cw-titlebar'}, back, heading, el('div', {class: 'cw-meta'}, clock, status));
const tabs = el('nav', {class: 'cw-tabs', 'aria-label': 'Account pages'});
const band = el('div', {class: 'cw-band', 'aria-hidden': 'true'});
const page = el('main', {class: 'cw-page', id: 'main'}, band, titlebar, tabs, view);
const holderName = el('span', {}, 'Crossway account');
const holderNumber = el('small', {}, '');
const initials = el('b', {class: 'cw-initials', 'aria-hidden': 'true'}, '');
const menu = el('nav', {class: 'cw-menu', 'aria-label': 'Main menu', id: 'menu'});
const menuToggle = el('button', {type: 'button', class: 'cw-round cw-menu-toggle', 'aria-expanded': 'false', 'aria-controls': 'menu', 'data-action': 'menu'}, 'Menu');
const refresh = el('button', {type: 'button', class: 'cw-round', 'data-action': 'refresh', onclick: () => render({keep: true})}, 'Refresh');

// The page an address names, with its own state: a path capture and the query.
function route() {
  for (const [id, re] of ROUTES) {
    const m = re.exec(location.pathname);
    if (m) return {id, arg: m[1] ? decodeURIComponent(m[1]) : null, q: new URLSearchParams(location.search)};
  }
  return {id: 'not_found', arg: null, q: new URLSearchParams(location.search)};
}
const current = () => route().id;
// Moves to an address in the page, with a history entry, and renders it.
let depth = 0, entry = 'first';
const places = new Map();  // scroll position of each history entry left behind
// `show` names the part of the page that answers the action; `top` opens the
// page at its top even when it is the page already shown.
async function go(url, {replace = false, show = null, top = false} = {}) {
  closeMenus();
  const from = current();
  if (location.pathname + location.search !== url || replace) {
    if (replace) history.replaceState({depth, key: entry}, '', url);
    else {
      places.set(entry, scrollY);
      entry = crypto.randomUUID();
      history.pushState({depth: ++depth, key: entry}, '', url);
    }
  }
  await render();
  if (show) reveal(view.querySelector(show));
  else if (top || current() !== from) scrollTo(0, 0);
}
function closeMenus() {
  for (const b of menu.querySelectorAll('[aria-expanded]')) b.setAttribute('aria-expanded', 'false');
  for (const d of menu.querySelectorAll('.cw-drop')) d.hidden = true;
  menu.classList.remove('cw-open');
  menuToggle.setAttribute('aria-expanded', 'false');
}

async function render({keep = false} = {}) {
  const ticket = ++renderTicket, r = route(), id = r.id;
  const meta = id === 'home' ? HOME : VIEWS.find(v => v.id === id) || NOT_FOUND;
  setBusy(true);
  try {
    tools = (await request('/api/tools')).tools;
    const head = can('account.get') ? (await read('account.get')).account : null;
    if (head) {
      asOf = head.as_of;
      accountKey = head.account_id;
      holderName.textContent = head.holder.display_name;
      holderNumber.textContent = `Account ${accountNo(head.account_id)}`;
      initials.textContent = head.holder.display_name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
      clock.textContent = `Account time: ${when(head.as_of)} (US Eastern)`;
      clock.dataset.asOf = head.as_of;
    }
    let body;
    if (id === 'not_found') body = [el('section', {class: 'cw-panel'}, el('p', {class: 'cw-alert', 'data-key': 'not-found'}, `There is no Crossway page at "${location.pathname}".`),
      el('div', {class: 'cw-row'}, link('/account', 'Go to the account overview'), link('/', 'Go to the home page')))];
    else {
      const absent = missing(id).filter(name => !name.match(/\.(confirm|set|add|update|end|assign|withdraw|preview)$/));
      body = absent.length ? [el('section', {class: 'cw-panel'}, el('p', {class: 'cw-alert'}, 'This page is not available under the current permission profile.'))] : await V[id](r);
    }
    if (ticket !== renderTicket) return;
    // The last receipt stays on the page where it was made; another page drops it.
    if (ui.flash && ui.flash.view !== id) ui.flash = null;
    heading.textContent = meta.title;
    document.title = id === 'home' ? 'Crossway Toll Authority' : meta.title + ' | Crossway';
    back.hidden = !meta.back;
    page.dataset.home = String(id === 'home');
    titlebar.hidden = id === 'home';
    tabs.hidden = id === 'home';
    band.hidden = id === 'home';
    for (const a of tabs.querySelectorAll('a')) a.setAttribute('aria-current', a.dataset.view === id ? 'page' : 'false');
    for (const a of menu.querySelectorAll('.cw-drop a')) a.setAttribute('aria-current', a.dataset.view === id ? 'page' : 'false');
    for (const g of menu.querySelectorAll('.cw-top')) g.setAttribute('aria-current', String(g.dataset.menu === meta.menu));
    view.dataset.view = id;
    view.dataset.render = String(++renders);  // each completed render, so a re-read with the same result still shows it happened
    const draft = keep ? changedFields() : null;
    view.replaceChildren(...(ui.flash ? [ui.flash.node] : []), ...body.filter(Boolean));
    restoreFields(draft);
    if (ui.flash && ui.flash.fresh) { ui.flash.fresh = false; reveal(ui.flash.node); }
    status.textContent = 'Up to date';
    delete status.dataset.error;
  } catch (e) {
    if (ticket !== renderTicket) return;
    status.textContent = e.message;
    status.dataset.error = 'true';
    titlebar.hidden = false;
  } finally {
    if (ticket === renderTicket) setBusy(false);
  }
}

function mount() {
  // Header menus: My Account, Violations, Rates and Policies.
  const groups = [['account', 'My Account'], ['violations', 'Violations']];
  for (const [key, label] of groups) {
    const drop = el('div', {class: 'cw-drop', id: 'menu-' + key, hidden: true},
      ...VIEWS.filter(v => v.menu === key).map(v => el('a', {href: v.path, 'data-link': '', 'data-view': v.id}, v.label)));
    const top = el('button', {type: 'button', class: 'cw-top', 'aria-expanded': 'false', 'aria-controls': 'menu-' + key, 'data-menu': key},
      label, el('span', {class: 'cw-caret', 'aria-hidden': 'true'}));
    top.addEventListener('click', event => {
      event.stopPropagation();
      const opening = top.getAttribute('aria-expanded') !== 'true';
      for (const b of menu.querySelectorAll('.cw-top[aria-expanded]')) b.setAttribute('aria-expanded', 'false');
      for (const d of menu.querySelectorAll('.cw-drop')) d.hidden = true;
      top.setAttribute('aria-expanded', String(opening));
      drop.hidden = !opening;
      if (opening) drop.querySelector('a').focus();
    });
    menu.append(el('div', {class: 'cw-group'}, top, drop));
  }
  menu.append(el('div', {class: 'cw-group'}, el('a', {href: '/rates', class: 'cw-top', 'data-link': '', 'data-menu': 'rates', 'data-view': 'policies'}, 'Rates and Policies')));
  menuToggle.addEventListener('click', event => {
    event.stopPropagation();
    const opening = !menu.classList.contains('cw-open');
    closeMenus();
    menu.classList.toggle('cw-open', opening);
    menuToggle.setAttribute('aria-expanded', String(opening));
  });
  for (const v of VIEWS) tabs.append(el('a', {href: v.path, 'data-link': '', 'data-view': v.id}, v.label));
  back.addEventListener('click', event => {
    event.preventDefault();
    if (history.state && history.state.depth > 0) history.back(); else go('/');
  });
  const header = el('header', {class: 'cw-header'},
    el('a', {href: '/', class: 'cw-brand', 'data-link': '', 'data-view': 'home'}, el('img', {src: '/img/brand-mark.svg', alt: ''}),
      el('span', {}, el('strong', {}, 'Crossway'), el('small', {}, 'Toll Authority'))),
    menu,
    el('div', {class: 'cw-tools'}, el('a', {href: '/account', class: 'cw-holder', 'data-link': '', 'data-view': 'account', 'aria-label': 'My account'}, initials, el('span', {}, holderName, holderNumber)), refresh, menuToggle));
  const footer = el('footer', {class: 'cw-footer'},
    el('span', {}, '© 2025-2026 Crossway Toll Authority. Customer service hours: Monday to Friday, 7:30 AM to 8:00 PM; Saturday, 8:00 AM to 5:00 PM Eastern.'),
    el('nav', {'aria-label': 'Footer'}, el('a', {href: '/rates', 'data-link': ''}, 'Rates and policies'), el('a', {href: '/disputes', 'data-link': ''}, 'Disputes'), el('a', {href: '/pay', 'data-link': ''}, 'Pay notices')));
  app.replaceChildren(header, page, footer);
  // In-page links follow the History API; a modified click opens a new tab as usual.
  document.addEventListener('click', event => {
    const a = event.target.closest && event.target.closest('a[data-link]');
    if (a && !event.defaultPrevented && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      go(a.getAttribute('href'), {top: true});
      return;
    }
    if (!event.target.closest || !event.target.closest('.cw-menu')) closeMenus();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenus(); });
  history.scrollRestoration = 'manual';
  window.addEventListener('popstate', async event => {
    places.set(entry, scrollY);
    depth = (event.state && event.state.depth) || 0;
    entry = (event.state && event.state.key) || 'first';
    await render();
    scrollTo(0, places.get(entry) || 0);
  });
}

(async () => {
  mount();
  try {
    const params = new URLSearchParams(location.hash.slice(1)), token = params.get('access');
    if (token) {
      ({csrf} = await request('/session', 'POST', {token}));
      history.replaceState({depth: 0}, '', location.pathname + location.search);
    } else {
      ({csrf} = await request('/session'));
      // An address from before path routes (#notices) opens the same page.
      const old = VIEWS.find(v => '#' + v.id === location.hash);
      if (old) history.replaceState({depth: 0}, '', old.path);
    }
    if (history.state && history.state.depth) depth = history.state.depth;
    if (history.state && history.state.key) entry = history.state.key;
    await render();
  } catch (e) {
    status.textContent = e.message;
    status.dataset.error = 'true';
  }
})();
