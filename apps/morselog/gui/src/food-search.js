// Searching for a food, shared by the Add Food dialog, the ingredient picker and the Search Foods page: the words, the
// source tabs, a category and one nutrient filter, and the results with their source. A search shows the first 20
// matches; "Show more" asks again for the first 50, the most morselog.foods.search returns.
import {openAnswer} from './dialogs/answer.js';
import {h, icon, clear} from './dom.js';
import {read, writeForm} from './bridge.js';
import {select, toast} from './dialog.js';
import {NUTRIENTS, NUTRIENT, CATEGORIES, foodIcon, errorText} from './meta.js';
import {num, grouped, foodName, isMass, massGrams, sized} from './format.js';

// [address value, label]. `catalog`, the older address of Common Foods, still opens it.
export const TABS = [['all', 'All'], ['favorites', 'Favorites'], ['common', 'Common Foods'], ['beverages', 'Beverages'], ['supplements', 'Supplements'], ['branded', 'Brands'],
  ['restaurant', 'Restaurants'],  ['custom', 'Custom'], ['meals', 'Meals'], ['recipes', 'Recipes']];
const OPS = [['lt', 'less than'], ['lte', 'at most'], ['gt', 'more than'], ['gte', 'at least']];
const FIRST = 20, MOST = 50;
export const sourceArgs = scope => (['all', 'custom', 'recipes'].includes(scope) ? {scope} : {source: scope});

// The Source cell: whose the food is, or the part of USDA FoodData Central it comes from, so near-identical names can be
// told apart.
export function sourceLabel(item) {
  if (item.kind === 'custom') return ['Custom', 'source-custom'];
  if (item.kind === 'recipe') return ['Recipe', 'source-recipe'];
  if (item.source_group === 'restaurant') return ['Restaurant', 'source-brand'];
  const s = item.source || {}, ds = String(s.dataset || s.release || item.release || '');
  if (/foundation/i.test(ds)) return ['USDA Foundation', 'source-usda'];
  if (/sr[ _-]?legacy/i.test(ds)) return ['USDA SR Legacy', 'source-usda'];
  if (/survey/i.test(ds)) return ['USDA Survey', 'source-usda'];
  if (/branded/i.test(ds)) return ['USDA Branded', 'source-brand'];
  return ['USDA FDC', 'source-usda'];
}
// A food without its dataset (an ingredient, a repeating item): only whose it is.
export const kindLabel = food => ({custom: ['Custom', 'source-custom'], recipe: ['Recipe', 'source-recipe']})[food.kind] || (food.id.startsWith('rst-') ? ['Restaurant', 'source-brand'] : ['USDA', 'source-usda']);
export const sourceBadge = ([text, cls]) => h('span', {class: 'source ' + cls}, text);

// A restaurant food may have no published weight. Its one portion, the serving, then has none, its values are for one serving,
// and it is measured in servings only.
export const hasWeight = food => food.portions.every(p => p.grams !== null);
export function unitOptions(food) {
  const units = food.units || [...(hasWeight(food) ? ['g', 'kg', 'oz', 'lb'] : []), ...food.portions.map(p => p.label)];
  return units.map(u => {
    const p = isMass(u) ? null : food.portions.find(x => x.label === u);
    return [u, p && p.grams !== null && u !== 'ml' ? sized(u) + ' (' + num(p.grams, 1) + ' g)' : sized(u)];
  });
}
// An amount of a food as {grams, factor}, like the App's own units.measure: what it weighs (null without a published weight)
// and how many times it holds the food's stored values. Null for an amount or a unit the food does not take.
export function measureOf(food, amount, unit) {
  if (!(amount > 0)) return null;
  const p = isMass(unit) ? {grams: massGrams(unit)} : food.portions.find(x => x.label === unit);
  if (!p || (isMass(unit) && !hasWeight(food))) return null;
  return p.grams === null ? {grams: null, factor: amount} : {grams: amount * p.grams, factor: amount * p.grams / 100};
}
// "= 468 g", or that there is no weight to show.
export const weightLine = held => (held === null ? '' : held.grams === null ? 'Weight not listed' : '= ' + num(held.grams, 1) + ' g');

