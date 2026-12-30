'use strict';
// Behaviour across the r3 function groups that no single group could test on its own: note-only meals
// (g3) against shopping (g4) and made-it (g1); random meals (g3) under rules on organizers (g2) and G1's
// random order; ratings and favourites (g1) in cookbooks and Finder (g2); plan-derived items on the main
// list with labels (g4); JSON editing (g1) with organizer links (g2); search order (g1) with organizer
// filters (g2) and paging.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');
const {withNotes} = require('../scripts/fixture-ext/g3-planner.cjs');
const minimal = require('../fixtures/minimal.json');

const P = 'platewright.';
const madeState = f => f.data.recipes.map(r => {
  const g = f.call(P + 'recipes.get', {id: r.id}).recipe;
  return [r.id, g.last_made, g.timeline.map(t => t.id)];
});

test('r3: a note-only meal moved, skipped and cooked changes no shopping list and no made-it record', () => {
  const f = fixture({seed: withNotes(minimal), logging: false});
  f.call(P + 'shopping.generate', {start: '2026-11-08', end: '2026-11-22'});
  const list = f.call(P + 'shopping.get').list, lists = f.call(P + 'shopping.lists.get', {}).lists;
  const stored = JSON.stringify(f.data.shopping), made = madeState(f);
  assert.equal(list.stale, false);
  const unchanged = step => {
    assert.deepEqual(f.call(P + 'shopping.get').list, list, step);
    assert.deepEqual(f.call(P + 'shopping.lists.get', {}).lists, lists, step);
    assert.equal(JSON.stringify(f.data.shopping), stored, step);
    assert.deepEqual(madeState(f), made, step);
  };
  // Pizza night out (a note on 21 November) moved inside the window, then retitled.
  f.call(P + 'plan.slot.move', {id: '2026-11-21:dinner', to: '2026-11-22:dinner'});
  unchanged('moved');
  f.call(P + 'plan.slot.set', {id: '2026-11-22:dinner', dishes: [], title: 'Pizza night at Nonna\'s'});
  unchanged('retitled');
  // Two notes today: one cooked, one skipped.
  f.call(P + 'plan.slot.set', {id: '2026-11-08:lunch', dishes: [], title: 'Lunch at the market'});
  f.call(P + 'plan.slot.set', {id: '2026-11-08:breakfast', dishes: [], title: 'Brunch at the cafe'});
  unchanged('planned notes');
  const cooked = f.call(P + 'plan.slot.mark', {id: '2026-11-08:lunch', status: 'cooked', deduct_pantry: true});
  assert.equal(cooked.deducted, false);
  f.call(P + 'plan.slot.mark', {id: '2026-11-08:breakfast', status: 'skipped'});
  unchanged('cooked and skipped notes');
  // Replacing a dish with a note does change the inputs: that dish left the plan.
  f.call(P + 'plan.slot.set', {id: '2026-11-10:dinner', dishes: [], title: 'Takeaway'});
  assert.equal(f.call(P + 'shopping.get').list.stale, true);
});

test('r3: a random meal under a rule on organizers is G1\'s random pick among the rule\'s recipes', () => {
  const f = fixture({logging: false});
  const rule = f.call(P + 'plan.rules.list').rules.find(r => r.day === 'monday' && r.meal === 'dinner');
  assert.deepEqual(rule.filter.category_ids, ['D']);
  const dinner = new Set(f.call(P + 'recipes.search', {category_ids: ['D'], limit: 100}).items.map(r => r.id));
  for (let week = 0; week < 4; week++) {
    const id = require('../src/common.cjs').addDays('2026-11-16', 7 * week) + ':dinner', seed = 'week-' + week;
    const picked = f.call(P + 'plan.slot.random', {id, seed});
    assert.deepEqual(picked.rules_applied, [rule.id]);
    assert.ok(dinner.has(picked.recipe_id), picked.recipe_id);
    assert.equal(picked.recipe_id, f.call(P + 'recipes.random', {category_ids: ['D'], seed}).recipe.id);
  }
  // A rule that also uses text and a member's favourites narrows the same way recipes.search does.
  f.call(P + 'recipes.rate', {id: 'rec-chicken-traybake', favourite: true});
  f.call(P + 'plan.rules.set', {day: 'tuesday', meal: 'dinner', filter: {category_ids: ['D'], favourites_of: f.data.owner_person_id}});
  const tuesday = f.call(P + 'plan.slot.random', {id: '2026-11-17:dinner', seed: 'x'});
  assert.equal(tuesday.recipe_id, 'rec-chicken-traybake');
  f.call(P + 'plan.rules.set', {day: 'tuesday', meal: 'lunch', filter: {category_ids: ['D'], query: 'no such dish anywhere'}});
  assert.equal(f.refuse(P + 'plan.slot.random', {id: '2026-11-17:lunch', seed: 'x'}), 'no_match');
  // The organizer a rule uses cannot be removed while the rule names it.
  assert.equal(f.refuse(P + 'organizers.remove', {kind: 'category', id: 'D'}), 'conflict');
});

