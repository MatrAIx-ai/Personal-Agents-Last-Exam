// Hopline web pages: one page per workflow, each at its own address, so reload, back/forward and a direct link
// return the same page. Every page reads the App's state through the Agent MCP tools when it opens, and every
// change goes through a business tool; the page keeps no business data of its own.
import {connect, write, now, BusinessError} from '/src/bridge.js';
import {h, link, icon, clock, showError} from '/src/ui.js';
import * as T from '/src/transit.js';
import * as A from '/src/account.js';

const ROUTES = [
  [/^\/$/, T.home],
  [/^\/trip-planner$/, T.planner],
  [/^\/schedules$/, T.schedules],
  [/^\/schedules\/([^/]+)(?:\/line)?$/, T.line],
  [/^\/schedules\/([^/]+)\/alerts$/, T.lineAlerts],
  [/^\/stops$/, T.stations],
  [/^\/stops\/([^/]+)$/, T.station],
  [/^\/alerts$/, T.alerts],
  [/^\/alerts\/(subway|bus|access)$/, T.alerts],
  [/^\/fares$/, T.fares],
  [/^\/search$/, T.search],
  [/^\/credits$/, T.credits],
  [/^\/account$/, A.cards],
  [/^\/account\/cards\/([^/]+)$/, A.card],
  [/^\/account\/cards\/([^/]+)\/(add-value|pass|autoreload|report-lost|reduced-fare|history)(?:\/([^/]+))?$/, A.cardTask],
  [/^\/account\/trips$/, A.trips],
  [/^\/account\/trips\/new$/, A.newSaved],
  [/^\/account\/alerts$/, A.subscriptions],
  [/^\/account\/alerts\/new$/, A.subscriptionForm],
  [/^\/account\/alerts\/([^/]+)\/edit$/, A.subscriptionForm],
  [/^\/account\/notices$/, A.notices]
];
const NAV = [['/schedules', 'Schedules & Maps'], ['/trip-planner', 'Trip Planner'], ['/alerts', 'Alerts'], ['/fares', 'Fares'], ['/account', 'My Hopline']];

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
    const no = h('button', {type: 'button', class: 'btn btn-secondary', 'data-confirm': 'no'}, 'Cancel');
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

function header() {
  const q = h('input', {type: 'search', name: 'q', placeholder: 'Search for a stop or line', 'aria-label': 'Search Hopline', required: true});
  const here = location.pathname;
  return h('header', {class: 'site-header'}, h('div', {class: 'container header-row'},
    link('/', {class: 'brand', 'aria-label': 'Hopline home'}, h('img', {src: '/assets/hopline-mark.svg', alt: '', class: 'brand-mark'}),
      h('span', {class: 'brand-text'}, h('strong', {}, 'Hopline'), h('small', {}, 'Ashford Regional Transit'))),
    h('nav', {class: 'main-nav', 'aria-label': 'Main'}, NAV.map(([href, text]) =>
      link(href, {class: 'nav-link', 'aria-current': here === href || here.startsWith(href + '/') ? 'page' : null}, text))),
    h('form', {class: 'header-search', action: '/search', 'data-get': 'true', role: 'search'}, q,
      h('button', {type: 'submit', class: 'icon-button', 'aria-label': 'Search'}, icon('search')))));
}
function crumbs(list) {
  const refresh = h('button', {type: 'button', class: 'link-button', id: 'refresh', onclick: () => render({keepStatus: false})}, icon('refresh'), 'Refresh');
  return h('div', {class: 'crumbs'}, h('div', {class: 'container crumbs-row'},
    h('nav', {'aria-label': 'Breadcrumb'}, h('ol', {}, [['Home', '/'], ...list].map(([text, href], i, all) =>
      h('li', {}, i < all.length - 1 && href ? link(href, {}, text) : h('span', {'aria-current': 'page'}, text))))),
    h('div', {class: 'crumbs-side'}, status, now() ? h('span', {class: 'as-of'}, `Updated ${clock(now())}`) : null, refresh)));
}
function footer() {
  const col = (title, items) => h('div', {class: 'footer-col'}, h('h2', {}, title), h('ul', {}, items.map(([t, href]) => h('li', {}, link(href, {}, t)))));
  return h('footer', {class: 'site-footer'}, h('div', {class: 'footer-inner'},
    h('div', {class: 'footer-contact'}, h('div', {class: 'footer-pad'}, h('h2', {}, 'Rider support'),
      h('p', {class: 'footer-kicker'}, 'Information and help'), h('p', {}, 'Every day, 6:00 AM – 10:00 PM'),
      h('p', {}, 'Ask a station agent or visit the customer service window at Central.'),
      h('p', {class: 'footer-kicker'}, 'Elevator or escalator out?'), h('p', {}, 'Outages show on each station page and under Alerts › Access as soon as they are reported.'))),
    h('div', {class: 'footer-links'}, h('div', {class: 'footer-pad footer-grid'},
      col('Ride', [['Trip Planner', '/trip-planner'], ['Schedules & Maps', '/schedules'], ['Stations', '/stops'], ['Service alerts', '/alerts']]),
      col('Fares', [['Fares overview', '/fares'], ['Reduced fares', '/fares#reduced'], ['My cards', '/account']]),
      col('My Hopline', [['Saved trips', '/account/trips'], ['Alert subscriptions', '/account/alerts'], ['Notices', '/account/notices']])),
      h('p', {class: 'footer-note footer-pad'}, '© Hopline · Ashford Regional Transit · ', link('/credits', {}, 'Photo credits')))));
}

