// vw-appointments /appointments?tab=upcoming|past|saved: the household's visits grouped by patient, and the saved
// clinicians. vw-appointment /appointments/<id>: one visit with its place on a map, the policy it was booked under,
// the intake answers, its history and the notices sent about it; ?booked=1 adds the confirmation banner (?booked=again
// when a resent request returned Core's duplicate receipt of the same booking).
// Cancel and reschedule are M2 and are shown disabled with the reason.
import {h, icon, link, later} from '../dom.js';
import {read} from '../bridge.js';
import {portrait} from '../avatar.js';
import {practiceMark} from '../marks.js';
import {createMap} from '../map.js';
import {addressText, saveButton, starsOf, providerHref} from '../parts.js';
import {dateLong, time, instant, instantLong, localDate, money, plural, dowShort, monDay} from '../format.js';
import {statusLabel, visitTypeLabel, historyText, relationshipLabel, SLICE_FOR_METRO, planText} from '../meta.js';

const TABS = [['upcoming', 'Upcoming'], ['past', 'Past'], ['saved', 'Saved clinicians']];

function chip(status) {
  const [label, kind] = statusLabel(status);
  return h('span', {class: 'status-chip status-' + kind}, label);
}

function apRow(a) {
  const href = '/appointments/' + encodeURIComponent(a.id);
  const day = localDate(a.start);
  return h('article', {class: 'ap-row', dataset: {id: a.id}},
    h('div', {class: 'ap-date', 'aria-hidden': 'true'}, h('span', {class: 'ap-dow'}, dowShort(day)), h('span', {class: 'ap-day'}, String(Number(day.slice(8)))),
      h('span', {class: 'ap-mon'}, monDay(day).split(' ')[0] + ' ' + day.slice(0, 4))),
    h('div', {class: 'ap-main'}, portrait(a.provider, {size: 56}),
      h('div', {}, link(href, {class: 'ap-who'}, a.visit_reason.label + ' with ' + a.provider.display_name),
        h('p', {class: 'ap-sub'}, dateLong(day) + ' at ' + time(a.start) + ' · ' + visitTypeLabel(a.visit_type)),
        h('p', {class: 'ap-sub'}, 'For ' + a.patient.first_name + ' · ' + (a.patient_status === 'returning' ? 'returning patient' : 'new patient')))),
    h('div', {class: 'ap-place'}, h('p', {}, a.practice.name), h('p', {}, a.visit_type === 'video' ? 'Video visit' : addressText(a.location)), h('div', {}, chip(a.status))),
    h('div', {class: 'ap-actions'}, link(href, {class: 'btn btn-outline btn-small'}, 'View details'),
      a.upcoming ? later('button', {class: 'btn btn-ghost btn-small', type: 'button'}, 'Reschedule') : null,
      a.upcoming ? later('button', {class: 'btn btn-ghost btn-small', type: 'button'}, 'Cancel visit') : null));
}

