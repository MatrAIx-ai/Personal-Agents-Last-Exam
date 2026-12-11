// Recorded hours and disputes: the month's time records, billed minutes, dispute windows, dispute and withdraw.
import {el, avatar, chip, RECORD_STATUS, DISPUTE_STATUS, hours, timeRange, stamp, dateShort, localDate, monthTitle, monthName, monthBounds, shiftMonth, plainNote, clock, endOf, disputeWindow} from '../lib.js';
import {disputeDialog, withdrawDisputeDialog} from './dialogs.js';

export default async function hoursPage(ctx) {
  const today = ctx.account.today, ym = /^\d{4}-\d{2}$/.test(ctx.query.get('month') || '') ? ctx.query.get('month') : today.slice(0, 7);
  const {from, to} = monthBounds(ym);
  const [recs, policy] = await ctx.read([['porchlight.records.list', {from, to}], ['porchlight.policy.get']]);
  const items = [...recs.items].sort((a, b) => a.check_in.localeCompare(b.check_in));
  const rep = ctx.account.account.role === 'representative';
  const billed = items.reduce((s, r) => s + r.billed_minutes, 0), recorded = items.reduce((s, r) => s + r.recorded_minutes, 0);
  const scheduled = items.reduce((s, r) => s + (r.visit?.scheduled_minutes || 0), 0);
  const openDisputes = items.filter(r => r.dispute?.status === 'open').length, canDispute = items.filter(r => r.can_dispute).length;

  const head = el('div', {class: 'page-head'},
    el('div', {}, el('span', {class: 'eyebrow'}, 'Recorded hours'), el('h1', {'data-testid': 'month-title'}, monthTitle(ym))),
    el('div', {class: 'pager', role: 'group', 'aria-label': 'Month'},
      el('a', {class: 'btn btn-quiet', href: '/hours?month=' + shiftMonth(ym, -1), 'data-link': true, 'data-testid': 'prev-month'}, '‹ ' + monthName(shiftMonth(ym, -1))),
      el('a', {class: 'btn btn-quiet' + (ym === today.slice(0, 7) ? ' is-current' : ''), href: '/hours', 'data-link': true, 'data-testid': 'this-month'}, 'This month'),
      el('a', {class: 'btn btn-quiet', href: '/hours?month=' + shiftMonth(ym, 1), 'data-link': true, 'data-testid': 'next-month'}, monthName(shiftMonth(ym, 1)) + ' ›')));

  const tiles = el('div', {class: 'tiles', 'data-testid': 'hours-tiles'},
    tile('Visits recorded', String(items.length)), tile('Scheduled', hours(scheduled)), tile('Checked in', hours(recorded)), tile('Billed', hours(billed), 'strong'),
    tile('Open disputes', String(openDisputes), openDisputes ? 'amber' : ''), tile('Still open for review', String(canDispute)));

  const table = items.length ? el('div', {class: 'card table-card'}, el('table', {class: 'table timesheet', 'data-testid': 'timesheet'},
    el('thead', {}, el('tr', {}, ['Date', 'Caregiver', 'Scheduled', 'Checked in – out', 'Billed', 'Review window', 'Status', ''].map(h => el('th', {scope: 'col'}, h)))),
    el('tbody', {}, items.flatMap(r => recordRows(ctx, r, rep)))))
    : el('div', {class: 'empty', 'data-testid': 'hours-empty'}, el('div', {class: 'empty-art', 'aria-hidden': 'true'}, '◷'), el('h2', {}, 'No recorded visits in ' + monthTitle(ym)),
      el('p', {}, 'Check-in and check-out times appear here after each completed visit.'));

  return {title: 'Hours & disputes', node: el('section', {class: 'wrap page'}, head, tiles,
    !rep ? el('p', {class: 'note-box', 'data-testid': 'scheduler-note'}, 'Only the representative can dispute recorded hours. You can review them here.') : null,
    table,
    el('p', {class: 'fine'}, 'Billed time is check-in to check-out rounded up to the next quarter hour. You can dispute a record once, until the end of the ' + ordinal(policy.dispute_days) + ' day after it was recorded. ',
      el('a', {href: '/policies#billing', 'data-link': true}, 'How hours are billed')))};
}

