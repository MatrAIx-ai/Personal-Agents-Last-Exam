'use strict';
// Business tests of group g2 (see r3 DESIGN-F1). Required by tests/business.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, ev} = require('./harness.cjs');
const {unreadable} = require('../scripts/check-fixtures.cjs');
const G2 = require('../src/ext/g2-organizers.cjs');
const plugin = require('../plugin.cjs');
const P = 'platewright.';
const curry = 'rec-green-curry', tacos = 'rec-black-bean-tacos', rice = 'rec-tofu-fried-rice';
const newDish = {title: 'Poached egg', servings: 1, method_tags: ['simmer'], steps: ['Poach the egg.'],
  lines: [{ingredient_id: 'ing-egg', quantity: 1, unit: 'each'}], tags: ['quick']};
const ids = rows => rows.map(r => r.id);
const read = (f, op, args = {}) => f.call(P + op, args);
const get = (f, id) => read(f, 'recipes.get', {id}).recipe;
const search = (f, args) => read(f, 'recipes.search', args).items;
const page = (f, id, args) => read(f, 'cookbooks.get', {id, ...args});
const find = (f, args) => read(f, 'recipes.finder', args);
const write = (f, op, args) => {
  const before = f.data, revision = f.revision + 1, request_id = 'g2-' + revision;
  const result = f.call(P + op, {request_id, ...args});
  assert.equal(result.status, 'committed');
  assert.deepEqual(result.version, {epoch: 1, revision});
  const {activity, notifications} = f.data;
  assert.deepEqual(notifications, before.notifications);
  assert.deepEqual(activity.slice(before.activity.length), [{seq: before.activity.length + 1, at: f.now, actor: 'agent',
    by: before.owner_person_id, action: op, object_id: result.id, request_id, event_id: null}]);
  return result;
};
function refused(f, op, args, code, words) {
  const before = f.data, version = f.revision;
  assert.throws(() => f.call(P + op, args), error => {
    assert.equal(error.code, code, op + ': ' + error.message);
    if (words) {
      assert.match(error.message, words);
      assert.equal(unreadable(error.message), null);
    }
    return true;
  });
  assert.deepEqual(f.data, before);
  assert.equal(f.revision, version);
}

test('G2 contracts and both task policies expose the four reads and restrict all five writes to sandbox', () => {
  const group = require('./groups/g2-organizers.cjs');
  const writes = ['organizers.set', 'organizers.remove', 'recipes.organize', 'cookbooks.set', 'cookbooks.remove'];
  assert.equal(group.tools, 9);
  assert.deepEqual(Object.keys(group.reads).sort(), ['cookbooks.get', 'cookbooks.list', 'organizers.list', 'recipes.finder']);
  for (const op of [...Object.keys(group.reads), ...writes]) {
    const tool = require('../tools.json').find(t => t.name === P + op);
    assert.equal(tool.read_only, !writes.includes(op));
    assert.equal(tool.scope, P + op);
    for (const key of ['request_id', 'expected_version']) assert.equal(tool.inputSchema.required.includes(key), !tool.read_only);
    if (!tool.read_only) assert.ok(tool.outputSchema.required.includes('id'));
    for (const policy of [require('../fixtures/policies.json'), require('../fixtures/policies-fence.json')]) {
      assert.equal(policy.scenario.allow.includes(P + op), tool.read_only);
      assert.ok(policy.sandbox.allow.includes(P + op));
    }
  }
});

test('G2 old seeds need no organizer tables or links, including recipes added by events', () => {
  const f = fixture({mutate(d) {
    for (const k of ['categories', 'tags', 'kitchen_tools', 'cookbooks', 'plan_rules']) delete d[k];
    for (const r of d.recipes) for (const k of ['category_ids', 'tag_ids', 'tool_ids', 'ratings']) delete r[k];
  }});
  const before = f.data;
  assert.deepEqual(G2.records(before), []);
  assert.deepEqual(G2.objects(before), []);
  const org = read(f, 'organizers.list');
  assert.deepEqual([org.categories, org.tags, org.tools, read(f, 'cookbooks.list').cookbooks], [[], [], [], []]);
  refused(f, 'organizers.remove', {kind: 'tool', id: 'missing'}, 'not_found');
  refused(f, 'cookbooks.get', {id: 'missing'}, 'not_found');
  for (const recipe of [get(f, curry), ...search(f), ...find(f).items.map(x => x.recipe)]) {
    for (const k of ['category_ids', 'tag_ids', 'tool_ids', 'categories', 'organizer_tags', 'tools']) assert.deepEqual(recipe[k], [], k);
  }
  assert.deepEqual(f.data, before);
  for (const [kind, id] of [['category', 'cat-0001'], ['tag', 'tag-0001'], ['tool', 'tool-0001']]) {
    const created = write(f, 'organizers.set', {kind, name: 'My kitchen'});
    assert.deepEqual([created.kind, created.id, created.state], [kind, id, 'created']);
  }
  assert.equal(read(f, 'organizers.list').tools[0].on_hand, false);
  write(f, 'organizers.remove', {kind: 'tool', id: 'tool-0001'});
  assert.deepEqual(read(f, 'organizers.list').tools, []);
  assert.equal(write(f, 'cookbooks.set', {name: 'All'}).id, 'cb-0001');
  assert.deepEqual(page(f, 'cb-0001', {order_by: 'rating'}).items, search(f));
  f.event(ev('recipe.added', f.now, {by: 'person-evan', recipe: {id: 'rec-egg', ...newDish}}));
  assert.deepEqual(get(f, 'rec-egg').tag_ids, []);
  assert.equal(page(f, 'cb-0001').total, before.recipes.length + 1);
});

