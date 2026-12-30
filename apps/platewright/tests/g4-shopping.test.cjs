'use strict';
// G4. The harness checks the seed, every result and the untouched working copy of each refusal.
// Core's version, retry and role checks for these same operations run in scripts/real-mcp.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {compile} = require('./schema-validator.cjs');
const {fixture, ev} = require('./harness.cjs');
const {unreadable} = require('../scripts/check-fixtures.cjs');
const MAIN = 'shopping-list', HARDWARE = 'list-0001', PARTY = 'list-0002';
const PRODUCE = 'lbl-0001', DAIRY = 'lbl-0002', PANTRY = 'lbl-0003', HOUSEHOLD = 'lbl-0005';
const WEEK = {start: '2026-11-09', end: '2026-11-14'};
const call = (f, name, args = {}) => f.call('platewright.' + name, args);
const get = (f, id) => call(f, 'shopping.lists.get', {id}).list;
const main = f => call(f, 'shopping.get').list;
const labels = f => call(f, 'labels.list').labels;
const actions = line => line.history.map(h => h.action);
const who = (f, request_id) => ({at: f.now, actor: 'agent', by: f.data.owner_person_id, request_id, event_id: null});
function refusals(f, rows) {
  const before = f.data, revision = f.revision;
  for (const [op, args, code, words] of rows) {
    assert.throws(() => call(f, op, args), e => {
      assert.equal(e.code, code, op + ' ' + e.message);
      if (words) assert.match(e.message, words);
      assert.equal(unreadable(e.message.replace('ing-missing', 'that ingredient')), null, e.message);
      assert.doesNotMatch(e.message, /\b(?:li|list|lbl)-\d+/);
      return true;
    }, op + ' ' + JSON.stringify(args));
  }
  assert.deepEqual(f.data, before);
  assert.equal(f.revision, revision);
}

test('G4 overview, detail, counts and group order before the first generation', () => {
  const f = fixture(), before = f.data;
  const all = call(f, 'shopping.lists.get');
  assert.deepEqual(all.lists, [
    {id: MAIN, name: 'Shopping list', main: true, line_count: 0, needed_count: 0},
    {id: HARDWARE, name: 'Hardware store', main: false, line_count: 2, needed_count: 2},
    {id: PARTY, name: 'Party', main: false, line_count: 3, needed_count: 2}
  ]);
  assert.equal(all.list, null);
  assert.equal(main(f), null);
  assert.deepEqual(get(f, MAIN), {...all.lists[0], lines: [], groups: []});
  assert.deepEqual(labels(f).map(l => l.name), ['Produce', 'Dairy', 'Pantry', 'Meat & fish', 'Household']);
  const party = get(f, PARTY);
  assert.deepEqual(party.lines.map(l => [l.kind, l.name, l.state]), [
    ['manual', 'Paper napkins', 'ticked'], ['manual', 'Lime', 'needed'], ['manual', 'Ice', 'needed']
  ]);
  assert.deepEqual(party.groups, [
    {label_id: PRODUCE, name: 'Produce', color: '#558b2f', line_ids: ['li-0004']},
    {label_id: HOUSEHOLD, name: 'Household', color: '#7a609f', line_ids: ['li-0003']},
    {label_id: null, name: 'Unlabelled', color: '#959595', line_ids: ['li-0005']}
  ]);
  assert.deepEqual(get(f, HARDWARE).groups[0].line_ids, ['li-0001', 'li-0002']);
  for (const r of [...before.labels, ...before.shopping_lists, ...before.shopping_lists.flatMap(l => l.lines)]) {
    assert.equal(plugin.records(before).filter(x => x === r).length, 1);
    assert.equal(plugin.objects(before).filter(id => id === r.id).length, 1);
  }
  assert.deepEqual(f.data, before);
});

test('G4 older seeds load without the collections or line labels. Reads supply null and writes create only what they need', () => {
  const {labels: oldLabels, shopping_lists, ...seed} = require('../fixtures/minimal.json');
  const f = fixture({seed});
  assert.deepEqual(labels(f), []);
  assert.equal(call(f, 'shopping.lists.get').lists.length, 1);
  refusals(f, [
    ['labels.set', {name: 'Herbs', ingredient_ids: ['ing-missing']}, 'unknown_ingredient'],
    ['labels.remove', {id: PRODUCE}, 'not_found'],
    ['shopping.lists.set', {name: 'Shopping list'}, 'conflict'],
    ['shopping.lists.get', {id: HARDWARE}, 'not_found'],
    ['shopping.lists.remove', {id: HARDWARE}, 'not_found']
  ]);
  assert.deepEqual(f.data, seed);
  call(f, 'shopping.generate', WEEK);
  const older = f.data;
  for (const l of older.shopping.lines) delete l.label_id;
  const g = fixture({seed: older});
  const unlabelled = main(g);
  assert.ok(unlabelled.lines.every(l => l.label_id === null));
  assert.deepEqual(unlabelled.groups[0].line_ids, unlabelled.lines.map(l => l.id));
  assert.equal(call(g, 'labels.set', {name: 'Herbs', ingredient_ids: ['ing-cilantro']}).id, 'lbl-0001');
  assert.equal(g.data.shopping_lists, undefined);
  assert.equal(call(g, 'shopping.lists.set', {name: 'Office'}).id, 'list-0001');
  assert.equal(call(g, 'shopping.item.set', {list_id: 'list-0001', text: 'Pens'}).id, 'li-0001');
  call(g, 'shopping.generate', WEEK);
  assert.ok(get(g, MAIN).lines.every(l => l.label_id === null));
  const h = fixture({mutate: d => { delete d.shopping_lists[0].lines[0].label_id; }});
  assert.equal(get(h, HARDWARE).lines[0].label_id, null);
});

