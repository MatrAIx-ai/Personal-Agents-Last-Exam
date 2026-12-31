'use strict';
// Business tests of group g1 (r3 DESIGN-F1 section 1). Required by tests/business.test.cjs.
// Each tool: success, each documented refusal (decided before any change: the harness checks the
// working copy), and what a second identical call does. Core's side (receipts of a retried request_id,
// stale expected_version, the scenario profile denying writes, stored picture bytes, reset) runs on
// the real runtime in scripts/real-mcp.cjs ("r3 g1-recipes"); here the generated policies are checked.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const {fixture, business} = require('./harness.cjs');
const plugin = require('../plugin.cjs');
const tools = require('../tools.json');
const {unreadable} = require('../scripts/check-fixtures.cjs');
const P = 'platewright.';
const REF = require('../fixtures/reference.json');
const ids = r => r.items.map(i => i.id);
const recipe = (f, id) => f.call(P + 'recipes.get', {id}).recipe;
const G1_WRITES = ['recipes.rate', 'recipes.comment.add', 'recipes.comment.update', 'recipes.comment.remove', 'recipes.made', 'recipes.json.set', 'recipes.image.set', 'recipes.image.remove'];
const G1_READS = ['recipes.random', 'recipes.json.get'];

test('g1 tools are declared once each; the scenario profile allows the reads only, the sandbox all of them', () => {
  const names = tools.map(t => t.name.slice(P.length));
  for (const n of [...G1_WRITES, ...G1_READS]) assert.equal(names.filter(x => x === n).length, 1, n);
  for (const n of G1_READS) assert.equal(tools.find(t => t.name === P + n).read_only, true, n);
  for (const n of G1_WRITES) assert.equal(tools.find(t => t.name === P + n).read_only, false, n);
  for (const file of ['policies.json', 'policies-fence.json']) {
    const p = require('../fixtures/' + file);
    for (const n of G1_READS) assert.ok(p.scenario.allow.includes(P + n) && p.sandbox.allow.includes(P + n), file + ' ' + n);
    for (const n of G1_WRITES) assert.ok(!p.scenario.allow.includes(P + n) && p.sandbox.allow.includes(P + n), file + ' ' + n);
  }
});

