// Regalia deposit site: session, Agent-tool transport, routing and the page shell.
// Every value on screen comes from the App's Agent read tools at the moment the page is drawn; the one write, the
// deposit, goes through regalia.deposit.submit with the state version the deposit view observed when it was opened
// and a request ID that an unchanged retry reuses. The page keeps no business state of its own.
import {el, setZone, stamp, dayShort, zoneName, readable, programLine} from './lib.js';
import statusPage from './pages/status.js';
import depositPage from './pages/deposit.js';
import receiptPage from './pages/receipt.js';

const ROUTES = [
  {match: /^\/status$/, page: statusPage, nav: 'status'},
  {match: /^\/deposit$/, page: depositPage, nav: 'deposit'},
  {match: /^\/receipt$/, page: receiptPage, nav: 'receipt'}
];
const STEPS = [
  {id: 'status', label: 'Submission status', href: '/status'},
  {id: 'deposit', label: 'Deposit', href: '/deposit'},
  {id: 'receipt', label: 'Receipt', href: '/receipt'}
];

// ---- Transport -----------------------------------------------------------------------------------
let csrf = '', tools = new Set(), renderTicket = 0;
const pendingWrites = new Map();
class AppError extends Error { constructor(code, message, result) { super(message); this.code = code; this.result = result; } }

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  let out; try { out = await r.json(); } catch { out = {}; }
  if (!r.ok) throw new AppError(r.status === 401 ? 'session' : 'host', out.error || 'The deposit site could not be reached.');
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
    query, version: null, status: null,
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
      throw new AppError('busy', 'The deposit site is changing quickly. Please reload the page.');
    },
    // A write at the version this page observed. An unchanged retry after a lost answer reuses its request ID.
    async write(name, args) {
      if (!tools.has(name)) throw new AppError('permission_denied', 'This session cannot make that change.');
      const payload = {...args, expected_version: ctx.version};
      const key = name + JSON.stringify(payload);
      if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
      const result = await call(name, {...payload, request_id: pendingWrites.get(key)});
      pendingWrites.delete(key);
      return result;
    },
    navigate, toast, explain
  };
  return ctx;
}

// ---- Errors in words -----------------------------------------------------------------------------
function explain(error) {
  const c = error?.code, m = readable(error?.message);
  if (c === 'stale_version') return 'Your record changed after you opened this page, so nothing was deposited. Reload the page to see the latest and choose again.';
  if (c === 'version_not_approved') return 'This version has not passed format review on its own, so the Graduate College cannot accept it for deposit. Choose a version marked "Format approved". (' + m + ')';
  if (c === 'already_deposited') return 'Your dissertation has already been deposited, and a deposit is final. (' + m + ')';
  if (c === 'deadline_passed') return 'The deposit deadline has passed. (' + m + ')';
  if (c === 'deposit_not_open') return 'Deposit is not open yet: it opens after a passing defense result is recorded. (' + m + ')';
  if (c === 'permission_denied') return 'Your access in this session does not allow a deposit.';
  if (c === 'session') return 'Your sign-in link has expired. Open the access link printed by the site host.';
  if (c === 'invalid_input') return 'Choose a version and an embargo before you submit. (' + m + ')';
  return m || 'Something went wrong.';
}

function toast(text) {
  const region = document.querySelector('#toasts');
  region.replaceChildren();
  const t = el('div', {class: 'toast', role: 'status'}, el('span', {class: 'toast-icon', 'aria-hidden': 'true'}, '✓'), text);
  region.append(t);
  setTimeout(() => t.classList.add('leaving'), 3800);
  setTimeout(() => t.remove(), 4300);
}

