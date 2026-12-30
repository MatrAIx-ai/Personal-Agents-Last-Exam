// Vouchfile web pages: session, Agent-tool transport, routing, page shell, dialogs.
// Every value on screen comes from the App's Agent read tools when the page is drawn. Every change goes through an Agent
// write tool with the version the page observed and a request ID that an unchanged retry reuses.
import {el, setZone, zone, place, calendarDate} from './lib.js';
import home from './pages/home.js';
import {lettersPage, letterView} from './pages/letters.js';
import requestPage from './pages/request.js';
import {materialsPage, archivePage, documentView} from './pages/materials.js';
import {programsPage, programPage} from './pages/programs.js';
import {deliveriesPage, deliveryPage, newDeliveryPage, packetPage} from './pages/deliveries.js';
import help from './pages/help.js';

const NAV = [['home', 'Home', '/'], ['deliveries', 'Deliveries', '/deliveries'], ['letters', 'Letters', '/letters'], ['materials', 'Materials', '/materials'],
  ['programs', 'Programs', '/programs'], ['help', 'How It Works', '/help']];
const ROUTES = [
  [/^\/$/, home, 'home'],
  [/^\/deliveries$/, deliveriesPage, 'deliveries'],
  [/^\/deliveries\/new$/, newDeliveryPage, 'deliveries'],
  [/^\/deliveries\/new\/([^/]+)$/, packetPage, 'deliveries'],
  [/^\/deliveries\/([^/]+)$/, deliveryPage, 'deliveries'],
  [/^\/letters$/, lettersPage, 'letters'],
  [/^\/letters\/new$/, requestPage, 'letters'],
  [/^\/letters\/([^/]+)$/, letterView, 'letters'],
  [/^\/materials$/, materialsPage, 'materials'],
  [/^\/materials\/archive$/, archivePage, 'materials'],
  [/^\/materials\/([^/]+)$/, documentView, 'materials'],
  [/^\/programs$/, programsPage, 'programs'],
  [/^\/programs\/([^/]+)$/, programPage, 'programs'],
  [/^\/help$/, help, 'help']
];

// ---- Transport -----------------------------------------------------------------------------------
let csrf = '', tools = new Set(), ticket = 0;
const pending = new Map();
class AppError extends Error { constructor(code, message) { super(message); this.code = code; } }
async function request(url, value) {
  const r = await fetch(url, value === undefined ? {} : {method: 'POST', headers: {'Content-Type': 'application/json', 'X-Pale-CSRF': csrf}, body: JSON.stringify(value)});
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new AppError(r.status === 401 || r.status === 403 && url === '/session' ? 'session' : 'host', out.error || 'The service could not be reached.');
  return out;
}
async function call(name, args = {}) {
  const r = await request('/api/call', {name: 'vouchfile.' + name, arguments: args});
  if (r.status !== 'ok' && r.status !== 'committed') throw new AppError(r.status, r.message || r.status);
  return r;
}
const WRITES = ['request.create', 'request.update', 'request.cancel', 'request.remind', 'document.add', 'document.archive', 'delivery.send'];
function context(params, query) {
  const ctx = {
    params, query, version: null, account: null, now: null, call, navigate, toast, dialog, explain, refresh: render,
    can: name => tools.has('vouchfile.' + name),
    // The reads of one page. All must report the same state version, or they are made again.
    async read(...list) {
      for (let attempt = 0; attempt < 3; attempt++) {
        const results = await Promise.all(list.map(item => Array.isArray(item) ? call(...item) : call(item)));
        if (new Set([...results.map(r => JSON.stringify(r.version)), ...(ctx.version ? [JSON.stringify(ctx.version)] : [])]).size === 1) { ctx.version = results[0].version; return results; }
        ctx.version = null;
      }
      throw new AppError('busy', 'The account is changing. Reload the page.');
    },
    async write(name, args) {
      const payload = {...args, expected_version: ctx.version}, key = name + JSON.stringify(payload);
      if (!pending.has(key)) pending.set(key, 'web-' + crypto.randomUUID());
      const result = await call(name, {...payload, request_id: pending.get(key)});
      pending.delete(key); ctx.version = result.version;
      return result;
    }
  };
  return ctx;
}
function explain(error) {
  const text = {
    stale_version: 'Something in the account changed after this page was opened, so nothing was saved. Reload the page and try again.',
    permission_denied: 'This session can read the account but cannot change it.',
    session: 'The access link has expired. Open the link the host printed.',
    file_too_large: 'The file is larger than 16 KB, which is the most one document file may hold.',
    invalid_attachment: 'The file is not a readable PDF or plain text file.',
    invalid_bundle: 'The account has no room for another file.',
    deadline_passed: 'The program\'s deadline has passed.',
    updates_not_accepted: 'This program already has a delivery and does not accept another.'
  }[error?.code];
  return text || error?.message || 'Something went wrong.';
}

