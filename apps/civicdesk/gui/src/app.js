import {el, download} from '/shared/client.js';
import {PAGES, shell, fmt} from '/src/pages.js';
// CivicDesk pages: a public-comment portal laid out like a rulemaking site (home with search, docket search with a
// refine column, docket, document, comment form, receipt, my comments). Served by the shared Web Host; every control
// calls the same civicdesk.* tools an agent would, over the Host's authenticated Agent MCP bridge, under the same
// policy. Nothing here touches Infra operations. Routes are real paths (the Host serves the page for any route),
// so reload, back/forward and direct visits return the same page and state.
export const T = 'civicdesk.';
// A request that never reached the portal, or whose answer never came back, is reported to the pages as one thing: the
// code "network". It is not a refusal by the portal. The pages say what is and is not known then (a comment may have been
// submitted, a draft may have been saved) and what to do; a repeated write never acts twice, because it reuses its request ID.
export const NETWORK = 'network';
// An answer that does not say what happened: the request never came back (network) or the Host failed (a 5xx status, code "http").
// Either way the write may or may not have gone through, so its request ID is kept and the pages read the portal before they report.
export const unknownOutcome = e => e.code === NETWORK || e.code === 'http';
let csrf = '', tools = [];
const pendingWrites = new Map();

async function request(url, method = 'GET', value) {
  let r, out;
  try {
    r = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {}, ...(method === 'POST' ? {body:JSON.stringify(value)} : {})});
    out = await r.json();
  } catch (e) {throw Object.assign(Error('The portal could not be reached.'), {code:NETWORK, cause:e});}
  // An answer that is not a result: the session is gone (401, 403) or the portal failed (5xx). The pages say which; neither is "not found".
  if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {http:r.status, code:r.status === 401 || r.status === 403 ? 'session' : 'http'}); return out;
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
// unchanged, so a retry after a lost response cannot repeat a committed effect; a refused write releases it. A write whose
// answer was lost keeps it: the next press with the same arguments is answered with the result of the first.
export async function write(name, args, {version = null} = {}) {
  const expected = version || (await call(T + 'comments.list_mine', {})).version;
  const key = name + JSON.stringify(args);
  if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
  try {const out = await call(name, {...args, expected_version:expected, request_id:pendingWrites.get(key)}); pendingWrites.delete(key); return out;}
  catch (e) {if (e.code && !unknownOutcome(e)) pendingWrites.delete(key); throw e;}
}
export {el, download};

// ---- routing ----
const ROUTES = [
  [/^\/$/, 'home'], [/^\/search$/, 'search'], [/^\/search\/document$/, 'searchDocuments'], [/^\/comments$/, 'myComments'],
  [/^\/docket\/([^/]+)$/, 'docket'], [/^\/docket\/([^/]+)\/document$/, 'docketDocuments'], [/^\/document\/([^/]+)\/([^/]+)$/, 'document'],
  [/^\/commenton\/([^/]+)$/, 'commentForm'], [/^\/commenton\/([^/]+)\/review$/, 'review'], [/^\/comment\/([^/]+)$/, 'comment'], [/^\/guidance$/, 'guidance']
];
let renderNumber = 0, renderedAt = 0;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   // the pages place themselves once they are rendered (place() below)
// Every history entry remembers how far its page was scrolled. Following a link starts the new page at the top (or at the
// section a #fragment names); Back and Forward return to the place the page was left at, once the page is rendered again.
// results: the navigation came from a filter, sort or date control; on a narrow screen, where the filters stand above the
// results, the page then opens at the results rather than at its top.
export function navigate(href, {replace = false, results = false} = {}) {
  history.replaceState({...(history.state || {}), scroll:window.scrollY}, '');
  if (replace) history.replaceState({scroll:0}, '', href); else history.pushState({scroll:0}, '', href);
  return render({scroll:results ? 'results' : 'top'});
}
const NARROW = '(max-width:1100px)';
function place(scroll) {
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (target) {target.scrollIntoView({block:'start'}); return;}
  if (scroll === 'results' && window.matchMedia(NARROW).matches) {const r = document.querySelector('[data-results]'); if (r) {r.scrollIntoView({block:'start'}); return;}}
  if (scroll === 'top' || scroll === 'results') window.scrollTo(0, 0);
  else if (scroll === 'restore') window.scrollTo(0, (history.state && Number(history.state.scroll)) || 0);
}
// The page is rebuilt on every navigation, so the keyboard focus would fall back to the top of the document. It is put back
// on the control that had it when that control is on the new page too (a filter box, the sort control), and otherwise on the
// page's own heading, so that Tab continues inside the page that was opened.
function refocus(previousId) {
  const again = previousId ? document.getElementById(previousId) : null;
  if (again) {again.focus({preventScroll:true}); return;}
  const start = document.querySelector('main h1') || document.querySelector('main');
  if (start) {start.tabIndex = -1; start.focus({preventScroll:true});}
}
export async function render({scroll = 'keep', focus = true} = {}) {
  const ticket = ++renderNumber, app = document.querySelector('#app');
  app.setAttribute('aria-busy', 'true');
  const focused = document.activeElement && document.activeElement !== document.body ? (document.activeElement.id || null) : null;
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
  renderedAt = performance.now();
  place(scroll);
  if (focus) refocus(focused);
}
// A second click of a double click lands on whatever the new page put under the pointer: the acknowledgment box of a review
// page that has just opened, the × of the next filter chip. A pointer click at the same spot within 700 ms of the previous
// one, with the page rebuilt in between, is therefore not an action; keyboard activation (Enter, Space) is never held back.
let lastClick = null;
document.addEventListener('click', e => {
  const now = performance.now(), previous = lastClick;
  lastClick = {t:now, x:e.clientX, y:e.clientY};
  if (previous && e.detail > 0 && now - previous.t < 700 && Math.hypot(e.clientX - previous.x, e.clientY - previous.y) < 8 && renderedAt > previous.t) {
    e.preventDefault(); e.stopPropagation(); lastClick = previous;
  }
}, true);
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href'); if (!href.startsWith('/') || a.hasAttribute('download') || a.target === '_blank') return;
  e.preventDefault(); navigate(href);
});
window.addEventListener('popstate', () => {render({scroll:'restore'});});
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
  if (!history.state) history.replaceState({scroll:0}, '');
  await render({scroll:'keep', focus:false});
})();
