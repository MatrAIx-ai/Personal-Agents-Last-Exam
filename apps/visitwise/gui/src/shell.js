// The page frame. Two headers, as the reference site has them:
//  - "site" pages (home, specialties, a specialty's page): a dark notice strip with the simulated clock, then the
//    site bar with the logo, Browse, Appointments, the account menu and the Find a visit button;
//  - "app" pages (results, a provider, booking, appointments): one compact bar with the logo mark, the search bar
//    (filled with the current search) and the same links.
// The account holder's name and the App's clock come from the App (visitwise.household.get) through setAccount.
import {h, icon, link, later} from './dom.js';
import {BRAND} from './meta.js';
import {dateShort, time, zoneShort, localDate} from './format.js';

let parts;
const menus = new Set();

function closeMenus(except) {
  for (const m of menus) if (m !== except) m.close();
}
document.addEventListener('click', ev => { for (const m of menus) if (!m.root.contains(ev.target)) m.close(); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeMenus(); });

// A button with a dropdown of links. Items: [label, href] or {later: label}.
export function menu(label, items, {cls = '', align = 'left', labelNode} = {}) {
  const list = h('div', {class: 'menu-list menu-' + align, role: 'menu', hidden: true});
  const btn = h('button', {type: 'button', class: 'menu-btn ' + cls, 'aria-haspopup': 'true', 'aria-expanded': 'false'},
    labelNode || h('span', {class: 'menu-label'}, label), icon('chevron-down', 'icon chev'));
  const root = h('div', {class: 'menu'}, btn, list);
  const m = {root, close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); },
    open() { closeMenus(m); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); },
    set(xs) {
      list.replaceChildren(...xs.map(x => x.heading ? h('div', {class: 'menu-heading'}, x.heading)
        : x.later ? later('span', {class: 'menu-item', role: 'menuitem'}, x.later)
        : link(x[1], {class: 'menu-item', role: 'menuitem', onclick: () => m.close()}, x[0])));
    }};
  btn.addEventListener('click', ev => { ev.stopPropagation(); if (list.hidden) m.open(); else m.close(); });
  m.set(items);
  menus.add(m);
  return m;
}

const logo = (cls, withName = true) => link('/', {class: 'brand ' + cls, 'aria-label': BRAND + ' home'},
  icon('logo', 'brand-mark'), withName ? h('span', {class: 'brand-name'}, BRAND) : null);

function navLinks(account) {
  return [
    link('/appointments', {class: 'nav-link', dataset: {nav: 'appointments'}}, 'Appointments'),
    later('span', {class: 'nav-link'}, 'Help'),
    later('span', {class: 'nav-link'}, 'For practices'),
    h('span', {class: 'nav-sep', 'aria-hidden': 'true'}),
    account.root
  ];
}

