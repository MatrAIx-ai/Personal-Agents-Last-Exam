#!/usr/bin/env node
'use strict';
// Draws the campground card pictures: one 320x120 landscape per facility
// `scene` (lake, forest, meadow, river, canyon, desert), from flat shapes, and
// writes them, base64-encoded, into the SCENES block of gui/src/app.js. They
// stand where a listing photo would be; Switchback uses no real photos. The
// page picks a picture only by the `scene` value a tool returned. Self-made for
// Switchback and dedicated to the public domain (CC0 1.0). Deterministic.
//
// Run: node gui/scenes.cjs          rewrite the block
//      node gui/scenes.cjs --check  fail if the block differs
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {chunk, decode} = require('./icons.cjs');

const W = 320, H = 120, SAMPLES = 2;

// ---- Shapes: predicates over a point, as in gui/icons.cjs ---------------------
const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const ellipse = (cx, cy, rx, ry) => (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
const rect = (x0, y0, x1, y1) => (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
function polygon(...points) {
  return (x, y) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i], [xj, yj] = points[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
}
// Everything below a line through the points (x ascending).
function ridge(...points) {
  return (x, y) => {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1], [x1, y1] = points[i];
      if (x <= x1) return y >= y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
    return y >= points[points.length - 1][1];
  };
}
const any = (...shapes) => (x, y) => shapes.some(s => s(x, y));
const both = (a, b) => (x, y) => a(x, y) && b(x, y);
const fir = (x, base, h) => any(polygon([x - h * 0.28, base - h * 0.25], [x, base - h], [x + h * 0.28, base - h * 0.25]),
  polygon([x - h * 0.36, base], [x, base - h * 0.62], [x + h * 0.36, base]));
const firs = (from, to, step, base, heights) => any(...Array.from({length: Math.floor((to - from) / step) + 1}, (_, i) => fir(from + i * step, base, heights[i % heights.length])));
const tent = (x, base) => [[[214, 110, 48], polygon([x - 16, base], [x, base - 20], [x + 16, base])], [[120, 58, 30], polygon([x - 5, base], [x, base - 10], [x + 5, base])]];
const saguaro = (x, base, h) => any(rect(x - 3, base - h, x + 3, base), circle(x, base - h, 3),
  rect(x - 12, base - h * 0.62, x - 8, base - h * 0.32), circle(x - 10, base - h * 0.62, 2), rect(x - 12, base - h * 0.36, x - 1, base - h * 0.32),
  rect(x + 8, base - h * 0.75, x + 12, base - h * 0.45), circle(x + 10, base - h * 0.75, 2), rect(x + 1, base - h * 0.49, x + 12, base - h * 0.45));
const dots = (n, x0, y0, w, h, r, a, b) => any(...Array.from({length: n}, (_, i) => circle(x0 + (i * a) % w, y0 + (i * b) % h, r)));
const lerp = (c0, c1, t) => c0.map((v, i) => v + (c1[i] - v) * t);
const sky = (top, low, until) => (x, y) => lerp(top, low, Math.min(1, y / until));

// ---- The scenes: a background, then layers painted in order ---------------------
const MOUNTAIN = [124, 142, 170], SNOW = [238, 243, 248], PINE = [44, 86, 60], PINE_FAR = [74, 118, 88];
const SCENES = {
  lake: [sky([140, 190, 230], [214, 234, 246], 70), [
    [[255, 238, 176], circle(252, 26, 11)],
    [MOUNTAIN, ridge([0, 62], [40, 42], [70, 52], [110, 22], [150, 48], [190, 30], [230, 55], [270, 36], [320, 52])],
    [SNOW, any(polygon([101, 31], [110, 22], [120, 31], [114, 29], [108, 32]), polygon([182, 37], [190, 30], [199, 37], [192, 36]), polygon([263, 42], [270, 36], [278, 42], [271, 41]))],
    [PINE_FAR, any(ridge([0, 74], [320, 72]), firs(4, 320, 9, 76, [10, 14, 8, 12, 16, 9, 13]))],
    [(x, y) => lerp([96, 152, 198], [58, 108, 156], (y - 74) / 46), ridge([0, 76], [320, 76])],
    [[156, 196, 226], any(rect(170, 84, 230, 85), rect(196, 92, 262, 93), rect(150, 101, 200, 102), rect(240, 108, 300, 109))],
    [[198, 178, 132], polygon([0, 98], [96, 95], [132, 120], [0, 120])],
    ...tent(58, 112),
  ]],
  forest: [sky([164, 204, 232], [228, 238, 238], 60), [
    [[146, 172, 146], ridge([0, 58], [80, 44], [160, 56], [240, 40], [320, 54])],
    [PINE_FAR, firs(-4, 330, 13, 84, [32, 40, 28, 44, 36, 30, 42])],
    [[96, 116, 68], ridge([0, 98], [320, 96])],
    [[150, 126, 86], polygon([150, 120], [176, 97], [186, 97], [214, 120])],
    [PINE, firs(6, 330, 34, 112, [64, 74, 58, 70, 62, 76, 60, 68, 72, 66])],
    ...tent(250, 114),
  ]],
  meadow: [sky([136, 190, 234], [222, 238, 246], 66), [
    [MOUNTAIN, ridge([0, 56], [60, 30], [100, 46], [150, 18], [200, 44], [250, 28], [320, 52])],
    [SNOW, any(polygon([52, 36], [60, 30], [69, 37], [61, 35]), polygon([140, 27], [150, 18], [161, 27], [151, 25]), polygon([241, 34], [250, 28], [259, 34], [250, 33]))],
    [PINE_FAR, firs(4, 60, 9, 72, [12, 16, 10, 14])],
    [(x, y) => lerp([150, 186, 98], [112, 156, 70], (y - 66) / 54), ridge([0, 70], [160, 66], [320, 72])],
    [[244, 212, 84], dots(36, 6, 80, 314, 38, 1.4, 53, 29)],
    [[250, 250, 244], dots(28, 18, 84, 300, 34, 1.2, 71, 17)],
    ...tent(252, 110),
  ]],
  river: [sky([150, 196, 232], [224, 238, 244], 64), [
    [MOUNTAIN, ridge([0, 52], [50, 34], [96, 50], [150, 26], [210, 48], [262, 32], [320, 50])],
    [(x, y) => lerp([128, 166, 106], [96, 140, 78], (y - 62) / 58), ridge([0, 64], [320, 62])],
    [[92, 148, 198], polygon([150, 64], [164, 64], [188, 80], [170, 96], [236, 120], [118, 120], [142, 96], [160, 80])],
    [[156, 198, 228], any(polygon([156, 82], [168, 82], [160, 88]), polygon([150, 104], [176, 104], [164, 110]))],
    [PINE, any(firs(10, 110, 16, 92, [26, 32, 22, 30, 28, 24, 34]), firs(242, 320, 15, 90, [24, 30, 26, 34, 22, 28]))],
    ...tent(70, 114),
  ]],
  canyon: [sky([150, 190, 228], [242, 222, 200], 60), [
    [[194, 128, 92], polygon([0, 62], [28, 62], [38, 46], [118, 46], [128, 62], [196, 62], [206, 52], [258, 52], [268, 62], [320, 62], [320, 120], [0, 120])],
    [[218, 186, 136], ridge([0, 92], [320, 92])],
    [[94, 144, 186], polygon([132, 92], [182, 92], [214, 120], [104, 120])],
    [[170, 86, 54], polygon([0, 26], [48, 30], [66, 56], [92, 70], [116, 120], [0, 120])],
    [[158, 78, 50], polygon([320, 22], [272, 30], [252, 56], [226, 70], [206, 120], [320, 120])],
    [[204, 126, 84], both(any(polygon([0, 26], [48, 30], [66, 56], [92, 70], [116, 120], [0, 120]), polygon([320, 22], [272, 30], [252, 56], [226, 70], [206, 120], [320, 120])),
      any(rect(0, 40, 320, 43), rect(0, 60, 320, 63), rect(0, 84, 320, 87), rect(0, 104, 320, 106)))],
  ]],
  desert: [sky([156, 198, 236], [246, 230, 200], 70), [
    [[255, 240, 184], circle(78, 28, 13)],
    [[196, 146, 114], polygon([150, 72], [162, 56], [230, 56], [240, 72], [262, 72], [270, 62], [300, 62], [308, 72])],
    [(x, y) => lerp([234, 204, 154], [212, 172, 116], (y - 70) / 50), ridge([0, 72], [320, 72])],
    [[150, 156, 94], any(ellipse(110, 96, 9, 4), ellipse(186, 84, 7, 3), ellipse(296, 102, 10, 4), ellipse(24, 110, 8, 3))],
    [[72, 122, 78], any(saguaro(52, 110, 56), saguaro(236, 100, 42), saguaro(282, 84, 20))],
    ...tent(150, 114),
  ]],
};

// ---- PNG encoding (RGB, no alpha) --------------------------------------------
function pixels([background, layers]) {
  const raw = Buffer.alloc(H * (1 + W * 3));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 3)] = 0;
    for (let x = 0; x < W; x++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < SAMPLES; sy++) for (let sx = 0; sx < SAMPLES; sx++) {
        const px = x + (sx + 0.5) / SAMPLES, py = y + (sy + 0.5) / SAMPLES;
        let c = background(px, py);
        for (const [color, shape] of layers) if (shape(px, py)) c = typeof color === 'function' ? color(px, py) : color;
        for (let k = 0; k < 3; k++) sum[k] += c[k];
      }
      const o = y * (1 + W * 3) + 1 + x * 3;
      for (let k = 0; k < 3; k++) raw[o + k] = Math.round(sum[k] / (SAMPLES * SAMPLES));
    }
  }
  return raw;
}

