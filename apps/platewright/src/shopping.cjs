'use strict';
// The main list comes from planned meals and the pantry. Manual lines, ticks, exclusions and
// labels survive regeneration. The other lists hold only lines added by hand.
const crypto = require('node:crypto');
const c = require('./common.cjs');
const u = require('./units.cjs');
const R = require('./recipes.cjs');
const P = require('./plan.cjs');
const {fail, copy, exact} = c;

const LIST_ID = 'shopping-list', LIST_NAME = 'Shopping list', DEFAULT_COLOR = '#959595';

function plannedSlots(data, start, end) {
  return data.plan.filter(s => s.state === 'planned' && s.date >= start && s.date <= end).sort((a, b) => P.order(a).localeCompare(P.order(b)));
}

// Everything the list is built from. Any committed change to it makes a current list read stale.
// Meals without dishes (a note-only meal such as "Eating out", or a cleared slot) add nothing to the list,
// so they are left out: adding, moving, marking or retitling a note keeps a current list current, while
// replacing a dish with a note still changes the inputs (the dish's slot drops out).
function fingerprint(data, start, end) {
  const slots = data.plan.filter(s => s.date >= start && s.date <= end && s.dishes.length).sort((a, b) => a.id.localeCompare(b.id))
    .map(s => ({id: s.id, state: s.state, dishes: s.dishes, attendees: s.attendees, guests: s.guests}));
  const ids = new Set(slots.flatMap(s => s.dishes.map(d => d.recipe_id)));
  const recipes = data.recipes.filter(r => ids.has(r.id)).map(r => ({id: r.id, revision: r.revision, archived: r.archived}));
  const inputs = {start, end, slots, recipes, pantry: [...data.pantry].sort((a, b) => a.ingredient_id.localeCompare(b.ingredient_id)).map(p => [p.ingredient_id, p.quantity, p.unit, p.use_by]),
    members: data.members.map(m => ({id: m.person_id, factor: m.portion_factor, constraints: m.constraints.map(x => ({...x, history: x.history.length}))}))};
  return crypto.createHash('sha256').update(JSON.stringify(inputs)).digest('hex');
}

// Adds up the exact quantities of every planned recipe dish per ingredient in the unit it is bought in
// (or the base unit of the line's dimension when that cannot be converted), takes pantry stock use by
// use in meal order (a lot only for meals on or before its use-by date, and never once the clock has
// passed that date), and rounds up once at the end.
function derive(data, start, end, todayDate) {
  const ingredients = R.ingredientsMap(data), groups = new Map(), uses = [], optional = [];
  for (const slot of plannedSlots(data, start, end)) {
    for (const dish of slot.dishes.filter(d => !P.isLeftover(d))) {
      const content = P.dishContent(data, slot, dish.recipe_id), factor = P.dishServings(data, slot, dish) / content.servings;
      for (const line of content.lines) {
        const ing = ingredients.get(line.ingredient_id), need = exact(line.quantity * factor);
        if (line.optional) {
          optional.push({ingredient_id: ing.id, name: ing.name, ...u.shown(need, line.unit, ing), slot_id: slot.id, recipe_id: dish.recipe_id});
          continue;
        }
        let unit = ing.buy_unit, value = u.tryConvert(need, line.unit, unit, ing);
        if (value === null) { unit = u.BASE[u.dimension(line.unit)]; value = u.tryConvert(need, line.unit, unit, ing); }
        const key = ing.id + '|' + unit;
        const g = groups.get(key) || {ingredient_id: ing.id, unit, total: 0, used: 0, slots: [], first_needed: slot.date};
        g.total = exact(g.total + value);
        if (!g.slots.includes(slot.id)) g.slots.push(slot.id);
        groups.set(key, g);
        uses.push({group: g, date: slot.date, amount: value});
      }
    }
  }
  const expiring = [], uncounted = [];
  const stock = new Map(data.pantry.filter(p => p.quantity > 0).map(p => [p.ingredient_id, {...p}]));
  for (const use of uses) {
    const g = use.group, ing = ingredients.get(g.ingredient_id), item = stock.get(g.ingredient_id);
    if (!item || item.quantity <= 1e-9) continue;
    if (item.use_by && (item.use_by < use.date || item.use_by < todayDate)) {
      // The rest of this lot expires before this meal: not counted, listed once.
      if (!expiring.some(e => e.ingredient_id === ing.id)) expiring.push({ingredient_id: ing.id, name: ing.name, quantity: item.quantity, unit: item.unit, use_by: item.use_by, first_needed: use.date});
      continue;
    }
    const available = u.tryConvert(item.quantity, item.unit, g.unit, ing);
    if (available === null) {
      if (!uncounted.some(x => x.ingredient_id === ing.id && x.needed_unit === g.unit)) uncounted.push({ingredient_id: ing.id, name: ing.name, quantity: item.quantity, unit: item.unit, needed_unit: g.unit, reason: 'no_conversion'});
      continue;
    }
    const take = Math.min(available, use.amount);
    g.used = exact(g.used + take);
    item.quantity = exact(item.quantity - u.tryConvert(take, g.unit, item.unit, ing));
  }
  const lines = [];
  const ordered = [...groups.values()].sort((a, b) => a.first_needed.localeCompare(b.first_needed) || a.ingredient_id.localeCompare(b.ingredient_id) || a.unit.localeCompare(b.unit));
  for (const g of ordered) {
    const ing = ingredients.get(g.ingredient_id), remaining = exact(g.total - g.used);
    if (remaining > 1e-9) lines.push({ingredient_id: ing.id, unit: g.unit, quantity: u.roundUp(remaining, g.unit, ing), exact: remaining,
      needed_total: g.total, from_pantry: g.used, slots: g.slots, first_needed: g.first_needed});
  }
  return {lines, optional_lines: optional, expiring_before_use: expiring, stock_not_counted: uncounted};
}