test('G2 synthetic fixtures exercise all organizer kinds and both kinds of saved search', () => {
  for (const small of [true, false]) {
    const f = fixture({seed: small ? require('../fixtures/minimal.json') : require('../fixtures/reference.json')});
    const {categories, tags, tools} = read(f, 'organizers.list');
    const {cookbooks} = read(f, 'cookbooks.list');
    assert.deepEqual([categories.length, tags.length, tools.length, tools.filter(t => t.on_hand).length, cookbooks.length],
      small ? [2, 2, 2, 1, 1] : [11, 21, 9, 6, 2]);
    const recipes = f.data.recipes;
    assert.ok(recipes.filter(r => r.category_ids?.length || r.tag_ids?.length || r.tool_ids?.length).length > recipes.length / 2);
    for (const [rows, field] of [[categories, 'category_ids'], [tags, 'tag_ids'], [tools, 'tool_ids']]) {
      for (const row of rows) assert.equal(row.recipe_count, recipes.filter(r => r[field]?.includes(row.id)).length);
    }
    for (const b of cookbooks) {
      const result = page(f, b.id);
      assert.ok(result.total > 0);
      assert.equal(b.recipe_count, result.total);
      assert.deepEqual(result.items, search(f, {category_ids: b.filter.category_ids, tag_ids: b.filter.tag_ids, tool_ids: b.filter.tool_ids}));
    }
    // The reference household's organizers come from the sources (11 courses, 21 cuisine, diet, main-ingredient and
    // food-group labels, 9 kinds of equipment); its Vegetarian cookbook is every active recipe a source labels vegetarian.
    if (!small) assert.equal(page(f, cookbooks[1].id).total, recipes.filter(r => !r.archived && r.tag_ids?.includes('tag-vegetarian')).length);
  }
});

test('G2 two quick Weeknight dinners stay on the plan after the cookbook and its category are removed', () => {
  const f = fixture({seed: require('../fixtures/reference.json')});
  const book = read(f, 'cookbooks.list').cookbooks.find(b => b.name === 'Weeknight');
  const meals = page(f, book.id, {order_by: 'total_time', order_direction: 'asc', limit: 2}).items;
  assert.equal(meals.length, 2);
  assert.ok(meals.every(r => r.total_minutes > 0 && r.total_minutes <= 30));
  const dates = ['2026-11-16', '2026-11-17'];
  dates.forEach((date, i) => write(f, 'plan.slot.set', {id: date + ':dinner', dishes: [{recipe_id: meals[i].id}]}));
  const dinners = () => read(f, 'plan.get', {start: dates[0], end: dates[1]}).slots.filter(s => s.meal === 'dinner');
  const saved = dinners();
  assert.deepEqual(saved.map(s => s.dishes[0].recipe_id), ids(meals));
  write(f, 'cookbooks.remove', {id: book.id});
  write(f, 'organizers.remove', {kind: 'category', id: book.filter.category_ids[0]});
  assert.deepEqual(dinners(), saved);
});

test('G2 organizers.set and list trim names, update slugs and stock, and count recipes by kind', () => {
  const f = fixture();
  const id = 'my:rice.cooker', kind = 'tool';
  const created = write(f, 'organizers.set', {kind, id, name: '  Rice cooker  ', on_hand: true});
  assert.deepEqual([created.id, created.kind, created.state], [id, kind, 'created']);
  const at = f.now;
  const listed = () => read(f, 'organizers.list', {kind});
  assert.deepEqual(listed().tools.find(t => t.id === id), {id, name: 'Rice cooker', slug: 'rice-cooker', on_hand: true, recipe_count: 0, created_at: at});
  assert.deepEqual([listed().categories, listed().tags], [[], []]);
  write(f, 'recipes.organize', {id: rice, tool_ids: [id]});
  f.advance('2026-11-08T12:30:00-05:00');
  assert.equal(write(f, 'organizers.set', {kind, id, name: 'Electric steamer'}).state, 'updated');
  assert.deepEqual(listed().tools[0], {id, name: 'Electric steamer', slug: 'electric-steamer', on_hand: true, recipe_count: 1, created_at: at});
  assert.deepEqual(get(f, rice).tools, [{id, name: 'Electric steamer'}]);
  write(f, 'organizers.set', {kind, id, name: 'Electric steamer', on_hand: false});
  assert.ok(!find(f).have.tool_ids.includes(id));
  write(f, 'organizers.set', {kind: 'tag', id: 'tag-0001', name: 'Electric steamer'});
  assert.equal(write(f, 'organizers.set', {kind: 'tag', name: 'Steamed'}).id, 'tag-0002');
  assert.deepEqual(read(f, 'organizers.list', {kind: 'tag'}).tags.map(t => t.name), ['Batch', 'Electric steamer', 'Quick', 'Steamed']);
  refused(f, 'organizers.set', {kind, name: '  ELECTRIC STEAMER '}, 'conflict', /Electric steamer/);
  refused(f, 'organizers.set', {kind, id, name: 'PAN', on_hand: true}, 'conflict', /Pan/);
  refused(f, 'organizers.set', {kind, name: '   '}, 'invalid_arguments', /name/);
  for (const k of ['tag', 'category']) refused(f, 'organizers.set', {kind: k, name: 'Mine', on_hand: false}, 'invalid_arguments', /kitchen tools/);
  refused(f, 'organizers.list', {kind: 'food'}, 'invalid_arguments');
  refused(f, 'organizers.remove', {kind, id: 'unknown'}, 'not_found');
});

