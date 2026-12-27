#!/usr/bin/env node
'use strict';
// The picture behind the pickup-point map is a real topographic map, not a drawing: one image
// rendered by Natural Resources Canada's CanVec web map service, stored in the package as
// gui/site/art/town.png. PROVENANCE.md records the source, the licence and the credit.
//
// This script holds the one definition of what that picture covers:
//   node scripts/build-town-map.cjs          write gui/site/art/town.json from the stored picture
//   node scripts/build-town-map.cjs --url    print the request that produces the picture
//   node scripts/build-town-map.cjs --fetch  ask the service again and store the answer (network)
//   node scripts/build-town-map.cjs --check  detect drift; never touches the network
// town.json says how a coordinate maps onto the picture; the page reads it to place its markers
// from the coordinates the App returns.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// The town's window: about 4.2 km north to south and 4 km east to west, 1000 units wide. The
// picture carries on west of it for APPROACH units. The pickup points page lays its list over that
// part, as a carrier's location finder lays its results over the edge of its map, so the town
// stays clear of the list; a page that shows the map alone shows the town's window. The window
// reaches north of the northernmost pickup point, so the bar of filters over the top of that page
// covers no marker.
const TOWN = {west: -72.523, east: -72.471, width: 1000};
const APPROACH = 1179;
const BOUNDS = {south: 45.8576, north: 45.8952, west: Math.round((TOWN.west - APPROACH / TOWN.width * (TOWN.east - TOWN.west)) * 1e6) / 1e6, east: TOWN.east};
const WIDTH = TOWN.width + APPROACH, HEIGHT = 1040;
const project = ([lat, lon]) => [Math.round((lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west) * WIDTH * 10) / 10, Math.round((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south) * HEIGHT * 10) / 10];

// One WMS GetMap request. Latitude and longitude are drawn as straight axes (EPSG:4326), which is
// how the page places a marker. Land, water, built-up areas and roads are asked for; the layer
// of place names is not, because the addresses of this App are invented.
const SOURCE = {
  provider: 'Natural Resources Canada',
  product: 'CanVec series, topographic data of Canada',
  service: 'https://maps.geogratis.gc.ca/wms/canvec_en',
  layers: ['land', 'hydro', 'man_made', 'transport'],
  licence: 'Open Government Licence - Canada',
  licence_url: 'https://open.canada.ca/en/open-government-licence-canada',
  credit: 'Contains information licensed under the Open Government Licence – Canada. Map data: Natural Resources Canada, CanVec.',
  retrieved: '2026-12-27'
};
const requestUrl = () => SOURCE.service + '?' + new URLSearchParams({SERVICE: 'WMS', VERSION: '1.1.1', REQUEST: 'GetMap', LAYERS: SOURCE.layers.join(','), STYLES: '', SRS: 'EPSG:4326',
  BBOX: [BOUNDS.west, BOUNDS.south, BOUNDS.east, BOUNDS.north].join(','), WIDTH: String(WIDTH), HEIGHT: String(HEIGHT), FORMAT: 'image/png; mode=8bit'});

const root = path.resolve(__dirname, '..');
const PICTURE = 'gui/site/art/town.png', INDEX = 'gui/site/art/town.json';
// The width and height a PNG file states in its header.
function pngSize(bytes) {
  if (bytes.length < 24 || bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a' || bytes.subarray(12, 16).toString('latin1') !== 'IHDR') throw Error(PICTURE + ' is not a PNG picture.');
  return {width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20)};
}
function index(bytes) {
  // No address of another origin is written into a file the page reads: the service and the
  // licence are named in this script and in PROVENANCE.md.
  return JSON.stringify({
    note: 'How a coordinate maps onto town.png.',
    picture: 'town.png', sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bounds: BOUNDS, width: WIDTH, height: HEIGHT, town: {x: APPROACH, width: TOWN.width},
    credit: SOURCE.credit
  }, null, 2) + '\n';
}
// Every ledger the package ships uses the same town: the catalog, the default seed, each seed scenario and the evaluation dataset.
function ledgers() {
  const seeds = path.join(root, 'fixtures/seeds');
  return ['fixtures/catalog.json', 'fixtures/minimal.json', ...fs.readdirSync(seeds).filter(f => /^\d\d-.*\.json$/.test(f)).sort().map(f => 'fixtures/seeds/' + f),
    'fixtures/history/' + require('../fixtures/history/index.json').ledger]
    .map(file => ({file, data: JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'))}));
}
// In each of them every pickup point lies inside the town's window of the picture, and so does at least one address.
function check(bytes) {
  const size = pngSize(bytes);
  if (size.width !== WIDTH || size.height !== HEIGHT) throw Error(PICTURE + ' is ' + size.width + ' by ' + size.height + ', not ' + WIDTH + ' by ' + HEIGHT + '.');
  const inTown = ({lat, lon}) => lat > BOUNDS.south && lat < BOUNDS.north && lon > TOWN.west && lon < TOWN.east;
  for (const {file, data} of ledgers()) {
    const out = (data.pickup_points || []).filter(p => !inTown(p.location)).map(p => p.id);
    if (out.length) throw Error(file + ': pickup points outside the town\'s window of the map: ' + out.join(', '));
    if (!(data.addresses || []).some(a => inTown(a.location))) throw Error(file + ': no address lies inside the town\'s window of the map.');
  }
}
function build({check: only = false} = {}) {
  const file = path.join(root, PICTURE);
  if (!fs.existsSync(file)) return [PICTURE];
  const bytes = fs.readFileSync(file), expected = index(bytes), target = path.join(root, INDEX);
  check(bytes);
  if (!only) { fs.writeFileSync(target, expected); return []; }
  return !fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected ? [INDEX] : [];
}
module.exports = {build, project, requestUrl, BOUNDS, WIDTH, HEIGHT, TOWN, APPROACH, SOURCE, PICTURE, INDEX};
if (require.main === module) (async () => {
  if (process.argv.includes('--url')) return console.log(requestUrl());
  if (process.argv.includes('--fetch')) {
    const answer = await fetch(requestUrl());
    const bytes = Buffer.from(await answer.arrayBuffer());
    if (!answer.ok || !(answer.headers.get('content-type') || '').startsWith('image/png')) throw Error('The map service did not return a picture: ' + answer.status + ' ' + bytes.subarray(0, 200).toString('utf8'));
    pngSize(bytes);
    fs.writeFileSync(path.join(root, PICTURE), bytes);
  }
  const only = process.argv.includes('--check'), drift = build({check: only});
  if (drift.length) { console.error('Map drift: ' + drift.join(', ') + '. Run node scripts/build-town-map.cjs'); process.exitCode = 1; }
  else console.log(only ? 'The town map matches.' : 'Wrote the town map index.');
})().catch(e => { console.error(e.message); process.exitCode = 1; });
