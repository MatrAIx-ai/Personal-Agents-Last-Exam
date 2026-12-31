'use strict';
// W4 days, titled meals, moves, rules and random meals. Core's receipts, versions and
// role checks for these same writes run through the real client in scripts/real-mcp.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, ev} = require('./harness.cjs');
const {unreadable} = require('../scripts/check-fixtures.cjs');
const {withNotes} = require('../scripts/fixture-ext/g3-planner.cjs');
const plugin = require('../plugin.cjs');
const minimal = require('../fixtures/minimal.json');

const P = 'platewright.plan.';
const MON = '2026-11-09:dinner', TUE = '2026-11-10:dinner', WED = '2026-11-11:dinner', THU = '2026-11-12:dinner';
const MAYA = {guest_id: 'guest-maya', name: 'Maya', constraints: [{kind: 'allergy', allergen: 'tree_nut', strict: true}]};
const curry = {recipe_id: 'rec-green-curry'};
const get = (f, start, end = start) => f.call(P + 'get', {start, end});
const slot = (f, id) => get(f, id.slice(0, 10)).slots.find(s => s.id === id);
const set = (f, id, dishes, other = {}) => f.call(P + 'slot.set', {id, dishes, ...other});
const rules = f => f.call(P + 'rules.list').rules;
const legacy = () => {
  const {plan_rules, ...seed} = minimal;
  return fixture({seed});
};

function refused(f, name, args, code, wording) {
  const revision = f.revision, before = f.data;
  assert.throws(() => f.call(P + name, args), e => {
    assert.equal(e.code, code, e.message);
    assert.equal(unreadable(e.message), null, e.message);
    if (wording) assert.match(e.message, wording);
    return true;
  });
  assert.equal(f.revision, revision);
  assert.deepEqual(f.data, before);
}

test('G3 plan.get covers every day, including empty dates and cleared slots, in household meal order', () => {
  const f = legacy(), week = f.call(P + 'get');
  assert.deepEqual(week.days.map(d => d.weekday), ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);
  assert.deepEqual(week.days.flatMap(d => d.slot_ids), week.slots.map(s => s.id));
  assert.deepEqual(week.days[3], {date: '2026-11-05', weekday: 'thursday', slot_ids: ['2026-11-05:lunch']});
  assert.deepEqual(get(f, '2026-11-08').days, [{date: '2026-11-08', weekday: 'sunday', slot_ids: []}]);
  assert.ok(week.slots.every(s => s.kind === 'dishes' && s.title === null && s.history.every(h => h.title === null && h.moved === null)));
  const six = get(f, '2028-02-01', '2028-03-13');
  assert.equal(six.days.length, 42);
  assert.deepEqual(six.days[28], {date: '2028-02-29', weekday: 'tuesday', slot_ids: []});
  assert.equal(six.days.at(-1).date, six.end);
  refused(f, 'get', {start: '2028-02-01', end: '2028-03-14'}, 'invalid_window');
  for (const meal of ['snack', 'breakfast', 'lunch']) set(f, '2026-11-09:' + meal, [], {title: 'At the fair'});
  const day = get(f, '2026-11-09');
  assert.deepEqual(day.days[0].slot_ids, ['2026-11-09:breakfast', '2026-11-09:lunch', '2026-11-09:snack', MON]);
  assert.deepEqual(day.days[0].slot_ids, day.slots.map(s => s.id));
  assert.equal(f.data.plan_rules, undefined, 'old task seeds are unchanged by reads and unrelated writes');
});

test('G3 the example seed carries two rules and three titled meals with their own histories', () => {
  const f = fixture({seed: withNotes(minimal)});
  assert.deepEqual(rules(f).map(r => [r.id, r.day, r.meal]), [['pr-0001', 'monday', 'dinner'], ['pr-0002', 'any', 'snack']]);
  const notes = get(f, '2026-10-21', '2026-11-21').slots.filter(s => s.kind === 'note');
  assert.deepEqual(notes.map(s => [s.title, s.state, s.phase]), [
    ['Eating out', 'cooked', 'past'], ['Picnic in the park', 'skipped', 'past'], ['Pizza night out', 'planned', 'upcoming']
  ]);
  assert.deepEqual(notes[0].cooked.portions, []);
  assert.ok(notes.every(s => !s.dishes.length && !s.flags.length && !s.leftovers.length && s.history.every(h => h.actor === 'seed' && h.title === s.title)));
  const {calendarTitle} = require('../scripts/notes-calendar-walkthrough.cjs');
  assert.equal(calendarTitle(notes.at(-1)), 'Pizza night out');
  assert.equal(calendarTitle(slot(f, MON)), 'Dinner: Black bean tacos with lime');
  const {id, title, dishes, guests, attendees, note} = notes.at(-1);
  assert.equal(f.call(P + 'slot.set', {id, title, dishes, guests, attendees, note}).state, 'planned');
  assert.equal(slot(f, id).title, title);
});

