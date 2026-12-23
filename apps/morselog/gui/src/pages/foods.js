// Custom Foods (/foods/custom, /foods/custom/<id>) and Custom Recipes (/foods/recipes, /foods/recipes/<id>).
// Lists come from morselog.foods.search (scope custom) and morselog.recipes.list; details from foods.get / recipes.get.
// Recipes are read-only in v1: creating and editing them comes in M2, and importing them is not offered. Each disabled
// control has its reason as its title and points at the visible line that states it.
import {h, icon, link, clear} from '../dom.js';
import {read, writeForm} from '../bridge.js';
import {toast, confirm} from '../dialog.js';
import {NUTRIENTS, NUTRIENT_GROUPS, nutrientName, nutrientUnit, categoryName, foodIcon, errorText, LATER, NOT_OFFERED} from '../meta.js';
import {num, grouped, foodName, instant, instantDay, unitText, portionText} from '../format.js';
import {openCustomFood} from '../dialogs/custom-food.js';

// Both lists are one morselog.foods.search call (scope custom or recipes) in the order the App returns: the latest
// change first (sort: recent) or by name (sort: name). The search box sends its words as the query.
const SORTS = [['recent', 'Last changed first'], ['name', 'Name, A to Z']];
const LIMIT = 50;
const sortOf = ctx => SORTS.some(([v]) => v === ctx.query.get('sort')) ? ctx.query.get('sort') : 'recent';

async function listRead(ctx, scope) {
  const q = (ctx.query.get('q') || '').trim(), sort = sortOf(ctx);
  const r = await read('foods.search', {query: q, scope, sort, limit: LIMIT});
  return {q, sort, items: r.items, total: r.total};
}

// The list layout of the reference: title and lead text, then a card with the actions, a rule, the search box on
// the left and the sort menu on the right, and the rows in a fixed-height box that scrolls. The words are Morselog's.
function listPage({title, desc, banner, actions, searchLabel, searchHint, ctx, q, sort, rows, foot, empty, listLabel}) {
  const input = h('input', {type: 'search', class: 'list-search-input', placeholder: searchHint, 'aria-label': searchLabel, value: q});
  const sortSel = h('select', {class: 'sort-select', 'aria-label': 'Sort order'}, SORTS.map(([v, label]) => h('option', {value: v}, label)));
  sortSel.value = sort;
  const go = (nq, ns) => {
    const p = new URLSearchParams();
    if (nq) p.set('q', nq);
    if (ns !== 'recent') p.set('sort', ns);
    ctx.navigate(location.pathname + (p.toString() ? '?' + p : ''));
  };
  sortSel.addEventListener('change', () => go(q, sortSel.value));
  return h('div', {class: 'list-page'},
    h('h1', {class: 'page-title'}, title), h('p', {class: 'page-desc'}, desc),
    banner,
    h('section', {class: 'card list-card'},
      h('div', {class: 'card-actions'}, actions),
      h('hr', {class: 'divider'}),
      h('div', {class: 'list-tools'},
        h('form', {class: 'list-search', role: 'search', onsubmit: ev => { ev.preventDefault(); go(input.value.trim(), sort); }},
          icon('search', 'icon search-icon'), input,
          q ? h('button', {type: 'button', class: 'link-btn', onclick: () => go('', sort)}, 'Clear') : null),
        sortSel),
      h('div', {class: 'list-box', role: 'list', 'aria-label': listLabel}, rows.length ? rows : h('p', {class: 'list-empty'}, q ? 'Nothing matches “' + q + '”.' : empty)),
      h('p', {class: 'list-foot'}, foot)));
}

// "37 custom foods", "Showing 50 of 61 custom foods", "2 custom foods match “wrap”".
function countText(total, shown, one, many, q) {
  const noun = total === 1 ? one : many;
  return (total > shown ? 'Showing ' + shown + ' of ' + total + ' ' + many : total + ' ' + noun) +
    (q ? (total === 1 ? ' matches' : ' match') + ' “' + q + '”' : '') + '.';
}

