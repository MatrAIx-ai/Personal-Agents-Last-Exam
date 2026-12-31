'use strict';
// Builds the bundled photos from scripts/photo-selection.json (written by scripts/collect-photos.cjs):
//   node scripts/build-photos.cjs --images <image dir> [--download yes] [--sheet <contact sheet.jpg>] [--check yes]
// --download yes fetches each selected file's 500 px Wikimedia Commons rendition into <image dir> as
// <item id>-<slot>.jpg (sequential, at most one request every 1.5 s, descriptive User-Agent; files already there
// are kept; stops on HTTP 429). --sheet writes a labelled contact sheet of the downloaded set (ImageMagick montage).
// Look at every picture on the sheet and list each file that shows identifiable people, an unrelated subject or
// the wrong kind of place in scripts/photo-exclusions.json with the reason; then run scripts/collect-photos.cjs
// again for replacements and download again.
// Build: each image in <image dir> that is still selected and not excluded is center-cropped to 480 x 320 and saved
// as JPEG (quality 55, metadata stripped) to gui/src/photos/<item id>-<slot>.jpg; gui/src/photos/photos.json lists
// per photo what it shows, author, licence, licence URL, Commons source page, original file URL, retrieval date,
// the change made, bytes and sha256. A slot without a photo shows "No photo" in the pages.
// --check yes verifies that every photo in photos.json exists with its recorded sha256 and that no file is repeated.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'gui/src/photos'), MANIFEST = path.join(OUT, 'photos.json');
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

if (args.check === 'yes') {
  const m = JSON.parse(fs.readFileSync(MANIFEST, 'utf8')), seen = new Set(), bad = [];
  let n = 0;
  for (const [id, list] of Object.entries(m.items)) for (const p of list) {
    n++;
    const f = path.join(ROOT, 'gui/src', p.file);
    if (!fs.existsSync(f) || sha(f) !== p.sha256) bad.push(p.file);
    if (seen.has(p.commons_file)) bad.push('repeated ' + p.commons_file);
    if (!p.author || !p.licence || !p.source) bad.push('credit missing ' + id);
    seen.add(p.commons_file);
  }
  const stray = fs.readdirSync(OUT).filter(f => f.endsWith('.jpg') && !Object.values(m.items).some(l => l.some(p => p.file === 'photos/' + f)));
  if (bad.length || stray.length || n !== m.counts.photos) { console.error('Photos do not match photos.json:', [...bad, ...stray.map(f => 'not listed ' + f)].slice(0, 10).join('; ')); process.exit(1); }
  console.log(`Photos match photos.json: ${n} photos.`);
  process.exit(0);
}
if (!args.images) { console.error('usage: node scripts/build-photos.cjs --images <image dir> [--download yes] [--sheet <file.jpg>] | --check yes'); process.exit(2); }
const IMAGES = path.resolve(args.images);
const UA = 'LanternfieldPhotoCollector/1.0 (open-licence photo collection for a simulated stays site)';
const selection = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-selection.json'), 'utf8'));
const excluded = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-exclusions.json'), 'utf8')).files;
const PD_URL = 'https://commons.wikimedia.org/wiki/Commons:Copyright_tags/Public_domain';
const thumbUrl = original => original.replace('/wikipedia/commons/', '/wikipedia/commons/thumb/') + '/500px-' + original.split('/').pop();
const clean = s => (s || '').replace(/\s+/g, ' ').replace(/\s*\(talk\)|\s*\(\s*\)/g, '').trim().slice(0, 120);
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(IMAGES, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
const slotsOf = () => Object.entries(selection.items || {}).flatMap(([id, it]) => it.slots.filter(s => !excluded[s.file]).map(s => ({ id, it, s, name: `${id}-${s.slot}.jpg` })));

(async () => {
  if (args.download === 'yes') {
    for (const { s, name } of slotsOf()) {
      const file = path.join(IMAGES, name);
      if (fs.existsSync(file)) continue;
      const r = await fetch(thumbUrl(s.original), { headers: { 'User-Agent': UA } }).catch(() => null);
      if (r && r.status === 200) fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      else { console.log('download refused or failed', name, r ? r.status : 'network'); if (r && r.status === 429) { console.log('stopped: the server refused further requests; run again later'); break; } }
      await sleep(1500);
    }
  }
  const have = slotsOf().filter(x => fs.existsSync(path.join(IMAGES, x.name)));
  if (args.sheet) {
    execFileSync('montage', [...have.flatMap(x => ['-label', x.name.replace('.jpg', ''), path.join(IMAGES, x.name)]), '-tile', '10x', '-geometry', '180x120+4+14', '-pointsize', '9', path.resolve(args.sheet)]);
    console.log(`contact sheet: ${have.length} pictures in ${args.sheet}; list rejects in scripts/photo-exclusions.json`);
  }
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.jpg')) fs.rmSync(path.join(OUT, f));
  const items = {}, seen = new Set();
  let bytes = 0;
  for (const { id, it, s, name } of have) {
    if (seen.has(s.file)) throw new Error('photo used twice: ' + s.file);
    seen.add(s.file);
    const file = path.join(OUT, name);
    execFileSync('convert', [path.join(IMAGES, name), '-resize', '480x320^', '-gravity', 'center', '-extent', '480x320', '-strip', '-interlace', 'JPEG', '-quality', '55', file]);
    const size = fs.statSync(file).size; bytes += size;
    (items[id] = items[id] || []).push({ slot: s.slot, file: 'photos/' + name, item_title: it.title, kind: it.kind, shows: s.shows,
      commons_file: s.file.replace(/^File:/, ''), author: clean(s.author), licence: s.licence, licence_url: s.licence_url || (/public domain|^PD/i.test(s.licence) ? PD_URL : null),
      source: s.page, original: s.original, chosen_from: s.category_url, retrieved_on: selection.retrieved_on,
      change: 'Wikimedia Commons 500 px rendition, center-cropped to 480 x 320 and recompressed (JPEG quality 55)', bytes: size, sha256: sha(file) });
  }
  for (const list of Object.values(items)) list.sort((a, b) => a.slot - b.slot);
  const out = { schema: 'lanternfield.photos.v1', source: 'Wikimedia Commons', collected_by: 'scripts/collect-photos.cjs, scripts/build-photos.cjs', licences_allowed: ['CC0', 'Public domain', 'CC BY', 'CC BY-SA'],
    note: 'Each photo keeps its own licence; the cropped copies are shared under the same licence. Listings are fictional: a listing photo shows a real home or room of the same kind in the same city, not the listing.',
    counts: { items: Object.keys(items).length, photos: have.length, bytes }, items };
  fs.writeFileSync(MANIFEST, JSON.stringify(out, null, 1) + '\n');
  console.log(`photos ${have.length} for ${Object.keys(items).length} items, ${(bytes / 1048576).toFixed(2)} MB`);
})();
