'use strict';
// Builds the results-page map images (review point #11) from the USGS National Map topographic basemap
// (public domain, US Government work). Run by hand, with network, after scripts/collect-photos.cjs:
//   node scripts/build-maps.cjs --cache <work dir>
// Each city's map is centered on the city's coordinate (Wikidata, via its Wikimedia Commons category) and
// covers every hotel of that city: the half-height is the city's largest recorded hotel distance plus 15%,
// at least 2 miles. The MapServer answers with the exact Web Mercator extent it drew, which is stored with the
// image so markers can be placed by coordinates. Output: gui/src/maps/<city_id>.jpg and gui/src/maps/maps.json.
const fs = require('node:fs'), path = require('node:path'), { execFileSync } = require('node:child_process');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
if (!args.cache) { console.error('usage: node scripts/build-maps.cjs --cache <work dir>'); process.exit(2); }
const ROOT = path.join(__dirname, '..'), OUT = path.join(ROOT, 'gui/src/maps'), CACHE = path.resolve(args.cache);
const SERVICE = 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer';
const W = 720, H = 450;
const UA = 'HyottMapBuilder/1.0 (basemap images for a simulated hotel site)';
const hotels = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/hotels.json'), 'utf8'));
const pool = JSON.parse(fs.readFileSync(path.join(CACHE, 'pool.json'), 'utf8'));
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(path.join(CACHE, 'maps'), { recursive: true });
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
  const meta = JSON.parse(fs.existsSync(path.join(OUT, 'maps.json')) ? fs.readFileSync(path.join(OUT, 'maps.json'), 'utf8') : '{"cities":{}}');
  const out = { schema: 'hyott.maps.v1', source: { name: 'USGS The National Map, USGSTopo basemap', service: SERVICE, licence: 'Public domain (US Government work)', licence_url: 'https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits', credit: 'Map: USGS The National Map' }, size: { width: W, height: H }, cities: {} };
  for (const c of hotels.cities) {
    const center = pool.cities[c.city_id] && pool.cities[c.city_id].center;
    if (!center) { console.log('no center', c.city_id); continue; }
    const dists = hotels.properties.filter(p => p.cities.includes(c.city_id)).map(p => p.distance_mi[c.city_id]).filter(d => d != null);
    const half = Math.max(2, (dists.length ? Math.max(...dists) : 2) * 1.15);
    const dLat = half / 69, dLon = (half / (69 * Math.cos(center.lat * Math.PI / 180))) * W / H;
    const bbox = [center.lon - dLon, center.lat - dLat, center.lon + dLon, center.lat + dLat].map(x => x.toFixed(5)).join(',');
    const prev = meta.cities[c.city_id];
    const file = path.join(OUT, c.city_id + '.jpg');
    if (prev && prev.request_bbox === bbox && fs.existsSync(file)) { out.cities[c.city_id] = { name: `${c.name}, ${c.state}`, ...prev }; continue; }
    const q = `bbox=${bbox}&bboxSR=4326&imageSR=3857&size=${W},${H}&format=png&transparent=false`;
    const info = await fetchOk(`${SERVICE}/export?${q}&f=json`, 'json');
    await sleep(1000);
    const png = await fetchOk(`${SERVICE}/export?${q}&f=image`, 'bin');
    const tmp = path.join(CACHE, 'maps', c.city_id + '.png');
    fs.writeFileSync(tmp, png);
    execFileSync('convert', [tmp, '-strip', '-quality', '55', file]);
    const e = info.extent;
    out.cities[c.city_id] = { name: `${c.name}, ${c.state}`, file: `maps/${c.city_id}.jpg`, center: { lat: +center.lat.toFixed(5), lon: +center.lon.toFixed(5) }, center_source: pool.cities[c.city_id].category_url, half_height_mi: +half.toFixed(2),
      request_bbox: bbox, extent_3857: { xmin: e.xmin, ymin: e.ymin, xmax: e.xmax, ymax: e.ymax }, retrieved_on: new Date().toISOString().slice(0, 10), bytes: fs.statSync(file).size };
    console.log('map', c.city_id, half.toFixed(1), 'mi', out.cities[c.city_id].bytes);
    await sleep(1000);
  }
  fs.writeFileSync(path.join(OUT, 'maps.json'), JSON.stringify(out, null, 1) + '\n');
  console.log('maps', Object.keys(out.cities).length, 'of', hotels.cities.length);
})();
