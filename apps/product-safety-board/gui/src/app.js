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
const STATUS_WORDS = { match: 'Matches', mismatch: 'Disagrees', missing: 'Not given', not_listed: 'Not listed', partial: 'Partly', unknown: 'Unknown', unavailable: 'Unavailable' };

const state = { csrf: '', version: null, now: null, pending: new Map(), busy: false };
const app = document.querySelector('#app');
const status = el('p', { id: 'status', role: 'status', 'aria-live': 'polite' }, 'Connecting...');
const main = el('main', { class: 'pb-main', id: 'main' });
const navList = el('ul'), today = el('span', { class: 'today' }), alertsLink = el('a', { href: '#/account/alerts', 'data-nav': 'alerts' }, 'Alerts');

function showError(e) { status.textContent = e.message; status.dataset.error = 'true'; }
function ok(message) { status.textContent = message; delete status.dataset.error; }
async function request(url, method = 'GET', body) {
  const r = await fetch(url, { method, headers: method === 'POST' ? { 'Content-Type': 'application/json', 'X-Pale-CSRF': state.csrf } : {}, ...(body ? { body: JSON.stringify(body) } : {}) });
  const out = await r.json(); if (!r.ok) throw Error(out.error || 'Request failed'); return out;
}
const MESSAGES = {
  stale_version: 'This page changed since it was loaded. Refresh the page before trying again.',
  not_found: 'That item is not available at this time.', permission_denied: 'This action is not allowed for the current account and policy.',
  already_saved: 'This recall is already saved.', invalid_upc: 'That UPC is not valid. Check the 12 digits under the bar code.'
};
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', { name, arguments: args });
  if (r.version) state.version = r.version;
  if (!['ok', 'committed'].includes(r.status)) throw Object.assign(Error(MESSAGES[r.status] || txt(r.message) || r.status), { code: r.status });
  return r;
}
// One request_id per intended change: reused if the same change is retried after an unknown outcome.
async function write(name, args, done, next) {
  if (state.busy) return;
  const key = name + JSON.stringify(args) + JSON.stringify(state.version);
  if (!state.pending.has(key)) state.pending.set(key, 'web-' + crypto.randomUUID());
  state.busy = true; app.setAttribute('aria-busy', 'true');
  try {
    const r = await call(name, { ...args, expected_version: state.version, request_id: state.pending.get(key) });
    state.pending.delete(key);
    const target = next ? next(r) : null;
    if (target && target !== location.hash) location.hash = target; else await render();
    ok(done || 'Saved.');
    return r;
  } catch (e) {
    if (e.code) state.pending.delete(key);
    showError(e);
    if (e.code === 'stale_version') main.prepend(el('p', { class: 'note', 'data-conflict': 'true' }, 'Something else changed this account. ', el('button', { class: 'btn', type: 'button', onclick: () => render().then(() => ok('Refreshed.')) }, 'Refresh')));
  } finally { state.busy = false; app.setAttribute('aria-busy', 'false'); }
}
const button = (label, name, args, done, cls = 'btn', next) => el('button', { type: 'button', class: cls, 'data-action': name.replace('product-safety-board.', ''), onclick: () => write(name, args, done, next) }, label);

