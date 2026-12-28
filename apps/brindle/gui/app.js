import {connect, read, can} from './src/api.js';
import {el, icon, link, notice, errorNotice, backBand} from './src/ui.js';
import {makeClock, readableText} from './src/format.js';
import {accountPage} from './src/account.js';
import {activityPage, transactionPage, disputeReasonPage, disputeDetailsPage} from './src/activity.js';
import {statementsPage, statementPage} from './src/statements.js';
import {paymentsPage, paymentPage} from './src/payments.js';
import {disputesPage, disputePage} from './src/disputes.js';
import {notificationsPage} from './src/notifications.js';

const ROUTES = [
  [/^\/account$/, accountPage, 'account'], [/^\/account\/pay$/, ctx => accountPage({...ctx, pay: true}), 'account'],
  [/^\/activity$/, activityPage, 'activity'], [/^\/activity\/([\w.:-]+)$/, transactionPage, 'activity'],
  [/^\/activity\/([\w.:-]+)\/dispute$/, disputeReasonPage, 'disputes'], [/^\/activity\/([\w.:-]+)\/dispute\/details$/, disputeDetailsPage, 'disputes'],
  [/^\/statements$/, statementsPage, 'statements'], [/^\/statements\/([\w.:-]+)$/, statementPage, 'statements'],
  [/^\/payments$/, paymentsPage, 'payments'], [/^\/payments\/([\w.:-]+)$/, paymentPage, 'payments'],
  [/^\/disputes$/, disputesPage, 'disputes'], [/^\/disputes\/([\w.:-]+)$/, disputePage, 'disputes'],
  [/^\/notifications$/, notificationsPage, 'notifications'],
];
const NAV = [['account', '/account', 'Accounts'], ['activity', '/activity', 'Activity'], ['payments', '/payments', 'Pay and payments'],
  ['statements', '/statements', 'Statements'], ['disputes', '/disputes', 'Disputes'], ['notifications', '/notifications', 'Notifications']];

const root = document.querySelector('#app');
let flash = null, renderTicket = 0;

function brand() {
  return el('a', {href: '/account', 'data-link': '', class: 'brand'}, el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, icon('card')), el('span', {class: 'brand-name'}, 'Brindle Card'));
}

function shell(acct, clock, section, band, content) {
  const menu = el('button', {type: 'button', class: 'menu-toggle', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'main-nav'}, icon('menu'));
  const nav = el('nav', {id: 'main-nav', class: 'main-nav', 'aria-label': 'Brindle Card'},
    el('ul', {}, NAV.map(([id, href, label]) => el('li', {}, el('a', {href, 'data-link': '', class: id === section ? 'current' : null, 'aria-current': id === section ? 'page' : null}, label)))));
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); });
  const header = el('header', {class: 'site-header'},
    el('div', {class: 'header-row'}, menu, brand(), el('span', {class: 'grow'}),
      el('span', {class: 'clock', title: 'Account time, ' + clock.zoneName + ' time'}, icon('clock'), clock.dateTime(clock.now)),
      el('a', {href: '/notifications', 'data-link': '', class: 'header-icon', 'aria-label': 'Notifications'}, icon('bell')),
      el('span', {class: 'header-product'}, icon('user'), acct.product.name)),
    nav);
  const banner = can('payments.schedule') ? null : el('div', {class: 'readonly-banner', role: 'note'}, icon('lock'), 'Read-only run: you can look at everything, but paying, cancelling and disputing are off.');
  return [header, banner, band, el('main', {id: 'main', class: section ? 'main main-' + section : 'main'}, content)].filter(Boolean);
}

export function navigate(href, message, replace = false) {
  if (message) flash = message;
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  render().then(() => window.scrollTo(0, 0));
}

function notFound() {
  return {title: 'Page not found', band: backBand('/account', 'Page not found'), node: el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Page not found. '), 'This address is not a Brindle Card page. ', link('/account', 'Go to the account overview')))};
}

async function render() {
  const ticket = ++renderTicket;
  if (location.pathname === '/' || location.pathname === '') history.replaceState(null, '', '/account' + location.search);
  const match = ROUTES.map(([re, page, section]) => [re.exec(location.pathname), page, section]).find(([m]) => m);
  root.setAttribute('aria-busy', 'true');
  try {
    const acct = await read('account.get'), clock = makeClock(acct);
    let parts, section = null;
    if (!match) parts = notFound();
    else {
      const [m, page, s] = match;
      section = s;
      const ctx = {acct, clock, params: m.slice(1).map(decodeURIComponent), query: new URLSearchParams(location.search), navigate, refresh, flash};
      flash = null;
      parts = await page(ctx);
    }
    if (ticket !== renderTicket) return;
    document.title = parts.title + ' · Brindle Card';
    for (const open of document.querySelectorAll('dialog.modal')) open.remove();
    root.replaceChildren(...shell(acct, clock, section, parts.band, parts.node));
    if (parts.after) parts.after();
  } catch (error) {
    if (ticket !== renderTicket) return;
    document.title = 'Error · Brindle Card';
    root.replaceChildren(el('main', {class: 'main'}, el('section', {class: 'page narrow'}, el('h1', {}, 'Something went wrong'), errorNotice(error, readableText), el('p', {}, el('button', {type: 'button', class: 'button', onclick: () => refresh()}, 'Try again')))));
  } finally {
    if (ticket === renderTicket) root.setAttribute('aria-busy', 'false');
  }
}

export async function refresh() { await render(); }

document.addEventListener('click', event => {
  const a = event.target.closest('a[data-link]');
  if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || a.target) return;
  event.preventDefault();
  if (a.getAttribute('href') !== location.pathname + location.search) navigate(a.getAttribute('href'));
});
window.addEventListener('popstate', () => render());
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && location.pathname === '/account/pay' && !document.querySelector('dialog[open]')) navigate('/account');
});

connect().then(render).catch(error => {
  root.setAttribute('aria-busy', 'false');
  root.replaceChildren(el('main', {class: 'main'}, el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Cannot open Brindle Card. '), error.message))));
});
