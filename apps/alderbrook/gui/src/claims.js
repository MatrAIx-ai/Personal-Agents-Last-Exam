import {read, write, can} from './api.js';
import {el, icon, link, badge, notice, emptyState, dialog, field, fieldError} from './ui.js';
import {COVERAGES, CLAIM_STATES, OUTCOMES, REQUEST_STATES, DISPUTE_STATES, OFFER_STATES, EVIDENCE_KINDS, PAYMENT_KINDS, ESTIMATE_SOURCES, FLAGS, HISTORY,
  money, plural, claimNumber, subjectName, policyTitle} from './format.js';
import {itemArt, typeIcon} from './art.js';

export const stateBadge = c => { const [label, tone] = CLAIM_STATES[c.state]; return badge(c.state === 'closed' && c.outcome ? label + ': ' + OUTCOMES[c.outcome] : label, tone); };
// Personal property claims decide items, not repairs.
const ITEM_FLAGS = {lines_pending: 'Some items are waiting for a decision.', lines_denied: 'Some items were denied. The reason is on each item.'};
const flagText = (f, coverage) => coverage === 'personal_property' && ITEM_FLAGS[f] ? ITEM_FLAGS[f] : FLAGS[f][0];
const FILTERS = [['', 'All claims'], ['open', 'Open'], ['closed', 'Closed'], ['withdrawn', 'Withdrawn']];

function startRow(href, iconNode, title, sub, enabled, why) {
  const body = [el('span', {class: 'start-icon'}, iconNode), el('span', {class: 'grow'}, el('strong', {}, title), el('span', {class: 'sub'}, enabled ? sub : why)), enabled ? icon('next') : null];
  return el('li', {}, enabled ? el('a', {href, 'data-link': '', class: 'start-row'}, body) : el('div', {class: 'start-row disabled', 'aria-disabled': 'true'}, body));
}

export async function claimsPage(ctx) {
  const state = ctx.query.get('state') || '';
  const valid = FILTERS.some(([v]) => v === state);
  const [all, shown] = await Promise.all([read('claims.list'), read('claims.list', valid && state ? {state} : {})]);
  const items = [...shown.items].sort((a, b) => b.filed_at.localeCompare(a.filed_at));
  const inForce = kind => ctx.policies.some(p => p.in_force && p.kind === kind), filing = can('claims.file');
  const waiting = [], details = {};
  for (const c of all.items.filter(x => x.state === 'open')) {
    details[c.id] = (await read('claims.get', {id: c.id})).claim;
    for (const r of details[c.id].requests.filter(x => x.state === 'open')) waiting.push({claim: c, request: r});
  }
  const counts = Object.fromEntries(FILTERS.map(([v]) => [v, v ? all.items.filter(c => c.state === v).length : all.items.length]));
  const select = el('select', {id: 'claim-state', name: 'state'}, FILTERS.map(([v, label]) => el('option', {value: v, selected: v === state}, label + ' (' + counts[v] + ')')));
  select.addEventListener('change', () => ctx.navigate(select.value ? '/claims?state=' + select.value : '/claims'));
  const list = items.length ? el('ul', {class: 'claim-rows'}, items.map(c => {
    const policy = ctx.policyOf(c.policy_id), flags = c.flags.filter(f => FLAGS[f]), next = details[c.id] ? nextStep(ctx, details[c.id]) : null;
    return el('li', {'data-claim': c.id}, el('a', {href: '/claims/' + c.id, 'data-link': '', class: 'claim-row'}, typeIcon(c.coverage),
      el('span', {class: 'grow'}, el('span', {class: 'row-top'}, el('strong', {class: 'claim-no'}, 'Claim ' + claimNumber(c.id)), stateBadge(c)),
        el('span', {class: 'row-what'}, COVERAGES[c.coverage].name + ' · ' + subjectName(policy, c.subject_id)),
        next ? el('span', {class: 'next-step' + (next.you ? ' you' : '')}, el('strong', {}, 'Next step: '), next.text) : null,
        el('span', {class: 'sub'}, 'Loss on ' + ctx.clock.date(c.loss_at) + ' · reported ' + ctx.clock.date(c.filed_at)),
        el('span', {class: 'sub'}, policyTitle(policy) + ' ' + policy.number),
        flags.length ? el('span', {class: 'row-flags'}, flags.map(f => el('span', {class: 'flag-chip tone-' + FLAGS[f][1]}, flagText(f, c.coverage)))) : null),
      icon('next')));
  })) : emptyState(el('span', {class: 'empty-doc'}, icon('doc')), state && valid ? 'You have no ' + FILTERS.find(([v]) => v === state)[1].toLowerCase() + ' claims.' : 'You have no claims. When you report one, it shows here.');
  const node = el('div', {class: 'page'},
    el('p', {class: 'as-of'}, 'As of ' + ctx.clock.dateTime(ctx.clock.now)),
    el('h1', {}, 'Claims'),
    ctx.flash ? notice('success', ctx.flash) : null,
    !valid ? notice('info', 'That filter is not known, so every claim is shown.') : null,
    waiting.length ? el('section', {class: 'block', id: 'waiting'}, el('h2', {}, 'Waiting for your answer'),
      el('ul', {class: 'start-rows'}, waiting.map(({claim, request}) => startRow('/claims/' + claim.id + '/requests/' + request.id, icon('camera'),
        'Share photos and files for claim ' + claimNumber(claim.id), request.issued_by + ' asks for ' + plural(request.asks.length, 'answer') + ' by ' + ctx.clock.dateTime(request.due_at),
        can('requests.respond'), 'Answering is turned off for this view-only account.')))) : null,
    el('section', {class: 'block'}, el('h2', {}, 'Start a new claim'),
      el('ul', {class: 'start-rows'},
        startRow('/claims/new?kind=auto', icon('car'), 'Report an auto claim', 'A collision, theft, vandalism, weather or an animal', filing && inForce('auto'), filing ? 'No auto policy is in force today.' : 'Filing is turned off for this view-only account.'),
        startRow('/claims/new?kind=renters', icon('home'), 'Report a renters claim', 'Belongings stolen or damaged, at home or away', filing && inForce('renters'), filing ? 'No renters policy is in force today.' : 'Filing is turned off for this view-only account.'))),
    el('section', {class: 'block'}, el('div', {class: 'block-head'}, el('h2', {}, 'Your claims'), el('div', {class: 'inline-field'}, el('label', {for: 'claim-state'}, 'Show'), select)), list));
  return {title: 'Claims', node};
}