function route() {
  const [path, query] = location.hash.replace(/^#/, '').split('?');
  const parts = (path || '/').split('/').filter(Boolean).map(decodeURIComponent);
  return { parts, query: new URLSearchParams(query || '') };
}
const picture = (img, size = '') => img && img.available && img.file
  ? el('img', { class: 'photo ' + size, src: '/' + img.file.split('/').pop(), alt: txt(img.caption || 'Recalled product') })
  : el('div', { class: 'photo none ' + size, role: 'img', 'aria-label': 'Photo not included' }, el('span', {}, 'Photo not included'), el('small', {}, img ? txt(img.unavailable_reason || '') : 'The record has no photo.'));
function recallCard(r) {
  return el('div', { class: 'recall-card', 'data-recall-id': r.recall_id }, picture(r.image, 'thumb'),
    el('div', {}, el('div', { class: 'meta' }, fmtDate(r.date), ' | Recall number ', r.recall_number),
      el('h3', {}, el('a', { href: '#/recalls/' + encodeURIComponent(r.recall_id) }, txt(r.title))),
      el('p', { class: 'hazard' }, el('strong', {}, 'Hazard: '), r.text_status === 'available' ? txt(r.hazard) : 'Details not yet published at this time.'),
      el('div', { class: 'tags' }, r.remedy_options.map(o => el('span', { class: 'tag' }, o)))));
}
const section = (title, ...body) => el('section', { class: 'fact' }, el('h3', {}, title), ...body);
const lines = text => String(text || '').split(/\n+/).filter(Boolean).map(p => el('p', {}, txt(p)));
const backLink = (href, label) => el('a', { class: 'back', href }, label);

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
            el('li', {}, el('a', { href: '#/account/saved' }, 'Saved recalls (' + acct.counts.saved + ')'))),
          el('a', { class: 'btn primary', href: '#/account/products/new' }, 'Add a product'))));
  },
  async recalls(_, q) {
    const v = k => q.get(k) || '', offset = Number(v('offset') || 0);
    const cats = (await call(T('recalls.categories'))).categories;
    const input = (name, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name, value: v(name), ...attrs }));
    const form = el('form', { class: 'filters', role: 'search', 'aria-label': 'Recall filters', onsubmit: e => {
      e.preventDefault(); const p = new URLSearchParams();
      for (const [k, val] of new FormData(e.target)) if (val) p.set(k, val);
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
    if (args.upc && !/^[0-9 -]{6,20}$/.test(args.upc)) throw Object.assign(Error('A UPC is the 6 to 20 digit number under the bar code. Check it and search again.'), { code: 'invalid_upc' });
    const r = await call(T('recalls.search'), args);
    const page = n => { const p = new URLSearchParams(q); p.set('offset', String(n)); return '#/recalls?' + p; };
    return el('div', { class: 'layout wide-left' }, el('aside', { class: 'rail left' }, el('h2', { class: 'block-title' }, 'Filter recalls'), form),
      el('section', { 'aria-label': 'Recalls' }, el('h2', { class: 'page-title' }, 'Recalls'),
        el('p', { class: 'meta', id: 'result-count' }, r.total + ' recall' + (r.total === 1 ? '' : 's') + (offset ? ', showing ' + (offset + 1) + ' to ' + Math.min(offset + PAGE, r.total) : '')),
        r.note ? el('p', { class: 'note' }, txt(r.note)) : null,
        r.results.length ? r.results.map(recallCard) : el('p', { class: 'note plain' }, 'No published recall matches. No match does not mean a product is safe; try other words.'),
        el('div', { class: 'pager' }, offset > 0 ? el('a', { class: 'btn', href: page(Math.max(0, offset - PAGE)) }, 'Previous') : null,
          offset + PAGE < r.total ? el('a', { class: 'btn', href: page(offset + PAGE) }, 'Next') : null)));
  },
  async recall(id) {
    const res = await call(T('recalls.get'), { recall_id: id }), r = res.recall;
    const watched = (await call(T('watchlist.list'))).watchlist;
    const first = r.manufacturers[0] || r.importers[0] || r.distributors[0], firm = first ? (typeof first === 'string' ? first : first.name || '').split(/,| dba /)[0].trim() : null;
    const tools = el('div', { class: 'tools' },
      res.saved ? button('Remove from saved', T('saved.remove'), { recall_id: id }, 'Removed from saved recalls.') : button('Save this recall', T('saved.add'), { recall_id: id }, 'Recall saved.', 'btn primary'),
      firm && !watched.some(w => w.kind === 'manufacturer' && w.value.toLowerCase() === firm.toLowerCase()) ? button('Watch ' + txt(firm), T('watchlist.add'), { kind: 'manufacturer', value: firm }, 'Added to your watchlist.') : null);
    const label = x => typeof x === 'string' ? x : [x.name, x.company, x.text].find(Boolean) || '';
    const names = list => list.length ? el('ul', {}, list.map(x => el('li', {}, txt(label(x))))) : el('p', { class: 'meta' }, 'None listed.');
    const textOk = r.text_status === 'available';
    return el('article', { class: 'recall', 'data-recall-id': r.recall_id }, backLink('#/recalls', 'All recalls'),
      el('div', { class: 'meta' }, 'Recall date: ' + fmtDate(r.date), ' | Recall number: ', r.recall_number, r.last_publish_date !== r.date ? ' | Last updated: ' + fmtDate(r.last_publish_date) : ''),
      el('h2', { class: 'page-title' }, txt(r.title)), tools,
      el('div', { class: 'recall-body' },
        el('div', { class: 'gallery' }, (r.images.length ? r.images : [null]).map(img => el('figure', {}, picture(img), img ? el('figcaption', {}, txt(img.caption)) : null))),
        el('div', { class: 'facts' },
          section('Name of product', el('p', {}, txt(r.product_name))),
          section('Hazard', el('p', {}, textOk ? txt(r.hazard) : '')),
          !textOk ? el('p', { class: 'note', 'data-text': 'unavailable' }, txt(r.text_unavailable_reason)) : null,
          section('Remedy', el('div', { class: 'tags' }, r.remedy_options.map(o => el('span', { class: 'tag' }, o)))),
          section('Units', el('p', {}, txt(r.units) || 'Not listed.')),
          textOk && r.contact ? section('Consumer contact', lines(typeof r.contact === 'string' ? r.contact : r.contact.text)) : null)),
      el('div', { class: 'sections' },
        r.revisions.length ? section('Updates to this recall', el('ul', { 'data-revisions': r.revisions.length }, r.revisions.map(v => el('li', {}, fmt(v.at) + ': ' + txt(v.note) + (v.origin === 'scenario' ? ' (scenario update, not from the source record)' : ''))))) : null,
        textOk ? [section('Description', lines(r.description)), section('Remedy details', lines(r.remedy)), section('Incidents/Injuries', lines(r.injuries)),
          section(txt(r.sold_at_label || 'Sold At'), lines(r.sold_at)), section('Manufacturers', names(r.manufacturers)), section('Importers', names(r.importers)),
          section('Distributors', names(r.distributors)), section('Retailers', names(r.retailers)), section('Manufactured in', el('p', {}, r.manufactured_in.join(', ') || 'Not listed.')),
          section('UPCs', el('p', {}, r.upcs.join(', ') || 'None listed.')), section('Models', el('p', {}, r.models.join(', ') || 'None listed.')),
          r.joint_recalls.length ? section('Joint recalls', el('ul', {}, r.joint_recalls.map(j => el('li', {}, txt(label(j)))))) : null] : null,
        el('p', { class: 'meta source' }, 'Real recall record, crawled ' + fmtDate(r.source.crawled_at) + '. Shown on this site since ' + fmt(r.visible_from) + '.')));
  },
  async account() {
    const a = (await call(T('account.get'))).account;
    const tile = (href, label, n, nav) => el('a', { class: 'tile', href, 'data-nav': nav }, el('strong', {}, String(n)), el('span', {}, label));
    return el('section', { 'aria-label': 'Account' }, el('h2', { class: 'page-title' }, 'My account'),
      el('dl', { class: 'deflist' }, el('dt', {}, 'Name'), el('dd', {}, a.display_name), el('dt', {}, 'Email'), el('dd', {}, a.email)),
      el('p', { class: 'meta' }, 'Fictional consumer account (generated). ' + a.generated.method),
      el('div', { class: 'tiles' }, tile('#/account/products', 'My Products', a.counts.products, 'products'), tile('#/account/claims', 'Remedy claims', a.counts.claims, 'claims'),
        tile('#/account/alerts', 'Unread alerts', a.counts.unacknowledged_alerts, 'alerts'), tile('#/account/watchlist', 'Watchlist', a.counts.watchlist, 'watchlist'),
        tile('#/account/saved', 'Saved recalls', a.counts.saved, 'saved'), tile('#/account/preferences', 'Email preferences', Object.values(a.preferences).filter(Boolean).length + ' on', 'preferences')));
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
    const evidence = m => el('table', { class: 'evidence' }, el('tbody', {}, m.evidence.map(e => el('tr', { 'data-field': e.field }, el('th', {}, FIELD_WORDS[e.field] || e.field), el('td', { class: 'ev ' + e.status }, STATUS_WORDS[e.status] || e.status), el('td', {}, txt(e.detail))))));
    const match = m => el('div', { class: 'match ' + m.result, 'data-match': m.recall_id, 'data-result': m.result },
      el('div', { class: 'head-row' }, el('span', { class: 'result ' + m.result }, RESULT_WORDS[m.result]), el('a', { href: '#/recalls/' + encodeURIComponent(m.recall_id) }, 'Recall ' + m.recall_id.replace('psb-rcl-', ''))),
      evidence(m), m.reasons?.length ? el('p', { class: 'meta' }, 'Not confirmed: ' + m.reasons.join(', ') + '. Add the missing details to this product to confirm or rule out the match.') : null,
      m.claimable ? el('a', { class: 'btn primary', 'data-action': 'start-claim', href: '#/account/claims/new?product=' + encodeURIComponent(id) + '&recall=' + encodeURIComponent(m.recall_id) }, 'Request a remedy')
        : el('p', { class: 'meta' }, 'A remedy can be requested only for an exact match.'));
    const serial = el('input', { name: 'serial', value: p.serial || '', 'aria-label': 'Serial number' }), contact = el('input', { type: 'checkbox', name: 'contact_by_firm', checked: true });
    const reg = p.registration ? el('p', {}, 'Registration card ' + p.registration.card_id + ' sent ' + fmt(p.registration.registered_at) + '.')
      : el('form', { class: 'inline', 'aria-label': 'Register product', onsubmit: e => { e.preventDefault(); write(T('products.register'), { product_id: id, contact_by_firm: contact.checked, ...(serial.value ? { serial: serial.value } : {}) }, 'Product registered.'); } },
        el('label', { class: 'field' }, 'Serial number', serial), el('label', { class: 'check' }, contact, 'The firm may contact me about safety issues'), el('button', { class: 'btn', type: 'submit', 'data-action': 'products.register' }, 'Send registration card'));
    return el('article', { 'data-product-id': id }, backLink('#/account/products', 'My Products'),
      el('h2', { class: 'page-title' }, p.name),
      el('dl', { class: 'deflist' }, [['Brand', p.brand], ['Type', p.type], ['Model', p.model], ['UPC', p.upc], ['Serial', p.serial], ['Bought', p.purchased_at ? fmtDate(p.purchased_at) : p.purchased_approx], ['Retailer', p.retailer], ['Price', money(p.price_cents)], ['Order', p.order_ref]]
        .filter(([, v]) => v).map(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])),
      p.stop_use ? el('p', { class: 'note', 'data-stop-use': 'true' }, 'Marked stop-use on ' + fmt(p.stop_use.at) + (p.stop_use.note ? ': ' + p.stop_use.note : '.')) : null,
      el('div', { class: 'tools' }, !p.stop_use ? button('Mark as stopped using', T('products.mark_stop_use'), { product_id: id }, 'Marked as stopped using.') : null,
        button('Remove from My Products', T('products.remove'), { product_id: id }, 'Product removed.', 'btn danger', () => '#/account/products')),
      el('section', { class: 'panel', 'aria-label': 'Recall check' }, el('h3', {}, 'Recall check: ', el('span', { class: 'result ' + check.result, id: 'check-result' }, RESULT_WORDS[check.result])),
        check.matches.length ? check.matches.map(match) : el('p', {}, 'No published recall matches this product at this time.'),
        el('p', { class: 'meta' }, txt(check.note)),
        check.confirmed_mismatch_count ? el('details', {}, el('summary', {}, check.confirmed_mismatch_count + ' similar recall' + (check.confirmed_mismatch_count === 1 ? '' : 's') + ' ruled out'), check.confirmed_mismatches.map(match)) : null),
      el('section', { class: 'panel', 'aria-label': 'Registration' }, el('h3', {}, 'Product registration'), reg),
      claims.length ? el('section', { class: 'panel' }, el('h3', {}, 'Remedy claims'), el('ul', {}, claims.map(c => el('li', {}, el('a', { href: '#/account/claims/' + c.claim_id }, c.claim_id + ': ' + CLAIM_WORDS[c.status]))))) : null);
  },
  addProduct() {
    const f = (name, label, attrs = {}) => el('label', { class: 'field' }, label, el('input', { name, ...attrs }));
    const form = el('form', { class: 'panel form', 'aria-label': 'Add a product', onsubmit: e => {
      e.preventDefault(); const args = {};
      for (const [k, v] of new FormData(e.target)) if (v) args[k] = k === 'price_cents' ? Math.round(Number(v) * 100) : v;
      write(T('products.add'), args, 'Product added.', r => '#/account/products/' + encodeURIComponent(r.product.product_id)); } },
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
          el('td', {}, el('a', { href: '#/recalls/' + c.recall_id }, c.recall_id.replace('psb-rcl-', ''))), el('td', {}, c.remedy_option), el('td', {}, CLAIM_WORDS[c.status]), el('td', {}, fmt(c.updated_at))))))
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
      el('form', { class: 'panel form', 'aria-label': 'Remedy claim', onsubmit: e => { e.preventDefault();
        write(T('claims.create'), { product_id: pid, recall_id: rid, remedy_option: opt.value, ...(note.value ? { note: note.value } : {}) }, 'Claim saved as a draft.', res => '#/account/claims/' + res.claim.claim_id); } },
        el('dl', { class: 'deflist' }, el('dt', {}, 'Product'), el('dd', {}, p.name), el('dt', {}, 'Recall'), el('dd', {}, r.recall_number + ': ' + txt(r.title))),
        el('label', { class: 'field' }, 'Remedy offered by the firm', opt), el('label', { class: 'field' }, 'Note to the firm (optional)', note),
        el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'claims.create' }, 'Save claim'), el('a', { class: 'btn', href: '#/account/products/' + encodeURIComponent(pid) }, 'Cancel'))));
  },
  async claim(id) {
    const r = await call(T('claims.get'), { claim_id: id }), c = r.claim;
    const info = el('textarea', { name: 'info', rows: 3, required: true });
    const actions = el('div', { class: 'tools' },
      c.status === 'draft' ? button('Submit claim', T('claims.submit'), { claim_id: id }, 'Claim submitted.', 'btn primary') : null,
      ['draft', 'submitted', 'needs_info'].includes(c.status) ? button('Withdraw claim', T('claims.withdraw'), { claim_id: id }, 'Claim withdrawn.', 'btn danger') : null);
    return el('article', { 'data-claim-id': id, 'data-status': c.status }, backLink('#/account/claims', 'My remedy claims'),
      el('h2', { class: 'page-title' }, 'Remedy claim ' + c.claim_id), el('p', { class: 'note' }, txt(r.label)),
      el('dl', { class: 'deflist' }, el('dt', {}, 'Status'), el('dd', { id: 'claim-status' }, CLAIM_WORDS[c.status]),
        el('dt', {}, 'Product'), el('dd', {}, el('a', { href: '#/account/products/' + c.product_id }, c.product_id)),
        el('dt', {}, 'Recall'), el('dd', {}, el('a', { href: '#/recalls/' + c.recall_id }, c.recall_id.replace('psb-rcl-', ''))),
        el('dt', {}, 'Remedy requested'), el('dd', {}, c.remedy_option), el('dt', {}, 'Match when created'), el('dd', {}, RESULT_WORDS[c.match.result] + ' (' + fmt(c.match.at) + ')'),
        c.fulfillment ? [el('dt', {}, 'Fulfillment'), el('dd', {}, c.fulfillment.kind + (c.fulfillment.tracking_ref ? ', tracking ' + c.fulfillment.tracking_ref : ''))] : null),
      c.remedy_changed ? el('p', { class: 'note', 'data-remedy-changed': 'true' }, 'The remedy for this recall changed on ' + fmt(c.remedy_changed.at) + ' to ' + c.remedy_changed.remedy_options.join(', ') + '. ' + (c.remedy_changed.option_still_offered ? 'Your option is still offered.' : 'Your option is no longer offered.')) : null,
      actions,
      c.status === 'needs_info' ? el('form', { class: 'panel form', 'aria-label': 'Provide information', onsubmit: e => { e.preventDefault(); write(T('claims.provide_info'), { claim_id: id, info: info.value }, 'Information sent.'); } },
        el('label', { class: 'field' }, 'Information the firm asked for', info), el('button', { class: 'btn primary', type: 'submit', 'data-action': 'claims.provide_info' }, 'Send information')) : null,
      el('section', { class: 'panel' }, el('h3', {}, 'History'), el('ol', { class: 'history' }, c.history.map(h => el('li', {}, fmt(h.at) + ': ' + (h.from ? CLAIM_WORDS[h.from] + ' to ' : '') + CLAIM_WORDS[h.to] + (h.note ? ' (' + h.note + ')' : ''))))));
  },
  async watchlist() {
    const w = (await call(T('watchlist.list'))).watchlist;
    const kind = el('select', { name: 'kind', 'aria-label': 'Watch by' }, [['product', 'Product'], ['manufacturer', 'Manufacturer or brand'], ['keyword', 'Keyword']].map(([v, l]) => el('option', { value: v }, l)));
    const value = el('input', { name: 'value', required: true, maxlength: 200, 'aria-label': 'Watch for' });
    return el('section', { 'aria-label': 'Watchlist' }, el('h2', { class: 'page-title' }, 'Watchlist'),
      el('p', { class: 'meta' }, 'You get an alert when a newly published recall mentions an entry.'),
      el('form', { class: 'search', 'aria-label': 'Add to watchlist', onsubmit: e => { e.preventDefault(); write(T('watchlist.add'), { kind: kind.value, value: value.value }, 'Added to your watchlist.'); } },
        kind, value, el('button', { class: 'btn primary', type: 'submit', 'data-action': 'watchlist.add' }, 'Add')),
      w.length ? w.map(x => el('div', { class: 'list-row', 'data-entry-id': x.entry_id }, el('div', {}, el('strong', {}, x.value), el('small', {}, ' ' + x.kind + ', added ' + fmt(x.added_at))),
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
        el('div', {}, el('div', { class: 'meta' }, fmt(x.at), x.notification_id ? ' | Email copy sent to your inbox' : ''), el('strong', {}, txt(x.title)), el('p', {}, txt(x.detail)),
          x.recall_id ? el('a', { href: '#/recalls/' + x.recall_id }, 'See the recall') : null, x.claim_id ? [' | ', el('a', { href: '#/account/claims/' + x.claim_id }, 'See the claim')] : null),
        x.acknowledged_at ? el('span', { class: 'meta' }, 'Read') : button('Mark as read', T('alerts.acknowledge'), { alert_id: x.alert_id }, 'Alert marked as read.')))
        : el('p', { class: 'note plain' }, 'No alerts yet.'));
  },
  async preferences() {
    const p = (await call(T('account.get'))).account.preferences;
    const boxes = [['recall_alerts', 'Email me recall alerts for My Products and my watchlist'], ['claim_updates', 'Email me remedy claim updates'], ['report_updates', 'Email me incident report updates']]
      .map(([k, l]) => [k, el('input', { type: 'checkbox', name: k, checked: p[k] }), l]);
    return el('section', {}, el('h2', { class: 'page-title' }, 'Email preferences'),
      el('form', { class: 'panel form', 'aria-label': 'Preferences', onsubmit: e => { e.preventDefault();
        const patch = {}; for (const [k, box] of boxes) if (box.checked !== p[k]) patch[k] = box.checked;
        if (!Object.keys(patch).length) return ok('No changes to save.');
        write(T('preferences.update'), { patch }, 'Preferences saved.'); } },
        boxes.map(([, box, l]) => el('label', { class: 'check' }, box, l)), el('button', { class: 'btn primary', type: 'submit' }, 'Save preferences')));
  }
};
const ROUTES = {
  '': () => pages.home(), recalls: (r) => r.parts[1] ? pages.recall(r.parts[1]) : pages.recalls(null, r.query),
  account: (r) => ({ products: () => r.parts[2] ? pages.product(r.parts[2]) : pages.products(), claims: () => pages.claims(r.parts[2], r.query),
    watchlist: () => pages.watchlist(), saved: () => pages.saved(), alerts: () => pages.alerts(), preferences: () => pages.preferences() }[r.parts[1]] || (() => pages.account()))()
};
const NAV = [['#/', 'Home', r => !r.parts.length], ['#/recalls', 'Recalls', r => r.parts[0] === 'recalls'], ['#/account/products', 'My Products', r => r.parts[1] === 'products'],
  ['#/account/claims', 'Remedy claims', r => r.parts[1] === 'claims'], ['#/account/watchlist', 'Watchlist', r => r.parts[1] === 'watchlist'], ['#/account/saved', 'Saved', r => r.parts[1] === 'saved'],
  ['#/account', 'Account', r => r.parts[0] === 'account' && (!r.parts[1] || r.parts[1] === 'preferences')]];

