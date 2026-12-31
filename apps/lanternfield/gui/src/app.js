// Lanternfield pages on the shared PALE Web Host (controller). Every value shown comes from a Lanternfield MCP read
// through the Host's fixed Agent connection and every change is a Lanternfield MCP write: there is no browser-side
// business store and no embedded copy of the dataset. Routes live in the URL hash, so reload, back/forward and
// direct visits open the same page: #/ home, #/s/CITY results, #/rooms/ID listing, #/book/ID checkout,
// #/trips, #/trips/ID, #/trips/ID/confirmed, #/trips/ID/change, #/trips/ID/cancel, #/trips/ID/review, #/inbox,
// #/inbox/THREAD, #/inbox/new, #/wishlists, #/wishlists/ID, #/experiences, #/experiences/ID, #/services,
// #/services/ID, #/account, #/host, #/credits.
import { T, el, state, status, ok, showError, request, call, route, bind, day } from './ui.js';
import * as S from './stays.js';
import * as R from './trips.js';
import * as G from './guest.js';

const app = document.querySelector('#app');
const main = el('main', { id: 'main' });
const tabs = el('ul', { class: 'tabs' }), menu = el('ul', { class: 'menu' });
const TABS = [['#/', 'Stays', p => ['', 's', 'rooms', 'book'].includes(p)], ['#/experiences', 'Experiences', p => p === 'experiences'], ['#/services', 'Services', p => p === 'services']];
const ROUTES = {
  '': S.home, s: S.results, rooms: S.listing, book: S.checkout,
  trips: r => r.parts[2] === 'confirmed' ? R.confirmed(r) : r.parts[2] === 'change' ? R.change(r) : r.parts[2] === 'cancel' ? R.cancel(r) : r.parts[2] === 'review' ? R.review(r) : r.parts[1] ? R.detail(r) : R.trips(r),
  inbox: G.inbox, wishlists: G.wishlists, experiences: r => r.parts[1] ? G.experience(r) : G.experiences(r), services: r => r.parts[1] ? G.service(r) : G.services(r),
  account: G.account, host: G.host, credits: G.credits
};

// Scroll position per page, so Back returns to the same place in a list.
const scrolls = new Map();
history.scrollRestoration = 'manual';
let shown = null, ticket = 0;
async function render({ keepScroll = false } = {}) {
  const t = ++ticket, r = route();
  app.setAttribute('aria-busy', 'true');
  try {
    const [a, m] = await Promise.all([call(T('account.get')), call(T('messages.list'))]);
    const acct = a.account;
    state.now = acct.as_of;
    const p = r.parts[0] || '';
    tabs.replaceChildren(...TABS.map(([href, label, on]) => el('li', {}, el('a', { href, 'aria-current': on(p) ? 'page' : false }, label))));
    menu.replaceChildren(
      el('li', {}, el('a', { href: '#/host', 'aria-current': p === 'host' ? 'page' : false }, 'Switch to hosting')),
      el('li', {}, el('a', { href: '#/wishlists', 'aria-current': p === 'wishlists' ? 'page' : false }, 'Wishlists')),
      el('li', {}, el('a', { href: '#/trips', 'aria-current': p === 'trips' ? 'page' : false }, 'Trips')),
      el('li', {}, el('a', { href: '#/inbox', 'aria-current': p === 'inbox' ? 'page' : false }, 'Messages', m.unread ? el('span', { class: 'badge-dot', 'aria-label': `${m.unread} unread` }, String(m.unread)) : null)),
      el('li', {}, el('a', { href: '#/account', class: 'avatar-link', 'aria-current': p === 'account' ? 'page' : false, 'aria-label': 'Account' }, el('span', { class: 'avatar', 'aria-hidden': 'true' }, acct.guest.first_name[0]), el('span', { class: 'avatar-name' }, acct.guest.first_name))));
    const handler = ROUTES[p];
    const view = handler ? await handler(r) : el('div', { class: 'wrap page' }, el('h1', { class: 'page-title' }, 'Page not found'), el('p', {}, el('a', { href: '#/' }, 'Go to the home page')));
    if (t !== ticket) return;
    const flash = state.flash && state.flash.hash === location.hash ? state.flash : null;
    if (flash) view.prepend(el('p', { class: 'flash wrap', role: 'status', 'data-flash': 'true' }, flash.text));
    const y = window.scrollY;
    main.replaceChildren(view);
    state.stale = false;
    document.title = (view.querySelector('.page-title')?.textContent || 'Stays') + ' | Lanternfield';
    if (flash) ok(flash.text);
    else if (status.dataset.error !== 'true') ok(`Today is ${day(state.now)}.`);
    window.scrollTo(0, keepScroll ? y : scrolls.get(location.hash) || 0);
    shown = location.hash;
  } catch (e) {
    if (t === ticket) { main.replaceChildren(el('div', { class: 'wrap page' }, el('p', { class: 'note' }, e.message, ' ', el('a', { href: '#/' }, 'Go to the home page')))); showError(e.message); }
  } finally { if (t === ticket) app.setAttribute('aria-busy', 'false'); }
}
bind({ render, main, app });

app.replaceChildren(
  el('header', { class: 'top' }, el('div', { class: 'wrap topbar' },
    el('a', { class: 'logo', href: '#/', 'aria-label': 'Lanternfield home' }, el('img', { src: '/logo.svg', alt: '', width: '32', height: '32' }), el('span', {}, 'lanternfield')),
    el('nav', { 'aria-label': 'Browse' }, tabs),
    el('nav', { 'aria-label': 'Account' }, menu))),
  status,
  main,
  el('footer', { class: 'foot' }, el('div', { class: 'wrap' },
    el('p', {}, 'Lanternfield Stays is a simulated stays marketplace. Nothing is booked or charged, and no card is used.'),
    el('p', {}, 'Maps: USGS The National Map (public domain). ', el('a', { href: '#/credits' }, 'Photo and map credits')))));
window.addEventListener('scroll', () => { if (shown !== null && app.getAttribute('aria-busy') !== 'true') scrolls.set(shown, window.scrollY); }, { passive: true });
window.addEventListener('hashchange', () => {
  delete status.dataset.error;
  if (state.flash && state.flash.hash !== location.hash) state.flash = null;
  render();
});
(async () => {
  try {
    const token = new URLSearchParams(location.hash.slice(1)).get('access');
    if (token) { history.replaceState(null, '', location.pathname); ({ csrf: state.csrf } = await request('/session', 'POST', { token })); }
    else ({ csrf: state.csrf } = await request('/session'));
    await render();
  } catch (e) { showError(e.message); app.setAttribute('aria-busy', 'false'); }
})();
