// Substitute offers: open offers to answer and past offers, with the family's mark on each substitute.
import {el, avatar, chip, markBadge, OFFER_STATUS, VISIT_STATUS, hours, when, stamp, timeRange, localDate, dayNumber, plural, minutesBetween, monthName} from '../lib.js';
import {offerDialog} from './dialogs.js';
import {actionButton} from './schedule.js';

export default async function offersPage(ctx) {
  const tab = ctx.query.get('tab') === 'past' ? 'past' : 'open';
  const [all, policy, roster] = await ctx.read([['porchlight.offers.list'], ['porchlight.policy.get'], ['porchlight.caregivers.list']]);
  const names = new Map(roster.items.map(c => [c.id, c]));
  const open = all.items.filter(o => o.status === 'pending').sort((a, b) => a.respond_by.localeCompare(b.respond_by));
  const past = all.items.filter(o => o.status !== 'pending').sort((a, b) => b.created_at.localeCompare(a.created_at));
  // The usual caregiver of each open offer's visit.
  const usual = {};
  if (open.length) {
    const visits = await ctx.read(open.map(o => ['porchlight.visit.get', {id: o.visit_id}]));
    visits.forEach((r, i) => { usual[open[i].id] = r.visit.caregiver || usualCaregiver(r.visit, names); });
  }
  const list = tab === 'open' ? open : past;

  const head = el('div', {class: 'page-head'},
    el('div', {}, el('span', {class: 'eyebrow'}, 'When your caregiver cannot come'), el('h1', {}, 'Substitute offers')),
    el('p', {class: 'head-note'}, 'The agency offers a substitute with a deadline. Offers are sent regardless of your marks, so check each one.'));
  const tabs = el('div', {class: 'tabs', role: 'tablist'},
    el('a', {href: '/offers', 'data-link': true, role: 'tab', class: 'tab' + (tab === 'open' ? ' active' : ''), 'aria-selected': String(tab === 'open'), 'data-testid': 'tab-open'}, 'Waiting for you', el('span', {class: 'count'}, String(open.length))),
    el('a', {href: '/offers?tab=past', 'data-link': true, role: 'tab', class: 'tab' + (tab === 'past' ? ' active' : ''), 'aria-selected': String(tab === 'past'), 'data-testid': 'tab-past'}, 'Past offers', el('span', {class: 'count'}, String(past.length))));

  const body = !list.length
    ? el('div', {class: 'empty', 'data-testid': 'offers-empty'}, el('div', {class: 'empty-art', 'aria-hidden': 'true'}, '☀'),
      el('h2', {}, tab === 'open' ? 'No offers waiting for you' : 'No past offers'),
      el('p', {}, tab === 'open' ? 'When a caregiver cannot make a visit, the agency\'s substitute offer appears here for you to accept or decline.' : 'Offers you answered, and offers that expired or were withdrawn, are listed here.'))
    : tab === 'open'
      ? el('div', {class: 'offer-list'}, list.map(o => openOffer(ctx, o, usual[o.id], policy)))
      : el('div', {class: 'card table-card'}, el('table', {class: 'table', 'data-testid': 'past-offers'},
        el('thead', {}, el('tr', {}, ['Visit', 'Substitute', 'Your mark now', 'Offered', 'Outcome'].map(h => el('th', {scope: 'col'}, h)))),
        el('tbody', {}, list.map(o => el('tr', {'data-offer': o.id},
          el('td', {}, el('a', {href: '/visits/' + encodeURIComponent(o.visit_id), 'data-link': true, class: 'strong-link'}, when(o.visit.start, o.visit.end))),
          el('td', {}, el('span', {class: 'person'}, avatar(o.caregiver, 'xs'), o.caregiver.name)),
          el('td', {}, markBadge(o.caregiver.mark) || el('span', {class: 'muted'}, '—')),
          el('td', {}, stamp(o.created_at)),
          el('td', {}, chip(OFFER_STATUS, o.status), o.answered_at ? el('small', {class: 'muted block'}, 'Answered ' + stamp(o.answered_at)) : o.status === 'expired' ? el('small', {class: 'muted block'}, 'No answer by ' + stamp(o.respond_by)) : null))))));

  return {title: 'Substitute offers', node: el('section', {class: 'wrap page'}, head, tabs, body)};
}

// The caregiver the visit had before the agency looked for a substitute.
export function usualCaregiver(v, names) {
  const before = [...v.history].reverse().find(h => h.caregiver_id);
  return before ? names.get(before.caregiver_id) || null : null;
}

function openOffer(ctx, o, usual, policy) {
  const cg = o.caregiver, v = o.visit, day = localDate(v.start);
  return el('article', {class: 'card offer-card' + (cg.mark === 'do_not_send' ? ' is-dns' : ''), 'data-offer': o.id},
    el('div', {class: 'date-tile'}, el('span', {class: 'dt-month'}, monthName(day, 'short')),
      el('span', {class: 'dt-day'}, String(dayNumber(day))), el('span', {class: 'dt-week'}, new Intl.DateTimeFormat('en-US', {weekday: 'short', timeZone: 'UTC'}).format(new Date(day + 'T12:00:00Z')))),
    el('div', {class: 'offer-main'},
      el('a', {href: '/visits/' + encodeURIComponent(o.visit_id), 'data-link': true, class: 'offer-when'}, timeRange(v.start, v.end) + ' · ' + hours(minutesBetween(v.start, v.end))),
      el('div', {class: 'offer-people'},
        el('div', {class: 'person-block'}, avatar(cg, 'md'), el('div', {}, el('span', {class: 'eyebrow'}, 'Substitute'), el('strong', {}, cg.name), markBadge(cg.mark))),
        usual ? el('div', {class: 'person-block muted-block'}, avatar(usual, 'sm'), el('div', {}, el('span', {class: 'eyebrow'}, 'Usually'), el('span', {}, usual.name))) : null),
      cg.mark === 'do_not_send' ? el('p', {class: 'warn-line', 'data-testid': 'dns-note'}, 'You marked this caregiver “Do not send”' + (cg.note ? ': “' + cg.note + '”' : '.')) : cg.note ? el('p', {class: 'quote'}, '“' + cg.note + '”') : null),
    el('div', {class: 'offer-side'},
      el('span', {class: 'deadline'}, el('span', {class: 'eyebrow'}, 'Answer by'), el('strong', {}, stamp(o.respond_by))),
      chip(VISIT_STATUS, v.status),
      el('div', {class: 'btn-row'},
        actionButton(ctx, 'porchlight.offer.respond', 'Accept', () => offerDialog(ctx, o, 'accept', {usual, policy}), 'btn-primary', 'accept-' + o.id),
        actionButton(ctx, 'porchlight.offer.respond', 'Decline', () => offerDialog(ctx, o, 'decline', {usual, policy}), 'btn-ghost', 'decline-' + o.id))));
}