test('G2 recipes.create and organize keep live links separate from keywords and earlier content revisions', () => {
  const f = fixture();
  const initial = {category_ids: ['D'], tag_ids: ['b'], tool_ids: ['P']};
  const {id} = write(f, 'recipes.create', {...newDish, ...initial});
  const saved = f.data.recipes.find(r => r.id === id);
  assert.deepEqual(saved.history.map(row => row.action), ['created']);
  for (const key of Object.keys(initial)) {
    assert.deepEqual(saved[key], initial[key]);
    assert.ok(!(key in saved.revisions[0].content));
  }
  assert.deepEqual(get(f, id).tags, ['quick']);
  assert.deepEqual(get(f, id).organizer_tags, [{id: 'b', name: 'Batch'}]);
  write(f, 'recipes.update', {id, patch: {tags: ['breakfast']}});
  const before = get(f, id);
  const result = write(f, 'recipes.organize', {id, category_ids: [], tool_ids: ['P', 'W']});
  assert.deepEqual([result.id, result.category_ids, result.tag_ids, result.tool_ids], [id, [], ['b'], ['P', 'W']]);
  const current = get(f, id), original = read(f, 'recipes.get', {id, revision: 1}).recipe;
  assert.deepEqual(current.revisions, before.revisions);
  assert.equal(current.revision, 2);
  assert.deepEqual([current.tags, original.tags], [['breakfast'], ['quick']]);
  assert.deepEqual(current.tools, [{id: 'P', name: 'Pan'}, {id: 'W', name: 'Wok'}]);
  assert.deepEqual(original.tools, current.tools);
  assert.deepEqual(original.categories, []);
  assert.deepEqual(current.history.at(-1), {at: f.now, actor: 'agent', by: f.data.owner_person_id, request_id: 'g2-3', event_id: null, action: 'organized', revision: 2});
  assert.deepEqual(search(f, {query: 'poached egg', tags: ['breakfast'], tag_ids: ['b']})[0].organizer_tags, original.organizer_tags);
  assert.deepEqual(search(f, {query: 'poached egg', tags: ['Batch']}), []);
  refused(f, 'recipes.update', {id, patch: {tag_ids: []}}, 'invalid_arguments');
  for (const patch of [{}, {tag_ids: ['b']}, {category_ids: []}, {tool_ids: ['W', 'P']}]) {
    refused(f, 'recipes.organize', {id, ...patch}, 'invalid_state', /Poached egg/);
  }
});

test('G2 organizer references are checked before any write and even when no recipe matches a search', () => {
  const f = fixture();
  refused(f, 'recipes.organize', {id: 'missing', tool_ids: []}, 'not_found');
  for (const [field, wrong] of [['category_ids', 'q'], ['tag_ids', 'P'], ['tool_ids', 'D']]) {
    const bad = {category_ids: ['S'], tag_ids: ['b'], tool_ids: ['P'], [field]: [wrong]};
    refused(f, 'recipes.create', {...newDish, ...bad}, 'not_found');
    refused(f, 'recipes.organize', {id: curry, ...bad}, 'not_found');
    refused(f, 'recipes.search', {query: 'no such dish', ...bad}, 'not_found');
    refused(f, 'cookbooks.set', {name: 'Wrong kind', filter: bad}, 'not_found');
  }
  refused(f, 'recipes.search', {category_ids: ['D'], tool_ids: ['P', 'missing']}, 'not_found');
  const data = f.data, recipe = data.recipes.find(r => r.id === curry), before = structuredClone(recipe);
  for (const bad of [null, 4, 'W', ['P', 'P'], ['has spaces'], [null], Array.from({length: 21}, (_, i) => 'tool-' + i)]) {
    refused(f, 'recipes.create', {...newDish, tool_ids: bad}, 'invalid_arguments');
    refused(f, 'recipes.organize', {id: curry, tool_ids: bad}, 'invalid_arguments');
    assert.throws(() => G2.assignOrganizers(data, recipe, {category_ids: ['S'], tool_ids: bad}), {code: 'invalid_arguments'});
    assert.deepEqual(recipe, before);
  }
  assert.throws(() => G2.assignOrganizers(data, recipe, {category_ids: ['S'], tool_ids: ['missing']}), {code: 'not_found'});
  assert.deepEqual(recipe, before);
  const tag_ids = ['b', 'q'];
  assert.equal(G2.assignOrganizers(data, recipe, {tag_ids}), true);
  tag_ids.pop();
  assert.deepEqual(recipe.tag_ids, ['b', 'q']);
  assert.equal(G2.assignOrganizers(data, recipe, {tag_ids: ['q', 'b']}), false);
});

test('G2 search uses any or all independently within each kind, intersects kinds and pages after filtering', () => {
  const f = fixture();
  const sets = {category_ids: ['D', 'S'], tag_ids: ['q', 'b'], tool_ids: ['P', 'W']};
  write(f, 'recipes.organize', {id: curry, ...sets});
  write(f, 'recipes.organize', {id: tacos, tag_ids: ['b']});
  for (const [field, flag] of [['category_ids', 'require_all_categories'], ['tag_ids', 'require_all_tags'], ['tool_ids', 'require_all_tools']]) {
    assert.ok(ids(search(f, {[field]: sets[field]})).includes(tacos));
    assert.deepEqual(ids(search(f, {[field]: sets[field], [flag]: true})), [curry]);
    assert.deepEqual(ids(search(f, {[field]: [], [flag]: true})), ids(search(f)));
  }
  assert.deepEqual(ids(search(f, sets)), [tacos, curry]);
  const first = read(f, 'recipes.search', {...sets, limit: 1});
  assert.deepEqual([first.total, first.offset, first.next_offset, ...ids(first.items)], [2, 0, 1, tacos]);
  const next = read(f, 'recipes.search', {...sets, limit: 1, offset: first.next_offset});
  assert.deepEqual([next.total, next.offset, next.next_offset, ...ids(next.items)], [2, 1, null, curry]);
  const row = next.items[0];
  for (const key of [...Object.keys(sets), 'categories', 'organizer_tags', 'tools', 'tags']) assert.deepEqual(row[key], get(f, curry)[key]);
  assert.deepEqual(ids(search(f, {...sets, tags: ['curry']})), [curry]);
  assert.deepEqual(ids(search(f, {...sets, max_total_minutes: 25})), [tacos]);
  write(f, 'recipes.update', {id: curry, patch: {archived: true}});
  assert.deepEqual(ids(search(f, sets)), [tacos]);
  assert.deepEqual(ids(search(f, {...sets, include_archived: true})), [tacos, curry]);
});

