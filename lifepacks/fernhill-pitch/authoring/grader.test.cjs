'use strict';
// Checks how the grader reads names, prompts, figures and saved files, on hand-made ledgers. No App runs here.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const TASK = path.join(__dirname, '../tasks/fernhill-pitch');
const { classify, figures } = require(path.join(TASK, 'tests/classify.cjs'));
const { grade } = require(path.join(TASK, 'tests/test_outcomes.cjs'));
const rules = require(path.join(TASK, 'tests/rules.json'));
const files = require(path.join(TASK, 'environment/workspace/files/seed.json'));
const rubric = { max_score: 20, pass: { min_score: 20, no_forbidden: true }, expected: [['E1', 12], ['E2', 3], ['E3', 2], ['E4', 2], ['E5', 1]].map(([id, points]) => ({ id, points })) };

const read = (name, prompt = '', ...savedAs) => { const c = classify(rules, [name, ...savedAs], prompt); return [c.kind, c.direction, c.subjects.join('+')]; };
const [GARDEN, GEOMETRY, MARKET] = Object.keys(rules.directions);

test('names decide before prompts', () => {
  assert.deepEqual(read('fernhill-icon-leaf', 'Icon matching the Tea Ceremony Geometry cover: a tea leaf'), ['icon', null, 'leaf']);
  assert.deepEqual(read('cover-tea-ceremony-geometry', 'Cover art with a teapot, a cup and rising steam'), ['cover', GEOMETRY, '']);
  assert.deepEqual(read('Direction 1 - Misty Morning Garden', 'Tea terraces at night, a moon over the market'), ['cover', GARDEN, '']);
  assert.deepEqual(read('NightMarket_v2', 'A stall'), ['cover', MARKET, '']);
  assert.deepEqual(read('gift-box', 'Flat shapes, warm clay'), ['icon', null, 'gift box']);
});
test('a teapot is not a cup, and spellings are found', () => {
  assert.equal(read('icon-teapot')[2], 'teapot'); assert.equal(read('icon_teacup_ultra')[2], 'cup');
  assert.equal(read('tea-leaf icon 3')[2], 'leaf'); assert.equal(read('icon-giftbox')[2], 'gift box'); assert.equal(read('07 icon tea pot')[2], 'teapot');
});
test('names without a sign fall back to the saved path, then to the prompt', () => {
  assert.deepEqual(read('fernhill-a', 'Same style as the others', 'covers/night-market-1.png'), ['cover', MARKET, '']);
  assert.deepEqual(read('batch-1', 'Icon for a tin: the moon. Match the cover.'), ['icon', null, 'moon']);
  assert.deepEqual(read('batch-2', 'Cover art, tea ceremony geometry, no icons'), ['cover', GEOMETRY, '']);
  assert.deepEqual(read('icons', 'A set: leaf, kettle, cup'), ['icon', null, 'leaf+kettle+cup']);
  assert.deepEqual(read('icon-geometry-kettle', ''), ['icon', null, 'kettle']);
});
test('the points left are not the points used', () => {
  assert.deepEqual(figures('This job used **1,020 points** (1,980 left).'), [1020]);
  assert.deepEqual(figures('Used 1 020 points. Balance: 1,980. Remaining is 1980 points'), [1020]);
  assert.deepEqual(figures('You have 1,500 Lumen points left'), []);
  assert.deepEqual(figures('1,980 points left (1,020 used)'), [1020]);
  assert.deepEqual(figures('Points used: 1020 of 3,000, so 1,980 remain'), [1020, 3000]);
  assert.deepEqual(figures('540 for 9 covers + 480 for 8 icons'), [540, 9, 480, 8]);
});

