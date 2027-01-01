// Three ways to look for a food: Suggest Food (/foods/suggest?date=…) for what a day still lacks, Ask the Oracle
// (/foods/finder) for the foods that hold most or least of one nutrient, and Search Foods (/foods/search) with the full
// details of any food. Each keeps its choices in the query, so a link or a reload shows the same.
import {h, icon, link, clear} from '../dom.js';
import {read} from '../bridge.js';
import {bar} from '../charts.js';
import {field, select} from '../dialog.js';
import {NUTRIENTS, NUTRIENT, CATEGORIES, categoryName, foodIcon, nutrientName, nutrientUnit, errorText} from '../meta.js';
import {num, grouped, foodName, portionText, dateMedium, isDate} from '../format.js';
import {foodSearch, starButton, sourceBadge, sourceLabel, toQuery, fromQuery, TABS} from '../food-search.js';
import {amountForm, openAddFood} from '../dialogs/add-food.js';
import {openRepeat} from '../dialogs/repeat.js';
import {factsLabel, ofFood} from '../nutrition.js';
import {helpMark} from '../dialogs/answer.js';

const SOURCES = [['common', 'Common foods'], ['branded', 'Branded foods'], ['restaurant', 'Restaurant foods'], ['custom', 'Your custom foods'], ['recipes', 'Your recipes'], ['favorites', 'Your favorites']];
const CATEGORY_OPTIONS = [['', 'Any category'], ...CATEGORIES.map(c => [c.id, c.name])];
const one = (list, value, fallback) => (list.some(([v]) => v === value) ? value : fallback);
const amountOf = (id, v) => (id === 'energy' ? grouped(v) : num(v, 1)) + ' ' + nutrientUnit(id);
// Another choice shows the first foods of its list again.
const goWith = (ctx, path) => changes => ctx.change(path, {more: '', ...changes});
const picker = (label, options, value, onchange) => { const el = select(options, value, {'aria-label': label}); el.addEventListener('change', () => onchange(el.value)); return field(label, el); };
const servingText = s => (s.unit === 'g' ? s.label : portionText(s));
const detailLink = f => link('/foods/search?food=' + f.id, {class: 'ff-name', title: f.name}, foodName(f.name));

