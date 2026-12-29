// Poster thumbnails drawn in the page. The hub stores no image for a paper, so each thumbnail is
// built from the paper's own ID, track and title: the same paper always gets the same picture and
// two papers do not share one. No image file is shipped and nothing is fetched.
import {svg} from './dom.js';

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One band colour per track, so a wall of posters from one track reads as one family.
const BANDS = ['#1f5f6b', '#7a3e5c', '#35608f', '#8a5a1c', '#3f6b3a', '#6a4a8c', '#9a3f33', '#2f6f63', '#51607a', '#7b6a2a'];
const ACCENTS = ['#e07a3f', '#d9a441', '#5b8a8f', '#c05a6e', '#6f9e5c', '#8c7bc0'];
const PAPER = '#fbf9f3', INK = '#c9c3b4', RULE = '#e6e0d2';

function wrap(title, perLine, maxLines) {
  const lines = [];
  let line = '';
  for (const word of title.split(/\s+/)) {
    if ((line + ' ' + word).trim().length <= perLine) { line = (line + ' ' + word).trim(); continue; }
    if (line) lines.push(line);
    line = word.length > perLine ? word.slice(0, perLine - 1) + '…' : word;
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && lines.join(' ').length < title.trim().length) lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, '…');
  return lines;
}

const textLines = (x, y, w, rows, rnd) => Array.from({length: rows}, (_, i) =>
  svg('rect', {x, y: y + i * 4, width: Math.max(6, w * (i === rows - 1 ? 0.35 + rnd() * 0.4 : 0.82 + rnd() * 0.18)), height: 1.6, fill: INK}));

function figure(kind, x, y, w, h, accent, rnd) {
  const g = svg('g', {});
  g.append(svg('rect', {x, y, width: w, height: h, fill: '#ffffff', stroke: RULE, 'stroke-width': 0.6}));
  if (kind === 0) {
    const n = 5 + Math.floor(rnd() * 3), bw = (w - 8) / n;
    for (let i = 0; i < n; i += 1) {
      const bh = (h - 8) * (0.25 + rnd() * 0.75);
      g.append(svg('rect', {x: x + 4 + i * bw, y: y + h - 4 - bh, width: bw * 0.7, height: bh, fill: i % 2 ? accent : '#8fa3a6'}));
    }
  } else if (kind === 1) {
    for (const colour of [accent, '#8fa3a6']) {
      let d = '', level = 0.3 + rnd() * 0.4;
      for (let i = 0; i <= 8; i += 1) {
        level = Math.min(0.95, Math.max(0.08, level + (rnd() - 0.42) * 0.25));
        d += `${i ? 'L' : 'M'}${(x + 4 + (i * (w - 8)) / 8).toFixed(1)} ${(y + h - 4 - level * (h - 8)).toFixed(1)} `;
      }
      g.append(svg('path', {d: d.trim(), fill: 'none', stroke: colour, 'stroke-width': 1.2}));
    }
  } else if (kind === 2) {
    for (let i = 0; i < 22; i += 1) {
      const px = rnd(), py = Math.min(0.95, Math.max(0.05, px * 0.7 + (rnd() - 0.5) * 0.5));
      g.append(svg('circle', {cx: x + 4 + px * (w - 8), cy: y + h - 4 - py * (h - 8), r: 1.1, fill: i % 3 ? accent : '#51607a'}));
    }
  } else if (kind === 3) {
    const cols = 6, rows = 4, cw = (w - 6) / cols, ch = (h - 6) / rows;
    for (let r = 0; r < rows; r += 1) for (let c = 0; c < cols; c += 1) {
      g.append(svg('rect', {x: x + 3 + c * cw, y: y + 3 + r * ch, width: cw - 0.8, height: ch - 0.8, fill: accent, 'fill-opacity': (0.12 + rnd() * 0.88).toFixed(2)}));
    }
  } else {
    const boxes = 3, bw = (w - 8 - (boxes - 1) * 6) / boxes;
    for (let i = 0; i < boxes; i += 1) {
      const bx = x + 4 + i * (bw + 6), by = y + h / 2 - 5 + (i % 2 ? 4 : -4) * rnd();
      g.append(svg('rect', {x: bx, y: by, width: bw, height: 10, rx: 1.5, fill: i === 1 ? accent : '#dfe7e8', stroke: '#8fa3a6', 'stroke-width': 0.5}));
      if (i < boxes - 1) g.append(svg('path', {d: `M${bx + bw} ${by + 5} L${bx + bw + 6} ${y + h / 2}`, stroke: '#51607a', 'stroke-width': 0.8, fill: 'none'}));
    }
  }
  return g;
}

