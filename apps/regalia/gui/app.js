// Regalia submission site: session, Agent-tool transport, routing and the page shell.
// The pages and their order follow the student side of the open-source Vireo ETD system. Every value on screen comes
// from the App's Agent read tools at the moment the page is drawn. A write carries the state version the page observed
// and a request ID that an unchanged retry reuses. The page keeps no business state of its own.
import {el, setZone, zoneName, readable} from './lib.js';
import homePage from './pages/home.js';
import {historyPage, newPage} from './pages/history.js';
import formPage from './pages/form.js';
import donePage from './pages/done.js';
import viewPage from './pages/view.js';

const ROUTES = [
  {match: /^\/$/, page: homePage, nav: 'home'},
  {match: /^\/submission\/history$/, page: historyPage, nav: 'history'},
  {match: /^\/submission\/new$/, page: newPage, nav: 'new'},
  {match: /^\/submission\/step\/([1-5])$/, page: (ctx, m) => formPage(ctx, Number(m[1])), nav: 'form'},
  {match: /^\/submission\/complete$/, page: ctx => donePage(ctx, false), nav: 'complete'},
  {match: /^\/submission\/corrected$/, page: ctx => donePage(ctx, true), nav: 'corrected'},
  {match: /^\/submission\/view$/, page: viewPage, nav: 'view'}
];
// The addresses of the first version of this site.
const MOVED = {'/status': '/submission/history', '/deposit': '/submission/view#deposit', '/receipt': '/submission/view#deposit'};

// ---- Transport -----------------------------------------------------------------------------------
let csrf = '', tools = new Set(), renderTicket = 0;
const pendingWrites = new Map();
class AppError extends Error { constructor(code, message, result) { super(message); this.code = code; this.result = result; } }

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  let out; try { out = await r.json(); } catch { out = {}; }
  if (!r.ok) throw new AppError(r.status === 401 ? 'session' : 'host', out.error || 'The site could not be reached.');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.status !== 'ok' && r.status !== 'committed') throw new AppError(r.status, r.message || r.status, r);
  return r;
}

// ---- Page context --------------------------------------------------------------------------------
function makeContext(query) {
  const ctx = {
    query, version: null, status: null, call,
    can: name => tools.has(name),
    // Reads that draw one page. All of them must report the same state version, or they are read again.
    async read(list) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const results = await Promise.all(list.map(([name, args]) => call(name, args || {})));
        const v = results.map(r => JSON.stringify(r.version));
        if (v.every(x => x === v[0])) {
          ctx.version = results[0].version;
          // Pages format dates as soon as they have read, so the university's zone is set here, before any formatting.
          list.forEach(([name], i) => { if (name === 'regalia.status.get') setZone(results[i].university.time_zone); });
          return results;
        }
      }
      throw new AppError('busy', 'The site is changing quickly. Please reload the page.');
    },
    // A write at the version this page observed. An unchanged retry after a lost answer reuses its request ID.
    async write(name, args) {
      if (!tools.has(name)) throw new AppError('permission_denied', 'This session cannot make that change.');
      const payload = {...args, expected_version: ctx.version};
      const key = name + JSON.stringify(payload);
      if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
      const result = await call(name, {...payload, request_id: pendingWrites.get(key)});
      pendingWrites.delete(key);
      ctx.version = result.version;   // the next save on this page follows this one
      return result;
    },
    navigate, toast, explain, redirect: href => ({redirect: href})
  };
  return ctx;
}

// ---- Errors in words -----------------------------------------------------------------------------
function explain(error) {
  const c = error?.code, m = readable(error?.message);
  if (c === 'stale_version') return 'Your record changed after you opened this page, so nothing was saved or submitted. Reload the page to see the latest and try again.';
  if (c === 'version_not_approved') return 'This version has not passed format review on its own, so the Graduate College cannot accept it for deposit. Choose a version marked "Format approved". (' + m + ')';
  if (c === 'already_deposited') return 'Your dissertation has already been deposited, and a deposit is final. (' + m + ')';
  if (c === 'deadline_passed') return 'The deposit deadline has passed. (' + m + ')';
  if (c === 'deposit_not_open') return 'Deposit is not open yet: it opens after a passing defense result is recorded. (' + m + ')';
  if (c === 'permission_denied') return 'Your access in this session does not allow this change.';
  if (c === 'session') return 'Your sign-in link has expired. Open the access link printed by the site host.';
  if (c === 'file_too_large') return 'This file is too large. This site takes files of up to 16 KB.';
  if (c === 'invalid_attachment') return 'This file could not be read as a PDF or plain text.';
  if (c === 'invalid_bundle') return 'This account has no room for another file.';
  if (c === 'invalid_input') return 'Choose a version and an embargo before you submit. (' + m + ')';
  return m || 'Something went wrong.';
}