test('G4 list creation, renaming and removal preserve the other lists and enforce the main name', () => {
  const f = fixture(), before = f.data, created = f.now;
  const out = call(f, 'shopping.lists.set', {name: '  Picnic  '});
  const id = out.id;
  assert.deepEqual([id, out.state, get(f, id).name], ['list-0003', 'created', 'Picnic']);
  f.advance('2026-11-08T09:18:24-05:00');
  assert.equal(call(f, 'shopping.lists.set', {id, name: 'Park lunch'}).state, 'updated');
  assert.deepEqual(get(f, id), {id, name: 'Park lunch', main: false, line_count: 0, needed_count: 0, lines: [], groups: [],
    created_at: created, updated_at: f.now});
  const line = call(f, 'shopping.item.set', {list_id: id, text: 'Plates', label_id: HOUSEHOLD});
  refusals(f, [
    ['shopping.lists.set', {name: ' '}, 'invalid_arguments'],
    ['shopping.lists.set', {name: 'x'.repeat(81)}, 'invalid_arguments'],
    ['shopping.lists.set', {id: MAIN, name: 'Supplies'}, 'invalid_state', /Shopping list/],
    ['shopping.lists.remove', {id: MAIN}, 'invalid_state', /Shopping list/],
    ['shopping.lists.set', {name: ' shopping LIST '}, 'conflict'],
    ['shopping.lists.set', {name: 'park lunch'}, 'conflict', /Park lunch/],
    ['shopping.lists.set', {id, name: 'PARTY'}, 'conflict', /Party/],
    ['shopping.lists.set', {id: 'list-7777', name: 'Other'}, 'not_found']
  ]);
  assert.equal(call(f, 'shopping.lists.remove', {id}).state, 'removed');
  assert.deepEqual(f.data.shopping_lists, before.shopping_lists);
  assert.deepEqual(f.data.labels, before.labels);
  assert.equal(f.data.shopping, null);
  assert.ok(!plugin.objects(f.data).includes(line.id));
  assert.ok(!plugin.objects(f.data).includes(id));
  refusals(f, [['shopping.lists.get', {id}, 'not_found'], ['shopping.lists.remove', {id}, 'not_found']]);
});

test('G4 labels accept caller IDs, replace defaults, retain omitted fields and refuse conflicts before editing', () => {
  const f = fixture(), created = f.now;
  const added = call(f, 'labels.set', {name: '  Baking  ', ingredient_ids: ['ing-sugar']});
  const id = added.id;
  assert.deepEqual([id, added.state], ['lbl-0006', 'created']);
  assert.deepEqual(labels(f).at(-1), {id, name: 'Baking', color: '#959595', position: 6,
    ingredient_ids: ['ing-sugar'], created_at: created, updated_at: created});
  const custom = call(f, 'labels.set', {id: 'aisle.dry', name: 'Dry goods', color: '#ef903a', position: 7});
  assert.deepEqual([custom.id, custom.state], ['aisle.dry', 'created']);
  f.advance('2026-11-08T11:11:03-05:00');
  assert.equal(call(f, 'labels.set', {id, name: 'Baking supplies', color: '#fe890a', position: 1}).state, 'updated');
  assert.deepEqual(labels(f)[0], {id, name: 'Baking supplies', color: '#fe890a', position: 1,
    ingredient_ids: ['ing-sugar'], created_at: created, updated_at: f.now});
  refusals(f, [
    ['labels.set', {name: '  '}, 'invalid_arguments'],
    ['labels.set', {name: 'Pretty', color: '#ABCDEF'}, 'invalid_arguments'],
    ['labels.set', {name: 'Pretty', color: 'blue'}, 'invalid_arguments'],
    ['labels.set', {id: 'bad id', name: 'Pretty'}, 'invalid_arguments'],
    ['labels.set', {name: 'Floor', position: 0}, 'invalid_arguments'],
    ['labels.set', {name: 'Double', ingredient_ids: ['ing-egg', 'ing-egg']}, 'invalid_arguments'],
    ['labels.set', {name: ' pRoduce '}, 'conflict', /Produce/],
    ['labels.set', {id, name: 'Dairy'}, 'conflict', /Dairy/],
    ['labels.set', {name: 'Citrus', ingredient_ids: ['ing-lime']}, 'conflict', /Lime.*Produce/],
    ['labels.set', {id, name: 'Other', color: '#aabbcc', ingredient_ids: ['ing-egg', 'ing-milk']}, 'conflict', /Whole milk.*Dairy/],
    ['labels.set', {id, name: 'Other', ingredient_ids: ['ing-egg', 'ing-missing']}, 'unknown_ingredient'],
    ['labels.remove', {id: 'lbl-9999'}, 'not_found']
  ]);
  call(f, 'labels.set', {id, name: 'Baking supplies', ingredient_ids: []});
  call(f, 'labels.set', {id: custom.id, name: 'Dry goods', ingredient_ids: ['ing-sugar']});
  assert.deepEqual(labels(f)[0].ingredient_ids, []);
  assert.deepEqual(labels(f).at(-1).ingredient_ids, ['ing-sugar']);
  assert.equal(labels(f).at(-1).color, '#ef903a');
});

