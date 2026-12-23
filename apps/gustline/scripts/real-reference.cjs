'use strict';
// Public reference data the weather.gov pages show besides the forecasts, copied from the raw folder (GUSTLINE_RAW,
// collected on 2026-12-23; each raw folder has a MANIFEST.json with URLs and SHA-256) into the package, read-only:
//   data/archive/glossary.json       the NWS glossary (forecast.weather.gov/glossary.php), terms and definitions as published
//   data/archive/nwr.json            NOAA Weather Radio transmitters of the states the seeds cover (weather.gov/nwr data file)
//   data/archive/hazard-colors.json  the hazards map's colours and names (weather.gov/help-map), in its priority order
//   data/archive/hazards/<instant>.json  the watches, warnings and advisories in effect across the lower 48 states at the
//                                    instants the seeds and captures use (IEM county_zone.geojson archive of NWS VTEC)
//   gui/assets/map/{zones,counties,states}.json  NWS zone, county and state outlines (weather.gov/gis), simplified
//   gui/assets/tiles/{z}/{x}/{y}.jpg USGS National Map topographic tiles (public domain) around the seeds' places
//
//   GUSTLINE_RAW=/path/to/raw node scripts/real-reference.cjs
const fs = require('node:fs'), path = require('node:path');
const RAW = process.env.GUSTLINE_RAW || path.join(process.env.HOME || '', 'PALE-raw/gustline');
const APP = path.join(__dirname, '..'), ARCHIVE = path.join(APP, 'data', 'archive'), ASSETS = path.join(APP, 'gui', 'assets');
const read = f => JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
const write = (file, value, perLine = false) => {
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, perLine && Array.isArray(value) ? '[\n' + value.map(x => JSON.stringify(x)).join(',\n') + '\n]\n' : JSON.stringify(value) + '\n');
};

// The glossary keeps each definition's plain text and its structure (text runs with bold, lists, tables) as data.
const blocks = require('./glossary-blocks.cjs').glossaryBlocks(RAW), terms = read('glossary/glossary.json');
write(path.join(ARCHIVE, 'glossary.json'), terms.map((t, i) => ({...t, ...(blocks[i] && blocks[i].term === t.term ? {blocks: blocks[i].blocks} : {})})), true);
// The weather radio listing with the date its data file was retrieved ("This information was current on ...").
const nwrFile = read('nwr/MANIFEST.json').find(x => /ccl-data/.test(x.file));
write(path.join(ARCHIVE, 'nwr.json'), {current_on: nwrFile ? nwrFile.retrieved_at : null, transmitters: read('nwr/nwr.json')});
write(path.join(ARCHIVE, 'hazard-colors.json'), read('hazards/hazard-colors.json').map(({name, priority, phenomena_significance, hex}) => ({name, priority, phenomena_significance, hex})), true);
for (const f of fs.readdirSync(path.join(RAW, 'hazards')).filter(f => /^hazards-\d{8}T\d{4}\.json$/.test(f))) {
  const rows = read('hazards/' + f).map(r => ({ugc: r.ugc, code: `${r.phenomena}.${r.significance}`, wfo: r.wfo, eventid: r.eventid, issue: r.issue, expire: r.expire, in_effect: r.in_effect}));
  write(path.join(ARCHIVE, 'hazards', f.slice(8)), rows, true);
}
// Outlines: [code, name, rings, office] with rings as flat [lon, lat, ...] arrays, which the pages draw on a canvas, and
// the forecast office (CWA) the zone or county belongs to.
function outlines(file, codeOf, nameOf) {
  const gj = read(file), out = [];
  for (const f of gj.features) {
    const g = f.geometry, polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
    out.push([codeOf(f.properties), nameOf(f.properties), polys.flatMap(p => p.map(ring => ring.flat())), f.properties.CWA || f.properties.WFO || null]);
  }
  return out;
}
write(path.join(ASSETS, 'map', 'zones.json'), outlines('zones/zones-simplified.geojson', p => `${p.STATE}Z${p.ZONE}`, p => p.NAME));
write(path.join(ASSETS, 'map', 'states.json'), outlines('zones/states-simplified.geojson', p => p.STATE, p => p.NAME));
if (fs.existsSync(path.join(RAW, 'zones/marine-simplified.geojson'))) write(path.join(ASSETS, 'map', 'marine.json'), outlines('zones/marine-simplified.geojson', p => p.UGC || p.ID, p => p.NAME));
if (fs.existsSync(path.join(RAW, 'zones/counties-simplified.geojson'))) write(path.join(ASSETS, 'map', 'counties.json'), outlines('zones/counties-simplified.geojson', p => p.UGC, p => p.COUNTYNAME));
fs.cpSync(path.join(RAW, 'tiles'), path.join(ASSETS, 'tiles'), {recursive: true, filter: src => !src.endsWith('MANIFEST.json')});
console.log('reference data written');
