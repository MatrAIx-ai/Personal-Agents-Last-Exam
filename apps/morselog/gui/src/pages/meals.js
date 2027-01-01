// Custom Meals (/foods/meals) and Repeat Items (/foods/repeat).
// A saved meal opens at ?meal=<id>, its editor at ?meal=<id>&edit=1 and a new one at ?new=1. Repeat Items takes
// ?date=YYYY-MM-DD, the day whose due items it shows.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {toast, confirm} from '../dialog.js';
import {pageForms} from '../forms.js';
import {fieldProblem, changed} from '../form-problem.js';
import {mealName} from '../meta.js';
import {num, grouped, foodName, instantDay, unitText, mealWeight, dateMedium, dateDay, isDate} from '../format.js';
import {listPage, countText, archivedLink, archivedBanner, explainRestore} from './foods.js';
import {factsLabel, nutrientTables, energySplit, ofSums} from '../nutrition.js';
import {foodList, toRow, fromPick, toItem, rowOk} from '../food-list.js';
import {sourceBadge, kindLabel} from '../food-search.js';
import {draftOf, keepDraft, dropDraft, showEditor} from '../drafts.js';
import {openPickFood} from '../dialogs/add-food.js';
import {openLogMeal, openSaveMeal} from '../dialogs/saved-meal.js';
import {openRepeat, daysText} from '../dialogs/repeat.js';
import {helpMark} from '../dialogs/answer.js';

const DESC = 'Foods you often eat together. Log them all at once; each becomes its own diary entry.';
const back = () => link('/foods/meals', {class: 'back-link'}, icon('chevron-left', 'icon inline-icon'), 'Custom Meals');
const todayOf = async () => (await read('repeats.list', {})).date;

export async function mealsPage(ctx) {
  const id = ctx.query.get('meal');
  if (ctx.query.get('new')) return mealEditor(ctx, null);
  if (id) {
    let meal;
    try { meal = (await read('meals.get', {meal_id: id})).meal; } catch (e) {
      if (e.code !== 'not_found' && e.code !== 'invalid_arguments') throw e;
      return {title: 'Meal not found · Custom Meals', node: h('div', {class: 'page-plain page-missing', dataset: {code: 'not_found'}}, icon('warning', 'icon big-icon'), h('h1', {class: 'page-title'}, 'Meal not found'),
        h('p', {class: 'page-desc'}, 'Morselog has no saved meal at this address.'), link('/foods/meals', {class: 'btn btn-primary'}, icon('chevron-left', 'icon inline-icon'), 'Back to Custom Meals'))};
    }
    return ctx.query.get('edit') && meal.status === 'active' ? mealEditor(ctx, meal) : mealDetail(ctx, meal);
  }
  const q = (ctx.query.get('q') || '').trim(), sort = ['name', 'name_desc'].includes(ctx.query.get('sort')) ? ctx.query.get('sort') : 'recent';
  // ?archived=1 shows the meals that were put away, to look at or to bring back.
  const is = status => x => x.status === status, away = (await read('meals.list', {include_archived: true})).meals.filter(is('archived')).length, old = ctx.query.get('archived') === '1' && away > 0;
  const meals = (await read('meals.list', {...(q ? {query: q} : {}), ...(old ? {include_archived: true} : {})})).meals.filter(is(old ? 'archived' : 'active'));
  if (sort !== 'recent') meals.sort((a, b) => (sort === 'name' ? 1 : -1) * a.name.localeCompare(b.name, 'en'));
  const rows = meals.map(x => link('/foods/meals?meal=' + x.id, {class: 'list-row', role: 'listitem', dataset: {mealId: x.id}}, h('span', {class: 'row-main'}, h('span', {class: 'row-name'}, x.name),
    h('span', {class: 'row-sub'}, x.item_count + (x.item_count === 1 ? ' food' : ' foods') + ' · ' + grouped(x.energy) + ' kcal · updated ' + instantDay(x.updated_at)))));
  const node = listPage({ctx, q, sort, rows, title: 'Custom Meals', help: ['saved-meals', 'custom meals'], desc: DESC,
    actions: [link('/foods/meals?new=1', {class: 'btn btn-text'}, 'CREATE MEAL'),
      h('button', {type: 'button', class: 'btn btn-text', onclick: async () => openSaveMeal({date: await todayOf(), refresh: () => ctx.refresh(), done: x => ctx.navigate('/foods/meals?meal=' + x.id)})}, 'FROM THE DIARY')],
    searchLabel: 'Search custom meals', searchHint: 'Find a meal by name…', listLabel: 'Your meals', empty: away ? 'Your saved meals are all archived.' : 'You have no saved meals yet. Create one, or save a meal you have already logged.',
    foot: [countText(meals.length, meals.length, old ? 'archived meal' : 'meal', old ? 'archived meals' : 'meals', q), ' ', archivedLink('/foods/meals', old, away, 'meals')]});
  return {title: 'Custom Meals', node};
}

