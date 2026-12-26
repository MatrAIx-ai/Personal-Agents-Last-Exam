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

// A control that is out of scope for this version: visibly disabled (aria-disabled, so hover and focus still reach it), with
// the reason shown as a tooltip on hover and focus (CSS, from data-later) and as its accessible description (one
// shared hidden element, so the name stays the visible text). Non-button tags get role="link" unless given a role.
export const LATER = 'Coming in a later version';
// One shared hidden description per reason (the accessible name stays the visible text).
const hints = new Map();
function hintFor(reason) {
  if (!hints.has(reason)) hints.set(reason, 'vw-hint-' + (hints.size + 1));
  const id = hints.get(reason);
  if (!document.getElementById(id)) document.body.append(h('span', {id, class: 'sr-only'}, 'Not available: ' + reason + '.'));
  return id;
}
// A control shown disabled with a reason of its own ("Only the 40 reviews saved with this listing are on Visitwise").
export function unavailable(tag, reason, attrs, ...children) {
  const cls = ((attrs && attrs.class) || '') + ' is-later';
  const extra = tag === 'button' ? {type: 'button'} : {tabindex: '0', role: (attrs && attrs.role) || 'link'};
  return h(tag, {...attrs, ...extra, class: cls.trim(), 'aria-disabled': 'true', title: reason, 'data-later': reason,
    'aria-describedby': hintFor(reason), onclick: ev => { ev.preventDefault(); ev.stopPropagation(); }}, ...children);
}
const LATER_HINT = 'vw-later-hint';
function laterHint() {
  if (!document.getElementById(LATER_HINT)) document.body.append(h('span', {id: LATER_HINT, class: 'sr-only'}, 'Not available in this version. ' + LATER + '.'));
  return LATER_HINT;
}
export function later(tag, attrs, ...children) {
  const cls = ((attrs && attrs.class) || '') + ' is-later';
  const extra = tag === 'button' ? {type: 'button'} : {tabindex: '0', role: (attrs && attrs.role) || 'link'};
  return h(tag, {...attrs, ...extra, class: cls.trim(), 'aria-disabled': 'true', title: LATER, 'data-later': LATER,
    'aria-describedby': laterHint(), onclick: ev => { ev.preventDefault(); ev.stopPropagation(); }}, ...children);
}
// The same for a control the current session's permissions do not allow (a scenario profile without writes).
export const NOT_ALLOWED = 'Not allowed in this session';
export function denied(el) {
  el.classList.add('is-later');
  el.setAttribute('aria-disabled', 'true');
  el.setAttribute('title', NOT_ALLOWED);
  el.dataset.later = NOT_ALLOWED;
  el.addEventListener('click', ev => { ev.preventDefault(); ev.stopImmediatePropagation(); }, true);
  return el;
}
