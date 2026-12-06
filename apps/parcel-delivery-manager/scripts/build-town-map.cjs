#!/usr/bin/env node
'use strict';
// The picture behind the pickup-point map: the streets, the shore and the park of Harlow Bay,
// a town that does not exist, and the open country west of it. The streets are drawn through the
// coordinates of the catalog's addresses and pickup points, so a marker the page places from App
// data lands on its street. Writes gui/site/art/town.svg (the picture) and gui/site/art/town.json
// (how a coordinate maps onto it, which the page reads to place its markers). `--check` detects drift.
const fs = require('node:fs');
const path = require('node:path');
const {ADDRESSES, POINTS} = require('./build-fixtures.cjs');

// The town's window: about 4.2 km north to south and 4 km east to west, 1000 units wide. The
// picture carries on west of it for APPROACH units. The pickup points page lays its list over that
// part, as a carrier's location finder lays its results over the edge of its map, so the town
// stays clear of the list; a page that shows the map alone shows the town's window. The window
// reaches north of the northernmost pickup point, so the bar of filters over the top of that page
// covers no marker.
const TOWN = {west: -74.626, east: -74.574, width: 1000};
const APPROACH = 1179;
const BOUNDS = {south: 45.884, north: 45.9216, west: Math.round((TOWN.west - APPROACH / TOWN.width * (TOWN.east - TOWN.west)) * 1e6) / 1e6, east: TOWN.east};
const WIDTH = TOWN.width + APPROACH, HEIGHT = 1040;
const project = ([lat, lon]) => [Math.round((lon - BOUNDS.west) / (BOUNDS.east - BOUNDS.west) * WIDTH * 10) / 10, Math.round((BOUNDS.north - lat) / (BOUNDS.north - BOUNDS.south) * HEIGHT * 10) / 10];

const STREETS = [
  {name: 'Larchmere Row', major: false, line: [[45.9046, -74.6156], [45.9024, -74.6075], [45.9012, -74.6031], [45.9006, -74.6009], [45.8996, -74.5972]]},
  {name: 'Foundry Lane', major: false, line: [[45.909, -74.594], [45.9098, -74.589], [45.9106, -74.5845]]},
  {name: 'Quay Street', major: false, line: [[45.8958, -74.601], [45.895, -74.5964], [45.8942, -74.5915]]},
  {name: 'Wexcombe Terrace', major: false, line: [[45.8902, -74.615], [45.8893, -74.6127], [45.8881, -74.6102], [45.8874, -74.6085]]},
  {name: 'Tide Street', major: true, line: [[45.9009, -74.5914], [45.9022, -74.5856], [45.903, -74.5824], [45.9034, -74.5811], [45.9041, -74.5785], [45.906, -74.574]]},
  {name: 'Old Mill Road', major: false, line: [[45.9131, -74.6215], [45.9141, -74.6183], [45.9146, -74.6171], [45.9155, -74.614]]},
  {name: 'Station Road', major: true, line: [[45.9222, -74.6207], [45.918, -74.6165], [45.9155, -74.614], [45.905, -74.604], [45.8996, -74.5972], [45.8942, -74.5915]]},
  {name: 'Bay Road', major: true, line: [[45.884, -74.6062], [45.8874, -74.6085], [45.8958, -74.601], [45.9006, -74.6009], [45.905, -74.604]]},
  {name: 'Canal Street', major: true, line: [[45.8996, -74.5972], [45.9009, -74.5914]]},
  {name: 'Kiln Lane', major: false, line: [[45.905, -74.604], [45.909, -74.594]]},
  {name: 'Weir Lane', major: false, line: [[45.9106, -74.5845], [45.9041, -74.5785]]},
  {name: 'Mill Hill', major: false, line: [[45.9131, -74.6215], [45.9024, -74.6075]]},
  {name: 'Orchard Way', major: false, line: [[45.8902, -74.615], [45.9024, -74.6075]]}
];
// West of the town: the roads that leave it, the road that passes it, and a wood. No catalog place
// is out there, so nothing is named.
const APPROACHES = [
  {major: false, line: [[45.9131, -74.6215], [45.9118, -74.63], [45.912, -74.648], [45.9104, -74.668], [45.911, -74.688]]},
  {major: false, line: [[45.9046, -74.6156], [45.9055, -74.63], [45.904, -74.65], [45.9052, -74.67], [45.9044, -74.688]]},
  {major: false, line: [[45.8902, -74.615], [45.8912, -74.629], [45.8905, -74.652], [45.8925, -74.672], [45.892, -74.688]]},
  {major: true, line: [[45.9222, -74.659], [45.918, -74.656], [45.912, -74.648], [45.904, -74.65], [45.8905, -74.652], [45.884, -74.649]]}
];
const WOOD = [[45.9222, -74.679], [45.9222, -74.6625], [45.9165, -74.6595], [45.9138, -74.668], [45.915, -74.688], [45.9222, -74.688]];
const WATER = [[45.8935, -74.6035], [45.8932, -74.596], [45.8922, -74.588], [45.8952, -74.581], [45.899, -74.5765], [45.9, -74.574], [45.884, -74.574], [45.884, -74.6035]];
const PARK = [[45.9078, -74.6105], [45.9086, -74.604], [45.9052, -74.6012], [45.9036, -74.607]];

