// Plans (/plans): the three plans side by side, then every feature with the plans that hold it and where this account finds
// it. All names, prices and features come from src/plans-data.js; a value that is not known there is left out. Paying is an
// entry point: it opens and says that it is not available here.
import {h, icon, link} from '../dom.js';
import {PLANS, FEATURES} from '../plans-data.js';
import {openAnswer, helpMark} from '../dialogs/answer.js';

const PERIOD = {month: 'a month', year: 'a year'}, ALL = FEATURES.flatMap(([, list]) => list);
const money = p => new Intl.NumberFormat('en-US', {style: 'currency', currency: p.currency, minimumFractionDigits: Number.isInteger(p.amount) ? 0 : 2}).format(p.amount);
const mark = on => (on ? icon('check', 'icon', 'Included') : h('span', {class: 'plan-no', role: 'img', 'aria-label': 'Not included'}, '–'));
// The comparison holds the plans with a list of features, and the features whose plans are known.
const compared = PLANS.filter(p => ALL.some(x => x[p.id] !== null)), placed = x => compared.every(p => x[p.id] !== null);

function price(plan) {
  if (plan.prices === null) return null;
  if (!plan.prices.length) return h('p', {class: 'plan-price'}, h('strong', {}, 'Free'));
  return h('div', {class: 'plan-price'}, plan.prices.map(p => h('p', {}, h('strong', {}, money(p)), ' ' + PERIOD[p.period], p.note ? h('span', {class: 'muted'}, ', ' + p.note) : null)));
}
function planCard(plan) {
  const points = plan.points || ALL.filter(x => x[plan.id] === true && (plan.id !== 'gold' || x.basic === false)).map(x => x.name);
  const action = plan.id === 'basic' ? h('p', {class: 'plan-current'}, icon('check', 'icon inline-icon'), 'Your plan')
    : h('button', {type: 'button', class: 'btn ' + (plan.id === 'gold' ? 'btn-gold' : 'btn-dark'), onclick: () => openAnswer(plan.id)}, plan.id === 'gold' ? 'GET GOLD' : 'GET PRO');
  return h('section', {class: 'card plan-card plan-card-' + plan.id, id: 'plan-' + plan.id}, h('h2', {class: 'plan-name'}, h('span', {class: 'plan-mark'}, 'Morselog ', h('span', {class: 'plan-' + plan.id}, plan.name))),
    h('p', {class: 'plan-about'}, plan.about), price(plan), action,
    h('h3', {class: 'mini-title'}, {basic: 'What it holds', gold: 'On top of Basic', pro: 'What it is for'}[plan.id]), h('ul', {class: 'plan-points'}, points.map(x => h('li', {}, x))));
}
const where = x => (typeof x.here === 'string' ? link(x.here, {class: 'link-btn', 'aria-label': 'Open: ' + x.name}, 'OPEN') : h('span', {class: 'muted'}, x.here.text || 'Not available here. ' + x.here.instead));

export async function plansPage() {
  const rows = FEATURES.flatMap(([group, items]) => {
    const list = items.filter(placed);
    return list.length ? [h('tr', {class: 'group-row'}, h('th', {colspan: String(compared.length + 2)}, group)), ...list.map(x => h('tr', {}, h('td', {}, x.name), compared.map(p => h('td', {class: 'plan-col'}, mark(x[p.id]))), h('td', {class: 'plan-here'}, where(x))))] : [];
  });
  const node = h('div', {class: 'plans-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Plans', helpMark('plans', 'plans and Gold')), h('p', {class: 'page-desc'}, 'Your account is on Basic. Whatever Morselog has from Gold is open to it too, at no charge.'))),
    h('div', {class: 'plan-cards'}, PLANS.map(planCard)),
    h('section', {class: 'card share-card'}, h('h2', {class: 'card-title card-title-lg'}, 'Compare the Plans'), h('div', {class: 'table-scroll'}, h('table', {class: 'data-table plan-table'},
      h('thead', {}, h('tr', {}, h('th', {}, 'Feature'), compared.map(p => h('th', {class: 'plan-col'}, p.name)), h('th', {}, 'Your account'))), h('tbody', {}, rows)))));
  return {title: 'Plans', node};
}