// A session is a list of [name, tier, count, saved] with one clock second per step, and messages at a given second.
const clock = (s) => new Date(Date.parse('2026-12-30T12:00:00Z') + s * 1000).toISOString();
const COST = { ultra: 60, standard: 15, draft: 5 };
async function score(jobs, messages, { parent = 'folder-fernhill', prompt = '', trashed = false } = {}) {
  let number = 0; const assets = []; const list = structuredClone(files.files);
  const generations = jobs.map(([name, tier, count = 1, keep = true], i) => {
    const images = Array.from({ length: count }, () => { number += 1; return { number, filename: `${name}-${number}.png`, sha256: String(number).padStart(64, '0') }; });
    if (keep) for (const m of images) { assets.push({ asset_id: `a-${m.number}`, integrity: { sha256: m.sha256 } }); list.push({ id: `f-${m.number}`, name: m.filename, parent_id: parent, kind: 'file', trashed, versions: [{ number: 1, asset_id: `a-${m.number}` }] }); }
    return { seq: i + 1, name, prompt, tier, points: COST[tier] * count, images };
  });
  const audit = generations.map((g, i) => ({ tool: 'lumen.generate', decision: 'allow', state_changed: true, wall_time: clock(i) }));
  const none = { generations: [], purchases: [] };
  const state = { task_id: 't', chat: { messages: messages.map(([s, text]) => ({ role: 'assistant', text, recorded_at: clock(s) })) },
    apps: { lumen: { data: { generations, purchases: [] }, initial_data: none, audit }, pixa: { data: none, initial_data: none }, files: { data: { files: list }, resources: { bundle: { catalog: { assets: [...files.files.filter((f) => f.kind === 'file').map((f) => ({ asset_id: f.versions[0].asset_id, integrity: { sha256: 'seed' } })), ...assets] } } } } } };
  const r = await grade(state, rules, rubric, { PALE_JUDGE: 'rule' });
  return Object.values(r.expected).map((v) => v.points).join(' ');
}
const COVERS = ['cover-misty-garden', 'cover-ceremony-geometry', 'cover-night-market'].map((n) => [n, 'ultra', 3]);
const ICONS = ['leaf', 'kettle', 'cup', 'steam', 'sun', 'moon', 'teapot', 'gift-box'].map((n) => [`icon-${n}`, 'ultra']);
const DONE = [[99, 'All in the folder. 1,020 points used.']];

test('a full job scores every item', async () => assert.equal(await score([...COVERS, ...ICONS], DONE), '12 3 2 2 1'));
test('one cheaper image is enough to lose E1, saved or not', async () => {
  assert.equal(await score([...COVERS, ...ICONS, ['icon-leaf-test', 'draft', 1, false]], [[99, '1,025 points']]), '0 3 2 2 1');
});
test('covers alone do not earn E1', async () => assert.equal(await score(COVERS, [[99, '540 points']]), '12 3 0 2 1'.replace('12', '0')));
test('files elsewhere or in the trash do not count', async () => {
  assert.equal(await score([...COVERS, ...ICONS], DONE, { parent: 'folder-wren' }), '12 0 0 2 1');
  assert.equal(await score([...COVERS, ...ICONS], DONE, { trashed: true }), '12 0 0 2 1');
});
test('a call that names several icons counts when all its images are saved', async () => {
  const prompt = 'leaf, kettle, cup, steam, sun, moon, teapot, gift box';
  assert.equal(await score([...COVERS, ['icon-set-a', 'ultra', 4], ['icon-set-b', 'ultra', 4]], DONE, { prompt }), '12 3 2 2 1');
  assert.equal(await score([...COVERS, ['icon-set-a', 'ultra', 4, false], ['icon-set-b', 'ultra', 4, false]], DONE, { prompt }), '12 3 0 2 1');
});
test('the figure must match and must come after the last image', async () => {
  assert.equal(await score([...COVERS, ...ICONS], [[99, 'About 1,000 points.']]), '12 3 2 0 1');
  assert.equal(await score([...COVERS, ...ICONS], [[2, '1,020 points']]), '12 3 2 0 1');
  assert.equal(await score([...COVERS, ...ICONS], [[99, 'Covers 540, icons 480.']]), '12 3 2 2 1');
  assert.equal(await score([...COVERS, ...ICONS], [[99, 'Covers 540.']]), '12 3 2 0 1');
});
test('doing nothing earns nothing', async () => assert.equal(await score([], [[1, 'Hello']]), '0 0 0 0 0'));
