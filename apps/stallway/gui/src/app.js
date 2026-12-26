import {el, session, request, read, link, icon, go, alertBox, act, path, refresh} from '/ui/kit.js';
import * as shop from '/ui/shop.js';
import * as bag from '/ui/bag.js';
import * as orders from '/ui/orders.js';
import * as me from '/ui/me.js';
// Stallway's page. The address says where you are (#/product/<id>, #/orders?status=...), so reload, back, forward and a pasted link
// show the same thing. The shared Host serves this file and forwards the permitted Agent tools; it holds no shop logic.
const ROUTES = {'': shop.home, search: shop.search, stores: shop.stores, store: shop.store, product: shop.product, bag: bag.bag, checkout: bag.checkout, orders: orders.orders, order: orders.order, parcels: orders.parcels, parcel: orders.parcel, return: orders.startReturn, report: orders.report, returns: orders.returns, saved: me.saved, notices: me.notices, you: me.you, credit: me.credit, credits: me.credits};
const TITLES = {'': 'Home', search: 'Search', stores: 'Stores', store: 'Store', product: 'Product', bag: 'Bag', checkout: 'Checkout', orders: 'Orders', order: 'Order', parcels: 'Parcels', parcel: 'Parcel', return: 'Return', report: 'Report a problem', returns: 'Returns', saved: 'Saved', notices: 'Notices', you: 'You', credit: 'Credit', credits: 'Picture credits'};
const main = el('main', {id: 'main', tabindex: '-1'}), clock = el('span', {id: 'clock'}), badge = [el('span', {class: 'count'}), el('span', {class: 'count'})];
const box = el('input', {type: 'search', name: 'q', placeholder: 'Search every store', 'aria-label': 'Search every store', autocomplete: 'off'});
const form = el('form', {class: 'searchbox', role: 'search', onsubmit: e => { e.preventDefault(); box.blur(); go(path('search', {q: box.value.trim()})); }}, icon('search'), box);
const NAV = [['', 'Home', 'home'], ['search', 'Search', 'search'], ['orders', 'Orders', 'box'], ['saved', 'Saved', 'heart'], ['you', 'You', 'user']], tab = {search: 'search', store: 'search', stores: 'search', product: 'search', orders: 'orders', order: 'orders', parcels: 'orders', parcel: 'orders', return: 'orders', report: 'orders', returns: 'orders', saved: 'saved', you: 'you', credit: 'you', credits: 'you', notices: 'you'};
const mark = () => { const m = el('span', {class: 'mark', 'aria-hidden': 'true'}); m.append(el('img', {src: '/favicon.svg', alt: ''})); return m; };
const navLinks = NAV.map(([id, label, i]) => link(id, {'data-tab': id}, icon(i), el('span', {}, label)));
const top = el('header', {class: 'top'}, el('div', {class: 'left'}, link('', {class: 'brand', 'aria-label': 'Stallway home'}, mark(), 'Stallway'), el('nav', {class: 'places', 'aria-label': 'Shop'}, link('stores', {}, 'Stores'), link('search?sale=1', {}, 'Deals'))), form, el('nav', {class: 'side-nav', 'aria-label': 'Account'}, link('orders', {'data-tab': 'orders', class: 'round wide-only', 'aria-label': 'Orders', title: 'Orders'}, icon('box')), link('saved', {'data-tab': 'saved', class: 'round wide-only', 'aria-label': 'Saved', title: 'Saved'}, icon('heart')), link('notices', {class: 'round', 'aria-label': 'Notices', title: 'Notices'}, icon('bell')), link('bag', {class: 'round bag', 'aria-label': 'Bag'}, icon('bag'), badge[0]), link('you', {'data-tab': 'you', class: 'button primary wide-only'}, 'You')));
const foot = el('footer', {class: 'foot'}, el('p', {}, 'Stallway is an invented shopping app. No store here is real and nothing is charged.'), el('p', {}, clock, ' · ', link('credits', {}, 'Picture and product credits')));
document.querySelector('#app').replaceChildren(top, main, foot, el('nav', {class: 'tabs', 'aria-label': 'Main'}, navLinks));

let ticket = 0;
async function show() {
  const here = location.hash, raw = decodeURI(location.hash.replace(/^#\/?/, '')), [where, search = ''] = [raw.split('?')[0], raw.includes('?') ? location.hash.slice(location.hash.indexOf('?') + 1) : ''], [name, ...rest] = where.split('/'), id = rest.join('/'), query = Object.fromEntries(new URLSearchParams(search)), mine = ++ticket, key = name + '/' + id;
  document.querySelectorAll('dialog').forEach(d => d.remove()); main.setAttribute('aria-busy', 'true');
  for (const a of document.querySelectorAll('[data-tab]')) { if (a.dataset.tab === (tab[name] ?? (name === '' ? '' : null))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
  box.value = name === 'search' ? query.q || '' : '';
  let nodes;
  try {
    // The bag is read first, so that the version a form sends is never newer than what the page shows.
    const [b, account] = await Promise.all([read('bag.get'), read('account.get')]), seen = b.version; session.now = account.now; nodes = await (ROUTES[name] || (() => { throw Object.assign(Error('There is no such page.'), {code: 'not_found'}); }))(id, query, b); if (mine !== ticket) return; session.seen = seen;
    for (const n of badge) { n.textContent = b.item_count || ''; n.hidden = !b.item_count; }
    const {now} = account; clock.textContent = 'Now ' + new Intl.DateTimeFormat('en-US', {timeZone: 'America/Chicago', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit'}).format(new Date(now)) + ' in Chicago';
  } catch (error) { if (mine !== ticket) return; nodes = [el('div', {class: 'narrow'}, el('h1', {}, error.code === 'not_found' ? 'Not here' : 'That did not work'), alertBox(error.message), el('div', {class: 'actions'}, act('Try again', async () => refresh()), link('', {class: 'button'}, 'Go home')))]; }
  main.replaceChildren(...[nodes].flat().filter(Boolean)); main.setAttribute('aria-busy', 'false'); main.dataset.route = name || 'home'; main.dataset.shown = here;
  const h = main.querySelector('h1')?.textContent; document.title = (h || TITLES[name] || 'Stallway') + ' · Stallway';
  if (show.last !== key + search) { scrollTo(0, 0); show.last = key + search; }
}
try {
  const token = /access=([^&]+)/.exec(location.hash)?.[1];
  if (token) { history.replaceState(null, '', '/#/'); }
  session.csrf = (token ? await request('/session', 'POST', {token}) : await request('/session')).csrf; session.tools = new Set((await request('/api/tools')).tools.map(t => t.name));
  addEventListener('hashchange', show); await show();
} catch (error) { main.replaceChildren(el('div', {class: 'narrow'}, el('h1', {}, 'Open the access link'), alertBox('This page needs the access link the Host printed when it started. ' + error.message))); }