test('G3 a random meal moved to the last calendar day can still be read with its leftover window', () => {
  const f = fixture(), id = '9999-12-30:lunch', to = '9999-12-31:dinner';
  const added = f.call(P + 'slot.random', {id, seed: 'last'});
  f.call(P + 'slot.move', {id, to});
  const view = get(f, '9999-12-30', '9999-12-31');
  assert.deepEqual(view.days.map(day => day.slot_ids), [[id], [to]]);
  assert.equal(view.slots[1].dishes[0].recipe_id, added.recipe_id);
  assert.equal(view.slots[1].leftovers[0].usable_until, '9999-12-31');
});

test('G3 a title plans an empty meal, may accompany dishes, and round-trips through replacement and clearing', () => {
  const f = fixture(), details = {title: '  Picnic  ', note: 'Bring a blanket', attendees: ['person-ada'], guests: [MAYA]};
  const result = set(f, WED, [], details), picnic = slot(f, WED);
  assert.deepEqual([result.state, result.default_servings, result.flags], ['planned', 1.5, []]);
  assert.deepEqual([picnic.title, picnic.kind, picnic.note, picnic.dishes, picnic.flags, picnic.leftovers],
    ['Picnic', 'note', details.note, [], [], []]);
  assert.equal(picnic.guests[0].constraints[0].strict, true);
  assert.equal(plugin.flagsFromSnapshot(f.data)[WED], undefined);
  refused(f, 'slot.set', {id: THU, dishes: [{leftovers_of: WED, portions: 1}]}, 'leftover_unavailable', /note, not a dish/);
  refused(f, 'slot.set', {id: WED, title: '  ', dishes: []}, 'invalid_arguments', /title/);
  assert.equal(f.refuse(P + 'slot.set', {id: WED, title: 'x'.repeat(201), dishes: []}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'slot.set', {id: WED, title: 'Out'}), 'invalid_arguments', 'dishes stays required');
  set(f, WED, [curry], {...details, title: 'Curry night'});
  const mixed = slot(f, WED);
  assert.deepEqual([mixed.title, mixed.kind, mixed.dishes[0].recipe_id], ['Curry night', 'dishes', curry.recipe_id]);
  assert.ok(mixed.flags.some(x => x.id === MAYA.guest_id && x.verdict === 'unsafe'));
  set(f, WED, [curry]);
  assert.equal(slot(f, WED).title, null);
  set(f, WED, [], {title: 'Dining out'});
  assert.equal(set(f, WED, [], {title: null}).state, 'cleared');
  const cleared = slot(f, WED);
  assert.equal(cleared.title, null);
  assert.deepEqual(cleared.history.map(h => [h.action, h.title]), [
    ['set', 'Picnic'], ['replaced', 'Curry night'], ['replaced', null], ['replaced', 'Dining out'], ['cleared', null]
  ]);
  assert.equal(f.data.notifications.length, 0);
});

test('G3 note-only meals can be skipped or cooked with no portions, pantry use, shopping lines or leftover supply', () => {
  const f = fixture(), id = '2026-11-08:dinner', stock = f.data.pantry;
  set(f, id, [], {title: 'Dinner out'});
  f.call('platewright.shopping.generate', {start: '2026-11-08', end: '2026-11-08'});
  const before = f.call('platewright.shopping.get').list;
  assert.deepEqual([before.lines, before.optional_lines, before.stale], [[], [], false]);
  set(f, id, [], {title: 'At the café', note: 'By the lake'});
  assert.deepEqual(f.call('platewright.shopping.get').list, before, 'titles and notes are outside the shopping fingerprint');
  refused(f, 'slot.mark', {id, status: 'cooked', portions: [curry]}, 'invalid_arguments', /dish/);
  const marked = f.call(P + 'slot.mark', {id, status: 'cooked', portions: [], deduct_pantry: true});
  assert.deepEqual([marked.state, marked.portions, marked.deducted, marked.short], ['cooked', [], false, []]);
  const cooked = slot(f, id);
  assert.deepEqual(cooked.cooked, {at: f.now, portions: [], deducted: false, short: []});
  assert.deepEqual([cooked.kind, cooked.history.at(-1).title, cooked.flags], ['note', 'At the café', []]);
  assert.deepEqual(f.data.pantry, stock);
  refused(f, 'slot.set', {id: WED, dishes: [{leftovers_of: id, portions: 1}]}, 'leftover_unavailable', /note/);
  set(f, WED, [], {title: 'Food festival'});
  refused(f, 'slot.mark', {id: WED, status: 'cooked'}, 'not_yet');
  refused(f, 'slot.mark', {id: WED, status: 'skipped', deduct_pantry: true}, 'invalid_arguments');
  assert.equal(f.call(P + 'slot.mark', {id: WED, status: 'skipped'}).state, 'skipped');
  assert.deepEqual(slot(f, WED).history.map(h => [h.action, h.title]), [['set', 'Food festival'], ['skipped', 'Food festival']]);
});

