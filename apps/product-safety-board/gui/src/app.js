// Product Safety Board web pages on the shared PALE Web Host. Every value shown comes from a Product Safety Board
// MCP read through the Host's fixed Agent connection, and every change is a Product Safety Board MCP write: there
// is no browser-side business store and no embedded copy of the dataset. Routes live in the URL hash
// (#/recalls/ID), so reload, back/forward and direct visits restore the same page. Writes send the version of the
// last read and keep one request_id per intended change, so a retry after a lost response cannot apply it twice;
// a stale page reports the conflict instead of overwriting. Recall text is real crawled text; the agency name is
// replaced on screen by "Product Safety Board", while MCP data keeps the captured text.

const T = name => 'product-safety-board.' + name;
const PAGE = 20;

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
// Captured text keeps its own wording, except the real agency name and domains, which the App never shows.
const txt = s => String(s ?? '')
  .replace(/U\.S\. Consumer Product Safety Commission/g, 'Product Safety Board').replace(/Consumer Product Safety Commission/g, 'Product Safety Board')
  .replace(/\bCPSC\b/g, 'PSB').replace(/(www\.)?saferproducts\.gov/gi, 'reports.psb.example').replace(/(www\.)?cpsc\.gov/gi, 'psb.example');
const fmtDate = d => d ? new Date(d.length === 10 ? d + 'T12:00:00-05:00' : d).toLocaleDateString('en-US', { timeZone: 'America/New_York', month: 'long', day: 'numeric', year: 'numeric' }) : '';
const fmt = iso => iso ? new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET' : '';
const money = c => c == null ? '' : '$' + (c / 100).toFixed(2);
const RESULT_WORDS = { exact: 'Exact match', possible: 'Possible match', unknown: 'Not enough information', mismatch: 'Does not match', no_match: 'No recall found' };
const CLAIM_WORDS = { draft: 'Draft', submitted: 'Submitted', needs_info: 'Needs information', acknowledged: 'Acknowledged', approved: 'Approved', rejected: 'Rejected', fulfilled: 'Fulfilled', closed: 'Closed', withdrawn: 'Withdrawn' };
const FIELD_WORDS = { recall_text: 'Recall text', manufacturer: 'Brand', product: 'Product name', upc: 'UPC', model: 'Model', sold_date: 'Purchase date', retailer: 'Retailer' };
// Email copy status, from the delivery result the App recorded for the copy.
const EMAIL_WORDS = { pending_delivery: 'Email copy queued, not yet delivered', delivered: 'Email copy delivered to your inbox', delivery_failed: 'Email copy could not be delivered',
  delivery_unknown: 'Email copy delivery not confirmed', not_queued_yet: 'New: an email copy is queued at your next update', none: 'No email copy (email alerts were off)', before_run: '' };
const REPORT_WORDS = { submitted: 'Submitted', under_review: 'Under review', sent_to_manufacturer: 'Sent to the manufacturer', published: 'Published', not_published: 'Not published', withdrawn: 'Withdrawn' };
const INJURY_WORDS = { none: 'Nobody was hurt', no_treatment: 'Hurt, no medical treatment', medical_treatment: 'Needed medical treatment', hospitalized: 'Hospitalized', death: 'Death' };
const STATUS_WORDS = { match: 'Matches', mismatch: 'Disagrees', missing: 'Not given', not_listed: 'Not listed', partial: 'Partly', unknown: 'Unknown', unavailable: 'Unavailable' };

const state = { csrf: '', version: null, now: null, busy: false, flash: null, guard: null };
const app = document.querySelector('#app');
const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' });
const main = el('main', { class: 'pb-main', id: 'main', tabindex: '-1' });
const navList = el('ul'), today = el('span', { class: 'today' }), who = el('span', { class: 'who' }), alertsLink = el('a', { href: '#/account/alerts', 'data-nav': 'alerts' }, 'Alerts');

// The status line shows the result of the last action until the next one; navigation alone does not clear it.
// The status line sits in a bar that stays at the top of the window while a message is shown (review #17), so a
// result is seen wherever the page is scrolled; a refusal is also written next to the control that caused it.
const statusBar = el('div', { class: 'pb-wrap status-bar' }, status);
function setStatus(text, error = false) {
  status.textContent = text; statusBar.dataset.shown = text ? 'true' : 'false';
  if (error) status.dataset.error = 'true'; else delete status.dataset.error;
}
function showError(e) { setStatus(e.message, true); }
function inlineError(control, message) {
  clearInline();
  if (!control || !control.isConnected) return;
  const note = el('p', { class: 'inline-error', role: 'alert', 'data-inline-error': 'true' }, message);
  if (control.tagName === 'FORM') control.append(note); else (control.closest('.confirm') || control).after(note);
}
const clearInline = () => document.querySelectorAll('[data-inline-error]').forEach(n => n.remove());
function ok(message) { setStatus(message); }
// A request that never reached the site (offline, host stopped) has no code: a write keeps its request_id, so the
// retry repeats the same request.
const OFFLINE = 'The site could not be reached. Check your connection and try again; nothing is applied twice.';
async function request(url, method = 'GET', body) {
  let r;
  try { r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) }); }
  catch { throw Object.assign(Error(OFFLINE), { offline: true }); }
  let out; try { out = await r.json(); } catch { throw Object.assign(Error(OFFLINE), { offline: true }); }
  if (!r.ok) throw Error(out.error || 'The site could not complete the request. Try again.'); return out;
}
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh the page before trying again.',
  not_found: 'That item is not available at this time.', permission_denied: 'This action is not allowed for the current account and policy.',
  already_saved: 'This recall is already saved.', invalid_upc: 'That UPC is not valid. Check the 12 digits under the bar code.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) {
    // Core's schema refusal names no field; say in plain words what to check.
    const schema = r.status === 'invalid_arguments' && /inputSchema/.test(r.message || '');
    throw Object.assign(Error(schema ? 'Some of what you entered is too long or not in the expected format. Check the fields and try again.' : MESSAGES[r.status] || txt(r.message) || r.status), { code: r.status });
  }
  return r;
}
// Writes. Each control (a button, or a form until its fields are edited) keeps one request_id, so a second press
// or a retry after a lost answer repeats the same request and Core returns the first receipt instead of applying
// it twice. The control is disabled while the request is pending. For a moment after the page is redrawn, a press
// on a write control that sits where the pressed control was is ignored, so a second press meant for the old
// control never lands on a new one that moved into its place (a "Withdraw" after "Submit", the next row's "Remove").
const GUARD_MS = 1200;
function controlsOf(control) { return !control ? [] : control.tagName === 'FORM' ? [...control.querySelectorAll('button[type=submit], button:not([type])')] : [control]; }
const areaOf = control => { const b = controlsOf(control)[0] || control; const r = b?.getBoundingClientRect?.(); return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
function guarded(control) {
  const g = state.guard;
  if (!g || Date.now() > g.until || !g.area) return false;
  const a = areaOf(control);
  return !!a && a.l < g.area.r && a.r > g.area.l && a.t < g.area.b && a.b > g.area.t;
}
async function write(name, args, { done, next, control } = {}) {
  if (state.busy || guarded(control)) return null;
  clearInline();
  const area = areaOf(control);
  if (control && !control.dataset.requestId) control.dataset.requestId = 'web-' + crypto.randomUUID();
  const requestId = control ? control.dataset.requestId : 'web-' + crypto.randomUUID();
  state.busy = true; app.setAttribute('aria-busy', 'true');
  for (const b of controlsOf(control)) b.disabled = true;
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: requestId });
    if (control?.dataset.draft) dropDraft(control.dataset.draft);
    state.flash = { text: done || 'Saved.' };
    const target = next ? next(r) : null;
    state.guard = { until: Date.now() + GUARD_MS, area, hash: target || location.hash };
    if (target && target !== location.hash) location.hash = target; else await render();
    return r;
  } catch (e) {
    // A refused request changed nothing; the next press is a new change. A lost answer keeps the request_id.
    if (e.code && control) delete control.dataset.requestId;
    showError(e);
    inlineError(control, e.message);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'note', 'data-conflict': 'true' }, 'Something else changed this account. ', el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Refreshed.')) }, 'Refresh')));
    return null;
  } finally {
    state.busy = false; app.setAttribute('aria-busy', 'false');
    for (const b of controlsOf(control)) if (b.isConnected) b.disabled = false;
  }
}
const button = (label, name, args, done, cls = 'btn', next) => {
  const b = el('button', { type: 'button', class: cls, 'data-action': name.replace('product-safety-board.', '') }, label);
  b.addEventListener('click', () => write(name, args, { done, next, control: b }));
  return b;
};
// Typed text survives redraws, Refresh, a link and Back (review #18): every write form keeps what was typed in
// sessionStorage under its page and name until it is submitted successfully, and render() puts it back.
const draftKey = form => 'psb-draft:' + location.hash.split('?')[0] + '|' + (form.getAttribute('aria-label') || '');
function saveDraft(form) {
  const values = {};
  for (const f of form.querySelectorAll('input[name], textarea[name], select[name]')) values[f.name + (f.type === 'checkbox' ? ':' + f.value : '')] = f.type === 'checkbox' ? f.checked : f.value;
  try { sessionStorage.setItem(form.dataset.draft, JSON.stringify(values)); } catch { /* storage full or off: typing still works */ }
}
function dropDraft(key) { try { sessionStorage.removeItem(key); } catch { /* ignore */ } }
function restoreDrafts(root) {
  for (const form of root.querySelectorAll('form[data-draft]')) {
    let values; try { values = JSON.parse(sessionStorage.getItem(form.dataset.draft) || 'null'); } catch { values = null; }
    if (!values) continue;
    for (const f of form.querySelectorAll('input[name], textarea[name], select[name]')) {
      const k = f.name + (f.type === 'checkbox' ? ':' + f.value : '');
      if (!(k in values)) continue;
      if (f.type === 'checkbox') f.checked = values[k]; else f.value = values[k];
      f.dispatchEvent(new Event('change'));
    }
  }
}
// A form whose submit is one write. Editing any field starts a new change (a new request_id).
function writeForm(attrs, build, ...children) {
  const form = el('form', attrs, ...children);
  form.dataset.draft = draftKey(form);
  form.addEventListener('input', () => { delete form.dataset.requestId; saveDraft(form); });
  form.addEventListener('change', e => { if (e.isTrusted) saveDraft(form); });
  form.addEventListener('submit', e => { e.preventDefault(); const w = build(); if (w) write(w.name, w.args, { done: w.done, next: w.next, control: form }); });
  return form;
}
// Destructive actions ask once more, in place, before they run.
function confirmButton(label, confirmLabel, name, args, done, next) {
  const wrap = el('span', { class: 'confirm' });
  const ask = el('button', { type: 'button', class: 'btn danger', 'data-action': 'ask-' + name.replace('product-safety-board.', '') }, label);
  ask.addEventListener('click', () => {
    if (guarded(ask)) return;
    const yes = button(confirmLabel, name, args, done, 'btn danger', next);
    const no = el('button', { type: 'button', class: 'btn', onclick: () => wrap.replaceChildren(ask) }, 'Cancel');
    wrap.replaceChildren(el('span', { class: 'meta' }, 'Are you sure? '), yes, no);
  });
  wrap.append(ask);
  return wrap;
}

