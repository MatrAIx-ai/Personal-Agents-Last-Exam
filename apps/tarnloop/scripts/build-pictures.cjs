#!/usr/bin/env node
'use strict';
// Draws the pictures the page shows and writes them to gui/public/, which the Web Host serves from the page's own origin:
// a portrait for every athlete, a banner for every challenge, a map for every named route, a tile for every sport, and
// the page icon. Every picture is drawn here from the record's own ID and fields with a fixed hash, so two records never
// share one and a rebuild gives the same bytes. Nothing is copied from any real service, map or photograph: the maps are
// invented coastlines, not places. Run with --check to compare without writing.
const fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'gui/public');
const seed = require('../fixtures/minimal.json'), schedule = require('../fixtures/schedules/late-2026.json');
const hash = text => { let h = 2166136261; for (const ch of String(text)) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; };
const rng = text => { let s = hash(text) || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const slug = text => String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const n = v => Math.round(v * 10) / 10;
const svg = (w, h, label, body) => '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h + '" width="' + w + '" height="' + h + '" role="img" aria-label="' + label.replace(/[&<>"]/g, '') + '">' + body + '</svg>\n';

// ---- portraits ----
const SKIN = ['#f3d2b8', '#e9bd97', '#d39e75', '#b57a50', '#8f5a38', '#6b4127'], HAIR = ['#1f1a17', '#3a2a1e', '#5b3b22', '#8a5a2b', '#b5843f', '#c9c2b8', '#7a2f1d', '#2b2f3a'];
const BACK = ['#f2a65a', '#6fb1a0', '#8fa6d8', '#e58f8f', '#b6a3d9', '#9cc46b', '#e3c35a', '#7fb7d6', '#d99ab8', '#a9b0b8'];
function portrait(id, name) {
  const r = rng('portrait:' + id), pick = list => list[Math.floor(r() * list.length)];
  const skin = pick(SKIN), hair = pick(HAIR), back = pick(BACK), shirt = 'hsl(' + Math.floor(r() * 360) + ' 45% 42%)', style = Math.floor(r() * 5), wide = 21 + r() * 4, tall = 25 + r() * 4, beard = r() < 0.22, glasses = r() < 0.25;
  const hairShape = ['M' + (48 - wide - 2) + ' 44 Q48 ' + (2 + r() * 6) + ' ' + (48 + wide + 2) + ' 44 L' + (48 + wide + 2) + ' 36 Q48 6 ' + (48 - wide - 2) + ' 36Z',
    'M' + (48 - wide - 4) + ' 62 Q' + (40 - wide) + ' 8 48 12 Q' + (56 + wide) + ' 8 ' + (48 + wide + 4) + ' 62 L' + (48 + wide) + ' 40 Q48 14 ' + (48 - wide) + ' 40Z',
    'M' + (48 - wide) + ' 38 Q48 2 ' + (48 + wide) + ' 38 Q48 22 ' + (48 - wide) + ' 38Z', '',
    'M' + (48 - wide - 3) + ' 46 Q44 0 ' + (48 + wide + 3) + ' 30 Q' + (48 + wide - 4) + ' 20 48 18 Q' + (48 - wide) + ' 20 ' + (48 - wide - 3) + ' 46Z'][style];
  return svg(96, 96, 'Portrait of ' + name, '<rect width="96" height="96" fill="' + back + '"/><path d="M10 96 Q12 70 48 70 Q84 70 86 96Z" fill="' + shirt + '"/><rect x="41" y="58" width="14" height="16" rx="5" fill="' + skin + '"/>' +
    '<ellipse cx="48" cy="42" rx="' + n(wide) + '" ry="' + n(tall) + '" fill="' + skin + '"/>' + (hairShape ? '<path d="' + hairShape + '" fill="' + hair + '"/>' : '<path d="M' + n(48 - wide) + ' 36 Q48 24 ' + n(48 + wide) + ' 36" fill="none" stroke="' + hair + '" stroke-width="2" opacity=".5"/>') +
    (beard ? '<path d="M' + n(48 - wide + 3) + ' 48 Q48 ' + n(44 + tall + 8) + ' ' + n(48 + wide - 3) + ' 48 Q48 62 ' + n(48 - wide + 3) + ' 48Z" fill="' + hair + '" opacity=".85"/>' : '') +
    '<circle cx="39" cy="42" r="2.2" fill="#2a2320"/><circle cx="57" cy="42" r="2.2" fill="#2a2320"/>' + (glasses ? '<g fill="none" stroke="#2a2320" stroke-width="1.6"><circle cx="39" cy="42" r="6"/><circle cx="57" cy="42" r="6"/><path d="M45 42h6"/></g>' : '') +
    '<path d="M41 ' + n(52 + r() * 2) + ' Q48 ' + n(56 + r() * 4) + ' 55 ' + n(52 + r() * 2) + '" fill="none" stroke="#7a3b2e" stroke-width="2" stroke-linecap="round"/>');
}

// ---- route maps: an invented coast, parks and streets, with the route drawn over them ----
function routeMap(name) {
  const r = rng('route:' + name), W = 640, H = 360, between = (a, b) => a + r() * (b - a);
  const coast = between(0.55, 0.8) * W, parts = [];
  parts.push('<rect width="' + W + '" height="' + H + '" fill="#eef0e6"/>');
  let shore = 'M' + W + ' 0 L' + n(coast) + ' 0'; for (let y = 60; y <= H; y += 60) shore += ' Q' + n(coast + between(-70, 70)) + ' ' + (y - 30) + ' ' + n(coast + between(-40, 40)) + ' ' + y; shore += ' L' + W + ' ' + H + 'Z';
  parts.push('<path d="' + shore + '" fill="#bcd9e6"/>');
  for (let k = 0; k < 3; k++) parts.push('<ellipse cx="' + n(between(40, coast - 60)) + '" cy="' + n(between(40, H - 40)) + '" rx="' + n(between(36, 80)) + '" ry="' + n(between(24, 52)) + '" fill="#cfe3bf"/>');
  for (let k = 0; k < 7; k++) { const y = between(10, H - 10); parts.push('<path d="M0 ' + n(y) + ' L' + n(coast - 20) + ' ' + n(y + between(-40, 40)) + '" stroke="#fff" stroke-width="' + (k % 3 ? 3 : 6) + '" fill="none"/>'); }
  for (let k = 0; k < 6; k++) { const x = between(20, coast - 30); parts.push('<path d="M' + n(x) + ' 0 L' + n(x + between(-50, 50)) + ' ' + H + '" stroke="#fff" stroke-width="' + (k % 3 ? 3 : 5) + '" fill="none"/>'); }
  // The line: a loop for loops and laps, out and back for "back", otherwise from one point to another.
  const kind = /loop|laps|track/i.test(name) ? 'loop' : /back|out and/i.test(name) ? 'back' : 'line', cx = between(170, coast - 150), cy = between(120, 240), pts = [];
  if (kind === 'loop') { const count = 9, rx = between(90, 150), ry = between(60, 110); for (let k = 0; k < count; k++) { const a = k / count * Math.PI * 2; pts.push([cx + Math.cos(a) * rx * between(0.75, 1.1), cy + Math.sin(a) * ry * between(0.75, 1.1)]); } pts.push(pts[0]); }
  else { let x = between(40, 110), y = between(60, H - 60); const count = 7, dx = (coast - 60 - x) / count; for (let k = 0; k <= count; k++) { pts.push([x, y]); x += dx * between(0.8, 1.2); y = Math.max(30, Math.min(H - 30, y + between(-70, 70))); } }
  let d = 'M' + n(pts[0][0]) + ' ' + n(pts[0][1]); for (let k = 1; k < pts.length; k++) { const [px, py] = pts[k - 1], [x, y] = pts[k]; d += ' Q' + n(px + (x - px) * 0.5 + (y - py) * 0.18) + ' ' + n(py + (y - py) * 0.5 - (x - px) * 0.18) + ' ' + n(x) + ' ' + n(y); }
  const [sx, sy] = pts[0], [ex, ey] = kind === 'line' ? pts.at(-1) : pts[0];
  parts.push('<path d="' + d + '" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="' + d + '" fill="none" stroke="#e8562a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>');
  if (kind === 'back') parts.push('<circle cx="' + n(pts.at(-1)[0]) + '" cy="' + n(pts.at(-1)[1]) + '" r="6" fill="#fff" stroke="#e8562a" stroke-width="3"/>');
  parts.push('<circle cx="' + n(sx) + '" cy="' + n(sy) + '" r="8" fill="#2f9e5b" stroke="#fff" stroke-width="3"/>' + (kind === 'line' ? '<circle cx="' + n(ex) + '" cy="' + n(ey) + '" r="8" fill="#22272e" stroke="#fff" stroke-width="3"/>' : ''));
  return svg(W, H, 'Map of the route ' + name, parts.join(''));
}
// An activity with no named route (a swim, a gym session, a walk indoors) shows its sport instead of a map.
const SPORT = {run: ['#f6e7dc', '#e8562a', 'M70 250 Q200 120 330 210 T590 150'], ride: ['#e3eef5', '#2f6fa8', 'M50 260 Q180 80 320 230 T600 110'], swim: ['#dcefee', '#1f8a8a', 'M40 200 q40 -34 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0'],
  hike: ['#e6efdc', '#4d7a35', 'M40 280 L200 110 L280 190 L400 70 L600 280'], strength: ['#ece8f3', '#6b4fa3', 'M150 180 H490 M150 130 V230 M190 110 V250 M450 110 V250 M490 130 V230']};
const sportTile = sport => { const [back, ink, d] = SPORT[sport]; return svg(640, 360, sport + ' with no recorded route', '<rect width="640" height="360" fill="' + back + '"/><path d="' + d + '" fill="none" stroke="' + ink + '" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>' +
  '<circle cx="560" cy="70" r="34" fill="' + ink + '" opacity=".18"/>'); };

// ---- challenge banners ----
function banner(c) {
  const r = rng('challenge:' + c.challenge_id), hue = Math.floor(r() * 360), W = 600, H = 240;
  const goal = ['distance_m', 'longest_m'].includes(c.metric) ? (c.goal % 1000 ? (c.goal / 1000).toFixed(1) : Math.round(c.goal / 1000)) + ' km' : c.metric === 'longest_s' ? Math.round(c.goal / 60) + ' min' : c.metric === 'moving_s' ? (c.goal % 3600 ? Math.round(c.goal / 60) + ' min' : Math.round(c.goal / 3600) + ' h') : c.metric === 'elevation_gain_m' ? c.goal + ' m up' : c.goal + ' days';
  let hills = ''; for (let k = 0; k < 3; k++) { let d = 'M0 ' + H; for (let x = 0; x <= W; x += 100) d += ' L' + x + ' ' + n(H - 40 - k * 28 - r() * 70); hills = '<path d="' + d + ' L' + W + ' ' + H + 'Z" fill="hsl(' + ((hue + k * 18) % 360) + ' 45% ' + (30 + k * 9) + '%)" opacity="' + (0.95 - k * 0.2) + '"/>' + hills; }
  return svg(W, H, 'Banner of the challenge ' + c.name, '<rect width="' + W + '" height="' + H + '" fill="hsl(' + hue + ' 60% 78%)"/><circle cx="' + n(380 + r() * 160) + '" cy="' + n(50 + r() * 40) + '" r="' + n(26 + r() * 18) + '" fill="#fff" opacity=".7"/>' + hills +
    '<g transform="translate(28 30)"><path d="M0 0h108v64l-54 30l-54 -30z" fill="#fff"/><path d="M8 8h92v52l-46 25l-46 -25z" fill="hsl(' + hue + ' 55% 34%)"/><text x="54" y="46" text-anchor="middle" font-family="Arial, sans-serif" font-size="22" font-weight="700" fill="#fff">' + goal + '</text></g>');
}

const files = new Map();
for (const a of seed.athletes) files.set('pics/avatar-' + a.athlete_id + '.svg', portrait(a.athlete_id, a.name));
files.set('pics/avatar-other.svg', svg(96, 96, 'An athlete', '<rect width="96" height="96" fill="#c9cdd3"/><circle cx="48" cy="40" r="20" fill="#fff"/><path d="M12 96 Q14 66 48 66 Q82 66 84 96Z" fill="#fff"/>'));
const routes = new Set([...seed.activities.map(a => a.route_name), ...schedule.map(e => e.payload.activity?.route_name)].filter(Boolean));
for (const name of routes) files.set('pics/route-' + slug(name) + '.svg', routeMap(name));
for (const sport of Object.keys(SPORT)) files.set('pics/sport-' + sport + '.svg', sportTile(sport));
// A challenge of a monthly series (chl-26-12-run-100k) shares one banner with the other months of its series; any other has its own.
for (const c of [...seed.challenges, ...schedule.map(e => e.payload.challenge).filter(Boolean)]) { const series = /^chl-\d\d-\d\d-(.+)$/.exec(c.challenge_id);
  if (!series) files.set('pics/challenge-' + c.challenge_id + '.svg', banner(c));
  else if (c.challenge_id.startsWith('chl-26-12-')) files.set('pics/challenge-series-' + series[1] + '.svg', banner({...c, challenge_id: 'series-' + series[1], name: c.name.replace(/^December /, '')})); }
files.set('pics/challenge-other.svg', svg(600, 240, 'A challenge', '<rect width="600" height="240" fill="#d9dde3"/><path d="M0 240 L160 110 L260 180 L400 80 L600 240Z" fill="#aeb5bf"/>'));
files.set('favicon.svg', svg(64, 64, 'Tarnloop', '<rect width="64" height="64" rx="14" fill="#e8562a"/><path d="M16 44 C16 18 48 18 48 34 C48 46 30 46 30 36" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>'));

// The page reads this list and asks only for pictures that exist; anything else gets the neutral one.
files.set('pics/index.json', JSON.stringify([...files.keys()].filter(f => f.startsWith('pics/')).map(f => f.slice(5)).sort()) + '\n');

let drift = false;
for (const [name, body] of files) {
  const file = path.join(out, name);
  if (process.argv.includes('--check')) { if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) { drift = true; console.error('Generated picture drift: ' + name); } }
  else { fs.mkdirSync(path.dirname(file), {recursive: true}); fs.writeFileSync(file, body); }
}
const present = fs.existsSync(path.join(out, 'pics')) ? fs.readdirSync(path.join(out, 'pics')).map(f => 'pics/' + f) : [];
for (const f of present) if (!files.has(f)) { drift = true; console.error('A picture nothing declares: ' + f); }
if (drift) process.exitCode = 1;
else console.log(files.size + ' pictures ' + (process.argv.includes('--check') ? 'match' : 'written') + ': ' + seed.athletes.length + ' portraits, ' + routes.size + ' route maps, ' + Object.keys(SPORT).length + ' sport tiles, ' + (files.size - seed.athletes.length - routes.size - Object.keys(SPORT).length - 4) + ' challenge banners.');
