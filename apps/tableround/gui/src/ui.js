// DOM helpers. Every App value is inserted as a text node; nothing is parsed as HTML.

export function h(tag, attrs, ...children) {
  const name = tag.match(/^[a-z0-9]*/)[0];
  const el = document.createElement(name || 'div');
  const classes = [];
  for (const [, mark, value] of tag.slice(name.length).matchAll(/([.#])([\w-]+)/g)) {
    if (mark === '#') el.id = value; else classes.push(value);
  }
  if (classes.length) el.className = classes.join(' ');
  if (attrs && (typeof attrs !== 'object' || attrs instanceof Node || Array.isArray(attrs))) { children.unshift(attrs); attrs = null; }
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'on') for (const [event, fn] of Object.entries(value)) el.addEventListener(event, fn);
    else if (key === 'class') el.className += (el.className ? ' ' : '') + value;
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false || child === '') continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

// Icons drawn for TableRound (24x24, filled).
const ICONS = {
  home: 'M3 11 12 4l9 7v9h-6v-6H9v6H3z',
  people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 19c0-3 3-5 6-5s6 2 6 5v1H2zm12.6-4.7c.8-.2 1.6-.3 2.4-.3 3 0 5 2 5 5v1h-6v-1c0-1.8-.5-3.4-1.4-4.7z',
  calendar: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zm1 5v8h12v-8zM8 3h2v4H8zm6 0h2v4h-2z',
  pin: 'M12 2a7 7 0 0 1 7 7c0 5-7 13-7 13S5 14 5 9a7 7 0 0 1 7-7zm0 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  dice: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm8 8a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3zm-4-4a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
  bell: 'M12 3a6 6 0 0 1 6 6v4l2 3v1H4v-1l2-3V9a6 6 0 0 1 6-6zm-2 16h4a2 2 0 0 1-4 0z',
  clock: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16zm-1 3h2v5l4 2-1 1.7-5-2.7z',
  help: 'M12 2a10 10 0 1 1 0 20 10 10 0 0 1 0-20zm0 14a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm.2-10c-2.3 0-3.8 1.3-4 3.4h2.2c.1-.9.8-1.5 1.7-1.5 1 0 1.7.6 1.7 1.5 0 .7-.4 1.1-1.2 1.7-1 .7-1.6 1.4-1.6 2.8v.4h2.1v-.3c0-.8.3-1.1 1.2-1.8 1-.7 1.7-1.5 1.7-2.9C16 7.2 14.4 6 12.2 6z',
  search: 'M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  alert: 'M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm0 2c-4 0-8 2-8 5v1h16v-1c0-3-4-5-8-5z',
  trophy: 'M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h3v3H8v-3h3v-2.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4zm-2 4v1a3 3 0 0 0 2 2.8V7zm14 0h-2v3.8A3 3 0 0 0 19 8z',
  grid: 'M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z',
  door: 'M5 3h11a1 1 0 0 1 1 1v16h3v2H3v-2h2V4a1 1 0 0 1 1-1zm8 8a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',
  shield: 'M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z',
  back: 'M15 5 8 12l7 7 1.4-1.4L10.8 12l5.6-5.6z',
  next: 'M9 5l7 7-7 7-1.4-1.4 5.6-5.6-5.6-5.6z',
  arrow: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4z',
  pair: 'M7 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zm10 0a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM1 20c0-3.3 2.7-6 6-6 1.9 0 3.6.9 4.7 2.3A6 6 0 0 1 17 14c3.3 0 6 2.7 6 6v1H1z',
  swap: 'M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11z',
  dot: 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z'
};
export function icon(name, cls = 'icon') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', cls);
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', ICONS[name] || ICONS.dot);
  path.setAttribute('fill-rule', 'evenodd');
  svg.append(path);
  return svg;
}

// Teams have no uploaded picture, so each shows the first letter of its name, as the original does for an entrant
// without one.
export function avatar(teamId, name, size = 'md') {
  return h('span.avatar.letter.avatar-' + size, {'aria-hidden': 'true'}, (name || teamId || '?').slice(0, 1).toUpperCase());
}

// A league's or event's picture, where the original shows a tournament's or event's uploaded picture: a credited
// photograph (brand.js leaguePhoto), cropped to the slot and never stretched. `cls` names the slot (e.g.
// '.profile-badge'), which sets the size. It stands next to the league's or event's name, so it adds no text.
export function photo(src, cls = '') {
  return h('img.photo' + cls, {src, alt: ''});
}

export function badge(text, tone = 'neutral') {
  return h('span.badge.badge-' + tone, text);
}

export function link(href, ...children) {
  return h('a', {href}, ...children);
}

export function section(title, action, ...body) {
  return h('section.block', h('div.block-head', h('h2.caps', title), action || null), ...body);
}

export function empty(text, ...extra) {
  return h('div.empty', h('p', text), ...extra);
}

export function alertBox(tone, title, ...body) {
  return h('div.alert.alert-' + tone, {role: tone === 'error' ? 'alert' : 'status'}, icon(tone === 'ok' ? 'check' : 'alert', 'icon alert-icon'),
    h('div', title ? h('strong', title) : null, ...body));
}

// "Displaying 1 - 10 of 68" plus numbered pages; links keep the other query parameters.
export function pager(route, total, page, per) {
  const pages = Math.max(1, Math.ceil(total / per));
  const from = total ? (page - 1) * per + 1 : 0, to = Math.min(total, page * per);
  const href = n => {
    const q = new URLSearchParams(route.query);
    if (n === 1) q.delete('page'); else q.set('page', String(n));
    const s = q.toString();
    return route.path + (s ? '?' + s : '');
  };
  const nums = [];
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 2) nums.push(n);
    else if (nums[nums.length - 1] !== '…') nums.push('…');
  }
  return h('nav.pager', {'aria-label': 'Pages'},
    h('span.pager-count', `Displaying ${from} - ${to} of ${total}`),
    pages > 1 ? h('div.pager-pages',
      page > 1 ? h('a.pager-step', {href: href(page - 1), 'aria-label': 'Previous page'}, icon('back')) : h('span.pager-step.disabled', {'aria-hidden': 'true'}, icon('back')),
      nums.map(n => n === '…' ? h('span.pager-gap', '…') : n === page ? h('span.pager-num.current', {'aria-current': 'page'}, String(n)) : h('a.pager-num', {href: href(n)}, String(n))),
      page < pages ? h('a.pager-step', {href: href(page + 1), 'aria-label': 'Next page'}, icon('next')) : h('span.pager-step.disabled', {'aria-hidden': 'true'}, icon('next'))) : null);
}

