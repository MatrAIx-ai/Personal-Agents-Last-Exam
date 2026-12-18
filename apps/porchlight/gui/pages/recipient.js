// The care recipient, as the reference portal's Care Recipient Profile shows the person: who and where, then the
// family member's own access and the care arrangement (payer, authorized hours, agency).
import {el, avatar, hours, money, phone, ROLE, zoneName} from '../lib.js';

export default async function recipientPage(ctx) {
  const [p] = await ctx.read([['porchlight.policy.get']]);
  const a = ctx.account, client = a.client, me = a.account, auth = a.authorization, ag = a.agency;
  const show = (label, value, sub, testid) => el('div', {class: 'vfield', ...(testid ? {'data-testid': testid} : {})}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));
  const cap = s => String(s || '').replace(/^./, c => c.toUpperCase());

  const person = el('section', {class: 'card profile-card recipient-card', 'data-testid': 'recipient'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Care recipient details')),
    el('div', {class: 'recipient-body'},
      avatar({id: client.person_id, name: client.name}, 'xxl'),
      el('div', {class: 'field-box plain'},
        el('dl', {class: 'field-col'},
          show('Care recipient name', client.name),
          show('Home address', client.address),
          show('Your relationship', cap(me.relationship)),
          show('Your access', ROLE[me.role] || me.role, me.role === 'representative' ? 'You can agree to private pay, cancel late and dispute hours.' : 'You can manage visits; the representative agrees to private pay, late cancellations and disputes.')),
        el('dl', {class: 'field-col'},
          show('Payer', auth.payer),
          show('Authorization', auth.current_weekly_minutes != null ? hours(auth.current_weekly_minutes) + ' a week' : 'None this week', auth.reference, 'authorization'),
          show('Agency', ag.name, 'Care team ' + phone(ag.phone) + ' · ' + ag.email),
          show('Times shown in', zoneName())))));

  const terms = el('section', {class: 'card'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Care arrangement'), el('a', {href: '/policies', 'data-link': true, class: 'link'}, 'All care policies')),
    el('dl', {class: 'month-totals wide'},
      el('div', {class: 'total'}, el('dt', {}, 'Free cancellation'), el('dd', {}, 'Up to ' + p.notice_hours + ' h before')),
      el('div', {class: 'total'}, el('dt', {}, 'Shortest visit'), el('dd', {}, hours(p.minimum_visit_minutes))),
      el('div', {class: 'total'}, el('dt', {}, 'Private pay rate'), el('dd', {}, money(p.hourly_rate_cents) + ' / h')),
      el('div', {class: 'total'}, el('dt', {}, 'Dispute window'), el('dd', {}, p.dispute_days + ' days'))));

  return {title: 'Care recipient', node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, 'Care recipient')), person, terms)};
}