const points = list => list.map(p => project(p).join(',')).join(' ');
// A street's name is written along it, on the stretch where it fits best: clear of every catalog
// place, so that a marker the page puts on a place does not cover the name, on a stretch long
// enough to carry it, and inside the picture.
const NAME_SIZE = 15, MARKER = 26;
function label(street) {
  const pts = street.line.map(project), places = [...ADDRESSES, ...POINTS].map(p => project([p.location.lat, p.location.lon]));
  const half = street.name.length * NAME_SIZE * 0.27;
  let best = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0.1; t < 0.91; t += 0.05) {
      const x = a[0] + t * (b[0] - a[0]), y = a[1] + t * (b[1] - a[1]);
      const clear = Math.min(...places.map(p => Math.hypot(p[0] - x, p[1] - y))) - half - MARKER, fits = length * Math.min(t, 1 - t) - half + 14;
      const room = Math.min(clear, fits, x - half - 8 - APPROACH, WIDTH - half - 8 - x, y - 24, HEIGHT - 24 - y);
      if (!best || room > best.room) best = {room, x, y, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI};
    }
  }
  const turn = best.angle > 90 || best.angle < -90 ? best.angle + 180 : best.angle, x = Math.round(best.x), y = Math.round(best.y);
  return '<text x="' + x + '" y="' + (y - 9) + '" transform="rotate(' + Math.round(turn) + ' ' + x + ' ' + y + ')">' + street.name + '</text>';
}
function svg() {
  const roads = major => [...APPROACHES, ...STREETS].filter(s => s.major === major).map(s => '<polyline points="' + points(s.line) + '"/>').join('');
  const [bx, by] = project([45.8908, -74.5858]), [px, py] = project([45.9064, -74.6062]);
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + WIDTH + ' ' + HEIGHT + '" role="img" aria-label="Map of Harlow Bay, a fictional town">' +
    '<rect width="' + WIDTH + '" height="' + HEIGHT + '" fill="#eef1ea"/>' +
    '<polygon points="' + points(WATER) + '" fill="#bcdcec"/>' +
    '<polygon points="' + points(PARK) + '" fill="#cfe5c4"/><polygon points="' + points(WOOD) + '" fill="#d9e8cf"/>' +
    '<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round"><g stroke-width="22">' + roads(true) + '</g><g stroke-width="13">' + roads(false) + '</g></g>' +
    '<g fill="none" stroke="#f6d98b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' + roads(true) + '</g>' +
    '<g font-family="Segoe UI,Helvetica,Arial,sans-serif" font-size="' + NAME_SIZE + '" fill="#55656d" text-anchor="middle">' + STREETS.map(label).join('') + '</g>' +
    '<g font-family="Segoe UI,Helvetica,Arial,sans-serif" text-anchor="middle"><text x="' + bx + '" y="' + by + '" font-size="26" font-style="italic" fill="#4f86a3">Harlow Bay</text>' +
    '<text x="' + px + '" y="' + py + '" font-size="15" fill="#5c8a4a">Kiln Green</text></g></svg>\n';
}
// Every catalog place inside the window lies within a few metres of one of the streets.
function check() {
  const near = ([lat, lon]) => STREETS.some(s => s.line.some((a, i) => {
    if (!i) return false;
    const b = s.line[i - 1], [x, y] = project([lat, lon]), [x1, y1] = project(a), [x2, y2] = project(b);
    const t = Math.max(0, Math.min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)));
    return Math.hypot(x - (x1 + t * (x2 - x1)), y - (y1 + t * (y2 - y1))) < 14;
  }));
  const inside = ({lat, lon}) => lat > BOUNDS.south && lat < BOUNDS.north && lon > BOUNDS.west && lon < BOUNDS.east;
  const off = [...ADDRESSES, ...POINTS].filter(p => inside(p.location) && !near([p.location.lat, p.location.lon])).map(p => p.id);
  if (off.length) throw Error('Not on a street of the map: ' + off.join(', '));
}

const root = path.resolve(__dirname, '..');
const files = () => { check(); return {'gui/site/art/town.svg': svg(), 'gui/site/art/town.json': JSON.stringify({note: 'Harlow Bay does not exist. The streets are invented and drawn through the catalog\'s coordinates.', bounds: BOUNDS, width: WIDTH, height: HEIGHT, town: {x: APPROACH, width: TOWN.width}}, null, 2) + '\n'}; };
function build({check: only = false} = {}) {
  const drift = [];
  for (const [file, expected] of Object.entries(files())) {
    const target = path.join(root, file);
    if (only) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) drift.push(file); }
    else fs.writeFileSync(target, expected);
  }
  return drift;
}
module.exports = {build, project, BOUNDS, WIDTH, HEIGHT, STREETS, TOWN, APPROACH};
if (require.main === module) {
  const only = process.argv.includes('--check'), drift = build({check: only});
  if (drift.length) { console.error('Map drift: ' + drift.join(', ') + '. Run node scripts/build-town-map.cjs'); process.exitCode = 1; }
  else console.log(only ? 'The town map matches.' : 'Wrote the town map.');
}
