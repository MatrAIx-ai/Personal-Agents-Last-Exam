'use strict';
// Collects the openly licensed photo pool from Wikimedia Commons (review point #10). Run by hand, with network:
//   HYOTT_REFERENCE_NAMES=<names.json> node scripts/import-crawl.cjs --crawl <crawl dir> --check
//   node scripts/collect-photos.cjs --names <names.json> --cache <work dir> [--offline yes]
//   node scripts/build-photos.cjs --download <image dir>
// For each hotel it opens the Commons category named like the hotel's reference-site name and takes a photo
// from it when the category page names the hotel's state. A hotel without one gets a photo of its city instead
// (from the city's "Buildings in" category), never the same file twice, and the page says it shows the city.
// A hotel category with a coordinate must sit at the hotel's recorded distance from the city center (within 2 mi
// or half the distance), otherwise it names another building and is not used; its coordinate is kept for the map.
// Files listed in scripts/photo-exclusions.json (found on visual review: people, interiors, unrelated subjects)
// are never chosen.
// Each chosen file's page gives the licence, author, categories and camera position; only CC0, public domain,
// CC BY and CC BY-SA files are kept, and files in people categories are skipped. City centers come from the city
// category's Wikidata coordinate. Requests are sequential, at most one every 1.5 s, cached on disk, and send a
// descriptive User-Agent; the Commons search API refused this network (HTTP 429), so ordinary pages are read.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => (x.startsWith('--') ? [...a, [x.slice(2), all[i + 1]]] : a), []));
if (!args.names || !args.cache) { console.error('usage: node scripts/collect-photos.cjs --names <names.json> --cache <work dir>'); process.exit(2); }
const ROOT = path.join(__dirname, '..');
const UA = 'HyottPhotoCollector/1.0 (open-licence photo collection for a simulated hotel site)';
const CACHE = path.resolve(args.cache), PAGES = path.join(CACHE, 'pages'), RAW = path.join(CACHE, 'raw');
for (const d of [PAGES, RAW]) fs.mkdirSync(d, { recursive: true });
const names = JSON.parse(fs.readFileSync(args.names, 'utf8'));
const EXCLUDED = new Set(Object.keys(JSON.parse(fs.readFileSync(path.join(__dirname, 'photo-exclusions.json'), 'utf8')).files));
const miles = (a, b) => { const R = 3958.8, r = x => x * Math.PI / 180, dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon); const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const hotels = JSON.parse(fs.readFileSync(path.join(ROOT, 'dataset/hotels.json'), 'utf8'));
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };

