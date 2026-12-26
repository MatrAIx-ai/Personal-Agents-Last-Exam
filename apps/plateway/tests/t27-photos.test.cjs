'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { withoutPhotoOnCards, readAll, render, renderCredits, renderNotice, jpegMetadata, problems, place } = require('../dev/photos.cjs');
const { allDishes } = require('../src/catalog.cjs');

const root = path.join(__dirname, '..');
const folder = path.join(root, 'gui/photos');
const LIMIT = 90 * 1024 * 1024;
const FILES = 1300;
const START = 'const PHOTO_DATA=Object.freeze({';
const APPROVED_RECORDS = 'eab2427bcce59d24f2b1e0bec441797c8bd55e3116536e70890da38d8f7edbb4';
const SENTENCES = [
  'The photos are illustrative. Each shows food or drink of the kind that its dish names; only a few, mostly of chains, show the food of the restaurant beside them. They come from Wikimedia Commons and Openverse, not from DoorDash.',
  "Authors' names are given as credits and do not mean that the authors endorse Plateway or this package.",
  'Every photo was scaled and saved again as a JPEG without metadata, and most were cropped first. A changed photo whose original is under a CC BY-SA licence is offered under the same licence.',
  'Each file `list-001.jpg` and so on is a collection of up to five separate photos, one above the other. Every photo stays under the licence named for it.',
];

const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const key = entry => entry.kind + ':' + entry.id;
const total = files => [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);
const written = input => ({ ...input, notice: renderNotice(input, input.fixture), credits: renderCredits(input.photos, input.fixture) });

const part = whole => {
  const has = new Map(whole.photos.map(p => [key(p), p])), menus = whole.fixture.restaurants.filter(r => !r.popular), kept = new Set();
  const cards = whole.photos.filter(p => 'cell' in p).slice(0, 12), shops = new Set(cards.map(p => p.restaurant_id));
  for (const r of menus) {
    const own = whole.fixture.dishes.filter(d => d.restaurant_id === r.id), shown = own.filter(d => has.has('dish:' + d.id));
    for (const d of [...shown.slice(0, 6), ...own.filter(d => !has.has('dish:' + d.id)).slice(0, 2)]) kept.add(d.id);
  }
  for (const test of [p => p.openverse_id, p => p.license === 'author-public-domain-dedication', p => p.license.startsWith('CC-BY-SA'), p => p.credit]) { const photo = whole.photos.find(p => p.kind === 'dish' && !('cell' in p) && test(p)); if (photo) kept.add(photo.id); }
  const fixture = { ...whole.fixture, restaurants: whole.fixture.restaurants.filter(r => !r.popular || shops.has(r.id)), dishes: whole.fixture.dishes.filter(d => kept.has(d.id)) };
  const records = new Set([...fixture.restaurants.map(r => 'restaurant:' + r.id), ...allDishes(fixture).map(d => 'dish:' + d.id)]);
  const photos = whole.photos.filter(p => records.has(key(p))), strips = whole.strips.slice(0, 3), files = new Set([...photos, ...strips].map(entry => entry.file));
  const input = { ...whole, fixture, strips, photos, gaps: whole.gaps.flatMap(g => g.kind === 'card_dishes' ? [{ ...g, count: withoutPhotoOnCards(photos, fixture) }] : records.has(key(g)) ? [g] : []), files: new Map([...whole.files].filter(([name]) => files.has(name))) };
  return written({ ...input, appJs: place(whole.appJs, render(photos, fixture)) });
};

let whole, base, restaurant, mixed, dish, other, dedicated, openverse, card, nextCard, gap, nextGap;
const load = () => {
  whole = readAll(root);
  base = part(whole);
  const restaurants = base.photos.filter(p => p.kind === 'restaurant');
  const dishes = base.photos.filter(p => p.kind === 'dish' && !('cell' in p) && p.license === 'CC0-1.0');
  const commons = dishes.filter(p => 'revision_url' in p);
  restaurant = restaurants[0];
  mixed = restaurants.find(p => p.cuisines.length > 1);
  dish = commons[0];
  assert.equal(dish.file, path.basename(dish.file), 'the file of a photo must be a name without a path');
  other = commons.find(p => p.author !== dish.author);
  dedicated = base.photos.find(p => p.license === 'author-public-domain-dedication');
  openverse = dishes.find(p => 'openverse_record_url' in p);
  [card, nextCard] = base.photos.filter(p => 'cell' in p);
  [gap, nextGap] = base.gaps;
};
const photoTest = (name, run) => test(name, t => { if (!base) load(); return run(t); });
const rendered = () => render(base.photos, base.fixture);
const shopOf = photo => 'restaurant:' + (photo.kind === 'dish' ? photo.restaurant_id : photo.id);

const swap = (text, from, to) => {
  const parts = text.split(from);
  assert.equal(parts.length, 2, 'this text must be there exactly once: ' + from.slice(0, 120));
  return parts.join(to);
};
const changed = edit => {
  const input = { ...base, strips: structuredClone(base.strips), photos: structuredClone(base.photos), gaps: structuredClone(base.gaps), files: new Map(base.files) };
  edit(input, entry => [...input.photos, ...input.gaps].find(e => key(e) === key(entry)));
  return input;
};
const recount = input => { for (const gap of input.gaps) if (gap.kind === 'card_dishes') gap.count = withoutPhotoOnCards(input.photos, input.fixture); };
const embed = input => {
  recount(input);
  input.appJs = swap(base.appJs, rendered(), render(input.photos, input.fixture));
  Object.assign(input, written(input));
};
const only = (label, input, expected, options) => assert.deepEqual(problems(input, options), [expected], label);
const noticed = notice => ({ ...base, notice });
const differs = (file, text, wanted) => file + ' differs from what PHOTOS.json gives, first in line ' + (text.split('\n').findIndex((line, i) => line !== wanted.split('\n')[i]) + 1);

const withFile = (photo, bytes) => changed((input, find) => {
  input.files.set(photo.file, bytes);
  ('cell' in photo ? input.strips.find(strip => strip.file === photo.file) : find(photo)).sha256 = sha256(bytes);
});
const segment = (marker, data = Buffer.from('hidden')) => Buffer.concat([Buffer.from([0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 0xff]), data]);
const insert = (bytes, at, extra) => Buffer.concat([bytes.subarray(0, at), extra, bytes.subarray(at)]);

const outdated = () => {
  const line = rendered().split('\n')[1];
  return swap(base.appJs, line, line.replace('":"', '":"0'));
};
const outdatedLine = () => 'block ' + key(restaurant) + ': its line in the block is different';
const namesIn = dir => fs.readdirSync(dir).sort();
const copyPlain = (from, to) => {
  const stat = fs.lstatSync(from);
  assert.ok(stat.isFile() || stat.isDirectory(), path.relative(root, from) + ' must be a normal file or folder');
  fs.mkdirSync(stat.isFile() ? path.dirname(to) : to, { recursive: true });
  if (stat.isFile()) fs.writeFileSync(to, fs.readFileSync(from));
  else for (const name of fs.readdirSync(from)) copyPlain(path.join(from, name), path.join(to, name));
};
const inCopy = run => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'plateway-photos-')), copy = path.join(temporary, 'plateway');
  try {
    for (const name of ['dev/photos.cjs', 'gui/src', 'src']) copyPlain(path.join(root, name), path.join(copy, name));
    for (const name of ['fixtures', 'gui/photos']) fs.mkdirSync(path.join(copy, name), { recursive: true });
    const { strips, photos, gaps } = base, texts = { 'fixtures/minimal.json': JSON.stringify(base.fixture), 'gui/photos/PHOTOS.json': JSON.stringify({ strips, photos, gaps }), 'gui/photos/NOTICE.md': base.notice, 'gui/photos/CREDITS.json': base.credits, 'gui/src/app.js': base.appJs };
    for (const [name, text] of Object.entries(texts)) fs.writeFileSync(path.join(copy, name), text);
    for (const [name, bytes] of base.files) fs.writeFileSync(path.join(copy, 'gui/photos', name), bytes);
    return run(copy, temporary);
  } finally { fs.rmSync(temporary, { recursive: true, force: true }); }
};
const start = (copy, ...args) => {
  const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(?:NODE_|NO_COLOR$|FORCE_COLOR$)/.test(name)));
  const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd: copy, env, encoding: 'utf8' });
  return [status, stdout, stderr];
};
const command = (copy, ...args) => start(copy, 'dev/photos.cjs', ...args);
const failIn = (failures, record) => {
  const fs = require('node:fs'), { openSync, statSync, writeFileSync } = fs;
  for (const [name, code] of Object.entries(failures)) {
    fs[name] = (target, ...rest) => {
      if (name === 'openSync' && !String(target).endsWith('app.js.new')) return openSync(target, ...rest);
      if (name === 'writeFileSync') writeFileSync(target, Buffer.from(rest[0]).subarray(0, 1000));
      const saved = statSync('gui/src/app.js.new', { throwIfNoEntry: false });
      writeFileSync(record, name + ' ' + (saved ? saved.size : 'without a new file') + '\n', { flag: 'a' });
      throw Object.assign(new Error(code + ': stopped by the test'), { code });
    };
  }
};
const stopped = (...lines) => [1, '', lines.map(text => text + '\n').join('')];
const leftOver = 'gui/src/app.js.new already exists, so nothing was written. It may be left from a stopped run. Check it, remove it and run this command again.';

