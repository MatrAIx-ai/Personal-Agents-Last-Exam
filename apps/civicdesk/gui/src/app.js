import {el, download} from '/shared/client.js';
import {PAGES, shell, fmt} from '/src/pages.js';
// CivicDesk pages: a public-comment portal laid out like a rulemaking site (home with search, docket search with a
// refine column, docket, document, comment form, receipt, my comments). Served by the shared Web Host; every control
// calls the same civicdesk.* tools an agent would, over the Host's authenticated Agent MCP bridge, under the same
// policy. Nothing here touches Infra operations. Routes are real paths (the Host serves the page for any route),
// so reload, back/forward and direct visits return the same page and state.
export const T = 'civicdesk.';
let csrf = '', tools = [];
const pendingWrites = new Map();

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {}, ...(method === 'POST' ? {body:JSON.stringify(value)} : {})});
  const out = await r.json(); if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {http:r.status}); return out;
}
export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments:args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const message = {stale_version:'This page is out of date: your drafts or comments changed after it was opened. Nothing was changed.', permission_denied:'This operation is not allowed for the current account and policy.'}[r.status] || r.message || r.status;
    throw Object.assign(Error(message), {code:r.status});
  }
  return r;
}
export const has = name => tools.some(t => t.name === name);
// A write carries the version the page was rendered with: pages take it from the list they showed and from each write's
// result, so a page that is out of date is refused with stale_version instead of acting on records it never showed. A page
// that passes no version is fresh and reads the current one first. The request ID is reused while the arguments are
// unchanged, so a retry after a lost response cannot repeat a committed effect; a refused write releases it.
export async function write(name, args, {version = null} = {}) {
  const expected = version || (await call(T + 'comments.list_mine', {})).version;
  const key = name + JSON.stringify(args);
  if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
  try {const out = await call(name, {...args, expected_version:expected, request_id:pendingWrites.get(key)}); pendingWrites.delete(key); return out;}
  catch (e) {if (e.code) pendingWrites.delete(key); throw e;}
}
export {el, download};

// ---- routing ----
const ROUTES = [
  [/^\/$/, 'home'], [/^\/search$/, 'search'], [/^\/search\/document$/, 'searchDocuments'], [/^\/comments$/, 'myComments'],
  [/^\/docket\/([^/]+)$/, 'docket'], [/^\/docket\/([^/]+)\/document$/, 'docketDocuments'], [/^\/document\/([^/]+)\/([^/]+)$/, 'document'],
  [/^\/commenton\/([^/]+)$/, 'commentForm'], [/^\/commenton\/([^/]+)\/review$/, 'review'], [/^\/comment\/([^/]+)$/, 'comment'], [/^\/guidance$/, 'guidance']
];
let renderNumber = 0;
export function navigate(href, {replace = false} = {}) {
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  return render();
}
export async function render() {
  const ticket = ++renderNumber, app = document.querySelector('#app');
  app.setAttribute('aria-busy', 'true');
  const query = Object.fromEntries(new URLSearchParams(location.search));
  let page = null, params = [];
  for (const [re, name] of ROUTES) {const m = location.pathname.match(re); if (m) {page = name; params = m.slice(1).map(decodeURIComponent); break;}}
  const ctx = {call, has, write, el, download, navigate, query, T, fmt};
  let body;
  try {body = page ? await PAGES[page](ctx, ...params) : PAGES.notFound(ctx);}
  catch (e) {body = PAGES.error(ctx, e);}
  if (ticket !== renderNumber) return;
  document.body.dataset.page = page || 'not-found';
  app.replaceChildren(shell(ctx, body));
  app.setAttribute('aria-busy', 'false');
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href'); if (!href.startsWith('/') || a.hasAttribute('download') || a.target === '_blank') return;
  e.preventDefault(); navigate(href).then(() => {if (!href.includes('#')) window.scrollTo(0, 0);});
});
window.addEventListener('popstate', () => {render();});
document.addEventListener('submit', e => {
  const f = e.target; if (!(f instanceof HTMLFormElement) || !f.dataset.navigate) return;
  e.preventDefault(); const q = new URLSearchParams(new FormData(f)); for (const [k, v] of [...q]) if (v === '') q.delete(k);
  navigate(f.getAttribute('action') + (q.toString() ? '?' + q : ''));
});

// ---- session ----
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) {history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token}));}
    else ({csrf} = await request('/session'));
    tools = (await request('/api/tools')).tools;
  } catch (e) {
    document.querySelector('#app').replaceChildren(shell({el, fmt}, el('div', {class:'container error-page'}, el('h1', {}, 'Open the access link'), el('p', {}, 'This page needs the access link the Web Host printed when it started. ' + e.message))));
    document.querySelector('#app').setAttribute('aria-busy', 'false'); return;
  }
  await render();
})();
