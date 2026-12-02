'use strict';
// Settings behind the objects, drawn at 320×180: a workshop wall and bench, a garage, a lab, a kitchen, hills, a coast,
// space, an arcade, a block-built game world, a stage, a living room, parchment, an old town at dusk, a chalkboard, a
// playroom, a craft table, a slime table, a microscope's view and a map table. Each returns {defs, body}; its colours
// and details come from the picture's random generator, so two pictures in one setting still differ.
const {rect, circ, ell, path, line, linear, radial, pattern, hsl, WOOD, text, n} = require('./kit.cjs');

const W = 320, H = 180;
const grain = (r, x, y, w, h, col) => [...Array(5).keys()].map(i => {
  const yy = y + (i + 0.5) * h / 5 + r.range(-2, 2);
  return path('M' + n(x) + ' ' + n(yy) + ' C' + n(x + w * 0.3) + ' ' + n(yy + r.range(-4, 4)) + ' ' + n(x + w * 0.6) + ' ' + n(yy + r.range(-4, 4)) + ' ' + n(x + w) + ' ' + n(yy + r.range(-3, 3)), 'none', {stroke: col, 'stroke-width': 1.2, opacity: 0.35});
}).join('');

const S = {
  workshop: r => {
    const hue = r.pick([30, 95, 160, 200, 210, 15]), wall = hsl(hue, 18, r.range(62, 74)), wood = r.pick(WOOD);
    const peg = r.chance(0.5);
    return {defs: linear('wall', [[0, hsl(hue, 18, 76)], [1, wall]]) + pattern('peg', 16, 14, circ(8, 8, 1.6, hsl(hue, 15, 45), {opacity: 0.45})), body: rect(0, 0, W, H, 'url(#wall)') +
      (peg ? rect(0, 0, W, 132, 'url(#peg)') : [...Array(8).keys()].map(i => line(0, 16 + i * 17, W, 16 + i * 17, hsl(hue, 15, 50), 1, {opacity: 0.35})).join('')) +
      rect(0, 132, W, 48, wood) + rect(0, 132, W, 5, 'rgba(255,255,255,0.18)') + grain(r, 0, 138, W, 40, '#5a3a1e') + rect(0, 176, W, 4, 'rgba(0,0,0,0.2)')};
  },
  benchtop: r => {
    const wood = r.pick(WOOD);
    return {defs: radial('light', [[0, '#ffffff', 0.25], [1, '#000000', 0.25]], 0.45, 0.4, 0.8), body: rect(0, 0, W, H, wood) +
      [...Array(4).keys()].map(i => line(0, 45 * i + 44, W, 45 * i + 44, 'rgba(0,0,0,0.25)', 1.5)).join('') + grain(r, 0, 0, W, 45, '#4a2e14') + grain(r, 0, 45, W, 45, '#4a2e14') +
      grain(r, 0, 90, W, 45, '#4a2e14') + grain(r, 0, 135, W, 45, '#4a2e14') + rect(0, 0, W, H, 'url(#light)')};
  },
  garage: r => {
    const hue = r.pick([210, 30, 0, 120]);
    return {defs: linear('wall', [[0, hsl(hue, 10, 82)], [1, hsl(hue, 10, 66)]]), body: rect(0, 0, W, H, 'url(#wall)') +
      rect(r.range(170, 230), 18, 70, 50, '#bfe0f2') + line(0, 128, W, 128, 'rgba(0,0,0,0.2)', 2) + rect(0, 128, W, 52, hsl(hue, 8, 52)) +
      [...Array(6).keys()].map(i => line(12 + i * 26, 20, 12 + i * 26, 110, hsl(hue, 10, 55), 2, {opacity: 0.25})).join('')};
  },
  lab: r => {
    const hue = r.pick([190, 160, 220, 280]);
    return {defs: linear('wall', [[0, hsl(hue, 30, 88)], [1, hsl(hue, 30, 76)]]) + pattern('tile', 24, 36, rect(0, 0, 23, 17, 'none', {stroke: hsl(hue, 25, 70), 'stroke-width': 1}) +
      rect(12, 18, 23, 17, 'none', {stroke: hsl(hue, 25, 70), 'stroke-width': 1}) + rect(-12, 18, 23, 17, 'none', {stroke: hsl(hue, 25, 70), 'stroke-width': 1})), body: rect(0, 0, W, H, 'url(#wall)') +
      rect(0, 0, W, 130, 'url(#tile)') +
      rect(0, 130, W, 50, hsl(hue, 12, 34)) + rect(0, 130, W, 6, hsl(hue, 12, 50))};
  },
  kitchen: r => {
    const hue = r.pick([40, 180, 350, 120, 210]);
    return {defs: pattern('tile', 30, 32, rect(0, 0, 29, 15, hsl(hue, 30, 84), {rx: 2}) + rect(15, 16, 29, 15, hsl(hue, 30, 84), {rx: 2}) + rect(-15, 16, 29, 15, hsl(hue, 30, 84), {rx: 2})),
      body: rect(0, 0, W, H, hsl(hue, 40, 90)) + rect(0, 0, W, 128, 'url(#tile)') +
      rect(r.range(190, 240), 10, 70, 54, '#cfe9f7', {stroke: '#ffffff', 'stroke-width': 4}) + rect(0, 128, W, 52, hsl(hue, 12, 70)) + rect(0, 128, W, 6, '#ffffff', {opacity: 0.5})};
  },
  hills: r => {
    const sky = r.pick([[200, 70, 78], [30, 80, 80], [210, 50, 60], [190, 60, 85]]), g1 = r.pick([95, 110, 80, 130]);
    return {defs: linear('sky', [[0, hsl(sky[0], sky[1], sky[2] - 10)], [1, hsl(sky[0] + 10, sky[1], sky[2] + 10)]]), body: rect(0, 0, W, H, 'url(#sky)') +
      circ(r.range(40, 280), r.range(24, 50), 16, '#fff3c4', {opacity: 0.85}) +
      path('M0 110 C60 80 110 100 160 86 C220 70 270 92 320 80 L320 180 L0 180 Z', hsl(g1, 30, 55)) +
      path('M0 140 C70 116 130 138 200 124 C250 114 290 128 320 120 L320 180 L0 180 Z', hsl(g1, 38, 42))};
  },
  coast: r => {
    const sea = r.pick([200, 190, 210]);
    return {defs: linear('sky', [[0, hsl(205, 70, 70)], [1, hsl(195, 70, 88)]]), body: rect(0, 0, W, H, 'url(#sky)') + rect(0, 92, W, 50, hsl(sea, 60, 48)) +
      path('M0 104 C40 98 80 110 120 104 C160 98 200 110 240 104 C280 98 300 106 320 102', 'none', {stroke: '#ffffff', 'stroke-width': 2, opacity: 0.5}) +
      path('M0 150 C80 136 160 150 320 138 L320 180 L0 180 Z', '#e8d29a')};
  },
  space: r => {
    const hue = r.pick([240, 260, 220, 280]);
    return {defs: radial('neb', [[0, hsl(hue + 60, 70, 55), 0.55], [1, hsl(hue, 60, 10), 0]], r.range(0.2, 0.8), r.range(0.3, 0.7), 0.5), body: rect(0, 0, W, H, hsl(hue, 50, 10)) + rect(0, 0, W, H, 'url(#neb)') +
      [...Array(40).keys()].map(() => circ(r.range(0, W), r.range(0, H), r.range(0.4, 1.6), '#ffffff', {opacity: r.range(0.4, 1)})).join('')};
  },
  arcade: r => {
    const hue = r.pick([280, 300, 250, 320]);
    return {defs: linear('sky', [[0, hsl(hue, 60, 14)], [1, hsl(hue + 30, 70, 36)]]), body: rect(0, 0, W, H, 'url(#sky)') + circ(160, 104, 34, '#ff7ab8', {opacity: 0.85}) +
      rect(0, 104, W, 76, hsl(hue, 60, 10)) + [...Array(9).keys()].map(i => line(160, 104, -160 + i * 80, 180, '#3ef0ff', 1.2, {opacity: 0.55})).join('') +
      [0, 1, 2, 3, 4].map(i => line(0, 108 + i * i * 3.5, W, 108 + i * i * 3.5, '#3ef0ff', 1, {opacity: 0.5})).join('')};
  },
  blocks: r => {
    const sky = r.pick([200, 190, 30]);
    return {defs: linear('sky', [[0, hsl(sky, 70, 70)], [1, hsl(sky, 60, 88)]]), body: rect(0, 0, W, H, 'url(#sky)') +
      [...Array(4).keys()].map(i => rect(20 + i * 80 + r.range(-10, 10), 20 + r.range(0, 30), 36, 10, '#ffffff', {opacity: 0.85})).join('') +
      [2, 7, 12, 17].map(i => rect(i * 16, 120, 16, 16, '#5fb046', {stroke: '#3f8a2e', 'stroke-width': 1})).join('') + rect(0, 136, W, 16, 'url(#grass)') + rect(0, 152, W, 28, 'url(#dirt)'),
      defs2: pattern('grass', 16, 16, rect(0, 0, 16, 16, '#5fb046', {stroke: '#3f8a2e', 'stroke-width': 1})) + pattern('dirt', 16, 14, rect(0, 0, 16, 14, '#8a5a2b', {stroke: '#6b4424', 'stroke-width': 1}))};
  },
  stage: r => {
    const hue = r.pick([0, 350, 280, 220]);
    return {defs: radial('spot', [[0, '#fff6d0', 0.8], [1, '#fff6d0', 0]], 0.5, 0.75, 0.45), body: rect(0, 0, W, H, '#1d1418') + rect(0, 0, W, H, 'url(#spot)') +
      [0, 1, 2, 3].map(i => path('M' + i * 14 + ' 0 C' + (i * 14 + 10) + ' 60 ' + (i * 14 - 6) + ' 120 ' + (i * 14 + 6) + ' 180 L' + (i * 14 + 18) + ' 180 C' + (i * 14 + 8) + ' 120 ' + (i * 14 + 22) + ' 60 ' + (i * 14 + 14) + ' 0 Z', hsl(hue, 70, 34 + i * 4))).join('') +
      [0, 1, 2, 3].map(i => path('M' + (320 - i * 14) + ' 0 C' + (310 - i * 14) + ' 60 ' + (326 - i * 14) + ' 120 ' + (314 - i * 14) + ' 180 L' + (302 - i * 14) + ' 180 C' + (312 - i * 14) + ' 120 ' + (298 - i * 14) + ' 60 ' + (306 - i * 14) + ' 0 Z', hsl(hue, 70, 34 + i * 4))).join('') +
      rect(0, 0, W, 16, hsl(hue, 70, 30)) + rect(0, 156, W, 24, '#5a3a24')};
  },
  room: r => {
    const hue = r.pick([45, 200, 330, 150, 20]);
    return {defs: '', body: rect(0, 0, W, H, hsl(hue, 45, 84)) + [...Array(16).keys()].map(i => rect(i * 20, 0, 8, 130, hsl(hue, 40, 78))).join('') +
      rect(r.range(30, 220), 22, 64, 50, '#cfe9f7', {stroke: '#ffffff', 'stroke-width': 4}) + rect(0, 130, W, 50, hsl(25, 35, 52)) +
      [...Array(8).keys()].map(i => line(i * 44, 130, i * 44 - 20, 180, 'rgba(0,0,0,0.12)', 1.5)).join('')};
  },
  parchment: r => ({defs: radial('vig', [[0, '#f4e7c6', 1], [1, '#d4b98a', 1]], 0.5, 0.5, 0.75), body: rect(0, 0, W, H, 'url(#vig)') +
    rect(8, 8, 304, 164, 'none', {stroke: '#a88a5a', 'stroke-width': 2}) + rect(13, 13, 294, 154, 'none', {stroke: '#a88a5a', 'stroke-width': 1}) +
    [...Array(6).keys()].map(() => circ(r.range(20, 300), r.range(20, 160), r.range(4, 14), '#b89a6a', {opacity: 0.12})).join('')}),
  oldtown: r => {
    const hue = r.pick([20, 30, 260, 210]);
    return {defs: linear('sky', [[0, hsl(hue + 200, 40, 32)], [0.7, hsl(hue, 70, 64)], [1, hsl(hue + 10, 80, 76)]]), body: rect(0, 0, W, H, 'url(#sky)') +
      path('M0 120 L0 96 L20 96 L20 84 L34 72 L48 84 L48 100 L70 100 L70 80 L78 66 L86 80 L86 96 L112 96 L112 70 L130 54 L148 70 L148 98 L176 98 L176 60 L182 40 L188 60 L188 96 L214 96 L214 82 L232 72 L250 82 L250 100 L276 100 L276 86 L292 76 L308 86 L308 98 L320 98 L320 180 L0 180 Z', hsl(hue + 200, 30, 20)) +
      [...Array(10).keys()].map(() => rect(r.range(10, 300), r.range(100, 140), 5, 6, '#ffd77a', {opacity: 0.8})).join('')};
  },
  chalkboard: r => ({defs: '', body: rect(0, 0, W, H, '#8a5a2b') + rect(8, 8, 304, 164, r.pick(['#2f4a3a', '#2c3a44', '#3a4a32'])) +
    [...Array(7).keys()].map(() => text(r.range(30, 290), r.range(30, 160), r.pick(['+', '=', '÷', '×', '7', '3', '½', '2', '9', 'π']), r.range(14, 26), '#ffffff', {opacity: 0.18, 'font-family': 'Georgia, serif', 'font-weight': 400})).join('') +
    rect(20, 166, 60, 4, '#f5f1e6', {opacity: 0.7})}),
  playroom: r => {
    const hue = r.int(360);
    return {defs: radial('burst', [[0, hsl(hue, 90, 75), 1], [1, hsl(hue + 40, 80, 58), 1]], 0.5, 0.5, 0.8), body: rect(0, 0, W, H, 'url(#burst)') +
      [...Array(14).keys()].map(i => path('M160 90 L' + n(160 + Math.cos(i * Math.PI / 7) * 260) + ' ' + n(90 + Math.sin(i * Math.PI / 7) * 260) + ' L' + n(160 + Math.cos(i * Math.PI / 7 + 0.18) * 260) + ' ' + n(90 + Math.sin(i * Math.PI / 7 + 0.18) * 260) + ' Z', '#ffffff', {opacity: 0.13})).join('')};
  },
  craft: r => {
    const hue = r.pick([30, 340, 200, 90]);
    return {defs: '', body: rect(0, 0, W, H, hsl(hue, 35, 88)) + [...Array(9).keys()].map(() => rect(r.range(-10, 300), r.range(-10, 160), r.range(24, 60), r.range(18, 40), hsl(r.int(360), 70, 72), {opacity: 0.55, transform: 'rotate(' + r.int(60) + ' 160 90)'})).join('') +
      line(0, 150, W, 150, hsl(hue, 30, 70), 2)};
  },
  slimetable: r => {
    const hue = r.int(360);
    return {defs: linear('bg', [[0, hsl(hue, 80, 86)], [1, hsl(hue + 60, 80, 78)]], 1, 1), body: rect(0, 0, W, H, 'url(#bg)') +
      [...Array(6).keys()].map(i => path('M' + (i * 60 + 10) + ' 0 L' + (i * 60 + 10) + ' ' + n(20 + r.range(0, 30)) + ' C' + (i * 60 + 10) + ' ' + n(50 + r.range(0, 30)) + ' ' + (i * 60 + 26) + ' ' + n(50 + r.range(0, 30)) + ' ' + (i * 60 + 26) + ' 20 L' + (i * 60 + 26) + ' 0 Z', hsl(hue + 120, 70, 70), {opacity: 0.4})).join('') +
      rect(0, 140, W, 40, '#ffffff', {opacity: 0.55})};
  },
  scope: r => ({defs: radial('lens', [[0, '#000000', 0], [0.78, '#000000', 0], [0.82, '#000000', 1]], 0.5, 0.5, 0.62), body: rect(0, 0, W, H, r.pick(['#d7f0dc', '#f0e6d0', '#e0e8f8', '#f6dce6'])) +
    [...Array(10).keys()].map(() => ell(r.range(40, 280), r.range(20, 160), r.range(8, 20), r.range(6, 14), 'none', {stroke: '#6a9a7a', 'stroke-width': 1.5, opacity: 0.6})).join(''), over: rect(0, 0, W, H, 'url(#lens)')}),
  maptable: r => ({defs: '', body: rect(0, 0, W, H, '#efe2bf') + [...Array(7).keys()].map(i => path('M-10 ' + (20 + i * 24) + ' C60 ' + n(i * 24 + r.range(0, 30)) + ' 140 ' + n(40 + i * 24 - r.range(0, 30)) + ' 200 ' + (30 + i * 24) + ' C260 ' + n(20 + i * 24 + r.range(0, 20)) + ' 300 ' + (40 + i * 24) + ' 330 ' + (30 + i * 24), 'none', {stroke: '#c4a66a', 'stroke-width': 1.2, opacity: 0.7})).join('') +
    path('M0 140 C40 120 60 150 100 136 C130 126 150 150 180 160 L180 180 L0 180 Z', '#a9cfe0', {opacity: 0.8})}),
};
module.exports = S;