// ---- Dialogs and messages ------------------------------------------------------------------------
// A dialog with an action. `act` runs on confirm; its refusal is shown in the dialog, which stays open.
function dialog({title, body, confirm, danger = false, wide = false, cancel = 'Cancel', act}) {
  const error = el('p', {class: 'form-error', role: 'alert', hidden: true});
  const button = confirm && el('button', {type: 'submit', class: 'btn ' + (danger ? 'btn-danger' : 'btn-solid'), 'data-action': 'confirm'}, confirm);
  const close = () => box.close();
  const box = el('dialog', {class: 'dialog' + (wide ? ' wide' : ''), 'aria-label': title}, el('form', {method: 'dialog', novalidate: true, onsubmit: async e => {
    e.preventDefault(); error.hidden = true; button.disabled = true;
    try { await act(new FormData(e.target)); close(); } catch (x) { error.textContent = explain(x); error.hidden = false; button.disabled = false; }
  }}, el('header', {}, el('h2', {}, title), el('button', {type: 'button', class: 'x', 'aria-label': 'Close', onclick: close}, '×')),
  el('div', {class: 'dialog-body'}, body, error),
  el('footer', {}, button, el('button', {type: 'button', class: 'btn btn-grey', 'data-action': 'cancel', onclick: close}, cancel))));
  box.addEventListener('close', () => box.remove());
  document.body.append(box); box.showModal();
  return box;
}
function toast(text) {
  const t = el('div', {class: 'toast', role: 'status'}, text);
  document.querySelector('#toasts').append(t); setTimeout(() => t.remove(), 4000);
}

// ---- Shell and router ----------------------------------------------------------------------------
const root = document.querySelector('#app');
function shell(ctx, nav, node) {
  const menu = el('div', {class: 'account-menu', hidden: true}, el('strong', {}, ctx.account.name), el('span', {}, ctx.account.email), el('span', {}, 'Times are shown in ' + place(zone())));
  const who = el('button', {type: 'button', class: 'who', 'aria-expanded': 'false', 'data-testid': 'account', onclick: () => { menu.hidden = !menu.hidden; who.setAttribute('aria-expanded', String(!menu.hidden)); }}, ctx.account.name, el('i', {class: 'caret'}));
  return [
    el('header', {class: 'top'}, el('a', {href: '/', class: 'brand'}, el('img', {src: '/img/mark.png', alt: '', width: 36, height: 36}), 'Vouchfile'),
      el('span', {class: 'today', 'data-testid': 'today'}, calendarDate(ctx.today)), el('div', {class: 'account'}, who, menu)),
    el('nav', {class: 'rail', 'aria-label': 'Account'}, el('ul', {}, NAV.map(([id, label, href]) => el('li', {}, el('a', {href, 'aria-current': id === nav ? 'page' : null}, label)))),
      el('p', {class: 'fine'}, 'All people, programs and records here are fictional.')),
    el('main', {'data-page': nav}, WRITES.some(ctx.can) ? null : el('p', {class: 'viewonly', 'data-testid': 'view-only'}, 'This session is view only: you can read the account but not change it.'), node)
  ];
}
const message = (title, text) => el('section', {class: 'state-page'}, el('h1', {}, title), el('p', {}, text), el('p', {}, el('a', {href: '/'}, 'Go to Home')));
export function navigate(href, {replace = false} = {}) { history[replace ? 'replaceState' : 'pushState'](null, '', href); return render(); }
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (!a || a.hasAttribute('download') || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault(); navigate(a.getAttribute('href'));
});
document.addEventListener('click', e => { if (!e.target.closest('.account')) { const m = document.querySelector('.account-menu'); if (m) m.hidden = true; } });
document.addEventListener('click', e => { for (const d of document.querySelectorAll('details.menu[open]')) if (!d.contains(e.target)) d.open = false; });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) document.querySelector('.viewer .x')?.click(); });
window.addEventListener('popstate', () => render());

let drawn = '';
async function render() {
  const mine = ++ticket, path = location.pathname;
  for (const d of document.querySelectorAll('dialog')) d.remove();
  root.setAttribute('aria-busy', 'true');
  let content, title = 'Vouchfile', overlay = null, nav = '';
  try {
    const route = ROUTES.find(([match]) => match.test(path));
    const ctx = context(route ? route[0].exec(path).slice(1).map(decodeURIComponent) : [], new URLSearchParams(location.search));
    tools = new Set((await request('/api/tools')).tools.map(t => t.name));
    const [me] = await ctx.read('account.get');
    ctx.account = me.account; ctx.now = me.now; ctx.today = me.today; setZone(me.account.time_zone);
    let page;
    try { page = route ? await route[1](ctx) : {title: 'Page not found', node: message('Page not found', 'There is no page at this address.')}; }
    catch (error) { if (error.code !== 'not_found') throw error; page = {title: 'Not found', node: message('Not found', 'That record does not exist in this account.')}; }
    nav = route ? route[2] : ''; title = page.title + ' - Vouchfile'; overlay = page.overlay;
    content = shell(ctx, nav, page.node);
  } catch (error) {
    content = [message(error.code === 'session' ? 'Access link required' : 'This page could not be loaded', error.code === 'session' ? 'Open the access link that the host printed when it started.' : explain(error))];
  }
  if (mine !== ticket) return;
  document.title = title;
  root.replaceChildren(...content, ...(overlay ? [overlay] : []));
  document.body.classList.toggle('has-viewer', !!overlay);
  if (drawn !== path) window.scrollTo(0, 0);
  drawn = path;
  root.setAttribute('aria-busy', 'false');
}

const token = new URLSearchParams(location.hash.slice(1)).get('access');
if (token) history.replaceState(null, '', location.pathname + location.search);
try { ({csrf} = token ? await request('/session', {token}) : await request('/session')); } catch { /* drawn as "Access link required" */ }
render();
