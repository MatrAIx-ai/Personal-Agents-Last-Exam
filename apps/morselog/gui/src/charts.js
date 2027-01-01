// Charts drawn by code as SVG elements (attributes only; no inline style), and percent bars sized through CSSOM.
import {h, s} from './dom.js';

// A progress ring: `fraction` 0..1+ of the circle, a centre value and a caption below. `segments` [{fraction, color}]
// draws parts one after another from the top instead of the single arc; parts beyond the full circle are not drawn.
export function ring({size = 96, stroke = 9, fraction = 0, color = 'ring-green', value = '', unit = '', label = '', title, segments = []}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, f = Math.max(0, Math.min(1, fraction || 0));
  const parts = segments.filter(p => p.fraction > 0), gap = parts.length > 1 ? 2 : 0;
  let from = 0;
  const arcs = parts.map(p => {
    const start = from, length = Math.min(1, start + p.fraction) - start;
    from += length;
    return length > 0 ? s('circle', {class: 'ring-arc ring-part ' + p.color, cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke,
      'stroke-dasharray': `${Math.max(0.5, length * c - gap).toFixed(2)} ${c.toFixed(2)}`, 'stroke-dashoffset': (-start * c).toFixed(2),
      transform: `rotate(-90 ${size / 2} ${size / 2})`}) : null;
  });
  const svg = s('svg', {class: 'ring-svg', width: size, height: size, viewBox: `0 0 ${size} ${size}`, role: 'img', 'aria-label': title || (label + ' ' + value + ' ' + unit).trim()},
    s('circle', {class: 'ring-track', cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke}),
    arcs.length ? arcs : f > 0 ? s('circle', {class: 'ring-arc ' + color, cx: size / 2, cy: size / 2, r, fill: 'none', 'stroke-width': stroke,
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

// ---- dated charts (dashboard, Charts, reports) ----
// timeChart draws columns (amounts per day) or lines (readings) against a date axis at the width it is given, and draws again
// when that width changes, so the text keeps its size on a phone. Hovering, or the arrow keys once the chart has the focus,
// shows one date's values; "Show as table" lists them all.
//   series  [{name, color: 1|2, points: [{date, value}]}], every series in the same unit
//   limits  [{name, points: [{date, value}]}], a target or limit as a dashed line; it may change from day to day
const DAY = 86400000;
const dayOf = date => Date.parse(date + 'T00:00:00Z') / DAY;
const dateText = (day, options = {month: 'short', day: 'numeric'}) => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', ...options}).format(new Date(day * DAY));
// Whole numbers from 100 up; a weight keeps one decimal there, because in pounds that is where the change shows.
const amountIn = unit => v => (v === null || v === undefined ? '—' : Number(v).toLocaleString('en-US', {maximumFractionDigits: Math.abs(v) >= 100 && unit !== 'lb' && unit !== 'kg' ? 0 : Math.abs(v) >= 1 && unit !== 'st' ? 1 : 2}));

const spread = values => Math.max(1, Math.max(...values) - Math.min(...values));

// Round tick values that cover lo..hi.
function ticksFor(lo, hi, count = 4) {
  const raw = (hi - lo) / count || 1, power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(m => m >= raw * 0.999);
  const out = [];
  for (let v = Math.floor(lo / step + 1e-9) * step; ; v += step) { out.push(Number(v.toPrecision(10))); if (v >= hi - step * 1e-6) break; }
  return out;
}
// The first day of every month within first..last.
function monthStarts(first, last) {
  const out = [], d = new Date(first * DAY);
  if (d.getUTCDate() > 1) d.setUTCMonth(d.getUTCMonth() + 1, 1);
  for (; d <= last * DAY; d.setUTCMonth(d.getUTCMonth() + 1)) out.push(d / DAY);
  return out;
}
// Days in groups of `size` from `first`: [{day, last, value: mean of the days that have one}].
function grouped(points, first, last, size) {
  const out = [];
  for (let day = first; day <= last; day += size) out.push({day, last: Math.min(last, day + size - 1), values: []});
  for (const p of points) { const g = out[Math.floor((dayOf(p.date) - first) / size)]; if (g && p.value !== null) g.values.push(p.value); }
  return out.map(({values, ...g}) => ({...g, value: values.length ? values.reduce((a, v) => a + v, 0) / values.length : null}));
}

export function timeChart({kind = 'columns', series, limits = [], from, to, unit = '', label = '', height = 230, fit = true, empty = 'Nothing recorded in this period'}) {
  const first = dayOf(from), last = dayOf(to), days = last - first + 1, columns = kind === 'columns';
  const tip = h('div', {class: 'chart-tip', hidden: true});
  const plot = h('div', {class: 'chart-plot'});
  plot.style.minHeight = height + 'px';      // the page has its full height before the chart is drawn, so it keeps its place
  const has = series.some(x => x.points.some(p => p.value !== null));
  const unitText = unit ? ' ' + unit : '', amount = amountIn(unit);
  let groups = [], X, W = 0, at = -1, svg, hover, grouping;

  function show(i) {
    at = i;
    const g = groups[i];
    if (!g) { tip.hidden = true; if (hover) hover.setAttribute('visibility', 'hidden'); return; }
    const x = X(g.day, g.last);
    hover.setAttribute('visibility', 'visible');
    hover.setAttribute('x1', x); hover.setAttribute('x2', x);
    tip.replaceChildren(h('strong', {class: 'tip-date'}, g.last > g.day ? dateText(g.day) + ' to ' + dateText(g.last) + ', daily average' : dateText(g.day, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'})),
      ...series.map((line, k) => h('span', {class: 'tip-row'}, h('span', {class: 'tip-key ser-' + line.color}), h('strong', {}, amount(g.values[k]) + (g.values[k] === null ? '' : unitText)), ' ' + line.name)),
      ...limits.map((l, k) => g.limits[k] === null ? null : h('span', {class: 'tip-row'}, h('span', {class: 'tip-key tip-limit'}), h('strong', {}, amount(g.limits[k]) + unitText), ' ' + l.name)).filter(Boolean));
    tip.hidden = false;
    const w = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(W - w, x + 12 + w > W ? x - w - 12 : x + 12)) + 'px';
  }

  function draw(width) {
    W = width;
    const pad = {l: 46, r: limits.length ? 66 : 14, t: 12, b: 26}, inner = Math.max(60, W - pad.l - pad.r), high = height - pad.t - pad.b;
    // A column needs about 5 px; longer periods show the daily average of each week or of each 4 weeks.
    grouping = !columns || inner / days >= 5 ? 1 : inner / days * 7 >= 5 ? 7 : 28;
    if (columns) {
      const each = series.map(x => grouped(x.points, first, last, grouping)), lims = limits.map(l => grouped(l.points, first, last, grouping));
      groups = each[0].map((g, i) => ({day: g.day, last: g.last, values: each.map(e => e[i].value), limits: lims.map(l => l[i].value)}));
    } else {
      const dates = [...new Set(series.flatMap(x => x.points.map(p => dayOf(p.date))))].sort((a, b) => a - b);
      const values = series.map(x => new Map(x.points.map(p => [dayOf(p.date), p.value]))), lims = limits.map(l => new Map(l.points.map(p => [dayOf(p.date), p.value])));
      groups = dates.map(day => ({day, last: day, values: values.map(m => m.get(day) ?? null), limits: lims.map(m => m.get(day) ?? null)}));
    }
    const band = inner / Math.ceil(days / grouping);
    X = columns ? day => pad.l + ((day - first) / grouping + 0.5) * band : day => pad.l + (days === 1 ? 0.5 : (day - first) / (days - 1)) * inner;
    const values = groups.flatMap(g => g.values).filter(v => v !== null), lines = limits.flatMap(l => l.points.map(p => p.value)).filter(v => v !== null);
    const all = [...values, ...(columns || !fit ? lines : lines.filter(v => values.length && v >= Math.min(...values) - spread(values) && v <= Math.max(...values) + spread(values)))];
    let lo = all.length ? Math.min(...all) : 0, hi = all.length ? Math.max(...all) : 1;
    if (columns) { lo = Math.min(0, lo); hi = Math.max(0, hi); } else if (!fit) lo = 0; else if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    const marks = ticksFor(lo, hi), y0 = marks[0], y1 = marks[marks.length - 1];
    const Y = v => pad.t + (y1 - v) / (y1 - y0) * high;
    svg = s('svg', {class: 'time-chart', width: W, height, viewBox: `0 0 ${W} ${height}`, role: 'img', 'aria-label': label, tabindex: has ? 0 : null});
    for (const v of marks) {
      svg.append(s('line', {class: v === 0 && columns ? 'chart-base' : 'chart-grid', x1: pad.l, x2: W - pad.r, y1: Y(v), y2: Y(v)}));
      if (all.length) svg.append(s('text', {class: 'chart-axis', x: pad.l - 7, y: Y(v) + 4, 'text-anchor': 'end'}, Number(v).toLocaleString('en-US', {maximumFractionDigits: 3})));      // no figures beside an empty chart
    }
    // Dates count back from the last column or day, as many as fit. About a year or more shows the months instead, evenly
    // spaced, each at its first day.
    if (days > 330) {
      const months = monthStarts(first, last), step = [1, 2, 3, 4, 6].find(n => months.length / n * 72 <= inner) || 12 * Math.ceil(months.length / 12 * 72 / inner);
      const at = day => (columns ? pad.l + (day - first) / grouping * band : X(day));
      for (let i = months.length - 1; i >= 0; i -= step) svg.append(s('text', {class: 'chart-axis', x: Math.min(W - 28, at(months[i])), y: height - 7, 'text-anchor': 'middle'}, dateText(months[i], {month: 'short', year: 'numeric'})));
    } else {
      const slots = Math.ceil(days / grouping), every = Math.max(1, Math.ceil(slots / Math.max(1, Math.floor(inner / 58))));
      for (let i = slots - 1; i >= 0; i -= every) {
        const day = first + i * grouping;
        svg.append(s('text', {class: 'chart-axis', x: Math.max(22, Math.min(W - 20, X(day))), y: height - 7, 'text-anchor': 'middle'}, dateText(day)));
      }
    }
    if (!has) svg.append(s('text', {class: 'chart-empty', x: pad.l + inner / 2, y: pad.t + high / 2, 'text-anchor': 'middle'}, empty));
    if (columns) {
      const gap = band > 8 ? 2 : 1, thick = Math.max(1, Math.min(24, (band - gap) / series.length - (series.length > 1 ? 1 : 0)));
      groups.forEach(g => g.values.forEach((v, k) => {
        if (v === null || v === 0) return;
        const x = X(g.day) + (k - series.length / 2) * (thick + (series.length > 1 ? 1 : 0)), top = Y(Math.max(v, 0)), foot = Y(Math.min(v, 0)), r = Math.min(4, thick / 2, foot - top);
        const end = v > 0 ? `M${x} ${foot}V${top + r}q0 ${-r} ${r} ${-r}h${thick - 2 * r}q${r} 0 ${r} ${r}V${foot}z` : `M${x} ${top}V${foot - r}q0 ${r} ${r} ${r}h${thick - 2 * r}q${r} 0 ${r} ${-r}V${top}z`;
        svg.append(s('path', {class: 'col ser-' + series[k].color, d: end}));
      }));
    }
    drawLimits(svg, Y, pad, inner);
    if (!columns) series.forEach(x => {
      const list = x.points.filter(p => p.value !== null).map(p => [X(dayOf(p.date)), Y(p.value)]);
      if (!list.length) return;
      svg.append(s('path', {class: 'line ser-' + x.color, d: list.map(([a, b], i) => (i ? 'L' : 'M') + a.toFixed(1) + ' ' + b.toFixed(1)).join('')}));
      for (const [a, b] of inner / list.length >= 14 ? list : [list[list.length - 1]]) svg.append(s('circle', {class: 'point ser-' + x.color, cx: a.toFixed(1), cy: b.toFixed(1), r: 4}));
    });
    hover = s('line', {class: 'chart-hover', y1: pad.t, y2: height - pad.b, visibility: 'hidden'});
    svg.append(hover);
    svg.addEventListener('pointermove', ev => {
      const x = ev.clientX - svg.getBoundingClientRect().left;
      let best = 0;
      groups.forEach((g, i) => { if (Math.abs(X(g.day) - x) < Math.abs(X(groups[best].day) - x)) best = i; });
      if (has) show(best);
    });
    svg.addEventListener('pointerleave', () => show(-1));
    svg.addEventListener('blur', () => show(-1));
    svg.addEventListener('keydown', ev => {
      const step = {ArrowLeft: -1, ArrowRight: 1}[ev.key];
      if (step) { ev.preventDefault(); show(at < 0 ? groups.length - 1 : Math.max(0, Math.min(groups.length - 1, at + step))); }
      else if (ev.key === 'Escape') show(-1);
    });
    plot.replaceChildren(svg, tip);
    tip.hidden = true;
    at = -1;
    note.textContent = grouping === 7 ? 'Each column is one week: the average of its days with a record.' : grouping === 28 ? 'Each column is four weeks: the average of the days with a record.' : '';
    note.hidden = !note.textContent;
  }
  // A limit is a step line; its name and last value stand to the right of its end.
  function drawLimits(svg, Y, pad, inner) {
    const labels = [];
    limits.forEach((l, k) => {
      const list = l.points.filter(p => p.value !== null);
      if (!list.length) return;
      const inside = v => Y(v) >= pad.t - 1 && Y(v) <= height - pad.b + 1;
      // Columns that stand for several days get the average limit of those days.
      const steps = columns ? groups.map(g => ({day: g.day, last: g.last, value: g.limits[k]})).filter(x => x.value !== null) : list.map(p => ({day: dayOf(p.date), last: dayOf(p.date), value: p.value}));
      const at = day => pad.l + (day - first) / days * inner;
      let d = '', before = null;
      for (const x of steps) {
        if (!inside(x.value)) { before = null; continue; }
        const y = Y(x.value).toFixed(1), end = `H${at(x.last + 1).toFixed(1)}`;
        d += before && before.last === x.day - 1 ? (before.value === x.value ? end : `V${y}${end}`) : `M${at(x.day).toFixed(1)} ${y}${end}`;
        before = x;
      }
      if (!d) return;
      svg.append(s('path', {class: 'chart-limit', d}));
      const end = list[list.length - 1].value;
      if (inside(end)) labels.push({y: Math.min(height - pad.b - 12, Math.max(pad.t + 8, Y(end))), name: l.name, value: amount(end)});
    });
    labels.sort((a, b) => a.y - b.y).forEach((l, i) => {
      const y = l.y = i ? Math.max(l.y, labels[i - 1].y + 28) : l.y, x = W - pad.r + 6;   // two lines each, never on top of another
      svg.append(s('text', {class: 'chart-limit-text'}, s('tspan', {x, y: y - 2}, l.name), s('tspan', {class: 'limit-value', x, y: y + 11}, l.value)));
    });
  }

  const note = h('p', {class: 'chart-note', hidden: true});
  const legend = series.length > 1 ? h('p', {class: 'chart-keys'}, series.map(x => h('span', {class: 'chart-key'}, h('span', {class: 'key-mark ' + (columns ? 'key-box' : 'key-line') + ' ser-' + x.color}), x.name))) : null;
  const table = h('details', {class: 'chart-table', hidden: !has}, h('summary', {}, 'Show as table'));
  table.addEventListener('toggle', () => {
    if (!table.open || table.children.length > 1) return;
    const cols = [...series, ...limits], maps = cols.map(c => new Map(c.points.map(p => [p.date, p.value])));
    const dates = [...new Set(series.flatMap(x => x.points.filter(p => p.value !== null).map(p => p.date)))].sort().reverse();
    table.append(h('div', {class: 'table-scroll chart-table-box', tabindex: 0, role: 'region', 'aria-label': label + ', as a table'}, h('table', {class: 'data-table'},
      h('thead', {}, h('tr', {}, h('th', {}, 'Date'), cols.map(c => h('th', {class: 'num'}, c.name, unit ? h('span', {class: 'unit'}, ' (' + unit + ')') : null)))),
      h('tbody', {}, dates.map(d => h('tr', {}, h('td', {}, dateText(dayOf(d), {month: 'short', day: 'numeric', year: 'numeric'})), maps.map(m => h('td', {class: 'num'}, amount(m.get(d))))))))));
  });
  new ResizeObserver(([entry]) => { const w = Math.round(entry.contentRect.width); if (w && w !== W) draw(w); }).observe(plot);
  return h('figure', {class: 'time-figure'}, legend, plot, note, table);
}
