'use strict';
// Curbline's GUI pictures are real photographs collected from Wikimedia Commons, each under a free licence.
//   gui/public/img/cars/<body>-<colour>.jpg    one photo per vehicle body and paint colour in the data
//   gui/public/img/people/<name>.jpg           one portrait per driver first name and per account person
//   gui/public/img/credits.json                source page, author, licence and changes of every picture
//   gui/public/img/CREDITS.md                  the same credits for people (written from credits.json)
//   gui/src/assets.js                          the index the page reads (written from credits.json)
//
//   node scripts/gui-assets.cjs --from <dir>   import a collection: <dir>/cars/{out/*.jpg,credits.json}
//                                              and <dir>/portraits/{out/*.jpg,credits.json}; the downloaded
//                                              originals stay in <dir>, outside the repository
//   node scripts/gui-assets.cjs                rewrite assets.js and CREDITS.md from credits.json
//   node scripts/gui-assets.cjs --check        fail if a picture, credit or generated file is missing or stale
//
// Every run checks that each picture has a credit with a free licence, that each credit has its file and
// matching bytes, and that every vehicle, driver and account person in the fixtures and packs has a picture.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const pkg = path.resolve(__dirname, '..'), img = path.join(pkg, 'gui/public/img');
const FREE = /^(CC0( 1\.0)?|Public domain|PD.*|CC BY( \d\.\d)?|CC BY-SA( \d\.\d)?( [a-z]{2})?)$/i;
const SIZES = {cars: [480, 240], people: [320, 320]};
const args = process.argv.slice(2), check = args.includes('--check'), from = args.includes('--from') ? args[args.indexOf('--from') + 1] : null;
const fail = m => { console.error('gui-assets: ' + m); process.exit(1); };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const rel = p => path.relative(pkg, p);

function jpegSize(b) {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return null;
}

// What the data needs a picture for.
function needed() {
  const files = [path.join(pkg, 'fixtures/minimal.json'), path.join(pkg, 'fixtures/binding.json')];
  const packs = path.join(pkg, 'examples/packs');
  for (const d of fs.readdirSync(packs)) for (const f of ['seed.json', 'binding.json']) if (fs.existsSync(path.join(packs, d, f))) files.push(path.join(packs, d, f));
  const cars = new Set(), people = new Set();
  const walk = x => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== 'object') return;
    if (typeof x.make_model === 'string' && typeof x.color === 'string') cars.add(`${x.make_model.toLowerCase().replace(/\s+/g, '-')}-${x.color.toLowerCase()}`);
    if (x.driver && typeof x.driver.first_name === 'string') people.add(x.driver.first_name.toLowerCase());
    if (typeof x.person_id === 'string') people.add(x.person_id);
    Object.values(x).forEach(walk);
  };
  for (const f of files) walk(JSON.parse(fs.readFileSync(f, 'utf8')));
  return {cars, people};
}

function importFrom(dir) {
  const pictures = [];
  for (const [kind, sub] of [['cars', 'cars'], ['people', 'portraits']]) {
    const credits = JSON.parse(fs.readFileSync(path.join(dir, sub, 'credits.json'), 'utf8'));
    fs.rmSync(path.join(img, kind), {recursive: true, force: true});
    fs.mkdirSync(path.join(img, kind), {recursive: true});
    for (const c of credits) {
      const src = path.join(dir, sub, 'out', c.key + '.jpg'), file = `${kind}/${c.key}.jpg`;
      if (!fs.existsSync(src)) fail(`${src} is missing`);
      fs.copyFileSync(src, path.join(img, file));
      const [w, h] = SIZES[kind];
      pictures.push({file, key: c.key, description: c.description, source: 'Wikimedia Commons', file_page: c.file_page, original_url: c.original_url,
        author: c.author, license: c.license, license_url: c.license_url, retrieved: c.retrieved,
        changes: `Cropped and resized to ${w} × ${h} px; no other changes.`});
    }
  }
  pictures.sort((a, b) => a.file.localeCompare(b.file));
  for (const p of pictures) p.sha256 = sha(fs.readFileSync(path.join(img, p.file)));
  fs.writeFileSync(path.join(img, 'credits.json'), JSON.stringify({
    note: 'Real photographs from Wikimedia Commons, each under the licence named here. The crops are adaptations of the originals and carry the same licence. The people shown are not the fictional drivers and account members whose names they illustrate.',
    pictures}, null, 1) + '\n');
}

