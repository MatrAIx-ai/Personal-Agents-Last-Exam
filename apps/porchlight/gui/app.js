// Porchlight family portal: session, Agent-tool transport, routing, page shell and dialogs.
// Every value on screen comes from the App's Agent read tools at the moment the page is drawn; every change goes
// through an Agent write tool with the version the page observed and a request ID that a retry reuses.
import {el, setZone, setToday, dateLong, clock, zoneAbbr, zoneName, phone, avatar, ROLE, readable, hours} from './lib.js';
import schedule from './pages/schedule.js';
import visit from './pages/visit.js';
import offers from './pages/offers.js';
import hoursPage from './pages/hours.js';
import caregivers from './pages/caregivers.js';
import policies from './pages/policies.js';

const ROUTES = [
  {match: /^\/(?:schedule)?$/, page: schedule, nav: 'schedule'},
  {match: /^\/visits\/([A-Za-z0-9_-]+)$/, page: visit, nav: 'schedule'},
  {match: /^\/offers$/, page: offers, nav: 'offers'},
  {match: /^\/hours$/, page: hoursPage, nav: 'hours'},
  {match: /^\/caregivers$/, page: caregivers, nav: 'caregivers'},
  {match: /^\/policies$/, page: policies, nav: 'policies'}
];
const NAV = [
  {id: 'schedule', label: 'Schedule', href: '/schedule'},
  {id: 'offers', label: 'Substitute offers', href: '/offers'},
  {id: 'hours', label: 'Hours & disputes', href: '/hours'},
  {id: 'caregivers', label: 'Caregivers', href: '/caregivers'},
  {id: 'policies', label: 'Care policies', href: '/policies'}
];

// ---- Transport -----------------------------------------------------------------------------------
let csrf = '', tools = new Set(), renderTicket = 0;
const pendingWrites = new Map();
class AppError extends Error { constructor(code, message, result) { super(message); this.code = code; this.result = result; } }

async function request(url, method = 'GET', value) {
  const r = await fetch(url, {method, headers: method === 'POST' ? {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf} : {},
    ...(method === 'POST' ? {body: JSON.stringify(value)} : {})});
  let out; try { out = await r.json(); } catch { out = {}; }
  if (!r.ok) throw new AppError(r.status === 401 ? 'session' : 'host', out.error || 'The portal could not be reached.');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', 'POST', {name, arguments: args});
  if (r.status !== 'ok' && r.status !== 'committed') throw new AppError(r.status, r.message || r.status, r);
  return r;
}

// ---- Page context --------------------------------------------------------------------------------
function makeContext(params, query) {
  const ctx = {
    params, query, version: null, account: null,
    can: name => tools.has(name),
    // Reads that draw one page. All of them must report the same state version, or they are read again.
    async read(list) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const results = await Promise.all(list.map(([name, args]) => call(name, args || {})));
        const v = results.map(r => JSON.stringify(r.version));
        if (v.every(x => x === v[0])) { ctx.version = results[0].version; return results; }
      }
      throw new AppError('busy', 'The portal is changing quickly. Please reload the page.');
    },
    // A write at the observed version. An unchanged retry after a lost answer reuses its request ID.
    async write(name, args) {
      if (!tools.has(name)) throw new AppError('permission_denied', 'This session cannot make that change.');
      const payload = {...args, expected_version: ctx.version};
      const key = name + JSON.stringify(payload);
      if (!pendingWrites.has(key)) pendingWrites.set(key, 'web-' + crypto.randomUUID());
      const result = await call(name, {...payload, request_id: pendingWrites.get(key)});
      pendingWrites.delete(key);
      ctx.version = result.version || ctx.version;
      return result;
    },
    navigate, toast, confirmDialog, formDialog, refresh: () => render(),
    denied: () => !tools.has('porchlight.visit.cancel') ? 'Your access in this session is view-only: you can read the portal but not make changes.' : null
  };
  return ctx;
}

