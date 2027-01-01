// vw-appointments /appointments?tab=upcoming|past&patient=…: the household's visits, those to come by date and those that are
// over by person, with what can be done with each: change or cancel an upcoming one, book a past one again, review a completed one, and take them into a
// calendar. vw-appointment /appointments/<id>: one visit with its office on a map, how it is paid, the answers given
// before it (changeable until a day before, or as its terms say), the terms it was booked under, its history and the messages
// about it; ?booked=1 (or moved, canceled, reviewed) adds the confirmation (?booked=again when a resent request returned
// the same booking).
import {h, icon, link, denied, notHere} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait} from '../avatar.js';
import {practiceMark} from '../marks.js';
import {createMap} from '../map.js';
import {inline, writer, toast} from '../dialog.js';
import {addressText, providerHref, showMore} from '../parts.js';
import {dateLong, time, timeTz, instant, instantLong, localDate, money, plural, count, dowShort, monDay} from '../format.js';
import {statusLabel, visitTypeLabel, historyText, relationshipLabel, sliceFor, planText, errorText, TERMS_NOTE} from '../meta.js';
import {NOT_HERE} from '../links.js';
import {accountPage} from './account.js';

export function chip(status) {
  const [label, kind] = statusLabel(status);
  return h('span', {class: 'status-chip status-' + kind}, label);
}
export const visitHref = (id, action) => '/appointments/' + encodeURIComponent(id) + (action ? '/' + action : '');

// A button that needs a write the session may not have; `allowedTool` is that write.
function actionLink(tool, href, cls, label) {
  const a = link(href, {class: cls}, label);
  return allowed(tool) ? a : denied(a);
}
export function bookAgainHref(a) {
  return providerHref(a.provider.id, {reason: a.visit_reason.id, patient: a.patient.id, ...(a.location ? {loc: a.location.id} : {}), ...(a.coverage && a.coverage.plan_id ? {plan: a.coverage.plan_id} : {})});
}

// Save calendar files the App made. One visit is one file; several come as one calendar.
export async function toCalendar(ids) {
  try {
    const r = await read('appointments.export_ics', ids ? {appointment_ids: ids} : {});
    const file = r.files.length === 1 ? r.files[0] : r.files.length ? r.calendar : null;
    if (!file) { toast('There is no upcoming visit to add.'); return; }
    const url = URL.createObjectURL(new Blob([file.text], {type: 'text/calendar'}));
    const a = h('a', {href: url, download: file.filename, hidden: true});
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Saved ' + file.filename + '. Open it with your calendar.');
  } catch (e) { toast(errorText(e)); }
}

// The required questions of an upcoming visit that have no answer yet.
const openQuestions = a => (a.upcoming && a.intake && a.intake.can_update && a.intake.missing) || [];
// What an upcoming visit still needs from the family.
const PLAN_TROUBLE = {out_of_network: 'This plan is not in network on the visit date', coverage_not_active: 'This plan is not active on the visit date'};
function todo(a) {
  const open = openQuestions(a).length, plan = a.upcoming && PLAN_TROUBLE[a.coverage_check];
  return [plan ? plan + '.' : '', open ? count(open, 'question') + ' to answer before the visit.' : ''].filter(Boolean).map(t => h('p', {class: 'np-note ap-todo'}, t));
}

