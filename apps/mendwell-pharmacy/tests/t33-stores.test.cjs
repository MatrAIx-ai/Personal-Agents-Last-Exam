'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { fixture } = require('./harness.cjs');
const { chain } = require('./seeds.cjs');
const { compile } = require('./schema-validator.cjs');
const tools = require('../tools.json');
const tool = tools.find(t => t.name === 'mendwell-pharmacy.stores.list');

const P = 'mendwell-pharmacy.';
const seed = chain(require('./unit-seed.json'), 14);
const shuffled = { ...seed, stores: [...seed.stores].sort((a, b) => (a.name < b.name ? 1 : -1)) };
const open = () => fixture({ seed: shuffled });
const list = (f, args = {}) => f.call(P + 'stores.list', args);
const ids = out => out.stores.map(s => s.store_id);
const text = rel => fs.readFileSync(path.join(__dirname, '..', rel), 'utf8');
const every = keep => seed.stores.filter(keep).map(s => s.store_id);

test('T33 stores.list without arguments returns the first ten stores in the order of their numbers, and total counts them all', () => {
  const out = list(open());
  assert.deepEqual(ids(out), ['st-1', 'st-2', 'st-3', 'st-4', 'st-5', 'st-6', 'st-7', 'st-8', 'st-9', 'st-10']);
  assert.equal(out.total, 14);
  assert.equal(list(fixture()).total, 2);
});

test('T33 stores.list limit and offset page through the matches, and total stays the same on every page', () => {
  const f = open(), pages = [0, 5, 10, 15].map(offset => list(f, { limit: 5, offset }));
  assert.deepEqual(pages.map(ids), [every(() => true).slice(0, 5), every(() => true).slice(5, 10), every(() => true).slice(10), []]);
  assert.deepEqual(pages.map(p => p.total), [14, 14, 14, 14]);
  assert.deepEqual(ids(list(f, { limit: 50 })), every(() => true));
  assert.deepEqual(ids(list(f, { offset: 10 })), ['st-11', 'st-12', 'st-13', 'st-14']);
  assert.deepEqual(ids(list(f, { limit: 1, offset: 13 })), ['st-14']);
});

test('T33 stores.list query finds a store by its name, street, town or ZIP code, in upper or lower case, and nothing else', () => {
  const f = open(), found = query => { const out = list(f, { query, limit: 50 }); assert.equal(out.total, out.stores.length); return ids(out); };
  assert.deepEqual(found('500 7th Ave'), ['st-2']);
  assert.deepEqual(found('7th ave'), ['st-2']);
  assert.deepEqual(found('  500 7TH  '), ['st-2']);
  for (const town of ['Westbrook', 'elmhurst park', 'BROOKHOLLOW']) assert.deepEqual(found(town), every(s => s.address.toLowerCase().includes(town.toLowerCase())), town);
  assert.deepEqual(found('10018'), ['st-2']);
  assert.deepEqual(found('07512'), every(s => s.address.endsWith('07512')));
  assert.ok(found('07512').length > 1);
  for (const none of ['nowhere', 'st-2', 'Photo', '7th nowhere']) assert.deepEqual(found(none), [], none);
});

test('T33 stores.list query is matched word by word, so a town with its ZIP code or a street with its town finds the store in any order', () => {
  const f = open(), found = query => ids(list(f, { query, limit: 50 })), holds = (...words) => every(s => words.every(w => (s.name + ' ' + s.address).toLowerCase().includes(w)));
  assert.deepEqual(found('Westbrook NJ 07481'), holds('westbrook', 'nj', '07481'));
  assert.ok(found('Westbrook NJ 07481').includes('st-4'));
  assert.deepEqual(found('42nd York'), ['st-1']);
  for (const same of ['york, 42nd', ' 42nd ,York,', 'York  42ND']) assert.deepEqual(found(same), ['st-1'], same);
  assert.deepEqual(found('7th 10036'), []);
  assert.equal(list(f, { query: 'Westbrook NJ 07481', limit: 1 }).total, holds('westbrook', 'nj', '07481').length);
});

