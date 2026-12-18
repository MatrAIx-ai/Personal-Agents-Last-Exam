// Recorded hours and disputes: the month's calendar and totals beside the timeline of its time records, with billed
// minutes, dispute windows, dispute and withdraw.
import {el, avatar, chip, RECORD_STATUS, DISPUTE_STATUS, hours, timeRange, stamp, localDate, monthTitle, monthName, monthBounds, shiftMonth, plainNote, clock, disputeWindow,
  addDays, plural, dateMonthDay, weekdayName} from '../lib.js';
import {disputeDialog, withdrawDisputeDialog} from './dialogs.js';

export default async function hoursPage(ctx) {
  const today = ctx.account.today, ym = /^\d{4}-\d{2}$/.test(ctx.query.get('month') || '') ? ctx.query.get('month') : today.slice(0, 7);
  const {from, to} = monthBounds(ym);
  const [recs, policy] = await ctx.read([['porchlight.records.list', {from, to}], ['porchlight.policy.get']]);
  const items = [...recs.items].sort((a, b) => b.check_in.localeCompare(a.check_in));
  const rep = ctx.account.account.role === 'representative';
  const billed = items.reduce((s, r) => s + r.billed_minutes, 0), recorded = items.reduce((s, r) => s + r.recorded_minutes, 0);
  const scheduled = items.reduce((s, r) => s + (r.visit?.scheduled_minutes || 0), 0);
  const openDisputes = items.filter(r => r.dispute?.status === 'open').length, canDispute = items.filter(r => r.can_dispute).length;
  const days = new Set(items.map(r => localDate(r.check_in)));

  // Left: the month, as the reference portal's Timeline shows its calendar beside the activity, with the month's
  // totals under it. Days with a recorded visit are marked.
  const first = ym + '-01', start = addDays(first, -((new Date(first + 'T12:00:00Z').getUTCDay() + 6) % 7));
  const cells = Array.from({length: 42}, (_, i) => addDays(start, i));
  const month = el('section', {class: 'card month-card', 'aria-label': 'Month'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Recorded hours'), el('span', {class: 'muted'}, plural(items.length, 'visit'))),
    el('div', {class: 'mini-toolbar'},
      el('a', {class: 'btn btn-ghost btn-small' + (ym === today.slice(0, 7) ? ' is-current' : ''), href: '/hours', 'data-link': true, 'data-testid': 'this-month'}, 'This month'),
      el('strong', {class: 'mini-title', 'data-testid': 'month-title'}, monthTitle(ym)),
      el('span', {class: 'pager', role: 'group', 'aria-label': 'Month'},
        el('a', {class: 'btn btn-quiet', href: '/hours?month=' + shiftMonth(ym, -1), 'data-link': true, 'data-testid': 'prev-month', 'aria-label': 'Previous month: ' + monthName(shiftMonth(ym, -1))}, '‹'),
        el('a', {class: 'btn btn-quiet', href: '/hours?month=' + shiftMonth(ym, 1), 'data-link': true, 'data-testid': 'next-month', 'aria-label': 'Next month: ' + monthName(shiftMonth(ym, 1))}, '›'))),
    el('div', {class: 'mini-cal', role: 'grid', 'aria-label': monthTitle(ym)},
      ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => el('span', {class: 'mini-dow', 'aria-hidden': 'true'}, d)),
      cells.map(d => el('span', {class: 'mini-day' + (d.slice(0, 7) !== ym ? ' other-month' : '') + (d === today ? ' today' : '') + (days.has(d) ? ' has-record' : '')}, String(Number(d.slice(8)))))),
    el('dl', {class: 'month-totals', 'data-testid': 'hours-tiles'},
      total('Visits recorded', String(items.length)), total('Scheduled', hours(scheduled)), total('Checked in', hours(recorded)), total('Billed', hours(billed), 'strong'),
      total('Open disputes', String(openDisputes), openDisputes ? 'amber' : ''), total('Still open for review', String(canDispute))),
    !rep ? el('p', {class: 'note-box', 'data-testid': 'scheduler-note'}, 'Only the representative can dispute recorded hours. You can review them here.') : null,
    el('p', {class: 'fine'}, 'Billed time is check-in to check-out rounded up to the next quarter hour. You can dispute a record once, until the end of the ' + ordinal(policy.dispute_days) + ' day after it was recorded. ',
      el('a', {href: '/policies#billing', 'data-link': true}, 'How hours are billed')));

  // Right: each recorded visit as an entry of the timeline, newest first.
  const feed = el('section', {class: 'card feed-card', 'aria-label': 'Recorded visits'},
    el('div', {class: 'card-head'}, el('h2', {}, 'Recorded visits'), el('span', {class: 'muted'}, monthTitle(ym))),
    items.length ? el('div', {class: 'feed', 'data-testid': 'timesheet'}, items.map(r => recordEntry(ctx, r, rep)))
      : el('div', {class: 'empty', 'data-testid': 'hours-empty'}, el('div', {class: 'empty-art', 'aria-hidden': 'true'}, '◷'), el('h2', {}, 'No recorded visits in ' + monthTitle(ym)),
        el('p', {}, 'Check-in and check-out times appear here after each completed visit.')));

  return {title: 'Hours & disputes', node: el('section', {class: 'page'}, el('div', {class: 'timeline-grid'}, month, feed))};
}

