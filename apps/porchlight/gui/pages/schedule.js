// Schedule: the month's services in a calendar, each entry with its time, service and staff member ("Tamsin O"), and the
// services the family asked for on their day, coloured by the agency's answer; for the selected week the hours against
// the authorization, private pay, fees and the family's requests.
import {el, cardHead, chip, VISIT_STATUS, CHANGE_STATUS, REQUEST_STATUS, CHANGE_KIND, mayWithdraw, hours, money, timeRange, when, weekRange, dateShort,
  dayNumber, stamp, plainNote, dayShort, clock, addDays, monthTitle, shiftMonth, staffName, localDate, canOpenRequests} from '../lib.js';
import {withdrawChangeDialog} from './dialogs.js';

export default async function schedule(ctx) {
  const today = ctx.account.today;
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(ctx.query.get('week') || '') ? ctx.query.get('week') : today;
  // The month on show is the month of the date asked for; like the reference portal's month view, its calendar has the
  // weeks that hold a day of the month, from the Monday on or before the 1st (five for December 2026). The week of the
  // date asked for is the selected week.
  const ym = asked.slice(0, 7), first = ym + '-01', gridStart = addDays(first, -((weekdayIndex(first) + 6) % 7));
  const monthDays = new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();
  const mondays = Array.from({length: Math.ceil(((weekdayIndex(first) + 6) % 7 + monthDays) / 7)}, (_, i) => addDays(gridStart, 7 * i));
  const reads = await ctx.read([['porchlight.week.get', {date: asked}], ['porchlight.changes.list'], ['porchlight.policy.get'], ...mondays.map(d => ['porchlight.week.get', {date: d}])]);
  const [w, changes, policy] = reads, weeks = reads.slice(3).map(r => r.week);
  const week = w.week, isThisWeek = today >= week.week_start && today <= week.week_end;
  const weekChanges = changes.items.filter(c => c.week === week.week_start);
  const visits = week.days.flatMap(d => d.visits);

  const head = el('div', {class: 'page-head'},
    el('h1', {}, 'Schedule'),
    ctx.account.account.access.allow_shift_requests ? actionButton(ctx, 'porchlight.change.create', 'Request New Service', () => ctx.navigate('/schedule/new' + (week.week_start > today ? '?date=' + week.week_start : '')), 'btn-primary', 'add-visit') : null);
  const toolbar = el('div', {class: 'cal-toolbar'},
    el('div', {class: 'cal-today'}, el('a', {class: 'btn btn-ghost', href: '/schedule', 'data-link': true, 'data-testid': 'this-week'}, 'Today'),
      el('span', {class: 'cal-date'}, dateMonthDayYear(today))),
    el('h2', {class: 'cal-title', 'data-testid': 'month-title'}, monthTitle(ym)),
    el('div', {class: 'pager', role: 'group', 'aria-label': 'Month'},
      el('a', {class: 'btn btn-quiet', href: '/schedule?week=' + shiftMonth(ym, -1) + '-01', 'data-link': true, 'data-testid': 'prev-month', 'aria-label': 'Previous month'}, '‹'),
      el('a', {class: 'btn btn-quiet', href: '/schedule?week=' + shiftMonth(ym, 1) + '-01', 'data-link': true, 'data-testid': 'next-month', 'aria-label': 'Next month'}, '›')));

  // The month calendar: one row per week, each visit opens its page. Services the family asked for and the agency
  // has not added show on their day too, blue while pending and red when declined. A day's entries are in the order they start.
  const askedShifts = changes.items.filter(c => c.kind === 'add' && ['pending', 'declined'].includes(c.status));
  const calendar = el('section', {class: 'card cal-card', 'aria-label': 'Visits by day', 'data-testid': 'calendar'},
    el('div', {class: 'cal-head', 'aria-hidden': 'true'}, ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => el('span', {}, d))),
    el('div', {class: 'cal-body'}, weeks.map(wk => el('div', {class: 'cal-week' + (wk.week_start === week.week_start ? ' selected' : ''), 'data-week': wk.week_start,
      ...(wk.week_start === week.week_start ? {'data-testid': 'week-board'} : {})},
      wk.days.map(day => el('div', {class: 'cal-day' + (day.date === today ? ' today' : '') + (day.date.slice(0, 7) !== ym ? ' other-month' : '') + (day.date < today ? ' past' : ''), 'data-date': day.date},
        el('a', {class: 'cal-num', href: '/schedule?week=' + day.date, 'data-link': true, 'aria-label': 'Week of ' + dateShort(wk.week_start)}, String(dayNumber(day.date))),
        [...day.visits.map(v => [v, visitCard(v)]), ...askedShifts.filter(c => localDate(c.start) === day.date).map(c => [c, requestCard(c, canOpenRequests(ctx.account.account.access))])]
          .sort(([a], [b]) => Date.parse(a.start) - Date.parse(b.start) || Date.parse(a.end) - Date.parse(b.end)).map(([, card]) => card)))))));

  // The selected week: hours against the authorization, charges and requests.
  const weekHead = el('div', {class: 'week-head'},
    el('div', {}, el('span', {class: 'eyebrow'}, isThisWeek ? 'This week' : week.week_start < today ? 'Past week' : 'Coming week'),
      el('h2', {'data-testid': 'week-title'}, weekRange(week.week_start, week.week_end))),
    el('div', {class: 'pager', role: 'group', 'aria-label': 'Week'},
      el('a', {class: 'btn btn-quiet', href: '/schedule?week=' + week.previous_week_start, 'data-link': true, 'data-testid': 'prev-week'}, '‹ Previous week'),
      el('a', {class: 'btn btn-quiet', href: '/schedule?week=' + week.next_week_start, 'data-link': true, 'data-testid': 'next-week'}, 'Next week ›')));
  const auth = week.authorized_minutes, counted = week.counted_minutes, projected = week.projected_minutes;
  const scale = Math.max(auth || 0, projected, counted, 60);
  const bar = el('div', {class: 'meter', role: 'img', 'aria-label': hours(counted) + ' scheduled of ' + hours(auth || 0) + ' authorized'},
    el('span', {class: 'meter-fill'}), el('span', {class: 'meter-pending'}), el('span', {class: 'meter-over'}), auth ? el('span', {class: 'meter-cap'}) : null);
  // CSSOM writes are allowed under the Host's style-src 'self' policy; inline style attributes are not.
  const within = auth ? Math.min(counted, auth) : counted;
  bar.children[0].style.width = Math.min(100, within / scale * 100) + '%';
  bar.children[2].style.left = Math.min(100, within / scale * 100) + '%';
  bar.children[2].style.width = Math.max(0, (counted - within) / scale * 100) + '%';
  bar.children[1].style.left = Math.min(100, counted / scale * 100) + '%';
  bar.children[1].style.width = Math.max(0, Math.min(100, (projected - counted) / scale * 100)) + '%';
  if (auth) bar.children[3].style.left = Math.min(100, auth / scale * 100) + '%';
  const over = Math.max(0, projected - (auth || 0));
  const hoursCard = el('section', {class: 'card hours-card', 'aria-label': 'Hours this week', 'data-testid': 'hours-summary'},
    el('div', {class: 'hours-top'},
      el('div', {}, el('span', {class: 'eyebrow'}, 'Hours this week'),
        el('p', {class: 'hours-big'}, el('strong', {'data-testid': 'counted'}, hours(counted)), el('span', {}, auth != null && week.authorization_period_id ? ' of ' + hours(auth) + ' authorized' : ' · no authorization this week'))),
      el('div', {class: 'hours-left'}, auth && week.authorization_period_id ? (projected <= auth ? [el('strong', {}, hours(auth - projected)), el('span', {}, 'left to schedule')] : [el('strong', {class: 'warn-text'}, hours(over)), el('span', {}, 'above authorization')]) : null)),
    bar,
    el('dl', {class: 'stat-row'},
      stat('Scheduled & completed', hours(counted)),
      stat('Pending requests', week.pending_change_minutes ? '+' + hours(week.pending_change_minutes) : 'None'),
      stat('Projected', hours(projected)),
      stat('Over authorization', over ? hours(over) : 'None', over ? 'warn' : '')));
  const moneyCard = el('section', {class: 'card money-card', 'aria-label': 'Charges this week', 'data-testid': 'money-summary'},
    el('span', {class: 'eyebrow'}, 'Your charges this week'),
    el('dl', {class: 'money-list'},
      moneyRow('Private pay you agreed to', week.private_pay_agreed_minutes ? hours(week.private_pay_agreed_minutes) + ' at ' + money(week.hourly_rate_cents) + '/h' : null, money(week.private_pay_agreed_cents)),
      week.private_pay_not_agreed_minutes ? moneyRow('Above authorization, not agreed', hours(week.private_pay_not_agreed_minutes) + ' at ' + money(week.hourly_rate_cents) + '/h · the agency will contact you', money(week.private_pay_not_agreed_cents), 'warn') : null,
      moneyRow('Late cancellation fees', week.late_cancellation_fee_minutes ? hours(week.late_cancellation_fee_minutes) + ' at ' + money(week.hourly_rate_cents) + '/h' : null, money(week.late_cancellation_fees_cents)),
      el('div', {class: 'money-total'}, el('dt', {}, 'Amount due'), el('dd', {'data-testid': 'amount-due'}, money(week.amount_due_cents)))));

  const reqList = el('section', {class: 'card', 'aria-label': 'Requests for this week', 'data-testid': 'week-requests'},
    cardHead('requests', 'Your requests for this week', el('span', {class: 'muted'}, plainCount(weekChanges.length))),
    weekChanges.length ? el('ul', {class: 'req-list'}, weekChanges.map(c => requestRow(ctx, c, visits))) :
      el('p', {class: 'empty-line'}, 'You have not asked for any changes to this week.'));

  return {title: 'Schedule', node: el('section', {class: 'page'}, head, toolbar, calendar,
    el('section', {class: 'week-panel', 'aria-label': 'Selected week', 'data-week': week.week_start}, weekHead, el('div', {class: 'summary-grid'}, hoursCard, moneyCard), reqList),
    el('p', {class: 'fine'}, 'Services count toward the week they start in. Free cancellation and change requests close ' + policy.notice_hours + ' hours before a service starts; a service lasts at least ' + hours(policy.minimum_visit_minutes) + '.'))};
}

