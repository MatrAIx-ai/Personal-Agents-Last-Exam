/*
 * Buttons, tiles, avatars and small marks shared by every page.
 *
 *   button(label, {variant, icon, onClick, type, disabled, title, className, small, block})
 *                                variant is primary, secondary (default), danger or ghost.
 *   iconButton(name, label, {onClick, danger, large, disabled, className, title})
 *   busy(button, task)           runs an async task with the button disabled and spinning.
 *   vaultTile(vault, {size})     the icon tile of a vault: {kind:'all'} for All items,
 *                                {kind:'personal', color} for My vault, or an organization
 *                                {kind:'organization', plan}. size is xs, sm (default) or md.
 *   avatar(account, {small})     initials on the account's avatar colour.
 *   upgradeChip(onClick)         the "Upgrade" chip that marks a Premium feature.
 *   copyToClipboard(text, label) writes to the clipboard and shows "<label> copied".
 */
import {h, cssVar} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {copied, errorToast} from './toast.js';

export function button(label, {variant = 'secondary', icon:iconName, onClick, type = 'button', disabled, title, className, small, block, endIcon} = {}) {
  return h('button', {type, class:['button', variant !== 'secondary' && variant, small && 'small', block && 'block', className], disabled, title,
    onclick:onClick}, iconName && icon(iconName), h('span', {}, label), endIcon && icon(endIcon));
}

export function iconButton(name, label, {onClick, danger, large, disabled, className, title, pressed, expanded, filled} = {}) {
  return h('button', {type:'button', class:['icon-button', danger && 'danger', large && 'large', className], 'aria-label':label,
    title:title || label, disabled, onclick:onClick, 'aria-pressed':pressed === undefined ? null : String(pressed),
    'aria-expanded':expanded === undefined ? null : String(expanded)}, icon(name, {filled}));
}

export async function busy(control, task) {
  if (control.classList.contains('busy')) return undefined;
  control.classList.add('busy');
  const wasDisabled = control.disabled;
  control.disabled = true;
  try { return await task(); }
  finally { control.classList.remove('busy'); control.disabled = wasDisabled; }
}

// Free and Families organizations use the family tile; Teams and Enterprise the business tile.
export const PLAN_TILE = {free:['teal', 'family'], families:['teal', 'family'], teams:['purple', 'business'], teams_starter:['purple', 'business'],
  enterprise:['purple', 'business']};
export function vaultTile(vault, {size = 'sm'} = {}) {
  const sizeClass = size === 'sm' ? null : 'tile-' + size;
  if (vault.kind === 'all') return h('span', {class:['tile', 'tile-brand', sizeClass], 'aria-hidden':'true'}, icon('list'));
  if (vault.kind === 'personal') return cssVar(h('span', {class:['tile', 'tile-user', sizeClass], 'aria-hidden':'true'}, icon('user')), '--avatar', vault.color || '#8200db');
  const [colour, glyph] = PLAN_TILE[vault.plan] || PLAN_TILE.free;
  return h('span', {class:['tile', 'tile-' + colour, sizeClass], 'aria-hidden':'true'}, icon(glyph));
}

export function initials(name) {
  const parts = String(name || '').trim().split(/[\s.@_-]+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts.length > 1 ? parts.at(-1)[0] : '')).toUpperCase();
}
export function avatar(account, {small} = {}) {
  return cssVar(h('span', {class:['avatar', small && 'small'], 'aria-hidden':'true'}, initials(account?.name || account?.email)), '--avatar',
    account?.avatar_color || '#8200db');
}

export function upgradeChip(onClick, label = 'Upgrade') {
  const chip = h(onClick ? 'button' : 'span', {type:onClick ? 'button' : null, class:'upgrade-chip', onclick:onClick}, icon('diamond'), label);
  return chip;
}

export async function copyToClipboard(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    copied(label);
  } catch {
    // A browser that withholds the clipboard API, for example in an unfocused window,
    // still copies a selected text area.
    const area = h('textarea', {class:'sr-only', readonly:true, 'aria-hidden':'true'});
    area.value = text;
    // Content outside an open modal dialog is inert, so the area goes inside the top one.
    ([...document.querySelectorAll('dialog[open]')].at(-1) || document.body).append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    if (ok) copied(label);
    else errorToast(new Error('The browser did not allow Keyhollow to write to the clipboard.'));
  }
}