// ---- Shell ---------------------------------------------------------------------------------------
function header(s) {
  return el('header', {class: 'topbar'}, el('div', {class: 'wrap topbar-row'},
    el('a', {href: '/status', 'data-link': true, class: 'brand'},
      el('img', {src: '/img/crest.png', alt: '', width: 44, height: 51}),
      el('span', {class: 'brand-text'}, el('strong', {'data-testid': 'university'}, s.university.name),
        el('small', {}, s.university.graduate_office + ' · Thesis and Dissertation Deposit'))),
    el('div', {class: 'who', 'data-testid': 'signed-in'}, el('span', {class: 'who-label'}, 'Signed in as'),
      el('strong', {}, s.account.name), el('small', {}, s.account.email))));
}
// Step markers: done when the step's outcome exists (a pass for status, a deposit for deposit and receipt).
function sidebar(s, navId) {
  const deposited = !!s.deposit.record, passed = s.defense_result === 'passed' || s.defense_result === 'passed_with_revisions';
  const done = {status: passed, deposit: deposited, receipt: deposited};
  return el('aside', {class: 'sidebar'},
    el('div', {class: 'side-card'}, el('span', {class: 'eyebrow'}, programLine(s.account)),
      el('strong', {class: 'side-title', 'data-testid': 'dissertation-title'}, (s.versions.find(v => v.document_kind === 'dissertation') || {}).document_title || 'Dissertation')),
    el('nav', {class: 'steps', 'aria-label': 'Deposit steps'}, el('ol', {},
      STEPS.map((step, i) => el('li', {}, el('a', {href: step.href, 'data-link': true, 'data-nav': step.id, class: 'step' + (step.id === navId ? ' active' : '') + (done[step.id] ? ' done' : ''),
        'aria-current': step.id === navId ? 'page' : false},
      el('span', {class: 'step-num', 'aria-hidden': 'true'}, done[step.id] ? '✓' : String(i + 1)), el('span', {}, step.label)))))),
    el('div', {class: 'side-deadline', 'data-testid': 'side-deadline'}, el('span', {class: 'eyebrow'}, s.term.name + ' deposit deadline'),
      el('strong', {}, dayShort(s.deposit.deadline)), el('small', {}, stamp(s.deposit.deadline).split(', ').pop())),
    el('p', {class: 'side-help'}, 'Questions about format review or deposit? Write to the ', s.university.graduate_office, ' at ',
      el('span', {class: 'nowrap'}, s.university.office_email), '.'));
}
function footer(s) {
  return el('footer', {class: 'site-foot'}, el('div', {class: 'wrap foot-row'},
    el('p', {}, 'Times are shown in the university\'s time zone' + (s ? ', ' + zoneName() : '') + '.'),
    el('p', {}, (s ? s.university.name : 'Regalia') + ' is fictional; every person, title and record on this site is invented.')));
}

// ---- Router --------------------------------------------------------------------------------------
function navigate(href, {replace = false} = {}) {
  const u = new URL(href, location.origin);
  history[replace ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  return render();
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
async function render() {
  const ticket = ++renderTicket;
  if (location.pathname === '/') history.replaceState(null, '', '/status' + location.search);
  const path = location.pathname, route = ROUTES.find(r => r.match.test(path));
  root().setAttribute('aria-busy', 'true');
  try {
    const ctx = makeContext(new URLSearchParams(location.search));
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const view = route ? await route.page(ctx) : null;
    if (ticket !== renderTicket) return;
    const s = ctx.status || (await ctx.read([['regalia.status.get']]))[0];
    setZone(s.university.time_zone);
    const node = view ? view.node : el('section', {class: 'page'}, el('div', {class: 'empty big'},
      el('h1', {}, 'We could not find that page'), el('p', {}, 'The link may be out of date.'), el('a', {href: '/status', 'data-link': true, class: 'btn btn-primary'}, 'Go to submission status')));
    document.title = (view ? view.title : 'Page not found') + ' · ' + s.university.name;
    root().replaceChildren(header(s), el('div', {class: 'wrap layout'}, sidebar(s, route?.nav),
      el('main', {id: 'main', class: 'main', 'data-page': route ? route.nav : 'missing'}, node)), footer(s));
    window.scrollTo(0, 0);
  } catch (error) {
    if (ticket !== renderTicket) return;
    if (error.code === 'session') root().replaceChildren(statePage('Sign-in link required', 'This deposit site opens from the access link its host prints when it starts. Open that link to continue.', 'denied'));
    else root().replaceChildren(statePage('This page could not be loaded', explain(error), 'error'));
  } finally { if (ticket === renderTicket) root().setAttribute('aria-busy', 'false'); }
}

async function boot() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
  } catch {
    root().replaceChildren(statePage('Sign-in link required', 'This deposit site opens from the access link its host prints when it starts. Open that link to continue.', 'denied'));
    root().setAttribute('aria-busy', 'false');
    return;
  }
  await render();
}
boot();