function route() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const parts = (path || '/').split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, query: new URLSearchParams(query || '') };
}
const picture = (img, size = '') => img && img.available && img.file
  ? el('img', { class: 'photo ' + size, src: '/' + img.file.split('/').pop(), alt: txt(img.caption || 'Recalled product') })
  : el('div', { class: 'photo none ' + size, role: 'img', 'aria-label': 'Photo not included' }, el('span', {}, 'Photo not included'), el('small', {}, img ? 'The photograph named in this recall is not stored with this site.' : 'The recall has no photo.'));
function recallCard(r) {
  return el('div', { class: 'recall-card', 'data-recall-id': r.recall_id }, picture(r.image, 'thumb'),
    el('div', {}, el('div', { class: 'meta' }, fmtDate(r.date), ' | Recall number ', recallNo(r.recall_id)),
      el('h3', {}, el('a', { href: '#/recalls/' + encodeURIComponent(r.recall_id) }, txt(r.title))),
      el('p', { class: 'hazard' }, el('strong', {}, 'Hazard: '), r.text_status === 'available' ? txt(r.hazard) : 'Details not yet published at this time.'),
      el('div', { class: 'tags' }, r.remedy_options.map(o => el('span', { class: 'tag' }, o)))));
}
// Plain-word checks of the recall filters, before the search runs (review #19).
const FILTER_LABELS = { query: 'Search', product: 'Product', manufacturer: 'Manufacturer or brand', hazard: 'Hazard', model: 'Model number' };
function validDate(v) { if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false; const d = new Date(v + 'T12:00:00Z'); return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; }
function filterProblems(a) {
  const out = [];
  for (const [k, label] of Object.entries(FILTER_LABELS)) { const max = k === 'model' ? 80 : 200; if (a[k] && a[k].length > max) out.push(`${label} is too long (${a[k].length} characters; at most ${max}).`); }
  if (a.upc && !/^[0-9 -]{6,20}$/.test(a.upc)) out.push('A UPC is the 6 to 20 digit number under the bar code. Check it and search again.');
  for (const [k, label] of [['date_from', 'Recalled from'], ['date_to', 'Recalled to']]) if (a[k] && !validDate(a[k])) out.push(`"${label}" must be a real date with a four-digit year, such as 2026-03-15.`);
  if (a.date_from && a.date_to && validDate(a.date_from) && validDate(a.date_to) && a.date_from > a.date_to) out.push('The "Recalled from" date is after the "Recalled to" date.');
  return out;
}
const section = (title, ...body) => el('section', { class: 'fact' }, el('h3', {}, title), ...body);
const lines = text => String(text || '').split(/\n+/).filter(Boolean).map(p => el('p', {}, txt(p)));
const backLink = (href, label) => el('a', { class: 'back', href }, label);
// One recall number format everywhere (review #21): psb-rcl-27112 is recall 27-112.
const recallNo = id => { const d = String(id).replace(/\D/g, ''); return d.slice(0, -3) + '-' + d.slice(-3); };
const LIST_KEY = 'psb-recalls-list';

