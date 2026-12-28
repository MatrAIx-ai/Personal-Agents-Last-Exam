#!/usr/bin/env node
'use strict';
// Recall photographs: the list of the ones not shipped, and the importer that adds downloaded ones.
//
//   node scripts/import-images.cjs --list [--out <file>]
//       Writes (or prints) every photograph a recall names that is not in dataset/image-pool.json: recall number,
//       position, the URL the record gives, its caption, and the file name to save it under. The committed copy is
//       evidence/data/missing-photos.json.
//
//   node scripts/import-images.cjs --from <folder> --downloaded <YYYY-MM-DD> --terms <status> [--note <text>] [--check]
//       Imports photographs the owner downloaded by hand from the URLs in the list. A file is matched by the name
//       the list gives it (for example 26-319-1.png) or by the last part of its URL (kluster-1.png). Each file is
//       checked to be a JPEG, PNG, GIF or WebP picture, copied to dataset/images/, and added to image-pool.json
//       with its recall, caption, source URL, size, SHA-256, download date and terms status. Nothing is drawn,
//       resized or generated. --check reports what would be imported and changes nothing.
//       --terms is the reuse status agreed with the maintainers: review_required, permitted or not_permitted.
//       not_permitted is refused (such a photograph must not ship).
//
// The App finds a photograph by its pool key or by the URL it was served at, so recalls.json is not edited.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..');
const POOL_FILE = path.join(ROOT, 'dataset/image-pool.json');
const IMAGES = path.join(ROOT, 'dataset/images');
const TERMS = ['review_required', 'permitted', 'not_permitted'];

function arg(name) { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; }
const has = name => process.argv.includes(name);
const urlName = url => decodeURIComponent(new URL(url).pathname.split('/').pop());
const extOf = url => (path.extname(urlName(url)).toLowerCase() || '.jpg').replace('.jpeg', '.jpg');

function missing() {
  const recalls = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/recalls.json'), 'utf8')).recalls;
  const pool = JSON.parse(fs.readFileSync(POOL_FILE, 'utf8')).images;
  const have = new Set([...pool.map(i => i.poolKey), ...pool.map(i => 'url:' + i.sourceUrl)]);
  const out = [];
  for (const r of recalls) r.images.forEach((im, i) => {
    if ((im.poolKey && have.has(im.poolKey)) || have.has('url:' + im.sourceUrl)) return;
    out.push({ recall_number: r.number, recall_id: r.id, position: i + 1, source_url: im.sourceUrl, caption: im.caption,
      save_as: `${r.number}-${i + 1}${extOf(im.sourceUrl)}` });
  });
  return out;
}

// The picture type from the file's first bytes, never from its name.
function pictureType(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return '.jpg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.length > 6 && /^GIF8[79]a$/.test(buf.slice(0, 6).toString('latin1'))) return '.gif';
  if (buf.length > 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return '.webp';
  return null;
}

function list() {
  const items = missing();
  const recalls = new Set(items.map(x => x.recall_number)).size;
  const doc = { _provenance: { label: 'derived', generator: 'scripts/import-images.cjs --list', from: ['dataset/recalls.json', 'dataset/image-pool.json'],
    note: `${items.length} photographs named by ${recalls} recalls are not shipped. Each was served at source_url with the record; download it by hand, save it as save_as, then run scripts/import-images.cjs --from <folder>.` },
  count: items.length, recalls, photos: items };
  const text = JSON.stringify(doc, null, 1) + '\n';
  const out = arg('--out');
  if (out) { fs.writeFileSync(out, text); console.log(`import-images: ${items.length} photographs of ${recalls} recalls listed in ${out}`); }
  else process.stdout.write(text);
}

function importFrom(folder) {
  const downloaded = arg('--downloaded'), terms = arg('--terms'), note = arg('--note');
  if (!downloaded || !/^\d{4}-\d{2}-\d{2}$/.test(downloaded)) throw Error('--downloaded YYYY-MM-DD is required (the day the files were downloaded)');
  if (!TERMS.includes(terms)) throw Error('--terms must be one of ' + TERMS.join(', '));
  if (terms === 'not_permitted') throw Error('Photographs whose reuse is not permitted must not ship; nothing imported.');
  const wanted = missing();
  const byName = new Map();
  for (const w of wanted) { byName.set(w.save_as.toLowerCase(), w); if (!byName.has(urlName(w.source_url).toLowerCase())) byName.set(urlName(w.source_url).toLowerCase(), w); }
  const poolDoc = JSON.parse(fs.readFileSync(POOL_FILE, 'utf8'));
  const added = [], skipped = [];
  for (const name of fs.readdirSync(folder).sort()) {
    const file = path.join(folder, name);
    if (!fs.statSync(file).isFile()) continue;
    const w = byName.get(name.toLowerCase());
    if (!w) { skipped.push(`${name}: no missing photograph has this name`); continue; }
    const buf = fs.readFileSync(file), type = pictureType(buf);
    if (!type) { skipped.push(`${name}: not a JPEG, PNG, GIF or WebP picture`); continue; }
    if (added.some(a => a.sourceUrl === w.source_url)) { skipped.push(`${name}: ${w.save_as} is already imported in this run`); continue; }
    const poolKey = `${w.recall_id}-${w.position}`, target = `images/${w.recall_number}-${w.position}${type}`;
    added.push({ poolKey, file: target, recallId: w.recall_id, recallNumber: w.recall_number.replace('-', ''), caption: w.caption, sourceUrl: w.source_url,
      bytes: buf.length, sha256: crypto.createHash('sha256').update(buf).digest('hex'),
      provenance: { label: 'real', source: 'firm-supplied photo served with the recall record at source_url, downloaded by hand and imported verbatim with scripts/import-images.cjs',
        downloaded_at: downloaded, terms_status: terms, ...(note ? { note } : {}) }, _from: file });
  }
  for (const s of skipped) console.log('skipped ' + s);
  console.log(`import-images: ${added.length} of ${wanted.length} missing photographs ${has('--check') ? 'would be' : 'were'} imported`);
  if (has('--check') || !added.length) return;
  fs.mkdirSync(IMAGES, { recursive: true });
  for (const a of added) { fs.copyFileSync(a._from, path.join(ROOT, 'dataset', a.file)); delete a._from; }
  poolDoc.images.push(...added);
  poolDoc.images.sort((x, y) => x.recallId - y.recallId || x.poolKey.localeCompare(y.poolKey));
  fs.writeFileSync(POOL_FILE, JSON.stringify(poolDoc, null, 1) + '\n');
  console.log('import-images: updated dataset/image-pool.json; run node scripts/import-images.cjs --list --out evidence/data/missing-photos.json again');
}

try {
  if (has('--list')) list();
  else if (arg('--from')) importFrom(arg('--from'));
  else { console.error('usage: import-images.cjs --list [--out <file>] | --from <folder> --downloaded <YYYY-MM-DD> --terms <status> [--note <text>] [--check]'); process.exit(2); }
} catch (e) { console.error('import-images: ' + e.message); process.exit(1); }
