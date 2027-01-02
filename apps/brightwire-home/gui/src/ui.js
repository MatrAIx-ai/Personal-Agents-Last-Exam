import {el as base, download} from '/shared/client.js';

// Like the shared helper, but flattens nested children and drops empty ones.
export function el(tag, attrs = {}, ...children) {
  const {value, checked, ...rest} = attrs || {};
  const node = base(tag, rest, ...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false && c !== ''));
  if (value !== undefined && value !== null) node.value = value;
  if (checked !== undefined) node.checked = Boolean(checked);
  return node;
}
export const box = (cls, ...children) => el('div', {class: cls}, ...children);
export const span = (cls, ...children) => el('span', {class: cls}, ...children);
export const p = (cls, ...children) => el('p', {class: cls}, ...children);
export const fill = (node, ...children) => { node.replaceChildren(...children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false && c !== '')); return node; };

const paths = {
  home: 'M3 11 12 3l9 8 M5 9.5V21h14V9.5 M10 21v-6h4v6',
  plus: 'M12 4v16 M4 12h16',
  minus: 'M5 12h14',
  dots: 'M12 5h.01 M12 12h.01 M12 19h.01',
  close: 'm6 6 12 12 M18 6 6 18',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  chevron: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  down: 'm5 9 7 7 7-7',
  up: 'm5 15 7-7 7 7',
  sort: 'm8 9 4-4 4 4 M8 15l4 4 4-4',
  power: 'M12 3v9 M7 6.3a8 8 0 1 0 10 0',
  circle: 'M20 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0z',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
  refresh: 'M20 10a8 8 0 0 0-14-4L3 9 M3 4v5h5 M4 14a8 8 0 0 0 14 4l3-3 M21 20v-5h-5',
  nodes: 'M11 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M20 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z M10.5 10l6-3 M10.5 14l6 3',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z M15.5 15.5 20 20',
  download: 'M12 4v12 M7 11l5 5 5-5 M5 20h14',
  copy: 'M8 8h11v13H8z M5 16V3h11',
  edit: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4z M14.5 5.5l3 3',
  trash: 'M4 6h16 M9 6V3h6v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  info: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 11v6 M12 7.5h.01',
  pin: 'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0z M14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  hub: 'M5 14l7-3 7 3v5l-7 3-7-3z M5 14l7 3 7-3 M12 17v5 M9.5 8.5a4 4 0 0 1 5 0 M7 6a7.5 7.5 0 0 1 10 0 M4.5 3.7a11 11 0 0 1 15 0',
  light: 'M9 17c0-2.5-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5.5-4 8z M9.5 20h5 M11 22h2 M12 17v-6 M10 9.5l2 1.5 2-1.5',
  scenes: 'M4 15l8-6 8 6 M6.5 13.5V21h11v-7.5 M9.5 6.5a4 4 0 0 1 5 0 M7 4a7.5 7.5 0 0 1 10 0',
  rules: 'M12 2l3 3-3 3-3-3z M12 8v4 M6 15v-3h12v3 M3.5 15h5v5h-5z M20.5 17.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  layers: 'm3 8 9-5 9 5-9 5z M3 12l9 5 9-5 M3 16l9 5 9-5',
  grid: 'M3 3h7v4H3z M3 10h7v11H3z M14 3h7v8h-7z M14 14h7v7h-7z',
  signout: 'M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4',
  play: 'm8 5 11 7-11 7z',
  playc: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M10 8.5l5.5 3.5-5.5 3.5z',
  pause: 'M8 5v14 M16 5v14',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l3.5 2',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z M10 21h4',
  user: 'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M4 21a8 7 0 0 1 16 0',
  users: 'M13 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z M3 20a6.5 6 0 0 1 13 0 M16 4.8a3.5 3.5 0 0 1 0 6.4 M18 14.5a6 6 0 0 1 3 5.5',
  key: 'M14 9a4.5 4.5 0 1 1 3 4.2L10 20H5v-4z M17.5 8.5h.01',
  shield: 'M12 2.5 20 5.5V11c0 5.5-3.5 9-8 10.5C7.5 20 4 16.5 4 11V5.5z M8.5 12l2.5 2.5 4.5-5',
  moon: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0z M12 2v2.5 M12 19.5V22 M2 12h2.5 M19.5 12H22 M5 5l1.8 1.8 M17.2 17.2 19 19 M5 19l1.8-1.8 M17.2 6.8 19 5',
  away: 'M13 20H5V4h8v4 M10 12h11 M17.5 8.5 21 12l-3.5 3.5',
  lock: 'M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10 M5 10h14v11H5z M12 14.5v2.5',
  unlock: 'M7.5 10V7.5a4.5 4.5 0 0 1 8.7-1.6 M5 10h14v11H5z M12 14.5v2.5',
  blind: 'M3 4h18 M5 4v13h14V4 M5 8.5h14 M5 13h14 M12 17v4',
  thermo: 'M9.5 14V5a2.5 2.5 0 0 1 5 0v9a4.5 4.5 0 1 1-5 0z M12 9v8',
  garage: 'M2.5 10 12 3.5l9.5 6.5 M4.5 9v11h15V9 M8 20v-8h8v8 M8 16h8',
  camera: 'M3 7h12v10H3z M15 10.5 21 7v10l-6-3.5',
  speaker: 'M6 2.5h12v19H6z M15 14.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0z M12 7h.01',
  coffee: 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z M17 10h1.5a2.5 2.5 0 0 1 0 5H17 M8 3v3 M12 3v3',
  drop: 'M12 3s6.5 7 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 10 12 3 12 3z',
  leaf: 'M5 19C4 10 10 4 20 4c0 10-6 16-15 15z M5 19l9-9',
  movie: 'M3 5h18v14H3z M7 5v14 M17 5v14 M3 9.5h4 M3 14.5h4 M17 9.5h4 M17 14.5h4',
  star: 'm12 3 2.8 5.8 6.2.9-4.5 4.4 1.1 6.3L12 17.4l-5.6 3 1.1-6.3L3 9.7l6.2-.9z',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  eyeoff: 'M3 3l18 18 M10.5 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8 M6.5 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6 M9.9 9.9a3 3 0 0 0 4.2 4.2',
  qr: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h3v3h-3z M20 14v2 M14 20h3 M20 19v2h-1',
  mail: 'M3 5h18v14H3z M3 6l9 7 9-7',
  cloud: 'M7 18a4.5 4.5 0 0 1-.5-9A6 6 0 0 1 18 10a4 4 0 0 1 0 8z',
  hourglass: 'M6 3h12 M6 21h12 M7 3c0 5 5 6 5 9s-5 4-5 9 M17 3c0 5-5 6-5 9s5 4 5 9',
  sliders: 'M4 6h9 M17 6h3 M4 12h3 M11 12h9 M4 18h11 M19 18h1 M15 4v4 M9 10v4 M17 16v4',
  list: 'M8 6h13 M8 12h13 M8 18h13 M3.5 6h.01 M3.5 12h.01 M3.5 18h.01',
  bolt: 'M13 2 5 13h6l-1 9 8-11h-6z',
  alert: 'M12 3 2 20h20z M12 10v4.5 M12 17.5h.01',
  history: 'M3.5 12a8.5 8.5 0 1 0 2.5-6L3 9 M3 4v5h5 M12 8v4.5l3 1.5',
  rooms: 'M3 3h18v18H3z M3 12h9v9 M12 3v5 M16 12h5',
  group: 'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  megaphone: 'M3 10v4h4l8 5V5L7 10z M18 9a4 4 0 0 1 0 6',
  device: 'M6 3h12v18H6z M12 7v5',
  calendar: 'M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4',
  share: 'M8 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M21 5.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M21 18.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M7.8 10.8l8.4-4.2 M7.8 13.2l8.4 4.2',
  sunrise: 'M3 18h18 M7 18a5 5 0 0 1 10 0 M12 3v7 M9 6l3-3 3 3 M4.5 11.5 6 13 M19.5 11.5 18 13',
  sunset: 'M3 18h18 M7 18a5 5 0 0 1 10 0 M12 3v7 M9 7l3 3 3-3 M4.5 11.5 6 13 M19.5 11.5 18 13',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z M9 3v15 M15 6v15',
  link: 'M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1 M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1'
};
const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== null && v !== undefined) node.setAttribute(k, v);
  node.append(...children.flat().filter(Boolean));
  return node;
}
export function icon(name, cls = '') {
  return svg('svg', {viewBox: '0 0 24 24', class: 'icon' + (cls ? ' ' + cls : '') + (name === 'dots' ? ' heavy' : ''), fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true'},
    svg('path', {d: paths[name] || paths.device}));
}
export const hasIcon = name => Boolean(paths[name]);

export const btn = (label, fn, attrs = {}) => el('button', {type: 'button', onclick: fn, ...attrs}, label);
export const primary = (label, fn, attrs = {}) => btn(label, fn, {class: 'btn primary', ...attrs});
export const secondary = (label, fn, attrs = {}) => btn(label, fn, {class: 'btn', ...attrs});
export const iconBtn = (name, label, fn, attrs = {}) => btn(icon(name), fn, {class: 'icon-btn', 'aria-label': label, title: label, ...attrs});
export const link = (href, label, attrs = {}) => el('a', {href, ...attrs}, label);
export const count = (n, noun, many) => n + ' ' + (n === 1 ? noun : many || noun + 's');
export const toggle = (label, on, fn, attrs = {}) => btn(span('knob'), fn, {class: 'switch', role: 'switch', 'aria-label': label, 'aria-checked': String(Boolean(on)), ...attrs});

let serial = 0;
export const uid = (prefix = 'f') => prefix + '-' + (++serial);
export function field(label, input, hint) {
  if (!input.id) input.id = uid();
  return box('field', el('label', {for: input.id}, label), input, hint ? el('small', {}, hint) : null);
}
export const input = (attrs = {}) => el('input', {type: 'text', autocomplete: 'off', ...attrs});
export function select(options, value, attrs = {}) {
  return el('select', {...attrs, value: value ?? ''}, options.map(o => {
    const [v, l] = Array.isArray(o) ? o : [o, o];
    return el('option', {value: v}, l);
  }));
}
export function check(label, checked, attrs = {}, sub) {
  const box_ = el('input', {type: 'checkbox', checked, ...attrs});
  const row = el('label', {class: 'check'}, box_, span('check-text', span('', label), sub ? el('small', {}, sub) : null));
  row.input = box_;
  return row;
}
export function radios(name, options, value, onchange) {
  const group = uid(name);
  const node = el('div', {class: 'radios', role: 'radiogroup', 'aria-label': name}, options.map(([v, l, sub]) =>
    el('label', {class: 'check'}, el('input', {type: 'radio', name: group, value: v, checked: v === value, onchange: () => onchange && onchange(v)}), span('check-text', span('', l), sub ? el('small', {}, sub) : null))));
  Object.defineProperty(node, 'value', {get: () => node.querySelector('input:checked')?.value ?? null});
  return node;
}
export function segmented(label, options, value, onchange) {
  let current = value;
  const node = el('div', {class: 'segmented', role: 'radiogroup', 'aria-label': label});
  const draw = () => fill(node, options.map(([v, l]) => btn(l, () => { current = v; draw(); onchange && onchange(v); }, {role: 'radio', 'aria-checked': String(v === current), class: v === current ? 'on' : ''})));
  draw();
  Object.defineProperty(node, 'value', {get: () => current});
  return node;
}
export const DAYS = [['SU', 'S', 'Sunday'], ['MO', 'M', 'Monday'], ['TU', 'T', 'Tuesday'], ['WE', 'W', 'Wednesday'], ['TH', 'T', 'Thursday'], ['FR', 'F', 'Friday'], ['SA', 'S', 'Saturday']];
export function dayPicker(days = [], onchange) {
  const chosen = new Set(days);
  const node = el('div', {class: 'days', role: 'group', 'aria-label': 'Days of the week'});
  const draw = () => fill(node, DAYS.map(([d, l, full]) => btn(l, () => { chosen.has(d) ? chosen.delete(d) : chosen.add(d); draw(); onchange && onchange(node.value); }, {'aria-label': full, 'aria-pressed': String(chosen.has(d)), class: chosen.has(d) ? 'on' : ''})));
  Object.defineProperty(node, 'value', {get: () => DAYS.map(d => d[0]).filter(d => chosen.has(d))});
  draw();
  return node;
}
export function slider({label, min, max, step = 1, value, format = v => v, onchange, oninput, ends = true}) {
  const out = el('output', {}, format(value));
  const range = el('input', {type: 'range', min, max, step, value, 'aria-label': label,
    oninput: () => { out.textContent = format(Number(range.value)); paint(); oninput && oninput(Number(range.value)); },
    onchange: () => onchange && onchange(Number(range.value))});
  const paint = () => range.style.setProperty('--fill', ((range.value - min) / (max - min || 1)) * 100 + '%');
  paint();
  const node = box('slider', out, range, ends ? box('slider-ends', span('', format(min)), span('', format(max))) : null);
  node.input = range;
  return node;
}

// ---------- dialogs
export function dialog(title, content, {cls = '', onclose, subtitle, head} = {}) {
  const dlg = el('dialog', {class: 'modal ' + cls, 'aria-label': title});
  if (head !== false) dlg.append(box('modal-head', box('', el('h2', {}, title), subtitle ? p('sub', subtitle) : null), head || null));
  dlg.append(...[content].flat(Infinity).filter(Boolean));
  dlg.addEventListener('close', () => { dlg.remove(); onclose && onclose(); });
  dlg.addEventListener('mousedown', e => { if (e.target === dlg) { const r = dlg.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close(); } });
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}
export const actions = (...children) => box('modal-actions', ...children);

// A form in a dialog. submit returns a result, or throws an Error whose message is shown in place.
export function formDialog(title, fields, submit, {ok = 'Save', cancel = 'Cancel', danger = false, cls = '', subtitle, extra} = {}) {
  const error = el('p', {class: 'form-error', role: 'alert'});
  const go = el('button', {type: 'submit', class: 'btn ' + (danger ? 'danger' : 'primary')}, ok);
  const form = el('form', {class: 'form', novalidate: true, onsubmit: async e => {
    e.preventDefault();
    error.textContent = '';
    go.disabled = true;
    try {
      const result = await submit();
      if (result !== false) dlg.close();
    } catch (err) {
      error.textContent = err.message;
    } finally { go.disabled = false; }
  }}, fields, error, actions(extra || null, secondary(cancel, () => dlg.close()), go));
  const dlg = dialog(title, form, {cls, subtitle});
  form.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=range]), select, textarea')?.focus();
  return dlg;
}
export const confirmDialog = (title, message, ok, fn, danger = true) => formDialog(title, typeof message === 'string' ? p('', message) : message, fn, {ok, danger, cls: 'narrow'});
export function notice(title, ...content) {
  const dlg = dialog(title, [box('modal-body', content.map(c => typeof c === 'string' ? p('', c) : c)), actions(primary('OK', () => dlg.close()))], {cls: 'narrow'});
  return dlg;
}
export const unavailable = what => notice(what, what + ' is not available here.');

