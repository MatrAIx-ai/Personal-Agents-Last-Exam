'use strict';
// The page controller the Host serves (gui/src/app.js) is generated from the hand-written source and
// the names of the recipe pictures; it must match them, the pictures are the picture ledger's licensed
// photographs, and they are served from the App's declared static root.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {build, parts, pictures, heroes, TARGET} = require('../scripts/build-controller.cjs');
const root = path.resolve(__dirname, '..');

// Width and height from a baseline or progressive JPEG's start-of-frame segment.
function jpegSize(b) {
  assert.ok(b[0] === 0xff && b[1] === 0xd8, 'a JPEG file');
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const marker = b[i + 1], len = b.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return {height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7)};
    i += 2 + len;
  }
  throw new Error('no frame header');
}

test('gui/src/app.js is generated from gui/src/parts/ and gui/public/pictures (npm run controller:check)', () => {
  assert.equal(fs.readFileSync(path.join(root, TARGET), 'utf8'), build(), TARGET + ' is out of date: run node scripts/build-controller.cjs');
});

test('the pictures are files under the declared static root, served as /pictures/<id>.jpg', () => {
  const gui = require('../contribution/gui.json');
  const web = gui.extensions.find(e => e.namespace === 'pale.web').data;
  assert.equal(web.root, 'gui/public');
  assert.equal(web.public, undefined, 'one published directory');
  // The published directory holds the recipe pictures and the page illustrations (SVG drawings) and nothing else: no page source, document or script.
  const walk = d => fs.readdirSync(d, {withFileTypes: true}).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.relative(path.join(root, web.root), path.join(d, e.name))]);
  const published = walk(path.join(root, web.root));
  assert.deepEqual(published.filter(f => !/^pictures\/(hero\/)?[a-z0-9-]+\.jpg$/.test(f) && !/^illustrations\/[a-z-]+\.svg$/.test(f)), [], 'only pictures and the page illustrations are published');
  // The illustrations are plain drawings: shapes only, no script, link, text or embedded image.
  for (const f of published.filter(x => x.startsWith('illustrations/'))) {
    const svg = fs.readFileSync(path.join(root, web.root, f), 'utf8');
    assert.ok(svg.startsWith('<svg ') && !/<script|<foreignObject|<text|<image|href=|on[a-z]+=|url\(/i.test(svg) && svg.length < 4000, f);
  }
  const controller = fs.readFileSync(path.join(root, TARGET), 'utf8');
  assert.ok(controller.includes("'/pictures/'+id+'.jpg'") && controller.includes("'/pictures/hero/'+id+'.jpg'"), 'the controller names pictures by their path under the root');
  // No picture data is embedded in the controller: no data: URL and no run of base64 text (a recipe photo, an uploaded
  // image). The page may still name base64 as the argument of the image upload tool and preview a chosen file with a
  // blob: URL before it is sent; no picture's bytes are part of the controller's text.
  assert.ok(!/data:image|[A-Za-z0-9+/]{200,}={0,2}/.test(controller), 'no picture data inside the controller');
  for (const p of pictures()) assert.ok(fs.statSync(path.join(root, web.root, 'pictures', p.id + '.jpg')).isFile(), p.id);
});

test('the pictures are the ledger\'s Commons photographs of reference recipes, variants none, and they stay small', () => {
  const pics = pictures(), ids = new Set(pics.map(p => p.id));
  const seed = require('../fixtures/reference.json');
  // Only a photograph whose own licence allows reuse ships (contribution/pictures.json: Wikimedia Commons, public
  // domain, CC0 or CC BY, with author and licence); every other recipe shows the fork-and-knife drawing.
  const ledger = require('../contribution/pictures.json').pictures;
  assert.deepEqual([...ids].sort(), ledger.map(x => x.recipe_id).sort(), 'picture files and the picture ledger agree');
  for (const x of ledger) {
    assert.ok(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(x.file_page) && x.author && /^(CC0|CC BY \d\.\d|Public domain)$/.test(x.licence), x.recipe_id);
    for (const f of x.files) assert.equal(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, f.path))).digest('hex'), f.sha256, f.path);
  }
  // A variant changes what is on the plate, so it never shows its base recipe's picture (it shows the drawing).
  assert.deepEqual(seed.recipes.filter(r => r.variant && ids.has(r.id)).map(r => r.id), [], 'variants with a picture file');
  const unused = pics.filter(p => !seed.recipes.some(r => r.id === p.id)).map(p => p.id);
  assert.deepEqual(unused, [], 'pictures for no recipe');
  let total = 0;
  for (const p of pics) {
    const {width, height} = jpegSize(p.bytes);
    assert.ok(Math.max(width, height) <= 400 && Math.min(width, height) >= 300, `${p.id}: ${width}x${height}`);
    assert.ok(p.bytes.length <= 25000, `${p.id}: ${p.bytes.length} bytes`);
    total += p.bytes.length;
  }
  assert.ok(total <= 1200000, 'pictures together ' + total + ' bytes');
  // The recipe page's larger pictures: squares made from the same originals (never enlarged): 800 px, or the
  // original's shorter side when that is smaller; one for every small picture, at most 130,000 bytes each and
  // 5,200,000 together.
  const originals = new Map(require('../contribution/pictures.json').pictures.map(p => [p.recipe_id, p]));
  let big = 0;
  assert.deepEqual(heroes().map(p => p.id).sort(), [...ids].sort(), 'every picture has its recipe-page size');
  for (const p of heroes()) {
    assert.ok(ids.has(p.id), p.id + ': a large picture without its small one');
    const {width, height} = jpegSize(p.bytes), o = originals.get(p.id).original;
    const side = Math.min(800, o.width, o.height);
    assert.ok(width === side && height === side, `hero ${p.id}: ${width}x${height}, expected ${side}`);
    assert.ok(p.bytes.length <= 130000, `hero ${p.id}: ${p.bytes.length} bytes`);
    big += p.bytes.length;
  }
  assert.ok(big <= 5200000, 'large pictures together ' + big + ' bytes');
});

