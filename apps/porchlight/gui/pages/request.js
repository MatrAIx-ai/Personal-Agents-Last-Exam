// Request pages, each a page of its own as in the reference portal: "Request New Service" (/schedule/new), "Update
// Service" on a service the family asked for that the agency has not decided yet (/requests/:id/edit), and "Request
// Change" to move or extend a booked service (/visits/:id/change). A title row with Cancel and Submit, the Shift
// Details card and, for a new service, the Tasks card. Submit first asks to confirm what the request says, as there. The agency approves or declines each request; until then the
// schedule stays as it is. A request is made no later than the agency's notice hours before the start.
import {el, cardHead, chip, VISIT_STATUS, REQUEST_STATUS, hours, money, stamp, clock, timeRange, localDate, localHM, instant, hmLabel, quarterHours,
  minutesBetween, addDays, dayLong, zoneAbbr, staffName} from '../lib.js';

const field = (label, control, hint, cls = '') => el('label', {class: 'field ' + cls}, el('span', {class: 'field-label'}, label), control, hint ? el('span', {class: 'field-hint'}, hint) : null);
const show = (label, value, sub) => el('div', {class: 'vfield'}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));
const select = (name, options, value, attrs = {}) => el('select', {name, ...attrs}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label)));
const fail = message => Object.assign(new Error(message), {code: 'invalid_input'});
const plusQuarter = (hm, n) => { const [h, m] = hm.split(':').map(Number), t = h * 60 + m + 15 * n; return t > 23 * 60 + 45 ? null : String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const ANSWERED_LATER = 'The agency approves or declines it. Until then your schedule stays as it is.';
const isRep = ctx => ctx.account.account.role === 'representative';
function privatePayBox(ctx, rate, checked) {
  if (!isRep(ctx)) return el('p', {class: 'note-box'}, 'If this request would put the week above its authorized hours, only the representative can agree to private pay, and the portal will refuse it.');
  return el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'accept_private_pay', checked}),
    el('span', {}, 'If this puts the week above its authorized hours, I agree to pay ' + money(rate) + ' an hour privately for the extra time.'));
}
function closedPage(title, text, back, backLabel) {
  return {title, node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, title)),
    el('div', {class: 'empty', 'data-testid': 'request-closed'}, el('h2', {}, 'This request cannot be made now'), el('p', {}, text),
      el('a', {href: back, 'data-link': true, class: 'btn btn-primary'}, backLabel)))};
}
const crumb = (href, label) => el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href, 'data-link': true, 'aria-label': 'Back to ' + label, title: 'Back to ' + label}, el('img', {src: '/img/icons/back.png', alt: '', width: 18, height: 18})));
const TIMES = quarterHours('05:00', '23:45').map(t => [t, hmLabel(t)]);

// The line under the times: the request deadline and the visit's length, redrawn as the form changes.
function deadlineLine(ctx, policy, chosen, currentStart) {
  const line = el('p', {class: 'deadline-line', 'data-testid': 'request-deadline'});
  line.update = form => {
    const c = chosen(form);
    if (!c.start) { line.textContent = 'Choose a date.'; return; }
    const earlier = currentStart && Date.parse(currentStart) < Date.parse(c.start) ? currentStart : c.start;
    const by = new Date(Date.parse(earlier) - policy.notice_hours * 3600000).toISOString();
    const len = minutesBetween(c.start, c.end), late = Date.parse(ctx.account.now) > Date.parse(by);
    line.classList.toggle('is-late', late);
    line.replaceChildren(el('strong', {}, (late ? 'Too late: requests for this time closed ' : 'Ask by ') + stamp(by)), ' · ' + policy.notice_hours + ' hours before ' +
      (currentStart && earlier === currentStart ? 'the current start' : 'the start') + '. ', el('span', {class: 'nowrap'}, timeRange(c.start, c.end)), ' (' + hours(len) + ')' +
      (len < policy.minimum_visit_minutes ? ', shorter than the ' + hours(policy.minimum_visit_minutes) + ' minimum' : '') + '.');
  };
  return line;
}