test('G4 manual lists support additions, combined edits, ticks, clearing nullable fields and removal independently', () => {
  const f = fixture(), hardware = get(f, HARDWARE);
  const add = call(f, 'shopping.item.set', {list_id: PARTY, text: '  Cupcakes  ', quantity: 12, ticked: true, label_id: PANTRY, request_id: 'cakes'});
  const id = add.id, item = () => get(f, PARTY).lines.find(l => l.id === id);
  assert.deepEqual([id, add.kind, add.state, item().text, item().label_id], ['li-0006', 'manual', 'ticked', 'Cupcakes', PANTRY]);
  assert.deepEqual(item().origin, who(f, 'cakes'));
  assert.deepEqual(actions(item()), ['added', 'labelled', 'ticked']);
  assert.equal(get(f, PARTY).needed_count, 2);
  f.advance('2026-11-08T09:16:10-05:00');
  call(f, 'shopping.item.set', {list_id: PARTY, id, ingredient_id: 'ing-milk', text: null, quantity: 2, unit: 'l',
    ticked: false, label_id: DAIRY, request_id: 'milk'});
  assert.deepEqual([item().name, item().text, item().quantity, item().unit, item().state, item().label_id], ['Whole milk', null, 2, 'l', 'needed', DAIRY]);
  assert.deepEqual(actions(item()).slice(-3), ['changed', 'labelled', 'unticked']);
  assert.deepEqual(item().history.at(-2), {...who(f, 'milk'), action: 'labelled'});
  assert.equal(get(f, PARTY).updated_at, f.now);
  assert.equal(get(f, PARTY).needed_count, 3);
  call(f, 'shopping.item.set', {list_id: PARTY, id, ingredient_id: null, text: 'Paper cups', quantity: null, unit: null, label_id: null});
  assert.deepEqual([item().name, item().ingredient_id, item().quantity, item().unit, item().label_id], ['Paper cups', null, null, null, null]);
  assert.ok(get(f, PARTY).groups.at(-1).line_ids.includes(id));
  f.advance('2026-11-08T09:18:03-05:00');
  const removed = call(f, 'shopping.item.remove', {list_id: PARTY, id});
  assert.deepEqual([removed.id, removed.state, removed.kind], [id, 'removed', 'manual']);
  assert.equal(item(), undefined);
  assert.equal(get(f, PARTY).updated_at, f.now);
  assert.equal(get(f, PARTY).line_count, 3);
  assert.deepEqual(get(f, HARDWARE), hardware);
  assert.equal(main(f), null);
});