function trackerSteps(claim) {
  const answered = claim.requests.length && claim.requests.every(r => r.state !== 'open');
  const decided = claim.determinations.length || claim.offers.length;
  return [
    ['Reported', claim.filed_at],
    ['Information', claim.requests.length ? (answered ? claim.requests.flatMap(r => r.asks.map(a => a.answer?.answered_at)).filter(Boolean).sort().at(-1) || claim.requests.at(-1).issued_at : null) : null, claim.requests.some(r => r.state === 'open') ? 'Waiting for you' : null],
    ['Estimate', claim.estimates[0]?.submitted_at || null],
    [claim.path === 'total_loss' ? 'Offer' : 'Decision', decided ? (claim.determinations[0]?.issued_at || claim.offers[0]?.issued_at) : null],
    ['Payment', claim.payments[0]?.issued_at || null],
    [claim.state === 'withdrawn' ? 'Withdrawn' : 'Closed', claim.closed_at || claim.withdrawn_at],
  ];
}

const WAIT_FOR = {Estimate: 'the estimate', Decision: 'the decision on each line', Offer: 'the settlement offer', Payment: 'the payment', Closed: 'the claim to close'};
function nextStep(ctx, claim) {
  if (claim.state !== 'open') return null;
  const open = claim.requests.filter(r => r.state === 'open').sort((a, b) => a.due_at.localeCompare(b.due_at))[0];
  if (open) return {you: true, text: 'answer ' + plural(open.asks.length, 'question') + ' by ' + ctx.clock.dateTime(open.due_at)};
  const step = trackerSteps(claim).find(s => !s[1] && s[0] !== 'Information');
  return step && WAIT_FOR[step[0]] ? {you: false, text: 'wait for ' + WAIT_FOR[step[0]] + '. Nothing is needed from you now.'} : null;
}