test('the README states the generated controller\'s size as it is', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  const m = /`gui\/src\/app\.js` is ([\d,]+) bytes/.exec(readme);
  assert.ok(m, 'the README states the size of gui/src/app.js in bytes');
  assert.equal(Number(m[1].replace(/,/g, '')), fs.statSync(path.join(root, TARGET)).size, 'README size of ' + TARGET);
});

test('the controller parts: file names in order, the icon table complete for every icon the parts name, with its notice', () => {
  const all = parts();
  assert.ok(all.length >= 10 && all.every(p => /^\d\d-[a-z0-9-]+\.js$/.test(p.name)), 'parts named NN-name.js');
  assert.equal(new Set(all.map(p => p.name.slice(0, 2))).size, all.length, 'one part per number');
  const icons = all.find(p => p.name === '05-icons.js').text;
  const table = /const ICONS=\{\n([\s\S]*?)\n\};/.exec(icons);
  assert.ok(table, 'the ICONS table');
  const names = new Map(table[1].split('\n').map(line => { const m = /^ '([a-z0-9-]+)':'([MmLlHhVvCcSsQqTtAaZz0-9 .,-]+)',$/.exec(line); assert.ok(m, 'an icon line: ' + line.slice(0, 60)); return [m[1], m[2]]; }));
  assert.ok(names.size >= 60, names.size + ' icons');
  // Every icon a part names (icon('name'), {icon:'name'}, iconName:'name', roundButton('name', ...), starName's three
  // and the heart's two) is in the table.
  const used = new Set();
  for (const p of all) for (const m of p.text.matchAll(/(?:\bicon\(|\bicon:|iconName:|roundButton\(|registerSetting\(\d+,'[^']*',)'([a-z0-9-]+)'/g)) used.add(m[1]);
  for (const n of ['star', 'star-half-full', 'star-outline', 'heart', 'heart-outline', 'dots-vertical']) used.add(n);
  assert.deepEqual([...used].filter(n => !names.has(n)), [], 'icons named but missing from ICONS');
  assert.match(icons, /Material Design Icons \(Pictogrammers\)[\s\S]*7\.4\.47[\s\S]*Apache License 2\.0[\s\S]*THIRD-PARTY-NOTICES\.md/, 'source, version and licence');
  const notices = fs.readFileSync(path.join(root, 'THIRD-PARTY-NOTICES.md'), 'utf8');
  assert.match(notices, /Material Design Icons/); assert.match(notices, /7\.4\.47/);
  assert.match(notices, /Apache License\s+Version 2\.0, January 2004/); assert.match(notices, /END OF TERMS AND CONDITIONS/);
  assert.match(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), /THIRD-PARTY-NOTICES\.md/, 'the README points to the notices');
});

test('no two controller parts declare the same top-level name (the parts are joined into one module)', () => {
  const seen = new Map();
  for (const p of parts()) for (const m of p.text.matchAll(/^(?:async\s+)?(?:function\*?|const|let|class)\s+([A-Za-z_$][\w$]*)/mg)) {
    assert.ok(!seen.has(m[1]), m[1] + ' is declared in ' + seen.get(m[1]) + ' and ' + p.name);
    seen.set(m[1], p.name);
  }
});
