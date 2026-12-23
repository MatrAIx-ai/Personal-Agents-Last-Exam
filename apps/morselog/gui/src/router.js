// Path routes (the Host serves index.html for any extensionless path when pale.web.spa is true):
//   /diary/YYYY-MM-DD   /foods/custom[/<id>]   /foods/recipes[/<id>]   /targets[?date=YYYY-MM-DD]
// Routing state is the URL only, so reload, back/forward and a direct visit return the same page and state.
// Every page re-reads the App on render; there is no browser-side business store. The account (its name and time
// zone) comes with the diary and targets reads; a first visit to any other page reads today's diary for it once.
import {connect, read} from './bridge.js';
import {h, icon, link} from './dom.js';
import {buildShell, setActive, setToday, setAccount} from './shell.js';
import {errorText} from './meta.js';
import {isDate} from './format.js';
import {diaryPage} from './pages/diary.js';
import {customFoodsPage, customFoodPage, recipesPage, recipePage} from './pages/foods.js';
import {targetsPage} from './pages/targets.js';
import {routes as activityRoutes} from './areas/activity.js';
import {routes as bodyRoutes} from './areas/body.js';
import {routes as mealsRoutes} from './areas/meals.js';
import {routes as reportsRoutes} from './areas/reports.js';
import {routes as sharingRoutes} from './areas/sharing.js';

const ID = '([A-Za-z0-9][A-Za-z0-9_.:-]{0,99})';
const ROUTES = [
  ...activityRoutes, ...bodyRoutes, ...mealsRoutes, ...reportsRoutes, ...sharingRoutes,
  {re: /^\/$/, page: diaryPage, nav: 'diary', params: () => ({}), account: true},
  {re: /^\/diary$/, page: diaryPage, nav: 'diary', params: () => ({}), account: true},
  {re: /^\/diary\/(\d{4}-\d{2}-\d{2})$/, page: diaryPage, nav: 'diary', params: m => ({date: m[1]}), check: p => isDate(p.date), account: true},
  {re: /^\/foods$/, redirect: '/foods/custom'},
  {re: /^\/foods\/custom$/, page: customFoodsPage, nav: 'custom-foods', params: () => ({})},
  {re: new RegExp('^/foods/custom/' + ID + '$'), page: customFoodPage, nav: 'custom-foods', params: m => ({id: m[1]})},
  {re: /^\/foods\/recipes$/, page: recipesPage, nav: 'recipes', params: () => ({})},
  {re: new RegExp('^/foods/recipes/' + ID + '$'), page: recipePage, nav: 'recipes', params: m => ({id: m[1]})},
  {re: /^\/targets$/, page: targetsPage, nav: 'targets', params: () => ({}), account: true}
];

let shell, seq = 0, accountKnown = false;
const learnAccount = account => { if (setAccount(account)) accountKnown = true; };

function notFound() {
  return {title: 'Page not found', nav: null, node: h('div', {class: 'page-plain'},
    h('h1', {class: 'page-title'}, 'Page not found'),
    h('p', {class: 'page-desc'}, 'There is no Morselog page at this address.'),
    link('/diary', {class: 'btn btn-primary'}, 'Open the diary'))};
}
function failed(e, retry) {
  return h('div', {class: 'page-plain page-error', role: 'alert', dataset: {code: e.code || 'error'}},
    icon('warning', 'icon big-icon'), h('h1', {class: 'page-title'}, 'This page could not be loaded'),
    h('p', {class: 'page-desc'}, errorText(e)),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: retry}, 'Try again'));
}

export function navigate(href, {replace = false} = {}) {
  history[replace ? 'replaceState' : 'pushState'](null, '', href);
  return render();
}
// Change the query of the current entry without a new history entry or a reload (dialog state).
export function setQuery(params) {
  const url = new URL(location.href);
  url.search = '';
  for (const [k, v] of Object.entries(params || {})) if (v !== null && v !== undefined && v !== '') url.searchParams.set(k, v);
  history.replaceState(history.state, '', url.pathname + url.search);
}

export async function render({keepScroll = false} = {}) {
  const my = ++seq;
  const url = new URL(location.href);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const route = ROUTES.find(r => r.re.test(path));
  if (route && route.redirect) return navigate(route.redirect, {replace: true});
  const params = route ? route.params(path.match(route.re)) : null;
  const page = shell.page;
  page.setAttribute('aria-busy', 'true');
  document.body.dataset.ready = 'false';
  const y = scrollY;
  const ctx = {
    params, query: url.searchParams,
    navigate: href => navigate(href),
    replace: href => history.replaceState(history.state, '', href),
    refresh: () => render({keepScroll: true}),
    setQuery, setToday, setAccount: learnAccount
  };
  let result;
  try {
    const known = route && (!route.check || route.check(params));
    // Pages that do not read the account themselves need its time zone before they format any time.
    if (known && !route.account && !accountKnown) {
      const today = await read('diary.get', {});
      learnAccount(today.account);
      accountKnown = true;          // read once per page session, even if the App reported no account
      setToday(today.today);
    }
    result = known ? await route.page(ctx) : notFound();
  } catch (e) {
    if (my !== seq) return null;
    setActive(route ? route.nav : null, '');
    page.replaceChildren(failed(e, () => render({keepScroll})));
    document.title = 'Page could not be loaded · Morselog';
    page.setAttribute('aria-busy', 'false');
    document.body.dataset.ready = 'true';
    return null;
  }
  if (my !== seq) return null;      // a newer navigation replaced this one
  setActive(result.nav === undefined ? route.nav : result.nav, result.heading || '');
  page.replaceChildren(result.node);
  document.title = result.title + ' · Morselog';
  window.scrollTo(0, keepScroll ? y : 0);
  page.setAttribute('aria-busy', 'false');
  document.body.dataset.ready = 'true';
  if (result.after) result.after();
  return result;
}

function onClick(ev) {
  const a = ev.target.closest && ev.target.closest('a[data-link]');
  if (!a || ev.defaultPrevented || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  ev.preventDefault();
  if (document.querySelector('dialog[open]')) return;
  if (url.pathname + url.search === location.pathname + location.search) render({keepScroll: true});
  else navigate(url.pathname + url.search);
}

export async function start() {
  await connect();
  shell = buildShell();
  document.addEventListener('click', onClick);
  window.addEventListener('popstate', () => {
    for (const d of document.querySelectorAll('dialog.modal')) d.dispatchEvent(new Event('cancel'));
    render();
  });
  // Coming back to the tab re-reads the App, so changes made elsewhere (MCP, another tab) appear.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]')) render({keepScroll: true});
  });
  await render();
}