function apRow(a) {
  const href = visitHref(a.id), day = localDate(a.start), done = !a.upcoming;
  return h('article', {class: 'ap-row', dataset: {id: a.id}},
    h('div', {class: 'ap-date' + (done ? ' is-past' : ''), 'aria-hidden': 'true'}, h('span', {class: 'ap-dow'}, dowShort(day)), h('span', {class: 'ap-day'}, String(Number(day.slice(8)))),
      h('span', {class: 'ap-mon'}, monDay(day).split(' ')[0] + ' ' + day.slice(0, 4))),
    h('div', {class: 'ap-main'}, portrait(a.provider, {size: 56}),
      h('div', {}, link(href, {class: 'ap-who'}, a.visit_reason.label + ' with ' + a.provider.display_name),
        h('p', {class: 'ap-sub'}, dateLong(day) + ' at ' + timeTz(a.start, a.tz_label)),
        h('p', {class: 'ap-sub'}, visitTypeLabel(a.visit_type) + ' · for ' + a.patient.first_name), todo(a))),
    h('div', {class: 'ap-place'}, h('p', {}, a.practice.name), h('p', {}, a.visit_type === 'video' ? 'Video visit' : addressText(a.location)), h('div', {}, chip(a.status))),
    h('div', {class: 'ap-actions'}, link(href, {class: 'btn btn-outline btn-small'}, 'View details'),
      a.upcoming ? [actionLink('appointments.reschedule', visitHref(a.id, 'reschedule'), 'btn btn-ghost btn-small', 'Reschedule'), actionLink('appointments.cancel', visitHref(a.id, 'cancel'), 'btn btn-ghost btn-small', 'Cancel visit')] : null,
      done && a.status !== 'rescheduled' ? link(bookAgainHref(a), {class: 'btn btn-ghost btn-small'}, 'Book again') : null,
      a.review && a.review.can_review ? actionLink('reviews.submit', visitHref(a.id, 'review'), 'btn btn-ghost btn-small', 'Leave a review') : null,
      a.review && a.review.review_id ? link(visitHref(a.id, 'review'), {class: 'btn btn-ghost btn-small'}, 'Your review') : null));
}

export async function appointmentsPage(ctx) {
  const tab = ctx.query.get('tab') === 'past' ? 'past' : 'upcoming';
  const household = await ctx.household(), people = household.patients || [];
  const who = people.some(p => p.id === ctx.query.get('patient')) ? ctx.query.get('patient') : '';
  const href = (t, p) => { const s = new URLSearchParams({...(t === 'past' ? {tab: t} : {}), ...(p ? {patient: p} : {})}).toString(); return '/appointments' + (s ? '?' + s : ''); };
  const list = await read('appointments.list', {when: tab, ...(who ? {patient_id: who} : {})});
  const appts = list.appointments || [], counts = list.counts || {};
  const tabs = h('nav', {class: 'tabs', 'aria-label': 'Appointment lists'}, [['upcoming', 'Upcoming'], ['past', 'Past']].map(([k, label]) =>
    link(href(k, who), {class: 'tab' + (k === tab ? ' is-on' : ''), 'aria-current': k === tab ? 'page' : null}, label + (counts[k] === undefined ? '' : ' (' + counts[k] + ')'))));
  const person = h('select', {class: 'select select-inline', 'aria-label': 'Whose visits'}, h('option', {value: ''}, 'Everyone'), people.map(p => h('option', {value: p.id}, p.first_name + (p.relationship === 'self' ? ' (you)' : ''))));
  person.value = who;
  person.addEventListener('change', () => ctx.navigate(href(tab, person.value)));
  const cal = h('button', {type: 'button', class: 'btn btn-outline btn-small', onclick: () => toCalendar(who ? appts.map(a => a.id) : null)}, icon('calendar', 'icon-sm'), 'Add to calendar');
  // Visits to come are one list, the soonest first, whoever they are for; the past is kept by person.
  const byPatient = new Map();
  for (const a of appts) { if (!byPatient.has(a.patient.id)) byPatient.set(a.patient.id, []); byPatient.get(a.patient.id).push(a); }
  const order = people.map(p => p.id);
  const groups = [...byPatient.keys()].sort((x, y) => (order.indexOf(x) + 1 || 99) - (order.indexOf(y) + 1 || 99));
  // A long history opens a few visits at a time: six of each person, or twenty when there is only one.
  const step = groups.length > 1 ? 6 : 20;
  const body = appts.length && tab === 'upcoming' ? h('section', {class: 'ap-group'}, h('h2', {class: 'ap-group-title'}, 'Soonest first', h('span', {class: 'muted'}, count(appts.length, 'visit'))), h('div', {class: 'ap-rows'}, appts.map(apRow)))
    : appts.length ? groups.map(pid => {
    const mine = byPatient.get(pid), first = mine[0].patient;
    const rows = h('div', {class: 'ap-rows'}), more = showMore(rows, mine, apRow, step, 'Show earlier visits for ' + first.first_name);
    return h('section', {class: 'ap-group'}, h('h2', {class: 'ap-group-title'}, first.first_name + ' ' + first.last_name, h('span', {class: 'muted'}, relationshipLabel(first.relationship) + ' · ' + mine.length + ' ' + plural(mine.length, 'visit'))),
      rows, more);
  }) : h('div', {class: 'empty ap-empty'}, h('p', {}, tab === 'upcoming' ? 'You have no upcoming visits.' : 'You have no past visits yet.'), h('p', {}, link('/search', {class: 'ulink'}, 'Find a doctor')));
  return accountPage(household, 'appointments', {title: tab === 'past' ? 'Past visits' : 'Upcoming visits', heading: 'Appointments', route: 'appointments', cls: 'page-appointments'},
    h('div', {class: 'acct-tools'}, tabs, people.length > 1 ? person : null, tab === 'upcoming' && appts.length ? cal : null), body);
}