photoTest('Photos the files, records, credits and page data agree', () => {
  assert.deepEqual(problems(whole), []);
  assert.ok(total(whole.files) <= LIMIT && whole.files.size <= FILES);
  assert.deepEqual([...whole.files.keys()].sort(), fs.readdirSync(folder).filter(name => !['PHOTOS.json', 'NOTICE.md', 'CREDITS.json'].includes(name)).sort());
  assert.deepEqual(problems(base), []);
  assert.ok(base.files.size < 80 && base.strips.length === 3 && base.photos.filter(p => 'cell' in p).length === 12 && base.gaps.length > 4);
  for (const sentence of SENTENCES) for (const input of [whole, base]) assert.equal(input.notice.split('\n' + sentence + '\n').length, 2, sentence);
});

photoTest('Photos the table in app.js carries the options a photo does not fit, and an option the dish does not have is refused', () => {
  const record = whole.fixture.dishes.find(d => d.option_groups?.length && whole.photos.some(p => p.id === d.id)), shown = whole.photos.find(p => p.id === record.id);
  const [first, second] = record.option_groups[0].options.map(option => option.id), elsewhere = whole.fixture.dishes.find(d => d.option_groups?.length && d.id !== record.id).option_groups[0].options[0].id;
  const line = render([{ ...shown, not_with_options: [first, second] }], whole.fixture).split('\n')[1];
  assert.ok(new RegExp('^"' + record.restaurant_id + '":"[0-9a-z]+ ' + record.id + ':[0-9a-z]+!' + first + '!' + second + '",$').test(line), line);
  assert.equal([...rendered().matchAll(/!/g)].length, base.photos.flatMap(p => p.not_with_options ?? []).length);
  for (const [label, value] of [['an option of another dish', [first, elsewhere]], ['an empty list', []], ['no list', first], ['the same option twice', [first, first]]]) {
    const photos = whole.photos.map(p => p === shown ? { ...p, not_with_options: value } : p), input = { ...whole, photos, appJs: place(whole.appJs, render(photos, whole.fixture)) };
    only(label, input, 'identity ' + key(shown) + ': not_with_options must list options of the dish, each once');
  }
});

photoTest('Photos the records are the approved ones, with the hashes of the original files', () => {
  const approved = bytes => sha256(bytes) === APPROVED_RECORDS;
  const bytes = fs.readFileSync(path.join(folder, 'PHOTOS.json')), text = bytes.toString();
  assert.ok(approved(bytes), 'gui/photos/PHOTOS.json has changed. After the new content is approved, update APPROVED_RECORDS.');
  const id = '"id":' + JSON.stringify(dish.id) + ',', twice = text.replace('"kind":"dish",' + id, '"kind":"dish","author":"Somebody Else",' + id);
  assert.notEqual(twice, text);
  assert.deepEqual(JSON.parse(twice), JSON.parse(text));
  assert.ok(!approved(twice), 'a key that is there twice is found');
  for (const photo of whole.photos) assert.ok(/^[0-9a-f]{64}$/.test('cell' in photo ? photo.copy_sha256 : photo.original_sha256 ?? photo.copy_sha256) && ('openverse_id' in photo || /^sha1:[0-9a-f]{40}$/.test(photo.published_hash)), key(photo));
});

photoTest('Photos the page data holds exactly what decides which photo is shown, for every record and in fixture order', () => {
  const from = whole.appJs.indexOf(START), text = whole.appJs.slice(from, whole.appJs.indexOf('\n});', from) + 4);
  assert.ok(from >= 0 && text === render(whole.photos, whole.fixture), 'the block is exactly what render returns');
  const lines = text.split('\n');
  const data = new Function(text + '\nreturn PHOTO_DATA;')();
  assert.ok(Object.isFrozen(data));
  const fixture = read('fixtures/minimal.json'), has = (kind, r) => whole.photos.some(p => p.kind === kind && p.id === r.id);
  const shops = fixture.restaurants.filter(r => !r.popular && (has('restaurant', r) || fixture.dishes.some(d => d.restaurant_id === r.id && has('dish', d))));
  assert.equal(lines.length, shops.length + 3);
  assert.deepEqual(Object.keys(data), [...shops.map(r => r.id), 'list']);
  let counted = 0;
  shops.forEach((r, n) => {
    const [own, ...dishes] = data[r.id].split(' ');
    assert.ok(lines[n + 1].startsWith(JSON.stringify(r.id) + ':"'), 'one line for ' + r.id);
    assert.match(own, /^[0-9a-z]+\*?$/);
    assert.equal(own.endsWith('*'), has('restaurant', r));
    const shown = fixture.dishes.filter(d => d.restaurant_id === r.id && has('dish', d));
    assert.deepEqual(dishes.map(entry => /^([^:]+):[0-9a-z]+(.*)$/.exec(entry).slice(1)), shown.map(d => [d.id, (whole.photos.find(p => p.id === d.id).not_with_options || []).map(id => '!' + id).join('')]));
    counted += shown.length + Number(has('restaurant', r));
  });
  assert.match(data.list, /^(?:0|[1-4][0-9a-z]{4})+$/);
  let number = 101, seen = 0;
  for (const [entry] of data.list.matchAll(/0|[1-4][0-9a-z]{4}/g)) {
    const shown = whole.photos.filter(p => p.restaurant_id === 'r-' + number);
    if (entry === '0') assert.equal(shown.length, 0, 'r-' + number);
    else {
      assert.deepEqual(shown.map(p => [p.id, p.file, p.cell]), [['mi-' + number + '-' + entry[0], 'list-' + String(Math.floor(seen / 5) + 1).padStart(3, '0') + '.jpg', seen % 5]]);
      seen += 1;
    }
    number += 1;
  }
  assert.equal(counted + seen, whole.photos.length);
  assert.ok(data.list.length < 12000);
});

photoTest('Photos the page data changes with a name, a cuisine or a restaurant, and holds no names', () => {
  const lineFor = (change, id) => { const input = changed(change); return render(input.photos, input.fixture).split('\n').find(text => text.startsWith('"' + id + '":')); };
  const same = id => lineFor(() => {}, id), renamed = lineFor((input, find) => { find(dish).name += 's'; }, dish.restaurant_id);
  const [before, after] = [same(dish.restaurant_id), renamed].map(text => text.split(' '));
  assert.deepEqual(before.filter((part, n) => part !== after[n]).map(part => part.split(':')[0]), [dish.id], 'a new name changes the value of that dish and nothing else');
  const shop = (id, change) => input => { input.fixture = { ...base.fixture, restaurants: base.fixture.restaurants.map(r => r.id === id ? { ...r, ...change } : r) }; };
  for (const change of [{ name: mixed.name + ' ' }, { cuisines: [...mixed.cuisines].reverse() }, { cuisines: mixed.cuisines.slice(1) }]) {
    const [old, now] = [same(mixed.id), lineFor(shop(mixed.id, change), mixed.id)].map(text => text.split(' '));
    assert.ok(old[0] !== now[0] && old.slice(1).join() === now.slice(1).join(), JSON.stringify(change));
  }
  const entries = text => [...text.slice('"list":"'.length, -2).matchAll(/0|[1-4]..../g)].map(match => match[0]), at = +card.restaurant_id.slice(2) - 101, was = entries(same('list')), listed = base.fixture.restaurants.find(r => r.id === card.restaurant_id);
  for (const [change, from, to] of [[(input, find) => { find(card).name += 's'; }, 3, 5], [shop(listed.id, { name: listed.name + 's' }), 1, 3], [shop(listed.id, { cuisines: [...listed.cuisines, 'another'] }), 1, 3]]) {
    const now = entries(lineFor(change, 'list'));
    assert.deepEqual(was.flatMap((entry, n) => entry === now[n] ? [] : [n]), [at]);
    assert.ok(was[at].slice(from, to) !== now[at].slice(from, to) && was[at].slice(0, from) + was[at].slice(to) === now[at].slice(0, from) + now[at].slice(to));
  }
  for (const photo of base.photos) assert.ok(!rendered().includes(photo.name), photo.name);
});

photoTest('Photos the credits the page reads name every photo once, by restaurant, and a wrong or missing file is found', () => {
  const credits = JSON.parse(base.credits), text = value => 'credits: gui/photos/CREDITS.json ' + value;
  assert.equal(base.credits, renderCredits(base.photos, base.fixture));
  assert.deepEqual(credits.restaurants.map(r => [r.id, r.name]), base.fixture.restaurants.filter(r => base.photos.some(p => shopOf(p) === 'restaurant:' + r.id)).map(r => [r.id, r.name]));
  const listed = credits.restaurants.flatMap(r => r.photos.map(p => [r.id, p.id, p.name, p.author, p.author_url ?? null, credits.licences[p.licence], p.page_url]));
  const order = photo => base.fixture.restaurants.findIndex(r => 'restaurant:' + r.id === shopOf(photo));
  assert.deepEqual(listed, [...base.photos].sort((a, b) => order(a) - order(b)).map(p => [shopOf(p).slice(11), p.id, p.name, p.author + (p.credit ? ' (' + p.credit + ')' : ''), p.author_url ?? null, p.license_url, p.page_url]));
  assert.ok(base.photos.some(p => p.author_url) && base.photos.some(p => !p.author_url), 'the credits have authors with and without an address');
  assert.equal(Object.keys(credits.licences).length, new Set(base.photos.map(p => p.license)).size);
  only('another author', { ...base, credits: swap(base.credits, '"' + dish.id + '","name":' + JSON.stringify(dish.name) + ',"author":' + JSON.stringify(dish.author), '"' + dish.id + '","name":' + JSON.stringify(dish.name) + ',"author":"Somebody Else"') },
    text('differs from what PHOTOS.json gives, first in line ' + (base.credits.split('\n').findIndex(row => row.includes('"' + dish.id + '"')) + 1)));
  only('more text at the end', { ...base, credits: base.credits + '\n' }, text('differs from what PHOTOS.json gives, first in line ' + (base.credits.split('\n').length + 1)));
  only('no file', { ...base, credits: null }, text("isn't there"));
});

