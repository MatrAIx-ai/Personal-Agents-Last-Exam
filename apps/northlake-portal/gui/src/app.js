import {el, transfer} from '/shared/client.js';
import {shell, fmt} from '/src/ui.js';
import {PAGES} from '/src/pages.js';
// Northlake Patient Portal pages: a hospital patient portal laid out like the product it models (home feed, message
// center, visits, scheduling and provider finder, billing with its account tabs, test results, medications, health
// summary, letters, insurance, profile). Served by the shared Web Host; every control calls the same
// northlake-portal.* tools an agent would, over the Host's authenticated Agent MCP bridge, under the same policy.
// Nothing here touches Infra operations. Routes are real paths (the Host serves the page for any route), so reload,
// back/forward and direct visits return the same page and state.
export const T = 'northlake-portal.';
let csrf = '', tools = [];
const pendingWrites = new Map();

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers:method === 'POST' ? {'Content-Type':'application/json', 'X-Pale-CSRF':csrf} : {}, ...(method === 'POST' ? {body:JSON.stringify(value)} : {})});
  const out = await r.json(); if (!r.ok) throw Object.assign(Error(out.error || 'Request failed'), {http:r.status}); return out;
}
export async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments:args});
  if (!['ok', 'committed', 'ready'].includes(r.status)) {
    const message = {stale_version:'This record changed in the meantime. Reload the page and try again.', permission_denied:'This action is not allowed for the current account and policy.'}[r.status] || r.message || r.status;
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
  try {
    const out = await call(name, {...args, expected_version:version, request_id:pendingWrites.get(key)});
    pendingWrites.delete(key); return out;
  } catch (e) {
    // A business refusal (identity_required, exceeds_balance, ...) is a recorded outcome of that request ID; the next
    // attempt, after the user or the task has changed the state, is a new request. A lost response keeps the ID.
    if (e.code) pendingWrites.delete(key);
    throw e;
  }
}
export {el};

// ---- routing ----
const ROUTES = [
  [/^\/$/, 'home'],
  [/^\/messages$/, 'messages'], [/^\/messages\/new$/, 'newMessage'], [/^\/messages\/([^/]+)$/, 'conversation'],
  [/^\/visits$/, 'visits'], [/^\/visits\/([^/]+)$/, 'visit'], [/^\/schedule$/, 'schedule'], [/^\/providers$/, 'providers'], [/^\/providers\/([^/]+)$/, 'provider'], [/^\/waitlist$/, 'waitlist'], [/^\/care-team$/, 'careTeam'],
  [/^\/billing$/, 'billing'], [/^\/billing\/account$/, 'billingAccount'], [/^\/billing\/claims\/([^/]+)$/, 'claim'], [/^\/billing\/pay$/, 'pay'], [/^\/billing\/statements\/([^/]+)$/, 'statement'],
  [/^\/results$/, 'results'], [/^\/results\/([^/]+)$/, 'result'], [/^\/medications$/, 'medications'], [/^\/health-summary$/, 'healthSummary'], [/^\/letters$/, 'letters'], [/^\/letters\/([^/]+)$/, 'letter'],
  [/^\/insurance$/, 'insurance'], [/^\/profile$/, 'profile']
];
let renderNumber = 0;
// Every navigation that adds a history entry (a link, a form, an action's result page) starts at the top, so a notice
// placed at the head of the new page is on screen; a replace keeps the position, as does a link to an anchor.
export async function navigate(href, {replace = false} = {}) {
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  await render();
  if (!replace && !href.includes('#')) window.scrollTo(0, 0);
}
export async function render() {
  const ticket = ++renderNumber, app = document.querySelector('#app');
  app.setAttribute('aria-busy', 'true');
  const query = Object.fromEntries(new URLSearchParams(location.search));
  let page = null, params = [];
  for (const [re, name] of ROUTES) {const m = location.pathname.match(re); if (m) {page = name; params = m.slice(1).map(decodeURIComponent); break;}}
  const ctx = {call, has, write, el, transfer, navigate, query, T, fmt, account:null, page:page || 'not-found'};
  let body;
  try {
    ctx.account = (await call(T + 'account.get', {})).account;
    const i = ctx.account.interstitial;
    // While an interstitial page is pending, the portal refuses every other call, so the page shows it instead.
    body = i && i.status === 'pending' ? PAGES.interstitial(ctx, i) : page ? await PAGES[page](ctx, ...params) : PAGES.notFound(ctx);
  } catch (e) {body = PAGES.error(ctx, e);}
  if (ticket !== renderNumber) return;
  document.body.dataset.page = page || 'not-found';
  app.replaceChildren(shell(ctx, body));
  app.setAttribute('aria-busy', 'false');
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href'); if (!href.startsWith('/') || a.hasAttribute('download') || a.target === '_blank') return;
  e.preventDefault(); navigate(href);
});
window.addEventListener('popstate', () => {render();});
document.addEventListener('submit', e => {
  const f = e.target; if (!(f instanceof HTMLFormElement) || !f.dataset.navigate) return;
  e.preventDefault(); const q = new URLSearchParams(new FormData(f)); for (const [k, v] of [...q]) if (v === '') q.delete(k);
  navigate(f.getAttribute('action') + (q.toString() ? '?' + q : ''));
});
document.addEventListener('change', e => {
  const s = e.target; if (!(s instanceof HTMLSelectElement) && !(s instanceof HTMLInputElement) || !s.form || !s.form.dataset.navigate || !s.form.dataset.auto) return;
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
    document.querySelector('#app').replaceChildren(shell({el, fmt, account:null, page:'error'}, el('div', {class:'page error-page'}, el('h1', {}, 'Open the access link'), el('p', {}, 'This page needs the access link the Web Host printed when it started. ' + e.message))));
    document.querySelector('#app').setAttribute('aria-busy', 'false'); return;
  }
  await render();
})();
