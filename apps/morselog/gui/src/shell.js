// The page frame: the dark navigation rail with expandable groups, and the main area with its top strip (page
// title, today, and the account's name as the App reports it).
import {h, icon, link} from './dom.js';
import {LATER, NOT_OFFERED, reason} from './meta.js';
import {dateMedium, setZone} from './format.js';

const choice = new Map();        // group id -> expanded, for groups the person toggled in this page session
let parts;

function group(id, label, iconName, children) {
  const sub = h('div', {class: 'nav-sub', id: 'nav-' + id, hidden: true}, children);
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
// A rail item that is not in v1: its title is the reason, and it points at the group's note that states it.
const off = (label, why, note) => h('span', {class: 'nav-subitem is-disabled', 'aria-disabled': 'true', title: why, 'aria-describedby': note}, label);

export function buildShell() {
  const rail = h('aside', {class: 'rail', 'aria-label': 'Morselog navigation'},
    link('/diary', {class: 'brand', 'aria-label': 'Morselog diary'}, icon('logo', 'brand-mark'), h('span', {class: 'brand-name'}, 'Morselog')),
    h('nav', {class: 'rail-nav'},
      link('/diary', {class: 'nav-item', dataset: {nav: 'diary'}}, icon('nav-diary', 'nav-icon'), h('span', {}, 'Diary')),
      group('trends', 'Trends', 'nav-trends', [off('Charts', LATER, 'nav-trends-later'), off('Nutrition Report', LATER, 'nav-trends-later'),
        off('Food Report', LATER, 'nav-trends-later'),
        h('p', {class: 'nav-note', id: 'nav-trends-later'}, reason('Trends and reports', LATER))]),
      group('foods', 'Foods', 'nav-foods', [
        link('/foods/custom', {class: 'nav-subitem', dataset: {nav: 'custom-foods'}}, 'Custom Foods'),
        link('/foods/recipes', {class: 'nav-subitem', dataset: {nav: 'recipes'}}, 'Custom Recipes')]),
      group('more', 'More', 'nav-more', [
        link('/targets', {class: 'nav-subitem', dataset: {nav: 'targets'}}, 'Targets'),
        off('Exercise', LATER, 'nav-more-later'), off('Fasting', NOT_OFFERED, 'nav-more-off'), off('Sharing', LATER, 'nav-more-later'),
        h('p', {class: 'nav-note'}, h('span', {id: 'nav-more-later'}, reason('Exercise and sharing', LATER)), ' ',
          h('span', {id: 'nav-more-off'}, reason('Fasting', NOT_OFFERED)))]),
      group('about', 'About', 'nav-about', [
        h('p', {class: 'nav-text'}, 'Morselog 1.0, a nutrition diary. Food data: USDA FoodData Central (public domain). Default targets: Dietary Guidelines for Americans and NIH ODS fact sheets.')])));
  const todayChip = h('span', {class: 'today-chip', hidden: true});
  const accountChip = h('span', {class: 'account-chip', hidden: true}, h('span', {class: 'avatar', 'aria-hidden': 'true'}), h('span', {class: 'account-name'}));
  const top = h('header', {class: 'topbar'}, h('span', {class: 'topbar-title'}), h('span', {class: 'topbar-end'}, todayChip, accountChip));
  const page = h('main', {id: 'page', class: 'page', 'aria-busy': 'true', tabindex: '-1'});
  const main = h('div', {class: 'main'}, top, page);
  const root = document.getElementById('app');
  root.replaceChildren(h('div', {class: 'shell'}, rail, main));
  root.setAttribute('aria-busy', 'false');
  parts = {rail, page, top, todayChip, accountChip, title: top.querySelector('.topbar-title')};
  return parts;
}

// Highlight the current page and open the group that holds it (unless the person collapsed it).
export function setActive(nav, title) {
  for (const a of parts.rail.querySelectorAll('[data-nav]')) {
    const on = a.dataset.nav === nav;
    a.classList.toggle('is-active', on);
    if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const holder = {'custom-foods': 'foods', recipes: 'foods', targets: 'more'}[nav];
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
