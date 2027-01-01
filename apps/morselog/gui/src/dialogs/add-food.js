// Add Food: find a food by name, source, category or nutrient, choose it, and log an amount of it to a meal. The Meals tab
// logs a saved meal in one step. The search is kept in the page query (?add=food&q=…), so a reload reopens the same state.
// openPickFood is the same search for choosing a food for something else: an ingredient, a saved meal, a repeating item.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {setQuery} from '../router.js';
import {MEALS, NUTRIENTS, NUTRIENT, ERRORS, foodIcon, mealName, errorText, categoryName} from '../meta.js';
import {num, grouped, atLeast, foodName, isMass, dateMedium, mealWeight} from '../format.js';
import {foodSearch, starButton, sourceLabel, unitOptions, measureOf, weightLine, hasWeight, toQuery, TABS} from '../food-search.js';
import {nutrientTables, ofFood} from '../nutrition.js';
export {unitOptions, measureOf, weightLine, sourceLabel};

const MOST = 10000;      // the largest amount of a food the App takes, in any unit (src/units.cjs)
const PREVIEW = ['energy', 'protein', 'carbs', 'fat', 'fiber', 'sodium'];
// The nutrients of an amount of a food version (measureOf), for the live preview only.
export function preview(food, held, ids = PREVIEW) {
  return h('div', {class: 'preview', 'aria-live': 'polite'}, ids.map(id => {
    const n = NUTRIENT.get(id), stored = food.nutrients[id];
    const value = held === null ? null : stored === undefined ? undefined : stored * held.factor;
    return h('div', {class: 'preview-item preview-' + id}, h('span', {class: 'preview-label'}, n.name),
      h('strong', {class: 'preview-value'}, value === undefined ? 'n/a' : value === null ? '–' : atLeast((id === 'energy' ? grouped(value) : num(value, 1)) + ' ' + n.unit, food.lacking?.[id])));
  }));
}
export function aboutFood(food) {
  if (food.kind === 'custom') return 'Custom food · ' + categoryName(food.category) + (food.version > 1 ? ' · version ' + food.version : '');
  if (food.kind === 'recipe') return 'Recipe · ' + food.serving.label + ' of ' + num(food.serving.grams, 1) + ' g';
  return [fromUsda(food) ? 'USDA FoodData Central' : null, food.source ? food.source.dataset : null, categoryName(food.category)].filter(Boolean).join(' · ');
}
// A food with an FDC id comes from USDA; a restaurant's own item comes from the table its source names.
const fromUsda = food => !!food.source && food.source.fdc_id !== null;
// The name the source itself gives a catalog food, when it is not the short one shown above it.
export function sourceNameLine(food) {
  if (!food.source_name || foodName(food.source_name) === foodName(food.name)) return null;
  return h('p', {class: 'fd-src fd-source-name'}, (fromUsda(food) ? 'USDA' : food.source.dataset.split(' (')[0]) + ' name: ' + food.source_name);
}
// What a label value per 100 ml means for the grams shown.
export const volumeNote = per => (per === 'ml' ? h('p', {class: 'fd-missing'}, 'The label gives this product’s values by volume. Morselog counts 1 ml as 1 g.') : null);

// Why a restaurant food is counted in servings.
export const noWeightNote = food => (hasWeight(food) ? null : h('p', {class: 'form-note no-weight'}, 'The restaurant does not publish what a serving weighs, so this food is counted in servings.'));

