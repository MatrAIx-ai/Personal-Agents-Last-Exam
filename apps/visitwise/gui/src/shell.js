// The page frame. Two headers, as the reference site has them:
//  - "site" pages (home, the directories, account and information pages): a dark strip with today's date and the
//    privacy line, then the site bar with the logo, Browse, How it works, Help, List your practice, and Log in with
//    Sign up, or the account menu once logged in;
//  - "app" pages (results, a clinician, booking): one bar with the logo mark, the search bar (filled with the current
//    search) and the same links at the right.
// Who is logged in, the unread count and the App's clock come from visitwise.household.get through setAccount.
// Below 1,000 px the links fold into a full-window menu in the reference's order, and every page ends with the footer.
import {h, icon, link, notHere, denied} from './dom.js';
import {allowed} from './bridge.js';
import {BRAND} from './meta.js';
import {signedIn, logOut} from './session.js';
import {DIRECTORIES, ACCOUNT_LINKS, MAIN_LINKS, ABOUT_LINKS, DISCOVER_LINKS, DOCTOR_LINKS, NOT_HERE, SOCIAL, entry, storeBadges} from './links.js';
import {dateShort, time, zoneShort, localDate} from './format.js';

let parts;
const menus = new Set();

function closeMenus(except) {
  for (const m of menus) if (m !== except) m.close();
}
document.addEventListener('click', ev => { for (const m of menus) if (!m.root.contains(ev.target)) m.close(); });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeMenus(); });

// A button with a dropdown. Items: [label, href], {heading}, {rule: true}, or a node (a button of its own).
export function menu(label, items, {cls = '', align = 'left', labelNode, panel} = {}) {
  const list = h('div', {class: 'menu-list menu-' + align + (panel ? ' ' + panel : ''), role: panel ? null : 'menu', hidden: true});
  const btn = h('button', {type: 'button', class: 'menu-btn ' + cls, 'aria-haspopup': 'true', 'aria-expanded': 'false'},
    labelNode || h('span', {class: 'menu-label'}, label), icon('chevron-down', 'icon chev'));
  const root = h('div', {class: 'menu'}, btn, list);
  const m = {root, btn, list, close() { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); },
    open() { closeMenus(m); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); },
    set(xs) {
      list.replaceChildren(...xs.filter(Boolean).map(x => x instanceof Node ? x : x.heading ? h('div', {class: 'menu-heading'}, x.heading) : x.rule ? h('div', {class: 'menu-rule'})
        : link(x[1], {class: 'menu-item', role: panel ? null : 'menuitem'}, x[0], x[2] ? h('span', {class: 'menu-count'}, String(x[2])) : null)));
    }};
  btn.addEventListener('click', ev => { ev.stopPropagation(); if (list.hidden) m.open(); else m.close(); });
  list.addEventListener('click', ev => { if (ev.target.closest('a, button.menu-item')) m.close(); });
  m.set(items);
  menus.add(m);
  return m;
}

const logo = (cls, withName = true) => link('/', {class: 'brand ' + cls, 'aria-label': BRAND + ' home'},
  icon('logo', 'brand-mark'), withName ? h('span', {class: 'brand-name'}, BRAND) : null);

// The right end of a header: Log in and Sign up, or messages and the account menu.
function accountEnd() {
  const box = h('div', {class: 'account-end site-nav'});
  const logIn = menu('Log in', [['Patients', '/login'], notHere('button', {class: 'menu-item', role: 'menuitem'}, NOT_HERE.doctorLogin, 'Doctors and practices')], {cls: 'nav-link', align: 'right'});
  const name = h('span', {class: 'menu-label'}, 'Account');
  const mine = menu('', [], {cls: 'nav-link account-btn', align: 'right', labelNode: h('span', {class: 'account-label'}, h('span', {class: 'account-dot', 'aria-hidden': 'true'}), name)});
  const count = h('span', {class: 'nav-count', hidden: true});
  const bell = link('/messages', {class: 'nav-bell', 'aria-label': 'Messages', title: 'Messages'}, icon('bell'), count);
  const set = household => {
    if (!signedIn(household)) { box.replaceChildren(logIn.root, link('/signup', {class: 'btn btn-primary nav-cta'}, 'Sign up')); return; }
    const holder = (household && (household.patients || []).find(p => p.person_id === household.account_holder_person_id || p.relationship === 'self')) || null;
    const unread = (household && household.unread_notices) || 0;
    name.textContent = (holder && holder.first_name) || 'Account';
    count.hidden = !unread;
    count.textContent = unread > 99 ? '99+' : String(unread);
    bell.setAttribute('aria-label', unread ? 'Messages, ' + unread + ' unread' : 'Messages');
    const out = h('button', {type: 'button', class: 'menu-item', role: 'menuitem', onclick: () => logOut()}, 'Sign out');
    if (!allowed('session.sign_out')) denied(out);
    const entries = xs => xs.map(([label, href]) => [label, href, label === 'Messages' ? unread : 0]);
    mine.set([...entries(MAIN_LINKS), {rule: true}, ...entries(ACCOUNT_LINKS.slice(MAIN_LINKS.length)), {rule: true}, out]);
    box.replaceChildren(bell, mine.root);
  };
  return {box, set};
}