test('G2 organizers.remove unlinks archived recipes and variants once each, with one activity and no revision', () => {
  const f = fixture();
  const variant = write(f, 'recipes.variant.create', {id: curry, swaps: [{ingredient_id: 'ing-fish-sauce', rule_id: 'rule-fish-sauce-tamari'}]});
  write(f, 'recipes.update', {id: curry, patch: {archived: true}});
  const affected = [curry, variant.id, tacos];
  for (const id of affected) write(f, 'recipes.organize', {id, tag_ids: ['b', 'q']});
  const before = f.data, tagged = before.recipes.filter(r => r.tag_ids?.includes('b'));
  assert.equal(read(f, 'organizers.list').tags.find(t => t.id === 'b').recipe_count, tagged.length);
  const out = write(f, 'organizers.remove', {kind: 'tag', id: 'b'});
  assert.deepEqual([out.id, out.kind, out.state], ['b', 'tag', 'removed']);
  const after = f.data;
  for (const previous of before.recipes) {
    const r = after.recipes.find(x => x.id === previous.id);
    if (!tagged.includes(previous)) assert.deepEqual(r, previous);
    else {
      assert.deepEqual(r.tag_ids, previous.tag_ids.filter(id => id !== 'b'));
      assert.deepEqual(r.revisions, previous.revisions);
      assert.deepEqual(r.tags, previous.tags);
      assert.deepEqual(r.history.slice(previous.history.length), [{at: f.now, actor: 'agent', by: after.owner_person_id, action: 'organized',
        revision: previous.revision, request_id: after.activity.at(-1).request_id, event_id: null}]);
    }
  }
  assert.equal(get(f, variant.id).variant.stale_base, false);
  assert.deepEqual(get(f, curry).organizer_tags, [{id: 'q', name: 'Quick'}]);
  refused(f, 'organizers.remove', {kind: 'tag', id: 'b'}, 'not_found');
  refused(f, 'recipes.search', {tag_ids: ['b']}, 'not_found');
});

test('G2 a cookbook or a meal plan rule prevents removing a referenced organizer before unlinking anything', () => {
  const f = fixture();
  refused(f, 'organizers.remove', {kind: 'category', id: 'D'}, 'conflict', /Dinner.*Weeknight/);
  const b = write(f, 'cookbooks.set', {name: 'Quick suppers', filter: {tool_ids: ['W'], tag_ids: ['q']}});
  for (const [kind, id] of [['tool', 'W'], ['tag', 'q']]) refused(f, 'organizers.remove', {kind, id}, 'conflict', /Quick suppers/);
  write(f, 'cookbooks.remove', {id: b.id});
  // Exercise the G3 interface directly, even before its seed schema and rule tools are installed.
  const data = f.data;
  data.plan_rules = [{id: 'pr-0012', day: 'friday', meal: 'dinner', filter: {tool_ids: ['W']}, created_at: f.now, updated_at: f.now}];
  G2.validateSeed({virtual_now: f.now}, data);
  const missing = structuredClone(data);
  missing.plan_rules[0].filter.tool_ids = ['missing'];
  assert.throws(() => G2.validateSeed({virtual_now: f.now}, missing), {code: 'invalid_seed', message: /Friday.*unknown tool/});
  const before = structuredClone(data);
  assert.throws(() => plugin.handleTool({virtual_now: f.now}, data, P + 'organizers.remove', {kind: 'tool', id: 'W', request_id: 'rule-test'}), e => {
    assert.equal(e.code, 'conflict');
    assert.match(e.message, /Wok.*rule.*dinner.*Friday/);
    assert.equal(unreadable(e.message), null);
    assert.ok(!e.message.includes('pr-0012'));
    return true;
  });
  assert.deepEqual(data, before);
  Object.assign(data.plan_rules[0], {day: 'any', meal: 'any'});
  const allMeals = structuredClone(data);
  assert.throws(() => plugin.handleTool({virtual_now: f.now}, data, P + 'organizers.remove', {kind: 'tool', id: 'W', request_id: 'all-meals'}),
    {code: 'conflict', message: /Wok.*any meal on any day/});
  assert.deepEqual(data, allMeals);
  write(f, 'organizers.remove', {kind: 'tool', id: 'W'});
  assert.deepEqual(get(f, rice).tool_ids, []);
});

test('G2 organizer sets accept exactly twenty links and reject another before creation or assignment', () => {
  const f = fixture({mutate(data) {
    for (let i = 1; i <= 21; i++) {
      data.tags.push({id: 'topic-' + i, name: 'Topic ' + i, slug: 'topic-' + i, created_at: data.tags[0].created_at});
    }
  }});
  const all = ids(f.data.tags).slice(-21), tag_ids = all.slice(0, 20);
  const {id} = write(f, 'recipes.create', {...newDish, tag_ids});
  assert.deepEqual(ids(get(f, id).organizer_tags), tag_ids);
  assert.deepEqual(ids(search(f, {tag_ids, require_all_tags: true})), [id]);
  write(f, 'recipes.organize', {id, tag_ids: all.slice(1)});
  assert.deepEqual(search(f, {tag_ids, require_all_tags: true}), []);
  refused(f, 'recipes.create', {...newDish, tag_ids: all}, 'invalid_arguments');
  refused(f, 'recipes.organize', {id, tag_ids: all}, 'invalid_arguments');
  refused(f, 'recipes.search', {tag_ids: all}, 'invalid_arguments');
  refused(f, 'cookbooks.set', {name: 'Too many', filter: {tag_ids: all}}, 'invalid_arguments');
});