async function mealDetail(ctx, meal) {
  const form = pageForms(() => ctx.refresh())(() => node, {explain: explainRestore('meal')}), archived = meal.status === 'archived', amounts = ofSums(meal.nutrients, meal, meal.items.length), today = await todayOf();
  const archive = async () => {
    if (!await confirm({title: 'Archive ' + meal.name + '?', text: 'It is no longer offered. Foods already logged from it stay in the diary. You can bring it back from the list of archived meals.', yes: 'Archive', danger: true})) return;
    await form.submit('meals.archive', {meal_id: meal.id}, async () => { toast('Archived ' + meal.name); await ctx.navigate('/foods/meals'); });
  };
  const restore = () => form.submit('meals.restore', {meal_id: meal.id}, async () => { toast('Restored ' + meal.name); await ctx.refresh(); });
  const node = h('div', {class: 'detail-page'}, back(),
    h('div', {class: 'detail-head'}, h('div', {class: 'detail-titles'}, h('h1', {class: 'page-title'}, meal.name, archived ? h('span', {class: 'badge badge-muted'}, 'Archived') : null),
      h('p', {class: 'page-desc'}, meal.item_count + (meal.item_count === 1 ? ' food' : ' foods') + ' · ' + mealWeight(meal.grams) + ' · ' + grouped(meal.energy) + ' kcal · updated ' + instantDay(meal.updated_at))),
    archived ? null : h('div', {class: 'detail-actions'}, link('/foods/meals?meal=' + meal.id + '&edit=1', {class: 'btn'}, icon('edit', 'icon inline-icon'), 'Edit meal'),
      h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: archive}, 'Archive'),
      h('button', {type: 'button', class: 'btn btn-primary', onclick: () => openLogMeal({meal, today, refresh: () => ctx.refresh()})}, 'Log this meal'))),
    archived ? archivedBanner('meal', restore) : null, form.el,
    h('div', {class: 'detail-grid'}, factsLabel({title: 'Nutrition Facts', serving: '1 meal (' + mealWeight(meal.grams) + ')', amounts}), h('div', {class: 'detail-col'},
      h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Foods'), h('div', {class: 'table-scroll'}, h('table', {class: 'data-table ingredients'},
        h('thead', {}, h('tr', {}, h('th', {}, 'Description'), h('th', {class: 'fl-src'}, 'Source'), h('th', {class: 'num'}, 'Amount'), h('th', {}, 'Unit'), h('th', {class: 'num'}, 'Energy'))),
        h('tbody', {}, meal.items.map(i => h('tr', {}, h('td', {}, h('span', {title: i.food.name}, foodName(i.food.name)), i.food.status === 'archived' ? h('span', {class: 'badge badge-muted'}, 'archived') : null),
          h('td', {class: 'fl-src'}, sourceBadge(kindLabel(i.food))), h('td', {class: 'num'}, num(i.amount, 2)), h('td', {}, unitText(i.unit, i.grams, i.amount)), h('td', {class: 'num'}, i.energy === null ? 'n/a' : grouped(i.energy, 1) + ' kcal'))))))),
      h('section', {class: 'card all-nutrients'}, h('h2', {class: 'card-title'}, 'All Nutrients'), h('h3', {class: 'sub-title'}, 'Energy by source'), energySplit(amounts), nutrientTables(amounts)))));
  return {title: meal.name + ' · Custom Meals', node};
}

