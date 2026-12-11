#!/usr/bin/env node
'use strict';
// Authoring-time script, never run by the App or the host.
//   node dev/pictures.cjs          write the picture files of gui/www (icon.svg and img/)
//   node dev/pictures.cjs --check  exit 1 if a committed picture differs from a fresh drawing
// Draws Rainshadow's pictures: the weather pictures of the forecast tiles, the two regions' maps (a plain drawing with
// a mask per forecast zone, which the pages use to tint a zone in the colour of a hazard; a shaded-relief basemap from
// dev/relief.cjs, the only PNG files; layers of roads and rivers and of zone edges to lay over it), the logo, the site
// banner and the favicon, the thumbnails of the hourly graph, the tabular forecast and the App's other pages, and the
// air-quality category badges.
// Everything is drawn here, by this script, for Rainshadow's fictional regions; nothing is taken from another site.
const fs = require('node:fs'), path = require('node:path');
const WWW = path.resolve(__dirname, '../gui/www');
const check = process.argv.includes('--check');
const out = new Map();
const write = (rel, text) => out.set(rel, text.trim() + '\n');
const writeBinary = (rel, buf) => out.set(rel, buf);
const f1 = v => v.toFixed(1);
const range = n => Array.from({ length: n }, (_, i) => i);

// ---- weather icons: 86x86 tiles -----------------------------------------------------------------------------------
const BG = {
  day: ['#2a7dd3', '#9fd0f6'], night: ['#0a1d38', '#30507c'], grey: ['#7f909f', '#cfd8e0'],
  storm: ['#3b4652', '#86919c'], fog: ['#aab4bd', '#e5e9ed'], haze: ['#c79a5d', '#ecd9b3'], smoke: ['#8a7b6e', '#cdbfae'],
  hot: ['#e8772e', '#ffd27a'], cold: ['#7fb0d9', '#e6f3fc'],
};
const tile = (bg, body, title) => {
  const [a, b] = BG[bg];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 86 86" width="86" height="86" role="img" aria-label="${title}">
<title>${title}</title>
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="86" height="86" fill="url(#g)"/>
${body}
</svg>`;
};
const sun = (x, y, r) => '<g stroke="#ffd84a" stroke-width="3" stroke-linecap="round">' + range(8).map(i => i * Math.PI / 4).map(t =>
  `<line x1="${f1(x + Math.cos(t) * r * 1.35)}" y1="${f1(y + Math.sin(t) * r * 1.35)}" x2="${f1(x + Math.cos(t) * r * 1.8)}" y2="${f1(y + Math.sin(t) * r * 1.8)}"/>`).join('') +
  `</g><circle cx="${x}" cy="${y}" r="${r}" fill="#ffd84a"/><circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.45)}" fill="#ffe98f"/>`;
const moon = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#f4eec8"/><circle cx="${f1(x + r * 0.5)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.88)}" fill="#0f2747"/>` +
  [[62, 14], [70, 30], [16, 62], [74, 58], [54, 70]].map(([sx, sy]) => `<circle cx="${sx}" cy="${sy}" r="1.1" fill="#e9eefc"/>`).join('');
const cloud = (x, y, w, fill = '#ffffff', edge = '#d5dde5') => {
  const s = w / 60;
  return `<g fill="${fill}" stroke="${edge}" stroke-width="1.2">` +
    `<ellipse cx="${f1(x + 18 * s)}" cy="${f1(y + 2 * s)}" rx="${f1(14 * s)}" ry="${f1(11 * s)}"/>` +
    `<ellipse cx="${f1(x + 34 * s)}" cy="${f1(y - 6 * s)}" rx="${f1(17 * s)}" ry="${f1(15 * s)}"/>` +
    `<ellipse cx="${f1(x + 48 * s)}" cy="${f1(y + 3 * s)}" rx="${f1(12 * s)}" ry="${f1(10 * s)}"/>` +
    `<rect x="${f1(x + 6 * s)}" y="${f1(y + 2 * s)}" width="${f1(48 * s)}" height="${f1(11 * s)}" rx="${f1(5 * s)}"/></g>` +
    `<rect x="${f1(x + 7 * s)}" y="${f1(y + 1 * s)}" width="${f1(46 * s)}" height="${f1(10 * s)}" fill="${fill}"/>`;
};
const rain = (n = 5, color = '#1c5ea8', x0 = 20, dx = 11, y = 58, length = 12) => `<g stroke="${color}" stroke-width="2.6" stroke-linecap="round">` +
  range(n).map(i => `<line x1="${x0 + i * dx}" y1="${y + (i % 2) * 6}" x2="${x0 + i * dx - 4}" y2="${y + (i % 2) * 6 + length}"/>`).join('') + '</g>';
const snow = (n = 5, x0 = 20, dx = 11, y = 62) => range(n).map(i => {
  const cx = x0 + i * dx, cy = y + (i % 2) * 8;
  return `<g stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"><line x1="${cx - 4}" y1="${cy}" x2="${cx + 4}" y2="${cy}"/><line x1="${cx - 2}" y1="${cy - 3.5}" x2="${cx + 2}" y2="${cy + 3.5}"/><line x1="${cx + 2}" y1="${cy - 3.5}" x2="${cx - 2}" y2="${cy + 3.5}"/></g>`;
}).join('');
const bolt = (x, y) => `<polygon points="${x},${y} ${x - 9},${y + 16} ${x - 1},${y + 16} ${x - 6},${y + 30} ${x + 10},${y + 10} ${x + 2},${y + 10} ${x + 7},${y}" fill="#ffd84a" stroke="#b7791f" stroke-width="1"/>`;
const bands = (color, ys, x1 = 10, x2 = 76, w = 4) => `<g stroke="${color}" stroke-width="${w}" stroke-linecap="round">` +
  ys.map((y, i) => `<line x1="${x1 + (i % 2) * 6}" y1="${y}" x2="${x2 - (i % 2) * 4}" y2="${y}"/>`).join('') + '</g>';