test('G4 list and line errors do not allocate IDs or commit partial edits', () => {
  const f = fixture(), list_id = PARTY, id = 'li-0004';
  refusals(f, [
    ['shopping.item.set', {text: 'Bread'}, 'no_list'],
    ['shopping.item.remove', {list_id: MAIN, id}, 'no_list'],
    ['shopping.item.set', {list_id: 'list-9999', text: 'Bread'}, 'not_found'],
    ['shopping.item.remove', {list_id: 'list-9999', id}, 'not_found'],
    ['shopping.item.set', {list_id: HARDWARE, id, ticked: true}, 'not_found'],
    ['shopping.item.remove', {list_id: HARDWARE, id}, 'not_found'],
    ['shopping.item.set', {list_id, text: 'Ice', label_id: 'lbl-9999'}, 'not_found'],
    ['shopping.item.set', {list_id, id, label_id: 'lbl-9999', ticked: true, quantity: 2}, 'not_found'],
    ['shopping.item.set', {list_id, text: '  '}, 'invalid_arguments'],
    ['shopping.item.set', {list_id, id}, 'invalid_arguments'],
    ['shopping.item.set', {list_id, id, ingredient_id: null, text: null}, 'invalid_arguments'],
    ['shopping.item.set', {list_id, id, excluded: true, ticked: true}, 'invalid_arguments'],
    ['shopping.item.set', {list_id, id, reason: 'Extra'}, 'invalid_arguments'],
    ['shopping.item.set', {list_id, text: 'Bag', excluded: false}, 'invalid_arguments'],
    ['shopping.item.set', {list_id, id, excluded: true, reason: 'Already bought'}, 'invalid_state', /Lime/],
    ['shopping.item.set', {list_id, id, quantity: 4, label_id: DAIRY, ticked: false}, 'invalid_state', /Lime/],
    ['shopping.item.set', {list_id, id: 'li-0003', label_id: null, ticked: true}, 'invalid_state', /Paper napkins/],
    ['shopping.item.set', {list_id, id, unit: 'fl_oz'}, 'invalid_quantity', /Lime/],
    ['shopping.item.set', {list_id, id, unit: null}, 'invalid_quantity'],
    ['shopping.item.set', {list_id, text: 'Soap', unit: 'each'}, 'invalid_quantity'],
    ['shopping.item.set', {list_id, text: 'Soap', quantity: 0}, 'invalid_quantity'],
    ['shopping.item.set', {list_id, text: 'Soap', quantity: 1000001}, 'invalid_quantity'],
    ['shopping.item.set', {list_id, ingredient_id: 'ing-missing'}, 'unknown_ingredient']
  ]);
  assert.equal(call(f, 'shopping.item.set', {list_id, text: 'Soap'}).id, 'li-0006');
});

test('G4 only new derived lines take defaults. Overrides and explicit clears survive regeneration', () => {
  const f = fixture();
  call(f, 'shopping.generate', WEEK);
  const list = main(f), detail = get(f, MAIN);
  assert.deepEqual([list.name, list.stale, list.groups, list.lines], ['Shopping list', false, detail.groups, detail.lines]);
  assert.deepEqual(list.groups.map(g => g.label_id), [PRODUCE, PANTRY, null]);
  const herb = list.lines.find(l => l.ingredient_id === 'ing-cilantro'), onion = list.lines.find(l => l.ingredient_id === 'ing-onion');
  assert.equal(herb.label_id, PRODUCE);
  assert.equal(onion.label_id, PRODUCE);
  assert.equal(list.lines.find(l => l.ingredient_id === 'ing-bay-leaf').label_id, null);
  const updated = call(f, 'shopping.item.set', {id: herb.id, label_id: HOUSEHOLD, request_id: 'shelf'});
  assert.deepEqual([updated.kind, updated.state], ['derived', 'needed']);
  call(f, 'shopping.item.set', {list_id: MAIN, id: onion.id, label_id: null});
  call(f, 'labels.set', {id: HOUSEHOLD, name: 'Garden', color: '#45ad26', position: 1});
  call(f, 'labels.set', {id: PRODUCE, name: 'Produce', ingredient_ids: []});
  call(f, 'labels.set', {id: PANTRY, name: 'Pantry', ingredient_ids: ['ing-onion', 'ing-cilantro']});
  assert.equal(main(f).stale, false);
  assert.deepEqual(get(f, MAIN).groups[0], {label_id: HOUSEHOLD, name: 'Garden', color: '#45ad26', line_ids: [herb.id]});
  assert.deepEqual(get(f, PARTY).groups.map(g => g.name), ['Garden', 'Produce', 'Unlabelled']);
  assert.ok(call(f, 'shopping.generate', WEEK).kept.includes(herb.id));
  const kept = main(f);
  assert.deepEqual(kept.lines.find(l => l.id === herb.id), {...herb, label_id: HOUSEHOLD, history: [...herb.history, {...who(f, 'shelf'), action: 'labelled'}]});
  assert.equal(kept.lines.find(l => l.id === onion.id).label_id, null);
  assert.ok(kept.groups.at(-1).line_ids.includes(onion.id));
  refusals(f, [
    ['shopping.item.set', {id: herb.id, quantity: herb.quantity, label_id: null}, 'derived_line', /Cilantro/],
    ['shopping.item.set', {id: herb.id, label_id: 'unknown', excluded: true, reason: 'Have some'}, 'not_found'],
    ['shopping.item.set', {id: herb.id, label_id: PRODUCE, excluded: true, reason: ' '}, 'invalid_arguments'],
    ['shopping.item.remove', {list_id: MAIN, id: herb.id}, 'derived_line']
  ]);
  call(f, 'shopping.generate', {start: '2026-11-17', end: '2026-11-18'});
  call(f, 'shopping.generate', WEEK);
  const fresh = main(f).lines.find(l => l.ingredient_id === herb.ingredient_id);
  assert.notEqual(fresh.id, herb.id);
  assert.equal(fresh.label_id, PANTRY);
});