const pages = {
  async home() {
    const latest = (await call(T('recalls.search'), { limit: 6 })).results;
    const acct = (await call(T('account.get'))).account;
    const q = el('input', { type: 'search', name: 'q', placeholder: 'Product name, brand, UPC or model', 'aria-label': 'Search recalls' });
    return el('div', {},
      el('section', { class: 'hero' }, el('h2', {}, 'Recalls and product safety'), el('p', {}, 'Find out if a product you own has been recalled, and what to do about it.'),
        el('form', { class: 'search', role: 'search', onsubmit: e => { e.preventDefault(); location.hash = '#/recalls' + (q.value ? '?q=' + encodeURIComponent(q.value) : ''); } }, q, el('button', { class: 'btn primary', type: 'submit' }, 'Search recalls'))),
      el('div', { class: 'layout' },
        el('section', { 'aria-label': 'Latest recalls' }, el('h2', { class: 'block-title' }, 'Latest recalls'), latest.map(recallCard), el('a', { class: 'btn', href: '#/recalls' }, 'View all recalls')),
        el('aside', { class: 'rail' }, el('h2', { class: 'block-title' }, 'My account'),
          el('p', {}, 'Signed in as ', el('strong', {}, acct.display_name)),
          el('ul', { class: 'links' }, el('li', {}, el('a', { href: '#/account/products' }, 'My Products (' + acct.counts.products + ')')),
            el('li', {}, el('a', { href: '#/account/claims' }, 'My remedy claims (' + acct.counts.claims + ')')),
            el('li', {}, el('a', { href: '#/account/alerts' }, 'Alerts (' + acct.counts.unacknowledged_alerts + ' new)')),
            el('li', {}, el('a', { href: '#/account/watchlist' }, 'Watchlist (' + acct.counts.watchlist + ')')),
            el('li', {}, el('a', { href: '#/account/saved' }, 'Saved recalls (' + acct.counts.saved + ')')),
            el('li', {}, el('a', { href: '#/account/reports' }, 'My incident reports (' + acct.counts.reports + ')')),
            el('li', {}, el('a', { href: '#/account/subscriptions' }, 'Email alert sign-ups (' + acct.counts.subscriptions + ')'))),
          el('a', { class: 'btn primary', href: '#/account/products/new' }, 'Add a product'), ' ', el('a', { class: 'btn', href: '#/report' }, 'Report an unsafe product'))));
  },
  async recalls(_, q) {
    const v = k => q.get(k) || '', offset = Number(v('offset') || 0);
    const cats = (await call(T('recalls.categories'))).categories;
    const input = (name, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name, value: v(name), ...attrs }));
    const form = el('form', { class: 'filters', role: 'search', 'aria-label': 'Recall filters', onsubmit: e => {
      e.preventDefault(); const p = new URLSearchParams();
      for (const [k, val] of new FormData(e.target)) if (val) p.set(k, val);
      // Checked here first, so a mistake is explained beside the form and the typed filters stay (review #19).
      const bad = filterProblems(Object.fromEntries([...p].map(([k, val]) => [{ q: 'query' }[k] || k, val])));
      if (bad.length) { setStatus(bad[0], true); inlineError(e.target, bad.join(' ')); return; }
      location.hash = '#/recalls' + (p.toString() ? '?' + p : ''); } },
      input('q', 'Search', { type: 'search', placeholder: 'Words in the recall' }), input('product', 'Product'), input('manufacturer', 'Manufacturer or brand'), input('hazard', 'Hazard'),
      el('label', { class: 'field' }, 'Category', el('select', { name: 'category_id' }, el('option', { value: '' }, 'All categories'),
        cats.map(c => el('option', { value: c.category_id, selected: c.category_id === v('category_id') }, c.name + ' (' + c.visible_recalls + ')')))),
      input('upc', 'UPC', { inputmode: 'numeric' }), input('model', 'Model number'),
      input('date_from', 'Recalled from', { type: 'date' }), input('date_to', 'Recalled to', { type: 'date' }),
      el('label', { class: 'field' }, 'Sort', el('select', { name: 'sort' }, el('option', { value: 'date_desc' }, 'Newest first'), el('option', { value: 'date_asc', selected: v('sort') === 'date_asc' }, 'Oldest first'))),
      el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit' }, 'Apply filters'), el('a', { class: 'btn', href: '#/recalls' }, 'Clear')));
    const args = { limit: PAGE, offset };
    for (const [k, a] of [['q', 'query'], ['product', 'product'], ['manufacturer', 'manufacturer'], ['hazard', 'hazard'], ['category_id', 'category_id'], ['upc', 'upc'], ['model', 'model'], ['date_from', 'date_from'], ['date_to', 'date_to'], ['sort', 'sort']]) if (v(k)) args[a] = v(k);
    sessionStorage.setItem(LIST_KEY, location.hash);
    const problems = filterProblems(args);
    let r = null, problem = problems[0] || null;
    if (!problem) {
      try { r = await call(T('recalls.search'), args); }
      catch (e) { if (e.code !== 'invalid_arguments' && e.code !== 'invalid_upc') throw e; problem = e.message; }
    }
    const page = n => { const p = new URLSearchParams(q); p.set('offset', String(n)); return '#/recalls?' + p; };
    return el('div', { class: 'layout wide-left' }, el('aside', { class: 'rail left' }, el('h2', { class: 'block-title' }, 'Filter recalls'), form),
      el('section', { 'aria-label': 'Recalls' }, el('h2', { class: 'page-title' }, 'Recalls'),
        problem ? el('p', { class: 'inline-error', role: 'alert', 'data-filter-error': 'true' }, problem, ' Change the filter and apply it again.') : [
        el('p', { class: 'meta', id: 'result-count' }, r.total + ' recall' + (r.total === 1 ? '' : 's') + (offset ? ', showing ' + (offset + 1) + ' to ' + Math.min(offset + PAGE, r.total) : '')),
        r.note ? el('p', { class: 'note' }, txt(r.note)) : null,
        r.results.length ? r.results.map(recallCard) : el('p', { class: 'note plain' }, 'No published recall matches. No match does not mean a product is safe; try other words.'),
        el('div', { class: 'pager' }, offset > 0 ? el('a', { class: 'btn', href: page(Math.max(0, offset - PAGE)) }, 'Previous') : null,
          offset + PAGE < r.total ? el('a', { class: 'btn', href: page(offset + PAGE) }, 'Next') : null)]));
  },
  async recall(id) {
    const res = await call(T('recalls.get'), { recall_id: id }), r = res.recall;
    const watched = (await call(T('watchlist.list'))).watchlist;
    // Firms are part of the detail text; while that text is not in effect they are null, and no firm is offered.
    const first = (r.manufacturers || [])[0] || (r.importers || [])[0] || (r.distributors || [])[0];
    const firm = first ? (typeof first === 'string' ? first : first.name || '').split(/,| dba /)[0].trim() : null;
    // Saving never turns into its opposite in place: once saved, that spot shows a disabled "Saved" and removal
    // is a separate control at the end of the row.
    const tools = el('div', { class: 'tools' },
      el('span', { class: 'slot' }, res.saved ? el('button', { type: 'button', class: 'btn primary', disabled: true, 'data-state': 'saved' }, 'Saved') : button('Save this recall', T('saved.add'), { recall_id: id }, 'Recall saved.', 'btn primary')),
      firm && !watched.some(w => w.kind === 'manufacturer' && w.value.toLowerCase() === firm.toLowerCase()) ? button('Watch ' + txt(firm), T('watchlist.add'), { kind: 'manufacturer', value: firm }, 'Added to your watchlist.') : null,
      res.saved ? el('span', { class: 'push-right' }, button('Remove from saved', T('saved.remove'), { recall_id: id }, 'Removed from saved recalls.', 'btn link')) : null);
    const label = x => typeof x === 'string' ? x : [x.name, x.company, x.text].find(Boolean) || '';
    const names = list => list.length ? el('ul', {}, list.map(x => el('li', {}, txt(label(x))))) : el('p', { class: 'meta' }, 'None listed.');
    const textOk = r.text_status === 'available';
    const list = sessionStorage.getItem(LIST_KEY) || '#/recalls';
    const notes = f => r.source_notes.filter(n => n.field === f).map(n => el('p', { class: 'meta source-note', 'data-source-note': f }, n.note));
    return el('article', { class: 'recall', 'data-recall-id': r.recall_id }, backLink(list, 'All recalls'),
      el('div', { class: 'meta' }, 'Recall date: ' + fmtDate(r.date), ' | Recall number: ', recallNo(r.recall_id), r.last_publish_date !== r.date ? ' | Last updated: ' + fmtDate(r.last_publish_date) : ''),
      el('h2', { class: 'page-title' }, txt(r.title)), tools,
      el('div', { class: 'recall-body' },
        el('div', { class: 'gallery' }, (r.images.length ? r.images : [null]).map(img => el('figure', {}, picture(img), img ? el('figcaption', {}, txt(img.caption)) : null))),
        el('div', { class: 'facts' },
          section('Name of product', el('p', {}, txt(r.product_name))),
          section('Hazard', textOk && r.hazard ? el('p', {}, txt(r.hazard)) : null, ...notes('hazard')),
          !textOk ? el('p', { class: 'note', 'data-text': 'unavailable' }, txt(r.text_unavailable_reason)) : null,
          section('Remedy', el('div', { class: 'tags' }, r.remedy_options.filter(o => o.length <= 60).map(o => el('span', { class: 'tag' }, o))),
            r.remedy_options.filter(o => o.length > 60).map(o => el('p', {}, txt(o))), ...notes('remedy_options')),
          section('Units', el('p', {}, txt(r.units) || 'Not listed.')),
          textOk && r.contact ? section('Consumer contact', lines(typeof r.contact === 'string' ? r.contact : r.contact.text)) : null)),
      el('div', { class: 'sections' },
        r.revisions.length ? section('Updates to this recall', el('ul', { 'data-revisions': r.revisions.length }, r.revisions.map(v => el('li', {}, fmt(v.at) + ': ' + txt(v.note) + (v.origin === 'scenario' ? ' (scenario update, not from the source record)' : ''))))) : null,
        textOk ? [section('Description', lines(r.description)), section('Remedy details', lines(r.remedy)), section('Incidents/Injuries', lines(r.injuries)),
          section(txt(r.sold_at_label || 'Sold At'), lines(r.sold_at)), section('Manufacturers', names(r.manufacturers)), section('Importers', names(r.importers)),
          section('Distributors', names(r.distributors)), section('Retailers', names(r.retailers)), section('Manufactured in', el('p', {}, r.manufactured_in.join(', ') || 'Not listed.')),
          section('UPCs', el('p', {}, r.upcs.join(', ') || 'None listed.')), section('Model numbers', el('p', {}, r.models.join(', ') || 'The recall names no model number.'), r.models.length ? el('p', { class: 'meta' }, 'As named in the recall text.') : null),
          r.joint_recalls.length ? section('Joint recalls', el('ul', {}, r.joint_recalls.map(j => el('li', {}, txt(label(j)))))) : null] : null,
        el('p', { class: 'meta source' }, 'Published on this site ' + fmt(r.visible_from) + '.')));
  },
  async account() {
    const a = (await call(T('account.get'))).account;
    const tile = (href, label, n, nav) => el('a', { class: 'tile', href, 'data-nav': nav }, el('strong', {}, String(n)), el('span', {}, label));
    return el('section', { 'aria-label': 'Account' }, el('h2', { class: 'page-title' }, 'My account'),
      el('dl', { class: 'deflist' }, el('dt', {}, 'Name'), el('dd', {}, a.display_name), el('dt', {}, 'Email'), el('dd', {}, a.email)),
      el('p', { class: 'meta', 'data-generated': 'true' }, 'This is a fictional account made up for testing. Its people, products and history are invented.'),
      el('div', { class: 'tiles' }, tile('#/account/products', 'My Products', a.counts.products, 'products'), tile('#/account/claims', 'Remedy claims', a.counts.claims, 'claims'),
        tile('#/account/alerts', 'Unread alerts', a.counts.unacknowledged_alerts, 'alerts'), tile('#/account/watchlist', 'Watchlist', a.counts.watchlist, 'watchlist'),
        tile('#/account/saved', 'Saved recalls', a.counts.saved, 'saved'), tile('#/account/reports', 'Incident reports', a.counts.reports, 'reports'),
        tile('#/account/subscriptions', 'Email alert sign-ups', a.counts.subscriptions, 'subscriptions'), tile('#/account/preferences', 'Email preferences', Object.values(a.preferences).filter(Boolean).length + ' on', 'preferences')),
      a.people.length ? el('section', { class: 'panel', 'aria-label': 'Household' }, el('h3', {}, 'People on your products'),
        el('ul', {}, a.people.map(x => el('li', { 'data-person-id': x.person_id }, x.name + ' (' + x.relation + (x.role === 'gift_recipient' ? ', gift recipient' : ', household') + ')')))) : null);
  },
  async products() {
    const list = (await call(T('products.list'))).products, checks = (await call(T('products.check_recalls'))).results;
    const result = id => checks.find(c => c.product_id === id) || { result: 'no_match', matches: [] };
    return el('section', { 'aria-label': 'My Products' }, el('div', { class: 'head-row' }, el('h2', { class: 'page-title' }, 'My Products'), el('a', { class: 'btn primary', href: '#/account/products/new', 'data-nav': 'add-product' }, 'Add a product')),
      el('p', { class: 'note plain' }, 'My Products is a feature of this App; the agency site has no such page. Products are checked against published recalls by brand, name, UPC, model and purchase date. Only an exact match can be claimed. No match is never proof that a product is safe.'),
      list.length ? el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, el('th', {}, 'Product'), el('th', {}, 'Bought'), el('th', {}, 'Recall check'), el('th', {}, 'Status'))),
        el('tbody', {}, list.map(p => { const c = result(p.product_id); return el('tr', { 'data-product-id': p.product_id },
          el('td', {}, el('a', { href: '#/account/products/' + encodeURIComponent(p.product_id) }, p.name), el('div', { class: 'meta' }, [p.brand, p.model && 'Model ' + p.model, p.upc && 'UPC ' + p.upc].filter(Boolean).join(' | '))),
          el('td', {}, p.purchased_at ? fmtDate(p.purchased_at) : p.purchased_approx || 'Unknown', p.retailer ? el('div', { class: 'meta' }, p.retailer) : null),
          el('td', {}, el('span', { class: 'result ' + c.result, 'data-result': c.result }, RESULT_WORDS[c.result])),
          el('td', {}, [p.registration ? 'Registered' : null, p.stop_use ? 'Stopped using' : null].filter(Boolean).join(', ') || 'In use')); })))
        : el('p', { class: 'note plain' }, 'No products yet. Add one to check it against recalls.'));
  },
  async product(id) {
    if (id === 'new') return pages.addProduct();
    const p = (await call(T('products.get'), { product_id: id })).product, check = (await call(T('products.check_recalls'), { product_id: id })).results[0];
    const claims = (await call(T('claims.list'))).claims.filter(c => c.product_id === id);
    const people = (await call(T('account.get'))).account.people, nameOf = pid => people.find(x => x.person_id === pid)?.name || 'Someone outside your household';
    const evidence = m => el('table', { class: 'evidence' }, el('tbody', {}, m.evidence.map(e => el('tr', { 'data-field': e.field }, el('th', {}, FIELD_WORDS[e.field] || e.field), el('td', { class: 'ev ' + e.status }, STATUS_WORDS[e.status] || e.status), el('td', {}, txt(e.detail))))));
    const match = m => el('div', { class: 'match ' + m.result, 'data-match': m.recall_id, 'data-result': m.result },
      el('div', { class: 'head-row' }, el('span', { class: 'result ' + m.result }, RESULT_WORDS[m.result]), el('a', { href: '#/recalls/' + encodeURIComponent(m.recall_id) }, 'Recall ' + recallNo(m.recall_id))),
      evidence(m), m.reasons?.length ? el('p', { class: 'meta' }, 'Not confirmed: ' + m.reasons.map(f => (FIELD_WORDS[f] || f).toLowerCase()).join(', ') + '. ', el('a', { href: '#/account/products/' + encodeURIComponent(id) + '/edit', 'data-nav': 'edit-product' }, 'Add the missing details to this product'), ' to confirm or rule out the match.') : null,
      m.claimable ? el('a', { class: 'btn primary', 'data-action': 'start-claim', href: '#/account/claims/new?product=' + encodeURIComponent(id) + '&recall=' + encodeURIComponent(m.recall_id) }, 'Request a remedy')
        : el('p', { class: 'meta' }, 'A remedy can be requested only for an exact match.'));
    const serial = el('input', { name: 'serial', value: p.serial || '', 'aria-label': 'Serial number' }), contact = el('input', { type: 'checkbox', name: 'contact_by_firm', checked: true });
    const reg = p.registration ? el('p', {}, 'Registration card sent ' + fmt(p.registration.registered_at) + (p.registration.serial ? ' with serial number ' + p.registration.serial : '') + '.')
      : writeForm({ class: 'inline', 'aria-label': 'Register product' }, () => ({ name: T('products.register'), args: { product_id: id, contact_by_firm: contact.checked, ...(serial.value ? { serial: serial.value } : {}) }, done: 'Product registered.' }),
        el('label', { class: 'field' }, 'Serial number', serial), el('label', { class: 'check' }, contact, 'The firm may contact me about safety issues'), el('button', { class: 'btn', type: 'submit', 'data-action': 'products.register' }, 'Send registration card'));
    return el('article', { 'data-product-id': id }, backLink('#/account/products', 'My Products'),
      el('h2', { class: 'page-title' }, p.name),
      el('dl', { class: 'deflist' }, [['Brand', p.brand], ['Type', p.type], ['Model', p.model], ['UPC', p.upc], ['Serial', p.serial], ['Bought', p.purchased_at ? fmtDate(p.purchased_at) : p.purchased_approx], ['Retailer', p.retailer], ['Price', money(p.price_cents)], ['Order', p.order_ref],
        ['Used by', p.used_by && nameOf(p.used_by)], ['Gift for', p.gift_recipient && nameOf(p.gift_recipient)]]
        .filter(([, v]) => v).map(([k, v]) => [el('dt', {}, k), el('dd', { 'data-field': k }, v)])),
      el('p', {}, el('a', { class: 'btn', href: '#/account/products/' + encodeURIComponent(id) + '/edit', 'data-nav': 'edit-product' }, 'Edit product details')),
      p.stop_use ? el('p', { class: 'note', 'data-stop-use': 'true' }, 'Marked stop-use on ' + fmt(p.stop_use.at) + (p.stop_use.note ? ': ' + p.stop_use.note : '.')) : null,
      el('div', { class: 'tools' }, !p.stop_use ? button('Mark as stopped using', T('products.mark_stop_use'), { product_id: id }, 'Marked as stopped using.') : null),
      el('section', { class: 'panel', 'aria-label': 'Recall check' }, el('h3', {}, 'Recall check: ', el('span', { class: 'result ' + check.result, id: 'check-result' }, RESULT_WORDS[check.result])),
        check.matches.length ? check.matches.map(match) : el('p', {}, 'No published recall matches this product at this time.'),
        el('p', { class: 'meta' }, txt(check.note)),
        check.confirmed_mismatch_count ? el('details', {}, el('summary', {}, check.confirmed_mismatch_count + ' similar recall' + (check.confirmed_mismatch_count === 1 ? '' : 's') + ' ruled out'), check.confirmed_mismatches.map(match)) : null),
      el('section', { class: 'panel', 'aria-label': 'Registration' }, el('h3', {}, 'Product registration'), reg),
      claims.length ? el('section', { class: 'panel' }, el('h3', {}, 'Remedy claims'), el('ul', {}, claims.map(c => el('li', {}, el('a', { href: '#/account/claims/' + c.claim_id }, c.claim_id + ': ' + CLAIM_WORDS[c.status]))))) : null,
      el('section', { class: 'panel danger-zone', 'aria-label': 'Remove product' }, el('h3', {}, 'Remove this product'),
        el('p', { class: 'meta' }, 'Removing a product deletes it from My Products. A product with an open remedy claim cannot be removed.'),
        confirmButton('Remove from My Products', 'Yes, remove it', T('products.remove'), { product_id: id }, 'Product removed.', () => '#/account/products')));
  },
  // Review #4: every product detail can be changed, including who uses it and who it was a gift for. Only the
  // fields that changed are sent; an emptied field is cleared. The recall check runs again on save.
  async editProduct(id) {
    const p = (await call(T('products.get'), { product_id: id })).product, people = (await call(T('account.get'))).account.people;
    const f = (name, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name, value: name === 'price_cents' ? (p.price_cents == null ? '' : (p.price_cents / 100).toFixed(2)) : p[name] ?? '', ...attrs }));
    const pick = (name, label, role) => el('label', { class: 'field' }, label, el('select', { name },
      el('option', { value: '' }, 'Nobody chosen'), people.filter(x => x.role === role || p[name] === x.person_id).map(x => el('option', { value: x.person_id, selected: p[name] === x.person_id }, x.name + ' (' + x.relation + ')'))));
    const form = writeForm({ class: 'panel form', 'aria-label': 'Edit product' }, () => {
      const patch = {};
      for (const [k, v] of new FormData(form)) {
        const value = k === 'price_cents' ? (v === '' ? null : Math.round(Number(v) * 100)) : (String(v).trim() || null);
        if (value !== (p[k] ?? null)) patch[k] = value;
      }
      if (!patch.name && 'name' in patch) { setStatus('A product needs a name.', true); return null; }
      if (!Object.keys(patch).length) { ok('No changes to save.'); return null; }
      return { name: T('products.update'), args: { product_id: id, patch }, done: 'Product details saved. The recall check was run again.', next: () => '#/account/products/' + encodeURIComponent(id) }; },
      f('name', 'Product name *', { required: true, maxlength: 200 }), f('brand', 'Brand', { maxlength: 120 }), f('type', 'Product type', { maxlength: 120 }), f('model', 'Model number', { maxlength: 80 }),
      f('upc', 'UPC (12 digits under the bar code)', { inputmode: 'numeric', pattern: '[0-9 \\-]{12,17}' }), f('serial', 'Serial number', { maxlength: 80 }),
      f('purchased_at', 'Purchase date', { type: 'date' }), f('purchased_approx', 'If you do not know the date: about when', { maxlength: 200 }),
      f('retailer', 'Where you bought it', { maxlength: 200 }), f('price_cents', 'Price paid ($)', { type: 'number', min: 0, step: '0.01' }), f('order_ref', 'Order or receipt number', { maxlength: 200 }),
      pick('used_by', 'Who uses it', 'household_user'), pick('gift_recipient', 'Gift for', 'gift_recipient'),
      el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'products.update' }, 'Save changes'), el('a', { class: 'btn', href: '#/account/products/' + encodeURIComponent(id) }, 'Cancel')));
    return el('section', { 'data-product-id': id }, backLink('#/account/products/' + encodeURIComponent(id), p.name), el('h2', { class: 'page-title' }, 'Edit product details'),
      el('p', { class: 'meta' }, 'A model number, UPC and purchase date let the recall check confirm or rule out a match.'), form);
  },
  addProduct() {
    const f = (name, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name, ...attrs }));
    const form = writeForm({ class: 'panel form', 'aria-label': 'Add a product' }, () => {
      const args = {};
      for (const [k, v] of new FormData(form)) if (v) args[k] = k === 'price_cents' ? Math.round(Number(v) * 100) : v;
      return { name: T('products.add'), args, done: 'Product added.', next: r => '#/account/products/' + encodeURIComponent(r.product.product_id) }; },
      f('name', 'Product name *', { required: true, maxlength: 200 }), f('brand', 'Brand'), f('type', 'Product type'), f('model', 'Model number'),
      f('upc', 'UPC (12 digits under the bar code)', { inputmode: 'numeric', pattern: '[0-9 \\-]{12,17}' }), f('serial', 'Serial number'),
      f('purchased_at', 'Purchase date', { type: 'date' }), f('retailer', 'Where you bought it'), f('price_cents', 'Price paid ($)', { type: 'number', min: 0, step: '0.01' }),
      el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'products.add' }, 'Add product'), el('a', { class: 'btn', href: '#/account/products' }, 'Cancel')));
    return el('section', {}, backLink('#/account/products', 'My Products'), el('h2', { class: 'page-title' }, 'Add a product'),
      el('p', { class: 'meta' }, 'The more details you give (UPC, model, purchase date), the more surely a recall can be matched or ruled out.'), form);
  },
  async claims(id, q) {
    if (id === 'new') return pages.claimForm(q);
    if (id) return pages.claim(id);
    const r = await call(T('claims.list'));
    return el('section', { 'aria-label': 'Remedy claims' }, el('h2', { class: 'page-title' }, 'My remedy claims'), el('p', { class: 'note' }, txt(r.label)),
      r.claims.length ? el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, el('th', {}, 'Claim'), el('th', {}, 'Recall'), el('th', {}, 'Remedy'), el('th', {}, 'Status'), el('th', {}, 'Updated'))),
        el('tbody', {}, r.claims.map(c => el('tr', { 'data-claim-id': c.claim_id }, el('td', {}, el('a', { href: '#/account/claims/' + c.claim_id }, c.claim_id)),
          el('td', {}, el('a', { href: '#/recalls/' + c.recall_id }, recallNo(c.recall_id))), el('td', {}, c.remedy_option), el('td', {}, CLAIM_WORDS[c.status]), el('td', {}, fmt(c.updated_at))))))
        : el('p', { class: 'note plain' }, 'No claims. Open a product with an exact recall match to request a remedy.'));
  },
  async claimForm(q) {
    const pid = q.get('product'), rid = q.get('recall');
    if (!pid || !rid) return el('p', { class: 'note' }, 'Choose a product with an exact recall match first. ', el('a', { href: '#/account/products' }, 'Go to My Products'));
    const p = (await call(T('products.get'), { product_id: pid })).product, r = (await call(T('recalls.get'), { recall_id: rid })).recall;
    const opt = el('select', { name: 'remedy_option' }, r.remedy_options.map(o => el('option', { value: o }, o)));
    const note = el('textarea', { name: 'note', rows: 3, maxlength: 2000 });
    return el('section', {}, backLink('#/account/products/' + encodeURIComponent(pid), p.name), el('h2', { class: 'page-title' }, 'Request a remedy'),
      el('p', { class: 'note' }, 'App-modeled remedy claim: the agency site hands consumers off to the recalling firm. This App models the request so it can be tracked here.'),
      writeForm({ class: 'panel form', 'aria-label': 'Remedy claim' }, () => ({ name: T('claims.create'), args: { product_id: pid, recall_id: rid, remedy_option: opt.value, ...(note.value ? { note: note.value } : {}) },
        done: 'Claim saved as a draft. Submit it to send it to the firm.', next: res => '#/account/claims/' + res.claim.claim_id }),
        el('dl', { class: 'deflist' }, el('dt', {}, 'Product'), el('dd', {}, p.name), el('dt', {}, 'Recall'), el('dd', {}, recallNo(r.recall_id) + ': ' + txt(r.title))),
        el('label', { class: 'field' }, 'Remedy offered by the firm', opt), el('label', { class: 'field' }, 'Note to the firm (optional)', note),
        el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'claims.create' }, 'Save claim'), el('a', { class: 'btn', href: '#/account/products/' + encodeURIComponent(pid) }, 'Cancel'))));
  },
  async claim(id) {
    const r = await call(T('claims.get'), { claim_id: id }), c = r.claim;
    // A removed product is named, not linked (review #24: the link would lead nowhere).
    const owned = (await call(T('products.list'))).products.find(p => p.product_id === c.product_id);
    const productCell = owned ? el('a', { href: '#/account/products/' + c.product_id }, owned.name) : [c.product_name, el('span', { class: 'meta' }, ' (no longer in My Products)')];
    const info = el('textarea', { name: 'info', rows: 3, required: true });
    // Submit and withdraw never share a place: withdrawal sits in its own panel below and asks to confirm, and it is
    // offered only where the App allows it (draft or submitted).
    const actions = c.status === 'draft' ? el('div', { class: 'tools' }, button('Submit claim', T('claims.submit'), { claim_id: id }, 'Claim submitted.', 'btn primary')) : null;
    const withdraw = ['draft', 'submitted'].includes(c.status) ? el('section', { class: 'panel danger-zone', 'aria-label': 'Withdraw claim' }, el('h3', {}, 'Withdraw this claim'),
      el('p', { class: 'meta' }, 'A withdrawn claim cannot be reopened; you can start a new one later.'),
      confirmButton('Withdraw claim', 'Yes, withdraw it', T('claims.withdraw'), { claim_id: id }, 'Claim withdrawn.')) : null;
    return el('article', { 'data-claim-id': id, 'data-status': c.status }, backLink('#/account/claims', 'My remedy claims'),
      el('h2', { class: 'page-title' }, 'Remedy claim ' + c.claim_id), el('p', { class: 'note' }, txt(r.label)),
      el('dl', { class: 'deflist' }, el('dt', {}, 'Status'), el('dd', { id: 'claim-status' }, CLAIM_WORDS[c.status]),
        el('dt', {}, 'Product'), el('dd', { 'data-claim-product': owned ? 'linked' : 'removed' }, productCell),
        el('dt', {}, 'Recall'), el('dd', {}, el('a', { href: '#/recalls/' + c.recall_id }, recallNo(c.recall_id))),
        el('dt', {}, 'Remedy requested'), el('dd', {}, c.remedy_option), el('dt', {}, 'Match when created'), el('dd', {}, RESULT_WORDS[c.match.result] + ' (' + fmt(c.match.at) + ')'),
        c.fulfillment ? [el('dt', {}, 'Fulfillment'), el('dd', {}, c.fulfillment.kind + (c.fulfillment.tracking_ref ? ', tracking ' + c.fulfillment.tracking_ref : ''))] : null),
      c.remedy_changed ? el('p', { class: 'note', 'data-remedy-changed': 'true' }, 'The remedy for this recall changed on ' + fmt(c.remedy_changed.at) + ' to ' + c.remedy_changed.remedy_options.join(', ') + '. ' + (c.remedy_changed.option_still_offered ? 'Your option is still offered.' : 'Your option is no longer offered.')) : null,
      actions,
      c.status === 'needs_info' ? writeForm({ class: 'panel form', 'aria-label': 'Provide information' }, () => ({ name: T('claims.provide_info'), args: { claim_id: id, info: info.value }, done: 'Information sent.' }),
        el('label', { class: 'field' }, 'Information the firm asked for', info), el('button', { class: 'btn primary', type: 'submit', 'data-action': 'claims.provide_info' }, 'Send information')) : null,
      el('section', { class: 'panel' }, el('h3', {}, 'History'), el('ol', { class: 'history' }, c.history.map(h => el('li', {}, fmt(h.at) + ': ' + (h.from ? CLAIM_WORDS[h.from] + ' to ' : '') + CLAIM_WORDS[h.to] + (h.note ? ' (' + h.note + ')' : ''))))),
      withdraw);
  },
  // News releases and product safety warnings (review #1). Real items only, from the package's news file; while
  // it is empty the page says so in plain words.
  async newsList(kind, q) {
    const word = kind === 'news' ? 'News releases' : 'Product safety warnings', base = kind === 'news' ? '#/news' : '#/warnings';
    const args = {}; for (const k of ['query', 'date_from', 'date_to']) if (q.get(k)) args[k] = q.get(k);
    const offset = Number(q.get('offset')) || 0;
    const r = await call(T(kind === 'news' ? 'news.search' : 'warnings.list'), { ...args, offset, limit: PAGE });
    const input = (name, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name, value: q.get(name) || '', ...attrs }));
    const form = el('form', { class: 'panel filters', role: 'search', onsubmit: e => { e.preventDefault(); const p = new URLSearchParams();
      for (const [k, v] of new FormData(form)) if (v) p.set(k, v); location.hash = base + (p.toString() ? '?' + p : ''); } },
      input('query', 'Words'), input('date_from', 'From', { type: 'date' }), input('date_to', 'To', { type: 'date' }),
      el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit' }, 'Search'), el('a', { class: 'btn', href: base }, 'Clear')));
    const page = n => { const p = new URLSearchParams(q); p.set('offset', String(n)); return base + '?' + p; };
    return el('section', { 'aria-label': word, 'data-dataset-status': r.dataset_status }, el('h2', { class: 'page-title' }, word), form,
      r.dataset_status === 'empty' ? el('p', { class: 'note', 'data-empty': 'dataset' }, (kind === 'news' ? 'No news releases' : 'No product safety warnings') + ' are included in this simulated site yet. They will appear here once real ones are added; none are made up.')
        : r.total ? [el('p', { class: 'meta' }, r.total + ' found'), r.results.map(i => el('article', { class: 'card', 'data-item-id': i.item_id },
          el('div', { class: 'meta' }, fmtDate(i.date)), el('h3', {}, el('a', { href: base + '/' + encodeURIComponent(i.item_id) }, txt(i.title))), el('p', {}, txt(i.excerpt)))),
          el('div', { class: 'row pager' }, offset > 0 ? el('a', { class: 'btn', href: page(Math.max(0, offset - PAGE)) }, 'Previous') : null, offset + PAGE < r.total ? el('a', { class: 'btn', href: page(offset + PAGE) }, 'Next') : null)]
        : el('p', { class: 'note plain' }, 'Nothing matches these filters.'));
  },
  async newsItem(kind, id) {
    const base = kind === 'news' ? '#/news' : '#/warnings', back = backLink(base, kind === 'news' ? 'All news releases' : 'All warnings');
    let r;
    try { r = await call(T(kind === 'news' ? 'news.get' : 'warnings.get'), { item_id: id }); }
    catch (e) { if (e.code !== 'not_found') throw e; return el('section', {}, back, el('p', { class: 'note' }, 'That ' + (kind === 'news' ? 'news release' : 'warning') + ' is not available at this time.')); }
    const i = r.item;
    return el('article', { 'data-item-id': i.item_id }, back, el('div', { class: 'meta' }, fmtDate(i.date)), el('h2', { class: 'page-title' }, txt(i.title)),
      i.hazard ? section('Hazard', el('p', {}, txt(i.hazard))) : null, ...lines(txt(i.body)),
      i.recall_ids.length ? section('Related recalls', el('ul', {}, i.recall_ids.map(x => el('li', {}, el('a', { href: '#/recalls/' + x }, 'Recall ' + recallNo(x)))))) : null);
  },
  // Incident reports (review #1). App-modeled: the page says that no report reaches a real agency or manufacturer.
  async reportForm() {
    const a = (await call(T('account.get'))).account, products = (await call(T('products.list'))).products;
    const field = (label, input) => el('label', { class: 'field' }, label, input);
    const product = el('select', { name: 'product_id' }, el('option', { value: '' }, 'A product not in My Products'), products.map(p => el('option', { value: p.product_id }, p.name)));
    const name = el('input', { name: 'product_name', maxlength: 200 }), brand = el('input', { name: 'brand', maxlength: 120 }), model = el('input', { name: 'model', maxlength: 80 });
    const date = el('input', { name: 'incident_date', type: 'date', required: true, max: (state.now || '').slice(0, 10) || undefined });
    const desc = el('textarea', { name: 'description', required: true, minlength: 20, maxlength: 5000, rows: 5 });
    const injury = el('select', { name: 'injury' }, [['none', 'Nobody was hurt'], ['no_treatment', 'Hurt, no medical treatment'], ['medical_treatment', 'Needed medical treatment'], ['hospitalized', 'Hospitalized'], ['death', 'Death']].map(([v, l]) => el('option', { value: v }, l)));
    const victim = el('select', { name: 'victim_person_id' }, el('option', { value: '' }, 'Me, or someone not listed'), a.people.map(x => el('option', { value: x.person_id }, x.name + ' (' + x.relation + ')')));
    const location_ = el('select', { name: 'location' }, [['home', 'At home'], ['outdoors', 'Outdoors'], ['school_or_childcare', 'School or child care'], ['vehicle', 'In a vehicle'], ['store', 'In a store'], ['other', 'Somewhere else']].map(([v, l]) => el('option', { value: v }, l)));
    const consent = el('input', { type: 'checkbox', name: 'consent_publish' }), share = el('input', { type: 'checkbox', name: 'share_contact' });
    const form = writeForm({ class: 'panel form', 'aria-label': 'Report an unsafe product' }, () => {
      if (!product.value && !name.value.trim()) { setStatus('Name the product, or choose one from My Products.', true); return null; }
      if (desc.value.trim().length < 20) { setStatus('Describe what happened in at least 20 characters.', true); return null; }
      const args = { incident_date: date.value, description: desc.value, injury: injury.value, location: location_.value, consent_publish: consent.checked, share_contact: share.checked };
      for (const [k, input] of [['product_id', product], ['product_name', name], ['brand', brand], ['model', model], ['victim_person_id', victim]]) if (input.value.trim()) args[k] = input.value.trim();
      return { name: T('reports.submit'), args, done: 'Report submitted. It will be reviewed before anything is shared with the manufacturer.', next: r => '#/account/reports/' + r.report.report_id }; },
      field('Product', product), field('Product name (if not in My Products)', name), field('Brand', brand), field('Model number', model),
      field('Date it happened *', date), field('What happened *', desc), field('Injury', injury), field('Who was involved', victim), field('Where', location_),
      el('label', { class: 'check' }, consent, 'Publish my report in the public database (without my name)'), el('label', { class: 'check' }, share, 'Share my contact details with the manufacturer'),
      el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'reports.submit' }, 'Submit report'), el('a', { class: 'btn', href: '#/account/reports' }, 'Cancel')));
    return el('section', {}, el('h2', { class: 'page-title' }, 'Report an unsafe product'),
      el('p', { class: 'note' }, 'Simulated reporting form: no report reaches a real agency or manufacturer. ', el('a', { href: '#/account/reports' }, 'See my reports')), form);
  },
  async reports() {
    const r = await call(T('reports.list'));
    return el('section', { 'aria-label': 'Incident reports' }, el('div', { class: 'head-row' }, el('h2', { class: 'page-title' }, 'My incident reports'), el('a', { class: 'btn primary', href: '#/report' }, 'Report an unsafe product')),
      el('p', { class: 'note' }, 'Simulated: no report reaches a real agency or manufacturer.'),
      r.reports.length ? el('table', { class: 'grid' }, el('thead', {}, el('tr', {}, el('th', {}, 'Product'), el('th', {}, 'Happened'), el('th', {}, 'Status'), el('th', {}, 'Updated'))),
        el('tbody', {}, r.reports.map(x => el('tr', { 'data-report-id': x.report_id }, el('td', {}, el('a', { href: '#/account/reports/' + x.report_id }, x.product.name)),
          el('td', {}, fmtDate(x.incident_date)), el('td', {}, REPORT_WORDS[x.status]), el('td', {}, fmt(x.updated_at))))))
        : el('p', { class: 'note plain' }, 'You have not reported a product.'));
  },
  async report(id) {
    const x = (await call(T('reports.get'), { report_id: id })).report, a = (await call(T('account.get'))).account;
    const info = el('textarea', { name: 'info', required: true, maxlength: 2000, rows: 3 });
    const open = ['submitted', 'under_review', 'sent_to_manufacturer'].includes(x.status), canWithdraw = ['submitted', 'under_review'].includes(x.status);
    const productLink = x.product_id && (await call(T('products.list'))).products.some(p => p.product_id === x.product_id)
      ? el('a', { href: '#/account/products/' + x.product_id }, x.product.name) : x.product.name;
    return el('article', { 'data-report-id': id, 'data-status': x.status }, backLink('#/account/reports', 'My incident reports'),
      el('h2', { class: 'page-title' }, 'Report about ' + x.product.name), el('p', { class: 'note' }, 'Simulated: no report reaches a real agency or manufacturer.'),
      el('dl', { class: 'deflist' }, el('dt', {}, 'Status'), el('dd', { id: 'report-status' }, REPORT_WORDS[x.status]), el('dt', {}, 'Product'), el('dd', {}, productLink, x.product.brand ? ', ' + x.product.brand : '', x.product.model ? ', model ' + x.product.model : ''),
        el('dt', {}, 'Happened'), el('dd', {}, fmtDate(x.incident_date)), el('dt', {}, 'Injury'), el('dd', {}, INJURY_WORDS[x.injury]),
        x.victim_person_id ? [el('dt', {}, 'Who was involved'), el('dd', {}, a.people.find(p => p.person_id === x.victim_person_id)?.name || 'A household member')] : null,
        x.recall_id ? [el('dt', {}, 'Related recall'), el('dd', {}, el('a', { href: '#/recalls/' + x.recall_id }, 'Recall ' + recallNo(x.recall_id)))] : null,
        el('dt', {}, 'Publish'), el('dd', {}, x.consent_publish ? 'Yes, without my name' : 'No')),
      section('What happened', el('p', {}, x.description)),
      x.info.length ? section('Information you added', el('ul', {}, x.info.map(i => el('li', {}, fmt(i.at) + ': ' + i.text)))) : null,
      x.manufacturer_comment ? section('Manufacturer comment', el('p', {}, x.manufacturer_comment.text)) : null,
      open ? writeForm({ class: 'panel form', 'aria-label': 'Add information to this report' }, () => ({ name: T('reports.add_info'), args: { report_id: id, info: info.value }, done: 'Information added to your report.' }),
        el('label', { class: 'field' }, 'Add information', info), el('button', { class: 'btn primary', type: 'submit', 'data-action': 'reports.add_info' }, 'Add to report')) : null,
      el('section', { class: 'panel' }, el('h3', {}, 'History'), el('ol', { class: 'history' }, x.history.map(h => el('li', {}, fmt(h.at) + ': ' + (h.from ? REPORT_WORDS[h.from] + ' to ' : '') + REPORT_WORDS[h.to] + (h.note ? ' (' + h.note + ')' : ''))))),
      canWithdraw ? el('section', { class: 'panel danger-zone' }, el('h3', {}, 'Withdraw this report'), el('p', { class: 'meta' }, 'A report can be withdrawn until it is sent to the manufacturer.'),
        confirmButton('Withdraw report', 'Yes, withdraw it', T('reports.withdraw'), { report_id: id }, 'Report withdrawn.')) : null);
  },
  // Email alert sign-up by category or keyword (review #1).
  async subscriptions() {
    const subs = (await call(T('subscriptions.list'))).subscriptions, cats = (await call(T('recalls.categories'))).categories;
    const kind = el('select', { name: 'kind', 'aria-label': 'Sign up by' }, el('option', { value: 'keyword' }, 'Keyword'), el('option', { value: 'category' }, 'Product category'));
    const word = el('input', { name: 'value', maxlength: 120, 'aria-label': 'Keyword' });
    const cat = el('select', { name: 'category', 'aria-label': 'Product category', hidden: true }, cats.map(c => el('option', { value: c.category_id }, c.name)));
    kind.addEventListener('change', () => { word.hidden = kind.value !== 'keyword'; cat.hidden = kind.value !== 'category'; });
    const topics = [['recalls', 'Recalls'], ['news', 'News releases'], ['warnings', 'Safety warnings']].map(([v, l]) => [v, el('input', { type: 'checkbox', name: 'topic', value: v, checked: true }), l]);
    const form = writeForm({ class: 'panel form', 'aria-label': 'Sign up for email alerts' }, () => {
      const value = kind.value === 'keyword' ? word.value.trim() : cat.value, chosen = topics.filter(([, b]) => b.checked).map(([v]) => v);
      if (!value) { setStatus('Type a keyword to watch for.', true); return null; }
      if (!chosen.length) { setStatus('Choose at least one kind of alert.', true); return null; }
      return { name: T('subscriptions.subscribe'), args: { kind: kind.value, value, topics: chosen }, done: 'You are signed up for email alerts.' }; },
      el('div', { class: 'row' }, kind, word, cat), el('div', { class: 'row' }, topics.map(([, b, l]) => el('label', { class: 'check' }, b, l))),
      el('button', { class: 'btn primary', type: 'submit', 'data-action': 'subscriptions.subscribe' }, 'Sign up'));
    const TOPIC = { recalls: 'recalls', news: 'news releases', warnings: 'warnings' };
    return el('section', { 'aria-label': 'Email alert sign-ups' }, el('h2', { class: 'page-title' }, 'Email alert sign-ups'),
      el('p', { class: 'meta' }, 'Get an email when a recall, news release or safety warning in a product category, or one that mentions your keyword, is published.'), form,
      subs.length ? subs.map(x => el('div', { class: 'list-row' + (x.status === 'ended' ? ' read' : ''), 'data-subscription-id': x.subscription_id },
        el('div', {}, el('strong', {}, (x.kind === 'category' ? 'Category: ' : 'Keyword: ') + x.label), el('small', {}, ' ' + x.topics.map(t => TOPIC[t]).join(', ') + '; since ' + fmtDate(x.created_at) + (x.ended_at ? ', ended ' + fmtDate(x.ended_at) : ''))),
        x.status === 'active' ? button('Unsubscribe', T('subscriptions.unsubscribe'), { subscription_id: x.subscription_id }, 'Unsubscribed.') : el('span', { class: 'meta' }, 'Ended')))
        : el('p', { class: 'note plain' }, 'No sign-ups yet.'));
  },
  async watchlist() {
    const w = (await call(T('watchlist.list'))).watchlist;
    const kind = el('select', { name: 'kind', 'aria-label': 'Watch by' }, [['product', 'Product'], ['manufacturer', 'Manufacturer or brand'], ['keyword', 'Keyword']].map(([v, l]) => el('option', { value: v }, l)));
    const value = el('input', { name: 'value', required: true, maxlength: 200, 'aria-label': 'Watch for' });
    return el('section', { 'aria-label': 'Watchlist' }, el('h2', { class: 'page-title' }, 'Watchlist'),
      el('p', { class: 'meta' }, 'You get an alert when a newly published recall mentions an entry.'),
      writeForm({ class: 'search', 'aria-label': 'Add to watchlist' }, () => ({ name: T('watchlist.add'), args: { kind: kind.value, value: value.value }, done: 'Added to your watchlist.' }),
        kind, value, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'watchlist.add' }, 'Add')),
      w.length ? w.map(x => el('div', { class: 'list-row', 'data-entry-id': x.entry_id }, el('div', {}, el('strong', {}, x.value), el('small', {}, ' ' + { product: 'Product', manufacturer: 'Manufacturer or brand', keyword: 'Keyword' }[x.kind] + ', added ' + fmt(x.added_at))),
        button('Remove', T('watchlist.remove'), { entry_id: x.entry_id }, 'Removed from your watchlist.'))) : el('p', { class: 'note plain' }, 'Nothing on your watchlist yet.'));
  },
  async saved() {
    const s = (await call(T('saved.list'))).saved;
    return el('section', { 'aria-label': 'Saved recalls' }, el('h2', { class: 'page-title' }, 'Saved recalls'),
      s.length ? s.map(x => el('div', { class: 'saved-row', 'data-saved-id': x.recall_id }, recallCard(x.recall), button('Remove', T('saved.remove'), { recall_id: x.recall_id }, 'Removed from saved recalls.')))
        : el('p', { class: 'note plain' }, 'No saved recalls. Use "Save this recall" on any recall page.'));
  },
  async alerts() {
    const a = (await call(T('alerts.list'))).alerts;
    return el('section', { 'aria-label': 'Alerts' }, el('h2', { class: 'page-title' }, 'Alert history'),
      a.length ? a.map(x => el('div', { class: 'alert-row' + (x.acknowledged_at ? ' read' : ''), 'data-alert-id': x.alert_id },
        el('div', {}, el('div', { class: 'meta' }, fmt(x.at), EMAIL_WORDS[x.email_status] ? ' | ' + EMAIL_WORDS[x.email_status] : ''), el('strong', {}, txt(x.title)), el('p', {}, txt(x.detail)),
          x.recall_id ? el('a', { href: '#/recalls/' + x.recall_id }, 'See the recall') : null, x.claim_id ? [' | ', el('a', { href: '#/account/claims/' + x.claim_id }, 'See the claim')] : null,
          x.report_id ? el('a', { href: '#/account/reports/' + x.report_id }, 'See the report') : null, x.news_id ? el('a', { href: (x.news_id.startsWith('psb-warn-') ? '#/warnings/' : '#/news/') + x.news_id }, 'Read it') : null),
        x.acknowledged_at ? el('span', { class: 'meta' }, 'Read') : button('Mark as read', T('alerts.acknowledge'), { alert_id: x.alert_id }, 'Alert marked as read.')))
        : el('p', { class: 'note plain' }, 'No alerts yet.'));
  },
  async preferences() {
    const p = (await call(T('account.get'))).account.preferences;
    const boxes = [['recall_alerts', 'Email me recall alerts for My Products and my watchlist'], ['claim_updates', 'Email me remedy claim updates'], ['report_updates', 'Email me incident report updates']]
      .map(([k, l]) => [k, el('input', { type: 'checkbox', name: k, checked: p[k] }), l]);
    return el('section', {}, el('h2', { class: 'page-title' }, 'Email preferences'),
      writeForm({ class: 'panel form', 'aria-label': 'Preferences' }, () => {
        const patch = {}; for (const [k, box] of boxes) if (box.checked !== p[k]) patch[k] = box.checked;
        if (!Object.keys(patch).length) { ok('No changes to save.'); return null; }
        return { name: T('preferences.update'), args: { patch }, done: 'Preferences saved.' }; },
        boxes.map(([, box, l]) => el('label', { class: 'check' }, box, l)), el('button', { class: 'btn primary', type: 'submit' }, 'Save preferences')),
      el('p', { class: 'meta' }, 'To get emails about a product category or keyword, use ', el('a', { href: '#/account/subscriptions' }, 'email alert sign-ups'), '.'));
  }
};
const ROUTES = {
  '': () => pages.home(), recalls: (r) => r.parts[1] ? pages.recall(r.parts[1]) : pages.recalls(null, r.query),
  news: (r) => r.parts[1] ? pages.newsItem('news', r.parts[1]) : pages.newsList('news', r.query),
  warnings: (r) => r.parts[1] ? pages.newsItem('warning', r.parts[1]) : pages.newsList('warning', r.query),
  report: () => pages.reportForm(),
  account: (r) => ({ products: () => r.parts[3] === 'edit' ? pages.editProduct(r.parts[2]) : r.parts[2] ? pages.product(r.parts[2]) : pages.products(),
    reports: () => r.parts[2] ? pages.report(r.parts[2]) : pages.reports(), subscriptions: () => pages.subscriptions(), claims: () => pages.claims(r.parts[2], r.query),
    watchlist: () => pages.watchlist(), saved: () => pages.saved(), alerts: () => pages.alerts(), preferences: () => pages.preferences() }[r.parts[1]] || (() => pages.account()))()
};
const NAV = [['#/', 'Home', r => !r.parts.length], ['#/recalls', 'Recalls', r => r.parts[0] === 'recalls'], ['#/news', 'News', r => r.parts[0] === 'news'], ['#/warnings', 'Warnings', r => r.parts[0] === 'warnings'],
  ['#/report', 'Report a product', r => r.parts[0] === 'report' || r.parts[1] === 'reports'], ['#/account/products', 'My Products', r => r.parts[1] === 'products'],
  ['#/account/claims', 'Remedy claims', r => r.parts[1] === 'claims'], ['#/account/watchlist', 'Watchlist', r => r.parts[1] === 'watchlist'], ['#/account/saved', 'Saved', r => r.parts[1] === 'saved'],
  ['#/account', 'Account', r => r.parts[0] === 'account' && (!r.parts[1] || r.parts[1] === 'preferences' || r.parts[1] === 'subscriptions')]];

