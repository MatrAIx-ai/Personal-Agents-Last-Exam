// Creelpass GUI: router and the two page frames. The licensing pages follow the
// layout of the state licensing system; the rules, reports and places pages follow
// the agency website. Both read and write the same App state through MCP.
import {connect, read} from './bridge.js';
import {el, link, fmtLong, fmtTime, errorBox} from './ui.js';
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
// A new page opens at its top with focus on its heading; back and forward keep the
// browser's own scroll position.
export function go(href, {replace = false} = {}) {
  if (replace) history.replaceState({}, '', href); else history.pushState({}, '', href);
  render({top: !replace});
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[data-link]');
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  e.preventDefault();
  go(a.getAttribute('href'));
});
window.addEventListener('popstate', () => render());
history.scrollRestoration = 'auto';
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
// After a re-render of the same page (a filter, a save, the window regaining focus),
// focus returns to the control that had it, found by its name or id.
function focusKey() {
  const a = document.activeElement;
  if (!a || a === document.body || !document.getElementById('app').contains(a)) return null;
  return {tag: a.tagName, id: a.id, name: a.getAttribute('name'), label: a.getAttribute('aria-label'), text: a.tagName === 'BUTTON' || a.tagName === 'A' ? a.textContent.trim() : null};
}
function findFocus(root, k) {
  return [...root.querySelectorAll(k.tag)].find(e => (k.id && e.id === k.id) || (k.name && e.getAttribute('name') === k.name) ||
    (!k.id && !k.name && ((k.label && e.getAttribute('aria-label') === k.label) || (k.text && e.textContent.trim() === k.text)))) || null;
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
export async function render({top = false} = {}) {
  const mine = ++ticket, root = document.getElementById('app'), keep = top ? null : focusKey(), kept = top ? [] : keepForms(root);
  const path = location.pathname, route = match(path);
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
    restoreForms(root, kept);
    if (out.focus) out.focus();
    else if (top) {
      window.scrollTo(0, 0);
      const h = root.querySelector('main h1');
      if (h) { h.setAttribute('tabindex', '-1'); h.focus({preventScroll: true}); }
    } else if (keep) findFocus(root, keep)?.focus({preventScroll: true});
  } catch (e) {
    if (mine !== ticket) return;
    const body = el('div', {class: 'page-error'}, el('h1', {}, e.notFound ? 'Page not found' : 'Something went wrong'), errorBox(e.message), el('p', {}, link('/account', 'Go to your account')));
    root.replaceChildren(wildFrame(body, path));
  } finally { if (mine === ticket) root.setAttribute('aria-busy', 'false'); }
}
// Refresh when the window regains focus so scenario events show up.
window.addEventListener('focus', () => { if (!document.querySelector('dialog[open]') && !document.querySelector('form[data-dirty]')) render(); });
render();