test('G3 planning, moving and clearing an outing leave a week of shopping ingredients and manual items intact', () => {
  const f = fixture(), week = {start: '2026-11-09', end: '2026-11-15'};
  const read = () => f.call('platewright.shopping.get').list;
  f.call('platewright.shopping.generate', week);
  f.call('platewright.shopping.item.set', {text: 'Napkins'});
  const saved = f.data.shopping, original = read();
  assert.ok(original.lines.some(l => l.kind === 'derived'));
  assert.ok(original.lines.some(l => l.text === 'Napkins'));
  set(f, WED, [], {title: 'Supper at the park'});
  assert.deepEqual(f.data.shopping, saved);
  assert.deepEqual(read().lines, original.lines);
  f.call(P + 'slot.move', {id: WED, to: THU});
  assert.deepEqual(f.data.shopping, saved);
  f.call('platewright.shopping.generate', week);
  const revised = read();
  assert.deepEqual(revised.lines, original.lines);
  assert.deepEqual(revised.optional_lines, original.optional_lines);
  set(f, THU, []);
  assert.deepEqual(read().lines, original.lines);
});

test('G3 plan.changed and guest.changed carry titles, with one readable notification per applied event', () => {
  const f = fixture(), start = f.now, at = '2026-11-08T09:15:00-05:00';
  const payload = {action: 'set', id: WED, dishes: [], by: 'person-evan'};
  assert.equal(f.refuseEvent(ev('plan.changed', at, payload)), 'invalid_arguments', 'setting an empty meal requires a title');
  assert.equal(f.refuseEvent(ev('plan.changed', at, {...payload, title: ' '})), 'invalid_event');
  assert.equal(f.refuseEvent(ev('plan.changed', at, {...payload, title: 'Trip', attendees: ['person-missing']})), 'invalid_event');
  assert.equal(f.now, start);
  f.event(ev('plan.changed', at, {...payload, title: 'Eating out', note: 'Window table'}, 'ev-plan-note'));
  const first = f.data.notifications[0];
  assert.equal(first.body, 'Now planned for dinner on Wed 11 Nov 2026: Eating out.');
  assert.equal(first.object_id, WED);
  f.event(ev('guest.changed', at, {id: WED, action: 'set', guest: MAYA, by: 'person-eli'}, 'ev-plan-guest'));
  assert.deepEqual(slot(f, WED).history.map(h => [h.actor, h.by, h.event_id, h.title]), [
    ['event', 'person-evan', 'ev-plan-note', 'Eating out'], ['event', 'person-eli', 'ev-plan-guest', 'Eating out']
  ]);
  f.event(ev('plan.changed', at, {...payload, title: 'Curry night', dishes: [curry]}));
  assert.equal(slot(f, WED).kind, 'dishes');
  assert.match(f.data.notifications.at(-1).body, /Curry night/);
  f.event(ev('plan.changed', at, {action: 'clear', id: WED}));
  assert.equal(slot(f, WED).state, 'cleared');
  assert.equal(slot(f, WED).title, null);
  const {notifications, activity} = f.data;
  assert.deepEqual([notifications.length, activity.length], [4, 4]);
  assert.deepEqual(notifications.map(n => n.event_id), activity.map(a => a.event_id));
  assert.ok(notifications.every(n => !unreadable(n.title) && !unreadable(n.body)));
});

test('G3 move carries the whole meal, recalculates flags on the new date and records the destination once', () => {
  const f = fixture(), request_id = 'move-curry';
  f.call('platewright.members.constraint.set', {id: 'person-eli', constraint: {kind: 'diet', diet: 'vegetarian', effective_from: '2026-11-12', note: 'Starting Thursday'}});
  set(f, WED, [curry, {recipe_id: 'rec-banana-bread', servings: 3}], {title: 'Birthday dinner', note: 'Bring candles', attendees: ['person-eli'], guests: [MAYA]});
  const original = slot(f, WED);
  f.advance('2026-11-08T10:17:00-05:00');
  const before = f.data, result = f.call(P + 'slot.move', {id: WED, to: THU, request_id});
  assert.deepEqual([result.id, result.from, result.state, result.swapped], [THU, WED, 'planned', false]);
  const source = slot(f, WED), dest = slot(f, THU);
  assert.deepEqual([source.state, source.dishes, source.attendees, source.guests, source.title, source.note], ['cleared', [], [], [], null, null]);
  for (const key of ['dishes', 'attendees', 'guests', 'title', 'note', 'default_servings']) assert.deepEqual(dest[key], original[key], key);
  assert.deepEqual(dest.dishes.map(d => d.servings_source), ['default', 'explicit']);
  assert.deepEqual(result.flags, dest.flags);
  assert.ok(!original.flags.some(x => x.id === 'person-eli' && x.verdict === 'unsuitable'));
  assert.ok(dest.flags.some(x => x.id === 'person-eli' && x.verdict === 'unsuitable'));
  assert.ok(dest.flags.some(x => x.id === 'guest-maya' && x.verdict === 'unsafe'));
  assert.deepEqual(source.history.slice(0, -1), original.history);
  for (const [s, action, moved] of [[source, 'moved_out', THU], [dest, 'moved_in', WED]]) {
    const row = s.history.at(-1);
    assert.deepEqual([row.action, row.moved, row.title, row.at, row.actor, row.by, row.request_id, row.event_id],
      [action, moved, s.title, f.now, 'agent', before.owner_person_id, request_id, null]);
    assert.equal(s.updated_at, f.now);
  }
  const after = f.data;
  assert.equal(after.activity.length, before.activity.length + 1);
  assert.deepEqual(after.activity.at(-1), {seq: after.activity.length, at: f.now, actor: 'agent', by: before.owner_person_id,
    action: 'plan.slot.move', object_id: THU, request_id, event_id: null});
  assert.deepEqual(after.notifications, before.notifications);
  assert.deepEqual(after.pantry, before.pantry);
  assert.deepEqual(after.recipes, before.recipes);
});