// Focus survives a redraw: a control is found again by its id, or by its kind, field name, text and link target.
export function focusKey(el) {
  if (!el || el === document.body || !(el instanceof HTMLElement)) return null;
  return {id: el.id || null, tag: el.tagName, name: el.getAttribute('name'), text: (el.innerText || '').trim(), href: el.getAttribute('href')};
}
export function findByKey(key, root = document) {
  if (!key) return null;
  if (key.id) return root.querySelector('#' + CSS.escape(key.id));
  return [...root.querySelectorAll(key.tag)].find(el => (el.innerText || '').trim() === key.text && el.getAttribute('href') === key.href &&
    el.getAttribute('name') === (key.name ?? null) && el.getClientRects().length) || null;
}
// Back to the control that opened a dialog; if a redraw replaced it, the same control on the new page; otherwise the
// page's main region, so focus never falls to the document body.
export function restoreFocus(el, key) {
  const target = el && el.isConnected && el.getClientRects().length ? el : findByKey(key) || document.getElementById('main');
  if (target) target.focus({preventScroll: target.id === 'main'});
}

// Modal review dialog: shows the server's terms; the action runs only from its confirm button.
// Keyboard: the dialog opens with focus on its heading (Enter does nothing there; Tab reaches Cancel, then the confirm
// button), and closing it by Escape, Cancel or after the action returns focus to the control that opened it.
// onConfirm({status, close, invalidate}) returns false to keep the dialog open. It calls invalidate() when the reviewed
// terms no longer hold (a version conflict or a refusal): the confirm button then stays disabled, with the reason in the
// status area, until the captain opens a fresh review. After an unanswered request it stays enabled, because sending
// again repeats the same request ID and cannot commit twice.
// onClose() runs once, whichever way the dialog closes: Cancel, Escape, after the action, or by the browser itself. While
// the action is being sent neither Cancel nor Escape closes it.
export function openDialog({title, body, confirmLabel, cancelLabel = 'Cancel', tone = 'primary', onConfirm, onClose}) {
  document.querySelector('dialog.review')?.remove();
  const opener = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : null;
  const openerKey = focusKey(opener);
  const status = h('div.dialog-status#dialog-status', {'aria-live': 'polite'});
  const heading = h('h2#dialog-title', {tabindex: '-1'}, title);
  const confirmButton = h('button.btn.btn-' + tone, {type: 'button'}, confirmLabel);
  const cancelButton = h('button.btn.btn-plain', {type: 'button'}, cancelLabel);
  const dialog = h('dialog.review', {'aria-labelledby': 'dialog-title'},
    heading, h('div.dialog-body', body), status, h('div.dialog-actions', cancelButton, confirmButton));
  let busy = false, stale = false;
  const close = () => {
    if (!dialog.isConnected) return;
    dialog.close();
    dialog.remove();
    restoreFocus(opener, openerKey);
    if (onClose) onClose();
  };
  const invalidate = () => {
    stale = true;
    confirmButton.disabled = true;
    confirmButton.setAttribute('aria-describedby', 'dialog-status');
    confirmButton.title = 'These terms are out of date. Review again to continue.';
  };
  cancelButton.addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); if (!busy) close(); });
  // A dialog the browser closed by itself ('close' without close()) is closed like by Cancel.
  dialog.addEventListener('close', close);
  // A browser lets a page refuse Escape ('cancel' above) only once in a row and then closes the dialog all the same, so
  // while the action is being sent the key itself is stopped. On the document: the disabled buttons have lost the focus.
  const holdEscape = event => { if (event.key === 'Escape') event.preventDefault(); };
  confirmButton.addEventListener('click', async () => {
    if (busy || stale) return;
    busy = true;
    confirmButton.disabled = true; cancelButton.disabled = true;
    document.addEventListener('keydown', holdEscape, true);
    status.replaceChildren(h('p.muted', 'Sending…'));
    try {
      const done = await onConfirm({status, close, invalidate});
      if (done !== false) close();
    } catch {
      invalidate();
      status.replaceChildren(alertBox('error', 'Something went wrong', h('p', 'Close this review and check the page before trying again.')));
    } finally {
      busy = false;
      document.removeEventListener('keydown', holdEscape, true);
      cancelButton.disabled = false;
      confirmButton.disabled = stale;
      // The buttons were disabled while sending, which drops focus; put it on the next thing to do (a button in the
      // message, such as "Refresh and review again") or on the heading, never on the confirm button.
      const now = document.activeElement;
      if (dialog.isConnected && (!dialog.contains(now) || now === dialog || now.disabled)) (status.querySelector('button') || heading).focus();
    }
  });
  document.body.append(dialog);
  dialog.showModal();
  heading.focus();
  return dialog;
}

// Two-column definition rows for receipts and review terms.
export function facts(rows) {
  return h('dl.facts', rows.filter(Boolean).map(([k, v]) => [h('dt', k), h('dd', v)]));
}
