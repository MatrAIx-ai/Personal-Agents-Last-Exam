'use strict';
// Collects the public sources named in the proposal into a local raw folder that
// is never committed. One request at a time, with a pause; every request is logged
// with URL, time, HTTP status and SHA-256 in <raw>/requests.jsonl.
// Usage: node dev/collect.cjs <raw-dir> <step...>
//   steps: fishplants creel closures wsr dealers gnis
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const UA = 'PALE-Creelpass-dataset/1.0 (research; one request at a time)';
const PAUSE_MS = 1500;
const sleep = ms => new Promise(r => setTimeout(r, ms));
let raw, logFile;
async function get(url, file, {binary = false, retries = 3} = {}) {
  const target = path.join(raw, file);
  if (fs.existsSync(target) && fs.statSync(target).size > 0) return fs.readFileSync(target, binary ? null : 'utf8');
  for (let attempt = 1; attempt <= retries; attempt++) {
    await sleep(PAUSE_MS);
    let status = 0, body = Buffer.alloc(0);
    try {
      const r = await fetch(url, {headers: {'User-Agent': UA}});
      status = r.status;
      body = Buffer.from(await r.arrayBuffer());
    } catch (e) { status = 'error:' + e.message; }
    fs.appendFileSync(logFile, JSON.stringify({url, at: new Date().toISOString(), status, bytes: body.length,
      sha256: crypto.createHash('sha256').update(body).digest('hex'), file}) + '\n');
    if (status === 200) {
      fs.mkdirSync(path.dirname(target), {recursive: true});
      fs.writeFileSync(target, body);
      return binary ? body : body.toString('utf8');
    }
    if (status === 404) return null;
    await sleep(5000 * attempt);
  }
  throw Error('Failed after retries: ' + url);
}
const COUNTIES = ['King', 'Snohomish', 'Pierce', 'Kitsap', 'Skagit', 'Island', 'Mason', 'Jefferson', 'Thurston', 'Clallam', 'San Juan'];
const SOCRATA = id => 'https://data.wa.gov/resource/' + id + '.json';
const STEPS = {
  async fishplants() {
    const where = encodeURIComponent("release_start_date >= '2025-01-01T00:00:00' AND release_start_date < '2027-01-01T00:00:00'");
    await get(SOCRATA('6fex-3r7d') + '?$limit=50000&$order=release_start_date&$where=' + where, 'data/fish-plants-2025-2026.json');
  },
  async creel() {
    const where = encodeURIComponent("survey_date >= '2025-01-01T00:00:00' AND survey_date < '2027-01-01T00:00:00'");
    await get(SOCRATA('dpqw-kc2b') + '?$limit=50000&$order=survey_date&$where=' + where, 'data/creel-summary-2025-2026.json');
  },
  async closures() {
    await get(SOCRATA('6zm6-iep6') + '?$limit=50000', 'data/creel-fishery-closure.json');
  },
  // Washington State Register: each issue's emergency-rule index, then every
  // Department of Fish and Wildlife filing listed there.
  async wsr() {
    for (const year of [2025, 2026]) {
      const dir = await get('https://lawfilesext.leg.wa.gov/law/WSR/' + year + '/', 'wsr/' + year + '/index.html');
      const issues = [...dir.matchAll(/HREF="\/law\/WSR\/\d{4}\/(\d{2})\/"/g)].map(m => m[1]);
      for (const issue of issues) {
        const tag = String(year).slice(2) + '-' + issue;
        const index = await get('https://lawfilesext.leg.wa.gov/law/WSR/' + year + '/' + issue + '/WSR' + tag + 'EMER.htm', 'wsr/' + tag + '/EMER.htm');
        if (!index) continue;
        const text = index.replace(/<[^>]+>/g, '\n');
        const at = text.indexOf('Fish and Wildlife, Department of');
        if (at < 0) continue;
        const next = text.slice(at + 30).search(/\n[A-Z][A-Za-z ,]+, (Department|Office|Board|Commission) of|\n[A-Z][A-Za-z ,]+ (Authority|Commission|Board)\n/);
        const block = next < 0 ? text.slice(at) : text.slice(at, at + 30 + next);
        const filings = [...new Set([...block.matchAll(/(\d{2}-\d{2}-\d{3}[A-Z]?)/g)].map(m => m[1]))];
        for (const f of filings) {
          const [y, i] = f.split('-');
          await get('https://lawfilesext.leg.wa.gov/law/WSR/20' + y + '/' + i + '/' + f + '.htm', 'wsr/' + tag + '/' + f + '.htm');
        }
      }
    }
  },
  async dealers() {
    await get('https://wdfw.wa.gov/licenses/dealers', 'wdfw/dealers.html');
    for (const county of COUNTIES) await get('https://wdfw.wa.gov/licenses/dealers?county=' + county, 'wdfw/dealers-' + county + '.html');
  },
  // USGS NHD waterbodies for scoped lakes with no GNIS point (list written by dev/build-seed.cjs).
  async nhd() {
    const list = JSON.parse(fs.readFileSync(path.join(raw, 'nhd-needed.json'), 'utf8'));
    for (const x of list) {
      const env = encodeURIComponent(JSON.stringify({xmin: x.bbox[0], ymin: x.bbox[1], xmax: x.bbox[2], ymax: x.bbox[3], spatialReference: {wkid: 4326}}));
      const where = encodeURIComponent("gnis_name='" + x.name.replace(/'/g, "''") + "'");
      await get('https://hydro.nationalmap.gov/arcgis/rest/services/nhd/MapServer/12/query?where=' + where + '&geometry=' + env +
        '&geometryType=esriGeometryEnvelope&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=gnis_name,gnis_id,areasqkm,ftype,permanent_identifier&returnGeometry=true&outSR=4326&f=json',
        'nhd/' + x.key + '.json');
    }
  },
  // Washington Sport Fishing Rules: the last reprint of each edition in the window.
  async pamphlets() {
    for (const f of ['24WAFW_LR7.pdf', '25WAFW_LR6.pdf', '26WAFW_LR2.pdf']) {
      await get('https://www.eregulations.com/assets/docs/resources/WA/' + f, 'pamphlet/' + f, {binary: true});
    }
  },
  // USGS Topo map images: one per water in the evaluation seed (centered on its GNIS
  // point) and one regional overview. Public domain; credit "U.S. Geological Survey".
  async maps() {
    const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/evaluation/seed.json'), 'utf8'));
    const exp = (bbox, w, h) => 'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/export?bbox=' + bbox.map(v => v.toFixed(5)).join(',') +
      '&bboxSR=4326&imageSR=3857&size=' + w + ',' + h + '&format=jpg&transparent=false&f=image';
    await get(exp([-123.30, 46.90, -121.70, 48.45], 875, 490), 'maps/overview.jpg', {binary: true});
    for (const w of seed.waters) {
      const [dy, dx] = w.kind === 'marine_area' ? [0.16, 0.24] : w.kind === 'river' ? [0.05, 0.075] : [0.014, 0.021];
      await get(exp([w.location.lon - dx, w.location.lat - dy, w.location.lon + dx, w.location.lat + dy], 480, 320), 'maps/' + w.water_id + '.jpg', {binary: true});
    }
  },
  // The complete GNIS Domestic Names file for Washington (staged product, November 2026).
  async gnisfile() {
    await get('https://prd-tnm.s3.amazonaws.com/StagedProducts/GeographicNames/DomesticNames/DomesticNames_WA_Text.zip', 'gnis/DomesticNames_WA_Text.zip', {binary: true});
    await get('https://prd-tnm.s3.amazonaws.com/StagedProducts/GeographicNames/DomesticNames/DomesticNames_WA_Text.xml', 'gnis/DomesticNames_WA_Text.xml');
  },
  // Named GNIS features that span counties: the marine-area namesakes and the scoped rivers.
  async gnisnames() {
    const base = 'https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer/';
    const names = ['Clallam Bay', 'Port Angeles Harbor', 'San Juan Channel', 'Skagit Bay', 'Port Susan', 'Admiralty Inlet', 'Elliott Bay', 'Commencement Bay', 'Hood Canal',
      'Carr Inlet', 'Puyallup River', 'Carbon River', 'Skykomish River', 'Snohomish River', 'Snoqualmie River', 'North Fork Stillaguamish River', 'South Fork Stillaguamish River',
      'Stillaguamish River', 'Green River', 'Lake Washington', 'Lake Sammamish'];
    const where = encodeURIComponent("state_alpha='WA' AND gaz_name IN (" + names.map(n => "'" + n + "'").join(',') + ')');
    for (const layer of [6, 7]) await get(base + layer + '/query?where=' + where + '&outFields=gaz_id,gaz_name,gaz_featureclass,county_name&outSR=4326&returnGeometry=true&f=json', 'gnis/named-' + layer + '.json');
  },
  // USGS GNIS points: lakes and reservoirs (layer 7), stream mouths (6), populated places (3).
  async gnis() {
    const base = 'https://carto.nationalmap.gov/arcgis/rest/services/geonames/MapServer/';
    for (const county of COUNTIES) {
      for (const [layer, name] of [[7, 'hydro'], [6, 'streams'], [3, 'places']]) {
        const where = encodeURIComponent("state_alpha='WA' AND county_name='" + county + "'");
        await get(base + layer + '/query?where=' + where + '&outFields=gaz_id,gaz_name,gaz_featureclass,county_name&outSR=4326&returnGeometry=true&resultRecordCount=5000&f=json',
          'gnis/' + county + '-' + name + '.json');
      }
    }
  }
};
async function main() {
  [raw] = process.argv.slice(2);
  const steps = process.argv.slice(3);
  if (!raw || !steps.length) throw Error('Usage: node dev/collect.cjs <raw-dir> <step...>');
  raw = path.resolve(raw); fs.mkdirSync(raw, {recursive: true}); logFile = path.join(raw, 'requests.jsonl');
  for (const s of steps) { if (!STEPS[s]) throw Error('Unknown step ' + s); console.log('step', s); await STEPS[s](); }
  console.log('done');
}
if (require.main === module) main().catch(e => { console.error(e); process.exitCode = 1; });
module.exports = {get};
