import {el} from '/shared/client.js';
import {PAGES as STORE_PAGES, shell, photos} from '/src/pages.js';
import {PAGES as LENS_PAGES, BARE} from '/src/lenses.js';
import {PAGES as ORDER_PAGES} from '/src/orders.js';
const PAGES = {...STORE_PAGES, ...LENS_PAGES, ...ORDER_PAGES};
// Framewright pages: an online glasses store laid out like the retailer it models (frame list with filters, frame
// page, favorites, insurance, lens steps, bag, checkout, orders, returns, account). Served by the shared Web Host; every control calls the same framewright.* tools an agent
// would, over the Host's authenticated Agent MCP bridge, under the same policy. Nothing here touches Infra operations.
// Routes are real paths (the Host serves the page for any route), so reload, back/forward and direct visits return the
// same page and state. The browser keeps no business state of its own.
export const T = 'framewright.';
let csrf = '', tools = [];
// The frame photographs (see pages.js): asks once for the second views and the credits kept beside the pictures.
const previewReady = fetch('/frames/open/index.json').then(r => r.ok ? r.json() : {}).then(m => {if (m && typeof m === 'object') {photos.views = m.views || {}; photos.credits = m.credits || [];}}).catch(() => {});
const pendingWrites = new Map();

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {}, ...(method === 'POST' ? {body:JSON.stringify(value)} : {})});
  const out = await r.json(); if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {http:r.status}); return out;
}
export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments:args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const message = {stale_version:'This record changed in the meantime. Reload the page and try again.', permission_denied:'This operation is not allowed for the current account and policy.'}[r.status] || r.message || r.status;
    throw Object.assign(Error(message), {code:r.status, result:r});
  }
  return r;
}
export const has = name => tools.some(t => t.name === name);
// A write observes the current version and reuses its request ID while its arguments are unchanged, so a retry after
// a lost response cannot repeat a committed effect.
export async function write(name, args) {
  const version = (await call(T + 'account.get', {})).version;
  const key = name + JSON.stringify(args);
  if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
  const out = await call(name, {...args, expected_version:version, request_id:pendingWrites.get(key)});
  pendingWrites.delete(key); return out;
}

// ---- routing ----
const ROUTES = [[/^\/$/, 'home'], [/^\/eyeglasses$/, 'eyeglasses'], [/^\/frame\/([^/]+)$/, 'frame'], [/^\/favorites$/, 'favorites'], [/^\/account$/, 'account'],
  [/^\/lenses\/([^/]+)$/, 'lenses'], [/^\/bag$/, 'bag'], [/^\/prescriptions$/, 'prescriptions'],
  [/^\/insurance$/, 'insurance'], [/^\/checkout$/, 'checkout'], [/^\/orders$/, 'orders'], [/^\/orders\/([^/]+)$/, 'order'], [/^\/returns\/([^/]+)$/, 'returned'], [/^\/credits$/, 'credits']];
let renderNumber = 0;
export function navigate(href, {replace = false} = {}) {
  // A new page starts at the top; a refresh in place (a filter, a saved color) keeps its position.
  if (replace) history.replaceState(null, '', href); else {history.pushState(null, '', href); window.scrollTo(0, 0);}
  return render();
}
export async function render() {
  const ticket = ++renderNumber, app = document.querySelector('#app');
  app.setAttribute('aria-busy', 'true');
  if (!app.childElementCount) app.replaceChildren(el('p', {class:'loading', role:'status'}, 'Loading…'));
  const query = Object.fromEntries(new URLSearchParams(location.search));
  let page = null, params = [];
  for (const [re, name] of ROUTES) {const m = location.pathname.match(re); if (m) {page = name; params = m.slice(1).map(decodeURIComponent); break;}}
  const ctx = {call, has, write, el, navigate, render, query, T, account:null};
  let body;
  try {await previewReady; ctx.account = (await call(T + 'account.get', {})).account; body = page ? await PAGES[page](ctx, ...params) : PAGES.notFound(ctx);}
  catch (e) {body = PAGES.error(ctx, e);}
  if (ticket !== renderNumber) return;
  document.body.dataset.page = page || 'not-found';
  app.replaceChildren(BARE.has(page) && ctx.account ? body : shell(ctx, body));
  app.setAttribute('aria-busy', 'false');
  // What a press just produced is brought into view: the message about it (data-flash), or the part of the page it
  // opened (data-reveal). Without this a refusal shown at the top of a long page would be above the window.
  const shown = app.querySelector('[data-flash]') || app.querySelector('[data-reveal]');
  if (shown) {
    const box = shown.getBoundingClientRect();
    if (box.top < 90 || box.bottom > window.innerHeight) shown.scrollIntoView({block:'center', behavior:'instant'});
    if (shown.hasAttribute('data-flash')) shown.focus({preventScroll:true});
  }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href'); if (!href.startsWith('/') || a.hasAttribute('download') || a.target === '_blank') return;
  e.preventDefault(); navigate(href, {replace:a.dataset.keep === 'place'});
});
window.addEventListener('popstate', () => {render();});
document.addEventListener('submit', e => {
  const f = e.target; if (!(f instanceof HTMLFormElement) || !f.dataset.navigate) return;
  e.preventDefault(); const q = new URLSearchParams(new FormData(f)); for (const [k, v] of [...q]) if (v === '') q.delete(k);
  navigate(f.getAttribute('action') + (q.toString() ? '?' + q : ''));
});
document.addEventListener('change', e => {
  const s = e.target; if (!(s instanceof HTMLSelectElement) || !s.form || !s.form.dataset.navigate || !s.form.dataset.auto) return;
  s.form.requestSubmit();
});

// ---- session ----
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token}));}
    else ({csrf} = await request('/session'));
    tools = (await request('/api/tools')).tools;
  } catch (e) {
    document.querySelector('#app').replaceChildren(shell({el, account:null, query:{}}, el('div', {class:'container error-page'}, el('h1', {}, 'Open the access link'), el('p', {}, 'This page needs the access link the Web Host printed when it started. ' + e.message))));
    document.querySelector('#app').setAttribute('aria-busy', 'false'); return;
  }
  await render();
})();