photoTest('Photos a restaurant without a whole menu needs one photo of one of its dishes, in a strip, or one gap with a reason', () => {
  const last = base.photos.filter(p => 'cell' in p).at(-1), shop = base.fixture.restaurants.find(r => r.id === last.restaurant_id);
  const none = { kind: 'restaurant', id: shop.id, name: shop.name, reason: 'No photo was found.' };
  const drop = input => { input.photos = input.photos.filter(p => p.id !== last.id); };
  assert.deepEqual(problems(changed(input => { drop(input); input.gaps.push(none); embed(input); })), []);
  only('neither', changed(input => { drop(input); embed(input); }), 'uncovered restaurant:' + shop.id + ': it has no photo, and no gap with a reason');
  only('both', changed(input => { input.gaps.push(none); embed(input); }), 'photo-and-gap restaurant:' + shop.id + ': it has a photo and a gap');
  only('another name', changed((input, find) => { find(last).name = 'Mango Rice'; embed(input); }), 'identity ' + key(last) + ': it differs from the fixture in name');
  only('a dish the card does not print', changed((input, find) => { find(last).id = last.id.replace(/-\d$/, '-9'); embed(input); }), 'identity ' + key({ ...last, id: last.id.replace(/-\d$/, '-9') }) + ': the fixture has no such record');
  const position = shop.popular.findIndex(([name]) => name !== last.name), second = { ...last, id: 'mi-' + shop.id.slice(2) + '-' + (position + 1), name: shop.popular[position][0], page_url: last.page_url.replace('File:', 'File:Second_'), revision_url: last.revision_url.replace('File:', 'File:Second_'), file_url: last.file_url.replace(/\/([^/]+)$/, '/Second_$1'), cell: last.cell + 1 };
  const both = problems(changed(input => { input.photos.splice(input.photos.findIndex(p => p.id === last.id) + (second.id > last.id ? 1 : 0), 0, second); embed(input); }));
  assert.ok(both.length > 0 && both.every(text => text.startsWith('strip ')) && both.includes('strip ' + key(second.id > last.id ? second : last) + ': its restaurant has more than one photo'), 'two of them');
});

photoTest('Photos a changed strip, another size, a wrong place in it and another order than the seed are found', () => {
  const strip = base.strips[0], fifth = base.photos.filter(p => p.file === strip.file).at(-1), menu = base.photos.find(p => p.kind === 'dish' && !('cell' in p));
  const bytes = Buffer.from(base.files.get(strip.file)), at = Math.floor(bytes.length / 2) + [...bytes.subarray(Math.floor(bytes.length / 2))].findIndex((b, n, all) => b < 0xf0 && b > 0 && all[n - 1] < 0xff);
  bytes[at] += 1;
  only('image data', changed(input => input.files.set(strip.file, bytes)), 'hash ' + strip.file + ': ' + strip.file + " doesn't match the recorded sha256");
  only('no file', changed(input => input.files.delete(strip.file)), 'missing-file ' + strip.file + ': ' + strip.file + " isn't in gui/photos");
  only('metadata', withFile(fifth, insert(base.files.get(strip.file), 20, segment(0xfe))), 'metadata ' + strip.file + ': ' + strip.file + ' has COM');
  assert.deepEqual(problems(changed(input => { input.strips[0].height = 1152; })), ['hash ' + strip.file + ': ' + strip.file + " doesn't match the recorded height", 'size ' + strip.file + ': it has 420 x 1152 pixels, not 420 x 1440']);
  const found = (label, edit, expected) => assert.deepEqual(problems(changed((input, find) => { edit(input, find); embed(input); })).filter(text => text.startsWith('strip')), expected, label);
  const place = (photo, file, cell) => 'strip ' + key(photo) + ': its place must be ' + file + ', cell ' + cell + ', the next one in the order of the seed';
  found('a cell twice', (input, find) => { find(card).cell = 1; }, ['strip ' + key(card) + ': its place must be list-001.jpg, cell 0, the next one in the order of the seed', 'strip ' + key(nextCard) + ': list-001.jpg, cell 1 is already the one of ' + key(card)]);
  found('two cells swapped', (input, find) => { Object.assign(find(card), { cell: 1 }); Object.assign(find(nextCard), { cell: 0 }); }, [place(card, 'list-001.jpg', 0)]);
  found('a cell that no photo names', (input, find) => { input.photos = input.photos.filter(p => p !== find(card)); }, [place(nextCard, 'list-001.jpg', 0)]);
  found('a cell that does not exist', (input, find) => { find(fifth).cell = 5; }, [place(fifth, 'list-001.jpg', 4)]);
  found('a strip that does not exist', (input, find) => { find(card).file = 'list-009.jpg'; }, [place(card, 'list-001.jpg', 0), 'strip ' + key(card) + ': there is no strip list-009.jpg']);
  found('one strip too many', input => { input.strips.push({ ...strip, file: 'list-004.jpg' }); }, ['strip: 12 photos need 3 strips, but there are 4']);
  found('another number', input => { input.strips[1].file = 'list-005.jpg'; }, [...base.photos.filter(p => p.file === 'list-002.jpg').map(p => 'strip ' + key(p) + ': there is no strip list-002.jpg'), 'strip list-005.jpg: strip 2 must be list-002.jpg']);
  found('a menu photo in a strip', (input, find) => { Object.assign(find(menu), { file: 'list-003.jpg', cell: 3 }); }, [place(menu, 'list-001.jpg', 0), 'strip ' + key(menu) + ': only a restaurant without a whole menu has its photo in a strip']);
  found('a listed photo as its own file', (input, find) => { delete find(card).cell; find(card).file = card.id + '.jpg'; }, ['strip ' + key(card) + ': the photo of a restaurant without a whole menu must be in a strip', place(nextCard, 'list-001.jpg', 0)]);
  found('the seed in another order', input => { const list = [...base.fixture.restaurants], n = list.findIndex(r => r.id === card.restaurant_id); [list[n], list[n + 1]] = [list[n + 1], list[n]]; input.fixture = { ...base.fixture, restaurants: list }; }, [place(nextCard, 'list-001.jpg', 0), 'strip: the seed has the restaurants of the strips in another order than their numbers']);
  only('the same picture twice', changed((input, find) => { for (const field of ['page_url', 'revision_url', 'file_url']) find(nextCard)[field] = find(card)[field]; embed(input); }), 'identity ' + key(nextCard) + ': its picture is already the one of ' + key(card));
  only('another size of one picture', changed((input, find) => { find(card).height = 240; }), 'size ' + key(card) + ': ' + card.file + ' has 420 x 240 pixels, not 420 x 280');
});

photoTest('Photos the Host publishes only their folder', () => {
  const web = read('contribution/gui.json').extensions.filter(extension => extension.namespace === 'pale.web');
  assert.deepEqual(web.map(({ data }) => data), [{ page: 'gui/index.html', controller: 'gui/src/app.js', icon: 'gui/icon.svg', root: 'gui/photos', audience: ['agent', 'user'], host: 'runtime/web/server.cjs', transport: 'agent-mcp-bridge', status: 'implemented' }]);
});

photoTest('Photos a missing or extra file is found, and hidden files and folders count', () => {
  for (const photo of [restaurant, dish]) only(key(photo), changed(input => input.files.delete(photo.file)), 'missing-file ' + key(photo) + ': ' + photo.file + " isn't in gui/photos");
  const input = changed(next => next.files.set('notes.txt', Buffer.from('x')));
  only('notes.txt', input, "extra-file: notes.txt isn't the file of a photo in PHOTOS.json", { maxTotalBytes: total(input.files) });
});

photoTest('Photos every other file and folder on disk is found, also hidden ones', () => inCopy(copy => {
  const photos = path.join(copy, 'gui/photos'), names = ['.DS_Store', '.empty/', '.hidden', 'empty.jpg', 'mi-9991.jpg', 'more/', 'other.json', 'other.md'];
  for (const name of names) {
    if (name.endsWith('/')) fs.mkdirSync(path.join(photos, name));
    else fs.writeFileSync(path.join(photos, name), name === 'empty.jpg' ? '' : 'x');
  }
  for (const name of ['mi-9991.jpg', path.join('more', dish.file)]) fs.copyFileSync(path.join(photos, dish.file), path.join(photos, name));
  assert.deepEqual(problems(readAll(copy)), names.map(name => 'extra-file: ' + name + " isn't the file of a photo in PHOTOS.json"));
}));

