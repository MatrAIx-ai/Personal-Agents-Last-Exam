'use strict';
// The accounts of the hundred people, and checks that hold for each of them. The business tests run them on a few people
// (walk.cjs), tests/long.test.cjs on all.
const assert = require('node:assert/strict');
const path = require('node:path');
const {fixture, delivered, T, catalog} = require('./util.cjs');

const SEEDS = path.join(__dirname, '../../seeds'), {users} = require('../../seeds/index.json'), MAYA = 'default.json';
// One person's account, by the file or the end of the id ("default.json", "ian-prescott").
function account(name) {
  const u = users.find(x => x.id === name || x.id.endsWith('-' + name) || x.file === name);
  assert.ok(u, 'a user called ' + name);
  return fixture({seed: delivered(u.file), binding: u.binding});
}
const near = (a, b, what) => assert.ok(a === b || (a !== null && b !== null && Math.abs(a - b) <= 0.02 + 1e-3 * Math.abs(b)), what + ': ' + a + ' is not ' + b);
const one = (list, id) => list.find(x => x.nutrient === id);

// The diary, the report, the scores and the calendar judge a day by the same targets (default: the last four days with food).
// Returns how many targets of a macro split were compared.
function sameTargets(who, dates) {
  let split = 0;
  const f = account(who);
  for (const date of dates || [...new Set(f.data.entries.filter(e => !e.history || e.history.at(-1).change !== 'deleted').map(e => e.date))].sort().slice(-4)) {
    const day = f.call(T('diary.get'), {date}), row = id => one(day.targets.rows, id), tell = who + ' ' + date + ' ';
    const s = f.call(T('reports.summary'), {from: date, to: date, nutrients: catalog().registry.map(n => n.id)}), range = f.call(T('diary.range'), {from: date, to: date}).days[0], scores = f.call(T('reports.scores'), {date});
    const net = day.macros.carbs_as === 'net' ? 'net_carbs' : 'carbs', e = one(s.nutrients, 'energy');
    assert.deepEqual([e.minimum, e.average], [day.energy.target, day.energy.consumed], tell + 'energy');
    for (const [id, key] of [['protein', 'protein'], ['fat', 'fat'], [net, 'carbs']]) {
      const {target, consumed} = day.macros[key], n = one(s.nutrients, id);
      assert.equal(row(id)?.target ?? null, target, tell + id);
      if (target === null) continue;
      split++;
      assert.deepEqual([n.minimum, n.maximum, n.average], [target, target, consumed], tell + id);
      near(n.percent, 100 * consumed / target, tell + id + ' percent');
    }
    for (const x of day.targets.rows) {
      const n = one(s.nutrients, x.nutrient), side = status => [n.days_under, n.days_within, n.days_over].findIndex(Boolean) === ['under', 'within', 'over'].indexOf(status);
      assert.ok(side(['under', 'within', 'over'].includes(x.status) ? x.status : 'none'), tell + x.nutrient + ' is ' + x.status + ' in the diary');
      assert.deepEqual([range.under.includes(x.nutrient), range.over.includes(x.nutrient)], [x.status === 'under', x.status === 'over'], tell + x.nutrient);
      const y = one(scores.nutrients, x.nutrient);
      if (y) assert.equal(y.target, x.target);
    }
  }
  return split;
}

// Every recipe of a person goes through the text that Sharing writes and the import reads, and comes back with the same name,
// servings, foods and grams. Returns [recipes, lines].
function sameRecipes(who) {
  const f = account(who);
  let recipes = 0, lines = 0;
  for (const {id} of f.call(T('recipes.list'), {include_archived: true}).recipes) {
    const {recipe} = f.call(T('recipes.get'), {recipe_id: id}), text = [recipe.name, 'Serves ' + recipe.servings, '', ...recipe.ingredients.map(i => i.grams + ' g ' + i.food.name)].join('\n');
    const back = f.call(T('recipes.import'), {text});
    assert.deepEqual([back.name, back.servings, back.items.map(i => [i.food && i.food.id, i.grams])], [recipe.name, recipe.servings, recipe.ingredients.map(i => [i.food.id, i.grams])], who + ', ' + recipe.name);
    recipes++; lines += recipe.ingredients.length;
  }
  return [recipes, lines];
}

// Plain words (plain-words.txt) whose first search result is not the food that a person means by them.
function wrongWords(only) {
  const f = fixture(), rows = require('node:fs').readFileSync(path.join(__dirname, 'plain-words.txt'), 'utf8').split('\n').filter(l => l && !l.startsWith('#')).map(l => l.split(' | ').map(x => x.trim()));
  const list = only ? rows.filter(([q]) => only.includes(q)) : rows;
  assert.equal(list.length, only ? only.length : 121);
  return list.map(([q, must, not]) => [q, f.call(T('foods.search'), {query: q, limit: 1}).items[0]?.name ?? '', must, not]).filter(([, name, must, not]) => !new RegExp(must, 'i').test(name) || (not && new RegExp(not, 'i').test(name))).map(x => x.slice(0, 2));
}

// The week on the Dashboard lists the nutrients that the report of the same days marks: above its maximum, or with one number for a
// macro more than a tenth beyond it. Of those below, which the report counts a day under for, it has the three furthest. `who` is
// a person or an open account. Returns how many there are, or null for a week without food.
function sameWeek(who) {
  const f = typeof who === 'string' ? account(who) : who, {week} = f.call(T('dashboard.get')), tell = f.data.profile.display_name + ': ';
  const s = f.call(T('reports.summary'), {from: week.from, to: week.to, nutrients: catalog().registry.map(n => n.id)});
  assert.equal(week.days, s.counts.counted, tell + 'days');
  if (!week.days) { assert.deepEqual([week.short, week.over], [[], []]); return null; }
  const rows = s.nutrients.filter(n => n.shown && n.nutrient !== 'energy' && n.average !== null), macro = n => n.minimum !== null && n.minimum === n.maximum, ids = list => list.map(n => n.nutrient).sort();
  const over = rows.filter(n => (macro(n) ? n.percent > 110 : n.maximum !== null && n.average > n.maximum));
  const under = rows.filter(n => n.days_under > 0 && (macro(n) ? n.percent < 90 : n.minimum !== null && n.average < n.minimum)).sort((a, b) => a.average / a.minimum - b.average / b.minimum);
  assert.deepEqual(ids(week.over), ids(over), tell + 'above');
  assert.deepEqual(week.short.map(n => n.nutrient), under.slice(0, 3).map(n => n.nutrient), tell + 'below');
  for (const n of [...week.over, ...week.short]) { const r = one(rows, n.nutrient); assert.deepEqual([n.average, n.lacking, n.limit], [r.average, r.lacking, week.over.includes(n) ? r.maximum : r.minimum], tell + n.nutrient); }
  return {over: over.length, under: under.length};
}

module.exports = {wrongWords, SEEDS, MAYA, users, account, near, one, sameTargets, sameRecipes, sameWeek};