// The Tasks card of a new service: one row per task with its name and whether it is mandatory, and "+ Task".
function tasksCard(initial) {
  const body = el('tbody', {});
  const row = (t = {name: '', mandatory: false}) => {
    const tr = el('tr', {class: 'task-row'},
      el('td', {}, el('input', {type: 'text', name: 'task_name', value: t.name, maxlength: 120, placeholder: 'Enter task name', 'aria-label': 'Task name'})),
      el('td', {}, el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'task_mandatory', checked: t.mandatory}), el('span', {}, 'Mandatory'))),
      el('td', {class: 'task-remove'}, el('button', {type: 'button', class: 'btn btn-quiet btn-small', 'aria-label': 'Remove task', onclick: () => { tr.remove(); body.closest('form')?.dispatchEvent(new Event('input')); }}, '×')));
    body.append(tr);
  };
  const fill = list => { body.replaceChildren(); (list.length ? list : [undefined]).forEach(row); };
  fill(initial);
  const card = el('section', {class: 'card tasks-card', 'data-testid': 'tasks'},
    cardHead('tasks', 'Tasks', el('button', {type: 'button', class: 'btn btn-primary btn-small', 'data-testid': 'add-task', onclick: () => row()}, '+ Task')),
    el('table', {class: 'tasks-table'}, el('thead', {}, el('tr', {}, el('th', {}, 'Task Name'), el('th', {}, 'Mandatory'), el('th', {'aria-label': 'Remove'}))), body));
  card.fill = fill;
  card.value = () => [...body.querySelectorAll('tr')].map(tr => ({name: tr.querySelector('[name=task_name]').value.trim(), mandatory: tr.querySelector('[name=task_mandatory]').checked}))
    .filter(t => t.name);
  return card;
}

// The address of a new service: the care recipient's own, with Change to give another one, as the reference portal has it.
function addressBox(own, current) {
  const input = el('input', {type: 'text', name: 'address', maxlength: 300, placeholder: 'Enter the address of the service', 'aria-label': 'Address', value: current === own ? '' : current});
  const swap = el('button', {type: 'button', class: 'btn btn-outline btn-small', 'data-testid': 'change-address', onclick: () => { other = !other; draw(); if (other) input.focus(); }});
  const line = el('div', {class: 'address-line'}), label = el('span', {class: 'field-label'});
  let other = current !== own;
  const draw = () => { label.textContent = other ? 'Address' : 'Default Address'; swap.textContent = other ? 'Use default address' : 'Change'; line.replaceChildren(other ? input : el('strong', {}, own), swap); };
  draw();
  const box = el('div', {class: 'address-box', 'data-testid': 'address'}, label, line);
  box.value = () => (other ? input.value.trim() : '');
  box.missing = () => other && !input.value.trim();
  return box;
}

// The Shift Details of a new service, for "Request New Service" and "Update Service Details" (Request Change on a requested service).
async function serviceForm(ctx, {change, back, title, testid, after, done}) {
  const access = ctx.account.account.access, services = ctx.account.agency.services;
  const reads = [['porchlight.policy.get']];
  if (access.view_staff_profile) reads.push(['porchlight.caregivers.list']);
  const [policy, roster] = await ctx.read(reads);
  const today = ctx.account.today;
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(ctx.query.get('date') || '') && ctx.query.get('date') >= today ? ctx.query.get('date') : null;
  const svc = name => services.find(s => s.name === name) || services[0];
  const first = change ? svc(change.service) : services[0];
  const type = select('service', services.map(s => [s.name, s.name]), first.name, {'data-testid': 'shift-type'});
  const staffOptions = [['', 'Any available staff'], ...(roster ? roster.items.map(c => [c.id, staffName(c)]) : [])];
  if (change?.caregiver && !staffOptions.some(([v]) => v === change.caregiver.id)) staffOptions.push([change.caregiver.id, staffName(change.caregiver)]);
  const staff = select('caregiver_id', staffOptions, change?.caregiver_id || '', {'data-testid': 'staff'});
  const date = el('input', {type: 'date', name: 'date', value: change ? localDate(change.start) : asked || addDays(today, 3), min: today, required: true});
  const start = select('start', TIMES, change ? localHM(change.start) : '09:00'), end = select('end', TIMES, change ? localHM(change.end) : '12:00');
  const description = el('textarea', {name: 'description', rows: 6, maxlength: 600, placeholder: 'Enter Service Description', value: change ? change.description || '' : first.description || ''});
  const shiftName = el('input', {type: 'text', name: 'shift_name', maxlength: 80, placeholder: 'Enter Shift Name', value: change ? change.shift_name : ''});
  const address = addressBox(ctx.account.client.address, change ? change.address : ctx.account.client.address);
  const note = el('textarea', {name: 'note', rows: 2, maxlength: 500, placeholder: 'For example: for the clinic appointment on Thursday (optional)', value: change ? change.note || '' : ''});
  const tasks = tasksCard(change ? change.tasks : first.tasks);
  // A new shift type brings its description and tasks, unless they were edited.
  let edited = false;
  description.addEventListener('input', () => { edited = true; });
  tasks.addEventListener('input', () => { edited = true; });
  type.addEventListener('change', () => { if (!edited) { description.value = svc(type.value).description || ''; tasks.fill(svc(type.value).tasks); } });
  const chosen = () => {
    if (!date.value) return {};
    return {start: instant(date.value, start.value), end: end.value <= start.value ? instant(addDays(date.value, 1), end.value) : instant(date.value, end.value)};
  };
  const line = deadlineLine(ctx, policy, chosen, null);
  const form = ctx.formPage({
    title, testid, crumb: crumb(back, change ? 'Request' : 'Schedule'), cardTitle: 'Shift Details', status: change ? chip(REQUEST_STATUS, change.status) : null,
    cancelHref: back,
    left: [field('Shift Type', type), field('Staff', staff, roster ? null : 'The agency chooses the staff member.'), field('Shift Name (Optional)', shiftName),
      field('Date', date), el('div', {class: 'field'}, el('span', {class: 'field-label'}, 'Time'), el('div', {class: 'time-pair'}, start, el('span', {'aria-hidden': 'true'}, '-'), end)), line],
    right: [address,
      field('Service Description', description), field('Note for the agency', note), privatePayBox(ctx, policy.hourly_rate_cents, change ? change.agreed_minutes > 0 : false)],
    below: [tasks],
    onConfirm: f => {
      const c = chosen();
      if (!c.start) throw fail('Choose a date for the service.');
      if (address.missing()) throw fail('Enter the address of the service, or press "Use default address".');
      const args = {start: c.start, end: c.end, service: type.value, description: description.value.trim(), tasks: tasks.value()};
      if (shiftName.value.trim() || change) args.shift_name = shiftName.value.trim();
      if (address.value()) args.address = address.value(); else if (change) args.address = null;
      if (staff.value) args.caregiver_id = staff.value; else if (change) args.caregiver_id = null;
      if (note.value.trim() || change) args.note = note.value.trim();
      if (f.querySelector('[name=accept_private_pay]')?.checked) args.accept_private_pay = true;
      return {
        ask: {title: change ? 'Update this request?' : 'Send this request?', confirmLabel: change ? 'Confirm' : 'Confirm Request', intro: ANSWERED_LATER,
          facts: [['Shift Type', type.value], ['Staff', staff.selectedOptions[0].textContent], ['Date', dayLong(c.start)], ['Time', timeRange(c.start, c.end) + ' (' + hours(minutesBetween(c.start, c.end)) + ')'],
            ['Address', address.value() || ctx.account.client.address], ['Tasks', args.tasks.map(t => t.name).join(', ') || 'None'], ['Private pay', args.accept_private_pay ? 'Agreed for any time above the authorized hours' : null]]},
        send: () => (change ? ctx.write('porchlight.change.update', {id: change.id, ...args}) : ctx.write('porchlight.change.create', {kind: 'add', ...args}))
      };
    },
    done, after
  });
  const redraw = () => line.update(form);
  form.addEventListener('change', redraw); form.addEventListener('input', redraw); redraw();
  return form;
}