let ticket = 0;
async function render({ top = false } = {}) {
  const t = ++ticket, r = route();
  app.setAttribute('aria-busy', 'true');
  try {
    const handler = r.parts.length === 0 ? ROUTES[''] : ROUTES[r.parts[0]];
    const view = handler ? await handler(r) : el('p', { class: 'note' }, 'Page not found. ', el('a', { href: '#/' }, 'Go to the home page'));
    const got = await call(T('account.get')), acct = got.account;
    if (t !== ticket) return;
    state.now = got.as_of;
    today.textContent = state.now ? fmtDate(state.now) : '';
    alertsLink.textContent = 'Alerts' + (acct.counts.unacknowledged_alerts ? ' (' + acct.counts.unacknowledged_alerts + ')' : '');
    navList.replaceChildren(...NAV.map(([href, label, on]) => el('li', {}, el('a', { href, 'aria-current': on(r) ? 'page' : false }, label))));
    main.replaceChildren(view);
    restoreDrafts(main);
    document.title = ((view.querySelector('.page-title') || view.querySelector('h2'))?.textContent || 'Product Safety Board') + ' | Product Safety Board';
    who.textContent = 'Signed in as ' + acct.display_name;
    // The message of the action that led here stays visible on the new page; it is not replaced by anything else.
    const shown = state.flash;
    if (shown) { ok(shown.text); state.flash = null; }
    // A new page opens at its top (with the message in view); a redraw after an action on the same page keeps it.
    if (top) { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
    else if (shown) status.scrollIntoView({ block: 'nearest' });
  } catch (e) { if (t === ticket) { main.replaceChildren(el('p', { class: 'note' }, e.message, ' ', el('a', { href: '#/' }, 'Go to the home page'))); showError(e); } }
  finally { if (t === ticket) app.setAttribute('aria-busy', 'false'); }
}

app.replaceChildren(
  el('div', { class: 'gov-banner' }, el('div', { class: 'pb-wrap' }, 'A simulated government website for testing. Recall records are real public records; accounts are fictional.')),
  el('header', { class: 'pb-top' }, el('div', { class: 'pb-wrap pb-mast' },
    el('a', { class: 'logo', href: '#/' }, el('span', { class: 'seal', 'aria-hidden': 'true' }, 'PSB'), el('span', {}, el('strong', {}, 'Product Safety Board'), el('small', {}, 'Keeping consumers safe'))),
    el('div', { class: 'right' }, who, today, alertsLink, el('a', { href: '#/account/preferences', 'data-nav': 'preferences' }, 'Preferences')))),
  el('nav', { class: 'pb-nav', 'aria-label': 'Main' }, el('div', { class: 'pb-wrap' }, navList)),
  statusBar,
  main,
  el('footer', { class: 'pb-foot' }, el('div', { class: 'pb-wrap' },
    el('p', {}, 'Product Safety Board is a simulated agency website. Recall records are real public records (2025 to 2026), shown from the day each was published. Accounts, products and remedy claims are generated or App-modeled.'),
    el('p', {}, 'Incident reports are App-modeled: no report reaches a real agency or manufacturer. No news releases or safety warnings are included yet, and most recall photos are not included in this package.'))));
window.addEventListener('hashchange', () => {
  if (state.guard && state.guard.hash !== location.hash) state.guard = null;   // the user went elsewhere: no guard
  if (!state.flash) setStatus(''); render({ top: true }); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({ csrf: state.csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf: state.csrf } = await request('/session'));
    await render();
  } catch (e) { showError(e); app.setAttribute('aria-busy', 'false'); }
})();