photoTest('Photos links on disk are never followed', t => inCopy(copy => {
  const photos = path.join(copy, 'gui/photos'), app = path.join(copy, 'gui/src/app.js'), target = path.join(copy, 'target.txt');
  fs.writeFileSync(target, 'kept');
  try { fs.symlinkSync(target, app + '.new'); } catch (error) {
    if (!['EPERM', 'ENOSYS', 'ENOTSUP'].includes(error.code)) throw error;
    return t.skip('this system does not allow links (' + error.code + ')');
  }
  fs.writeFileSync(app, outdated());
  for (const place of [target, path.join(copy, 'missing.txt')]) {
    fs.rmSync(app + '.new');
    fs.symlinkSync(place, app + '.new');
    assert.deepEqual(command(copy), stopped(leftOver));
    assert.equal(fs.readlinkSync(app + '.new'), place);
  }
  assert.ok(fs.readFileSync(app, 'utf8') === outdated() && fs.readFileSync(target, 'utf8') === 'kept' && !fs.existsSync(path.join(copy, 'missing.txt')));
  fs.symlinkSync(path.join(photos, restaurant.file), path.join(photos, 'linked.jpg'));
  fs.renameSync(path.join(photos, dish.file), path.join(copy, dish.file));
  fs.symlinkSync(path.join(copy, dish.file), path.join(photos, dish.file));
  fs.symlinkSync(photos, path.join(photos, 'loop'));
  assert.deepEqual(problems(readAll(copy)), ['missing-file ' + key(dish) + ': ' + dish.file + " isn't in gui/photos", ...['linked.jpg/', 'loop/', dish.file + '/'].map(name => 'extra-file: ' + name + " isn't the file of a photo in PHOTOS.json"), outdatedLine()]);
}));

photoTest('Photos the command checks everything and writes only the block, the notice and the page\'s credits', () => inCopy(copy => {
  const app = path.join(copy, 'gui/src/app.js'), notice = path.join(copy, 'gui/photos/NOTICE.md'), records = path.join(copy, 'gui/photos/PHOTOS.json');
  const good = fs.readFileSync(app), old = Buffer.from(outdated());
  const ok = [0, 'ok: ' + base.photos.length + ' photos, ' + base.gaps.length + ' reasons for dishes without one, ' + total(base.files) + ' bytes\n', ''];
  fs.chmodSync(app, 0o754);
  const { mode } = fs.statSync(app), names = namesIn(path.dirname(app)), time = 946684800;
  const run = (before, args, expected, after = before) => {
    fs.writeFileSync(app, before);
    fs.utimesSync(app, time, time);
    const result = command(copy, ...args), stat = fs.statSync(app);
    if (typeof expected === 'function') expected(result); else assert.deepEqual(result, expected);
    assert.ok(fs.readFileSync(app).equals(after), 'the bytes of app.js after: ' + args);
    assert.deepEqual([stat.mode, stat.mtimeMs === time * 1000], [mode, after === before]);
  };
  run(good, ['--check'], ok);
  run(good, [], ok);
  run(old, ['--check'], stopped(outdatedLine()));
  run(old, [], ok, good);
  for (const [code, file, wanted] of [['credits', path.join(copy, 'gui/photos/CREDITS.json'), base.credits], ['notice', notice, base.notice]]) for (const [text, found] of [['{}\n', 'differs from what PHOTOS.json gives, first in line 1'], [null, "isn't there"]]) {
    if (text === null) fs.rmSync(file); else fs.writeFileSync(file, text);
    run(good, ['--check'], stopped(code + ': gui/photos/' + path.basename(file) + ' ' + found));
    assert.equal(fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null, text);
    run(good, [], ok);
    assert.equal(fs.readFileSync(file, 'utf8'), wanted);
  }
  for (const args of [['--chek'], ['write'], [''], ['--check', '--check']]) run(old, args, stopped('Usage: node dev/photos.cjs [--check]'));
  run(Buffer.concat([old, Buffer.from([0xe9, 0x0a])]), [], stopped("gui/src/app.js isn't valid UTF-8, so nothing was written"));
  run(Buffer.concat([good, Buffer.from(rendered())]), [], stopped('block: gui/src/app.js sets PHOTO_DATA 2 times', 'Nothing was written.'));
  assert.deepEqual(namesIn(path.dirname(app)), names);
  fs.renameSync(path.join(copy, 'gui/photos', dish.file), path.join(copy, dish.file));
  const missing = 'missing-file ' + key(dish) + ': ' + dish.file + " isn't in gui/photos";
  run(old, ['--check'], stopped(missing, outdatedLine()));
  run(old, [], stopped(missing, outdatedLine(), 'Nothing was written.'));
  fs.renameSync(path.join(copy, dish.file), path.join(copy, 'gui/photos', dish.file));
  const saved = fs.readFileSync(records);
  fs.writeFileSync(records, '{');
  for (const args of [[], ['--check']]) run(old, args, ([status, output, errors]) => assert.ok(status === 1 && output === '' && errors !== '', errors));
  fs.writeFileSync(records, saved);
  fs.writeFileSync(app + '.new', 'kept');
  run(old, [], stopped(leftOver));
  assert.equal(fs.readFileSync(app + '.new', 'utf8'), 'kept');
  fs.rmSync(app + '.new');
  fs.mkdirSync(app + '.new');
  run(old, [], stopped(leftOver));
  assert.deepEqual(namesIn(app + '.new'), []);
}));

photoTest('Photos a failure while saving leaves app.js as it was, and only a failed cleanup leaves the new file', () => {
  const full = Buffer.byteLength(base.appJs);
  assert.ok(full > 1000);
  const cases = [
    [{ openSync: 'EACCES' }, 4],
    [{ fchmodSync: 'EPERM' }, 0],
    [{ writeFileSync: 'ENOSPC' }, 1000],
    [{ fsyncSync: 'EIO' }, full],
    [{ renameSync: 'EPERM' }, full],
    [{ writeFileSync: 'ENOSPC', rmSync: 'EBUSY' }, 1000],
  ];
  for (const [failures, size] of cases) inCopy((copy, temporary) => {
    const app = path.join(copy, 'gui/src/app.js'), script = path.join(temporary, 'fail.cjs'), record = path.join(temporary, 'calls.txt');
    const called = Object.keys(failures), label = called.join(', '), [first, cleanup] = Object.values(failures).map(code => code + ': stopped by the test');
    fs.writeFileSync(app, outdated());
    fs.chmodSync(app, 0o754);
    if (failures.openSync) fs.writeFileSync(app + '.new', 'kept');
    fs.writeFileSync(record, '');
    fs.writeFileSync(script, '(' + failIn + ')(' + JSON.stringify(failures) + ', ' + JSON.stringify(record) + ');\n');
    const { mode } = fs.statSync(app), names = namesIn(path.dirname(app));
    const result = start(copy, '--require', script, 'dev/photos.cjs');
    assert.ok(fs.readFileSync(app, 'utf8') === outdated(), label + ': app.js is unchanged');
    assert.equal(fs.statSync(app).mode, mode, label);
    assert.deepEqual(namesIn(path.dirname(app)), [...names, ...(cleanup ? ['app.js.new'] : [])].sort(), label);
    if (failures.openSync) assert.equal(fs.readFileSync(app + '.new', 'utf8'), 'kept');
    assert.equal(fs.readFileSync(record, 'utf8'), called.map(name => name + ' ' + size + '\n').join(''));
    assert.deepEqual(result, stopped("gui/src/app.js wasn't changed, because its new version couldn't be saved: " + first + (cleanup ? ". gui/src/app.js.new may still be there, because removing it failed: " + cleanup : '')));
  });
});

photoTest('Photos a changed file or a wrong hash, width or height is found', () => {
  for (const photo of [restaurant, dish]) {
    const bytes = Buffer.from(base.files.get(photo.file)), at = Math.floor(bytes.length / 2) + [...bytes.subarray(Math.floor(bytes.length / 2))].findIndex((b, n, all) => b < 0xf0 && b > 0 && all[n - 1] < 0xff);
    bytes[at] += 1;
    only('image data', changed(input => input.files.set(photo.file, bytes)), 'hash ' + key(photo) + ': ' + photo.file + " doesn't match the recorded sha256");
    const recorded = (field, value) => only(field + ' ' + value, changed((input, find) => { find(photo)[field] = value; }), 'hash ' + key(photo) + ': ' + photo.file + " doesn't match the recorded " + field);
    for (const value of [sha256('another file'), photo.sha256.slice(0, -1) + (photo.sha256.endsWith('0') ? '1' : '0'), photo.sha256.toUpperCase(), photo.sha256.slice(0, 16)]) recorded('sha256', value);
    for (const field of ['width', 'height']) {
      recorded(field, String(photo[field]));
      const size = { width: photo.width, height: photo.height, [field]: photo[field] + 1 };
      assert.deepEqual(problems(changed((input, find) => { Object.assign(find(photo), size); })), ['hash ' + key(photo) + ': ' + photo.file + " doesn't match the recorded " + field, 'size ' + key(photo) + ': ' + photo.file + ' has ' + size.width + ' x ' + size.height + ' pixels, not ' + photo.width + ' x ' + photo.height]);
    }
  }
});

