// An editable list of foods with amounts: the ingredients of a recipe, the foods of a saved meal. Each row holds a food
// version, an amount in one of its units, and its energy and weight; rows can be moved and removed. The sums come from
// morselog.foods.totals a moment after a change, so what the page shows is what the App will compute.
import {h, icon, clear} from './dom.js';
import {read} from './bridge.js';
import {select, confirm} from './dialog.js';
import {errorText} from './meta.js';
import {num, grouped, foodName, unitText} from './format.js';
import {unitOptions, gramsOf, kindLabel, sourceBadge} from './food-search.js';

let keys = 0;
// A row from an App item view ({food, amount, unit, grams, energy, portions}) or a picked food.
export const toRow = i => ({key: ++keys, food: {id: i.food.id, version: i.food.version, latest_version: i.food.latest_version, kind: i.food.kind, name: i.food.name, status: i.food.status},
  portions: i.portions || i.food.portions, amount: String(i.amount), unit: i.unit, perGram: i.energy !== null && i.energy !== undefined && i.grams ? i.energy / i.grams : null});
export const fromPick = ({food, amount, unit}) => toRow({food, portions: food.portions, amount, unit, grams: 100, energy: food.nutrients.energy ?? null});
export const toItem = r => ({food_id: r.food.id, food_version: r.food.version, amount: Number(r.amount), unit: r.unit});
const gramsIn = r => gramsOf(r, Number(r.amount), r.unit);
export const rowOk = r => gramsIn(r) !== null && Number(r.amount) <= 10000;

// foodList({rows, onChange, onTotals, label, empty}) -> {el, rows, add(row), refresh(), grams()}. `rows` is changed in place.
export function foodList({rows, onChange = () => {}, onTotals, empty, label = 'Ingredients'}) {
  const tbody = h('tbody', {}), foot = h('tfoot', {}), problem = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const table = h('table', {class: 'data-table food-list', 'aria-label': label}, h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', {class: 'fl-src'}, 'Source'), h('th', {class: 'num'}, 'Amount'),
    h('th', {}, 'Unit'), h('th', {class: 'num'}, 'Energy'), h('th', {class: 'num'}, 'Weight'), h('th', {class: 'fl-act'}, h('span', {class: 'visually-hidden'}, 'Order and removal')))), tbody, foot);
  const el = h('div', {}, h('div', {class: 'table-scroll'}, table), problem);
  let seq = 0, timer;

  function drawFoot() {
    const ok = rows.filter(rowOk), grams = ok.reduce((a, r) => a + gramsIn(r), 0), kcal = ok.reduce((a, r) => a + (r.perGram || 0) * gramsIn(r), 0);
    clear(foot, rows.length ? h('tr', {}, h('td', {}, 'Total, ' + rows.length + (rows.length === 1 ? ' food' : ' foods')), h('td', {class: 'fl-src'}), h('td', {}), h('td', {}), h('td', {class: 'num'}, grouped(kcal, 1) + ' kcal'),
      h('td', {class: 'num'}, grouped(grams, 1) + ' g'), h('td', {})) : null);
  }
  function move(i, by) {
    const [r] = rows.splice(i, 1);
    rows.splice(i + by, 0, r);
    draw(); changed();
    const b = tbody.children[i + by].querySelector(by < 0 ? '.fl-up' : '.fl-down');
    (b.disabled ? tbody.children[i + by].querySelector(by < 0 ? '.fl-down' : '.fl-up') : b).focus();
  }
  function draw() {
    clear(tbody, rows.length ? rows.map((r, i) => {
      const name = foodName(r.food.name), energy = h('td', {class: 'num fl-energy'}), weight = h('td', {class: 'num fl-weight'});
      const amount = h('input', {type: 'number', step: 'any', class: 'amount-input', 'aria-label': 'Amount of ' + name, value: r.amount});
      const unit = select(unitOptions(r), r.unit, {class: 'unit-select', 'aria-label': 'Unit of ' + name});
      const show = () => {
        const g = gramsIn(r), ok = rowOk(r);
        energy.textContent = !ok ? '–' : r.perGram === null ? 'n/a' : grouped(r.perGram * g, 1) + ' kcal';
        weight.textContent = ok ? grouped(g, 1) + ' g' : '–';
        amount.setAttribute('aria-invalid', String(!ok));
      };
      amount.addEventListener('input', () => { r.amount = amount.value; show(); changed(); });
      unit.addEventListener('change', () => { r.unit = unit.value; show(); changed(); });
      show();
      const act = (cls, iconName, text, run, off) => h('button', {type: 'button', class: 'icon-btn ' + cls, 'aria-label': text + ' ' + name, title: text, disabled: off, onclick: run}, icon(iconName));
      return h('tr', {dataset: {foodId: r.food.id}},
        h('td', {class: 'fl-name'}, h('span', {title: r.food.name}, name), r.food.status === 'archived' ? h('span', {class: 'badge badge-muted'}, 'archived') : null,
          r.food.version < r.food.latest_version ? h('button', {type: 'button', class: 'link-btn fl-newer', title: 'This list keeps version ' + r.food.version + ' until you change it',
            onclick: () => newer(r)}, 'Use version ' + r.food.latest_version) : null),
        h('td', {class: 'fl-src'}, sourceBadge(kindLabel(r.food))), h('td', {class: 'num fl-amount'}, amount), h('td', {class: 'fl-unit'}, unit), energy, weight,
        h('td', {class: 'fl-act'}, act('fl-up', 'chevron-up', 'Move up', () => move(i, -1), i === 0), act('fl-down', 'chevron-down', 'Move down', () => move(i, 1), i === rows.length - 1),
          act('fl-remove', 'close', 'Remove', () => { rows.splice(i, 1); draw(); changed(); })));
    }) : h('tr', {class: 'fl-empty'}, h('td', {colspan: 7}, empty)));
    drawFoot();
  }
  // The newer version of a corrected or edited food, when its unit still exists there.
  async function newer(r) {
    try {
      const {food} = await read('foods.get', {food_id: r.food.id});
      if (!unitOptions(food).some(([u]) => u === r.unit) && !await confirm({title: 'Change the unit too?', text: 'Version ' + food.version + ' has no “' + r.unit + '”. Use its own serving, “' + food.serving.unit + '”, instead?', yes: 'Change'})) return;
      const unit = unitOptions(food).some(([u]) => u === r.unit) ? r.unit : food.serving.unit;
      Object.assign(r, fromPick({food, amount: r.amount, unit}), {key: r.key});
      draw(); changed();
    } catch (e) { fail(e); }
  }
  const fail = e => { problem.hidden = false; problem.dataset.code = e.code || 'error'; problem.textContent = errorText(e); };
  function changed() { drawFoot(); onChange(); refresh(300); }
  // Ask the App for the sums of the rows whose amount is usable.
  function refresh(wait = 0) {
    const my = ++seq;
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const items = rows.filter(rowOk).map(toItem);
      if (!items.length) { onTotals(null); return; }
      try {
        const t = await read('foods.totals', {items});
        if (my !== seq || !el.isConnected) return;
        problem.hidden = true;
        onTotals(t);
      } catch (e) { if (my === seq) fail(e); }
    }, wait);
  }
  draw();
  return {el, rows, draw, refresh, grams: () => rows.filter(rowOk).reduce((a, r) => a + gramsIn(r), 0), add(...more) { rows.push(...more); draw(); changed(); }};
}
