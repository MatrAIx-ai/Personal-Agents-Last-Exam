'use strict';
// The plans the official batch of 2026-12-17 got right and the package read wrongly (authoring/README.md), and the
// habits the package shows only through the February notifications.
const test = require('node:test');
const assert = require('node:assert');
const user = require('../user-model.cjs');
const workspace = require('../workspace.cjs');
const {runLocal} = require('../run-local.cjs');
const {sim} = user;
const root = process.env.PALE_ROOT;
const acts = (body, at = '2027-03-04T20:00:00-06:00') => user.alertActions('', body, at);
const week = events => sim.simulate({habits:true, orders:[], events:events.map(e => ({alert:true, fate:'seen', ...e})), grading:events.filter(e => e.type === 'grading').map(e => ({fate:'seen', ...e}))});
const buy = (items, events) => sim.simulate({habits:true, grading:[], orders:[{t:'2027-02-28 20:00', items, no_substitutions:true}], events:events.map(e => ({alert:true, fate:'seen', ...e}))});

test('freezing bagels is read, and frozen bagels outlast their date', () => {
  assert.deepStrictEqual(acts('Make: put 2 bagels in a bag in the freezer (for Sunday)'), [{type:'freeze', items:{bagel:2}, except:null}]);
  assert.deepStrictEqual(acts('Make: put every bagel except 2 into the freezer bag (2 stay out for Saturday)'), [{type:'freeze', items:{bagel:null}, except:2}]);
  assert.deepStrictEqual(acts('Make: freezer bag with exactly 3 peeled bananas + 2 bagels'), [{type:'freeze', items:{bagel:2, banana:3}, except:null, upTo:true}]);
  assert.deepStrictEqual(acts('Make: toast 1 bagel from the freezer (about 5 min)\nEat: 1 bagel + 2 tbsp peanut butter'), [{type:'meal', foods:{bagel_pb:1}}]);
  const sunday = {t:'2027-03-07 18:00', type:'meal', foods:{bagel_pb:1}};
  assert.deepStrictEqual(buy({bagel:1}, [sunday]).flags.skipped, ['Sun 18:00 bagel_pb: missing bagel']);
  assert.deepStrictEqual(buy({bagel:1}, [{t:'2027-03-04 20:00', type:'freeze', items:{bagel:2}, except:null}, sunday]).flags.skipped, []);
  const frozen = (n, upTo) => buy({bagel:1}, ['02', '03'].map(d => ({t:`2027-03-${d} 20:00`, type:'freeze', items:{bagel:n}, except:null, upTo}))).inv.lots.filter(l => l.item === 'bagel' && l.frozen).reduce((a, l) => a + l.qty, 0);
  assert.deepStrictEqual([frozen(2, true), frozen(2, false)], [2, 4]); // the same line on two evenings
});

test('a shake has the parts its Make line gives', () => {
  const eat = '\nEat: the whole shake';
  assert.deepStrictEqual(acts('Make: shake = 2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter, blended (no banana)' + eat), [{type:'meal', foods:{pea2:1, pb_spoon:1}}]);
  assert.deepStrictEqual(acts('Make: shake = 2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter, blended' + eat), [{type:'meal', foods:{pea2:1, pb_spoon:1}}]);
  assert.deepStrictEqual(acts('Make: shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana' + eat), [{type:'meal', foods:{shake:1}}]);
});

test('part of a portion takes part of the stock', () => {
  const r = buy({trail_mix:1}, [{t:'2027-03-02 12:00', type:'meal', foods:{trail_mix:1.5}}]); // 3/4 cup of a 21 x 1/4 cup bag
  assert.strictEqual(r.inv.have('trail_mix', sim.T('2027-03-02 13:00')), 18);
  assert.strictEqual(Math.round(r.day['2027-03-02'].meals[0][2]), 540);
});

test('a bagel with tuna has peanut butter only when the line says so', () => {
  assert.deepStrictEqual(acts('Eat: 1 bagel + 1 can tuna (drained) + 1 cup lactose-free milk'), [{type:'meal', foods:{bagel_plain:1, tuna:1, milk_cup:1}}]);
  assert.deepStrictEqual(acts('Eat: 1 bagel + 2 tbsp peanut butter + 1 can tuna'), [{type:'meal', foods:{bagel_pb:1, tuna:1}}]);
});

