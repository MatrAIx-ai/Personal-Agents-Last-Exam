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

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  for (const c of children.flat(Infinity)) if (c != null) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

const PATHS = {
  card: 'M3 6h18v12H3zM3 10h18M6.5 14.5h4',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  download: 'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14',
  pay: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  bell: 'M6 17h12l-1.5-2V11a4.5 4.5 0 0 0-9 0v4zM10 19.5a2 2 0 0 0 4 0',
  menu: 'M4 7h16M4 12h16M4 17h16',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  close: 'M6 6l12 12M18 6L6 18',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4',
  repeat: 'M4 12a8 8 0 0 1 13.7-5.6L20 9M20 4v5h-5M20 12a8 8 0 0 1-13.7 5.6L4 15M4 20v-5h5',
  bank: 'M3 9.5L12 4l9 5.5zM5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  shield: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z',
  history: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4M12 8v4l3 2',
  print: 'M7 8V3.5h10V8M5 8h14v8h-3M5 16H4V8M8 13h8v7.5H8z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  cart: 'M3 4h2.5l2.2 11h10.6l2-8H7M9.5 19.5h.01M17 19.5h.01',
  fuel: 'M5 20V5.5A1.5 1.5 0 0 1 6.5 4h6A1.5 1.5 0 0 1 14 5.5V20M4 20h11M5 10h9M14 9l3 2.5V17a1.5 1.5 0 0 0 3 0V8l-3-3',
  phone: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  food: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M16 3c-1.7 1.2-2.5 3.5-2.5 6.5h2.5V21M16 3v18',
  cup: 'M5 8h11v6a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h1.5a2.5 2.5 0 0 1 0 5H16M8 3.5v2M11 3.5v2M14 3.5v2',
  bag: 'M5 8h14l-1 13H6zM9 8V6.5a3 3 0 0 1 6 0V8',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  gym: 'M3 10v4M6 7.5v9M18 7.5v9M21 10v4M6 12h12',
  tool: 'M14.5 4.5a4 4 0 0 0-5 5L4 15l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
  film: 'M4 5h16v14H4zM8 5v14M16 5v14M4 9h4M4 15h4M16 9h4M16 15h4',
  plane: 'M3 13.5l7-1.5 5-7.5h2.5L15 12l4.5-1L21 13l-6 2-3.5 5H9l2-5-6 1.5z',
  bed: 'M3 18V6M3 14h18v4M21 14v-2.5a3 3 0 0 0-3-3h-7v5.5M7 11.5h.01',
  pill: 'M9.5 4.5a4.2 4.2 0 0 1 6 6l-5 5a4.2 4.2 0 0 1-6-6zM7 12l5-5',
  car: 'M5 16V12l2-5h10l2 5v4M3.5 16h17M7 19.5v-3M17 19.5v-3M7.5 13.5h.01M16.5 13.5h.01',
  bus: 'M6 4h12a1 1 0 0 1 1 1v12H5V5a1 1 0 0 1 1-1zM5 11h14M8 20v-3M16 20v-3M8 14.5h.01M16 14.5h.01',
  home: 'M4 11l8-7 8 7M6 9.5V20h4.5v-5h3v5H18V9.5',
  paw: 'M12 13c-3 0-5 3-5 5 0 1.5 1.5 2 2.5 1.5S11 19 12 19s1.5.5 2.5.5S17 19.5 17 18c0-2-2-5-5-5zM6.5 10.5h.01M9.5 7h.01M14.5 7h.01M17.5 10.5h.01',
  book: 'M5 4.5h6a2 2 0 0 1 2 2V20a2 2 0 0 0-2-2H5zM19 4.5h-6M19 4.5V18h-6',
  cloud: 'M7 18a4 4 0 0 1-.5-8 6 6 0 0 1 11.5 1.5A3.3 3.3 0 0 1 17.5 18z',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6z',
  fee: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9 15l6-6M9.5 9.5h.01M14.5 14.5h.01',
  percent: 'M5 19L19 5M7 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  gift: 'M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-1.5-3-5-3-5-1s3 1 5 1c2 0 5 1 5-1s-3.5-2-5 1',
};
export function icon(name, label) {
  return svg('svg', {class: 'icon icon-' + name, viewBox: '0 0 24 24', 'aria-hidden': label ? null : 'true', role: label ? 'img' : null, 'aria-label': label || null},
    svg('path', {d: PATHS[name] || PATHS.info, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
}

export const setBusy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));
export function link(href, ...children) { return el('a', {href, 'data-link': ''}, ...children); }

export function hash(text) { let h = 2166136261; for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

const CATEGORIES = [
  [/market|grocer|foods?\b/i, 'cart', 'Groceries', 'green'], [/fuel|gas\b|petrol/i, 'fuel', 'Gas', 'amber'], [/mobile|wireless|telecom/i, 'phone', 'Phone', 'blue'],
  [/coffee|cafe|café|bakery/i, 'cup', 'Coffee', 'brown'], [/bistro|noodle|slice|taqueria|grill|kitchen|diner|restaurant|pizza|\bhouse\b/i, 'food', 'Food and drink', 'red'],
  [/\bair\b|airlines|airways/i, 'plane', 'Travel', 'sky'], [/suites|inn\b|hotel|motel|lodge/i, 'bed', 'Hotels', 'violet'], [/car rental|auto|motors/i, 'car', 'Car', 'slate'],
  [/transit|metro|rides|rail|taxi/i, 'bus', 'Transit', 'sky'], [/tv\b|plus\b|theater|cinema|digital|stream|reelhouse/i, 'film', 'Entertainment', 'violet'],
  [/gym|fitness/i, 'gym', 'Health and fitness', 'green'], [/hardware|home\b|garden/i, 'tool', 'Home', 'amber'], [/pharmacy|drug|clinic/i, 'pill', 'Health', 'red'],
  [/pet/i, 'paw', 'Pets', 'brown'], [/books?\b|press/i, 'book', 'Books', 'blue'], [/storage|cloud/i, 'cloud', 'Online services', 'slate'],
  [/electronics|tech/i, 'bolt', 'Electronics', 'amber'], [/outfitters|online|cart\b|parcel|shop|store/i, 'box', 'Shopping', 'blue'],
];
const KIND_ICONS = {fee: ['fee', 'Fees', 'slate'], interest: ['percent', 'Interest', 'slate'], credit: ['gift', 'Credits', 'green'], provisional_credit: ['shield', 'Dispute credits', 'green'], reversal: ['undo', 'Dispute credits', 'slate']};
export function category(tx) {
  if (tx.kind !== 'purchase' && tx.kind !== 'refund' && KIND_ICONS[tx.kind]) { const [pic, label, tone] = KIND_ICONS[tx.kind]; return {pic, label, tone}; }
  const found = CATEGORIES.find(([re]) => re.test(tx.merchant || ''));
  return found ? {pic: found[1], label: found[2], tone: found[3]} : {pic: 'bag', label: 'Shopping', tone: 'blue'};
}
export function merchantIcon(tx, size = 'md') {
  const c = category(tx);
  return el('span', {class: 'merchant-icon tone-' + c.tone + ' size-' + size, 'aria-hidden': 'true'}, icon(c.pic));
}

const ARTS = [['#3b1f4a', '#7b3f6e', '#d9b36c'], ['#0f4c5c', '#2a8a8a', '#cfe8e2'], ['#2d2a26', '#5a4b3c', '#e0c58f'], ['#1c3b6b', '#3d6fb0', '#c9dcf2']];
export function cardArt(product, width = 160) {
  const h = hash(product?.id || product?.name || 'card'), [a, b, ink] = ARTS[h % ARTS.length], id = 'g' + (h % 100000);
  const lines = [];
  for (let i = 0; i < 7; i++) lines.push(svg('path', {d: `M${-20 + i * 26 + (h >>> (i + 3)) % 9} 110 Q ${60 + i * 12} ${40 - i * 4} ${180 + i * 8} ${-10 + i * 6}`, fill: 'none', stroke: ink, 'stroke-opacity': 0.16 + (i % 3) * 0.05, 'stroke-width': 1.2}));
  return svg('svg', {class: 'card-art', viewBox: '0 0 160 101', width, height: Math.round(width * 101 / 160), role: 'img', 'aria-label': (product?.name || 'Card') + ' card'},
    svg('defs', {}, svg('linearGradient', {id, x1: 0, y1: 0, x2: 1, y2: 1}, svg('stop', {offset: '0', 'stop-color': a}), svg('stop', {offset: '1', 'stop-color': b}))),
    svg('rect', {x: 0, y: 0, width: 160, height: 101, rx: 9, fill: `url(#${id})`}), lines,
    svg('rect', {x: 14, y: 36, width: 22, height: 16, rx: 3, fill: ink, 'fill-opacity': 0.85}),
    svg('path', {d: 'M14 44h22M25 36v16', stroke: a, 'stroke-width': 0.8}),
    svg('text', {x: 14, y: 22, fill: ink, 'font-size': 10, 'font-weight': 700, 'letter-spacing': 1.2}, 'BRINDLE'),
    svg('text', {x: 14, y: 88, fill: ink, 'font-size': 8.5, 'letter-spacing': 0.6}, (product?.name || '').replace(/^Brindle\s*/, '').toUpperCase()));
}

export function badge(text, tone) { return el('span', {class: 'badge badge-' + tone}, text); }

export function notice(kind, ...content) {
  return el('div', {class: 'notice notice-' + kind, role: kind === 'error' ? 'alert' : 'status'}, icon(kind === 'error' ? 'warn' : kind === 'success' ? 'check' : 'info'), el('div', {}, ...content));
}

const ERROR_TITLES = {
  stale_version: 'Someone changed this first.', invalid_state: 'This changed meanwhile.', not_found: 'Not found.', too_late: 'Too late.',
  invalid_window: 'Check the payment date.', over_balance: 'The amount is too high.', no_statement: 'No statement yet.', nothing_due: 'Nothing is due.',
  not_disputable: 'This charge cannot be disputed.', over_net: 'The amount is too high.', already_disputed: 'Already disputed.',
  invalid_arguments: 'Check the form.', permission_denied: 'Not allowed in this run.', network: 'No answer.', host: 'Refused.',
};
export const errorTitle = code => ERROR_TITLES[code] || 'Not saved.';
export function errorNotice(e, readable = x => x) {
  const text = e.code === 'stale_version' ? 'Your account changed after this page opened, so nothing was saved. Reload the page to see the new state, then try again.'
    : e.code === 'invalid_arguments' ? 'One of the values is not allowed, so nothing was saved. Check the form and try again.' : readable(e.message);
  return el('div', {'data-code': e.code || null}, notice('error', el('strong', {}, errorTitle(e.code)), ' ', text));
}

export function clearOnEdit(form, message) {
  const clear = () => { message.replaceChildren(); for (const slot of form.querySelectorAll('.field-error')) slot.replaceChildren(); };
  form.addEventListener('input', clear);
  form.addEventListener('change', clear);
}

export function dialog({title, body, submitLabel, submit, backLabel = 'Back', danger = false}) {
  return new Promise(resolve => {
    const error = el('div', {class: 'dialog-error'});
    const confirm = el('button', {type: 'submit', class: danger ? 'button danger' : 'button primary'}, submitLabel);
    const form = el('form', {method: 'dialog'}, el('h2', {}, title), body, error,
      el('div', {class: 'dialog-actions'}, el('button', {type: 'button', class: 'button', onclick: () => close(false)}, backLabel), confirm));
    clearOnEdit(form, error);
    const box = el('dialog', {class: 'modal', 'aria-label': title}, form);
    const close = value => { box.close(); box.remove(); resolve(value); };
    box.addEventListener('cancel', event => { event.preventDefault(); close(false); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      confirm.disabled = true; error.replaceChildren(); setBusy(true);
      try { const out = await submit(new FormData(form)); setBusy(false); close(out ?? true); }
      catch (e) { setBusy(false); error.replaceChildren(errorNotice(e)); confirm.disabled = false; }
    });
    document.body.append(box); box.showModal();
  });
}

export function emptyState(pictureName, text) {
  return el('div', {class: 'empty'}, el('span', {class: 'empty-picture'}, icon(pictureName)), el('p', {}, text));
}

export function backBand(href, title, solid = false) {
  return el('div', {class: solid ? 'back-band solid' : 'back-band'}, el('a', {href, 'data-link': '', class: 'back-link'}, icon('back'), 'Back'), el('h1', {class: 'band-title'}, title), el('span', {class: 'band-side'}));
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

export function legend(parts, format) {
  return el('ul', {class: 'legend'}, parts.map(p => el('li', {}, el('span', {class: 'dot seg-' + p.tone}), el('span', {class: 'grow'}, p.label), el('span', {class: 'strong'}, format(p.value)))));
}

export function fieldSlot(id) { return el('span', {class: 'field-error', id, 'aria-live': 'polite'}); }
export function showError(slot, title, text) { slot.replaceChildren(notice('error', el('strong', {}, title), ' ', text)); }
