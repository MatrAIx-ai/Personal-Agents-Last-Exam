'use strict';
// Builds the bundled photos from scripts/photo-selection.json (written by scripts/collect-photos.cjs):
//   node scripts/build-photos.cjs --images <image dir> [--download yes] [--sheet <contact sheet.jpg>]
// --download yes fetches each chosen file's 1280 px Wikimedia Commons rendition into <image dir> as <slot>.jpg
// (sequential, at most one request every 2 s, generic User-Agent, files already there are kept; an HTTP 429 or any
// refusal stops at once without retrying). Before building, look at every picture (--sheet writes a labelled
// contact sheet with ImageMagick montage) and list each file that shows people as the subject, an interior,
// another model or an unrelated subject in scripts/photo-exclusions.json, then run collect-photos.cjs again.
// Build: car photos are center-cropped to 480 x 300 and the hero to 1200 x 360, saved as JPEG (quality 60, metadata
// stripped) with ImageMagick convert. Output:
//   gui/public/photos/<slot>.jpg   one distinct photo per car class (EXAR ... MVAR) and hero.jpg
//   gui/public/photos/photos.json  per photo: what it shows, kind (model, similar or location), author, licence,
//                                  licence URL, Commons source page, original file URL, retrieval date, the change
// A slot without a bundled photo shows "Photo not included" on the pages. Nothing is drawn or generated.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'gui/public/photos');
const UA = 'OpenLicencePhotoCheck/1.0 (choosing openly licensed car photos for a simulated rental site)';
const PD_URL = 'https://commons.wikimedia.org/wiki/Commons:Copyright_tags/Public_domain';
const thumbUrl = (original, width) => original.replace('/wikipedia/commons/', '/wikipedia/commons/thumb/') + `/${width}px-` + original.split('/').pop();
const clean = s => (s || '').replace(/\s+/g, ' ').replace(/\s*\(talk\)|\s*\(\s*\)/g, '').trim().slice(0, 120);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const selectionFile = path.join(__dirname, 'photo-selection.json');

function manifest(photos, note) {
  const bytes = Object.values(photos).reduce((n, p) => n + p.bytes, 0);
  return { schema: 'roadmere.photos.v1', source: 'Wikimedia Commons', collected_by: 'scripts/collect-photos.cjs, scripts/build-photos.cjs', licences_allowed: ['CC0', 'Public domain', 'CC BY', 'CC BY-SA'],
    note, counts: { slots: 12, photos: Object.keys(photos).length, model: Object.values(photos).filter(p => p.kind === 'model').length, similar: Object.values(photos).filter(p => p.kind === 'similar').length, bytes }, photos };
}
const NOTE = 'Each photo keeps its own licence; the cropped copies are shared under the same licence. Photos of kind "similar" show the same kind of car, not the class example model, and the pages say so.';

(async () => {
  if (!args.images) {
    // No images given: write the empty manifest the pages read (no photo is bundled; the pages say "Photo not included").
    fs.mkdirSync(OUT, { recursive: true });
    if (args.empty === 'yes') { fs.writeFileSync(path.join(OUT, 'photos.json'), JSON.stringify(manifest({}, NOTE), null, 1) + '\n'); console.log('photos 0 (empty manifest written)'); return; }
    console.error('usage: node scripts/build-photos.cjs --images <image dir> [--download yes] [--sheet <file.jpg>] | --empty yes'); process.exit(2);
  }
  const IMAGES = path.resolve(args.images);
  if (!fs.existsSync(selectionFile)) { console.error('run scripts/collect-photos.cjs first: scripts/photo-selection.json is missing'); process.exit(2); }
  const selection = JSON.parse(fs.readFileSync(selectionFile, 'utf8'));
  const excluded = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-exclusions.json'), 'utf8')).files;
  fs.mkdirSync(IMAGES, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });
  if (args.download === 'yes') {
    for (const [slot, p] of Object.entries(selection.slots)) {
      const file = path.join(IMAGES, slot + '.jpg');
      if (fs.existsSync(file) || excluded[p.file]) continue;
      const width = p.width && p.width < 1280 ? null : 1280;
      const r = await fetch(width ? thumbUrl(p.original, width) : p.original, { headers: { 'User-Agent': UA } }).catch(() => null);
      if (r && r.status === 200) fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      else { console.log('download refused or failed', slot, r ? r.status : 'network'); if (r && (r.status === 429 || r.status === 403)) { console.log('stopped: the server refused further requests; nothing was retried'); break; } }
      await sleep(2000);
    }
  }
  const have = Object.keys(selection.slots).filter(s => fs.existsSync(path.join(IMAGES, s + '.jpg')) && !excluded[selection.slots[s].file]);
  if (args.sheet) execFileSync('montage', [...have.flatMap(s => ['-label', s + ' ' + selection.slots[s].file.slice(5, 40), path.join(IMAGES, s + '.jpg')]), '-tile', '4x', '-geometry', '320x200+6+16', '-pointsize', '10', path.resolve(args.sheet)]);
  const photos = {}, seen = new Set();
  for (const slot of have) {
    const p = selection.slots[slot];
    if (seen.has(p.file)) throw new Error('photo used twice: ' + p.file);
    seen.add(p.file);
    const size = slot === 'hero' ? '1200x360' : '480x300';
    const file = path.join(OUT, slot + '.jpg');
    execFileSync('convert', [path.join(IMAGES, slot + '.jpg'), '-resize', size + '^', '-gravity', 'center', '-extent', size, '-strip', '-interlace', 'JPEG', '-quality', '60', file]);
    photos[slot] = {
      file: `photos/${slot}.jpg`, kind: p.kind, shows: p.shows, commons_file: p.file.replace(/^File:/, ''), author: clean(p.author), licence: p.licence,
      licence_url: p.licence_url || (/public domain|^PD/i.test(p.licence) ? PD_URL : null), source: p.page, original: p.original, chosen_from: p.category_url,
      retrieved_on: selection.retrieved_on, change: `Wikimedia Commons rendition, center-cropped to ${size.replace('x', ' x ')} and recompressed (JPEG quality 60)`, bytes: fs.statSync(file).size };
  }
  for (const f of fs.readdirSync(OUT)) if (f.endsWith('.jpg') && !photos[f.slice(0, -4)]) fs.rmSync(path.join(OUT, f));
  const out = manifest(photos, NOTE);
  fs.writeFileSync(path.join(OUT, 'photos.json'), JSON.stringify(out, null, 1) + '\n');
  console.log(`photos ${out.counts.photos} of 12 (model ${out.counts.model}, similar ${out.counts.similar}), ${(out.counts.bytes / 1048576).toFixed(2)} MB`);
})();
