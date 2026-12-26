import {read, write, can} from './api.js';
import {el, fill, fieldError, numberProblem, readableDates, icon, link, badge, notice, errorNotice, emptyState, tabs, ring, bar, dialog, setBusy} from './ui.js';
import {LEAVE_STATES, ENTRY_REASONS, hours, plural, leaveIcon} from './format.js';

function timeOffTabs(current) {
  const items = [['overview', '/time-off', 'My time off'], can('leave.request') ? ['request', '/time-off/request', 'Request time off'] : null, ['history', '/time-off/history', 'History']].filter(Boolean);
  return tabs(items, current);
}

const leaveBadge = state => badge(...(LEAVE_STATES[state] || [state, 'muted']));
const typeIcon = id => el('span', {class: 'leave-icon leave-' + id}, icon(leaveIcon(id)));
export const cancellable = (r, today) => r.state === 'pending' || (r.state === 'approved' && r.start > today);
const managerName = (office, personId) => personId === office.emp.employment.manager.person_id ? office.emp.employment.manager.name : 'Your manager';

export function cancelLeave(ctx, r, typeName, after) {
  const reason = el('textarea', {name: 'reason', id: 'cancel-reason', rows: 3, maxlength: 2000});
  return dialog({
    title: 'Cancel this request?', danger: true, submitLabel: 'Cancel request',
    body: el('div', {}, el('p', {}, typeName + ', ' + ctx.office.range(r.start, r.end) + ', ' + hours(r.hours) + '.'),
      el('p', {class: 'muted'}, 'The hours go back to your balance. A cancelled request cannot be opened again; send a new one instead.'),
      el('label', {for: 'cancel-reason'}, 'Reason (optional)'), reason),
    submit: async form => {
      const text = String(form.get('reason') || '').trim();
      const {version} = await read('employment.get');
      return write('leave.cancel', {id: r.id, ...(text ? {reason: text} : {})}, version);
    },
  }).then(done => { if (done) ctx.navigate(after, 'Request cancelled. ' + hours(r.hours) + ' of ' + typeName + ' are free again.'); });
}

function requestRow(ctx, r, types) {
  const name = types.get(r.leave_type_id)?.name || r.leave_type_id;
  const actions = el('div', {class: 'row-actions'}, link('/time-off/requests/' + encodeURIComponent(r.id), 'View'),
    can('leave.cancel') && cancellable(r, ctx.office.today) ? el('button', {type: 'button', class: 'button small danger-ghost', 'aria-label': 'Cancel ' + name + ' ' + ctx.office.range(r.start, r.end), onclick: () => cancelLeave(ctx, r, name, location.pathname + location.search)}, 'Cancel') : null);
  return el('li', {class: 'leave-row', 'data-request': r.id}, typeIcon(r.leave_type_id),
    el('div', {class: 'leave-main'}, el('span', {class: 'strong'}, ctx.office.range(r.start, r.end)), el('span', {class: 'muted small'}, name + ' · ' + plural(r.days.length, 'day') + ' · ' + hours(r.hours))),
    el('div', {class: 'leave-note'}, r.note || ''),
    el('div', {class: 'leave-state'}, leaveBadge(r.state), r.flags.includes('lapsing') ? el('span', {class: 'small warn-text'}, 'Lapses if not approved by ' + ctx.office.day(r.start)) : null),
    actions);
}

