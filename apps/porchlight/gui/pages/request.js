// Request pages: move or extend a visit (/visits/:id/change) and ask for an extra visit (/schedule/new). Each is a
// page of its own, as the reference portal's "Update Service Details" and "Request New Service" are: a title row with
// Cancel and Send, and a card with the request on the left and the visit it concerns on the right. The agency
// approves or declines each request; until then the schedule stays as it is.
import {el, avatar, chip, markBadge, VISIT_STATUS, hours, money, stamp, clock, timeRange, localDate, localHM, instant, hmLabel, quarterHours,
  minutesBetween, addDays, dayLong, dayShort, dateMonthDay, zoneAbbr, weekRange} from '../lib.js';

const field = (label, control, hint, cls = '') => el('label', {class: 'field ' + cls}, el('span', {class: 'field-label'}, label), control, hint ? el('span', {class: 'field-hint'}, hint) : null);
const show = (label, value, sub) => el('div', {class: 'vfield'}, el('dt', {}, label), el('dd', {}, value, sub ? el('small', {}, sub) : null));
const select = (name, options, value) => el('select', {name}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label)));
const fail = message => Object.assign(new Error(message), {code: 'invalid_input'});
const plusQuarter = (hm, n) => { const [h, m] = hm.split(':').map(Number), t = h * 60 + m + 15 * n; return t > 23 * 60 + 45 ? null : String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
const isRep = ctx => ctx.account.account.role === 'representative';
function privatePayBox(ctx, rate) {
  if (!isRep(ctx)) return el('p', {class: 'note-box'}, 'If this request would put the week above its authorized hours, only the representative can agree to private pay, and the portal will refuse it.');
  return el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'accept_private_pay'}),
    el('span', {}, 'If this puts the week above its authorized hours, I agree to pay ' + money(rate) + ' an hour privately for the extra time.'));
}
function closedPage(title, text, back, backLabel) {
  return {title, node: el('section', {class: 'page'}, el('div', {class: 'page-head'}, el('h1', {}, title)),
    el('div', {class: 'empty', 'data-testid': 'request-closed'}, el('h2', {}, 'This request cannot be made now'), el('p', {}, text),
      el('a', {href: back, 'data-link': true, class: 'btn btn-primary'}, backLabel)))};
}

// The request's times, and a line with its deadline and new length that follows the form as it changes.
function requestForm(ctx, {kind, visit, policy, defaultDate}) {
  const today = ctx.account.today, notice = policy.notice_hours, min = policy.minimum_visit_minutes;
  const times = quarterHours('05:00', '23:45').map(t => [t, hmLabel(t)]);
  const kindBox = visit ? el('div', {class: 'segmented', role: 'radiogroup', 'aria-label': 'What do you want to change?'},
    ['move', 'extend'].map(k => el('label', {class: 'seg'}, el('input', {type: 'radio', name: 'kind', value: k, checked: k === kind}), el('span', {}, k === 'move' ? 'Move to another time' : 'Extend this visit')))) : null;
  const date = el('input', {type: 'date', name: 'date', value: defaultDate, min: today, required: true});
  const start = select('start', times, visit ? localHM(visit.start) : '09:00');
  const end = select('end', times, visit ? localHM(visit.end) : '12:00');
  const extendEnd = visit ? select('extend_end', times.filter(([t]) => t > localHM(visit.end)), plusQuarter(localHM(visit.end), 4) || plusQuarter(localHM(visit.end), 1)) : null;
  const note = el('textarea', {name: 'note', rows: 4, maxlength: 500, placeholder: kind === 'add' ? 'For example: an extra visit for the doctor\'s appointment' : 'Tell the agency why (optional)'});
  const moveFields = el('div', {class: 'field-grid'}, field('Date', date), field('Start', start), field('End', end));
  const extendFields = visit ? el('div', {class: 'field-grid'}, field('New end time', extendEnd, 'Currently ends at ' + clock(visit.end))) : null;
  const deadline = el('p', {class: 'deadline-line', 'data-testid': 'request-deadline'});
  function chosen(form) {
    const k = visit ? form.querySelector('[name=kind]:checked').value : 'add';
    if (k === 'extend') return {kind: k, start: visit.start, end: instant(localDate(visit.start), extendEnd.value)};
    if (!date.value) return {kind: k};
    const s = instant(date.value, start.value);
    const e = end.value <= start.value ? instant(addDays(date.value, 1), end.value) : instant(date.value, end.value);
    return {kind: k, start: s, end: e};
  }
  function update() {
    const form = date.form; if (!form) return;
    const c = chosen(form);
    if (visit) { moveFields.hidden = c.kind !== 'move'; extendFields.hidden = c.kind !== 'extend'; }
    if (!c.start) { deadline.textContent = 'Choose a date.'; return; }
    const earlier = visit && Date.parse(visit.start) < Date.parse(c.start) ? visit.start : c.start;
    const by = new Date(Date.parse(earlier) - notice * 3600000).toISOString();
    const len = minutesBetween(c.start, c.end), late = Date.parse(ctx.account.now) > Date.parse(by);
    deadline.classList.toggle('is-late', late);
    deadline.replaceChildren(el('strong', {}, (late ? 'Too late: requests for this time closed ' : 'Ask by ') + stamp(by)), ' · ' + notice + ' hours before ' + (visit && earlier === visit.start ? 'the visit\'s current start' : 'the new start') + '. ',
      'New visit: ' + timeRange(c.start, c.end) + ' (' + hours(len) + ')' + (len < min ? ' — shorter than the ' + hours(min) + ' minimum' : '') + '.');
  }
  async function send(form) {
    const c = chosen(form);
    if (!c.start) throw fail('Choose a date for the visit.');
    const args = {kind: c.kind};
    if (visit) args.visit_id = visit.id;
    if (c.kind !== 'extend') args.start = c.start;
    args.end = c.end;
    if (note.value.trim()) args.note = note.value.trim();
    if (form.querySelector('[name=accept_private_pay]')?.checked) args.accept_private_pay = true;
    return ctx.write('porchlight.change.create', args);
  }
  return {kindBox, moveFields, extendFields, note, deadline, update, send};
}
function wire(form, f) { form.addEventListener('change', f.update); form.addEventListener('input', f.update); f.update(); }