let ticket = 0;
async function render() {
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
    document.title = ((view.querySelector('.page-title') || view.querySelector('h2'))?.textContent || 'Product Safety Board') + ' | Product Safety Board';
    if (status.dataset.error !== 'true') ok('Signed in as ' + acct.display_name + '.');
  } catch (e) { if (t === ticket) { main.replaceChildren(el('p', { class: 'note' }, e.message, ' ', el('a', { href: '#/' }, 'Go to the home page'))); showError(e); } }
  finally { if (t === ticket) app.setAttribute('aria-busy', 'false'); }
}

app.replaceChildren(
  el('div', { class: 'gov-banner' }, el('div', { class: 'pb-wrap' }, 'A simulated government website for testing. Recall records are real public records; accounts are fictional.')),
  el('header', { class: 'pb-top' }, el('div', { class: 'pb-wrap pb-mast' },
    el('a', { class: 'logo', href: '#/' }, el('span', { class: 'seal', 'aria-hidden': 'true' }, 'PSB'), el('span', {}, el('strong', {}, 'Product Safety Board'), el('small', {}, 'Keeping consumers safe'))),
    el('div', { class: 'right' }, today, alertsLink, el('a', { href: '#/account/preferences', 'data-nav': 'preferences' }, 'Preferences')))),
  el('nav', { class: 'pb-nav', 'aria-label': 'Main' }, el('div', { class: 'pb-wrap' }, navList)),
  el('div', { class: 'pb-wrap' }, status),
  main,
  el('footer', { class: 'pb-foot' }, el('div', { class: 'pb-wrap' },
    el('p', {}, 'Product Safety Board is a simulated agency website. Recall records are real public records (2025 to 2026), shown from the day each was published. Accounts, products and remedy claims are generated or App-modeled.'),
    el('p', {}, 'Not in this build: news releases, product safety warnings, incident reports and category alert sign-up (no data collected or not built yet). Most recall photos are not included in this package.'))));
window.addEventListener('hashchange', () => { delete status.dataset.error; render(); });
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({ csrf: state.csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf: state.csrf } = await request('/session'));
    await render();
  } catch (e) { showError(e); app.setAttribute('aria-busy', 'false'); }
})();