// ---------- menus
let openMenu = null;
export function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }
export function menu(anchor, items, label = 'Menu') {
  const again = openMenu && openMenu.anchor === anchor;
  closeMenu();
  if (again) return;
  const node = el('div', {class: 'menu', role: 'menu', 'aria-label': label}, items.filter(Boolean).map(item => {
    if (item === '-') return el('hr');
    if (item.heading) return el('div', {class: 'menu-heading'}, item.heading);
    const inner = [item.icon ? icon(item.icon) : null, span('menu-label', item.label), item.badge ? span('badge', item.badge) : null, item.checked ? icon('check') : null];
    const attrs = {role: 'menuitem', class: 'menu-item' + (item.danger ? ' danger' : '')};
    return item.href ? el('a', {...attrs, href: item.href, onclick: () => setTimeout(closeMenu)}, inner) : el('button', {...attrs, type: 'button', onclick: () => { closeMenu(); item.run(); }}, inner);
  }));
  node.anchor = anchor;
  (anchor.closest('dialog') || document.body).append(node);
  const r = anchor.getBoundingClientRect();
  const w = node.offsetWidth, h = node.offsetHeight;
  node.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
  node.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4) + 'px';
  openMenu = node;
  node.querySelector('.menu-item')?.focus({preventScroll: true});
}
export const menuBtn = (name, label, items, attrs = {}) => {
  const b = iconBtn(name, label, () => menu(b, items(), label), {'aria-haspopup': 'menu', ...attrs});
  return b;
};
document.addEventListener('mousedown', e => { if (openMenu && !openMenu.contains(e.target) && !openMenu.anchor.contains(e.target)) closeMenu(); });
document.addEventListener('keydown', e => {
  if (!openMenu) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); const a = openMenu.anchor; closeMenu(); a.focus(); }
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    const all = [...openMenu.querySelectorAll('.menu-item')];
    const i = all.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1);
    all[(i + all.length) % all.length]?.focus();
  }
}, true);
window.addEventListener('resize', closeMenu);
export const menuOpen = () => Boolean(openMenu);