// A star that marks or unmarks the food as a favourite at once. `write` sends it through the form of the page or dialog
// around it, so that form moves on with the change; without one the star is a small form of its own.
export function starButton({id, name, favorite, write = args => writeForm().submit('favorites.set', args), onchange}) {
  let on = !!favorite;
  const img = icon(on ? 'star-on' : 'star'), b = h('button', {type: 'button', class: 'icon-btn star-btn'}, img);
  const draw = () => { img.src = '/icons/' + (on ? 'star-on' : 'star') + '.svg'; b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', (on ? 'Remove from' : 'Add to') + ' favorites'); b.title = b.getAttribute('aria-label'); };
  b.addEventListener('click', async () => {
    b.disabled = true;
    try {
      if (!await write({food_id: id, favorite: !on})) { toast('The favorite was not changed'); return; }
      on = !on;
      toast(on ? 'Added ' + name + ' to favorites' : 'Removed ' + name + ' from favorites');
      if (onchange) onchange(on);
    } catch (e) { toast(errorText(e)); } finally { b.disabled = false; draw(); b.focus(); }
  });
  draw();
  return b;
}

// foodSearch({tabs, state, remember, onPick, onMeal, label}) -> {el, input, search, fresh, tbody}
// `state` holds {query, scope, category, filter: {nutrient, op, value, per} | null, more}; `remember` runs after each change.
export function foodSearch({tabs = TABS, state, remember = () => {}, onPick, onMeal, start = 'Type a food and press Search.'}) {
  if (state.scope === 'catalog') state.scope = 'common';
  if (!tabs.some(t => t[0] === state.scope)) state.scope = 'all';
  let seq = 0;
  const input = h('input', {type: 'search', class: 'search-input', placeholder: 'Food or recipe name…', 'aria-label': 'Search foods', value: state.query, autocomplete: 'off'});
  const form = h('form', {class: 'search-row', role: 'search', onsubmit: ev => { ev.preventDefault(); fresh(); }},
    h('span', {class: 'search-box'}, icon('search', 'icon search-icon'), input), h('button', {type: 'submit', class: 'btn btn-text search-btn'}, 'SEARCH'));
  const note = h('p', {class: 'food-note', hidden: true}, 'Protein powders, nutrition shakes and electrolyte mixes. This list has no vitamin or mineral pills: enter one from its label as a custom food.');
  const tabRow = h('div', {class: 'tabs food-tabs', role: 'tablist', 'aria-label': 'Food sources'}, tabs.map(([id, label]) =>
    h('button', {type: 'button', role: 'tab', class: 'tab', dataset: {scope: id}, onclick: () => { state.scope = id; mark(); fresh(); }}, label)));
  const mark = () => {
    for (const t of tabRow.children) t.setAttribute('aria-selected', String(t.dataset.scope === state.scope));
    filters.hidden = state.scope === 'meals';
    note.hidden = state.scope !== 'supplements';
  };

  const f = state.filter;
  const cat = select([['', 'Any category'], ...CATEGORIES.map(c => [c.id, c.name])], state.category || '', {'aria-label': 'Category', class: 'f-category'});
  const fNut = select([['', 'No nutrient filter'], ...NUTRIENTS.map(n => [n.id, n.name])], f ? f.nutrient : '', {'aria-label': 'Filter nutrient', class: 'f-nutrient'});
  const fOp = select(OPS, f ? f.op : 'lt', {'aria-label': 'Filter comparison', class: 'f-op'});
  const fVal = h('input', {type: 'number', step: 'any', class: 'f-value', 'aria-label': 'Filter amount', value: f ? f.value : ''});
  const fUnit = h('span', {class: 'f-unit'});
  const fPer = select([['serving', 'per serving'], ['100g', 'per 100 g']], f ? f.per : 'serving', {'aria-label': 'Filter basis', class: 'f-per'});
  const more = h('span', {class: 'filter-more'}, fOp, fVal, fUnit, fPer);
  // A filter without its amount: said here, by the filter; the results stay as they are.
  const fNote = h('p', {class: 'inline-error filter-note', role: 'alert', hidden: true}, 'Enter an amount for the nutrient filter, or clear it.');
  const lacks = yes => { fNote.hidden = !yes; if (yes) fVal.setAttribute('aria-invalid', 'true'); else fVal.removeAttribute('aria-invalid'); };
  fVal.addEventListener('input', () => lacks(false));
  const syncFilter = () => { lacks(false); more.hidden = !fNut.value; fUnit.textContent = fNut.value ? NUTRIENT.get(fNut.value).unit : ''; };
  fNut.addEventListener('change', () => { syncFilter(); if (fNut.value) fVal.focus(); });
  cat.addEventListener('change', () => fresh());
  const filters = h('div', {class: 'filter-row'}, cat, h('span', {class: 'filter-label'}, 'Nutrient filter'), fNut, more,
    h('button', {type: 'button', class: 'btn btn-small', onclick: () => fresh()}, 'Apply'),
    h('button', {type: 'button', class: 'link-btn', onclick: () => { fNut.value = ''; fVal.value = ''; cat.value = ''; syncFilter(); fresh(); }}, 'Clear'),
    h('button', {type: 'button', class: 'link-btn f-language', 'aria-label': 'Language of the foods: English', onclick: () => openAnswer('translation')}, 'Language: English'), fNote);
  syncFilter();

  const tbody = h('tbody', {}), status = h('p', {class: 'results-status', role: 'status'}, start);
  const moreBtn = h('button', {type: 'button', class: 'link-btn more-btn', hidden: true, onclick: () => { state.more = true; search(); }}, 'Show more');
  const results = h('div', {class: 'results-block'}, h('div', {class: 'results-wrap'}, h('table', {class: 'results'},
    h('thead', {}, h('tr', {}, h('th', {class: 'r-desc'}, 'Description'), h('th', {class: 'r-src'}, 'Source'))), tbody)),
  h('div', {class: 'results-foot'}, status, moreBtn));
  const el = h('div', {class: 'food-search'}, form, tabRow, note, filters, results);
  mark();

  function row(id, name, title, iconName, source, pick, starred) {
    const r = h('tr', {class: 'result', tabindex: '0', dataset: {foodId: id}, 'aria-label': name});
    const go = () => { for (const x of tbody.children) x.classList.toggle('is-selected', x === r); pick(r); };
    r.addEventListener('click', go);
    r.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); go(); } });
    r.append(h('td', {class: 'r-desc'}, h('span', {class: 'r-name'}, icon(iconName, 'food-icon'), h('span', {title}, name),
      starred ? icon('star-on', 'icon r-star', 'Favorite') : null)), h('td', {class: 'r-src'}, sourceBadge(source)));
    return r;
  }
  // A new search (SEARCH, a tab, a category, Apply or Clear) shows the first 20 again.
  function fresh() { state.more = false; return search(); }

  async function search() {
    state.query = input.value.trim();
    state.category = cat.value;
    state.filter = fNut.value ? {nutrient: fNut.value, op: fOp.value, value: fVal.value, per: fPer.value} : null;
    remember();
    const gap = state.scope !== 'meals' && !!fNut.value && fVal.value === '';
    lacks(gap);
    if (gap) { fVal.focus(); return; }
    delete status.dataset.code;
    const limit = state.more ? MOST : FIRST, my = ++seq, host = el.closest('dialog') || el;
    status.textContent = 'Searching…'; moreBtn.hidden = true;
    host.setAttribute('aria-busy', 'true');
    try {
      if (state.scope === 'meals') {
        const {meals} = await read('meals.list', state.query ? {query: state.query} : {});
        if (my !== seq) return;
        clear(tbody, meals.map(m => row(m.id, m.name, m.name, 'saved-meal', ['Meal, ' + m.item_count + (m.item_count === 1 ? ' food' : ' foods'), 'source-recipe'], () => onMeal(m))));
        status.textContent = meals.length ? meals.length + (meals.length === 1 ? ' saved meal' : ' saved meals') : state.query ? 'No saved meals match this search.' : 'There are no saved meals to log. Build one under Foods, Custom Meals.';
        return;
      }
      const args = {query: state.query, ...sourceArgs(state.scope), limit};
      if (state.category) args.category = state.category;
      if (fNut.value) args.filters = [{nutrient: fNut.value, op: fOp.value, value: Number(fVal.value), per: fPer.value}];
      const r = await read('foods.search', args);
      if (my !== seq) return;
      clear(tbody, r.items.map(item => row(item.id, foodName(item.name), item.source_name || item.name, foodIcon(item), sourceLabel(item), tr => onPick(item, tr), item.favorite)));
      const shown = 'Showing ' + r.items.length + ' of ' + grouped(r.total) + (r.total === 1 ? ' match' : ' matches');
      status.textContent = !r.total ? (state.scope === 'favorites' && !state.query && !args.filters && !args.category ? 'No favorites. Choose a food and press its star to keep it here.' : 'No foods match this search.')
        : r.total > r.items.length && limit === MOST ? shown + '. Only the first ' + r.items.length + ' are listed; type more of the name to narrow the list.' : shown;
      moreBtn.hidden = !(r.total > r.items.length && limit < MOST);
      moreBtn.textContent = 'Show more (up to ' + Math.min(r.total, MOST) + ')';
    } catch (e) {
      if (my !== seq) return;
      clear(tbody);
      status.textContent = errorText(e); status.dataset.code = e.code || 'error';
    } finally { if (my === seq) host.setAttribute('aria-busy', 'false'); }
  }
  return {el, input, search, fresh, tbody};
}

// The search kept in the page query, and read back from it.
export function toQuery(state) {
  const f = state.filter;
  return {q: state.query, scope: state.scope !== 'all' ? state.scope : '', cat: state.category || '', ...(f ? {fn: f.nutrient, fop: f.op, fv: f.value, fper: f.per} : {}), more: state.more ? '1' : ''};
}
export function fromQuery(q) {
  return {query: q.get('q') || '', scope: q.get('scope') || 'all', category: q.get('cat') || '', more: q.get('more') === '1',
    filter: q.get('fn') && NUTRIENT.has(q.get('fn')) ? {nutrient: q.get('fn'), op: q.get('fop') || 'lt', value: q.get('fv') || '', per: q.get('fper') || 'serving'} : null};
}