export async function requestVisitPage(ctx) {
  const access = ctx.account.account.access, back = '/schedule';
  if (!access.allow_shift_requests) return closedPage('Request New Service', 'Your family portal access does not include requesting new services.', back, 'Back to the schedule');
  if (!ctx.can('porchlight.change.create')) return closedPage('Request New Service', 'Your access in this session is view-only.', back, 'Back to the schedule');
  const form = await serviceForm(ctx, {back, title: 'Request New Service', testid: 'request-visit-form', done: 'Request sent to the agency',
    after: r => '/requests/' + encodeURIComponent(r.change.id)});
  return {title: 'Request New Service', node: form};
}

export async function updateServicePage(ctx) {
  const id = ctx.params[0], back = '/requests/' + encodeURIComponent(id);
  const [list] = await ctx.read([['porchlight.changes.list']]);
  const change = list.items.find(c => c.id === id);
  if (!change || change.kind !== 'add') return closedPage('Update Service Details', 'Only a new service you asked for can be updated here.', '/requests', 'Back to Shift Requests');
  if (change.status !== 'pending') return closedPage('Update Service Details', 'The agency has already answered this request (' + REQUEST_STATUS[change.status][0].toLowerCase() + ').', back, 'Back to the request');
  if (Date.parse(ctx.account.now) > Date.parse(change.request_by)) return closedPage('Update Service Details', 'Changes to this request could be made until ' + stamp(change.request_by) + '.', back, 'Back to the request');
  if (!ctx.account.account.access.allow_editing_shifts || !ctx.can('porchlight.change.update')) return closedPage('Update Service Details', 'Your access does not include changing service requests.', back, 'Back to the request');
  const form = await serviceForm(ctx, {change, back, title: 'Update Service Details', testid: 'update-service-form', done: 'Request updated', after: back});
  return {title: 'Update Service Details', node: form};
}