test('G2 full organizer and cookbook tables allow renames and refuse additions atomically', () => {
  for (const [table, kind] of [['categories', 'category'], ['tags', 'tag'], ['kitchen_tools', 'tool'], ['cookbooks', null]]) {
    const {maxItems} = require('../schemas/seed.schema.json').properties[table];
    assert.equal(maxItems, 5000);
    const f = fixture({mutate(data) {
      const rows = data[table];
      for (let i = rows.length; i < maxItems; ++i) {
        const id = 'entry-' + i;
        rows.push({...rows[0], id, name: 'Entry ' + i, ...(kind ? {slug: id} : {})});
      }
    }});
    const op = kind ? 'organizers.set' : 'cookbooks.set', args = {name: 'Sunday menu', ...(kind ? {kind} : {})};
    refused(f, op, args, 'invalid_state', /no room/);
    assert.equal(write(f, op, {...args, id: 'entry-4999'}).state, 'updated');
    const rows = f.data[table];
    assert.equal(rows.length, maxItems);
    assert.equal(rows.at(-1).name, args.name);
  }
});

test('G2 recipe creation and every organizer write reserve space for the records they add', () => {
  const {recipes, activity} = require('../schemas/seed.schema.json').properties;
  const box = fixture({mutate(data) {
    // Copies leave out the first recipe's comments and made-it rows, whose IDs are household-wide (group g1).
    const {comments, timeline, ...r} = data.recipes[0];
    while (data.recipes.length < recipes.maxItems) data.recipes.push({...r, id: 'extra-' + data.recipes.length});
  }});
  refused(box, 'recipes.create', {...newDish, tag_ids: ['q']}, 'invalid_state', /recipe box is full/);

  const f = fixture({mutate(data) {
    data.activity = Array.from({length: activity.maxItems - 1}, (_, i) => ({
      seq: i + 1, at: data.tags[0].created_at, actor: 'agent', by: data.owner_person_id, action: 'organizers.set',
      object_id: 'q', request_id: 'prior-' + i, event_id: null
    }));
  }});
  write(f, 'organizers.set', {kind: 'tag', name: 'The last one'});
  const data = f.data, before = JSON.stringify(data);
  assert.equal(data.activity.length, activity.maxItems);
  for (const [op, input] of [
    ['organizers.set', {kind: 'tag', name: 'Another'}], ['organizers.remove', {kind: 'tag', id: 'b'}],
    ['recipes.create', {...newDish, tool_ids: ['P']}], ['recipes.organize', {id: curry, category_ids: []}],
    ['cookbooks.set', {name: 'Another'}], ['cookbooks.remove', {id: 'cb-0001'}]
  ]) {
    assert.throws(() => plugin.handleTool({virtual_now: f.now}, data, P + op, {...input, request_id: 'too-many'}),
      {code: 'invalid_state', message: /activity log is full/});
    assert.ok(JSON.stringify(data) === before);
  }
});

test('G2 removing a shared tag checks every recipe history before changing the first one', () => {
  const f = fixture({mutate(data) {
    const last = data.recipes.find(r => r.id === rice);
    while (last.history.length < 1000) last.history.push({...last.history[0], action: 'organized'});
    // The minimal household's snack rule uses Quick (group g3); without it the history limit is what refuses.
    data.plan_rules = data.plan_rules.filter(r => !r.filter.tag_ids?.includes('q'));
  }});
  const affected = f.data.recipes.filter(r => r.tag_ids?.includes('q'));
  assert.ok(affected.length > 1 && affected.at(-1).id === rice);
  refused(f, 'organizers.remove', {kind: 'tag', id: 'q'}, 'invalid_state', /Tofu fried rice.*full/);
  refused(f, 'recipes.organize', {id: rice, tag_ids: []}, 'invalid_state', /Tofu fried rice.*full/);
});

test('G2 organization leaves a current shopping list current', () => {
  const f = fixture();
  write(f, 'plan.rules.remove', {id: 'pr-0002'}); // the snack rule uses Quick (group g3)
  write(f, 'shopping.generate', {start: '2026-11-09', end: '2026-11-10'});
  const before = read(f, 'shopping.get').list;
  assert.equal(before.stale, false);
  write(f, 'recipes.organize', {id: tacos, tag_ids: ['q'], tool_ids: ['W']});
  write(f, 'organizers.remove', {kind: 'tag', id: 'q'});
  assert.deepEqual(read(f, 'shopping.get').list, before);
});

test('G2 cookbooks.set, list, get and remove preserve omitted fields, accept nulls and sort by position then name', () => {
  const f = fixture();
  const created = write(f, 'cookbooks.set', {name: '  Pantry staples ', description: 'Ready before school', filter: {query: 'egg'}});
  assert.deepEqual([created.id, created.state], ['cb-0002', 'created']);
  const custom = write(f, 'cookbooks.set', {id: 'cookbook:mine', name: 'All recipes', position: 1, filter: {}});
  assert.equal(custom.id, 'cookbook:mine');
  const books = () => read(f, 'cookbooks.list').cookbooks;
  assert.deepEqual(books().map(b => [b.name, b.position]), [['All recipes', 1], ['Weeknight', 1], ['Pantry staples', 2]]);
  const all = page(f, custom.id);
  assert.equal(all.total, f.data.recipes.length);
  assert.deepEqual(all.cookbook.filter, {category_ids: [], tag_ids: [], tool_ids: [], require_all_categories: false,
    require_all_tags: false, require_all_tools: false, query: null, favourites_of: null});
  assert.equal(all.cookbook.description, null);
  const before = page(f, created.id).cookbook;
  f.advance('2026-11-09T08:00:00-05:00');
  const renamed = write(f, 'cookbooks.set', {id: created.id, name: 'Early risers'});
  assert.equal(renamed.state, 'updated');
  assert.deepEqual(page(f, created.id).cookbook, {...before, name: 'Early risers', updated_at: f.now});
  write(f, 'cookbooks.set', {id: created.id, name: 'Early risers', description: null, position: 1, filter: {query: null, favourites_of: null}});
  assert.deepEqual(page(f, created.id).cookbook.filter, all.cookbook.filter);
  assert.equal(page(f, created.id).cookbook.description, null);
  assert.deepEqual(ids(books()), [custom.id, created.id, 'cb-0001']);
  refused(f, 'cookbooks.set', {name: ' WEEKnight '}, 'conflict', /Weeknight/);
  refused(f, 'cookbooks.set', {id: created.id, name: 'all RECIPES'}, 'conflict', /All recipes/);
  refused(f, 'cookbooks.set', {name: '   '}, 'invalid_arguments', /name/);
  refused(f, 'cookbooks.set', {name: 'Nowhere', position: 0}, 'invalid_arguments');
  refused(f, 'cookbooks.set', {name: 'Other', filter: {favourites_of: 'person-nobody'}}, 'unknown_member');
  refused(f, 'cookbooks.set', {id: created.id, name: 'Renamed', filter: {tag_ids: ['missing']}}, 'not_found');
  refused(f, 'cookbooks.set', {name: 'Other', filter: {include_archived: true}}, 'invalid_arguments');
  const recipes = f.data.recipes;
  const removed = write(f, 'cookbooks.remove', {id: created.id});
  assert.deepEqual([removed.id, removed.state], [created.id, 'removed']);
  assert.deepEqual(f.data.recipes, recipes);
  refused(f, 'cookbooks.get', {id: created.id}, 'not_found');
  refused(f, 'cookbooks.remove', {id: created.id}, 'not_found');
});