// ---- Errors in words -----------------------------------------------------------------------------
function explain(error) {
  const c = error?.code;
  if (c === 'stale_version') return 'Something changed in the portal after you opened this page, so nothing was saved. Reload to see the latest and try again.';
  if (c === 'permission_denied') return 'Your access in this session does not allow this change.';
  if (c === 'session') return 'Your sign-in link has expired. Open the access link printed by the portal host.';
  if (c === 'host') return error.message;
  return readable(error?.message || 'Something went wrong.');
}

// ---- Dialogs -------------------------------------------------------------------------------------
function baseDialog({title, intro, body, confirmLabel, danger, cancelLabel = 'Keep as is'}) {
  const dialog = el('dialog', {class: 'dialog', 'aria-label': title});
  const err = el('p', {class: 'dialog-error', role: 'alert', hidden: true});
  const confirm = el('button', {type: 'submit', class: 'btn ' + (danger ? 'btn-danger' : 'btn-primary'), 'data-action': 'confirm'}, confirmLabel);
  const cancel = el('button', {type: 'button', class: 'btn btn-ghost', 'data-action': 'dismiss', onclick: () => dialog.close('cancel')}, cancelLabel);
  const form = el('form', {method: 'dialog', novalidate: true},
    el('header', {class: 'dialog-head'}, el('h2', {}, title), el('button', {type: 'button', class: 'dialog-x', 'aria-label': 'Close', onclick: () => dialog.close('cancel')}, '×')),
    intro ? el('p', {class: 'dialog-intro'}, intro) : null,
    el('div', {class: 'dialog-body'}, body), err,
    el('footer', {class: 'dialog-foot'}, cancel, confirm));
  dialog.append(form);
  document.body.append(dialog);
  dialog.addEventListener('close', () => setTimeout(() => dialog.remove(), 0));
  return {dialog, form, err, confirm};
}
// Opens a dialog; onConfirm(form) runs the write. Errors stay in the dialog; a stale version offers a reload.
function confirmDialog(opts) { return formDialog(opts); }
function formDialog({title, intro, body = [], confirmLabel = 'Confirm', danger = false, cancelLabel, onConfirm, done}) {
  const d = baseDialog({title, intro, body, confirmLabel, danger, cancelLabel});
  d.form.addEventListener('input', () => { if (d.err.dataset.code !== 'stale_version') d.err.hidden = true; });
  d.form.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.submitter?.dataset.action === 'reload') { d.dialog.close(); return render(); }
    d.err.hidden = true; d.confirm.disabled = true; d.confirm.classList.add('is-busy');
    try {
      const result = await onConfirm(d.form);
      d.dialog.close('done');
      if (done) toast(typeof done === 'function' ? done(result) : done);
      await render();
    } catch (error) {
      d.err.textContent = explain(error); d.err.hidden = false; d.err.dataset.code = error.code || 'error';
      d.confirm.disabled = false; d.confirm.classList.remove('is-busy');
      if (error.code === 'stale_version' && !d.form.querySelector('[data-action=reload]')) {
        d.confirm.after(el('button', {type: 'submit', class: 'btn btn-primary', 'data-action': 'reload'}, 'Reload page'));
        d.confirm.hidden = true;
      }
    }
  });
  d.dialog.showModal();
  return d.dialog;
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
function header(ctx, navId, pendingOffers) {
  const a = ctx.account, agency = a.agency, me = a.account, client = a.client;
  return [
    el('div', {class: 'utility'}, el('div', {class: 'wrap utility-row'},
      el('span', {}, 'Care team ', el('a', {href: 'tel:' + agency.phone, class: 'quiet-link'}, phone(agency.phone)), ' · ', el('span', {}, agency.email)),
      el('span', {class: 'utility-today', 'data-testid': 'today'}, 'Today is ' + dateLong(a.today) + ' · ' + clock(a.now) + ' ' + zoneAbbr(a.now)))),
    el('header', {class: 'masthead'}, el('div', {class: 'wrap masthead-row'},
      el('a', {href: '/schedule', class: 'brand', 'data-link': true},
        el('img', {src: '/img/mark.png', alt: '', class: 'brand-mark', width: 40, height: 40}),
        el('span', {class: 'brand-text'}, el('strong', {'data-testid': 'agency'}, agency.name), el('small', {}, 'Family Portal'))),
      el('nav', {class: 'mainnav', 'aria-label': 'Portal'}, NAV.map(n => el('a', {href: n.href, 'data-link': true, 'data-nav': n.id, class: 'navlink' + (n.id === navId ? ' active' : ''), 'aria-current': n.id === navId ? 'page' : false},
        n.label, n.id === 'offers' && pendingOffers ? el('span', {class: 'nav-badge', 'aria-label': pendingOffers + ' waiting'}, String(pendingOffers)) : null))),
      el('div', {class: 'who', 'data-testid': 'signed-in'}, avatar({id: me.account_id, name: me.name}, 'sm'),
        el('span', {class: 'who-text'}, el('strong', {}, me.name), el('small', {}, ROLE[me.role] || me.role))))),
    el('div', {class: 'clientband'}, el('div', {class: 'wrap clientband-row'},
      el('div', {class: 'client-id'}, avatar({id: client.person_id, name: client.name}, 'md'),
        el('div', {}, el('span', {class: 'eyebrow'}, 'Care recipient'), el('strong', {class: 'client-name', 'data-testid': 'client'}, client.name), el('span', {class: 'muted'}, client.address))),
      el('dl', {class: 'client-facts'},
        el('div', {}, el('dt', {}, 'Your relationship'), el('dd', {}, cap(me.relationship) + ' · ' + (me.role === 'representative' ? 'Representative' : 'Scheduler'))),
        el('div', {}, el('dt', {}, 'Payer'), el('dd', {}, a.authorization.payer)),
        el('div', {}, el('dt', {}, 'Authorization'), el('dd', {}, a.authorization.current_weekly_minutes != null ? hours(a.authorization.current_weekly_minutes) + ' a week · ' + a.authorization.reference : 'None this week · ' + a.authorization.reference)))))];
}
const cap = s => String(s || '').replace(/^./, c => c.toUpperCase());
function footer(ctx) {
  const ag = ctx.account?.agency;
  return el('footer', {class: 'site-foot'}, el('div', {class: 'wrap foot-grid'},
    el('div', {class: 'foot-brand'}, el('img', {src: '/img/mark.png', alt: '', width: 32, height: 32}),
      el('div', {}, el('strong', {}, ag ? ag.name : 'Porchlight'), el('p', {}, 'Questions about a visit or a bill? Call the care team at ' + (ag ? phone(ag.phone) : 'your agency') + ' or write to ' + (ag ? ag.email : 'your agency') + '.'))),
    el('div', {}, el('h3', {}, 'Your care'), el('ul', {}, ...NAV.slice(0, 4).map(n => el('li', {}, el('a', {href: n.href, 'data-link': true}, n.label))))),
    el('div', {}, el('h3', {}, 'Help'), el('ul', {}, el('li', {}, el('a', {href: '/policies', 'data-link': true}, 'Cancellation and change rules')),
      el('li', {}, el('a', {href: '/policies#billing', 'data-link': true}, 'How hours are billed')), el('li', {}, el('a', {href: '/policies#roles', 'data-link': true}, 'Who can do what')))),
    el('div', {class: 'foot-note'}, el('p', {}, 'Times are shown in the agency\'s time zone' + (ctx.account ? ', ' + zoneName() : '') + '.'),
      el('p', {}, 'Family Portal by Porchlight. All people, places and records here are fictional.'))));
}