const agentWho = (ctx, data, args) => ({at: ctx.virtual_now, actor: 'agent', by: data.owner_person_id, request_id: args.request_id, event_id: null});
function lineRow(who, action) {
  return {at: who.at, actor: who.actor, by: who.by, action, request_id: who.request_id, event_id: who.event_id};
}
function checkHistory(line, extra = 1) {
  if (line.history.length + extra > 200) fail('invalid_state', 'There is no room for another change in this shopping line’s history.');
}
function newLineId(list) {
  const id = 'sl-' + String(list.next_line).padStart(4, '0');
  list.next_line += 1;
  return id;
}

function ingredientLabels(data, except) {
  const defaults = new Map();
  for (const label of data.labels || []) {
    if (label !== except) for (const id of label.ingredient_ids) defaults.set(id, label);
  }
  return defaults;
}

function generate(ctx, data, args) {
  const {start, end} = P.window(ctx, data, args, 28);
  const who = agentWho(ctx, data, args), d = derive(data, start, end, c.today(ctx, data));
  const list = copy(data.shopping) || {id: LIST_ID, start, end, generated_at: who.at, generation: 0, fingerprint: '', next_line: 1, lines: [], optional_lines: [], expiring_before_use: [], stock_not_counted: []};
  const defaults = ingredientLabels(data);
  const old = list.lines, kept = [], added = [], dropped = [], surplus = [];
  const derivedKey = l => l.ingredient_id + '|' + l.unit;
  const previous = new Map(old.filter(l => l.kind === 'derived').map(l => [derivedKey(l), l]));
  const fresh = d.lines.map(n => {
    const was = previous.get(derivedKey(n));
    previous.delete(derivedKey(n));
    const line = was || {id: newLineId(list), kind: 'derived', ingredient_id: n.ingredient_id, text: null, state: 'needed', excluded_reason: null,
      origin: who, history: [lineRow(who, 'derived')], label_id: defaults.get(n.ingredient_id)?.id ?? null};
    (was ? kept : added).push(line.id);
    if (was && was.surplus) { checkHistory(line); line.history.push(lineRow(who, 'needed_again')); }
    return Object.assign(line, {quantity: n.quantity, unit: n.unit, exact: n.exact, needed_total: n.needed_total, from_pantry: n.from_pantry,
      slots: n.slots, first_needed: n.first_needed, surplus: false});
  });
  // Derived lines no longer needed: a ticked one stays and reads surplus; the others are dropped.
  for (const line of previous.values()) {
    if (line.state === 'ticked') {
      if (!line.surplus) { checkHistory(line); line.history.push(lineRow(who, 'surplus')); }
      line.surplus = true;
      surplus.push(line.id);
      fresh.push(line);
    } else dropped.push(line.id);
  }
  list.lines = [...fresh, ...old.filter(l => l.kind === 'manual')];
  if (list.lines.length > 1000) fail('invalid_state', 'This shopping list would exceed 1,000 lines. Choose a shorter window.');
  Object.assign(list, {start, end, generated_at: who.at, generation: list.generation + 1, fingerprint: fingerprint(data, start, end),
    optional_lines: d.optional_lines, expiring_before_use: d.expiring_before_use, stock_not_counted: d.stock_not_counted});
  data.shopping = list;
  return {id: list.id, state: 'current', start, end, generation: list.generation, line_count: list.lines.length, added, kept, dropped, surplus};
}

