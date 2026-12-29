// DOM helpers shared by the four pages. App data is always appended as text nodes; nothing that
// comes from the hub is parsed as HTML.

const SVG_NS = 'http://www.w3.org/2000/svg';

function fill(node, attrs, children) {
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value === false || value === null || value === undefined) continue;
    if (key === 'class') node.setAttribute('class', value);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const el = (tag, attrs, ...children) => fill(document.createElement(tag), attrs, children);
export const svg = (tag, attrs, ...children) => fill(document.createElementNS(SVG_NS, tag), attrs, children);
// Appends like el() does: nested lists are flattened and null, undefined and false are skipped.
// (The DOM's own append() would print them as text.)
export const add = (node, ...children) => fill(node, null, children);

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function bytes(n) {
  if (n < 1024) return plural(n, 'byte');
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

// "main_poster" -> "Main poster". Only for enum values the hub defines; record text is shown as stored.

export function download(filename, mime, text) {
  const url = URL.createObjectURL(new Blob([text], {type: mime}));
  const a = el('a', {href: url, download: filename});
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A <dialog> holding one form. The body builder gets the form element and returns a function that
// reads the arguments to send; submit is called with those arguments and may throw to show an error.
// The form checks its own fields, so every refusal is worded and announced in one place.
export function formDialog({title, submitLabel, danger = false, build, submit}) {
  const error = el('p', {class: 'form-error', role: 'alert'});
  const fields = el('div', {class: 'fields'});
  const ok = el('button', {type: 'submit', class: danger ? 'button danger' : 'button primary'}, submitLabel);
  const cancel = el('button', {type: 'button', class: 'button', onclick: () => dialog.close()}, 'Cancel');
  const form = el('form', {method: 'dialog', novalidate: true}, el('h2', {}, title), fields, error, el('div', {class: 'form-actions'}, cancel, ok));
  const dialog = el('dialog', {class: 'form-dialog', 'aria-label': title}, form);
  const read = build(fields) || (() => ({}));
  let busy = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy) return;
    busy = true; ok.disabled = true; error.textContent = ''; delete error.dataset.code;
    try {
      await submit(await read());
      dialog.close();
    } catch (e) {
      error.textContent = e.message;
      error.dataset.code = e.code || 'request_failed';
    } finally {
      busy = false; ok.disabled = false;
    }
  });
  // A refusal is about what was sent: it goes away once a field changes.
  form.addEventListener('input', () => { if (!busy) { error.textContent = ''; delete error.dataset.code; } });
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  (fields.querySelector('input, select, textarea') || cancel).focus();
  return dialog;
}

export const openDialog = () => document.querySelector('dialog[open]');