const weekdayIndex = d => new Date(d + 'T12:00:00Z').getUTCDay();
const dateMonthDayYear = d => new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC'}).format(new Date(d + 'T12:00:00Z'));
const plainCount = n => n === 0 ? '' : n === 1 ? '1 request' : n + ' requests';
const stat = (label, value, tone = '') => el('div', {class: 'stat ' + tone}, el('dt', {}, label), el('dd', {}, value));
const moneyRow = (label, detail, value, tone = '') => el('div', {class: 'money-row ' + tone}, el('dt', {}, label, detail ? el('small', {}, detail) : null), el('dd', {}, value));

// The entry's time, as "9:00 AM - 12:00 PM": a narrow day breaks it only after the dash.
const visitTime = v => el('span', {class: 'visit-time'}, timeRange(v.start, v.end).replace('-\u00a0', '- '));

// A calendar entry as the reference portal writes it: the time, the service and the staff member ("Tamsin O"), or
// "No Staff". As there, the state is the entry's colour (green booked or done, yellow cancelled, blue with a change
// pending, pink without staff or when the caregiver did not come); its words are in the entry's title and accessible
// name, and Service Details says it.
function visitCard(v) {
  const who = v.caregiver ? staffName(v.caregiver) : 'No Staff';
  const state = [VISIT_STATUS[v.status]?.[0] || v.status, v.pending_change_id ? 'change pending' : null, v.late ? 'late cancellation fee ' + money(v.fee_cents) : null].filter(Boolean).join(', ');
  return el('a', {class: 'visit-card status-' + v.status + (v.pending_change_id ? ' change-pending' : ''), title: state,
    'aria-label': [timeRange(v.start, v.end), v.service, who, state].join(', '), href: '/visits/' + encodeURIComponent(v.id), 'data-link': true, 'data-visit': v.id},
    visitTime(v), el('span', {class: 'visit-service'}, v.service), el('span', {class: 'visit-who'}, who));
}
// A requested service on its day, blue while pending and red when declined; it opens the request's page for a member
// who may see Shift Requests.
function requestCard(c, open) {
  const who = c.caregiver ? staffName(c.caregiver) : 'No Staff', state = 'Requested service, ' + REQUEST_STATUS[c.status][0].toLowerCase();
  return el(open ? 'a' : 'div', {class: 'visit-card request-card req-' + c.status, title: state, 'data-request': c.id,
    ...(open ? {href: '/requests/' + encodeURIComponent(c.id), 'data-link': true, 'aria-label': [timeRange(c.start, c.end), c.service || 'New service', who, state].join(', ')} : {})},
    visitTime(c), el('span', {class: 'visit-service'}, c.service || 'New service'),
    el('span', {class: 'visit-who'}, who), open ? null : el('span', {class: 'sr-only'}, state));
}

