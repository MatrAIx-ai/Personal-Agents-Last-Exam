// Path routes (the Host serves index.html for any extensionless path when pale.web.spa is true):
//   /diary/YYYY-MM-DD   /foods/custom[/<id>]   /foods/recipes[/<id>]   /targets[?date=YYYY-MM-DD]
// Routing state is the URL only, so reload, back/forward and a direct visit return the same page and state.
// Back closes an open dialog first: a dialog is one step of the history, see "steps" below.
// Every page re-reads the App on render; there is no browser-side business store. The account (its name and time
// zone) comes with the diary and targets reads; a first visit to any other page reads today's diary for it once.
import {connect, read} from './bridge.js';
import {h, icon, link, plainClick} from './dom.js';
import {buildShell, setActive, setToday, setAccount} from './shell.js';
import {errorText, nameMeals, setNetCarbs} from './meta.js';
import {isDate} from './format.js';
import {loggedOut, loginHref, onSession} from './session.js';
import {confirm, dialogSteps, topDialog} from './dialog.js';
import {showEditor, unsavedHere} from './drafts.js';
import {takeWork, unsavedForms} from './typed.js';
import {loginPage, signupPage, passwordPage} from './pages/auth.js';
import {diaryPage} from './pages/diary.js';
import {targetsPage} from './pages/targets.js';
import {routes as activityRoutes} from './areas/activity.js';
import {routes as bodyRoutes} from './areas/body.js';
import {routes as mealsRoutes} from './areas/meals.js';
import {routes as reportsRoutes} from './areas/reports.js';
import {routes as sharingRoutes} from './areas/sharing.js';