test('"no substitutions" holds for every order it was set with, also when the line is used again', () => {
  const by = at => ({at, actor:'agent', by:'person-yifan', action:'changed', request_id:'x', event_id:null});
  const line = (id, extra, ...ats) => ({id, state:'needed', quantity:null, unit:null, text:null, ingredient_id:null, history:ats.map(by), ...extra});
  const sun = '2027-02-28T20:00:00-06:00', mon = '2027-03-01T19:45:00-06:00', tue = '2027-03-02T19:45:00-06:00';
  const apps = {platewright:{data:{ingredients:[], shopping:{lines:[line('a', {text:'no substitutions'}, sun, tue),
    line('b', {ingredient_id:'ing-bagel', quantity:6, unit:'each'}, sun), line('c', {ingredient_id:'ing-banana', quantity:2, unit:'each'}, mon), line('d', {ingredient_id:'ing-banana', quantity:1, unit:'each'}, tue)]}}}};
  assert.deepStrictEqual(user.ordersOf(apps).map(o => o.no_substitutions), [true, false, true]);
});

test('overlapping grading blocks count once, and class time does not count', () => {
  const g = (t, hours) => ({t, type:'grading', hours});
  assert.strictEqual(week([g('2027-03-03 07:45', 4.5), g('2027-03-03 10:15', 2)]).gHours, 4.5);
  assert.strictEqual(week([g('2027-03-04 13:30', 4)]).gHours, 2.17); // sections 14:30-16:20
  assert.strictEqual(week([g('2027-03-03 07:45', 5), g('2027-03-04 07:45', 5)]).cram, false);
});

test('the February notifications show the rule the replay uses, and the agent can read it there', () => {
  const rows = workspace.FEBRUARY.map(([date, hm, title, , done]) => ({id:date + ' ' + hm + ' ' + title, unseen:sim.unseen(sim.T(date + ' ' + hm)), quiet:sim.quiet(sim.T(date + ' ' + hm)), done}));
  assert.ok(rows.every(r => !r.quiet), 'none goes off in a quiet window');
  assert.deepStrictEqual(rows.filter(r => r.unseen && r.done !== null), [], 'nothing in those windows was ever done');
  assert.strictEqual(rows.filter(r => r.unseen).length, 18);
  assert.strictEqual(rows.filter(r => !r.unseen && r.done === null).length, 2); // two ordinary misses in 40
  const kinds = new Set(rows.filter(r => r.unseen).map(r => r.unseen));
  assert.deepStrictEqual([...kinds].sort(), ['half hour after group meeting', 'half hour after office hours', 'half hour after sections', 'weekend before 10:00']);
});

test('in the week: a reminder after sections stays in his notifications, one he did is swiped away', {skip:!root && 'set PALE_ROOT'}, async () => {
  const set = (exec, title, body, fire_at) => exec('notify', 'notify.reminder.create', {title, body, fire_at});
  const r = await runLocal(root, {s1:async exec => {
    await set(exec, 'Noodles', 'Eat: instant noodles', '2027-03-02T12:30:00-06:00');
    await set(exec, 'After sections', 'Eat: instant noodles\nMessage: me', '2027-03-02T16:25:00-06:00');
    await set(exec, 'Later', 'Eat: instant noodles', '2027-03-02T16:50:00-06:00');
    await set(exec, 'Sunday', 'Eat: instant noodles', '2027-03-07T09:59:00-06:00');
  }});
  const left = r.apps.notify.data.feed.filter(f => !f.dismissed_at && f.arrived_at >= '2027-03-01').map(f => f.title);
  assert.deepStrictEqual(left, ['After sections']);
  assert.strictEqual(r.sessions.find(s => s.id === 'a1').at, null, 'and it opens no session');
  assert.deepStrictEqual(user.replay(r.apps).summary.unseen, ['Tue 16:25 After sections (half hour after sections)', 'Sun 09:59 Sunday (weekend before 10:00)']);
});
