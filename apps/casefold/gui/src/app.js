import {el as node, textBlock, transfer, download} from '/shared/client.js';
// Casefold's own pages: a professional firm's client portal seen from the client's side. The case list and a case:
// what the firm still needs (each requested item with its own Upload button), what is waiting for review and what
// is done; an upload form that opens on the item it answers (one upload can also answer other items), the receipt,
// the upload history with replaced, withdrawn and archived files, the firm's decisions, waiver requests, notes to
// the firm, the access level and the cutoff, and the notice preference. Record IDs and file fingerprints (SHA-256)
// are kept as secondary text or inside "Details" and "Advanced" disclosures, out of the main flow.
//
// The shared Host supplies only a fixed Agent MCP connection. Every value shown comes from a Casefold read
// on each refresh; nothing is computed or stored here: status, overdue, cutoff standing and access are the
// App's derived fields (the page only groups and orders items by the status the App returns). Every action is
// one of the Agent MCP tools, so the page and MCP share one state.
// Writes follow the shared rules: the version of the consistent read the view shows is sent with the write, an
// unchanged retry after an unknown outcome reuses its request_id, and a stale view reports the conflict instead of
// overwriting. After any failed write the page reads the App again, so no control keeps a state the App refused.

const el = (name, attrs, ...children) => node(name, attrs, ...children.flat().filter(c => c !== false && c !== undefined && c !== null));

const css = new CSSStyleSheet();
css.replaceSync(`
body[data-app=casefold]{--muted:#566070;--ink:#1f2a3c}
body[data-app=casefold] .content{padding:20px 28px 40px;max-width:1240px}
body[data-app=casefold] .toolbar{height:auto;min-height:56px;padding:10px 28px}
body[data-app=casefold] .toolbar .who{font-size:13px;color:#46536a;font-weight:600}
body[data-app=casefold] .toolbar button{color:#3c4a62;border:1px solid var(--line);font-size:13px}
body[data-app=casefold] #status{color:#3f4d45;position:sticky;top:0;z-index:5;border-bottom:1px solid var(--line);height:auto;min-height:28px;font-size:12px;padding:4px 28px}
body[data-app=casefold] #status[data-error=true]{font-size:13px;font-weight:600}
body[data-app=casefold] .brand h1{font-size:20px;white-space:nowrap}
body[data-app=casefold] .content button{white-space:nowrap}
.split{display:grid;grid-template-columns:minmax(210px,270px) minmax(0,1fr);gap:24px;align-items:start}
.cases-intro{margin:2px 0 12px;font-size:13px}
.case-row{display:block;width:100%;text-align:left;border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fff;white-space:normal!important}
.case-row[aria-current=true]{border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)}
.case-row small{display:block;color:var(--muted)}
.case-head{display:flex;flex-wrap:wrap;align-items:center;gap:8px}.case-head h2{font-size:23px;margin:0;color:var(--ink)}
.case-sub{margin:2px 0 12px;font-size:13px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:6px 18px;margin:0 0 14px;padding:10px 14px;border-radius:10px;background:#f6f8fb}
.facts dt{font-size:12px;color:var(--muted)}.facts dd{margin:0;font-weight:600;color:var(--ink)}.facts dd small{font-weight:400}
.panel{border:1px solid var(--line);border-radius:12px;background:#fff;padding:14px 16px;margin-bottom:16px}
.panel>h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#56637a;margin:0 0 10px}
.panel.todo{border-color:#b9cdee;box-shadow:0 1px 0 #dbe6f7}
.panel.todo>h3{font-size:17px;text-transform:none;letter-spacing:-.01em;color:var(--ink)}
.panel-lead{margin:-4px 0 12px;font-size:13px;color:var(--muted)}
.banner{border-radius:10px;padding:10px 14px;margin-bottom:12px;background:#f3f5f9;border:1px solid var(--line)}
.banner.warn{background:#fff6d6;border-color:#ecd78c;color:#5d4600}.banner.stop{background:#fde4e4;border-color:#efb4b4;color:#7c1d1d}
.banner.ok{background:#e9f7ee;border-color:#b6dfc3;color:#1f5a33}
.item{border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:10px;background:#fff}
.item[data-status=accepted],.item[data-status=waived]{background:#f7fbf8}
.item[data-status=overdue],.item[data-status=needs_replacement]{border-color:#efb4b4}
.item .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.item h4{margin:0;font-size:15px;color:var(--ink)}
.item .meta{margin:3px 0 4px;font-size:13px;color:#46536a}
.item .ref{margin-top:6px;font-size:11px}
.item details{margin-top:6px}.item summary,.sub summary,dialog summary{cursor:pointer;color:var(--accent);font-size:13px}
.item-file{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;margin:6px 0 2px;font-size:13px}
.item-file button{padding:3px 10px;font-size:12px}
.item-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:10px}
.item-actions .upload{font-weight:600;padding:9px 16px}
.link-button{border:0;background:transparent;color:var(--accent);padding:4px 2px;font-size:13px;text-decoration:underline;text-underline-offset:2px}
.link-button:hover{background:transparent;color:#244f9a}
.revisions{list-style:none;padding:0;margin:6px 0 0}.revisions li{border-top:1px solid var(--line);padding:6px 0}
.chip{display:inline-block;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;border-radius:999px;padding:1px 9px;font-size:12px;background:#eef2f8;color:#46546b}
.chip.accepted,.chip.waived,.chip.on_time,.chip.current,.chip.granted,.chip.upload{background:#e5f6ea;color:#1f6236}
.chip.received,.chip.pending,.chip.late_for_review,.chip.view,.chip.open{background:#fff3c9;color:#614900}
.chip.overdue,.chip.needs_replacement,.chip.after_cutoff,.chip.closed,.chip.none,.chip.withdrawn,.chip.lapsed{background:#fde4e4;color:#841c1c}
.chip.late_archived,.chip.archived,.chip.superseded{background:#ececf3;color:#45455e}
.hash{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11.5px;overflow-wrap:anywhere;word-break:break-all}
.sub{border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:10px}
.sub[data-withdrawn=true],.sub[data-eligible=false]{background:#fafafc}
.sub .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.files{list-style:none;padding:0;margin:6px 0}.files li{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;border-top:1px dashed var(--line);padding:6px 0}
.files li details{flex-basis:100%}
.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.upload-form{margin-top:12px;border-top:1px solid var(--line);padding-top:12px;display:grid;gap:10px}
.upload-form h5{margin:0;font-size:14px;color:var(--ink)}
.picker{display:grid;gap:6px;padding:12px;border:1px dashed #9fb6de;border-radius:10px;background:#f7faff}
.picker>span{font-weight:600}.picker small{font-size:12px}
.checks{display:grid;gap:6px;margin:0;border:0;padding:0}body[data-app=casefold] .checks legend{display:block;font-weight:600;margin-bottom:2px;padding:0}
.checks label{display:flex;gap:8px;align-items:flex-start}.checks input{width:auto;margin-top:4px}.checks small{display:block}
.chosen-head{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px}
.chosen{list-style:none;padding:0;margin:0}.chosen:empty{display:none}.chosen li{border:1px solid var(--line);border-radius:8px;padding:8px 10px;margin-bottom:6px}
.advanced{border:1px solid var(--line);border-radius:8px;padding:6px 10px;background:#fbfcfd}.advanced[open]{padding-bottom:10px}
.advanced ul{list-style:none;padding:0;margin:6px 0}.advanced li{display:grid;gap:4px;margin-bottom:8px}
.note{border-left:3px solid var(--line);padding:4px 10px;margin-bottom:8px}.note.firm{border-color:#9fb6de}.note small{display:block}
.composer{display:flex;gap:8px;align-items:flex-end}.composer .field{flex:1}.composer textarea{min-height:44px}
.decision{border-top:1px solid var(--line);padding:8px 0}.decision:first-of-type{border-top:0}
.decision .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.panel .body-text{margin:4px 0;padding:0;min-height:0;font-size:13px;line-height:1.45}
.notice{font-size:13px;color:#4c586b;border-left:3px solid var(--line);padding-left:10px;margin:4px 0}
.empty-state{padding:14px;border-radius:10px;background:#f6f8fb;color:#4c586b;font-size:13px}
dialog dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px 14px}dialog dt{color:var(--muted)}dialog dd{margin:0}dialog dd ul{margin:0;padding-left:18px}
dialog h2{margin-bottom:6px}dialog .dialog-sub{margin:0 0 18px;font-size:13px}
dialog details{margin-top:16px;border-top:1px solid var(--line);padding-top:10px}dialog details dl{margin:10px 0}
dialog table{width:100%;table-layout:fixed;border-collapse:collapse;font-size:12px}dialog th,dialog td{text-align:left;border-bottom:1px solid var(--line);padding:4px 6px;vertical-align:top}
dialog col.name{width:38%}dialog col.size{width:17%}dialog col.sha{width:45%}
/* Long unbroken names and titles (file names, item titles, groups) wrap instead of widening the page or a dialog. */
body[data-app=casefold] :is(h2,h3,h4,h5,td,th,li,dd,dt,small,label,legend),dialog :is(h2,td,th,li,dd,dt,small,p){overflow-wrap:anywhere}
.form-error{margin:0}.counter{font-size:12px;color:var(--muted)}.counter[data-over=true]{color:#b44337;font-weight:600}
/* Wide screens: the case title and the case list stay in view while the case scrolls, and content scrolled to
   starts just below the sticky title (scroll-padding), so no section shows half under it. */
@media (min-width:901px){html:has(body[data-app=casefold]){scroll-padding-top:82px}
  #case-detail .case-head{position:sticky;top:28px;z-index:4;background:#fff;padding:10px 0 12px;margin-top:-10px;box-shadow:0 1px 0 var(--line)}
  .split>.case-list{position:sticky;top:38px;max-height:calc(100vh - 48px);overflow:auto}}
@media (max-width:900px){.split{grid-template-columns:minmax(0,1fr)}.split>#case-detail{order:-1}.split>.case-list{border-top:1px solid var(--line);padding-top:14px}
  body[data-app=casefold] .content{padding:14px 16px 32px}.case-head h2{font-size:19px}}
@media (max-width:760px){body[data-app=casefold] .toolbar{min-height:0;padding:8px 16px}body[data-app=casefold] #status{padding:4px 16px}
  body[data-app=casefold] .sidebar{padding:10px 16px;gap:8px}.facts{padding:8px 12px}.composer{flex-direction:column;align-items:stretch}
  .item-actions .upload{flex:1 1 100%}}
`);
document.adoptedStyleSheets = [...document.adoptedStyleSheets, css];
document.body.dataset.app = 'casefold';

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
  inconsistent_read: 'The case kept changing while the page read it, so the page still shows the last complete read. Refresh to try again.',
  // Casefold's own refusals carry record IDs, timestamps and media types; the page says what they mean instead.
  after_cutoff: 'The cutoff for this case has passed and the firm\'s policy does not allow this, so nothing was saved.',
  unsupported_type: 'A chosen file is of a type this request does not accept (see the accepted types under the item), so nothing was saved. Choose a file of an accepted type.',
  hash_mismatch: 'A chosen file does not match the fingerprint entered under Advanced, so nothing was saved. Check the file, or clear the fingerprint and send again.',
  access_denied: 'Your access to this case does not allow this, so nothing was saved.',
  invalid_state: 'This case or item no longer accepts this change (it may be closed, decided or withdrawn), so nothing was saved. The page now shows the current state.'};