function footerColumns() {
  const col = (head, items, extra) => h('div', {class: 'footer-col'}, h('h2', {class: 'footer-head'}, head),
    items ? h('ul', {class: 'footer-links'}, items.map(x => h('li', {}, entry(x, 'footer-link')))) : null, extra || null);
  return [
    col(BRAND, ABOUT_LINKS),
    col('Discover', DISCOVER_LINKS),
    col(link('/insurance', {}, 'Insurance carriers'), null),
    col(link('/specialties', {}, 'Top specialties'), null),
    col('For doctors and health services', DOCTOR_LINKS, h('div', {class: 'footer-app'}, h('h2', {class: 'footer-head'}, link('/about/app', {}, 'Get the ' + BRAND + ' app')), storeBadges()))
  ];
}

// The phone menu: the reference's sections, in its order, in a full-window dialog.
function phoneMenu() {
  const dlg = h('dialog', {class: 'phone-menu', 'aria-label': 'Menu'});
  const state = {household: null, clock: '', specialties: []};
  const close = () => { if (dlg.open) dlg.close(); };
  const x = () => h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Close menu', onclick: close}, icon('close'));
  const group = (title, items) => h('section', {class: 'pm-group'}, h('h3', {}, title), items);
  const item = (label, href) => link(href, {class: 'pm-item'}, label);
  function specialties() {
    dlg.replaceChildren(h('div', {class: 'pm-top'}, h('button', {type: 'button', class: 'icon-btn pm-back', 'aria-label': 'Back to the menu', onclick: () => { main(); dlg.scrollTop = 0; }}, icon('chevron-left')),
      h('b', {}, 'Browse specialties'), x()), h('section', {class: 'pm-group'}, state.specialties.map(s => item(s.plural || s.label, '/specialties/' + encodeURIComponent(s.id))), item('See all specialties A–Z', '/specialties')));
    dlg.scrollTop = 0;
  }
  function main() {
    const inside = signedIn(state.household);
    const holder = state.household && (state.household.patients || []).find(p => p.relationship === 'self');
    const out = h('button', {type: 'button', class: 'pm-item', onclick: () => { close(); logOut(); }}, 'Sign out');
    if (!allowed('session.sign_out')) denied(out);
    dlg.replaceChildren(h('div', {class: 'pm-top'}, link('/', {class: 'brand', 'aria-label': BRAND + ' home'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, BRAND)), x()),
      inside ? h('section', {class: 'pm-hello'}, h('h2', {}, holder ? 'Hello, ' + holder.first_name : 'Your account'), h('p', {}, state.clock), link('/appointments', {class: 'btn btn-primary'}, 'Your appointments'))
        : h('section', {class: 'pm-hello'}, h('h2', {}, 'Welcome to ' + BRAND), h('p', {}, 'Find a doctor nearby who takes your plan. ' + state.clock), link('/signup', {class: 'btn btn-primary'}, 'Sign up'), link('/login', {class: 'btn btn-outline'}, 'Log in')),
      inside ? group('Your account', [ACCOUNT_LINKS.map(([l, href]) => item(l, href)), out]) : null,
      group('For providers', entry(['Grow your practice', '/about/practices'], 'pm-item')),
      group('For patients', [h('button', {type: 'button', class: 'pm-item', onclick: specialties}, 'Browse specialties', icon('chevron-right')), DIRECTORIES.slice(1).map(([l, href]) => item(l, href))]),
      group(BRAND, ABOUT_LINKS.filter(([l]) => l !== 'Contact us').map(([l, href]) => item(l, href))),
      group('Contact', item('Write to us or call', '/about/contact')),
      group('Discover', DISCOVER_LINKS.map(e => entry(e, 'pm-item'))),
      group('For doctors and health services', DOCTOR_LINKS.map(e => entry(e, 'pm-item'))),
      group('More', [item('Insurance carriers', '/insurance'), item('Top specialties', '/specialties')]));
    for (const el of [...dlg.childNodes]) if (el.nodeType === 3) el.remove();
  }
  dlg.addEventListener('click', ev => { if (ev.target.closest('a')) close(); });
  document.body.append(dlg);
  return {state, close, open() { main(); dlg.showModal(); dlg.scrollTop = 0; }};
}

