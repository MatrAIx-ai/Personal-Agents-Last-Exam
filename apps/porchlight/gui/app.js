// Porchlight family portal: session, Agent-tool transport, routing, page shell and dialogs.
// Every value on screen comes from the App's Agent read tools at the moment the page is drawn; every change goes
// through an Agent write tool with the version the page observed and a request ID that a retry reuses.
import {el, setZone, setToday, dateLong, dateMonthDay, clock, hours, zoneAbbr, zoneName, phone, avatar, ROLE, readable, when, stamp, CHANGE_KIND} from './lib.js';
import schedule from './pages/schedule.js';
import visit from './pages/visit.js';
import offers from './pages/offers.js';
import hoursPage from './pages/hours.js';
import caregivers from './pages/caregivers.js';
import caregiverProfile from './pages/caregiver.js';
import recipient from './pages/recipient.js';
import policies from './pages/policies.js';
import {requestChangePage, requestVisitPage} from './pages/request.js';

// The family portal's pages. The side rail lists them in the order of the reference family portal (ShiftCare's
// Timeline, Care Recipient Profile, Schedule, Staff, Shift Requests), followed by the agency's rules.
const ROUTES = [
  {match: /^\/(?:schedule)?$/, page: schedule, nav: 'schedule'},
  {match: /^\/schedule\/new$/, page: requestVisitPage, nav: 'schedule', id: 'schedule-new'},
  {match: /^\/visits\/([A-Za-z0-9_-]+)$/, page: visit, nav: 'schedule', id: 'schedule-visit'},
  {match: /^\/visits\/([A-Za-z0-9_-]+)\/change$/, page: requestChangePage, nav: 'schedule', id: 'schedule-change'},
  {match: /^\/offers$/, page: offers, nav: 'offers'},
  {match: /^\/hours$/, page: hoursPage, nav: 'hours'},
  {match: /^\/caregivers$/, page: caregivers, nav: 'caregivers'},
  {match: /^\/caregivers\/([A-Za-z0-9_-]+)$/, page: caregiverProfile, nav: 'caregivers', id: 'caregivers-profile'},
  {match: /^\/recipient$/, page: recipient, nav: 'recipient'},
  {match: /^\/policies$/, page: policies, nav: 'policies'}
];
const NAV = [
  {id: 'hours', label: 'Hours & disputes', href: '/hours', icon: 'timeline'},
  {id: 'recipient', label: 'Care recipient', href: '/recipient', icon: 'person'},
  {id: 'schedule', label: 'Schedule', href: '/schedule', icon: 'calendar'},
  {id: 'caregivers', label: 'Caregivers', href: '/caregivers', icon: 'team'},
  {id: 'offers', label: 'Substitute offers', href: '/offers', icon: 'swap'},
  {id: 'policies', label: 'Care policies', href: '/policies', icon: 'book'}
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
    navigate, toast, confirmDialog, formDialog, formPage, refresh: () => render(),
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
  // The tool's refusal above the authorization is worded for an agent ("Set accept_private_pay …"); say it for the form.
  const over = c === 'over_authorization' && /week of (\d{4}-\d{2}-\d{2}) (\d+) minutes above its authorized (\d+) minutes.*?the other (\d+) minutes \(([^)]+)\)/.exec(error.message || '');
  if (over) return 'This would put the week of ' + dateMonthDay(over[1]) + ' above its authorized ' + hours(Number(over[3])) + ' by ' + hours(Number(over[2])) +
    ', counting requests still waiting. To send it, tick the agreement below; you would pay privately for ' + hours(Number(over[4])) + ' (' + over[5] + ').';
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
// A request form as a page of its own (the reference portal's "Request New Service" and "Update Service Details"):
// a title row with Cancel and Send, then the form's card. Errors stay on the page; a stale version offers a reload.
// On success the page goes to `after` and says `done`.
const rows = list => list.filter(Boolean).map(x => el('div', {class: 'form-row'}, x));
function formPage({title, crumb, intro, cardTitle, status, left = [], right = [], below = [], confirmLabel = 'Send request', cancelHref, onConfirm, done, after, testid}) {
  const err = el('p', {class: 'form-error', role: 'alert', hidden: true, 'data-testid': 'form-error'});
  const confirm = el('button', {type: 'submit', class: 'btn btn-primary', 'data-action': 'confirm'}, confirmLabel);
  const form = el('form', {class: 'page page-form', novalidate: true, 'data-testid': testid || 'request-form'},
    el('div', {class: 'page-head'},
      el('div', {class: 'head-title'}, crumb || null, el('h1', {}, title), intro ? el('p', {class: 'head-note'}, intro) : null),
      el('div', {class: 'head-actions'}, el('a', {href: cancelHref, 'data-link': true, class: 'btn btn-ghost', 'data-action': 'dismiss'}, 'Cancel'), confirm)),
    err,
    el('section', {class: 'card form-card'},
      el('div', {class: 'card-head'}, el('h2', {}, cardTitle), status || null),
      el('div', {class: 'field-box'}, el('div', {class: 'field-col'}, rows(left)), el('div', {class: 'field-col'}, rows(right)))),
    below);
  form.addEventListener('input', () => { if (err.dataset.code !== 'stale_version') err.hidden = true; });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (e.submitter?.dataset.action === 'reload') return render();
    err.hidden = true; confirm.disabled = true; confirm.classList.add('is-busy');
    try {
      const result = await onConfirm(form);
      if (done) toast(typeof done === 'function' ? done(result) : done);
      await navigate(typeof after === 'function' ? after(result) : after, {replace: true});
    } catch (error) {
      err.textContent = explain(error); err.hidden = false; err.dataset.code = error.code || 'error';
      confirm.disabled = false; confirm.classList.remove('is-busy');
      if (error.code === 'stale_version' && !form.querySelector('[data-action=reload]')) {
        confirm.after(el('button', {type: 'submit', class: 'btn btn-primary', 'data-action': 'reload'}, 'Reload page'));
        confirm.hidden = true;
      }
      err.scrollIntoView({block: 'center'});
    }
  });
  return form;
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
// The layout of the reference family portal: a side rail with the product name and the pages, a top bar with the
// agency, the notifications bell and the signed-in family member, and the page below it.
// Icons are PNG files drawn for this App (gui/img/icons); the portal shows no SVG.
const icon = (name, size = 22) => el('img', {src: '/img/icons/' + name + '.png', alt: '', width: size, height: size, class: 'icon'});
function rail(ctx, navId, pendingOffers) {
  const ag = ctx.account.agency;
  return el('aside', {class: 'rail', 'aria-label': 'Family Portal'}, el('div', {class: 'rail-inner'},
    el('a', {href: '/schedule', class: 'brand', 'data-link': true},
      el('img', {src: '/img/mark.png', alt: '', class: 'brand-mark', width: 40, height: 40}),
      el('span', {class: 'brand-text'}, el('strong', {}, 'Porchlight'), el('small', {}, 'Family Portal'))),
    el('nav', {class: 'mainnav', 'aria-label': 'Portal'}, NAV.map(n => el('a', {href: n.href, 'data-link': true, 'data-nav': n.id, class: 'navlink' + (n.id === navId ? ' active' : ''), 'aria-current': n.id === navId ? 'page' : false},
      icon(n.icon), el('span', {class: 'navlabel'}, n.label), n.id === 'offers' && pendingOffers ? el('span', {class: 'nav-badge', 'aria-label': pendingOffers + ' waiting'}, String(pendingOffers)) : null))),
    el('div', {class: 'rail-foot'},
      el('p', {}, 'Care team ', el('a', {href: 'tel:' + ag.phone, class: 'quiet-link'}, phone(ag.phone))),
      el('p', {class: 'rail-mail'}, ag.email),
      el('p', {class: 'rail-fine'}, 'Family Portal by Porchlight. All people, places and records here are fictional.'))));
}
// Notifications: substitute offers waiting for an answer, and the agency's decisions on your requests in the last
// seven days of the run's clock. The badge counts what needs your answer.
function notifications(ctx, offers, changes) {
  const now = Date.parse(ctx.account.now), week = 7 * 86400000;
  const items = [
    ...offers.map(o => ({at: o.created_at, id: 'offer-' + o.id, title: 'Substitute offered', text: o.caregiver.name + ' for ' + when(o.visit.start, o.visit.end),
      sub: 'Answer by ' + stamp(o.respond_by), href: '/offers', link: 'Answer offer', tone: 'amber'})),
    ...changes.filter(c => ['approved', 'declined'].includes(c.status) && c.decided_at && now - Date.parse(c.decided_at) <= week && Date.parse(c.decided_at) <= now)
      .map(c => ({at: c.decided_at, id: 'change-' + c.id, title: 'Your ' + CHANGE_KIND[c.kind].toLowerCase() + ' request was ' + c.status,
        text: when(c.start, c.end), sub: stamp(c.decided_at), href: '/visits/' + encodeURIComponent(c.result_visit_id || c.visit_id || ''), link: 'View visit',
        tone: c.status === 'approved' ? 'green' : 'red', noLink: !(c.result_visit_id || c.visit_id)}))
  ].sort((a, b) => b.at.localeCompare(a.at));
  const panel = el('div', {class: 'notif-panel', id: 'notif-panel', role: 'region', 'aria-label': 'Notifications', hidden: true, 'data-testid': 'notifications'},
    items.length ? el('ul', {class: 'notif-list'}, items.map(n => el('li', {class: 'notif tone-' + n.tone, 'data-notification': n.id},
      el('strong', {}, n.title), el('span', {}, n.text), el('small', {class: 'muted'}, n.sub),
      n.noLink ? null : el('a', {href: n.href, 'data-link': true, class: 'btn btn-small btn-ghost'}, n.link))))
      : el('p', {class: 'notif-empty'}, 'No notifications at the moment'));
  const bell = el('button', {type: 'button', class: 'bell', 'aria-label': offers.length ? 'Notifications, ' + offers.length + ' offer' + (offers.length > 1 ? 's' : '') + ' to answer' : 'Notifications', 'aria-expanded': 'false', 'aria-controls': 'notif-panel', 'data-testid': 'bell',
    onclick: e => { e.stopPropagation(); const open = panel.hidden; panel.hidden = !open; bell.setAttribute('aria-expanded', String(open)); }},
    icon('bell', 24), offers.length ? el('span', {class: 'bell-badge', 'data-testid': 'bell-count'}, String(offers.length)) : null);  // no badge at zero
  return el('div', {class: 'bell-wrap'}, bell, panel);
}
document.addEventListener('click', e => {
  const panel = document.getElementById('notif-panel');
  if (panel && !panel.hidden && !e.target.closest('.bell-wrap, a')) { panel.hidden = true; document.querySelector('.bell')?.setAttribute('aria-expanded', 'false'); }
});
function topbar(ctx, offers, changes) {
  const a = ctx.account, me = a.account;
  return el('div', {class: 'topbar'},
    el('div', {class: 'top-agency'}, el('strong', {'data-testid': 'agency'}, a.agency.name),
      el('small', {'data-testid': 'today'}, 'Today is ' + dateLong(a.today) + ' · ' + clock(a.now) + ' ' + zoneAbbr(a.now))),
    el('div', {class: 'top-right'}, notifications(ctx, offers, changes),
      el('div', {class: 'who', 'data-testid': 'signed-in'}, avatar({id: me.account_id, name: me.name}, 'sm'),
        el('span', {class: 'who-text'}, el('strong', {}, me.name),
          el('small', {}, (ROLE[me.role] || me.role) + ' for ', el('span', {'data-testid': 'client'}, a.client.name))))));
}
function footer(ctx) {
  return el('footer', {class: 'site-foot'},
    el('nav', {class: 'foot-links', 'aria-label': 'Help'},
      el('a', {href: '/policies', 'data-link': true}, 'Cancellation and change rules'),
      el('a', {href: '/policies#billing', 'data-link': true}, 'How hours are billed'),
      el('a', {href: '/policies#roles', 'data-link': true}, 'Who can do what')),
    el('p', {}, 'Times are shown in the agency\'s time zone' + (ctx.account ? ', ' + zoneName() : '') + '.'));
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
    const [acc, open, changes] = await ctx.read([['porchlight.account.get'], ['porchlight.offers.list', {status: 'pending'}], ['porchlight.changes.list']]);
    ctx.account = acc; setZone(acc.agency.time_zone); setToday(acc.today);
    const view = route ? await route.page(ctx) : {title: 'Page not found', node: el('section', {class: 'page'}, el('div', {class: 'empty big'},
      el('h1', {}, 'We could not find that page'), el('p', {}, 'The link may be out of date.'), el('a', {href: '/schedule', 'data-link': true, class: 'btn btn-primary'}, 'Go to the schedule')))};
    if (ticket !== renderTicket) return;
    document.title = view.title + ' · ' + acc.agency.name;
    const banner = ctx.denied();
    root().replaceChildren(rail(ctx, route?.nav, open.items.length), el('div', {class: 'frame'}, ...[topbar(ctx, open.items, changes.items),
      banner ? el('div', {class: 'viewonly', role: 'note', 'data-testid': 'view-only'}, el('strong', {}, 'View only. '), banner) : null,
      el('main', {id: 'main', class: 'main', 'data-page': route ? route.id || route.nav : 'missing'}, view.node),
      footer(ctx)].filter(Boolean)));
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