test('G3 exchange a dish and a note, then move the note into cleared and skipped slots', () => {
  const f = fixture();
  set(f, WED, [], {title: 'Team picnic', note: 'Rain or shine', attendees: ['person-nora'], guests: [MAYA]});
  refused(f, 'slot.move', {id: MON, to: WED}, 'conflict', /Team picnic.*[Ss]wap/);
  refused(f, 'slot.move', {id: WED, to: MON, swap: false}, 'conflict', /Black bean tacos/i);
  const tacos = slot(f, MON), picnic = slot(f, WED);
  const out = f.call(P + 'slot.move', {id: MON, to: WED, swap: true});
  assert.equal(out.swapped, true);
  assert.deepEqual(out.flags, slot(f, WED).flags);
  for (const [s, expected, action, moved] of [[slot(f, MON), picnic, 'moved_out', WED], [slot(f, WED), tacos, 'moved_in', MON]]) {
    for (const key of ['title', 'note', 'dishes', 'attendees', 'guests', 'kind']) assert.deepEqual(s[key], expected[key], key);
    assert.deepEqual(s.history.map(r => [r.action, r.moved]), [['set', null], [action, moved]]);
    assert.equal(s.history.at(-1).title, expected.title);
  }
  set(f, TUE, []);
  const moved = f.call(P + 'slot.move', {id: MON, to: TUE, swap: true});
  assert.deepEqual([moved.swapped, moved.flags, slot(f, TUE).title], [false, [], 'Team picnic']);
  assert.deepEqual(slot(f, TUE).history.map(h => h.action), ['set', 'cleared', 'moved_in']);
  f.call(P + 'slot.mark', {id: WED, status: 'skipped'});
  assert.equal(f.call(P + 'slot.move', {id: TUE, to: WED}).swapped, false);
  assert.deepEqual([slot(f, WED).title, slot(f, WED).state], ['Team picnic', 'planned']);
});

test('G3 a move needs two different valid slots, a planned source and a changeable date at each end', () => {
  const f = fixture(), today = '2026-11-08:dinner';
  refused(f, 'slot.move', {id: MON, to: MON, swap: true}, 'invalid_arguments');
  for (const input of [{id: MON, to: '2026-02-30:dinner'}, {id: '2026-13-01:lunch', to: THU}]) {
    assert.equal(f.refuse(P + 'slot.move', input), 'invalid_arguments');
  }
  refused(f, 'slot.move', {id: WED, to: THU}, 'invalid_state');
  refused(f, 'slot.move', {id: MON, to: '2026-11-07:snack'}, 'past_slot', /Sat 7 Nov 2026/);
  set(f, today, [], {title: 'Out'});
  f.call(P + 'slot.mark', {id: today, status: 'cooked'});
  refused(f, 'slot.move', {id: today, to: THU}, 'invalid_state');
  refused(f, 'slot.move', {id: TUE, to: today, swap: true}, 'invalid_state', /cooked/);
  set(f, WED, [curry]);
  set(f, WED, []);
  refused(f, 'slot.move', {id: WED, to: THU}, 'invalid_state');
  f.call(P + 'slot.mark', {id: TUE, status: 'skipped'});
  refused(f, 'slot.move', {id: TUE, to: THU}, 'invalid_state');
  f.advance('2026-11-10T04:59:59Z');
  assert.equal(slot(f, MON).phase, 'upcoming', 'still Monday in New York');
  f.advance('2026-11-10T05:00:00Z');
  refused(f, 'slot.move', {id: MON, to: THU}, 'past_slot', /Mon 9 Nov 2026/);
});

