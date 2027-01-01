// Custom Foods (/foods/custom, /foods/custom/<id>) and Custom Recipes (/foods/recipes, /foods/recipes/<id>).
// Lists come from morselog.foods.search (scope custom or recipes); details from foods.get / recipes.get. The recipe
// editor is pages/recipe-editor.js.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {toast, confirm} from '../dialog.js';
import {pageForms} from '../forms.js';
import {categoryName, foodIcon} from '../meta.js';
import {num, grouped, foodName, instant, instantDay, unitText, portionText} from '../format.js';
import {factsLabel, nutrientTables, energySplit, ofFood, ofSums} from '../nutrition.js';
import {starButton, sourceBadge, kindLabel, measureOf} from '../food-search.js';
import {openCustomFood} from '../dialogs/custom-food.js';
import {openRepeat} from '../dialogs/repeat.js';
import {openImport} from '../dialogs/import-recipe.js';
import {goldCard, helpMark} from '../dialogs/answer.js';

// Both lists are one morselog.foods.search call (scope custom or recipes) in the order the App returns: the latest
// change first (sort: recent) or by name (sort: name). The search box sends its words as the query.
const SORTS = [['recent', 'Last changed first'], ['name', 'Name, A to Z'], ['name_desc', 'Name, Z to A']];
const LIMIT = 50;
const sortOf = ctx => SORTS.some(([v]) => v === ctx.query.get('sort')) ? ctx.query.get('sort') : 'recent';

async function listRead(ctx, scope, more = {}) {
  const q = (ctx.query.get('q') || '').trim(), sort = sortOf(ctx);
  const r = await read('foods.search', {query: q, scope, sort, limit: LIMIT, ...more});
  return {q, sort, items: r.items, total: r.total};
}

// The list layout of the reference: title and lead text, then a card with the actions, a rule, the search box on
// the left and the sort menu on the right, and the rows in a fixed-height box that scrolls. The words are Morselog's.
export function listPage({title, help, desc, banner, actions, searchLabel, searchHint, ctx, q, sort, rows, foot, empty, listLabel, sorts = SORTS}) {
  const input = h('input', {type: 'search', class: 'list-search-input', placeholder: searchHint, 'aria-label': searchLabel, value: q});
  const sortSel = h('select', {class: 'sort-select', 'aria-label': 'Sort order'}, sorts.map(([v, label]) => h('option', {value: v}, label)));
  sortSel.value = sort;
  const go = changes => ctx.change(location.pathname, changes);
  sortSel.addEventListener('change', () => go({sort: sortSel.value === 'recent' ? '' : sortSel.value}));
  return h('div', {class: 'list-page'},
    h('h1', {class: 'page-title'}, title, helpMark(...help)), h('p', {class: 'page-desc'}, desc),
    banner,
    h('section', {class: 'card list-card'},
      h('div', {class: 'card-actions'}, actions),
      h('hr', {class: 'divider'}),
      h('div', {class: 'list-tools'},
        h('form', {class: 'list-search', role: 'search', onsubmit: ev => { ev.preventDefault(); go({q: input.value.trim()}); }},
          icon('search', 'icon search-icon'), input,
          q ? h('button', {type: 'button', class: 'link-btn', onclick: () => go({q: ''})}, 'Clear') : null),
        sortSel),
      h('div', {class: 'list-box', role: 'list', 'aria-label': listLabel}, rows.length ? rows : h('p', {class: 'list-empty'}, q ? 'Nothing matches “' + q + '”.' : empty)),
      h('p', {class: 'list-foot'}, foot)));
}

// "37 custom foods", "Showing 50 of 61 custom foods", "2 custom foods match “wrap”".
export function countText(total, shown, one, many, q) {
  const noun = total === 1 ? one : many;
  return (total > shown ? 'Showing ' + shown + ' of ' + grouped(total) + ' ' + many : grouped(total) + ' ' + noun) +
    (q ? (total === 1 ? ' matches' : ' match') + ' “' + q + '”' : '') + '.';
}

// The end of a list: the way to the archived ones (?archived=1 on the same page), and back from them.
export const archivedLink = (path, old, n, what) => (old ? link(path, {class: 'link-btn'}, 'Back to your ' + what)
  : n ? link(path + '?archived=1', {class: 'link-btn'}, 'Show ' + (n === 1 ? 'the archived one' : 'the ' + n + ' archived ones')) : null);
