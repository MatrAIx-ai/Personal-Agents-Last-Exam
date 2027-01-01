/*
 * Pieces every settings page shares: the header with the "Settings" breadcrumb, the
 * page column and its sections, and the money and plan wording of the billing pages.
 *
 *   settingsHeader(ctx, title, {tabs, crumbs, subtitle, actions})  the breadcrumbs
 *     "Settings" then title, with any crumbs between them, and an optional tab bar.
 *   column(children, {narrow})  the page column (56rem, or 32rem when narrow).
 *   section(title, children, {level, className, headEnd})  a titled block of a page.
 *   paragraph(text)  body text.
 *   dollars(cents)  "$19.80".
 *   ownsOrganization(account)  true when the account holder is a confirmed owner.
 */
import {h} from '../core/dom.js';
import {href} from '../core/router.js';

export function settingsHeader(ctx, title, {tabs, crumbs = [], subtitle, actions} = {}) {
  ctx.shell.header({breadcrumbs:[{label:'Settings', href:href('/settings'), icon:'cog'}, ...crumbs, {label:title}], tabs, subtitle, actions});
}

export const column = (children, {narrow = false, className} = {}) => h('div', {class:['st-page', narrow && 'narrow', className]}, children);

export function section(title, children, {level = 'h2', className, headEnd} = {}) {
  const head = title && (headEnd ? h('div', {class:'settings-section-head'}, h(level, {}, title), headEnd) : h(level, {class:'settings-section-title'}, title));
  return h('section', {class:['settings-section', className]}, head, children);
}

export const paragraph = (...text) => h('p', {class:'settings-text'}, text);
export const dollars = cents => '$' + (cents / 100).toFixed(2);
export const ownsOrganization = account => account.organizations.some(o => o.role === 'owner' && o.status === 'confirmed');
