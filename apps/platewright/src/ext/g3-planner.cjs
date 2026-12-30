'use strict';
// Meal plan rules, random meals and moving meals between dated slots.
const {createHash} = require('node:crypto');
const c = require('../common.cjs');
const P = require('../plan.cjs');
const {copy, fail, slotText} = c;

// G2 cookbook filter subset. Match any requested ID within a kind unless its switch
// requires all of them. Different kinds and different applicable rules always intersect.
const ORGANIZERS = [
  ['category_ids', 'require_all_categories', 'categories', 'category'],
  ['tag_ids', 'require_all_tags', 'tags', 'tag'],
  ['tool_ids', 'require_all_tools', 'kitchen_tools', 'kitchen tool']
];
function normalizeFilter(data, input, code = 'not_found') {
  const filter = {};
  for (const [key, all, records, name] of ORGANIZERS) {
    const ids = input[key] || [];
    for (const id of ids) {
      if (!(data[records] || []).some(r => r.id === id)) fail(code, `There is no ${name} with ID ${id}.`);
    }
    filter[key] = [...ids];
    filter[all] = input[all] ?? false;
  }
  return filter;
}
function matches(data, recipe, filter) {
  return ORGANIZERS.every(([key, all]) => {
    const ids = filter[key] || [], has = id => (recipe[key] || []).includes(id);
    return !ids.length || (filter[all] ? ids.every(has) : ids.some(has));
  });
}

const rules = data => data.plan_rules || [];
function listRules(ctx, data) {
  return {rules: rules(data).map(r => ({...r, filter: normalizeFilter(data, r.filter)}))};
}
function ruleById(data, id) {
  const rule = rules(data).find(r => r.id === id);
  if (!rule) fail('not_found', 'That meal plan rule does not exist. Read the rules again.');
  return rule;
}
function setRule(ctx, data, args) {
  const current = args.id ? ruleById(data, args.id) : null;
  const fields = {day: args.day, meal: args.meal, filter: normalizeFilter(data, args.filter), updated_at: ctx.virtual_now};
  if (current) {
    Object.assign(current, fields);
    return {id: current.id, state: 'updated'};
  }
  if (rules(data).length >= 5000) fail('invalid_state', 'The meal plan already has 5,000 rules. Remove a rule first.');
  const id = c.nextId('pr-', rules(data).map(r => r.id));
  (data.plan_rules ??= []).push({id, ...fields, created_at: ctx.virtual_now});
  return {id, state: 'created'};
}
function removeRule(ctx, data, args) {
  const {id} = ruleById(data, args.id);
  data.plan_rules = data.plan_rules.filter(r => r.id !== id);
  return {id, state: 'removed'};
}

// The first recipe in G1's seeded random order, independent of the order in the seed.
function pick(recipes, seed) {
  let first, lowest;
  for (const recipe of recipes) {
    const hash = createHash('sha256').update(seed + '\0' + recipe.id).digest('hex');
    if (!first || hash < lowest) { first = recipe; lowest = hash; }
  }
  return first;
}

function randomMeal(ctx, data, args) {
  const {id, seed = args.request_id} = args;
  const {date, meal} = P.parseSlotId(id), today = c.today(ctx, data);
  if (date < today) fail('past_slot', `The ${slotText(id)} has passed. Choose another meal.`);
  let slot = P.slotOf(data, id);
  if (slot && ['cooked', 'skipped'].includes(slot.state)) fail('invalid_state', `The ${slotText(id)} was ${slot.state}. Choose another meal.`);
  if (slot && slot.dishes.length >= 10) fail('invalid_state', `The ${slotText(id)} already has ten dishes. Remove one first.`);
  P.checkRoom(data, slot);
  const weekday = c.weekday(date);
  const applied = rules(data).filter(r => (r.day === 'any' || r.day === weekday) && (r.meal === 'any' || r.meal === meal));
  const candidates = data.recipes.filter(r => !r.archived && applied.every(rule => matches(data, r, rule.filter)));
  const recipe = pick(candidates, seed);
  if (!recipe) fail('no_match', `No active recipe matches the meal plan for ${slotText(id)}.`);
  const who = P.agentWho(ctx, data, args);
  if (slot?.state === 'planned') {
    // Appending preserves the existing dishes, even leftovers whose source has since changed.
    slot.dishes.push({recipe_id: recipe.id, servings: null});
    slot.updated_at = who.at;
    slot.history.push(P.historyRow(who, 'replaced', slot));
  } else {
    slot = P.setSlot(data, id, {dishes: [{recipe_id: recipe.id}]}, who, today);
  }
  return {id, recipe_id: recipe.id, seed, rules_applied: applied.map(r => r.id), flags: P.flags(data, slot)};
}

function checkDependents(data, source) {
  const dependent = data.plan.filter(s => ['planned', 'cooked'].includes(s.state) && s.dishes.some(d => d.leftovers_of === source.id))
    .sort((a, b) => P.order(a).localeCompare(P.order(b)));
  if (dependent.length) {
    const meals = dependent.map(s => slotText(s.id)).join(', ');
    fail('conflict', `Cannot move ${slotText(source.id)}. These meals use its leftovers: ${meals}.`);
  }
}