test('G3 moves protect every dependent meal, recheck both swap directions, and keep shortage and age flags', () => {
  const f = fixture(), lunch = '2026-11-11:lunch', late = '2026-11-16:lunch';
  set(f, TUE, [{...curry, servings: 6}]);
  set(f, lunch, [{leftovers_of: TUE, portions: 2}]);
  set(f, THU, [{leftovers_of: TUE, portions: 1}]);
  refused(f, 'slot.move', {id: TUE, to: WED}, 'conflict', /lunch on Wed 11 Nov 2026.*dinner on Thu 12 Nov 2026/);
  refused(f, 'slot.move', {id: MON, to: TUE, swap: true}, 'conflict', /lunch on Wed/);
  refused(f, 'slot.move', {id: lunch, to: '2026-11-10:snack'}, 'leftover_unavailable', /earlier/);
  // The outgoing dish fits at lunch. The return leg would put Tuesday's leftovers on Monday.
  refused(f, 'slot.move', {id: MON, to: lunch, swap: true}, 'leftover_unavailable', /earlier/);
  assert.ok(slot(f, THU).flags.some(x => x.type === 'leftover_short'));
  const result = f.call(P + 'slot.move', {id: lunch, to: late});
  const at = slot(f, late);
  assert.deepEqual(at.dishes.map(d => [d.leftovers_of, d.portions]), [[TUE, 2]]);
  assert.deepEqual(at.flags, result.flags);
  assert.ok(result.flags.some(x => x.type === 'leftover_expired' && x.age_days === 6));
  assert.ok(result.flags.some(x => x.type === 'leftover_short' && x.available === 1));
  assert.ok(!slot(f, THU).flags.some(x => x.type === 'leftover_short'));
  set(f, TUE, [], {title: 'At the café'});
  refused(f, 'slot.move', {id: THU, to: WED}, 'leftover_unavailable', /note/);
});

const emptyFilter = {category_ids: [], tag_ids: [], tool_ids: [], require_all_categories: false, require_all_tags: false, require_all_tools: false,
  query: null, favourites_of: null};
const anyMeal = {day: 'any', meal: 'any', filter: {}};

test('G3 rules are optional, fully readable, replaceable by ID and removable without changing existing meals', () => {
  const f = legacy(), start = f.now, original = f.data;
  assert.deepEqual(rules(f), []);
  assert.deepEqual(f.data, original);
  refused(f, 'rules.set', {...anyMeal, id: 'pr-1234'}, 'not_found');
  refused(f, 'rules.remove', {id: 'pr-1234'}, 'not_found');
  const first = f.call(P + 'rules.set', {...anyMeal, request_id: 'first-rule'});
  assert.deepEqual([first.id, first.state], ['pr-0001', 'created']);
  assert.deepEqual(rules(f), [{id: first.id, day: 'any', meal: 'any', filter: emptyFilter, created_at: start, updated_at: start}]);
  assert.equal(plugin.records(f.data).length, plugin.records(original).length + 1);
  assert.ok(plugin.objects(f.data).includes(first.id));
  const other = f.call(P + 'rules.set', {...anyMeal, meal: 'lunch', request_id: 'second-rule'});
  assert.equal(other.id, 'pr-0002');
  f.advance('2026-11-08T15:03:04-05:00');
  const edit = f.call(P + 'rules.set', {id: first.id, day: 'monday', meal: 'dinner', filter: {require_all_tools: true}, request_id: 'edit-rule'});
  assert.deepEqual([edit.id, edit.state], [first.id, 'updated']);
  assert.deepEqual(rules(f)[0], {id: first.id, day: 'monday', meal: 'dinner', filter: {...emptyFilter, require_all_tools: true}, created_at: start, updated_at: f.now});
  const removed = f.call(P + 'rules.remove', {id: first.id, request_id: 'remove-rule'});
  assert.deepEqual([removed.id, removed.state], [first.id, 'removed']);
  assert.deepEqual(rules(f).map(r => r.id), [other.id]);
  assert.ok(!plugin.objects(f.data).includes(first.id));
  refused(f, 'rules.remove', {id: first.id}, 'not_found');
  assert.deepEqual(f.data.activity.map(a => [a.request_id, a.object_id]), [
    ['first-rule', first.id], ['second-rule', other.id], ['edit-rule', first.id], ['remove-rule', first.id]
  ]);
  assert.equal(f.call(P + 'rules.set', anyMeal).id, first.id, 'the first free number is reused');
  assert.deepEqual(f.data.plan, original.plan);
  assert.deepEqual(f.data.notifications, original.notifications);
});

test('G3 rule filters are bounded and unknown organizers are refused before creating or replacing a rule', () => {
  const f = legacy();
  for (const [field, id] of [['category_ids', 'cat-none'], ['tag_ids', 'tag-none'], ['tool_ids', 'tool-none']]) {
    const filter = {[field]: [id]};
    refused(f, 'rules.set', {...anyMeal, filter}, 'not_found');
    assert.equal(f.data.plan_rules, undefined);
  }
  const {id} = f.call(P + 'rules.set', anyMeal);
  refused(f, 'rules.set', {...anyMeal, id, filter: {tool_ids: ['tool-missing']}}, 'not_found');
  for (const fields of [{day: 'Monday'}, {meal: 'brunch'}, {filter: {tag_ids: ['a', 'a']}}, {filter: {category_ids: Array.from({length: 21}, (_, i) => 'cat-' + i)}},
    {filter: {unknown: 'x'}}, {filter: {require_all_tags: 'true'}}]) {
    assert.equal(f.refuse(P + 'rules.set', {...anyMeal, ...fields}), 'invalid_arguments');
  }
  assert.equal(f.refuse(P + 'rules.set', {day: 'any', meal: 'any'}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'rules.list', {day: 'monday'}), 'invalid_arguments');
  assert.equal(f.refuse(P + 'rules.remove', {}), 'invalid_arguments');
  assert.deepEqual(rules(f)[0].filter, emptyFilter);
});