// What the amount would do to the day's nutrition scores (morselog.reports.scores): each score as it stands and with the food
// added. Off until it is ticked; the day is then read once.
function scoreDetails(food, held, date) {
  const on = h('input', {type: 'checkbox'}), body = h('div', {class: 'score-details', 'aria-live': 'polite'});
  let day = null;
  // A nutrient's part of its target, 0 to 100, by the rule the App scores a day with.
  const part = (r, value) => { const aim = r.target ?? r.minimum, most = r.target === null ? r.maximum : r.target * 1.1; return (most !== null && value > most ? most / value : aim === null ? 1 : Math.min(1, value / aim)) * 100; };
  function draw() {
    const now = held();
    if (!on.checked || !day) return;
    const row = new Map(day.nutrients.map(r => [r.nutrient, r]));
    clear(body, h('ul', {}, day.scores.map(s => {
      const parts = s.nutrients.map(id => { const r = row.get(id), add = now && food.nutrients[id] !== undefined ? food.nutrients[id] * now.factor : null; return !r || (r.target === null && r.minimum === null && r.maximum === null) || (r.value === null && add === null) ? null : part(r, (r.value ?? 0) + (add ?? 0)); }).filter(x => x !== null);
      const then = now && parts.length ? Math.round(parts.reduce((a, x) => a + x, 0) / parts.length) : null;
      return h('li', {dataset: {score: s.id}}, h('span', {}, s.name), h('strong', {}, (s.score === null ? '–' : s.score + '%') + ' → ' + (then === null ? '–' : then + '%')));
    })), h('p', {class: 'form-note'}, 'Each score is the average part of its targets that the day reaches: now, and with this amount added.'));
  }
  on.addEventListener('change', async () => {
    if (!on.checked) { clear(body); return; }
    if (!day) { clear(body, h('p', {class: 'detail-empty'}, 'Loading…')); try { day = await read('reports.scores', date ? {date: date()} : {}); } catch (e) { clear(body, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); return; } }
    draw();
  });
  return {node: h('div', {class: 'score-box'}, h('label', {class: 'choice'}, on, 'Show score details'), body), draw};
}

// The chosen food: its name, an amount in one of its own units, any extra fields, and what that amount holds. `star: false`
// leaves out the favourite star; `between` goes above the full list of nutrients.
export function amountForm({food, item = {}, between, amount: startAmount, unit: startUnit, fields = [], star, onStar, date = null}) {
  const amount = h('input', {type: 'number', step: 'any', class: 'amount-input', 'aria-label': 'Amount', value: String(startAmount ?? food.serving.amount)});
  const unit = select(unitOptions(food), startUnit ?? food.serving.unit, {'aria-label': 'Unit', class: 'unit-select'});
  const grams = h('span', {class: 'grams'}), box = h('div', {class: 'preview-box'}), all = h('div', {class: 'all-box'});
  const details = h('details', {class: 'fd-all'}, h('summary', {}, 'All nutrients in this amount'), all);
  const now = () => measureOf(food, Number(amount.value), unit.value), scores = scoreDetails(food, () => now(), date);
  const update = () => {
    const held = now();
    grams.textContent = weightLine(held);
    clear(box, preview(food, held));
    if (details.open) clear(all, nutrientTables(ofFood(food, held)));
    scores.draw();
  };
  for (const [el, ev] of [[amount, 'input'], [unit, 'change'], [details, 'toggle']]) el.addEventListener(ev, update);
  const node = h('div', {class: 'fd'},
    h('div', {class: 'fd-head'}, icon(foodIcon(food), 'food-icon-lg'), h('div', {class: 'fd-titles'}, h('h3', {class: 'fd-name'}, foodName(food.name)), h('p', {class: 'fd-src'}, aboutFood(food)), sourceNameLine(food)),
      star === false ? null : starButton({id: food.id, name: foodName(food.name), favorite: item.favorite, write: star, onchange: onStar})),
    h('div', {class: 'fd-form'}, field('Amount', amount), field('Unit', unit), fields, grams), noWeightNote(food), box, between, details, scores.node, volumeNote(item.per),
    food.missing && food.missing.length ? h('p', {class: 'fd-missing'}, food.missing.length + ' of ' + NUTRIENTS.length + ' nutrients are not reported for ' + (food.kind === 'recipe' ? 'any ingredient' : 'this food') + ' and show as n/a.') : null);
  update();
  // An empty amount is the same mistake as 0: the same message, and nothing is sent.
  const ok = m => { if (amount.value.trim() !== '') return true; m.error({code: 'invalid_amount', message: ERRORS.invalid_amount}); amount.focus(); return false; };
  return {node, amount, unit, ok, value: () => ({food_id: food.id, food_version: food.version, amount: Number(amount.value), unit: unit.value}), held: now};
}

