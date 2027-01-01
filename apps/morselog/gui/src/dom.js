// DOM helpers. Text is always inserted as text nodes (textContent); nothing is ever parsed as HTML.
const SVG = 'http://www.w3.org/2000/svg';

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

export function s(tag, attrs, ...children) {
  const n = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs || {})) if (v !== null && v !== undefined && v !== false) n.setAttribute(k, String(v));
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

// A date field that changes the page: go(value) runs once a day is picked. While a date is typed the browser reports every
// key that makes a valid date, so a typed date waits for Enter or for leaving the field.
export function onDay(input, go) {
  let typing = false, last = input.value;
  const take = () => { typing = false; if (input.value && input.value !== last) { last = input.value; go(input.value); } };
  input.addEventListener('pointerdown', () => { typing = false; });
  input.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); take(); } else if (ev.key !== 'Tab') typing = true; });
  input.addEventListener('change', () => { if (!typing) take(); });
  input.addEventListener('blur', take);
  return input;
}

// A wide table that a phone shows as one block per row (`.stack-table` in style.css): each cell carries its column's name.
export function stackable(table) {
  const names = [...table.querySelectorAll('thead th')].map(th => th.textContent);
  table.classList.add('stack-table');
  for (const tr of table.querySelectorAll('tbody tr:not(.group-row)')) [...tr.children].forEach((td, i) => { if (i && !td.hasAttribute('colspan')) td.dataset.label = names[i]; });
  return table;
}
// A click that opens a link here, not in another tab or window.
export const plainClick = ev => !(ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey);
