/*
 * Pop-up menus: the row options menu, the New menu, the account menu and the
 * product switcher. One menu is open at a time.
 *
 *   openMenu(anchor, entries, {label, align, at, className, onClose})
 *     anchor   the button that opened it; it gets aria-expanded and keeps focus after.
 *     entries  [{label, icon, onSelect, danger, disabled, reason, description, check,
 *               chip, count}] plus {divider:true} and {header: node or text}.
 *              reason is shown as the tooltip of a disabled entry, or of an entry
 *              that explains why its feature is not available.
 *     align    "start" or "end" (default) against the anchor; at = {x, y} opens it at
 *              a point instead, as a right click on a table row does.
 *   openPopover(anchor, content, {label, className, onClose})  the same surface with
 *     any content, used by the filter chips. Both return {el, close()}.
 *   closeMenu()  closes whichever is open.
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';

let open = null;

export function closeMenu() {
  if (!open) return;
  const {el, anchor, cleanup, onClose} = open;
  open = null;
  cleanup();
  el.remove();
  anchor?.setAttribute('aria-expanded', 'false');
  onClose?.();
}

function place(el, anchor, {align = 'end', at} = {}) {
  const box = at ? {left:at.x, right:at.x, top:at.y, bottom:at.y} : anchor.getBoundingClientRect();
  const width = el.offsetWidth, height = el.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  let left = at ? box.left : align === 'start' ? box.left : box.right - width;
  left = Math.max(8, Math.min(left, vw - width - 8));
  let top = box.bottom + 4;
  if (top + height > vh - 8 && box.top - height - 4 > 8) top = box.top - height - 4;
  top = Math.max(8, Math.min(top, vh - height - 8));
  // Positions change with the anchor, so they are set through the CSS object model.
  el.style.left = left + 'px';
  el.style.top = top + 'px';
}

function mount(anchor, el, options) {
  closeMenu();
  // A menu opened from inside a modal dialog must sit in that dialog, because the rest of the page is inert.
  const host = anchor?.closest?.('dialog[open]') || document.body;
  host.append(el);
  place(el, anchor, options);
  anchor?.setAttribute('aria-expanded', 'true');
  const outside = event => { if (!el.contains(event.target) && !anchor?.contains(event.target)) closeMenu(); };
  const key = event => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeMenu(); anchor?.focus(); }
    else if (event.key === 'Tab' && options.closeOnTab !== false) closeMenu();
  };
  // The web vault's menus follow their button when the window resizes, instead of closing.
  const reflow = () => place(el, anchor, options);
  document.addEventListener('mousedown', outside, true);
  document.addEventListener('keydown', key, true);
  window.addEventListener('resize', reflow);
  open = {el, anchor, onClose:options.onClose, cleanup:() => {
    document.removeEventListener('mousedown', outside, true);
    document.removeEventListener('keydown', key, true);
    window.removeEventListener('resize', reflow);
  }};
  return {el, close:closeMenu};
}

export function openMenu(anchor, entries, options = {}) {
  const el = h('div', {class:['menu', options.className], role:'menu', 'aria-label':options.label});
  for (const entry of entries.filter(Boolean)) {
    if (entry.divider) { el.append(h('div', {class:'menu-divider', role:'separator'})); continue; }
    if (entry.header) { el.append(h('div', {class:'menu-header'}, entry.header)); continue; }
    const item = h('button', {type:'button', role:'menuitem', class:['menu-item', entry.danger && 'danger', entry.active && 'active'],
      disabled:entry.disabled, title:entry.reason || entry.title, 'aria-description':entry.reason,
      onclick:() => { closeMenu(); entry.onSelect?.(); }},
      entry.check !== undefined && icon('check', {className:'check' + (entry.check ? '' : ' off')}),
      entry.icon && icon(entry.icon, {filled:entry.filled}),
      h('span', {class:'menu-label'}, entry.label, entry.description && h('span', {class:'menu-desc'}, entry.description)),
      entry.count !== undefined && h('span', {class:'menu-count'}, entry.count),
      entry.chip, entry.end && icon(entry.end));
    el.append(item);
  }
  el.addEventListener('keydown', event => {
    const items = [...el.querySelectorAll('.menu-item:not(:disabled)')];
    const index = items.indexOf(document.activeElement);
    const move = to => { event.preventDefault(); items[(to + items.length) % items.length]?.focus(); };
    if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(items.length - 1);
  });
  const handle = mount(anchor, el, options);
  el.querySelector('.menu-item:not(:disabled)')?.focus();
  return handle;
}

export function openPopover(anchor, content, options = {}) {
  const el = h('div', {class:['menu', 'popover', options.className], role:'dialog', 'aria-label':options.label}, content);
  const handle = mount(anchor, el, {...options, closeOnTab:false});
  el.querySelector('input, button')?.focus();
  return handle;
}

