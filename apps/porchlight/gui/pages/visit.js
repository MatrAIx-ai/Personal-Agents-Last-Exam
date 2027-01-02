// Service Details: one service as the reference portal shows a shift. Title row with Cancel Service and Request
// Change, on every service whatever its status; the Shift Details card with the status and since when it has it (shift
// type, staff, shift name, date and how it repeats, time, address, service description); the Tasks card; and, once the
// service is completed, the Attachments card with the caregiver's photos and the care log: checked in and out, the tasks
// done and the caregiver's shared note. A pending change request shows under the details with Withdraw.
import {el, cardHead, chip, VISIT_STATUS, CHANGE_STATUS, CHANGE_KIND, mayWithdraw, hours, money, timeRange, when, stamp, dayLong, zoneAbbr, plainNote, clock,
  dayShort, phone, staffName, canOpenRequests, statusStamp, repeatsText, repeatsCancelled, fileButtons} from '../lib.js';
import {cancelDialog, withdrawChangeDialog} from './dialogs.js';
import {noteBlock} from './timeline.js';

export default async function visitPage(ctx) {
  const id = ctx.params[0];
  let v, changes, policy;
  try {
    [v, changes, policy] = await ctx.read([['porchlight.visit.get', {id}], ['porchlight.changes.list', {visit_id: id}], ['porchlight.policy.get']]);
  } catch (error) {
    if (error.code !== 'not_found') throw error;
    return {title: 'Service not found', node: el('section', {class: 'page'}, el('div', {class: 'empty big', 'data-testid': 'visit-missing'},
      el('h1', {}, 'We could not find that service'), el('p', {}, 'It may have been removed, or the link is out of date.'),
      el('a', {href: '/schedule', 'data-link': true, class: 'btn btn-primary'}, 'Back to the schedule')))};
  }
  v = v.visit;
  const me = ctx.account.account, access = me.access;
  const open = !['cancelled', 'completed', 'caregiver_no_show'].includes(v.status) && !v.final;
  const pendingChange = changes.items.find(c => c.status === 'pending' && c.visit_id === v.id);
  const cost = v.cancel_now || {};
  // The run's current instant (account.get "now") decides what the page offers; the App's answer stays the final word.
  const now = Date.parse(ctx.account.now), started = now > Date.parse(v.start);
  const requestBy = Date.parse(v.start) - policy.notice_hours * 3600000;

  // Cancel Service and Request Change, as the reference portal's title row has them: on every service, also a completed or
  // cancelled one. When one of them is not possible now, pressing it says why and changes nothing.
  const closed = {cancelled: 'This service is already cancelled.', completed: 'This service is completed and can no longer be changed or cancelled.',
    caregiver_no_show: 'This service is over and can no longer be changed or cancelled.'}[v.status];
  const cancelBlocked = !ctx.can('porchlight.visit.cancel') ? 'View-only access in this session.'
    : closed ? closed
    : started ? 'This service has started and can no longer be cancelled.'
    : cost.late && cost.needs_representative && me.role !== 'representative' ? 'Only the authorized representative can cancel after the free cancellation time.'
    : cost.allowed === false ? 'This service can no longer be cancelled.' : null;
  const changeBlocked = !ctx.can('porchlight.change.create') ? 'View-only access in this session.'
    : closed ? closed
    : pendingChange ? 'A change request for this service is waiting for the agency.'
    : started ? 'This service has started. Call the care team for a change today.'
    : v.status !== 'scheduled' ? 'This service has no staff member at the moment, so it cannot be moved or extended.'
    : now > requestBy ? 'Change requests closed ' + stamp(new Date(requestBy).toISOString()) + '. Call the care team for a same-day change.' : null;
  // A member whose access does not include cancelling or changing services does not see those buttons.
  const buttons = [
    access.cancel_services ? ctx.pageButton('Cancel Service', {testid: 'cancel', blocked: cancelBlocked, act: () => cancelDialog(ctx, v, policy)}) : null,
    access.allow_editing_shifts ? ctx.pageButton('Request Change', {testid: 'request-change', primary: true, blocked: changeBlocked,
      act: () => ctx.navigate('/visits/' + encodeURIComponent(v.id) + '/change')}) : null].filter(Boolean);

  // The line beside the status, in the reference portal's words.
  const since = statusStamp(v.status_since);
  const statusLine = el('div', {class: 'status-line', 'data-testid': 'status-line'},
    el('span', {}, v.status === 'completed' ? 'Approved by the agency on ' + since
      : v.status === 'cancelled' ? 'Cancelled by ' + (v.cancelled_by === 'family' ? 'your family' : 'the agency') + ' on ' + since
      : 'This shift has changed status to ' + VISIT_STATUS[v.status][0] + ' on ' + since),
    v.status === 'cancelled' && plainNote(v.cancel_reason) ? el('span', {}, 'Reason: ' + v.cancel_reason) : null,
    v.requested_by_family ? el('span', {}, 'Requested by your family', canOpenRequests(access) ? [' · ', el('a', {href: '/requests/' + encodeURIComponent(v.requested_by_family), 'data-link': true}, 'View request')] : null) : null);

  const staffValue = v.caregiver
    ? (access.view_staff_profile ? el('a', {href: '/staff/' + encodeURIComponent(v.caregiver.id), 'data-link': true, class: 'strong-link', 'data-testid': 'staff-link'}, staffName(v.caregiver)) : staffName(v.caregiver))
    : v.status === 'awaiting_substitute' ? 'Substitute being arranged' : v.status === 'unfilled' ? 'Not covered' : 'No Staff';
  const left = [field('Shift Type', v.service, null, 'service'), field('Staff', staffValue, null, 'staff'), field('Shift Name (Optional)', v.shift_name || '-', null, 'shift-name'),
    v.late ? field('Late cancellation fee', money(v.fee_cents), hours(v.fee_minutes) + ' at ' + money(policy.hourly_rate_cents) + ' an hour', 'fee') : null,
    open && !started ? field('Free cancellation until', stamp(v.notice_limit), cost.late ? 'Cancelling now costs ' + money(cost.fee_cents) : null, 'notice') : null];
  const right = [field('Date', dayLong(v.start), v.repeats ? [repeatsText(v.repeats) + ' ', el('strong', {'data-occurrences': true}, v.repeats.occurrences + ' occurrence(s)'), repeatsCancelled(v.repeats)] : null, 'date'), field('Time', timeRange(v.start, v.end) + ' ' + zoneAbbr(v.start), hours(v.length_minutes)),
    field('Address', v.address, null, 'address'), field('Service Description', v.description || '-', null, 'description')];
  const details = el('section', {class: 'detail-card card', 'data-testid': 'visit-details'},
    cardHead('details', 'Shift Details', chip(VISIT_STATUS, v.status), statusLine),
    el('div', {class: 'field-box'}, el('dl', {class: 'field-col'}, left), el('dl', {class: 'field-col'}, right)),
    open ? el('p', {class: 'help-line'}, 'For a change within ' + policy.notice_hours + ' hours, call the care team at ', el('strong', {}, phone(ctx.account.agency.phone)), '.') : null);

  const tasks = el('section', {class: 'card tasks-card', 'data-testid': 'visit-tasks'}, cardHead('tasks', 'Tasks'),
    el('table', {class: 'tasks-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Task Name'), el('th', {}, 'Mandatory'))),
      el('tbody', {}, v.tasks.length ? v.tasks.map(t => el('tr', {}, el('td', {}, t.name), el('td', {}, t.mandatory ? 'Yes' : 'No')))
        : el('tr', {}, el('td', {colspan: 2, class: 'muted'}, 'No tasks listed')))));

  // The care log of a completed service: what the caregiver recorded.
  const log = v.care_log;
  const careLog = log ? el('section', {class: 'card care-log-card', 'data-testid': 'care-log'},
    cardHead('log', 'Care Log'),
    el('dl', {class: 'facts compact'},
      fact('Checked in', clock(log.check_in), dayShort(log.check_in)), fact('Checked out', clock(log.check_out), dayShort(log.check_out)),
      fact('Time on site', hours(Math.round((Date.parse(log.check_out) - Date.parse(log.check_in)) / 60000)))),
    log.tasks_done.length ? el('ul', {class: 'task-checks', 'aria-label': 'Tasks'}, log.tasks_done.map(t => el('li', {class: t.done ? 'is-done' : 'not-done'},
      el('span', {class: 'tick', 'aria-hidden': 'true'}, t.done ? '✓' : '–'), t.name, t.done ? null : el('span', {class: 'muted'}, ' (not done)')))) : null,
    log.note ? noteBlock(log.note, {photos: false}) : access.view_shift_notes ? el('p', {class: 'muted'}, 'No note was shared for this service.') : null) : null;

  // The files the caregiver left with the completed service, by name.
  const files = log?.note?.attachments || [];
  const attachments = files.length ? el('section', {class: 'card attachments-card', 'data-testid': 'attachments'}, cardHead('files', 'Attachments'),
    fileButtons('porchlight.note.get', log.note.id, files)) : null;

  const head = el('div', {class: 'page-head'},
    el('div', {class: 'head-title'}, el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: '/schedule?week=' + v.week_start, 'data-link': true, 'data-testid': 'back-to-week', 'aria-label': 'Back to Schedule', title: 'Back to Schedule'}, el('img', {src: '/img/icons/back.png', alt: '', width: 18, height: 18}))),
      el('h1', {'data-testid': 'visit-title'}, 'Service Details')),
    buttons.length ? el('div', {class: 'head-actions'}, buttons) : null);
  return {title: 'Service Details · ' + dayShort(v.start), node: el('section', {class: 'page'}, head, details,
    pendingChange ? changeCard(ctx, pendingChange) : null, tasks, attachments, careLog)};
}

