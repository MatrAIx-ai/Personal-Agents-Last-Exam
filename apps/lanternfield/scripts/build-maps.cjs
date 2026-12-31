#!/usr/bin/env node
'use strict';
// Builds the results-page maps from the USGS The National Map topographic basemap (USGSTopo MapServer, public
// domain, US Government work). Run by hand, with network, from the package directory:
//   node scripts/build-maps.cjs --cache <work dir> [--check yes]
// Each city gets two images, a city view and a closer center view, around the map center in
// sources/interim/city-centers.json. The MapServer answers with the exact Web Mercator extent it drew; that
// extent is stored with the image, so the pages place a listing's marker by its coordinates. Output:
// gui/src/maps/<city_id>-<level>.jpg and gui/src/maps/maps.json. Requests are sequential, one a second, with a
// descriptive User-Agent; nothing else is fetched. --check yes only compares maps.json with the images on disk.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), { execFileSync } = require('node:child_process');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'gui/src/maps');
const SERVICE = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer';
const W = 960, H = 600;
const UA = 'LanternfieldMapBuilder/1.0 (basemap images for a simulated stays site)';
const centers = JSON.parse(fs.readFileSync(path.join(ROOT, 'sources/interim/city-centers.json'), 'utf8'));
const LEVELS = { city: 1, center: 0.5 };
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

if (args.check === 'yes') {
  const meta = JSON.parse(fs.readFileSync(path.join(OUT, 'maps.json'), 'utf8'));
  const bad = [];
  for (const c of Object.values(meta.cities)) for (const m of Object.values(c.levels)) if (!fs.existsSync(path.join(ROOT, 'gui/src', m.file)) || sha(path.join(ROOT, 'gui/src', m.file)) !== m.sha256) bad.push(m.file);
  if (bad.length) { console.error('Map images differ from maps.json: ' + bad.join(', ')); process.exit(1); }
  console.log('Map images match maps.json.'); process.exit(0);
}
if (!args.cache) { console.error('usage: node scripts/build-maps.cjs --cache <work dir> [--check yes]'); process.exit(2); }
const CACHE = path.resolve(args.cache);
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(CACHE, { recursive: true });
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function fetchOk(url, kind) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(url, { headers: { 'User-Agent': UA } }).catch(() => null);
    if (r && r.status === 200) return kind === 'json' ? r.json() : Buffer.from(await r.arrayBuffer());
    await sleep(5000);
  }
  throw new Error('fetch failed: ' + url);
}
(async () => {
  const info0 = await fetchOk(`${SERVICE}?f=json`, 'json');
  const out = { schema: 'lanternfield.maps.v1',
    source: { name: 'USGS The National Map, USGSTopo basemap', service: SERVICE, licence: 'Public domain (US Government work)', licence_url: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits', credit: 'Map: USGS The National Map', service_copyright: info0.copyrightText },
    size: { width: W, height: H }, cities: {} };
  for (const [cityId, c] of Object.entries(centers.cities)) {
    const entry = { name: c.name, center: { lat: c.lat, lon: c.lon }, center_source: c.source, map_center: c.map_center || null, levels: {} };
    for (const [level, f] of Object.entries(LEVELS)) {
      const half = c.half_height_mi * f;
      const m = c.map_center || c, dLat = half / 69, dLon = (half / (69 * Math.cos(m.lat * Math.PI / 180))) * W / H;
      const bbox = [m.lon - dLon, m.lat - dLat, m.lon + dLon, m.lat + dLat].map(x => x.toFixed(5)).join(',');
      const q = `bbox=${bbox}&bboxSR=4326&imageSR=3857&size=${W},${H}&format=png&transparent=false`;
      const info = await fetchOk(`${SERVICE}/export?${q}&f=json`, 'json');
      await sleep(1000);
      const png = await fetchOk(`${SERVICE}/export?${q}&f=image`, 'bin');
      const tmp = path.join(CACHE, `${cityId}-${level}.png`), file = path.join(OUT, `${cityId}-${level}.jpg`);
      fs.writeFileSync(tmp, png);
      execFileSync('convert', [tmp, '-strip', '-interlace', 'JPEG', '-quality', '62', file]);
      const e = info.extent;
      entry.levels[level] = { file: `maps/${cityId}-${level}.jpg`, half_height_mi: +half.toFixed(2), request_bbox: bbox,
        extent_3857: { xmin: e.xmin, ymin: e.ymin, xmax: e.xmax, ymax: e.ymax }, retrieved_on: new Date().toISOString().slice(0, 10), bytes: fs.statSync(file).size, sha256: sha(file),
        change: 'PNG export recompressed to JPEG (quality 62), metadata stripped' };
      console.log('map', cityId, level, half.toFixed(1), 'mi', entry.levels[level].bytes);
      await sleep(1000);
    }
    out.cities[cityId] = entry;
  }
  fs.writeFileSync(path.join(OUT, 'maps.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('maps for', Object.keys(out.cities).length, 'cities');
})();