const BANNERS = {1: ['Your visit is booked', ''], again: ['Your visit is booked', 'The first request had already gone through, so nothing was booked twice. '], moved: ['Your visit has a new time', ''], canceled: ['Your visit is canceled', ''], saved: ['Your changes are saved', '']};

export async function appointmentPage(ctx) {
  const id = ctx.params.id;
  const household = await ctx.household();
  const [{appointment: a}, notices] = await Promise.all([read('appointments.get', {appointment_id: id}), read('notices.list', {appointment_id: id})]);
  const said = ctx.query.get('booked') || ctx.query.get('done') || '', banner = BANNERS[said] || null;
  const policy = a.policy || {}, tz = a.tz_label, homeTz = (household.metro && household.metro.tz_label) || '';
  const terms = a.cancellation || {}, day = localDate(a.start);
  const map = a.visit_type !== 'video' && a.location ? createMap({slice: sliceFor(a.location.metro_id || household.metro), cls: 'ap-map', span: 0.02, label: 'Map of ' + a.practice.name,
    pins: [{id: a.location.id, lat: a.location.lat, lng: a.location.lng, index: 0, label: addressText(a.location)}]}) : null;
  // The questions name the answers; without questions there is nothing to name.
  const practice = await read('practices.get', {practice_id: a.practice.id}).catch(() => null);
  const questions = (practice && practice.intake_questions) || [];
  const spec = a.provider.primary_specialty.id, asked = questions.filter(q => !q.specialty_ids || q.specialty_ids.includes(spec) || Object.hasOwn(a.intake_answers || {}, q.id));

  const actions = a.upcoming ? [a.visit_type === 'video' ? notHere('button', {class: 'btn btn-outline'}, NOT_HERE.videoRoom, icon('video'), 'Join video visit') : null, actionLink('appointments.reschedule', visitHref(id, 'reschedule'), 'btn btn-primary', 'Reschedule'), actionLink('appointments.cancel', visitHref(id, 'cancel'), 'btn btn-outline', 'Cancel visit'),
    allowed('appointments.export_ics') ? h('button', {type: 'button', class: 'btn btn-outline', onclick: () => toCalendar([id])}, icon('calendar'), 'Add to calendar') : null]
    : [a.status !== 'rescheduled' ? link(bookAgainHref(a), {class: 'btn btn-primary'}, 'Book again') : null, a.review && a.review.can_review ? actionLink('reviews.submit', visitHref(id, 'review'), 'btn btn-outline', 'Leave a review') : null,
      a.review && a.review.review_id ? link(visitHref(id, 'review'), {class: 'btn btn-outline'}, 'Your review') : null];
  const next = a.book_again && a.book_again.next_available;

  const row = (k, v) => (v === null || v === undefined || v === '' ? null : [h('dt', {}, k), h('dd', {}, v)]);
  const check = PLAN_TROUBLE[a.coverage_check] && PLAN_TROUBLE[a.coverage_check] + '. Choose another plan, or pay for the visit yourself.';
  const visit = h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'Visit'), h('dl', {class: 'review-list'},
    row('When', dateLong(day) + ', ' + time(a.start) + ' – ' + timeTz(a.end, tz)), row('Reason', a.visit_reason.label + ' · ' + visitTypeLabel(a.visit_type)),
    row('Patient', a.patient.first_name + ' ' + a.patient.last_name + ' (' + (a.patient_status === 'returning' ? 'returning' : 'new') + ' patient)'), row('Status', chip(a.status)),
    a.cancel_reason ? row('Why', a.cancel_reason.label) : null, a.status === 'cancelled_by_practice' ? row('Why', 'This was not canceled from your account. No fee applies.') : null,
    a.moved_by_practice ? row('Changed', 'This visit was moved' + (a.moved_by_practice.from_start ? ' from ' + instantLong(a.moved_by_practice.from_start, tz) : '') + '.') : null,
    a.replaces ? row('Replaces', link(visitHref(a.replaces), {class: 'ulink'}, 'The earlier time')) : null, a.replaced_by ? row('New time', link(visitHref(a.replaced_by), {class: 'ulink'}, 'See the new visit')) : null,
    a.fee ? row('Fee', money(a.fee.amount_cents) + (a.fee.status === 'waived' ? ' (waived)' : ', noted on your account')) : null,
    row('Booked', instantLong(a.first_booked_at || a.booked_at, homeTz)), a.replaces && a.first_booked_at !== a.booked_at ? row('Moved', instantLong(a.booked_at, homeTz)) : null), h('div', {class: 'btn-row'}, actions));

  const left = h('div', {}, visit, coverageCard(ctx, household, a, check), intakeCard(ctx, a, asked, practice, homeTz), a.upcoming || a.note ? noteCard(ctx, a) : null,
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'History'), h('ol', {class: 'history'}, (a.history || []).map(x => h('li', {class: 'history-item'}, h('span', {class: 'muted'}, instant(x.at, homeTz)), h('span', {}, historyText(x, household)))))),
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'Messages about this visit'), (notices.notices || []).length ? notices.notices.map(n => h('article', {class: 'notice'},
      h('p', {class: 'notice-head'}, h('strong', {}, n.title), h('span', {class: 'muted'}, ' · ' + instant(n.created_at, homeTz))), h('p', {class: 'notice-body'}, n.body))) : h('p', {class: 'muted'}, 'No messages yet.')));
  const right = h('aside', {},
    h('section', {class: 'ap-card'}, h('div', {class: 'summary-head'}, portrait(a.provider, {size: 72}), h('div', {}, link(providerHref(a.provider.id), {class: 'pcard-name'}, a.provider.display_name), h('p', {class: 'pcard-spec'}, a.provider.primary_specialty.label))),
      map ? h('div', {class: 'ap-map-wrap'}, map.el) : null, h('p', {class: 'loc-practice'}, practiceMark(a.practice.mark, {size: 28}), link('/practices/' + encodeURIComponent(a.practice.id), {}, a.practice.name)),
      h('p', {}, a.visit_type === 'video' ? 'Video visit, from wherever you are.' : addressText(a.location)), h('p', {}, notHere('button', {class: 'link-btn'}, NOT_HERE.officeMessage, 'Message the office')),
      next ? h('p', {class: 'small'}, 'Next open time: ' + instantLong(next.start, tz)) : null),
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'If you cannot make it'), h('dl', {class: 'review-list'},
      a.upcoming && terms.free_until ? [row('Free to cancel', terms.inside_window ? (terms.fee_waived ? 'Yes, since the visit was moved' : 'No longer; it was free until ' + instant(terms.free_until, tz)) : 'Until ' + instantLong(terms.free_until, tz))] : row('Free to cancel', 'Up to ' + policy.cancel_window_hours + ' ' + plural(policy.cancel_window_hours, 'hour') + ' before'),
      row('Late cancellation', money(policy.late_cancel_fee_cents)), row('Missed visit', money(policy.no_show_fee_cents))), h('p', {class: 'policy-note muted'}, 'The terms when you booked: ' + TERMS_NOTE)));
  const node = [link('/appointments' + (a.upcoming ? '' : '?tab=past'), {class: 'sheet-back'}, icon('chevron-left', 'icon-sm'), h('span', {}, 'All visits')),
    banner ? h('div', {class: 'confirm-banner', role: 'status'}, icon('check', 'icon big-icon'), h('div', {}, h('p', {class: 'confirm-title'}, banner[0]),
      h('p', {}, banner[1] + a.visit_reason.label + ' with ' + a.provider.display_name + ' on ' + dateLong(day) + ' at ' + timeTz(a.start, tz) + '.' + ((notices.notices || []).length && said !== 'saved' ? ' We sent a message about it.' : '')))) : null,
    h('h1', {class: 'page-title ap-title'}, a.visit_reason.label + ' with ' + a.provider.display_name), h('div', {class: 'ap-detail'}, left, right)];
  return {title: a.visit_reason.label + ' with ' + a.provider.display_name, frame: 'site', route: 'appointment', cls: 'page-appointment', node: h('div', {class: 'plain-page'}, node)};
}