photoTest('Photos every metadata segment is found, wherever it is in the file', () => {
  const bytes = base.files.get(dish.file);
  assert.deepEqual(jpegMetadata(bytes), []);
  const names = [...Array.from({ length: 15 }, (_, n) => [0xe1 + n, 'APP' + (n + 1)]), [0xfe, 'COM']];
  for (const [marker, name] of names) {
    for (const at of [2, 20, bytes.length - 2]) assert.deepEqual(jpegMetadata(insert(bytes, at, segment(marker))), [name], name + ' at ' + at);
  }
  assert.deepEqual(jpegMetadata(insert(bytes, 20, Buffer.concat([segment(0xfe), segment(0xe1)]))), ['COM', 'APP1']);
  assert.deepEqual(jpegMetadata(insert(bytes, 20, Buffer.concat([Buffer.from([0xff, 0xff]), segment(0xfe)]))), ['COM']);
  const scan = data => Buffer.from([0xff, 0xd8, 0xff, 0xda, 0, 2, ...data, 0xff, 0xd9]);
  assert.deepEqual(jpegMetadata(scan([1, 0xff, 0, 0xfe, 0, 4, 0xff, 0xd7, 0xe1, 2])), []);
  assert.deepEqual(jpegMetadata(scan([1, 0xff, 0xff, 0xd0, 2])), []);
  assert.deepEqual(jpegMetadata(scan([1, 0xff, 0, 2, 0xff, 0xd0, 3, 0xff, 0xff, 0xfe, 0, 2])), ['COM']);
  assert.deepEqual(jpegMetadata(scan([1, 0xff, 0xda, 0, 2, 3, 0xff, 0xe1, 0, 2])), ['APP1']);
  for (const [photo, marker, name] of [[dish, 0xfe, 'COM'], [restaurant, 0xe1, 'APP1']]) {
    const input = withFile(photo, insert(base.files.get(photo.file), 20, segment(marker)));
    only(name, input, 'metadata ' + key(photo) + ': ' + photo.file + ' has ' + name, { maxTotalBytes: total(input.files) });
  }
});