function tracker(ctx, claim) {
  const steps = trackerSteps(claim);
  let current = claim.state === 'open' ? steps.findIndex(s => !s[1]) : -1;
  return el('ol', {class: 'tracker', 'aria-label': 'Claim progress'}, steps.map(([label, at, note], i) => el('li', {class: at ? 'done' : i === current ? 'current' : 'todo'},
    el('span', {class: 'dot', 'aria-hidden': 'true'}, at ? icon('check') : null), el('span', {class: 'step-label'}, label),
    el('span', {class: 'step-date'}, at ? ctx.clock.date(at) : note || (i === current ? 'Next' : 'Not yet')))));
}

function moneySummary(claim) {
  const s = claim.summary, line = (label, value, strong) => el('div', {class: 'money-row' + (strong ? ' strong' : '')}, el('dt', {}, label), el('dd', {}, money(value)));
  if (claim.path === 'total_loss') {
    const t = s.settlement;
    return el('dl', {class: 'money'}, line('Value of your car', t.valuation), line('Your deductible', claim.deductible), line('Settlement after the deductible', t.net, true),
      t.lienholder_payoff !== null ? line('To your lender (' + (claim.lienholder?.name || 'lienholder') + ')', t.to_lienholder) : null, line('To you', t.to_me),
      line('Paid to the lender', t.paid_to_lienholder), line('Paid to you', t.paid_to_me), line('Still due to you', t.still_due_to_me, true),
      t.shortfall ? line('Loan left after the payoff', t.shortfall) : null);
  }
  return el('dl', {class: 'money'}, line(claim.coverage === 'personal_property' ? 'Approved total' : 'Approved repair total', s.approved_total), line('Your share (deductible applied)', s.my_share), line('Alderbrook Mutual owes', s.insurer_owes, true),
    s.over_limit ? line('Above the coverage limit', s.over_limit) : null, line('Paid so far', s.paid), line('Still due', s.still_due, true),
    s.overpaid ? line('Paid more than owed', s.overpaid) : null, line('Not approved', s.not_approved_total));
}

function evidenceItem(ctx, item) {
  const [kind, pic] = EVIDENCE_KINDS[item.kind];
  return el('li', {class: 'evidence', 'data-evidence': item.id}, el('span', {class: 'evidence-icon kind-' + item.kind, 'aria-hidden': 'true'}, icon(pic)),
    el('span', {class: 'grow'}, el('strong', {}, item.description), el('span', {class: 'sub'}, kind + ' from ' + ctx.clock.dateTime(item.dated) + (item.reference ? ' · ' + item.reference : '') + ' · added ' + ctx.clock.date(item.added_at))));
}
export {evidenceItem};

function requestCard(ctx, claim, r) {
  const [label, tone] = REQUEST_STATES[r.state], answeredAsks = r.asks.filter(a => a.answer).length;
  return el('article', {class: 'request-card state-' + r.state, 'data-request': r.id},
    el('div', {class: 'request-head'}, el('span', {class: 'type-icon tone-blue sm'}, icon('question')),
      el('div', {class: 'grow'}, el('h3', {}, r.issued_by + ' asks for ' + plural(r.asks.length, 'answer')),
        el('p', {class: 'sub'}, 'Sent ' + ctx.clock.dateTime(r.issued_at) + (r.state === 'open' ? ' · answer by ' + ctx.clock.dateTime(r.due_at) : ''))),
      r.overdue ? badge('Past due', 'bad') : badge(label, tone)),
    el('ul', {class: 'asks'}, r.asks.map(a => el('li', {}, el('span', {class: 'ask-text'}, a.text),
      a.answer ? el('span', {class: 'answer'}, icon('check'), a.answer.text, a.answer.evidence_ids.length ? ' (' + plural(a.answer.evidence_ids.length, 'item') + ' attached)' : '') : el('span', {class: 'sub'}, 'Not answered yet')))),
    r.state === 'open' && claim.state === 'open' && can('requests.respond') ? el('div', {class: 'card-actions'},
      el('span', {class: 'sub'}, answeredAsks ? answeredAsks + ' of ' + r.asks.length + ' answered' : ''),
      el('a', {href: '/claims/' + claim.id + '/requests/' + r.id, 'data-link': '', class: 'button primary'}, 'Answer this request')) : null);
}

