import {read} from './api.js';
import {el, icon, link, notice, emptyState} from './ui.js';
import {NOTICE_KINDS, COVERAGES, claimNumber, readableText} from './format.js';

export async function notificationsPage(ctx) {
  const claims = (await read('claims.list')).items, chosen = ctx.query.get('claim') || '';
  const known = !chosen || claims.some(c => c.id === chosen);
  const items = [...(await read('notifications.list', known && chosen ? {id: chosen} : {})).items].reverse();
  const lines = {};
  for (const id of new Set(items.filter(n => n.kind === 'dispute.decided').map(n => n.claim_id))) {
    for (const e of (await read('claims.get', {id})).claim.estimates) for (const l of e.lines) lines[id + '/' + l.id] = l.text;
  }
  const select = el('select', {id: 'notice-claim'}, el('option', {value: ''}, 'All claims'),
    [...claims].reverse().map(c => el('option', {value: c.id, selected: c.id === chosen}, 'Claim ' + claimNumber(c.id) + ', ' + COVERAGES[c.coverage].name)));
  select.addEventListener('change', () => ctx.navigate(select.value ? '/notifications?claim=' + select.value : '/notifications'));
  let lastDay = '';
  const list = items.length ? el('ol', {class: 'notices'}, items.map(n => {
    const [kind, pic] = NOTICE_KINDS[n.kind] || ['Update', 'bell'], day = ctx.clock.dayOf(n.at), head = day !== lastDay;
    lastDay = day;
    return [head ? el('li', {class: 'notice-day'}, ctx.clock.long(n.at)) : null,
      el('li', {class: 'notice-item', 'data-notice': n.id}, el('span', {class: 'notice-icon', 'aria-hidden': 'true'}, icon(pic)),
        el('div', {class: 'grow'}, el('p', {class: 'notice-kind'}, kind + ' · ' + ctx.clock.time(n.at) + (n.emailed ? ' · also sent by email' : '')),
          el('h2', {}, readableText(n.title, {lines})), el('p', {}, readableText(n.text, {lines})),
          link('/claims/' + n.claim_id, 'Open claim ' + claimNumber(n.claim_id))))];
  })) : emptyState(el('span', {class: 'empty-doc'}, icon('bell')), chosen && known ? 'No notifications for this claim yet.' : 'No notifications yet.');
  const node = el('div', {class: 'page'},
    el('div', {class: 'block-head'}, el('h1', {}, 'Notifications'), el('div', {class: 'inline-field'}, el('label', {for: 'notice-claim'}, 'Show'), select)),
    !known ? notice('info', 'That claim is not one of yours, so every notification is shown.') : null,
    el('p', {class: 'muted'}, 'Messages from Alderbrook Mutual about your claims, newest first.'),
    list);
  return {title: 'Notifications', node};
}
