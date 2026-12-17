// Gustline web pages, laid out like weather.gov: one page per workflow, each at its own address, so reload,
// back/forward and a direct link return the same page. Every page reads Gustline's state through the Agent
// MCP tools when it opens, and every change goes through a business tool; the page keeps no business data.
import {connect, read, write, has, currentVersion, BusinessError, newPage} from '/src/bridge.js';
import {h, link, showError} from '/src/ui.js';
import * as F from '/src/forecast.js';
import * as A from '/src/account.js';

const ROUTES = [
  [/^\/$/, F.home],
  [/^\/forecast\/([^/]+)$/, F.pointForecast],
  [/^\/forecast\/([^/]+)\/graph$/, F.graphPage],
  [/^\/forecast\/([^/]+)\/tabular$/, F.tabularPage],
  [/^\/forecast\/([^/]+)\/discussion$/, F.discussionPage],
  [/^\/forecast\/([^/]+)\/text$/, F.textPage],
  [/^\/forecast\/([^/]+)\/print$/, F.printPage],
  [/^\/forecast\/([^/]+)\/zone$/, F.zonePage],
  [/^\/obhistory\/([^/]+)$/, F.observationsPage],
  [/^\/air\/([^/]+)$/, F.airPage],
  [/^\/alerts$/, F.alertsPage],
  [/^\/alerts\/([^/]+)$/, F.alertPage],
  [/^\/places$/, A.placesPage],
  [/^\/rules$/, A.rulesPage],
  [/^\/rules\/new$/, A.ruleFormPage],
  [/^\/rules\/([^/]+)$/, A.rulePage],
  [/^\/rules\/([^/]+)\/edit$/, A.ruleFormPage],
  [/^\/notifications$/, A.notificationsPage],
  [/^\/notifications\/([^/]+)$/, A.notificationPage],
  [/^\/settings$/, A.settingsPage],
  [/^\/credits$/, A.creditsPage]
];

const root = document.querySelector('#app');
const status = h('p', {id: 'status', role: 'status', 'aria-live': 'polite'});
const dialog = h('dialog', {class: 'confirm', 'aria-labelledby': 'confirm-title'});
document.body.append(dialog);
let rendered = '', ticket = 0, renders = 0;
const DOC = Math.random().toString(36).slice(2, 8); // tells one loaded document's renders from another's

function say(text, isError = false) {
  status.textContent = text || '';
  if (isError) status.dataset.error = 'true'; else delete status.dataset.error;
}

// A confirmation dialog. Escape or "Cancel" resolves false and changes nothing.
function confirmDialog({title, body, confirm = 'Confirm', danger = false}) {
  return new Promise(resolve => {
    const ok = h('button', {type: 'button', class: danger ? 'btn btn-danger' : 'btn btn-primary', 'data-confirm': 'yes'}, confirm);
    const no = h('button', {type: 'button', class: 'btn', 'data-confirm': 'no'}, 'Cancel');
    dialog.replaceChildren(h('h2', {id: 'confirm-title'}, title), h('p', {}, body), h('div', {class: 'dialog-actions'}, no, ok));
    let settled = false;
    const done = value => { if (settled) return; settled = true; dialog.removeEventListener('close', onClose); if (dialog.open) dialog.close(); resolve(value); };
    const onClose = () => done(false);
    ok.addEventListener('click', () => done(true));
    no.addEventListener('click', () => done(false));
    dialog.addEventListener('close', onClose);
    dialog.showModal();
  });
}

// ---- Shell: banner, the navigation bar with its menus, and the footer ----
const wide = () => matchMedia('(min-width:901px)').matches;
function closeMenus(except = null) {
  for (const m of document.querySelectorAll('.dropdown-menu')) if (m !== except) { m.hidden = true; delete m.dataset.pinned; }
  for (const b of document.querySelectorAll('.nav-toggle')) if (!except || b.nextElementSibling !== except) b.setAttribute('aria-expanded', 'false');
}
// A menu opens on hover (desktop) and on click; a click on a menu the pointer already opened keeps it open.
function menu(label, items) {
  const list = h('ul', {class: 'dropdown-menu', hidden: true}, items.map(([text, href]) => (href ? h('li', {}, link(href, {}, text)) : h('li', {class: 'menu-head'}, text))));
  const button = h('button', {type: 'button', class: 'nav-toggle', 'aria-expanded': 'false', 'aria-haspopup': 'true'}, label, h('span', {class: 'caret', 'aria-hidden': 'true'}));
  const show = (open, pinned = false) => {
    closeMenus(open ? list : null);
    list.hidden = !open; button.setAttribute('aria-expanded', String(open));
    if (open && pinned) list.dataset.pinned = 'true'; else if (!open) delete list.dataset.pinned;
  };
  button.addEventListener('click', e => {
    e.stopPropagation();
    const hovered = !list.hidden && !list.dataset.pinned && list.dataset.hover && Date.now() - +list.dataset.hover < 600;
    show(hovered ? true : list.hidden, true);
  });
  const li = h('li', {class: 'dropdown'}, button, list);
  li.addEventListener('mouseenter', () => { if (wide() && list.hidden) { show(true); list.dataset.hover = String(Date.now()); } });
  li.addEventListener('mouseleave', () => { if (wide() && !list.dataset.pinned) show(false); });
  return li;
}
document.addEventListener('click', () => closeMenus());
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenus(); });

