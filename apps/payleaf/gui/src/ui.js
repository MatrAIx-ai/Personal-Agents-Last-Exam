export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') { if (v) node.className = v; }
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

export function fill(node, ...children) {
  node.replaceChildren(...el('div', {}, ...children).childNodes);
  return node;
}

export function fieldError(input, text) {
  const field = input.closest('.field');
  field.querySelector('.field-error')?.remove();
  input.toggleAttribute('aria-invalid', !!text);
  if (text) field.append(el('span', {class: 'field-error', role: 'alert'}, text));
  return !text;
}

export function recheckOnInput(container, check) {
  const again = () => { if (container.querySelector('[aria-invalid]')) check(); };
  container.addEventListener('input', again); container.addEventListener('change', again);
  return again;
}

export function numberProblem(raw, {min, max, decimals, name}) {
  const text = String(raw).trim(), n = Number(text);
  const limits = name + ' must be a number from ' + min + ' to ' + max.toLocaleString('en-US') + ', with at most ' + (decimals === 1 ? 'one decimal' : decimals + ' decimals') + '.';
  if (!text || !/^\d+(\.\d+)?$/.test(text) || !Number.isFinite(n) || n < min || n > max) return limits;
  if (Math.round(n * 10 ** decimals) / 10 ** decimals !== n) return limits;
  return null;
}

export function labelTables(root) {
  for (const table of root.querySelectorAll('table')) {
    const heads = [...table.querySelectorAll('thead th')].map(th => th.textContent.trim());
    for (const tr of table.querySelectorAll('tbody tr')) [...tr.children].forEach((td, i) => { if (heads[i]) { td.dataset.label = heads[i]; td.replaceChildren(el('span', {class: 'cell-value'}, ...td.childNodes)); } });
  }
}

const dayText = new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric'});
export const readableDates = text => String(text).replace(/\b\d{4}-\d{2}-\d{2}\b/g, d => dayText.format(new Date(d + 'T12:00:00Z')));

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  for (const c of children.flat(Infinity)) if (c != null) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