export function buildShell() {
  const browse = menu('Browse', [['All specialties', '/specialties']], {cls: 'nav-link'});
  const accountName = h('span', {class: 'menu-label'}, 'Account');
  const accountItems = () => [['Appointments', '/appointments'], ['Saved providers', '/appointments?tab=saved'],
    {later: 'Household and insurance'}, {later: 'Sign out'}];
  const accountA = menu('', accountItems(), {cls: 'nav-link account-btn', align: 'right',
    labelNode: h('span', {class: 'account-label'}, h('span', {class: 'account-dot', 'aria-hidden': 'true'}), accountName)});
  const accountNameB = h('span', {class: 'menu-label'}, 'Account');
  const accountB = menu('', accountItems(), {cls: 'nav-link account-btn', align: 'right',
    labelNode: h('span', {class: 'account-label'}, h('span', {class: 'account-dot', 'aria-hidden': 'true'}), accountNameB)});
  const findA = link('/search', {class: 'btn btn-primary nav-cta'}, 'Find a visit');

  const clock = h('span', {class: 'notice-clock'});
  const strip = h('div', {class: 'notice-strip', role: 'note'},
    h('span', {class: 'notice-text'}, 'A simulated booking site: clinicians’ names, addresses, reviews and open times are invented.'),
    clock);
  const siteBar = h('nav', {class: 'site-bar', 'aria-label': BRAND},
    h('div', {class: 'site-bar-inner'}, logo('brand-site'),
      h('div', {class: 'site-nav'}, browse.root, ...navLinks(accountA), findA)));
  const siteHeader = h('header', {class: 'site-header'}, strip, siteBar);

  const searchSlot = h('div', {class: 'app-search'});
  const appClock = h('span', {class: 'app-clock', title: 'The App’s simulated clock'});
  const appHeader = h('header', {class: 'app-header', hidden: true}, logo('brand-app', false), searchSlot,
    h('div', {class: 'app-nav'}, appClock, link('/specialties', {class: 'nav-link', dataset: {nav: 'specialties'}}, 'Specialties'),
      ...navLinks(accountB)));

  // The first render replaces the placeholder; later renders keep the old page, dimmed, under the moving load bar.
  const page = h('main', {id: 'page', class: 'page', 'aria-busy': 'true', tabindex: '-1'},
    h('div', {class: 'page-loading', role: 'status'}, h('span', {class: 'spinner', 'aria-hidden': 'true'}), h('span', {}, 'Loading Visitwise…')));
  const loadBar = h('div', {class: 'load-bar', 'aria-hidden': 'true'});
  const footer = h('footer', {class: 'site-footer'},
    h('div', {class: 'footer-inner'},
      h('div', {class: 'footer-brand'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, BRAND)),
      h('p', {class: 'footer-text'}, 'Clinician specialties, credentials and practice sizes come from the CMS Doctors and Clinicians file; names, addresses, plans, open times and reviews are synthetic. CMS does not endorse Visitwise. Maps from U.S. Census Bureau TIGER/Line® data.'),
      h('p', {class: 'footer-text'}, 'Visitwise is a test environment. It gives no medical advice and books no real care.')));
  const root = document.getElementById('app');
  root.replaceChildren(loadBar, h('div', {class: 'shell'}, siteHeader, appHeader, page, footer));
  root.setAttribute('aria-busy', 'false');
  parts = {page, siteHeader, appHeader, footer, searchSlot, clock, appClock, browse, accountName, accountNameB, root};
  return parts;
}

// "site" or "app" frame for the current page; the app frame takes the page's compact search bar.
export function setFrame(kind, searchNode) {
  parts.siteHeader.hidden = kind !== 'site';
  parts.appHeader.hidden = kind !== 'app';
  document.body.dataset.frame = kind;
  parts.searchSlot.replaceChildren(...(kind === 'app' && searchNode ? [searchNode] : []));
}

// A page shown as a sheet over a dimmed picture of a page (the provider profile): the live header and footer are not
// shown (style.css, html.has-sheet) and are inert, so the sheet is the only thing to use.
export function setSheet(on) {
  for (const el of [parts.appHeader, parts.siteHeader, parts.footer]) el.inert = !!on;
  document.documentElement.classList.toggle('has-sheet', !!on);
}

export function setActive(nav) {
  for (const a of document.querySelectorAll('[data-nav]')) {
    const on = a.dataset.nav === nav;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
}

// The App's clock and the account holder, from visitwise.household.get (virtual_now, patients).
export function setAccount(household) {
  if (!household || !parts) return;
  const now = household.virtual_now || household.now;
  if (now) {
    const text = 'Simulated time: ' + dateShort(localDate(now)) + ', ' + time(now) + ' ' + zoneShort(now);
    parts.clock.textContent = text;
    parts.appClock.textContent = dateShort(localDate(now)) + ' · ' + time(now);
  }
  const holder = (household.patients || []).find(p => p.person_id === household.account_holder_person_id || p.relationship === 'self')
    || (household.patients || [])[0];
  if (holder) for (const el of [parts.accountName, parts.accountNameB]) el.textContent = holder.first_name || 'Account';
}

// Browse menu: the popular specialties, from visitwise.specialties.list.
export function setSpecialties(list) {
  if (!parts || !Array.isArray(list) || !list.length) return;
  const top = list.slice().sort((a, b) => (b.provider_count || 0) - (a.provider_count || 0)).slice(0, 8)
    .sort((a, b) => String(a.plural || a.label).localeCompare(String(b.plural || b.label)));
  parts.browse.set([{heading: 'Popular specialties'}, ...top.map(s => [s.plural || s.label, '/specialties/' + encodeURIComponent(s.id)]),
    ['All specialties, A to Z', '/specialties']]);
}
