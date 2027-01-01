// The page frame: the navy rail with its groups, the store badges and social links under it, and the top strip with today,
// the news and the account menu. The rail folds to its pictures; below 900 px it is a menu behind the button in the strip.
import {h, icon, link} from './dom.js';
import {dateMedium, setZone} from './format.js';
import {openAnswer} from './dialogs/answer.js';
import {toast} from './dialog.js';
import {navigate, mayLeave} from './router.js';
import {setLoggedOut} from './session.js';
import {view, keepView} from './view-state.js';

const choice = new Map(Object.entries(view.menu || {}));        // group id -> expanded, for the groups the person opened or folded
let parts;

// The rail's groups: [nav id, label, address], in the reference's order.
const NAV = {
  trends: [['charts', 'Charts', '/trends/charts'], ['report', 'Nutrition Report', '/trends/report'], ['print', 'Print Report', '/trends/print'],
    ['snapshots', 'Snapshots', '/trends/snapshots']],
  foods: [['meals', 'Custom Meals', '/foods/meals'], ['recipes', 'Custom Recipes', '/foods/recipes'], ['custom-foods', 'Custom Foods', '/foods/custom'],
    ['repeat', 'Repeat Items', '/foods/repeat'], ['suggest', 'Suggest Food', '/foods/suggest'], ['finder', 'Ask the Oracle', '/foods/finder'],
    ['search', 'Search Foods', '/foods/search']],
  more: [['targets', 'Targets + Profile', '/targets'], ['macros', 'Macro Scheduler', '/more/macros'], ['fasting', 'Fasting', '/more/fasting'],
    ['display', 'Display Settings', '/more/display'], ['devices', 'Sync a Device', '/more/devices'], ['sharing', 'Sharing', '/more/sharing'],
    ['referrals', 'Referrals', '/more/referrals'], ['account', 'Your Account', '/more/account']],
  about: [['privacy', 'Privacy', '/about/privacy'], ['terms', 'Terms of Service', '/about/terms'], ['blog', 'Blog', '/about/blog'], ['forums', 'Forums', '/about/forums'],
    ['help', 'Support', '/about/support'], ['about-us', 'About Us', '/about/morselog'], ['sources', 'Data Sources', '/about/sources']]
};
// A picture of the menu is a shape filled with the color of the words beside it (style.css), so both change together.
const picture = id => h('span', {class: 'nav-icon is-' + id, 'aria-hidden': 'true'});
const top = (id, label, href) => link(href, {class: 'nav-item', dataset: {nav: id}, title: label}, picture(id), h('span', {}, label));

function group(id, label, items) {
  const sub = h('div', {class: 'nav-sub', id: 'nav-' + id, hidden: true},
    items.map(([nav, text, href]) => link(href, {class: 'nav-subitem', dataset: {nav}}, nav === 'suggest' ? icon('nav-spark', 'nav-spark') : null, text)));
  const chev = icon('nav-chevron-down', 'nav-chev');
  const toggle = h('button', {type: 'button', class: 'nav-item nav-toggle', 'aria-expanded': 'false', 'aria-controls': 'nav-' + id,
    onclick: () => { const next = sub.hidden; choice.set(id, next); keepView({menu: Object.fromEntries(choice)}); setGroup(id, next); }}, picture(id), h('span', {}, label), chev);
  return h('div', {class: 'nav-group', dataset: {group: id}}, toggle, sub);
}
function setGroup(id, expanded) {
  const g = parts.rail.querySelector('[data-group="' + id + '"]');
  if (!g) return;
  g.querySelector('.nav-sub').hidden = !expanded;
  g.querySelector('.nav-toggle').setAttribute('aria-expanded', String(expanded));
  g.querySelector('.nav-chev').src = '/icons/' + (expanded ? 'nav-chevron-up' : 'nav-chevron-down') + '.svg';
  g.classList.toggle('is-open', expanded);
}
const narrow = () => matchMedia('(max-width: 900px)').matches;
function foldRail(folded) {
  document.documentElement.classList.toggle('rail-compact', folded);
  parts.fold.setAttribute('aria-label', folded ? 'Open the menu' : 'Fold the menu');
  parts.fold.title = parts.fold.getAttribute('aria-label');
}

const store = (id, small, name, picture) => h('button', {type: 'button', class: 'store', dataset: {answer: id}, 'aria-label': small + ' ' + name, onclick: () => openAnswer(id)},
  icon(picture), h('span', {class: 'store-text'}, h('span', {}, small), h('strong', {}, name)));
const social = (id, name) => h('button', {type: 'button', class: 'social', dataset: {answer: id}, 'aria-label': 'Morselog on ' + name, title: name, onclick: () => openAnswer(id)}, icon('social-' + id));

// A button that opens a small panel under it; a click elsewhere, Escape and a chosen link close it.
function dropdown(button, panel) {
  const set = open => { panel.hidden = !open; button.setAttribute('aria-expanded', String(open)); };
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => set(panel.hidden));
  document.addEventListener('click', ev => { if (!panel.hidden && !button.contains(ev.target) && (!panel.contains(ev.target) || ev.target.closest('a, .menu-closes'))) set(false); });
  document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !panel.hidden) { set(false); button.focus(); } });
}
const planMark = (id, name) => h('span', {class: 'plan-mark'}, 'Morselog ', h('span', {class: 'plan-' + id}, name));
const NEWS = ['A new look, and the same diary underneath.', 'Foods have short names; a food’s details keep the name its source gives it.', 'More restaurant dishes in the search.'];

