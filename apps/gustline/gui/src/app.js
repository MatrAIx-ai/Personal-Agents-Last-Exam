// Gustline web pages, laid out like weather.gov: one page per workflow, each at its own address, so reload,
// back/forward and a direct link return the same page. Every page reads Gustline's state through the Agent
// MCP tools when it opens, and every change goes through a business tool; the page keeps no business data.
// The Host answers one call at a time (about half a second each on the default seed), so each page makes as
// few reads as its content needs; pages about a place take the menus' place from their own address.
import {connect, read, write, BusinessError, newPage} from '/src/bridge.js';
import {h, link, showError} from '/src/ui.js';
import * as F from '/src/forecast.js';
import * as P from '/src/pages.js';

const ROUTES = [
  [/^\/$/, P.home],
  [/^\/forecast\/([^/]+)$/, F.pointForecast],
  [/^\/forecast\/([^/]+)\/graph$/, F.graphPage],
  [/^\/forecast\/([^/]+)\/tabular$/, F.tabularPage],
  [/^\/forecast\/([^/]+)\/text$/, F.textPage],
  [/^\/forecast\/([^/]+)\/print$/, F.printPage],
  [/^\/forecast\/([^/]+)\/discussion$/, ctx => F.productPage(ctx, 'discussion')],
  [/^\/forecast\/([^/]+)\/zone$/, F.zonePage],
  [/^\/forecast\/([^/]+)\/fire$/, ctx => F.productPage(ctx, 'fire_weather')],
  [/^\/marine\/([^/]+)$/, ctx => F.productPage(ctx, 'marine')],
  [/^\/obhistory\/([^/]+)$/, P.observationsPage],
  [/^\/office\/([^/]+)$/, P.officePage],
  [/^\/astro\/([^/]+)$/, P.astroPage],
  [/^\/alerts$/, P.alertsPage],
  [/^\/alerts\/([^/]+)$/, P.alertPage],
  [/^\/glossary$/, P.glossaryPage],
  [/^\/nwr$/, P.radioPage],
  [/^\/credits$/, P.creditsPage]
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

// ---- Shell: banner, weather.gov's top menus and the footer ----
const wide = () => matchMedia('(min-width:901px)').matches;
function closeMenus(except = null) {
  for (const m of document.querySelectorAll('.dropdown-menu')) if (m !== except) { m.hidden = true; delete m.dataset.pinned; }
  for (const b of document.querySelectorAll('.nav-toggle')) if (!except || b.nextElementSibling !== except) b.setAttribute('aria-expanded', 'false');
}
// A menu opens on hover (desktop) and on click; a click on a menu the pointer already opened keeps it open.
function menu(label, items) {
  const list = h('ul', {class: 'dropdown-menu', hidden: true}, items.map(([text, href]) => h('li', {}, link(href, {}, text))));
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

// weather.gov's menus, with only the entries Gustline has a page for; a menu left empty is not shown.
function header(view, pl) {
  const here = location.pathname, menus = [
    ['Forecast', pl ? [['Local', '/office/' + pl], view.marine ? ['Marine', '/marine/' + pl] : null, ['Fire Weather', `/forecast/${pl}/fire`], ['Sunrise/Sunset', '/astro/' + pl], ['Active Alerts', '/alerts']]
      : [['Active Alerts', '/alerts']]],
    ['Past Weather', pl ? [['Past Weather', '/obhistory/' + pl], ['Astronomical Data', '/astro/' + pl]] : []],
    ['Information', [['NOAA Weather Radio', '/nwr']]],
    ['About', [['Glossary', '/glossary'], ['Photo Credits', '/credits']]]];
  const nav = h('ul', {class: 'navbar-nav', id: 'main-nav'}, h('li', {class: here === '/' && !view.wideBar ? 'active' : null}, link('/', {}, 'Home')),
    menus.map(([label, items]) => { const list = items.filter(Boolean); return list.length ? menu(label, list) : null; }));
  // At phone width the banner shrinks to a thin strip and the menus fold behind one button on its own grey row below
  // it, as weather.gov's MapClick pages do.
  const toggle = h('button', {type: 'button', class: 'navbar-toggle', 'aria-expanded': 'false', 'aria-controls': 'main-nav', 'aria-label': 'Menu', title: 'Menu'}, h('span', {class: 'bars', 'aria-hidden': 'true'}));
  toggle.addEventListener('click', e => { e.stopPropagation(); const open = !nav.classList.contains('open'); nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); });
  return h('header', {class: 'site-header'},
    h('div', {class: 'banner'}, link('/', {class: 'brand', 'aria-label': 'Gustline home'}, h('img', {src: '/assets/gustline-mark.png', alt: '', class: 'brand-mark', width: 52, height: 52}),
      h('span', {class: 'brand-text'}, h('strong', {}, 'GUSTLINE'), h('small', {}, 'FORECASTS · OBSERVATIONS · WATCHES AND WARNINGS'))),
    h('div', {class: 'banner-swoosh', 'aria-hidden': 'true'})),
    h('nav', {class: 'navbar' + (view.wideBar ? ' navbar-home' : ''), 'aria-label': 'Main'}, h('div', {class: 'navbar-header'}, toggle), nav));
}
// weather.gov's footer block: the agency lines with the forecast office of the page's place and its address, and the
// links Gustline has pages for.
function footer(view) {
  const office = view.office;
  return h('footer', {class: 'site-footer'}, h('div', {class: 'footer-grid'},
    h('div', {class: 'footer-mark'}, link('/', {'aria-label': 'Gustline home'}, h('img', {src: '/assets/gustline-mark.png', alt: '', width: 40, height: 40}), h('strong', {}, 'Gustline'))),
    h('ul', {class: 'footer-agency'}, h('li', {}, 'US Dept of Commerce'), h('li', {}, 'National Oceanic and Atmospheric Administration'), h('li', {}, 'National Weather Service'),
      office ? [h('li', {}, link('/office/' + office.place_id, {}, office.name)), office.address.map(l => h('li', {}, l)), office.phone ? h('li', {}, office.phone) : null] : null),
    h('ul', {}, h('li', {}, link('/alerts', {}, 'Active Alerts')), h('li', {}, link('/nwr', {}, 'NOAA Weather Radio'))),
    h('ul', {}, h('li', {}, link('/glossary', {}, 'Glossary')), h('li', {}, link('/credits', {}, 'Photo Credits')))));
}
// The account's saved places and default place, for pages that are not about one place (home, alerts, glossary...).
async function shellState() {
  const [settings, saved] = await Promise.all([read('gustline.settings.get'), read('gustline.saved_places.list')]);
  const list = saved.saved_places, def = list.find(s => s.saved_place_id === settings.settings.default_saved_place_id) || list[0] || null;
  return {settings: settings.settings, saved: list, place: def};
}

function match(path) {
  for (const [re, page] of ROUTES) {
    const m = path.match(re);
    if (m) { try { return {page, params: m.slice(1).map(x => x && decodeURIComponent(x))}; } catch { return null; } }
  }
  return null;
}
// An address naming a place or alert that does not exist: a not-found page with a way on, not a retry.
const MISSING = {place_not_found: ['Place not found', 'Gustline has no place at this address.', '/', 'Gustline home'],
  alert_not_found: ['Alert not found', 'There is no alert at this address.', '/alerts', 'Watches and warnings'],
  alert_version_not_found: ['Alert version not found', 'That alert has no such version.', '/alerts', 'Watches and warnings']};
function missing(code) {
  const [title, text, href, label] = MISSING[code] || ['Page not found', 'This address is not a Gustline page.', '/', 'Gustline home'];
  return {title, main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, title), h('p', {}, text), link(href, {class: 'btn btn-primary'}, label))};
}