function header(shell) {
  const p = shell.place, pl = p ? p.place_id : null, here = location.pathname;
  const placeLinks = shell.saved.map(s => [s.label, '/forecast/' + s.place_id]);
  const nav = h('ul', {class: 'navbar-nav'},
    h('li', {class: here === '/' ? 'active' : null}, link('/', {}, 'Home')),
    menu('Forecast', pl ? [['Local forecast', '/forecast/' + pl], ['Hourly weather graph', `/forecast/${pl}/graph`], ['Tabular forecast', `/forecast/${pl}/tabular`],
      ['Forecast discussion', `/forecast/${pl}/discussion`], ['Your places'], ...placeLinks] : [['Add a place first', '/places']]),
    menu('Past Weather', pl ? [['Observation history', '/obhistory/' + pl], ['Air quality history', `/air/${pl}#history`]] : [['Add a place first', '/places']]),
    menu('Alerts', [['Watches, warnings & advisories', '/alerts'], ['My alert rules', '/rules'], ['New alert rule', '/rules/new'], ['Notifications', '/notifications']]),
    h('li', {class: here.startsWith('/air/') ? 'active' : null}, link(pl ? '/air/' + pl : '/places', {}, 'Air Quality')),
    h('li', {class: here === '/places' ? 'active' : null}, link('/places', {}, 'My Places')),
    h('li', {class: here === '/settings' ? 'active' : null}, link('/settings', {}, 'Settings')));
  return h('header', {class: 'site-header'},
    h('div', {class: 'banner'}, link('/', {class: 'brand', 'aria-label': 'Gustline home'}, h('img', {src: '/assets/gustline-mark.png', alt: '', class: 'brand-mark', width: 52, height: 52}),
      h('span', {class: 'brand-text'}, h('strong', {}, 'GUSTLINE'), h('small', {}, 'WEATHER · AIR QUALITY · ALERTS FOR YOUR PLACES'))),
    h('div', {class: 'banner-swoosh', 'aria-hidden': 'true'})),
    h('nav', {class: 'navbar' + (here === '/' ? ' navbar-home' : ''), 'aria-label': 'Main'}, nav, menuButton(nav)));
}
// On a phone the navigation folds behind one menu button, as weather.gov's does.
function menuButton(nav) {
  const b = h('button', {type: 'button', class: 'navbar-toggle', 'aria-expanded': 'false', 'aria-controls': 'main-nav', 'aria-label': 'Menu', title: 'Menu'}, h('span', {class: 'bars', 'aria-hidden': 'true'}));
  nav.id = 'main-nav';
  b.addEventListener('click', e => { e.stopPropagation(); const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); b.setAttribute('aria-expanded', String(open)); });
  return b;
}
function footer() {
  return h('footer', {class: 'site-footer'}, h('div', {class: 'footer-grid'},
    h('div', {class: 'footer-mark'}, h('img', {src: '/assets/gustline-mark.png', alt: '', width: 40, height: 40}), h('strong', {}, 'Gustline')),
    h('ul', {}, h('li', {}, link('/', {}, 'Gustline home')), h('li', {}, link('/places', {}, 'My places')), h('li', {}, link('/alerts', {}, 'Watches and warnings')), h('li', {}, link('/rules', {}, 'Alert rules'))),
    h('ul', {}, h('li', {}, link('/notifications', {}, 'Notifications')), h('li', {}, link('/settings', {}, 'Settings')), h('li', {}, link('/credits', {}, 'Photo credits')))));
}

// The account context every page needs: settings, saved places and the default place.
async function shellState() {
  const settings = (await read('gustline.settings.get')).settings, saved = (await read('gustline.saved_places.list')).saved_places;
  const def = saved.find(s => s.saved_place_id === settings.default_saved_place_id) || saved[0] || null;
  return {settings, saved, place: def, version: currentVersion()};
}

function match(path) {
  for (const [re, page] of ROUTES) {
    const m = path.match(re);
    if (m) { try { return {page, params: m.slice(1).map(x => x && decodeURIComponent(x))}; } catch { return null; } }
  }
  return null;
}
// An address naming a place, rule, alert or notice that does not exist: a not-found page with a way on, not a retry.
const MISSING = {place_not_found: ['Place not found', 'Gustline has no place at this address.', '/places', 'Find a place'],
  rule_not_found: ['Rule not found', 'There is no alert rule at this address.', '/rules', 'Your alert rules'],
  alert_not_found: ['Alert not found', 'There is no alert at this address.', '/alerts', 'Watches and warnings'],
  alert_version_not_found: ['Alert version not found', 'That alert has no such version.', '/alerts', 'Watches and warnings'],
  notification_not_found: ['Notice not found', 'There is no notice at this address.', '/notifications', 'All notifications']};