export function buildShell() {
  const fold = h('button', {type: 'button', class: 'icon-btn rail-fold', 'aria-controls': 'rail', onclick: () => {
    if (narrow()) { openRail(false); parts.railToggle.focus(); } else { foldRail(!document.documentElement.classList.contains('rail-compact')); keepView({railFolded: document.documentElement.classList.contains('rail-compact')}); }
  }}, icon('rail-menu'));
  const rail = h('aside', {class: 'rail', id: 'rail', 'aria-label': 'Morselog navigation'},
    h('div', {class: 'rail-head'}, link('/dashboard', {class: 'brand', 'aria-label': 'Morselog dashboard'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, 'Morselog')), fold),
    h('div', {class: 'rail-scroll'},
      h('nav', {class: 'rail-nav'},
        top('dashboard', 'Dashboard', '/dashboard'),
        top('diary', 'Diary', '/diary'),
        group('trends', 'Trends', NAV.trends), group('foods', 'Foods', NAV.foods), group('more', 'More', NAV.more),
        top('plans', 'Plans', '/plans'),
        top('support', 'Support', '/support'),
        group('about', 'About', NAV.about)),
      h('div', {class: 'rail-foot'}, h('hr', {class: 'rail-rule'}),
        h('div', {class: 'stores'}, store('appstore', 'For iPhone, on the', 'App Store', 'store-phone'), store('playstore', 'For Android, on', 'Google Play', 'store-play')),
        h('div', {class: 'socials'}, social('x', 'X'), social('facebook', 'Facebook'), social('instagram', 'Instagram'), social('youtube', 'YouTube')),
        h('button', {type: 'button', class: 'cookies', 'aria-label': 'Cookies', title: 'Cookies', onclick: () => openAnswer('cookies')}, icon('logo')))));
  const todayChip = h('span', {class: 'today-chip', hidden: true});
  const news = h('button', {type: 'button', class: 'icon-btn news-btn', 'aria-label': 'News', title: 'News'}, icon('news'));
  const newsPanel = h('div', {class: 'menu news-menu', hidden: true}, h('h2', {class: 'mini-title'}, 'New in Morselog'), h('ul', {class: 'plain-list'}, NEWS.map(t => h('li', {}, t))));
  const accountChip = h('button', {type: 'button', class: 'account-chip', hidden: true, 'aria-haspopup': 'true'}, h('span', {class: 'avatar', 'aria-hidden': 'true'}), h('span', {class: 'account-name'}), icon('chevron-down', 'account-chev'));
  const now = h('p', {class: 'account-now'});
  const plan = (id, name, about) => h('div', {class: 'account-plan'}, planMark(id, name), h('p', {}, about), link('/plans', {}, 'LEARN MORE'));
  const accountMenu = h('div', {class: 'account-menu', hidden: true}, h('p', {}, 'Current account'), now, h('p', {}, planMark('basic', 'Basic')), h('hr', {}),
    plan('gold', 'Gold', 'Every extra, and no adverts.'), plan('pro', 'Pro', 'For coaches and trainers with clients.'), h('hr', {}),
    h('div', {class: 'account-links'}, link('/more/account', {}, 'YOUR ACCOUNT'), link('/more/display', {}, 'DISPLAY SETTINGS')),
    h('div', {}, h('button', {type: 'button', class: 'btn menu-closes', onclick: async () => { if (!await mayLeave()) return; setLoggedOut(true); toast('You are logged out'); navigate('/login', {asked: true}); }}, 'LOG OUT')));
  dropdown(news, newsPanel);
  dropdown(accountChip, accountMenu);
  // Below 900 px the rail is a menu: this button opens it; the shade, Escape and going to a page close it.
  const railToggle = h('button', {type: 'button', class: 'icon-btn rail-toggle', 'aria-label': 'Menu', 'aria-expanded': 'false', 'aria-controls': 'rail',
    onclick: () => openRail(!document.documentElement.classList.contains('rail-open'))}, icon('menu'));
  const scrim = h('button', {type: 'button', class: 'rail-scrim', 'aria-label': 'Close menu', tabindex: '-1', onclick: () => openRail(false)});
  const bar = h('header', {class: 'topbar'}, railToggle, h('span', {class: 'topbar-end'}, todayChip, h('span', {class: 'account-wrap'}, news, newsPanel), h('span', {class: 'account-wrap'}, accountChip, accountMenu)));
  const page = h('main', {id: 'page', class: 'page', 'aria-busy': 'true', tabindex: '-1'});
  const main = h('div', {class: 'main'}, bar, page);
  const root = document.getElementById('app');
  root.replaceChildren(h('div', {class: 'shell'}, rail, scrim, main));
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Escape' && document.documentElement.classList.contains('rail-open')) { openRail(false); railToggle.focus(); }
  });
  root.setAttribute('aria-busy', 'false');
  parts = {rail, railToggle, page, todayChip, accountChip, now, fold};
  foldRail(!!view.railFolded && !narrow());
  return parts;
}

function openRail(open) {
  document.documentElement.classList.toggle('rail-open', open);
  parts.railToggle.setAttribute('aria-expanded', String(open));
  if (open) parts.rail.querySelector('a, button').focus();
}

// Highlight the current page and open the group that holds it (unless the person collapsed it).
export function setActive(nav) {
  openRail(false);
  for (const a of parts.rail.querySelectorAll('[data-nav]')) {
    const on = a.dataset.nav === nav;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const holder = Object.keys(NAV).find(g => NAV[g].some(([id]) => id === nav));
  for (const id of ['trends', 'foods', 'more', 'about']) {
    setGroup(id, choice.has(id) ? choice.get(id) : id === holder);
    parts.rail.querySelector('[data-group="' + id + '"]').classList.toggle('is-current', id === holder);
  }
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
    parts.now.textContent = name;
    parts.accountChip.title = account.timezone ? 'Times are shown in ' + account.timezone.replace(/_/g, ' ') : '';
    parts.accountChip.hidden = false;
  }
  return !!(name || account.timezone);
}