test('r3: cookbooks and Finder show ratings and favourites, and a cookbook can be a member\'s favourites', () => {
  const f = fixture({logging: false});
  f.call(P + 'recipes.rate', {id: 'rec-green-curry', rating: 5, favourite: true});
  const book = f.call(P + 'cookbooks.get', {id: 'cb-0001', limit: 100});
  const curry = book.items.find(r => r.id === 'rec-green-curry');
  assert.deepEqual([curry.my_rating, curry.favourite], [5, true]);
  assert.equal(curry.rating, f.call(P + 'recipes.get', {id: 'rec-green-curry'}).recipe.rating);
  const found = f.call(P + 'recipes.finder', {limit: 100}).items.find(x => x.recipe.id === 'rec-green-curry');
  assert.deepEqual([found.recipe.my_rating, found.recipe.favourite], [5, true]);
  const favs = f.call(P + 'cookbooks.set', {name: 'My favourites', filter: {favourites_of: f.data.owner_person_id}});
  const page = f.call(P + 'cookbooks.get', {id: favs.id, limit: 100});
  assert.deepEqual(page.items.map(r => r.id), f.call(P + 'recipes.search', {favourites_of: f.data.owner_person_id, limit: 100}).items.map(r => r.id));
  assert.ok(page.items.some(r => r.id === 'rec-green-curry'));
  // Ordered by rating, the cookbook and recipes.search agree item for item.
  const byRating = f.call(P + 'cookbooks.get', {id: 'cb-0001', order_by: 'rating', limit: 100}).items.map(r => r.id);
  assert.deepEqual(byRating, f.call(P + 'recipes.search', {category_ids: ['D'], order_by: 'rating', limit: 100}).items.map(r => r.id));
  assert.equal(byRating[0], 'rec-green-curry');
});

test('r3: items generated from the plan land on the main list with their labels; a random meal adds labelled lines', () => {
  const f = fixture({logging: false});
  f.call(P + 'shopping.generate', {start: '2026-11-08', end: '2026-11-21'});
  const labels = f.call(P + 'labels.list').labels;
  const labelOf = new Map(labels.flatMap(l => l.ingredient_ids.map(i => [i, l.id])));
  const check = () => {
    const main = f.call(P + 'shopping.lists.get', {id: 'shopping-list'}).list;
    assert.equal(main.main, true);
    for (const line of main.lines.filter(l => l.kind === 'derived')) assert.equal(line.label_id, labelOf.get(line.ingredient_id) ?? null, line.ingredient_id);
    assert.deepEqual(main.groups.flatMap(g => g.line_ids).sort(), main.lines.map(l => l.id).sort());
    return main;
  };
  const before = check();
  const manual = f.call(P + 'shopping.lists.get', {}).lists.filter(l => !l.main).map(l => f.call(P + 'shopping.lists.get', {id: l.id}).list);
  f.call(P + 'plan.slot.random', {id: '2026-11-16:dinner', seed: 'labels'});
  assert.equal(f.call(P + 'shopping.get').list.stale, true);
  f.call(P + 'shopping.generate', {start: '2026-11-08', end: '2026-11-21'});
  const after = check();
  assert.ok(after.lines.length >= before.lines.length);
  // Manual lists are not touched by generation.
  assert.deepEqual(f.call(P + 'shopping.lists.get', {}).lists.filter(l => !l.main).map(l => f.call(P + 'shopping.lists.get', {id: l.id}).list), manual);
});

