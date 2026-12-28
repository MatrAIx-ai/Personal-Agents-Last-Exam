/*
 * Toasts in the top right corner, as the web vault shows them after an action.
 *
 *   toast(message, {variant, title})  variant is success (default), error, warning or info.
 *   errorToast(error)                 the web vault's error toast: "An error has occurred."
 *                                     above the error's words.
 *   copied(label)                     "<label> copied", after a copy button.
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';

const ICON = {success:'check-circle', error:'error', warning:'warning', info:'info'};

export function toast(message, {variant = 'success', title} = {}) {
  const host = document.getElementById('toasts');
  if (!host) return;
  const node = h('div', {class:['toast', 'toast-' + variant], role:variant === 'error' ? 'alert' : 'status'},
    icon(ICON[variant]),
    h('div', {class:'toast-body'}, title && h('p', {class:'toast-title'}, title), h('p', {}, message)),
    h('button', {type:'button', class:'icon-button', 'aria-label':'Close', onclick:() => { node.remove(); if (!host.children.length) host.hidePopover?.(); }}, icon('close')));
  host.append(node);
  // The host is a manual popover, shown again for each toast so it sits above any open modal dialog.
  if (host.showPopover) { if (host.matches(':popover-open')) host.hidePopover(); host.showPopover(); }
  setTimeout(() => { node.remove(); if (!host.children.length && host.matches?.(':popover-open')) host.hidePopover(); }, variant === 'error' ? 9000 : 5000);
}

export const errorToast = error => toast(error?.message || String(error), {variant:'error', title:'An error has occurred.'});
export const copied = label => toast(label + ' copied');