function linesTable(ctx, claim, estimate) {
  return el('div', {class: 'estimate', 'data-estimate': estimate.id},
    el('p', {class: 'estimate-head'}, el('strong', {}, (estimate.kind === 'supplement' ? 'Supplement' : 'Estimate') + (estimate.source === 'policyholder' ? ' you sent' + (estimate.shop_name ? ': ' + estimate.shop_name : '') : ' from ' + (estimate.shop_name || 'the ' + ESTIMATE_SOURCES[estimate.source]))),
      el('span', {class: 'sub'}, 'Sent ' + ctx.clock.date(estimate.submitted_at))),
    el('table', {class: 'lines'}, el('thead', {}, el('tr', {}, el('th', {}, claim.coverage === 'personal_property' ? 'Item' : 'Repair line'), el('th', {class: 'num'}, 'Asked'), el('th', {}, 'Decision'), el('th', {class: 'num'}, 'Approved'))),
      el('tbody', {}, estimate.lines.map(line => {
        const s = line.standing, cut = s.status === 'approved' && s.approved_amount < line.amount;
        return el('tr', {'data-line': line.id}, el('td', {'data-label': claim.coverage === 'personal_property' ? 'Item' : 'Repair line'}, line.text),
          el('td', {class: 'num', 'data-label': 'Asked'}, money(line.amount)),
          el('td', {'data-label': 'Decision'}, s.status === 'pending' ? badge('Waiting for a decision', 'open') : badge(s.status === 'denied' ? 'Denied' : cut ? 'Approved in part' : 'Approved', s.status === 'denied' ? 'bad' : cut ? 'info' : 'good'),
            s.reason ? el('span', {class: 'sub'}, s.reason) : null, s.disputable ? el('span', {class: 'sub'}, 'You can dispute this decision until ' + ctx.clock.day(s.dispute_by) + '.') : null),
          el('td', {class: 'num', 'data-label': 'Approved'}, s.status === 'approved' ? money(s.approved_amount) : s.status === 'denied' ? money(0) : 'Not decided'));
      }))));
}

function lineText(claim, id) { for (const e of claim.estimates) for (const l of e.lines) if (l.id === id) return l.text; return 'a repair line'; }

function historyTimeline(ctx, claim) {
  const rows = [...claim.history].reverse();
  return el('ol', {class: 'timeline'}, rows.map(h => {
    const [label, pic] = HISTORY[h.action] || ['Claim updated', 'info'];
    return el('li', {class: 'actor-' + h.actor}, el('span', {class: 'tl-dot', 'aria-hidden': 'true'}, icon(pic)),
      el('span', {class: 'grow'}, el('strong', {}, label), el('span', {class: 'sub'}, ctx.clock.dateTime(h.at) + (h.actor === 'agent' ? ' · by you' : ' · by Alderbrook Mutual or a partner'))));
  }));
}

function driverText(policy, d) {
  if (!d) return 'Not given';
  if (d.kind === 'other') return d.name + ' (not on the policy)';
  return policy.listed_people.find(p => p.person_id === d.person_id)?.name || 'A listed driver';
}

function statusBar(ctx, claim) {
  const next = nextStep(ctx, claim), ended = claim.closed_at || claim.withdrawn_at;
  return el('div', {class: 'status-bar', 'data-status': claim.state}, el('div', {class: 'status-cell'}, el('span', {class: 'sub'}, 'Status'), stateBadge(claim)),
    el('div', {class: 'status-cell grow'}, el('span', {class: 'sub'}, next ? 'Next step' : claim.state === 'withdrawn' ? 'Withdrawn on' : claim.state === 'closed' ? 'Closed on' : 'Next step'),
      el('strong', {class: 'status-next' + (next?.you ? ' you' : '')}, next ? next.text[0].toUpperCase() + next.text.slice(1) : ended ? ctx.clock.date(ended) : 'Nothing is needed from you now.')));
}