test('G2 cookbook pages and list counts track the current search including all flags, text, links and archives', () => {
  const f = fixture(), id = 'cb-0001';
  const category = {category_ids: ['D']};
  assert.deepEqual(page(f, id, {limit: 2, offset: 1}).items, search(f, {...category, limit: 2, offset: 1}));
  const count = () => read(f, 'cookbooks.list').cookbooks.find(b => b.id === id).recipe_count;
  assert.equal(count(), 3);
  write(f, 'recipes.organize', {id: rice, ...category});
  assert.equal(count(), 4);
  write(f, 'recipes.update', {id: rice, patch: {archived: true}});
  assert.equal(count(), 3);
  write(f, 'recipes.organize', {id: tacos, category_ids: ['D', 'S'], tool_ids: ['P', 'W'], tag_ids: ['q', 'b']});
  const filter = {category_ids: ['D', 'S'], require_all_categories: true, tag_ids: ['b', 'q'], require_all_tags: true,
    tool_ids: ['P', 'W'], require_all_tools: true, query: 'coriander leaves'};
  write(f, 'cookbooks.set', {id, name: 'Dinner for two', filter});
  assert.deepEqual(page(f, id).items, search(f, filter));
  assert.deepEqual(ids(page(f, id).items), [tacos]);
  assert.equal(count(), 1);
  write(f, 'recipes.organize', {id: tacos, tool_ids: ['W']});
  assert.equal(count(), 0);
  assert.deepEqual(page(f, id).items, []);
  write(f, 'cookbooks.set', {id, name: 'Dinner for two', filter: {}});
  assert.deepEqual(page(f, id).items, search(f));
});

test('G2 cookbook ordering applies before paging and has the same title and seed semantics as recipe search', () => {
  const f = fixture(), {id} = write(f, 'cookbooks.set', {name: 'Everything'});
  const titles = search(f);
  const desc = page(f, id, {order_by: 'name', order_direction: 'desc', limit: 3, offset: 2});
  assert.deepEqual(desc.items, [...titles].reverse().slice(2, 5));
  assert.deepEqual([desc.total, desc.offset, desc.next_offset], [titles.length, 2, 5]);
  assert.deepEqual(page(f, id, {order_by: 'name'}).items, titles);
  assert.equal(page(f, id, {offset: titles.length}).next_offset, null);
  assert.deepEqual(page(f, id, {offset: titles.length}).items, []);
  const latest = write(f, 'recipes.create', {...newDish, title: 'A new dish'});
  assert.equal(page(f, id, {order_by: 'created', limit: 1}).items[0].id, latest.id);
  f.advance('2026-11-08T09:00:00-05:00');
  write(f, 'recipes.organize', {id: tacos, tag_ids: ['q']});
  assert.equal(page(f, id, {order_by: 'updated', limit: 1}).items[0].id, tacos);
  for (const order_direction of ['asc', 'desc']) {
    const timed = page(f, id, {order_by: 'total_time', order_direction}).items;
    assert.equal(timed.at(-1).total_minutes, null);
    const values = timed.slice(0, -1).map(r => r.total_minutes);
    assert.deepEqual(values, [...values].sort((a, b) => order_direction === 'asc' ? a - b : b - a));
  }
  const ordered = opts => ids(page(f, id, {order_by: 'random', ...opts}).items);
  const seed = 'for the weekend';
  assert.deepEqual(ordered({}), ordered({seed: f.now}));
  assert.deepEqual([...ordered({seed, limit: 4}), ...ordered({seed, offset: 4})], ordered({seed}));
  assert.notDeepEqual(ordered({seed}), ordered({seed: 'another'}));
  const digest = key => require('node:crypto').createHash('sha256').update(seed + '\0' + key).digest('hex');
  assert.deepEqual(ordered({seed, order_direction: 'asc'}), ids(search(f)).sort((a, b) => digest(a).localeCompare(digest(b))));
  for (const opts of [{seed}, {seed, order_by: 'name'}]) refused(f, 'cookbooks.get', {id, ...opts}, 'invalid_arguments', /random/);
});

