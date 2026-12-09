#!/usr/bin/env node
'use strict';
// Writes contribution/image-sources.json, the catalogue of the photographs the reference library is
// built on, from the collection ledger and the selection notes (both kept outside the repository).
//
//   node dev/catalogue.cjs LEDGER.jsonl NOTES.json FILES_DIR
//
// LEDGER.jsonl: one row per candidate file as Wikimedia Commons' API returned it (action=query,
//   prop=imageinfo, iiprop=url|size|mime|sha1|extmetadata|timestamp|user), with the collection time.
// NOTES.json: the photographs chosen after looking at them, {places, outings, photos}: each photo by
//   its source SHA-1 with the outing it belongs to, what it is used for, the coarse place (the town
//   nearest the coordinates the file carries, coordinates rounded to 0.01 degree), whether people are
//   in it (none, or only far away / from behind), what it shows and the owner's caption. Photos noted
//   as `spare` were accepted but are not used.
// A photo noted with story_at (a local wall time) is shown by the library under that date: a real photograph
//   of the season re-dated for a day after the collection or with too few real photographs (mixed); its
//   real capture time stays in taken_original.
// A photo noted with crop 'top' is shown by the upper 70 % of its frame (the spectators close to the
//   camera at the bottom are cropped away); its row carries frame: 'top'.
// FILES_DIR: the downloaded renditions (<sha1>.jpg, the 960 px thumbnail Commons serves, or the
//   original where it is smaller); their SHA-1 is recorded so a rebuild can confirm its inputs.
// Every row's licence is taken from the API row itself (extmetadata LicenseShortName / License /
// LicenseUrl) and must be on the allowed list; anything else stops the build.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const ALLOWED = [
  {name: 'CC0', test: r => r.license === 'cc0' || r.license_short === 'CC0'},
  {name: 'Public domain', test: r => /^pd/.test(r.license || '') || /^public domain$/i.test(r.license_short || '')},
  ...['1.0', '2.0', '2.5', '3.0', '4.0'].map(v => ({name: 'CC BY ' + v, test: r => r.license_short === 'CC BY ' + v && (!r.license || r.license === 'cc-by-' + v)}))
];
const licenceOf = r => { const hit = ALLOWED.find(a => a.test(r)); return hit ? hit.name : null; };
const text = html => (html == null ? null : String(html).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, '\'').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim() || null);
// The capture time as the camera wrote it (EXIF DateTimeOriginal), local wall time.
function captured(r) {
  const m = String(text(r.date_original) || '').match(/(20\d\d)[-:](\d\d)[-:](\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] || '00'}` : null;
}

function main() {
  const [ledgerFile, notesFile, filesDir] = process.argv.slice(2);
  if (!ledgerFile || !notesFile || !filesDir) { console.error('Usage: node dev/catalogue.cjs LEDGER.jsonl NOTES.json FILES_DIR'); process.exit(2); }
  const ledger = new Map();
  for (const line of fs.readFileSync(ledgerFile, 'utf8').split('\n')) if (line.trim()) { const r = JSON.parse(line); ledger.set(r.sha1, r); }
  const notes = JSON.parse(fs.readFileSync(notesFile, 'utf8'));
  const photos = [];
  notes.photos.filter(n => n.use !== 'spare').forEach((n, k) => {
    const r = ledger.get(n.sha1);
    if (!r) throw Error('not in the ledger: ' + n.sha1);
    const licence = licenceOf(r);
    if (!licence) throw Error(r.title + ': licence ' + r.license_short + ' is not allowed');
    if (r.mime !== 'image/jpeg') throw Error(r.title + ': not a JPEG');
    const taken = captured(r);
    if (!taken) throw Error(r.title + ': no capture time');
    const file = path.join(filesDir, r.sha1 + '.jpg');
    if (!fs.existsSync(file)) throw Error(r.title + ': not downloaded');
    const rendition = r.width <= 960 ? r.file_url : r.thumb_url.replace(/\/1280px-/, '/960px-');
    photos.push({id: 'ph-' + String(k + 1).padStart(4, '0'), use: n.use, outing: n.outing, place: n.place, albums: n.albums || [], caption: n.caption ?? null, people: n.people || 'none', subject: n.subject, ...(n.crop ? {frame: n.crop} : {}),
      taken_original: taken, ...(n.story_at ? {story_at: n.story_at} : {}), width: r.width, height: r.height,
      source: {site: 'Wikimedia Commons', title: r.title, page_url: r.page_url, file_url: r.file_url.replace(/\?.*$/, ''), author: text(r.artist), credit: text(r.credit), uploader: r.uploader,
        licence, licence_url: r.license_url || null, attribution_required: r.attribution_required === 'true', sha1: r.sha1, uploaded_at: r.uploaded, collected_at: r.collected_at,
        rendition_url: rendition.replace(/\?.*$/, ''), rendition_sha1: crypto.createHash('sha1').update(fs.readFileSync(file)).digest('hex')}});
  });
  const out = {schema_version: 'fernshelf.image-sources.v1',
    description: 'The photographs of the reference library: one row per photograph, with its source page, original file, author and credit as the source gives them, licence (public domain, CC0 or CC BY only), source SHA-1, upload and collection times, the capture time the camera recorded (EXIF DateTimeOriginal, local time) and the pixel size of the original. the use, outing, coarse place, people (none, or only far away) and caption noted after looking at it. places and outings group them as the library uses them; scripts/build-reference-fixture.cjs builds the library from this file and writes contribution/image-uses.json, which says which record shows which photograph and how it was derived.',
    allowed_licences: ALLOWED.map(a => a.name), places: notes.places.filter(pl => photos.some(p => p.place === pl.label)), outings: notes.outings.filter(o => photos.some(p => p.outing === o.id)), photos};
  fs.writeFileSync(path.join(root, 'contribution/image-sources.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('contribution/image-sources.json: ' + photos.length + ' photographs, ' + out.outings.length + ' outings, ' + out.places.length + ' places.');
}
module.exports = {licenceOf, ALLOWED};
if (require.main === module) main();