async function render({keepStatus = true} = {}) {
  newPage();
  const mine = ++ticket, url = location.pathname + location.search;
  root.setAttribute('aria-busy', 'true');
  if (!keepStatus) say('');
  const found = match(location.pathname);
  let view, pl = null;
  try {
    const ctx = {params: found ? found.params : [], query: new URLSearchParams(location.search), path: location.pathname, shell: shellState, go, perform, confirm: confirmDialog, say, render};
    view = found ? await found.page(ctx) : missing('page');
    pl = view.place ? view.place.place_id : view.bare ? null : ((await shellState()).place || {}).place_id || null;
  } catch (error) {
    if (/_not_found$/.test(error.code || '')) view = missing(error.code);
    else view = {title: 'Not available', main: h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'This page could not be shown'),
      h('p', {class: 'form-error', role: 'alert'}, error.message), h('button', {type: 'button', class: 'btn btn-primary', onclick: () => render()}, 'Try again'))};
  }
  if (mine !== ticket) return;
  document.title = `${view.title} | Gustline`;
  // A "Text Only" or printable product is the text alone on a white page, without the site's banner and menus.
  document.body.classList.toggle('bare-page', !!view.bare);
  if (view.bare) root.replaceChildren(h('main', {id: 'main', class: 'bare' + (view.bare === 'full' ? ' bare-full' : '')}, view.bare === 'full' ? status : null, view.main));
  // www.weather.gov's own pages (home, an office, NOAA Weather Radio) are narrower than forecast.weather.gov's.
  else root.replaceChildren(h('a', {href: '#main', class: 'skip-link'}, 'Skip to content'),
    h('div', {class: 'wrapper' + (view.www ? ' www' : '')}, header(view, pl), status, h('main', {id: 'main', class: 'main'}, view.main), footer(view)));
  rendered = url;
  root.dataset.rendered = `${DOC}-${++renders}`;
  root.setAttribute('aria-busy', 'false');
  if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView();
  if (view.after) view.after(mine, () => mine === ticket);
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
  if (location.pathname + location.search === rendered) { if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView(); return; }
  render({keepStatus: false});
});

connect().then(() => render()).catch(error => {
  root.replaceChildren(h('div', {class: 'page'}, h('h1', {class: 'page-title'}, 'Open Gustline from its access link'), h('p', {class: 'form-error', role: 'alert'}, error.message)));
  root.setAttribute('aria-busy', 'false');
});