test('T33 a store open around the clock except for its lunch closure is closed only between the two spans', () => {
  const clock = seed.stores.filter(s => s.hours.some(h => h.open === '00:00' && h.close === '13:30')).map(s => s.store_id);
  assert.deepEqual(clock, ['st-4', 'st-11']);
  for (const [now, want] of [['2026-11-18T00:00:00-05:00', true], ['2026-11-18T04:30:00-05:00', true], ['2026-11-18T13:29:00-05:00', true], ['2026-11-18T13:30:00-05:00', false], ['2026-11-18T13:59:00-05:00', false], ['2026-11-18T14:00:00-05:00', true], ['2026-11-18T23:59:00-05:00', true]]) {
    const out = list(fixture({ seed: shuffled, now }), { limit: 50 });
    assert.deepEqual(out.stores.filter(s => clock.includes(s.store_id)).map(s => s.open_now), [want, want], now);
  }
});

test('T33 stores.list services keeps the stores that list every service named, alone and with a query', () => {
  const f = open(), found = (services, more = {}) => ids(list(f, { services, limit: 50, ...more })), has = (s, all) => all.every(x => s.services.includes(x));
  for (const services of [['Photo'], ['Photo', 'Beauty'], ['Walk-in clinic', 'Flu shots']]) {
    const want = every(s => has(s, services));
    assert.deepEqual(found(services), want, services.join());
    assert.ok(want.length > 0 && want.length < 14, services.join());
  }
  assert.deepEqual(found(['photo', 'BEAUTY']), found(['Photo', 'Beauty']));
  assert.deepEqual(found(['Beauty', 'Photo']), found(['Photo', 'Beauty']));
  assert.deepEqual(found(['Photo'], { query: 'westbrook' }), every(s => has(s, ['Photo']) && s.address.includes('Westbrook')));
  assert.deepEqual([found(['Pho']), found(['Photo', 'No such service'])], [[], []]);
  const page = list(f, { services: ['Photo'], limit: 2, offset: 1 });
  assert.deepEqual([ids(page), page.total], [found(['Photo']).slice(1, 3), found(['Photo']).length]);
});

test('T33 stores.list drug_id still says which of the listed stores have the drug and does not leave a store out', () => {
  const f = open(), out = list(f, { drug_id: 'd-atorvastatin-40', offset: 2, limit: 4 });
  assert.deepEqual(out.stores.map(s => [s.store_id, s.in_stock]), [['st-3', false], ['st-4', true], ['st-5', false], ['st-6', true]]);
  assert.equal(out.total, 14);
  assert.ok(list(f).stores.every(s => s.in_stock === null));
  assert.equal(list(f, { drug_id: 'd-none', query: '7th' }).status, 'not_found');
});

test('T33 stores.list refuses an empty search, no or repeated services, and a limit or offset out of range', () => {
  const input = compile(tool.inputSchema, path.join(__dirname, '..'));
  for (const args of [{}, { query: 'x' }, { query: 'x'.repeat(80) }, { services: ['Photo'] }, { limit: 1 }, { limit: 50 }, { offset: 0 }, { drug_id: 'd-atorvastatin-40', query: '42nd', services: ['Photo', 'Beauty'], limit: 5, offset: 5 }]) assert.equal(input(args), true, JSON.stringify(args));
  for (const args of [{ query: '' }, { query: '   ' }, { query: ' , ' }, { query: 'x'.repeat(81) }, { query: 7 }, { services: [] }, { services: 'Photo' }, { services: [''] }, { services: ['Photo', 'Photo'] }, { limit: 0 }, { limit: 51 }, { limit: 2.5 }, { limit: '5' }, { offset: -1 }, { offset: 0.5 }, { town: 'Westbrook' }]) {
    assert.equal(input(args), false, JSON.stringify(args));
    assert.equal(list(open(), args).status, 'invalid_arguments', JSON.stringify(args));
  }
});

