// Ladlebox web app: shell, router and receipts. Pages live in /src/pages.js.
import {connect, read} from '/src/api.js';
import {h, setZone, routeWeek} from '/src/ui.js';
import * as pages from '/src/pages.js';

const root = document.querySelector('#app');
let account = null;
let renderTicket = 0;

// Receipts survive navigation and reload until dismissed or replaced.
export function receipt(text, kind = 'success') {
  try { sessionStorage.setItem('ladlebox-receipt', JSON.stringify({text, kind})); } catch {}
}
function takeReceipt() {
  try { return JSON.parse(sessionStorage.getItem('ladlebox-receipt') || 'null'); } catch { return null; }
}
function dropReceipt() { try { sessionStorage.removeItem('ladlebox-receipt'); } catch {} }

export function go(path, {replace = false} = {}) {
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  render();
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]');
  if (!a || a.target || a.origin !== location.origin || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  e.preventDefault();
  go(a.pathname + a.search);
});
addEventListener('popstate', () => render());

const ROUTES = [
  [/^\/$/, 'deliveries'], [/^\/deliveries$/, 'deliveries'],
  [/^\/deliveries\/(\d{4}-W\d{2})$/, 'box'], [/^\/deliveries\/(\d{4}-W\d{2})\/change$/, 'change'],
  [/^\/deliveries\/(\d{4}-W\d{2})\/report$/, 'report'], [/^\/menu$/, 'menuIndex'], [/^\/menu\/(\d{4}-W\d{2})$/, 'menu'],
  [/^\/account$/, 'plan'], [/^\/account\/plan$/, 'plan'], [/^\/account\/preferences$/, 'preferences'],
  [/^\/account\/billing$/, 'billing'], [/^\/account\/subscription$/, 'subscription'], [/^\/account\/subscription\/cancel$/, 'cancel']
];
function match(path) {
  for (const [re, page] of ROUTES) { const m = re.exec(path); if (m) return {page, param: m[1]}; }
  return {page: 'notFound'};
}
const SECTION = {deliveries: 'deliveries', box: 'deliveries', change: 'deliveries', report: 'deliveries', menu: 'menu', menuIndex: 'menu'};

function header(section) {
  const link = (href, label, id) => h('a', {href, class: 'nav-link', 'aria-current': section === id ? 'page' : false}, label);
  const menuHref = account?.next_open_week ? '/menu/' + routeWeek(account.next_open_week) : '/menu';
  return h('header', {class: 'topbar'},
    h('div', {class: 'topbar-inner'},
      h('a', {href: '/deliveries', class: 'brand', 'aria-label': 'Ladlebox home'}, h('img', {src: '/favicon.svg', alt: '', width: 32, height: 32}), h('span', {}, 'Ladlebox')),
      h('nav', {class: 'mainnav', 'aria-label': 'Main'}, link(menuHref, 'Menus', 'menu'), link('/deliveries', 'Deliveries', 'deliveries'), link('/account/plan', 'Account', 'account')),
      h('div', {class: 'who'}, account ? [h('span', {class: 'avatar', 'aria-hidden': 'true'}, account.household_name[0]), h('span', {class: 'who-name'}, account.household_name)] : null)));
}

async function render() {
  const ticket = ++renderTicket;
  const {page, param} = match(location.pathname);
  const main = h('main', {id: 'main', class: 'page', tabindex: '-1'});
  const flash = takeReceipt();
  const banner = flash ? h('div', {class: 'receipt ' + flash.kind, role: 'status'}, h('span', {}, flash.text),
    h('button', {type: 'button', class: 'link-button', 'aria-label': 'Dismiss', onclick: e => { dropReceipt(); e.target.closest('.receipt').remove(); }}, 'Dismiss')) : null;
  root.setAttribute('aria-busy', 'true');
  try {
    const acct = (await read('account.get')).account;
    acct.next_open_week = acct.next_open_week || null;
    account = acct;
    setZone(acct.timezone);
    const ctx = {account: acct, param, go, receipt, rerender: render, query: new URLSearchParams(location.search)};
    const content = await (pages[page] || pages.notFound)(ctx);
    if (ticket !== renderTicket) return;
    main.append(banner || '', content);
    root.replaceChildren(header(SECTION[page] || 'account'), main, pages.footer(acct));
    document.title = (content.dataset.title ? content.dataset.title + ' · ' : '') + 'Ladlebox';
    main.focus({preventScroll: true});
  } catch (e) {
    if (ticket !== renderTicket) return;
    main.append(h('div', {class: 'empty'}, h('h1', {}, 'We could not load this page'), h('p', {}, e.message),
      h('button', {type: 'button', class: 'btn', onclick: () => render()}, 'Try again')));
    root.replaceChildren(header(''), main);
    document.title = 'Ladlebox';
  } finally {
    if (ticket === renderTicket) root.removeAttribute('aria-busy');
  }
}

connect().then(render).catch(e => {
  root.replaceChildren(h('main', {class: 'page'}, h('div', {class: 'empty'}, h('h1', {}, 'Open Ladlebox from its access link'), h('p', {}, e.message))));
});