// A card that shows something and can turn into the form that changes it. `form(ui)` builds the fields and returns
// {node, send: () => [tool, args]}; the page is read again once the App has the change.
// `beside` is a control next to its button, for what cannot be done here.
function editable(ctx, {title, view, label, tool, form, off, beside}) {
  const card = h('section', {class: 'ap-card'}), ui = inline(card), w = writer(ui, {reload: () => ctx.refresh()});
  const show = () => card.replaceChildren(h('h2', {class: 'ap-card-title'}, title), ...[view].flat(9).filter(Boolean), ...(label || beside ? [h('div', {class: 'btn-row'}, label ? (() => { const b = h('button', {type: 'button', class: 'btn btn-outline btn-small', onclick: edit}, label); return allowed(tool) ? b : denied(b); })() : null, beside || null)] : []), ...(off ? [h('p', {class: 'policy-note muted'}, off)] : []));
  const edit = () => {
    const f = form();
    ui.clearError();
    card.replaceChildren(h('h2', {class: 'ap-card-title'}, title), h('div', {class: 'step-body is-flat'}, f.node), ui.conflictBox, ui.errorBox, h('div', {class: 'btn-row'},
      h('button', {type: 'button', class: 'btn btn-primary btn-small', onclick: () => { const x = f.send(); if (x) w.submit(tool, x, () => { toast('Saved.'); return ctx.refresh(); }); }}, 'Save'), h('button', {type: 'button', class: 'btn btn-ghost btn-small', onclick: show}, 'Never mind')));
  };
  show();
  return card;
}