test('G4 removing one label clears every linked line and its default in a single write', () => {
  const f = fixture();
  call(f, 'shopping.generate', WEEK);
  const [herb, onion] = main(f).lines;
  call(f, 'shopping.item.set', {id: herb.id, excluded: true, reason: 'From the garden'});
  call(f, 'shopping.item.set', {id: onion.id, ticked: true});
  call(f, 'shopping.item.set', {text: 'Lettuce', label_id: PRODUCE});
  call(f, 'shopping.item.set', {list_id: HARDWARE, id: 'li-0001', label_id: PRODUCE});
  const all = () => [MAIN, HARDWARE, PARTY].flatMap(id => get(f, id).lines);
  const before = all(), activity = f.data.activity, notifications = f.data.notifications;
  f.advance('2026-11-08T10:00:12-05:00');
  const result = call(f, 'labels.remove', {id: PRODUCE, request_id: 'clear-produce'});
  assert.deepEqual([result.id, result.state], [PRODUCE, 'removed']);
  assert.deepEqual(all(), before.map(l => l.label_id !== PRODUCE ? l : {...l, label_id: null,
    history: [...l.history, {...who(f, 'clear-produce'), action: 'labelled'}]}));
  for (const id of [MAIN, HARDWARE, PARTY]) assert.ok(!get(f, id).groups.some(g => g.label_id === PRODUCE));
  assert.equal(get(f, PARTY).updated_at, f.now);
  assert.equal(get(f, HARDWARE).updated_at, f.now);
  assert.equal(main(f).stale, false);
  assert.equal(f.data.activity.length, activity.length + 1);
  assert.equal(f.data.activity.at(-1).object_id, PRODUCE);
  assert.deepEqual(f.data.notifications, notifications);
  assert.ok(!labels(f).some(l => l.id === PRODUCE || l.ingredient_ids.includes('ing-lime')));
  assert.equal(call(f, 'labels.set', {name: 'Citrus', ingredient_ids: ['ing-lime']}).state, 'created');
  assert.equal(get(f, PARTY).lines.find(l => l.ingredient_id === 'ing-lime').label_id, null);
});

test('G4 manual moves preserve the item, origin and history, and use the destination ID format', () => {
  const f = fixture();
  call(f, 'shopping.generate', WEEK);
  const {id} = call(f, 'shopping.item.set', {text: 'Gift bags', quantity: 3, label_id: HOUSEHOLD});
  const original = main(f).lines.find(l => l.id === id);
  const next = f.data.shopping.next_line;
  f.advance('2026-11-08T12:38:42-05:00');
  const first = call(f, 'shopping.item.move', {id, to_list_id: HARDWARE});
  assert.deepEqual([first.id, first.list_id, first.kind, first.state], ['li-0006', HARDWARE, 'manual', 'needed']);
  assert.ok(!main(f).lines.some(l => l.id === id));
  const dest = get(f, HARDWARE).lines.at(-1);
  assert.equal(dest.label_id, HOUSEHOLD);
  assert.equal(get(f, HARDWARE).updated_at, f.now);
  assert.deepEqual(dest.origin, original.origin);
  assert.deepEqual(dest.history, original.history);
  assert.ok(!Object.hasOwn(dest, 'slots'));
  f.advance('2026-11-08T13:02:45-05:00');
  const second = call(f, 'shopping.item.move', {id: first.id, list_id: HARDWARE, to_list_id: PARTY});
  assert.equal(second.id, first.id);
  assert.deepEqual(get(f, PARTY).lines.at(-1), dest);
  assert.ok(!get(f, HARDWARE).lines.some(l => l.id === first.id));
  assert.equal(get(f, HARDWARE).updated_at, f.now);
  assert.equal(get(f, PARTY).updated_at, f.now);
  const third = call(f, 'shopping.item.move', {id: second.id, list_id: PARTY, to_list_id: MAIN});
  assert.equal(third.id, 'sl-' + String(next).padStart(4, '0'));
  assert.deepEqual(main(f).lines.at(-1), {...original, id: third.id});
  assert.equal(f.data.shopping.next_line, next + 1);
  assert.equal(main(f).stale, false);
  call(f, 'shopping.generate', WEEK);
  assert.deepEqual(main(f).lines.at(-1), {...original, id: third.id});
});

