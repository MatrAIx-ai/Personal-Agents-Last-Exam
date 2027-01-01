/*
 * Modal dialogs and drawers, built on the native <dialog> element, which traps focus
 * and closes on Escape.
 *
 *   openDialog({title, subtitle, size, alt, body, footer, headerEnd, onClose, className})
 *     size is small, default or large; alt gives the grey body the item dialog uses.
 *     Returns {el, body, footer, header, close(value), setTitle(text), setSubtitle(text)}.
 *     onClose(value) runs once, however the dialog closes.
 *   simpleDialog({title, text, type, buttons})  the web vault's small centred dialog with
 *     an icon. buttons: [{label, value, variant}]. Resolves to the chosen value, or null.
 *   confirm({title, text, accept, cancel, danger, type})  resolves to true or false.
 *     The defaults are "Yes" and "No", as the web vault's simple dialogs use.
 *   openDrawer({title, body, footer, onClose})  a panel on the right side of the page, which
 *     narrows the main column instead of dimming it, as the web vault's drawer does.
 *   closeOverlays()  closes every open dialog, drawer, menu and popover. Each closes as its
 *     own Close button would close it, without asking to discard edits.
 */
import {h, append, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {button, iconButton} from './controls.js';
import {closeMenu} from './menu.js';

export function openDialog({title, subtitle, size = 'default', alt = false, body = [], footer = [], headerEnd, onClose, className, label} = {}) {
  const titleId = uniqueId('dialog-title');
  const titleText = h('span', {class:'dialog-title-text'}, title);
  const subtitleNode = h('span', {class:'dialog-subtitle', hidden:!subtitle}, subtitle || '');
  const el = h('dialog', {class:['dialog', 'dialog-' + size, alt && 'dialog-alt', className], 'aria-labelledby':titleId, 'aria-label':label});
  const header = h('header', {class:'dialog-header'}, h('h2', {id:titleId}, titleText, subtitleNode), headerEnd,
    iconButton('close', 'Close', {large:true, onClick:() => close(null)}));
  const bodyNode = append(h('div', {class:'dialog-body'}), [body]);
  const footerNode = append(h('footer', {class:'dialog-footer'}), [footer]);
  el.append(header, bodyNode, footerNode);
  let closed = false, result = null;
  function close(value = null) {
    result = value;
    if (el.open) el.close();
  }
  el.addEventListener('cancel', () => { result = null; });
  el.addEventListener('close', () => {
    if (closed) return;
    closed = true;
    el.remove();
    onClose?.(result);
  });
  document.body.append(el);
  el.showModal();
  const first = bodyNode.querySelector('input:not([type=hidden]):not([readonly]):not(:disabled), select:not(:disabled), textarea:not([readonly])');
  (first || header.querySelector('h2')).focus?.();
  return {el, header, body:bodyNode, footer:footerNode, close, setTitle:text => { titleText.textContent = text; },
    setSubtitle:text => { subtitleNode.textContent = text || ''; subtitleNode.hidden = !text; }};
}

const SIMPLE_ICON = {warning:'warning', danger:'error', info:'info', success:'check-circle'};
export function simpleDialog({title, text, type = 'warning', buttons}) {
  return new Promise(resolve => {
    const titleId = uniqueId('dialog-title');
    const el = h('dialog', {class:'dialog dialog-simple', 'aria-labelledby':titleId, role:'alertdialog'});
    let value = null;
    const footer = h('footer', {class:'dialog-footer'}, buttons.map(b => button(b.label, {variant:b.variant || 'secondary',
      onClick:() => { value = b.value; el.close(); }})));
    el.append(h('div', {class:'simple-body'},
      type && h('div', {class:['simple-icon', type]}, icon(SIMPLE_ICON[type] || 'info')),
      h('h2', {id:titleId}, title),
      text && h('div', {class:'simple-text'}, text)), footer);
    el.addEventListener('close', () => { el.remove(); resolve(value); });
    document.body.append(el);
    el.showModal();
    footer.querySelector('button')?.focus();
  });
}

export async function confirm({title, text, accept = 'Yes', cancel = 'No', danger = false, type = danger ? 'danger' : 'warning'}) {
  const value = await simpleDialog({title, text, type, buttons:[{label:accept, value:true, variant:danger ? 'danger' : 'primary'}, {label:cancel, value:false}]});
  return value === true;
}

export function openDrawer({title, body = [], footer = [], onClose}) {
  const titleId = uniqueId('drawer-title');
  const el = h('dialog', {class:'drawer', 'aria-labelledby':titleId});
  const bodyNode = append(h('div', {class:'dialog-body'}), [body]);
  const footerNode = append(h('footer', {class:'dialog-footer'}), [footer]);
  el.append(h('header', {class:'dialog-header'}, h('h2', {id:titleId}, title), iconButton('close', 'Close', {large:true, onClick:() => el.close()})),
    bodyNode, footerNode);
  el.addEventListener('close', () => { el.remove(); document.body.classList.remove('drawer-open'); onClose?.(); });
  document.body.append(el);
  document.body.classList.add('drawer-open');
  el.showModal();
  return {el, body:bodyNode, footer:footerNode, close:() => el.close()};
}

// The router runs this when the page changes and on Back and Forward, as the web vault's
// dialogs close on navigation; otherwise a dialog would stay on top of another page.
export function closeOverlays() {
  closeMenu();
  for (const el of document.querySelectorAll('dialog[open]')) el.close();
}