function match(path) {
  for (const [re, page] of ROUTES) {
    const m = path.match(re);
    if (m) { try { return {page, params: m.slice(1).map(x => x && decodeURIComponent(x))}; } catch { return null; } }
  }
  return null;
}
const notFound = async () => ({title: 'Page not found', crumbs: [['Page not found']],
  main: h('div', {class: 'container page'}, h('h1', {}, 'Page not found'), h('p', {}, 'This address is not a Hopline page.'), link('/', {class: 'btn btn-primary'}, 'Go to the home page'))});

async function render({keepStatus = true} = {}) {
  const mine = ++ticket, url = location.pathname + location.search;
  root.setAttribute('aria-busy', 'true');
  if (!keepStatus) say('');
  const found = match(location.pathname) || {page: notFound, params: []};
  const ctx = {params: found.params, query: new URLSearchParams(location.search), path: location.pathname, go, perform, confirm: confirmDialog, say, render};
  let view;
  try { view = await found.page(ctx); }
  catch (error) {
    view = {title: 'Not available', crumbs: [['Not available']], main: h('div', {class: 'container page'}, h('h1', {}, 'This page could not be shown'),
      h('p', {class: 'form-error', role: 'alert'}, error.message), h('button', {type: 'button', class: 'btn btn-primary', onclick: () => render()}, 'Try again'))};
  }
  if (mine !== ticket) return;
  document.title = `${view.title} | Hopline`;
  const main = h('main', {id: 'main', class: 'main'}, view.main);
  root.replaceChildren(h('a', {href: '#main', class: 'skip-link'}, 'Skip to content'), header(), ...(view.crumbs ? [crumbs(view.crumbs)] : [status]), ...(view.band ? [view.band] : []), main, footer());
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
async function perform(tool, args, {error = null, then = null, done = 'Your change was saved.', control = null} = {}) {
  if (control) control.disabled = true;
  if (error) error.hidden = true;
  try {
    const result = await write(tool, args);
    say(done);
    if (typeof then === 'function') await go(then(result), {keepStatus: true});
    else if (then) await go(then, {keepStatus: true});
    else await render();
    return result;
  } catch (e) {
    const err = e instanceof BusinessError ? e : new BusinessError('network', 'The connection to Hopline failed. Your change may not have been saved; refresh to check.');
    if (error) showError(error, err);
    say(err.message, true);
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
document.addEventListener('submit', event => {
  const form = event.target;
  if (!form.dataset.get) return;
  event.preventDefault();
  const q = new URLSearchParams();
  for (const [k, v] of new FormData(form)) if (String(v) !== '') q.append(k, v);
  go(form.getAttribute('action') + (q.size ? '?' + q : ''));
});
window.addEventListener('popstate', () => {
  if (location.pathname + location.search === rendered) { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView(); return; }
  render({keepStatus: false});
});

connect().then(() => render()).catch(error => {
  root.replaceChildren(h('div', {class: 'container page'}, h('h1', {}, 'Open Hopline from its access link'), h('p', {class: 'form-error', role: 'alert'}, error.message)));
  root.setAttribute('aria-busy', 'false');
});