test('G4 moving a derived line creates one manual copy and a lasting, named exclusion', () => {
  const f = fixture();
  call(f, 'shopping.generate', WEEK);
  const list = main(f), source = list.lines.find(l => l.ingredient_id === 'ing-lemon');
  const before = f.data, owner = who(f, 'move-lemon');
  const moved = call(f, 'shopping.item.move', {id: source.id, to_list_id: PARTY, request_id: owner.request_id});
  const dest = get(f, PARTY), manual = dest.lines.at(-1);
  assert.deepEqual(manual, {id: moved.id, kind: 'manual', state: 'needed', ingredient_id: source.ingredient_id,
    text: source.text, name: source.name, quantity: source.quantity, unit: source.unit, label_id: source.label_id,
    origin: owner, history: [{...owner, action: 'added'}]});
  assert.deepEqual([dest.line_count, dest.needed_count, dest.groups[0].line_ids], [4, 3, ['li-0004', moved.id]]);
  const expected = {...source, state: 'excluded', excluded_reason: 'Moved to Party', history: [...source.history, {...owner, action: 'excluded'}]};
  const readSource = () => main(f).lines.find(l => l.id === source.id);
  assert.deepEqual(readSource(), expected);
  const summary = call(f, 'shopping.lists.get').lists[0];
  assert.deepEqual([summary.line_count, summary.needed_count], [list.lines.length, list.lines.length - 1]);
  assert.deepEqual(f.data.activity, [...before.activity, {seq: before.activity.length + 1, ...owner, action: 'shopping.item.move', object_id: moved.id}]);
  assert.deepEqual(f.data.notifications, before.notifications);
  assert.equal(main(f).stale, false);
  call(f, 'shopping.generate', WEEK);
  assert.deepEqual(readSource(), expected);
  assert.deepEqual(get(f, PARTY), dest);
  call(f, 'shopping.item.set', {id: source.id, excluded: false});
  assert.equal(readSource().excluded_reason, null);
  assert.equal(readSource().state, 'needed');
});

test('G4 move refuses a missing end, a wrong list, the same list, a tick or an exclusion without changing either list', () => {
  const f = fixture(), move = 'shopping.item.move';
  refusals(f, [
    [move, {id: 'li-0001', list_id: HARDWARE, to_list_id: MAIN}, 'no_list'],
    [move, {id: 'sl-0001', to_list_id: PARTY}, 'no_list'],
    [move, {id: 'li-0001', list_id: HARDWARE, to_list_id: HARDWARE}, 'invalid_arguments'],
    [move, {id: 'li-0001', list_id: HARDWARE, to_list_id: 'missing'}, 'not_found'],
    [move, {id: 'li-0001', list_id: 'missing', to_list_id: HARDWARE}, 'not_found'],
    [move, {id: 'li-0001', list_id: PARTY, to_list_id: HARDWARE}, 'not_found'],
    [move, {id: 'li-0003', list_id: PARTY, to_list_id: HARDWARE}, 'invalid_state', /Paper napkins.*ticked/]
  ]);
  call(f, 'shopping.generate', WEEK);
  const [a, b] = main(f).lines;
  call(f, 'shopping.item.set', {id: a.id, excluded: true, reason: 'Already have it', label_id: null});
  call(f, 'shopping.item.set', {id: b.id, ticked: true, label_id: PANTRY});
  refusals(f, [
    [move, {id: a.id, to_list_id: MAIN}, 'invalid_arguments'],
    [move, {id: a.id, to_list_id: PARTY}, 'invalid_state', /Cilantro.*excluded/],
    [move, {id: b.id, list_id: MAIN, to_list_id: PARTY}, 'invalid_state', /Yellow onion.*ticked/],
    [move, {id: 'li-0001', to_list_id: PARTY}, 'not_found'],
    ['shopping.item.set', {id: a.id, label_id: PRODUCE, ticked: true}, 'invalid_state'],
    ['shopping.item.set', {id: b.id, label_id: null, excluded: true, reason: 'Moved'}, 'invalid_state']
  ]);
  call(f, 'shopping.item.set', {id: b.id, label_id: null});
  assert.equal(main(f).lines.find(l => l.id === b.id).state, 'ticked');
  call(f, 'shopping.item.set', {id: a.id, label_id: PRODUCE});
  assert.equal(main(f).lines.find(l => l.id === a.id).state, 'excluded');
});

test('G4 a derived amount over the manual limit cannot be moved, even when the plan is valid', () => {
  const f = fixture();
  const recipe = call(f, 'recipes.create', {title: 'Big pot of lentils', servings: 1, method_tags: ['simmer'], steps: ['Simmer.'],
    lines: [{ingredient_id: 'ing-lentils-red', quantity: 1000000, unit: 'g'}]});
  call(f, 'plan.slot.set', {id: '2026-11-16:dinner', dishes: [{recipe_id: recipe.id, servings: 2}]});
  call(f, 'shopping.generate', {start: '2026-11-16', end: '2026-11-16'});
  const [line] = main(f).lines;
  assert.equal(line.quantity, 2000000);
  refusals(f, [['shopping.item.move', {id: line.id, to_list_id: PARTY}, 'invalid_quantity']]);
});

