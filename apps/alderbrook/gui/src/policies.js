import {read, can} from './api.js';
import {el, icon, link, badge, notice, emptyState} from './ui.js';
import {COVERAGES, CLAIM_STATES, OUTCOMES, ROLES, money, plural, claimNumber, vehicleName, subjectName, policyTitle} from './format.js';
import {vehicleArt, propertyArt, typeIcon, heroArt} from './art.js';

const termText = (clock, p) => clock.date(p.term.start) + ' to ' + clock.date(p.term.end);
const status = p => p.in_force ? badge('In force', 'good') : badge('Ended', 'muted');
const deductibles = p => p.coverages.map(c => COVERAGES[c.type].name + ' ' + money(c.deductible)).join(', ');

function factRows(cells) {
  const out = [];
  for (let i = 0; i < cells.length; i += 2) out.push(el('div', {class: 'fact-row'}, cells[i], cells[i + 1] || null));
  return el('dl', {class: 'fact-rows'}, out);
}
function fact(label, value) { return el('div', {class: 'fact'}, el('dt', {}, label), el('dd', {}, value)); }

function claimLine(ctx, c) {
  const policy = ctx.policyOf(c.policy_id), [state, tone] = CLAIM_STATES[c.state];
  return el('li', {class: 'mini-claim', 'data-claim': c.id}, typeIcon(c.coverage, 'sm'),
    el('span', {class: 'grow'}, link('/claims/' + c.id, 'Claim ' + claimNumber(c.id) + ', ' + COVERAGES[c.coverage].name), el('span', {class: 'sub'}, subjectName(policy, c.subject_id) + ' · loss on ' + ctx.clock.date(c.loss_at))),
    badge(c.state === 'closed' && c.outcome ? state + ': ' + OUTCOMES[c.outcome] : state, tone));
}

function policyCard(ctx, p, claims) {
  const mine = claims.filter(c => ctx.policyOf(c.policy_id)?.number === p.number);
  const open = mine.filter(c => c.state === 'open');
  const items = p.kind === 'auto' ? p.vehicles.map(vehicleName).join(', ') : p.insured_address.line;
  return el('article', {class: 'policy-card', 'data-policy': p.id},
    el('div', {class: 'policy-card-head'}, el('span', {class: 'policy-kind-icon'}, icon(p.kind === 'auto' ? 'car' : 'home')),
      el('div', {class: 'grow'}, el('h2', {}, policyTitle(p)), el('p', {class: 'sub'}, 'Policy ' + p.number)),
      el('div', {class: 'card-actions'}, link('/policies/' + p.id, 'View policy'), can('claims.file') ? el('a', {href: '/claims/new?policy=' + p.id, 'data-link': '', class: 'button light'}, 'Report a claim') : null)),
    el('div', {class: 'policy-card-body'},
      el('h3', {}, 'Policy details'),
      factRows([fact('Policy period', termText(ctx.clock, p)), fact('Status', status(p)),
        fact(p.kind === 'auto' ? 'Vehicles' : 'Insured address', items), fact('Deductibles', deductibles(p)),
        p.rental_benefit ? fact('Rental car', money(p.rental_benefit.daily_cap) + ' a day, up to ' + plural(p.rental_benefit.max_days, 'day')) : fact('Coverage limit', money(p.coverages[0].limit)),
        fact('Named insured', p.named_insured.name)]),
      el('div', {class: 'thumbs'}, p.kind === 'auto' ? p.vehicles.map(v => el('figure', {}, vehicleArt(v, 'thumb'), el('figcaption', {}, vehicleName(v))))
        : el('figure', {}, propertyArt(p.insured_address, 'thumb'), el('figcaption', {}, p.insured_address.line.split(',')[0] + ', ' + p.insured_address.line.split(',')[1].trim()))),
      el('h3', {}, 'Claims'),
      open.length ? el('ul', {class: 'mini-claims'}, open.map(c => claimLine(ctx, c)))
        : el('p', {class: 'muted'}, mine.length ? 'No open claims. ' + plural(mine.length, 'earlier claim') + ' on this policy.' : 'No claims on this policy.'),
      el('div', {class: 'card-links'}, link('/claims', icon('doc'), 'All claims'), link('/notifications', icon('bell'), 'Notifications'), link('/policies/' + p.id, icon('shield'), 'Coverages'))));
}

export async function policiesPage(ctx) {
  const claims = (await read('claims.list')).items;
  const current = ctx.policies.filter(p => p.in_force), ended = ctx.policies.filter(p => !p.in_force).sort((a, b) => b.term.start.localeCompare(a.term.start));
  const first = ctx.holder.split(' ')[0];
  const band = el('div', {class: 'hero'}, el('div', {class: 'hero-inner'}, heroArt(current),
    el('div', {class: 'hero-text'}, el('h1', {}, ctx.clock.greeting() + ', ' + first), el('p', {}, 'Your policies and claims are in one place. What would you like to do?'))));
  const node = el('div', {class: 'page'},
    ctx.flash ? notice('success', ctx.flash) : null,
    el('p', {class: 'as-of'}, 'Information as of ' + ctx.clock.dateTime(ctx.clock.now) + ' (' + ctx.clock.zoneName + ').'),
    current.length ? current.map(p => policyCard(ctx, p, claims)) : emptyState(icon('shield'), 'No policy is in force today.'),
    ended.length ? el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, 'Earlier policy terms'),
      el('ul', {class: 'term-list'}, ended.map(p => el('li', {'data-policy': p.id}, el('span', {class: 'policy-kind-icon sm'}, icon(p.kind === 'auto' ? 'car' : 'home')),
        el('span', {class: 'grow'}, link('/policies/' + p.id, policyTitle(p) + ' ' + p.number), el('span', {class: 'sub'}, termText(ctx.clock, p))), status(p))))) : null);
  return {title: 'Policies', band, node};
}

