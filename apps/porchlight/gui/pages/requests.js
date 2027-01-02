// Shift Requests: what the family asked the agency for and the agency's answer. Three lists: new services (an extra
// visit, with its shift type, staff, time and tasks), care plan changes (in the family's own words), and changes to
// booked services (move or extend). Each request opens its own page; a new service still pending has Cancel Service
// and Request Change, as the reference portal's requested shift has. Requests are made with the
// allow_shift_requests access (new services and care plan) and allow_editing_shifts (changes to services, also to one still requested).
import {el, cardHead, chip, REQUEST_STATUS, CHANGE_KIND, mayWithdraw, hours, when, stamp, timeRange, dayLong, zoneAbbr, plainNote, clock, dayShort, staffName, statusStamp} from '../lib.js';
import {planChangeDialog, withdrawPlanDialog, withdrawChangeDialog} from './dialogs.js';

const TABS = [['services', 'New services'], ['plan', 'Care plan'], ['changes', 'Changes to services']];
const byNewest = (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at);
const memberName = (ctx, id) => ctx.account.family.find(m => m.id === id)?.name || 'A family member';

export async function requestsPage(ctx) {
  const access = ctx.account.account.access;
  const [changes, plans] = await ctx.read([['porchlight.changes.list'], ['porchlight.plan_changes.list']]);
  const lists = {
    services: changes.items.filter(c => c.kind === 'add').sort(byNewest),
    plan: [...plans.items].sort(byNewest),
    changes: changes.items.filter(c => c.kind !== 'add').sort(byNewest)
  };
  const tab = TABS.some(([k]) => k === ctx.query.get('tab')) ? ctx.query.get('tab') : 'services';
  const waiting = k => lists[k].filter(r => r.status === 'pending').length;
  const can = access.allow_shift_requests;
  const head = el('div', {class: 'page-head'}, el('h1', {}, 'Shift Requests'),
    el('div', {class: 'head-actions'},
      can ? el('button', {type: 'button', class: 'btn btn-outline', 'data-testid': 'new-plan-request', disabled: !ctx.can('porchlight.plan_change.create'), onclick: () => planChangeDialog(ctx)}, 'Request Care Plan Change') : null,
      can ? el('a', {href: '/schedule/new', 'data-link': true, class: 'btn btn-primary', 'data-testid': 'new-service-request'}, 'Request New Service') : null));
  const tabs = el('nav', {class: 'tabs', 'aria-label': 'Requests'}, TABS.map(([k, label]) => el('a', {href: '/requests' + (k === 'services' ? '' : '?tab=' + k), 'data-link': true,
    class: 'tab' + (k === tab ? ' active' : ''), 'aria-current': k === tab ? 'page' : false, 'data-tab': k}, label, ' ', el('span', {class: 'tab-count'}, String(lists[k].length)),
    waiting(k) ? el('span', {class: 'chip chip-blue tab-waiting'}, waiting(k) + ' pending') : null)));
  const rows = lists[tab];
  const table = rows.length ? el('table', {class: 'req-table', 'data-testid': 'request-list'},
    el('thead', {}, el('tr', {}, el('th', {}, 'Requested'), el('th', {}, tab === 'plan' ? 'Request' : tab === 'services' ? 'Service' : 'Change'), el('th', {}, 'Requested by'), el('th', {}, 'Status'), el('th', {'aria-label': 'Open'}))),
    el('tbody', {}, rows.map(r => el('tr', {'data-request': r.id},
      el('td', {class: 'nowrap'}, stamp(r.created_at)),
      el('td', {}, summary(r)),
      el('td', {}, memberName(ctx, r.requested_by)),
      el('td', {}, chip(REQUEST_STATUS, r.status)),
      el('td', {}, el('a', {href: '/requests/' + encodeURIComponent(r.id), 'data-link': true, class: 'link'}, 'View'))))))
    : el('p', {class: 'empty-line'}, {services: 'No new services requested yet.', plan: 'No care plan changes requested yet.', changes: 'No changes to services requested yet.'}[tab]);
  return {title: 'Shift Requests', node: el('section', {class: 'page'}, head,
    el('section', {class: 'card requests-card'}, tabs, table))};
}

function summary(r) {
  if (r.description !== undefined && r.kind === undefined) return el('span', {class: 'req-text'}, r.description);
  if (r.kind === 'add') return el('span', {}, el('strong', {}, r.service || 'New service'), ' · ' + when(r.start, r.end));
  return el('span', {}, el('strong', {}, CHANGE_KIND[r.kind]), ' · ' + (r.kind === 'move' ? when(r.previous_start, r.previous_end) + ' to ' + when(r.start, r.end)
    : dayShort(r.previous_start) + ', end at ' + clock(r.end) + ' instead of ' + clock(r.previous_end)));
}