function coverageCard(ctx, household, a, check) {
  const patient = (household.patients || []).find(p => p.id === a.patient.id), day = localDate(a.start), c = a.coverage;
  const plans = ((patient && patient.coverages) || []).filter(x => x.from <= day && (!x.to || day < x.to));
  return editable(ctx, {title: 'Insurance', tool: 'appointments.update', label: a.upcoming ? 'Change how you pay' : '',
    view: [h('p', {}, c.kind === 'self_pay' ? 'You pay for this visit yourself.' : planText(c.carrier_name, c.plan_name)), c.kind === 'self_pay' ? null : h('p', {class: 'muted small'}, 'Member ID ' + c.member_id),
      check ? h('p', {class: 'np-note'}, check) : null],
    form() {
      let value = c.kind === 'self_pay' ? 'self' : c.coverage_id;
      const opts = [...plans.map(x => [x.id, planText(x.carrier_name, x.plan_name), 'Member ID ' + x.member_id]), ['self', 'I’m paying for myself', 'Nothing is paid here.']];
      return {node: h('div', {class: 'choice-list choice-list-1'}, opts.map(([v, l, s]) => h('label', {class: 'choice'}, h('input', {type: 'radio', name: 'pay', value: v, checked: v === value, onchange: () => { value = v; }}), h('span', {class: 'choice-text'}, h('span', {class: 'choice-label'}, l), h('span', {class: 'choice-sub'}, s))))),
        send: () => ({appointment_id: a.id, ...(value === 'self' ? {self_pay: true} : {coverage_id: value})})};
    }});
}