export async function customFoodsPage(ctx) {
  const {q, sort, items, total} = await listRead(ctx, 'custom');
  const rows = items.map(f => link('/foods/custom/' + f.id, {class: 'list-row', role: 'listitem', dataset: {foodId: f.id}},
    icon(foodIcon(f), 'food-icon'),
    h('span', {class: 'row-main'}, h('span', {class: 'row-name'}, f.name),
      h('span', {class: 'row-sub'}, portionText({label: f.serving.label, grams: f.serving.grams}) + ' · ' + grouped(f.energy_per_serving) + ' kcal · ' + categoryName(f.category)))));
  const node = listPage({ctx, q, sort, rows, title: 'Custom Foods', desc: 'Foods you typed in from a nutrition label, ready to log like any other.',
    actions: h('button', {type: 'button', class: 'btn btn-text', onclick: () => openCustomFood({refresh: () => ctx.refresh(), navigate: ctx.navigate})}, 'CREATE FOOD'),
    searchLabel: 'Search custom foods', searchHint: 'Find a custom food by name…', listLabel: 'Your custom foods',
    empty: 'You have no custom foods yet. Create one from a nutrition label.',
    foot: countText(total, items.length, 'custom food', 'custom foods', q) + ' Archived foods stay on the diary days they were logged on and are not listed.'});
  return {title: 'Custom Foods', node};
}

export async function recipesPage(ctx) {
  const {q, sort, items, total} = await listRead(ctx, 'recipes');
  const rows = items.map(x => link('/foods/recipes/' + x.id, {class: 'list-row', role: 'listitem', dataset: {recipeId: x.id}},
    icon('recipe', 'food-icon'),
    h('span', {class: 'row-main'}, h('span', {class: 'row-name'}, x.name),
      h('span', {class: 'row-sub'}, '1 serving (' + num(x.serving.grams, 1) + ' g) · ' + grouped(x.energy_per_serving) + ' kcal per serving' +
        (x.updated_at ? ' · updated ' + instantDay(x.updated_at) : '')))));
  const off = (label, why, note) => h('button', {type: 'button', class: 'btn btn-text', disabled: true, title: why, 'aria-describedby': note}, label);
  const node = listPage({ctx, q, sort, rows, title: 'Custom Recipes', desc: 'Dishes you make often, saved with their ingredients so one entry logs the lot.',
    banner: h('div', {class: 'banner banner-later'}, icon('recipe', 'icon banner-icon'),
      h('div', {}, h('strong', {class: 'banner-title', id: 'recipe-later'}, 'Creating and editing recipes: coming in a later version.'),
        h('p', {}, 'Your recipes open read-only: see each ingredient, the servings and the nutrition per serving, and log them from the diary.'),
        h('p', {class: 'banner-off', id: 'recipe-import-off'}, 'Importing recipes: not offered in Morselog.'))),
    actions: [off('CREATE RECIPE', LATER, 'recipe-later'), off('IMPORT RECIPE', NOT_OFFERED, 'recipe-import-off')],
    searchLabel: 'Search recipes', searchHint: 'Find a recipe by name…', listLabel: 'Your recipes',
    empty: 'You have no recipes yet.',
    foot: countText(total, items.length, 'recipe', 'recipes', q)});
  node.classList.add('recipes-page');
  return {title: 'Custom Recipes', node};
}

// ---- detail pages ----
function factsLabel({title, serving, perServing, missingCount}) {
  const v = id => perServing[id];
  const line = (id, label, cls = '') => h('div', {class: 'facts-line ' + cls}, h('span', {}, label || nutrientName(id)),
    h('span', {}, v(id) === null || v(id) === undefined ? 'n/a' : num(v(id), 1) + ' ' + nutrientUnit(id)));
  return h('section', {class: 'card facts-card', 'aria-label': 'Nutrition facts'},
    h('h2', {class: 'facts-title'}, title),
    h('p', {class: 'facts-serving'}, 'Serving size ', h('strong', {}, serving)),
    h('div', {class: 'facts-energy'}, h('span', {}, 'Energy'), h('strong', {}, v('energy') === null ? 'n/a' : grouped(v('energy')) + ' kcal')),
    line('fat', 'Total Fat', 'facts-major'), line('saturated', 'Saturated Fat', 'facts-sub'), line('trans', 'Trans Fat', 'facts-sub'),
    line('cholesterol', null, 'facts-major'), line('sodium', null, 'facts-major'),
    line('carbs', 'Total Carbohydrate', 'facts-major'), line('fiber', 'Dietary Fiber', 'facts-sub'), line('sugars', 'Total Sugars', 'facts-sub'),
    line('protein', null, 'facts-major'),
    line('vitamin_d'), line('calcium'), line('iron'), line('potassium'),
    missingCount ? h('p', {class: 'facts-note'}, missingCount + ' of ' + NUTRIENTS.length + ' nutrients are not reported and show as n/a; they are never counted as zero.') : null);
}
function allNutrients(perServing, per100) {
  return h('section', {class: 'card all-nutrients'}, h('h2', {class: 'card-title'}, 'All Nutrients'),
    h('table', {class: 'data-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Nutrient'), h('th', {class: 'num'}, 'Per serving'), per100 ? h('th', {class: 'num'}, 'Per 100 g') : null)),
      h('tbody', {}, NUTRIENT_GROUPS.flatMap(g => [h('tr', {class: 'group-row'}, h('th', {colspan: per100 ? 3 : 2}, g.name)),
        ...g.rows.filter(r => !r.derived).map(r => h('tr', {}, h('td', {class: r.indent ? 'indent-' + r.indent : ''}, nutrientName(r.id)),
          h('td', {class: 'num'}, perServing[r.id] === null || perServing[r.id] === undefined ? 'n/a' : num(perServing[r.id], 2) + ' ' + nutrientUnit(r.id)),
          per100 ? h('td', {class: 'num'}, per100[r.id] === undefined ? 'n/a' : num(per100[r.id], 2) + ' ' + nutrientUnit(r.id)) : null))]))));
}
function versionsCard(versions, latest) {
  return h('section', {class: 'card versions-card'}, h('h2', {class: 'card-title'}, 'Versions'),
    h('p', {class: 'card-desc'}, 'Each change makes a new version. Diary entries keep the version they were logged with.'),
    h('ol', {class: 'versions'}, versions.slice().reverse().map(v => h('li', {class: v.version === latest ? 'is-current' : ''},
      h('strong', {}, 'Version ' + v.version), ' · ', v.name, v.created_at ? ' · ' + instant(v.created_at) : '',
      v.servings ? ' · ' + v.servings + ' servings' : '', v.version === latest ? h('span', {class: 'badge badge-ok'}, 'current') : null))));
}