// ---------- status messages
let toastTimer;
export function toast(message, {kind = 'ok', code, action, hold} = {}) {
  document.getElementById('status')?.remove();
  clearTimeout(toastTimer);
  const node = el('div', {id: 'status', class: 'toast ' + kind, role: kind === 'error' ? 'alert' : 'status', 'data-code': code || null}, span('', message),
    action ? (action.href ? el('a', {href: action.href, onclick: () => node.remove()}, action.label) : btn(action.label, () => { node.remove(); action.run(); })) : null,
    kind === 'error' || hold ? iconBtn('close', 'Dismiss', () => node.remove()) : null);
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  host.append(node);
  if (host !== document.body) host.addEventListener('close', () => { if (node.parentNode === host) document.body.append(node); }, {once: true});
  if (!hold) toastTimer = setTimeout(() => node.remove(), kind === 'error' || action ? 7000 : 3200);
}
export async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('Copied to clipboard'); }
  catch { notice('Copy', el('input', {value: text, readonly: true, class: 'wide', onfocus: e => e.target.select()})); }
}
export function csv(name, headers, rows) {
  const esc = v => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  download(name, 'text/csv', [headers, ...rows].map(r => r.map(esc).join(',')).join('\n'));
}
export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
export const empty = (title, note, ...extra) => box('empty', el('h2', {}, title), note ? p('', note) : null, ...extra);