photoTest('Photos a file that is not a plain JPEG is found, because its metadata cannot be checked', () => {
  const bytes = base.files.get(dish.file);
  const cases = [
    ["it isn't a JPEG", Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')],
    ["it isn't a JPEG", Buffer.alloc(0)],
    ['it ends too early', bytes.subarray(0, 60)],
    ['it ends too early', bytes.subarray(0, -2)],
    ['there is data after the image', Buffer.concat([bytes, Buffer.from('hidden')])],
    ['there is data after the image', Buffer.concat([bytes, bytes])],
    ['there is data after the image', Buffer.concat([bytes, Buffer.from([0])])],
    ['it ends too early', insert(bytes, 20, Buffer.from([0xff, 0xfe, 0, 0]))],
    ['it ends too early', insert(bytes, 20, Buffer.from([0xff, 0xfe, 0, 1]))],
    ['it has no marker at byte 20', insert(bytes, 20, Buffer.from('hidden'))],
    ['it has an unexpected segment (0xF0)', insert(bytes, 20, segment(0xf0))],
    ['it has an unexpected segment (0xE0)', insert(bytes, 20, segment(0xe0, Buffer.from('JFXX\0hidden')))],
    ['it has an unexpected segment (0xE0)', insert(bytes, 20, segment(0xe0, Buffer.from('JFXX\0hidden   ')))],
    ['it has an unexpected segment (0xE0)', insert(bytes, 20, segment(0xe0, Buffer.from('JFIF\0 and a hidden thumbnail')))],
  ];
  for (const [reason, next] of cases) {
    assert.throws(() => jpegMetadata(next), { message: reason });
    const input = withFile(dish, next);
    only(reason, input, 'metadata ' + key(dish) + ': ' + dish.file + " can't be checked, because " + reason, { maxTotalBytes: LIMIT });
  }
  const allowed = [0xc0, 0xc1, 0xc2, 0xc4, 0xd9, 0xda, 0xdb, 0xdd, 0xfe, 0xff];
  for (let marker = 0; marker < 256; marker += 1) {
    if (allowed.includes(marker) || (marker > 0xe0 && marker < 0xf0)) continue;
    assert.throws(() => jpegMetadata(insert(bytes, 20, segment(marker))), { message: 'it has an unexpected segment (0x' + marker.toString(16).toUpperCase() + ')' });
  }
  const frame = [0xc0, 0xc2].map(marker => bytes.indexOf(Buffer.from([0xff, marker]))).find(at => at > 0), length = bytes.readUInt16BE(frame + 2);
  const short = Buffer.concat([bytes.subarray(0, frame), Buffer.from([0xff, 0xc0, 0, 4, 8, 1]), bytes.subarray(frame + 2 + length)]);
  const large = Buffer.from(bytes);
  large.writeUInt16BE(576, frame + 5);
  large.writeUInt16BE(736, frame + 7);
  for (const next of [short, large, Buffer.from([0xff, 0xd8, 0xff, 0xd9])]) only('a damaged, larger or missing frame', withFile(dish, next), 'hash ' + key(dish) + ': ' + dish.file + " doesn't match the recorded width, height");
});

photoTest('Photos the files may have 94,371,840 bytes in total and there may be 1,300 of them, and not one more', () => {
  const sized = size => {
    const input = withFile(dish, insert(base.files.get(dish.file), base.files.get(dish.file).length - 2, Buffer.alloc(size - total(base.files), 0xff)));
    embed(input);
    assert.equal(total(input.files), size);
    return input;
  };
  assert.deepEqual(problems(sized(94371840)), []);
  only('one byte more', sized(94371841), 'size: the photo files have 94371841 bytes in total, but the limit is 94371840');
  const size = total(base.files);
  assert.deepEqual(problems(base, { maxTotalBytes: size }), []);
  const large = changed(input => input.files.set('notes.txt', Buffer.alloc(LIMIT - size + 1)));
  assert.deepEqual(problems(large), ["extra-file: notes.txt isn't the file of a photo in PHOTOS.json", 'size: the photo files have 94371841 bytes in total, but the limit is 94371840']);
  only('a lower limit', base, 'size: the photo files have ' + size + ' bytes in total, but the limit is ' + (size - 1), { maxTotalBytes: size - 1 });
  const many = count => problems(changed(input => { for (let n = input.files.size; n < count; n += 1) input.files.set('more-' + n + '.txt', Buffer.alloc(0)); })).filter(text => !text.startsWith('extra-file'));
  assert.deepEqual([many(1300), many(1301)], [[], ['size: there are 1301 photo files, but the limit is 1300']]);
});

photoTest('Photos a name, restaurant, cuisine, ID or file that differs from the fixture is found', () => {
  const named = (entry, name) => changed((input, find) => {
    const list = entry.kind === 'restaurant' ? 'restaurants' : 'dishes';
    input.fixture = { ...base.fixture, [list]: base.fixture[list].map(r => r.id === entry.id ? { ...r, name: 'Cr\u00e8me Soup' } : r) };
    find(entry).name = name;
    embed(input);
  });
  for (const entry of [restaurant, dish, gap]) {
    assert.deepEqual(problems(named(entry, 'Cr\u00e8me Soup')), []);
    for (const name of ['Another Name', 'cr\u00e8me soup', 'Cr\u00e8me Soup ', ' Cr\u00e8me Soup', 'Cr\u00e8me  Soup', 'Cre\u0300me Soup']) only(name, named(entry, name), 'identity ' + key(entry) + ': it differs from the fixture in name');
  }
  const record = (photo, field, value) => changed((input, find) => { find(photo)[field] = value; embed(input); });
  const elsewhere = base.fixture.restaurants.find(r => r.id !== dish.restaurant_id).id;
  only('restaurant_id', record(dish, 'restaurant_id', elsewhere), 'identity ' + key(dish) + ': it differs from the fixture in restaurant_id');
  only('cuisines', record(restaurant, 'cuisines', ['another']), 'identity ' + key(restaurant) + ': it differs from the fixture in cuisines');
  only('one cuisine more', record(restaurant, 'cuisines', [...restaurant.cuisines, 'another']), 'identity ' + key(restaurant) + ': it differs from the fixture in cuisines');
  only('cuisines in another order', record(mixed, 'cuisines', [...mixed.cuisines].reverse()), 'identity ' + key(mixed) + ': it differs from the fixture in cuisines');
  only('two fields', changed((input, find) => { Object.assign(find(dish), { name: 'Another Name', restaurant_id: elsewhere }); embed(input); }), 'identity ' + key(dish) + ': it differs from the fixture in name, restaurant_id');
  only('file', changed((input, find) => {
    input.files.delete(dish.file);
    input.files.set('photo.jpg', base.files.get(dish.file));
    find(dish).file = 'photo.jpg';
    embed(input);
  }), 'identity ' + key(dish) + ': its file must be ' + dish.file);
  only('an unknown gap', changed(input => { input.gaps.push({ kind: 'dish', id: 'mi-9991', name: 'Another Name', reason: 'No photo was found.' }); embed(input); }), 'identity dish:mi-9991: the fixture has no such record');
  const more = (photo, id) => ({ ...photo, id, file: id + '.jpg', name: 'Another Name' });
  assert.deepEqual(problems(changed((input, find) => {
    const photo = more(find(dish), 'mi-9991');
    input.photos.push(photo);
    input.files.set(photo.file, base.files.get(dish.file));
    embed(input);
  })), ['identity dish:mi-9991: its picture is already the one of ' + key(dish), 'identity dish:mi-9991: its picture is already the one of ' + key(dish), 'identity dish:mi-9991: the fixture has no such record']);
  only('a photo twice', changed(input => {
    input.photos.splice(input.photos.findIndex(p => key(p) === key(dish)), 0, structuredClone(dish));
    embed(input);
  }), 'identity ' + key(dish) + ': it is listed more than once');
  only('a gap twice', changed(input => { input.gaps.push(structuredClone(gap)); embed(input); }), 'identity ' + key(gap) + ': it is listed more than once');
});

photoTest('Photos a licence that is not accepted, or the wrong link for it, is found, and every version of CC BY and CC BY-SA has its own link', () => {
  const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/', own = 'https://commons.wikimedia.org/wiki/Template:PD-self', by = 'https://creativecommons.org/licenses/by';
  assert.deepEqual([dish.license, dish.license_url, dedicated.license_url], ['CC0-1.0', cc0, own]);
  const licensed = (photo, values) => changed((input, find) => { Object.assign(find(photo), values); embed(input); });
  for (const [license, license_url, label] of [['CC-BY-2.0', by + '/2.0/', 'CC BY 2.0'], ['CC-BY-SA-4.0', by + '-sa/4.0/', 'CC BY-SA 4.0'], ['CC-BY-SA-3.0-DE', by + '-sa/3.0/de/', 'CC BY-SA 3.0 DE'], ['public-domain', null, 'Public domain']]) {
    const input = licensed(dish, { license, license_url });
    assert.deepEqual(problems(input), []);
    assert.equal(JSON.parse(input.credits).restaurants.flatMap(r => r.photos).find(p => p.id === dish.id).licence, label);
    assert.ok(input.notice.split('\n').some(text => text.startsWith('| ' + label + ' | ') && text.endsWith(license_url ? '<' + license_url + '> |' : 'none: see the page of each photo |')), label);
    only(license + ' with another link', licensed(dish, { license, license_url: cc0 }), 'licence ' + key(dish) + ': license_url must be ' + license_url);
  }
  for (const name of ['CC-BY-NC-4.0', 'CC-BY-ND-2.0', 'CC-BY-5.0', 'CC-BY-SA', 'GFDL', 'constructor', 'cc0-1.0', 'CC0-1.0 ']) only(name, licensed(dish, { license: name }), 'licence ' + key(dish) + ': ' + name + " isn't accepted");
  for (const link of [by + '/4.0/', cc0 + 'deed.en']) only(link, licensed(dish, { license_url: link }), 'licence ' + key(dish) + ': license_url must be ' + cc0);
  only('the link of the other licence', licensed(dedicated, { license_url: cc0 }), 'licence ' + key(dedicated) + ': license_url must be ' + own);
  only('the other licence', licensed(dish, { license: dedicated.license }), 'licence ' + key(dish) + ': license_url must be ' + own);
  for (const author of ['', ' ']) only('no author', licensed(dish, { author }), 'licence ' + key(dish) + ': it has no author to credit');
  for (const author_url of ['', 'ftp://example.org/x', 'javascript:alert(1)', 'https://example.org/a b', 'https://example.org/\u738b']) only('the address ' + author_url, licensed(dish, { author_url }), 'licence ' + key(dish) + ": author_url isn't a web address");
  assert.deepEqual(problems(licensed(dish, { author_url: 'http://example.org/~someone' })), []);
});

photoTest('Photos a link that is not the page, its fixed revision or its file is found', () => {
  const linked = (field, value) => changed((input, find) => {
    find(dish)[field] = value;
    embed(input);
  });
  const revision = "revision_url isn't a fixed revision of that page", file = "file_url isn't that page's file", page = "page_url isn't a file page on Wikimedia Commons";
  const [link, id] = dish.revision_url.split('&oldid=');
  for (const value of [dish.page_url, link, link + '&oldid=', link + '&oldid=0', link + '&oldid=' + id + 'x', link + '&diff=' + id, other.revision_url, ...['example.org', 'commons-wikimedia.org'].map(host => dish.revision_url.replace('commons.wikimedia.org', host)), link + '%E0%A4%A&oldid=' + id, 'x' + dish.revision_url, dish.revision_url.replace('https:', 'http:'), dish.revision_url.replace(/(?<=title=File:)[^&]*/, name => name.toUpperCase())]) {
    only(value, linked('revision_url', value), 'revision ' + key(dish) + ': ' + revision);
  }
  for (const value of [other.file_url, dish.file_url.replace('upload.wikimedia.org', 'example.org'), dish.file_url.replace('/commons/', '/commons/thumb/'), dish.page_url]) only(value, linked('file_url', value), 'revision ' + key(dish) + ': ' + file);
  assert.deepEqual(problems(linked('page_url', other.page_url)), ['identity ' + key(other) + ': its picture is already the one of ' + key(dish), 'revision ' + key(dish) + ': ' + revision + '; ' + file]);
  for (const value of ['https://example.org/photo', dish.page_url.replace('commons.wikimedia.org', 'en.wikipedia.org'), dish.page_url + '?a=1']) only(value, linked('page_url', value), 'revision ' + key(dish) + ': ' + page);
});

photoTest('Photos a record from Openverse without its record link, its fields or with a revision is found', () => {
  assert.equal(openverse.license, 'CC0-1.0');
  assert.ok(!('revision_url' in openverse) && typeof openverse.openverse_title === 'string');
  const sourceOnly = (label, input, expected) => assert.deepEqual(problems(input).filter(text => text.startsWith('revision ')), [expected], label);
  const linked = (field, value) => changed((input, find) => {
    find(openverse)[field] = value;
    embed(input);
  });
  const said = text => 'revision ' + key(openverse) + ': ' + text;
  const record = "openverse_record_url isn't the record of one image at api.openverse.org";
  const id = openverse.openverse_id, link = openverse.openverse_record_url;
  for (const value of [link.slice(0, -1), link.replace('/v1/images/', '/v1/audio/'), link.replace('https:', 'http:'), link.replace('api.openverse.org', 'openverse.org'), link.replace(id, id.toUpperCase()), link.replace(id, id.slice(0, -1)), link + '?a=1', 'x' + link]) {
    only(value, linked('openverse_record_url', value), said(record));
  }
  only('the record of another image', linked('openverse_record_url', link.replace(id, id.replace('4', '5'))), said("openverse_id isn't the identifier in openverse_record_url"));
  for (const [field, text] of [['page_url', "page_url isn't the provider's own page for the photo"], ['file_url', "file_url isn't the file the provider served"]]) {
    for (const value of [openverse[field].replace('https:', 'http:'), openverse[field].replace('/', ' /'), 'not a link', '']) only(field + ' ' + JSON.stringify(value), linked(field, value), said(text));
  }
  only('a revision of a Commons page', changed((input, find) => { find(openverse).revision_url = dish.revision_url; }), said('revision_url belongs to a file page on Wikimedia Commons'));
  for (const field of ['provider', 'source', 'license_version', 'license_evidence']) {
    only(field + ' empty', changed((input, find) => { find(openverse)[field] = ' '; }), said(field + ' is empty'));
    only(field + ' missing', changed((input, find) => { delete find(openverse)[field]; }), said(field + ' is missing'));
  }
  only('openverse_id empty', changed((input, find) => { find(openverse).openverse_id = ' '; }), said("openverse_id isn't the identifier in openverse_record_url; openverse_id is empty"));
  only('openverse_id missing', changed((input, find) => { delete find(openverse).openverse_id; }), said("openverse_id isn't the identifier in openverse_record_url; openverse_id is missing"));
  only('a title that is missing', changed((input, find) => { delete find(openverse).openverse_title; embed(input); }), said('openverse_title is missing'));
  assert.deepEqual(problems(changed((input, find) => { find(openverse).openverse_title = ''; embed(input); })), [], 'a record whose Openverse title is empty is accepted');
  sourceOnly('no record link at all', changed((input, find) => { delete find(openverse).openverse_record_url; }), said(record + '; openverse_record_url is missing'));
  sourceOnly('a Commons record checked as one', changed((input, find) => {
    const photo = find(openverse);
    for (const field of ['openverse_id', 'openverse_record_url', 'openverse_title', 'provider', 'source', 'license_version', 'license_evidence']) delete photo[field];
  }), said("page_url isn't a file page on Wikimedia Commons"));
});

photoTest('Photos a record without a photo or a listed gap, or with both, is found', () => {
  for (const photo of [restaurant, dish]) {
    only('no photo', changed(input => {
      input.photos = input.photos.filter(p => key(p) !== key(photo));
      input.files.delete(photo.file);
      embed(input);
    }), 'uncovered ' + key(photo) + ': it has no photo, and no gap with a reason');
    for (const reason of ['No photo was found.', '']) {
      const listed = { kind: photo.kind, id: photo.id, name: photo.name, reason };
      only('both', changed(input => { input.gaps.push(listed); embed(input); }), 'photo-and-gap ' + key(photo) + ': it has a photo and a gap');
    }
  }
  only('no gap', changed(input => { input.gaps.shift(); embed(input); }), 'uncovered ' + key(gap) + ': it has no photo, and no gap with a reason');
  for (const reason of ['', ' ']) only('no reason', changed((input, find) => { find(gap).reason = reason; embed(input); }), 'uncovered ' + key(gap) + ': it has no photo, and no gap with a reason');
});

photoTest('Photos the dishes without a photo of the restaurants without a whole menu are counted in one entry with the rule', () => {
  const cards = whole.fixture.restaurants.filter(r => r.popular), entries = whole.gaps.filter(g => g.kind === 'card_dishes'), shown = whole.photos.filter(p => 'cell' in p);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].count, cards.reduce((sum, r) => sum + r.popular.length, 0) - shown.length);
  assert.match(entries[0].reason, /has one photograph, of one of its dishes/);
  const row = '- ' + entries[0].count.toLocaleString('en-US') + ' dishes of the restaurants without a whole menu: ';
  assert.equal(whole.notice.split('\n').filter(line => line.startsWith(row)).length, 1);
  const count = withoutPhotoOnCards(base.photos, base.fixture), said = 'uncovered: ' + count + ' dishes of the restaurants without a whole menu have no photo, and the gaps need one entry with this number and its reason';
  assert.ok(count > 0);
  const entry = input => input.gaps.find(g => g.kind === 'card_dishes'), wrong = edit => changed(input => { edit(input); Object.assign(input, written(input)); });
  for (const n of [count - 1, count + 1, null, String(count)]) only('another number', wrong(input => { entry(input).count = n; }), said);
  for (const reason of ['', ' ']) only('no reason', wrong(input => { entry(input).reason = reason; }), said);
  only('no entry', wrong(input => { input.gaps = input.gaps.filter(g => g.kind !== 'card_dishes'); }), said);
  only('two entries', wrong(input => { input.gaps.push(structuredClone(entry(input))); }), said);
});