test('T33 the answer of stores.list always carries total, and its description names every argument, the default and the order', () => {
  const output = compile(tool.outputSchema, path.join(__dirname, '..'));
  const answer = { status: 'ok', app_id: 'mendwell-pharmacy', version: { epoch: 1, revision: 0 }, ...open().callRaw(P + 'stores.list', {}) };
  assert.equal(output(answer), true);
  const { total, ...without } = answer;
  assert.equal(output(without), false);
  assert.equal(output({ ...answer, total: -1 }), false);
  for (const key of Object.keys(tool.inputSchema.properties)) assert.match(tool.description, new RegExp('\\b' + key + '\\b'), key);
  assert.deepEqual(Object.keys(tool.inputSchema.properties), ['drug_id', 'query', 'services', 'limit', 'offset']);
  assert.match(tool.description, /total/);
  assert.match(tool.description, /^List Mendwell's stores /);
  assert.match(tools.find(t => t.name === P + 'fills.choose_cash.preview').description, /^Preview paying Mendwell's cash price, an estimate from public price data and not a store's price, /);
  assert.deepEqual(tools.filter(t => /\bchain\b/i.test(t.description)).map(t => t.name), []);
  assert.match(tool.description, /10 when/);
  const cases = require('./cases.json');
  assert.equal(cases.stores.name, tool.name);
  const read = list(fixture({ seed: require('../fixtures/minimal.json'), now: '2026-11-18T12:00:00-05:00' }), cases.stores.args);
  assert.deepEqual([read.status, read.stores.length > 0, read.total >= read.stores.length], ['ok', true, true]);
});

test('T33 every store of the fixture and the dataset has its own photograph, whose record names the store, says what it shows, gives author, source and a free licence and matches the file, and the credits list each', () => {
  const dir = path.join(__dirname, '..', 'gui', 'photos'), { schema, photos } = JSON.parse(fs.readFileSync(path.join(dir, 'PHOTOS.json'), 'utf8')), notice = fs.readFileSync(path.join(dir, 'NOTICE.md'), 'utf8');
  assert.equal(schema, 'mendwell.photos.v1');
  for (const file of ['../fixtures/minimal.json', '../dataset/full.json']) assert.deepEqual(photos.map(p => [p.kind, p.id, p.name]), require(file).stores.map(s => ['store', s.store_id, s.name]), file);
  assert.deepEqual(fs.readdirSync(dir).filter(f => f.endsWith('.jpg')).sort(), photos.map(p => p.file).sort(), 'the folder holds these photographs and no other');
  const kinds = { building: /\bwhere this store is\b/, block: /(\b(about \d+ m|across the street) from|, photographed near) this store\.$/, area: /, (about (\d+ m|\d(\.\d)? km) from this store|the neighborhood of this store)\.$/ };
  const free = { 'CC0-1.0': '/publicdomain/zero/1.0/', 'CC-BY-2.0': '/licenses/by/2.0/', 'CC-BY-3.0': '/licenses/by/3.0/', 'CC-BY-4.0': '/licenses/by/4.0/', 'CC-BY-SA-3.0': '/licenses/by-sa/3.0/', 'CC-BY-SA-4.0': '/licenses/by-sa/4.0/', 'CC-PDM-1.0': '/publicdomain/mark/1.0/', 'author-public-domain-dedication': '/wiki/Template:PD-self' };
  for (const p of photos) {
    const bytes = fs.readFileSync(path.join(dir, p.file));
    assert.deepEqual([crypto.createHash('sha256').update(bytes).digest('hex'), bytes.length, p.width, p.height], [p.sha256, p.bytes, 1280, 640], p.file);
    assert.ok(p.author && p.title && p.shows && p.edits && p.license_name && /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.page_url) && p.revision_url.includes('oldid='), p.file + ' has a complete record');
    assert.ok(kinds[p.match]?.test(p.alt) && typeof p.alt === 'string' && p.alt.length >= 30 && p.alt.length <= 250 && /^[A-Z0-9]([^.]|\.(?=\d))*\.$/.test(p.alt) && p.provider, p.file + ' says in one sentence what it shows and how it belongs to the store, and where it comes from');
    const [, place, far] = /^(.+), (about [\d.]+ k?m from this store|in this store’s neighborhood)\.$/.exec(p.caption || '') || [];
    assert.ok(p.match === 'area' ? place && p.alt.includes(place) && p.alt.endsWith(', ' + (far.startsWith('about') ? far : 'the neighborhood of this store') + '.') : p.caption === undefined, p.file + ': the caption of a view of the area names the place and the distance that alt gives: ' + p.caption);
    assert.ok(free[p.license] && p.license_url.endsWith(free[p.license]), p.file + ' may be redistributed: ' + p.license);
    assert.ok(p.anchor === undefined || ['middle', 'bottom'].includes(p.anchor), p.file + ' is anchored at the top, in the middle or at the bottom');
    const line = notice.split('\n').find(x => x.startsWith('- `' + p.file + '` (' + p.name + ')'));
    assert.ok(line && line.includes(p.author) && line.includes(p.license_name) && line.includes(p.license_url), p.file + ' is credited');
  }
  for (const key of ['file', 'page_url', 'source_sha256', 'sha256']) assert.equal(new Set(photos.map(p => p[key])).size, photos.length, 'no photograph stands for two stores: ' + key);
  assert.match(photos.find(p => p.id === 'st-15').alt, /, photographed near this store\.$/, 'two sources place this photograph differently, so alt gives no distance');
  const of = match => photos.filter(p => p.match === match).length, far = Math.max(...photos.filter(p => p.match === 'area').map(p => Number(/about ([\d.]+) km from this store\.$/.exec(p.alt)?.[1] || 0)));
  const near = Math.max(...photos.filter(p => p.match === 'block').map(p => Number(/about (\d+) m from this store\.$/.exec(p.alt)?.[1] || 0))) + ' m from the store by the position that Commons gives';
  const said = [of('building') + ' show the building at the store\'s address, ' + of('block') + ' the same corner or block', of('area') + ', for stores on Staten Island and in Yonkers without a usable free picture of the block, a view of the store\'s own area, at most about ' + far + ' km away where the file gives its position'];
  for (const file of ['README.md', 'contribution/dataset.json', 'dataset/COVERAGE.md']) for (const x of [...said, 'no page shows the pharmacy chain\'s branding']) assert.ok(text(file).includes(x), file + ' says: ' + x);
  for (const [file, x] of [['README.md', of('block') + ' the same corner or block, at most about ' + near], ['contribution/dataset.json', of('block') + ' the same corner or block, at most about ' + near], ['gui/photos/NOTICE.md', of('block') + ' show the same corner or block, photographed at most about ' + near], ['README.md', 'signs of other businesses can be seen in some of them']]) assert.equal(text(file).split(x).length, 2, file + ' says once: ' + x);
});

test('T33 the evidence has 79 page states, each in a row of the comparison, and the row of a store\'s page links its whole page', () => {
  const states = [...text('evidence/tools/states.cjs').matchAll(/^ {4}\{ id: '([\w-]+)', setup: '[\w-]+',( whole: true,)?/gm)], rows = require('../evidence/tools/comparison.cjs').WORKFLOWS.flatMap(w => w.rows);
  assert.deepEqual([states.length, new Set(states.map(s => s[1])).size], [79, 79]);
  assert.deepEqual([...new Set(rows.flatMap(r => r.shots || []))].sort(), states.map(s => s[1]).sort());
  assert.deepEqual([states.filter(s => s[2]).map(s => s[1]), rows.find(r => r.row === 'One store: its page').shots], [['store-page-whole'], ['store-page', 'store-page-whole']]);
});
