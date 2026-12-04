import {readable} from './format.js';

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') { if (v) node.className = v; }
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c != null && c !== false && c !== '') node.append(c instanceof Node ? c : document.createTextNode(String(c)));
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
  gpu: 'M4 7h16v10H4zM7 4v3M11 4v3M15 4v3M7 17v3M11 17v3M15 17v3M8 10h3v4H8zM13 10h3v4h-3z',
  cpu: 'M6 6h12v12H6zM9 9h6v6H9zM9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3',
  bell: 'M6 17h12l-1.5-2V11a4.5 4.5 0 0 0-9 0v4zM10 19.5a2 2 0 0 0 4 0',
  pause: 'M8 6v12M16 6v12',
  play: 'M8 5l11 7-11 7z',
  stop: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  refresh: 'M19 8a7.5 7.5 0 1 0 1 6M19 3.5V8h-4.5',
  chart: 'M4 19h16M7 16V9M12 16V5M17 16v-4',
  table: 'M4 5h16v14H4zM4 10h16M4 14.5h16M10 5v14',
  menu: 'M4 7h16M4 12h16M4 17h16',
  flask: 'M9 3h6M10 3v6l-5 9a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2l-5-9V3',
  doc: 'M7 3h7l4 4v14H7zM14 3v4h4M10 12h6M10 16h6',
  users: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 19a5.5 5.5 0 0 1 11 0M16 5.5a3 3 0 0 1 0 5.5M17.5 14a5 5 0 0 1 3 5',
  compare: 'M8 4v16M16 4v16M4 8h8M12 16h8',
  plus: 'M12 5v14M5 12h14',
  tag: 'M4 4h7l9 9-7 7-9-9zM8 8h.01',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  shield: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
};
export function icon(name, label) {
  return svg('svg', {class: 'icon', viewBox: '0 0 24 24', 'aria-hidden': label ? null : 'true', role: label ? 'img' : null, 'aria-label': label || null},
    svg('path', {d: PATHS[name], fill: name === 'play' ? 'currentColor' : 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
}

export const setBusy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));

export function link(href, ...children) { return el('a', {href, 'data-link': ''}, ...children); }

export function avatar(person, index) {
  const name = person?.name || 'Unknown';
  const initials = name.replace(/^Prof\.\s*/, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  return el('span', {class: 'avatar tone-' + (index % 6), title: name, 'aria-hidden': 'true'}, initials);
}

export function badge(text, tone) { return el('span', {class: 'badge badge-' + tone}, text); }

export function notice(kind, ...content) {
  return el('div', {class: 'notice notice-' + kind, role: kind === 'error' ? 'alert' : 'status'}, icon(kind === 'error' ? 'warn' : kind === 'success' ? 'check' : 'info'), el('div', {}, ...content));
}

export function fieldError(input, text) {
  input.setAttribute('aria-invalid', 'true');
  input.after(el('p', {class: 'field-error', role: 'alert'}, text));
}

export function dialog({title, body, submitLabel, submit, validate, danger = false}) {
  return new Promise(resolve => {
    const error = el('div', {class: 'dialog-error'});
    const confirm = el('button', {type: 'submit', class: danger ? 'button danger' : 'button primary'}, submitLabel);
    const form = el('form', {method: 'dialog'}, el('h2', {}, title), body, error,
      el('div', {class: 'dialog-actions'}, el('button', {type: 'button', class: 'button', onclick: () => close(false)}, 'Back'), confirm));
    const box = el('dialog', {class: 'modal', 'aria-label': title}, form);
    const close = value => { box.close(); box.remove(); resolve(value); };
    box.addEventListener('cancel', event => { event.preventDefault(); close(false); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (validate && !validate(form)) return;
      confirm.disabled = true; error.replaceChildren(); setBusy(true);
      try { const out = await submit(new FormData(form)); close(out ?? true); }
      catch (e) { setBusy(false); error.replaceChildren(errorNotice(e)); confirm.disabled = false; }
    });
    form.addEventListener('input', () => { error.replaceChildren(); form.querySelectorAll('.field-error').forEach(n => n.remove()); form.querySelectorAll('[aria-invalid]').forEach(n => n.setAttribute('aria-invalid', 'false')); });
    document.body.append(box); box.showModal();
  });
}

const ERROR_TITLES = {
  stale_version: 'Someone changed this first.', invalid_state: 'The job changed meanwhile.', not_found: 'Not found.', reason_required: 'A reason is needed.',
  time_limit_too_long: 'Time limit too long.', protocol_mismatch: 'Protocol does not match.', too_many_active: 'Too many active jobs.',
  over_allocation: 'Not enough lab hours.', over_share: 'Over your share.', not_yours: 'Not your job.', permission_denied: 'Not allowed in this run.',
  network: 'No answer.', host: 'Refused.', invalid_arguments: 'Some values are not valid.',
};
const PLAIN = {
  stale_version: 'Nothing was changed. Refresh the page to see the new state, then try again.',
  invalid_arguments: 'Check the values you entered and try again. Nothing was changed.',
  not_found: 'One of the records was not found. Check the address, or open it from a list.',
};
export const errorTitle = (code, fallback = 'Not saved.') => ERROR_TITLES[code] || fallback;
export function errorNotice(e, fallback) {
  return notice('error', el('strong', {}, errorTitle(e.code, fallback)), ' ', PLAIN[e.code] || readable(e.message));
}