const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
const total = (label, value, tone = '') => el('div', {class: 'total ' + tone}, el('dt', {}, label), el('dd', {}, value));

function recordEntry(ctx, r, rep) {
  const win = disputeWindow(r, Date.parse(ctx.account.now));
  const v = r.visit, d = r.dispute, diff = r.recorded_minutes - (v?.scheduled_minutes || 0), day = localDate(r.check_in);
  const canDispute = r.can_dispute && rep && ctx.can('porchlight.record.dispute');
  const action = d?.status === 'open'
    ? el('button', {type: 'button', class: 'btn btn-small btn-ghost', disabled: !(rep && ctx.can('porchlight.dispute.withdraw')), 'data-testid': 'withdraw-dispute-' + r.id,
      title: rep ? false : 'Only the representative can withdraw a dispute', onclick: rep && ctx.can('porchlight.dispute.withdraw') ? () => withdrawDisputeDialog(ctx, r) : null}, 'Withdraw dispute')
    : r.can_dispute ? el('button', {type: 'button', class: 'btn btn-small btn-outline', disabled: !canDispute, 'data-testid': 'dispute-' + r.id,
      title: canDispute ? false : rep ? 'View-only access in this session' : 'Only the representative can dispute', onclick: canDispute ? () => disputeDialog(ctx, r) : null}, 'Dispute')
      : null;
  return el('article', {id: 'record-' + r.id, 'data-record': r.id, class: 'entry' + (d ? ' has-dispute' : '')},
    el('div', {class: 'entry-date'}, el('a', {href: '/visits/' + encodeURIComponent(r.visit_id), 'data-link': true, class: 'strong-link'}, dateMonthDay(day)),
      el('span', {class: 'muted'}, weekdayName(day))),
    el('div', {class: 'entry-main'},
      el('div', {class: 'entry-line'}, el('strong', {}, timeRange(r.check_in, r.check_out)), d ? chip(DISPUTE_STATUS, d.status) : chip(RECORD_STATUS, r.status)),
      el('span', {class: 'person'}, avatar(r.caregiver, 'sm'), el('strong', {}, r.caregiver?.name || '')),
      el('dl', {class: 'entry-facts'},
        el('div', {}, el('dt', {}, 'Scheduled'), el('dd', {}, v ? timeRange(v.start, v.end) : '—')),
        el('div', {}, el('dt', {}, 'Checked in – out'), el('dd', {}, timeRange(r.check_in, r.check_out), diff ? el('small', {class: 'muted block' + (diff >= 15 ? ' warn-text' : '')}, (diff > 0 ? hours(diff) + ' over' : hours(-diff) + ' under') + ' schedule') : null)),
        el('div', {class: 'num'}, el('dt', {}, 'Billed'), el('dd', {}, el('strong', {}, hours(r.billed_minutes)), r.original_billed_minutes !== r.billed_minutes ? el('small', {class: 'muted block strike'}, hours(r.original_billed_minutes)) : null)),
        el('div', {}, el('dt', {}, 'Review window'), el('dd', {'data-testid': 'window-' + r.id}, win.running ? win.text : el('span', {class: 'muted'}, win.text)))), // the status already says why a running window cannot be used
      d ? el('div', {class: 'dispute-detail', 'data-dispute-for': r.id},
        el('span', {}, el('strong', {}, 'Your dispute, ' + stamp(d.created_at) + ': '), 'arrived ' + clock(d.claimed_check_in) + ', left ' + clock(d.claimed_check_out) + ' · ' + hours(d.claimed_billed_minutes) + ' instead of ' + hours(d.billed_minutes_before) + '.'),
        el('span', {class: 'quote'}, '“' + d.reason + '”'),
        d.status === 'upheld' ? el('span', {class: 'ok-text'}, 'Upheld ' + stamp(d.decided_at) + ': billed time changed to ' + hours(d.billed_minutes_after) + '.') : null,
        d.status === 'rejected' ? el('span', {class: 'bad-text'}, 'Rejected ' + stamp(d.decided_at) + (plainNote(d.decision_reason) ? ': ' + d.decision_reason : '.')) : null,
        d.status === 'withdrawn' ? el('span', {class: 'muted'}, 'You withdrew it ' + stamp(d.updated_at) + '.') : null,
        d.status === 'open' ? el('span', {class: 'muted'}, 'Waiting for the agency\'s decision.') : null) : null),
    el('div', {class: 'entry-action actions-cell'}, action));
}
