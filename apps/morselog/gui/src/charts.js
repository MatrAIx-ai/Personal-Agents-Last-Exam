// Charts drawn by code as SVG elements (attributes only; no inline style), and percent bars sized through CSSOM.
import {h, s} from './dom.js';

// A progress ring: `fraction` 0..1+ of the circle, a centre value and a caption below.
export function ring({size = 96, stroke = 9, fraction = 0, color = 'ring-green', value = '', unit = '', label = '', title}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, fraction || 0));
  const svg = s('svg', {class: 'ring-svg', width: size, height: size, viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': title || (label + ' ' + value + ' ' + unit).trim()},
    s('circle', {class: 'ring-track', cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke}),
    f > 0 ? s('circle', {class: 'ring-arc ' + color, cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke,
      'stroke-linecap': f >= 1 ? 'butt' : 'round', 'stroke-dasharray': `${(f * c).toFixed(2)} ${c.toFixed(2)}`,
      transform: `rotate(-90 ${size / 2} ${size / 2})`}) : null,
    s('text', {class: 'ring-value', x: size / 2, y: size / 2 + (unit ? 0 : 5), 'text-anchor': 'middle'}, value),
    unit ? s('text', {class: 'ring-unit', x: size / 2, y: size / 2 + 15, 'text-anchor': 'middle'}, unit) : null);
  return h('figure', {class: 'ring ring-' + size}, svg, label ? h('figcaption', {}, label) : null);
}

// A horizontal percent bar; the fill width is set through CSSOM (allowed by the Host's style-src 'self').
export function bar(fraction, color) {
  const fill = h('span', {class: 'bar-fill ' + color});
  fill.style.width = Math.max(0, Math.min(100, (fraction || 0) * 100)).toFixed(1) + '%';
  return h('span', {class: 'bar', role: 'presentation'}, fill);
}

// A small line chart of dated values (weight trend). points: [{date: 'YYYY-MM-DD', value}]
export function lineChart(points, {width = 520, height = 220, unit = '', label = ''}) {
  const pad = {l: 44, r: 14, t: 14, b: 30};
  const svg = s('svg', {class: 'line-chart', width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': label});
  if (!points.length) {
    svg.append(s('text', {class: 'chart-empty', x: width / 2, y: height / 2, 'text-anchor': 'middle'}, 'No readings in this period'));
    return svg;
  }
  const day = d => Date.parse(d + 'T00:00:00Z') / 86400000;
  const xs = points.map(p => day(p.date)), vs = points.map(p => p.value);
  let lo = Math.min(...vs), hi = Math.max(...vs);
  if (hi - lo < 2) { lo -= 1; hi += 1; }
  const span = hi - lo; lo -= span * 0.1; hi += span * 0.1;
  const x0 = Math.min(...xs), x1 = Math.max(...xs, x0 + 1);
  const X = x => pad.l + (x - x0) / (x1 - x0) * (width - pad.l - pad.r);
  const Y = v => pad.t + (hi - v) / (hi - lo) * (height - pad.t - pad.b);
  for (let i = 0; i <= 3; i++) {
    const v = lo + (hi - lo) * i / 3, y = Y(v);
    svg.append(s('line', {class: 'chart-grid', x1: pad.l, x2: width - pad.r, y1: y, y2: y}));
    svg.append(s('text', {class: 'chart-axis', x: pad.l - 6, y: y + 4, 'text-anchor': 'end'}, v.toFixed(1)));
  }
  const fmt = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric'});
  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const x = x0 + (x1 - x0) * i / ticks;
    svg.append(s('text', {class: 'chart-axis', x: X(x), y: height - 8, 'text-anchor': i === 0 ? 'start' : i === ticks ? 'end' : 'middle'},
      fmt.format(new Date(x * 86400000))));
  }
  const d = points.map((p, i) => (i ? 'L' : 'M') + X(xs[i]).toFixed(1) + ' ' + Y(p.value).toFixed(1)).join(' ');
  svg.append(s('path', {class: 'chart-line', d, fill: 'none'}));
  points.forEach((p, i) => svg.append(s('circle', {class: 'chart-dot', cx: X(xs[i]).toFixed(1), cy: Y(p.value).toFixed(1), r: 3},
    s('title', {}, fmt.format(new Date(xs[i] * 86400000)) + ': ' + p.value + ' ' + unit))));
  return svg;
}
