'use strict';
// Shopping lists and household labels. The main list's window, quantities and stale flag remain
// available from shopping.get. Both reads use the same line names and label groups.
const c = require('../common.cjs');
const S = require('../shopping.cjs');
const {fail} = c;

const nameKey = name => name.trim().toLowerCase();
function checkedName(input, kind, others, current) {
  const name = input.trim();
  if (!name) fail('invalid_arguments', `Give the ${kind} a name.`);
  const duplicate = others.find(x => x !== current && nameKey(x.name) === nameKey(name));
  if (duplicate) fail('conflict', `There is already a ${kind} named “${duplicate.name}”.`);
  return name;
}

// The main list always has a place in the overview, even before the first generation.
const mainList = data => data.shopping || {id: S.LIST_ID, lines: []};
function summary(list) {
  const main = list.id === S.LIST_ID;
  return {id: list.id, name: main ? S.LIST_NAME : list.name, main, line_count: list.lines.length,
    needed_count: list.lines.filter(l => l.state === 'needed').length};
}
function listsGet(ctx, data, args) {
  if (!args.id) return {lists: [mainList(data), ...(data.shopping_lists || [])].map(summary), list: null};
  const list = args.id === S.LIST_ID ? mainList(data) : S.needList(data, args.id);
  const detail = {...summary(list), ...S.linesView(data, list.lines)};
  if (!detail.main) Object.assign(detail, {created_at: list.created_at, updated_at: list.updated_at});
  return {lists: [], list: detail};
}
function listsSet(ctx, data, args) {
  if (args.id === S.LIST_ID) fail('invalid_state', 'The main Shopping list has a fixed name.');
  const lists = data.shopping_lists || [], current = args.id ? S.needList(data, args.id) : null;
  const name = checkedName(args.name, 'shopping list', [{name: S.LIST_NAME}, ...lists], current);
  if (current) {
    Object.assign(current, {name, updated_at: ctx.virtual_now});
    return {id: current.id, state: 'updated'};
  }
  if (lists.length >= 5000) fail('invalid_state', 'The household already has 5,000 manual shopping lists.');
  const id = c.nextId('list-', lists.map(l => l.id));
  (data.shopping_lists ??= []).push({id, name, created_at: ctx.virtual_now, updated_at: ctx.virtual_now, lines: []});
  return {id, state: 'created'};
}
function listsRemove(ctx, data, args) {
  if (args.id === S.LIST_ID) fail('invalid_state', 'The main Shopping list cannot be removed.');
  const list = S.needList(data, args.id);
  data.shopping_lists = data.shopping_lists.filter(l => l !== list);
  return {id: list.id, state: 'removed'};
}

function labelsList(ctx, data) {
  return {labels: c.copy(S.orderedLabels(data))};
}
function labelsSet(ctx, data, args) {
  const labels = data.labels || [], current = labels.find(l => l.id === args.id);
  const name = checkedName(args.name, 'shopping label', labels, current);
  const ingredient_ids = args.ingredient_ids ? [...args.ingredient_ids] : current?.ingredient_ids ?? [];
  if (args.ingredient_ids) {
    const defaults = S.ingredientLabels(data, current);
    for (const id of ingredient_ids) {
      const ingredient = c.ingredient(data, id);
      if (defaults.has(id)) fail('conflict', `${ingredient.name} already defaults to “${defaults.get(id).name}”. Remove it from that label first.`);
    }
  }
  const color = args.color ?? current?.color ?? S.DEFAULT_COLOR;
  const position = args.position ?? current?.position ?? (1 + Math.max(0, ...labels.map(l => l.position)));
  if (current) {
    Object.assign(current, {name, color, position, ingredient_ids, updated_at: ctx.virtual_now});
    return {id: current.id, state: 'updated'};
  }
  if (labels.length >= 5000) fail('invalid_state', 'The household already has 5,000 shopping labels.');
  const id = args.id || c.nextId('lbl-', labels.map(l => l.id));
  (data.labels ??= []).push({id, name, color, position, ingredient_ids, created_at: ctx.virtual_now, updated_at: ctx.virtual_now});
  return {id, state: 'created'};
}
function labelsRemove(ctx, data, args) {
  const labels = data.labels || [];
  if (!labels.some(l => l.id === args.id)) fail('not_found', 'That shopping label could not be found.');
  S.clearLineLabels(ctx, data, args);
  data.labels = labels.filter(l => l.id !== args.id);
  return {id: args.id, state: 'removed'};
}

// Shape, color and bounds are checked by the seed schema. Cross-record rules are checked here,
// including the one default per ingredient and one line number across all manual lists.
const bad = message => fail('invalid_seed', message);
function validateSeed(ctx, data) {
  const labels = data.labels || [], lists = data.shopping_lists || [], now = Date.parse(ctx.virtual_now);
  function checkRecords(rows, kind, names = new Set()) {
    const ids = new Set();
    for (const r of rows) {
      if (ids.has(r.id)) bad(`Duplicate ${kind} ID.`);
      ids.add(r.id);
      const key = nameKey(r.name);
      if (!key || names.has(key)) bad(`The ${kind} name must be nonempty and unique.`);
      names.add(key);
      if (!(Date.parse(r.created_at) <= Date.parse(r.updated_at) && Date.parse(r.updated_at) <= now)) bad(`Invalid dates for “${r.name}”.`);
    }
    return ids;
  }
  const labelIds = checkRecords(labels, 'shopping label'), defaults = new Set();
  for (const label of labels) for (const id of label.ingredient_ids) {
    const ing = c.ingredient(data, id, 'invalid_seed');
    if (defaults.has(id)) bad(`${ing.name} has more than one default shopping label.`);
    defaults.add(id);
  }
  function checkLabel(line) {
    if (line.label_id != null && !labelIds.has(line.label_id)) bad('A shopping line names an unknown label.');
  }
  if (data.shopping) {
    if (data.shopping.id !== S.LIST_ID) bad('The main Shopping list must keep its fixed ID.');
    for (const line of data.shopping.lines) {
      checkLabel(line);
      if (line.history.some(h => h.action === 'labelled' && Date.parse(h.at) > now)) bad('A shopping line was labelled after the loaded time.');
    }
  }
  checkRecords(lists, 'shopping list', new Set([nameKey(S.LIST_NAME)]));
  const lineIds = new Set();
  for (const list of lists) for (const line of list.lines) {
    if (lineIds.has(line.id)) bad('Duplicate manual shopping line ID.');
    lineIds.add(line.id);
    checkLabel(line);
    try { S.manualFields(data, line); } catch (e) { if (!e.code) throw e; bad(e.message); }
    S.checkManualHistory(data, line, list.updated_at, 'invalid_seed');
  }
}

function records(data) {
  const lists = data.shopping_lists || [];
  return [...(data.labels || []), ...lists, ...lists.flatMap(l => l.lines)];
}
module.exports = {
  READS: {'shopping.lists.get': listsGet, 'labels.list': labelsList},
  WRITES: {'shopping.lists.set': listsSet, 'shopping.lists.remove': listsRemove, 'shopping.item.move': S.itemMove,
    'labels.set': labelsSet, 'labels.remove': labelsRemove},
  validateSeed, records, objects: data => records(data).map(r => r.id), codes: []
};