test('r3: recipes.json.set round-trips organizer links with the recipe', () => {
  const f = fixture({logging: false});
  const id = 'rec-green-curry', got = f.call(P + 'recipes.json.get', {id}), value = JSON.parse(got.json);
  assert.deepEqual([value.category_ids, value.tag_ids, value.tool_ids], [['D'], [], []]);
  const sent = {...value, tag_ids: ['q', 'b'], tool_ids: ['P']};
  const out = f.call(P + 'recipes.json.set', {id, json: JSON.stringify(sent)});
  assert.equal(out.new_revision, false, 'links alone make no new content revision');
  const r = f.call(P + 'recipes.get', {id}).recipe;
  assert.deepEqual([r.tag_ids, r.tool_ids, r.organizer_tags.map(t => t.name)], [['q', 'b'], ['P'], ['Quick', 'Batch']]);
  assert.equal(r.history.at(-1).action, 'organized');
  assert.deepEqual(JSON.parse(f.call(P + 'recipes.json.get', {id}).json), sent);
  // Content and links together: one revision for the content, one organized row for the links.
  f.call(P + 'recipes.json.set', {id, json: JSON.stringify({...sent, title: 'Green curry with tofu', tag_ids: []})});
  const both = f.call(P + 'recipes.get', {id}).recipe;
  assert.deepEqual([both.title, both.tag_ids, both.history.slice(-2).map(h => h.action)], ['Green curry with tofu', [], ['revised', 'organized']]);
  // Sent back unchanged: the same refusal as recipes.update; unknown or malformed links change nothing.
  const now = f.call(P + 'recipes.json.get', {id}).json;
  assert.equal(f.refuse(P + 'recipes.json.set', {id, json: now}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.json.set', {id, json: JSON.stringify({tag_ids: ['no-such-tag']})}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.json.set', {id, json: JSON.stringify({title: 'Another', tool_ids: ['no-such-tool']})}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.json.set', {id, json: JSON.stringify({tag_ids: 'q'})}), 'invalid_json');
  assert.equal(f.call(P + 'recipes.get', {id}).recipe.title, 'Green curry with tofu');
});

test('r3: search order with organizer filters pages consistently, for every order', () => {
  const f = fixture({logging: false});
  for (const [i, id] of ['rec-green-curry', 'rec-chicken-traybake'].entries()) f.call(P + 'recipes.rate', {id, rating: 3 + i});
  for (const filter of [{category_ids: ['D']}, {tag_ids: ['q', 'b']}, {category_ids: ['D', 'S'], tool_ids: ['P'], require_all_tools: true}, {}]) {
    for (const order of [{}, {order_by: 'name'}, {order_by: 'rating'}, {order_by: 'created', order_direction: 'asc'}, {order_by: 'random', seed: 's'}]) {
      const all = f.call(P + 'recipes.search', {...filter, ...order, include_archived: true, limit: 100});
      const pages = [];
      for (let offset = 0; offset !== null;) {
        const page = f.call(P + 'recipes.search', {...filter, ...order, include_archived: true, limit: 2, offset});
        assert.equal(page.total, all.total);
        pages.push(...page.items.map(r => r.id));
        offset = page.next_offset;
      }
      assert.deepEqual(pages, all.items.map(r => r.id), JSON.stringify({filter, order}));
      for (const r of all.items) {
        for (const [field, all_] of [['category_ids', 'require_all_categories'], ['tag_ids', 'require_all_tags'], ['tool_ids', 'require_all_tools']]) {
          const wanted = filter[field] || [];
          if (wanted.length) assert.ok(filter[all_] ? wanted.every(x => r[field].includes(x)) : wanted.some(x => r[field].includes(x)), r.id);
        }
      }
    }
  }
  assert.equal(f.refuse(P + 'recipes.search', {category_ids: ['nope'], order_by: 'name'}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.random', {tag_ids: ['nope']}), 'not_found');
});

test('r3: the fixture replay accepts titled notes and moves and still refuses an untitled empty meal', () => {
  const {recordProblems, slotHistoryProblems} = require('../scripts/check-fixtures.cjs');
  const problems = seed => { const out = []; recordProblems(seed, p => out.push(p)); return out; };
  assert.deepEqual(problems(withNotes(minimal)), []);
  const f = fixture({seed: withNotes(minimal), logging: false});
  f.call(P + 'plan.slot.move', {id: '2026-11-09:dinner', to: '2026-11-20:lunch'});
  f.call(P + 'plan.slot.set', {id: '2026-11-12:lunch', dishes: [], title: 'Out'});
  f.call(P + 'plan.slot.move', {id: '2026-11-10:dinner', to: '2026-11-12:lunch', swap: true});
  f.call(P + 'plan.slot.move', {id: '2026-11-21:dinner', to: '2026-11-22:dinner'});
  const zone = f.data.time_zone ?? f.data.household?.time_zone;
  for (const s of f.data.plan) assert.deepEqual(slotHistoryProblems(s, zone), [], s.id);
  const broken = structuredClone(f.data.plan.find(s => s.id === '2026-11-12:lunch'));
  broken.history[0].title = null;
  assert.ok(slotHistoryProblems(broken, zone).some(p => /no dishes and no title/.test(p)));
});