// Brings an archived food, recipe or meal back; its name may be taken by now.
const NAME_TAKEN = what => 'Another ' + what + ' has this name now. Rename that one first, then restore this one.';
export const explainRestore = what => (e, name) => (/\.restore/.test(name) && e.code === 'duplicate_name' ? NAME_TAKEN(what) : null);
export const archivedBanner = (what, restore) => h('div', {class: 'banner banner-info'}, icon('lock', 'icon inline-icon'), h('span', {}, 'This ' + what + ' is archived. It stays on past diary days, and it cannot be logged or changed until you restore it.'),
  h('button', {type: 'button', class: 'btn btn-small', onclick: restore}, 'Restore'));

export async function customFoodsPage(ctx) {
  const count = async more => (await read('foods.search', {query: '', scope: 'custom', limit: 1, ...more})).total, away = await count({include_archived: true}) - await count({}), old = ctx.query.get('archived') === '1' && away > 0;
  const found = await listRead(ctx, 'custom', old ? {include_archived: true} : {}), {q, sort} = found;
  let {items, total} = found;
  if (old) {
    // One search gives at most LIMIT rows; the same list from its other end finds an archived food that came after them.
    if (total > LIMIT) items.push(...(await listRead(ctx, 'custom', {include_archived: true, sort: sort === 'name' ? 'name_desc' : 'name'})).items.filter(x => !items.some(y => y.id === x.id)));
    items = items.filter(x => x.status === 'archived');
    total = items.length;
  }
  const rows = items.map(f => link('/foods/custom/' + f.id, {class: 'list-row', role: 'listitem', dataset: {foodId: f.id}},
    icon(foodIcon(f), 'food-icon'),
    h('span', {class: 'row-main'}, h('span', {class: 'row-name'}, f.name),
      h('span', {class: 'row-sub'}, portionText({label: f.serving.label, grams: f.serving.grams}) + ' · ' + grouped(f.energy_per_serving) + ' kcal · ' + categoryName(f.category)))));
  const node = listPage({ctx, q, sort, rows, title: 'Custom Foods', help: ['custom-food', 'custom foods'], desc: 'Foods you typed in yourself, for example from a nutrition label, ready to log like any other.',
    actions: h('button', {type: 'button', class: 'btn btn-text', onclick: () => openCustomFood({refresh: () => ctx.refresh(), navigate: ctx.navigate})}, 'CREATE FOOD'),
    searchLabel: 'Search custom foods', searchHint: 'Find a custom food by name…', listLabel: 'Your custom foods',
    empty: away ? 'Your custom foods are all archived.' : 'You have no custom foods yet. Create one from a nutrition label.',
    foot: [countText(total, items.length, old ? 'archived food' : 'custom food', old ? 'archived foods' : 'custom foods', q), ' ', archivedLink('/foods/custom', old, away, 'custom foods')]});
  return {title: 'Custom Foods', node};
}