export function buildShell() {
  const pm = phoneMenu();
  const burger = () => h('button', {type: 'button', class: 'nav-burger', 'aria-label': 'Open the menu', 'aria-haspopup': 'dialog', onclick: () => pm.open()}, icon('menu'));

  // Browse: the nine directories first, in the reference's order, then the most used specialties in two columns.
  const colA = h('div', {class: 'browse-col'}), colB = h('div', {class: 'browse-col'});
  const browse = menu('Browse', [], {cls: 'nav-link', panel: 'browse-panel'});
  browse.list.replaceChildren(h('div', {class: 'browse-dirs'}, DIRECTORIES.map(([label, href]) => link(href, {class: 'menu-item'}, label))), colA, colB);
  colA.append(link('/specialties', {class: 'menu-item browse-all'}, 'See all specialties A–Z'));

  const endA = accountEnd(), endB = accountEnd();
  const clock = h('span', {class: 'notice-clock'});
  let shut = false;
  try { shut = sessionStorage.getItem('visitwise.strip') === 'closed'; } catch { shut = false; }
  const barClock = h('span', {class: 'app-clock bar-clock', hidden: !shut});
  const strip = h('div', {class: 'notice-strip', role: 'note', hidden: shut}, clock,
    h('span', {class: 'notice-text'}, 'How this site treats your data: ', link('/privacy-choices', {}, 'Privacy choices')),
    h('button', {type: 'button', class: 'icon-btn notice-close', 'aria-label': 'Close this notice', onclick: () => {
      strip.hidden = true; barClock.hidden = false;
      try { sessionStorage.setItem('visitwise.strip', 'closed'); } catch { /* storage off: closed for this page only */ }
    }}, icon('close-white')));
  const siteBar = h('nav', {class: 'site-bar', 'aria-label': BRAND},
    h('div', {class: 'site-bar-inner'}, logo('brand-site'), barClock,
      h('div', {class: 'site-nav'}, browse.root, link('/how-it-works', {class: 'nav-link nav-how'}, 'How it works'), link('/help', {class: 'nav-link'}, 'Help'),
        link('/about/practices', {class: 'nav-link'}, 'List your practice on ' + BRAND), h('span', {class: 'nav-sep', 'aria-hidden': 'true'}), endA.box), burger()));
  const siteHeader = h('header', {class: 'site-header'}, strip, siteBar);

  const searchSlot = h('div', {class: 'app-search'});
  const appClock = h('span', {class: 'app-clock'});
  const appHeader = h('header', {class: 'app-header', hidden: true}, logo('brand-app', false), searchSlot, appClock,
    h('div', {class: 'app-nav'}, link('/how-it-works', {class: 'nav-link nav-how'}, 'How it works'), link('/help', {class: 'nav-link'}, 'Help'), h('span', {class: 'nav-sep', 'aria-hidden': 'true'}), endB.box), burger());

  // The first render replaces the placeholder; later renders keep the old page, dimmed, under the moving load bar.
  const page = h('main', {id: 'page', class: 'page', 'aria-busy': 'true', tabindex: '-1'},
    h('div', {class: 'page-loading', role: 'status'}, h('span', {class: 'spinner', 'aria-hidden': 'true'}), h('span', {}, 'Loading ' + BRAND + '…')));
  const loadBar = h('div', {class: 'load-bar', 'aria-hidden': 'true'});
  const year = h('span', {}, '© ' + BRAND);
  const siteMap = menu('Site map', DIRECTORIES.map(([label, href]) => [label.replace('Browse ', 'Browse all '), href]), {cls: 'footer-link'});
  const footer = h('footer', {class: 'site-footer'},
    h('nav', {class: 'footer-cols', 'aria-label': 'Site links'}, footerColumns()),
    h('div', {class: 'footer-text'},
      h('p', {}, 'What you read on ' + BRAND + ' is general information. It is not medical advice, a diagnosis or a treatment. Ask your own clinician about your health, and in an emergency call 911.'),
      h('p', {}, 'Clinicians are listed from public sources, which can be out of date. ', link('/about', {}, 'About this site'), ' · ', link('/about/listings', {}, 'How our listings work'))),
    h('div', {class: 'footer-bar'}, h('div', {class: 'footer-bar-inner'}, year,
      link('/about/terms', {class: 'footer-link'}, 'Terms'), link('/about/privacy', {class: 'footer-link'}, 'Privacy'), link('/about/consumer-health', {class: 'footer-link'}, 'Consumer health'),
      siteMap.root, link('/privacy-choices', {class: 'footer-link privacy-pill'}, icon('privacy'), 'Your privacy choices'),
      h('span', {class: 'footer-social'}, SOCIAL.map(([label, ic]) => notHere('button', {class: 'social-btn', 'aria-label': label, title: label}, NOT_HERE.social, icon(ic)))))));
  const root = document.getElementById('app');
  root.replaceChildren(loadBar, h('div', {class: 'shell'}, siteHeader, appHeader, page, footer));
  root.setAttribute('aria-busy', 'false');
  parts = {page, siteHeader, appHeader, footer, searchSlot, clock, barClock, appClock, colA, colB, root, year, pm, ends: [endA, endB]};
  for (const e of parts.ends) e.set(null);
  return parts;
}