test('G3 random uses a reproducible seed, excludes archives and applies day and meal wildcards in rule order', () => {
  const f = legacy();
  const first = f.call(P + 'slot.random', {id: WED, request_id: 'same'});
  assert.deepEqual([first.id, first.seed, first.rules_applied, first.recipe_id], [WED, 'same', [], 'rec-green-curry']);
  const meal = slot(f, WED);
  assert.deepEqual(meal.attendees, f.data.members.map(m => m.person_id));
  assert.deepEqual([meal.dishes[0].servings_source, meal.dishes[0].servings], ['default', 4]);
  assert.deepEqual(meal.flags, first.flags);
  assert.deepEqual([meal.history[0].action, meal.history[0].by, meal.history[0].request_id], ['set', f.data.owner_person_id, 'same']);
  const reversed = fixture({mutate: data => { data.recipes.reverse(); }});
  const again = reversed.call(P + 'slot.random', {id: THU, seed: first.seed, request_id: 'another-request'});
  assert.equal(again.recipe_id, first.recipe_id);
  f.call('platewright.recipes.update', {id: first.recipe_id, patch: {archived: true}});
  const wildcard = f.call(P + 'rules.set', anyMeal);
  f.call(P + 'rules.set', {...anyMeal, meal: 'breakfast'});
  const monday = f.call(P + 'rules.set', {...anyMeal, day: 'monday'});
  const dinner = f.call(P + 'rules.set', {...anyMeal, meal: 'dinner'});
  const both = f.call(P + 'rules.set', {...anyMeal, day: 'monday', meal: 'dinner'});
  f.call(P + 'rules.set', {...anyMeal, day: 'tuesday', meal: 'dinner'});
  const previous = slot(f, MON);
  const out = f.call(P + 'slot.random', {id: MON, seed: 'same'});
  assert.deepEqual(out.rules_applied, [wildcard.id, monday.id, dinner.id, both.id]);
  assert.equal(out.recipe_id, 'rec-shakshuka', 'next active recipe in the seeded order');
  const planned = slot(f, MON);
  assert.deepEqual(planned.dishes.slice(0, -1), previous.dishes);
  assert.equal(planned.dishes.at(-1).recipe_id, out.recipe_id);
  assert.equal(planned.history.at(-1).action, 'replaced');
  assert.deepEqual(out.flags, planned.flags);
  const snack = f.call(P + 'slot.random', {id: '2026-11-10:snack', seed: 'snack'});
  assert.deepEqual(snack.rules_applied, [wildcard.id]);
  assert.equal(snack.recipe_id, 'rec-red-lentil-soup');
  assert.equal(f.data.notifications.length, 0);
});

test('G3 random keeps the people, title and note when adding a dish, and replans a cleared meal for the whole household', () => {
  const f = legacy();
  set(f, WED, [], {title: 'Picnic', note: 'Meet by the gate', guests: [MAYA], attendees: ['person-ada']});
  const before = slot(f, WED);
  const random = f.call(P + 'slot.random', {id: WED, seed: 'same'});
  const meal = slot(f, WED);
  assert.deepEqual([meal.kind, meal.dishes[0].servings, meal.dishes[0].servings_source], ['dishes', 1.5, 'default']);
  for (const key of ['attendees', 'guests', 'title', 'note']) assert.deepEqual(meal[key], before[key], key);
  assert.ok(random.flags.some(x => x.id === MAYA.guest_id && x.verdict === 'unsafe'));
  assert.equal(meal.history.at(-1).title, 'Picnic');
  set(f, WED, []);
  f.call(P + 'slot.random', {id: WED, seed: 'same'});
  const fresh = slot(f, WED);
  assert.deepEqual([fresh.title, fresh.note, fresh.guests, fresh.attendees], [null, null, [], f.data.members.map(m => m.person_id)]);
  assert.deepEqual(fresh.history.map(r => r.action), ['set', 'replaced', 'cleared', 'set']);
  set(f, THU, [{leftovers_of: WED, portions: 1}]);
  set(f, WED, []);
  const appended = f.call(P + 'slot.random', {id: THU, seed: 'snack'});
  assert.ok(appended.flags.some(flag => flag.type === 'leftover_short'));
  assert.equal(slot(f, THU).dishes[0].leftovers_of, WED);
});

test('G3 random refuses impossible dates, past, cooked, skipped or full meals and an empty active recipe box', () => {
  const f = fixture();
  assert.equal(f.refuse(P + 'slot.random', {id: '2026-11-31:dinner'}), 'invalid_arguments');
  for (const seed of ['', 'a'.repeat(101)]) assert.equal(f.refuse(P + 'slot.random', {id: MON, seed}), 'invalid_arguments');
  refused(f, 'slot.random', {id: '2026-11-07:lunch'}, 'past_slot', /Sat 7 Nov/);
  const id = '2026-11-08:lunch';
  set(f, id, [curry]);
  f.call(P + 'slot.mark', {id, status: 'cooked'});
  refused(f, 'slot.random', {id}, 'invalid_state', /cooked/);
  f.call(P + 'slot.mark', {id: TUE, status: 'skipped'});
  refused(f, 'slot.random', {id: TUE}, 'invalid_state', /skipped/);
  set(f, MON, Array(9).fill(curry));
  f.call(P + 'slot.random', {id: MON, seed: 'a'.repeat(100)});
  assert.equal(slot(f, MON).dishes.length, 10);
  refused(f, 'slot.random', {id: MON}, 'invalid_state', /ten dishes/);
  const archived = fixture({mutate: d => { for (const r of d.recipes) r.archived = true; }});
  refused(archived, 'slot.random', {id: WED}, 'no_match', /dinner on Wed 11 Nov/);
});