function orderedLabels(data) {
  return [...(data.labels || [])].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
}

// Preserve line order both in the list and within each nonempty group. A missing label on an
// older seed means unlabelled, even if the ingredient has since acquired a default.
function linesView(data, stored) {
  const names = new Map(data.ingredients.map(i => [i.id, i.name]));
  const lines = stored.map(l => ({...copy(l), kind: l.kind || 'manual', label_id: l.label_id ?? null,
    name: l.ingredient_id ? names.get(l.ingredient_id) : l.text}));
  const byLabel = new Map();
  for (const l of lines) {
    if (!byLabel.has(l.label_id)) byLabel.set(l.label_id, []);
    byLabel.get(l.label_id).push(l.id);
  }
  const labels = orderedLabels(data);
  labels.push({id: null, name: 'Unlabelled', color: DEFAULT_COLOR});
  const groups = labels.filter(l => byLabel.has(l.id)).map(l => ({label_id: l.id, name: l.name, color: l.color, line_ids: byLabel.get(l.id)}));
  return {lines, groups};
}

function view(ctx, data) {
  if (!data.shopping) return {list: null};
  const {lines, ...list} = data.shopping;
  return {list: {...copy(list), name: LIST_NAME, stale: fingerprint(data, list.start, list.end) !== list.fingerprint,
    ...linesView(data, lines)}};
}

// ---- Line writes ------------------------------------------------------------------------------------------
function needList(data, id = LIST_ID) {
  if (id === LIST_ID) {
    if (!data.shopping) fail('no_list', 'Generate the main shopping list first.');
    return data.shopping;
  }
  const list = (data.shopping_lists || []).find(l => l.id === id);
  if (!list) fail('not_found', 'That shopping list could not be found. Read the lists again.');
  return list;
}
function needLine(list, id) {
  const line = list.lines.find(l => l.id === id);
  if (!line) fail('not_found', 'That line is not on the list (it may have been removed). Read the list again.');
  return line;
}
function touch(data, list, at) {
  if (list !== data.shopping) list.updated_at = at;
}

// Check all histories first, then put the same account and request on every affected line.
function clearLineLabels(ctx, data, args) {
  const who = agentWho(ctx, data, args), affected = [];
  for (const list of [data.shopping, ...(data.shopping_lists || [])]) {
    if (!list) continue;
    for (const line of list.lines) if (line.label_id === args.id) {
      checkHistory(line);
      affected.push({list, line});
    }
  }
  for (const {list, line} of affected) {
    line.label_id = null;
    line.history.push(lineRow(who, 'labelled'));
    touch(data, list, who.at);
  }
}