// An address whose food or recipe the App does not know: a page of its own under a real title, with the way back to
// its list. Any other failed read is the router's error page with Try again.
function missingPage({what, list, listName, nav, id}) {
  const title = what[0].toUpperCase() + what.slice(1) + ' not found';
  return {title: title + ' · ' + listName, nav, node: h('div', {class: 'page-plain page-missing', dataset: {code: 'not_found'}},
    icon('warning', 'icon big-icon'), h('h1', {class: 'page-title'}, title),
    h('p', {class: 'page-desc'}, 'Morselog has no ' + what + ' with the ID “' + id + '”. It may have been typed wrong, or the link is out of date.'),
    link(list, {class: 'btn btn-primary'}, icon('chevron-left', 'icon inline-icon'), 'Back to ' + listName))};
}
const missingFood = ctx => missingPage({what: 'custom food', list: '/foods/custom', listName: 'Custom Foods', nav: 'custom-foods', id: ctx.params.id});
const missingRecipe = ctx => missingPage({what: 'recipe', list: '/foods/recipes', listName: 'Custom Recipes', nav: 'recipes', id: ctx.params.id});

export async function customFoodPage(ctx) {
  let food;
  try { food = (await read('foods.get', {food_id: ctx.params.id})).food; }
  catch (e) { if (e.code === 'not_found') return missingFood(ctx); throw e; }
  if (food.kind !== 'custom') return missingFood(ctx);
  const per = {};
  for (const n of NUTRIENTS) per[n.id] = food.nutrients[n.id] === undefined ? null : food.nutrients[n.id] * food.serving.grams / 100;
  const archived = food.status === 'archived';
  const form = writeForm();
  const err = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const archive = async () => {
    if (!await confirm({title: 'Archive ' + food.name + '?', text: 'It stays on the diary days it was logged on, but it can no longer be logged, copied or changed.', yes: 'Archive', danger: true})) return;
    err.hidden = true;
    try { await form.submit('foods.archive_custom', {food_id: food.id}); toast('Archived ' + food.name); await ctx.refresh(); }
    catch (e) {
      err.hidden = false; err.dataset.code = e.code || 'error';
      clear(err, errorText(e), e.code === 'stale_version' ? ' ' : null,
        e.code === 'stale_version' ? h('button', {type: 'button', class: 'link-btn', onclick: () => ctx.refresh()}, 'Reload and review') : null);
    }
  };
  const node = h('div', {class: 'detail-page'},
    link('/foods/custom', {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), 'Custom Foods'),
    h('div', {class: 'detail-head'}, icon(foodIcon(food), 'food-icon-xl'),
      h('div', {class: 'detail-titles'}, h('h1', {class: 'page-title'}, food.name, archived ? h('span', {class: 'badge badge-muted'}, 'Archived') : null),
        h('p', {class: 'page-desc'}, categoryName(food.category) + ' · serving ' + portionText(food.serving) + ' · version ' + food.version +
          (food.versions.length ? ', ' + instant(food.versions[food.versions.length - 1].created_at) : ''))),
      h('div', {class: 'detail-actions'},
        h('button', {type: 'button', class: 'btn', disabled: archived, title: archived ? 'Archived foods cannot be changed' : null,
          onclick: () => openCustomFood({food, refresh: () => ctx.refresh(), navigate: ctx.navigate})}, icon('edit', 'icon inline-icon'), 'Edit'),
        h('button', {type: 'button', class: 'btn btn-danger-ghost', disabled: archived, title: archived ? 'Already archived' : null, onclick: archive}, 'Archive'),
        archived ? h('button', {type: 'button', class: 'btn btn-primary', disabled: true, title: 'Archived foods cannot be logged'}, 'Log this food')
          : link('/diary?add=food&scope=custom&q=' + encodeURIComponent(food.name), {class: 'btn btn-primary'}, 'Log this food'))),
    archived ? h('p', {class: 'banner banner-info'}, icon('lock', 'icon inline-icon'), 'This food is archived. It stays on past diary days and cannot be logged or edited.') : null,
    err,
    h('div', {class: 'detail-grid'}, factsLabel({title: 'Nutrition Facts', serving: portionText(food.serving), perServing: per, missingCount: food.missing.length}),
      h('div', {class: 'detail-col'}, allNutrients(per, food.nutrients), versionsCard(food.versions, food.version))));
  return {title: food.name + ' · Custom Foods', node};
}