export async function claimPage(ctx) {
  const id = ctx.params[0];
  let out;
  try { out = await read('claims.get', {id}); }
  catch (e) { if (e.code !== 'not_found') throw e; return {title: 'Claim not found', node: el('section', {class: 'page narrow'}, el('h1', {}, 'Claim not found'), notice('error', 'No claim of yours has this number. ', link('/claims', 'See your claims')))}; }
  const claim = out.claim, policy = ctx.policyOf(claim.policy_id), openRequests = claim.requests.filter(r => r.state === 'open');
  const canEdit = claim.state === 'open' && can('claims.update');
  const editHref = '/claims/' + id + '/edit';
  const node = el('div', {class: 'page claim-page'},
    el('p', {class: 'crumbs'}, link('/claims', icon('back'), 'Claims')),
    ctx.flash ? notice('success', ctx.flash) : null,
    el('div', {class: 'claim-head'}, typeIcon(claim.coverage, 'lg'),
      el('div', {class: 'grow'}, el('h1', {}, 'Claim ' + claimNumber(claim.id)), el('p', {class: 'lead'}, COVERAGES[claim.coverage].name + ' · ' + subjectName(policy, claim.subject_id))),
      el('div', {class: 'head-side'}, canEdit ? el('a', {href: editHref, 'data-link': '', class: 'button'}, icon('edit'), 'Edit details') : null)),
    statusBar(ctx, claim),
    claim.flags.filter(f => FLAGS[f]).map(f => el('div', {'data-flag': f}, notice(FLAGS[f][1] === 'bad' ? 'error' : 'info', flagText(f, claim.coverage)))),
    tracker(ctx, claim),
    el('div', {class: 'claim-grid'},
      el('div', {class: 'claim-main'},
        el('section', {class: 'panel', id: 'requests'}, el('h2', {class: 'panel-title'}, icon('question'), 'Information requests', openRequests.length ? badge(openRequests.length + ' open', 'open') : null),
          claim.requests.length ? [...claim.requests].reverse().map(r => requestCard(ctx, claim, r)) : el('p', {class: 'muted'}, 'Alderbrook Mutual has not asked you for anything on this claim.')),
        el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('scale'), claim.path === 'total_loss' ? 'Repair lines before the total loss' : 'Decisions on each line'),
          claim.estimates.length ? claim.estimates.map(e => linesTable(ctx, claim, e)) : el('p', {class: 'muted'}, 'No estimate yet. When the repair shop or the adjuster sends one, each line and its decision shows here.'),
          claim.determinations.map(d => el('p', {class: 'decision-note'}, icon('doc'), el('span', {}, el('strong', {}, 'Written decision of ' + ctx.clock.date(d.issued_at) + ' by ' + d.issued_by + '. '), d.note || '')))),
        claim.disputes.length ? el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('flag'), 'Disputes'), el('ul', {class: 'plain-list'}, claim.disputes.map(d => el('li', {'data-dispute': d.id},
          el('div', {class: 'row-between'}, el('strong', {}, 'On "' + lineText(claim, d.line_id) + '"'), badge(...DISPUTE_STATES[d.state])),
          el('p', {}, d.reason), el('p', {class: 'sub'}, 'Opened ' + ctx.clock.date(d.opened_at) + (d.decided_at ? ' · decided ' + ctx.clock.date(d.decided_at) + ' by ' + d.decided_by : '')), d.note ? el('p', {class: 'sub'}, d.note) : null)))) : null,
        claim.offers.length ? el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('money'), 'Settlement offers'), el('ul', {class: 'plain-list'}, claim.offers.map(o => el('li', {'data-offer': o.id},
          el('div', {class: 'row-between'}, el('strong', {}, 'Offer of ' + money(o.valuation)), badge(...OFFER_STATES[o.state])),
          el('p', {}, o.basis), el('p', {class: 'sub'}, 'Made ' + ctx.clock.date(o.issued_at) + ' by ' + o.issued_by + ' · answer by ' + ctx.clock.dateTime(o.respond_by) + (o.lienholder_payoff !== null ? ' · loan payoff ' + money(o.lienholder_payoff) : '')))))) : null,
        claim.rentals.length ? el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('rental'), 'Rental car'), el('ul', {class: 'plain-list'}, claim.rentals.map(r => el('li', {'data-rental': r.id},
          el('div', {class: 'row-between'}, el('strong', {}, money(r.daily_rate) + ' a day, from ' + ctx.clock.date(r.start_at) + (r.end_at ? ' to ' + ctx.clock.date(r.end_at) : '')), badge(r.state === 'active' ? 'In use' : 'Returned', r.state === 'active' ? 'open' : 'done')),
          el('p', {class: 'sub'}, plural(r.rental_days, 'day') + ' so far, ' + plural(r.covered_days, 'day') + ' covered · your cost ' + money(r.my_cost)))))) : null,
        el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('clip'), 'Evidence items'),
          claim.evidence.length ? el('ul', {class: 'evidence-list'}, claim.evidence.map(item => evidenceItem(ctx, item))) : el('p', {class: 'muted'}, 'No evidence items yet.')),
        el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('clock'), 'Claim history'), historyTimeline(ctx, claim))),
      el('aside', {class: 'claim-side'},
        el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('money'), 'Money summary'), moneySummary(claim),
          el('p', {}, link('/claims/' + id + '/payments', claim.payments.length ? 'See the ' + plural(claim.payments.length, 'payment') : 'Payments of this claim'))),
        el('section', {class: 'panel'}, el('h2', {class: 'panel-title'}, icon('doc'), 'About the loss'), claim.coverage === 'personal_property' ? el('figure', {class: 'loss-art'}, itemArt(policy, claim.subject_id, 'sm'), el('figcaption', {}, 'Insured address')) : itemArt(policy, claim.subject_id, 'sm'),
          el('dl', {class: 'facts'},
            el('div', {class: 'fact'}, el('dt', {}, 'What happened'), el('dd', {}, claim.description)),
            el('div', {class: 'fact'}, el('dt', {}, 'Loss time'), el('dd', {}, ctx.clock.dateTime(claim.loss_at))),
            el('div', {class: 'fact'}, el('dt', {}, 'Reported'), el('dd', {}, ctx.clock.dateTime(claim.filed_at))),
            policy.kind === 'auto' ? el('div', {class: 'fact'}, el('dt', {}, 'Driver'), el('dd', {}, driverText(policy, claim.driver))) : null,
            el('div', {class: 'fact'}, el('dt', {}, 'Police report'), el('dd', {}, claim.police_report_number || 'None given')),
            el('div', {class: 'fact'}, el('dt', {}, 'Policy'), el('dd', {}, link('/policies/' + policy.id, policyTitle(policy) + ' ' + policy.number))),
            el('div', {class: 'fact'}, el('dt', {}, 'Deductible'), el('dd', {}, money(claim.deductible)))),
          canEdit ? el('p', {}, el('a', {href: editHref, 'data-link': ''}, 'Edit details')) : null))));
  const after = ctx.edit ? () => openEdit(ctx, claim, policy, out.version) : null;
  if (ctx.edit && !canEdit) return {title: 'Claim ' + claimNumber(id), node: el('div', {}, notice('info', claim.state === 'open' ? 'Editing is turned off for this view-only account.' : 'This claim is not open, so its details cannot change.'), node)};
  return {title: 'Claim ' + claimNumber(id), node, after};
}

