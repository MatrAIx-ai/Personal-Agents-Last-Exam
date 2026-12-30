// Hyott pages on the shared PALE Web Host (controller). Every value shown comes from a Hyott MCP read through the
// Host's fixed Agent connection and every change is a Hyott MCP write: there is no browser-side business store
// and no embedded copy of the dataset. Routes (hash): #/ search, #/results, #/property/ID, #/checkout,
// #/confirmation/ID, #/manage, #/manage/modify/ID, #/manage/cancel/ID, #/account, #/program, #/credits.
import { T, el, state, status, ok, showError, request, call, write, route, day } from './ui.js';
import * as P from './pages.js';

const app = document.querySelector('#app');
const main = el('main', { id: 'main' });
const navList = el('ul', { class: 'nav' }), memberChip = el('a', { class: 'member-chip', href: '#/account' });
const NAV = [['#/', 'Stays', r => !r.parts[0] || ['results', 'property', 'checkout'].includes(r.parts[0])], ['#/manage', 'Manage reservations', r => ['manage', 'confirmation'].includes(r.parts[0])],
  ['#/program', 'Hyott Rewards', r => r.parts[0] === 'program'], ['#/account', 'My Account', r => r.parts[0] === 'account']];
const ROUTES = { '': P.home, results: P.results, property: P.property, checkout: P.checkout, confirmation: P.confirmation, account: P.account, program: P.program, credits: P.credits,
  manage: r => r.parts[1] === 'modify' ? P.modify(r, ctx) : r.parts[1] === 'cancel' ? P.cancel(r, ctx) : P.manage(r) };
const ctx = { write: (name, args, opts) => write(name, args, { ...opts, render, main, app }) };

// Scroll position per page, so Back returns to the same place in a list.
const scrolls = new Map();
let shown = null; // the hash whose page is on screen
let ticket = 0;
async function render({ keepScroll = false } = {}) {
  const t = ++ticket, r = route();
  app.setAttribute('aria-busy', 'true');
  try {
    const acct = (await call(T('account.get'))).account;
    state.now = acct.as_of;
    memberChip.replaceChildren(acct.member.display_name.split(' ')[0], el('span', { class: 'gold' }, ' ' + acct.member.points_balance.toLocaleString('en-US') + ' pts'));
    navList.replaceChildren(...NAV.map(([href, label, on]) => el('li', {}, el('a', { href, 'aria-current': on(r) ? 'page' : false }, label))));
    const handler = ROUTES[r.parts[0] || ''];
    const view = handler ? await handler(r, ctx) : el('p', { class: 'note wrap' }, 'Page not found. ', el('a', { href: '#/' }, 'Go to the home page'));
    if (t !== ticket) return;
    const y = window.scrollY;
    const flash = state.flash && state.flash.hash === location.hash ? state.flash : null;
    if (flash) view.prepend(el('p', { class: 'flash wrap', role: 'status', 'data-flash': 'true' }, flash.text));
    main.replaceChildren(view);
    document.title = ((view.querySelector('.page-title'))?.textContent || 'Hyott') + ' | Hyott';
    if (flash) ok(flash.text);
    else if (status.dataset.error !== 'true') ok(`Today is ${day(state.now)}. Signed in as ${acct.member.display_name}.`);
    window.scrollTo(0, keepScroll ? y : scrolls.get(location.hash) || 0);
    shown = location.hash;
  } catch (e) { if (t === ticket) { main.replaceChildren(el('p', { class: 'note wrap' }, e.message, ' ', el('a', { href: '#/' }, 'Go to the home page'))); showError(e); } }
  finally { if (t === ticket) app.setAttribute('aria-busy', 'false'); }
}

app.replaceChildren(
  el('header', { class: 'top' }, el('div', { class: 'wrap bar' },
    el('a', { class: 'logo', href: '#/', 'aria-label': 'Hyott home, search stays' }, el('img', { src: '/logo.svg', alt: '', width: '28', height: '28' }), el('span', { class: 'display' }, 'HYOTT')),
    el('nav', { 'aria-label': 'Main' }, navList), memberChip)),
  el('div', { class: 'wrap' }, status),
  main,
  el('footer', { class: 'foot' }, el('div', { class: 'wrap' },
    el('p', {}, 'Hyott is a simulated hotel booking site that mimics hyatt.com under a fictional name. Rates, points prices and availability are real figures recorded in December 2026 with brand names mapped; Hyott Rewards accounts and past stays are generated. Nothing is booked or charged.'),
    el('p', {}, 'Hotel photos: Wikimedia Commons contributors, each under its own open licence; a photo marked "City view" shows the city, not the hotel. Maps: USGS The National Map (public domain). ', el('a', { href: '#/credits' }, 'Photo and map credits')))));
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
  } catch (e) { showError(e); app.setAttribute('aria-busy', 'false'); }
})();
