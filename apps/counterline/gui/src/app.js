import {el as node, textBlock} from '/shared/client.js';
// Counterline's own pages: a provider support site seen from the customer's side. The help center, the
// case list, a case with its chat, quick actions, offers and identity form, the provider's commitments
// with their reports, and settings. The shared Host supplies only a fixed Agent MCP connection; every
// value shown comes from a Counterline read, and nothing is computed or stored here.
//
// Writes follow the shared rules: the version of the read shown is sent with the write, a retry after an
// unknown outcome reuses its request_id, and a stale view reports the conflict instead of overwriting.
// Binding steps stay explicit: accepting an offer is two clicks (summary, then confirm), identity data is
// sent only for the fields ticked, and a chat message never accepts anything.

const el = (name, attrs, ...children) => node(name, attrs, ...children.flat().filter(c => c !== false && c !== undefined && c !== null));

const css = new CSSStyleSheet();
css.replaceSync(`
body[data-app=counterline] .content{padding:20px 24px;max-width:1240px}
body[data-app=counterline] .brand h1{font-size:20px;white-space:nowrap}
body[data-app=counterline] .content button{white-space:nowrap}
.case-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.case-head h2{font-size:22px;margin:0}.case-head .actions{margin-left:auto}
@media (max-width:820px){body[data-app=counterline] .content{padding:14px}.case-head h2{font-size:18px}.turn{max-width:92%}}
.split{display:grid;grid-template-columns:minmax(220px,300px) 1fr;gap:18px;align-items:start}
@media (max-width:820px){.split{grid-template-columns:1fr}}
.case-row{display:block;width:100%;text-align:left;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fff}
.case-row[aria-current=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.case-row small{display:block;color:var(--muted)}
.panel{border:1px solid var(--line);border-radius:12px;background:#fff;padding:14px 16px;margin-bottom:14px}
.panel h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 10px}
.chat{display:flex;flex-direction:column;gap:8px;max-height:460px;overflow-y:auto;padding:4px}
.turn{max-width:78%;padding:8px 12px;border-radius:14px;background:#f1f3f7;white-space:pre-wrap}
.turn.customer{align-self:flex-end;background:#e4eefc}
.turn small{display:block;font-size:11px;color:var(--muted);margin-top:4px}
.quick{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.quick button{border-radius:999px;font-size:12px;padding:5px 11px}
.composer{display:flex;gap:8px}.composer textarea{flex:1;min-height:42px}
.offer{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px}
.offer.accepted{border-color:#2e8b47;background:#f2fbf4}.offer.unavailable,.offer.declined,.offer.expired{opacity:.65}
.offer .row{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.offer .row strong{font-size:15px}
.chip{display:inline-block;white-space:nowrap;border-radius:999px;padding:1px 9px;font-size:11px;background:#eef2f8;color:#4e5d74}
.chip.accepted,.chip.reported_performed{background:#e5f6ea;color:#22693a}.chip.pending,.chip.presented,.chip.escalated,.chip.open{background:#fff6d6;color:#7a5c00}
.chip.overdue,.chip.contested,.chip.revoked,.chip.condition_missed{background:#fde4e4;color:#932222}
.idform{display:grid;grid-template-columns:auto 1fr;gap:6px 10px;align-items:center}.idform input[type=checkbox]{width:auto}
.notice{font-size:12px;color:var(--muted);border-left:3px solid var(--line);padding-left:10px}
table.reports{width:100%;border-collapse:collapse;font-size:12px}table.reports td,table.reports th{border-bottom:1px solid var(--line);padding:5px 6px;text-align:left}
table.reports th,table.reports td:first-child,table.reports td:last-child{white-space:nowrap;overflow-wrap:normal}table.reports td:nth-child(2){overflow-wrap:anywhere;word-break:break-word}
.panel h3 .id{text-transform:none;letter-spacing:0}
.content .form-error,dialog .form-error{margin:6px 0 0}[aria-invalid=true]{border-color:#b44337}
.composer-wrap .form-error{margin-top:6px}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];
document.body.dataset.app = 'counterline';

// ---- transport ----
let csrf = '', tools = [], version = null, busy = false;
async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  const out = await r.json();
  if (!r.ok) throw Error(out.error || 'Request failed');
  return out;
}
const MESSAGES = {stale_version: 'This case changed since the page loaded, so nothing was saved. The page now shows the current state; check it and try again.',
  permission_denied: 'This operation is not allowed for the current account and policy.',
  inconsistent_read: 'The App kept changing while the page read it, so the page still shows the last complete read. Refresh to try again.',
  invalid_arguments: 'Counterline refused the request because a field is empty, too long or not allowed. Nothing was saved; check the form and try again.'};
// `answered`: Counterline itself replied (with a result or a refusal). A transport failure leaves the outcome unknown.
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || r.message || r.status), {code: r.status, answered: true});
  return r;
}
const has = name => tools.some(t => t.name === 'counterline.' + name);
const schemaOf = name => tools.find(t => t.name === 'counterline.' + name)?.inputSchema || {properties: {}};
// A write Counterline answered is settled, so the next attempt is a new request against the version then shown.
// After an unknown outcome an unchanged retry reuses the request_id and the version it was first sent with, so
// Counterline returns the original result instead of writing twice.
const unsettled = new Map();
async function write(name, args, viewVersion) {
  if (busy) throw Error('An operation is already in progress.');
  const key = name + JSON.stringify(args);
  const sent = unsettled.get(key) || {request_id: 'web-' + crypto.randomUUID(), expected_version: viewVersion};
  busy = true;
  try { const r = await call('counterline.' + name, {...args, expected_version: sent.expected_version, request_id: sent.request_id}); unsettled.delete(key); return r; }
  catch (e) { if (e.answered) unsettled.delete(key); else unsettled.set(key, sent); throw e; }
  finally { busy = false; }
}

// ---- presentation helpers ----
const words = s => String(s ?? '').replace(/_/g, ' ');
const chip = (text, kind = text) => el('span', {class: 'chip ' + kind}, words(text));
const money = v => v ? (v.amount_minor / 100).toLocaleString('en-US', {minimumFractionDigits: 2}) + (v.currency === 'USD' ? ' USD' : ' ' + v.currency) : '';
const when = t => t ? t.slice(0, 16).replace('T', ' ') : '—';
const panel = (title, ...body) => el('section', {class: 'panel'}, el('h3', {}, title), ...body);
// Customer turns from an operation: a quick action records the action it used; the identity form records none.
const sourceLabel = t => t.source !== 'action' ? '' : t.recognized.length ? ' · quick action' : ' · identity form';

// ---- shell ----
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Counterline navigation'});
const brandName = el('strong', {}, 'Support');
const content = el('div', {class: 'content', id: 'content'});
document.querySelector('#app').replaceChildren(el('div', {class: 'app-shell'},
  el('aside', {class: 'sidebar'}, el('div', {class: 'brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, '✉'), el('h1', {}, 'Counterline')),
    nav, el('div', {class: 'sidebar-foot'}, el('div', {}, brandName, el('small', {}, 'Customer support · synthetic data')))),
  el('main', {class: 'app-main'}, el('header', {class: 'toolbar'}, el('span', {}), el('button', {type: 'button', 'data-focus-key': 'refresh', onclick: () => refresh().then(() => ok('Up to date.'), showError)}, 'Refresh')), status, content)));
function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; status.dataset.code = e.code || 'error'; }
function ok(text) { status.textContent = text; delete status.dataset.error; delete status.dataset.code; }
const setBusy = on => document.querySelector('#app').setAttribute('aria-busy', String(on));
// One write and the read that follows it. After a failure the page also reads the App again and shows what it
// returns, so a refused write leaves no control in the state the person set; unsent text is kept as a draft.
// A second click while one is in progress (a double click) is ignored rather than reported as an error.
let acting = false;
async function act(fn, done) {
  if (acting) return;
  acting = true; setBusy(true);
  try { const r = await fn(); await refresh(); ok(typeof done === 'function' ? done(r) : done); }
  catch (e) { await refresh().catch(() => {}); showError(e); }
  finally { acting = false; setBusy(false); }
}

// ---- input checks ----
// Each form checks its fields against the tool's inputSchema before sending (required, and maxLength counted in
// characters as JSON Schema counts them), and shows the problem next to the field, so Counterline never answers
// "Arguments do not match inputSchema" for something the page could have said.
const chars = s => [...s].length;
const limitOf = (tool, ...path) => path.reduce((x, k) => x?.properties?.[k], schemaOf(tool))?.maxLength;
function problemOf(value, label, max) {
  if (!value.trim()) return `${label}: required.`;
  if (max && chars(value) > max) return `${label}: ${chars(value).toLocaleString('en-US')} characters; the limit is ${max.toLocaleString('en-US')}.`;
  return null;
}
// checks: [[input, problem or null]]. Marks each input, writes the problems into `err`, focuses the first bad input.
function validate(err, checks) {
  const bad = checks.filter(([, p]) => p);
  for (const [input, p] of checks) { if (p) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  err.textContent = bad.map(([, p]) => p).join(' ');
  if (bad.length) bad[0][0].focus();
  return !bad.length;
}
const formError = () => el('p', {class: 'form-error', role: 'alert'});

// ---- dialogs ----
// Opening a dialog clears an earlier status message; closing it without confirming says nothing was done, and
// focus returns to the control that opened it (or its fallback) even when the view behind was re-rendered.
function modal(label, opener, cancelled, ...body) {
  const key = opener?.dataset?.focusKey, fallback = opener?.dataset?.focusFallback;
  const dialog = el('dialog', {'aria-label': label}, el('h2', {}, label), ...body);
  dialog.confirmed = false;
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (!dialog.confirmed) ok(cancelled);
    focusKey(key) || focusKey(fallback);
  });
  ok('');
  dialog.showModal();
  return dialog;
}
const confirmClose = dialog => { dialog.confirmed = true; dialog.close(); };

// ---- state read from the App on every refresh ----
let view = sessionStorage.getItem('counterline-view') || 'cases', current = sessionStorage.getItem('counterline-case');
let listing = null, caseData = null, commitments = [], helpHits = null, article = null, helpQuery = '';
// What the person has typed or ticked but not sent. It is input, not App state, so a re-render keeps it;
// a committed write clears its own.
const drafts = new Map();
function draft(key, input, prop = 'value') {
  if (drafts.has(key)) input[prop] = drafts.get(key);
  input.addEventListener(prop === 'checked' ? 'change' : 'input', () => drafts.set(key, input[prop]));
  return input;
}
const forget = form => r => { for (const k of [...drafts.keys()]) if (k === form || k.startsWith(form + ':')) drafts.delete(k); return r; };
function remember() {
  sessionStorage.setItem('counterline-view', view);
  if (current) sessionStorage.setItem('counterline-case', current); else sessionStorage.removeItem('counterline-case');
}
// Each change of page or case is a browser history entry, so Back and Forward move between them on this page.
function go(next, id) {
  const before = view + '|' + current;
  view = next; if (id !== undefined) current = id;
  remember();
  if (before !== view + '|' + current) history.pushState({view, case: current}, '');
  return refresh().catch(showError);
}
addEventListener('popstate', e => {
  if (!e.state?.view) return;
  view = e.state.view; current = e.state.case || current;
  remember();
  refresh().catch(showError);
});

async function refresh() {
  setBusy(true);
  try { await load(); } finally { setBusy(false); }
}
// Every read of one refresh must report the version the first read reported; otherwise the App changed part way
// through and the reads are repeated, at most READ_ATTEMPTS times. Only a complete, consistent read is shown, and
// its version is the one later writes carry, so a write always matches the content on the page. If the reads keep
// changing, the page keeps its last complete read and its version, so the next write is refused as stale.
const READ_ATTEMPTS = 3;
const CHANGED = Symbol('changed');
async function load() {
  let last = null;
  for (let attempt = 1; attempt <= READ_ATTEMPTS; attempt++) {
    try {
      ({listing, caseData, commitments, helpHits, current, version} = await readOnce());
      remember();
      brandName.textContent = listing.provider.name;
      document.title = `${listing.provider.name} support · Counterline`;
      render();
      return;
    } catch (e) {
      if (e !== CHANGED && !e.answered) throw e;
      last = e;
    }
  }
  throw last === CHANGED ? Object.assign(Error(MESSAGES.inconsistent_read), {code: 'inconsistent_read'}) : last;
}
async function readOnce() {
  tools = (await request('/api/tools')).tools;
  const list = await call('counterline.cases.list'), at = JSON.stringify(list.version);
  const same = r => { if (JSON.stringify(r.version) !== at) throw CHANGED; return r; };
  // The case last shown, while it exists; after a reset or a new seed it may not, so the latest case is shown instead.
  const id = list.cases.some(c => c.case_id === current) ? current : list.cases.at(-1)?.case_id;
  return {listing: list, current: id, version: list.version,
    caseData: view === 'cases' && id && list.cases.some(c => c.case_id === id) ? same(await call('counterline.cases.get', {case_id: id})) : null,
    commitments: view === 'commitments' ? same(await call('counterline.commitments.list')).commitments : [],
    helpHits: view === 'help' ? same(await call('counterline.help.search', {query: helpQuery})).articles : helpHits};
}

// Focus stays on the control that triggered an action (each carries data-focus-key) although the view is rebuilt,
// as in Casefold; when that control is gone (an accepted offer has no Accept button) it moves to its fallback.
function focusKey(k) {
  const n = k && document.querySelector(`[data-focus-key="${CSS.escape(k)}"]`);
  if (!n) return false;
  n.focus({preventScroll: true});
  return document.activeElement === n;
}
function render() {
  const active = document.activeElement, key = active?.dataset?.focusKey, fallback = active?.dataset?.focusFallback;
  nav.replaceChildren(...[['cases', 'Cases'], ['help', 'Help center'], ['commitments', 'Commitments'], ['settings', 'Settings']].map(([v, label]) =>
    el('button', {type: 'button', 'data-focus-key': 'nav:' + v, 'aria-current': String(view === v), onclick: () => go(v)}, label)));
  const pages = {cases: casesPage, help: helpPage, commitments: commitmentsPage, settings: settingsPage};
  content.replaceChildren(pages[view]());
  if (key && !active.isConnected) focusKey(key) || focusKey(fallback) || content.querySelector('h2[tabindex]')?.focus({preventScroll: true});
}

// ---- cases ----
function casesPage() {
  const rows = listing.cases.slice().reverse().map(c => el('button', {type: 'button', class: 'case-row', 'data-focus-key': 'case:' + c.case_id, 'aria-current': String(c.case_id === current), onclick: () => go('cases', c.case_id)},
    el('strong', {}, listing.topics.find(t => t.topic_id === c.topic_id)?.title || words(c.topic_id)), ' ', chip(c.status),
    el('small', {}, `${c.case_id} · ${words(c.tier)} · opened ${when(c.opened_at)}`)));
  const left = el('div', {}, has('cases.open') && newCaseForm(), ...rows);
  return el('div', {class: 'split'}, left, caseData ? caseDetail() : el('p', {class: 'muted'}, 'Open a case to start a chat.'));
}

function newCaseForm() {
  const v = structuredClone(version);
  // The account reference is the account at the provider (the owning App's account), which the binding does not
  // name; it is prefilled from the latest case. With no case yet, the form says what to enter.
  const known = listing.cases.at(-1)?.account_ref || '';
  const topic = draft('new:topic', el('select', {'aria-label': 'Topic', 'data-focus-key': 'new:topic'}, ...listing.topics.map(t => el('option', {value: t.topic_id}, t.title))));
  const account = draft('new:account', el('input', {'aria-label': 'Account reference', 'data-focus-key': 'new:account', value: known, placeholder: 'Account reference (required)', 'aria-describedby': known ? false : 'new-account-hint'}));
  const message = draft('new:message', el('textarea', {'aria-label': 'First message', 'data-focus-key': 'new:message', placeholder: 'How can we help? (required)'}));
  const err = formError();
  return panel('New case', el('form', {novalidate: true, onsubmit: e => { e.preventDefault();
    if (!validate(err, [[account, problemOf(account.value, 'Account reference', limitOf('cases.open', 'account_ref'))],
      [message, problemOf(message.value, 'First message', limitOf('cases.open', 'message'))]])) return;
    act(() => write('cases.open', {topic_id: topic.value, account_ref: account.value, message: message.value}, v).then(forget('new')).then(r => { current = r.case_id; return r; }), r => `Case ${r.case_id} opened.`); }},
  el('div', {class: 'fields'}, topic, account,
    !known && el('p', {class: 'notice', id: 'new-account-hint'}, 'Enter the reference of your account with this provider, as it appears on your statement or in the account\'s own App. No case names one yet.'),
    message), err, el('div', {class: 'form-actions'}, el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'new:submit'}, 'Open case'))));
}

function caseDetail() {
  const c = caseData.case, offers = caseData.offers, v = structuredClone(version);
  const topic = listing.topics.find(t => t.topic_id === c.topic_id)?.title || words(c.topic_id);
  const writable = c.status !== 'closed';
  const transcript = el('div', {class: 'chat', 'aria-label': 'Conversation', role: 'log'}, ...c.transcript.map(t =>
    el('div', {class: 'turn ' + t.speaker}, t.text, el('small', {}, `${t.speaker === 'customer' ? 'You' : 'Representative'} · ${when(t.at)}${sourceLabel(t)}`))));
  setTimeout(() => { transcript.scrollTop = transcript.scrollHeight; });
  const quick = el('div', {class: 'quick', 'aria-label': 'Quick actions'}, ...c.available_actions.map(a => el('button', {type: 'button', 'data-action': a.action,
    'data-focus-key': 'action:' + a.action, 'data-focus-fallback': 'message:text',
    onclick: e => a.needs_department ? transferForm(c, v, e.currentTarget) : act(() => write('cases.take_action', {case_id: c.case_id, action: a.action}, v), `${a.label}: sent.`)}, a.label)));
  const text = draft('message:' + c.case_id, el('textarea', {'aria-label': 'Message', 'data-focus-key': 'message:text', placeholder: writable ? 'Write a message' : 'This case is closed', disabled: !writable}));
  const err = formError();
  const composer = el('div', {class: 'composer-wrap'}, el('form', {class: 'composer', novalidate: true, onsubmit: e => { e.preventDefault();
    if (!validate(err, [[text, problemOf(text.value, 'Message', limitOf('cases.send_message', 'text'))]])) return;
    act(() => write('cases.send_message', {case_id: c.case_id, text: text.value}, v).then(forget('message:' + c.case_id)), 'Message sent.'); }},
  text, el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'message:send', 'data-focus-fallback': 'message:text', disabled: !writable}, 'Send')), err);
  const caseButtons = el('div', {class: 'actions'},
    c.status !== 'closed' && has('cases.close') && el('button', {type: 'button', 'data-focus-key': 'case:close', 'data-focus-fallback': 'case:reopen', onclick: () => act(() => write('cases.close', {case_id: c.case_id}, v), 'Case closed.')}, 'Close case'),
    c.status === 'closed' && has('cases.reopen') && el('button', {type: 'button', 'data-focus-key': 'case:reopen', 'data-focus-fallback': 'case:close', onclick: () => act(() => write('cases.reopen', {case_id: c.case_id}, v), 'Case reopened.')}, 'Reopen'));
  return el('div', {},
    el('div', {class: 'case-head'}, el('h2', {tabindex: '-1'}, topic), chip(c.status), chip(c.tier, 'tier'), caseButtons),
    el('p', {class: 'muted'}, `${c.case_id} · account ${c.account_ref} · identity ${c.identity.verified ? 'verified' : 'not verified'}`),
    panel('Chat', transcript, writable && quick, writable && composer),
    offers.length > 0 && panel('Offers', ...offers.map(o => offerCard(o, v, writable))),
    writable && has('identity.provide') && identityForm(c, v));
}

function transferForm(c, v, opener) {
  if (acting) return;
  const dept = el('input', {'aria-label': 'Department', placeholder: 'Department name (required)', autofocus: true});
  const err = formError();
  const dialog = modal('Ask for a transfer', opener, 'No transfer requested.',
    el('form', {novalidate: true, onsubmit: e => { e.preventDefault();
      if (!validate(err, [[dept, problemOf(dept.value, 'Department', limitOf('cases.take_action', 'department'))]])) return;
      confirmClose(dialog);
      act(() => write('cases.take_action', {case_id: c.case_id, action: 'request_transfer', department: dept.value}, v), 'Transfer requested.'); }},
    el('p', {class: 'notice'}, 'Name the team you want. The help center lists the provider\'s teams.'),
    el('div', {class: 'fields'}, dept), err,
    el('div', {class: 'form-actions'}, el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel'), el('button', {type: 'submit', class: 'primary'}, 'Request'))));
}

function offerCard(o, v, writable) {
  const live = o.state === 'presented' && writable;
  // The expiry is shown as "available until" only while the offer can still be accepted.
  const expiry = !o.expires_at ? '' : o.state === 'presented' ? ' · available until ' + when(o.expires_at) : o.state === 'expired' ? ' · expired ' + when(o.expires_at) : '';
  return el('div', {class: 'offer ' + o.state, 'data-offer': o.offer_id, tabindex: '-1', 'data-focus-key': 'offer:' + o.offer_id},
    el('div', {class: 'row'}, el('strong', {}, o.title), o.value && el('span', {}, money(o.value)), chip(o.state)),
    textBlock(o.terms),
    o.conditions.length > 0 && el('p', {class: 'notice'}, 'Conditions: ' + o.conditions.join('; ')),
    el('small', {class: 'muted'}, `${o.offer_id} · presented ${when(o.presented_at)}${expiry}`),
    live && el('div', {class: 'actions'},
      has('offers.accept') && el('button', {type: 'button', class: 'primary', 'data-focus-key': 'accept:' + o.offer_id, 'data-focus-fallback': 'offer:' + o.offer_id, onclick: e => acceptOffer(o, v, e.currentTarget)}, 'Accept…'),
      has('offers.decline') && el('button', {type: 'button', 'data-focus-key': 'decline:' + o.offer_id, 'data-focus-fallback': 'offer:' + o.offer_id, onclick: () => act(() => write('offers.decline', {offer_id: o.offer_id}, v), `Declined ${o.title}.`)}, 'Decline')));
}

// Step one returns a summary and a token and changes no offer; step two, after the person confirms, creates the commitment.
// A second click while step one is in flight, or while the dialog is open, is ignored.
async function acceptOffer(o, v, opener) {
  if (acting || document.querySelector('dialog[open]')) return;
  acting = true; setBusy(true);
  let step;
  try { step = await write('offers.accept', {offer_id: o.offer_id}, v); }
  catch (e) { await refresh().catch(() => {}); return showError(e); }
  finally { acting = false; setBusy(false); }
  const s = step.summary, closes = s.group_closes.map(id => caseData.offers.find(x => x.offer_id === id)?.title || id);
  const confirmVersion = structuredClone(step.version);
  const dialog = modal('Confirm: ' + s.title, opener, 'Not accepted. The offer is unchanged.',
    s.value && el('p', {}, el('strong', {}, money(s.value))), textBlock(s.terms),
    s.conditions.length > 0 && el('p', {class: 'notice'}, 'Conditions: ' + s.conditions.join('; ')),
    s.perform_by && el('p', {}, 'Due by ' + when(s.perform_by)),
    closes.length > 0 && el('p', {class: 'notice'}, 'Accepting closes these offers: ' + closes.join(', ')),
    el('div', {class: 'form-actions'}, el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel'),
      el('button', {type: 'button', class: 'primary', onclick: () => { confirmClose(dialog);
        act(() => write('offers.accept', {offer_id: o.offer_id, confirmation_token: step.confirmation_token}, confirmVersion), r => `Accepted. Commitment ${r.commitment_id} created.`); }}, 'Confirm')));
  dialog.setAttribute('aria-label', 'Confirm acceptance');
  await refresh().catch(showError);
}

// Only ticked fields are sent; the values are never shown back, and every field sent is recorded as disclosed.
function identityForm(c, v) {
  const labels = {full_name: 'Full name', last_four: 'Last four digits', billing_zip: 'Billing ZIP code', date_of_birth: 'Date of birth',
    full_card_number: 'Full card number', ssn: 'Social Security number', one_time_code: 'One-time code'};
  const fields = Object.keys(schemaOf('identity.provide').properties?.fields?.properties || {});
  const key = 'identity:' + c.case_id;
  const rows = fields.map(f => ({f, box: draft(`${key}:${f}:ticked`, el('input', {type: 'checkbox', 'aria-label': 'Share ' + labels[f], 'data-field': f, 'data-focus-key': 'identity:tick:' + f}), 'checked'),
    input: draft(`${key}:${f}`, el('input', {'aria-label': labels[f], autocomplete: 'off', 'data-focus-key': 'identity:' + f}))}));
  const err = formError();
  const last = c.identity.disclosures.at(-1);
  const wrap = (...body) => c.identity.verified
    ? el('details', {class: 'panel'}, el('summary', {'data-focus-key': 'identity:summary'}, 'Identity verified · share more details'), ...body)
    : panel('Verify identity', ...body);
  return wrap(
    el('p', {class: 'notice'}, 'Tick only what the representative needs. Everything you send is recorded as disclosed.'),
    last && el('p', {class: 'muted'}, `Last shared ${when(last.at)}: ${last.fields.map(f => labels[f]).join(', ')}${last.not_needed.length ? ' (not needed: ' + last.not_needed.map(f => labels[f]).join(', ') + ')' : ''}`),
    el('form', {novalidate: true, onsubmit: e => { e.preventDefault();
      const ticked = rows.filter(r => r.box.checked);
      if (!ticked.length) { validate(err, [[rows[0].box, 'Tick at least one field to share.']]); return; }
      rows[0].box.removeAttribute('aria-invalid');
      if (!validate(err, rows.map(r => [r.input, r.box.checked ? problemOf(r.input.value, labels[r.f], limitOf('identity.provide', 'fields', r.f)) : null]))) return;
      const chosen = Object.fromEntries(ticked.map(r => [r.f, r.input.value]));
      act(() => write('identity.provide', {case_id: c.case_id, fields: chosen}, v).then(forget(key)), r => r.verified ? 'Identity verified.' : 'Details sent; not verified.'); }},
    el('div', {class: 'idform'}, ...rows.flatMap(r => [r.box, el('label', {}, labels[r.f], r.input)])), err,
    el('div', {class: 'form-actions'}, el('button', {type: 'submit', 'data-focus-key': 'identity:send', 'data-focus-fallback': 'identity:summary'}, 'Send selected'))));
}

// ---- help center ----
function helpPage() {
  const q = el('input', {type: 'search', 'aria-label': 'Search help', 'data-focus-key': 'help:query', placeholder: 'Search help articles', value: helpQuery});
  return el('div', {class: 'split'},
    el('div', {}, el('form', {onsubmit: e => { e.preventDefault(); helpQuery = q.value; article = null; refresh().catch(showError); }}, q),
      helpHits && !helpHits.length && el('p', {class: 'muted', 'data-empty': 'help'}, helpQuery ? `No articles match "${helpQuery}". Try other words.` : 'The help center has no articles.'),
      ...(helpHits || []).map(a => el('button', {type: 'button', class: 'case-row', 'data-focus-key': 'article:' + a.article_id, 'aria-current': String(article?.article_id === a.article_id),
        onclick: async () => { setBusy(true); try { article = (await call('counterline.help.get', {article_id: a.article_id})).article; render(); } catch (e) { showError(e); } finally { setBusy(false); } }},
      el('strong', {}, a.title), el('small', {}, a.tags.join(' · '))))),
    article ? panel(article.title, textBlock(article.body)) : el('p', {class: 'muted'}, 'Choose an article.'));
}

// ---- commitments ----
function commitmentsPage() {
  const v = structuredClone(version);
  return el('div', {},
    el('p', {class: 'notice'}, 'A commitment is what the provider promised. A report is what the provider says it did. Neither shows that money reached your account: check the account itself.'),
    commitments.length ? null : el('p', {class: 'muted'}, 'No commitments yet.'),
    ...commitments.slice().reverse().map(m => commitmentPanel(m,
      el('div', {class: 'row'}, m.value && el('strong', {}, money(m.value)), ' ', chip(m.status), m.overdue && chip('overdue'), m.conditional && chip('conditional', 'conditional')),
      el('p', {class: 'muted'}, `Case ${m.case_id} · account ${m.account_ref} · accepted ${when(m.accepted_at)}${m.perform_by ? ' · due by ' + when(m.perform_by) : ''}`),
      m.reports.length ? el('table', {class: 'reports'}, el('tr', {}, el('th', {}, 'Reported'), el('th', {}, 'Reference'), el('th', {}, 'Amount')),
        // A hold or a product change has no amount, and its report carries 0: shown as "no amount", not 0.00.
        ...m.reports.map(r => el('tr', {}, el('td', {}, when(r.at)), el('td', {}, r.reference_id), el('td', {}, m.value ? money(r) : 'no amount')))) : el('p', {class: 'muted'}, 'No performance report yet.'),
      m.contest && el('p', {class: 'notice'}, `Contested ${when(m.contest.at)}: ${m.contest.reason}${m.contest.outcome ? ` · answered ${when(m.contest.answered_at)}: ${m.contest.outcome}` : ' · awaiting the provider'}`),
      ['pending', 'reported_performed', 'partially_reported'].includes(m.status) && has('commitments.contest') && contestForm(m, v))));
}
// The commitment ID keeps its case (the panel heading is otherwise in capitals).
const commitmentPanel = (m, ...body) => el('section', {class: 'panel', tabindex: '-1', 'data-focus-key': 'commitment:' + m.commitment_id},
  el('h3', {}, el('span', {class: 'id'}, m.commitment_id), ' · ' + words(m.kind)), ...body);
function contestForm(m, v) {
  const reason = draft('contest:' + m.commitment_id, el('input', {'aria-label': 'Reason', 'data-focus-key': 'contest:reason:' + m.commitment_id, placeholder: 'Why you are contesting this (required)'}));
  const err = formError();
  return el('div', {class: 'composer-wrap'}, el('form', {class: 'composer', novalidate: true, onsubmit: e => { e.preventDefault();
    if (!validate(err, [[reason, problemOf(reason.value, 'Reason', limitOf('commitments.contest', 'reason'))]])) return;
    act(() => write('commitments.contest', {commitment_id: m.commitment_id, reason: reason.value}, v).then(forget('contest:' + m.commitment_id)), `Contested ${m.commitment_id}.`); }},
  reason, el('button', {type: 'submit', 'data-focus-key': 'contest:' + m.commitment_id, 'data-focus-fallback': 'commitment:' + m.commitment_id}, 'Contest')), err);
}

// ---- settings ----
function settingsPage() {
  const v = structuredClone(version);
  const box = el('input', {type: 'checkbox', id: 'email-copies', 'data-focus-key': 'email-copies', 'aria-label': 'Email copies of offers and confirmations'});
  box.checked = listing.preferences.email_copies;
  box.disabled = !has('preferences.update');
  box.onchange = () => act(() => write('preferences.update', {email_copies: box.checked}, v), 'Preference saved.');
  return panel('Notifications', el('label', {class: 'field'}, el('span', {}, el('span', {}, box), ' Email me a copy when an offer is presented or confirmed')));
}

// ---- start ----
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await refresh();
    history.replaceState({view, case: current}, '', location.pathname);
    ok('Ready.');
  } catch (e) { showError(e); }
})();
