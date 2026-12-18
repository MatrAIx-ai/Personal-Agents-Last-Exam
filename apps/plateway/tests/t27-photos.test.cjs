'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { readAll, render, jpegMetadata, problems, place } = require('../dev/photos.cjs');

const root = path.join(__dirname, '..');
const folder = path.join(root, 'gui/photos');
const LIMIT = 2 * 1024 * 1024;
const START = 'const PHOTO_DATA=Object.freeze({';
const APPROVED_RECORDS = 'e1e32c5fa6eed2b18418f1e6f1e087c2a2903b9a36e0c8d6d2246b0c5150c83a';
const APPROVED_NOTICE = 'c57e3736f297d09d5a62cfe1ce37c1890a9136ccce68a53474bc8b9673fcecaa';
const SENTENCES = [
  "The photos are illustrative. Plateway's restaurant names are invented. Their menus were observed on real store pages, but no photo shows the food of those stores, and no photo is presented as the food of any real restaurant.",
  "Authors' names are given as credits and do not mean that the authors endorse Plateway or this package.",
];

const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');
const key = entry => entry.kind + ':' + entry.id;
const total = files => [...files.values()].reduce((sum, bytes) => sum + bytes.length, 0);

let base, restaurant, mixed, dish, other, dedicated, openverse, gap, nextGap;
const load = () => {
  const input = readAll(root);
  const restaurants = input.photos.filter(p => p.kind === 'restaurant');
  const dishes = input.photos.filter(p => p.kind === 'dish' && p.license === 'CC0-1.0');
  const commons = dishes.filter(p => 'revision_url' in p);
  restaurant = restaurants[0];
  mixed = restaurants.find(p => p.cuisines.length > 1);
  dish = commons[0];
  assert.equal(dish.file, path.basename(dish.file), 'the file of a photo must be a name without a path');
  other = commons.find(p => p.author !== dish.author);
  dedicated = input.photos.find(p => p.license === 'author-public-domain-dedication');
  openverse = dishes.find(p => 'openverse_record_url' in p);
  [gap, nextGap] = input.gaps;
  base = input;
};
const photoTest = (name, run) => test(name, t => { if (!base) load(); return run(t); });
const rendered = () => render(base.photos);

const swap = (text, from, to) => {
  const parts = text.split(from);
  assert.equal(parts.length, 2, 'this text must be there exactly once: ' + from.slice(0, 120));
  return parts.join(to);
};
const changed = edit => {
  const input = { ...base, photos: structuredClone(base.photos), gaps: structuredClone(base.gaps), files: new Map(base.files) };
  edit(input, entry => [...input.photos, ...input.gaps].find(e => key(e) === key(entry)));
  return input;
};
const embed = input => { input.appJs = swap(base.appJs, rendered(), render(input.photos)); };
const only = (label, input, expected, options) => assert.deepEqual(problems(input, options), [expected], label);

const heading = photo => '### ' + photo.name + ' (`' + photo.file + '`)';
const credit = photo => {
  const from = base.notice.indexOf('\n' + heading(photo) + '\n') + 1;
  assert.ok(from > 0, 'the credit of ' + key(photo));
  return base.notice.slice(from, base.notice.indexOf('\n##', from) + 1);
};
const inCredit = (photo, from, to) => swap(base.notice, credit(photo), swap(credit(photo), from, to));
const line = entry => '- ' + entry.name + ' (`' + entry.id + '`): ' + entry.reason;
const noticed = notice => ({ ...base, notice });

const withFile = (photo, bytes) => changed((input, find) => {
  input.files.set(photo.file, bytes);
  find(photo).sha256 = sha256(bytes);
});
const segment = (marker, data = Buffer.from('hidden')) => Buffer.concat([Buffer.from([0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 0xff]), data]);
const insert = (bytes, at, extra) => Buffer.concat([bytes.subarray(0, at), extra, bytes.subarray(at)]);

const outdated = () => {
  const line = rendered().split('\n')[1];
  return swap(base.appJs, line, line.replace('"name":"', '"name":"Old '));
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
    for (const name of ['dev/photos.cjs', 'gui', 'fixtures/minimal.json']) copyPlain(path.join(root, name), path.join(copy, name));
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
  assert.deepEqual(problems(base), []);
  assert.ok(total(base.files) <= LIMIT);
  assert.deepEqual([...base.files.keys()].sort(), fs.readdirSync(folder).filter(name => !['PHOTOS.json', 'NOTICE.md'].includes(name)).sort());
  for (const sentence of SENTENCES) assert.equal(base.notice.split('\n' + sentence + '\n').length, 2, sentence);
});

photoTest('Photos the table in app.js carries the options a photo does not fit, and an option the dish does not have is refused', () => {
  const curry = base.photos.find(p => p.file === 'mi-2.jpg'), line = render([curry]).split('\n')[1];
  assert.deepEqual(JSON.parse('{' + line.slice(0, -1) + '}')['dish:mi-2'], { kind: 'dish', id: 'mi-2', name: curry.name, restaurant_id: 'r-1', except: ['op-11', 'op-12'] });
  assert.equal(base.photos.filter(p => 'not_with_options' in p).length, 1);
  assert.ok(!render(base.photos.filter(p => p !== curry)).includes('except'));
  for (const [label, value] of [['an option of another dish', ['op-11', 'op-1']], ['an empty list', []], ['no list', 'op-11'], ['the same option twice', ['op-11', 'op-11']]]) {
    const input = changed((all, pick) => { pick(curry).not_with_options = value; });
    embed(input);
    only(label, input, 'identity dish:mi-2: not_with_options must list options of the dish, each once');
  }
});

photoTest('Photos the records are the approved ones, with the hashes of the original files', () => {
  const approved = bytes => sha256(bytes) === APPROVED_RECORDS;
  const bytes = fs.readFileSync(path.join(folder, 'PHOTOS.json')), text = bytes.toString();
  assert.ok(approved(bytes), 'gui/photos/PHOTOS.json has changed. After the new content is approved, update APPROVED_RECORDS.');
  const author = '      "author": ' + JSON.stringify(dish.author) + ',\n', twice = text.replace(author, '      "author": "Somebody Else",\n' + author);
  assert.notEqual(twice, text);
  assert.deepEqual(JSON.parse(twice), JSON.parse(text));
  assert.ok(!approved(twice), 'a key that is there twice is found');
});