async function missing(code) {
  const [title, text, href, label] = MISSING[code] || ['Page not found', 'This address is not a Gustline page.', '/', 'Go to the home page'];
  return {title, main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, title), h('p', {}, text), link(href, {class: 'btn btn-primary'}, label), ' ', link('/', {class: 'btn'}, 'Gustline home'))};
}
const notFound = async () => ({title: 'Page not found', main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'Page not found'),
  h('p', {}, 'This address is not a Gustline page.'), link('/', {class: 'btn btn-primary'}, 'Go to the home page'))});

async function render({keepStatus = true} = {}) {
  newPage();
  const mine = ++ticket, url = location.pathname + location.search;
  root.setAttribute('aria-busy', 'true');
  if (!keepStatus) say('');
  const found = match(location.pathname) || {page: notFound, params: []};
  let shell = {settings: null, saved: [], place: null}, view;
  try {
    shell = await shellState();
    const ctx = {params: found.params, query: new URLSearchParams(location.search), path: location.pathname, shell, go, perform, confirm: confirmDialog, say, render};
    view = await found.page(ctx);
  } catch (error) {
    if (/_not_found$/.test(error.code || '')) view = await missing(error.code);
    else view = {title: 'Not available', main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'This page could not be shown'),
      h('p', {class: 'form-error', role: 'alert'}, error.message), h('button', {type: 'button', class: 'btn btn-primary', onclick: () => render()}, 'Try again'))};
  }
  if (mine !== ticket) return;
  document.title = `${view.title} | Gustline`;
  // A "Text Only" or printable product is the text alone on a white page, without the site's banner and menus.
  document.body.classList.toggle('bare-page', !!view.bare);
  if (view.bare) root.replaceChildren(h('main', {id: 'main', class: 'bare'}, view.main));
  else root.replaceChildren(h('a', {href: '#main', class: 'skip-link'}, 'Skip to content'),
    h('div', {class: 'wrapper'}, header(shell), status, h('main', {id: 'main', class: 'main'}, view.main), footer()));
  rendered = url;
  root.dataset.rendered = `${DOC}-${++renders}`;
  root.setAttribute('aria-busy', 'false');
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}

async function go(url, {replace = false, keepStatus = false} = {}) {
  const target = new URL(url, location.origin);
  if (target.pathname + target.search === location.pathname + location.search && target.hash) { location.hash = target.hash; return; }
  history[replace ? 'replaceState' : 'pushState'](null, '', target.pathname + target.search + target.hash);
  await render({keepStatus});
  if (!target.hash) window.scrollTo(0, 0);
}

// A business write: on success the page is read again (or `then` is opened) and the status says so; a refusal is
// shown next to the control and in the status line, and nothing else changes.
async function perform(tool, args, {version = null, error = null, then = null, done = 'Your change was saved.', control = null} = {}) {
  if (control) control.disabled = true;
  if (error) error.hidden = true;
  root.setAttribute('aria-busy', 'true'); // until the page is read again (or the refusal is shown)
  try {
    const result = await write(tool, args, version);
    say(typeof done === 'function' ? done(result) : done);
    if (typeof then === 'function') await go(then(result), {keepStatus: true});
    else if (then) await go(then, {keepStatus: true});
    else await render();
    return result;
  } catch (e) {
    const err = e instanceof BusinessError ? e : new BusinessError('network', 'The connection to Gustline failed. Your change may not have been saved; send it again or reload to check.');
    if (error) showError(error, err);
    say(err.message, true);
    root.setAttribute('aria-busy', 'false');
    return null;
  } finally { if (control && control.isConnected) control.disabled = false; }
}

document.addEventListener('click', event => {
  const a = event.target.closest('a[href]');
  if (!a || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || a.target || a.hasAttribute('download')) return;
  const href = a.getAttribute('href');
  if (!href.startsWith('/') || href.startsWith('//')) return;
  event.preventDefault();
  go(href);
});
// Forms marked data-get navigate to their action with their fields as the query, like a plain GET form.
document.addEventListener('submit', event => {
  const form = event.target;
  if (!form.dataset.get) return;
  event.preventDefault();
  const q = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (String(v) !== '') q.append(k, v);
  const s = q.toString();
  go(form.getAttribute('action') + (s ? '?' + s : '') + (form.dataset.hash ? '#' + form.dataset.hash : ''));
});
document.addEventListener('change', event => {
  const form = event.target.closest('form[data-autosubmit]');
  if (form) form.requestSubmit();
});
window.addEventListener('popstate', () => {
  if (location.pathname + location.search === rendered) { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); return; }
  render({keepStatus: false});
});

connect().then(() => render()).catch(error => {
  root.replaceChildren(h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'Open Gustline from its access link'), h('p', {class: 'form-error', role: 'alert'}, error.message)));
  root.setAttribute('aria-busy', 'false');
});
export {has};