function outputs(credits) {
  const cars = {}, people = {};
  for (const p of credits.pictures) (p.file.startsWith('cars/') ? cars : people)[p.key] = '/img/' + p.file;
  const index = '// Written by scripts/gui-assets.cjs from gui/public/img/credits.json. Pictures the page shows; a name with no picture gets its initial.\n' +
    `export const CARS = ${JSON.stringify(cars, null, 1)};\nexport const PEOPLE = ${JSON.stringify(people, null, 1)};\n`;
  const md = ['# Picture credits', '', credits.note, '',
    '| Picture | Shows | Source | Author | Licence |', '| :-- | :-- | :-- | :-- | :-- |',
    ...credits.pictures.map(p => `| [\`${p.file}\`](${p.file}) | ${p.description.replace(/\|/g, '/')} | [Wikimedia Commons](${p.file_page}) | ${p.author.replace(/\s+/g, ' ').replace(/\|/g, '/')} | ${p.license_url ? `[${p.license}](${p.license_url})` : p.license} |`),
    '', `Retrieved ${[...new Set(credits.pictures.map(p => p.retrieved))].join(', ')}. ${credits.pictures[0].changes}`, ''].join('\n');
  return {[path.join(pkg, 'gui/src/assets.js')]: index, [path.join(img, 'CREDITS.md')]: md};
}

if (from) importFrom(path.resolve(from));
const credits = JSON.parse(fs.readFileSync(path.join(img, 'credits.json'), 'utf8'));
const have = {cars: new Set(), people: new Set()};
for (const p of credits.pictures) {
  const kind = p.file.split('/')[0], f = path.join(img, p.file);
  if (!SIZES[kind]) fail(`${p.file}: unknown folder`);
  for (const k of ['description', 'file_page', 'original_url', 'author', 'license', 'retrieved']) if (!p[k]) fail(`${p.file}: no ${k}`);
  if (!FREE.test(p.license)) fail(`${p.file}: licence "${p.license}" is not CC0, public domain, CC BY or CC BY-SA`);
  if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(p.file_page)) fail(`${p.file}: source is not a Commons file page`);
  if (!fs.existsSync(f)) fail(`${p.file} is missing`);
  const b = fs.readFileSync(f), size = jpegSize(b);
  if (sha(b) !== p.sha256) fail(`${p.file}: bytes differ from credits.json`);
  if (!size || size[0] !== SIZES[kind][0] || size[1] !== SIZES[kind][1]) fail(`${p.file}: expected a ${SIZES[kind].join('x')} JPEG`);
  have[kind].add(p.key);
}
for (const kind of Object.keys(SIZES)) for (const f of fs.readdirSync(path.join(img, kind))) if (!credits.pictures.some(p => p.file === `${kind}/${f}`)) fail(`${kind}/${f} has no credit`);
const shas = credits.pictures.map(p => p.sha256);
if (new Set(shas).size !== shas.length) fail('the same picture is used twice');
const need = needed();
for (const k of need.cars) if (!have.cars.has(k)) fail(`no picture for vehicle ${k}`);
// Keys the page names directly (class pictures, the empty state, the fallback) must exist too.
for (const m of fs.readFileSync(path.join(pkg, 'gui/src/app.js'), 'utf8').matchAll(/(?:car: |CARS\[)'([a-z-]+)'/g)) if (!have.cars.has(m[1])) fail(`gui/src/app.js names car picture ${m[1]}, which does not exist`);
for (const k of need.people) if (!have.people.has(k)) fail(`no portrait for ${k}`);
for (const [f, text] of Object.entries(outputs(credits))) {
  if (check) { if (!fs.existsSync(f) || fs.readFileSync(f, 'utf8') !== text) fail(`${rel(f)} is stale; run node scripts/gui-assets.cjs`); }
  else fs.writeFileSync(f, text);
}
console.log(`${have.cars.size} car photos, ${have.people.size} portraits, all credited${check ? ' (check)' : ''}`);
