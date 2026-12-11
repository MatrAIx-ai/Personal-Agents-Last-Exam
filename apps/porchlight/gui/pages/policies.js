// Care policies: the agency's rules and values as porchlight.policy.get states them.
import {el, hours, money, readable} from '../lib.js';

const ANCHOR = {'Cancelling': 'cancelling', 'Recorded hours': 'billing', 'Disputes': 'disputes', 'Change requests': 'changes', 'Substitutes': 'substitutes',
  'Caregiver marks': 'marks', 'Authorized hours and private pay': 'authorization'};

export default async function policiesPage(ctx) {
  const [p] = await ctx.read([['porchlight.policy.get']]);
  const keyFacts = el('div', {class: 'tiles'},
    tile('Free cancellation', 'Up to ' + p.notice_hours + ' h before'), tile('Shortest visit', hours(p.minimum_visit_minutes)),
    tile('Private pay rate', money(p.hourly_rate_cents) + ' / h'), tile('Dispute window', p.dispute_days + ' days'), tile('Billing', 'Quarter hours'));
  const toc = el('nav', {class: 'toc', 'aria-label': 'On this page'}, el('h2', {}, 'On this page'),
    el('ul', {}, p.rules.map(r => el('li', {}, el('a', {href: '#' + anchor(r.heading)}, r.heading))), el('li', {}, el('a', {href: '#roles'}, 'Who can do what'))));
  const body = el('div', {class: 'policy-body'},
    p.rules.map(r => el('section', {class: 'policy', id: anchor(r.heading)}, el('h2', {}, r.heading), el('p', {}, readable(r.text, {minutes: false})))),
    el('section', {class: 'policy', id: 'roles'}, el('h2', {}, 'Who can do what'),
      el('dl', {class: 'roles'}, Object.entries(p.roles).map(([k, text]) => el('div', {}, el('dt', {}, k === 'representative' ? 'Authorized representative' : 'Scheduler'), el('dd', {}, text))))));
  return {title: 'Care policies', node: el('section', {class: 'wrap page'},
    el('div', {class: 'page-head'}, el('div', {}, el('span', {class: 'eyebrow'}, p.agency), el('h1', {}, 'Care policies')),
      el('p', {class: 'head-note'}, 'How visits, changes, substitutes and billing work for your family. Times follow the agency\'s time zone; weeks run ' + p.week_starts_on + ' to Sunday.')),
    keyFacts, el('div', {class: 'policy-grid'}, toc, body))};
}
const anchor = h => ANCHOR[h] || h.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const tile = (label, value) => el('div', {class: 'tile'}, el('span', {}, label), el('strong', {}, value));