export async function recipesPage(ctx) {
  // With ?tag=… the list is narrowed to the recipes filed under that word; the tags in use stand above the list.
  // ?archived=1 shows the ones that were put away, to look at or to bring back.
  const all = (await read('recipes.list', {include_archived: true})).recipes, away = all.filter(r => r.status === 'archived'), old = ctx.query.get('archived') === '1' && away.length > 0;
  const filed = old ? away : all.filter(r => r.status !== 'archived'), same = (a, b) => a.toLowerCase() === b.toLowerCase(), tag = (ctx.query.get('tag') || '').trim();
  const used = filed.flatMap(r => r.tags).filter((t, i, all) => all.findIndex(x => same(x, t)) === i).sort((a, b) => a.localeCompare(b, 'en')), found = await listRead(ctx, 'recipes'), {q, sort} = found;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean), narrowed = filed.filter(r => (!tag || r.tags.some(t => same(t, tag))) && words.every(w => r.name.toLowerCase().includes(w)));
  if (sort !== 'recent') narrowed.sort((a, b) => (sort === 'name' ? 1 : -1) * a.name.localeCompare(b.name, 'en'));
  const {items, total} = tag || old ? {items: narrowed, total: narrowed.length} : found;
  const rows = items.map(x => link('/foods/recipes/' + x.id, {class: 'list-row', role: 'listitem', dataset: {recipeId: x.id}},
    h('span', {class: 'row-main'}, h('span', {class: 'row-name'}, x.name),
      h('span', {class: 'row-sub'}, '1 ' + x.serving.label + ' (' + grouped(x.serving.grams, 1) + ' g) · ' + grouped(x.energy_per_serving) + ' kcal' +
        (x.updated_at ? ' · updated ' + instantDay(x.updated_at) : '')))));
  const node = listPage({ctx, q, sort, rows, title: 'Custom Recipes', help: ['recipe', 'recipes'], desc: 'Dishes you make often, saved with their ingredients so one entry logs the lot.',
    actions: [link('/foods/recipes/new', {class: 'btn btn-text'}, 'CREATE RECIPE'), h('button', {type: 'button', class: 'btn btn-text', onclick: () => openImport({navigate: ctx.navigate})}, 'IMPORT RECIPE')],
    searchLabel: 'Search recipes', searchHint: 'Find a recipe by name…', listLabel: 'Your recipes',
    empty: away.length ? 'Your recipes are all archived.' : 'You have no recipes yet. Create one from its ingredients, or import one you have written down.',
    foot: [countText(total, items.length, old ? 'archived recipe' : 'recipe', old ? 'archived recipes' : 'recipes', q), ' ',
      archivedLink('/foods/recipes', old, away.length, 'recipes')]});
  if (used.length && !old) node.querySelector('.list-tools').after(h('p', {class: 'tag-row'}, 'Tags: ', used.map(t => link('/foods/recipes' + (same(t, tag) ? '' : '?tag=' + encodeURIComponent(t)), {class: 'tag', 'aria-current': same(t, tag) ? 'true' : null}, t))));
  node.classList.add('recipes-page');
  node.querySelector('.card').before(goldCard({picture: 'gold-recipe', title: 'Bring in recipes with Gold', text: 'Gold reads a recipe straight from its web page. Here you can paste the text of any recipe instead.'}));
  return {title: 'Custom Recipes', node};
}

// ---- detail pages ----
function versionsCard(versions, latest) {
  return h('section', {class: 'card versions-card'}, h('h2', {class: 'card-title'}, 'Versions'),
    h('p', {class: 'card-desc'}, 'Each change makes a new version. Diary entries keep the version they were logged with.'),
    h('ol', {class: 'versions'}, versions.slice().reverse().map(v => h('li', {class: v.version === latest ? 'is-current' : ''},
      h('strong', {}, 'Version ' + v.version), ' · ', v.name, v.created_at ? ' · ' + instant(v.created_at) : '',
      v.servings ? ' · ' + num(v.servings, 2) + (v.servings === 1 ? ' serving' : ' servings') : '', v.version === latest ? h('span', {class: 'badge badge-ok'}, 'current') : null))));
}
const nutrientsCard = (amounts, per100, note) => h('section', {class: 'card all-nutrients'}, h('h2', {class: 'card-title'}, 'All Nutrients'), note ? h('p', {class: 'card-desc'}, note) : null,
  h('h3', {class: 'sub-title'}, 'Energy by source'), energySplit(amounts), nutrientTables(amounts, {per100}));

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
export const missingRecipe = ctx => missingPage({what: 'recipe', list: '/foods/recipes', listName: 'Custom Recipes', nav: 'recipes', id: ctx.params.id});