test('G3 matching intersects all applicable rules and supports any or all within each organizer kind', () => {
  // G2 owns the extra seed keys. Supply its records at the hook boundary until the
  // shared seed schema contains them, keeping the public G3 input and output checks.
  const {compile} = require('./schema-validator.cjs');
  const data = legacy().data, now = require('../fixtures/clock.json').initial_time;
  const ctx = {app_id: 'platewright', role: 'agent', virtual_now: now, binding: require('../fixtures/binding.json')};
  let seq = 0;
  function call(op, fields) {
    const tool = require('../tools.json').find(t => t.name === P + op);
    const args = {...fields, expected_version: {epoch: 1, revision: seq}, request_id: 'organizers-' + ++seq};
    assert.ok(compile(tool.inputSchema, __dirname)(args));
    const {result} = plugin.handleTool(ctx, data, tool.name, args);
    assert.ok(compile(tool.outputSchema, __dirname)({...result, status: 'committed', app_id: ctx.app_id, version: {epoch: 1, revision: seq}}));
    return result;
  }
  const [first, second, third] = data.recipes;
  for (const [table, key, all] of [['categories', 'category_ids', 'require_all_categories'], ['tags', 'tag_ids', 'require_all_tags'],
    ['kitchen_tools', 'tool_ids', 'require_all_tools']]) {
    const ids = ['a', 'b'].map(s => table + '-' + s);
    data[table] = ids.map(id => ({id, name: id, slug: id, created_at: now, ...(key === 'tool_ids' ? {on_hand: true} : {})}));
    first[key] = [ids[0]];
    second[key] = ids;
    third[key] = [ids[1]];
    const {id} = call('rules.set', {...anyMeal, filter: {[key]: ids}});
    assert.equal(call('slot.random', {id: WED, seed: 'same'}).recipe_id, first.id, key + ' matches either by default');
    call('rules.set', {id, ...anyMeal, filter: {[key]: ids, [all]: true}});
    assert.equal(call('slot.random', {id: THU, seed: 'same'}).recipe_id, second.id, key + ' must match both');
    call('rules.remove', {id});
  }
  // One recipe has both requested organizers. A rule for another meal has no effect.
  const a = call('rules.set', {...anyMeal, day: 'wednesday', filter: {category_ids: ['categories-a']}});
  const b = call('rules.set', {...anyMeal, meal: 'dinner', filter: {tag_ids: ['tags-b']}});
  call('rules.set', {...anyMeal, meal: 'lunch', filter: {tool_ids: ['kitchen_tools-b']}});
  const pick = call('slot.random', {id: WED, seed: 'same'});
  assert.deepEqual([pick.recipe_id, pick.rules_applied], [second.id, [a.id, b.id]]);
  second.archived = true;
  const before = structuredClone(data);
  assert.throws(() => call('slot.random', {id: WED, seed: 'same'}), {code: 'no_match'});
  assert.deepEqual(data, before);
});

test('G3 rejects malformed, inconsistent or dangling rule, note and move seeds', () => {
  const good = withNotes(minimal);
  const bad = change => {
    const seed = structuredClone(good);
    change(seed);
    assert.throws(() => fixture({seed}), {code: 'invalid_seed'});
  };
  const malformed = change => {
    const seed = structuredClone(good);
    change(seed);
    assert.throws(() => fixture({seed}), /Seed schema/);
  };
  bad(d => { d.plan_rules.push({...d.plan_rules[0]}); });
  bad(d => { d.plan_rules[0].updated_at = '2026-08-01T17:03:55-04:00'; });
  bad(d => { d.plan_rules[0].updated_at = '2026-11-09T08:00:00-05:00'; });
  bad(d => { d.plan_rules[0].filter = {tag_ids: ['tag-unknown']}; });
  malformed(d => { d.plan_rules[0].id = 'rule-1234'; });
  malformed(d => { d.plan_rules[0].created_at = '2026-10-10T19:00:00'; });
  malformed(d => { d.plan_rules[0].filter = {category_ids: ['cat-a', 'cat-a']}; });
  bad(d => { d.plan.at(-1).title = null; });
  bad(d => { d.plan.at(-1).title = '  '; });
  bad(d => { d.plan.at(-1).history[0].title = '  '; });
  bad(d => { d.plan.at(-3).cooked.deducted = true; });
  bad(d => { d.plan.find(s => s.state === 'cleared').dishes.push({...curry, servings: null}); });
  bad(d => { d.plan.at(-1).history[0].moved = TUE; });
  bad(d => { Object.assign(d.plan.at(-1).history[0], {action: 'moved_in', moved: TUE}); });
  bad(d => { Object.assign(d.plan.at(-1).history[0], {action: 'moved_in', moved: '2026-11-01:lunch'}); });
  bad(d => { Object.assign(d.plan.at(-1).history[0], {action: 'moved_in', moved: d.plan.at(-1).id}); });
  malformed(d => { d.plan.at(-1).title = 'a'.repeat(201); });
});