// --offline yes: use only pages already in the cache (no request is made); a page not cached counts as missing.
const OFFLINE = args.offline === 'yes';
let last = 0;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(url, binary = false) {
  const key = crypto.createHash('sha1').update(url).digest('hex');
  const file = path.join(binary ? RAW : PAGES, key + (binary ? '.bin' : '.html'));
  const meta = file + '.status';
  if (fs.existsSync(meta)) { const status = Number(fs.readFileSync(meta, 'utf8')); return { status, body: status === 200 ? fs.readFileSync(file, binary ? null : 'utf8') : '', file }; }
  if (OFFLINE) return { status: 0, body: '', file };
  for (let attempt = 0; attempt < 4; attempt++) {
    const wait = last + 1500 - Date.now(); if (wait > 0) await sleep(wait);
    last = Date.now();
    let r;
    try { r = await fetch(url, { headers: { 'User-Agent': UA } }); } catch (e) { await sleep(5000); continue; }
    if (r.status === 429 || r.status >= 500) { await sleep(Math.max(10, Number(r.headers.get('retry-after') || 10)) * 1000); continue; }
    const body = binary ? Buffer.from(await r.arrayBuffer()) : await r.text();
    if (r.status === 200) fs.writeFileSync(file, body);
    fs.writeFileSync(meta, String(r.status));
    return { status: r.status, body, file };
  }
  return { status: 0, body: '', file };
}
const W = 'https://commons.wikimedia.org/wiki/';
const title = t => encodeURIComponent(t.replace(/ /g, '_')).replace(/%2C/g, ',').replace(/%3A/g, ':').replace(/%2F/g, '/').replace(/%26/g, '%26');
const decode = s => s.replace(/&#95;/g, '_').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
const text = html => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const filesIn = html => [...new Set([...html.matchAll(/href="\/wiki\/(File:[^"#?]+)"/g)].map(m => decodeURIComponent(decode(m[1]))))].filter(f => /\.(jpe?g)$/i.test(f));
const PEOPLE = /\b(people|person|portrait|men|women|man|woman|boy|girl|child|children|crowd|selfie|wedding|protest|parade|march|rally|festival|concert|team|staff|employees|party|celebration|ceremony|visit|band|actor|actress|singer|politician|mayor|governor|president|senator|interior|lobby|room|suite|bathroom|bed|restaurant|bar|food|dish|menu|logo|sign|map|plan|diagram|postcard|drawing|painting|aerial|olympics|competing|athlete|athletes|player|players|game|games|sports|basketball|football|baseball|golf|swimming|statue|sculpture|mural|artwork|car|cars|bus|train)\b/i;

function cityCoords(html) {
  const m = /params=([-\d.]+)_N_([-\d.]+)_E/.exec(html) || /params=([\d.]+)_([\d.]+)_([\d.]+)_N_([\d.]+)_([\d.]+)_([\d.]+)_W/.exec(html);
  if (!m) return null;
  if (m.length === 3) return { lat: Number(m[1]), lon: Number(m[2]) };
  return { lat: +m[1] + m[2] / 60 + m[3] / 3600, lon: -(+m[4] + m[5] / 60 + m[6] / 3600) };
}
async function filePage(f) {
  const r = await get(W + title(f));
  if (r.status !== 200) return null;
  const h = decode(r.body);
  const short = (/class="licensetpl_short"[^>]*>([\s\S]*?)<\/span>/.exec(h) || [])[1];
  const link = (/class="licensetpl_link"[^>]*>([\s\S]*?)<\/span>/.exec(h) || [])[1];
  const autRow = (/id="fileinfotpl_aut"[\s\S]*?<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/.exec(h) || [])[1];
  const original = (/class="fullMedia"[\s\S]*?href="(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/[^"?]+)/.exec(h) || [])[1];
  const cats = [...(/mw-normal-catlinks([\s\S]*?)<\/div>/.exec(h) || ['', ''])[1].matchAll(/title="Category:([^"]+)"/g)].map(m => m[1]);
  const cam = /params=([-\d.]+)_N_([-\d.]+)_E/.exec(h);
  const size = /\(([\d,]+) × ([\d,]+) pixels/.exec(h);
  return { file: f, page: W + title(f), licence: short ? text(short) : null, licence_url: link ? text(link) : null, author: autRow ? text(autRow).slice(0, 200) : null,
    original, categories: cats, camera: cam ? { lat: Number(cam[1]), lon: Number(cam[2]) } : null, width: size ? Number(size[1].replace(/,/g, '')) : null, height: size ? Number(size[2].replace(/,/g, '')) : null };
}
const words = f => f.replace(/[_.,()-]+/g, ' ');
const OPEN = /^(CC0|CC Zero|Public domain|PD|CC BY(?:-SA)? \d(?:\.\d)?(?: [A-Za-z-]+)?)$/i;
function acceptable(p) {
  if (!p || !p.original || !p.licence || !p.author) return false;
  if (!OPEN.test(p.licence.trim())) return false;
  if (p.categories.some(c => PEOPLE.test(c)) || PEOPLE.test(words(p.file))) return false;
  if (p.width && p.width < 640) return false;
  return true;
}
const rejected = new Set();
async function pick(candidates, used, limit = 6) {
  let tried = 0;
  for (const f of candidates) {
    if (used.has(f) || rejected.has(f) || EXCLUDED.has(f) || PEOPLE.test(words(f))) continue;
    if (++tried > limit) break;
    const p = await filePage(f);
    if (acceptable(p)) return p;
    rejected.add(f);
  }
  return null;
}

(async () => {
  const out = { schema: 'hyott.photo-pool.v1', retrieved_on: new Date().toISOString().slice(0, 10), user_agent: UA, cities: {}, hotels: {} };
  const used = new Set();
  // City centers and city photo candidates.
  for (const c of hotels.cities) {
    const st = STATES[c.state] || c.state;
    const base = c.city_id === 'raleigh-durham' ? 'Raleigh' : c.name;
    const tries = [`${base}, ${st}`, base, `${base} (${st})`];
    if (c.city_id === 'washington-dc') tries.unshift('Washington, D.C.');
    if (c.city_id === 'new-york-city') tries.unshift('New York City');
    let cat = null, html = '';
    for (const t of tries) { const r = await get(W + 'Category:' + title(t)); if (r.status === 200 && cityCoords(r.body)) { cat = t; html = r.body; break; } }
    const entry = { category: cat, category_url: cat ? W + 'Category:' + title(cat) : null, center: cat ? cityCoords(html) : null, candidates: [] };
    if (cat) {
      for (const sub of [`Buildings in ${cat}`, `Skyscrapers in ${cat}`, `Hotels in ${cat}`, `Downtown ${cat}`, `Streets in ${cat}`, `Bridges in ${cat}`, `Parks in ${cat}`]) {
        const r = await get(W + 'Category:' + title(sub));
        if (r.status === 200) entry.candidates.push(...filesIn(r.body));
      }
      entry.candidates.push(...filesIn(html));
      entry.candidates = [...new Set(entry.candidates)];
    }
    out.cities[c.city_id] = entry;
    console.log('city', c.city_id, cat, entry.center && `${entry.center.lat.toFixed(3)},${entry.center.lon.toFixed(3)}`, entry.candidates.length);
  }
  // Hotel photos from the hotel's own category.
  const cityOf = Object.fromEntries(hotels.cities.map(c => [c.city_id, c]));
  for (const p of hotels.properties) {
    const ref = names[p.property_id];
    const st = STATES[(cityOf[[...p.cities].sort((a, b) => (p.distance_mi[a] ?? 1e9) - (p.distance_mi[b] ?? 1e9))[0]] || {}).state] || '';
    const variants = [...new Set([ref, ref.replace(/ & /g, ' and '), ref.replace(/^The /, '')])];
    let chosen = null, cat = null, location = null;
    const near = [...p.cities].sort((a, b) => (p.distance_mi[a] ?? 1e9) - (p.distance_mi[b] ?? 1e9))[0];
    const center = (out.cities[near] || {}).center, recorded = p.distance_mi[near];
    for (const v of variants) {
      const r = await get(W + 'Category:' + title(v));
      if (r.status !== 200 || (st && !text(r.body).includes(st))) continue;
      const at = cityCoords(r.body);
      if (at && center && recorded != null && Math.abs(miles(center, at) - recorded) > Math.max(2, recorded / 2)) { console.log('category too far', p.property_id, v, miles(center, at).toFixed(1), recorded); continue; }
      const files = filesIn(r.body);
      const words = v.toLowerCase().split(/\W+/).filter(w => w.length > 3);
      files.sort((a, b) => words.filter(w => b.toLowerCase().includes(w)).length - words.filter(w => a.toLowerCase().includes(w)).length);
      chosen = await pick(files, used);
      if (chosen) { cat = v; location = at; break; }
    }
    if (chosen) { used.add(chosen.file); out.hotels[p.property_id] = { kind: 'hotel', category: cat, category_url: W + 'Category:' + title(cat), location, ...chosen }; }
    console.log('hotel', p.property_id, chosen ? chosen.file : '-');
    fs.writeFileSync(path.join(CACHE, 'pool.json'), JSON.stringify(out, null, 1));
  }
  // City photos for the rest: one distinct file per hotel.
  for (const p of hotels.properties) {
    if (out.hotels[p.property_id]) continue;
    for (const cid of [...p.cities].sort((a, b) => (p.distance_mi[a] ?? 1e9) - (p.distance_mi[b] ?? 1e9))) {
      const c = out.cities[cid];
      if (!c || !c.candidates.length) continue;
      const chosen = await pick(c.candidates, used, 40);
      if (chosen) { used.add(chosen.file); out.hotels[p.property_id] = { kind: 'city', city_id: cid, category: c.category, category_url: c.category_url, ...chosen }; break; }
    }
    console.log('city-photo', p.property_id, out.hotels[p.property_id] ? out.hotels[p.property_id].file : '-');
    fs.writeFileSync(path.join(CACHE, 'pool.json'), JSON.stringify(out, null, 1));
  }
  fs.writeFileSync(path.join(CACHE, 'pool.json'), JSON.stringify(out, null, 1));
  // The selection that scripts/build-photos.cjs downloads and builds from (no image is fetched here).
  const keep = ['kind', 'city_id', 'category', 'category_url', 'location', 'file', 'page', 'licence', 'licence_url', 'author', 'original', 'width', 'height'];
  const selection = { schema: 'hyott.photo-selection.v1', retrieved_on: out.retrieved_on, note: 'Chosen by scripts/collect-photos.cjs from Wikimedia Commons pages; images are fetched and checked by scripts/build-photos.cjs.',
    hotels: Object.fromEntries(Object.entries(out.hotels).map(([id, h]) => [id, Object.fromEntries(keep.filter(k => h[k] !== undefined).map(k => [k, h[k]]))])) };
  fs.writeFileSync(path.join(__dirname, 'photo-selection.json'), JSON.stringify(selection, null, 1) + '\n');
  console.log('done', Object.values(out.hotels).filter(h => h.kind === 'hotel').length, 'hotel photos,', Object.values(out.hotels).filter(h => h.kind === 'city').length, 'city photos');
})();
