/*
 * Empty states: an illustration, a title, a line of text and an optional action,
 * as the web vault shows them when a table has no rows.
 *
 *   emptyState({illustration, title, text, actions})
 *     illustration is one of vault, search, trash, folder, shared-folder, business,
 *     archive, send, report or lock (Keyhollow's own drawings).
 */
import {h} from '../core/dom.js';
import {icon} from '../core/icons.js';

const PICTURES = {vault:'lock', search:'search', trash:'trash', folder:'folder', 'shared-folder':'shared-folder', business:'business',
  archive:'archive', send:'send', report:'file-text', lock:'lock', key:'key', user:'user'};

export function emptyState({illustration = 'vault', title, text, actions = []}) {
  return h('div', {class:'empty-state'},
    h('div', {class:'illustration', 'aria-hidden':'true'}, icon(PICTURES[illustration] || 'lock')),
    h('h2', {}, title), text && h('p', {}, text),
    [actions].flat().filter(Boolean).length ? h('div', {class:'actions'}, actions) : null);
}