// The search on top and the chosen food below it. setAction(run) turns the main button on.
function chooser(m, {state, tabs, remember, hint, chosen, chosenMeal}) {
  const detail = h('div', {class: 'food-detail'}, h('p', {class: 'detail-empty'}, hint));
  let latest = 0;
  async function load(name, get, show) {
    const my = ++latest;
    clear(detail, h('p', {class: 'detail-empty'}, 'Loading ' + name + '…'));
    m.action(null); m.clearError();
    m.el.classList.add('has-choice');      // the results give room to the chosen food
    try { const x = await get(); if (my === latest) show(x); }
    catch (e) { if (my === latest) clear(detail, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); }
  }
  const choose = item => load(foodName(item.name || 'the food'), async () => (await read('foods.get', {food_id: item.id, ...(item.version ? {version: item.version} : {})})).food,
    food => { chosen(food, item, detail); detail.scrollIntoView({block: 'nearest'}); });
  // A new search or another tab leaves the last message behind.
  const search = foodSearch({tabs, state, remember: () => { m.clearError(); if (remember) remember(); }, onPick: choose,
    onMeal: x => load(x.name, async () => (await read('meals.get', {meal_id: x.id})).meal, meal => { chosenMeal(meal, detail); detail.scrollIntoView({block: 'nearest'}); })});
  m.body.append(search.el, detail);
  return {search, choose, detail};
}
function dialog(title, subtitle, button) {
  const m = modal({title, cls: 'modal-food', subtitle});
  let run = null;
  const main = h('button', {type: 'button', class: 'btn btn-primary', onclick: () => run && run()}, button);
  m.action = fn => { run = fn; main.disabled = !fn; main.title = fn ? '' : 'Choose a food first'; };
  m.action(null);
  return {m, main};
}

// `food` ({id, name}) opens the dialog with that food chosen, in `amount` and `unit` when given; `pickDate` adds a date field, for pages that are
// not a day; `groups` holds the names of renamed meals (settings.diary.groups).
export function openAddFood({date, meal, refresh, query = '', scope = 'all', category, filter = null, more = false, food = null, amount, unit, pickDate = false, groups = {}}) {
  if (document.querySelector('dialog.modal-food')) return;
  const {m, main} = dialog('Add Food to Diary', pickDate ? null : dateMedium(date), 'ADD TO DIARY');
  const state = {query, scope, filter, more: !!more, category: category ?? new URLSearchParams(location.search).get('cat') ?? '', meal: MEALS.some(x => x.id === meal) ? meal : 'breakfast'};
  const w = writer(m, {reload: () => refresh()});
  const syncUrl = location.pathname.startsWith('/diary') && !food;       // other pages keep their own query
  const remember = () => { if (syncUrl) setQuery({add: 'food', meal: state.meal, ...toQuery(state)}); };
  m.onclose = () => { if (syncUrl) setQuery({}); };
  const day = pickDate ? h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', value: date, required: true}) : null, dayField = day ? field('Date', day) : null, on = () => (day ? day.value : date);
  const timeEaten = h('input', {type: 'time', class: 'time-input', 'aria-label': 'Time eaten, optional'});
  const nameOf = id => groups[id] || mealName(id);
  const mealSelect = () => {
    const el = select(MEALS.map(x => [x.id, nameOf(x.id)]), state.meal, {'aria-label': 'Meal', class: 'meal-select'});
    el.addEventListener('change', () => { state.meal = el.value; remember(); });
    return el;
  };
  const c = chooser(m, {state, tabs: TABS, remember, hint: 'Search, then choose a food to see its nutrition and add it to your diary.',
    chosen(x, item, detail) {
      // Marking a favourite is this dialog's own change, so its form moves to the new version with it.
      const form = amountForm({food: x, item, ...(item === food ? {amount, unit} : {}), fields: [field('Meal', mealSelect()), dayField, field('Time eaten', timeEaten)], onStar: () => w.form.rebase(), date: on});
      form.amount.addEventListener('input', () => { if (m.el.querySelector('.form-error')?.dataset.code === 'invalid_amount') m.clearError(); });
      clear(detail, form.node);
      m.action(() => form.ok(m) && w.submit('entries.add', {date: on(), meal: state.meal, ...form.value(), ...(timeEaten.value ? {time: timeEaten.value} : {})}, async r => {
        m.close();
        toast('Added ' + foodName(r.entry.food.name) + ' to ' + nameOf(r.entry.meal) + (day ? ', ' + dateMedium(r.entry.date) : ''));
        await refresh();
      }));
      form.amount.focus();
    },
    chosenMeal(x, detail) {
      const times = h('input', {type: 'number', step: 'any', min: '0', class: 'amount-input', 'aria-label': 'Times', value: '1'}), sum = h('span', {class: 'grams'});
      const update = () => { const n = Number(times.value); sum.textContent = n > 0 ? (x.grams === null ? '' : '= ' + mealWeight(x.grams, n) + ', ') + grouped(x.energy * n) + ' kcal' + (x.grams === null ? ', ' + mealWeight(null) : '') : ''; };
      times.addEventListener('input', update); update();
      clear(detail, h('div', {class: 'fd-head'}, icon('saved-meal', 'food-icon-lg'), h('div', {class: 'fd-titles'}, h('h3', {class: 'fd-name'}, x.name), h('p', {class: 'fd-src'}, 'Saved meal · each food is logged as its own entry'))),
        h('div', {class: 'fd-form'}, field('Times', times), field('Meal', mealSelect()), dayField, sum),
        h('ul', {class: 'meal-foods'}, x.items.map(i => h('li', {}, h('span', {}, foodName(i.food.name)), h('span', {class: 'muted'}, num(i.amount, 2) + (isMass(i.unit) ? ' ' : ' × ') + i.unit + ' · ' + (i.energy === null ? 'n/a' : grouped(i.energy) + ' kcal'))))));
      m.action(() => w.submit('meals.log', {meal_id: x.id, date: on(), meal: state.meal, times: Number(times.value)}, async r => {
        m.close();
        toast('Added ' + x.name + ' (' + r.entries.length + (r.entries.length === 1 ? ' food' : ' foods') + ') to ' + nameOf(state.meal));
        await refresh();
      }));
      times.focus();
    }});
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), main);
  remember();
  if (food) c.choose(food); else { c.search.input.focus(); if (state.query || state.filter || state.category || state.scope !== 'all') c.search.search(); }
  return m;
}