test('G4 invalid seeds reject duplicate or dangling references, inconsistent history, amounts and dates', () => {
  const f = fixture();
  call(f, 'shopping.generate', WEEK);
  const good = f.data, schema = compile(require('../schemas/seed.schema.json'), path.resolve(__dirname, '../schemas'));
  const ctx = {app_id: 'platewright', binding: require('../fixtures/binding.json'), virtual_now: f.now};
  const invalid = [
    ['same label ID', d => { d.labels[1].id = d.labels[0].id; }],
    ['same label name', d => { d.labels[2].name = ' dairy '; }],
    ['blank label name', d => { d.labels[3].name = ' '; }],
    ['unknown default', d => { d.labels[0].ingredient_ids.push('ing-missing'); }],
    ['two defaults', d => { d.labels[2].ingredient_ids.push('ing-lime'); }],
    ['future label', d => { d.labels[0].updated_at = '2026-11-10T10:00:00-05:00'; }],
    ['unknown label on main', d => { d.shopping.lines[0].label_id = 'lbl-missing'; }],
    ['unknown label on another list', d => { d.shopping_lists[1].lines[0].label_id = 'lbl-missing'; }],
    ['future label assignment', d => { Object.assign(d.shopping.lines[0].history[0], {action: 'labelled', at: '2026-11-09T08:00:00-05:00'}); }],
    ['wrong main ID', d => { d.shopping.id = 'list-0004'; }],
    ['same list ID', d => { d.shopping_lists[0].id = PARTY; }],
    ['same list name', d => { d.shopping_lists[0].name = 'party'; }],
    ['reserved name', d => { d.shopping_lists[0].name = 'Shopping list'; }],
    ['blank list name', d => { d.shopping_lists[0].name = ' '; }],
    ['list dates reversed', d => { d.shopping_lists[0].created_at = f.now; }],
    ['line ID on two lists', d => { d.shopping_lists[0].lines[0].id = 'li-0005'; }],
    ['missing description', d => { d.shopping_lists[0].lines[0].text = null; }],
    ['unknown ingredient', d => { d.shopping_lists[0].lines[0].ingredient_id = 'ing-missing'; }],
    ['wrong unit', d => { d.shopping_lists[1].lines[1].unit = 'ml'; }],
    ['zero quantity', d => { d.shopping_lists[1].lines[1].quantity = 0; }],
    ['manual line over the limit', d => { d.shopping_lists[1].lines[1].quantity = 1000001; }],
    ['unit without a quantity', d => { d.shopping_lists[0].lines[1].unit = 'each'; }],
    ['derived history', d => { d.shopping_lists[0].lines[0].history[0].action = 'derived'; }],
    ['wrong tick state', d => { d.shopping_lists[1].lines[0].state = 'needed'; }],
    ['history after list update', d => { d.shopping_lists[1].lines[0].history[1].at = f.now; }],
    ['origin after history', d => { d.shopping_lists[0].lines[1].origin.at = f.now; }],
    ['unexpected exclusion', d => { d.shopping_lists[1].lines[0].history[1].action = 'excluded'; }]
  ];
  for (const [label, change] of invalid) {
    const d = structuredClone(good);
    change(d);
    assert.ok(schema(d), label + ' should reach semantic validation');
    assert.throws(() => plugin.validateSeed(ctx, d), {code: 'invalid_seed'}, label);
  }
  for (const change of [
    d => { d.labels[0].color = '#00FF00'; }, d => { d.labels[0].position = 0; },
    d => { d.labels[0].updated_at = '2026-11-05T01:00:00'; }, d => { d.shopping_lists[0].id = 'wrong'; },
    d => { d.shopping_lists[0].lines[0].id = 'sl-0001'; }, d => { d.shopping_lists[0].lines[0].state = 'excluded'; },
    d => { d.shopping_lists[0].lines[0].kind = 'derived'; }
  ]) {
    const d = structuredClone(good);
    change(d);
    assert.equal(schema(d), false);
  }
});

test('G4 a move preflights older main-line history before transferring a manual line', () => {
  const f = fixture();
  call(f, 'shopping.generate', WEEK);
  const {id} = call(f, 'shopping.item.set', {text: 'Stickers'});
  for (const change of [
    l => { l.history[0].action = 'changed'; },
    l => { l.history[0].at = '2026-11-14T13:00:00-05:00'; },
    l => { l.history.push({...l.history[0], action: 'ticked'}); }
  ]) {
    const older = fixture({seed: f.data, mutate: d => change(d.shopping.lines.at(-1))});
    refusals(older, [['shopping.item.move', {id, to_list_id: PARTY}, 'invalid_state', /Stickers/]]);
  }
});