export async function appointmentsPage(ctx) {
  const tab = TABS.some(t => t[0] === ctx.query.get('tab')) ? ctx.query.get('tab') : 'upcoming';
  const household = await ctx.household();
  const tabs = h('nav', {class: 'ap-tabs tabs', 'aria-label': 'Appointment lists'}, TABS.map(([k, label]) =>
    link('/appointments' + (k === 'upcoming' ? '' : '?tab=' + k), {class: 'tab' + (k === tab ? ' is-on' : ''), 'aria-current': k === tab ? 'page' : null}, label)));
  let body;
  if (tab === 'saved') {
    const saved = household.saved_providers || [];
    body = saved.length ? h('div', {class: 'saved-grid'}, saved.map(p => h('article', {class: 'pcard saved-card'},
      h('div', {class: 'pcard-top'}, portrait(p, {size: 80}),
        h('div', {}, link(providerHref(p.id), {class: 'pcard-name'}, p.display_name), h('p', {class: 'pcard-spec'}, p.primary_specialty.label),
          h('div', {class: 'pcard-rating'}, starsOf(p))),
        saveButton(p.id, true, {name: p.display_name, onChange: () => ctx.refresh()})),
      p.practice ? h('p', {class: 'pcard-place'}, practiceMark(p.practice.mark, {size: 20}), p.practice.name) : null,
      link(providerHref(p.id), {class: 'btn btn-primary btn-block'}, 'See open times'))))
      : h('p', {class: 'empty'}, 'No saved clinicians yet. Use Save on a profile to keep it here.');
  } else {
    const list = await read('appointments.list', {when: tab});
    const appts = list.appointments || [];
    const byPatient = new Map();
    for (const a of appts) { if (!byPatient.has(a.patient.id)) byPatient.set(a.patient.id, []); byPatient.get(a.patient.id).push(a); }
    const order = (household.patients || []).map(p => p.id);
    const groups = [...byPatient.keys()].sort((x, y) => order.indexOf(x) - order.indexOf(y));
    body = appts.length ? groups.map(pid => {
      const first = byPatient.get(pid)[0].patient;
      return h('section', {class: 'ap-group'}, h('h2', {class: 'ap-group-title'}, icon('user', 'icon'),
        first.first_name + ' ' + first.last_name, h('span', {class: 'muted'}, relationshipLabel(first.relationship) + ' · ' + byPatient.get(pid).length + ' ' + plural(byPatient.get(pid).length, 'visit'))),
      h('div', {class: 'ap-rows'}, byPatient.get(pid).map(a => apRow(a))));
    }) : h('p', {class: 'empty ap-empty'}, tab === 'upcoming' ? 'No upcoming visits for your household.' : 'No past visits yet.');
  }
  return {title: tab === 'saved' ? 'Saved clinicians' : tab === 'past' ? 'Past visits' : 'Upcoming visits', frame: 'app', route: 'appointments', cls: 'page-appointments',
    node: h('div', {class: 'plain-page'}, h('h1', {class: 'page-title'}, 'Your visits'),
      h('p', {class: 'page-desc'}, 'Every visit booked for you and the people in your household.'), tabs, body)};
}

