// Add Food: search with scope tabs and a nutrient filter, a Description / Source results table, then the chosen
// food with an amount, a unit limited to that food's own units, the meal, and a live nutrient preview.
// The search, scope and filter are kept in the page query (?add=food&q=…), so a reload reopens the same state.
// A search shows the first 20 matches; "Show more" asks again for the first 50 (the most morselog.foods.search
// returns) and adds more=1 to the query. Any new search starts again at 20.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {setQuery} from '../router.js';
import {MEALS, NUTRIENTS, NUTRIENT, ERRORS, foodIcon, mealName, errorText, categoryName} from '../meta.js';
import {num, foodName, isMass, massGrams, dateMedium} from '../format.js';

const TABS = [['all', 'All'], ['catalog', 'Common Foods'], ['custom', 'Custom'], ['recipes', 'Recipes']];
const OPS = [['lt', 'less than'], ['lte', 'at most'], ['gt', 'more than'], ['gte', 'at least']];
// The Source cell. A catalog row names its FoodData Central dataset when the App reports it, so near-identical
// names from Foundation Foods and SR Legacy ("Apples, fuji, with skin, raw" and "Apples, raw, fuji, with skin") can
// be told apart; without it the row reads "USDA FDC".
export function sourceLabel(item) {
  if (item.kind === 'custom') return ['Custom', 'source-custom'];
  if (item.kind === 'recipe') return ['Recipe', 'source-recipe'];
  const s = item.source || {}, ds = String(s.dataset || s.release || item.release || '');
  if (/foundation/i.test(ds)) return ['USDA Foundation', 'source-usda'];
  if (/sr[ _-]?legacy/i.test(ds)) return ['USDA SR Legacy', 'source-usda'];
  if (/survey/i.test(ds)) return ['USDA Survey', 'source-usda'];
  if (/branded/i.test(ds)) return ['USDA Branded', 'source-brand'];
  return ['USDA FDC', 'source-usda'];
}
const PREVIEW = ['energy', 'protein', 'carbs', 'fat', 'fiber', 'sodium'];

export function unitOptions(food) {
  return food.units.map(u => {
    if (isMass(u)) return [u, u];
    const p = food.portions.find(x => x.label === u);
    return [u, p ? u + ' (' + num(p.grams, 1) + ' g)' : u];
  });
}
export function gramsOf(food, amount, unit) {
  if (!(amount > 0)) return null;
  if (isMass(unit)) return amount * massGrams(unit);
  const p = food.portions.find(x => x.label === unit);
  return p ? amount * p.grams : null;
}
// The nutrients of `grams` of a food version (per-100 g values from morselog.foods.get), for the live preview only.
export function preview(food, grams, ids = PREVIEW) {
  return h('div', {class: 'preview', 'aria-live': 'polite'}, ids.map(id => {
    const n = NUTRIENT.get(id), per100 = food.nutrients[id];
    const value = grams === null ? null : per100 === undefined ? undefined : per100 * grams / 100;
    return h('div', {class: 'preview-item preview-' + id}, h('span', {class: 'preview-label'}, n.name),
      h('strong', {class: 'preview-value'}, value === undefined ? 'n/a' : value === null ? '–' : num(value, id === 'energy' ? 0 : 1) + ' ' + n.unit));
  }));
}

const FIRST = 20, MOST = 50;