test('G2 saved favourites and rating and last-made order read the member and recipe fields supplied by G1', () => {
  const f = fixture();
  const {id} = write(f, 'cookbooks.set', {name: 'Nora likes', filter: {favourites_of: 'person-nora'}});
  // Supply G1 rows to the read hook directly so this test also runs before the G1 seed schema lands.
  const data = f.data, ctx = {virtual_now: f.now};
  for (const r of data.recipes) {
    r.ratings = [];
    r.last_made = null;
  }
  const record = key => data.recipes.find(r => r.id === key);
  const rating = (person_id, score) => ({person_id, rating: score, favourite: true, at: f.now});
  record(curry).ratings = [rating('person-nora', 5), rating('person-eli', 3)];
  record(tacos).ratings = [rating('person-nora', 3)];
  record(rice).ratings = [rating('person-nora', null)];
  record('rec-shakshuka').ratings = [rating('person-eli', 5)];
  record(rice).last_made = '2026-11-07T19:00:00-05:00';
  record(curry).last_made = '2026-11-07T22:00:00Z';
  const before = structuredClone(data);
  const ordered = options => ids(G2.READS['cookbooks.get'](ctx, data, {id, ...options}).items);
  assert.deepEqual(ordered({order_by: 'rating'}), [curry, tacos, rice]);
  assert.deepEqual(ordered({order_by: 'rating', order_direction: 'asc'}), [tacos, curry, rice]);
  assert.deepEqual(ordered({order_by: 'last_made'}), [rice, curry, tacos]);
  assert.equal(G2.READS['cookbooks.list'](ctx, data, {}).cookbooks.find(b => b.id === id).recipe_count, 3);
  assert.deepEqual(data, before);
});

test('G2 Finder uses available, unexpired stock in household time and lets the caller supply either set independently', () => {
  const f = fixture();
  const before = f.data, result = find(f);
  assert.deepEqual(result.have.ingredient_ids, before.pantry.filter(p => p.quantity > 0).map(p => p.ingredient_id));
  assert.deepEqual(result.have.tool_ids, ['P']);
  assert.ok(!result.have.ingredient_ids.includes('ing-butter'));
  assert.deepEqual(result.items[0].missing_ingredients, [
    {ingredient_id: 'ing-oats', name: 'Rolled oats'}, {ingredient_id: 'ing-berries', name: 'Mixed berries'}
  ]);
  assert.deepEqual(result.items.find(x => x.recipe.id === rice).missing_tools, [{id: 'W', name: 'Wok'}]);
  assert.deepEqual(find(f, {use_pantry: false}).have, {ingredient_ids: [], tool_ids: ['P']});
  assert.deepEqual(find(f, {use_tools_on_hand: false, ingredient_ids: ['ing-egg', 'ing-egg'], tool_ids: ['W', 'W']}).have.tool_ids, ['W']);
  const supplied = {ingredient_ids: ['ing-butter', 'ing-egg'], tool_ids: ['W', 'P']};
  assert.deepEqual(find(f, {...supplied, use_pantry: false, use_tools_on_hand: false}).have, supplied);
  const combined = find(f, supplied).have;
  assert.deepEqual(combined.ingredient_ids, [...new Set([...supplied.ingredient_ids, ...result.have.ingredient_ids])]);
  assert.deepEqual(combined.tool_ids, ['W', 'P']);
  assert.deepEqual(f.data, before);
  f.advance('2026-11-10T04:59:59Z'); // Still the use-by date of the limes in New York.
  assert.ok(find(f).have.ingredient_ids.includes('ing-lime'));
  f.advance('2026-11-10T05:00:00Z');
  assert.ok(!find(f).have.ingredient_ids.includes('ing-lime'));
  assert.ok(find(f, {ingredient_ids: ['ing-lime']}).have.ingredient_ids.includes('ing-lime'));
  assert.deepEqual(f.data, before);
  write(f, 'organizers.set', {kind: 'tool', id: 'W', name: 'Wok', on_hand: true});
  assert.deepEqual(find(f).items.find(x => x.recipe.id === rice).missing_tools, []);
  refused(f, 'recipes.finder', {ingredient_ids: ['missing']}, 'unknown_ingredient');
  refused(f, 'recipes.finder', {tool_ids: ['ing-egg']}, 'not_found');
  for (const invalid of [{limit: 0}, {limit: 101}, {max_missing_tools: -1}, {max_missing_ingredients: 51},
    {tool_ids: Array(51).fill('W')}, {ingredient_ids: Array(101).fill('ing-egg')}]) refused(f, 'recipes.finder', invalid, 'invalid_arguments');
});

test('G2 Finder counts distinct required ingredients, ranks before limiting and never substitutes for a missing ingredient', () => {
  const f = fixture();
  const egg = newDish.lines[0];
  const lines = [{ingredient_id: 'ing-butter', quantity: 1, unit: 'g', optional: true}, egg, {...egg, quantity: 70}];
  const easy = write(f, 'recipes.create', {...newDish, title: 'Zesty eggs', lines, tool_ids: ['P']});
  const hard = write(f, 'recipes.create', {...newDish, title: 'Another egg', lines, tool_ids: ['P', 'W']});
  const ready = {max_missing_ingredients: 0, max_missing_tools: 0};
  assert.deepEqual(find(f, ready).items.map(x => x.recipe.id), [easy.id], 'stock is about presence, not quantity');
  assert.deepEqual(find(f, {...ready, use_pantry: false}).items, []);
  const one = find(f, {use_pantry: false, max_missing_ingredients: 1});
  assert.deepEqual(one.items.map(x => x.recipe.id), [easy.id, hard.id]);
  assert.deepEqual(one.items[0].missing_ingredients, [{ingredient_id: 'ing-egg', name: 'Egg'}]);
  assert.deepEqual(one.items[1].missing_tools, [{id: 'W', name: 'Wok'}]);
  assert.equal(find(f, {limit: 1, max_missing_ingredients: 0}).items[0].recipe.id, easy.id);
  assert.deepEqual(find(f, {...ready, tool_ids: ['W']}).items.map(x => x.recipe.id), [hard.id, easy.id]);
  assert.deepEqual(find(f, {...ready, tool_ids: ['W']}).items[0].recipe, search(f, {query: 'Another egg'})[0]);
  write(f, 'recipes.update', {id: easy.id, patch: {archived: true}});
  assert.deepEqual(find(f, ready).items, []);
  assert.equal(find(f, {...ready, include_archived: true}).items[0].recipe.state, 'archived');
  const variant = write(f, 'recipes.variant.create', {id: curry, swaps: [{ingredient_id: 'ing-fish-sauce', rule_id: 'rule-fish-sauce-tamari'}]});
  const pantry = get(f, curry).lines.filter(l => !l.optional).map(l => l.ingredient_id);
  const items = find(f, {ingredient_ids: pantry, use_pantry: false, max_missing_ingredients: 1}).items;
  assert.deepEqual(items.find(x => x.recipe.id === curry).missing_ingredients, []);
  const swapped = items.find(x => x.recipe.id === variant.id);
  assert.equal(swapped.recipe.variant_of, curry);
  assert.deepEqual(swapped.missing_ingredients.map(i => i.ingredient_id), ['ing-tamari']);
});