// "site" or "app" frame for the current page; the app frame takes the page's compact search bar. `hero` colours the
// site bar as the page's top band ("sky", "cream" or none).
export function setFrame(kind, searchNode, hero = '') {
  parts.siteHeader.hidden = kind !== 'site';
  parts.appHeader.hidden = kind !== 'app';
  document.body.dataset.frame = kind;
  document.body.dataset.hero = hero;
  parts.searchSlot.replaceChildren(...(kind === 'app' && searchNode ? [searchNode] : []));
  closeMenus();
  parts.pm.close();
}

// A page shown as a sheet over a dimmed picture of a page (the clinician profile): the live header is not shown
// (style.css, html.has-sheet) and is inert; the link footer follows the sheet, as on every page.
export function setSheet(on) {
  for (const el of [parts.appHeader, parts.siteHeader]) el.inert = !!on;
  document.documentElement.classList.toggle('has-sheet', !!on);
}

// The App's clock and who is logged in, from visitwise.household.get.
export function setAccount(household) {
  if (!household || !parts) return;
  const now = household.virtual_now || household.now;
  if (now) {
    const text = dateShort(localDate(now)) + ' · ' + time(now) + ' ' + ((household && household.metro && household.metro.tz_label) || zoneShort(now));
    parts.clock.textContent = text;
    parts.barClock.textContent = text;
    parts.appClock.textContent = text;
    parts.year.textContent = '© ' + localDate(now).slice(0, 4) + ' ' + BRAND;
    parts.pm.state.clock = 'It is ' + text + '.';
  }
  parts.pm.state.household = household;
  for (const e of parts.ends) e.set(household);
}

// Browse and the phone menu: the specialties people look for most, from visitwise.specialties.list; the reference
// lists sixteen, in this order. Those this catalogue does not have, or nobody in the city practises, are left out.
const POPULAR = ['chiropractors', 'dentists', 'dermatologists', 'ear-nose-throat-doctors', 'endocrinologists', 'eye-doctors', 'obgyns', 'ophthalmologists', 'optometrists', 'orthopedic-surgeons',
  'podiatrists', 'primary-care-doctors', 'psychiatrists', 'psychologists', 'therapist-counselors'];
export function popularSpecialties(list, n = 15) {
  const here = list.filter(s => s.provider_count !== 0), has = POPULAR.map(id => here.find(s => s.id === id)).filter(Boolean);
  const more = here.filter(s => !has.includes(s)).sort((a, b) => (b.provider_count || 0) - (a.provider_count || 0));
  return [...has, ...more].slice(0, n).sort((a, b) => String(a.plural || a.label).localeCompare(String(b.plural || b.label)));
}
export function setSpecialties(list) {
  if (!parts || !Array.isArray(list) || !list.length) return;
  const top = popularSpecialties(list), half = Math.ceil((top.length + 1) / 2);
  const item = s => link('/specialties/' + encodeURIComponent(s.id), {class: 'menu-item'}, s.plural || s.label);
  parts.colA.replaceChildren(...top.slice(0, half).map(item));
  parts.colB.replaceChildren(...top.slice(half).map(item), link('/specialties', {class: 'menu-item browse-all'}, 'See all specialties A–Z'));
  parts.pm.state.specialties = top;
}
