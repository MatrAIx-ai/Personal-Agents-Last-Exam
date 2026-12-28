/*
 * The Admin Console's access selector: an optional "Permission" select for rows added
 * next, a multi-select whose ticked options move into the table when it closes, and
 * the table of chosen rows, each with its own permission and a remove button. The
 * member, group, invite and "Assign access" dialogs use it.
 *
 *   accessSelector({options, rows, permission, selectLabel, columns, emptyText, hint,
 *                   readOnly, defaultLevel, onChange})
 *     options  [{key, label, sub, icon, badge}] everything that may be added.
 *     rows     [{key, label, sub, icon, badge, level, note, locked}] the starting rows.
 *              A locked row is muted, shows its permission as text and cannot be removed.
 *     permission  true to show the permission column and the default "Permission" select.
 *     columns  the table headings, for example ['Shared folder', 'Permission', 'Group'].
 *   Returns {el, rows(), editable()}: rows() is every row with its level; editable()
 *   leaves out locked rows, which the dialogs do not send.
 *   LEVELS  the five permission levels, in the selector's order.
 */
import {h, clear, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {iconButton} from './controls.js';
import {formField, selectBox} from './forms.js';
import {openPopover, closeMenu} from './menu.js';

export const LEVELS = [['view_hidden', 'View items, hidden passwords'], ['view', 'View items'], ['edit_hidden', 'Edit items, hidden passwords'],
  ['edit', 'Edit items'], ['manage', 'Manage']];
export const levelLabel = value => LEVELS.find(l => l[0] === value)?.[1] ?? 'No access';
const byLabel = (a, b) => a.label.localeCompare(b.label, 'en', {sensitivity:'base'});

export function accessSelector({options = [], rows = [], permission = false, selectLabel, columns, emptyText, hint, readOnly = false, defaultLevel = 'view',
  onChange, order = byLabel}) {
  let current = rows.map(r => ({...r}));
  const level = selectBox({options:LEVELS.map(([value, label]) => ({value, label})), value:defaultLevel, disabled:readOnly});
  const trigger = h('button', {type:'button', class:'multi-select', 'aria-haspopup':'dialog', 'aria-expanded':'false', 'aria-label':selectLabel, disabled:readOnly || null},
    h('span', {class:'multi-select-text'}, '-- Type to filter --'), icon('angle-down'));
  const field = formField({label:selectLabel, control:trigger, hint});
  const fields = readOnly ? null : h('div', {class:'field-row access-fields'}, permission ? formField({label:'Permission', control:level.box}).el : null, field.el);
  const table = h('table', {class:'table access-table', 'aria-label':columns[0]});
  const el = h('div', {class:'access-selector'}, fields, h('div', {class:'access-table-wrap'}, table));

  function available() {
    const taken = new Set(current.map(r => r.key));
    return options.filter(o => !taken.has(o.key)).sort(byLabel);
  }
  function draw() {
    const head = h('tr', {}, columns.map(c => h('th', {scope:'col'}, c)), readOnly ? null : h('th', {scope:'col', class:'col-remove'}, h('span', {class:'sr-only'}, 'Remove')));
    const sorted = [...current].sort(order);
    const body = sorted.length ? sorted.map(row => {
      const cells = [h('td', {}, h('div', {class:'access-name'}, icon(row.icon || 'user'), h('div', {class:'access-name-text'},
        h('span', {class:'access-label'}, row.label, row.badge ? h('span', {class:'badge'}, row.badge) : null),
        row.sub ? h('small', {class:'muted'}, row.sub) : null)))];
      if (permission) {
        if (readOnly || row.locked) cells.push(h('td', {class:'muted'}, levelLabel(row.level)));
        else {
          const choice = selectBox({options:LEVELS.map(([value, label]) => ({value, label})), value:row.level, onChange:() => { row.level = choice.select.value; onChange?.(); }});
          choice.select.setAttribute('aria-label', 'Permission for ' + row.label);
          cells.push(h('td', {}, choice.box));
        }
      }
      for (const extra of columns.slice(permission ? 2 : 1)) cells.push(h('td', {class:'muted'}, row.note?.[extra] ?? ''));
      if (!readOnly) cells.push(h('td', {class:'col-remove'}, row.locked ? null : iconButton('close', 'Remove ' + row.label, {onClick:() => {
        current = current.filter(r => r !== row); draw(); onChange?.();
      }})));
      return h('tr', {class:row.locked && 'locked'}, cells);
    }) : [h('tr', {}, h('td', {colspan:String(columns.length + (readOnly ? 0 : 1)), class:'muted'}, emptyText))];
    clear(table, h('thead', {}, head), h('tbody', {}, body));
  }

  // The options popover: typing filters, ticks are kept until it closes, then move into the table.
  trigger.addEventListener('click', () => {
    const ticked = new Set();
    const search = h('input', {type:'search', placeholder:'-- Type to filter --', 'aria-label':selectLabel});
    const list = h('div', {class:'menu-options', role:'group', 'aria-label':selectLabel});
    const listId = uniqueId('options');
    list.id = listId;
    const drawList = () => {
      const term = search.value.trim().toLowerCase();
      const shown = available().filter(o => !term || o.label.toLowerCase().includes(term) || (o.sub || '').toLowerCase().includes(term));
      clear(list, shown.length ? shown.map(o => {
        const box = h('input', {type:'checkbox', class:'checkbox small', checked:ticked.has(o.key)});
        box.addEventListener('change', () => { if (box.checked) ticked.add(o.key); else ticked.delete(o.key); });
        return h('label', {class:'check-option'}, box, icon(o.icon || 'user'), h('span', {class:'menu-label'}, o.label, o.sub ? h('span', {class:'menu-desc'}, o.sub) : null));
      }) : h('div', {class:'menu-result'}, 'No items found'));
    };
    search.addEventListener('input', drawList);
    // Escape discards the ticks, as the web vault's multi-select does. This listener is
    // added before the popover's own, so it runs before the popover closes.
    const discard = event => { if (event.key === 'Escape') ticked.clear(); };
    document.addEventListener('keydown', discard, true);
    drawList();
    openPopover(trigger, [h('div', {class:'menu-search'}, search), list], {label:selectLabel, className:'access-popover', onClose:() => {
      document.removeEventListener('keydown', discard, true);
      if (!ticked.size) return;
      for (const o of options.filter(x => ticked.has(x.key))) current.push({...o, level:level.select.value});
      draw();
      onChange?.();
    }});
  });
  draw();
  return {el, rows:() => current.map(r => ({...r})), editable:() => current.filter(r => !r.locked).map(r => ({...r})), close:closeMenu};
}
