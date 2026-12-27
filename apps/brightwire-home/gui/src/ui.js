import {el} from '/shared/client.js';
export {el};
const paths = {
  home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
  living: 'M5 11V7a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4 M3 10h3v5h12v-5h3v9H3z M5 19v2 M19 19v2',
  hallway: 'M4 21h16 M7 20V4l10-1v17 M13 12h1',
  nursery: 'M3 7v13 M21 7v13 M3 10h18 M3 17h18 M7 10v7 M12 10v7 M17 10v7',
  kitchen: 'M4 4h16v17H4z M4 9h16 M8 6h1 M15 6h1 M7 12h10v6H7z',
  bedroom: 'M2 19v-9h20v9 M2 16h20 M4 10V5h16v5 M6 8h4 M14 8h4',
  bath: 'M2 12h20 M4 12V6a3 3 0 0 1 6 0 M3 12l2 6h14l2-6 M6 19v2 M18 19v2',
  office: 'M3 11h18 M5 11v10 M19 11v10 M7 3h10v6H7z M12 9v2',
  rooms: 'M3 3h18v18H3z M3 12h9v9 M12 3v4 M16 12h5',
  devices: 'M4 3h6v7H4z M14 3h6v7h-6z M4 14h6v7H4z M14 14h6v7h-6z',
  scenes: 'm13 2-9 12h7l-1 8 10-13h-8z',
  activity: 'M2 13h5l3-8 4 15 3-9 2 2h3',
  confirmations: 'm12 2 8 3v6c0 6-5 9-8 11-3-2-8-5-8-11V5z M8.5 12l2.5 2.5 4.5-5',
  bell: 'M5 16c2-2 1-4 2-8a5 5 0 0 1 10 0c1 4 0 6 2 8l1 2H4z M10 21h4',
  light: 'M9 16c0-3-4-3.5-4-8a7 7 0 0 1 14 0c0 4.5-4 5-4 8z M9 19h6 M10 22h4',
  switch: 'M5 3h14v18H5z M10 8v4 M14 8v4',
  lock: 'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 14v3',
  blind: 'M3 4h18v3H3z M4 10h14 M4 13h14 M4 16h14 M21 7v13',
  thermostat: 'M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0z M12 8v9 M18 5h2 M18 9h2',
  garage: 'M2 10l10-7 10 7 M4 10v11h16V10 M7 21V11h10v10 M8 15h8 M8 18h8',
  camera: 'M3 6h13v12H3z M16 10l5-3v10l-5-3',
  speaker: 'M6 2h12v20H6z M10 7h4 M15 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0z',
  sensor: 'M10 9a4 4 0 0 0 0 6 M7 6a8 8 0 0 0 0 12 M14 9a4 4 0 0 1 0 6 M17 6a8 8 0 0 1 0 12 M12 12h.01',
  moon: 'M20 15a8 8 0 0 1-11-11 9 9 0 1 0 11 11z',
  away: 'M3 20h11 M5 20V4h10v5 M10 13h12 M18 9l4 4-4 4',
  arrow: 'M4 12h15 M14 6l6 6-6 6',
  chevron: 'm9 5 7 7-7 7',
  refresh: 'M20 10a8 8 0 0 0-14-4L3 9 M3 4v5h5 M4 14a8 8 0 0 0 14 4l3-3 M21 20v-5h-5',
  calendar: 'M3 5h18v16H3z M7 2v6 M17 2v6 M3 11h18',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0z M12 6v6l4 2',
  pin: 'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z M14 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
  signal: 'M2 8a16 16 0 0 1 20 0 M5 12a11 11 0 0 1 14 0 M9 16a5 5 0 0 1 6 0 M12 20h.01',
  play: 'm7 4 13 8-13 8z',
  plus: 'M12 4v16 M4 12h16',
  minus: 'M4 12h16',
  trash: 'M3 6h18 M8 6V3h8v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
  layers: 'm2 8 10-5 10 5-10 5z M2 12l10 5 10-5 M2 16l10 5 10-5',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 1 1 12 0z M15 15l6 6',
  check: 'm4 12 5 5L20 6',
  user: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M4 21v-2a8 6 0 0 1 16 0v2',
  key: 'M14 8a5 5 0 1 1 4 5l-8 8H5v-5z M18 8h.01',
  close: 'm5 5 14 14 M19 5 5 19',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  dots: 'M12 5h.01 M12 12h.01 M12 19h.01',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 19h16',
  copy: 'M9 9h10v11H9z M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1',
  edit: 'M12 20h9 M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z',
  shield: 'm12 2 8 3v6c0 5.5-3.8 9.7-8 11-4.2-1.3-8-5.5-8-11V5z M9 12l2 2 4-4',
  hub: 'M5 12h14 M5 16h14 M4 8h16v11H4z M8 8V5h8v3',
  groups: 'M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',
  rules: 'M6 4v10 M18 10v10 M6 14c0 3 12-3 12 0 M4 4h4v4H4z M16 16h4v4h-4z',
  power: 'M12 2v10 M18.4 6.6a9 9 0 1 1-12.8 0',
  star: 'm12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21 7 14.2 2 9.3l6.9-1z',
  sort: 'm7 15 5 5 5-5 M7 9l5-5 5 5',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'
};
export function icon(name) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  for (const [key, value] of Object.entries({
    viewBox: '0 0 24 24',
    class: 'icon',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.65,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': 'true'
  }))
    svg.setAttribute(key, value);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', paths[name] || paths.sensor);
  svg.append(path);
  return svg;
}
export const box = (cls, ...children) => el('div', {class: cls}, ...children);
export const badge = (name, tone = '') => box('symbol ' + tone, icon(name));
export const btn = (label, fn, attrs = {}) => el('button', {type: 'button', onclick: fn, ...attrs}, label);
export const action = (label, symbol, fn, attrs = {}) => btn([icon(symbol), label], fn, attrs);
export const link = (href, ...children) => el('a', {href}, ...children);
export const field = (label, input) => el('label', {class: 'field'}, el('span', {}, label), input);
export const option = (value, label, current) => el('option', {value, selected: value === current}, label);
export const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's');
export const switcher = (label, on, fn, attrs = {}) =>
  btn('', fn, {class: 'switch', role: 'switch', 'aria-label': label, 'aria-checked': String(on), ...attrs});
export const section = (title, content, extra) =>
  el('section', {class: 'section'}, box('section-head', el('h2', {}, title), extra), content);
export const empty = (symbol, title, note) =>
  box('empty', badge(symbol, 'mint'), el('h3', {}, title), el('p', {}, note));
export function modal(title, content) {
  const dlg = el(
    'dialog',
    {'aria-label': title},
    box(
      'section-head',
      el('h2', {}, title),
      btn(icon('close'), () => dlg.close(), {'aria-label': 'Close dialog'})
    ),
    content
  );
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

export function dataTable(label, headings, rows) {
  return box('table-scroll', el('table', {class: 'data-table', 'aria-label': label},
    el('thead', {}, el('tr', {}, headings.map(title => el('th', {scope: 'col'}, title)))),
    el('tbody', {}, rows)
  ));
}