const field = (label, value, sub, key) => el('div', {class: 'vfield', ...(key ? {'data-field': key} : {})}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));
const fact = (label, value, sub) => el('div', {class: 'fact'}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));

function changeCard(ctx, c) {
  return el('section', {class: 'pending-card card', 'data-testid': 'pending-change'},
    cardHead('details', 'Your ' + CHANGE_KIND[c.kind].toLowerCase() + ' request', chip(CHANGE_STATUS, c.status)),
    el('p', {}, c.kind === 'move' ? 'Move to ' + when(c.start, c.end) : 'Extend to end at ' + clock(c.end) + ' (' + timeRange(c.start, c.end) + ')'),
    el('p', {class: 'muted'}, 'Asked ' + stamp(c.created_at) + '. If the agency has not decided by ' + stamp(c.lapses_at) + ', the request lapses and the service stays as it is.'),
    plainNote(c.note) ? el('p', {class: 'quote'}, '“' + c.note + '”') : null,
    c.agreed_minutes ? el('p', {class: 'muted'}, 'You agreed to private pay for up to ' + hours(c.agreed_minutes) + '.') : null,
    mayWithdraw(ctx.account.account.access, c) && ctx.can('porchlight.change.withdraw') ? el('button', {type: 'button', class: 'btn btn-ghost btn-small', 'data-testid': 'withdraw-change', onclick: () => withdrawChangeDialog(ctx, c)}, 'Withdraw request') : null);
}