// Validates the item fields of a manual line; returns them normalized.
function manualFields(data, input, current = null) {
  const merged = {ingredient_id: current ? current.ingredient_id : null, text: current ? current.text : null,
    quantity: current ? current.quantity : null, unit: current ? current.unit : null};
  for (const k of ['ingredient_id', 'text', 'quantity', 'unit']) if (input[k] !== undefined) merged[k] = input[k];
  if (typeof merged.text === 'string') merged.text = merged.text.trim() || null;
  if (!merged.ingredient_id && !merged.text) fail('invalid_arguments', 'Give the manual line an ingredient or a description.');
  if (merged.quantity !== null && (!(merged.quantity > 0) || !Number.isFinite(merged.quantity))) fail('invalid_quantity', 'A line quantity must be positive.');
  if (merged.quantity !== null && merged.quantity > c.LIMITS.quantity) fail('invalid_quantity', 'A line quantity can be at most 1,000,000.');
  if (merged.ingredient_id) {
    const ing = c.ingredient(data, merged.ingredient_id);
    if (merged.quantity !== null && merged.unit === null) fail('invalid_quantity', `Give the unit of the ${ing.name} quantity.`);
    if (merged.unit !== null && !u.measurable(ing, merged.unit)) fail('invalid_quantity', `${ing.name} cannot be measured in ${c.words(merged.unit)}.`);
  }
  if (merged.unit !== null && merged.quantity === null) fail('invalid_quantity', 'A unit needs a quantity.');
  return merged;
}
// Each list has one storage format. Only moves between two manual lists keep a li- ID.
function insertManual(data, list, fields, who, keepId) {
  if (list.lines.length >= 1000) fail('invalid_state', 'A shopping list can hold up to 1,000 lines.');
  let line;
  if (list === data.shopping) {
    line = {id: newLineId(list), kind: 'manual', ...fields, exact: null, needed_total: null, from_pantry: null,
      excluded_reason: null, surplus: false, slots: [], first_needed: null};
  } else {
    const id = keepId || c.nextId('li-', data.shopping_lists.flatMap(l => l.lines.map(x => x.id)));
    if (!/^li-\d{4}$/.test(id)) fail('invalid_state', 'The household has no free shopping line numbers.');
    line = {id, ...fields};
  }
  list.lines.push(line);
  touch(data, list, who.at);
  return line;
}
function addManual(data, input, who, list = needList(data)) {
  const fields = manualFields(data, input), history = [lineRow(who, 'added')];
  if (input.label_id) history.push(lineRow(who, 'labelled'));
  if (input.ticked) history.push(lineRow(who, 'ticked'));
  return insertManual(data, list, {...fields, state: input.ticked ? 'ticked' : 'needed',
    label_id: input.label_id ?? null, origin: who, history}, who);
}
// A line as a person names it in a message: its ingredient or its text, and whether it was added by
// hand (a list can hold a derived and a manual line of the same ingredient).
const lineName = (data, l) => l.ingredient_id ? c.ingredient(data, l.ingredient_id).name : l.text;
const lineLabel = (data, l) => lineName(data, l) + (l.kind === 'derived' ? '' : ' (added by hand)');

// A moved line can predate its current list. Its history must still run from addition to the
// current tick state in time order. Older main-list seeds did not have to satisfy this rule.
function checkManualHistory(data, line, updatedAt, code) {
  const invalid = reason => fail(code, `The history of ${lineName(data, line)} ${reason}.`);
  const end = Date.parse(updatedAt);
  let last = Date.parse(line.origin.at), state = 'needed';
  if (line.history[0]?.action !== 'added') invalid('must start when the line was added');
  for (const [i, row] of line.history.entries()) {
    const at = Date.parse(row.at);
    if (!(last <= at && at <= end)) invalid('has dates out of order or after the last list update');
    last = at;
    if (i === 0 || row.action === 'changed' || row.action === 'labelled') continue;
    if (row.action === 'ticked' && state === 'needed') state = 'ticked';
    else if (row.action === 'unticked' && state === 'ticked') state = 'needed';
    else invalid('contains a change that cannot be made to a manual line');
  }
  if (state !== line.state) invalid('disagrees with its tick state');
}

// needed <-> ticked for any line; needed <-> excluded for derived lines only.
function tick(data, line, ticked, who) {
  if (line.state === 'excluded') fail('invalid_state', `${lineLabel(data, line)} is not being bought. Put it back on the list before ticking it.`);
  if ((line.state === 'ticked') === ticked) fail('invalid_state', `${lineLabel(data, line)} ${ticked ? 'is already ticked' : 'is not ticked'}.`);
  checkHistory(line);
  line.state = ticked ? 'ticked' : 'needed';
  line.history.push(lineRow(who, ticked ? 'ticked' : 'unticked'));
}