// Request Change on a booked service: move it to another date and time or extend its end.
export async function requestChangePage(ctx) {
  const id = ctx.params[0];
  const [vr, changes, policy] = await ctx.read([['porchlight.visit.get', {id}], ['porchlight.changes.list', {visit_id: id}], ['porchlight.policy.get']]);
  const v = vr.visit, back = '/visits/' + encodeURIComponent(v.id);
  const now = Date.parse(ctx.account.now), deadline = Date.parse(v.start) - policy.notice_hours * 3600000;
  if (!ctx.account.account.access.allow_editing_shifts) return closedPage('Update Service Details', 'Your family portal access does not include changing services.', back, 'Back to the service');
  if (!ctx.can('porchlight.change.create')) return closedPage('Update Service Details', 'Your access in this session is view-only.', back, 'Back to the service');
  const blocked = v.final || v.status !== 'scheduled' ? 'Only a booked service with its staff member can be moved or extended.'
    : now > Date.parse(v.start) ? 'This service has started. Call the care team for a change today.'
    : changes.items.some(c => c.status === 'pending') ? 'A request for this service is already waiting for the agency.'
    : now > deadline ? 'Change requests closed ' + stamp(new Date(deadline).toISOString()) + '. Call the care team for a same-day change.' : null;
  if (blocked) return closedPage('Update Service Details', blocked, back, 'Back to the service');
  const kindBox = el('div', {class: 'segmented', role: 'radiogroup', 'aria-label': 'What do you want to change?'},
    ['move', 'extend'].map(k => el('label', {class: 'seg'}, el('input', {type: 'radio', name: 'kind', value: k, checked: k === (ctx.query.get('kind') === 'extend' ? 'extend' : 'move')}),
      el('span', {}, k === 'move' ? 'Move to another time' : 'Extend this service'))));
  const date = el('input', {type: 'date', name: 'date', value: localDate(v.start), min: ctx.account.today, required: true});
  const start = select('start', TIMES, localHM(v.start)), end = select('end', TIMES, localHM(v.end));
  const extendEnd = select('extend_end', TIMES.filter(([t]) => t > localHM(v.end)), plusQuarter(localHM(v.end), 4) || plusQuarter(localHM(v.end), 1));
  const note = el('textarea', {name: 'note', rows: 4, maxlength: 500, placeholder: 'Tell the agency why (optional)'});
  const moveFields = el('div', {class: 'field-grid'}, field('Date', date), field('Start', start), field('End', end));
  const extendFields = el('div', {class: 'field-grid'}, field('New end time', extendEnd, 'Currently ends at ' + clock(v.end)));
  const kind = f => f.querySelector('[name=kind]:checked').value;
  const chosen = f => kind(f) === 'extend' ? {start: v.start, end: instant(localDate(v.start), extendEnd.value)}
    : !date.value ? {} : {start: instant(date.value, start.value), end: end.value <= start.value ? instant(addDays(date.value, 1), end.value) : instant(date.value, end.value)};
  const line = deadlineLine(ctx, policy, chosen, v.start);
  const form = ctx.formPage({
    title: 'Update Service Details', testid: 'request-change-form', crumb: crumb(back, 'Service Details'),
    intro: 'The agency approves or declines each request. Until then the service stays as it is.',
    cardTitle: 'Shift Details', status: chip(VISIT_STATUS, v.status), cancelHref: back,
    left: [kindBox, moveFields, extendFields, field('Note for the agency', note), line, privatePayBox(ctx, policy.hourly_rate_cents)],
    right: [el('dl', {class: 'field-list'},
      show('Shift Type', v.service), show('Staff', v.caregiver ? staffName(v.caregiver) : 'No Staff'),
      show('Date', dayLong(v.start)), show('Time now', timeRange(v.start, v.end) + ' ' + zoneAbbr(v.start), hours(v.length_minutes)),
      show('Address', v.address))],
    onConfirm: f => {
      const c = chosen(f), k = kind(f);
      if (!c.start) throw fail('Choose a date for the service.');
      const args = {kind: k, visit_id: v.id, end: c.end};
      if (k === 'move') args.start = c.start;
      if (note.value.trim()) args.note = note.value.trim();
      if (f.querySelector('[name=accept_private_pay]')?.checked) args.accept_private_pay = true;
      return {
        ask: {title: 'Request this change?', confirmLabel: 'Confirm Update', intro: ANSWERED_LATER,
          facts: [['Service', v.service + (v.caregiver ? ' with ' + staffName(v.caregiver) : '')], ['Now', dayLong(v.start) + ', ' + timeRange(v.start, v.end)], ['Requested', dayLong(c.start) + ', ' + timeRange(c.start, c.end)],
            ['Private pay', args.accept_private_pay ? 'Agreed for any time above the authorized hours' : null]]},
        send: () => ctx.write('porchlight.change.create', args)
      };
    },
    done: 'Request sent to the agency', after: back
  });
  const redraw = () => { moveFields.hidden = kind(form) !== 'move'; extendFields.hidden = kind(form) !== 'extend'; line.update(form); };
  form.addEventListener('change', redraw); form.addEventListener('input', redraw); redraw();
  return {title: 'Update Service Details', node: form};
}
