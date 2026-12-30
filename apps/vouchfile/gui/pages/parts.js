// Parts that several pages share: a sortable table, the full-screen viewer, label and value lists.
import {el, date, ACTION} from '../lib.js';

// Draws rows into `holder`. A column with `by` can be sorted by pressing its heading.
export function table({name, holder, columns, sort: [key, way] = [null, 1], empty, row = () => ({})}) {
  let rows = [];
  function draw() {
    const by = columns.find(c => c.id === key)?.by;
    const sorted = by ? [...rows].sort((a, b) => { const x = by(a), y = by(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * way; }) : rows;
    holder.replaceChildren(el('table', {class: 'grid grid-' + name, 'data-testid': name},
      el('thead', {}, el('tr', {}, columns.map(c => el('th', {class: 'c-' + c.id, scope: 'col', 'aria-sort': c.id === key ? (way > 0 ? 'ascending' : 'descending') : null},
        c.by ? el('button', {type: 'button', onclick: () => { way = key === c.id ? -way : 1; key = c.id; draw(); }}, c.label, el('i', {class: 'sort' + (c.id === key ? way > 0 ? ' up' : ' down' : '')})) : c.label)))),
      el('tbody', {}, sorted.length ? sorted.map(r => el('tr', row(r), columns.map(c => el('td', {class: 'c-' + c.id}, c.cell(r))))) : el('tr', {}, el('td', {colspan: columns.length, class: 'none'}, empty)))));
  }
  return next => { rows = next; draw(); };
}
export const facts = pairs => el('dl', {class: 'facts'}, pairs.map(([label, value, inline]) => el('div', {class: inline ? 'inline' : null}, el('dt', {}, label + (inline ? ': ' : '')), el('dd', {}, value))));
export const historyList = entries => el('ol', {class: 'history'}, [...entries].reverse().map(h => el('li', {}, el('span', {}, ACTION[h.action] || h.action), el('time', {}, date(h.at)), h.note ? el('p', {}, h.note) : null)));
// A long text shows its first lines and opens on demand.
export function more(text) {
  const p = el('p', {class: 'clamp'}, text);
  if (text.length < 190) { p.className = 'message'; return p; }
  const button = el('button', {type: 'button', class: 'link', onclick: () => { const closed = p.classList.toggle('clamp'); button.textContent = closed ? 'Show more' : 'Show less'; }}, 'Show more');
  return [p, button];
}
export function menu(label, items) {
  return el('details', {class: 'menu'}, el('summary', {class: 'btn btn-line'}, label, el('i', {class: 'caret'})),
    el('ul', {}, items.map(([text, act]) => el('li', {}, el('button', {type: 'button', onclick: e => { e.target.closest('details').open = false; act(); }}, text)))));
}
// The view of one letter or document: its facts and history on the left, the page itself on the right.
export function viewer(ctx, {title, back, actions = [], extra = null, details, history, preview}) {
  const left = el('div', {class: 'viewer-left', tabindex: '0'}, details);
  const tab = (label, node) => el('button', {type: 'button', role: 'tab', 'aria-selected': String(node === details), onclick: e => {
    for (const t of e.target.parentNode.children) t.setAttribute('aria-selected', String(t === e.target)); left.replaceChildren(node);
  }}, label);
  return el('section', {class: 'viewer', role: 'region', 'aria-label': title},
    el('header', {}, el('h2', {}, title), el('a', {href: back, class: 'x', 'aria-label': 'Close'}, '×')),
    el('div', {class: 'viewer-bar'}, el('div', {class: 'tabs', role: 'tablist'}, tab('Details', details), tab('History', history)), el('div', {class: 'viewer-actions'}, extra, actions.length ? menu('Other Options', actions) : null)),
    left, el('div', {class: 'viewer-right'}, preview));
}