export function openAddFood({date, meal, refresh, query = '', scope = 'all', filter = null, more = false}) {
  if (document.querySelector('dialog.modal-food')) return;
  const m = modal({title: 'Add Food', cls: 'modal-food', subtitle: dateMedium(date)});
  const state = {query, scope: TABS.some(t => t[0] === scope) ? scope : 'all', meal: MEALS.some(x => x.id === meal) ? meal : 'breakfast', food: null, seq: 0,
    more: !!more};
  const w = writer(m, {reload: () => refresh()});

  // ---- search controls ----
  const input = h('input', {type: 'search', class: 'search-input', placeholder: 'Food or recipe name…', 'aria-label': 'Search foods', value: query, autocomplete: 'off'});
  const searchForm = h('form', {class: 'search-row', onsubmit: ev => { ev.preventDefault(); fresh(); }},
    h('span', {class: 'search-box'}, icon('search', 'icon search-icon'), input),
    h('button', {type: 'submit', class: 'btn btn-text search-btn'}, 'SEARCH'));
  const tabs = h('div', {class: 'tabs', role: 'tablist', 'aria-label': 'Food sources'}, TABS.map(([id, label]) =>
    h('button', {type: 'button', role: 'tab', class: 'tab', dataset: {scope: id}, 'aria-selected': String(id === state.scope),
      onclick: () => { state.scope = id; markTabs(); fresh(); }}, label)));
  const markTabs = () => { for (const t of tabs.children) t.setAttribute('aria-selected', String(t.dataset.scope === state.scope)); };
  const fNut = select([['', 'No nutrient filter'], ...NUTRIENTS.map(n => [n.id, n.name])], filter ? filter.nutrient : '', {'aria-label': 'Filter nutrient', class: 'f-nutrient'});
  const fOp = select(OPS, filter ? filter.op : 'lt', {'aria-label': 'Filter comparison', class: 'f-op'});
  const fVal = h('input', {type: 'number', step: 'any', class: 'f-value', 'aria-label': 'Filter amount', value: filter ? filter.value : ''});
  const fUnit = h('span', {class: 'f-unit'});
  const fPer = select([['serving', 'per serving'], ['100g', 'per 100 g']], filter ? filter.per : 'serving', {'aria-label': 'Filter basis', class: 'f-per'});
  const syncFilter = () => {
    const on = !!fNut.value;
    for (const el of [fOp, fVal, fPer]) el.disabled = !on;
    fUnit.textContent = on ? NUTRIENT.get(fNut.value).unit : '';
  };
  fNut.addEventListener('change', syncFilter);
  const filterRow = h('div', {class: 'filter-row'}, h('span', {class: 'filter-label'}, 'Nutrient filter'), fNut, fOp, fVal, fUnit, fPer,
    h('button', {type: 'button', class: 'btn btn-small', onclick: () => fresh()}, 'Apply'),
    h('button', {type: 'button', class: 'link-btn', onclick: () => { fNut.value = ''; fVal.value = ''; syncFilter(); fresh(); }}, 'Clear'));
  syncFilter();

  // ---- results and the chosen food ----
  const tbody = h('tbody', {});
  const status = h('p', {class: 'results-status', role: 'status'});
  const moreBtn = h('button', {type: 'button', class: 'link-btn more-btn', hidden: true, onclick: () => { state.more = true; search(); }}, 'Show more');
  const results = h('div', {class: 'results-block'}, h('div', {class: 'results-wrap'}, h('table', {class: 'results'},
    h('thead', {}, h('tr', {}, h('th', {class: 'r-desc'}, 'Description'), h('th', {class: 'r-src'}, 'Source'))), tbody)),
    h('div', {class: 'results-foot'}, status, moreBtn));
  const detail = h('div', {class: 'food-detail'}, h('p', {class: 'detail-empty'}, 'Search, then choose a food to see its nutrition and add it to your diary.'));
  const addBtn = h('button', {type: 'button', class: 'btn btn-primary', disabled: true, title: 'Choose a food first', onclick: () => add()}, 'ADD TO DIARY');
  m.body.append(searchForm, tabs, filterRow, results, detail);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), addBtn);
  m.onclose = () => setQuery({});

  function remember() {
    const f = fNut.value ? {fn: fNut.value, fop: fOp.value, fv: fVal.value, fper: fPer.value} : {};
    setQuery({add: 'food', meal: state.meal, q: state.query, scope: state.scope !== 'all' ? state.scope : '', ...f, more: state.more ? '1' : ''});
  }
  // A new search (SEARCH, a tab, Apply or Clear) shows the first 20 again.
  function fresh() { state.more = false; search(); }

  async function search() {
    state.query = input.value.trim();
    remember();
    const limit = state.more ? MOST : FIRST;
    const args = {query: state.query, scope: state.scope, limit};
    if (fNut.value) {
      if (fVal.value === '') { status.textContent = 'Enter an amount for the nutrient filter, or clear it.'; status.dataset.code = 'filter'; return; }
      args.filters = [{nutrient: fNut.value, op: fOp.value, value: Number(fVal.value), per: fPer.value}];
    }
    const my = ++state.seq;
    status.textContent = 'Searching…'; delete status.dataset.code; moreBtn.hidden = true;
    m.el.setAttribute('aria-busy', 'true');
    try {
      const r = await read('foods.search', args);
      if (my !== state.seq) return;
      clear(tbody, r.items.map(item => {
        const [src, cls] = sourceLabel(item);
        const row = h('tr', {class: 'result', tabindex: '0', dataset: {foodId: item.id}, 'aria-label': foodName(item.name),
          onclick: () => choose(item, row), onkeydown: ev => { if (ev.key === 'Enter') choose(item, row); }},
        h('td', {class: 'r-desc'}, icon(foodIcon(item), 'food-icon'), h('span', {title: item.name}, foodName(item.name))),
        h('td', {class: 'r-src'}, h('span', {class: 'source ' + cls}, src)));
        return row;
      }));
      const shown = 'Showing ' + r.items.length + ' of ' + r.total + (r.total === 1 ? ' match' : ' matches');
      status.textContent = !r.total ? 'No foods match this search.'
        : r.total > r.items.length && limit === MOST ? shown + '. Only the first ' + r.items.length + ' are listed; type more of the name to narrow the list.'
          : shown;
      moreBtn.hidden = !(r.total > r.items.length && limit < MOST);
      if (!moreBtn.hidden) moreBtn.textContent = 'Show more (up to ' + Math.min(r.total, MOST) + ')';
    } catch (e) {
      if (my !== state.seq) return;
      clear(tbody);
      status.textContent = errorText(e); status.dataset.code = e.code || 'error';
    } finally { if (my === state.seq) m.el.setAttribute('aria-busy', 'false'); }
  }

  async function choose(item, row) {
    for (const r of tbody.children) r.classList.toggle('is-selected', r === row);
    clear(detail, h('p', {class: 'detail-empty'}, 'Loading ' + foodName(item.name) + '…'));
    addBtn.disabled = true;
    m.clearError();
    let food;
    try { food = (await read('foods.get', {food_id: item.id, version: item.version})).food; }
    catch (e) { clear(detail, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); return; }
    state.food = food;
    const amount = h('input', {type: 'number', step: 'any', class: 'amount-input', 'aria-label': 'Amount', value: String(food.serving.amount)});
    const unit = select(unitOptions(food), food.serving.unit, {'aria-label': 'Unit', class: 'unit-select'});
    const mealSel = select(MEALS.map(x => [x.id, x.name]), state.meal, {'aria-label': 'Meal', class: 'meal-select'});
    const grams = h('span', {class: 'grams'});
    const box = h('div', {class: 'preview-box'});
    const update = () => {
      const g = gramsOf(food, Number(amount.value), unit.value);
      grams.textContent = g === null ? '' : '= ' + num(g, 1) + ' g';
      clear(box, preview(food, g));
    };
    amount.addEventListener('input', update); unit.addEventListener('change', update);
    amount.addEventListener('input', () => { if (m.el.querySelector('.form-error')?.dataset.code === 'invalid_amount') m.clearError(); });
    mealSel.addEventListener('change', () => { state.meal = mealSel.value; remember(); });
    const src = food.kind === 'catalog' ? 'USDA FoodData Central · ' + (food.source ? food.source.dataset : 'catalog') + ' · ' + categoryName(food.category)
      : food.kind === 'custom' ? 'Custom food · ' + categoryName(food.category) + (food.version > 1 ? ' · version ' + food.version : '')
        : 'Recipe · ' + food.serving.label + ' of ' + num(food.serving.grams, 1) + ' g';
    clear(detail,
      h('div', {class: 'fd-head'}, icon(foodIcon(food), 'food-icon-lg'), h('div', {}, h('h3', {class: 'fd-name'}, foodName(food.name)), h('p', {class: 'fd-src'}, src))),
      h('div', {class: 'fd-form'}, field('Amount', amount), field('Unit', unit), field('Meal', mealSel), grams),
      box,
      food.missing && food.missing.length ? h('p', {class: 'fd-missing'}, food.missing.length + ' of ' + NUTRIENTS.length + ' nutrients are not reported for this food and show as n/a.') : null);
    update();
    addBtn.disabled = false; addBtn.removeAttribute('title');
    addBtn.onclickArgs = {amount, unit, mealSel};
    amount.focus();
  }

  async function add() {
    const food = state.food, {amount, unit, mealSel} = addBtn.onclickArgs;
    // An empty amount is the same mistake as 0: the same message, and nothing is sent.
    if (amount.value.trim() === '') { m.error({code: 'invalid_amount', message: ERRORS.invalid_amount}); amount.focus(); return; }
    await w.submit('entries.add', {date, meal: mealSel.value, food_id: food.id, food_version: food.version, amount: Number(amount.value), unit: unit.value}, async r => {
      m.close();
      toast('Added ' + foodName(r.entry.food.name) + ' to ' + mealName(r.entry.meal));
      await refresh();
    });
  }

  markTabs();
  input.focus();
  remember();
  if (state.query || filter) search(); else status.textContent = 'Type a food and press Search.';
  return m;
}