function mealEditor(ctx, meal) {
  const address = location.pathname + '?' + (meal ? 'meal=' + meal.id : 'new'), kept = draftOf(address);
  showEditor(address);
  const draft = kept || {name: meal ? meal.name : '', rows: meal ? meal.items.map(toRow) : [], rev: meal ? meal.rev : 0};
  const to = meal ? '/foods/meals?meal=' + meal.id : '/foods/meals', touch = () => { keepDraft(address, draft); state.hidden = false; changed(node); };
  const moved = m => !!m && m.rev !== draft.rev;
  const say = (text, warn) => { state.hidden = false; state.className = 'banner editor-state ' + (warn ? 'banner-warn' : 'banner-info'); state.textContent = text; };
  const form = pageForms(async () => {
    const now = meal ? (await read('meals.get', {meal_id: meal.id})).meal : (await read('meals.list', {}), null);
    say(moved(now) ? 'This meal was changed elsewhere. This page still shows your edits; saving replaces the other change.' : 'Reloaded. Your edits are still here; save again when they look right.', moved(now));
  })(() => node);
  const name = h('input', {type: 'text', class: 'text-input', maxlength: '200', 'aria-label': 'Meal name', value: draft.name, placeholder: 'e.g. Weekday breakfast'});
  name.addEventListener('input', () => { draft.name = name.value; touch(); });
  const panel = h('div', {class: 'editor-nutrition'});
  const show = t => {
    const amounts = t && ofSums(t.nutrients, t, t.items.length);
    panel.replaceChildren(...(t ? [h('div', {class: 'editor-facts'}, factsLabel({title: 'Nutrition Facts', serving: '1 meal (' + mealWeight(t.total_grams) + ')', amounts}), h('div', {class: 'editor-more'}, h('h3', {class: 'sub-title'}, 'Energy by source'), energySplit(amounts),
      h('details', {class: 'fd-all'}, h('summary', {}, 'All nutrients'), nutrientTables(amounts))))] : [h('p', {class: 'detail-empty'}, 'The nutrition appears here once there is a food.')]));
  };
  const list = foodList({rows: draft.rows, label: 'Foods', empty: 'No foods yet. Press ADD FOODS to search for the first one.', onChange: touch, onTotals: show});
  const problem = fieldProblem(form, () => node);
  async function save() {
    if (!draft.name.trim()) return problem('Give the meal a name.', name);
    if (!draft.rows.length) return problem('Add at least one food.', add);
    if (!draft.rows.every(rowOk)) return problem('Every food needs an amount above 0 and no more than 10,000.', list.el.querySelector('[aria-invalid="true"]'));
    const args = {name: draft.name, items: draft.rows.map(toItem)};
    await form.submit(meal ? 'meals.update' : 'meals.save', meal ? {meal_id: meal.id, ...args} : args, async r => { toast('Saved ' + r.meal.name); dropDraft(address); await ctx.navigate('/foods/meals?meal=' + r.meal.id); });
  }
  async function cancel() {
    if (draftOf(address) && !await confirm({title: 'Discard your changes?', text: meal ? 'The meal stays as it was last saved.' : 'This meal has not been saved yet.', yes: 'Discard', no: 'Keep editing', danger: true})) return;
    dropDraft(address);
    await ctx.navigate(to);
  }
  const state = h('p', {class: 'banner banner-info editor-state', role: 'status', hidden: !kept}, 'Not saved yet.');
  if (kept) say(moved(meal) ? 'Your unsaved edits are still here, but this meal was changed elsewhere since you started.' : 'Your unsaved edits are still here.', moved(meal));
  const add = h('button', {type: 'button', class: 'btn btn-text', onclick: () => openPickFood({title: 'Add Foods', button: 'ADD FOOD', many: true, onPick: p => list.add(fromPick(p)), star: args => form.submit('favorites.set', args, async () => {})})},
    icon('plus', 'icon inline-icon'), 'ADD FOODS');
  const buttons = () => h('div', {class: 'detail-actions'}, h('button', {type: 'button', class: 'btn btn-ghost', onclick: cancel}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, meal ? 'SAVE CHANGES' : 'SAVE MEAL'));
  const node = h('div', {class: 'editor-page'}, h('h1', {class: 'page-title'}, meal ? 'Edit meal' : 'Create a meal'), h('p', {class: 'page-desc'}, meal ? 'Foods already logged from this meal do not change.' : DESC), back(),
    h('section', {class: 'card editor-card'}, h('div', {class: 'card-head'}, h('h2', {class: 'card-title card-title-lg'}, meal ? meal.name : 'New meal'), buttons()), form.el, state, h('hr', {class: 'divider'}),
      h('div', {class: 'editor-row'}, h('div', {class: 'editor-label'}, h('strong', {}, 'Meal name')), h('div', {class: 'editor-control'}, name)),
      h('div', {class: 'editor-row editor-ingredients'}, h('div', {class: 'editor-label'}, h('strong', {}, 'Foods')), h('div', {class: 'editor-control'}, add)), list.el, h('div', {class: 'editor-foot'}, buttons())),
    h('section', {class: 'card'}, h('h2', {class: 'card-title'}, 'Nutrition'), panel));
  show(null);
  if (draft.rows.length) list.refresh();
  return {title: (meal ? 'Edit ' + meal.name : 'New meal') + ' · Custom Meals', node, after: () => { if (!meal && !kept) name.focus(); }};
}