export async function appointmentPage(ctx) {
  const id = ctx.params.id;
  const household = await ctx.household();
  const [{appointment: a}, notices] = await Promise.all([read('appointments.get', {appointment_id: id}), read('notices.list', {appointment_id: id})]);
  const bookedParam = ctx.query.get('booked');
  const booked = (bookedParam === '1' || bookedParam === 'again') && a.status === 'booked';
  const policy = a.policy || {};
  const slice = SLICE_FOR_METRO[household.metro && household.metro.id] || SLICE_FOR_METRO.default;
  const map = a.visit_type !== 'video' && a.location ? createMap({slice, cls: 'ap-map', span: 0.02, label: 'Map of ' + a.practice.name,
    pins: [{id: a.location.id, lat: a.location.lat, lng: a.location.lng, index: 0, label: addressText(a.location)}]}) : null;
  const answers = Object.entries(a.intake_answers || {});
  // The practice's questions name the answers; with no answers there is nothing to name, and no read.
  const practice = answers.length ? await read('practices.get', {practice_id: a.practice.id}).catch(() => null) : null;
  const questions = new Map(((practice && practice.intake_questions) || []).map(q => [q.id, q.label]));
  const left = h('div', {},
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'Visit'),
      h('dl', {class: 'review-list'},
        h('dt', {}, 'When'), h('dd', {}, dateLong(localDate(a.start)) + ', ' + time(a.start) + ' – ' + time(a.end)),
        h('dt', {}, 'Reason'), h('dd', {}, a.visit_reason.label + ' · ' + visitTypeLabel(a.visit_type)),
        h('dt', {}, 'Patient'), h('dd', {}, a.patient.first_name + ' ' + a.patient.last_name + ' (' + (a.patient_status === 'returning' ? 'returning' : 'new') + ' patient)'),
        h('dt', {}, 'Payment'), h('dd', {}, a.coverage.kind === 'self_pay' ? 'Self-pay' : planText(a.coverage.carrier_name, a.coverage.plan_name) + ' · Member ' + a.coverage.member_id),
        h('dt', {}, 'Status'), h('dd', {}, chip(a.status)),
        a.out_of_network_after_change ? [h('dt', {}, 'Network'), h('dd', {}, 'In this simulation, this plan is no longer in network since the visit was booked. The visit stays booked; check the coverage before the visit.')] : null,
        h('dt', {}, 'Booked'), h('dd', {}, instantLong(a.booked_at))),
      a.upcoming ? h('div', {class: 'btn-row'}, later('button', {class: 'btn btn-outline', type: 'button'}, 'Reschedule'), later('button', {class: 'btn btn-outline', type: 'button'}, 'Cancel visit')) : null),
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'Answers sent to the practice'),
      answers.length ? h('dl', {class: 'review-list'}, answers.flatMap(([k, v]) => [h('dt', {}, questions.get(k) || k), h('dd', {}, typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v))]))
        : h('p', {class: 'muted'}, 'No questions were answered for this visit.')),
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'History'),
      h('ol', {class: 'history'}, (a.history || []).map(x => h('li', {class: 'history-item'}, h('span', {class: 'muted'}, instant(x.at)),
        h('span', {}, historyText(x, household, a.practice.name)))))),
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'Messages about this visit'),
      (notices.notices || []).length ? (notices.notices || []).map(n => h('article', {class: 'notice'},
        h('p', {class: 'notice-head'}, h('strong', {}, n.title), h('span', {class: 'muted'}, ' · ' + instant(n.created_at))),
        h('p', {class: 'notice-body'}, n.body))) : h('p', {class: 'muted'}, 'No messages yet.')));
  const right = h('aside', {},
    h('section', {class: 'ap-card'},
      h('div', {class: 'summary-head'}, portrait(a.provider, {size: 72}),
        h('div', {}, link(providerHref(a.provider.id), {class: 'pcard-name'}, a.provider.display_name), h('p', {class: 'pcard-spec'}, a.provider.primary_specialty.label))),
      map ? h('div', {class: 'ap-map-wrap'}, map.el) : null,
      h('p', {class: 'loc-practice'}, practiceMark(a.practice.mark, {size: 28}), a.practice.name),
      h('p', {}, a.visit_type === 'video' ? 'Video visit: the practice sends the link before the visit.' : addressText(a.location)),
      (a.location && a.location.phone) || a.practice.phone ? h('p', {class: 'muted'}, (a.location && a.location.phone) || a.practice.phone) : null),
    h('section', {class: 'ap-card'}, h('h2', {class: 'ap-card-title'}, 'Cancellation policy'),
      h('p', {class: 'policy-note'}, 'Booked under version ' + policy.version + ' of the policy of ' + a.practice.name + '.'),
      h('dl', {class: 'review-list'},
        h('dt', {}, 'Free cancellation'), h('dd', {}, 'Up to ' + policy.cancel_window_hours + ' ' + plural(policy.cancel_window_hours, 'hour') + ' before'),
        h('dt', {}, 'Late cancellation'), h('dd', {}, money(policy.late_cancel_fee_cents)),
        h('dt', {}, 'Missed visit'), h('dd', {}, money(policy.no_show_fee_cents)))));
  const node = h('div', {class: 'plain-page'},
    link('/appointments', {class: 'sheet-back'}, icon('chevron-left', 'icon-sm'), h('span', {}, 'All visits')),
    booked ? h('div', {class: 'confirm-banner', role: 'status'}, icon('check', 'icon big-icon'), h('div', {},
      h('p', {class: 'confirm-title'}, 'Your visit is booked'),
      h('p', {}, (bookedParam === 'again' ? 'The first request had already gone through, so nothing was booked twice. ' : '') + a.visit_reason.label + ' with ' + a.provider.display_name + ' on ' + dateLong(localDate(a.start)) + ' at ' + time(a.start) + '. '
        + ((notices.notices || []).length ? 'A confirmation was sent to the account holder.' : '')))) : null,
    h('h1', {class: 'page-title ap-title'}, a.visit_reason.label + ' with ' + a.provider.display_name),
    h('div', {class: 'ap-detail'}, left, right));
  return {title: a.visit_reason.label + ' with ' + a.provider.display_name, frame: 'app', route: 'appointment', nav: 'appointments', cls: 'page-appointment', node};
}