export async function recipePage(ctx) {
  let recipe;
  try { recipe = (await read('recipes.get', {recipe_id: ctx.params.id})).recipe; }
  catch (e) { if (e.code === 'not_found') return missingRecipe(ctx); throw e; }
  const missing = Object.values(recipe.missing || {}).filter(Boolean).length;
  const node = h('div', {class: 'detail-page'},
    link('/foods/recipes', {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), 'Custom Recipes'),
    h('div', {class: 'detail-head'}, icon('recipe', 'food-icon-xl'),
      h('div', {class: 'detail-titles'}, h('h1', {class: 'page-title'}, recipe.name, recipe.status === 'archived' ? h('span', {class: 'badge badge-muted'}, 'Archived') : null),
        h('p', {class: 'page-desc'}, recipe.ingredients.length + ' ingredients · makes ' + recipe.servings + (recipe.servings === 1 ? ' serving' : ' servings') +
          ' of ' + num(recipe.serving.grams, 1) + ' g · version ' + recipe.version + ', ' + instant(recipe.created_at))),
      h('div', {class: 'detail-actions'},
        h('button', {type: 'button', class: 'btn', disabled: true, title: LATER, 'aria-describedby': 'recipe-edit-later'}, icon('edit', 'icon inline-icon'), 'Edit recipe'),
        link('/diary?add=food&scope=recipes&q=' + encodeURIComponent(recipe.name), {class: 'btn btn-primary'}, 'Log this recipe'))),
    h('p', {class: 'banner banner-later', id: 'recipe-edit-later'}, icon('info', 'icon inline-icon'), 'Recipe editing: coming in a later version. This recipe is read-only.'),
    h('div', {class: 'detail-grid'},
      factsLabel({title: 'Nutrition per Serving', serving: '1 serving (' + num(recipe.serving.grams, 1) + ' g)', perServing: recipe.per_serving, missingCount: missing}),
      h('div', {class: 'detail-col'},
        h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Ingredients'),
          h('div', {class: 'table-scroll'}, h('table', {class: 'data-table ingredients'},
            h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', {class: 'num'}, 'Amount'), h('th', {}, 'Unit'), h('th', {class: 'num'}, 'Energy'))),
            h('tbody', {}, recipe.ingredients.map(i => h('tr', {},
              h('td', {}, icon(foodIcon(i.food), 'food-icon'), h('span', {title: i.food.name}, foodName(i.food.name))),
              h('td', {class: 'num'}, num(i.amount, 2)), h('td', {}, unitText(i.unit, i.grams, i.amount)),
              h('td', {class: 'num'}, i.energy === null ? 'n/a' : num(i.energy, 1) + ' kcal')))),
            h('tfoot', {}, h('tr', {}, h('td', {}, 'Whole recipe'), h('td', {class: 'num'}, ''), h('td', {}, num(recipe.total_grams, 1) + ' g'),
              h('td', {class: 'num'}, recipe.per_serving.energy === null ? 'n/a' : num(recipe.per_serving.energy * recipe.servings, 1) + ' kcal')))))),
        allNutrients(recipe.per_serving, null),
        versionsCard(recipe.versions, recipe.version))));
  return {title: recipe.name + ' · Custom Recipes', node};
}