// ---- Router --------------------------------------------------------------------------------------
function navigate(href, {replace = false} = {}) {
  const u = new URL(href, location.origin);
  if (u.pathname + u.search === location.pathname + location.search && !replace) {
    if (u.hash && u.hash !== location.hash) { history.pushState(null, '', u.pathname + u.search + u.hash); document.getElementById(u.hash.slice(1))?.scrollIntoView(); return; }
    return render();
  }
  history[replace ? 'replaceState' : 'pushState'](null, '', u.pathname + u.search + u.hash);
  return render();
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); navigate(a.getAttribute('href'));
});
// A change of the #fragment only (a table of contents link) scrolls; it does not read the page again.
let rendered = null;
window.addEventListener('popstate', () => {
  if (rendered === location.pathname + location.search) { if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView(); return; }
  render();
});

const root = () => document.querySelector('#app');
function statePage(title, text, kind) {
  return el('div', {class: 'state-page ' + (kind || '')}, el('div', {class: 'state-card'},
    el('img', {src: '/img/mark.png', alt: '', width: 56, height: 56}), el('h1', {}, title), el('p', {}, text)));
}
async function render() {
  const ticket = ++renderTicket;
  const path = location.pathname, query = new URLSearchParams(location.search);
  rendered = path + location.search;
  const route = ROUTES.find(r => r.match.test(path));
  root().setAttribute('aria-busy', 'true');
  try {
    const params = route ? route.match.exec(path).slice(1).map(decodeURIComponent) : [];
    const ctx = makeContext(params, query);
    const discovered = await request('/api/tools');
    tools = new Set(discovered.tools.map(t => t.name));
    const [acc, open] = await ctx.read([['porchlight.account.get'], ['porchlight.offers.list', {status: 'pending'}]]);
    ctx.account = acc; setZone(acc.agency.time_zone); setToday(acc.today);
    const view = route ? await route.page(ctx) : {title: 'Page not found', node: el('section', {class: 'wrap page'}, el('div', {class: 'empty big'},
      el('h1', {}, 'We could not find that page'), el('p', {}, 'The link may be out of date.'), el('a', {href: '/schedule', 'data-link': true, class: 'btn btn-primary'}, 'Go to the schedule')))};
    if (ticket !== renderTicket) return;
    document.title = view.title + ' · ' + acc.agency.name;
    const banner = ctx.denied();
    root().replaceChildren(...[...header(ctx, route?.nav, open.items.length),
      banner ? el('div', {class: 'viewonly', role: 'note', 'data-testid': 'view-only'}, el('div', {class: 'wrap'}, el('strong', {}, 'View only. '), banner)) : null,
      el('main', {id: 'main', class: 'main', 'data-page': route ? route.nav + (path.startsWith('/visits/') ? '-visit' : '') : 'missing'}, view.node),
      footer(ctx)].filter(Boolean));
    if (location.hash.length > 1 && !location.hash.startsWith('#access=')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
    else if (!history.state?.keepScroll) window.scrollTo(0, 0);
  } catch (error) {
    if (ticket !== renderTicket) return;
    if (error.code === 'session') root().replaceChildren(statePage('Sign-in link required', 'This family portal opens from the access link the portal host prints when it starts. Open that link to continue.', 'denied'));
    else if (error.code === 'not_found') root().replaceChildren(statePage('Not found', 'That visit does not exist in this account.', 'missing'), footer({}));
    else root().replaceChildren(statePage('The portal could not load this page', explain(error), 'error'));
  } finally { if (ticket === renderTicket) root().setAttribute('aria-busy', 'false'); }
}

async function boot() {
  const token = new URLSearchParams(location.hash.slice(1)).get('access');
  try {
    if (token) { history.replaceState(null, '', location.pathname + location.search); ({csrf} = await request('/session', 'POST', {token})); }
    else ({csrf} = await request('/session'));
  } catch (error) {
    root().replaceChildren(statePage('Sign-in link required', 'This family portal opens from the access link the portal host prints when it starts. Open that link to continue.', 'denied'));
    root().setAttribute('aria-busy', 'false');
    return;
  }
  await render();
}
boot();