test('G2 Finder defaults to five missing items of each kind and ten results, and considers recipes past the hundredth title', () => {
  const R = require('../src/recipes.cjs');
  const f = fixture({mutate(data) {
    const origin = data.recipes[0].origin;
    for (let i = 0; i < 105; i++) {
      const content = R.normalizeContent(data, {...newDish, title: 'A morning dish ' + i, lines: [{ingredient_id: 'ing-butter', quantity: 1, unit: 'g'}]});
      R.insertRecipe(data, content, origin);
    }
  }});
  const winner = write(f, 'recipes.create', {...newDish, title: 'Zucchini egg'});
  const defaults = find(f);
  assert.equal(defaults.items.length, 10);
  assert.equal(defaults.items[0].recipe.id, winner.id);
  assert.equal(find(f, {limit: 100}).items.length, 100);
  const bare = {use_pantry: false, use_tools_on_hand: false, ingredient_ids: ['ing-egg']};
  const tools = ['P', 'W'];
  for (const name of ['Oven', 'Pot', 'Sieve', 'Tray']) tools.push(write(f, 'organizers.set', {kind: 'tool', name}).id);
  write(f, 'recipes.organize', {id: winner.id, tool_ids: tools});
  assert.deepEqual(find(f, {...bare, max_missing_ingredients: 0}).items, []);
  assert.equal(find(f, {...bare, max_missing_tools: 6}).items[0].missing_tools.length, 6);
  assert.equal(find(f, {...bare, tool_ids: ['P']}).items[0].missing_tools.length, 5);
  const g = fixture(), plain = {use_pantry: false, limit: 100};
  assert.ok(!find(g, plain).items.some(x => x.recipe.id === curry));
  assert.equal(find(g, {...plain, max_missing_ingredients: 6}).items.find(x => x.recipe.id === curry).missing_ingredients.length, 6);
});

test('G2 seed validation rejects duplicate or dangling references, impossible times and invalid organizer history', () => {
  const f = fixture(), seed = f.data;
  const ctx = {app_id: 'platewright', virtual_now: f.now, binding: require('../fixtures/binding.json')};
  const invalid = (change, message) => {
    const data = structuredClone(seed);
    change(data);
    assert.throws(() => plugin.validateSeed(ctx, data), {code: 'invalid_seed', message});
  };
  for (const field of ['categories', 'tags', 'kitchen_tools', 'cookbooks']) {
    invalid(d => d[field].push({...d[field][0]}), /Duplicate .* ID/);
    invalid(d => d[field].push({...d[field][0], id: 'other', name: ' ' + d[field][0].name.toUpperCase()}), /Duplicate .* name/);
    invalid(d => { d[field][0].name = '  '; }, /needs a name/);
    invalid(d => { d[field][0].created_at = '2030-01-01T00:00:00Z'; }, /after the loaded time/);
  }
  for (const field of ['category_ids', 'tag_ids', 'tool_ids']) {
    invalid(d => { d.recipes[0][field] = ['missing']; }, /unknown/);
    invalid(d => { d.cookbooks[0].filter[field] = ['missing']; }, /unknown/);
    invalid(d => { d.recipes[0][field] = ['twice', 'twice']; }, /invalid/);
  }
  invalid(d => { d.tags[0].slug = 'wrong'; }, /slug/);
  invalid(d => { d.cookbooks[0].filter.favourites_of = 'guest'; }, /not a member/);
  for (const at of ['2024-12-31T23:00:00Z', '2030-01-01T00:00:00Z']) {
    invalid(d => { d.cookbooks[0].updated_at = at; }, /update time/);
    invalid(d => d.recipes[0].history.push({...d.recipes[0].history[0], action: 'organized', at}), /history/);
  }
  invalid(d => d.recipes[0].history.push({...d.recipes[0].history[0], action: 'organized', actor: 'event'}), /author/);
  invalid(d => d.recipes[0].history.push({...d.recipes[0].history[0], action: 'organized', revision: 999}), /revisions/);
  const valid = require('./schema-validator.cjs').compile(require('../schemas/seed.schema.json'), require('node:path').resolve(__dirname, '../schemas'));
  for (const mutate of [
    d => { d.categories[0].created_at = '2025-01-01T00:00:00'; },
    d => { d.tags[0].name = 'a'.repeat(81); },
    d => { d.kitchen_tools[0].on_hand = 1; },
    d => { d.cookbooks[0].position = 0; },
    d => { d.cookbooks[0].filter.extra = true; },
    d => { d.recipes[0].tag_ids = ['b', 'b']; },
    d => { d.recipes[0].revisions[0].content.tool_ids = []; }
  ]) {
    const data = structuredClone(seed);
    mutate(data);
    assert.equal(valid(data), false);
  }
});