export async function timeOffPage(ctx) {
  const {office, flash} = ctx;
  const [balances, list] = await Promise.all([read('leave.balances'), read('leave.list')]);
  const types = new Map(balances.items.map(b => [b.leave_type_id, b]));
  const upcoming = list.items.filter(r => (r.state === 'pending' || r.state === 'approved') && r.end >= office.today).sort((a, b) => a.start.localeCompare(b.start));
  const past = list.items.filter(r => !upcoming.includes(r)).sort((a, b) => b.start.localeCompare(a.start)).slice(0, 5);
  const cards = el('div', {class: 'balance-cards'}, balances.items.map(b => el('article', {class: 'card balance-card', 'data-type': b.leave_type_id},
    el('div', {class: 'balance-head'}, typeIcon(b.leave_type_id), el('h2', {}, b.name)),
    el('div', {class: 'balance-body'}, ring([{value: b.available, tone: 'free'}, {value: b.pending_hours, tone: 'waiting'}, {value: b.approved_hours, tone: 'used'}], hours(b.available), b.name + ': ' + hours(b.available) + ' available'),
      el('dl', {class: 'balance-facts'},
        el('dt', {}, 'Available'), el('dd', {class: 'available'}, hours(b.available)),
        el('dt', {}, 'Waiting for approval'), el('dd', {}, hours(b.pending_hours)),
        el('dt', {}, 'Approved, not taken'), el('dd', {}, hours(b.approved_hours)),
        el('dt', {}, 'Earned each pay'), el('dd', {}, hours(b.accrual_per_period)))),
    el('p', {class: 'small muted'}, b.carryover_cap == null ? 'No carryover limit.' : b.carryover_cap === 0 ? 'No hours carry over after ' + office.day(b.next_carryover_date) + '.' : 'Up to ' + hours(b.carryover_cap) + ' carry over on ' + office.day(b.next_carryover_date) + '.'),
    b.expiring > 0 ? el('p', {class: 'small warn-text'}, icon('warn'), hours(b.expiring) + ' will expire on ' + office.day(b.next_carryover_date) + '.') : null)));
  return {title: 'My time off', node: el('section', {class: 'page'}, timeOffTabs('overview'),
    el('div', {class: 'page-head'}, el('h1', {}, 'My time off'), can('leave.request') ? link('/time-off/request', el('span', {class: 'button primary'}, icon('plus'), 'Request time off')) : null),
    flash ? notice('success', flash) : null,
    cards,
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, 'Upcoming time off'), el('span', {class: 'muted'}, plural(upcoming.length, 'request'))),
      upcoming.length ? el('ul', {class: 'leave-list'}, upcoming.map(r => requestRow(ctx, r, types))) : emptyState('sun', 'No time off is planned.')),
    el('section', {class: 'card list-card'}, el('div', {class: 'list-head'}, el('h2', {}, 'Recent requests'), link('/time-off/history', 'See full history')),
      past.length ? el('ul', {class: 'leave-list'}, past.map(r => requestRow(ctx, r, types))) : emptyState('history', 'No past requests.'))),
  };
}