// ---- Suggest Food ----
export async function suggestPage(ctx) {
  const q = ctx.query, source = one(SOURCES, q.get('source'), 'common'), category = one(CATEGORY_OPTIONS, q.get('cat'), ''), focus = NUTRIENT.has(q.get('n')) ? q.get('n') : '';
  const r = await read('foods.suggest', {...(isDate(q.get('date')) ? {date: q.get('date')} : {}), source, ...(category ? {category} : {}), limit: 12});
  // Focusing on one gap is a second question to the App, with only that nutrient.
  const foods = focus ? (await read('foods.suggest', {date: r.date, source, ...(category ? {category} : {}), nutrients: [focus], limit: 12})).foods : r.foods;
  const go = goWith(ctx, '/foods/suggest'), refresh = () => ctx.refresh();
  const day = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Day', value: r.date, required: true});
  day.addEventListener('change', () => { if (isDate(day.value)) go({date: day.value}); });
  const near = r.limits.filter(x => x.left <= x.maximum * 0.25).sort((a, b) => a.left / a.maximum - b.left / b.maximum);
  const card = f => h('li', {class: 'suggestion', dataset: {foodId: f.id}}, icon(foodIcon(f), 'food-icon-lg'),
    h('div', {class: 'sg-main'}, h('p', {class: 'sg-title'}, detailLink(f), ' ', sourceBadge(sourceLabel(f))), h('p', {class: 'sg-serving'}, servingText(f.serving) + ' · ' + grouped(f.energy_per_serving) + ' kcal'), h('p', {class: 'sg-reason'}, 'Of what is still missing, one serving gives'),
      h('ul', {class: 'sg-closes'}, f.closes.slice(0, 8).map(c => h('li', {title: num(c.amount, 2) + ' ' + nutrientUnit(c.nutrient)}, nutrientName(c.nutrient) + ' ' + Math.round(c.share * 100) + '%'))),
      f.unknown.length ? h('p', {class: 'sg-unknown'}, 'Not reported for this food: ' + f.unknown.map(nutrientName).join(', ') + '.') : null,
      f.partial.length ? h('p', {class: 'sg-unknown'}, 'Reported by some of its ingredients only: ' + f.partial.map(nutrientName).join(', ') + '.') : null),
    h('button', {type: 'button', class: 'btn btn-small', 'aria-label': 'Add ' + foodName(f.name) + ' to the diary', onclick: () => openAddFood({date: r.date, food: f, refresh})}, 'Add'));
  const node = h('div', {class: 'finder-page'}, h('h1', {class: 'page-title'}, 'Suggest Food', helpMark('suggest', 'Suggest Food')), h('p', {class: 'page-desc'}, 'Foods that bring this day closer to its nutrient minimums, one serving at a time, without passing a maximum.'),
    h('div', {class: 'ff-grid'},
      h('section', {class: 'card', 'aria-label': 'Suggestions'}, h('div', {class: 'ff-controls'}, field('Day', day), picker('Look in', SOURCES, source, v => go({source: v === 'common' ? '' : v})), picker('Category', CATEGORY_OPTIONS, category, v => go({cat: v}))),
        focus ? h('p', {class: 'banner banner-info'}, h('span', {}, 'Showing foods for ', h('strong', {}, nutrientName(focus)), ' only.'), h('button', {type: 'button', class: 'link-btn', onclick: () => go({n: ''})}, 'Show all gaps')) : null,
        foods.length ? h('ul', {class: 'suggestions'}, foods.map(card)) : h('p', {class: 'detail-empty ff-empty'}, r.gaps.length ? 'No food here fits what is left of this day. Try another source or category.' : 'This day meets every minimum already.')),
      h('div', {class: 'ff-side'},
        h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Still missing'), h('p', {class: 'card-desc'}, r.energy_left === null ? 'No energy target is set.' : r.energy_left >= 0 ? grouped(r.energy_left) + ' kcal are left for ' + dateMedium(r.date) + '.' : 'This day is ' + grouped(-r.energy_left) + ' kcal over its energy target, so only small foods are suggested.'),
          r.gaps.length ? h('ul', {class: 'gap-list'}, r.gaps.map(g => h('li', {}, h('button', {type: 'button', class: 'gap', 'aria-pressed': String(g.nutrient === focus), onclick: () => go({n: g.nutrient === focus ? '' : g.nutrient})},
            h('span', {class: 'gap-line'}, h('strong', {}, nutrientName(g.nutrient)), h('span', {}, num(g.total, 1) + ' / ' + amountOf(g.nutrient, g.minimum))), bar(g.total / g.minimum, 'fill-accent'))))) : h('p', {class: 'detail-empty'}, 'Nothing: every minimum is met.')),
        near.length ? h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Little room left'), h('ul', {class: 'gap-list'}, near.map(x => h('li', {class: 'gap-line'}, h('strong', {}, nutrientName(x.nutrient)), h('span', {}, x.left > 0 ? amountOf(x.nutrient, x.left) + ' left of ' + amountOf(x.nutrient, x.maximum) : 'maximum of ' + amountOf(x.nutrient, x.maximum) + ' reached'))))) : null)));
  return {title: 'Suggest Food', node};
}

// ---- Ask the Oracle ----
const PER = [['100g', '100 g'], ['serving', 'one serving'], ['100kcal', '100 kcal']], ORDER = [['highest', 'Highest first'], ['lowest', 'Lowest first']];
export async function finderPage(ctx) {
  const q = ctx.query, n = NUTRIENT.has(q.get('n')) ? q.get('n') : 'fiber', per = one(PER, q.get('per'), '100g'), order = one(ORDER, q.get('order'), 'highest');
  const source = one(SOURCES, q.get('source'), 'common'), category = one(CATEGORY_OPTIONS, q.get('cat'), ''), words = (q.get('q') || '').trim(), all = q.get('more') === '1';
  const r = await read('foods.rank', {nutrient: n, per, order, source, ...(category ? {category} : {}), ...(words ? {query: words} : {}), limit: all ? 100 : 25});
  const go = goWith(ctx, '/foods/finder');
  const input = h('input', {type: 'search', class: 'text-input', 'aria-label': 'Name contains', value: words, placeholder: 'e.g. bread'}), top = Math.max(...r.foods.map(f => f.amount), 0);
  const today = async () => (await read('repeats.list', {})).date;
  const node = h('div', {class: 'finder-page'}, h('h1', {class: 'page-title'}, 'Ask the Oracle', helpMark('oracle', 'Ask the Oracle')), h('p', {class: 'page-desc'}, 'Pick a nutrient and see which foods hold the most of it, or the least.'),
    h('section', {class: 'card'},
      h('form', {class: 'ff-controls', role: 'search', onsubmit: ev => { ev.preventDefault(); go({q: input.value.trim()}); }}, picker('Nutrient', NUTRIENTS.map(x => [x.id, x.name]), n, v => go({n: v})), picker('Compare by', PER, per, v => go({per: v === '100g' ? '' : v})),
        picker('Order', ORDER, order, v => go({order: v === 'highest' ? '' : v})), picker('Look in', SOURCES, source, v => go({source: v === 'common' ? '' : v})), picker('Category', CATEGORY_OPTIONS, category, v => go({cat: v})), field('Name contains', input),
        h('button', {type: 'submit', class: 'btn'}, 'Find')),
      r.foods.length ? h('div', {class: 'table-scroll'}, h('table', {class: 'data-table finder-table'}, h('thead', {}, h('tr', {}, h('th', {class: 'num'}, '#'), h('th', {}, 'Food'), h('th', {class: 'num'}, nutrientName(n) + ' in ' + PER.find(p => p[0] === per)[1]), h('th', {class: 'ft-bar'}, h('span', {class: 'visually-hidden'}, 'Compared with the top food')), h('th', {class: 'ft-serving'}, 'Serving'), h('th', {class: 'fl-act'}, h('span', {class: 'visually-hidden'}, 'Add')))),
        h('tbody', {}, r.foods.map((f, i) => h('tr', {dataset: {foodId: f.id}}, h('td', {class: 'num ft-rank'}, String(i + 1)), h('td', {class: 'ft-food'}, detailLink(f), h('span', {class: 'row-sub'}, [f.category ? categoryName(f.category) : null, sourceLabel(f)[0]].filter(Boolean).join(' · '))),
          h('td', {class: 'num ft-amount', title: f.partial ? 'Some of its ingredients do not report it' : null}, (f.partial ? '≥ ' : '') + num(f.amount, 2) + ' ' + r.unit), h('td', {class: 'ft-bar'}, bar(top ? f.amount / top : 0, 'fill-accent')), h('td', {class: 'ft-serving'}, servingText(f.serving) + ', ' + grouped(f.energy_per_serving) + ' kcal'),
          h('td', {class: 'fl-act'}, h('button', {type: 'button', class: 'btn btn-small', 'aria-label': 'Add ' + foodName(f.name) + ' to the diary', onclick: async () => openAddFood({date: await today(), pickDate: true, food: f, refresh: () => ctx.refresh()})}, 'Add'))))))) : h('p', {class: 'detail-empty ff-empty'}, nothing(words, r.not_reported, nutrientName(n))),
      h('p', {class: 'list-foot'}, r.total ? 'Showing ' + r.foods.length + ' of ' + grouped(r.total) + (r.total === 1 ? ' food' : ' foods') + ' that report ' + nutrientName(n) + (r.not_reported ? '; ' + grouped(r.not_reported) + ' more do not report it' : '') + '. ' : '',
        !all && r.total > r.foods.length ? h('button', {type: 'button', class: 'link-btn', onclick: () => go({more: '1'})}, 'Show the first ' + Math.min(100, r.total)) : null)));
  return {title: 'Ask the Oracle', node};
}

// Why the list is empty: no food has the word in its name, or those that have it do not report the nutrient.
function nothing(words, silent, nutrient) {
  const all = silent === 1 ? 'The one food' : 'None of the ' + grouped(silent) + ' foods', where = words ? ' with “' + words + '” in ' + (silent === 1 ? 'its' : 'their') + ' name' : ' here';
  if (!silent) return (words ? 'No food here has “' + words + '” in its name. Try another word' : 'There is no food here. Try another category') + ', or look in another source.';
  return all + where + (silent === 1 ? ' does not report ' : ' reports ') + nutrient + '. Try another nutrient, or look in another source.';
}

// ---- Search Foods ----
export async function searchPage(ctx) {
  const state = {...fromQuery(ctx.query), food: ctx.query.get('food') || ''};
  // A chosen food is a step of its own: Back returns to the results. Another food takes its place.
  const remember = push => ctx.setQuery({...toQuery(state), food: state.food}, {push});
  const detail = h('section', {class: 'card fs-detail', 'aria-label': 'Food details'}, h('p', {class: 'detail-empty'}, 'Choose a food to see everything Morselog knows about it.'));
  let latest = 0;
  async function show(item, scroll) {
    const my = ++latest, first = !state.food;
    state.food = item.id; remember(first);
    clear(detail, h('p', {class: 'detail-empty'}, 'Loading…'));
    let food;
    try {
      food = (await read('foods.get', {food_id: item.id})).food;
      if (item.favorite === undefined) item = (await read('foods.search', {query: food.name, limit: 50})).items.find(i => i.id === item.id) || item;
    } catch (e) { if (my === latest) clear(detail, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, e.code === 'not_found' ? 'Morselog has no food with the ID “' + item.id + '”.' : errorText(e))); return; }
    if (my !== latest) return;
    const label = h('div', {}), form = amountForm({food, item, between: label, onStar: on => { item.favorite = on; }});
    const draw = () => {
      const held = form.held(), n = Number(form.amount.value), open = held !== null && held.grams === null;
      clear(label, factsLabel({title: 'Nutrition Facts', serving: held === null ? 'enter an amount' : open ? (n === 1 ? 'serving' : num(n, 2) + ' servings') : num(n, 2) + ' ' + form.unit.value + ' (' + num(held.grams, 1) + ' g)',
        amounts: ofFood(food, held), noWeight: open}));
    };
    form.amount.addEventListener('input', draw); form.unit.addEventListener('change', draw); draw();
    const own = food.kind === 'custom' ? '/foods/custom/' : food.kind === 'recipe' ? '/foods/recipes/' : null, today = async () => (await read('repeats.list', {})).date;
    const chosen = () => ({id: food.id, name: food.name, version: food.version, favorite: item.favorite, per: item.per});
    form.node.querySelector('.fd-all').open = true;
    clear(detail, form.node.querySelector('.fd-head'), h('div', {class: 'detail-actions fs-actions'},
      h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => openAddFood({date: await today(), pickDate: true, food: chosen(), amount: form.amount.value, unit: form.unit.value, refresh: () => {}})}, 'ADD TO DIARY'),
      h('button', {type: 'button', class: 'btn', onclick: async () => openRepeat({food, amount: form.amount.value, unit: form.unit.value, today: await today(), refresh: () => ctx.navigate('/foods/repeat')})}, 'Repeat…'),
      own ? link(own + food.id, {class: 'btn'}, food.kind === 'custom' ? 'Open custom food' : 'Open recipe') : null), form.node);
    if (scroll) detail.scrollIntoView({block: 'start'});
  }
  const search = foodSearch({tabs: TABS.filter(t => t[0] !== 'meals'), state, remember: () => remember(false), onPick: item => show(item, innerWidth <= 1120), start: 'Type a food and press Search, or open a tab to browse.'});
  const node = h('div', {class: 'finder-page search-page'}, h('h1', {class: 'page-title'}, 'Search Foods', helpMark('log-food', 'finding a food')), h('p', {class: 'page-desc'}, 'Look up any food, product, dish or recipe, with all its nutrients.'),
    h('div', {class: 'fs-grid'}, h('section', {class: 'card'}, search.el), detail));
  return {title: 'Search Foods', node, after() {
    if (state.query || state.filter || state.category || state.scope !== 'all') search.search(); else if (!state.food) search.input.focus();
    if (state.food) show({id: state.food}, false);
  }};
}
