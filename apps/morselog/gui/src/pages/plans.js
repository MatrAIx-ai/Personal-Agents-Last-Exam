// Plans (/plans): the three plans side by side, then every feature with the plans that hold it and where this account finds
// it. All names, prices and features come from src/plans-data.js. What is not known there is said once, in words, and never
// guessed. Paying is an entry point: it opens and says that it is not available here.
import {h, icon, link} from '../dom.js';
import {PLANS, FEATURES} from '../plans-data.js';
import {openAnswer, helpMark} from '../dialogs/answer.js';

const PERIOD = {month: 'a month', year: 'a year'}, ALL = FEATURES.flatMap(([, list]) => list);
const money = p => new Intl.NumberFormat('en-US', {style: 'currency', currency: p.currency, minimumFractionDigits: Number.isInteger(p.amount) ? 0 : 2}).format(p.amount);
const mark = on => (on === null ? h('span', {class: 'plan-unknown'}, 'Not listed') : on ? icon('check', 'icon', 'Included') : h('span', {class: 'plan-no', role: 'img', 'aria-label': 'Not included'}, '–'));
// A plan is compared once anything is known about what it holds, a feature once anything is known about its plans.
const compared = PLANS.filter(p => ALL.some(x => x[p.id] !== null)), left = PLANS.filter(p => !compared.includes(p)), placed = x => compared.some(p => x[p.id] !== null), apart = ALL.filter(x => !placed(x));
const unpriced = PLANS.filter(p => p.prices === null);
const names = list => list.map(p => p.name).join(' and ');

function price(plan) {
  if (plan.prices === null) return unpriced.length === PLANS.length ? null : h('p', {class: 'plan-price is-unknown'}, 'Price not listed');
  if (!plan.prices.length) return h('p', {class: 'plan-price'}, h('strong', {}, 'Free'));
  return h('div', {class: 'plan-price'}, plan.prices.map(p => h('p', {}, h('strong', {}, money(p)), ' ' + PERIOD[p.period], p.note ? h('span', {class: 'muted'}, ', ' + p.note) : null)));
}
function planCard(plan) {
  const holds = ALL.filter(x => x[plan.id] === true && (plan.id !== 'gold' || x.basic === false)).map(x => x.name);
  const action = plan.id === 'basic' ? h('p', {class: 'plan-current'}, icon('check', 'icon inline-icon'), 'Your plan')
    : h('button', {type: 'button', class: 'btn ' + (plan.id === 'gold' ? 'btn-gold' : 'btn-dark'), onclick: () => openAnswer(plan.id)}, plan.id === 'gold' ? 'GET GOLD' : 'GET PRO');
  return h('section', {class: 'card plan-card plan-card-' + plan.id, id: 'plan-' + plan.id}, h('h2', {class: 'plan-name'}, h('span', {class: 'plan-mark'}, 'Morselog ', h('span', {class: 'plan-' + plan.id}, plan.name))),
    h('p', {class: 'plan-about'}, plan.about), price(plan), action,
    holds.length ? [h('h3', {class: 'mini-title'}, plan.id === 'gold' ? 'On top of Basic' : 'What it holds'), h('ul', {class: 'plan-points'}, holds.map(x => h('li', {}, x)))]
      : h('p', {class: 'plan-note'}, 'A plan for people who look after others. It has no list of features here. What works with a professional today is sharing: ', link('/more/sharing', {}, 'open Sharing'), '.'));
}
const where = x => (typeof x.here === 'string' ? link(x.here, {class: 'link-btn', 'aria-label': 'Open: ' + x.name}, 'OPEN') : h('span', {class: 'muted'}, 'Not here: ' + x.here.why));

export async function plansPage() {
  const rows = FEATURES.flatMap(([group, items]) => {
    const list = items.filter(placed);
    return list.length ? [h('tr', {class: 'group-row'}, h('th', {colspan: String(compared.length + 2)}, group)), ...list.map(x => h('tr', {}, h('td', {}, x.name), compared.map(p => h('td', {class: 'plan-col'}, mark(x[p.id]))), h('td', {class: 'plan-here'}, where(x))))] : [];
  });
  const node = h('div', {class: 'plans-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Plans', helpMark('plans', 'plans and Gold')), h('p', {class: 'page-desc'}, 'Your account is on Basic. Whatever Morselog has from Gold is open to it too, at no charge.'))),
    unpriced.length ? h('p', {class: 'banner banner-info plan-gap'}, icon('info', 'icon inline-icon'), h('span', {}, 'No plan can be bought here, so ' + (unpriced.length === PLANS.length ? 'this page gives no prices.' : 'it gives no price for ' + names(unpriced) + '.'))) : null,
    h('div', {class: 'plan-cards'}, PLANS.map(planCard)),
    h('section', {class: 'card share-card'}, h('h2', {class: 'card-title card-title-lg'}, 'Compare the Plans'), h('div', {class: 'table-scroll'}, h('table', {class: 'data-table plan-table'},
      h('thead', {}, h('tr', {}, h('th', {}, 'Feature'), compared.map(p => h('th', {class: 'plan-col'}, p.name)), h('th', {}, 'Your account'))), h('tbody', {}, rows))),
      left.length ? h('p', {class: 'form-note'}, names(left) + ' is not compared: no list of what it holds is given here.') : null),
    apart.length ? h('section', {class: 'card share-card plan-apart'}, h('h2', {class: 'card-title card-title-lg'}, 'Also in Morselog'), h('p', {class: 'card-desc'}, 'Which plan these belong to is not listed. Your account has every one that opens here.'),
      h('ul', {class: 'plan-also'}, apart.map(x => h('li', {}, h('span', {}, x.name), where(x))))) : null);
  return {title: 'Plans', node};
}
