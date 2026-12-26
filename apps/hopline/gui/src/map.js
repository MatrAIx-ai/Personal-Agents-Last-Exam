// A drawn map of Ashford: land, the harbour, parks and streets, with the network's lines and stops on top.
// The positions are the GUI's own layout of the synthetic network (the dataset has no coordinates); a stop the
// layout does not know is placed on a ring so it still shows.
import {s, routeTone} from '/src/ui.js';

export const POS = {
  'st-northfield': [352, 52], 'st-lakeside': [396, 118], 'st-westgate': [438, 196], 'st-central': [470, 318], 'st-union-park': [400, 436], 'st-quarry': [318, 548],
  'st-harbor-sq': [604, 314], 'st-mill': [716, 244], 'st-airport': [868, 150],
  'st-elm-3rd': [112, 424], 'st-elm-4th': [96, 470], 'st-ash': [186, 404], 'st-market-5th': [262, 384], 'st-oak-9th': [334, 364], 'st-library': [404, 344],
  'st-pine-2nd': [146, 494], 'st-birch': [210, 452], 'st-river': [338, 290], 'st-canal': [424, 266], 'st-dock': [506, 246], 'st-harbor-blvd': [566, 252],
  'st-harbor-sq-bus': [622, 286], 'st-bayview': [706, 346], 'st-seaport': [790, 392], 'st-lighthouse': [898, 438]
};
const TONES = {blue: '#1f4fb5', red: '#d1382c', green: '#1f8a4c', orange: '#e07b1a', purple: '#7c3f98', silver: '#7b8691', rail: '#5b6570', bus: '#e0a500'};
export const toneColor = r => TONES[routeTone(r)] || TONES.rail;
export function where(id) {
  if (POS[id]) return POS[id];
  let n = 0; for (const c of id) n = (n * 31 + c.charCodeAt(0)) % 3600;
  const a = n / 10 * Math.PI / 180; return [500 + 380 * Math.cos(a), 320 + 240 * Math.sin(a)];
}

function base() {
  const g = s('g', {class: 'map-base'});
  g.append(
    s('rect', {x: 0, y: 0, width: 1000, height: 640, fill: '#f2efe6'}),
    // the harbour and the river
    s('path', {d: 'M560 640 C600 520 640 470 700 430 C760 392 840 300 1000 260 L1000 640 Z', fill: '#b9d3ea'}),
    s('path', {d: 'M1000 120 C930 150 900 200 860 214 C800 236 760 300 742 330 C700 380 660 400 640 360 C620 330 660 300 700 290 C760 270 820 190 1000 80 Z', fill: '#c6dcef'}),
    s('path', {d: 'M0 250 C90 238 170 262 250 236 C320 214 360 232 380 250 L372 262 C344 246 318 232 254 252 C170 278 90 256 0 266 Z', fill: '#b9d3ea'}),
    // parks
    s('path', {d: 'M360 410 l70 -16 l22 52 l-74 22 Z', fill: '#cfe5c3'}),
    s('path', {d: 'M340 92 l62 -10 l18 44 l-66 14 Z', fill: '#cfe5c3'}),
    s('path', {d: 'M140 300 l70 -8 l6 46 l-72 10 Z', fill: '#cfe5c3'}),
    s('path', {d: 'M780 470 l90 -20 l40 70 l-100 34 Z', fill: '#cfe5c3'})
  );
  // streets
  const streets = ['M0 420 L1000 300', 'M0 360 L560 330', 'M60 600 L520 40', 'M240 640 L420 0', 'M120 640 L300 0', 'M420 640 L520 0', 'M0 500 L460 520',
    'M560 0 L640 330', 'M640 0 L760 260', 'M0 180 L520 150', 'M0 120 L380 60', 'M220 640 L760 360', 'M0 560 L360 600'];
  for (const d of streets) g.append(s('path', {d, stroke: '#ffffff', 'stroke-width': 7, fill: 'none'}));
  for (const d of streets.slice(0, 4)) g.append(s('path', {d, stroke: '#f6dfa8', 'stroke-width': 3, fill: 'none'}));
  const labels = [['Harbor', 840, 560], ['Old Town', 210, 210], ['Westgate', 470, 160], ['Seaport', 790, 430], ['Quarry', 280, 600], ['Lakeside', 420, 80], ['Mill Ward', 700, 200]];
  for (const [t, x, y] of labels) g.append(s('text', {x, y, class: 'map-label', 'text-anchor': 'middle'}, t));
  return g;
}

// routes: [{route, patterns}] as read from hopline.routes.get; highlight: stop IDs in order to draw as a trip.
export function networkMap({routes = [], focus = null, markers = [], highlight = null, label = 'Map of the Ashford network', height = 360}) {
  const svg = s('svg', {viewBox: '0 0 1000 640', class: 'map', role: 'img', 'aria-label': label, preserveAspectRatio: 'xMidYMid meet'});
  svg.style.setProperty('height', height + 'px');
  svg.append(s('title', {}, label), base());
  const lines = s('g', {class: 'map-lines'}), dots = s('g', {}), seen = new Set();
  for (const r of routes) {
    const color = toneColor(r), dim = highlight ? 0.35 : 1;
    for (const p of r.patterns || []) {
      const pts = p.stops.map(x => where(x.stop_id));
      lines.append(s('polyline', {points: pts.map(q => q.join(',')).join(' '), fill: 'none', stroke: color, 'stroke-width': r.mode === 'bus' ? 4 : 8,
        'stroke-linejoin': 'round', 'stroke-linecap': 'round', opacity: dim, 'stroke-dasharray': r.mode === 'bus' ? '10 6' : null}));
      for (const x of p.stops) {
        if (seen.has(x.stop_id)) continue; seen.add(x.stop_id);
        const [cx, cy] = where(x.stop_id);
        dots.append(s('circle', {cx, cy, r: r.mode === 'bus' ? 5 : 7, fill: '#fff', stroke: '#1c1e23', 'stroke-width': 2}, s('title', {}, x.name)));
      }
    }
  }
  svg.append(lines);
  if (highlight && highlight.length > 1) {
    svg.append(s('polyline', {points: highlight.map(id => where(id).join(',')).join(' '), fill: 'none', stroke: '#0b3d91', 'stroke-width': 10, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'}));
  }
  svg.append(dots);
  if (focus) {
    const [x, y] = where(focus);
    svg.append(s('circle', {cx: x, cy: y, r: 22, fill: 'none', stroke: '#0b3d91', 'stroke-width': 4}), s('circle', {cx: x, cy: y, r: 10, fill: '#0b3d91'}));
  }
  for (const m of markers) {
    const [x, y] = where(m.stop_id);
    svg.append(s('g', {transform: `translate(${x} ${y - 34})`, class: 'map-marker'},
      s('path', {d: 'M0 34 C-6 22 -16 16 -16 4 a16 16 0 0 1 32 0 c0 12 -10 18 -16 30z', fill: '#0b3d91', stroke: '#fff', 'stroke-width': 2}),
      s('text', {x: 0, y: 10, 'text-anchor': 'middle', class: 'map-marker-text'}, m.label)));
  }
  return svg;
}