const DRIVER_NONE = '', DRIVER_OTHER = 'other';
function openEdit(ctx, claim, policy, version) {
  const description = el('textarea', {name: 'description', rows: 4, maxlength: 2000}); description.value = claim.description;
  const police = el('input', {name: 'police', type: 'text', maxlength: 80, value: claim.police_report_number || ''});
  const driverSelect = policy.kind === 'auto' ? el('select', {name: 'driver'}, el('option', {value: DRIVER_NONE}, 'Not given'),
    policy.listed_people.map(p => el('option', {value: p.person_id}, p.name)), el('option', {value: DRIVER_OTHER}, 'Someone not on the policy')) : null;
  const otherName = el('input', {name: 'other', type: 'text', maxlength: 200});
  const otherField = field('Name of the driver', otherName);
  if (driverSelect) {
    driverSelect.value = !claim.driver ? DRIVER_NONE : claim.driver.kind === 'other' ? DRIVER_OTHER : claim.driver.person_id;
    if (claim.driver?.kind === 'other') otherName.value = claim.driver.name;
    const sync = () => { otherField.hidden = driverSelect.value !== DRIVER_OTHER; };
    driverSelect.addEventListener('change', sync); sync();
  }
  const back = () => { if (location.pathname.endsWith('/edit')) history.replaceState(null, '', '/claims/' + claim.id); };
  dialog({title: 'Edit claim details', intro: 'Change what happened, the police report number or the driver. Alderbrook Mutual sees the change at once.',
    body: el('div', {class: 'form-grid'}, field('What happened', description), field('Police report number', police, 'Optional. Leave it empty to remove it.'),
      driverSelect ? field('Who was driving', driverSelect) : null, driverSelect ? otherField : null),
    submitLabel: 'Save changes', onClose: back,
    submit: async () => {
      const args = {id: claim.id}, text = description.value.trim(), num = police.value.trim();
      let bad = false;
      if (!text) { fieldError(description, 'Tell us what happened.'); bad = true; }
      else if (text.length > 2000) { fieldError(description, 'Use at most 2,000 characters.'); bad = true; }
      if (driverSelect && driverSelect.value === DRIVER_OTHER && !otherName.value.trim()) { fieldError(otherName, 'Enter the name of the driver.'); bad = true; }
      if (bad) return false;
      if (text !== claim.description) args.description = text;
      if ((num || null) !== (claim.police_report_number ?? null)) args.police_report_number = num || null;
      if (driverSelect) {
        const v = driverSelect.value, driver = v === DRIVER_NONE ? null : v === DRIVER_OTHER ? {kind: 'other', name: otherName.value.trim()} : {kind: 'listed', person_id: v};
        if (JSON.stringify(driver) !== JSON.stringify(claim.driver ?? null)) args.driver = driver;
      }
      if (Object.keys(args).length === 1) { fieldError(description, 'Nothing changed. Change a field, or press Cancel.'); return false; }
      await write('claims.update', args, version);
      return true;
    }}).then(saved => { if (saved) ctx.navigate('/claims/' + claim.id, 'Claim details saved.', true); });
}

