import {read} from './api.js';
import {el, icon, link, emptyState} from './ui.js';
import {plural, readableText, statementName, NOTICE_KINDS} from './format.js';
import {subnav} from './account.js';

const PAGE = 20;
const ROUTES = {transaction: '/activity/', statement: '/statements/', payment: '/payments/', dispute: '/disputes/'};

export async function notificationsPage(ctx) {
  const {clock, query} = ctx;
  const [notes, statements] = await Promise.all([read('notifications.list'), read('statements.list')]);
  const kind = NOTICE_KINDS[query.get('kind')] ? query.get('kind') : '';
  const names = Object.fromEntries(statements.items.map(s => [s.id, statementName(clock, s)]));
  const all = notes.items.filter(n => !kind || n.kind === kind).slice().reverse();
  const limit = Math.max(PAGE, Math.floor(Number(query.get('show')) / PAGE) * PAGE || PAGE), items = all.slice(0, limit);
  const more = '/notifications?' + (kind ? 'kind=' + encodeURIComponent(kind) + '&' : '') + 'show=' + (limit + PAGE);
  const kinds = [...new Set(notes.items.map(n => n.kind))].filter(k => NOTICE_KINDS[k]);
  const node = el('section', {class: 'page notes-page'},
    el('div', {class: 'row-between page-head'}, el('h1', {class: 'page-title'}, 'Notices and alerts'),
      el('label', {class: 'field inline'}, el('span', {}, 'Show'), el('select', {name: 'kind', onchange: e => ctx.navigate('/notifications' + (e.target.value ? '?kind=' + encodeURIComponent(e.target.value) : ''))},
        el('option', {value: ''}, 'All notices'), kinds.map(k => el('option', {value: k, selected: k === kind ? true : null}, NOTICE_KINDS[k][0]))))),
    el('p', {class: 'small muted', 'data-count': all.length}, (items.length < all.length ? 'Showing ' + items.length + ' of ' + plural(all.length, 'notice') : plural(all.length, 'notice')) + ', newest first.'),
    items.length ? el('ul', {class: 'notes'}, items.map(n => {
      const [label, pic] = NOTICE_KINDS[n.kind] || ['Notice', 'bell'], href = ROUTES[n.object_type] ? ROUTES[n.object_type] + encodeURIComponent(n.object_id) : null;
      return el('li', {class: 'note', 'data-notice': n.id},
        el('span', {class: 'note-icon', 'aria-hidden': 'true'}, icon(pic)),
        el('div', {class: 'grow'}, el('div', {class: 'row-between'}, el('span', {class: 'strong'}, href ? link(href, readableText(n.title, {statements: names})) : readableText(n.title, {statements: names})), el('span', {class: 'small muted'}, clock.dateTime(n.at))),
          el('p', {class: 'small'}, readableText(n.text, {statements: names})),
          el('span', {class: 'small muted'}, label, n.email_stored ? ' · Also sent by email' : '')));
    })) : emptyState('bell', kind ? 'No notices of this kind.' : 'No notices yet.'),
    items.length < all.length ? el('p', {class: 'show-more'}, link(more, 'Show more notices')) : null);
  return {title: 'Notices and alerts', band: subnav('notifications'), node};
}