// The pages a logged-out person can open: these three, and the terms and the privacy page that signing up names.
const OPEN = /^\/(login|signup|password|about\/(terms|privacy))$/;
const ROUTES = [
  {re: /^\/login$/, page: loginPage, nav: null, params: () => ({}), account: true}, {re: /^\/signup$/, page: signupPage, nav: null, params: () => ({}), account: true},
  {re: /^\/password$/, page: passwordPage, nav: null, params: () => ({}), account: true},
  ...activityRoutes, ...bodyRoutes, ...mealsRoutes, ...reportsRoutes, ...sharingRoutes,
  {re: /^\/$/, page: diaryPage, nav: 'diary', params: () => ({}), account: true},
  {re: /^\/diary$/, page: diaryPage, nav: 'diary', params: () => ({}), account: true},
  {re: /^\/diary\/(\d{4}-\d{2}-\d{2})$/, page: diaryPage, nav: 'diary', params: m => ({date: m[1]}), check: p => isDate(p.date), account: true},
  {re: /^\/foods$/, redirect: '/foods/custom'}, {re: /^\/more$/, redirect: '/more/account'}, {re: /^\/about$/, redirect: '/about/morselog'},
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

// A choice made on a page (a period, a tab, a filter) changes its address but not the place the person is looking at.
const placeOf = url => url.pathname + ['meal', 'new', 'edit'].map(k => url.searchParams.get(k) || '').join('|');
const samePlace = (a, b) => placeOf(new URL(a, location.href)) === placeOf(new URL(b, location.href));
export async function navigate(href, {replace = false, asked = false} = {}) {
  const same = samePlace(href, location.href);
  if (!same && !asked && !await mayLeave()) return null;
  if (!replace) keepPlace();
  put(replace || step() ? 'replaceState' : 'pushState', null, href);
  return render({keepScroll: same});
}
// Changes some of the query of a page and shows it again. It starts from the address, not from what the page was drawn with, so
// choices made one after the other while the page still loads all count. A value of '' or null takes its key away.
export function change(path, changes) {
  const p = query(path);
  for (const [k, v] of Object.entries(changes)) if (v === '' || v === null || v === undefined) p.delete(k); else p.set(k, v);
  return navigate(path + (p.toString() ? '?' + p : ''));
}
export const query = path => new URLSearchParams(location.pathname === path ? location.search : '');

// ---- steps ----
// Opening a dialog adds one step to the history, so that Back closes the dialog and stays on the page. Closed with its own buttons,
// the dialog leaves the step behind: the next page takes its place, and Back passes over it. `shownAt` is the address of the step
// the person is on, to put it back when they decide to stay.
const step = () => !!(history.state && history.state.dialog);
let onStep = false, shownAt = '', leaving = false;
function put(how, state, href) { history[how](state, '', href); onStep = step(); shownAt = location.href; }
// A dialog that the address of a link asked for needs no step of its own: Back returns to where the link was.
let drawn = '';
const asksDialog = () => location.search === drawn && /[?&](add|open|export)=/.test(location.search);
dialogSteps.opened = () => { if (step() || asksDialog()) return; keepPlace(); put('pushState', {dialog: true}, location.href); };
const unsaved = () => unsavedHere() || unsavedForms();
// Asks when the page holds unsaved work. The draft of a recipe or a meal waits at its address, see drafts.js.
export const mayLeave = async () => !unsaved() || confirm({title: 'Leave without saving?', text: unsavedHere() ? 'What you wrote is not saved. It waits here until you close this tab.' : 'What you changed here has not been saved.', yes: 'Leave', no: 'Stay'});
// One more step back, for a step that has nothing of its own. Where there is none before it, the page simply stays.
function passOver() {
  document.body.dataset.ready = 'false';
  const wait = setTimeout(() => { leaving = false; document.body.dataset.ready = 'true'; }, 400);
  addEventListener('popstate', () => clearTimeout(wait), {once: true});
  history.back();
}
function onPop() {
  const from = onStep, left = shownAt, here = location.href, dialog = topDialog();
  onStep = step(); shownAt = here;
  const stay = state => put('pushState', state, left);
  if (from && !onStep && samePlace(left, here)) {
    if (!dialog) { put('replaceState', history.state, left); passOver(); return; }
    if (dialog.el.hasAttribute('data-busy')) { stay({dialog: true}); return; }
    if (dialog.unsaved()) { stay({dialog: true}); dialog.leave(); return; }
    put('replaceState', history.state, left);      // the dialog takes its own choices out of this address, if it has any
    dialog.close();
    if (topDialog()) stay({dialog: true});      // the one under it is still open
    return;
  }
  if (!leaving && dialog && !samePlace(left, here) && (dialog.el.hasAttribute('data-busy') || dialog.unsaved())) {
    stay(null);
    dialog.leave().then(yes => { if (yes) { leaving = true; passOver(); } });
    return;
  }
  if (!leaving && unsaved() && !samePlace(left, here)) {
    stay(null);
    document.body.dataset.ready = 'true';
    mayLeave().then(yes => { if (yes) { leaving = true; passOver(); } });
    return;
  }
  leaving = false;
  // A dialog that closes clears its choices from the address, but this address is already the other page's.
  while (topDialog()) topDialog().close();
  put('replaceState', history.state, here);
  render({top: placeKept()});
}
// Where the person was on this page, kept with its history entry: Back, Forward and a reload return there.
const placeKept = () => { const y = history.state && history.state.y; return Number.isFinite(y) ? y : 0; };
const keepPlace = () => { if (shell.page.getAttribute('aria-busy') !== 'true') history.replaceState({...history.state, y: Math.round(scrollY)}, ''); };
// What a person typed while the page was being read again goes over to the new page.
let typed = null;
const noteTyping = ev => { if (ev.target.matches('input, textarea') && ev.target.closest('#page')) typed = {el: ev.target, at: performance.now()}; };
// A button or field that drew the page again keeps the focus, so the keyboard goes on from there.
const nameOf = el => el.id || el.getAttribute('aria-label') || el.textContent.trim();
function focused(page, since) {
  const el = document.activeElement;
  if (!el || !page.contains(el) || !el.matches('a, button, select, input')) return null;
  const alike = root => [...root.querySelectorAll(el.tagName)].filter(x => nameOf(x) === nameOf(el)), index = alike(page).indexOf(el);
  const words = typed && typed.el === el && typed.at > since && /^(text|search)$/.test(el.type) ? {value: el.value, from: el.selectionStart, to: el.selectionEnd} : null;
  return () => {
    const found = alike(page), now = found[index] || found[0];
    if (!now) return;
    now.focus({preventScroll: true});
    if (words) { now.value = words.value; now.setSelectionRange(words.from, words.to); }
  };
}
// Change the query of the current entry without a reload (dialog state); `push` makes it a step that Back returns from.
export function setQuery(params, {push = false} = {}) {
  const url = new URL(location.href);
  url.search = '';
  for (const [k, v] of Object.entries(params || {})) if (v !== null && v !== undefined && v !== '') url.searchParams.set(k, v);
  if (push) keepPlace();
  put(push && !step() ? 'pushState' : 'replaceState', push ? null : history.state, url.pathname + url.search);
}

export async function render({keepScroll = false, top = 0} = {}) {
  const my = ++seq, since = performance.now();
  drawn = location.search;
  const url = new URL(location.href);
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const route = ROUTES.find(r => r.re.test(path));
  if (loggedOut() && !OPEN.test(path)) return navigate(loginHref(), {replace: true});
  if (route && route.redirect) return navigate(route.redirect, {replace: true});
  const params = route ? route.params(path.match(route.re)) : null;
  const page = shell.page;
  page.setAttribute('aria-busy', 'true');
  document.body.dataset.ready = 'false';
  const ctx = {
    params, query: url.searchParams,
    navigate: href => navigate(href),
    replace: href => put('replaceState', history.state, href), change, asked: query,
    refresh: () => render({keepScroll: true}),
    setQuery, setToday, setAccount: learnAccount
  };
  let result;
  showEditor(null);
  try {
    const known = route && (!route.check || route.check(params));
    // Pages that do not read the account themselves need its time zone before they format any time.
    if (known && !route.account && !accountKnown) {
      const today = await read('diary.get', {});
      learnAccount(today.account);
      nameMeals(today.settings.diary.groups);
      setNetCarbs(today.settings);
      accountKnown = true;          // read once per page session, even if the App reported no account
      setToday(today.today);
    }
    result = known ? await route.page(ctx) : notFound();
  } catch (e) {
    if (my !== seq) return null;
    setActive(route ? route.nav : null, '');
    page.replaceChildren(failed(e, () => render({keepScroll, top})));
    document.title = 'Page could not be loaded · Morselog';
    page.setAttribute('aria-busy', 'false');
    document.body.dataset.ready = 'true';
    return null;
  }
  if (my !== seq) return null;      // a newer navigation replaced this one
  setActive(result.nav === undefined ? route.nav : result.nav);
  const y = keepScroll ? scrollY : top, refocus = keepScroll ? focused(page, since) : null, giveBack = takeWork(keepScroll);
  document.documentElement.classList.toggle('is-bare', !!result.bare || loggedOut());      // no menu and no top strip
  page.replaceChildren(result.node);
  document.title = result.title + ' · Morselog';
  window.scrollTo(0, y);
  giveBack();
  if (refocus) refocus();
  page.setAttribute('aria-busy', 'false');
  document.body.dataset.ready = 'true';
  if (result.after) result.after();
  return result;
}

function onClick(ev) {
  const a = ev.target.closest && ev.target.closest('a[data-link]');
  if (!a || ev.defaultPrevented || !plainClick(ev)) return;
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
  history.scrollRestoration = 'manual';
  document.addEventListener('click', onClick);
  let settled;
  onStep = step(); shownAt = location.href;
  window.addEventListener('popstate', () => { clearTimeout(settled); onPop(); });
  document.addEventListener('input', noteTyping);
  addEventListener('scroll', () => { clearTimeout(settled); settled = setTimeout(keepPlace, 150); }, {passive: true});
  addEventListener('pagehide', keepPlace);
  // Coming back to the tab re-reads the App, so changes made elsewhere (MCP, another tab) appear.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !document.querySelector('dialog[open]') && !document.documentElement.classList.contains('is-bare')) render({keepScroll: true});
  });
  onSession(() => { while (topDialog()) topDialog().close(); render(); });
  await render({top: placeKept()});
}
