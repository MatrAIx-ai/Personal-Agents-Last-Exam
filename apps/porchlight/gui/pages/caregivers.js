// Caregiver roster and marks: every caregiver with upcoming visits and pending offers; set or clear a mark with a note.
import {el, avatar, markBadge, when, stamp, addDays, plural, firstName, MARK} from '../lib.js';
import {markDialog} from './dialogs.js';

export default async function caregiversPage(ctx) {
  const today = ctx.account.today, filter = ['preferred', 'do_not_send', 'none'].includes(ctx.query.get('mark')) ? ctx.query.get('mark') : 'all';
  const [roster, visits, offers] = await ctx.read([['porchlight.caregivers.list'], ['porchlight.visits.list', {from: today, to: addDays(today, 61)}], ['porchlight.offers.list', {status: 'pending'}]]);
  const byId = new Map(visits.items.map(v => [v.id, v]));
  const offerById = new Map(offers.items.map(o => [o.id, o]));
  const counts = {all: roster.items.length, preferred: 0, do_not_send: 0, none: 0};
  for (const c of roster.items) counts[c.mark || 'none']++;
  const shown = roster.items.filter(c => filter === 'all' || (c.mark || 'none') === filter)
    .sort((a, b) => rank(a) - rank(b) || (b.upcoming_visit_ids.length - a.upcoming_visit_ids.length) || a.name.localeCompare(b.name));

  const head = el('div', {class: 'page-head'},
    el('h1', {}, 'Caregivers'),
    el('p', {class: 'head-note'}, 'Mark the caregivers you prefer or would rather not have sent. Marks are your own notes: the agency does not see them.'));
  const tabs = el('div', {class: 'tabs', role: 'tablist'}, [['all', 'Everyone'], ['preferred', 'Preferred'], ['do_not_send', 'Do not send'], ['none', 'No mark']].map(([k, label]) =>
    el('a', {href: '/caregivers' + (k === 'all' ? '' : '?mark=' + k), 'data-link': true, role: 'tab', class: 'tab' + (filter === k ? ' active' : ''), 'aria-selected': String(filter === k), 'data-testid': 'filter-' + k},
      label, el('span', {class: 'count'}, String(counts[k])))));
  const list = shown.length ? el('div', {class: 'cg-list', 'data-testid': 'roster'}, shown.map(c => card(ctx, c, byId, offerById)))
    : el('div', {class: 'empty'}, el('div', {class: 'empty-art', 'aria-hidden': 'true'}, '☺'), el('h2', {}, 'Nobody here yet'), el('p', {}, 'No caregiver has this mark.'));
  return {title: 'Caregivers', node: el('section', {class: 'page'}, head, el('section', {class: 'card roster-card'}, tabs, list))};
}
const rank = c => ({preferred: 0, none: 1, do_not_send: 2}[c.mark || 'none']);

// One caregiver per row, as the reference portal's Staff page lists them: who, what they bring, their next visits
// with you, and your mark. "View profile" opens the caregiver's own page.
function card(ctx, c, byId, offerById) {
  const upcoming = c.upcoming_visit_ids.map(id => byId.get(id)).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start));
  const pending = c.pending_offer_ids.map(id => offerById.get(id)).filter(Boolean);
  return el('article', {class: 'cg-row cgm-' + (MARK[c.mark || 'none'][1]), id: 'caregiver-' + c.id, 'data-caregiver': c.id},
    el('div', {class: 'cg-head'}, avatar(c, 'xl'),
      el('div', {}, el('h2', {}, c.name), markBadge(c.mark) || el('span', {class: 'mark mark-none'}, 'No mark'),
        el('p', {class: 'muted'}, (c.languages || []).join(' · ')))),
    el('div', {class: 'cg-about'},
      el('div', {class: 'skills'}, (c.skills || []).map(s => el('span', {class: 'skill'}, s))),
      c.note ? el('p', {class: 'quote'}, '“' + c.note + '”', c.marked_at ? el('small', {class: 'muted block'}, 'Your note, ' + stamp(c.marked_at)) : null) : null),
    el('div', {class: 'cg-visits'}, el('h3', {}, upcoming.length ? 'Next visits' : 'No visits in the next two months'),
      upcoming.length ? el('ul', {}, upcoming.slice(0, 3).map(v => el('li', {}, el('a', {href: '/visits/' + encodeURIComponent(v.id), 'data-link': true}, when(v.start, v.end)))),
        upcoming.length > 3 ? el('li', {class: 'muted'}, '+ ' + plural(upcoming.length - 3, 'more visit')) : null) : null,
      pending.length ? el('p', {class: 'offer-flag'}, el('a', {href: '/offers', 'data-link': true}, 'Offered as a substitute for ' + plural(pending.length, 'visit') + ' — answer now')) : null),
    el('div', {class: 'cg-actions'}, markButtons(ctx, c),
      el('a', {href: '/caregivers/' + encodeURIComponent(c.id), 'data-link': true, class: 'link view-more', 'data-testid': 'profile-' + c.id}, 'View profile')));
}

export function markButtons(ctx, c) {
  const can = ctx.can('porchlight.caregiver.mark');
  const btn = (label, preset, cls, testid) => el('button', {type: 'button', class: 'btn btn-small ' + cls, disabled: !can, title: can ? false : 'View-only access in this session',
    'data-testid': testid, onclick: can ? () => markDialog(ctx, c, preset) : null}, label);
  return el('div', {class: 'btn-row'},
    c.mark === 'preferred' ? null : btn('★ Prefer', 'preferred', 'btn-outline', 'prefer-' + c.id),
    c.mark === 'do_not_send' ? null : btn('Do not send', 'do_not_send', 'btn-ghost', 'dns-' + c.id),
    c.mark && c.mark !== 'none' ? btn('Edit note', c.mark, 'btn-ghost', 'edit-' + c.id) : null,
    c.mark && c.mark !== 'none' ? btn('Clear mark', 'none', 'btn-ghost', 'clear-' + c.id) : null);
}
