import {connect, read, can} from './src/api.js';
import {el, icon, link, notice, errorNotice} from './src/ui.js';
import {makeClock, namedInsured, readableText} from './src/format.js';
import {policiesPage, policyPage} from './src/policies.js';
import {claimsPage, claimPage, paymentsPage} from './src/claims.js';
import {reportIntroPage, reportLossPage} from './src/report.js';
import {requestPage} from './src/request.js';
import {notificationsPage} from './src/notifications.js';

const ID = '([\\w.:-]+)';
const ROUTES = [
  [/^\/policies$/, policiesPage, 'policies'], [new RegExp('^/policies/' + ID + '$'), policyPage, 'policies'],
  [/^\/claims$/, claimsPage, 'claims'], [/^\/claims\/new$/, reportIntroPage, 'claims'], [/^\/claims\/new\/loss$/, reportLossPage, 'claims'],
  [new RegExp('^/claims/' + ID + '$'), claimPage, 'claims'], [new RegExp('^/claims/' + ID + '/edit$'), ctx => claimPage({...ctx, edit: true}), 'claims'],
  [new RegExp('^/claims/' + ID + '/requests/' + ID + '$'), requestPage, 'claims'], [new RegExp('^/claims/' + ID + '/payments$'), paymentsPage, 'claims'],
  [/^\/notifications$/, notificationsPage, 'notifications'],
];
const NAV = [['policies', '/policies', 'Policies'], ['claims', '/claims', 'Claims'], ['notifications', '/notifications', 'Notifications']];

const root = document.querySelector('#app');
let flash = null, renderTicket = 0;

function brand() {
  return el('a', {href: '/policies', 'data-link': '', class: 'brand', 'aria-label': 'Alderbrook Mutual, policies'},
    el('span', {class: 'brand-mark', 'aria-hidden': 'true'}), el('span', {class: 'brand-name'}, 'Alderbrook', el('span', {class: 'brand-sub'}, 'Mutual')));
}

function shell(ctx, section, parts) {
  const menu = el('button', {type: 'button', class: 'menu-toggle', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'main-nav'}, icon('menu'));
  const nav = el('nav', {id: 'main-nav', class: 'main-nav', 'aria-label': 'Alderbrook Mutual'},
    el('ul', {}, NAV.map(([id, href, label]) => el('li', {}, el('a', {href, 'data-link': '', class: id === section ? 'current' : null, 'aria-current': id === section ? 'page' : null}, label)))));
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); });
  const header = el('header', {class: 'site-header'},
    el('div', {class: 'header-row'}, menu, brand(), nav, el('span', {class: 'grow'}),
      el('span', {class: 'clock', title: 'Times are in ' + ctx.clock.zoneName}, icon('clock'), ctx.clock.dateTime(ctx.clock.now)),
      el('a', {href: '/notifications', 'data-link': '', class: 'header-icon', 'aria-label': 'Notifications'}, icon('bell')),
      el('span', {class: 'header-user'}, icon('user'), el('span', {class: 'user-name'}, ctx.holder))));
  const banner = can('claims.file') ? null : el('div', {class: 'readonly-banner', role: 'note'}, icon('lock'), 'This account is view only: you can look at everything, but filing, editing, adding evidence and answering are turned off.');
  return [header, banner, parts.band, el('main', {id: 'main', class: 'main main-' + (section || 'none') + (parts.wide ? ' wide' : '')}, parts.node)].filter(Boolean);
}

export function navigate(href, message, replace = false) {
  if (message) flash = message;
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  render().then(() => window.scrollTo(0, 0));
}

function notFound() {
  return {title: 'Page not found', node: el('section', {class: 'page narrow'}, el('h1', {}, 'Page not found'),
    notice('error', el('strong', {}, 'Page not found. '), 'This address is not an Alderbrook Mutual page. ', link('/claims', 'Go to your claims')))};
}

async function render() {
  const ticket = ++renderTicket;
  if (location.pathname === '/' || location.pathname === '') history.replaceState(null, '', '/policies' + location.search);
  const match = ROUTES.map(([re, page, section]) => [re.exec(location.pathname), page, section]).find(([m]) => m);
  root.setAttribute('aria-busy', 'true');
  try {
    const [prefs, list] = await Promise.all([read('preferences.get'), read('policies.list')]);
    const clock = makeClock(list.now, prefs.preferences.timezone), policies = list.items;
    const ctx = {clock, policies, holder: namedInsured(policies), version: list.version, navigate, refresh, flash: null,
      query: new URLSearchParams(location.search), policyOf: id => policies.find(p => p.id === id)};
    let parts, section = null;
    if (!match) parts = notFound();
    else {
      const [m, page, s] = match;
      section = s;
      ctx.params = m.slice(1).map(decodeURIComponent);
      ctx.flash = flash;
      flash = null;
      parts = await page(ctx);
    }
    if (ticket !== renderTicket) return;
    document.title = parts.title + ' · Alderbrook Mutual';
    for (const open of document.querySelectorAll('dialog.modal')) open.remove();
    root.replaceChildren(...shell(ctx, section, parts));
    if (parts.after) parts.after();
  } catch (error) {
    if (ticket !== renderTicket) return;
    document.title = 'Error · Alderbrook Mutual';
    root.replaceChildren(el('main', {class: 'main'}, el('section', {class: 'page narrow'}, el('h1', {}, 'Something went wrong'), errorNotice(error, readableText),
      el('p', {}, el('button', {type: 'button', class: 'button', onclick: () => refresh()}, 'Try again')))));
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

connect().then(render).catch(error => {
  root.setAttribute('aria-busy', 'false');
  root.replaceChildren(el('main', {class: 'main'}, el('section', {class: 'page narrow'}, notice('error', el('strong', {}, 'Cannot open Alderbrook Mutual. '), error.message))));
});