const wind = (color = '#ffffff') => `<g fill="none" stroke="${color}" stroke-width="3.2" stroke-linecap="round">` +
  '<path d="M10 34 H52 a8 8 0 1 0 -8 -8"/><path d="M10 48 H64 a8 8 0 1 1 -8 8"/><path d="M14 62 H40"/></g>';
const ICONS = {
  skc: ['day', sun(43, 43, 15), 'Sunny'],
  nskc: ['night', moon(40, 40, 17), 'Clear'],
  few: ['day', sun(36, 34, 13) + cloud(36, 58, 40), 'Mostly sunny'],
  nfew: ['night', moon(34, 34, 14) + cloud(38, 60, 38, '#dfe6ef', '#b7c3d1'), 'Mostly clear'],
  sct: ['day', sun(30, 30, 12) + cloud(18, 54, 58), 'Partly cloudy'],
  nsct: ['night', moon(30, 30, 13) + cloud(18, 56, 58, '#dfe6ef', '#b7c3d1'), 'Partly cloudy'],
  bkn: ['grey', sun(26, 24, 9) + cloud(6, 40, 52, '#eef2f6') + cloud(26, 56, 56), 'Mostly cloudy'],
  nbkn: ['night', moon(26, 24, 10) + cloud(6, 40, 52, '#c9d3de', '#a8b5c4') + cloud(26, 56, 56, '#dfe6ef', '#b7c3d1'), 'Mostly cloudy'],
  ovc: ['grey', cloud(4, 32, 56, '#e3e8ee') + cloud(26, 48, 58, '#f6f8fa') + cloud(8, 62, 46, '#ffffff'), 'Cloudy'],
  fg: ['fog', cloud(14, 30, 58, '#f3f5f7', '#dfe4e9') + bands('#ffffff', [52, 61, 70, 79]), 'Fog'],
  hz: ['haze', sun(43, 32, 12) + bands('#fff4e0', [54, 64, 74], 10, 76, 3.5), 'Haze'],
  fu: ['smoke', bands('#e9ddd0', [22, 34, 46, 58, 70], 10, 76, 5) + '<circle cx="62" cy="24" r="8" fill="#f3b35c" opacity=".8"/>', 'Smoke'],
  ra: ['grey', cloud(14, 30, 58, '#f1f4f7') + rain(5), 'Rain'],
  nra: ['night', cloud(14, 30, 58, '#dfe6ef', '#b7c3d1') + rain(5, '#8cc4f6'), 'Rain'],
  hra: ['storm', cloud(10, 26, 64, '#cdd5dd', '#a8b3bd') + rain(6, '#1b4f8f', 14, 11, 52, 18), 'Heavy rain'],
  shra: ['day', sun(26, 24, 10) + cloud(18, 40, 54) + rain(4, '#1c5ea8', 28, 11, 60, 11), 'Showers'],
  tsra: ['storm', cloud(12, 26, 62, '#b9c2cb', '#939ea9') + bolt(46, 42) + rain(2, '#cfe3f6', 22, 44, 52, 12), 'Thunderstorms'],
  ntsra: ['night', cloud(12, 26, 62, '#b9c2cb', '#939ea9') + bolt(46, 42), 'Thunderstorms'],
  sn: ['cold', cloud(14, 28, 58, '#ffffff', '#c6d5e2') + snow(5), 'Snow'],
  nsn: ['night', cloud(14, 28, 58, '#dfe6ef', '#b7c3d1') + snow(5), 'Snow'],
  ip: ['grey', cloud(14, 28, 58, '#f1f4f7') + rain(3, '#1c5ea8', 22, 22, 58, 10) + snow(2, 33, 22, 64), 'Sleet'],
  wind: ['day', wind(), 'Windy'],
  hot: ['hot', sun(43, 40, 16) + bands('#ffe2b0', [70, 78], 14, 72, 2.5), 'Hot'],
  cold: ['cold', '<g stroke="#ffffff" stroke-width="3" stroke-linecap="round">' + range(6).map(i => i * Math.PI / 3).map(t =>
    `<line x1="${f1(43 + Math.cos(t) * 6)}" y1="${f1(43 + Math.sin(t) * 6)}" x2="${f1(43 + Math.cos(t) * 24)}" y2="${f1(43 + Math.sin(t) * 24)}"/>`).join('') + '</g>', 'Cold'],
};
// The forecast tiles' pictures are photographic in look, as the weather service's are: a sky graded from the zenith
// to the horizon, the sun's glare or the moon, clouds with soft, torn edges and light from above, rain streaks, snow,
// fog banks. They are drawn here (fractal noise for the cloud edges and texture), not taken from photographs, so the
// credit for each is this script; the flat drawings above stay as the titles' source.
const PHOTO_SKY = {
  day: ['#1f5fa8', '#5f9fdc', '#a9d0f0'], night: ['#020a1e', '#0c2147', '#24426e'], grey: ['#6c7c8c', '#98a6b3', '#c3ccd4'],
  storm: ['#20262e', '#3c4652', '#65717c'], fog: ['#9aa5ae', '#c0c8ce', '#e1e5e8'], haze: ['#b38450', '#d8b07a', '#efd8ad'],
  smoke: ['#6e5f52', '#9c8774', '#c8b59c'], hot: ['#d9581e', '#f2a03a', '#ffd98a'], cold: ['#5f8fbf', '#9fc3e3', '#e3f1fb'],
};
function photo(code, title) {
  const [bg] = ICONS[code], [z, m, h] = PHOTO_SKY[bg], night = bg === 'night';
  const defs = [`<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${z}"/><stop offset=".55" stop-color="${m}"/><stop offset="1" stop-color="${h}"/></linearGradient>`,
    '<radialGradient id="glare"><stop offset="0" stop-color="#ffffff"/><stop offset=".16" stop-color="#fffbe6"/><stop offset=".32" stop-color="#ffe9a6" stop-opacity=".85"/><stop offset="1" stop-color="#ffd76b" stop-opacity="0"/></radialGradient>',
    '<radialGradient id="moonlit"><stop offset="0" stop-color="#fbf8ea"/><stop offset=".85" stop-color="#e8e2c6"/><stop offset="1" stop-color="#cfc8a8"/></radialGradient>',
    '<filter id="torn" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".06" numOctaves="4" seed="7"/><feDisplacementMap in="SourceGraphic" scale="10" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="1.1"/></filter>',
    '<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".09" numOctaves="3" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .52  0 0 0 0 .56  .55 0 0 0 0" result="g"/><feComposite in="g" in2="SourceGraphic" operator="in"/></filter>',
    '<filter id="soft"><feGaussianBlur stdDeviation="1.4"/></filter><filter id="softer"><feGaussianBlur stdDeviation="3.2"/></filter>',
    '<filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>',
    '<linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#e4e9ee"/><stop offset="1" stop-color="#a9b4be"/></linearGradient>',
    '<linearGradient id="dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8d98a3"/><stop offset=".55" stop-color="#5b6672"/><stop offset="1" stop-color="#39424c"/></linearGradient>',
    '<linearGradient id="dim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c5ced9"/><stop offset=".6" stop-color="#8e9cad"/><stop offset="1" stop-color="#5d6b7c"/></linearGradient>'];
  // A cloud: overlapping puffs, torn at the edges, lit from above, with a grain of texture over it.
  const puff = (x, y, w, fill = 'url(#lit)') => { const r = w / 5; const blobs = [[0, .55, 1], [.9, 0, 1.35], [2, -.25, 1.6], [3.15, .1, 1.3], [4, .6, .95], [2, .7, 1.5]];
    return `<g filter="url(#torn)"><g fill="${fill}">` + blobs.map(([dx, dy, k]) => `<circle cx="${f1(x + dx * r)}" cy="${f1(y + dy * r)}" r="${f1(r * k)}"/>`).join('') + '</g></g>' +
      `<g filter="url(#grain)" opacity=".45">` + blobs.map(([dx, dy, k]) => `<circle cx="${f1(x + dx * r)}" cy="${f1(y + dy * r)}" r="${f1(r * k * .9)}"/>`).join('') + '</g>'; };
  const sunAt = (x, y, k = 1) => `<circle cx="${x}" cy="${y}" r="${f1(30 * k)}" fill="url(#glare)"/><circle cx="${x}" cy="${y}" r="${f1(7 * k)}" fill="#ffffff"/>`;
  const moonAt = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${f1(r * 2.2)}" fill="#c9d6f0" opacity=".12" filter="url(#softer)"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#moonlit)"/>` +
    `<g filter="url(#grain)" opacity=".5"><circle cx="${x}" cy="${y}" r="${r}"/></g>` + `<circle cx="${f1(x + r * .55)}" cy="${f1(y - r * .25)}" r="${f1(r * .92)}" fill="${z}" opacity=".93"/>`;
  const stars = night ? [[14, 12], [64, 10], [74, 30], [20, 40], [56, 22], [36, 8], [8, 26]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? .6 : .9}" fill="#ffffff" opacity=".85"/>`).join('') : '';
  const streaks = (n, color = '#e9f2fb', y0 = 52, len = 20, op = .55) => `<g stroke="${color}" stroke-width="1.3" stroke-linecap="round" opacity="${op}" filter="url(#soft)">` +
    range(n).map(i => { const x = 6 + i * (76 / n) + (i % 2) * 3; return `<line x1="${f1(x)}" y1="${y0 + (i % 3) * 4}" x2="${f1(x - 6)}" y2="${y0 + (i % 3) * 4 + len}"/>`; }).join('') + '</g>';
  const flakes = (n, y0 = 50) => '<g fill="#ffffff">' + range(n).map(i => `<circle cx="${f1(8 + (i * 37) % 72)}" cy="${f1(y0 + ((i * 23) % 30))}" r="${f1(1 + (i % 3) * .6)}" opacity="${f1(.6 + (i % 4) * .1)}"/>`).join('') + '</g>';
  const bands = (ys, op = .75) => `<g fill="#ffffff" opacity="${op}" filter="url(#softer)">` + ys.map((y, i) => `<rect x="-6" y="${y}" width="98" height="${7 + (i % 2) * 3}" rx="4"/>`).join('') + '</g>';
  const bolt = `<polygon points="46,36 36,56 44,56 38,76 56,50 47,50 53,36" fill="#fff9d6" filter="url(#glow)"/>`;
  const BODY = {
    skc: sunAt(43, 40), nskc: moonAt(42, 40, 15),
    few: sunAt(30, 28) + puff(30, 58, 46), nfew: moonAt(30, 28, 12) + puff(34, 60, 42, 'url(#dim)'),
    sct: sunAt(26, 24, .9) + puff(14, 50, 52) + puff(50, 64, 32), nsct: moonAt(26, 24, 11) + puff(14, 52, 52, 'url(#dim)'),
    bkn: sunAt(24, 20, .7) + puff(-4, 36, 56) + puff(30, 52, 56), nbkn: moonAt(24, 22, 10) + puff(-4, 38, 56, 'url(#dim)') + puff(30, 54, 56, 'url(#dim)'),
    ovc: puff(-10, 24, 60) + puff(30, 34, 60) + puff(-6, 56, 62) + puff(34, 66, 58),
    fg: puff(-10, 20, 60, 'url(#dim)') + bands([46, 56, 66, 76]),
    hz: `<circle cx="44" cy="34" r="22" fill="#fff3c4" opacity=".55" filter="url(#softer)"/><circle cx="44" cy="34" r="9" fill="#fff6d8" opacity=".9"/>` + bands([52, 64, 76], .35),
    fu: `<circle cx="58" cy="26" r="10" fill="#ff9d3b" opacity=".75" filter="url(#soft)"/>` + bands([18, 32, 46, 60, 74], .28),
    ra: puff(-10, 18, 60, 'url(#dark)') + puff(30, 26, 58, 'url(#dark)') + streaks(14), nra: puff(-10, 18, 60, 'url(#dark)') + puff(30, 26, 58, 'url(#dark)') + streaks(14, '#b8cff0'),
    hra: puff(-12, 14, 64, 'url(#dark)') + puff(28, 22, 62, 'url(#dark)') + streaks(22, '#dbe8f7', 44, 30, .7),
    shra: sunAt(22, 18, .7) + puff(14, 34, 56, 'url(#dark)') + streaks(9, '#e9f2fb', 60, 16),
    tsra: puff(-12, 12, 64, 'url(#dark)') + puff(28, 20, 62, 'url(#dark)') + bolt + streaks(8, '#dbe8f7', 56, 18, .45),
    ntsra: puff(-12, 12, 64, 'url(#dark)') + puff(28, 20, 62, 'url(#dark)') + bolt,
    sn: puff(-10, 16, 60) + puff(30, 24, 58) + flakes(22), nsn: puff(-10, 16, 60, 'url(#dim)') + puff(30, 24, 58, 'url(#dim)') + flakes(22),
    ip: puff(-10, 16, 60, 'url(#dark)') + puff(30, 24, 58, 'url(#dark)') + streaks(7, '#e9f2fb', 54, 14) + flakes(10, 58),
    wind: puff(-14, 18, 34) + puff(40, 40, 30) + `<g fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round" opacity=".8" filter="url(#soft)"><path d="M6 56 C26 50 46 60 80 52"/><path d="M10 66 C32 60 52 70 82 62"/><path d="M4 76 C24 70 50 78 74 72"/></g>`,
    hot: sunAt(43, 36, 1.25) + `<g opacity=".35" filter="url(#softer)"><rect x="-5" y="64" width="96" height="9" fill="#fff1c8"/><rect x="-5" y="76" width="96" height="7" fill="#fff1c8"/></g>`,
    cold: `<g filter="url(#grain)" opacity=".6"><rect width="86" height="86"/></g>` + `<g stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" opacity=".9" filter="url(#glow)">` + range(6).map(i => i * Math.PI / 3).map(t =>
      `<line x1="${f1(43 + Math.cos(t) * 5)}" y1="${f1(43 + Math.sin(t) * 5)}" x2="${f1(43 + Math.cos(t) * 22)}" y2="${f1(43 + Math.sin(t) * 22)}"/>`).join('') + '</g>',
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 86 86" width="86" height="86" role="img" aria-label="${title}">
<title>${title}</title>
<defs>${defs.join('')}</defs>
<rect width="86" height="86" fill="url(#sky)"/>${stars}
${BODY[code]}
</svg>`;
}
for (const [name, [, , title]] of Object.entries(ICONS)) write('img/wx/' + name + '.svg', photo(name, title));

// ---- region maps: 600x400, with a mask file per forecast zone ---------------------------------------------------
// The shapes are those of dev/geography.cjs: Quillmere County, a lake basin in the west, a river valley, high country
// and a pass to the east; the Saltgrass Coast, the ocean to the west, Marrowby Bay, the coast, inland valleys and the
// heights.
const GEO = require('./geography.cjs'), RELIEF = require('./relief.cjs');
const { Q_ZONES, COAST, S_ZONES } = GEO;
const REGIONS = {
  quillmere: ['Quillmere County', Q_ZONES, {
    'z-wren': ['Wren Lake Basin', 100, 340], 'z-quill-valley': ['Quillmere Valley', 300, 70], 'z-quill-high': ['Quillmere High Country', 486, 70],
    'z-cinder': ['Cinderhorn Pass Corridor', 486, 282] }],
  saltgrass: ['Saltgrass Coast', S_ZONES, {
    'z-saltgrass-coast': ['Saltgrass Coast', 232, 60], 'z-marrow': ['Marrowby Bay Shore', 262, 322], 'z-saltgrass-inland': ['Saltgrass Inland Valleys', 440, 330],
    'z-tamsin': ['Tamsin Heights', 452, 200] }],
};
const peaks = points => points.map(([x, y]) => `<path d="M${x - 14} ${y + 10} L${x} ${y - 10} L${x + 14} ${y + 10} Z" fill="#d8d3c7" stroke="#a49c8b" stroke-width="1"/><path d="M${x - 4} ${y - 3} L${x} ${y - 10} L${x + 4} ${y - 3} Z" fill="#ffffff"/>`).join('');
const trees = points => points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#bfd5b7"/>`).join('');
function baseMap(key) {
  const [name, zones, labels] = REGIONS[key];
  const parts = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400" role="img" aria-label="Map of ${name} with its forecast zones">`,
    `<title>${name}: forecast zones</title>`, '<rect width="600" height="400" fill="#f3f1ea"/>'];
  if (key === 'quillmere') parts.push(
    '<path d="M214 20 L392 20 L372 196 L404 380 L206 380 L236 150 Z" fill="#eef1e6"/>',
    '<path d="M392 20 L580 20 L580 380 L404 380 L372 196 Z" fill="#eeeae0"/>',
    peaks(GEO.Q_PEAKS),
    trees([[60, 60], [80, 70], [150, 60], [170, 300], [60, 320], [90, 350], [280, 110], [330, 330], [250, 300]]),
    `<path d="${GEO.WREN_LAKE}" fill="#9ccbea" stroke="#5d9ac7" stroke-width="2"/>`,
    '<text x="112" y="196" font-family="Arial,sans-serif" font-size="12" font-style="italic" fill="#2f6e9f" text-anchor="middle">Wren Lake</text>',
    `<path d="${GEO.QUILL_RIVER}" fill="none" stroke="#5d9ac7" stroke-width="3"/>`,
    '<text x="262" y="262" font-family="Arial,sans-serif" font-size="10" font-style="italic" fill="#2f6e9f">Quill River</text>',
    `<path d="${GEO.ROUTE_9}" fill="none" stroke="#ffffff" stroke-width="6"/>`,
    `<path d="${GEO.ROUTE_9}" fill="none" stroke="#c0392b" stroke-width="2.4"/>`,
    '<text x="560" y="230" font-family="Arial,sans-serif" font-size="10" fill="#7b2a1f" text-anchor="end">Route 9</text>');
  else parts.push(
    `<path d="${GEO.OCEAN}" fill="#a8d0ec"/>`,
    '<path d="M284 20 L580 20 L580 380 L292 380 Z" fill="#eef1e6"/>',
    '<path d="M362 40 L522 36 L546 172 L384 186 Z" fill="#eeeae0"/>',
    peaks(GEO.S_PEAKS),
    trees([[320, 60], [340, 240], [380, 300], [520, 260], [300, 330], [560, 220]]),
    '<path d="' + COAST + '" fill="none" stroke="#5d9ac7" stroke-width="2"/>',
    '<text x="70" y="200" font-family="Arial,sans-serif" font-size="13" font-style="italic" fill="#2f6e9f" text-anchor="middle">Pacific Ocean</text>',
    '<text x="204" y="258" font-family="Arial,sans-serif" font-size="9" font-style="italic" fill="#2f6e9f" text-anchor="middle">Marrowby Bay</text>',
    `<path d="${GEO.COAST_ROAD}" fill="none" stroke="#ffffff" stroke-width="6"/>`,
    `<path d="${GEO.COAST_ROAD}" fill="none" stroke="#c0392b" stroke-width="2.4"/>`,
    '<text x="330" y="160" font-family="Arial,sans-serif" font-size="10" fill="#7b2a1f">Coast Road</text>');
  for (const d of Object.values(zones)) parts.push(`<path d="${d}" fill="none" stroke="#6f6550" stroke-width="1.3" stroke-dasharray="5 4"/>`);
  for (const [label, x, y] of Object.values(labels)) parts.push(`<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#4d4638" text-anchor="middle" letter-spacing=".5">${label.toUpperCase()}</text>`);
  parts.push(`<text x="590" y="394" font-family="Arial,sans-serif" font-size="10" fill="#4d4638" text-anchor="end">${name}</text>`,
    '<g transform="translate(24 360)"><rect width="60" height="5" fill="#4d4638"/><rect x="30" width="30" height="5" fill="#ffffff" stroke="#4d4638"/><text x="0" y="18" font-family="Arial,sans-serif" font-size="9" fill="#4d4638">0</text><text x="60" y="18" font-family="Arial,sans-serif" font-size="9" fill="#4d4638" text-anchor="middle">10 km</text></g>',
    '<g transform="translate(570 40)"><path d="M0 -16 L7 6 L0 1 L-7 6 Z" fill="#4d4638"/><text y="20" font-family="Arial,sans-serif" font-size="10" fill="#4d4638" text-anchor="middle">N</text></g>',
    '</svg>');
  return parts.join('\n');
}
// The topographic basemap of each region: the shaded relief of dev/relief.cjs, with the roads, rivers and shores
// drawn over it as a transparent layer (the pages set the names over both, at a size that does not change with the
// map's). A second layer holds the forecast zones' edges, for the hazard maps.
const LINES = {
  quillmere: () => [`<path d="${GEO.WREN_LAKE}" fill="none" stroke="#6c9cc4" stroke-width="1"/>`,
    `<path d="${GEO.QUILL_RIVER}" fill="none" stroke="#7fb0d8" stroke-width="2"/>`,
    ...GEO.Q_LANES.map(d => `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="2.2" opacity=".9"/><path d="${d}" fill="none" stroke="#9a8f7c" stroke-width=".7" stroke-dasharray="3 2"/>`),
    `<path d="${GEO.ROUTE_9}" fill="none" stroke="#a65d22" stroke-width="3.6" stroke-linecap="round"/>`, `<path d="${GEO.ROUTE_9}" fill="none" stroke="#f5b85f" stroke-width="2.2" stroke-linecap="round"/>`],
  saltgrass: () => [`<path d="${COAST}" fill="none" stroke="#6c9cc4" stroke-width="1"/>`,
    ...GEO.S_LANES.map(d => `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="2.2" opacity=".9"/><path d="${d}" fill="none" stroke="#9a8f7c" stroke-width=".7" stroke-dasharray="3 2"/>`),
    `<path d="${GEO.COAST_ROAD}" fill="none" stroke="#a65d22" stroke-width="3.6" stroke-linecap="round"/>`, `<path d="${GEO.COAST_ROAD}" fill="none" stroke="#f5b85f" stroke-width="2.2" stroke-linecap="round"/>`],
};
const layer = (title, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400" aria-hidden="true"><title>${title}</title>\n${body.join('\n')}\n</svg>`;
for (const [key, [name, zones]] of Object.entries(REGIONS)) {
  write('img/map/' + key + '.svg', baseMap(key));
  writeBinary('img/map/' + key + '-relief.png', RELIEF.png(key));
  write('img/map/' + key + '-lines.svg', layer(name + ': roads, rivers and shores', LINES[key]()));
  write('img/map/' + key + '-zones.svg', layer(name + ': forecast zones', Object.values(zones).map(d => `<path d="${d}" fill="none" stroke="#5a5446" stroke-width="1.1" stroke-dasharray="5 4"/>`)));
  for (const [zid, d] of Object.entries(zones)) write('img/map/' + zid + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400"><path d="${d}" fill="#000000"/></svg>`);
}

// ---- logo, favicon, thumbnails, air-quality badges ----------------------------------------------------------------
const EMBLEM = `<circle cx="32" cy="32" r="30" fill="#0c4a7d"/><circle cx="32" cy="32" r="26" fill="url(#s)"/>
<path d="M6 44 L22 26 L30 34 L40 20 L58 44 Z" fill="#e9f1f8"/><path d="M40 20 L58 44 L48 44 Z" fill="#c4d6e6"/>
<g fill="#ffffff"><ellipse cx="18" cy="20" rx="8" ry="6"/><ellipse cx="25" cy="17" rx="8" ry="7"/><ellipse cx="31" cy="21" rx="6" ry="5"/></g>
<g stroke="#ffffff" stroke-width="2" stroke-linecap="round"><line x1="16" y1="28" x2="14" y2="33"/><line x1="22" y1="28" x2="20" y2="33"/><line x1="28" y1="28" x2="26" y2="33"/></g>
<path d="M6 44 Q32 54 58 44 L58 50 Q32 62 6 50 Z" fill="#5b9ede"/>`;
const DEFS = '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f97d6"/><stop offset="1" stop-color="#9fcdf0"/></linearGradient></defs>';
write('img/logo.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="Rainshadow"><title>Rainshadow</title>${DEFS}${EMBLEM}</svg>`);
write('icon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">${DEFS}${EMBLEM}</svg>`);
// The site banner: a picture band across the top of every page, as the weather service's site has one. A storm over
// the windward slopes on the left, the ridge, and the dry, sunny lee on the right: a rain shadow. The emblem sits at
// its left end and the site's name and line beside it, drawn into the picture as the service's banner carries its
// name; the page keeps both as text for screen readers.
const NAME = (x, y, size, y2, size2) => `<filter id="ts" x="-5%" y="-30%" width="110%" height="160%"><feDropShadow dx="0" dy="1" stdDeviation="1.3" flood-color="#0b2a40" flood-opacity=".75"/></filter>
<g font-family="Arial,Helvetica,sans-serif" filter="url(#ts)"><text x="${x}" y="${y}" font-size="${size}" font-weight="700" letter-spacing=".3" fill="#ffffff">Rainshadow</text>
<text x="${x}" y="${y2}" font-size="${size2}" letter-spacing=".2" fill="#e6f1fb">Forecasts, alerts and watches for your places</text></g>`;
{
  const W = 1170, H = 92;
  const ridge = (pts, fill) => `<path d="M0 ${H} ` + pts.map(([x, y]) => `L${x} ${y}`).join(' ') + ` L${W} ${H} Z" fill="${fill}"/>`;
  const back = [[0, 70], [90, 64], [180, 66], [260, 58], [340, 62], [430, 50], [520, 44], [600, 30], [650, 22], [700, 34], [760, 46], [840, 52], [930, 58], [1010, 54], [1090, 62], [1170, 60]];
  const front = [[0, 80], [120, 76], [240, 78], [330, 72], [420, 66], [500, 62], [560, 52], [620, 40], [660, 36], [720, 48], [800, 64], [880, 70], [980, 74], [1080, 72], [1170, 76]];
  const streaks = range(46).map(i => { const x = 60 + i * 11.5 + (i % 3) * 3, y = 24 + (i % 5) * 5; return `<line x1="${f1(x)}" y1="${y}" x2="${f1(x - 7)}" y2="${y + 22 + (i % 4) * 4}"/>`; }).join('');
  const storm = [[70, 18, 44], [130, 12, 52], [200, 20, 46], [270, 14, 50], [340, 22, 44], [410, 16, 48], [480, 24, 40], [540, 20, 36]]
    .map(([x, y, w]) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${f1(w * 0.42)}"/>`).join('');
  write('img/banner.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" preserveAspectRatio="xMinYMid slice" role="img" aria-label="Rainshadow">
<title>Rainshadow</title>
<defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#173f66"/><stop offset=".45" stop-color="#2c6aa5"/><stop offset=".7" stop-color="#4f93cf"/><stop offset="1" stop-color="#8cc3ea"/></linearGradient>
<radialGradient id="sun" cx="1010" cy="26" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff3b0"/><stop offset=".18" stop-color="#ffe17a" stop-opacity=".9"/><stop offset="1" stop-color="#ffe17a" stop-opacity="0"/></radialGradient>
<linearGradient id="lee" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#4d6b55" stop-opacity="0"/><stop offset=".55" stop-color="#a98f55"/><stop offset="1" stop-color="#c7a868"/></linearGradient>${DEFS.slice(6, -7)}</defs>
<rect width="${W}" height="${H}" fill="url(#sky)"/>
<rect width="${W}" height="${H}" fill="url(#sun)"/>
<g fill="#5d6f82" opacity=".85">${storm}</g>
<g stroke="#b9d5ee" stroke-width="1.4" stroke-linecap="round" opacity=".55">${streaks}</g>
${ridge(back, '#40627f')}
<path d="M620 40 L650 22 L680 30 L700 34 L686 40 L664 34 L648 42 Z" fill="#eef4f9"/>
${ridge(front, '#1d3a55')}
<rect x="640" y="60" width="${W - 640}" height="${H - 60}" fill="url(#lee)" opacity=".55"/>
<g transform="translate(16 14) scale(1)">${EMBLEM}</g>
${NAME(98, 46, 27, 68, 12.5)}
</svg>`);
  // On a phone the band is 64 pixels tall and as wide as the screen: the same picture, smaller, the name over it.
  write('img/banner-phone.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 64" width="390" height="64" preserveAspectRatio="xMinYMid slice" role="img" aria-label="Rainshadow">
<title>Rainshadow</title>
<defs><linearGradient id="sky" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#173f66"/><stop offset=".45" stop-color="#2c6aa5"/><stop offset=".7" stop-color="#4f93cf"/><stop offset="1" stop-color="#8cc3ea"/></linearGradient>${DEFS.slice(6, -7)}</defs>
<rect width="390" height="64" fill="url(#sky)"/>
<g transform="scale(${f1(64 / H * 100 / 100)})"><g fill="#5d6f82" opacity=".85">${storm}</g><g stroke="#b9d5ee" stroke-width="1.4" stroke-linecap="round" opacity=".55">${streaks}</g>${ridge(back, '#40627f')}${ridge(front, '#1d3a55')}</g>
<g transform="translate(10 10) scale(.69)">${EMBLEM}</g>
${NAME(62, 32, 20, 49, 10.5)}
</svg>`);
}
write('img/graph-thumb.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 100" width="190" height="100" role="img" aria-label="Hourly weather forecast graph">
<title>Hourly weather forecast graph</title><rect width="190" height="100" fill="#ffffff" stroke="#9aa9b8"/>
<g stroke="#e3e8ee"><line x1="8" y1="20" x2="182" y2="20"/><line x1="8" y1="34" x2="182" y2="34"/><line x1="8" y1="60" x2="182" y2="60"/><line x1="8" y1="84" x2="182" y2="84"/><line x1="64" y1="6" x2="64" y2="94"/><line x1="122" y1="6" x2="122" y2="94"/></g>
<path d="M8 30 C30 18 46 14 64 22 S100 40 122 26 S160 12 182 24" fill="none" stroke="#d92d20" stroke-width="2.4"/>
<path d="M8 34 C30 26 46 24 64 30 S100 44 122 34 S160 22 182 32" fill="none" stroke="#2f9e44" stroke-width="1.6"/>
<g fill="#8cc4f2">` + [4, 6, 9, 14, 18, 22, 20, 16, 12, 8, 5, 4, 6, 10, 15, 19, 16, 12, 8, 6, 4, 3, 3, 4].map((h, i) => `<rect x="${f1(10 + i * 7.2)}" y="${84 - h}" width="5" height="${h}"/>`).join('') + `</g>
<path d="M8 52 L40 48 L64 56 L100 46 L122 50 L160 44 L182 48" fill="none" stroke="#175cd3" stroke-width="1.6"/></svg>`);
write('img/table-thumb.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 100" width="190" height="100" role="img" aria-label="Tabular forecast">
<title>Tabular forecast</title><rect width="190" height="100" fill="#ffffff" stroke="#9aa9b8"/>` +
  ['#5b7fa6', '#d92d20', '#2f9e44', '#175cd3', '#7a5af8', '#8cc4f2', '#e36414', '#667085'].map((c, r) => `<rect x="4" y="${6 + r * 11}" width="34" height="9" fill="${c}"/>` +
    range(12).map(k => `<rect x="${42 + k * 12}" y="${6 + r * 11}" width="10" height="9" fill="${(r + k) % 2 ? '#f3f6f9' : '#e6ecf2'}"/>`).join('')).join('') + '</svg>');
// The other pages' thumbnails, for the row of pictures below the map on the list pages, as on a forecast office's page.
const thumb = (name, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 190 100" width="190" height="100" role="img" aria-label="${name}">
<title>${name}</title>${body}<rect x=".5" y=".5" width="189" height="99" fill="none" stroke="#9aa9b8"/></svg>`;
const ZONELINES = '<g fill="none" stroke="#6f6550" stroke-width=".9" stroke-dasharray="3 2.5"><path d="M92 0 L86 100"/><path d="M128 0 L118 50 L134 100"/><path d="M46 52 L92 46"/></g>';
const OCEAN = '<path d="M0 0 L48 0 C42 22 52 40 46 58 C42 70 52 82 48 100 L0 100 Z" fill="#a8d0ec"/><path d="M48 0 C42 22 52 40 46 58 C42 70 52 82 48 100" fill="none" stroke="#5d9ac7" stroke-width="1.2"/>';
const pin = (x, y) => `<circle cx="${x}" cy="${y}" r="4.2" fill="#d00" stroke="#ffffff" stroke-width="1.5"/>`;
write('img/map-thumb.svg', thumb('Hazard map', '<rect width="190" height="100" fill="#f3f1ea"/>' + OCEAN +
  '<path d="M128 0 L190 0 L190 100 L134 100 L118 50 Z" fill="#d2b48c" opacity=".8"/><path d="M47 52 C56 56 62 68 58 80 C54 86 47 84 45 78 C49 70 47 62 43 58 Z" fill="#7cfc00" opacity=".9"/>' +
  ZONELINES + pin(58, 70) + pin(152, 46)));
write('img/places-thumb.svg', thumb('Your places', '<rect width="190" height="100" fill="#f3f1ea"/><path d="M92 0 L190 0 L190 100 L86 100 Z" fill="#eef1e6"/>' +
  '<ellipse cx="30" cy="48" rx="18" ry="24" fill="#9ccbea" stroke="#5d9ac7" stroke-width="1.2"/>' +
  '<path d="M30 48 C70 60 110 46 190 58" fill="none" stroke="#ffffff" stroke-width="3.4"/><path d="M30 48 C70 60 110 46 190 58" fill="none" stroke="#c0392b" stroke-width="1.5"/>' +
  [[150, 20], [166, 34], [140, 78]].map(([x, y]) => `<path d="M${x - 9} ${y + 6} L${x} ${y - 6} L${x + 9} ${y + 6} Z" fill="#d8d3c7" stroke="#a49c8b" stroke-width=".8"/>`).join('') + ZONELINES +
  [[34, 48], [104, 53], [150, 62]].map(([x, y]) => `<rect x="${x + 7}" y="${y - 7}" width="30" height="12" rx="2" fill="#ffffff" stroke="#c9c2b3" stroke-width=".8"/><rect x="${x + 11}" y="${y - 3}" width="22" height="4" fill="#4d4638"/>` + pin(x, y)).join('')));
const AQIBARS = [[44, '#00e400'], [62, '#ffff00'], [96, '#ffff00'], [128, '#ff7e00'], [154, '#ff0000'], [88, '#ffff00'], [48, '#00e400']];
write('img/air-thumb.svg', thumb('Air quality forecast', '<rect width="190" height="100" fill="#ffffff"/>' +
  '<g fill-opacity=".22"><rect x="8" y="64" width="174" height="24" fill="#00e400"/><rect x="8" y="40" width="174" height="24" fill="#ffff00"/><rect x="8" y="16" width="174" height="24" fill="#ff7e00"/><rect x="8" y="6" width="174" height="10" fill="#ff0000"/></g>' +
  AQIBARS.map(([v, c], i) => `<rect x="${16 + i * 24}" y="${f1(88 - v * 0.5)}" width="16" height="${f1(v * 0.5)}" fill="${c}" stroke="#00000033"/>`).join('') +
  '<line x1="8" y1="88" x2="182" y2="88" stroke="#667085" stroke-width="1.2"/>' + range(7).map(i => `<rect x="${18 + i * 24}" y="92" width="12" height="3" fill="#98a2b3"/>`).join('')));
write('img/watch-thumb.svg', thumb('Your watches', '<rect width="190" height="100" fill="#ffffff"/>' +
  range(4).map(i => `<line x1="${56 + i * 30}" y1="6" x2="${56 + i * 30}" y2="94" stroke="#e3e8ee"/>`).join('') +
  [[14, 62, 40, '#2f9e44'], [44, 92, 54, '#2f9e44'], [74, 70, 30, '#98a2b3']].map(([y, x, w, c]) => `<rect x="8" y="${y + 3}" width="36" height="6" rx="1" fill="#667085"/>` +
    `<rect x="52" y="${y + 1}" width="96" height="10" rx="2" fill="#e6ecf2"/><rect x="${x}" y="${y + 1}" width="${w}" height="10" rx="2" fill="#337ab7"/>` +
    `<rect x="154" y="${y}" width="28" height="12" rx="6" fill="${c}"/>`).join('')));
write('img/notice-thumb.svg', thumb('Notices', '<rect width="190" height="100" fill="#ffffff"/>' +
  [['#e36414', 76], ['#2f9e44', 64], ['#175cd3', 84], ['#e36414', 58]].map(([c, w], i) => `<rect x="8" y="${8 + i * 22}" width="4" height="16" fill="${c}"/>` +
    `<rect x="18" y="${10 + i * 22}" width="${w}" height="5" fill="#344054"/><rect x="18" y="${19 + i * 22}" width="${w + 50}" height="4" fill="#b8c2cc"/>` +
    `<rect x="152" y="${10 + i * 22}" width="28" height="4" fill="#c0c8d2"/>` + (i < 3 ? `<line x1="8" y1="${28 + i * 22}" x2="182" y2="${28 + i * 22}" stroke="#e3e8ee"/>` : '')).join('')));
const AQI = [['good', '#00e400', '#10291a', 'Good'], ['moderate', '#ffff00', '#3d3400', 'Moderate'], ['usg', '#ff7e00', '#ffffff', 'Unhealthy for sensitive groups'],
  ['unhealthy', '#ff0000', '#ffffff', 'Unhealthy'], ['very_unhealthy', '#8f3f97', '#ffffff', 'Very unhealthy'], ['hazardous', '#7e0023', '#ffffff', 'Hazardous']];
for (const [key, fill, ink, title] of AQI) write('img/aqi/' + key + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 86 86" width="86" height="86" role="img" aria-label="Air quality: ${title}">
<title>Air quality: ${title}</title><rect width="86" height="86" fill="#f4f7fa"/><circle cx="43" cy="40" r="29" fill="${fill}" stroke="#00000033" stroke-width="2"/>
<g fill="none" stroke="${ink}" stroke-width="2.6" stroke-linecap="round"><path d="M27 40 C33 34 39 34 43 40 S53 46 59 40"/><path d="M27 50 C33 44 39 44 43 50 S53 56 59 50"/><path d="M31 30 C35 27 39 27 43 30"/></g>
<text x="43" y="82" font-family="Arial,sans-serif" font-size="10" font-weight="bold" fill="#344054" text-anchor="middle">AQI</text></svg>`);

// ---- write, or compare with the committed files --------------------------------------------------------------------
const committed = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => e.isDirectory() ? committed(path.join(dir, e.name)) : [path.relative(WWW, path.join(dir, e.name)).split(path.sep).join('/')]);
const ours = [...committed(path.join(WWW, 'img')), 'icon.svg'].filter(f => f.endsWith('.svg') || f.endsWith('.png'));
if (check) {
  const same = (rel, data) => Buffer.isBuffer(data) ? fs.readFileSync(path.join(WWW, rel)).equals(data) : fs.readFileSync(path.join(WWW, rel), 'utf8') === data;
  const differ = [...out].filter(([rel, data]) => !fs.existsSync(path.join(WWW, rel)) || !same(rel, data)).map(([rel]) => rel);
  const extra = ours.filter(f => !out.has(f));
  if (differ.length || extra.length) { console.error('Pictures differ from a fresh drawing: ' + [...differ, ...extra.map(f => f + ' (not drawn)')].join(', ')); process.exit(1); }
  console.log('OK: ' + out.size + ' pictures match a fresh drawing.');
} else {
  for (const f of ours) if (!out.has(f)) fs.rmSync(path.join(WWW, f));
  for (const [rel, text] of out) { fs.mkdirSync(path.dirname(path.join(WWW, rel)), { recursive: true }); fs.writeFileSync(path.join(WWW, rel), text); }
  console.log('Wrote ' + out.size + ' pictures to gui/www.');
}