const PATHS = {
  home: 'M4 11l8-7 8 7M6 9.5V20h4.5v-5h3v5H18V9.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  plane: 'M3 13.5l7-1.5 5-7.5h2.5L15 12l4.5-1L21 13l-6 2-3.5 5H9l2-5-6 1.5z',
  sun: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  thermo: 'M10 4.5a2 2 0 0 1 4 0v9.2a4 4 0 1 1-4 0zM12 9v7.5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4M8 14h2M14 14h2M8 17h2',
  money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4',
  bank: 'M3 9.5L12 4l9 5.5zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18',
  receipt: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h4',
  landmark: 'M4 20h16M6 17h12M7 10v7M12 10v7M17 10v7M3.5 10h17L12 4z',
  shield: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z',
  heart: 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z',
  piggy: 'M5 11a6 5 0 0 1 11-2.5h2.5l-.8 2.3A5 5 0 0 1 19 13v2h-2l-1 3h-2.5l-.5-1.5h-3L9.5 18H7l-.8-3A5 5 0 0 1 5 11zM9 6.5l1.5-2.5L12 6M15.5 11h.01',
  briefcase: 'M4 8h16v11H4zM9 8V5.5h6V8M4 13h16',
  question: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.8-.9 1.4v.8M12 17h.01',
  bell: 'M6 17h12l-1.5-2V11a4.5 4.5 0 0 0-9 0v4zM10 19.5a2 2 0 0 0 4 0',
  menu: 'M4 7h16M4 12h16M4 17h16',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  history: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2',
  mail: 'M3.5 6h17v12h-17zM3.5 6.5l8.5 6.5 8.5-6.5',
  edit: 'M5 19h3.5L19 8.5 15.5 5 5 15.5zM13.5 7l3.5 3.5',
  leaf: 'M5 19c0-8 5.5-13 14-14-1 8.5-6 14-14 14zM5 19l7-7',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  tooth: 'M8 4c-2.5 0-4 2-3.5 4.5.4 2 1.4 3 1.8 5 .5 2.5.7 6.5 2.2 6.5 1.6 0 1.5-4.5 3.5-4.5s1.9 4.5 3.5 4.5c1.5 0 1.7-4 2.2-6.5.4-2 1.4-3 1.8-5C20 6 18.5 4 16 4c-1.6 0-2.6.8-4 .8S9.6 4 8 4z',
  gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1',
};
export function icon(name, label) {
  return svg('svg', {class: 'icon icon-' + name, viewBox: '0 0 24 24', 'aria-hidden': label ? null : 'true', role: label ? 'img' : null, 'aria-label': label || null},
    svg('path', {d: PATHS[name] || PATHS.info, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
}

export const setBusy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));
export function link(href, ...children) { return el('a', {href, 'data-link': ''}, ...children); }

function hash(text) { let h = 2166136261; for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const BACKS = ['#d9ecef', '#f4e3cf', '#e2e4f6', '#e5f0d8', '#f6dde3', '#efe6d3'];
const SKINS = ['#f1c9a5', '#d9a47c', '#b57a52', '#8d5a3b', '#e8b98f', '#6f4630'];
const HAIRS = ['#2b2118', '#5a3a22', '#1f1f24', '#8a5a2b', '#3d2a1e', '#a0522d'];
const SHIRTS = ['#2f6f73', '#5b6bb3', '#b2563f', '#3f7d4f', '#7a4f8f', '#44617b'];
const HAIR_SHAPES = [
  'M11 20c0-7 4-10.5 9-10.5S29 13 29 20c-1.5-3.5-4-5.5-9-5.5S12.5 16.5 11 20z',
  'M10.5 22c-.5-8 3.5-12.5 9.5-12.5s10 4.5 9.5 12.5c-1-4-2.5-6-4-7-3 2-8 2.5-11 1-1.5 1.5-3 3.5-4 6z',
  'M11 21c0-7 3.5-11 9-11s9 4 9 11v8h-2.5v-9c-2-3-5-4-6.5-4s-4.5 1-6.5 4v9H11z',
  'M12 18.5C12 13 15.5 10 20 10s8 3 8 8.5c-2.5-2-5-3-8-3s-5.5 1-8 3z',
];
export function avatar(person, size = 40) {
  const name = person?.name || 'Unknown';
  const h = hash(name), pick = (list, shift) => list[(h >>> shift) % list.length];
  return svg('svg', {class: 'avatar', viewBox: '0 0 40 40', width: size, height: size, role: 'img', 'aria-label': name},
    svg('circle', {cx: 20, cy: 20, r: 20, fill: pick(BACKS, 0)}),
    svg('path', {d: 'M7 40c1-8 6.5-11.5 13-11.5S32 32 33 40z', fill: pick(SHIRTS, 3)}),
    svg('rect', {x: 17, y: 24, width: 6, height: 6, rx: 2, fill: pick(SKINS, 6)}),
    svg('ellipse', {cx: 20, cy: 19, rx: 7.5, ry: 8.5, fill: pick(SKINS, 6)}),
    svg('path', {d: pick(HAIR_SHAPES, 9), fill: pick(HAIRS, 12)}),
    svg('circle', {cx: 17.2, cy: 19.5, r: 0.9, fill: '#2a2a2a'}), svg('circle', {cx: 22.8, cy: 19.5, r: 0.9, fill: '#2a2a2a'}),
    svg('path', {d: 'M17.5 23.2c1.5 1.2 3.5 1.2 5 0', fill: 'none', stroke: '#7a4a3a', 'stroke-width': 0.9, 'stroke-linecap': 'round'}));
}

export function badge(text, tone) { return el('span', {class: 'badge badge-' + tone}, text); }

export function notice(kind, ...content) {
  return el('div', {class: 'notice notice-' + kind, role: kind === 'error' ? 'alert' : 'status'}, icon(kind === 'error' ? 'warn' : kind === 'success' ? 'check' : 'info'), el('div', {}, ...content));
}

export function dialog({title, body, submitLabel, submit, danger = false, wide = false}) {
  return new Promise(resolve => {
    const error = el('div', {class: 'dialog-error'});
    const confirm = el('button', {type: 'submit', class: danger ? 'button danger' : 'button primary'}, submitLabel);
    const form = el('form', {method: 'dialog', novalidate: true}, el('h2', {}, title), body, error,
      el('div', {class: 'dialog-actions'}, el('button', {type: 'button', class: 'button', onclick: () => close(false)}, 'Back'), confirm));
    const box = el('dialog', {class: wide ? 'modal wide' : 'modal', 'aria-label': title}, form);
    const close = value => { box.close(); box.remove(); resolve(value); };
    box.addEventListener('cancel', event => { event.preventDefault(); close(false); });
    const clear = () => { if (!error.querySelector('[data-keep]')) error.replaceChildren(); };
    form.addEventListener('input', clear); form.addEventListener('change', clear);
    form.addEventListener('click', event => { if (event.target.closest('button[type=button]')) clear(); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      confirm.disabled = true; error.replaceChildren(); setBusy(true);
      try { const out = await submit(new FormData(form)); close(out ?? true); }
      catch (e) { setBusy(false); fill(error, errorNotice(e)); confirm.disabled = false; error.scrollIntoView({block: 'nearest'}); }
    });
    document.body.append(box); box.showModal();
  });
}

const ERROR_TITLES = {
  stale_version: 'Someone changed this first.', invalid_state: 'This changed meanwhile.', not_found: 'Not found.', too_late: 'Too late.',
  insufficient_balance: 'Not enough hours.', conflict: 'Days overlap.', invalid_window: 'Check the dates.', invalid_split: 'Check the split.',
  invalid_arguments: 'Check the form.', permission_denied: 'Not allowed in this run.', network: 'No answer.', host: 'Refused.',
};
export const errorTitle = code => ERROR_TITLES[code] || 'Not saved.';
export function errorNotice(e) {
  if (e.code === 'page_check') return null;
  if (e.code === 'invalid_arguments') return notice('error', el('strong', {}, errorTitle(e.code)), ' Some values are not valid. Check the fields and try again.');
  if (e.code === 'stale_version') { const n = notice('error', el('strong', {}, errorTitle(e.code)), ' The record changed after this page opened. Nothing was saved. Refresh the page to see the new state, then try again.'); n.dataset.keep = ''; return n; }
  return notice('error', el('strong', {}, errorTitle(e.code)), ' ', readableDates(e.message));
}

export function emptyState(pictureName, text) {
  return el('div', {class: 'empty'}, el('span', {class: 'empty-picture'}, icon(pictureName)), el('p', {}, text));
}

export function tabs(items, current) {
  return el('nav', {class: 'section-tabs', 'aria-label': 'Section'}, el('ul', {}, items.map(([id, href, label]) =>
    el('li', {}, el('a', {href, 'data-link': '', class: id === current ? 'tab current' : 'tab', 'aria-current': id === current ? 'page' : null}, label)))));
}

export function bar(parts, label) {
  const total = parts.reduce((a, p) => a + Math.max(0, p.value), 0) || 1;
  const node = el('div', {class: 'stack-bar', role: 'img', 'aria-label': label});
  for (const p of parts) {
    const seg = el('span', {class: 'seg seg-' + p.tone, title: p.label});
    seg.style.width = (Math.max(0, p.value) / total * 100).toFixed(2) + '%';
    node.append(seg);
  }
  return node;
}

export function ring(parts, centerText, label, size = 96) {
  const r = 15.5, c = 2 * Math.PI * r, total = parts.reduce((a, p) => a + Math.max(0, p.value), 0);
  let offset = 0;
  const node = svg('svg', {class: 'ring', viewBox: '0 0 40 40', width: size, height: size, role: 'img', 'aria-label': label},
    svg('circle', {cx: 20, cy: 20, r, class: 'ring-track', fill: 'none', 'stroke-width': 5}));
  if (total > 0) for (const p of parts) {
    const len = Math.max(0, p.value) / total * c;
    if (len > 0) node.append(svg('circle', {cx: 20, cy: 20, r, fill: 'none', class: 'ring-' + p.tone, 'stroke-width': 5, 'stroke-dasharray': len.toFixed(2) + ' ' + (c - len).toFixed(2), 'stroke-dashoffset': (-offset).toFixed(2), transform: 'rotate(-90 20 20)'}));
    offset += len;
  }
  node.append(svg('text', {x: 20, y: 21.5, 'text-anchor': 'middle', class: 'ring-text'}, centerText));
  return node;
}