export async function customFoodPage(ctx) {
  let food;
  try { food = (await read('foods.get', {food_id: ctx.params.id})).food; }
  catch (e) { if (e.code === 'not_found') return missingFood(ctx); throw e; }
  if (food.kind !== 'custom') return missingFood(ctx);
  const archived = food.status === 'archived', held = measureOf(food, food.serving.amount, food.serving.unit), form = pageForms(() => ctx.refresh())(() => node, {explain: explainRestore('custom food')});
  const starred = (await read('foods.search', {source: 'favorites', query: food.name, limit: LIMIT})).items.some(i => i.id === food.id);
  const archive = async () => {
    if (!await confirm({title: 'Archive ' + food.name + '?', text: 'It stays on the diary days it was logged on, but it can no longer be logged, copied or changed. You can bring it back from the list of archived foods.', yes: 'Archive', danger: true})) return;
    await form.submit('foods.archive_custom', {food_id: food.id}, async () => { toast('Archived ' + food.name); await ctx.refresh(); });
  };
  const restore = () => form.submit('foods.restore_custom', {food_id: food.id}, async () => { toast('Restored ' + food.name); await ctx.refresh(); });
  const node = h('div', {class: 'detail-page'},
    link('/foods/custom', {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), 'Custom Foods'),
    h('div', {class: 'detail-head'}, icon(foodIcon(food), 'food-icon-xl'),
      h('div', {class: 'detail-titles'}, h('h1', {class: 'page-title'}, food.name, archived ? h('span', {class: 'badge badge-muted'}, 'Archived') : null),
        h('p', {class: 'page-desc'}, categoryName(food.category) + ' · serving ' + portionText(food.serving) + ' · version ' + food.version +
          (food.versions.length ? ', ' + instant(food.versions[food.versions.length - 1].created_at) : '')),
        food.tags.length ? h('p', {class: 'tag-row'}, food.tags.map(t => link('/foods/custom?q=' + encodeURIComponent(t), {class: 'tag'}, t))) : null),
      archived ? null : starButton({id: food.id, name: food.name, favorite: starred, write: args => form.submit('favorites.set', args, async () => {})}),
      archived ? null : h('div', {class: 'detail-actions'},
        h('button', {type: 'button', class: 'btn', onclick: () => openCustomFood({food, refresh: () => ctx.refresh(), navigate: ctx.navigate})}, icon('edit', 'icon inline-icon'), 'Edit'),
        h('button', {type: 'button', class: 'btn', onclick: () => openRepeat({food, refresh: () => ctx.navigate('/foods/repeat')})}, 'Repeat…'),
        h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: archive}, 'Archive'),
        link('/diary?add=food&scope=custom&q=' + encodeURIComponent(food.name), {class: 'btn btn-primary'}, 'Log this food'))),
    archived ? archivedBanner('food', restore) : null,
    form.el,
    h('div', {class: 'detail-grid'}, factsLabel({title: 'Nutrition Facts', serving: portionText(food.serving), amounts: ofFood(food, held)}),
      h('div', {class: 'detail-col'}, nutrientsCard(ofFood(food, held), ofFood(food, {factor: 1}), 'In one serving, with the same values for 100 g.'), versionsCard(food.versions, food.version))));
  return {title: food.name + ' · Custom Foods', node};
}