export async function requestChangePage(ctx) {
  const id = ctx.params[0];
  const [vr, changes, policy] = await ctx.read([['porchlight.visit.get', {id}], ['porchlight.changes.list', {visit_id: id}], ['porchlight.policy.get']]);
  const v = vr.visit, back = '/visits/' + encodeURIComponent(v.id);
  const now = Date.parse(ctx.account.now), deadline = Date.parse(v.start) - policy.notice_hours * 3600000;
  if (!ctx.can('porchlight.change.create')) return closedPage('Request a change', 'Your access in this session is view-only.', back, 'Back to the visit');
  const blocked = v.final || v.status !== 'scheduled' ? 'Only a scheduled visit with its caregiver can be moved or extended.'
    : now > Date.parse(v.start) ? 'This visit has started. Call the care team for a change today.'
    : changes.items.some(c => c.status === 'pending') ? 'A request for this visit is already waiting for the agency.'
    : now > deadline ? 'Change requests closed ' + stamp(new Date(deadline).toISOString()) + '. Call the care team for a same-day change.' : null;
  if (blocked) return closedPage('Request a change', blocked, back, 'Back to the visit');
  const f = requestForm(ctx, {kind: ctx.query.get('kind') === 'extend' ? 'extend' : 'move', visit: v, policy, defaultDate: localDate(v.start)});
  const form = ctx.formPage({
    title: 'Request a change', testid: 'request-change-form',
    crumb: el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: back, 'data-link': true}, '‹ Visit on ' + dayShort(v.start))),
    intro: 'The agency approves or declines each request. Until then your visit stays as it is.',
    cardTitle: 'Visit details', status: chip(VISIT_STATUS, v.status), cancelHref: back,
    left: [f.kindBox, f.moveFields, f.extendFields, field('Note for the agency', f.note), f.deadline, privatePayBox(ctx, policy.hourly_rate_cents)],
    right: [el('dl', {class: 'field-list'},
      show('Caregiver', v.caregiver ? el('span', {class: 'person'}, avatar(v.caregiver, 'xs'), v.caregiver.name, markBadge(v.caregiver.mark)) : 'Caregiver to be assigned'),
      show('Date', dayLong(v.start)), show('Time now', timeRange(v.start, v.end) + ' ' + zoneAbbr(v.start), hours(v.length_minutes)),
      show('Address', ctx.account.client.address))],
    onConfirm: form => f.send(form), done: 'Request sent to the agency', after: back
  });
  wire(form, f);
  return {title: 'Request a change', node: form};
}

export async function requestVisitPage(ctx) {
  const today = ctx.account.today;
  const asked = /^\d{4}-\d{2}-\d{2}$/.test(ctx.query.get('week') || '') ? ctx.query.get('week') : today;
  const [w, policy] = await ctx.read([['porchlight.week.get', {date: asked}], ['porchlight.policy.get']]);
  const week = w.week, back = '/schedule' + (asked === today ? '' : '?week=' + week.week_start);
  if (!ctx.can('porchlight.change.create')) return closedPage('Request an extra visit', 'Your access in this session is view-only.', back, 'Back to the schedule');
  const f = requestForm(ctx, {kind: 'add', policy, defaultDate: week.week_start > today ? week.week_start : addDays(today, 2)});
  const form = ctx.formPage({
    title: 'Request an extra visit', testid: 'request-visit-form',
    crumb: el('nav', {class: 'crumbs', 'aria-label': 'Breadcrumb'}, el('a', {href: back, 'data-link': true}, '‹ Schedule')),
    intro: 'The agency approves or declines each request. Until then your schedule stays as it is.',
    cardTitle: 'Visit details', cancelHref: back,
    left: [f.moveFields, field('Note for the agency', f.note), f.deadline, privatePayBox(ctx, policy.hourly_rate_cents)],
    right: [el('div', {class: 'address-box'}, el('span', {class: 'field-label'}, 'Address'), el('strong', {}, ctx.account.client.address),
        el('span', {class: 'muted'}, 'Visits take place at ' + ctx.account.client.name + '\'s home.')),
      el('dl', {class: 'field-list'},
        show('Week shown', weekRange(week.week_start, week.week_end), week.authorized_minutes != null && week.authorization_period_id ? hours(week.projected_minutes) + ' planned of ' + hours(week.authorized_minutes) + ' authorized' : 'No authorization this week'),
        show('Shortest visit', hours(policy.minimum_visit_minutes)),
        show('Private pay rate', money(policy.hourly_rate_cents) + ' an hour', 'Only for time above the authorized hours that you agree to.'))],
    onConfirm: form => f.send(form), done: 'Request sent to the agency',
    after: r => '/schedule?week=' + (r.change?.week || week.week_start)
  });
  wire(form, f);
  return {title: 'Request an extra visit', node: form};
}
