import {connect, read, can} from './src/api.js';
import {el, fill, labelTables, icon, link, avatar, notice, errorNotice} from './src/ui.js';
import {makeOffice} from './src/format.js';
import {homePage} from './src/home.js';
import {timeOffPage, requestPage, leaveDetailPage, historyPage} from './src/timeoff.js';
import {stubsPage, stubPage, depositPage, depositEditPage, calendarPage, questionsPage} from './src/pay.js';
import {myInfoPage, benefitsPage} from './src/other.js';

const ROUTES = [
  [/^\/home$/, homePage, 'home', 'Home'],
  [/^\/time-off$/, timeOffPage, 'time-off', 'Time off'], [/^\/time-off\/request$/, requestPage, 'time-off', 'Time off'],
  [/^\/time-off\/history$/, historyPage, 'time-off', 'Time off'], [/^\/time-off\/requests\/([\w.:-]+)$/, leaveDetailPage, 'time-off', 'Time off'],
  [/^\/pay$/, stubsPage, 'pay', 'Pay'], [/^\/pay\/stubs\/([\w.:-]+)$/, stubPage, 'pay', 'Pay'], [/^\/pay\/deposit$/, depositPage, 'pay', 'Pay'],
  [/^\/pay\/deposit\/edit$/, depositEditPage, 'pay', 'Pay'], [/^\/pay\/calendar$/, calendarPage, 'pay', 'Pay'], [/^\/pay\/questions$/, questionsPage, 'pay', 'Pay'],
  [/^\/benefits$/, benefitsPage, 'benefits', 'Benefits'], [/^\/my-info$/, myInfoPage, 'my-info', 'My info'],
];
const NAV = [['home', '/home', 'Home', 'home'], ['my-info', '/my-info', 'My info', 'user'], ['time-off', '/time-off', 'Time off', 'sun'],
  ['pay', '/pay', 'Pay', 'money'], ['benefits', '/benefits', 'Benefits', 'heart']];

const root = document.querySelector('#app');
let cache = {key: null}, flash = null, renderTicket = 0;

async function shared() {
  const emp = await read('employment.get');
  const key = JSON.stringify([emp.version, emp.now]);
  if (cache.key !== key) cache = {key, office: makeOffice(emp)};
  return cache;
}

function brand() {
  return link('/home', el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, icon('leaf')), el('span', {class: 'brand-name'}, 'Payleaf'));
}

function shell(office, section, title, content) {
  const emp = office.emp.employment;
  const menu = el('button', {type: 'button', class: 'menu-toggle', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'main-nav'}, icon('menu'), el('span', {class: 'menu-label'}, 'Menu'));
  const nav = el('nav', {id: 'main-nav', class: 'rail', 'aria-label': 'Payleaf'},
    el('div', {class: 'rail-brand'}, brand()),
    el('ul', {}, NAV.map(([id, href, label, pic]) => el('li', {}, el('a', {href, 'data-link': '', class: id === section ? 'current' : null, 'aria-current': id === section ? 'page' : null}, icon(pic), el('span', {}, label))))),
    el('div', {class: 'rail-foot'}, el('span', {}, office.emp.employer.name), el('span', {}, 'Office time ' + office.dateTime(office.now))));
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); });
  const escape = event => { if (event.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', 'false'); menu.focus(); } };
  nav.addEventListener('keydown', escape); menu.addEventListener('keydown', escape);
  const header = el('header', {class: 'topbar'}, menu, el('span', {class: 'topbar-brand'}, brand()), el('span', {class: 'topbar-title'}, title),
    el('a', {href: '/my-info', 'data-link': '', class: 'who', 'aria-label': 'My info: ' + emp.name}, avatar(emp, 34), el('span', {class: 'who-name'}, emp.name)));
  const banner = can('leave.request') ? null : el('div', {class: 'readonly-banner', role: 'note'}, icon('lock'), 'Read-only run: you can look at everything, but sending, saving and cancelling are off.');
  return [nav, el('div', {class: 'frame'}, header, banner, el('main', {id: 'main', class: 'main'}, content))].filter(Boolean);
}

export function navigate(href, message, replace = false) {
  if (message) flash = message;
  if (replace) history.replaceState(null, '', href); else history.pushState(null, '', href);
  render().then(() => window.scrollTo(0, 0));
}

async function render() {
  const ticket = ++renderTicket;
  if (location.pathname === '/' || location.pathname === '') history.replaceState(null, '', '/home' + location.search);
  const match = ROUTES.map(([re, page, section, title]) => [re.exec(location.pathname), page, section, title]).find(([m]) => m);
  root.setAttribute('aria-busy', 'true');
  let parts;
  try {
    const data = await shared();
    if (!match) parts = {title: 'Page not found', section: null, top: 'Payleaf', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Page not found')), notice('error', el('strong', {}, 'Page not found. '), 'This address is not a Payleaf page. ', link('/home', 'Go to Home')))};
    else {
      const [m, page, section, top] = match;
      const ctx = {...data, params: m.slice(1).map(decodeURIComponent), query: new URLSearchParams(location.search), navigate, refresh: () => refresh(), flash};
      flash = null;
      parts = await page(ctx);
      parts.section = section; parts.top = top;
    }
    if (ticket !== renderTicket) return;
    document.title = parts.title + ' · Payleaf';
    for (const open of document.querySelectorAll('dialog.modal')) open.remove();
    fill(root, ...shell(data.office, parts.section, parts.top, parts.node));
    labelTables(root);
    if (parts.after) parts.after();
  } catch (error) {
    if (ticket !== renderTicket) return;
    document.title = 'Error · Payleaf';
    fill(root, el('main', {class: 'main'}, el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Something went wrong')), errorNotice(error), el('p', {}, el('button', {type: 'button', class: 'button', onclick: () => refresh()}, 'Try again')))));
  } finally {
    if (ticket === renderTicket) root.setAttribute('aria-busy', 'false');
  }
}

export async function refresh() { cache.key = null; await render(); }

document.addEventListener('click', event => {
  const a = event.target.closest('a[data-link]');
  if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || a.target) return;
  event.preventDefault();
  if (a.getAttribute('href') !== location.pathname + location.search) navigate(a.getAttribute('href'));
});
window.addEventListener('popstate', () => render());

connect().then(render).catch(error => {
  root.setAttribute('aria-busy', 'false');
  fill(root, el('main', {class: 'main'}, el('section', {class: 'page'}, notice('error', el('strong', {}, 'Cannot open Payleaf. '), error.message))));
});