// Keep each slot's own identity and history. The incoming content is read from the
// original plan, so the second half of a swap cannot overwrite the first.
function transfer(draft, id, incoming, who, action, moved) {
  const existing = P.slotOf(draft, id);
  const slot = existing || {id, ...P.parseSlotId(id), history: []};
  const dishes = incoming ? P.normalizeDishes(draft, id, slot, incoming.dishes) : [];
  Object.assign(slot, {state: incoming ? 'planned' : 'cleared', dishes, attendees: copy(incoming?.attendees ?? []),
    guests: copy(incoming?.guests ?? []), note: incoming?.note ?? null, title: incoming?.title ?? null, cooked: null, updated_at: who.at});
  slot.history.push({...P.historyRow(who, action, slot), moved});
  if (!existing) draft.plan.push(slot);
  return slot;
}

function move(ctx, data, args) {
  const {id, to} = args, today = c.today(ctx, data);
  const fromPos = P.parseSlotId(id), toPos = P.parseSlotId(to);
  if (id === to) fail('invalid_arguments', 'Choose a different meal to move to.');
  if (fromPos.date < today) fail('past_slot', `The ${slotText(id)} has passed and cannot move.`);
  if (toPos.date < today) fail('past_slot', `The ${slotText(to)} has passed. Choose another meal.`);
  const from = P.slotOf(data, id), target = P.slotOf(data, to);
  if (from?.state !== 'planned') fail('invalid_state', `Only a planned meal can move. There is no planned ${slotText(id)}.`);
  if (target?.state === 'cooked') fail('invalid_state', `The ${slotText(to)} was cooked and cannot change.`);
  const swapped = target?.state === 'planned';
  if (swapped && !args.swap) {
    const name = target.title || target.dishes.map(d => c.recipe(data, d.recipe_id).title).join(', ');
    fail('conflict', `The ${slotText(to)} already has ${name}. Swap the meals or clear it first.`);
  }
  P.checkRoom(data, from);
  P.checkRoom(data, target);
  checkDependents(data, from);
  if (swapped) checkDependents(data, target);

  const draft = copy(data), who = P.agentWho(ctx, data, args);
  const destination = transfer(draft, to, from, who, 'moved_in', id);
  transfer(draft, id, swapped ? target : null, who, 'moved_out', to);
  const flags = P.flags(draft, destination);
  // Commit the two slots together only after both directions pass the leftover checks.
  data.plan = draft.plan;
  return {id: to, from: id, state: 'planned', swapped, flags};
}

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const ids = new Set();
  for (const rule of rules(data)) {
    if (ids.has(rule.id)) bad(`Duplicate meal plan rule ${rule.id}.`);
    ids.add(rule.id);
    if (Date.parse(rule.created_at) > Date.parse(rule.updated_at) || Date.parse(rule.updated_at) > Date.parse(ctx.virtual_now)) {
      bad(`Meal plan rule ${rule.id} has inconsistent dates.`);
    }
    normalizeFilter(data, rule.filter, 'invalid_seed');
  }
  const slots = new Map(data.plan.map(s => [s.id, s]));
  for (const slot of data.plan) {
    if (slot.title != null && !slot.title.trim()) bad(`Slot ${slot.id} has a blank title.`);
    if (!slot.dishes.length && slot.state !== 'cleared' && !slot.title) bad(`Slot ${slot.id} needs a dish or a title.`);
    if (!slot.dishes.length && slot.cooked && (slot.cooked.deducted || slot.cooked.short.length)) bad(`Slot ${slot.id} is a note and cannot use pantry stock.`);
    for (const row of slot.history) {
      if (row.title != null && !row.title.trim()) bad(`Slot ${slot.id} has a blank history title.`);
      const otherAction = row.action === 'moved_in' ? 'moved_out' : row.action === 'moved_out' ? 'moved_in' : null;
      if (!otherAction) {
        if (row.moved != null) bad(`Slot ${slot.id} has a move link on a ${row.action} row.`);
        continue;
      }
      // Both halves are written together, including on a swap. A link to an unrelated
      // meal or another move between the same slots cannot stand in for the other half.
      const other = slots.get(row.moved);
      if (!other || other === slot || !other.history.some(h => h.action === otherAction && h.moved === slot.id &&
          h.at === row.at && h.actor === row.actor && h.by === row.by && h.request_id === row.request_id)) {
        bad(`Slot ${slot.id} has an unmatched move in its history.`);
      }
    }
  }
}

module.exports = {
  READS: {'plan.rules.list': listRules},
  WRITES: {'plan.slot.move': move, 'plan.rules.set': setRule, 'plan.rules.remove': removeRule, 'plan.slot.random': randomMeal},
  validateSeed, records: rules, objects: data => rules(data).map(r => r.id), codes: ['no_match']
};