const field = (label, value, sub, key) => el('div', {class: 'vfield', ...(key ? {'data-field': key} : {})}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));

export async function requestPage(ctx) {
  const id = ctx.params[0], access = ctx.account.account.access;
  const [changes, plans] = await ctx.read([['porchlight.changes.list'], ['porchlight.plan_changes.list']]);
  const crumbs = tab => el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: '/requests' + (tab === 'services' ? '' : '?tab=' + tab), 'data-link': true, 'data-testid': 'back-to-requests', 'aria-label': 'Back to Shift Requests', title: 'Back to Shift Requests'}, el('img', {src: '/img/icons/back.png', alt: '', width: 18, height: 18})));
  const plan = plans.items.find(p => p.id === id), change = changes.items.find(c => c.id === id);
  if (!plan && !change) return {title: 'Request not found', node: el('section', {class: 'page'}, el('div', {class: 'empty big', 'data-testid': 'request-missing'},
    el('h1', {}, 'We could not find that request'), el('a', {href: '/requests', 'data-link': true, class: 'btn btn-primary'}, 'Back to Shift Requests')))};
  const decision = r => r.status === 'approved' || r.status === 'declined'
    ? field('Agency\'s answer', (r.status === 'approved' ? 'Approved ' : 'Declined ') + stamp(r.decided_at), plainNote(r.reason) ? '“' + r.reason + '”' : null, 'decision')
    : r.status === 'pending' ? field('Agency\'s answer', 'Pending', r.lapses_at ? 'If the agency has not decided by ' + stamp(r.lapses_at) + ', the request lapses.' : 'The care team reviews each request.', 'decision')
      // A lapsed request is closed by the clock at lapses_at, not by a write: its updated_at is still its last change.
      : field('Closed', REQUEST_STATUS[r.status][0] + ' ' + stamp(r.status === 'lapsed' && r.lapses_at ? r.lapses_at : r.updated_at), null, 'decision');

  if (plan) {
    const buttons = plan.status === 'pending' && ctx.account.account.access.allow_shift_requests && ctx.can('porchlight.plan_change.withdraw') ? [el('button', {type: 'button', class: 'btn btn-outline', 'data-testid': 'withdraw-plan', onclick: () => withdrawPlanDialog(ctx, plan)}, 'Withdraw')] : [];
    return {title: 'Care plan request', node: el('section', {class: 'page'},
      el('div', {class: 'page-head'}, el('div', {class: 'head-title'}, crumbs('plan'), el('h1', {}, 'Care Plan Change')), buttons.length ? el('div', {class: 'head-actions'}, buttons) : null),
      el('section', {class: 'card detail-card', 'data-testid': 'plan-request'},
        cardHead('details', 'Request', chip(REQUEST_STATUS, plan.status)),
        el('p', {class: 'req-body'}, plan.description),
        el('div', {class: 'field-box'}, el('dl', {class: 'field-col'}, field('Requested by', memberName(ctx, plan.requested_by)), field('Requested', stamp(plan.created_at))),
          el('dl', {class: 'field-col'}, decision(plan)))))};
  }

  const c = change, open = c.status === 'pending';
  if (c.kind !== 'add') {
    return {title: CHANGE_KIND[c.kind] + ' request', node: el('section', {class: 'page'},
      el('div', {class: 'page-head'}, el('div', {class: 'head-title'}, crumbs('changes'), el('h1', {}, 'Change to a Service')),
        open && mayWithdraw(ctx.account.account.access, c) && ctx.can('porchlight.change.withdraw') ? el('div', {class: 'head-actions'}, el('button', {type: 'button', class: 'btn btn-outline', 'data-testid': 'withdraw-change', onclick: () => withdrawChangeDialog(ctx, c)}, 'Withdraw')) : null),
      el('section', {class: 'card detail-card', 'data-testid': 'change-request'},
        cardHead('details', CHANGE_KIND[c.kind], chip(REQUEST_STATUS, c.status)),
        el('div', {class: 'field-box'},
          el('dl', {class: 'field-col'}, field('Booked time', when(c.previous_start, c.previous_end)), field('Requested time', when(c.start, c.end)),
            plainNote(c.note) ? field('Your note', '“' + c.note + '”') : null, c.agreed_minutes ? field('Private pay agreed', hours(c.agreed_minutes)) : null),
          el('dl', {class: 'field-col'}, field('Requested by', memberName(ctx, c.requested_by)), field('Requested', stamp(c.created_at)), decision(c))),
        el('p', {}, el('a', {href: '/visits/' + encodeURIComponent(c.visit_id), 'data-link': true, class: 'link', 'data-testid': 'request-visit'}, 'View Service Details'))))};
  }

  // A requested new service, as the reference portal shows a requested shift while it is pending: Cancel Service (the
  // request is withdrawn) and Request Change, which opens the Update Service Details form. Changes close at the request's
  // notice limit (the Agent's change.update answers too_late after it); cancelling stays open.
  // Both buttons stay on a request the agency has answered, as there; pressing one then says why it can do nothing here.
  const late = open && Date.parse(ctx.account.now) > Date.parse(c.request_by);
  const answered = open ? null : c.result_visit_id ? 'The agency added this service to your schedule. Open its Service Details to cancel or change it.'
    : 'This request is closed (' + REQUEST_STATUS[c.status][0].toLowerCase() + ').';
  const buttons = [
    access.allow_shift_requests ? ctx.pageButton('Cancel Service', {testid: 'withdraw-change', blocked: ctx.can('porchlight.change.withdraw') ? answered : 'View-only access in this session.', act: () => withdrawChangeDialog(ctx, c, {asService: true})}) : null,
    access.allow_editing_shifts ? ctx.pageButton('Request Change', {testid: 'update-service', primary: true, act: () => ctx.navigate('/requests/' + encodeURIComponent(c.id) + '/edit'),
      blocked: !ctx.can('porchlight.change.update') ? 'View-only access in this session.' : answered || (late ? 'Changes to this request could be made until ' + stamp(c.request_by) + '. It waits for the agency until ' + stamp(c.lapses_at) + ', and you can still cancel it.' : null)}) : null].filter(Boolean);
  const asked = 'Requested by ' + memberName(ctx, c.requested_by) + ' on ' + statusStamp(c.created_at);
  const statusLine = el('div', {class: 'status-line', 'data-testid': 'status-line'},
    c.decided_at ? el('span', {}, (c.status === 'approved' ? 'Approved' : 'Declined') + ' by the agency on ' + statusStamp(c.decided_at)) : null,
    c.status === 'withdrawn' ? el('span', {}, 'Cancelled by your family on ' + statusStamp(c.updated_at)) : null,
    c.status === 'lapsed' ? el('span', {}, 'Lapsed without an answer on ' + statusStamp(c.lapses_at)) : null,
    plainNote(c.reason) ? el('span', {}, 'Reason: ' + c.reason) : null, el('span', {}, asked));
  const tasks = el('section', {class: 'card tasks-card'}, cardHead('tasks', 'Tasks'),
    el('table', {class: 'tasks-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Task Name'), el('th', {}, 'Mandatory'))),
      el('tbody', {}, c.tasks.length ? c.tasks.map(t => el('tr', {}, el('td', {}, t.name), el('td', {}, t.mandatory ? 'Yes' : 'No'))) : el('tr', {}, el('td', {colspan: 2, class: 'muted'}, 'No tasks listed')))));
  return {title: 'Requested service', node: el('section', {class: 'page'},
    el('div', {class: 'page-head'}, el('div', {class: 'head-title'}, crumbs('services'), el('h1', {}, 'Requested Service')), buttons.length ? el('div', {class: 'head-actions'}, buttons) : null),
    el('section', {class: 'card detail-card', 'data-testid': 'service-request'},
      cardHead('details', 'Shift Details', chip(REQUEST_STATUS, c.status), statusLine),
      el('div', {class: 'field-box'},
        el('dl', {class: 'field-col'}, field('Shift Type', c.service || 'New service', null, 'service'),
          field('Staff', c.caregiver ? staffName(c.caregiver) : 'Any available staff', null, 'staff'), field('Shift Name (Optional)', c.shift_name || '-', null, 'shift-name'),
          plainNote(c.note) ? field('Your note', '“' + c.note + '”') : null, c.agreed_minutes ? field('Private pay agreed', hours(c.agreed_minutes)) : null),
        el('dl', {class: 'field-col'}, field('Date', dayLong(c.start)), field('Time', timeRange(c.start, c.end) + ' ' + zoneAbbr(c.start)),
          field('Address', c.address, null, 'address'), field('Service Description', c.description || '-'), open ? decision(c) : null)),
      c.result_visit_id ? el('p', {}, el('a', {href: '/visits/' + encodeURIComponent(c.result_visit_id), 'data-link': true, class: 'link', 'data-testid': 'request-visit'}, 'View Service Details')) : null),
    tasks)};
}
