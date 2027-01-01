/*
 * Callouts, badges and outside links as the settings pages show them.
 *
 *   callout({type, title, text, actions, className})  type is info (default), warning,
 *     danger or success; text is a string or nodes; actions are buttons under the text.
 *   badge(text, variant)  a small status badge; variant is brand, success, warning or
 *     danger, or nothing for the grey badge.
 *   outsideLink(label, {iconName, reason})  a link the web vault points at an outside
 *     site; a click says that it is not available here, and why.
 *   helpLink(label, reason)  the same for a question-mark link beside a label.
 *   OUTSIDE  the reason those links give.
 */
import {h} from '../core/dom.js';
import {notHere} from './unavailable.js';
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

// The reason stays out of the row, because these links sit inside running text; the dialog gives it.
export function outsideLink(label, {iconName, reason = OUTSIDE} = {}) {
  return notHere(h('button', {type:'button', class:'link-button'}, iconName && icon(iconName), h('span', {}, label)),
    {feature:'The page this link opens', reason, quiet:true});
}

export const helpLink = (label, reason = OUTSIDE) => notHere(iconButton('question-circle', label, {className:'help-link'}),
  {feature:'The page this link opens', reason, quiet:true});