export async function requestPage(ctx) {
  const {office} = ctx;
  const balances = await read('leave.balances');
  const version = office.emp.version;
  const field = (label, id, input, help) => el('div', {class: 'field'}, el('label', {for: id}, label), input, help ? el('span', {class: 'help'}, help) : null);
  const type = el('select', {id: 'leave-type', name: 'type', required: true}, el('option', {value: ''}, 'Choose a type'),
    balances.items.map(b => el('option', {value: b.leave_type_id}, b.name + ' (' + hours(b.available) + ' available)')));
  const start = el('input', {type: 'date', id: 'leave-start', name: 'start', required: true});
  const end = el('input', {type: 'date', id: 'leave-end', name: 'end', required: true});
  const perDay = el('input', {type: 'number', id: 'leave-hours', name: 'hours', min: '0.1', max: '8', step: '0.1', value: '8', required: true});
  const HOURS = {min: 0.1, max: 8, decimals: 1, name: 'Hours each working day'};
  const note = el('textarea', {id: 'leave-note', name: 'note', rows: 4, maxlength: 2000});
  const summary = el('div', {class: 'preview', 'aria-live': 'polite'}, el('p', {class: 'muted'}, 'Pick a type and the days to see the hours.'));
  const message = el('div', {class: 'form-message'});
  let ticket = 0, timer = null;
  const values = () => ({id: type.value, start: start.value, end: end.value || start.value, hours_per_day: Number(perDay.value)});
  function dateProblem(input, required) {
    const d = input.value;
    if (!d) return required ? 'Pick the first day.' : null;
    const ok = /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= '2025-01-01' && d <= '2999-12-31' && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
    return ok ? null : 'Type a real date from Jan 1, 2025 on, with a 4-digit year.';
  }
  function check(all) {
    let ok = true;
    if (all) ok = fieldError(type, type.value ? null : 'Choose a time off type.') && ok;
    ok = fieldError(start, dateProblem(start, all)) && ok;
    ok = fieldError(end, dateProblem(end, false)) && ok;
    ok = fieldError(perDay, numberProblem(perDay.value, HOURS)) && ok;
    return ok;
  }
  async function preview() {
    const v = values(), my = ++ticket;
    if (!check(false)) { fill(summary, el('p', {class: 'muted'}, 'Fix the marked field to see the summary.')); return; }
    if (!v.id || !v.start) { fill(summary, el('p', {class: 'muted'}, 'Pick a type and the days to see the hours.')); return; }
    let p;
    try { p = await read('leave.preview', v); } catch (e) { if (my === ticket) fill(summary, errorNotice(e)); return; }
    if (my !== ticket) return;
    const b = balances.items.find(x => x.leave_type_id === v.id);
    fill(summary, 
      el('h3', {}, typeIcon(v.id), b.name),
      el('p', {class: 'big'}, hours(p.hours), el('span', {class: 'muted small'}, ' on ' + plural(p.working_days, 'working day'))),
      p.days.length ? el('ul', {class: 'day-chips'}, p.days.map(d => el('li', {}, office.weekday(d).replace(/, \d{4}$/, '')))) : null,
      el('div', {class: 'before-after'}, el('div', {}, el('span', {class: 'small muted'}, 'Available now'), el('span', {class: 'strong', 'data-before': ''}, hours(p.available_before))),
        icon('next'), el('div', {}, el('span', {class: 'small muted'}, 'After this request'), el('span', {class: p.available_after < 0 ? 'strong bad-text' : 'strong', 'data-after': ''}, hours(p.available_after)))),
      bar([{value: Math.max(0, p.available_after), tone: 'free', label: 'Left'}, {value: Math.min(p.hours, p.available_before), tone: 'waiting', label: 'This request'}], 'Hours before and after'),
      p.failures.length ? el('ul', {class: 'problems'}, p.failures.map(f => el('li', {'data-code': f.code}, icon('warn'), el('span', {}, readableDates(f.message)))))
        : el('p', {class: 'ok-text'}, icon('check'), 'This request breaks no rule.'));
  }
  const clearMessage = () => { if (!message.querySelector('[data-keep]')) message.replaceChildren(); };
  const schedule = () => { clearMessage(); if (type.value) fieldError(type, null); clearTimeout(timer); timer = setTimeout(preview, 200); };
  for (const input of [type, start, end, perDay]) { input.addEventListener('change', schedule); input.addEventListener('input', schedule); }
  note.addEventListener('input', clearMessage);
  const send = el('button', {type: 'submit', class: 'button primary'}, 'Send request');
  const form = el('form', {class: 'card form-card', novalidate: true},
    el('h2', {}, 'New request'),
    el('div', {class: 'form-grid'},
      el('div', {class: 'form-fields'},
        field('Time off type', 'leave-type', type),
        el('div', {class: 'field-pair'}, field('First day', 'leave-start', start), field('Last day', 'leave-end', end, 'Leave empty for one day.')),
        field('Hours each working day', 'leave-hours', perDay, 'From 0.1 to 8, with at most one decimal. A full day is 8 hours. Weekends and company holidays count no hours.'),
        field('Note to your manager (optional)', 'leave-note', note)),
      el('aside', {class: 'form-side'}, el('h3', {class: 'side-title'}, 'Summary'), summary, message)),
    el('div', {class: 'form-actions'}, link('/time-off', el('span', {class: 'button'}, 'Back')), can('leave.request') ? send : el('span', {class: 'muted'}, 'Sending is off in this run.')));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const v = values();
    fill(message);
    if (!check(true)) { form.querySelector('[aria-invalid]').focus(); return; }
    const text = note.value.trim();
    send.disabled = true; fill(message, ); setBusy(true);
    try {
      const out = await write('leave.request', {...v, ...(text ? {note: text} : {})}, version);
      ctx.navigate('/time-off/requests/' + encodeURIComponent(out.id), 'Request sent. It now waits for approval by ' + office.emp.employment.manager.name + '.');
    } catch (e) { setBusy(false); send.disabled = false; fill(message, errorNotice(e)); }
  });
  return {title: 'Request time off', node: el('section', {class: 'page'}, timeOffTabs('request'),
    el('div', {class: 'page-head'}, el('h1', {}, 'Request time off')),
    el('p', {class: 'muted lead'}, 'Your request goes to ' + office.emp.employment.manager.name + '. Vacation and personal time need ' + office.emp.employer.rules.leave_notice_days + ' days of notice. Sick leave can start up to ' + office.emp.employer.rules.sick_backdate_days + ' days back.'),
    form)};
}

