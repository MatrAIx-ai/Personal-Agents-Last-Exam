// Creelpass GUI: router and the two page frames. The licensing pages follow the
// layout of the state licensing system; the rules, reports and places pages follow
// the agency website. Both read and write the same App state through MCP.
import {connect, read} from './bridge.js';
import {el, link, fmtLong, fmtTime, errorBox, fitTables} from './ui.js';
import * as L from './licensing.js';
import * as A from './agency.js';
const ROUTES = [
  ['/', 'wild', L.landing], ['/account', 'wild', L.account], ['/catalog', 'wild', L.catalog], ['/cart', 'wild', L.cart],
  ['/receipt/:id', 'wild', L.receipt], ['/orders', 'wild', L.orders], ['/licenses', 'wild', L.licenses], ['/cards', 'wild', L.cards],
  ['/cards/:id', 'wild', L.card], ['/cards/:id/report', 'wild', L.report], ['/trips', 'wild', L.trips], ['/trips/new', 'wild', L.tripForm],
  ['/trips/:id', 'wild', L.trip], ['/notifications', 'wild', L.notifications], ['/household', 'wild', L.household],
  ['/rules', 'agency', A.rules], ['/rules/:id', 'agency', A.rule], ['/reports', 'agency', A.reports], ['/reports/stocking', 'agency', A.stocking],
  ['/reports/creel', 'agency', A.creel], ['/waters', 'agency', A.waters], ['/waters/:id', 'agency', A.water]
];
function match(pathname) {
  for (const [pattern, frame, render] of ROUTES) {
    const names = [], re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, n) => { names.push(n); return '([^/]+)'; }) + '/?$');
    const m = pathname.match(re);
    if (m) return {frame, render, params: Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])]))};
  }
  return null;
}
export const state = {household: null, cart: null, unread: 0};
// A new page opens at its top with focus on its heading. Back and forward return to the
// place the user left (re-review item 3): the browser's own restoration runs before a long
// list is drawn again, so the App keeps the scroll position and focus of each history entry
// (key k in history.state) and restores them once the page is drawn.
history.scrollRestoration = 'manual';
const SPOTS = 'creelpass.scroll';
const spots = (() => { try { return JSON.parse(sessionStorage.getItem(SPOTS)) || {}; } catch { return {}; } })();
let shown = null;   // the history entry whose page is on screen
const newKey = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
function entryKey() {
  if (!history.state || !history.state.k) history.replaceState({...(history.state || {}), k: newKey()}, '');
  return history.state.k;
}
function persist() {
  const keys = Object.keys(spots);
  for (const k of keys.slice(0, Math.max(0, keys.length - 100))) delete spots[k];
  try { sessionStorage.setItem(SPOTS, JSON.stringify(spots)); } catch { /* storage full or blocked: positions are kept for this page only */ }
}
function remember() {
  if (shown) spots[shown] = {y: Math.round(window.scrollY), focus: focusKey()};
  persist();
}
let scrollFrame = 0;
window.addEventListener('scroll', () => {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => { scrollFrame = 0; if (shown) spots[shown] = {...spots[shown], y: Math.round(window.scrollY)}; });
}, {passive: true});
window.addEventListener('pagehide', remember);
export function go(href, {replace = false} = {}) {
  remember();
  if (replace) history.replaceState({...(history.state || {}), k: entryKey()}, '', href); else history.pushState({k: newKey()}, '', href);
  render({top: !replace});
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
// The page being left keeps its place; the entry returned to gets its own back.
window.addEventListener('popstate', () => { remember(); render({restore: true}); });
async function loadCommon() {
  const [h, c, n] = await Promise.all([read('creelpass.household.list'), read('creelpass.cart.get'), read('creelpass.notifications.list', {unread_only: true})]);
  state.household = h; state.cart = c.cart; state.unread = n.unread;
}
const clockText = () => state.household ? 'Simulated date ' + fmtLong(state.household.account.today) + ', ' + fmtTime(state.household.account.as_of) : '';
const NOTICE = 'Simulated agency. Not affiliated with WDFW.';
function wildFrame(content, path) {
  const owner = state.household?.members.find(m => m.relation === 'self');
  const signedIn = path !== '/';
  return el('div', {class: 'frame wild'},
    el('header', {class: 'w-top'},
      el('div', {class: 'w-bar1'},
        link('/account', el('span', {class: 'w-logo', 'aria-hidden': 'true'}), el('span', {class: 'w-brand'}, el('strong', {}, 'Creelpass'), el('small', {}, 'Licensing System'))),
        el('nav', {class: 'w-nav', 'aria-label': 'Licensing'}, signedIn ? [link('/account', 'Home'), link('/catalog', 'Buy licenses'), link('/rules', 'Rules & reports'),
          el('span', {class: 'w-user'}, owner ? owner.first_name.toLowerCase() + '.' + owner.last_name.toLowerCase() : '')] : [link('/rules', 'Rules & reports')])),
      el('div', {class: 'w-bar2'}, el('span', {class: 'w-clock'}, clockText()), el('span', {class: 'w-sim'}, 'Simulated account'),
        signedIn ? link('/cart', el('span', {class: 'sr-only'}, 'Cart, '), el('span', {class: 'w-cartcount', title: 'Items in cart'}, String(state.cart?.items.length || 0))) : null)),
    el('main', {class: 'w-main', id: 'main'}, content),
    el('footer', {class: 'w-foot'}, el('div', {}, el('strong', {}, 'Creelpass Licensing'), el('p', {}, NOTICE), el('p', {}, 'No real license, card, payment or report is issued.')),
      el('div', {}, el('strong', {}, 'Help'), el('p', {}, link('/rules', 'Emergency rule changes')), el('p', {}, link('/waters', 'Places to fish')))));
}
const SIDE = [['/rules', 'Fishing rule changes'], ['/reports', 'Fishing and stocking reports'], ['/reports/stocking', 'Trout stocking'], ['/reports/creel', 'Creel reports'],
  ['/waters', 'Places to go fishing'], ['/catalog', 'Buy a license'], ['/account', 'My account']];
function agencyFrame(content, path, crumbs) {
  return el('div', {class: 'frame agency'},
    el('header', {class: 'a-head'},
      el('div', {class: 'a-row'},
        link('/rules', el('span', {class: 'a-logo', 'aria-hidden': 'true'}), el('span', {class: 'a-brand'}, el('small', {}, 'Creelpass'), el('strong', {}, 'Fish & Wildlife Agency'))),
        el('div', {class: 'a-util'}, el('span', {}, NOTICE), el('span', {class: 'a-clock'}, clockText()))),
      el('nav', {class: 'a-nav', 'aria-label': 'Main'}, [['/rules', 'Fishing rules'], ['/reports', 'Reports'], ['/waters', 'Places to go'], ['/catalog', 'Licenses'], ['/account', 'My account']]
        .map(([h, l]) => { const a = link(h, l); if (path.startsWith(h)) a.className = 'current'; return a; }))),
    el('div', {class: 'a-crumbs'}, crumbs.map((c, i) => i < crumbs.length - 1 ? [link(c[0], c[1]), el('span', {class: 'sep'}, '/')] : el('strong', {}, c[1]))),
    el('div', {class: 'a-body'},
      el('aside', {class: 'a-side', 'aria-label': 'Section'}, el('h2', {}, 'Fishing & Shellfishing'),
        el('ul', {}, SIDE.map(([h, l]) => el('li', {class: path === h || (h !== '/reports' && path.startsWith(h + '/')) ? 'current' : ''}, link(h, l))))),
      el('main', {class: 'a-main', id: 'main'}, content)),
    el('footer', {class: 'a-foot'}, el('div', {}, el('strong', {}, 'Creelpass Fish & Wildlife Agency'), el('p', {}, NOTICE)),
      el('div', {}, el('strong', {}, 'Top tasks'), el('p', {}, link('/catalog', 'Buy a fishing license')), el('p', {}, link('/cards', 'Report your catch')))));
}
let ticket = 0;
// After a re-render of the same page (a filter, a save, the window regaining focus) and after
// Back, focus returns to the control that had it, found by its id, name, label or text; among
// controls that look the same (a lake listed on several rows), the one at the same place.
const sameAs = k => e => (k.id && e.id === k.id) || (k.name && e.getAttribute('name') === k.name) ||
  (!k.id && !k.name && ((k.label && e.getAttribute('aria-label') === k.label) || (k.text && e.textContent.trim() === k.text)));
function focusKey() {
  const a = document.activeElement, app = document.getElementById('app');
  if (!a || a === document.body || !app.contains(a)) return null;
  const k = {tag: a.tagName, id: a.id, name: a.getAttribute('name'), label: a.getAttribute('aria-label'), text: a.tagName === 'BUTTON' || a.tagName === 'A' ? a.textContent.trim() : null};
  k.nth = Math.max(0, [...app.querySelectorAll(k.tag)].filter(sameAs(k)).indexOf(a));
  return k;
}
function findFocus(root, k) {
  const all = [...root.querySelectorAll(k.tag)].filter(sameAs(k));
  return all[k.nth || 0] || all[0] || null;
}
// Values typed into a form that is kept across re-renders (data-keep) and not yet saved survive a re-render
// caused by another control (a correction saved in a dialog, "Mark all read").
function keepForms(root) {
  return [...root.querySelectorAll('form[data-keep][data-dirty]')].map(f => ({key: f.getAttribute('data-keep'),
    values: [...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value, e.value])}));
}
function restoreForms(root, kept) {
  for (const k of kept) {
    const f = root.querySelector('form[data-keep="' + CSS.escape(k.key) + '"]');
    if (!f) continue;
    for (const [name, v, raw] of k.values) for (const e of f.elements) if (e.name === name && (e.type !== 'checkbox' && e.type !== 'radio' ? true : e.value === raw)) {
      if (e.type === 'checkbox' || e.type === 'radio') e.checked = v; else e.value = v;
    }
    f.setAttribute('data-dirty', '');
  }
}
// render({top}) opens a new page at its top; render({restore}) returns to a history entry
// (back, forward, reload) at its saved place; render() re-draws the page where it is.
export async function render({top = false, restore = false} = {}) {
  const fresh = top || restore, first = shown === null;
  const mine = ++ticket, root = document.getElementById('app'), keep = fresh ? null : focusKey(), kept = fresh ? [] : keepForms(root);
  const path = location.pathname, route = match(path), entry = entryKey();
  root.setAttribute('aria-busy', 'true');
  try {
    await connect();
    await loadCommon();
    if (!route) throw Object.assign(new Error('This page does not exist.'), {notFound: true});
    const out = await route.render({params: route.params, query: new URLSearchParams(location.search), state, refresh: render, go});
    if (mine !== ticket) return;
    const crumbs = out.crumbs || [['/rules', 'Fishing & Shellfishing'], [path, out.title || '']];
    document.title = (out.title ? out.title + ' · ' : '') + 'Creelpass';
    root.replaceChildren(route.frame === 'wild' ? wildFrame(out.node, path) : agencyFrame(out.node, path, crumbs));
    fitTables(root);
    restoreForms(root, kept);
    shown = entry;
    const spot = restore ? spots[entry] : null;
    if (out.focus) out.focus();
    else if (top || (restore && !spot && !first)) {
      window.scrollTo(0, 0);
      const h = root.querySelector('main h1');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({preventScroll: true}); }
    } else if (restore && spot) {
      window.scrollTo(0, spot.y || 0);
      const back = spot.focus && findFocus(root, spot.focus);
      if (back) back.focus({preventScroll: true});
    } else if (keep) findFocus(root, keep)?.focus({preventScroll: true});
  } catch (e) {
    if (mine !== ticket) return;
    const body = el('div', {class: 'page-error'}, el('h1', {}, e.notFound ? 'Page not found' : 'Something went wrong'), errorBox(e.message), el('p', {}, link('/account', 'Go to your account')));
    root.replaceChildren(wildFrame(body, path));
    shown = entry;
  } finally { if (mine === ticket) root.setAttribute('aria-busy', 'false'); }
}
// Refresh when the window regains focus so scenario events show up.
window.addEventListener('focus', () => { if (!document.querySelector('dialog[open]') && !document.querySelector('form[data-dirty]')) render(); });
// A reload returns to the place saved for this entry; a first visit starts at the top.
render({restore: true});
