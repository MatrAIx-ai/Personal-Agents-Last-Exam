import {el} from '/shared/client.js';
import {PAGES, shell, fmt} from '/src/pages.js';
// Cadence pages: a studio class marketplace laid out like the product it models (home, studio search beside a map,
// studio page, class search and class page, reservations, waitlist, plan, how it works). Served by the shared Web
// Host; every control calls the same cadence.* tools an agent would, over the Host's authenticated Agent MCP bridge,
// under the same policy. Nothing here touches Infra operations. Routes are real paths (the Host serves the page for
// any route), so reload, back/forward and direct visits return the same page and state.
export const T = 'cadence.';
let csrf = '', tools = [];
const pendingWrites = new Map(), images = new Map();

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
// Studio pictures are package assets read through the App's own tool (cadence.studios.image) and shown from a blob
// URL, so the page shows exactly the bytes an agent would receive. A studio without a picture gets a placeholder.
// The asset is 320 by 200. Its file name ends in the photograph's label (<studio>.<label>.jpg), and the Web App ships the
// same photograph at 640 by 400 as /photo-<label>.jpg; a large picture box (the studio page's hero) shows that rendition.
function studioPicture(studioId) {
  if (!images.has(studioId)) images.set(studioId, (async () => {
    try {
      const r = await call(T + 'studios.image', {id:studioId}), label = /\.([a-z0-9-]+)\.jpe?g$/.exec(r.file.filename || '');
      return {url:URL.createObjectURL(new Blob([Uint8Array.from(atob(r.file.base64), c => c.charCodeAt(0))], {type:r.file.mime_type})), large:label ? '/photo-' + label[1] + '.jpg' : null};
    } catch {return null;}
  })());
  return images.get(studioId);
}
export async function studioImage(studioId) {const p = await studioPicture(studioId); return p ? p.url : null;}
export async function studioPhoto(studioId) {const p = await studioPicture(studioId); return p ? p.large || p.url : null;}
export {el};

// ---- routing ----
const ROUTES = [
  [/^\/$/, 'home'], [/^\/search$/, 'search'], [/^\/classes$/, 'classes'], [/^\/studio\/([^/]+)$/, 'studio'], [/^\/class\/([^/]+)$/, 'classPage'],
  [/^\/reservations$/, 'reservations'], [/^\/reservation\/([^/]+)$/, 'reservation'], [/^\/waitlist$/, 'waitlist'], [/^\/plan$/, 'plan'], [/^\/account$/, 'account'], [/^\/how-it-works$/, 'howItWorks']
];
let renderNumber = 0;
export function navigate(href, {replace = false} = {}) {
  // A new page starts at the top, whether a link or a completed action (booking, move, cancellation) opened it; a refresh in place keeps its position.
  if (replace) history.replaceState(null, '', href); else {history.pushState(null, '', href); window.scrollTo(0, 0);}
  return render();
}
export async function render() {
  const ticket = ++renderNumber, app = document.querySelector('#app');
  app.setAttribute('aria-busy', 'true');
  // A direct visit or reload starts from an empty page: say so while the first reads run, instead of showing nothing.
  if (!app.childElementCount) app.replaceChildren(el('p', {class:'loading', role:'status'}, 'Loading…'));
  const query = Object.fromEntries(new URLSearchParams(location.search));
  let page = null, params = [];
  for (const [re, name] of ROUTES) {const m = location.pathname.match(re); if (m) {page = name; params = m.slice(1).map(decodeURIComponent); break;}}
  const ctx = {call, has, write, el, navigate, query, T, fmt, studioImage, studioPhoto, account:null};
  let body;
  try {ctx.account = (await call(T + 'account.get', {})).account; body = page ? await PAGES[page](ctx, ...params) : PAGES.notFound(ctx);}
  catch (e) {body = PAGES.error(ctx, e);}
  if (ticket !== renderNumber) return;
  document.body.dataset.page = page || 'not-found';
  app.replaceChildren(shell(ctx, body));
  app.setAttribute('aria-busy', 'false');
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const href = a.getAttribute('href'); if (!href.startsWith('/') || a.hasAttribute('download') || a.target === '_blank') return;
  e.preventDefault(); navigate(href).then(() => {if (!href.includes('#')) window.scrollTo(0, 0); else toAnchor();});
});
// A link to a part of a page (/how-it-works#credits, a studio's #schedule) scrolls to that part once the page is drawn.
function toAnchor() {const id = decodeURIComponent(location.hash.slice(1)), target = id && /^[\w-]+$/.test(id) ? document.getElementById(id) : null; if (target) target.scrollIntoView();}
window.addEventListener('popstate', () => {render().then(toAnchor);});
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
    document.querySelector('#app').replaceChildren(shell({el, fmt, account:null}, el('div', {class:'container error-page'}, el('h1', {}, 'Open the access link'), el('p', {}, 'This page needs the access link the Web Host printed when it started. ' + e.message))));
    document.querySelector('#app').setAttribute('aria-busy', 'false'); return;
  }
  await render(); toAnchor();
})();