photoTest('Photos the notice is the approved one, so a false credit in plain words is found too', () => {
  assert.ok(sha256(fs.readFileSync(path.join(folder, 'NOTICE.md'))) === APPROVED_NOTICE, 'gui/photos/NOTICE.md has changed. After the new content is approved, update APPROVED_NOTICE.');
  const notice = swap(base.notice, '\n## Restaurants\n', '\n' + dish.name + ' is by Somebody Else.\n\n## Restaurants\n');
  assert.deepEqual(problems(noticed(notice)), []);
  assert.notEqual(sha256(notice), APPROVED_NOTICE);
});

photoTest('Photos the page data holds exactly what decides which photo is shown, for every record and in fixture order', () => {
  const from = base.appJs.indexOf(START), text = base.appJs.slice(from, base.appJs.indexOf('\n});', from) + 4);
  assert.ok(from >= 0 && text === rendered(), 'the block is exactly what render returns');
  const lines = text.split('\n');
  assert.equal(lines.length, base.photos.length + 2);
  const data = new Function(text + '\nreturn PHOTO_DATA;')();
  assert.ok(Object.isFrozen(data));
  const fixture = read('fixtures/minimal.json');
  const records = [...fixture.restaurants.map(r => ['restaurant', r]), ...fixture.dishes.map(d => ['dish', d])];
  const withPhoto = records.filter(([kind, r]) => base.photos.some(p => p.kind === kind && p.id === r.id));
  assert.equal(withPhoto.length, base.photos.length);
  assert.deepEqual(Object.keys(data), withPhoto.map(([kind, r]) => kind + ':' + r.id));
  withPhoto.forEach(([kind, r], n) => {
    const own = kind === 'dish' ? { restaurant_id: r.restaurant_id } : { cuisines: r.cuisines }, without = base.photos.find(p => p.kind === kind && p.id === r.id).not_with_options;
    if (without) own.except = without;
    assert.equal(JSON.stringify(data[kind + ':' + r.id]), JSON.stringify({ kind, id: r.id, name: r.name, ...own }));
    assert.ok(lines[n + 1].startsWith(JSON.stringify(kind + ':' + r.id) + ':{'), 'one line for ' + r.id);
  });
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

photoTest('Photos the command checks everything and writes only the block', () => inCopy(copy => {
  const app = path.join(copy, 'gui/src/app.js'), notice = path.join(copy, 'gui/photos/NOTICE.md'), records = path.join(copy, 'gui/photos/PHOTOS.json');
  const good = fs.readFileSync(app), old = Buffer.from(outdated());
  const ok = [0, 'ok: ' + base.photos.length + ' photos, ' + base.gaps.length + ' gaps, ' + total(base.files) + ' bytes\n', ''];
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
  for (const args of [['--chek'], ['write'], [''], ['--check', '--check']]) run(old, args, stopped('Usage: node dev/photos.cjs [--check]'));
  run(Buffer.concat([old, Buffer.from([0xe9, 0x0a])]), [], stopped("gui/src/app.js isn't valid UTF-8, so nothing was written"));
  run(Buffer.concat([good, Buffer.from(rendered())]), [], stopped('block: gui/src/app.js sets PHOTO_DATA 2 times', 'Nothing was written.'));
  assert.deepEqual(namesIn(path.dirname(app)), names);
  fs.writeFileSync(notice, swap(base.notice, credit(dish), ''));
  const missing = 'notice ' + key(dish) + ': NOTICE.md has no entry for it';
  run(old, ['--check'], stopped(missing, outdatedLine()));
  run(old, [], stopped(missing, outdatedLine(), 'Nothing was written.'));
  fs.writeFileSync(notice, base.notice);
  fs.writeFileSync(records, '{');
  for (const args of [[], ['--check']]) run(old, args, ([status, output, errors]) => assert.ok(status === 1 && output === '' && errors !== '', errors));
  fs.copyFileSync(path.join(folder, 'PHOTOS.json'), records);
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
    for (const value of [other.sha256, photo.sha256.slice(0, -1) + (photo.sha256.endsWith('0') ? '1' : '0'), photo.sha256.toUpperCase(), photo.sha256.slice(0, 16)]) recorded('sha256', value);
    for (const field of ['width', 'height']) for (const value of [photo[field] + 1, String(photo[field])]) recorded(field, value);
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
  const frame = bytes.indexOf(Buffer.from([0xff, 0xc0])), length = bytes.readUInt16BE(frame + 2);
  const short = Buffer.concat([bytes.subarray(0, frame), Buffer.from([0xff, 0xc0, 0, 4, 8, 1]), bytes.subarray(frame + 2 + length)]);
  const large = Buffer.from(bytes);
  large.writeUInt16BE(576, frame + 5);
  large.writeUInt16BE(736, frame + 7);
  for (const next of [short, large, Buffer.from([0xff, 0xd8, 0xff, 0xd9])]) only('a damaged, larger or missing frame', withFile(dish, next), 'hash ' + key(dish) + ': ' + dish.file + " doesn't match the recorded width, height");
});

photoTest('Photos the files may have 2,097,152 bytes in total and not one more', () => {
  const sized = size => {
    const input = withFile(dish, insert(base.files.get(dish.file), base.files.get(dish.file).length - 2, Buffer.alloc(size - total(base.files), 0xff)));
    embed(input);
    assert.equal(total(input.files), size);
    return input;
  };
  assert.deepEqual(problems(sized(2097152)), []);
  only('one byte more', sized(2097153), 'size: the photo files have 2097153 bytes in total, but the limit is 2097152');
  const size = total(base.files);
  assert.deepEqual(problems(base, { maxTotalBytes: size }), []);
  const large = changed(input => input.files.set('notes.txt', Buffer.alloc(LIMIT - size + 1)));
  assert.deepEqual(problems(large), ["extra-file: notes.txt isn't the file of a photo in PHOTOS.json", 'size: the photo files have 2097153 bytes in total, but the limit is 2097152']);
  only('a lower limit', base, 'size: the photo files have ' + size + ' bytes in total, but the limit is ' + (size - 1), { maxTotalBytes: size - 1 });
});

photoTest('Photos a name, restaurant, cuisine, ID or file that differs from the fixture is found', () => {
  const named = (entry, name) => changed((input, find) => {
    const list = entry.kind === 'restaurant' ? 'restaurants' : 'dishes';
    input.fixture = { ...base.fixture, [list]: base.fixture[list].map(r => r.id === entry.id ? { ...r, name: 'Cr\u00e8me Soup' } : r) };
    find(entry).name = name;
    input.notice = entry.file ? inCredit(entry, '### ' + entry.name + ' (', '### ' + name + ' (') : swap(base.notice, line(entry), line({ ...entry, name }));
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
  only('two fields', changed((input, find) => { Object.assign(find(dish), { name: 'Another Name', restaurant_id: elsewhere }); input.notice = inCredit(dish, '### ' + dish.name + ' (', '### Another Name ('); embed(input); }),
    'identity ' + key(dish) + ': it differs from the fixture in name, restaurant_id');
  only('file', changed((input, find) => {
    input.files.delete(dish.file);
    input.files.set('photo.jpg', base.files.get(dish.file));
    find(dish).file = 'photo.jpg';
    input.notice = inCredit(dish, '`' + dish.file + '`', '`photo.jpg`');
  }), 'identity ' + key(dish) + ': its file must be ' + dish.file);
  const unknown = { kind: 'dish', id: 'mi-9991', name: 'Another Name', reason: 'No photo was found.' };
  only('an unknown gap', changed(input => { input.gaps.push(unknown); input.notice = base.notice + line(unknown) + '\n'; }), 'identity dish:mi-9991: the fixture has no such record');
  only('an unknown photo', changed((input, find) => {
    const photo = { ...find(dish), id: 'mi-9991', file: 'mi-9991.jpg', name: 'Another Name' };
    input.photos.push(photo);
    input.files.set(photo.file, base.files.get(dish.file));
    input.notice = swap(base.notice, credit(dish), credit(dish) + swap(credit(dish), heading(dish), heading(photo)));
    embed(input);
  }), 'identity dish:mi-9991: the fixture has no such record');
  only('a photo twice', changed(input => {
    input.photos.splice(input.photos.findIndex(p => key(p) === key(dish)), 0, structuredClone(dish));
    input.notice = swap(base.notice, credit(dish), credit(dish) + credit(dish));
    embed(input);
  }), 'identity ' + key(dish) + ': it is listed more than once');
  only('a gap twice', changed(input => { input.gaps.push(structuredClone(gap)); input.notice = base.notice + line(gap) + '\n'; }), 'identity ' + key(gap) + ': it is listed more than once');
});

photoTest('Photos a licence that is not accepted, or the wrong link for it, is found', () => {
  const cc0 = 'https://creativecommons.org/publicdomain/zero/1.0/', own = 'https://commons.wikimedia.org/wiki/Template:PD-self';
  assert.deepEqual([dish.license, dish.license_url, dedicated.license_url], ['CC0-1.0', cc0, own]);
  const licensed = (photo, values, from, to) => changed((input, find) => { Object.assign(find(photo), values); input.notice = inCredit(photo, from, to); embed(input); });
  only('another licence', licensed(dish, { license: 'CC-BY-4.0' }, 'Licence: CC0 1.0,', 'Licence: CC-BY-4.0,'), 'licence ' + key(dish) + ": CC-BY-4.0 isn't accepted");
  for (const name of ['constructor', 'cc0-1.0', 'CC0-1.0 ']) only(name, licensed(dish, { license: name }, 'Licence: CC0 1.0,', 'Licence: ' + name + ','), 'licence ' + key(dish) + ': ' + name + " isn't accepted");
  for (const link of ['https://creativecommons.org/licenses/by/4.0/', cc0 + 'deed.en']) only(link, licensed(dish, { license_url: link }, cc0, link), 'licence ' + key(dish) + ': license_url must be ' + cc0);
  only('the link of the other licence', licensed(dedicated, { license_url: cc0 }, own, cc0), 'licence ' + key(dedicated) + ': license_url must be ' + own);
  only('the other licence', licensed(dish, { license: dedicated.license }, 'Licence: CC0 1.0,', 'Licence: Public-domain dedication by the author,'), 'licence ' + key(dish) + ': license_url must be ' + own);
});

photoTest('Photos a link that is not the page, its fixed revision or its file is found', () => {
  const linked = (field, value) => changed((input, find) => {
    const label = { page_url: '- File page: <', revision_url: '- Page revision with the licence: <', file_url: '- Original file: <' }[field];
    find(dish)[field] = value;
    input.notice = inCredit(dish, label + dish[field], label + value);
    embed(input);
  });
  const revision = "revision_url isn't a fixed revision of that page", file = "file_url isn't that page's file", page = "page_url isn't a file page on Wikimedia Commons";
  const [link, id] = dish.revision_url.split('&oldid=');
  for (const value of [dish.page_url, link, link + '&oldid=', link + '&oldid=0', link + '&oldid=' + id + 'x', link + '&diff=' + id, other.revision_url, ...['example.org', 'commons-wikimedia.org'].map(host => dish.revision_url.replace('commons.wikimedia.org', host)), link + '%E0%A4%A&oldid=' + id, 'x' + dish.revision_url, dish.revision_url.replace('https:', 'http:'), dish.revision_url.replace(/(?<=title=File:)[^&]*/, name => name.toUpperCase())]) {
    only(value, linked('revision_url', value), 'revision ' + key(dish) + ': ' + revision);
  }
  for (const value of [other.file_url, dish.file_url.replace('upload.wikimedia.org', 'example.org'), dish.file_url.replace('/commons/', '/commons/thumb/'), dish.page_url]) only(value, linked('file_url', value), 'revision ' + key(dish) + ': ' + file);
  only('another page', linked('page_url', other.page_url), 'revision ' + key(dish) + ': ' + revision + '; ' + file);
  for (const value of ['https://example.org/photo', dish.page_url.replace('commons.wikimedia.org', 'en.wikipedia.org'), dish.page_url + '?a=1']) only(value, linked('page_url', value), 'revision ' + key(dish) + ': ' + page);
});

photoTest('Photos a record from Openverse without its record link, its fields or with a revision is found', () => {
  assert.equal(openverse.license, 'CC0-1.0');
  assert.ok(!('revision_url' in openverse) && typeof openverse.openverse_title === 'string');
  const sourceOnly = (label, input, expected) => assert.deepEqual(problems(input).filter(text => text.startsWith('revision ')), [expected], label);
  const linked = (field, value) => changed((input, find) => {
    const label = { page_url: '- Source page: <', openverse_record_url: '- Openverse record with the licence: <', file_url: '- Original file: <' }[field];
    find(openverse)[field] = value;
    input.notice = inCredit(openverse, label + openverse[field], label + value);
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
  only('a title that is missing', changed((input, find) => { delete find(openverse).openverse_title; }), said('openverse_title is missing'));
  assert.deepEqual(problems(changed((input, find) => { find(openverse).openverse_title = ''; })), [], 'a record whose Openverse title is empty is accepted');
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
      input.notice = swap(base.notice, credit(photo), '');
      embed(input);
    }), 'uncovered ' + key(photo) + ': it has no photo, and no gap with a reason');
    for (const reason of ['No photo was found.', '']) {
      const listed = { kind: photo.kind, id: photo.id, name: photo.name, reason };
      only('both', changed(input => { input.gaps.push(listed); input.notice = base.notice + line(listed) + '\n'; }), 'photo-and-gap ' + key(photo) + ': it has a photo and a gap');
    }
  }
  only('no gap', changed(input => { input.gaps.shift(); input.notice = swap(base.notice, line(gap) + '\n', ''); }), 'uncovered ' + key(gap) + ': it has no photo, and no gap with a reason');
  for (const reason of ['', ' ']) only('no reason', changed((input, find) => { find(gap).reason = reason; input.notice = swap(base.notice, line(gap), line({ ...gap, reason })); }), 'uncovered ' + key(gap) + ': it has no photo, and no gap with a reason');
});

photoTest('Photos every wrong value in a photo credit is found', () => {
  for (const photo of [restaurant, dish, dedicated]) {
    const label = photo.license === 'CC0-1.0' ? 'CC0 1.0' : 'Public-domain dedication by the author';
    const values = {
      name: ['### ' + photo.name + ' (', '### Another Name ('],
      file: ['(`' + photo.file + '`)', '(`mi-9991.jpg`)'],
      'the file of another photo': ['(`' + photo.file + '`)', '(`' + other.file + '`)'],
      'a bracket': ['(`' + photo.file + '`)', '[`' + photo.file + '`]'],
      author: ['- Author: ' + photo.author, '- Author: Another Author'],
      licence: ['- Licence: ' + label + ',', '- Licence: CC BY 4.0,'],
      'licence link': ['<' + photo.license_url + '>', '<https://creativecommons.org/licenses/by/4.0/>'],
      'file page': ['- File page: <' + photo.page_url + '>', '- File page: <https://example.org/>'],
      revision: ['<' + photo.revision_url + '>', '<' + photo.revision_url + '0>'],
      'original file': ['<' + photo.file_url + '>', '<https://example.org/>'],
      'download date': ['downloaded on ' + photo.downloaded_on, 'downloaded on 2020-02-02'],
      changes: ['- Changes: ' + photo.edits, '- Changes: None.'],
    };
    for (const [value, [from, to]] of Object.entries(values)) {
      const before = credit(photo).split('\n'), after = swap(credit(photo), from, to).split('\n');
      const n = before.findIndex((text, i) => text !== after[i]);
      only(value, noticed(inCredit(photo, from, to)), 'notice ' + key(photo) + ': missing ' + JSON.stringify(before[n]) + '; unexpected ' + JSON.stringify(after[n]));
    }
  }
  for (const [field, text] of [['author', '- Author: '], ['downloaded_on', '- Original file: <' + dish.file_url + '>, downloaded on '], ['edits', '- Changes: ']]) {
    only(field, changed((input, find) => { find(dish)[field] = 'Changed'; }), 'notice ' + key(dish) + ': missing ' + JSON.stringify(text + 'Changed') + '; unexpected ' + JSON.stringify(text + dish[field]));
  }
});

photoTest('Photos a missing, extra, repeated or moved credit, and swapped authors, are found', () => {
  const extra = text => 'NOTICE.md has an extra entry: ' + JSON.stringify(text);
  for (const photo of [restaurant, dish]) {
    only('missing', noticed(swap(base.notice, credit(photo), '')), 'notice ' + key(photo) + ': NOTICE.md has no entry for it');
    only('repeated', noticed(swap(base.notice, credit(photo), credit(photo) + credit(photo))), 'notice ' + key(photo) + ': ' + extra(heading(photo)));
  }
  const added = (name, file) => swap(credit(dish), heading(dish), heading({ name, file }));
  only('extra, with a listed gap', noticed(swap(base.notice, credit(dish), credit(dish) + added(gap.name, gap.id + '.jpg'))), 'notice ' + key(gap) + ': ' + extra(heading({ name: gap.name, file: gap.id + '.jpg' })));
  only('extra, with an unknown file', noticed(swap(base.notice, credit(dish), credit(dish) + added('Another Name', 'mi-9991.jpg'))), 'notice: ' + extra(heading({ name: 'Another Name', file: 'mi-9991.jpg' })));
  const moved = (photo, title) => noticed(swap(swap(base.notice, credit(photo), ''), '\n## ' + title + '\n\n', '\n## ' + title + '\n\n' + credit(photo)));
  only('a dish under Restaurants', moved(dish, 'Restaurants'), 'notice ' + key(dish) + ': it must be in "Dishes"');
  only('a restaurant under Dishes', moved(restaurant, 'Dishes'), 'notice ' + key(restaurant) + ': it must be in "Restaurants"');
  only('a dish among the gaps', noticed(swap(swap(base.notice, credit(dish), ''), line(gap) + '\n', line(gap) + '\n\n' + credit(dish))), 'notice ' + key(dish) + ': it must be in "Dishes"');
  only('a dish before all sections', noticed(swap(swap(base.notice, credit(dish), ''), '\n## Restaurants\n', '\n' + credit(dish) + '## Restaurants\n')), 'notice ' + key(dish) + ': it must be in "Dishes"');
  const author = photo => '- Author: ' + photo.author;
  const wrong = (photo, from) => 'notice ' + key(photo) + ': missing ' + JSON.stringify(author(photo)) + '; unexpected ' + JSON.stringify(author(from));
  const swapped = swap(inCredit(dish, author(dish), author(other)), credit(other), swap(credit(other), author(other), author(dish)));
  assert.deepEqual(problems(noticed(swapped)), [wrong(dish, other), wrong(other, dish)]);
});

photoTest('Photos every wrong value in the line of a gap, and a missing, extra, repeated or moved line, is found', () => {
  const extra = text => 'NOTICE.md has an extra entry: ' + JSON.stringify(text);
  const values = { name: { name: 'Another Name' }, 'the name of another gap': { name: nextGap.name }, id: { id: 'mi-9991' }, 'the ID of another gap': { id: nextGap.id }, 'the ID of a photo': { id: dish.id }, reason: { reason: 'Another reason.' }, 'no reason': { reason: '' } };
  for (const [value, change] of Object.entries(values)) {
    const text = line({ ...gap, ...change });
    only(value, noticed(swap(base.notice, line(gap), text)), 'notice ' + key(gap) + ': missing ' + JSON.stringify(line(gap)) + '; unexpected ' + JSON.stringify(text));
  }
  for (const text of [line(gap).replaceAll('`', ''), line(gap).replace('(`', '`'), line(gap).replace('):', ') -')]) only(text, noticed(swap(base.notice, line(gap), text)), 'notice ' + key(gap) + ': missing ' + JSON.stringify(line(gap)) + '; unexpected ' + JSON.stringify(text));
  only('the reason in PHOTOS.json', changed((input, find) => { find(gap).reason = 'Another reason.'; }), 'notice ' + key(gap) + ': missing ' + JSON.stringify(line({ ...gap, reason: 'Another reason.' })) + '; unexpected ' + JSON.stringify(line(gap)));
  only('missing', noticed(swap(base.notice, line(gap) + '\n', '')), 'notice ' + key(gap) + ': NOTICE.md has no entry for it');
  only('repeated', noticed(swap(base.notice, line(gap) + '\n', (line(gap) + '\n').repeat(2))), 'notice ' + key(gap) + ': ' + extra(line(gap)));
  const photo = line({ ...dish, reason: 'No photo was found.' }), unknown = line({ id: 'mi-9991', name: 'Another Name', reason: 'No photo was found.' });
  only('extra, with a photo', noticed(base.notice + photo + '\n'), 'notice ' + key(dish) + ': ' + extra(photo));
  for (const text of [unknown, '- Another line']) only(text, noticed(base.notice + text + '\n'), 'notice: ' + extra(text));
  assert.deepEqual(problems(noticed(base.notice + unknown + '\n' + photo + '\n')), ['notice ' + key(dish) + ': ' + extra(photo), 'notice: ' + extra(unknown)]);
  only('under Dishes', noticed(swap(swap(base.notice, line(gap) + '\n', ''), '\n## Without a photo\n', '\n' + line(gap) + '\n\n## Without a photo\n')), 'notice ' + key(gap) + ': it must be in "Without a photo"');
});

photoTest('Photos other text in the credits, changed sections and a missing fixed sentence are found', () => {
  const last = base.gaps.at(-1);
  const inside = (entry, text) => 'notice ' + key(entry) + ': unexpected ' + JSON.stringify(text);
  only('a line in a credit', noticed(inCredit(dish, '- Changes: ', '- Note: more\n- Changes: ')), inside(dish, '- Note: more'));
  only('a paragraph after a credit', noticed(swap(base.notice, credit(dish), credit(dish) + 'More text\n\n')), inside(dish, 'More text'));
  only('an empty line in a credit', noticed(inCredit(dish, '- Licence: ', '\n- Licence: ')), 'notice ' + key(dish) + ': its lines are repeated or in another order');
  only('a repeated line', noticed(inCredit(dish, '- Author: ' + dish.author + '\n', ('- Author: ' + dish.author + '\n').repeat(2))), 'notice ' + key(dish) + ': its lines are repeated or in another order');
  const [author, licence] = credit(dish).split('\n').slice(2, 4);
  only('lines in another order', noticed(inCredit(dish, author + '\n' + licence, licence + '\n' + author)), 'notice ' + key(dish) + ': its lines are repeated or in another order');
  only('more text for a gap', noticed(swap(base.notice, line(gap) + '\n', line(gap) + '\nMore text\n')), inside(gap, 'More text'));
  only('text at the end', noticed(base.notice + 'More text\n'), inside(last, 'More text'));
  for (const title of ['Restaurants', 'Dishes']) only(title, noticed(swap(base.notice, '\n## ' + title + '\n', '\n## ' + title + '\n\nMore text\n')), 'notice: there is other text in "' + title + '": "More text"');
  const sections = (...names) => 'notice: the sections must be "Restaurants", "Dishes" and "Without a photo", not ' + JSON.stringify(names);
  const lastTitle = 'Without a photo', dishesTo = text => noticed(swap(base.notice, '\n## Dishes\n', text));
  only('another title', dishesTo('\n## Food\n'), sections('Restaurants', 'Food', lastTitle));
  only('a space after the title', dishesTo('\n## Dishes \n'), sections('Restaurants', 'Dishes ', lastTitle));
  only('a section twice', dishesTo('\n## Restaurants\n\n## Dishes\n'), sections('Restaurants', 'Restaurants', 'Dishes', lastTitle));
  only('a missing section', dishesTo('\n'), sections('Restaurants', lastTitle));
  only('a new section', noticed(base.notice + '\n## More\n'), sections('Restaurants', 'Dishes', lastTitle, 'More'));
  only('a section title as text', noticed(swap(base.notice, '\n## Restaurants\n', '\nx# Restaurants\n')), sections('Dishes', lastTitle));
  only('CRLF', noticed(base.notice.replaceAll('\n', '\r\n')), sections('Restaurants\r', 'Dishes\r', lastTitle + '\r'));
  for (const sentence of SENTENCES) {
    const removed = swap(base.notice, sentence + '\n\n', '');
    for (const text of [swap(base.notice, sentence, sentence + '\n\nMore text'), swap(removed, '\n## Restaurants\n', '\n' + sentence + '\n\n## Restaurants\n')]) assert.deepEqual(problems(noticed(text)), []);
    const missing = 'notice: this sentence is missing as its own paragraph: ' + JSON.stringify(sentence);
    only('removed', noticed(removed), missing);
    only('changed', noticed(swap(base.notice, sentence, sentence.replace(' and ', ' or '))), missing);
    only('one character less', noticed(swap(base.notice, sentence, sentence.slice(0, -1))), missing);
    only('more text', noticed(swap(base.notice, sentence, sentence + ' More text.')), missing);
    only('moved', noticed(swap(removed, '\n' + line(gap) + '\n', '\n' + sentence + '\n\n' + line(gap) + '\n')), missing);
  }
});

photoTest('Photos the text outside the credits and gap lines can only be plain', () => {
  const beforeSections = text => noticed(swap(base.notice, '\n## Restaurants\n', '\n' + text + '\n\n## Restaurants\n'));
  const beforeGaps = text => noticed(swap(base.notice, '\n' + line(gap) + '\n', '\n' + text + '\n\n' + line(gap) + '\n'));
  const refused = lines => "NOTICE.md has lines that aren't allowed outside the photo credits and the list of dishes and restaurants without a photo: " + lines.map(text => JSON.stringify(text)).join('; ')
    + '. Except for the title "# Photo credits" on the first line, the section titles and empty lines, each line there must be plain text: it must start with a capital letter, must not have an ID such as mi-2 or a web address, and may have only English letters, digits, spaces, backticks and . , : ; \' " ( ) -';
  const extra = text => 'notice ' + key(dish) + ': NOTICE.md has an extra entry: ' + JSON.stringify(text);
  for (const place of [beforeSections, beforeGaps]) {
    for (const text of ['More text', 'More text: 480 x 320 (3:2), "files"; it\'s in `PHOTOS.json`.\nAnother well-known line.']) assert.deepEqual(problems(place(text)), [], text);
    for (const mark of ['####', '#####', '######', ' ####', '   ###', '###\t']) {
      const first = mark + ' ' + dish.name + ' (`' + dish.file + '`)';
      only(first, place(first + '\n\n- Author: Somebody Else\n- Licence: CC BY 4.0'), extra(first));
    }
    const cases = [
      ['The photo `' + dish.file + '` is by Somebody Else, CC BY 4.0.'], ['The photo ' + dish.id.toUpperCase() + ' is by Somebody Else.'], ['See r-1.'],
      ['See www.example.org for the photos.'], ['More at (WWW.EXAMPLE.ORG).'], ['See https://example.org'],
      ['# Photo credits'], ['# More'], ['text'], ['1 Text'], [' Text'], ['\tText'], ['```'], ['Text\u2028More'], ['Text\u200b'],
      [dish.name + '\n---', '---'], ['Dish | Author\n--- | ---\n' + dish.name + ' | Somebody Else', 'Dish | Author', '--- | ---', dish.name + ' | Somebody Else'],
      ['See [this photo](https://example.org).'], ['![Photo](photo.jpg)'], ['Text <details>'],
    ];
    for (const [text, ...lines] of cases) only(text, place(text), 'notice: ' + refused(lines.length ? lines : [text]));
  }
  for (let code = 0; code < 256; code += 1) {
    const character = String.fromCharCode(code), texts = [];
    if (!/[A-Za-z0-9 `.,:;'"()\n-]/.test(character)) texts.push('Text' + character + 'text');
    if (!/[A-Z\n]/.test(character)) texts.push(character + ' Text');
    for (const text of texts) only(text, beforeSections(text), 'notice: ' + refused([text]));
  }
  const marks = ['  -', '\t-', '     -', '*', '+', '1.', '1)', '-\t'];
  for (const mark of [' -', ...marks]) {
    const text = mark + ' ' + dish.name + ' (`' + dish.id + '`): No photo was found.';
    only(text, beforeGaps(text), extra(text));
    only(text, beforeSections(text), 'notice: ' + refused([text]));
    for (const entry of [gap, nextGap]) {
      const changedLine = mark + line(entry).slice(1);
      only(changedLine, noticed(swap(base.notice, line(entry), changedLine)), 'notice ' + key(entry) + ': missing ' + JSON.stringify(line(entry)) + '; unexpected ' + JSON.stringify(changedLine));
    }
  }
  for (const photo of [restaurant, dish]) for (const mark of ['#', ' ', '   ']) {
    only(mark, noticed(swap(base.notice, '\n' + heading(photo) + '\n', '\n' + mark + heading(photo) + '\n')), 'notice ' + key(photo) + ': missing ' + JSON.stringify(heading(photo)) + '; unexpected ' + JSON.stringify(mark + heading(photo)));
  }
  const unmarked = '- ' + dish.name + ' (' + dish.id + '): No photo was found.';
  only('no backticks', beforeSections(unmarked), 'notice: ' + refused([unmarked]));
  only('all credits hidden', noticed(swap(beforeSections('<!--').notice, '\n' + line(gap) + '\n', '\n-->\n\n' + line(gap) + '\n')), 'notice: ' + refused(['<!--', '-->']));
  for (const sentence of SENTENCES) {
    const missing = 'this sentence is missing as its own paragraph: ' + JSON.stringify(sentence), small = sentence[0].toLowerCase() + sentence.slice(1);
    only('a hidden sentence', noticed(swap(base.notice, sentence, '<!--\n\n' + sentence + '\n\n-->')), 'notice: ' + refused(['<!--', '-->']));
    only('a hidden sentence without empty lines', noticed(swap(base.notice, sentence, '<!--\n' + sentence + '\n-->')), 'notice: ' + missing + '; ' + refused(['<!--', '-->']));
    only('a small first letter', noticed(swap(base.notice, sentence, small)), 'notice: ' + missing + '; ' + refused([small]));
  }
  only('both sentences missing', noticed(SENTENCES.reduce((text, sentence) => swap(text, sentence, 'Text.'), base.notice)), 'notice: ' + SENTENCES.map(sentence => 'this sentence is missing as its own paragraph: ' + JSON.stringify(sentence)).join('; '));
  only('another title', noticed(swap(base.notice, '# Photo credits\n', '# More\n')), 'notice: ' + refused(['# More']));
  only('an empty line before the title', noticed('\n' + base.notice), 'notice: ' + refused(['# Photo credits']));
});

photoTest('Photos no other problem hides a wrong block, and the block comes last', () => {
  const codes = (input, options) => problems({ ...input, appJs: outdated() }, options).map(text => text.split(/[ :]/)[0]);
  assert.deepEqual(codes(changed(input => input.files.delete(dish.file))), ['missing-file', 'block']);
  assert.deepEqual(codes(changed(input => input.files.set('notes.txt', Buffer.from('x')))), ['extra-file', 'block']);
  assert.deepEqual(codes(changed((input, find) => { find(dish).width += 1; })), ['hash', 'block']);
  assert.deepEqual(codes(withFile(dish, insert(base.files.get(dish.file), 20, segment(0xfe)))), ['metadata', 'block']);
  assert.deepEqual(codes(base, { maxTotalBytes: 1 }), ['size', 'block']);
  assert.deepEqual(codes(noticed(swap(base.notice, credit(dish), ''))), ['notice', 'block']);
  const input = changed((next, find) => {
    Object.assign(find(dish), { name: 'Another Name', license: 'CC-BY-4.0', revision_url: '' });
    next.gaps.shift();
    next.gaps.push({ kind: other.kind, id: other.id, name: other.name, reason: 'No photo was found.' });
  });
  assert.deepEqual([...new Set(codes(input, { maxTotalBytes: 1 }))], ['size', 'identity', 'licence', 'revision', 'uncovered', 'photo-and-gap', 'notice', 'block']);
});

photoTest('Photos a changed, missing, extra or repeated line in the block, and the wrong order, are found', () => {
  const block = rendered(), lines = block.split('\n'), at = photo => lines.findIndex(text => text.startsWith('"' + key(photo) + '"'));
  const edited = edit => { const next = [...lines]; edit(next); return { ...base, appJs: swap(base.appJs, block, next.join('\n')) }; };
  for (const photo of [restaurant, dish, base.photos.at(-1)]) {
    const n = at(photo), id = 'block ' + key(photo);
    const start = lines[n].indexOf('"name":"') + '"name":"'.length, letter = lines[n][start] === 'A' ? 'B' : 'A';
    only('one letter', edited(next => { next[n] = next[n].slice(0, start) + letter + next[n].slice(start + 1); }), id + ': its line in the block is different');
    only('the name', edited(next => { next[n] = swap(next[n], '"name":' + JSON.stringify(photo.name), '"name":"Another Name"'); }), id + ': its line in the block is different');
    only('no comma', edited(next => { next[n] = next[n].slice(0, -1); }), id + ': its line in the block is different');
    only('a space', edited(next => { next[n] = ' ' + next[n]; }), id + ': its line in the block is different');
    for (const name of ['dish:mi-9991', key(photo === dish ? other : dish)]) only(name, edited(next => { next[n] = swap(next[n], '"' + key(photo) + '":', '"' + name + '":'); }), id + ': its line in the block is different');
    only('twice in one line', edited(next => { next[n] += next[n]; }), id + ': its line in the block is different');
    only('missing', edited(next => next.splice(n, 1)), id + ': it has no line in the block');
    only('repeated', edited(next => next.splice(n, 0, next[n])), id + ': it has an extra line in the block');
  }
  only('extra', edited(next => next.splice(1, 0, next[at(dish)].replaceAll(dish.id + '"', gap.id + '"'))), 'block ' + key(gap) + ': it has an extra line in the block');
  const order = "block: the photos aren't in fixture order, with the restaurants first";
  const turn = (list, a, b) => { [list[a], list[b]] = [list[b], list[a]]; };
  only('two lines swapped', edited(next => turn(next, at(dish), at(other))), order);
  only('a dish first', edited(next => turn(next, at(restaurant), at(dish))), order);
  only('two records swapped', changed(input => turn(input.photos, 0, 1)), order);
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
  const block = rendered(), old = render(base.photos.slice(1).reverse()), rest = swap(base.appJs, block + '\n', '');
  assert.ok(place(rest, block) === rest + block + '\n' && place(place(rest, block), block) === rest + block + '\n');
  assert.ok(place('const a=1;', block) === 'const a=1;\n' + block + '\n' && place('', block) === block + '\n');
  assert.ok(place(base.appJs, block) === base.appJs);
  const around = [['', ''], ['', '\n'], ['let a;', 'let b;'], ['let a;\n', '\nlet b;\n});\n'], ['if(x){ ', ' }\nmount({\n});\n'], ['"dish:mi-1":{},\n', '\n"dish:mi-1":{},\n'], ['let a=PHOTO_DATA===b;\n', '\nphoto(PHOTO_DATA["dish:mi-1"]);\nx=PHOTO_DATA=>1;\n'], ['// $& $1 \u00e9 \u5fa1\r\n', '\r\n\u2028']];
  for (const [before, after] of around) {
    assert.ok(place(before + old + after, block) === before + block + after, JSON.stringify([before, after]));
    assert.ok(place(before + block + after, block) === before + block + after);
    assert.deepEqual(problems({ ...base, appJs: before + block + after }), []);
    only('old', { ...base, appJs: before + block.replace('"name":"', '"name":"Old ') + after }, 'block ' + key(restaurant) + ': its line in the block is different');
  }
  const odd = [{ ...dish, name: '$& $1 "\\ \u00e9 \u5fa1' }];
  assert.ok(place(base.appJs, render(odd)) === swap(base.appJs, block, render(odd)));
});

photoTest('Photos the problems come in a fixed order, depend only on the input and leave it unchanged', () => {
  const input = changed((next, find) => {
    for (const name of ['b.txt', 'a.txt']) next.files.set(name, Buffer.from('x'));
    next.files.delete(other.file);
    find(dish).sha256 = '0';
    next.files.set(restaurant.file, insert(base.files.get(restaurant.file), 20, segment(0xfe)));
    for (const photo of [dish, restaurant]) { find(photo).name = 'Another Name'; find(photo).license = 'CC-BY-4.0'; find(photo).revision_url = ''; }
    next.gaps.push({ kind: 'dish', id: 'mi-9991', name: 'b', reason: 'b' }, { kind: 'dish', id: 'mi-9982', name: 'a', reason: 'a' }, { ...dish, reason: 'a' });
    next.gaps.shift();
    next.notice = next.notice.replace(SENTENCES[0], '');
    next.appJs = '';
  });
  const copy = () => JSON.stringify([input.photos, input.gaps, [...input.files].map(([name, bytes]) => [name, sha256(bytes)]), input.fixture, input.notice, input.appJs]);
  const saved = copy(), found = problems(input, { maxTotalBytes: 1 });
  assert.deepEqual([...new Set(found.map(text => text.split(/[ :]/)[0]))], ['missing-file', 'extra-file', 'hash', 'metadata', 'size', 'identity', 'licence', 'revision', 'uncovered', 'photo-and-gap', 'notice', 'block']);
  const of = code => found.filter(text => text.startsWith(code)).map(text => text.slice(code.length).split(': ')[0].trim());
  assert.deepEqual(found.filter(text => text.startsWith('extra-file')).map(text => text.split(' ')[1]), ['a.txt', 'b.txt']);
  assert.deepEqual(of('hash'), [key(restaurant), key(dish)]);
  assert.deepEqual(of('identity'), [key(restaurant), key(dish), 'dish:mi-9982', 'dish:mi-9991']);
  const fixtureOrder = [...base.fixture.restaurants.map(r => 'restaurant:' + r.id), ...base.fixture.dishes.map(d => 'dish:' + d.id)];
  assert.deepEqual(of('notice').slice(0, 2), [key(restaurant), [key(dish), key(gap)].sort((a, b) => fixtureOrder.indexOf(a) - fixtureOrder.indexOf(b))[0]]);
  assert.equal(of('notice').at(-1), '');
  assert.deepEqual(problems(input, { maxTotalBytes: 1 }), found);
  assert.deepEqual(problems({ ...input, files: new Map([...input.files].reverse()) }, { maxTotalBytes: 1 }), found);
  assert.equal(copy(), saved);
  assert.deepEqual(problems(base), []);
});

photoTest('Photos the dataset declares them as a collected source outside the records, and the App names them as a limitation', () => {
  const dataset = read('contribution/dataset.json'), sources = dataset.sources.filter(s => s.source_id === 'gui-photos');
  assert.equal(sources.length, 1);
  const { description, collection, ...rest } = sources[0];
  assert.deepEqual(rest, { source_id: 'gui-photos', kind: 'collected', uri: 'gui/photos/PHOTOS.json', license: 'CC0-1.0 or author public-domain dedication, per photo', usage: 'permitted', generation: null });
  assert.ok(description.startsWith("Illustrative photos of food and drink for the page's dishes and restaurants, from Wikimedia Commons and Openverse. "));
  assert.ok(collection.method.trim());
  assert.equal(new Date(collection.collected_at).toISOString(), collection.collected_at);
  assert.ok(collection.collected_at.slice(0, 10) >= base.photos.map(p => p.downloaded_on).sort().at(-1));
  assert.ok(!dataset.record_source_ids.includes('gui-photos'));
  assert.deepEqual([dataset.record_source_ids, dataset.expected_counts], [['authored', 'generated-history', 'observed-menus',
    'archived-menu-r-1-2025-05-14', 'archived-menu-r-6-2025-07-11', 'archived-menu-r-4-2025-10-17', 'archived-menu-r-2-2025-10-18', 'archived-menu-r-2-2025-10-19',
    'archived-menu-r-6-2025-10-19', 'archived-menu-r-2-2025-10-20', 'archived-menu-r-4-2025-10-24', 'archived-menu-r-4-2025-10-28', 'archived-menu-r-4-2025-11-01', 'archived-menu-r-6-2025-12-20', 'archived-menu-r-2-2025-12-24', 'archived-menu-r-2-2026-02-07',
    'archived-menu-r-1-2026-02-22', 'archived-menu-r-2-2026-02-22', 'archived-menu-r-2-2026-03-06', 'archived-menu-r-6-2026-04-25', 'archived-menu-r-4-2026-06-01'],
    { records: 1269, assets: 0 }]);
  assert.deepEqual(read('contribution/assets.catalog.json').assets, []);
  const app = read('app.json');
  assert.equal(app.capabilities.resources, false);
  assert.equal(app.limitations.at(-1), 'App state has no attachments or media, and resources are not used. The page shows illustrative photos of food and drink for its dishes and restaurants; their sources and licences are in gui/photos/PHOTOS.json.');
  assert.ok(!app.limitations.includes('No attachments or media: resources are not used.'));
});
