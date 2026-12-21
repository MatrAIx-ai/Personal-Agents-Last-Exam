// Visit details: one visit, its caregiver, deadlines, billing, requests, offers, time record and history, with
// cancel, shorten, change request (a page of its own) and withdraw.
import {el, avatar, chip, markBadge, VISIT_STATUS, CHANGE_STATUS, OFFER_STATUS, DISPUTE_STATUS, RECORD_STATUS, CHANGE_KIND, hours, money,
  timeRange, when, stamp, dayLong, zoneAbbr, localDate, plainNote, firstName, clock, dayShort, dateMonthDay, phone, endOf, disputeWindow} from '../lib.js';
import {cancelDialog, shortenDialog, withdrawChangeDialog, offerDialog} from './dialogs.js';
import {actionButton} from './schedule.js';
import {usualCaregiver} from './offers.js';

export default async function visitPage(ctx) {
  const id = ctx.params[0];
  let v, changes, offers, policy, roster;
  try {
    [v, changes, offers, policy, roster] = await ctx.read([['porchlight.visit.get', {id}], ['porchlight.changes.list', {visit_id: id}], ['porchlight.offers.list', {visit_id: id}], ['porchlight.policy.get'], ['porchlight.caregivers.list']]);
  } catch (error) {
    if (error.code !== 'not_found') throw error;
    return {title: 'Visit not found', node: el('section', {class: 'page'}, el('div', {class: 'empty big', 'data-testid': 'visit-missing'},
      el('h1', {}, 'We could not find that visit'), el('p', {}, 'It may have been removed, or the link is out of date.'),
      el('a', {href: '/schedule', 'data-link': true, class: 'btn btn-primary'}, 'Back to the schedule')))};
  }
  v = v.visit;
  const names = new Map(roster.items.map(c => [c.id, c]));
  const usual = v.caregiver ? null : usualCaregiver(v, names);
  let record = null;
  if (v.record_id) {
    const day = localDate(v.start);
    const [recs] = await ctx.read([['porchlight.records.list', {from: day, to: day}]]);
    record = recs.items.find(r => r.id === v.record_id) || null;
  }
  const role = ctx.account.account.role, open = !['cancelled', 'completed', 'caregiver_no_show'].includes(v.status) && !v.final;
  const pendingChange = changes.items.find(c => c.status === 'pending');
  const pendingOffer = offers.items.find(o => o.status === 'pending');
  const cost = v.cancel_now || {};
  const lateBlocked = cost.late && cost.needs_representative && role !== 'representative';
  // The run's current instant (account.get "now") decides what the page offers; the App's answer stays the final word.
  const now = Date.parse(ctx.account.now), started = now > Date.parse(v.start);
  const requestDeadline = requestBy(v, policy), requestsClosed = now > Date.parse(requestDeadline);

  const crumbs = el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: '/schedule?week=' + v.week_start, 'data-link': true, 'data-testid': 'back-to-week'}, '‹ Week of ' + dateMonthDay(v.week_start)),
    el('span', {}, ' / '), el('span', {}, 'Visit on ' + dayShort(v.start)));

  // The visit's fields in two columns, as the reference portal's Service Details shows a shift.
  const caregiverValue = v.caregiver
    ? el('span', {class: 'person'}, avatar(v.caregiver, 'xs'), el('a', {href: '/caregivers/' + encodeURIComponent(v.caregiver.id), 'data-link': true, class: 'strong-link'}, v.caregiver.name), markBadge(v.caregiver.mark))
    : el('span', {class: 'person'}, el('span', {class: 'avatar avatar-xs avatar-empty', 'aria-hidden': 'true'}, '?'), v.status === 'awaiting_substitute' ? 'Substitute being arranged' : v.status === 'unfilled' ? 'Not covered' : 'No caregiver assigned');
  const left = [
    field(v.status === 'awaiting_substitute' && v.caregiver ? 'Scheduled caregiver (cannot come)' : 'Caregiver', caregiverValue,
      !v.caregiver && usual ? usual.name + ' was scheduled but cannot come.' : v.caregiver?.note ? '“' + v.caregiver.note + '”' : null, 'caregiver'),
    field('Length', hours(v.length_minutes)),
    field('Counts toward the week', v.counted_minutes ? hours(v.counted_minutes) : 'Not counted', el('a', {href: '/schedule?week=' + v.week_start, 'data-link': true}, 'Week of ' + dateMonthDay(v.week_start))),
    field('Free cancellation until', stamp(v.notice_limit), !open ? null : started ? 'The visit has started' : cost.late ? 'Passed — cancelling now costs ' + money(cost.fee_cents)
      : now > Date.parse(v.notice_limit) ? 'Passed, but cancelling this visit is still free' : 'Cancelling now is free'),
    v.status === 'completed' ? field('Billed', hours(v.billed_minutes ?? v.counted_minutes)) : null,
    v.status === 'cancelled' ? field('Cancelled by', v.cancelled_by === 'family' ? 'Your family' : 'The agency', v.cancel_reason ? '“' + v.cancel_reason + '”' : null) : null,
    v.late ? field('Late cancellation fee', money(v.fee_cents), hours(v.fee_minutes) + ' at ' + money(policy.hourly_rate_cents) + '/h') : null];
  const right = [
    field('Date', dayLong(v.start)),
    field('Time', el('span', {}, timeRange(v.start, v.end) + ' ' + zoneAbbr(v.start), ' ',
      open && started ? el('span', {class: 'flag flag-amber', 'data-testid': 'under-way'}, now < Date.parse(v.end) ? 'Under way' : 'Ended, not yet recorded') : null)),
    field('Address', ctx.account.client.address),
    field('Care recipient', ctx.account.client.name)];
  const details = el('section', {class: 'detail-card card', 'data-testid': 'visit-details'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Visit details'), chip(VISIT_STATUS, v.status)),
    el('div', {class: 'field-box'}, el('dl', {class: 'field-col'}, left), el('dl', {class: 'field-col'}, right)));

  // Actions with their limits: the buttons sit in the title row; each one's rule and, when it cannot be used, the
  // reason are listed under the visit.
  const canShorten = open && v.status === 'scheduled' && !started && !pendingChange;
  const canRequest = open && v.status === 'scheduled' && !started && !requestsClosed && !pendingChange;
  const requestReason = pendingChange ? 'A request for this visit is already waiting for the agency.'
    : started ? 'This visit has started. Call the care team for a change today.'
    : v.status !== 'scheduled' ? (v.status === 'awaiting_substitute' ? 'While the agency arranges a substitute, the visit cannot be moved or extended.' : 'This visit has no caregiver, so it cannot be moved or extended. Ask for an extra visit instead.')
    : requestsClosed ? 'Change requests closed ' + stamp(requestDeadline) + '. Call the care team for a same-day change.' : null;
  const actions = open ? [
    action(ctx, 'porchlight.visit.cancel', cost.late ? 'Cancel visit · ' + money(cost.fee_cents) + ' fee' : 'Cancel visit',
      started ? 'A visit can be cancelled until it starts.' : cost.late ? 'Free cancellation ended ' + stamp(v.notice_limit) + '.' : now > Date.parse(v.notice_limit) ? 'No fee applies to this visit.' : 'Free until ' + stamp(v.notice_limit) + '.',
      cost.allowed !== false && !started && !lateBlocked ? () => cancelDialog(ctx, v, policy) : null,
      started ? 'This visit has started and can no longer be cancelled.' : lateBlocked ? 'Only the representative can cancel after the free cancellation limit.' : cost.allowed === false ? 'This visit can no longer be cancelled.' : null, 'cancel', 'btn-danger-outline'),
    action(ctx, 'porchlight.visit.shorten', 'Shorten visit', 'End earlier, down to the ' + hours(policy.minimum_visit_minutes) + ' minimum. Billed for the shorter time.',
      canShorten ? () => shortenDialog(ctx, v, policy) : null,
      v.status !== 'scheduled' ? 'Only a scheduled visit with its caregiver can be shortened.' : started ? 'This visit has started. Call the care team to end it earlier.' : pendingChange ? 'Withdraw the waiting request first.' : null, 'shorten', 'btn-outline'),
    action(ctx, 'porchlight.change.create', 'Request a change', requestsClosed ? 'Move it to another time or extend it. Requests had to be made by ' + stamp(requestDeadline) + '.'
      : 'Move it to another time or extend it. Ask by ' + stamp(requestDeadline) + ' at the latest.',
      canRequest ? () => ctx.navigate('/visits/' + encodeURIComponent(v.id) + '/change') : null, requestReason, 'request-change', 'btn-primary')] : [];
  const rules = el('section', {class: 'rules-card card', 'data-testid': 'visit-actions'},
    el('h2', {}, 'Changing this visit'),
    !open ? el('p', {class: 'muted', 'data-testid': 'closed-note'}, {
      completed: 'This visit has taken place. Questions about its recorded time go through Hours & disputes.',
      cancelled: 'This visit was cancelled and is closed to changes.',
      caregiver_no_show: 'The caregiver did not arrive for this visit, so it is not billed. Call the care team if you need help.',
      unfilled: 'This visit was not covered and its time has passed. It is not billed.'
    }[v.status] || 'This visit is closed to changes.') : el('ul', {class: 'rule-list'}, actions.map(a => a.rule)),
    el('p', {class: 'help-line'}, 'For a change within ' + policy.notice_hours + ' hours, call the care team at ', el('strong', {}, phone(ctx.account.agency.phone)), '. ',
      el('a', {href: '/policies', 'data-link': true, class: 'link'}, 'Cancellation and change rules')));

  const head = el('div', {class: 'page-head'},
    el('div', {class: 'head-title'}, crumbs, el('h1', {'data-testid': 'visit-title'}, 'Visit on ' + dayShort(v.start))),
    actions.length ? el('div', {class: 'head-actions'}, actions.map(a => a.button)) : null);

  return {title: 'Visit on ' + dayShort(v.start), node: el('section', {class: 'page'}, head, details,
    pendingOffer ? offerCard(ctx, pendingOffer, v, policy) : null,
    pendingChange ? changeCard(ctx, pendingChange) : null,
    rules,
    record ? recordCard(record, now) : null,
    changes.items.filter(c => c !== pendingChange).length || offers.items.filter(o => o !== pendingOffer).length ? el('section', {class: 'earlier-card card'},
      el('h2', {}, 'Earlier requests and offers'),
      el('ul', {class: 'mini-list'}, changes.items.filter(c => c !== pendingChange).map(c => el('li', {}, el('span', {}, CHANGE_KIND[c.kind] + ' request · asked ' + stamp(c.created_at)), chip(CHANGE_STATUS, c.status))),
        offers.items.filter(o => o !== pendingOffer).map(o => el('li', {}, el('span', {}, 'Substitute ' + o.caregiver.name + ' · offered ' + stamp(o.created_at)), chip(OFFER_STATUS, o.status))))) : null,
    el('section', {class: 'history-card card', 'data-testid': 'visit-history'}, el('h2', {}, 'History'), el('ol', {class: 'timeline'}, [...v.history].reverse().map(h => historyItem(h, names)))))};
}

