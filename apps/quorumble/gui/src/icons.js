// Quorumble's line icons, drawn for this App on a 24-unit grid, and the quorum-ring mark. Inline SVG built with
// createElementNS: presentation attributes only, so the Host's style-src 'self' never blocks them.
import {svg} from '/src/kit.js';

// A gear outline: eight teeth around a hub, computed rather than copied from an icon set.
function gear() {
  const pts = [], teeth = 8, step = Math.PI * 2 / teeth, at = (r, a) => (12 + r * Math.cos(a)).toFixed(2) + ' ' + (12 + r * Math.sin(a)).toFixed(2);
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    pts.push(at(6.9, a - step * 0.34), at(9.2, a - step * 0.17), at(9.2, a + step * 0.17), at(6.9, a + step * 0.34));
  }
  return 'M' + pts.join('L') + 'Z';
}
const SHAPES = {
  meetings:[['rect', {x:3.5, y:5, width:17, height:15.5, rx:2.5}], ['path', {d:'M3.5 9.5h17M8 3v4M16 3v4M7.5 13.5h2.5M12 13.5h2.5M7.5 16.8h2.5'}]],
  recordings:[['rect', {x:2.8, y:5.5, width:13, height:13, rx:2.5}], ['path', {d:'M15.8 10.2l5.2-3v9.6l-5.2-3z'}], ['circle', {cx:7, cy:10, r:1.3}]],
  summaries:[['path', {d:'M6 3.5h8.5l4 4v13H6z'}], ['path', {d:'M14.5 3.5v4h4M9 12h6.5M9 15h6.5M9 18h4'}]],
  settings:[['path', {d:gear()}], ['circle', {cx:12, cy:12, r:2.8}]],
  search:[['circle', {cx:10.5, cy:10.5, r:6.2}], ['path', {d:'M15.2 15.2l5 5'}]],
  plus:[['path', {d:'M12 5v14M5 12h14'}]],
  copy:[['rect', {x:8.5, y:8.5, width:11.5, height:12, rx:2}], ['path', {d:'M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2.5'}]],
  edit:[['path', {d:'M4.5 19.5l1.1-4.3L15.9 4.9a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.8 18.4z'}], ['path', {d:'M14 6.8l3.2 3.2'}]],
  trash:[['path', {d:'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10.5 11v5.5M13.5 11v5.5'}]],
  repeat:[['path', {d:'M4.5 11V9.8A3.3 3.3 0 0 1 7.8 6.5H19M16 3.5l3 3-3 3M19.5 13v1.2a3.3 3.3 0 0 1-3.3 3.3H5M8 20.5l-3-3 3-3'}]],
  play:[['circle', {cx:12, cy:12, r:8.5}], ['path', {d:'M10.2 8.6v6.8l5.4-3.4z'}]],
  chevronRight:[['path', {d:'M9.5 6l6 6-6 6'}]],
  chevronDown:[['path', {d:'M6.5 9.5l5.5 5.5 5.5-5.5'}]],
  close:[['path', {d:'M6.5 6.5l11 11M17.5 6.5l-11 11'}]],
  check:[['path', {d:'M5 12.5l4.5 4.5L19 7.5'}]],
  alert:[['path', {d:'M12 4.2l8.8 15.3H3.2z'}], ['path', {d:'M12 10v4.2M12 17v.2'}]],
  clock:[['circle', {cx:12, cy:12, r:8.5}], ['path', {d:'M12 7.5V12l3 2'}]],
  users:[['circle', {cx:9, cy:9, r:3.2}], ['path', {d:'M3.5 19.5a5.5 5.5 0 0 1 11 0M15.5 6.2a3 3 0 0 1 0 5.6M17.6 14.3a5.3 5.3 0 0 1 3 5'}]],
  lock:[['rect', {x:5, y:10.5, width:14, height:10, rx:2}], ['path', {d:'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'}]],
  download:[['path', {d:'M12 4v11M7.5 10.8L12 15.3l4.5-4.5M5 19.5h14'}]],
  dash:[['path', {d:'M7.5 12h9'}]],
  share:[['circle', {cx:6.5, cy:12, r:2.5}], ['circle', {cx:17.5, cy:6, r:2.5}], ['circle', {cx:17.5, cy:18, r:2.5}], ['path', {d:'M8.7 10.8l6.6-3.6M8.7 13.2l6.6 3.6'}]],
  link:[['path', {d:'M10.2 13.8a3.8 3.8 0 0 0 5.4 0l3-3a3.8 3.8 0 0 0-5.4-5.4l-1.1 1.1M13.8 10.2a3.8 3.8 0 0 0-5.4 0l-3 3a3.8 3.8 0 0 0 5.4 5.4l1.1-1.1'}]],
  audio:[['path', {d:'M4.5 10.5v3M8.2 7.5v9M12 4.5v15M15.8 8v8M19.5 10.5v3'}]],
  text:[['path', {d:'M6 3.5h8.5l4 4v13H6z'}], ['path', {d:'M14.5 3.5v4h4M9 11.5h6.5M9 14.5h6.5M9 17.5h3.5'}]],
  chat:[['path', {d:'M4.5 5.5h15v10.5H10l-4.2 3.5V16H4.5z'}], ['path', {d:'M8.5 9.5h7M8.5 12.5h4.5'}]],
  storage:[['ellipse', {cx:12, cy:6.5, rx:7, ry:2.8}], ['path', {d:'M5 6.5v11c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8v-11M5 12c0 1.5 3.1 2.8 7 2.8s7-1.3 7-2.8'}]],
  empty:[['rect', {x:3.5, y:5, width:17, height:15.5, rx:2.5}], ['path', {d:'M3.5 9.5h17M8 3v4M16 3v4M9.5 13.5l5 5M14.5 13.5l-5 5'}]]
};
export function icon(name, {size = 20, label = null, cls = ''} = {}) {
  const n = svg('svg', {viewBox:'0 0 24 24', width:size, height:size, class:'qb-icon' + (cls ? ' ' + cls : ''), fill:'none', stroke:'currentColor', 'stroke-width':1.7,
    'stroke-linecap':'round', 'stroke-linejoin':'round', focusable:'false', 'aria-hidden':label ? null : 'true', role:label ? 'img' : null, 'aria-label':label});
  for (const [tag, attrs] of SHAPES[name]) n.append(svg(tag, attrs));
  return n;
}
// The quorum ring: six seats around a table, one of them the ember seat.
export function mark(size = 32) {
  const n = svg('svg', {viewBox:'0 0 32 32', width:size, height:size, class:'qb-mark', 'aria-hidden':'true', focusable:'false'},
    svg('rect', {width:32, height:32, rx:8, fill:'#1d2433'}),
    svg('circle', {cx:16, cy:16, r:9.5, fill:'none', stroke:'#faf7f2', 'stroke-opacity':0.35, 'stroke-width':1.2}));
  const seats = svg('g', {fill:'#1d2433', stroke:'#faf7f2', 'stroke-width':1.7});
  for (const [x, y] of [[24.23, 11.25], [24.23, 20.75], [16, 25.5], [7.77, 20.75], [7.77, 11.25]]) seats.append(svg('circle', {cx:x, cy:y, r:2.8}));
  n.append(seats, svg('circle', {cx:16, cy:6.5, r:3.6, fill:'#d9622b'}));
  return n;
}
