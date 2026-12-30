'use strict';
// Builds the bundled hotel photos from scripts/photo-selection.json (written by scripts/collect-photos.cjs):
//   node scripts/build-photos.cjs --images <image dir> [--download yes] [--sheet <contact sheet.jpg>]
// --download yes fetches each selected file's 500 px Wikimedia Commons rendition into <image dir> as
// <property_id>.jpg (sequential, at most one request every 1.5 s, descriptive User-Agent, files already there are
// kept). Before building, look at the downloaded set (--sheet writes a labelled contact sheet) and list every file
// that shows identifiable people, an interior or an unrelated subject in scripts/photo-exclusions.json.
// Build: each image found in <image dir> is center-cropped to 360 x 240 and saved as JPEG (quality 55, metadata
// stripped). Output:
//   gui/src/photos/<property_id>.jpg   one distinct photo per hotel
//   gui/src/photos/photos.json         per photo: what it shows, author, licence, licence URL, Commons source page,
//                                      original file URL, retrieval date and the change made
//   gui/src/maps/locations.json        hotel coordinates from the hotel's Commons category (Wikidata), where one
//                                      exists and matches the hotel's recorded distance from the city center
// A hotel without a bundled photo shows "No photo" in the pages.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
if (!args.images) { console.error('usage: node scripts/build-photos.cjs --images <image dir> [--download yes] [--sheet <file.jpg>]'); process.exit(2); }
const ROOT = path.join(__dirname, '..'), IMAGES = path.resolve(args.images);
const OUT = path.join(ROOT, 'gui/src/photos'), MAPS = path.join(ROOT, 'gui/src/maps');
const UA = 'HyottPhotoCollector/1.0 (open-licence photo collection for a simulated hotel site)';
const selection = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-selection.json'), 'utf8'));
const hotels = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/hotels.json'), 'utf8'));
const excluded = JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-exclusions.json'), 'utf8')).files;
const cityName = Object.fromEntries(hotels.cities.map(c => [c.city_id, `${c.name}, ${c.state}`]));
const PD_URL = 'https://commons.wikimedia.org/wiki/Commons:Copyright_tags/Public_domain';
const thumbUrl = original => original.replace('/wikipedia/commons/', '/wikipedia/commons/thumb/') + '/500px-' + original.split('/').pop();
const clean = s => (s || '').replace(/\s+/g, ' ').replace(/\s*\(talk\)|\s*\(\s*\)/g, '').trim().slice(0, 120);
const sleep = ms => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(IMAGES, { recursive: true }); fs.mkdirSync(OUT, { recursive: true });

(async () => {
  if (args.download === 'yes') {
    for (const [id, h] of Object.entries(selection.hotels)) {
      const file = path.join(IMAGES, id + '.jpg');
      if (fs.existsSync(file) || excluded[h.file]) continue;
      const r = await fetch(thumbUrl(h.original), { headers: { 'User-Agent': UA } }).catch(() => null);
      if (r && r.status === 200) fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
      else { console.log('download refused or failed', id, r ? r.status : 'network'); if (r && r.status === 429) { console.log('stopped: the server refused further requests'); break; } }
      await sleep(1500);
    }
  }
  const have = Object.keys(selection.hotels).filter(id => fs.existsSync(path.join(IMAGES, id + '.jpg')) && !excluded[selection.hotels[id].file]);
  if (args.sheet) execFileSync('montage', [...have.flatMap(id => ['-label', id.slice(0, 28), path.join(IMAGES, id + '.jpg')]), '-tile', '10x', '-geometry', '180x120+4+14', '-pointsize', '9', path.resolve(args.sheet)]);
  // Photos built earlier and no longer selected or found are overwritten in place by the next build; the
  // manifest lists exactly the photos of this build.
  const photos = {}, seen = new Set();
  let bytes = 0;
  for (const p of hotels.properties) {
    const h = selection.hotels[p.property_id];
    if (!h || !have.includes(p.property_id)) continue;
    if (seen.has(h.file)) throw new Error('photo used twice: ' + h.file);
    seen.add(h.file);
    const file = path.join(OUT, p.property_id + '.jpg');
    execFileSync('convert', [path.join(IMAGES, p.property_id + '.jpg'), '-resize', '360x240^', '-gravity', 'center', '-extent', '360x240', '-strip', '-interlace', 'JPEG', '-quality', '55', file]);
    const size = fs.statSync(file).size; bytes += size;
    photos[p.property_id] = {
      file: `photos/${p.property_id}.jpg`, hotel: p.name, city_id: h.city_id || p.cities[0], kind: h.kind,
      shows: h.kind === 'hotel' ? 'The hotel' : `${cityName[h.city_id]}: a view of the city, not of this hotel`,
      commons_file: h.file.replace(/^File:/, ''), author: clean(h.author), licence: h.licence, licence_url: h.licence_url || (/public domain|^PD/i.test(h.licence) ? PD_URL : null),
      source: h.page, original: h.original, chosen_from: h.category_url, retrieved_on: selection.retrieved_on,
      change: 'Wikimedia Commons 500 px rendition, center-cropped to 360 x 240 and recompressed (JPEG quality 55)', bytes: size };
  }
  // Home page destination cards: a city view of that city when one is in the set, else one of its hotels.
  const covers = {};
  for (const c of hotels.cities) {
    const ids = Object.keys(photos).filter(id => photos[id].city_id === c.city_id);
    const city = ids.find(id => photos[id].kind === 'city'), any = ids[0];
    if (city || any) covers[c.city_id] = { property_id: city || any, shows: city ? `${c.name}, ${c.state}` : 'A hotel in ' + c.name };
  }
  const selected = Object.keys(selection.hotels).filter(id => !excluded[selection.hotels[id].file]).length;
  const out = { schema: 'hyott.photos.v1', source: 'Wikimedia Commons', collected_by: 'scripts/collect-photos.cjs, scripts/build-photos.cjs', licences_allowed: ['CC0', 'Public domain', 'CC BY', 'CC BY-SA'],
    note: 'Each photo keeps its own licence; the cropped copies are shared under the same licence. Photos of kind "city" show the hotel\'s city, not the hotel, and the pages say so.',
    counts: { hotels: hotels.properties.length, selected, photos: Object.keys(photos).length, hotel: Object.values(photos).filter(x => x.kind === 'hotel').length, city: Object.values(photos).filter(x => x.kind === 'city').length, bytes }, covers, photos };
  fs.writeFileSync(path.join(OUT, 'photos.json'), JSON.stringify(out, null, 1) + '\n');
  const locations = {};
  for (const p of hotels.properties) { const h = selection.hotels[p.property_id]; if (h && h.kind === 'hotel' && h.location) locations[p.property_id] = { lat: +h.location.lat.toFixed(5), lon: +h.location.lon.toFixed(5), source: h.category_url }; }
  fs.writeFileSync(path.join(MAPS, 'locations.json'), JSON.stringify({ schema: 'hyott.locations.v1', note: 'Hotel coordinates from the hotel\'s Wikimedia Commons category (Wikidata coordinate), kept only when they match the hotel\'s recorded distance from the city center. Hotels without one are listed beside the map by distance.', hotels: locations }, null, 1) + '\n');
  console.log(`selected ${selected}; photos ${out.counts.photos} (hotel ${out.counts.hotel}, city ${out.counts.city}), ${(bytes / 1048576).toFixed(2)} MB; locations ${Object.keys(locations).length}`);
})();
