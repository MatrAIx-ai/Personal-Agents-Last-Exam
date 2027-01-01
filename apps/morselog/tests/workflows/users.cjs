'use strict';
// The synthetic users of seeds/users: the list that names them, the rules each diary keeps, and the proof that they are
// different people. Every seed is also loaded through real Core, in tests/mcp/users.test.cjs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {roster, buildOne, SEEDS} = require('../../tools/users/build.cjs');
const {checkUser, fingerprint, compare} = require('../../tools/users/check.cjs');
const {checkFoods} = require('../../tools/users/foods.cjs');
const {countUser} = require('../../tools/users/coverage.cjs');
const scope = require('./scope.cjs');

const {users} = require('../../seeds/index.json'), people = new Map(roster().map(x => [x.id, x.p]));
const read = u => fs.readFileSync(path.join(SEEDS, u.file), 'utf8');
// The people looked at: two from each city without a full diary, and one more, or all hundred (scope.cjs).
let checked = null;
const looked = () => scope.few(users, u => users.filter(x => x.city === u.city && !x.full_diary).slice(0, 2).includes(u) || u.id === 'san-diego-xochitl-rivas');
const all = () => (checked ||= looked().map(u => { const text = read(u), seed = JSON.parse(text); return {u, text, seed, ...(people.has(u.id) ? checkUser(seed, u, people.get(u.id)) : {problems: [], print: fingerprint(seed, u)})}; }));

test('users: the index lists a hundred people, ten in each of ten cities, one of them with a full diary', () => {
  const cities = new Map();
  for (const u of users) (cities.get(u.city) || cities.set(u.city, []).get(u.city)).push(u);
  assert.equal(users.length, 100);
  assert.equal(new Set(users.map(u => u.id)).size, 100);
  assert.deepEqual([...cities].map(([city, l]) => [city, l.length]), ['New York City', 'Los Angeles', 'Chicago', 'Houston', 'Phoenix', 'Philadelphia', 'San Antonio', 'San Diego', 'Dallas', 'San Jose'].map(c => [c, 10]));
  for (const [city, l] of cities) assert.ok(l.some(u => u.full_diary && u.first_day < '2025-02-01' && u.last_day === '2026-11-18'), city + ' has no full diary');
  const kept = users.map(u => u.file).filter(f => f !== 'default.json').sort(), found = fs.readdirSync(path.join(SEEDS, 'users')).flatMap(c => fs.readdirSync(path.join(SEEDS, 'users', c)).map(f => 'users/' + c + '/' + f)).sort();
  assert.deepEqual(found, kept);
});

test('users: every line of the index describes its file', () => {
  for (const {u, text, seed} of all()) {
    assert.equal(crypto.createHash('sha256').update(text).digest('hex'), u.sha256, u.id);
    assert.equal(Buffer.byteLength(text), u.bytes, u.id);
    assert.deepEqual([seed.profile.display_name, seed.profile.time_zone, seed.profile.birth_date], [u.name, u.time_zone, u.birth_date]);
    assert.equal(new Set(seed.entries.filter(e => !e.history || e.history.at(-1).change !== 'deleted').map(e => e.date)).size, u.days_logged, u.id);
    assert.equal(countUser(seed).records, u.records, u.id);
    assert.equal(u.binding.accounts[0].owner_person_id, seed.owner_person_id);
  }
});

test('users: no food name is written into a seed; the food table of the generator still fits the catalog', () => {
  checkFoods();
  for (const {u, seed} of all()) for (const e of seed.entries) assert.deepEqual(Object.keys(e.food), ['id', 'version'], u.id);
});

test('users: a person is built again to the same bytes', () => {
  for (const id of scope.few(['chicago-tyler-novak', 'philadelphia-shira-goldfarb', 'phoenix-amber-delgado', 'san-diego-zahra-warsame'], 2)) assert.equal(buildOne(id).text, read(users.find(u => u.id === id)), id);
});

test('users: each diary is believable: its own clock, diet, gaps, intake, readings and notes', () => {
  assert.deepEqual(all().flatMap(x => x.problems), []);
});

test('users: no two people are copies of each other', () => {
  const {problems, summary} = compare(all().map(x => x.print));
  assert.deepEqual(problems, []);
  const n = looked().length;
  assert.ok(n >= 20 && summary.pairs === n * (n - 1) / 2);
  if (scope.all) assert.equal(summary.pairs, 4950);
  assert.ok(summary.menus.median < .2, 'two people usually eat differently: ' + summary.menus.median);
});

test('users: the checks notice a copied person, a broken diet, a food twice in one meal and one logged after the clock', () => {
  const x = all().find(y => y.u.id === 'san-diego-xochitl-rivas'), person = people.get(x.u.id), twin = structuredClone(x.seed);
  assert.ok(compare([x.print, {...x.print, id: 'a-copy'}]).problems.length >= 4);
  const live = twin.entries.find(e => !e.history);
  const {foods} = require('../../src/data.cjs').get(), {FOODS, TAGS} = require('../../tools/users/foods.cjs');
  live.food = {id: FOODS[[...TAGS.beef][0]][0], version: 1}; live.unit = 'g'; live.amount = 100;
  assert.ok(foods.has(live.food.id));
  assert.match(checkUser(twin, x.u, person).problems.join('\n'), /never eats meat/);
  const twice = structuredClone(x.seed), dinner = twice.entries.find(e => e.meal === 'dinner' && !e.history);
  twice.entries.push({...dinner, id: 'ent-999999'});
  assert.match(checkUser(twice, x.u, person).problems.join('\n'), /the same food 2 times in one meal/);
  const late = structuredClone(x.seed);
  late.entries[0].logged_at = '2026-11-18T10:00:00-08:00';
  assert.match(checkUser(late, x.u, person).problems.join('\n'), /after the clock/);
});