photoTest('Photos the notice is exactly what the records give, so any other word in it is found', () => {
  const lines = base.notice.split('\n'), spliced = (n, count, ...rows) => [...lines.slice(0, n), ...rows, ...lines.slice(n + count)], found = next => { const text = next.join('\n'); only('changed', noticed(text), 'notice: ' + differs('gui/photos/NOTICE.md', text, base.notice)); };
  const at = part => { const n = lines.findIndex(line => line.includes(part)); assert.ok(n > 0, part); return n; };
  const rows = [at('`' + dish.file + '` '), at(card.page_url), at('| CC0 1.0 |'), at('### `list-001.jpg`'), at('## Without a photo') + 2, ...SENTENCES.map(at)];
  for (const n of rows) {
    found(spliced(n, 1, lines[n] + ' More text.'));
    found(spliced(n, 1, lines[n].slice(0, -1)));
    found(spliced(n, 1));
    found(spliced(n, 0, lines[n]));
    found(spliced(n, 2, lines[n + 1], lines[n]));
  }
  found(lines.map(line => line + '\r'));
  found(spliced(at(dish.page_url), 1, lines[at(dish.page_url)].replace(/ by .+$/, ' by Somebody Else, CC0 1.0')));
  found(spliced(lines.length - 1, 0, dish.name + ' is by Somebody Else.'));
  only('no file', noticed(null), "notice: gui/photos/NOTICE.md isn't there");
});