// Choose a food and an amount. onPick({food, item, amount, unit}) gets it; with `many` the dialog stays open for more. A recipe
// is sized by the weight of its ingredients, so with `weighed` a food without a published weight cannot be chosen.
export function openPickFood({title, button, many = false, exclude, weighed = false, onPick, star}) {
  if (document.querySelector('dialog.modal-food')) return;
  const {m, main} = dialog(title, many ? 'Add as many as you need, then press DONE.' : null, button);
  const state = {query: '', scope: 'all', category: '', filter: null, more: false}, added = h('span', {class: 'picked', role: 'status'});
  let count = 0;
  const c = chooser(m, {state, tabs: TABS.filter(t => t[0] !== 'meals'), hint: 'Search, then choose a food and its amount.',
    chosen(x, item, detail) {
      if (x.id === exclude) { clear(detail, h('p', {class: 'inline-error', dataset: {code: 'recipe_cycle'}}, 'A recipe cannot contain itself. Choose another food.')); return; }
      if (weighed && !hasWeight(x)) { clear(detail, h('p', {class: 'inline-error', dataset: {code: 'no_conversion'}}, foodName(x.name) + ' has no published weight, so a recipe cannot use it. Choose another food, or log it in the diary by the serving.')); return; }
      const form = amountForm({food: x, item, star});
      clear(detail, form.node);
      m.action(() => {
        if (!form.ok(m)) return;
        // The App refuses such an amount when the recipe or meal is saved; say it here, next to the amount.
        if (form.held() === null || Number(form.amount.value) > MOST) { m.error({code: 'invalid_amount', message: ERRORS.invalid_amount}); form.amount.focus(); return; }
        onPick({food: x, item, amount: Number(form.amount.value), unit: form.unit.value});
        if (!many) { m.close(); return; }
        m.clearError();
        count++;
        added.textContent = count + ' added, last ' + foodName(x.name);
        clear(detail, h('p', {class: 'detail-empty'}, 'Added ' + foodName(x.name) + '. Search for the next one, or press DONE.'));
        m.action(null);
        m.el.classList.remove('has-choice');
        c.search.input.select(); c.search.input.focus();
      });
      form.amount.focus();
    }});
  m.foot.append(added, h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, many ? 'DONE' : 'CANCEL'), main);
  c.search.input.focus();
  return m;
}
