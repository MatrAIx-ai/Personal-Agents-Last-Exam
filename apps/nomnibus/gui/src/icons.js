// Nomnibus line icons, drawn for this App on a 24-unit grid, and the lunch-bowl mark. Inline SVG built with createElementNS:
// presentation attributes only, so the Host's style-src 'self' never blocks them.
import {svg} from '/src/kit.js';

const SHAPES = {
  week:[['rect', {x:3.5, y:5, width:17, height:15.5, rx:2.5}], ['path', {d:'M3.5 9.5h17M8 3v4M16 3v4M7 13.5h2M11 13.5h2M15 13.5h2M7 16.8h2M11 16.8h2'}]],
  menu:[['path', {d:'M7 3.5v6.2a2 2 0 0 1-2 2M7 3.5v6.2a2 2 0 0 0 2 2M7 11.7v8.8M4.8 3.5v4.2M9.2 3.5v4.2'}], ['path', {d:'M17 20.5V3.5c-2.3 1.2-3.5 3.7-3.5 7.2V13H17'}]],
  orders:[['path', {d:'M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z'}], ['path', {d:'M9 8h6M9 11.5h6M9 15h3.5'}]],
  profile:[['circle', {cx:12, cy:8.5, r:3.8}], ['path', {d:'M4.5 20a7.5 7.5 0 0 1 15 0'}]],
  star:[['path', {d:'M12 3.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z'}]],
  clock:[['circle', {cx:12, cy:12, r:8.5}], ['path', {d:'M12 7.5V12l3 2'}]],
  lock:[['rect', {x:5, y:10.5, width:14, height:10, rx:2}], ['path', {d:'M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'}]],
  check:[['path', {d:'M5 12.5l4.5 4.5L19 7.5'}]],
  alert:[['path', {d:'M12 4.2l8.8 15.3H3.2z'}], ['path', {d:'M12 10v4.2M12 17v.2'}]],
  info:[['circle', {cx:12, cy:12, r:8.5}], ['path', {d:'M12 11v5.5M12 7.8v.2'}]],
  close:[['path', {d:'M6.5 6.5l11 11M17.5 6.5l-11 11'}]],
  chevronLeft:[['path', {d:'M14.5 6l-6 6 6 6'}]],
  chevronRight:[['path', {d:'M9.5 6l6 6-6 6'}]],
  chevronDown:[['path', {d:'M6.5 9.5l5.5 5.5 5.5-5.5'}]],
  pin:[['path', {d:'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z'}], ['circle', {cx:12, cy:10, r:2.4}]],
  auto:[['path', {d:'M12 3.5l1.9 4.6 4.6 1.9-4.6 1.9L12 16.5l-1.9-4.6L5.5 10l4.6-1.9z'}], ['path', {d:'M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z'}]],
  skip:[['circle', {cx:12, cy:12, r:8.5}], ['path', {d:'M6 18L18 6'}]],
  move:[['path', {d:'M4.5 8.5h13M14 5l3.5 3.5L14 12M19.5 15.5h-13M10 12l-3.5 3.5L10 19'}]],
  card:[['rect', {x:3, y:5.5, width:18, height:13, rx:2.2}], ['path', {d:'M3 9.8h18M6.5 14.8h4'}]],
  wallet:[['path', {d:'M4 7.5h14.5a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5.5A1.5 1.5 0 0 1 4 18z'}], ['path', {d:'M4 7.5l11-3v3M16 13.5h1.5'}]],
  truck:[['path', {d:'M3 6.5h10.5v9H3zM13.5 9.5h4l3 3v3h-7'}], ['circle', {cx:7, cy:17, r:1.8}], ['circle', {cx:17, cy:17, r:1.8}]],
  filter:[['path', {d:'M4 6h16M7 12h10M10 18h4'}]],
  plus:[['path', {d:'M12 5v14M5 12h14'}]],
  minus:[['path', {d:'M5 12h14'}]],
  flame:[['path', {d:'M12 20.5c-3.6 0-6-2.4-6-5.6 0-3.6 3.2-5.2 3.8-9.4 2.6 1.4 4 3.5 4.2 6 .9-.6 1.5-1.6 1.6-2.8 1.6 1.4 2.4 3.6 2.4 6.2 0 3.2-2.4 5.6-6 5.6z'}]],
  leaf:[['path', {d:'M5 19c0-8 5-13 14-13 0 9-5 13-11 13M5 19l7-7'}]],
  bowl:[['path', {d:'M3.5 11.5h17a8.5 8.5 0 0 1-17 0zM9 20h6'}], ['path', {d:'M9 4.5c-.8 1 .8 2 0 3.2M13 4.5c-.8 1 .8 2 0 3.2'}]],
  receipt:[['path', {d:'M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z'}], ['path', {d:'M9 8h6M9 11.5h6'}]],
  empty:[['circle', {cx:12, cy:12, r:8.5}], ['path', {d:'M8.5 12h7'}]]
};
export function icon(name, {size = 20, label = null, cls = ''} = {}) {
  const n = svg('svg', {viewBox:'0 0 24 24', width:size, height:size, class:'nb-icon' + (cls ? ' ' + cls : ''), fill:'none', stroke:'currentColor', 'stroke-width':1.7,
    'stroke-linecap':'round', 'stroke-linejoin':'round', focusable:'false', 'aria-hidden':label ? null : 'true', role:label ? 'img' : null, 'aria-label':label});
  for (const [tag, attrs] of SHAPES[name]) n.append(svg(tag, attrs));
  return n;
}
// The mark: a lunch bowl on a basil tile, a saffron sun rising out of it.
export function mark(size = 32) {
  return svg('svg', {viewBox:'0 0 32 32', width:size, height:size, class:'nb-mark', 'aria-hidden':'true', focusable:'false'},
    svg('rect', {width:32, height:32, rx:9, fill:'#1f5a43'}),
    svg('circle', {cx:16, cy:13.2, r:4.6, fill:'#f2b33d'}),
    svg('path', {d:'M6 15.5h20a10 10 0 0 1-20 0z', fill:'#fbf8f1'}),
    svg('path', {d:'M11.5 25.5h9', stroke:'#fbf8f1', 'stroke-width':2, 'stroke-linecap':'round'}));
}