test('G3 an exchange and its reversal round-trip through the seed with their own paired move histories', () => {
  const f = fixture();
  f.call(P + 'slot.move', {id: MON, to: TUE, swap: true, request_id: 'first-swap'});
  f.call(P + 'slot.move', {id: TUE, to: MON, swap: true, request_id: 'return-swap'});
  const seed = f.data;
  const restored = fixture({seed});
  const current = get(f, '2026-11-09', '2026-11-10');
  assert.equal(current.version.revision, 2);
  assert.deepEqual(get(restored, current.start, current.end), {...current, version: {epoch: 1, revision: 0}});
  const rows = seed.plan.find(s => s.id === TUE).history;
  rows.at(-1).request_id = 'first-swap';
  assert.throws(() => fixture({seed}), {code: 'invalid_seed'});
});

test('G3 planner writes refuse a full slot history, plan or rule collection before exceeding seed bounds', () => {
  const full = fixture({mutate: data => {
    const meal = data.plan.find(s => s.id === MON);
    meal.history = Array.from({length: 500}, () => ({...meal.history[0]}));
  }});
  refused(full, 'slot.random', {id: MON}, 'invalid_state', /history/);
  refused(full, 'slot.move', {id: MON, to: WED}, 'invalid_state', /history/);
  refused(full, 'slot.move', {id: TUE, to: MON, swap: true}, 'invalid_state', /history/);
  refused(full, 'slot.set', {id: MON, dishes: [], title: 'Out'}, 'invalid_state', /history/);
  refused(full, 'slot.mark', {id: MON, status: 'skipped'}, 'invalid_state', /history/);
  assert.equal(full.refuseEvent(ev('guest.changed', full.now, {action: 'set', id: MON, guest: MAYA})), 'invalid_event');
  const ruleLimit = fixture({mutate: data => {
    data.plan_rules = Array.from({length: 5000}, (_, i) => ({...data.plan_rules[0], id: 'pr-' + String(i + 1).padStart(4, '0')}));
  }});
  assert.equal(ruleLimit.refuse(P + 'rules.set', anyMeal), 'invalid_state');
  const slotLimit = fixture({mutate: data => {
    const last = data.plan.at(-1);
    for (let i = 1; data.plan.length < 2000; i++) {
      const date = require('../src/common.cjs').addDays('2027-01-01', i);
      data.plan.push({...last, id: date + ':' + last.meal, date});
    }
  }});
  assert.equal(slotLimit.refuse(P + 'slot.random', {id: WED}), 'invalid_state');
  assert.equal(slotLimit.refuse(P + 'slot.move', {id: MON, to: WED}), 'invalid_state');
});

test('G3 both policy files expose the rule read and restrict all four versioned writes to sandbox', () => {
  const tools = require('../tools.json');
  for (const policy of [require('../fixtures/policies.json'), require('../fixtures/policies-fence.json')]) {
    for (const op of ['rules.list', 'rules.set', 'rules.remove', 'slot.random', 'slot.move']) {
      const name = P + op, read = op === 'rules.list';
      const contract = tools.find(t => t.name === name);
      assert.equal(contract.read_only, read);
      assert.equal(policy.scenario.allow.includes(name), read);
      assert.ok(policy.sandbox.allow.includes(name));
      for (const key of ['expected_version', 'request_id']) assert.equal(contract.inputSchema.required.includes(key), !read);
      assert.equal(contract.outputSchema.required.includes('id'), !read);
    }
  }
});

test('G3 the rule read takes no write metadata and all four writes require a valid version and request ID', () => {
  const f = fixture(), seed = f.data;
  for (const extra of [{request_id: 'read'}, {expected_version: {epoch: 1, revision: 0}}]) {
    assert.equal(f.refuse(P + 'rules.list', extra), 'invalid_arguments');
  }
  for (const [op, fields] of [
    ['rules.set', anyMeal], ['rules.remove', {id: 'pr-0001'}],
    ['slot.move', {id: MON, to: WED}], ['slot.random', {id: WED}]
  ]) {
    for (const bad of [{request_id: null}, {request_id: ''}, {request_id: 'x'.repeat(101)},
      {expected_version: {epoch: 0, revision: 1}}, {expected_version: {epoch: 1, revision: -1}}]) {
      assert.equal(f.refuse(P + op, {...fields, ...bad}), 'invalid_arguments', op);
    }
  }
  assert.equal(f.revision, 0);
  assert.deepEqual(f.data, seed);
  const request_id = 'r'.repeat(100);
  assert.equal(f.call(P + 'slot.random', {id: WED, request_id}).seed, request_id);
});