export async function leaveDetailPage(ctx) {
  const {office, params, flash} = ctx;
  const [list, balances] = await Promise.all([read('leave.list'), read('leave.balances')]);
  const r = list.items.find(x => x.id === params[0]);
  if (!r) return {title: 'Request not found', node: el('section', {class: 'page'}, timeOffTabs('overview'), el('div', {class: 'page-head'}, el('h1', {}, 'Request not found')),
    notice('error', el('strong', {}, 'Not found. '), 'No time off request has this address. ', link('/time-off', 'Go to My time off')))};
  const type = balances.items.find(b => b.leave_type_id === r.leave_type_id);
  const name = type?.name || r.leave_type_id;
  const steps = [['Requested', r.requested_at, null]];
  if (r.decided_at) steps.push([r.state === 'denied' ? 'Denied by ' + managerName(office, r.decided_by) : 'Approved by ' + managerName(office, r.decided_by), r.decided_at, r.decision_note]);
  if (r.cancelled_at) steps.push(['Cancelled', r.cancelled_at, r.cancel_reason]);
  if (r.state === 'taken') steps.push(['Taken', null, null]);
  if (r.state === 'lapsed') steps.push(['Lapsed: it was not approved before the first day', null, null]);
  const dayState = r.state === 'approved' || r.state === 'taken' ? (d => d < office.today ? 'Taken' : 'Scheduled') : () => LEAVE_STATES[r.state][0];
  const canCancel = can('leave.cancel') && cancellable(r, office.today);
  return {title: name + ' request', node: el('section', {class: 'page'}, timeOffTabs('overview'),
    el('div', {class: 'page-head'}, el('h1', {}, typeIcon(r.leave_type_id), name + ' request'), leaveBadge(r.state)),
    flash ? notice('success', flash) : null,
    el('section', {class: 'card detail-card'},
      el('h2', {}, 'Request details'),
      el('dl', {class: 'facts'},
        el('div', {}, el('dt', {}, 'Employee'), el('dd', {}, office.emp.employment.name)),
        el('div', {}, el('dt', {}, 'Days'), el('dd', {}, office.range(r.start, r.end))),
        el('div', {}, el('dt', {}, 'Total'), el('dd', {}, hours(r.hours) + ' on ' + plural(r.days.length, 'working day'))),
        el('div', {}, el('dt', {}, 'Requested'), el('dd', {}, office.dateTime(r.requested_at))),
        el('div', {}, el('dt', {}, 'Note'), el('dd', {}, r.note || 'No note')),
        el('div', {}, el('dt', {}, type ? name + ' available now' : 'Balance'), el('dd', {}, type ? hours(type.available) : ''))),
      r.flags.includes('lapsing') ? notice('info', 'This request lapses if it is not approved by ' + office.day(r.start) + '.') : null,
      el('h3', {class: 'table-title'}, plural(r.days.length, 'day')),
      r.days.length ? el('table', {class: 'table days-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Date'), el('th', {}, 'Type'), el('th', {}, 'Hours'), el('th', {}, 'Status'))),
        el('tbody', {}, r.days.map(d => el('tr', {}, el('td', {}, office.weekday(d)), el('td', {}, name), el('td', {}, hours(r.hours_per_day)), el('td', {}, dayState(d))))))
        : emptyState('calendar', 'This request has no working day.'),
      el('h3', {class: 'table-title'}, 'History'),
      el('ol', {class: 'timeline'}, steps.map(([what, at, text]) => el('li', {}, el('span', {class: 'strong'}, what), at ? el('span', {class: 'muted small'}, office.dateTime(at)) : null, text ? el('span', {class: 'quote'}, text) : null))),
      el('div', {class: 'form-actions'}, link('/time-off', el('span', {class: 'button'}, 'Back')),
        canCancel ? el('button', {type: 'button', class: 'button danger', onclick: () => cancelLeave(ctx, r, name, location.pathname)}, 'Cancel request') : null,
        !canCancel && can('leave.cancel') && (r.state === 'pending' || r.state === 'approved') ? el('span', {class: 'muted small'}, r.state === 'approved' ? 'Approved leave can be cancelled only before its first day.' : 'Only a waiting request, or approved leave before its first day, can be cancelled.') : null))),
  };
}

