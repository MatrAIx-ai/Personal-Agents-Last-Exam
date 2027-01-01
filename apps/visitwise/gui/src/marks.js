// Practice and carrier marks, generated from the seed's {initials, shape, hue}: a colored shape with white initials
// (practices), or the shape beside a two-line wordmark of the carrier's name (insurance tiles and lists).
// SVG built with createElementNS and presentation attributes only.
import {s} from './dom.js';

const hsl = (hue, sat, light) => 'hsl(' + Math.round(Number(hue) || 0) + ', ' + sat + '%, ' + light + '%)';
export const markColor = hue => hsl(hue, 52, 36);

function shapeNode(shape, fill) {
  switch (String(shape || '').toLowerCase()) {
    case 'square': case 'rounded': case 'rounded-square':
      return s('rect', {x: 3, y: 3, width: 42, height: 42, rx: 10, fill});
    case 'hex': case 'hexagon':
      return s('polygon', {points: '24,2 43,13 43,35 24,46 5,35 5,13', fill});
    case 'shield':
      return s('path', {d: 'M24 2 L43 8 L43 23 C43 35 34 42 24 46 C14 42 5 35 5 23 L5 8 Z', fill});
    case 'leaf':
      return s('path', {d: 'M5 43 C5 18 18 5 43 5 C43 30 30 43 5 43 Z', fill});
    case 'diamond':
      return s('rect', {x: 9, y: 9, width: 30, height: 30, rx: 5, fill, transform: 'rotate(45 24 24)'});
    case 'drop':
      return s('path', {d: 'M24 2 C34 15 42 23 42 31 C42 41 34 46 24 46 C14 46 6 41 6 31 C6 23 14 15 24 2 Z', fill});
    default:
      return s('circle', {cx: 24, cy: 24, r: 21.5, fill});
  }
}

// A practice mark (square SVG of `size` px).
export function practiceMark(mark, {size = 48, label = '', cls = 'mark'} = {}) {
  const m = mark || {};
  const text = String(m.initials || '').slice(0, 3).toUpperCase();
  const svg = s('svg', {viewBox: '0 0 48 48', width: size, height: size, class: cls, role: label ? 'img' : null,
    'aria-label': label || null, 'aria-hidden': label ? null : 'true', focusable: 'false'});
  svg.append(shapeNode(m.shape, markColor(m.hue)),
    s('text', {x: 24, y: String(m.shape).toLowerCase() === 'leaf' ? 28 : 29.5, 'text-anchor': 'middle', fill: '#FFFFFF',
      'font-family': 'Segoe UI, Helvetica Neue, Arial, sans-serif', 'font-weight': 700, 'font-size': text.length > 2 ? 13 : 16,
      'letter-spacing': 0.5}, text));
  return svg;
}

const ROOM = 101;                    // the width beside the mark, of 150
// A line's width in ems, generously: capitals and wide letters count more.
const wide = line => [...line].reduce((n, c) => n + (/[MWmw@&]/.test(c) ? 0.92 : /[A-Z]/.test(c) ? 0.74 : /[iljtfrI.,' ]/.test(c) ? 0.36 : 0.6), 0);
// A carrier wordmark: the mark and the name on two lines ("Sunline" / "Health"), sized to `width` px. It is an image
// named after the carrier, or, with `decorative` (a visible or screen-reader name is already next to it), hidden from
// assistive technology so the name is not read twice.
export function carrierLogo(carrier, {width = 132, cls = 'carrier-logo', decorative = false} = {}) {
  const c = carrier || {};
  const m = c.mark || {};
  const words = String(c.name || '').split(/\s+/).filter(Boolean);
  const cut = words.length > 1 ? Math.ceil(words.length / 2) : 1;
  const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].filter(Boolean);
  const color = markColor(m.hue);
  const svg = s('svg', {viewBox: '0 0 150 48', width, height: Math.round(width * 48 / 150), class: cls, role: decorative ? null : 'img',
    'aria-label': decorative ? null : c.name || 'Carrier', 'aria-hidden': decorative ? 'true' : null, focusable: 'false'});
  const g = s('g', {transform: 'translate(0 4) scale(0.84)'});
  g.append(shapeNode(m.shape, color),
    s('text', {x: 24, y: 29.5, 'text-anchor': 'middle', fill: '#FFFFFF', 'font-family': 'Segoe UI, Helvetica Neue, Arial, sans-serif',
      'font-weight': 700, 'font-size': 15}, String(m.initials || '').slice(0, 2).toUpperCase()));
  svg.append(g);
  // The size fits the longest line as a wide system font draws it; a line that is still long is drawn to the width left, so
  // no name is cut whatever fonts the machine has.
  const longest = Math.max(...lines.map(wide), 1), fs = Math.min(17, Math.max(8.5, Math.floor(ROOM / longest * 2) / 2));
  lines.forEach((line, i) => svg.append(s('text', {x: 46, y: lines.length === 1 ? 24 + fs * 0.36 : 24 - 1 + i * (fs + 2) - (i ? 0 : fs * 0.1), fill: color, ...(wide(line) * fs > ROOM * 0.94 ? {textLength: Math.min(ROOM, Math.round(wide(line) * fs)), lengthAdjust: 'spacingAndGlyphs'} : {}),
    'font-family': 'Segoe UI, Helvetica Neue, Arial, sans-serif', 'font-weight': i === 0 ? 700 : 600, 'font-size': fs}, line)));
  return svg;
}