const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const tile = (label, value, tone = '') => el('div', {class: 'tile ' + tone}, el('span', {}, label), el('strong', {}, value));

function recordRows(ctx, r, rep) {
  const win = disputeWindow(r, Date.parse(ctx.account.now));
  const v = r.visit, d = r.dispute, diff = r.recorded_minutes - (v?.scheduled_minutes || 0);
  const canDispute = r.can_dispute && rep && ctx.can('porchlight.record.dispute');
  const action = d?.status === 'open'
    ? el('button', {type: 'button', class: 'btn btn-small btn-ghost', disabled: !(rep && ctx.can('porchlight.dispute.withdraw')), 'data-testid': 'withdraw-dispute-' + r.id,
      title: rep ? false : 'Only the representative can withdraw a dispute', onclick: rep && ctx.can('porchlight.dispute.withdraw') ? () => withdrawDisputeDialog(ctx, r) : null}, 'Withdraw dispute')
    : r.can_dispute ? el('button', {type: 'button', class: 'btn btn-small btn-outline', disabled: !canDispute, 'data-testid': 'dispute-' + r.id,
      title: canDispute ? false : rep ? 'View-only access in this session' : 'Only the representative can dispute', onclick: canDispute ? () => disputeDialog(ctx, r) : null}, 'Dispute')
      : null;
  const rows = [el('tr', {id: 'record-' + r.id, 'data-record': r.id, class: d ? 'has-dispute' : ''},
    el('td', {}, el('a', {href: '/visits/' + encodeURIComponent(r.visit_id), 'data-link': true, class: 'strong-link'}, dateShort(localDate(r.check_in)))),
    el('td', {}, el('span', {class: 'person'}, avatar(r.caregiver, 'xs'), r.caregiver?.name || '')),
    el('td', {}, v ? timeRange(v.start, v.end) : '—'),
    el('td', {}, timeRange(r.check_in, r.check_out), diff ? el('small', {class: 'muted block' + (diff >= 15 ? ' warn-text' : '')}, (diff > 0 ? hours(diff) + ' over' : hours(-diff) + ' under') + ' schedule') : null),
    el('td', {class: 'num'}, el('strong', {}, hours(r.billed_minutes)), r.original_billed_minutes !== r.billed_minutes ? el('small', {class: 'muted block strike'}, hours(r.original_billed_minutes)) : null),
    el('td', {'data-testid': 'window-' + r.id}, win.running ? win.text : el('span', {class: 'muted'}, win.text)), // the status column already says why a running window cannot be used
    el('td', {}, d ? chip(DISPUTE_STATUS, d.status) : chip(RECORD_STATUS, r.status)),
    el('td', {class: 'actions-cell'}, action))];
  if (d) rows.push(el('tr', {class: 'dispute-row', 'data-dispute-for': r.id}, el('td', {}), el('td', {colspan: 7},
    el('div', {class: 'dispute-detail'},
      el('span', {}, el('strong', {}, 'Your dispute, ' + stamp(d.created_at) + ': '), 'arrived ' + clock(d.claimed_check_in) + ', left ' + clock(d.claimed_check_out) + ' · ' + hours(d.claimed_billed_minutes) + ' instead of ' + hours(d.billed_minutes_before) + '.'),
      el('span', {class: 'quote'}, '“' + d.reason + '”'),
      d.status === 'upheld' ? el('span', {class: 'ok-text'}, 'Upheld ' + stamp(d.decided_at) + ': billed time changed to ' + hours(d.billed_minutes_after) + '.') : null,
      d.status === 'rejected' ? el('span', {class: 'bad-text'}, 'Rejected ' + stamp(d.decided_at) + (plainNote(d.decision_reason) ? ': ' + d.decision_reason : '.')) : null,
      d.status === 'withdrawn' ? el('span', {class: 'muted'}, 'You withdrew it ' + stamp(d.updated_at) + '.') : null,
      d.status === 'open' ? el('span', {class: 'muted'}, 'Waiting for the agency\'s decision.') : null))));
  return rows;
}
