/*
 * Callouts, badges and outside links as the settings pages show them.
 *
 *   callout({type, title, text, actions, className})  type is info (default), warning,
 *     danger or success; text is a string or nodes; actions are buttons under the text.
 *   badge(text, variant)  a small status badge; variant is brand, success, warning or
 *     danger, or nothing for the grey badge.
 *   outsideLink(label, {iconName, reason})  a link the web vault points at an outside
 *     site, kept visible and disabled with its reason.
 *   helpLink(label, reason)  the same for a question-mark link beside a label.
 *   OUTSIDE  the reason those links give.
 */
import {h, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {iconButton} from './controls.js';

const ICON = {info:'info', warning:'warning', danger:'error', success:'check-circle'};
export const OUTSIDE = 'This link opens a page on an outside site, and Keyhollow runs without outside sites.';

export function callout({type = 'info', title, text, actions = [], className} = {}) {
  const buttons = [actions].flat().filter(Boolean);
  return h('div', {class:['callout', type, className]}, icon(ICON[type] || 'info'),
    h('div', {class:'callout-body'}, title && h('p', {class:'callout-title'}, title), text && h('div', {class:'callout-text'}, text),
      buttons.length ? h('div', {class:'callout-actions'}, buttons) : null));
}

export const badge = (text, variant) => h('span', {class:['badge', variant]}, text);

export function outsideLink(label, {iconName, reason = OUTSIDE} = {}) {
  return withReason(h('button', {type:'button', class:'link-button'}, iconName && icon(iconName), h('span', {}, label)), reason);
}

export const helpLink = (label, reason = OUTSIDE) => withReason(iconButton('question-circle', label, {className:'help-link'}), reason);