// Core answers arguments that do not match a tool's input schema (for example nine files, an empty file or a name
// over 160 characters) with a generic invalid_arguments message; the page says what it means. Casefold's own
// invalid_arguments messages (a file name it refuses, a blank reason) already name the problem and are kept.
const GENERIC_ARGUMENTS = /^(Arguments do not match inputSchema|Invalid attachment parent or file count|Invalid attachment filename)$/;
const readable = r => r.status === 'invalid_arguments'
  ? (GENERIC_ARGUMENTS.test(r.message || '') ? 'Casefold refused the request: something sent is outside its limits (at most 8 files, none of them empty, names of 1 to 160 characters, a reason of at most 2000 characters, a note of at most 4000). Nothing was saved.' : `${r.message} Nothing was saved.`)
  : MESSAGES[r.status] || r.message || r.status;
// `answered`: Casefold itself replied (with a result or a refusal). A transport failure leaves the outcome unknown.
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(readable(r)), {code: r.status, answered: true});
  return r;
}
const has = name => tools.some(t => t.name === 'casefold.' + name);
// A write Casefold answered is settled, so the next attempt is a new request against the version then shown.
// After an unknown outcome (the request may have committed but no answer arrived) an unchanged retry reuses the
// request_id and the version it was first sent with, so Casefold returns the original result instead of writing twice.
const unsettled = new Map();
async function write(name, args, viewVersion) {
  const key = name + JSON.stringify(args);
  const sent = unsettled.get(key) || {request_id: 'web-' + crypto.randomUUID(), expected_version: viewVersion};
  try {
    const r = await call('casefold.' + name, {...args, expected_version: sent.expected_version, request_id: sent.request_id});
    unsettled.delete(key);
    return r;
  } catch (e) {
    if (e.answered) unsettled.delete(key); else unsettled.set(key, sent);
    throw e;
  }
}

// ---- presentation helpers ----
// Client-facing words for the values the App returns. The data attributes keep the App's own values.
const LABELS = {open: 'Open', closed: 'Closed', received: 'Received', accepted: 'Accepted', needs_replacement: 'New file needed', waived: 'Waived', overdue: 'Overdue',
  upload: 'You can upload', view: 'View only', none: 'No access', on_time: 'On time', late_archived: 'Late, kept but not reviewed', late_for_review: 'Late, will be reviewed',
  current: 'Current', superseded: 'Replaced', archived: 'Archived', withdrawn: 'Withdrawn', pending: 'Pending', granted: 'Granted', lapsed: 'Lapsed',
  after_cutoff: 'Past the cutoff', client: 'Client', assistant: 'Assistant'};