function requestBy(v, policy) { return new Date(Date.parse(v.start) - policy.notice_hours * 3600000).toISOString(); }
const field = (label, value, sub, key) => el('div', {class: 'vfield', ...(key ? {'data-field': key} : {})}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));
const fact = (label, value, sub) => el('div', {class: 'fact'}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));

// A button for the title row and its rule for the list under the visit. A button that cannot be used is disabled and
// its reason is shown with its rule.
function action(ctx, tool, label, text, onclick, blockedReason, testid, cls) {
  const viewOnly = !ctx.can(tool), reason = viewOnly ? 'View-only access in this session.' : blockedReason;
  const button = el('button', {type: 'button', class: 'btn ' + cls, disabled: !!reason || !onclick, 'data-testid': testid, onclick: !reason && onclick ? onclick : null}, label);
  const rule = el('li', {class: 'rule' + (reason || !onclick ? ' is-blocked' : '')}, el('strong', {}, label.replace(/ ·.*$/, '')),
    el('span', {class: 'action-text'}, text), reason ? el('span', {class: 'action-reason', 'data-testid': testid + '-reason'}, reason) : null);
  return {button, rule};
}

function changeCard(ctx, c) {
  return el('section', {class: 'pending-card card', 'data-testid': 'pending-change'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Your ' + CHANGE_KIND[c.kind].toLowerCase() + ' request'), chip(CHANGE_STATUS, c.status)),
    el('p', {}, c.kind === 'move' ? 'Move to ' + when(c.start, c.end) : c.kind === 'extend' ? 'Extend to end at ' + clock(c.end) + ' (' + timeRange(c.start, c.end) + ')' : when(c.start, c.end)),
    el('p', {class: 'muted'}, 'Asked ' + stamp(c.created_at) + '. If the agency has not decided by ' + stamp(c.lapses_at) + ', the request lapses and the visit stays as it is.'),
    plainNote(c.note) ? el('p', {class: 'quote'}, '“' + c.note + '”') : null,
    c.agreed_minutes ? el('p', {class: 'muted'}, 'You agreed to private pay for up to ' + hours(c.agreed_minutes) + '.') : null,
    actionButton(ctx, 'porchlight.change.withdraw', 'Withdraw request', () => withdrawChangeDialog(ctx, c), 'btn-ghost btn-small', 'withdraw-change'));
}

function offerCard(ctx, o, v, policy) {
  return el('section', {class: 'offer-inline card pending-card', 'data-testid': 'pending-offer'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Substitute offered'), chip(OFFER_STATUS, o.status)),
    el('div', {class: 'cg-strip small'}, avatar(o.caregiver, 'md'), el('div', {}, el('strong', {}, o.caregiver.name), markBadge(o.caregiver.mark),
      el('p', {class: 'muted'}, 'Answer by ' + stamp(o.respond_by) + '. After that the offer expires and the visit is not covered.'))),
    el('div', {class: 'btn-row'},
      actionButton(ctx, 'porchlight.offer.respond', 'Accept', () => offerDialog(ctx, o, 'accept', {usual: v.caregiver, policy}), 'btn-primary btn-small', 'offer-accept'),
      actionButton(ctx, 'porchlight.offer.respond', 'Decline', () => offerDialog(ctx, o, 'decline', {usual: v.caregiver, policy}), 'btn-ghost btn-small', 'offer-decline')));
}

function recordCard(r, now) {
  const win = disputeWindow(r, now);
  return el('section', {class: 'record-card card', 'data-testid': 'visit-record'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Recorded time'), r.dispute ? chip(DISPUTE_STATUS, r.dispute.status) : chip(RECORD_STATUS, r.status)),
    el('dl', {class: 'facts compact'},
      fact('Checked in – out', timeRange(r.check_in, r.check_out)),
      fact('Recorded', hours(r.recorded_minutes)),
      fact('Billed', hours(r.billed_minutes), r.original_billed_minutes !== r.billed_minutes ? 'was ' + hours(r.original_billed_minutes) : null),
      fact('Dispute window', win.text, win.reason)),
    el('a', {href: '/hours?month=' + localDate(r.check_in).slice(0, 7) + '#record-' + r.id, 'data-link': true, class: 'link'}, r.can_dispute ? 'Review or dispute in Hours & disputes' : 'See it in Hours & disputes'));
}

const HISTORY = {
  created: 'Visit scheduled', cancelled: 'Visit cancelled', shortened: 'Visit shortened', moved: 'Visit moved', extended: 'Visit extended',
  retimed: 'Times changed by the agency', reassigned: 'Caregiver changed by the agency', substitute_needed: 'Caregiver cannot come; agency looking for a substitute',
  substitute_accepted: 'Substitute accepted', completed: 'Visit completed', caregiver_no_show: 'Caregiver did not arrive'
};
function historyItem(h, names) {
  const who = h.caregiver_id && names.get(h.caregiver_id) ? ' · ' + names.get(h.caregiver_id).name : '';
  const note = h.note === 'Published by the agency.' ? 'Published by the agency' : /Added on request/.test(h.note || '') ? 'Added after your request was approved'
    : /^Request .* approved\.$/.test(h.note || '') ? 'After your request was approved' : plainNote(h.note);
  return el('li', {class: 'tl-item tl-' + h.action}, el('span', {class: 'tl-dot', 'aria-hidden': 'true'}),
    el('div', {}, el('strong', {}, HISTORY[h.action] || h.action.replace(/_/g, ' ')), el('span', {class: 'muted'}, stamp(h.at)),
      h.start && h.end && h.action !== 'completed' ? el('span', {class: 'tl-detail'}, when(h.start, h.end) + who) : null,
      note ? el('span', {class: 'tl-detail'}, note) : null));
}