function intakeCard(ctx, a, asked, practice, homeTz) {
  const answers = a.intake_answers || {}, say = v => (typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)), can = a.upcoming && a.intake && a.intake.can_update && asked.length;
  const known = Object.entries(answers), label = id => (asked.find(q => q.id === id) || {}).label || 'Your answer', open = openQuestions(a);
  return editable(ctx, {title: 'Your answers before the visit', tool: 'intake.update', label: can ? (open.length ? 'Answer the rest' : 'Change your answers') : '', beside: a.upcoming ? notHere('button', {class: 'btn btn-ghost btn-small'}, NOT_HERE.formUpload, 'Upload a form') : null,
    off: a.upcoming && a.intake && !a.intake.can_update && asked.length ? 'Answers could be changed until ' + instant(a.intake.cutoff_at, a.tz_label) + '.' : '',
    view: [open.length ? h('p', {class: 'np-note'}, count(open.length, 'question') + (open.length === 1 ? ' still needs' : ' still need') + ' your answer before this visit.') : null,
      known.length || open.length ? h('dl', {class: 'review-list'}, known.flatMap(([k, v]) => [h('dt', {}, label(k)), h('dd', {}, say(v))]), open.flatMap(k => [h('dt', {}, label(k)), h('dd', {class: 'muted'}, 'Not answered yet')])) : h('p', {class: 'muted'}, 'No questions were answered for this visit.'),
      can ? h('p', {class: 'policy-note muted'}, 'You can change them until ' + instantLong(a.intake.cutoff_at, a.tz_label) + '.') : null],
    form() {
      const now = {...answers};
      return {node: asked.map(q => questionField(q, now)), send: () => {
        const changed = {};
        for (const q of asked) if (now[q.id] !== undefined && now[q.id] !== '' && now[q.id] !== answers[q.id]) changed[q.id] = now[q.id];
        if (!Object.keys(changed).length) { toast('Nothing has changed.'); return null; }
        return {appointment_id: a.id, intake_answers: changed};
      }};
    }});
}
// One question, writing its answer into `now`.
export function questionField(q, now) {
  let control;
  if (q.kind === 'yes_no') control = h('div', {class: 'yes-no', role: 'radiogroup', 'aria-label': q.label}, [[true, 'Yes'], [false, 'No']].map(([v, l]) => h('label', {class: 'choice choice-inline'},
    h('input', {type: 'radio', name: 'q-' + q.id, checked: now[q.id] === v, onchange: () => { now[q.id] = v; }}), h('span', {}, l))));
  else if (q.kind === 'choice') { control = h('select', {class: 'select', 'aria-label': q.label, onchange: ev => { now[q.id] = ev.target.value; }}, h('option', {value: ''}, 'Choose an answer'), (q.options || []).map(o => h('option', {value: o}, o))); control.value = now[q.id] || ''; }
  else { control = h('textarea', {class: 'textarea', rows: 2, 'aria-label': q.label, oninput: ev => { now[q.id] = ev.target.value; }}); control.value = now[q.id] || ''; }
  return h('div', {class: 'question'}, h('span', {class: 'question-label'}, q.label, q.required ? h('span', {class: 'question-req', 'aria-label': 'required'}, '*') : null), control);
}
function noteCard(ctx, a) {
  return editable(ctx, {title: 'Note for this visit', tool: 'appointments.update', label: a.upcoming ? (a.note ? 'Change the note' : 'Add a note') : '', view: h('p', {class: a.note ? '' : 'muted'}, a.note || 'No note.'),
    form() { const el = h('textarea', {class: 'textarea', maxlength: 500, rows: 3, 'aria-label': 'Note for this visit'}); el.value = a.note || ''; return {node: el, send: () => ({appointment_id: a.id, note: el.value.trim()})}; }});
}