test('G4 a full destination cannot consume the source line or leave a plan exclusion', () => {
  const f = fixture({mutate: d => {
    const lines = d.shopping_lists[0].lines;
    for (let n = 1001; lines.length < 1000; n++) lines.push({...lines[0], id: 'li-' + n});
  }});
  call(f, 'shopping.generate', WEEK);
  const source = main(f).lines[0];
  refusals(f, [
    ['shopping.item.set', {list_id: HARDWARE, text: 'Paint'}, 'invalid_state'],
    ['shopping.item.move', {id: 'li-0005', list_id: PARTY, to_list_id: HARDWARE}, 'invalid_state'],
    ['shopping.item.move', {id: source.id, to_list_id: HARDWARE}, 'invalid_state']
  ]);
  call(f, 'shopping.item.remove', {id: 'li-1001', list_id: HARDWARE});
  assert.equal(call(f, 'shopping.item.move', {id: source.id, to_list_id: HARDWARE}).id, 'li-0006');
  assert.equal(get(f, HARDWARE).line_count, 1000);
});

test('G4 a full history stops a bulk label removal before it changes other lines', () => {
  const f = fixture({mutate: d => {
    const line = d.shopping_lists[1].lines[0];
    while (line.history.length < 200) line.history.push({...line.history.at(-1), action: 'labelled'});
  }});
  refusals(f, [
    ['labels.remove', {id: HOUSEHOLD}, 'invalid_state'],
    ['shopping.item.set', {id: 'li-0003', list_id: PARTY, label_id: null}, 'invalid_state'],
    ['shopping.item.set', {id: 'li-0003', list_id: PARTY, ticked: false}, 'invalid_state']
  ]);
  assert.equal(get(f, HARDWARE).lines[0].label_id, HOUSEHOLD);
});

test('G4 shopping events remain on the main list and only events notify', () => {
  const f = fixture(), before = f.data.shopping_lists;
  const at = '2026-11-08T10:30:10-05:00';
  const add = ev('shopping.changed', at, {action: 'add', text: 'Napkins', by: 'person-eli'});
  assert.equal(f.refuseEvent(add), 'invalid_event');
  call(f, 'shopping.generate', WEEK);
  f.event(add);
  const added = main(f).lines.at(-1);
  assert.deepEqual([added.name, added.label_id, added.origin.actor], ['Napkins', null, 'event']);
  assert.equal(f.refuseEvent(ev('shopping.changed', at, {action: 'tick', line_id: 'li-0001'})), 'invalid_event');
  assert.deepEqual(f.data.shopping_lists, before);
  const notification = f.data.notifications.at(-1);
  assert.equal(notification.object_id, added.id);
  call(f, 'shopping.item.set', {id: added.id, label_id: HOUSEHOLD});
  call(f, 'shopping.item.move', {id: added.id, to_list_id: PARTY});
  assert.deepEqual(f.data.notifications, [notification]);
  assert.deepEqual(get(f, PARTY).lines.at(-1).origin, added.origin);
});

test('G4 agent operations require versioned requests, follow both policy files and record one owner activity each', () => {
  const tools = require('../tools.json');
  const f = fixture();
  function checkTool(name, read) {
    const t = tools.find(t => t.name === 'platewright.' + name);
    assert.equal(t.read_only, read);
    for (const key of ['expected_version', 'request_id']) assert.equal(t.inputSchema.required.includes(key), !read);
    for (const p of [require('../fixtures/policies.json'), require('../fixtures/policies-fence.json')]) {
      assert.equal(p.scenario.allow.includes(t.name), read);
      assert.ok(p.sandbox.allow.includes(t.name));
    }
  }
  checkTool('shopping.lists.get', true);
  checkTool('labels.list', true);
  function write(name, args) {
    checkTool(name, false);
    const before = f.data, version = f.revision, request_id = 'g4-' + name;
    const out = call(f, name, {...args, request_id});
    assert.equal(out.status, 'committed');
    assert.deepEqual(out.version, {epoch: 1, revision: version + 1});
    assert.deepEqual(f.data.activity, [...before.activity, {seq: before.activity.length + 1, ...who(f, request_id), action: name, object_id: out.id}]);
    assert.deepEqual(f.data.notifications, before.notifications);
    return out.id;
  }
  const list_id = write('shopping.lists.set', {name: 'Office'});
  const label_id = write('labels.set', {name: 'Drinks'});
  const line = write('shopping.item.set', {text: 'Coffee', list_id, label_id});
  const moved = write('shopping.item.move', {id: line, list_id, to_list_id: PARTY});
  write('labels.remove', {id: label_id});
  write('shopping.item.remove', {list_id: PARTY, id: moved});
  write('shopping.lists.remove', {id: list_id});
});
