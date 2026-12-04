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
export const fill = (node, ...children) => node.replaceChildren(...children.flat(Infinity).filter(c => c != null && c !== false && c !== ''));

const NS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs = {}, ...children) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
  for (const c of children.flat(Infinity)) if (c != null && c !== false) node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return node;
}

const PATHS = {
  menu: 'M4 7h16M4 12h16M4 17h16',
  bell: 'M6 17h12l-1.5-2V11a4.5 4.5 0 0 0-9 0v4zM10 19.5a2 2 0 0 0 4 0',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20a7.5 7.5 0 0 1 15 0',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 3',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warn: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 11v5M12 8h.01',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  car: 'M5 16V12l2-5h10l2 5v4M3.5 16h17M7 19.5v-3M17 19.5v-3M7.5 13.5h.01M16.5 13.5h.01',
  home: 'M4 11l8-7 8 7M6 9.5V20h4.5v-5h3v5H18V9.5',
  doc: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  shield: 'M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z',
  money: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM6 10v4M18 10v4',
  camera: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10.5a3.2 3.2 0 1 0 0 6.4 3.2 3.2 0 0 0 0-6.4z',
  receipt: 'M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9 8h6M9 12h6M9 16h3',
  report: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4M15 15l1.5 1.5L19 14',
  statement: 'M5 5h14v10H9l-4 4zM8.5 9h7M8.5 12h4',
  clip: 'M8 12.5l6-6a3 3 0 0 1 4.2 4.2l-7.6 7.6a4.5 4.5 0 0 1-6.4-6.4L12 4.1',
  question: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17h.01',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3.5v4M16 3.5v4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  key: 'M14.5 4a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM10.5 12.5L4 19v2h3v-2h2v-2h2l1-1M16 7.5h.01',
  tool: 'M14.5 4.5a4 4 0 0 0-5 5L4 15l3 3 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5z',
  rental: 'M4 15V11l2-4h8l3 4h3v4M3 15h18M7 18.5v-3M17 18.5v-3M14 4.5h6',
  scale: 'M12 4v16M5 20h14M4 9l3-5 3 5a3 3 0 0 1-6 0zM14 9l3-5 3 5a3 3 0 0 1-6 0zM7 4h10',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  filter: 'M4 5h16l-6 7.5V19l-4 1.5v-8z',
};
export function icon(name, label) {
  return svg('svg', {class: 'icon icon-' + name, viewBox: '0 0 24 24', 'aria-hidden': label ? null : 'true', role: label ? 'img' : null, 'aria-label': label || null},
    svg('path', {d: PATHS[name] || PATHS.info, fill: 'none', stroke: 'currentColor', 'stroke-width': '1.8', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'}));
}

export const setBusy = value => document.querySelector('#app').setAttribute('aria-busy', String(value));
export function link(href, ...children) { return el('a', {href, 'data-link': ''}, ...children); }
export function badge(text, tone) { return el('span', {class: 'badge badge-' + tone}, text); }

export function notice(kind, ...content) {
  return el('div', {class: 'notice notice-' + kind, role: kind === 'error' ? 'alert' : 'status'}, icon(kind === 'error' ? 'warn' : kind === 'success' ? 'check' : 'info'), el('div', {}, ...content));
}

const ERROR_TITLES = {
  stale_version: 'Someone changed this first.', invalid_state: 'This changed meanwhile.', not_found: 'Not found.', too_late: 'Too late to file.',
  invalid_window: 'Check the loss time.', not_in_force: 'The policy was not in force.', not_covered: 'Not covered.', duplicate_claim: 'Already reported.',
  invalid_arguments: 'Check the form.', permission_denied: 'Not allowed for this account.', network: 'No answer.', host: 'Refused.',
};
export const errorTitle = code => ERROR_TITLES[code] || 'Not saved.';
export function errorNotice(e, readable = x => x) {
  const text = e.code === 'stale_version' ? 'Your claim records changed after this page opened, so nothing was saved. Reload the page to see the new state, then try again.'
    : e.code === 'invalid_arguments' ? 'Some values are not accepted. Check each field and try again.' : readable(e.message);
  return el('div', {'data-code': e.code || null}, notice('error', el('strong', {}, errorTitle(e.code)), ' ', text));
}

export function clearOnEdit(form, ...messages) {
  const clear = () => { for (const m of messages) m.replaceChildren(); for (const f of form.querySelectorAll('.field-error')) f.remove(); for (const f of form.querySelectorAll('[aria-invalid]')) f.removeAttribute('aria-invalid'); };
  form.addEventListener('input', clear);
  form.addEventListener('change', clear);
}

export function fieldError(input, text) {
  input.setAttribute('aria-invalid', 'true');
  const box = input.closest('.field') || input.parentElement;
  box.append(el('p', {class: 'field-error', role: 'alert'}, icon('warn'), text));
}

export function dialog({title, intro, body, submitLabel, submit, backLabel = 'Cancel', onClose}) {
  return new Promise(resolve => {
    const error = el('div', {class: 'dialog-error'});
    const confirm = el('button', {type: 'submit', class: 'button primary'}, submitLabel);
    const form = el('form', {method: 'dialog', novalidate: true}, el('div', {class: 'dialog-head'}, el('h2', {}, title),
      el('button', {type: 'button', class: 'icon-button', 'aria-label': 'Close', onclick: () => close(false)}, icon('close'))),
    intro ? el('p', {class: 'muted'}, intro) : null, body, error,
    el('div', {class: 'dialog-actions'}, el('button', {type: 'button', class: 'button', onclick: () => close(false)}, backLabel), confirm));
    clearOnEdit(form, error);
    const box = el('dialog', {class: 'modal', 'aria-label': title}, form);
    const close = value => { if (!box.isConnected) return; box.close(); box.remove(); if (onClose) onClose(value); resolve(value); };
    box.addEventListener('cancel', event => { event.preventDefault(); close(false); });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      error.replaceChildren();
      for (const f of form.querySelectorAll('.field-error')) f.remove();
      confirm.disabled = true; setBusy(true);
      try {
        const out = await submit(new FormData(form), form);
        setBusy(false); confirm.disabled = false;
        if (out === false) return;
        close(out ?? true);
      } catch (e) { setBusy(false); error.replaceChildren(errorNotice(e)); confirm.disabled = false; error.scrollIntoView({block: 'nearest'}); }
    });
    document.body.append(box); box.showModal();
  });
}

export function emptyState(picture, text, ...more) {
  return el('div', {class: 'empty'}, el('span', {class: 'empty-picture'}, picture), el('p', {}, text), ...more);
}

export function field(label, control, hint) {
  const id = control.id || ('f-' + Math.random().toString(36).slice(2, 9));
  control.id = id;
  return el('div', {class: 'field'}, el('label', {for: id}, label), hint ? el('p', {class: 'hint'}, hint) : null, control);
}

export function section(title, ...content) {
  return el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, title), ...content);
}

export function rows(pairs) {
  return el('dl', {class: 'facts'}, pairs.filter(p => p && p[1] != null && p[1] !== '').map(([k, v]) => el('div', {class: 'fact'}, el('dt', {}, k), el('dd', {}, v))));
}