test('recipe page fields: description, yield, original address, owner, created / updated, defaults for an old seed', () => {
  const f = fixture({seed: REF, logging: false});
  const bread = recipe(f, 'rec-banana-bread');
  // As MyPlate Kitchen publishes it (the archived page; the original address is kept).
  assert.equal(bread.description, 'This banana bread recipe packs in 3 large bananas per loaf! It’s a terrific way to use over-ripe bananas.');
  assert.equal(bread.yield_text, '12 servings');
  assert.equal(bread.original_url, 'https://www.myplate.gov/recipes/banana-bread');
  assert.deepEqual(bread.owner, {person_id: 'person-nora', display_name: 'Nora'});
  assert.equal(bread.created_at, REF.recipes.find(r => r.id === 'rec-banana-bread').origin.at);
  assert.equal(bread.updated_at, REF.recipes.find(r => r.id === 'rec-banana-bread').history.at(-1).at);
  // A page without a description (MyPlate's Quick Chili), nobody's rating or favourite, no picture uploaded.
  const chili = recipe(f, 'rec-quick-chili');
  assert.deepEqual([chili.description, chili.yield_text, chili.original_url, chili.my_rating, chili.rating, chili.favourite, chili.image],
    [null, '4 servings', 'https://www.myplate.gov/recipes/quick-chili', null, null, false, null]);
  // A task seed written before r3 (no new keys at all) still loads and reads the same defaults.
  const old = fixture({mutate: d => { for (const r of d.recipes) { for (const k of ['description', 'yield_text', 'original_url', 'ratings', 'comments', 'timeline', 'last_made', 'image']) delete r[k]; for (const x of r.revisions) for (const k of ['description', 'yield_text', 'original_url']) delete x.content[k]; } }});
  const curry = recipe(old, 'rec-green-curry');
  assert.deepEqual([curry.description, curry.rating, curry.rating_count, curry.comments, curry.timeline, curry.last_made], [null, null, 0, [], [], null]);
  // Editing such a recipe: the new fields count as unchanged, so a title change is one revision.
  assert.equal(old.call(P + 'recipes.update', {id: 'rec-green-curry', patch: {title: 'Green curry'}}).new_revision, true);
  assert.equal(old.refuse(P + 'recipes.update', {id: 'rec-green-curry', patch: {description: null}}), 'invalid_arguments');
  // create and update take the fields; an original address must be a web address.
  const made = f.call(P + 'recipes.create', {title: 'Flatbread', servings: 4, lines: [{ingredient_id: 'ing-flour-ap', quantity: 300, unit: 'g'}], method_tags: ['bake'], steps: ['Mix.', 'Bake.'],
    description: '  Quick yeast-free flatbread.  ', yield_text: '4 rounds', original_url: 'https://example.org/flatbread'});
  const flat = recipe(f, made.id);
  assert.deepEqual([flat.description, flat.yield_text, flat.original_url], ['Quick yeast-free flatbread.', '4 rounds', 'https://example.org/flatbread']);
  assert.equal(f.refuse(P + 'recipes.update', {id: made.id, patch: {original_url: 'not a link'}}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.update', {id: made.id, patch: {original_url: 'ftp://example.org/x'}}), 'invalid_arguments');
  const upd = f.call(P + 'recipes.update', {id: made.id, patch: {description: null}});
  assert.equal(upd.revision, 2);
  assert.equal(recipe(f, made.id).description, null);
  assert.equal(f.call(P + 'recipes.get', {id: made.id, revision: 1}).recipe.description, 'Quick yeast-free flatbread.', 'the revision shown keeps its description');
  // A member's recipe.added event may carry a description.
  f.event({event_id: 'ev-g1-desc', at: '2026-11-08T09:00:00-05:00', operation: P + 'recipe.added', payload: {by: 'person-evan', recipe: {id: 'rec-evan-toast', title: 'Toast', servings: 1,
    lines: [{ingredient_id: 'ing-butter', quantity: 10, unit: 'g'}], method_tags: ['bake'], steps: ['Toast.'], description: 'Evan\'s toast.'}}});
  const toast = recipe(f, 'rec-evan-toast');
  assert.deepEqual([toast.description, toast.owner.person_id], ['Evan\'s toast.', 'person-evan']);
});

test('recipes.rate: whole stars, favourites, the average over members, refusals for what is already set', () => {
  const f = fixture({seed: REF, logging: false});
  const curry0 = recipe(f, 'rec-curried-squash-stew');
  assert.deepEqual([curry0.rating, curry0.rating_count, curry0.my_rating, curry0.favourite, curry0.favourite_count], [4, 4, 5, true, 2]);
  const tacos = f.call(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', rating: 4});
  assert.deepEqual([tacos.id, tacos.rating, tacos.favourite, tacos.average, tacos.rating_count], ['rec-terrific-bean-taco', 4, false, 4, 1]);
  assert.equal(f.data.activity.at(-1).action, 'recipes.rate');
  assert.equal(f.data.activity.at(-1).object_id, 'rec-terrific-bean-taco');
  const before = f.data.notifications.length;
  // Same call again: nothing to change (the harness checks nothing changed before the refusal).
  assert.equal(f.refuse(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', rating: 4}), 'invalid_state');
  assert.match(f.message(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', rating: 4}), /already rated 4 stars/);
  f.call(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', favourite: true});
  assert.match(f.message(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', favourite: true}), /already one of your favourites/);
  assert.equal(f.refuse(P + 'recipes.rate', {id: 'rec-terrific-bean-taco'}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.rate', {id: 'rec-missing', rating: 3}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', rating: 6}), 'invalid_arguments', 'six stars fails the input schema');
  // Changing one rating moves the average (mean of members' ratings, 2 decimals).
  const changed = f.call(P + 'recipes.rate', {id: 'rec-curried-squash-stew', rating: 1});
  assert.deepEqual([changed.average, changed.rating_count], [3, 4]);
  f.call(P + 'recipes.rate', {id: 'rec-masoor-dal-red-lentils-onion', rating: 5});
  assert.equal(recipe(f, 'rec-masoor-dal-red-lentils-onion').rating, 4.67);
  // Removing both rating and favourite deletes the row; a rating of null alone keeps a favourite.
  f.call(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', rating: null});
  assert.deepEqual(['my_rating', 'favourite', 'rating'].map(k => recipe(f, 'rec-terrific-bean-taco')[k]), [null, true, null]);
  f.call(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', favourite: false});
  assert.equal(f.data.recipes.find(r => r.id === 'rec-terrific-bean-taco').ratings.length, 0);
  assert.equal(f.refuse(P + 'recipes.rate', {id: 'rec-terrific-bean-taco', rating: null, favourite: false}), 'invalid_state');
  // Archived recipes and variants can be rated; agent writes notify no one.
  assert.equal(f.call(P + 'recipes.rate', {id: 'rec-oatmeal-bread', rating: 2}).rating, 2);
  assert.equal(f.call(P + 'recipes.rate', {id: 'rec-quick-chili-with-lentils', favourite: true}).favourite, true);
  assert.equal(f.data.notifications.length, before);
  for (const r of [f.message(P + 'recipes.rate', {id: 'rec-quick-chili-with-lentils', favourite: true}), f.message(P + 'recipes.rate', {id: 'rec-oatmeal-bread', rating: 2})]) assert.equal(unreadable(r), null, r);
});

test('recipes.search: favourites_of, order_by on every key with nulls last, default order unchanged, random reproducible', () => {
  const f = fixture({seed: REF, logging: false});
  // The box holds more than one page of 100 (121 active recipes): read every page.
  const every = args => { const out = []; for (let offset = 0; ; offset += 100) { const r = f.call(P + 'recipes.search', {...args, limit: 100, offset}); out.push(...r.items); if (out.length >= r.total) return {items: out}; } };
  const all = every({});
  const byTitle = all.items.slice().sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  assert.deepEqual(ids(all), ids({items: byTitle}), 'without order_by the order is by title as before');
  assert.deepEqual(ids(f.call(P + 'recipes.search', {favourites_of: 'person-evan', limit: 100})).sort(), ['rec-curried-squash-stew', 'rec-masoor-dal-red-lentils-onion']);
  assert.deepEqual(ids(f.call(P + 'recipes.search', {favourites_of: 'person-nora', limit: 100})).sort(), ['rec-banana-bread', 'rec-curried-squash-stew', 'rec-masoor-dal-red-lentils-onion']);
  assert.equal(f.refuse(P + 'recipes.search', {favourites_of: 'person-missing'}), 'not_found');
  // Summary fields.
  const curry = all.items.find(r => r.id === 'rec-curried-squash-stew');
  assert.deepEqual([curry.rating, curry.my_rating, curry.favourite, curry.has_image], [4, 5, true, false]);
  assert.ok(curry.last_made && curry.created_at && curry.updated_at);
  const sorted = (order_by, order_direction) => every({order_by, ...(order_direction ? {order_direction} : {})}).items;
  const keyed = (items, key) => items.map(r => r[key]);
  // rating desc: highest first, unrated last.
  const rating = keyed(sorted('rating'), 'rating'), rated = rating.filter(x => x !== null);
  assert.deepEqual(rated, rated.slice().sort((a, b) => b - a));
  assert.ok(rating.indexOf(null) === rated.length && rating.slice(rated.length).every(x => x === null), 'unrated last');
  const ratingAsc = keyed(sorted('rating', 'asc'), 'rating');
  assert.deepEqual(ratingAsc.filter(x => x !== null), rated.slice().reverse().sort((a, b) => a - b));
  assert.equal(ratingAsc.at(-1), null, 'unrated last in either direction');
  for (const [key, field] of [['last_made', 'last_made'], ['created', 'created_at'], ['updated', 'updated_at']]) {
    const v = keyed(sorted(key), field).filter(x => x !== null).map(Date.parse);
    assert.deepEqual(v, v.slice().sort((a, b) => b - a), key);
    const asc = keyed(sorted(key, 'asc'), field).filter(x => x !== null).map(Date.parse);
    assert.deepEqual(asc, asc.slice().sort((a, b) => a - b), key + ' asc');
  }
  const total = keyed(sorted('total_time'), 'total_minutes');
  assert.deepEqual(total.filter(x => x !== null), total.filter(x => x !== null).sort((a, b) => b - a));
  assert.deepEqual(keyed(sorted('name'), 'title'), keyed(byTitle, 'title'), 'name defaults to ascending');
  assert.deepEqual(keyed(sorted('name', 'desc'), 'title'), keyed(byTitle, 'title').reverse());
  // Random: same seed, same order; another seed, another order; the default seed is the virtual time.
  const r1 = ids(every({order_by: 'random', seed: 'a'}));
  assert.deepEqual(ids(every({order_by: 'random', seed: 'a'})), r1);
  assert.notDeepEqual(ids(every({order_by: 'random', seed: 'b'})), r1);
  assert.deepEqual(r1.slice().sort(), ids(all).slice().sort());
  assert.deepEqual(ids(f.call(P + 'recipes.search', {order_by: 'random', limit: 100})), ids(f.call(P + 'recipes.search', {order_by: 'random', seed: f.now, limit: 100})));
  assert.equal(f.refuse(P + 'recipes.search', {seed: 'a'}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.search', {order_by: 'rating', seed: 'a'}), 'invalid_arguments');
  // Paging over an order is stable.
  const p1 = f.call(P + 'recipes.search', {order_by: 'rating', limit: 10}), p2 = f.call(P + 'recipes.search', {order_by: 'rating', limit: 10, offset: 10});
  assert.deepEqual([...ids(p1), ...ids(p2)], ids({items: sorted('rating').slice(0, 20)}));
});

test('recipes.random is recipes.search with order_by random and limit 1; no_match when nothing matches', () => {
  const f = fixture({seed: REF, logging: false});
  for (const seed of ['x', 'y', 'tuesday']) {
    const pick = f.call(P + 'recipes.random', {seed, diet: ['vegetarian']});
    const search = f.call(P + 'recipes.search', {seed, diet: ['vegetarian'], order_by: 'random', limit: 1});
    assert.deepEqual(pick.recipe, search.items[0]);
    assert.deepEqual([pick.seed, pick.candidates], [seed, search.total]);
  }
  const def = f.call(P + 'recipes.random', {});
  assert.equal(def.seed, f.now);
  assert.equal(def.recipe.state, 'active');
  assert.equal(f.call(P + 'recipes.random', {favourites_of: 'person-evan', seed: 's'}).candidates, 2);
  assert.equal(f.refuse(P + 'recipes.random', {query: 'nothing-is-called-this'}), 'no_match');
  assert.equal(unreadable(f.message(P + 'recipes.random', {query: 'nothing-is-called-this'})), null);
  assert.equal(f.refuse(P + 'recipes.random', {favourites_of: 'person-missing'}), 'not_found');
});

test('comments: add, edit own, remove own; another member\'s comment is not_author; blank and unchanged text refused', () => {
  const f = fixture({seed: REF, logging: false});
  const curry0 = recipe(f, 'rec-curried-squash-stew');
  assert.deepEqual(curry0.comments.map(x => [x.id, x.author_name, x.own, x.edited]), [['cmt-0001', 'Evan', false, false], ['cmt-0002', 'Nora', true, true]]);
  const added = f.call(P + 'recipes.comment.add', {id: 'rec-curried-squash-stew', text: '  Lime at the end helps.  '});
  assert.deepEqual([added.id, added.recipe_id], ['cmt-0004', 'rec-curried-squash-stew']);
  assert.equal(f.data.activity.at(-1).object_id, 'cmt-0004');
  let mine = recipe(f, 'rec-curried-squash-stew').comments.find(x => x.id === 'cmt-0004');
  assert.deepEqual([mine.text, mine.by, mine.own, mine.edited, mine.created_at], ['Lime at the end helps.', 'person-nora', true, false, f.now]);
  // A second identical add is a second comment (Core's request_id receipt is what makes a retry safe).
  assert.equal(f.call(P + 'recipes.comment.add', {id: 'rec-curried-squash-stew', text: 'Lime at the end helps.'}).id, 'cmt-0005');
  assert.equal(f.refuse(P + 'recipes.comment.add', {id: 'rec-curried-squash-stew', text: '   '}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.comment.add', {id: 'rec-missing', text: 'x'}), 'not_found');
  f.advance('2026-11-08T09:00:00-05:00');
  const edited = f.call(P + 'recipes.comment.update', {id: 'cmt-0004', text: 'Lime and basil at the end.'});
  assert.deepEqual([edited.id, edited.recipe_id], ['cmt-0004', 'rec-curried-squash-stew']);
  mine = recipe(f, 'rec-curried-squash-stew').comments.find(x => x.id === 'cmt-0004');
  assert.deepEqual([mine.text, mine.edited, mine.updated_at], ['Lime and basil at the end.', true, '2026-11-08T09:00:00-05:00']);
  assert.equal(f.refuse(P + 'recipes.comment.update', {id: 'cmt-0004', text: 'Lime and basil at the end.'}), 'invalid_state');
  assert.equal(f.refuse(P + 'recipes.comment.update', {id: 'cmt-0004', text: ' '}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.comment.update', {id: 'cmt-0001', text: 'Changed.'}), 'not_author');
  assert.match(f.message(P + 'recipes.comment.update', {id: 'cmt-0001', text: 'Changed.'}), /^Evan wrote that comment on .*only your own comments can be changed/);
  assert.equal(f.refuse(P + 'recipes.comment.remove', {id: 'cmt-0003'}), 'not_author');
  assert.equal(f.refuse(P + 'recipes.comment.update', {id: 'cmt-9999', text: 'x'}), 'not_found');
  for (const m of [f.message(P + 'recipes.comment.remove', {id: 'cmt-0003'}), f.message(P + 'recipes.comment.update', {id: 'cmt-9999', text: 'x'})]) assert.equal(unreadable(m), null, m);
  const removed = f.call(P + 'recipes.comment.remove', {id: 'cmt-0005'});
  assert.deepEqual([removed.id, removed.recipe_id, removed.state], ['cmt-0005', 'rec-curried-squash-stew', 'removed']);
  assert.ok(!recipe(f, 'rec-curried-squash-stew').comments.some(x => x.id === 'cmt-0005'));
  assert.equal(f.refuse(P + 'recipes.comment.remove', {id: 'cmt-0005'}), 'not_found', 'removing again: the comment is gone');
  // IDs stay unique across recipes.
  assert.equal(f.call(P + 'recipes.comment.add', {id: 'rec-masoor-dal-red-lentils-onion', text: 'More garlic.'}).id, 'cmt-0005');
});

test('made it: recipes.made adds a timeline entry and moves last made; a cooked meal is read as a made entry', () => {
  const f = fixture({logging: false});
  assert.deepEqual([recipe(f, 'rec-mushroom-risotto').last_made, recipe(f, 'rec-mushroom-risotto').timeline], [null, []]);
  const m = f.call(P + 'recipes.made', {id: 'rec-mushroom-risotto', message: 'Added feta.'});
  assert.deepEqual([m.id, m.recipe_id, m.last_made], ['tl-0001', 'rec-mushroom-risotto', f.now]);
  const got = recipe(f, 'rec-mushroom-risotto');
  assert.deepEqual(got.timeline, [{id: 'tl-0001', at: f.now, by: 'person-nora', kind: 'made', subject: 'Made on Sun 8 Nov 2026', message: 'Added feta.', slot_id: null}]);
  // An earlier time adds an entry but leaves last made at the later one.
  f.call(P + 'recipes.made', {id: 'rec-mushroom-risotto', at: '2026-11-01T19:00:00-05:00'});
  assert.equal(recipe(f, 'rec-mushroom-risotto').last_made, f.now);
  assert.deepEqual(recipe(f, 'rec-mushroom-risotto').timeline.map(x => x.id), ['tl-0002', 'tl-0001'], 'timeline sorted by time');
  assert.equal(f.refuse(P + 'recipes.made', {id: 'rec-mushroom-risotto', at: '2026-11-09T19:00:00-05:00'}), 'invalid_arguments');
  assert.match(f.message(P + 'recipes.made', {id: 'rec-mushroom-risotto', at: '2026-11-09T19:00:00-05:00'}), /still to come/);
  assert.equal(f.refuse(P + 'recipes.made', {id: 'rec-mushroom-risotto', at: '2026-11-01T19:00:00'}), 'invalid_arguments', 'a time without its offset');
  assert.equal(f.refuse(P + 'recipes.made', {id: 'rec-missing'}), 'not_found');
  // Marking a planned meal cooked: one made entry per recipe dish, read from the plan, and last made follows.
  f.call(P + 'plan.slot.set', {id: '2026-11-08:dinner', dishes: [{recipe_id: 'rec-green-curry'}, {recipe_id: 'rec-banana-bread'}]});
  f.call(P + 'plan.slot.mark', {id: '2026-11-08:dinner', status: 'cooked'});
  for (const id of ['rec-green-curry', 'rec-banana-bread']) {
    const r = recipe(f, id), e = r.timeline.find(x => x.slot_id === '2026-11-08:dinner');
    assert.deepEqual([e.kind, e.subject, e.by, r.last_made], ['made', 'Made for dinner on Sun 8 Nov 2026', 'person-nora', f.now], id);
  }
  assert.ok(!recipe(f, 'rec-mushroom-risotto').timeline.some(x => x.slot_id), 'other recipes are not touched');
  // The order by last made puts these first.
  assert.deepEqual(ids(f.call(P + 'recipes.search', {order_by: 'last_made', limit: 3})).slice(0, 3).sort(), ['rec-banana-bread', 'rec-green-curry', 'rec-mushroom-risotto']);
  // The reference household's cooked meals give every recipe it cooked a last made date.
  const ref = fixture({seed: REF, logging: false});
  const dal = recipe(ref, 'rec-masoor-dal-red-lentils-onion'), cooked = REF.plan.filter(s => s.state === 'cooked' && s.dishes.some(d => d.recipe_id === 'rec-masoor-dal-red-lentils-onion' && d.leftovers_of === undefined));
  assert.equal(dal.timeline.length, cooked.length);
  assert.equal(dal.last_made, cooked.map(s => s.cooked.at).sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1));
  assert.equal(recipe(ref, 'rec-banana-bread').timeline.find(x => x.id === 'tl-0001').by, 'person-evan');
});

test('JSON editing: json.get gives the editable fields; json.set is recipes.update with invalid_json for bad text', () => {
  const f = fixture({seed: REF, logging: false});
  const g = f.call(P + 'recipes.json.get', {id: 'rec-banana-bread'});
  const value = JSON.parse(g.json);
  assert.deepEqual(Object.keys(value), ['title', 'description', 'yield_text', 'original_url', 'servings', 'lines', 'method_tags', 'steps', 'tags', 'active_minutes', 'total_minutes',
    'category_ids', 'tag_ids', 'tool_ids']);
  assert.equal(g.revision, REF.recipes.find(r => r.id === 'rec-banana-bread').revision);
  // Sent back unchanged: the same refusal as recipes.update.
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-banana-bread', json: g.json}), 'invalid_arguments');
  assert.equal(f.message(P + 'recipes.json.set', {id: 'rec-banana-bread', json: g.json}), 'The patch does not change the recipe.');
  const set = f.call(P + 'recipes.json.set', {id: 'rec-banana-bread', json: JSON.stringify({...value, servings: 12, description: 'For twelve.'})});
  assert.deepEqual([set.id, set.state, set.revision, set.new_revision], ['rec-banana-bread', 'active', g.revision + 1, true]);
  const after = recipe(f, 'rec-banana-bread');
  assert.deepEqual([after.base_servings, after.description, after.history.at(-1).action], [12, 'For twelve.', 'revised']);
  // A partial object patches only its fields.
  f.call(P + 'recipes.json.set', {id: 'rec-banana-bread', json: '{"title": "Banana loaf"}'});
  assert.deepEqual([recipe(f, 'rec-banana-bread').title, recipe(f, 'rec-banana-bread').base_servings], ['Banana loaf', 12]);
  const bad = [['{"title": ', /not valid JSON/], ['[1, 2]', /one object/], ['"text"', /one object/], ['null', /one object/],
    ['{"archived": true}', /"archived" is not a recipe field/], ['{"titel": "x"}', /"titel"/], ['{"servings": "four"}', /"servings" must be a number/],
    ['{"lines": []}', /"lines"/], ['{"lines": [{"ingredient_id": "ing-egg", "quantity": 1}]}', /"lines"/], ['{"lines": [{"ingredient_id": "ing-egg", "quantity": 1, "unit": "each", "colour": "red"}]}', /"lines"/],
    ['{"method_tags": ["boil"]}', /"method_tags"/], ['{"tags": ["a", "a"]}', /"tags"/], ['{"total_minutes": 1.5}', /"total_minutes"/], ['{"description": ""}', /"description"/]];
  for (const [json, pattern] of bad) {
    assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-banana-bread', json}), 'invalid_json', json);
    assert.match(f.message(P + 'recipes.json.set', {id: 'rec-banana-bread', json}), pattern, json);
  }
  // Valid JSON, but the recipe's own checks refuse as recipes.update does.
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-banana-bread', json: '{"servings": 0}'}), 'invalid_servings');
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-banana-bread', json: '{"lines": [{"ingredient_id": "ing-nope", "quantity": 1, "unit": "each"}]}'}), 'unknown_ingredient');
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-banana-bread', json: '{"original_url": "nowhere"}'}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-oatmeal-bread', json: '{"title": "Focaccia bread"}'}), 'invalid_state', 'archived');
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-quick-chili-with-lentils', json: '{"title": "Chili"}'}), 'invalid_state', 'variant');
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-missing', json: '{}'}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.json.get', {id: 'rec-missing'}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.json.set', {id: 'rec-banana-bread', json: '{}'}), 'invalid_arguments');
});

// A 3 x 2 PNG and a 2 x 2 JPEG header (enough for the format checks), with their SHA-256.
function png(w = 3, h = 2) {
  const table = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = b => { let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, body) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), body]); len.writeUInt32BE(body.length); sum.writeUInt32BE(crc(td)); return Buffer.concat([len, td, sum]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.alloc((w * 3 + 1) * h))), chunk('IEND', Buffer.alloc(0))]);
}
const jpeg = () => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0, 2, 0, 2, 1, 1, 0x11, 0, 0xff, 0xd9]);
const file = (b, name = 'pic.png', mime = 'image/png') => ({filename: name, mime_type: mime, base64: b.toString('base64'), sha256: crypto.createHash('sha256').update(b).digest('hex')});

test('image: without Core\'s file store the upload is invalid_state; removal needs an image', () => {
  const f = fixture({logging: false});
  assert.equal(f.refuse(P + 'recipes.image.set', {id: 'rec-shakshuka', ...file(png())}), 'invalid_state');
  assert.equal(f.message(P + 'recipes.image.set', {id: 'rec-shakshuka', ...file(png())}), 'This environment does not accept image files.');
  assert.equal(f.refuse(P + 'recipes.image.set', {id: 'rec-missing', ...file(png())}), 'not_found');
  assert.equal(f.refuse(P + 'recipes.image.remove', {id: 'rec-shakshuka'}), 'invalid_state');
  assert.equal(f.refuse(P + 'recipes.image.remove', {id: 'rec-missing'}), 'not_found');
});

test('image with Core\'s file store: stored through ctx.assets.add, recorded on the recipe, bad files invalid_image before any change', () => {
  // The hooks called as Core calls them, with a stand-in for ctx.assets that records what it is given
  // (the real store, its byte checks and reset run in scripts/real-mcp.cjs).
  const seed = structuredClone(require('../fixtures/minimal.json')), added = [];
  const ctx = (assets = {add(x) { added.push(x); return ['att-' + x.files[0].sha256.slice(0, 12)]; }}) => ({app_id: 'platewright', run_id: 'test', role: 'agent',
    binding: require('../fixtures/binding.json'), virtual_now: '2026-11-08T08:00:00-05:00', assets});
  const call = (data, name, args, c = ctx()) => plugin.handleTool(c, structuredClone(data), P + name, {request_id: 'img-' + Math.random(), expected_version: {epoch: 1, revision: 0}, ...args});
  const refused = (data, name, args, c) => { const before = JSON.stringify(data); try { call(data, name, args, c); } catch (e) { assert.equal(JSON.stringify(data), before); return e.code; } return 'committed'; };
  const p = file(png());
  const out = call(seed, 'recipes.image.set', {id: 'rec-shakshuka', ...p});
  assert.deepEqual(added[0], {object_type: 'recipe', object_id: 'rec-shakshuka', files: [{...p, media: {image: {width: 3, height: 2}}}]});
  const img = out.data.recipes.find(r => r.id === 'rec-shakshuka').image;
  assert.deepEqual(out.result, {id: 'rec-shakshuka', image: img});
  assert.deepEqual([img.asset_id, img.filename, img.mime_type, img.bytes, img.width, img.height, img.by], ['att-' + p.sha256.slice(0, 12), 'pic.png', 'image/png', png().length, 3, 2, 'person-nora']);
  assert.equal(out.data.recipes.find(r => r.id === 'rec-shakshuka').history.at(-1).action, 'image_set');
  assert.deepEqual(plugin.assetReferences(out.data), [{asset_id: img.asset_id, object_id: 'rec-shakshuka', object_type: 'recipe'}]);
  plugin.validateSeed(ctx(), out.data);
  // JPEG dimensions are read from its frame header.
  const j = call(seed, 'recipes.image.set', {id: 'rec-banana-bread', ...file(jpeg(), 'bread.jpg', 'image/jpeg')});
  assert.deepEqual(['width', 'height'].map(k => j.data.recipes.find(r => r.id === 'rec-banana-bread').image[k]), [2, 2]);
  // The same picture again: invalid_state; another replaces it.
  assert.equal(refused(out.data, 'recipes.image.set', {id: 'rec-shakshuka', ...p}), 'invalid_state');
  const other = call(out.data, 'recipes.image.set', {id: 'rec-shakshuka', ...file(png(5, 5), 'other.png')});
  assert.equal(other.data.recipes.find(r => r.id === 'rec-shakshuka').image.width, 5);
  // Bad files.
  const big = Buffer.concat([png(), Buffer.alloc(512 * 1024)]);
  for (const [label, args] of [
    ['hash', {...p, sha256: '0'.repeat(64)}], ['type', {...p, mime_type: 'image/jpeg'}], ['not base64', {...p, base64: p.base64.slice(0, -1) + '!'}],
    ['non-canonical base64', {...p, base64: p.base64 + '===='}], ['over 512 KiB', file(big)], ['slash in name', {...p, filename: 'a/b.png'}]]) {
    assert.equal(refused(seed, 'recipes.image.set', {id: 'rec-shakshuka', ...args}), 'invalid_image', label);
  }
  // Core's own refusal of a file becomes invalid_image.
  const strict = {add() { throw Object.assign(new Error('Attachment hash or format mismatch'), {code: 'invalid_attachment'}); }};
  assert.equal(refused(seed, 'recipes.image.set', {id: 'rec-shakshuka', ...p}, ctx(strict)), 'invalid_image');
  // Removal.
  const rm = call(out.data, 'recipes.image.remove', {id: 'rec-shakshuka'});
  assert.deepEqual(rm.result, {id: 'rec-shakshuka', state: 'removed'});
  const r = rm.data.recipes.find(x => x.id === 'rec-shakshuka');
  assert.deepEqual([r.image, r.history.at(-1).action], [null, 'image_removed']);
  assert.deepEqual(plugin.assetReferences(rm.data), []);
  assert.equal(refused(rm.data, 'recipes.image.remove', {id: 'rec-shakshuka'}), 'invalid_state');
});

test('g1 seed validation rejects inconsistent ratings, comments, timeline and images (invalid_seed)', () => {
  const ctx = {app_id: 'platewright', binding: require('../fixtures/binding.json'), virtual_now: '2026-11-08T08:00:00-05:00'};
  const base = require('../fixtures/minimal.json');
  plugin.validateSeed(ctx, base);
  const rejects = (label, change, pattern) => {
    const d = structuredClone(base);
    change(d);
    assert.throws(() => plugin.validateSeed(ctx, d), e => e.code === 'invalid_seed' && pattern.test(e.message), label);
  };
  const r = d => d.recipes.find(x => x.id === 'rec-green-curry');
  rejects('rating by a non-member', d => { r(d).ratings[0].person_id = 'person-zed'; }, /not a member/);
  rejects('two ratings by one member', d => { r(d).ratings.push({...r(d).ratings[0]}); }, /rates it twice/);
  rejects('empty rating row', d => { Object.assign(r(d).ratings[0], {rating: null, favourite: false}); }, /neither/);
  rejects('rating after the loaded time', d => { r(d).ratings[0].at = '2026-11-09T08:00:00-05:00'; }, /after the loaded time/);
  rejects('duplicate comment ID across recipes', d => { d.recipes.find(x => x.id === 'rec-shakshuka').comments[0].id = 'cmt-0001'; }, /Duplicate comment/);
  rejects('comment by a non-member', d => { r(d).comments[0].by = 'person-zed'; }, /not a member/);
  rejects('comment edited before written', d => { r(d).comments[0].updated_at = '2026-01-01T00:00:00-05:00'; }, /updated before/);
  rejects('blank comment', d => { r(d).comments[0].text = '  '; }, /non-blank/);
  rejects('timeline row with an unknown slot', d => { r(d).timeline = [{id: 'tl-0001', at: '2026-11-01T19:00:00-05:00', by: 'person-nora', kind: 'made', subject: 'Made', message: null, slot_id: '2026-01-01:dinner'}]; r(d).last_made = '2026-11-01T19:00:00-05:00'; }, /unknown slot/);
  rejects('last made before its made entry', d => { r(d).timeline = [{id: 'tl-0001', at: '2026-11-01T19:00:00-05:00', by: 'person-nora', kind: 'made', subject: 'Made', message: null, slot_id: null}]; r(d).last_made = null; }, /last_made/);
  rejects('duplicate timeline ID', d => { const row = {id: 'tl-0001', at: '2026-11-01T19:00:00-05:00', by: null, kind: 'note', subject: 'Note', message: null, slot_id: null}; r(d).timeline = [row]; d.recipes[1].timeline = [row]; }, /Duplicate timeline/);
  rejects('original address that is not a web address', d => { r(d).original_url = 'x'; r(d).revisions.at(-1).content.original_url = 'x'; }, /web address/);
});

test('business data outside the recipe stays as it was after g1 writes (no notification; one activity row each)', () => {
  const f = fixture({seed: REF, logging: false}), before = business(f.data), acts = f.data.activity.length, ntf = f.data.notifications.length;
  f.call(P + 'recipes.rate', {id: 'rec-masoor-dal-red-lentils-onion', rating: 3});
  f.call(P + 'recipes.comment.add', {id: 'rec-masoor-dal-red-lentils-onion', text: 'x'});
  f.call(P + 'recipes.made', {id: 'rec-masoor-dal-red-lentils-onion'});
  const after = business(f.data);
  assert.deepEqual({...after, recipes: null}, {...before, recipes: null});
  assert.deepEqual([f.data.activity.length - acts, f.data.notifications.length - ntf], [3, 0]);
  assert.deepEqual(f.data.activity.slice(-3).map(a => [a.actor, a.by, a.action]), [['agent', 'person-nora', 'recipes.rate'], ['agent', 'person-nora', 'recipes.comment.add'], ['agent', 'person-nora', 'recipes.made']]);
});
