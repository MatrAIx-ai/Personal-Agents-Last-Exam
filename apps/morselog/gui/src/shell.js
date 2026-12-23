// The page frame: the dark navigation rail with expandable groups, and the main area with its top strip (page
// title, today, and the account's name as the App reports it).
import {h, icon, link} from './dom.js';
import {dateMedium, setZone} from './format.js';

const choice = new Map();        // group id -> expanded, for groups the person toggled in this page session
let parts;

// The rail's groups: [nav id, label, address], in the reference's order.
const NAV = {
  trends: [['charts', 'Charts', '/trends/charts'], ['report', 'Nutrition Report', '/trends/report'], ['print', 'Print Report', '/trends/print'],
    ['snapshots', 'Snapshots', '/trends/snapshots']],
  foods: [['meals', 'Custom Meals', '/foods/meals'], ['recipes', 'Custom Recipes', '/foods/recipes'], ['custom-foods', 'Custom Foods', '/foods/custom'],
    ['repeat', 'Repeat Items', '/foods/repeat'], ['suggest', 'Suggest Food', '/foods/suggest'], ['finder', 'Nutrient Finder', '/foods/finder'],
    ['search', 'Search Foods', '/foods/search']],
  more: [['targets', 'Targets + Profile', '/targets'], ['macros', 'Macro Scheduler', '/more/macros'], ['fasting', 'Fasting', '/more/fasting'],
    ['display', 'Display Settings', '/more/display'], ['devices', 'Sync a Device', '/more/devices'], ['sharing', 'Sharing', '/more/sharing'],
    ['referrals', 'Referrals', '/more/referrals'], ['account', 'Your Account', '/more/account']],
  about: [['privacy', 'Privacy', '/about/privacy'], ['terms', 'Terms of Use', '/about/terms'], ['sources', 'Data Sources', '/about/sources'],
    ['about-us', 'About Morselog', '/about/morselog']]
};
const top = (id, label, iconName, href) => link(href, {class: 'nav-item', dataset: {nav: id}}, icon(iconName, 'nav-icon'), h('span', {}, label));

function group(id, label, iconName, items) {
  const sub = h('div', {class: 'nav-sub', id: 'nav-' + id, hidden: true},
    items.map(([nav, text, href]) => link(href, {class: 'nav-subitem', dataset: {nav}}, text)));
  const chev = icon('chevron-down', 'nav-chev');
  const toggle = h('button', {type: 'button', class: 'nav-item nav-toggle', 'aria-expanded': 'false', 'aria-controls': 'nav-' + id,
    onclick: () => { const next = sub.hidden; choice.set(id, next); setGroup(id, next); }}, icon(iconName, 'nav-icon'), h('span', {}, label), chev);
  return h('div', {class: 'nav-group', dataset: {group: id}}, toggle, sub);
}
function setGroup(id, expanded) {
  const g = parts.rail.querySelector('[data-group="' + id + '"]');
  if (!g) return;
  g.querySelector('.nav-sub').hidden = !expanded;
  g.querySelector('.nav-toggle').setAttribute('aria-expanded', String(expanded));
  g.querySelector('.nav-chev').src = '/icons/' + (expanded ? 'chevron-up' : 'chevron-down') + '.svg';
  g.classList.toggle('is-open', expanded);
}
export function buildShell() {
  const rail = h('aside', {class: 'rail', id: 'rail', 'aria-label': 'Morselog navigation'},
    link('/diary', {class: 'brand', 'aria-label': 'Morselog diary'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, 'Morselog')),
    h('nav', {class: 'rail-nav'},
      top('dashboard', 'Dashboard', 'nav-dashboard', '/dashboard'),
      top('diary', 'Diary', 'nav-diary', '/diary'),
      group('trends', 'Trends', 'nav-trends', NAV.trends), group('foods', 'Foods', 'nav-foods', NAV.foods), group('more', 'More', 'nav-more', NAV.more),
      top('plans', 'Plans', 'nav-plans', '/plans'),
      top('support', 'Support', 'nav-support', '/support'),
      group('about', 'About', 'nav-about', NAV.about)));
  const todayChip = h('span', {class: 'today-chip', hidden: true});
  const accountChip = h('span', {class: 'account-chip', hidden: true}, h('span', {class: 'avatar', 'aria-hidden': 'true'}), h('span', {class: 'account-name'}));
  // Below 900 px the rail is a menu: this button opens it; the shade, Escape and going to a page close it.
  const railToggle = h('button', {type: 'button', class: 'icon-btn rail-toggle', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'rail',
    onclick: () => openRail(!document.documentElement.classList.contains('rail-open'))}, icon('menu'));
  const scrim = h('button', {type: 'button', class: 'rail-scrim', 'aria-label': 'Close menu', tabindex: '-1', onclick: () => openRail(false)});
  const bar = h('header', {class: 'topbar'}, railToggle, h('span', {class: 'topbar-title'}), h('span', {class: 'topbar-end'}, todayChip, accountChip));
  const page = h('main', {id: 'page', class: 'page', 'aria-busy': 'true', tabindex: '-1'});
  const main = h('div', {class: 'main'}, bar, page);
  const root = document.getElementById('app');
  root.replaceChildren(h('div', {class: 'shell'}, rail, scrim, main));
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && document.documentElement.classList.contains('rail-open')) { openRail(false); railToggle.focus(); }
  });
  root.setAttribute('aria-busy', 'false');
  parts = {rail, railToggle, page, todayChip, accountChip, title: bar.querySelector('.topbar-title')};
  return parts;
}

function openRail(open) {
  document.documentElement.classList.toggle('rail-open', open);
  parts.railToggle.setAttribute('aria-expanded', String(open));
  if (open) parts.rail.querySelector('a, button').focus();
}

// Highlight the current page and open the group that holds it (unless the person collapsed it).
export function setActive(nav, title) {
  openRail(false);
  for (const a of parts.rail.querySelectorAll('[data-nav]')) {
    const on = a.dataset.nav === nav;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const holder = Object.keys(NAV).find(g => NAV[g].some(([id]) => id === nav));
  for (const id of ['trends', 'foods', 'more', 'about']) {
    setGroup(id, choice.has(id) ? choice.get(id) : id === holder);
  }
  parts.title.textContent = title || '';
}

export function setToday(date) {
  parts.todayChip.hidden = false;
  parts.todayChip.textContent = 'Today: ' + dateMedium(date);
}

// The signed-in account, from morselog.diary.get (account) or morselog.targets.get (profile): its name goes in the
// top strip and its time zone is the one every instant is shown in. Returns whether the account was known.
export function setAccount(account) {
  if (!account || typeof account !== 'object') return false;
  setZone(account.timezone);
  const name = typeof account.display_name === 'string' ? account.display_name.trim() : '';
  if (name) {
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toLocaleUpperCase('en-US')).join('');
    parts.accountChip.querySelector('.avatar').textContent = initials;
    parts.accountChip.querySelector('.account-name').textContent = name;
    parts.accountChip.title = account.timezone ? 'Times are shown in ' + account.timezone.replace(/_/g, ' ') : '';
    parts.accountChip.hidden = false;
  }
  return !!(name || account.timezone);
}
