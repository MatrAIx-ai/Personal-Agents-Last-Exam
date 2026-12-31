'use strict';
// Rules use G2's cookbook filter (scripts/contracts/g2-organizers.cjs, defs.cookbook_filter): every field
// optional on input and in the seed; reads return all eight fields.
function filter(h, complete = false) {
  const {properties} = h.defs.cookbook_filter;
  return h.obj(properties, complete ? [] : Object.keys(properties));
}

function seed(h) {
  const {C, DATE, SLOT, TS, defs, arr, en, obj} = h;
  defs.plan_day = obj({date: DATE, weekday: en(C.WEEKDAYS), slot_ids: arr(SLOT, {maxItems: C.MEALS.length, uniqueItems: true})});
  defs.plan_rule = obj({id: {type: 'string', pattern: '^pr-[0-9]{4}$'}, day: en([...C.WEEKDAYS, 'any']), meal: en([...C.MEALS, 'any']),
    filter: filter(h), created_at: TS, updated_at: TS});
  return {properties: {plan_rules: h.list('plan_rule')}, optional: ['plan_rules']};
}

function tools(h) {
  const {tool, ID, SLOT, BOOL, FLAG, str, arr, en, obj} = h;
  const rule = h.defs.plan_rule.properties, target = 'current household plan';
  tool('plan.rules.list', 'List meal plan rules in the order they apply. A random meal must match every applicable rule.',
    {}, {rules: arr(obj({...rule, filter: filter(h, true)}))}, {read: true, target});
  tool('plan.slot.move', 'Move a planned meal to another slot. Set swap to exchange two planned meals. Neither meal can be past or cooked. Change any meals that take its leftovers first.',
    {id: SLOT, to: SLOT, swap: BOOL}, {id: SLOT, from: SLOT, state: {const: 'planned'}, swapped: BOOL, flags: arr(FLAG)}, {optional: ['swap'], target});
  tool('plan.rules.set', 'Create a meal plan rule or replace one by id. Day and meal can each be any. The filter is the cookbook filter: an empty filter accepts every recipe; each set of organizer IDs matches any of its values unless its require_all switch is true; query and favourites_of narrow it as in recipes.search.',
    {id: ID, day: rule.day, meal: rule.meal, filter: rule.filter}, {id: rule.id, state: en(['created', 'updated'])}, {optional: ['id'], target});
  tool('plan.rules.remove', 'Remove a meal plan rule by id. Meals already planned stay as they are.',
    {id: ID}, {id: rule.id, state: {const: 'removed'}}, {target});
  tool('plan.slot.random', 'Choose an active recipe matching all rules for this weekday and meal, or return no_match. The seed defaults to request_id. Add the dish at default servings, keeping any title and note, up to ten dishes.',
    {id: SLOT, seed: str(100)}, {id: SLOT, recipe_id: ID, seed: str(100), rules_applied: arr(ID), flags: arr(FLAG)}, {optional: ['seed'], target});
}

module.exports = {seed, tools, events: () => []};