function itemSet(ctx, data, args) {
  const list = needList(data, args.list_id), who = agentWho(ctx, data, args);
  const edit = ['ingredient_id', 'text', 'quantity', 'unit'].some(k => args[k] !== undefined);
  if (args.ticked !== undefined && args.excluded !== undefined) fail('invalid_arguments', 'Tick and exclude a line in separate calls.');
  if (args.reason !== undefined && args.excluded !== true) fail('invalid_arguments', 'Only give a reason when excluding a line.');
  if (args.label_id && !(data.labels || []).some(l => l.id === args.label_id)) fail('not_found', 'That shopping label could not be found.');
  if (!args.id) {
    if (args.excluded !== undefined) fail('invalid_arguments', 'Only a derived line can be excluded.');
    const line = addManual(data, args, who, list);
    return {id: line.id, state: line.state, kind: 'manual'};
  }
  // An edit, label and tick can arrive together. Finish all three on a copy before committing.
  const current = needLine(list, args.id), line = copy(current);
  if (!edit && args.ticked === undefined && args.excluded === undefined && args.label_id === undefined) fail('invalid_arguments', 'Nothing to change on the line.');
  if (line.kind === 'derived') {
    if (edit) fail('derived_line', `${lineLabel(data, line)} comes from the plan and changes only when the list is generated again. Exclude it or add a manual line.`);
    if (args.excluded !== undefined) {
      if (line.state === 'ticked') fail('invalid_state', `${lineLabel(data, line)} is ticked. Untick it before excluding it.`);
      if ((line.state === 'excluded') === args.excluded) fail('invalid_state', `${lineLabel(data, line)} ${args.excluded ? 'is already excluded' : 'is not excluded'}.`);
      if (args.excluded && !(args.reason && args.reason.trim())) fail('invalid_arguments', 'Excluding a derived line needs a reason.');
      line.state = args.excluded ? 'excluded' : 'needed';
      line.excluded_reason = args.excluded ? args.reason.trim() : null;
      line.history.push(lineRow(who, args.excluded ? 'excluded' : 'included'));
    }
  } else {
    if (args.excluded !== undefined) fail('invalid_state', `${lineName(data, line)} was added by hand. Remove it instead of excluding it.`);
    if (edit) {
      Object.assign(line, manualFields(data, args, line));
      line.history.push(lineRow(who, 'changed'));
    }
  }
  if (args.label_id !== undefined) {
    line.label_id = args.label_id;
    line.history.push(lineRow(who, 'labelled'));
  }
  if (args.ticked !== undefined) tick(data, line, args.ticked, who);
  checkHistory(line, 0);
  Object.assign(current, line);
  touch(data, list, who.at);
  return {id: line.id, state: line.state, kind: line.kind || 'manual'};
}

function itemRemove(ctx, data, args) {
  const list = needList(data, args.list_id), line = needLine(list, args.id);
  if (line.kind === 'derived') fail('derived_line', `${lineLabel(data, line)} comes from the plan. Exclude it with a reason instead of removing it.`);
  list.lines = list.lines.filter(l => l.id !== line.id);
  touch(data, list, ctx.virtual_now);
  return {id: line.id, state: 'removed', kind: 'manual'};
}

function itemMove(ctx, data, args) {
  if ((args.list_id ?? LIST_ID) === args.to_list_id) fail('invalid_arguments', 'Choose a different shopping list for the line.');
  const from = needList(data, args.list_id), to = needList(data, args.to_list_id), line = needLine(from, args.id);
  if (line.state !== 'needed') fail('invalid_state', `${lineLabel(data, line)} is ${line.state}. Only needed lines can move.`);
  const who = agentWho(ctx, data, args), derived = line.kind === 'derived';
  // A plan line keeps its original slot links and history. Its new manual copy must fit the
  // manual quantity bounds. Finish all source checks before the destination allocates an ID.
  const fields = manualFields(data, line);
  if (derived) checkHistory(line);
  else if (from === data.shopping) checkManualHistory(data, line, who.at, 'invalid_state');
  const keepId = from !== data.shopping && to !== data.shopping ? line.id : undefined;
  const moved = insertManual(data, to, {...fields, state: 'needed', label_id: line.label_id ?? null,
    origin: derived ? who : line.origin, history: derived ? [lineRow(who, 'added')] : line.history}, who, keepId);
  if (derived) {
    line.state = 'excluded';
    line.excluded_reason = 'Moved to ' + to.name;
    line.history.push(lineRow(who, 'excluded'));
  } else from.lines = from.lines.filter(l => l !== line);
  touch(data, from, who.at);
  return {id: moved.id, list_id: to.id, kind: 'manual', state: 'needed'};
}

module.exports = {fingerprint, generate, view, needList, addManual, tick, itemSet, itemRemove, itemMove,
  LIST_ID, LIST_NAME, DEFAULT_COLOR, manualFields, checkManualHistory, ingredientLabels, orderedLabels, linesView, clearLineLabels};
