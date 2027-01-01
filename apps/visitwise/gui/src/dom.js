// DOM helpers. Text is always inserted as text nodes (textContent); nothing is ever parsed as HTML.
export const SVG_NS = 'http://www.w3.org/2000/svg';

function append(node, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

// h('button', {class: 'x', onclick: fn, dataset: {id: 1}}, 'Label', child)
export function h(tag, attrs, ...children) {
  const n = document.createElement(tag);
  let value;
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') n.className = v;
    else if (k === 'dataset') Object.assign(n.dataset, v);
    else if (k === 'value') value = v;
    else if (k === 'checked' || k === 'selected' || k === 'disabled' || k === 'hidden') n[k] = !!v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : String(v));
  }
  append(n, children);
  if (value !== undefined) n.value = value;   // after children, so a <select> has its options
  return n;
}

// An SVG element with presentation attributes only (the Host's CSP forbids style attributes).
export function s(tag, attrs, ...children) {
  const n = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.setAttribute('class', v);
    else n.setAttribute(k, String(v));
  }
  append(n, children);
  return n;
}

// A static App-drawn icon from gui/public/icons. Decorative unless alt is given.
export function icon(name, cls = 'icon', alt = '') {
  return h('img', {src: '/icons/' + name + '.svg', class: cls, alt, draggable: 'false'});
}

export function clear(node, ...children) {
  node.replaceChildren();
  append(node, children);
  return node;
}

// An internal link handled by the router (pushState), still a real <a href> for open-in-new-tab.
export function link(href, attrs, ...children) {
  return h('a', {...attrs, href, 'data-link': ''}, ...children);
}

// dialog.js builds on this file, so it is loaded beside it; by the first click it is there and the dialog opens at once.
const dialogs = import('./dialog.js');
// A control whose function does not exist on this site (a phone app, a phone assistant, practice accounts): it stays
// where a visitor looks for it, can be clicked, and answers in a small dialog that says plainly it is not available
// here and, where there is one, what to use instead. `alternative`: [label, href].
export function notHere(tag, attrs, {title, text, alternative} = {}, ...children) {
  const extra = tag === 'button' ? {type: 'button'} : {role: 'button', tabindex: '0'};
  const el = h(tag, {...attrs, ...extra, 'aria-haspopup': 'dialog', dataset: {...((attrs && attrs.dataset) || {}), nothere: title}}, ...children);
  const open = async ev => {
    ev.preventDefault();
    const {modal} = await dialogs;
    const m = modal({title, cls: 'not-here'});
    m.body.append(h('div', {class: 'modal-text'}, [].concat(text).map(t => h('p', {}, t))));
    if (alternative) m.foot.append(link(alternative[1], {class: 'btn btn-outline', onclick: () => m.close()}, alternative[0]));
    m.foot.append(h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'OK'));
  };
  el.addEventListener('click', open);
  if (tag !== 'button') el.addEventListener('keydown', ev => { if (ev.key === 'Enter' || ev.key === ' ') open(ev); });
  return el;
}
// A control the current session's permissions do not allow (a scenario profile without writes): greyed (aria-disabled, so hover
// and focus still reach it), with the reason as its tooltip.
export const NOT_ALLOWED = 'Not allowed in this session';
export function denied(el) {
  el.classList.add('is-off-now');
  el.setAttribute('aria-disabled', 'true');
  el.setAttribute('title', NOT_ALLOWED);
  el.dataset.why = NOT_ALLOWED;
  el.addEventListener('click', ev => { ev.preventDefault(); ev.stopImmediatePropagation(); }, true);
  return el;
}
