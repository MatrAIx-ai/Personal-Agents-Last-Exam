// An editable list of foods with amounts: the ingredients of a recipe, the foods of a saved meal. Each row holds a food
// version, an amount in one of its units, and its energy and weight; rows can be moved and removed. The sums come from the App a
// moment after a change (`sums`, by default morselog.foods.totals), so what the page shows is what the App will compute.
import {h, icon, clear} from './dom.js';
import {read} from './bridge.js';
import {select, confirm} from './dialog.js';
import {errorText} from './meta.js';
import {num, grouped, foodName, unitText} from './format.js';
import {unitOptions, measureOf, kindLabel, sourceBadge} from './food-search.js';

let keys = 0;
// A row from an App item view ({food, amount, unit, energy, portions}), or from a food with `stored`, the energy its own values
// give (for 100 g, or for one serving where no weight is known). `stored` is null when the food does not report energy.
export const toRow = i => { const portions = i.portions || i.food.portions; return {key: ++keys, food: {id: i.food.id, version: i.food.version, latest_version: i.food.latest_version, kind: i.food.kind, name: i.food.name, status: i.food.status},
  portions, amount: String(i.amount), unit: i.unit, stored: i.stored !== undefined ? i.stored : i.energy === null ? null : i.energy / measureOf({portions}, i.amount, i.unit).factor}; };
export const fromPick = ({food, amount, unit}) => toRow({food, portions: food.portions, amount, unit, stored: food.nutrients.energy ?? null});
export const toItem = r => ({food_id: r.food.id, food_version: r.food.version, amount: Number(r.amount), unit: r.unit});
const held = r => measureOf(r, Number(r.amount), r.unit);
// The weight of the usable rows together, or null when one of them has none: never a part of the sum.
const weightOf = rows => { const all = rows.filter(rowOk).map(r => held(r).grams); return all.includes(null) ? null : all.reduce((a, g) => a + g, 0); };
export const rowOk = r => held(r) !== null && Number(r.amount) <= 10000;

// foodList({rows, onChange, sums, onTotals, onRefused, label, empty}) -> {el, rows, add(row), refresh(wait), grams()}. `rows` is changed in
// place. onRefused(error) says whether the page shows the App's refusal itself.
export function foodList({rows, onChange = () => {}, sums = items => read('foods.totals', {items}), onTotals, onRefused = () => false, empty, label = 'Ingredients'}) {
  const tbody = h('tbody', {}), foot = h('tfoot', {}), problem = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const table = h('table', {class: 'data-table food-list', 'aria-label': label}, h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', {class: 'fl-src'}, 'Source'), h('th', {class: 'num'}, 'Amount'),
    h('th', {}, 'Unit'), h('th', {class: 'num'}, 'Energy'), h('th', {class: 'num'}, 'Weight'), h('th', {class: 'fl-act'}, h('span', {class: 'visually-hidden'}, 'Order and removal')))), tbody, foot);
  const el = h('div', {}, h('div', {class: 'table-scroll'}, table), problem);
  let seq = 0, timer;

  function drawFoot() {
    const grams = weightOf(rows), kcal = rows.filter(rowOk).reduce((a, r) => a + (r.stored || 0) * held(r).factor, 0);
    clear(foot, rows.length ? h('tr', {}, h('td', {}, 'Total, ' + rows.length + (rows.length === 1 ? ' food' : ' foods')), h('td', {class: 'fl-src'}), h('td', {}), h('td', {}), h('td', {class: 'num'}, grouped(kcal, 1) + ' kcal'),
      h('td', {class: 'num' + (grams === null ? ' fl-open' : '')}, grams === null ? 'Not available' : grouped(grams, 1) + ' g'), h('td', {})) : null);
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
        const now = held(r), ok = rowOk(r);
        energy.textContent = !ok ? '–' : r.stored === null ? 'n/a' : grouped(r.stored * now.factor, 1) + ' kcal';
        weight.textContent = !ok ? '–' : now.grams === null ? 'Not listed' : grouped(now.grams, 1) + ' g';
        weight.classList.toggle('fl-open', ok && now.grams === null);
        weight.title = ok && now.grams === null ? 'The restaurant publishes no weight for this food' : '';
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
        const t = await sums(items);
        if (my !== seq || !el.isConnected) return;
        problem.hidden = true;
        onTotals(t);
      } catch (e) { if (my === seq && !onRefused(e)) fail(e); }
    }, wait);
  }
  draw();
  return {el, rows, draw, refresh, grams: () => weightOf(rows), add(...more) { rows.push(...more); draw(); changed(); }};
}