// paper: {id, number, title, track, type}. Workshop posters are portrait, the others landscape.
export function posterThumb(paper, {label = true} = {}) {
  const portrait = paper.type === 'workshop_poster';
  const W = portrait ? 120 : 160, H = portrait ? 160 : 120;
  const rnd = random(hash(paper.id || paper.paper_id || paper.number));
  const band = BANDS[hash(paper.track || paper.type || 'track') % BANDS.length];
  const accent = ACCENTS[Math.floor(rnd() * ACCENTS.length)];
  const lines = wrap(paper.title || '', portrait ? 24 : 32, 2);
  const bandH = 14 + lines.length * 8;
  const root = svg('svg', {viewBox: `0 0 ${W} ${H}`, class: 'thumb' + (portrait ? ' portrait' : ''), role: 'img',
    'aria-label': label ? `Poster thumbnail for paper ${paper.number}` : null, 'aria-hidden': label ? null : 'true', focusable: 'false'});
  root.append(svg('rect', {width: W, height: H, fill: PAPER}), svg('rect', {width: W, height: bandH, fill: band}));
  lines.forEach((line, i) => root.append(svg('text', {x: 6, y: 13 + i * 8, fill: '#ffffff', 'font-size': 6.6, 'font-weight': 700, 'font-family': 'system-ui, sans-serif'}, line)));
  root.append(svg('text', {x: 6, y: bandH - 4, fill: '#ffffff', 'fill-opacity': 0.8, 'font-size': 4.4, 'font-family': 'system-ui, sans-serif'}, `Paper ${paper.number}`));
  const top = bandH + 6, columns = portrait ? 2 : 3, gap = 6, cw = (W - 12 - (columns - 1) * gap) / columns;
  const kinds = [0, 1, 2, 3, 4];
  for (let i = kinds.length - 1; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  for (let c = 0; c < columns; c += 1) {
    const x = 6 + c * (cw + gap);
    let y = top;
    const figureFirst = rnd() < 0.4, figH = 22 + Math.floor(rnd() * 14);
    const blocks = figureFirst ? ['figure', 'text', 'text'] : ['text', 'figure', 'text'];
    for (const block of blocks) {
      if (y > H - 14) break;
      if (block === 'figure') { root.append(figure(kinds[c % kinds.length], x, y, cw, Math.min(figH, H - 8 - y), accent, rnd)); y += figH + 5; continue; }
      root.append(svg('rect', {x, y, width: cw * (0.4 + rnd() * 0.3), height: 2.4, fill: band}));
      const rows = Math.min(3 + Math.floor(rnd() * 5), Math.floor((H - 10 - y) / 4));
      root.append(...textLines(x, y + 5, cw, Math.max(1, rows), rnd));
      y += 5 + Math.max(1, rows) * 4 + 5;
    }
  }
  root.append(svg('rect', {x: 0.5, y: 0.5, width: W - 1, height: H - 1, fill: 'none', stroke: '#d5cfc0', 'stroke-width': 1}));
  return root;
}

// The mark in the header. Drawn here so the App ships no logo file besides its favicon.
export function brandMark() {
  return svg('svg', {viewBox: '0 0 32 32', class: 'brand-mark', 'aria-hidden': 'true', focusable: 'false'},
    svg('rect', {width: 32, height: 32, rx: 6, fill: '#f4efe6'}),
    svg('rect', {x: 6, y: 7, width: 20, height: 14, rx: 1.5, fill: '#12343b'}),
    svg('rect', {x: 8.5, y: 9.5, width: 9, height: 2, fill: '#f4efe6'}),
    svg('rect', {x: 8.5, y: 13, width: 6, height: 5.5, fill: '#e07a3f'}),
    svg('rect', {x: 16, y: 13, width: 7.5, height: 1.6, fill: '#9fc0c3'}),
    svg('rect', {x: 16, y: 16, width: 7.5, height: 1.6, fill: '#9fc0c3'}),
    svg('rect', {x: 15, y: 21, width: 2, height: 5, fill: '#12343b'}),
    svg('rect', {x: 10, y: 25, width: 12, height: 1.6, rx: 0.8, fill: '#12343b'}));
}