function requestRow(ctx, c, visits) {
  const v = visits.find(x => x.id === c.visit_id);
  const what = c.kind === 'add' ? (c.service || 'New service') + ' ' + when(c.start, c.end)
    : c.kind === 'move' ? 'Move ' + when(c.previous_start, c.previous_end) + ' to ' + when(c.start, c.end)
    : 'Extend the ' + dayShort(c.previous_start) + ' visit to end at ' + clock(c.end);
  return el('li', {class: 'req', 'data-change': c.id},
    el('span', {class: 'req-kind kind-' + c.kind}, CHANGE_KIND[c.kind]),
    el('div', {class: 'req-main'}, el('strong', {}, what),
      el('span', {class: 'muted'}, c.status === 'pending' ? 'Asked ' + stamp(c.created_at) + ' · lapses ' + stamp(c.lapses_at) + ' if not decided'
        : (c.decided_at ? cap(c.status) + ' ' + stamp(c.decided_at) : 'Asked ' + stamp(c.created_at)) + (c.agreed_minutes ? ' · private pay agreed for ' + hours(c.agreed_minutes) : '')),
      plainNote(c.note) ? el('span', {class: 'req-note'}, '“' + c.note + '”') : null,
      c.reason && plainNote(c.reason) ? el('span', {class: 'req-note'}, 'Agency: ' + c.reason) : null),
    chip(CHANGE_STATUS, c.status),
    el('span', {class: 'req-actions'},
      v ? el('a', {href: '/visits/' + encodeURIComponent(v.id), 'data-link': true, class: 'btn btn-small btn-quiet'}, 'View Service') : null,
      c.kind === 'add' && canOpenRequests(ctx.account.account.access) ? el('a', {href: '/requests/' + encodeURIComponent(c.id), 'data-link': true, class: 'btn btn-small btn-quiet'}, 'View Request') : null,
      c.status === 'pending' && mayWithdraw(ctx.account.account.access, c) ? actionButton(ctx, 'porchlight.change.withdraw', 'Withdraw', () => withdrawChangeDialog(ctx, c), 'btn-small btn-ghost', 'withdraw-' + c.id) : null));
}
const cap = s => String(s).replace(/^./, x => x.toUpperCase());

export function actionButton(ctx, tool, label, onclick, cls = '', testid) {
  const allowed = ctx.can(tool);
  return el('button', {type: 'button', class: 'btn ' + cls, disabled: !allowed, title: allowed ? false : 'View-only access in this session',
    'data-testid': testid || false, onclick: allowed ? onclick : null}, label);
}
