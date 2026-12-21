// One caregiver's profile, as the reference portal's "View Staff Profile" shows a staff member: who they are, then
// what this family has with them: upcoming visits, substitute offers waiting, and the family's mark and note.
import {el, avatar, markBadge, when, stamp, addDays, plural, MARK, chip, OFFER_STATUS} from '../lib.js';
import {markButtons} from './caregivers.js';

export default async function caregiverProfile(ctx) {
  const id = ctx.params[0], today = ctx.account.today;
  const [roster, visits, offers] = await ctx.read([['porchlight.caregivers.list'], ['porchlight.visits.list', {from: today, to: addDays(today, 61)}], ['porchlight.offers.list', {status: 'pending'}]]);
  const c = roster.items.find(x => x.id === id);
  const back = el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: '/caregivers', 'data-link': true, 'data-testid': 'back-to-caregivers'}, '‹ Caregivers'));
  if (!c) return {title: 'Caregiver not found', node: el('section', {class: 'page'}, back, el('div', {class: 'empty big', 'data-testid': 'caregiver-missing'},
    el('h1', {}, 'We could not find that caregiver'), el('p', {}, 'The link may be out of date.'), el('a', {href: '/caregivers', 'data-link': true, class: 'btn btn-primary'}, 'Back to caregivers')))};
  const byId = new Map(visits.items.map(v => [v.id, v]));
  const upcoming = c.upcoming_visit_ids.map(x => byId.get(x)).filter(Boolean).sort((a, b) => a.start.localeCompare(b.start));
  const pending = offers.items.filter(o => o.caregiver.id === c.id);
  const show = (label, value, sub) => el('div', {class: 'vfield'}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));

  const profile = el('section', {class: 'card profile-card', 'data-testid': 'caregiver-profile', 'data-caregiver': c.id},
    el('div', {class: 'card-head'}, el('h2', {}, 'Caregiver profile')),
    el('div', {class: 'profile-photo'}, avatar(c, 'xxl')),
    el('div', {class: 'field-box plain'},
      el('dl', {class: 'field-col'},
        show('Name', c.name),
        show('Languages spoken', (c.languages || []).join(', ') || '—'),
        show('Skills', (c.skills || []).length ? el('span', {class: 'skills'}, c.skills.map(s => el('span', {class: 'skill'}, s))) : '—')),
      el('dl', {class: 'field-col'},
        show('Upcoming visits with you', plural(upcoming.length, 'visit'), upcoming.length ? 'Next: ' + when(upcoming[0].start, upcoming[0].end) : 'None in the next two months'),
        show('Your mark', markBadge(c.mark) || MARK.none[0], c.marked_at ? 'Set ' + stamp(c.marked_at) : null),
        show('Your note', c.note ? '“' + c.note + '”' : '—', 'Only you see marks and notes. The agency does not.'))),
    el('div', {class: 'profile-actions'}, markButtons(ctx, c)));

  const visitsCard = el('section', {class: 'card'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Next visits with ' + c.name), el('span', {class: 'muted'}, plural(upcoming.length, 'visit'))),
    upcoming.length ? el('ul', {class: 'mini-list'}, upcoming.map(v => el('li', {}, el('a', {href: '/visits/' + encodeURIComponent(v.id), 'data-link': true, class: 'strong-link'}, when(v.start, v.end)))))
      : el('p', {class: 'empty-line'}, 'No visits with ' + c.name + ' in the next two months.'),
    pending.length ? el('div', {class: 'profile-offers'}, el('h3', {}, 'Offered as a substitute'),
      el('ul', {class: 'mini-list'}, pending.map(o => el('li', {}, el('a', {href: '/offers', 'data-link': true}, when(o.visit.start, o.visit.end) + ' · answer by ' + stamp(o.respond_by)), chip(OFFER_STATUS, o.status))))) : null);

  return {title: c.name, node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('div', {class: 'head-title'}, back, el('h1', {}, c.name))), profile, visitsCard)};
}