export async function paymentsPage(ctx) {
  const id = ctx.params[0];
  let out;
  try { out = await read('claims.get', {id}); }
  catch (e) { if (e.code !== 'not_found') throw e; return {title: 'Claim not found', node: el('section', {class: 'page narrow'}, el('h1', {}, 'Claim not found'), notice('error', 'No claim of yours has this number. ', link('/claims', 'See your claims')))}; }
  const claim = out.claim, items = (await read('payments.list', {id})).items, policy = ctx.policyOf(claim.policy_id);
  const total = items.reduce((a, p) => a + Math.round(p.amount * 100), 0) / 100;
  const payee = p => p.payee.kind === 'shop' ? p.payee.name : p.payee.kind === 'lienholder' ? (claim.lienholder?.name || 'Your lender') : 'You';
  const node = el('div', {class: 'page'},
    el('p', {class: 'crumbs'}, link('/claims/' + id, icon('back'), 'Claim ' + claimNumber(id))),
    el('h1', {}, 'Payments on claim ' + claimNumber(id)),
    el('p', {class: 'lead'}, COVERAGES[claim.coverage].name + ' · ' + subjectName(policy, claim.subject_id)),
    el('div', {class: 'stat-row'}, el('div', {class: 'stat'}, el('span', {class: 'sub'}, 'Paid on this claim'), el('strong', {}, money(total))),
      claim.path === 'repair' ? el('div', {class: 'stat'}, el('span', {class: 'sub'}, 'Still due'), el('strong', {}, money(claim.summary.still_due))) : el('div', {class: 'stat'}, el('span', {class: 'sub'}, 'Still due to you'), el('strong', {}, money(claim.summary.settlement.still_due_to_me))),
      el('div', {class: 'stat'}, el('span', {class: 'sub'}, 'Your deductible'), el('strong', {}, money(claim.deductible)))),
    items.length ? el('table', {class: 'table payments'}, el('thead', {}, el('tr', {}, ['Issued', 'Payment', 'Paid to', 'Reference', 'Amount'].map((h, i) => el('th', {class: i === 4 ? 'num' : null}, h)))),
      el('tbody', {}, items.map(p => el('tr', {'data-payment': p.id}, el('td', {'data-label': 'Issued'}, ctx.clock.date(p.issued_at)), el('td', {'data-label': 'Payment'}, PAYMENT_KINDS[p.kind]),
        el('td', {'data-label': 'Paid to'}, payee(p)), el('td', {'data-label': 'Reference'}, p.reference || 'None'), el('td', {class: 'num', 'data-label': 'Amount'}, money(p.amount))))))
      : emptyState(el('span', {class: 'empty-doc'}, icon('money')), 'No payment has been issued on this claim yet.'));
  return {title: 'Payments, claim ' + claimNumber(id), node};
}