export async function historyPage(ctx) {
  const {office, query, navigate} = ctx;
  const view = query.get('view') === 'balance' ? 'balance' : 'requests';
  const [list, balances] = await Promise.all([read('leave.list'), read('leave.balances')]);
  const types = new Map(balances.items.map(b => [b.leave_type_id, b]));
  const entries = balances.items.flatMap(b => b.entries);
  const years = [...new Set([...list.items.map(r => r.start.slice(0, 4)), ...entries.map(e => office.dayOf(e.at).slice(0, 4))])].sort().reverse();
  const thisYear = office.today.slice(0, 4);
  const year = years.includes(query.get('year')) ? query.get('year') : years.includes(thisYear) ? thisYear : years[0] || thisYear;
  const typeId = types.has(query.get('type')) ? query.get('type') : '';
  const state = LEAVE_STATES[query.get('state')] ? query.get('state') : '';
  const go = changes => {
    const q = new URLSearchParams({view, year, type: typeId, state, ...changes});
    for (const [k, v] of [...q]) if (!v || (k === 'view' && v === 'requests')) q.delete(k);
    navigate('/time-off/history' + (q.toString() ? '?' + q : ''));
  };
  const select = (label, id, value, options, key) => el('div', {class: 'field'}, el('label', {for: id}, label),
    el('select', {id, onchange: e => go({[key]: e.target.value})}, options.map(([v, text]) => el('option', {value: v, selected: v === value}, text))));
  const filters = el('div', {class: 'card filter-card'}, el('h2', {}, view === 'balance' ? 'Balance history' : 'Request history'),
    el('div', {class: 'filters'},
      select('Show', 'filter-view', view, [['requests', 'Requests'], ['balance', 'Balance changes']], 'view'),
      select('Year', 'filter-year', year, years.map(y => [y, y]), 'year'),
      select('Type', 'filter-type', typeId, [['', 'All types'], ...[...types.values()].map(t => [t.leave_type_id, t.name])], 'type'),
      view === 'requests' ? select('Status', 'filter-state', state, [['', 'All statuses'], ...Object.entries(LEAVE_STATES).map(([k, v]) => [k, v[0]])], 'state') : null));
  let body;
  if (view === 'requests') {
    const rows = list.items.filter(r => r.start.startsWith(year) && (!typeId || r.leave_type_id === typeId) && (!state || r.state === state)).sort((a, b) => b.start.localeCompare(a.start));
    body = rows.length ? el('table', {class: 'table'}, el('thead', {}, el('tr', {}, ['Dates', 'Type', 'Hours', 'Status', 'Note', 'Requested'].map(h => el('th', {}, h)))),
      el('tbody', {}, rows.map(r => el('tr', {'data-request': r.id}, el('td', {}, link('/time-off/requests/' + encodeURIComponent(r.id), office.range(r.start, r.end))),
        el('td', {}, el('span', {class: 'cell-type'}, typeIcon(r.leave_type_id), types.get(r.leave_type_id)?.name || r.leave_type_id)), el('td', {}, hours(r.hours)), el('td', {}, leaveBadge(r.state)),
        el('td', {}, r.note || ''), el('td', {}, office.date(r.requested_at))))))
      : emptyState('history', 'No requests match these filters.');
    body = [el('p', {class: 'count'}, plural(rows.length, 'request') + ' found'), body];
  } else {
    const rows = entries.filter(e => office.dayOf(e.at).startsWith(year) && (!typeId || e.leave_type_id === typeId)).sort((a, b) => b.at.localeCompare(a.at));
    body = rows.length ? el('table', {class: 'table'}, el('thead', {}, el('tr', {}, ['Date', 'Type', 'Change', 'Reason', 'Note'].map(h => el('th', {}, h)))),
      el('tbody', {}, rows.map(e => el('tr', {}, el('td', {}, office.date(e.at)), el('td', {}, el('span', {class: 'cell-type'}, typeIcon(e.leave_type_id), types.get(e.leave_type_id)?.name || e.leave_type_id)),
        el('td', {class: e.hours < 0 ? 'bad-text' : 'ok-text'}, (e.hours > 0 ? '+' : '') + hours(e.hours)), el('td', {}, ENTRY_REASONS[e.reason] || e.reason),
        el('td', {}, e.note || (e.statement_id ? link('/pay/stubs/' + encodeURIComponent(e.statement_id), 'From the pay stub') : ''))))))
      : emptyState('history', 'No balance changes match these filters.');
    body = [el('p', {class: 'count'}, plural(rows.length, 'change') + ' found'), body];
  }
  return {title: 'Time off history', node: el('section', {class: 'page'}, timeOffTabs('history'), el('div', {class: 'page-head'}, el('h1', {}, 'Time off history')), filters,
    el('section', {class: 'card list-card'}, body))};
}
