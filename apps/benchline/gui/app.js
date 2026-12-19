import {connect, read, can} from './src/api.js';
import {el, icon, link, avatar, notice, errorNotice} from './src/ui.js';
import {makeLab, setVocabulary} from './src/format.js';
import {jobsPage, jobPage, submitPage} from './src/jobs.js';
import {resultsPage, resultPage, comparePage} from './src/results.js';
import {projectPage, protocolsPage, protocolPage, tablesPage, tablePage, notificationsPage} from './src/other.js';

const ROUTES = [
  [/^\/jobs$/, jobsPage, 'jobs'], [/^\/jobs\/([\w.:-]+)$/, jobPage, 'jobs'], [/^\/submit$/, submitPage, 'submit'],
  [/^\/results$/, resultsPage, 'results'], [/^\/results\/([\w.:-]+)$/, resultPage, 'results'], [/^\/compare$/, comparePage, 'compare'],
  [/^\/project$/, projectPage, 'project'], [/^\/protocols$/, protocolsPage, 'protocols'], [/^\/protocols\/([\w.:-]+)$/, protocolPage, 'protocols'],
  [/^\/tables$/, tablesPage, 'tables'], [/^\/tables\/([\w:-]+)\/(\d+)$/, tablePage, 'tables'], [/^\/notifications$/, notificationsPage, 'notifications'],
];
const NAV = [['jobs', '/jobs', 'Active jobs'], ['submit', '/submit', 'Submit job'], ['results', '/results', 'Results'], ['compare', '/compare', 'Compare'],
  ['protocols', '/protocols', 'Protocols'], ['tables', '/tables', 'Tables'], ['project', '/project', 'Project']];

const root = document.querySelector('#app');
let cache = {key: null}, flash = null, renderTicket = 0;

async function shared(force) {
  const project = await read('project.get');
  const key = JSON.stringify([project.version, project.now]);
  if (force || cache.key !== key) {
    const [configs, protocols] = await Promise.all([read('configs.list'), read('protocols.list')]);
    cache = {key, lab: makeLab(project), configs: new Map(configs.items.map(c => [c.id, c])), protocols: new Map(protocols.items.map(p => [p.id, p]))};
    setVocabulary({configs: cache.configs, protocols: cache.protocols, partitions: cache.lab.partitions});
  }
  cache.lab.now = project.now;
  return cache;
}

function brand() {
  return link('/jobs', el('span', {class: 'brand-mark', 'aria-hidden': 'true'}, icon('flask')), el('span', {class: 'brand-name'}, 'Benchline'));
}

function shell(lab, section, content) {
  const me = lab.person(lab.me);
  const menu = el('button', {type: 'button', class: 'menu-toggle', 'aria-expanded': 'false', 'aria-controls': 'main-nav'}, icon('menu'), el('span', {}, 'Menu'));
  const nav = el('nav', {id: 'main-nav', class: 'main-nav', 'aria-label': 'Benchline'},
    el('ul', {}, NAV.map(([id, href, label]) => el('li', {}, el('a', {href, 'data-link': '', 'aria-current': id === section ? 'page' : null}, label)))));
  menu.addEventListener('click', () => { const open = menu.getAttribute('aria-expanded') !== 'true'; menu.setAttribute('aria-expanded', String(open)); nav.classList.toggle('open', open); });
  const header = el('header', {class: 'topbar'}, el('div', {class: 'topbar-inner'}, el('div', {class: 'brand'}, brand()), menu, nav,
    el('div', {class: 'topbar-right'},
      el('a', {href: '/notifications', 'data-link': '', class: 'bell' + (section === 'notifications' ? ' current' : ''), 'aria-current': section === 'notifications' ? 'page' : null}, icon('bell'), el('span', {}, 'Notifications')),
      el('span', {class: 'who'}, avatar(me, me.index), el('span', {class: 'who-name'}, me.name)))));
  const banner = can('jobs.submit') ? null : el('div', {class: 'readonly-banner', role: 'note'}, icon('shield'), 'Read-only run: you can look at everything, but Submit, Hold, Release, Cancel and result edits are off.');
  const footer = el('footer', {class: 'site-footer'}, el('span', {}, lab.project.project.name + ' · ' + lab.project.project.cluster), el('span', {}, 'Lab time ' + lab.dateTime(lab.now)));
  return [header, banner, el('main', {id: 'main', class: 'main'}, content), footer].filter(Boolean);
}

export function navigate(href, message) {
  if (message) flash = message;
  history.pushState(null, '', href);
  render().then(() => window.scrollTo(0, 0));
}

async function render() {
  const ticket = ++renderTicket;
  if (location.pathname === '/' || location.pathname === '') history.replaceState(null, '', '/jobs' + location.search);
  const match = ROUTES.map(([re, page, section]) => [re.exec(location.pathname), page, section]).find(([m]) => m);
  root.setAttribute('aria-busy', 'true');
  let parts;
  try {
    const data = await shared(false);
    if (!match) parts = {title: 'Page not found', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Page not found')), notice('error', el('strong', {}, 'Page not found. '), 'This address is not a Benchline page. ', link('/jobs', 'Go to Active jobs')))};
    else {
      const [m, page, section] = match;
      const ctx = {...data, params: m.slice(1).map(decodeURIComponent), query: new URLSearchParams(location.search), navigate, refresh: () => refresh(), flash: flash};
      flash = null;
      parts = await page(ctx);
      parts.section = section;
    }
    if (ticket !== renderTicket) return;
    document.title = parts.title + ' · Benchline';
    root.replaceChildren(...shell(data.lab, parts.section, parts.node));
  } catch (error) {
    if (ticket !== renderTicket) return;
    document.title = 'Error · Benchline';
    root.replaceChildren(el('main', {class: 'main'}, el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Something went wrong')), errorNotice(error), el('p', {}, el('button', {type: 'button', class: 'button', onclick: () => refresh()}, 'Try again')))));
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
  root.replaceChildren(el('main', {class: 'main'}, el('section', {class: 'page'}, notice('error', el('strong', {}, 'Cannot open Benchline. '), error.message))));
});