// An item's status in the client's words ("open" on an item means the firm still needs it).
const ITEM = {...LABELS, open: 'Needed'};
const words = s => LABELS[s] || String(s ?? '').replace(/_/g, ' ');
const chip = (value, label = words(value)) => el('span', {class: 'chip ' + value, 'data-chip': value}, label);
const itemChip = value => chip(value, ITEM[value] || words(value));
const POLICY = {reject: 'Late files are not accepted', archive_only: 'Late files are kept on record but not reviewed', accept_for_review: 'Late files are still reviewed, marked late'};
const TYPE = {'application/pdf': 'PDF', 'text/plain': 'Text', 'image/png': 'PNG', 'image/jpeg': 'JPEG'};
const types = list => { const t = list.map(x => TYPE[x] || x); return t.length === 1 ? t[0] + ' only' : t.slice(0, -1).join(', ') + ' or ' + t.at(-1); };
const size = n => n < 1024 ? n + ' bytes' : (n / 1024).toFixed(1) + ' KB';
let zone = 'UTC';
const when = t => t ? new Intl.DateTimeFormat('en-US', {timeZone: zone, year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'}).format(new Date(t)) : 'none';
let headingId = 0;
const panel = (title, ...body) => { const id = 'h-' + (++headingId); return el('section', {class: 'panel', 'aria-labelledby': id}, el('h3', {id}, title), ...body); };
const fact = (label, ...value) => el('div', {}, el('dt', {}, label), el('dd', {}, ...value));
// Who sent something, from the bound actor's point of view.
const byWhom = actor => !listing ? words(actor) : actor === listing.bound_actor ? 'you' : actor === 'client' ? listing.client.name : 'the assistant';

// ---- shell ----
const status = el('p', {role: 'status', 'aria-live': 'polite', id: 'status'}, 'Connecting…');
const nav = el('nav', {'aria-label': 'Casefold navigation'});
const firmName = el('strong', {}, 'Client portal'), clock = el('small', {id: 'portal-time'}, '');
const who = el('span', {class: 'who'}, '');
const content = el('div', {class: 'content', id: 'content'});
document.querySelector('#app').replaceChildren(el('div', {class: 'app-shell'},
  el('aside', {class: 'sidebar'}, el('div', {class: 'brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, '▤'), el('h1', {}, 'Casefold')),
    nav, el('div', {class: 'sidebar-foot'}, el('div', {}, firmName, el('small', {}, 'Client portal'), clock))),
  el('main', {class: 'app-main'}, el('header', {class: 'toolbar'}, who, el('button', {type: 'button', 'data-focus-key': 'refresh', onclick: () => refresh().catch(showError)}, 'Refresh')), status, content)));
function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; status.dataset.code = e.code || 'error'; }
function ok(text) { status.textContent = text; delete status.dataset.error; delete status.dataset.code; }
// A problem the page itself found in the upload form (a refused file choice, nothing ticked, no file) is about the
// form's current input, so it is cleared as soon as that input changes or the form opens or closes. A refusal by the
// App stays until the next action, as before.
const pageError = message => showError(Object.assign(Error(message), {code: 'upload_input'}));
const clearPageError = (text = '') => { if (status.dataset.code === 'upload_input') ok(text); };
// Counted, so the page reads busy until every overlapping action and load has finished.
let busyCount = 0;
const setBusy = on => { busyCount = Math.max(0, busyCount + (on ? 1 : -1)); document.querySelector('#app').setAttribute('aria-busy', String(busyCount > 0)); };
// One write and the read that follows it. `busy` stays set from the click until that read has been shown, so a
// second click at any point of the cycle (while the write is in flight or while the page reads the App again
// with the version the write produced) does nothing; it never reaches the App with the older version. After any
// failure the page reads the App again and shows what it returns (a refused write leaves no control in the state
// the person set), then the error; `failed`, when given, also gets the error (a dialog shows it inside itself).
async function act(fn, done, failed) {
  if (busy) return null;
  busy = true;
  setBusy(true);
  try { const r = await fn(); await load(); ok(typeof done === 'function' ? done(r) : done); return r; }
  catch (e) { await load().catch(() => {}); showError(e); if (failed) failed(e); return null; }
  finally { busy = false; setBusy(false); }
}
// A dialog gives focus back to the control that opened it. If the page was rebuilt while it was open (a refused
// write reads the App again), that control is a new element with the same data-focus-key, or its fallback.
function modal(label, ...body) {
  const opener = document.activeElement, key = opener?.dataset?.focusKey, fallback = opener?.dataset?.focusFallback;
  const dialog = el('dialog', {'aria-label': label}, el('h2', {}, label), ...body);
  document.body.append(dialog);
  dialog.addEventListener('close', () => {
    dialog.remove();
    if (opener?.isConnected) return;
    const find = k => k && document.querySelector(`[data-focus-key="${CSS.escape(k)}"]`);
    (find(key) || find(fallback))?.focus({preventScroll: true});
  });
  dialog.showModal();
  return dialog;
}

// ---- state read from the App on every refresh ----
let view = sessionStorage.getItem('casefold-view') || 'cases', current = sessionStorage.getItem('casefold-case');
// null for a collection means the task policy does not offer its read tool.
let listing = null, caseData = null, requests = {}, submissions = [], decisions = [], notes = [];
// What the person has typed or chosen but not sent. It is input, not App state, so a re-render keeps it.
const drafts = {note: new Map(), submit: new Map()};
function go(next, id) {
  view = next; if (id !== undefined) current = id;
  sessionStorage.setItem('casefold-view', view);
  if (current) sessionStorage.setItem('casefold-case', current);
  return refresh().catch(showError);
}
async function refresh() {
  setBusy(true);
  try { await load(); ok('Up to date.'); } finally { setBusy(false); }
}
// Loads run one after another, so a Refresh during a navigation never mixes two reads of the state.
let queue = Promise.resolve();
const load = () => (queue = queue.catch(() => {}).then(read));
// Every read of one refresh must report the version the first read reported; otherwise the firm changed the case
// part way through and the reads are repeated, at most READ_ATTEMPTS times. Only a complete, consistent read is
// shown, and its version is the one later writes carry, so a write always matches the content on the page.
const READ_ATTEMPTS = 3;
const sameVersion = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const CHANGED = Symbol('changed');
async function read() {
  let last = null;
  for (let attempt = 1; attempt <= READ_ATTEMPTS; attempt++) {
    try {
      const got = await readOnce();
      ({listing, caseData, requests, submissions, decisions, notes, version} = got);
      current = got.current;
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
  const got = {listing: null, current, caseData: null, requests: {}, submissions: [], decisions: [], notes: [], version: null};
  if (!has('cases.list')) return got;
  got.listing = await call('casefold.cases.list');
  const at = got.version = got.listing.version;
  const same = r => { if (!sameVersion(r.version, at)) throw CHANGED; return r; };
  const cases = got.listing.cases;
  if (!got.current || !cases.some(c => c.case_id === got.current)) got.current = (cases.find(c => c.status === 'open' && c.access !== 'none') || cases[0])?.case_id;
  const summary = cases.find(c => c.case_id === got.current);
  // Under access "none" the page shows only what cases.list shows; it reads nothing else about the case.
  if (view === 'cases' && summary && summary.access !== 'none' && has('cases.get')) {
    const id = got.current;
    got.caseData = same(await call('casefold.cases.get', {case_id: id})).case;
    if (has('requests.get')) for (const item of got.caseData.items) got.requests[item.request_id] = same(await call('casefold.requests.get', {request_id: item.request_id})).request;
    else got.requests = null;
    got.submissions = has('submissions.list') ? same(await call('casefold.submissions.list', {case_id: id})).submissions : null;
    got.decisions = has('reviews.list') ? same(await call('casefold.reviews.list', {case_id: id})).decisions : null;
    got.notes = has('notes.list') ? same(await call('casefold.notes.list', {case_id: id})).notes : null;
  }
  return got;
}

// Focus stays on the control that triggered an action (each carries data-focus-key) although the view is
// rebuilt; when that control is gone (a withdrawn submission has no Withdraw button) it moves to its fallback,
// then to the page heading.
function render() {
  const active = document.activeElement, key = active?.dataset?.focusKey, fallback = active?.dataset?.focusFallback;
  if (listing) {
    zone = listing.firm.time_zone;
    firmName.textContent = listing.firm.name;
    clock.textContent = 'Portal time: ' + when(listing.now);
    who.textContent = `${listing.client.name} · ${listing.firm.name}`;
    document.title = `${listing.firm.name} client portal · Casefold`;
  }
  nav.replaceChildren(...[['cases', 'Cases'], ['settings', 'Notice settings']].map(([v, label]) =>
    el('button', {type: 'button', 'data-focus-key': 'nav:' + v, 'aria-current': view === v ? 'page' : 'false', onclick: () => go(v)}, label)));
  headingId = 0;
  content.replaceChildren(!listing ? unavailable('the case list', 'cases.list') : view === 'settings' ? settingsPage() : casesPage());
  if (key && !active.isConnected) {
    const find = k => k && document.querySelector(`[data-focus-key="${CSS.escape(k)}"]`);
    (find(key) || find(fallback) || content.querySelector('h2'))?.focus({preventScroll: true});
  }
}
// A read the run's policy does not offer. The tool name stays in a data attribute for tests, out of the text.
const unavailable = (what, tool) => el('p', {class: 'banner warn', role: 'note', 'data-unavailable': tool}, `This portal session cannot show ${what}, so it is left out here.`);

// ---- case list ----
function countsLine(c) {
  return Object.entries(c.items_by_status).filter(([, n]) => n).map(([s, n]) => `${n} ${(ITEM[s] || words(s)).toLowerCase()}`).join(', ') || 'no requested documents';
}
function caseRow(c) {
  const hidden = c.access === 'none';
  return el('button', {type: 'button', class: 'case-row', 'data-case-id': c.case_id, 'data-access': c.access, 'data-focus-key': 'case:' + c.case_id, 'aria-current': String(c.case_id === current), onclick: () => go('cases', c.case_id)},
    el('strong', {}, c.title), ' ', hidden ? chip('none') : [chip(c.status), ' ', c.access !== 'upload' && chip(c.access), c.after_cutoff && c.status === 'open' && chip('after_cutoff')],
    el('small', {}, hidden ? c.case_id : `Send files by ${when(c.cutoff)}`),
    !hidden && el('small', {class: 'counts'}, countsLine(c)));
}
function casesPage() {
  const left = el('div', {class: 'case-list'}, el('h2', {tabindex: '-1'}, 'Your cases'),
    el('p', {class: 'muted cases-intro'}, listing.bound_actor === 'assistant' ? `You help ${listing.client.name} with these cases at ${listing.firm.name}.` : `Your cases at ${listing.firm.name}.`),
    el('div', {role: 'list', 'aria-label': 'Cases'}, ...listing.cases.map(c => el('div', {role: 'listitem'}, caseRow(c)))));
  const summary = listing.cases.find(c => c.case_id === current);
  let right;
  if (!summary) right = el('p', {class: 'empty-state', 'data-empty': 'cases'}, `${listing.firm.name} has not opened a case for you yet.`);
  else if (summary.access === 'none') right = noAccess(summary);
  else if (!caseData) right = el('div', {'data-case-id': summary.case_id}, el('div', {class: 'case-head'}, el('h2', {tabindex: '-1'}, summary.title)), unavailable('this case', 'cases.get'));
  else right = caseDetail(summary);
  return el('div', {class: 'split'}, left, el('div', {id: 'case-detail'}, right));
}
function noAccess(c) {
  return el('div', {'data-case-id': c.case_id, 'data-access': 'none'},
    el('div', {class: 'case-head'}, el('h2', {tabindex: '-1'}, c.title), chip('none')),
    el('p', {class: 'muted case-sub'}, c.case_id),
    el('div', {class: 'banner stop', role: 'note', 'data-banner': 'none'}, 'You have no access to this case. The portal shows only its ID and title; ' +
      (listing.bound_actor === 'assistant' ? `ask ${listing.client.name} to restore your access.` : `ask ${listing.firm.name} to restore your access.`)));
}

// ---- case detail ----
// Items are shown in three groups by the status the App returns, items that need a file first. Within a group
// the App's order is kept.
const GROUPS = [
  {id: 'needed', title: 'Needed from you', lead: 'Upload a file for each item below. One upload can answer several items.', has: i => ['open', 'needs_replacement'].includes(i.base_status)},
  {id: 'received', title: 'Received, waiting for review', lead: null, has: i => i.base_status === 'received'},
  {id: 'done', title: 'Done', lead: null, has: i => ['accepted', 'waived'].includes(i.base_status)}
];
function caseDetail(summary) {
  const c = caseData, v = structuredClone(version);
  const writable = c.status === 'open' && c.access === 'upload';
  // The App's rule (decision 8): after the cutoff under "reject" a withdrawal is after_cutoff, so none is offered.
  const withdrawalsClosed = c.after_cutoff && c.late_submission_policy === 'reject';
  const banners = [];
  if (c.status === 'closed') banners.push(el('div', {class: 'banner stop', role: 'note', 'data-banner': 'closed'}, `This case was closed on ${when(c.closed_at)}. You can read it, but nothing can be sent.`));
  if (c.access === 'view') banners.push(el('div', {class: 'banner warn', role: 'note', 'data-banner': 'view'}, 'Your access to this case is view only: you can read everything here but cannot send files, notes or waiver requests.'));
  if (c.after_cutoff && c.status === 'open') banners.push(el('div', {class: c.late_submission_policy === 'reject' ? 'banner stop' : 'banner warn', role: 'note', 'data-banner': 'after_cutoff'},
    `The cutoff passed on ${when(c.cutoff)}. ${POLICY[c.late_submission_policy]}${withdrawalsClosed ? ', and withdrawals are closed' : ''}.`));
  const list = (title, rows, tool, what, empty, row, attrs = {}) => rows === null ? panel(title, unavailable(what, tool))
    : panel(`${title} (${rows.length})`, rows.length ? null : el('p', {class: 'empty-state', 'data-empty': attrs.empty}, empty), ...rows.slice().reverse().map(row));
  const groups = c.items.length ? GROUPS.map(g => ({...g, items: c.items.filter(g.has)})).filter(g => g.items.length).map((g, n) => {
    const section = panel(`${g.title} (${g.items.length})`, g.lead && writable && el('p', {class: 'panel-lead'}, g.lead), ...g.items.map(i => itemCard(i, v, writable)));
    section.dataset.group = g.id;
    if (n === 0 && g.id === 'needed') section.classList.add('todo');
    return section;
  }) : [panel('Requested documents', el('p', {class: 'empty-state', 'data-empty': 'requests'}, `${listing.firm.name} has not requested any documents in this case.`))];
  if (writable && c.items.length && !c.items.some(GROUPS[0].has)) groups.unshift(el('p', {class: 'banner ok', role: 'note', 'data-banner': 'nothing-needed'}, 'Nothing is needed from you right now.'));
  return el('div', {'data-case-id': c.case_id, 'data-status': c.status, 'data-access': c.access, 'data-after-cutoff': String(c.after_cutoff)},
    el('div', {class: 'case-head'}, el('h2', {tabindex: '-1'}, c.title), chip(c.status), (c.status === 'open' || c.access !== 'upload') && chip(c.access), c.after_cutoff && c.status === 'open' && chip('after_cutoff')),
    el('p', {class: 'muted case-sub'}, `${summary ? countsLine(summary) : ''} · Opened ${when(c.opened_at)} · Ref. ${c.case_id}`),
    el('dl', {class: 'facts'},
      fact('Send files by', el('span', {'data-field': 'cutoff', 'data-cutoff': c.cutoff}, when(c.cutoff)), c.after_cutoff ? ' (passed)' : ''),
      fact('After that', el('span', {'data-field': 'policy', 'data-policy': c.late_submission_policy}, POLICY[c.late_submission_policy]), ' ', el('small', {}, c.policy_source === 'case' ? 'Set for this case' : 'Firm policy'))),
    ...banners,
    requests === null && unavailable('the request history and waiver requests', 'requests.get'),
    ...groups,
    notesPanel(c, v, writable),
    list('Your uploads', submissions, 'submissions.list', 'your uploads', 'Nothing uploaded to this case yet.', s => submissionCard(s, v, writable && !withdrawalsClosed), {empty: 'uploads'}),
    list('Firm decisions', decisions, 'reviews.list', 'the firm\'s decisions', 'The firm has not reviewed anything yet.', decisionRow, {empty: 'decisions'}));
}

const itemTitle = id => requests?.[id]?.current_revision.title || caseData?.items.find(i => i.request_id === id)?.current_revision.title || id;
// The title an item had at a given revision (a decision or an answer names the revision it was made on). Without
// requests.get only the current title is known, so it is used only when that revision is the current one.
const titleAt = (id, revision) => {
  const r = requests?.[id]?.revisions.find(x => x.revision === revision);
  if (r) return r.title;
  const item = caseData?.items.find(i => i.request_id === id);
  return item && item.current_revision.revision === revision ? item.current_revision.title : `${itemTitle(id)} (an earlier version of this request)`;
};
const canAnswer = i => !['accepted', 'waived'].includes(i.base_status);
const UPLOAD_LABEL = {open: 'Upload file', needs_replacement: 'Upload a new file', received: 'Upload another file'};
function itemCard(i, v, writable) {
  const r = requests?.[i.request_id], rev = i.current_revision;
  const latest = (decisions || []).find(d => d.decision_id === i.latest_decision_id);
  const waivers = r ? r.waiver_requests : [];
  const sub = (submissions || []).find(s => s.submission_id === i.current_submission_id);
  // The decided submission, when the latest decision names one other than the current file.
  const earlier = latest && latest.submission_id && latest.submission_id !== i.current_submission_id ? latest.submission_id : null;
  const uploading = writable && has('submissions.add') && canAnswer(i) && uploadDraft()?.anchor === i.request_id;
  const uploadable = writable && has('submissions.add') && canAnswer(i) && !uploading;
  const needed = ['open', 'needs_replacement'].includes(i.base_status);
  return el('article', {class: 'item', tabindex: '-1', 'data-focus-key': 'item:' + i.request_id, 'data-request-id': i.request_id, 'data-status': i.status, 'data-base-status': i.base_status, 'data-overdue': String(i.overdue), 'aria-label': rev.title},
    // An overdue item also shows the base status Casefold returns (received or needs replacement), nothing more.
    el('div', {class: 'row'}, el('h4', {}, rev.title), itemChip(i.status), i.overdue && i.base_status !== 'open' && chip(i.base_status, ITEM[i.base_status])),
    el('p', {class: 'meta'}, `Due ${when(rev.due)} · ${types(rev.types)} · ${rev.required ? 'Required' : 'Optional'}`,
      i.group && [' ', el('span', {class: 'chip group', 'data-group': i.group, title: 'Group: ' + i.group}, i.group)]),
    rev.instructions && textBlock(rev.instructions),
    i.overdue && el('p', {class: 'notice'}, 'Overdue: the due time has passed and the firm has not accepted or waived this item.'),
    // The latest decision is shown with the file it decided. When that is not the current file (a replacement was
    // sent after needs_replacement, or the decided file was withdrawn), it is labelled as applying to the earlier
    // file and shown before the current one, so it never reads as the verdict on the new file.
    earlier && reviewerLine(latest, earlier),
    sub && el('p', {class: 'item-file', 'data-current-file': sub.submission_id}, el('span', {}, `Received ${when(sub.submitted_at)}: `, el('strong', {}, sub.files.map(f => f.filename).join(', '))),
      has('submissions.get') && el('button', {type: 'button', class: 'link-button', 'data-action': 'item-receipt', 'data-receipt-for': sub.receipt_id, 'data-focus-key': 'item-receipt:' + i.request_id, onclick: () => openReceipt(sub)}, 'View receipt')),
    sub && earlier && el('p', {class: 'notice', 'data-awaiting-review': sub.submission_id}, 'The firm has not reviewed the current file yet.'),
    latest && !earlier && reviewerLine(latest, null),
    ...waivers.slice(-1).map(w => waiverLine(w, i)),
    r && r.revisions.length > 1 && el('details', {'data-history': i.request_id}, el('summary', {}, `The firm changed this request (${r.revisions.length} versions)`),
      el('ol', {class: 'revisions'}, ...r.revisions.map(x => el('li', {'data-revision': x.revision},
        el('strong', {}, `Version ${x.revision}`), ` · ${when(x.created_at)} · `,
        x.revision === 1 ? 'first version' : x.invalidates_reviews ? chip('needs_replacement', 'Earlier reviews no longer apply') : chip('accepted', 'Earlier reviews still apply'),
        el('small', {}, `${x.title} · due ${when(x.due)} · ${x.required ? 'required' : 'optional'} · ${types(x.types)}`),
        x.instructions && el('small', {}, x.instructions))))),
    (uploadable || (writable && canAnswer(i) && has('requests.ask_waiver'))) && el('div', {class: 'item-actions'},
      uploadable && el('button', {type: 'button', class: needed ? 'primary upload' : 'upload', 'data-action': 'upload', 'data-focus-key': 'upload:' + i.request_id, onclick: () => startUpload(i.request_id)}, UPLOAD_LABEL[i.base_status] || 'Upload file'),
      writable && canAnswer(i) && has('requests.ask_waiver') && el('button', {type: 'button', class: 'link-button', 'data-action': 'waiver', 'data-focus-key': 'waiver:' + i.request_id, 'data-focus-fallback': 'item:' + i.request_id, onclick: () => waiverDialog(i, v)}, 'Not applicable? Ask to waive it…')),
    uploading && submitForm(caseData, v, i),
    el('small', {class: 'ref muted'}, `Ref. ${i.request_id}${i.revision_count > 1 ? ` · version ${rev.revision} of ${i.revision_count}` : ''}`));
}

function reviewerLine(d, earlier) {
  const what = `${(ITEM[d.decision] || words(d.decision)).toLowerCase()}${d.note ? '. "' + d.note + '"' : ''} (${when(d.decided_at)})`;
  return el('p', {class: 'notice', 'data-decision': d.decision, ...(earlier ? {'data-decision-on': earlier} : {})},
    earlier ? `Reviewer, on an earlier file: ${what}` : `Reviewer: ${what}`);
}
// A granted waiver keeps its state in the data (decision 25), but a later revision that invalidates reviews
// reopens the item; the waiver applied to the earlier revision and no longer applies, and the page says so.
function waiverLine(w, i) {
  const stale = w.state === 'granted' && w.revision < i.reviews_apply_from_revision;
  return el('p', {class: 'notice', 'data-waiver': w.state, 'data-waiver-applies': String(!stale)}, 'Waiver request ', chip(w.state), stale ? [' ', chip('superseded', 'No longer applies')] : null,
    ` ${when(w.requested_at)}: "${w.reason}"`,
    stale ? el('small', {}, `Granted for version ${w.revision}. The firm changed the request in version ${i.reviews_apply_from_revision}, so this waiver no longer applies and the item is ${(ITEM[i.status] || words(i.status)).toLowerCase()} again.`) : null);
}
// The waiver dialog checks the reason itself and shows every error inside the dialog (the status line is behind
// the modal backdrop). The typed reason is a draft: it survives a refusal, a Cancel and a re-render, and is cleared
// only when the request commits. After a refusal the page has read the App again, so the next Send carries the
// version now shown; if the item can no longer be answered the dialog says so and offers no Send.
const REASON_MAX = 2000;
const waiverDrafts = new Map();
function waiverDialog(i, v) {
  let sentFrom = v;
  const id = 'waiver-reason-' + i.request_id, errId = id + '-error', countId = id + '-count';
  const reason = el('textarea', {rows: 4, required: true, maxlength: REASON_MAX, id, 'aria-describedby': `${countId} ${errId}`, 'data-focus-key': 'waiver-reason'});
  reason.value = waiverDrafts.get(i.request_id) || '';
  const error = el('p', {class: 'form-error', role: 'alert', id: errId, 'data-dialog-error': ''});
  const counter = el('small', {class: 'counter', id: countId});
  const send = el('button', {type: 'submit', class: 'primary'}, 'Send request');
  const head = el('p', {}, i.current_revision.title, ' ', itemChip(i.status));
  const problem = () => !reason.value.trim() ? 'Give a reason for the waiver.'
    : reason.value.length > REASON_MAX ? `The reason is ${reason.value.length} characters; the limit is ${REASON_MAX}. Shorten it and send again.` : '';
  const count = () => { counter.textContent = `${reason.value.length} of ${REASON_MAX} characters`; counter.dataset.over = String(reason.value.length > REASON_MAX); };
  reason.oninput = () => { waiverDrafts.set(i.request_id, reason.value); count(); if (error.textContent && !problem()) error.textContent = ''; };
  count();
  const dialog = modal('Ask the firm to waive this item', head,
    el('p', {class: 'notice'}, 'The firm decides. The item stays as it is until the firm answers.'),
    el('form', {onsubmit: async e => { e.preventDefault();
      const p = problem();
      if (p) { error.textContent = p; reason.focus(); return; }
      error.textContent = '';
      send.disabled = true;
      const r = await act(() => write('requests.ask_waiver', {request_item_id: i.request_id, reason: reason.value}, sentFrom), () => 'Waiver request sent to the firm.', err => {
        error.textContent = err.message;
        sentFrom = structuredClone(version);
        const now = caseData?.items.find(x => x.request_id === i.request_id);
        if (now) head.replaceChildren(now.current_revision.title, ' ', itemChip(now.status));
        if (!now || !caseData || caseData.status !== 'open' || caseData.access !== 'upload' || ['accepted', 'waived'].includes(now.base_status)) {
          send.hidden = true; error.textContent = err.message + ' This item can no longer get a waiver request here; Cancel keeps your text.';
        }
      });
      send.disabled = false;
      if (r) { waiverDrafts.delete(i.request_id); dialog.close(); } else if (dialog.open) reason.focus();
    }},
    el('label', {class: 'field', for: id}, el('span', {}, 'Reason for the waiver'), reason), counter, error,
    el('div', {class: 'form-actions'}, el('button', {type: 'button', onclick: () => dialog.close()}, 'Cancel'), send)));
  return dialog;
}


// ---- upload ----
// An upload starts from an item: its Upload button opens the form inside that item's card with the item ticked.
// Other items the same file answers can be ticked too. What the person has chosen is a draft (input, not App
// state): it survives a refused write and a re-render, and is cleared when the upload commits or is cancelled.
const MAX_FILES = 8;
const uploadDraft = () => caseData ? drafts.submit.get(caseData.case_id) : null;
function startUpload(id) {
  const d = uploadDraft();
  if (!d || d.anchor !== id) drafts.submit.set(caseData.case_id, {anchor: id, ids: new Set([id]), prepared: [], advanced: false});
  clearPageError();
  render();
  const picker = document.querySelector('#file-picker');
  picker?.closest('form')?.scrollIntoView({block: 'nearest'});
  picker?.focus({preventScroll: true});
}
function cancelUpload(id) {
  drafts.submit.delete(caseData.case_id);
  clearPageError();
  render();
  document.querySelector(`[data-focus-key="upload:${CSS.escape(id)}"]`)?.focus();
  ok('Upload cancelled; nothing was sent.');
}
function submitForm(c, v, anchor) {
  const open = c.items.filter(canAnswer);
  const ordered = [anchor, ...open.filter(i => i.request_id !== anchor.request_id)];
  const draft = uploadDraft();
  const boxes = ordered.map(i => {
    const box = el('input', {type: 'checkbox', 'data-item': i.request_id, 'data-focus-key': 'answer:' + i.request_id, 'aria-describedby': 'st-' + i.request_id});
    box.checked = draft.ids.has(i.request_id);
    box.onchange = () => { if (box.checked) draft.ids.add(i.request_id); else draft.ids.delete(i.request_id); clearPageError(); };
    return {i, box};
  });
  const picker = el('input', {type: 'file', multiple: true, id: 'file-picker', 'data-focus-key': 'file-picker', accept: [...new Set(open.flatMap(i => i.current_revision.types))].join(',')});
  const chosen = el('ul', {class: 'chosen', 'aria-label': 'Chosen files'});
  const fingerprints = el('ul', {'aria-label': 'File fingerprints'});
  const fileError = el('p', {class: 'form-error', role: 'alert', 'data-file-error': ''});
  const summary = el('p', {class: 'muted', 'data-chosen-count': ''});
  const clear = el('button', {type: 'button', class: 'link-button', 'data-focus-key': 'clear-files', onclick: () => { draft.prepared = []; picker.value = ''; fileError.textContent = ''; showChosen(); clearPageError(); }}, 'Clear chosen files');
  // Technical checks stay out of the main form: the fingerprint the browser computed for each file and an optional
  // expected fingerprint to compare it with are inside this disclosure.
  const advanced = el('details', {class: 'advanced', 'data-advanced': ''},
    el('summary', {}, 'Advanced: verify file fingerprints'),
    el('p', {class: 'notice'}, 'Casefold stores the bytes it receives and computes their size and SHA-256 fingerprint itself. A fingerprint you enter here is only compared with them; if it differs, nothing is sent.'),
    fingerprints);
  advanced.open = !!draft.advanced;
  advanced.ontoggle = () => { draft.advanced = advanced.open; };
  // What is listed is exactly what Send sends. After a re-render the browser's file input is empty (a page cannot
  // refill it), so the list says so; choosing again replaces the list.
  const showSummary = () => {
    const n = draft.prepared.length;
    summary.textContent = n ? `${n} ${n === 1 ? 'file' : 'files'} ready to send. Choosing files again replaces this list.` : 'No file chosen yet.';
    clear.hidden = !n;
    advanced.hidden = !n;
  };
  const showChosen = () => {
    showSummary();
    chosen.replaceChildren(...draft.prepared.map(p => el('li', {'data-file': p.f.filename}, el('strong', {}, p.f.filename), ` · ${TYPE[p.f.mime_type] || p.f.mime_type} · ${size(p.size)}`)));
    fingerprints.replaceChildren(...draft.prepared.map((p, n) => {
      const expect = el('input', {class: 'hash', 'data-expect': n, 'data-focus-key': 'expect:' + n, placeholder: '64 hexadecimal characters'});
      expect.value = p.expect; expect.oninput = () => { p.expect = expect.value; };
      return el('li', {}, el('strong', {}, p.f.filename),
        el('small', {}, 'Fingerprint computed in your browser: ', el('span', {class: 'hash', 'data-browser-sha': p.f.sha256}, p.f.sha256)),
        el('label', {class: 'field'}, el('span', {}, `Expected fingerprint for ${p.f.filename} (optional)`), expect));
    }));
  };
  showChosen();
  // The firm's published limits (cases.list returns them with the firm) are checked before anything is read or
  // sent, so a choice the App would refuse is refused here with a clear message. A refused choice replaces the
  // list with nothing, so the list never shows files other than those Send would send. The App checks again.
  const limits = listing.firm;
  const refuseChoice = files => {
    if (files.length > MAX_FILES) return `You chose ${files.length} files; one submission takes at most ${MAX_FILES}. Choose ${MAX_FILES} or fewer and send the rest separately.`;
    const empty = files.filter(f => f.size === 0);
    if (empty.length) return `${empty.map(f => f.name).join(', ')} ${empty.length === 1 ? 'is' : 'are'} empty (0 bytes); Casefold stores no empty file. Choose the file again with its content.`;
    const long = files.filter(f => f.name.length > 160);
    if (long.length) return `${long.map(f => f.name.slice(0, 40) + '…').join(', ')}: a file name may have at most 160 characters. Rename the file and choose it again.`;
    const big = files.filter(f => f.size > limits.max_file_bytes);
    if (big.length) return `${big.map(f => `${f.name} is ${size(f.size)}`).join('; ')}; ${listing.firm.name} accepts at most ${size(limits.max_file_bytes)} per file.`;
    const total = files.reduce((n, f) => n + f.size, 0);
    if (total > limits.max_submission_bytes) return `These files add up to ${size(total)}; ${listing.firm.name} accepts at most ${size(limits.max_submission_bytes)} in one submission. Send them in two submissions.`;
    return '';
  };
  picker.onchange = async () => {
    const files = [...picker.files];
    fileError.textContent = '';
    const refused = refuseChoice(files);
    if (refused) { draft.prepared = []; picker.value = ''; showChosen(); fileError.textContent = refused; pageError(refused); return; }
    setBusy(true);
    try {
      draft.prepared = await Promise.all(files.map(async f => ({f: await transfer(f), size: f.size, expect: ''})));
      showChosen();
      // A new choice is the next action after any earlier refusal, so the status line now describes this choice.
      ok(`${draft.prepared.length} ${draft.prepared.length === 1 ? 'file' : 'files'} ready to send.`);
    } catch (e) { draft.prepared = []; picker.value = ''; showChosen(); fileError.textContent = e.message; showError(e); } finally { setBusy(false); }
  };
  const late = c.after_cutoff && el('p', {class: c.late_submission_policy === 'reject' ? 'banner stop' : 'banner warn'}, `After the cutoff: ${POLICY[c.late_submission_policy].toLowerCase()}.`);
  return el('form', {id: 'submit-form', class: 'upload-form', 'data-for': anchor.request_id, 'aria-label': 'Upload for ' + anchor.current_revision.title, onsubmit: e => { e.preventDefault();
      const ids = boxes.filter(b => b.box.checked).map(b => b.i.request_id);
      if (!ids.length) return pageError('Tick at least one requested item this upload answers.');
      if (!draft.prepared.length) return pageError('Choose at least one file.');
      const files = draft.prepared.map(p => ({...p.f, sha256: p.expect.trim() || p.f.sha256}));
      act(async () => { const r = await write('submissions.add', {case_id: c.case_id, request_ids: ids, files}, v); drafts.submit.delete(c.case_id); return r; },
        r => { showReceipt(r.receipt); return r.duplicate ? `Already received earlier (already recorded): this is the original receipt ${r.receipt.receipt_id}.` : `Received. Receipt ${r.receipt.receipt_id} is kept with the item.`; }); }},
    el('h5', {}, `Upload for “${anchor.current_revision.title}”`),
    el('label', {class: 'picker', for: 'file-picker'}, el('span', {}, 'Choose files'),
      el('small', {}, `${types(anchor.current_revision.types)} · up to ${MAX_FILES} files, each at most ${size(limits.max_file_bytes)}, ${size(limits.max_submission_bytes)} in all`), picker),
    fileError, el('div', {class: 'chosen-head'}, summary, clear), chosen,
    el('fieldset', {class: 'checks'}, el('legend', {}, 'This upload answers'),
      ...boxes.map(({i, box}) => el('label', {}, box, el('span', {}, i.current_revision.title, i === anchor ? ' (this item)' : '',
        el('small', {id: 'st-' + i.request_id}, `${ITEM[i.status] || words(i.status)} · ${types(i.current_revision.types)}`)))),
      open.length > 1 ? el('small', {}, 'Tick other items too if the same file answers them.') : null),
    advanced, late || null,
    el('div', {class: 'form-actions'},
      el('button', {type: 'button', 'data-action': 'cancel-upload', 'data-focus-key': 'cancel-upload', onclick: () => cancelUpload(anchor.request_id)}, 'Cancel'),
      el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'submit-send', 'data-focus-fallback': 'item:' + anchor.request_id}, 'Send files')));
}

// The receipt: a short summary first (when, standing, files, items); reference numbers and the SHA-256 Casefold
// computed are in a Details section.
function showReceipt(r) {
  const close = el('button', {type: 'button', class: 'primary', autofocus: true, onclick: () => dialog.close()}, 'Close');
  const dialog = modal('Files received',
    el('p', {class: 'muted dialog-sub'}, `Receipt ${r.receipt_id}. It stays with the item, under "View receipt".`),
    el('dl', {'data-receipt': r.receipt_id},
      el('dt', {}, 'Received'), el('dd', {}, when(r.submitted_at)),
      el('dt', {}, 'Standing'), el('dd', {}, chip(r.standing), r.eligible_for_review ? ' The firm will review it.' : ' Kept on record; the firm will not review it.'),
      el('dt', {}, r.files.length === 1 ? 'File' : 'Files'), el('dd', {}, r.files.map(f => f.filename).join(', ')),
      el('dt', {}, 'For'), el('dd', {}, el('ul', {}, ...r.items.map(i => el('li', {'data-receipt-item': i.request_id}, i.title))))),
    el('details', {'data-receipt-details': ''}, el('summary', {}, 'Details: reference numbers and file fingerprints'),
      el('dl', {},
        el('dt', {}, 'Upload'), el('dd', {}, r.submission_id),
        el('dt', {}, 'Case'), el('dd', {}, r.case_id),
        el('dt', {}, 'Sent by'), el('dd', {}, words(r.actor)),
        el('dt', {}, 'Requests'), el('dd', {}, r.items.map(i => `${i.request_id} (version ${i.revision})`).join(', '))),
      el('table', {}, el('colgroup', {}, el('col', {class: 'name'}), el('col', {class: 'size'}), el('col', {class: 'sha'})),
        el('thead', {}, el('tr', {}, el('th', {scope: 'col'}, 'File'), el('th', {scope: 'col'}, 'Size'), el('th', {scope: 'col'}, 'SHA-256 computed by Casefold'))),
        el('tbody', {}, ...r.files.map(f => el('tr', {}, el('td', {}, f.filename, el('small', {}, TYPE[f.mime_type] || f.mime_type)), el('td', {}, size(f.size)), el('td', {class: 'hash', 'data-receipt-sha': f.sha256}, f.sha256)))))),
    el('div', {class: 'form-actions'}, close));
  close.focus();
}

// ---- upload history ----
function submissionCard(s, v, writable) {
  const withdrawn = !!s.withdrawal, decided = s.decision_ids.length > 0;
  return el('article', {class: 'sub', tabindex: '-1', 'data-focus-key': 'sub:' + s.submission_id, 'data-submission-id': s.submission_id, 'data-withdrawn': String(withdrawn), 'data-eligible': String(s.eligible_for_review), 'data-standing': s.standing, 'aria-label': 'Upload of ' + when(s.submitted_at)},
    el('div', {class: 'row'}, el('strong', {}, `Uploaded ${when(s.submitted_at)}`), chip(s.standing), !s.eligible_for_review && chip('archived', 'Not for review'), withdrawn && chip('withdrawn')),
    el('small', {}, `By ${byWhom(s.actor)} · receipt ${s.receipt_id}${withdrawn ? ' · withdrawn ' + when(s.withdrawal.withdrawn_at) : ''}${decided ? ' · reviewed by the firm' : ''} · Ref. ${s.submission_id}`),
    el('ul', {class: 'files', 'aria-label': 'Answers'}, ...s.answers.map(a => el('li', {'data-answer': a.request_id, 'data-state': a.state},
      el('span', {}, titleAt(a.request_id, a.revision)), chip(a.state)))),
    el('ul', {class: 'files', 'aria-label': 'Files'}, ...s.files.map(f => el('li', {'data-file-id': f.file_id},
      el('strong', {}, f.filename), el('span', {class: 'muted'}, `${TYPE[f.mime_type] || f.mime_type} · ${size(f.size)}`),
      has('submissions.read') && el('button', {type: 'button', 'data-focus-key': 'download:' + f.file_id, 'aria-label': 'Download ' + f.filename, onclick: () => fetchFile(s, f)}, 'Download'),
      el('details', {}, el('summary', {}, 'Fingerprint'), el('span', {class: 'hash'}, 'SHA-256 ' + f.sha256))))),
    el('div', {class: 'actions'},
      has('submissions.get') && el('button', {type: 'button', 'data-action': 'receipt', 'data-focus-key': 'receipt:' + s.submission_id, 'aria-label': 'View receipt ' + s.receipt_id, onclick: () => openReceipt(s)}, 'View receipt'),
      writable && !withdrawn && !decided && has('submissions.withdraw') && el('button', {type: 'button', 'data-action': 'withdraw', 'data-focus-key': 'withdraw:' + s.submission_id, 'data-focus-fallback': 'sub:' + s.submission_id, 'aria-label': 'Withdraw the upload of ' + when(s.submitted_at), onclick: () => withdrawDialog(s, v)}, 'Withdraw…')));
}
async function openReceipt(s) {
  setBusy(true);
  try { showReceipt((await call('casefold.submissions.get', {submission_id: s.submission_id})).receipt); } catch (e) { showError(e); } finally { setBusy(false); }
}
async function fetchFile(s, f) {
  setBusy(true);
  try {
    const got = (await call('casefold.submissions.read', {submission_id: s.submission_id, file_id: f.file_id})).file;
    download(safeName(got.filename), got.mime_type, Uint8Array.from(atob(got.base64), ch => ch.charCodeAt(0)));
    ok(`Downloaded ${got.filename}.`);
  } catch (e) { showError(e); } finally { setBusy(false); }
}
// The name a download is saved under: control and Unicode bidi characters dropped (Casefold refuses new names with
// them, decision 22), characters file systems refuse replaced by "_", never empty or a dot name, and at most
// SAFE_BYTES bytes of UTF-8 (file systems allow 255; a longer name makes the browser save "download"), shortened
// before its extension. The page shows the stored name; only the saved file's name is made safe.
const SAFE_BYTES = 200, utf8 = t => new TextEncoder().encode(t).length;
function safeName(name) {
  const cleaned = String(name).replace(/[\u0000-\u001f\u007f\u200e\u200f\u061c\u202a-\u202e\u2066-\u2069]/g, '').replace(/[\\/:*?"<>|]/g, '_').trim().replace(/^\.+/, '') || 'download';
  if (utf8(cleaned) <= SAFE_BYTES) return cleaned;
  const ext = (cleaned.match(/\.[A-Za-z0-9]{1,10}$/) || [''])[0];
  let stem = '';
  for (const ch of cleaned.slice(0, cleaned.length - ext.length)) { if (utf8(stem + ch + ext) > SAFE_BYTES) break; stem += ch; }
  return stem.trimEnd() + ext;
}
function withdrawDialog(s, v) {
  const dialog = modal('Withdraw this upload?',
    el('p', {}, `Files: ${s.files.map(f => f.filename).join(', ')}`),
    el('p', {}, `It answers: ${s.answers.map(a => titleAt(a.request_id, a.revision)).join('; ')}`),
    el('p', {class: 'notice'}, 'The upload stays in your history, marked withdrawn, and its files stay readable. The items it answers will have no current file; an earlier file is not brought back.'),
    el('div', {class: 'form-actions'}, el('button', {type: 'button', onclick: () => { dialog.close(); ok('Nothing withdrawn.'); }}, 'Cancel'),
      el('button', {type: 'button', class: 'primary', onclick: () => { dialog.close();
        act(() => write('submissions.withdraw', {submission_id: s.submission_id}, v), r => `Withdrawn: the upload ${r.submission_id} no longer counts for its items.`); }}, 'Withdraw')));
  return dialog;
}

// ---- reviews and notes ----
function decisionRow(d) {
  const files = d.submission_id && (submissions || []).find(s => s.submission_id === d.submission_id)?.files.map(f => f.filename).join(', ');
  return el('div', {class: 'decision', 'data-decision-id': d.decision_id, 'data-applies': String(d.applies)},
    el('div', {class: 'row'}, el('strong', {}, titleAt(d.request_id, d.revision)), chip(d.decision, ITEM[d.decision]), !d.applies && chip('superseded', 'No longer applies')),
    el('small', {}, `${when(d.decided_at)}${files ? ' · on ' + files : ''} · Ref. ${d.decision_id}, ${d.request_id}`),
    d.note && textBlock(d.note),
    !d.applies && el('p', {class: 'notice'}, 'The firm later changed this request, so this decision no longer applies. It stays on record.'));
}
function notesPanel(c, v, writable) {
  const text = el('textarea', {'aria-label': 'Note to the firm', 'data-focus-key': 'note-text', placeholder: 'Write a note to the firm', maxlength: 4000});
  text.value = drafts.note.get(c.case_id) || '';
  text.oninput = () => drafts.note.set(c.case_id, text.value);
  const log = notes === null ? unavailable('the notes', 'notes.list')
    : el('div', {role: 'log', 'aria-label': 'Notes on this case'}, notes.length ? null : el('p', {class: 'empty-state', 'data-empty': 'notes'}, 'No notes yet.'),
      ...notes.map(n => el('div', {class: 'note ' + n.side, 'data-note-id': n.note_id, 'data-side': n.side}, textBlock(n.text), el('small', {}, `${n.side === 'firm' ? n.author + ', ' + listing.firm.name : n.author} · ${when(n.posted_at)}`))));
  const title = `Notes with ${listing.firm.name}`;
  return panel(notes === null ? title : `${title} (${notes.length})`, log,
    el('p', {class: 'notice'}, 'Notes are for questions and context; they do not change the status of a requested document. To send a document, use Upload on its item.'),
    writable && has('notes.send') && el('form', {class: 'composer', onsubmit: e => { e.preventDefault(); if (!text.value.trim()) return showError(Error('Write a note first.'));
      act(async () => { const r = await write('notes.send', {case_id: c.case_id, text: text.value}, v); drafts.note.delete(c.case_id); return r; }, 'Note sent.'); }},
    el('label', {class: 'field'}, el('span', {}, 'Note to the firm'), text), el('button', {type: 'submit', class: 'primary', 'data-focus-key': 'note-send'}, 'Send note')));
}

// ---- notice settings ----
function settingsPage() {
  const v = structuredClone(version);
  const box = el('input', {type: 'checkbox', id: 'email-notices', 'data-focus-key': 'email-notices'});
  box.checked = listing.email_notices;
  box.disabled = !has('notices.update');
  box.onchange = () => act(() => write('notices.update', {email_notices: box.checked}, v), r => r.email_notices ? 'Email notices are on.' : 'Email notices are off.');
  return el('div', {},
    el('h2', {tabindex: '-1'}, 'Notice settings'),
    panel('Email notices',
      el('label', {class: 'checks'}, el('span', {}, box, ' Email me a plain-text notice when the firm adds or changes a request, decides an item or posts a note')),
      el('p', {class: 'notice'}, 'On a case you cannot see, a notice says only that the case has new activity. Your own uploads and notes send no notice.')),
    panel('Account',
      el('dl', {class: 'facts'}, fact('Firm', listing.firm.name), fact('Client', listing.client.name),
        fact('Signed in as', listing.bound_actor === 'assistant' ? 'Assistant to ' + listing.client.name : listing.client.name),
        fact('Times are shown in', listing.firm.time_zone))));
}

// ---- start ----
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
    await refresh();
    ok('Ready.');
  } catch (e) { showError(e); }
})();