// ---- repeating items ----
export async function repeatPage(ctx) {
  const asked = ctx.query.get('date'), stopped = ctx.query.get('stopped') === '1';
  const {date, repeats: all} = await read('repeats.list', {...(isDate(asked) ? {date: asked} : {}), include_stopped: true}), repeats = stopped ? all : all.filter(x => x.status === 'active');
  const refresh = () => ctx.refresh(), form = pageForms(refresh)(() => node), active = repeats.filter(x => x.status === 'active'), due = active.filter(x => x.due), open = due.filter(x => !x.logged && x.food.status === 'active');
  const go = changes => ctx.change('/foods/repeat', changes);
  const day = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Day', value: date, required: true});
  day.addEventListener('change', () => { if (isDate(day.value)) go({date: day.value}); });
  const amount = x => num(x.amount, 2) + ' ' + unitText(x.unit, x.grams, x.amount);
  const log = ids => form.submit('repeats.log', {date, ...(ids ? {repeat_ids: ids} : {})}, async r => { toast('Logged ' + r.entries.length + (r.entries.length === 1 ? ' food' : ' foods') + ' for ' + dateMedium(date)); await refresh(); });
  const stop = async x => {
    if (!await confirm({title: 'Stop repeating ' + foodName(x.food.name) + '?', text: 'It is no longer offered. What it logged stays in the diary.', yes: 'Stop', danger: true})) return;
    await form.submit('repeats.stop', {repeat_id: x.id}, async () => { toast('Stopped repeating ' + foodName(x.food.name)); await refresh(); });
  };
  const add = () => openPickFood({title: 'Choose a food to repeat', button: 'NEXT', onPick: ({food, amount: a, unit}) => setTimeout(() => openRepeat({food, amount: a, unit, today: date, refresh}))});
  const node = h('div', {class: 'repeat-page'}, h('h1', {class: 'page-title'}, 'Repeat Items', helpMark('repeat', 'repeat items')), h('p', {class: 'page-desc'}, 'Foods you eat on fixed days. Morselog offers them on those days; you decide when to log them.'),
    form.el,
    h('section', {class: 'card'}, h('div', {class: 'card-head due-head'}, h('h2', {class: 'card-title'}, 'Due on ' + dateMedium(date)), day),
      due.length ? h('ul', {class: 'due-list'}, due.map(x => h('li', {dataset: {repeatId: x.id}, class: x.logged ? 'is-logged' : ''}, icon(x.logged ? 'check' : 'repeat', 'icon'), h('span', {class: 'due-food'}, h('strong', {}, foodName(x.food.name)), h('span', {class: 'muted'}, mealName(x.meal) + ' · ' + amount(x))),
        x.logged ? h('span', {class: 'badge badge-ok'}, 'in the diary') : x.food.status === 'archived' ? h('span', {class: 'badge badge-muted'}, 'food archived') : h('button', {type: 'button', class: 'btn btn-small', 'aria-label': 'Log ' + foodName(x.food.name), onclick: () => log([x.id])}, 'Log')))) : h('p', {class: 'detail-empty'}, active.length ? 'None of your repeating items falls on this day.' : all.length ? 'No repeating item is active.' : 'You have no repeating items yet.'),
      h('div', {class: 'due-foot'}, open.length > 1 ? h('button', {type: 'button', class: 'btn btn-primary', onclick: () => log(null)}, 'LOG ALL ' + open.length) : null, link('/diary/' + date, {class: 'link-btn'}, 'Open this day in the diary'))),
    h('section', {class: 'card list-card'}, h('div', {class: 'card-actions'}, h('button', {type: 'button', class: 'btn btn-text', onclick: add}, 'ADD A REPEATING ITEM')), h('hr', {class: 'divider'}),
      repeats.length ? h('div', {class: 'table-scroll'}, h('table', {class: 'data-table repeat-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Food'), h('th', {}, 'Amount'), h('th', {}, 'Meal'), h('th', {}, 'Days'), h('th', {}, 'Dates'), h('th', {class: 'num'}, 'Energy'), h('th', {class: 'fl-act'}, h('span', {class: 'visually-hidden'}, 'Actions')))),
        h('tbody', {}, repeats.map(x => h('tr', {dataset: {repeatId: x.id}, class: x.status === 'stopped' ? 'is-stopped' : ''}, h('td', {class: 'rt-food'}, h('span', {title: x.food.name}, foodName(x.food.name)), x.status === 'stopped' ? h('span', {class: 'badge badge-muted'}, 'stopped') : x.food.version < x.food.latest_version ? h('span', {class: 'badge badge-info'}, 'newer data available') : null),
          h('td', {class: 'rt-amount'}, amount(x)), h('td', {}, mealName(x.meal)), h('td', {}, daysText(x.weekdays)), h('td', {}, 'From ' + dateDay(x.from) + (x.to ? ' to ' + dateDay(x.to) : '')), h('td', {class: 'num'}, x.energy === null ? 'n/a' : grouped(x.energy) + ' kcal'),
          h('td', {class: 'fl-act'}, x.status === 'stopped' ? null : [h('button', {type: 'button', class: 'btn btn-small', 'aria-label': 'Change ' + foodName(x.food.name), onclick: () => openRepeat({repeat: x, today: date, refresh})}, 'Change'),
            h('button', {type: 'button', class: 'btn btn-small btn-danger-ghost', 'aria-label': 'Stop ' + foodName(x.food.name), onclick: () => stop(x)}, 'Stop')])))))) : h('p', {class: 'list-empty'}, (all.length ? 'No repeating item is active.' : 'Nothing repeats yet.') + ' Add a food such as a daily coffee or a Friday lunch.'),
      h('p', {class: 'list-foot'}, active.length + ' active. ', h('button', {type: 'button', class: 'link-btn', onclick: () => go({stopped: stopped ? '' : '1'})}, stopped ? 'Hide stopped items' : 'Show stopped items'))));
  return {title: 'Repeat Items', node};
}