photoTest('Photos the notice names each photo with its place, its page, its author and its licence, and each reason of a gap', () => {
  const words = text => text.replace(/\\(.)/g, '$1'), rows = words(whole.notice).split('\n'), menus = whole.photos.filter(p => !('cell' in p)), cards = whole.photos.filter(p => 'cell' in p);
  const credits = new Map(JSON.parse(whole.credits).restaurants.flatMap(r => r.photos.map(p => [p.id, p])));
  const single = rows.filter(row => /^- `(?:r|mi)-\d+\.jpg` /.test(row)), numbered = rows.filter(row => /^[1-5]\. /.test(row));
  assert.deepEqual([single.length, numbered.length], [menus.length, cards.length]);
  const by = p => ' by ' + (p.author_url ? '[' + p.author + '](<' + p.author_url + '>)' : p.author) + ', ' + p.licence;
  for (const [n, photo] of menus.entries()) { const p = credits.get(photo.id); assert.ok(single.some(row => row.startsWith('- `' + photo.file + '` ' + (photo.kind === 'dish' ? photo.name.replace(/\s+/g, ' ') : 'Top of the page') + ': [') && row.includes('](<' + photo.page_url + '>)') && row.endsWith(by(p))), n + ' ' + key(photo)); }
  let file = null;
  const placed = rows.flatMap(row => { file = /^### `(list-\d+\.jpg)`$/.exec(row)?.[1] ?? file; const cell = /^([1-5])\. /.exec(row)?.[1]; return cell ? [[file, cell - 1, row]] : []; });
  assert.deepEqual(placed.map(([name, cell]) => [name, cell]), cards.map(p => [p.file, p.cell]));
  for (const [n, photo] of cards.entries()) { const p = credits.get(photo.id), shop = whole.fixture.restaurants.find(r => r.id === photo.restaurant_id); assert.ok(placed[n][2].startsWith((photo.cell + 1) + '. ' + shop.name.replace(/\s+/g, ' ') + ', ' + photo.name.replace(/\s+/g, ' ') + ': [') && placed[n][2].includes('](<' + photo.page_url + '>)') && placed[n][2].endsWith(by(p)), placed[n][2]); }
  for (const reason of new Set(whole.gaps.map(g => g.reason))) assert.ok(rows.some(row => row.startsWith('- ') && row.endsWith(': ' + reason.replace(/\s+/g, ' '))), reason);
});

photoTest('Photos no other problem hides a wrong block, and the block comes last', () => {
  const codes = (input, options) => problems({ ...input, appJs: outdated() }, options).map(text => text.split(/[ :]/)[0]);
  assert.deepEqual(codes(changed(input => input.files.delete(dish.file))), ['missing-file', 'block']);
  assert.deepEqual(codes(changed(input => input.files.set('notes.txt', Buffer.from('x')))), ['extra-file', 'block']);
  assert.deepEqual(codes(changed((input, find) => { find(dish).width += 1; })), ['hash', 'size', 'block']);
  assert.deepEqual(codes(withFile(dish, insert(base.files.get(dish.file), 20, segment(0xfe)))), ['metadata', 'block']);
  assert.deepEqual(codes(base, { maxTotalBytes: 1 }), ['size', 'block']);
  assert.deepEqual(codes(noticed(base.notice + 'More\n')), ['notice', 'block']);
  const input = changed((next, find) => {
    Object.assign(find(dish), { name: 'Another Name', license: 'CC-BY-9.0', revision_url: '' });
    find(card).cell = 7;
    next.gaps.shift();
    next.gaps.push({ kind: other.kind, id: other.id, name: other.name, reason: 'No photo was found.' });
  });
  assert.deepEqual([...new Set(codes(input, { maxTotalBytes: 1 }))], ['size', 'identity', 'strip', 'licence', 'revision', 'uncovered', 'photo-and-gap', 'notice', 'credits', 'block']);
});

photoTest('Photos a changed, missing, extra or repeated line in the block, and the wrong order, are found', () => {
  const block = rendered(), lines = block.split('\n'), shops = base.fixture.restaurants.filter(r => !r.popular).map(r => r.id), at = id => lines.findIndex(text => text.startsWith('"' + id + '"'));
  const edited = edit => { const next = [...lines]; edit(next); return { ...base, appJs: swap(base.appJs, block, next.join('\n')) }; };
  for (const [i, shop] of [shops[0], shops[1], shops.at(-1)].entries()) {
    const n = at(shop), id = 'block restaurant:' + shop, own = base.photos.find(p => p.restaurant_id === shop), different = id + ': its line in the block is different';
    only('one letter', edited(next => { next[n] = next[n].replace(/":"(.)/, (text, first) => '":"' + (first === 'a' ? 'b' : 'a')); }), different);
    only('the value of a dish', edited(next => { next[n] = swap(next[n], ' ' + own.id + ':', ' ' + own.id + ':0'); }), different);
    only('another dish', edited(next => { next[n] = swap(next[n], ' ' + own.id + ':', ' mi-9991:'); }), different);
    only('one dish less', edited(next => { next[n] = next[n].replace(/ [^ "]+(?=",$)/, ''); }), different);
    only('without its own photo', edited(next => { next[n] = swap(next[n], '*', ''); }), different);
    only('no comma', edited(next => { next[n] = next[n].slice(0, -1); }), different);
    only('a space', edited(next => { next[n] = ' ' + next[n]; }), different);
    for (const name of ['r-9991', shops[i ? 0 : 1]]) only(name, edited(next => { next[n] = swap(next[n], '"' + shop + '":', '"' + name + '":'); }), different);
    only('twice in one line', edited(next => { next[n] += next[n]; }), different);
    only('missing', edited(next => next.splice(n, 1)), id + ': it has no line in the block');
    only('repeated', edited(next => next.splice(n, 0, next[n])), id + ': it has an extra line in the block');
  }
  only('extra', edited(next => next.splice(1, 0, next[1].replace('r-1"', 'r-9991"'))), 'block restaurant:r-9991: it has an extra line in the block');
  const order = "block: the photos aren't in fixture order, with the restaurants first";
  const turn = (list, a, b) => { [list[a], list[b]] = [list[b], list[a]]; };
  only('two lines swapped', edited(next => turn(next, 1, 2)), order);
  only('the last line first', edited(next => turn(next, 1, next.length - 2)), order);
  const list = at('list'), first = +card.restaurant_id.slice(2), entry = /[1-4][0-9a-z]{4}/.exec(lines[list])[0], listed = edit => edited(next => { next[list] = edit(next[list]); });
  for (const [label, text, said] of [['a digit without a photo', lines[list].replace(/",$/, '1abcd",'), 'first difference at r-' + (+base.photos.filter(p => 'cell' in p).at(-1).restaurant_id.slice(2) + 1) + ', which has an entry but no photo'], ['a photo without a digit', lines[list].replace(entry, '0'), 'first difference at r-' + first + ', which has a photo but no entry'], ['another digit', lines[list].replace(entry, (entry[0] === '4' ? '1' : '4') + entry.slice(1)), 'first difference at r-' + first + ', which has another entry than its photo'], ['another value', lines[list].replace(entry, entry[0] + (entry[1] === 'a' ? 'b' : 'a') + entry.slice(2)), 'first difference at r-' + first + ', which has another entry than its photo'], ['a space', ' ' + lines[list], 'its line in the block is different']]) only(label, listed(() => text), 'block list: ' + said);
  only('no list', edited(next => next.splice(list, 1)), 'block list: it has no line in the block');
  only('the list twice', edited(next => next.splice(list, 0, next[list])), 'block list: it has an extra line in the block');
  only('a dish first', changed(input => { turn(input.photos, 0, input.photos.length - 1); embed(input); }), order);
  only('two records swapped, then rendered', changed(input => { turn(input.photos, 0, 1); embed(input); }), order);
});

photoTest('Photos a missing, second or damaged block is found, and writing never changes it', () => {
  const block = rendered(), app = base.appJs, before = app.indexOf(START), row = text => text.slice(0, text.indexOf('INSERTED')).split('\n').length;
  const first = block.split('\n')[1], name = 'gui/src/app.js';
  only('missing', { ...base, appJs: swap(app, block, '') }, 'block: ' + name + ' has no PHOTO_DATA');
  const cases = [
    [app + block + '\n', 'block: ' + name + ' sets PHOTO_DATA 2 times'],
    [block + '\n' + block + '\n' + app, 'block: ' + name + ' sets PHOTO_DATA 3 times'],
    [app + 'function later(){const PHOTO_DATA = {};}\n', 'block: ' + name + ' sets PHOTO_DATA 2 times'],
    [swap(app, START, 'const PHOTO_DATA = Object.freeze({'), 'block: PHOTO_DATA must start with the line ' + START],
    [swap(app, START, 'let PHOTO_DATA=Object.freeze({'), 'block: PHOTO_DATA must start with the line ' + START],
    [swap(app, START, 'x' + START), 'block: PHOTO_DATA must start with the line ' + START],
    [swap(app, 'const PHOTO_DATA=', 'const PHOTOS='), 'block: ' + name + ' has photo data outside the block'],
    [app + block.replace('PHOTO_DATA', 'PHOTO_DATA_OLD') + '\n', 'block: ' + name + ' has photo data outside the block'],
    [block.split('\n')[1] + '\n' + app, 'block: ' + name + ' has photo data outside the block'],
    [swap(app, START + '\n', START + ' \n'), 'block: PHOTO_DATA must start with the line ' + START],
    [swap(app, START + '\n', START + first + '\n'), 'block: PHOTO_DATA must start with the line ' + START],
    [swap(app, first, first.slice(0, -3)), 'block ' + key(restaurant) + ': its line in the block is damaged'],
    [swap(app, first, first + 'more:1,'), 'block ' + key(restaurant) + ': its line in the block is damaged'],
    [app.slice(0, before + START.length + 1 + first.length), 'block: it has no end'],
  ];
  for (const text of ['INSERTED', '', 'mount({INSERTED', '"INSERTED":1,', '"dish":{"INSERTED":1},', '"drink:INSERTED":{},', '  });INSERTED']) {
    const inserted = swap(app, '\n' + first + '\n', '\n' + first + '\n' + text + '\n');
    cases.push([inserted, 'block: line ' + (text ? row(inserted) : app.slice(0, app.indexOf(first)).split('\n').length + 1) + ' of ' + name + " doesn't belong in the block"]);
  }
  const open = app.slice(0, before) + block.slice(0, -'});'.length) + 'function INSERTED(){\n}\nmount({\n});\n';
  cases.push([open, 'block: line ' + row(open) + ' of ' + name + " doesn't belong in the block"]);
  for (const [text, expected] of cases) {
    only(expected, { ...base, appJs: text }, expected);
    assert.ok(place(text, block) === text, 'unchanged: ' + expected);
  }
});

photoTest('Photos writing adds the block once, at the end, and later replaces nothing else', () => {
  const block = rendered(), old = render(base.photos.slice(1).reverse(), base.fixture), rest = swap(base.appJs, block + '\n', '');
  assert.ok(place(rest, block) === rest + block + '\n' && place(place(rest, block), block) === rest + block + '\n');
  assert.ok(place('const a=1;', block) === 'const a=1;\n' + block + '\n' && place('', block) === block + '\n');
  assert.ok(place(base.appJs, block) === base.appJs);
  const around = [['', ''], ['', '\n'], ['let a;', 'let b;'], ['let a;\n', '\nlet b;\n});\n'], ['if(x){ ', ' }\nmount({\n});\n'], ['"r-1":{},\n', '\n"r-1":{},\n'], ['let a=PHOTO_DATA===b;\n', '\nphoto(PHOTO_DATA["r-1"]);\nx=PHOTO_DATA=>1;\n'], ['// $& $1 \u00e9 \u5fa1\r\n', '\r\n\u2028']];
  for (const [before, after] of around) {
    assert.ok(place(before + old + after, block) === before + block + after, JSON.stringify([before, after]));
    assert.ok(place(before + block + after, block) === before + block + after);
    assert.deepEqual(problems({ ...base, appJs: before + block + after }), []);
    only('old', { ...base, appJs: before + block.replace('":"', '":"0') + after }, 'block ' + key(restaurant) + ': its line in the block is different');
  }
  const odd = render([{ ...dish, name: '$& $1 "\\ \u00e9 \u5fa1' }], base.fixture);
  assert.ok(place(base.appJs, odd) === swap(base.appJs, block, odd));
});

photoTest('Photos the problems come in a fixed order, depend only on the input and leave it unchanged', () => {
  const input = changed((next, find) => {
    for (const name of ['b.txt', 'a.txt']) next.files.set(name, Buffer.from('x'));
    next.files.delete(other.file);
    find(dish).sha256 = '0';
    next.files.set(restaurant.file, insert(base.files.get(restaurant.file), 20, segment(0xfe)));
    for (const photo of [dish, restaurant]) { find(photo).name = 'Another Name'; find(photo).license = 'CC-BY-9.0'; find(photo).revision_url = ''; }
    next.gaps.push({ kind: 'dish', id: 'mi-9991', name: 'b', reason: 'b' }, { kind: 'dish', id: 'mi-9982', name: 'a', reason: 'a' }, { ...dish, reason: 'a' });
    next.gaps.shift();
    next.notice = next.notice.replace(SENTENCES[0], '');
    next.strips[2].file = 'list-007.jpg';
    next.appJs = '';
  });
  const copy = () => JSON.stringify([input.photos, input.gaps, [...input.files].map(([name, bytes]) => [name, sha256(bytes)]), input.fixture, input.notice, input.appJs]);
  const saved = copy(), found = problems(input, { maxTotalBytes: 1 });
  assert.deepEqual([...new Set(found.map(text => text.split(/[ :]/)[0]))], ['missing-file', 'extra-file', 'hash', 'metadata', 'size', 'identity', 'strip', 'licence', 'revision', 'uncovered', 'photo-and-gap', 'notice', 'credits', 'block']);
  const of = code => found.filter(text => text.startsWith(code)).map(text => text.slice(code.length).split(': ')[0].trim());
  assert.deepEqual(found.filter(text => text.startsWith('extra-file')).map(text => text.split(' ')[1]), ['a.txt', 'b.txt']);
  assert.deepEqual(of('hash'), [key(restaurant), key(dish)]);
  assert.deepEqual(of('identity'), [key(restaurant), key(dish), 'dish:mi-9982', 'dish:mi-9991']);
  assert.deepEqual(of('uncovered'), [key(gap)]);
  assert.deepEqual([of('notice'), of('credits')], [[''], ['']]);
  assert.deepEqual(problems(input, { maxTotalBytes: 1 }), found);
  assert.deepEqual(problems({ ...input, files: new Map([...input.files].reverse()) }, { maxTotalBytes: 1 }), found);
  assert.equal(copy(), saved);
  assert.deepEqual(problems(base), []);
});

photoTest('Photos the dataset declares them as a collected source outside the records, and the App names them as a limitation', () => {
  const dataset = read('contribution/dataset.json'), sources = dataset.sources.filter(s => s.source_id === 'gui-photos');
  assert.equal(sources.length, 1);
  const { description, collection, ...rest } = sources[0];
  assert.deepEqual(rest, { source_id: 'gui-photos', kind: 'collected', uri: 'gui/photos/PHOTOS.json', license: 'CC0, public domain, CC BY or CC BY-SA, per photo', usage: 'permitted', generation: null });
  assert.ok(description.startsWith("Illustrative photos of food and drink for the page's dishes and restaurants, from Wikimedia Commons and Openverse. "));
  assert.ok(collection.method.trim());
  assert.equal(new Date(collection.collected_at).toISOString(), collection.collected_at);
  assert.ok(collection.collected_at.slice(0, 10) >= whole.photos.map(p => p.downloaded_on).sort().at(-1));
  assert.ok(!dataset.record_source_ids.includes('gui-photos'));
  assert.ok(dataset.sources.length <= 64 && dataset.record_source_ids.every(id => dataset.sources.some(s => s.source_id === id)));
  assert.deepEqual(dataset.expected_counts, { records: 11905, assets: 0 });
  assert.deepEqual(read('contribution/assets.catalog.json').assets, []);
  const app = read('app.json');
  assert.equal(app.capabilities.resources, false);
  assert.equal(app.limitations.at(-1), 'App state has no attachments or media, and resources are not used. The page shows illustrative photos of food and drink for its dishes and restaurants; their sources and licences are in gui/photos/PHOTOS.json.');
  assert.ok(!app.limitations.includes('No attachments or media: resources are not used.'));
});