export async function recipePage(ctx) {
  let recipe;
  try { recipe = (await read('recipes.get', {recipe_id: ctx.params.id})).recipe; }
  catch (e) { if (e.code === 'not_found') return missingRecipe(ctx); throw e; }
  const archived = recipe.status === 'archived', form = pageForms(() => ctx.refresh())(() => node, {explain: explainRestore('recipe')}), amounts = ofSums(recipe.per_serving, recipe, recipe.ingredients.length, 'ingredients');
  const starred = (await read('foods.search', {source: 'favorites', query: recipe.name, limit: LIMIT})).items.some(i => i.id === recipe.id);
  const archive = async () => {
    if (!await confirm({title: 'Archive ' + recipe.name + '?', text: 'It stays on the diary days it was logged on, but it can no longer be logged, changed or added to other recipes. You can bring it back from the list of archived recipes.', yes: 'Archive', danger: true})) return;
    await form.submit('recipes.archive', {recipe_id: recipe.id}, async () => { toast('Archived ' + recipe.name); await ctx.refresh(); });
  };
  const restore = () => form.submit('recipes.restore', {recipe_id: recipe.id}, async () => { toast('Restored ' + recipe.name); await ctx.refresh(); });
  const newer = recipe.ingredients.filter(i => i.food.version < i.food.latest_version).length;
  const node = h('div', {class: 'detail-page'},
    link('/foods/recipes', {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), 'Custom Recipes'),
    h('div', {class: 'detail-head'},
      h('div', {class: 'detail-titles'}, h('h1', {class: 'page-title'}, recipe.name, archived ? h('span', {class: 'badge badge-muted'}, 'Archived') : null),
        h('p', {class: 'page-desc'}, recipe.ingredients.length + (recipe.ingredients.length === 1 ? ' ingredient' : ' ingredients') + ' · makes ' + num(recipe.servings, 2) + (recipe.servings === 1 ? ' serving' : ' servings') +
          ' of ' + grouped(recipe.serving.grams, 1) + ' g' + (recipe.cooked_grams === null ? '' : ' · weighs ' + grouped(recipe.cooked_grams, 1) + ' g cooked') + recipe.sizes.map(x => ' · ' + x.label + ' ' + grouped(x.grams, 1) + ' g').join('') + ' · version ' + recipe.version + ', ' + instant(recipe.created_at)),
        recipe.tags.length ? h('p', {class: 'tag-row'}, recipe.tags.map(t => link('/foods/recipes?tag=' + encodeURIComponent(t), {class: 'tag'}, t))) : null),
      archived ? null : starButton({id: recipe.id, name: recipe.name, favorite: starred, write: args => form.submit('favorites.set', args, async () => {})}),
      archived ? null : h('div', {class: 'detail-actions'},
        link('/foods/recipes/' + recipe.id + '/edit', {class: 'btn'}, icon('edit', 'icon inline-icon'), 'Edit recipe'),
        h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: archive}, 'Archive'),
        link('/diary?add=food&scope=recipes&q=' + encodeURIComponent(recipe.name), {class: 'btn btn-primary'}, 'Log this recipe'))),
    archived ? archivedBanner('recipe', restore) : null,
    newer && !archived ? h('p', {class: 'banner banner-info'}, icon('info', 'icon inline-icon'), h('span', {}, newer === 1 ? 'One ingredient has a newer version. ' : newer + ' ingredients have newer versions. ', 'This recipe keeps the versions it was saved with until you edit it.')) : null,
    form.el,
    h('div', {class: 'detail-grid'},
      factsLabel({title: 'Nutrition Facts', serving: '1 ' + recipe.serving.label + ' (' + grouped(recipe.serving.grams, 1) + ' g)', amounts}),
      h('div', {class: 'detail-col'},
        h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Ingredients'),
          h('div', {class: 'table-scroll'}, h('table', {class: 'data-table ingredients'},
            h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', {class: 'fl-src'}, 'Source'), h('th', {class: 'num'}, 'Amount'), h('th', {}, 'Unit'), h('th', {class: 'num'}, 'Energy'), h('th', {class: 'num'}, 'Weight'))),
            h('tbody', {}, recipe.ingredients.map(i => h('tr', {},
              h('td', {}, i.food.kind === 'catalog' ? h('span', {title: i.food.name}, foodName(i.food.name)) : link((i.food.kind === 'recipe' ? '/foods/recipes/' : '/foods/custom/') + i.food.id, {}, i.food.name)),
              h('td', {class: 'fl-src'}, sourceBadge(kindLabel(i.food))),
              h('td', {class: 'num'}, num(i.amount, 2)), h('td', {}, unitText(i.unit, i.grams, i.amount)),
              h('td', {class: 'num'}, i.energy === null ? 'n/a' : grouped(i.energy, 1) + ' kcal'), h('td', {class: 'num'}, grouped(i.grams, 1) + ' g')))),
            h('tfoot', {}, h('tr', {}, h('td', {}, 'Whole recipe'), h('td', {class: 'fl-src'}), h('td', {}), h('td', {}), h('td', {class: 'num'}, recipe.per_serving.energy === null ? 'n/a' : grouped(recipe.per_serving.energy * recipe.servings, 1) + ' kcal'),
              h('td', {class: 'num'}, grouped(recipe.raw_grams, 1) + ' g')),
              recipe.cooked_grams === null ? null : h('tr', {class: 'cooked-row'}, h('td', {}, 'Once cooked'), h('td', {class: 'fl-src'}), h('td', {}), h('td', {}), h('td', {}), h('td', {class: 'num'}, grouped(recipe.cooked_grams, 1) + ' g')))))),
        recipe.note ? h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Notes'), h('p', {class: 'note-text'}, recipe.note)) : null,
        nutrientsCard(amounts, null, 'In one serving.'),
        versionsCard(recipe.versions, recipe.version))));
  return {title: recipe.name + ' · Custom Recipes', node};
}
