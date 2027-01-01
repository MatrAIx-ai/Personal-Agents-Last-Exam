/*
 * The web vault's table: sortable headings, a checkbox per row and a header checkbox
 * that selects every row shown, rows that open on click and a menu on right click.
 *
 *   dataTable({columns, rows, rowKey, sort, onSort, selection, onOpen, onContextMenu, label})
 *     columns    [{key, label, className, sortable, align:'end', render(row) -> node}].
 *                A column's className (col-name, col-vault...) sets its width and which
 *                columns narrow screens hide.
 *     sort       {key, direction:'asc'|'desc'}; onSort(key) is called when a heading is pressed.
 *     selection  {selected:Set of keys, selectable(row), onChange(set), max} or null.
 *     onOpen(row)              a plain click on a row outside its controls.
 *     onContextMenu(row, ev)   a right click on a row.
 *   Returns {el, update(rows)}; update keeps the heading and redraws the rows.
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';

const INTERACTIVE = 'a, button, input, label, select, textarea, [role=menuitem]';

export function dataTable({columns, rows = [], rowKey = r => r.id, sort, onSort, selection, onOpen, onContextMenu, label}) {
  const max = selection?.max ?? 500;
  const headCheck = selection ? h('input', {type:'checkbox', class:'checkbox', 'aria-label':'Select all rows'}) : null;
  const head = h('tr', {}, selection && h('th', {class:'col-select', scope:'col'}, headCheck),
    columns.map(col => {
      const active = sort?.key === col.key;
      const ariaSort = col.sortable ? (active ? (sort.direction === 'desc' ? 'descending' : 'ascending') : 'none') : null;
      const content = col.sortable ? h('button', {type:'button', class:'sort-button', 'aria-pressed':String(active), onclick:() => onSort?.(col.key)},
        col.label, icon(active && sort.direction === 'desc' ? 'arrow-down' : 'arrow-up')) : col.label;
      return h('th', {scope:'col', class:[col.className, col.align === 'end' && 'align-end'], 'aria-sort':ariaSort}, content);
    }));
  const body = h('tbody');
  const el = h('table', {class:['table', 'cols-' + (columns.length + (selection ? 1 : 0))], 'aria-label':label}, h('thead', {}, head), body);
  let current = [];

  const selectable = row => !selection?.selectable || selection.selectable(row);
  function syncHead() {
    if (!headCheck) return;
    const keys = current.filter(selectable).map(rowKey);
    const chosen = keys.filter(k => selection.selected.has(k)).length;
    headCheck.checked = keys.length > 0 && chosen === keys.length;
    headCheck.indeterminate = chosen > 0 && chosen < keys.length;
    headCheck.disabled = keys.length === 0;
    for (const box of body.querySelectorAll('input[data-row-check]')) {
      box.disabled = !box.checked && (selection.selected.size >= max || box.dataset.selectable === 'false');
    }
  }
  headCheck?.addEventListener('change', () => {
    const keys = current.filter(selectable).map(rowKey);
    const next = new Set(selection.selected);
    if (headCheck.checked) for (const k of keys) { if (next.size >= max) break; next.add(k); }
    else for (const k of keys) next.delete(k);
    selection.onChange(next);
  });

  function rowNode(row) {
    const key = rowKey(row);
    const tr = h('tr', {class:[onOpen && 'clickable', selection?.selected.has(key) && 'selected'], 'data-key':key});
    if (selection) {
      const box = h('input', {type:'checkbox', class:'checkbox', 'aria-label':'Select row', 'data-row-check':'', checked:selection.selected.has(key),
        'data-selectable':String(selectable(row)), disabled:!selectable(row)});
      box.addEventListener('change', () => {
        const next = new Set(selection.selected);
        if (box.checked) next.add(key); else next.delete(key);
        selection.onChange(next);
      });
      tr.append(h('td', {class:'col-select'}, box));
    }
    for (const col of columns) tr.append(h('td', {class:[col.className, col.align === 'end' && 'align-end']}, col.render(row)));
    if (onOpen) tr.addEventListener('click', event => {
      if (event.button !== 0 || event.target.closest(INTERACTIVE) || String(window.getSelection()).length) return;
      onOpen(row);
    });
    if (onContextMenu) tr.addEventListener('contextmenu', event => { event.preventDefault(); onContextMenu(row, event); });
    return tr;
  }

  function update(next) {
    current = next;
    body.replaceChildren(...next.map(rowNode));
    syncHead();
  }
  update(rows);
  return {el, update, rows:() => current};
}