function toast(text, bad) {
  const region = document.querySelector('#toasts');
  region.replaceChildren();
  const t = el('div', {class: 'toast', role: 'status'}, el('span', {class: 'toast-icon', 'aria-hidden': 'true'}, bad ? '!' : '✓'), text);
  region.append(t);
  setTimeout(() => t.classList.add('leaving'), 3800);
  setTimeout(() => t.remove(), 4300);
}

// ---- Shell ---------------------------------------------------------------------------------------
function header(s) {
  return el('header', {class: 'topbar'},
    el('div', {class: 'userbar'}, el('a', {href: '/submission/history', 'data-link': true, 'data-nav': 'history'}, 'Submission History'), el('span', {'data-testid': 'signed-in', title: s.account.email}, s.account.name)),
    el('div', {class: 'brandbar'}, el('div', {class: 'wrap'}, el('a', {href: '/', 'data-link': true, class: 'brand'}, el('img', {src: '/img/crest.png', alt: '', width: 34, height: 40}),
      el('span', {class: 'brand-text'}, el('strong', {'data-testid': 'university'}, s.university.name), el('small', {}, s.university.graduate_office))))));
}
function footer(s) {
  return el('footer', {class: 'site-foot'}, el('div', {class: 'wrap'},
    el('span', {}, s.university.name + ' is fictional; every person, title and record on this site is invented.'), el('span', {}, 'Times are in ' + zoneName() + '.'), el('span', {class: 'nowrap'}, s.university.office_email)));
}

// ---- Router --------------------------------------------------------------------------------------
function navigate(href, {replace = false, keep = false} = {}) {
  const u = new URL(href, location.origin);
  history[replace ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  return render({keep});
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); navigate(a.getAttribute('href'));
});
window.addEventListener('popstate', () => render());

const root = () => document.querySelector('#app');
function statePage(title, text, kind) {
  return el('div', {class: 'state-page ' + (kind || ''), 'data-testid': 'state-page'}, el('div', {class: 'state-card'},
    el('img', {src: '/img/crest.png', alt: '', width: 64, height: 74}), el('h1', {}, title), el('p', {}, text)));
}
async function render({keep = false} = {}) {
  const ticket = ++renderTicket;
  const moved = MOVED[location.pathname];
  if (moved) history.replaceState(null, '', moved.replace('#', location.search + '#'));
  const path = location.pathname, route = ROUTES.find(r => r.match.test(path));
  root().setAttribute('aria-busy', 'true');
  try {
    const ctx = makeContext(new URLSearchParams(location.search));
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const view = route ? await route.page(ctx, route.match.exec(path)) : null;
    if (ticket !== renderTicket) return;
    if (view?.redirect) { history.replaceState(null, '', view.redirect); return render(); }
    const s = ctx.status || (await ctx.read([['regalia.status.get']]))[0];
    const node = view ? view.node : el('section', {class: 'page'}, el('h1', {}, 'We could not find that page'), el('p', {}, 'The link may be out of date.'),
      el('p', {}, el('a', {href: '/submission/history', 'data-link': true, class: 'btn btn-primary'}, 'Go to Submission History')));
    document.title = (view ? view.title : 'Page not found') + ' · ' + s.university.name;
    const y = window.scrollY;
    root().replaceChildren(header(s), el('main', {id: 'main', class: 'wrap main', 'data-page': route ? route.nav : 'missing'}, node), footer(s));
    const target = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (keep) window.scrollTo(0, y); else if (target) target.scrollIntoView({block: 'start'}); else window.scrollTo(0, 0);
  } catch (error) {
    if (ticket !== renderTicket) return;
    if (error.code === 'session') root().replaceChildren(statePage('Sign-in link required', 'This site opens from the access link its host prints when it starts. Open that link to continue.', 'denied'));
    else root().replaceChildren(statePage('This page could not be loaded', explain(error), 'error'));
  } finally { if (ticket === renderTicket) root().setAttribute('aria-busy', 'false'); }
}

async function boot() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
  } catch {
    root().replaceChildren(statePage('Sign-in link required', 'This site opens from the access link its host prints when it starts. Open that link to continue.', 'denied'));
    root().setAttribute('aria-busy', 'false');
    return;
  }
  await render();
}
boot();
