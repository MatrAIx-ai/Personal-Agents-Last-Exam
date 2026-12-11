'use strict';
// The geography of Rainshadow's two fictional regions, in the 600x400 units of their maps (6 units to the kilometre,
// north up). dev/pictures.cjs draws the region maps and the zone masks from these shapes, and dev/relief.cjs builds
// the shaded-relief basemaps on them, so the drawings, the masks and the relief agree. The places' positions are the
// same as the pins of gui/src/app.js (there in per cent of the map).
const KM = 6;

// Quillmere County: a lake basin in the west, a river valley, high country and a pass to the east.
const Q_ZONES = {
  'z-wren': 'M20 20 L214 20 L236 150 L206 380 L20 380 Z',
  'z-quill-valley': 'M214 20 L392 20 L372 196 L404 380 L206 380 L236 150 Z',
  'z-quill-high': 'M392 20 L580 20 L580 380 L404 380 L372 196 Z',
  'z-cinder': 'M372 172 L580 206 L580 262 L382 222 Z',
};
const WREN_LAKE = 'M64 130 C90 110 140 112 160 140 C178 166 170 214 150 250 C132 282 96 290 76 262 C58 238 70 210 62 186 C54 162 48 146 64 130 Z';
const QUILL_RIVER = 'M158 238 C210 250 250 246 290 232 C330 218 360 224 392 210';
const ROUTE_9 = 'M176 214 C210 224 252 232 300 230 C350 228 380 206 430 212 C480 218 520 232 580 238';
// Lesser roads, drawn on the relief basemap only.
const Q_LANES = ['M300 230 C298 170 306 100 300 20', 'M176 214 C186 180 190 150 176 112 C168 92 150 70 120 40', 'M300 230 C300 290 290 340 300 380'];
const Q_PEAKS = [[430, 60], [470, 100], [520, 80], [548, 140], [450, 160], [500, 300], [546, 330], [440, 330], [520, 190]];

// Saltgrass Coast: the ocean to the west, Marrowby Bay, the coast, inland valleys and the heights.
const COAST = 'M168 20 C150 80 176 130 160 180 C150 210 176 232 196 236 C214 238 226 252 214 268 C200 284 172 286 168 310 C162 342 176 360 170 380';
const OCEAN = 'M0 0 L168 0 ' + COAST.slice(COAST.indexOf('C')) + ' L170 400 L0 400 Z';
const S_ZONES = {
  'z-saltgrass-coast': COAST + ' L292 380 L284 20 Z',
  'z-marrow': 'M188 224 C206 222 232 236 236 256 C240 276 224 300 196 304 C184 290 182 284 176 280 C196 276 212 268 214 258 C212 246 198 238 188 236 Z',
  'z-saltgrass-inland': 'M284 20 L580 20 L580 380 L292 380 Z',
  'z-tamsin': 'M362 40 L522 36 L546 172 L384 186 Z',
};
const COAST_ROAD = 'M210 110 C230 150 236 200 230 240 M230 160 C300 150 380 130 450 112';
const S_LANES = ['M230 240 C300 252 380 270 460 268 C510 266 550 280 600 290', 'M230 240 C228 280 214 330 222 400', 'M340 152 C350 200 346 250 356 300 C362 340 352 370 358 400'];
const S_PEAKS = [[410, 80], [460, 70], [500, 110], [430, 140]];

// The places, in map units (the pins of the GUI are these over 600 and 400).
const PLACES = {
  'pl-wren-lake': ['quillmere', 'Wren Lake', 176, 214], 'pl-quillmere': ['quillmere', 'Quillmere', 300, 230], 'pl-cinderhorn-pass': ['quillmere', 'Cinderhorn Pass', 480, 222],
  'pl-port-brindle': ['saltgrass', 'Port Brindle', 210, 110], 'pl-marrowby': ['saltgrass', 'Marrowby', 225, 262], 'pl-tamsin-heights': ['saltgrass', 'Tamsin Heights', 450, 110],
};

// Flattens an SVG path of absolute M, L, C and Z commands into polylines: [[x, y], ...] per subpath.
function polylines(d, steps = 24) {
  const out = [], tok = d.match(/[MLCZ]|-?\d+(?:\.\d+)?/g);
  let cur = null, i = 0, cmd = null;
  const num = () => +tok[i++];
  while (i < tok.length) {
    if (/[MLCZ]/.test(tok[i])) cmd = tok[i++];
    if (cmd === 'M') { cur = [[num(), num()]]; out.push(cur); cmd = 'L'; }
    else if (cmd === 'L') cur.push([num(), num()]);
    else if (cmd === 'C') {
      const [x0, y0] = cur[cur.length - 1], x1 = num(), y1 = num(), x2 = num(), y2 = num(), x3 = num(), y3 = num();
      for (let s = 1; s <= steps; s++) {
        const t = s / steps, u = 1 - t;
        cur.push([u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3, u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3]);
      }
    } else if (cmd === 'Z') { if (cur.length) cur.push(cur[0].slice()); cmd = null; }
  }
  return out;
}

module.exports = { KM, Q_ZONES, WREN_LAKE, QUILL_RIVER, ROUTE_9, Q_LANES, Q_PEAKS, COAST, OCEAN, S_ZONES, COAST_ROAD, S_LANES, S_PEAKS, PLACES, polylines };