export async function policyPage(ctx) {
  const id = ctx.params[0], p = ctx.policyOf(id);
  if (!p) return {title: 'Policy not found', node: el('section', {class: 'page narrow'}, el('h1', {}, 'Policy not found'), notice('error', 'No policy of yours has this address. ', link('/policies', 'See your policies')))};
  const claims = (await read('claims.list', {id})).items;
  const terms = ctx.policies.filter(x => x.number === p.number).sort((a, b) => b.term.start.localeCompare(a.term.start));
  const tabs = el('nav', {class: 'tabs', 'aria-label': 'Policy terms'}, terms.map(t => el('a', {href: '/policies/' + t.id, 'data-link': '', class: t.id === id ? 'current' : null, 'aria-current': t.id === id ? 'page' : null},
    t.in_force ? 'Current term' : 'Term ' + ctx.clock.date(t.term.start).slice(-4) + ' to ' + ctx.clock.date(t.term.end).slice(-4))));
  const covered = p.coverages.map(c => el('article', {class: 'row-card', 'data-coverage': c.type}, typeIcon(c.type),
    el('div', {}, el('h3', {}, COVERAGES[c.type].name), el('p', {class: 'muted'}, COVERAGES[c.type].about),
      el('p', {}, el('strong', {}, 'Deductible ' + money(c.deductible)), c.limit ? ' · Limit ' + money(c.limit) : ' · Up to the actual cash value'))));
  if (p.rental_benefit) covered.push(el('article', {class: 'row-card'}, el('span', {class: 'type-icon tone-green'}, icon('rental')),
    el('div', {}, el('h3', {}, 'Rental car'), el('p', {class: 'muted'}, 'A rental car while your car is repaired after a covered loss.'),
      el('p', {}, el('strong', {}, money(p.rental_benefit.daily_cap) + ' a day'), ', up to ' + plural(p.rental_benefit.max_days, 'day')))));
  const items = p.kind === 'auto'
    ? el('section', {class: 'plain'}, el('h2', {class: 'panel-title'}, icon('car'), 'Vehicles'), el('div', {class: 'row-cards'}, p.vehicles.map(v => {
      const n = claims.filter(c => c.subject_id === v.id).length;
      return el('article', {class: 'row-card item', 'data-vehicle': v.id}, vehicleArt(v), el('div', {class: 'item-body'}, el('h3', {}, vehicleName(v)),
        el('dl', {class: 'facts'}, fact('Lienholder', v.lienholder ? v.lienholder.name : 'None, the car is paid off'), fact('Claims this term', n ? plural(n, 'claim') : 'None'))));
    })))
    : el('section', {class: 'plain'}, el('h2', {class: 'panel-title'}, icon('home'), 'Insured address'), el('div', {class: 'row-cards'},
      el('article', {class: 'row-card item', 'data-address': p.insured_address.id}, propertyArt(p.insured_address), el('div', {class: 'item-body'}, el('h3', {}, p.insured_address.line),
        el('p', {class: 'muted'}, 'Your belongings are covered here and away from home.')))));
  const node = el('div', {class: 'page'}, tabs,
    el('div', {class: 'policy-banner'}, el('span', {class: 'policy-kind-icon'}, icon(p.kind === 'auto' ? 'car' : 'home')),
      el('div', {class: 'grow'}, el('h1', {}, policyTitle(p)), el('p', {}, 'Policy ' + p.number)),
      p.in_force && can('claims.file') ? el('a', {href: '/claims/new?policy=' + p.id, 'data-link': '', class: 'button primary'}, 'Report a claim') : null),
    el('div', {class: 'boxed'}, factRows([fact('Named insured', p.named_insured.name), fact('Status', status(p)), fact('Policy period', termText(ctx.clock, p)), fact('Deductibles', deductibles(p))])),
    el('section', {class: 'plain'}, el('h2', {class: 'panel-title'}, icon('shield'), 'Coverages'), el('div', {class: 'row-cards'}, covered)),
    items,
    el('section', {class: 'plain'}, el('h2', {class: 'panel-title'}, icon('user'), p.kind === 'auto' ? 'Drivers' : 'People on this policy'),
      el('div', {class: 'row-cards'}, p.listed_people.map(person => el('article', {class: 'row-card'}, el('span', {class: 'avatar', 'aria-hidden': 'true'}, person.name.split(' ').map(w => w[0]).join('')),
        el('div', {}, el('h3', {}, person.name), el('p', {class: 'muted'}, ROLES[person.role])))))),
    el('section', {class: 'plain'}, el('h2', {class: 'panel-title'}, icon('doc'), 'Claims on this term'),
      claims.length ? el('ul', {class: 'mini-claims'}, claims.map(c => claimLine(ctx, c))) : el('p', {class: 'muted'}, 'No claims were reported on this term.')));
  return {title: policyTitle(p) + ' ' + p.number, node, wide: true};
}