function png(scene) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(W, 0); header.writeUInt32BE(H, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(pixels(scene), {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}

// True when the controller embeds exactly these scenes, compared by name and decoded pixels.
function matches(text) {
  const start = text.indexOf('// SCENES:BEGIN'), end = text.indexOf('// SCENES:END');
  if (start < 0 || end < 0) return false;
  const found = [...text.slice(start, end).matchAll(/^ (\w+):'([A-Za-z0-9+/=]+)',$/gm)];
  const names = Object.keys(SCENES);
  if (found.length !== names.length || found.some(([, name], i) => name !== names[i])) return false;
  return found.every(([, name, b64]) => {
    try { return decode(Buffer.from(b64, 'base64')).equals(pixels(SCENES[name])); } catch { return false; }
  });
}

function block() {
  const rows = Object.entries(SCENES).map(([name, scene]) => ` ${name}:'${png(scene).toString('base64')}',`);
  return ['// SCENES:BEGIN generated by gui/scenes.cjs: self-made 320x120 PNG landscapes, CC0 1.0', 'const SCENES={', ...rows, '};', '// SCENES:END'].join('\n');
}

const controller = path.join(__dirname, 'src/app.js');
module.exports = {block, png, pixels, matches, SCENES, W, H};

if (require.main === module) {
  const text = fs.readFileSync(controller, 'utf8');
  if (process.argv.includes('--check')) {
    if (!matches(text)) { console.error('gui/src/app.js scenes differ from gui/scenes.cjs'); process.exitCode = 1; } else console.log('Scenes match.');
  } else if (process.argv.includes('--preview')) {
    const dir = process.argv[process.argv.indexOf('--preview') + 1];
    for (const [name, scene] of Object.entries(SCENES)) fs.writeFileSync(path.join(dir, name + '.png'), png(scene));
    console.log('Wrote previews to ' + dir);
  } else {
    let start = text.indexOf('// SCENES:BEGIN'), end = text.indexOf('// SCENES:END');
    const at = text.indexOf('// ICONS:END') + '// ICONS:END'.length;
    const next = start < 0 ? text.slice(0, at) + '\n' + block() + text.slice(at) : text.slice(0, start) + block() + text.slice(end + '// SCENES:END'.length);
    fs.writeFileSync(controller, next);
    console.log(`Wrote ${Object.keys(SCENES).length} scenes into gui/src/app.js`);
  }
}
