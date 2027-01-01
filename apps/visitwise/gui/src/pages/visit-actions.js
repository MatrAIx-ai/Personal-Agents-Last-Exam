// What someone can do with one of their visits, each on its own page so that a reload or a link returns to it:
// vw-reschedule /appointments/<id>/reschedule?loc=…&from=…&day=…&hold=…: pick another open time of the same clinician; it
// is held for ten minutes (visitwise.slots.hold), then confirmed (visitwise.appointments.reschedule).
// vw-cancel /appointments/<id>/cancel: what canceling costs now, a reason and a note (visitwise.appointments.cancel).
// vw-review /appointments/<id>/review: three ratings and words about a completed visit (reviews.submit, reviews.update).
import {h, icon, link, denied} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait} from '../avatar.js';
import {inline, writer, toast} from '../dialog.js';
import {addressText, dayGrid} from '../parts.js';
import {addDays, rangeText, dateLong, localDate, timeTz, instantLong, money, count, isDate, dateMedium} from '../format.js';
import {slotIdsIn, eligibleText, overlapText, planText, ERRORS} from '../meta.js';
import {slotLabel} from './provider.js';
import {visitHref} from './appointments.js';

const DAYS = 14;

function visitCard(a) {
  return h('aside', {class: 'summary-card', 'aria-label': 'The visit'}, h('div', {class: 'summary-head'}, portrait(a.provider, {size: 72}), h('div', {}, h('p', {class: 'pcard-name'}, a.provider.display_name), h('p', {class: 'pcard-spec'}, a.provider.primary_specialty.label))),
    h('div', {class: 'summary-lines'},
      h('div', {class: 'summary-line'}, icon('calendar'), h('div', {}, h('p', {class: 'summary-strong'}, dateLong(localDate(a.start))), h('p', {}, timeTz(a.start, a.tz_label)))),
      h('div', {class: 'summary-line'}, icon(a.visit_type === 'video' ? 'video' : 'pin'), h('div', {}, h('p', {class: 'summary-strong'}, a.practice.name), h('p', {}, a.visit_type === 'video' ? 'Video visit' : addressText(a.location)))),
      h('div', {class: 'summary-line'}, icon('user'), h('p', {}, a.visit_reason.label + ' for ' + a.patient.first_name)),
      h('div', {class: 'summary-line'}, icon('card'), h('p', {}, a.coverage.kind === 'self_pay' ? 'You pay for it yourself' : planText(a.coverage.carrier_name, a.coverage.plan_name)))));
}
function shell(a, title, heading, main, route) {
  return {title, frame: 'site', route, cls: 'page-visit-action', node: h('div', {class: 'plain-page'},
    link(visitHref(a.id), {class: 'sheet-back'}, icon('chevron-left', 'icon-sm'), h('span', {}, 'Back to the visit')), h('h1', {class: 'page-title ap-title'}, heading), h('div', {class: 'ap-detail'}, h('div', {}, main), visitCard(a)))};
}
// A visit that can no longer be changed: say so, with the way back.
const tooLate = (a, title) => shell(a, title, title, h('div', {class: 'ap-card'}, h('p', {}, a.status === 'booked' ? ERRORS.visit_started : ERRORS.not_booked), h('div', {class: 'btn-row'}, link(visitHref(a.id), {class: 'btn btn-primary'}, 'See the visit'))), 'visit-closed');

export async function reschedulePage(ctx) {
  const id = ctx.params.id, q = ctx.query;
  const household = await ctx.household();
  const {appointment: a} = await read('appointments.get', {appointment_id: id});
  if (!a.upcoming) return tooLate(a, 'Reschedule a visit');
  const today = await ctx.today(), tz = a.tz_label;
  const from = isDate(q.get('from')) && q.get('from') >= today ? q.get('from') : today, to = addDays(from, DAYS - 1);
  const prov = await read('providers.get', {provider_id: a.provider.id, patient_id: a.patient.id});
  const locs = prov.locations || [], locId = locs.some(l => l.id === q.get('loc')) ? q.get('loc') : a.location.id;
  const hold = q.get('hold') ? ((household.holds || []).find(x => x.hold_id === q.get('hold')) || (await read('holds.get', {hold_id: q.get('hold')}).catch(() => ({}))).hold || null) : null;
  const held = hold && hold.status === 'active' && !hold.slot_unavailable_reason ? hold : null;
  const avail = await read('providers.availability', {provider_id: a.provider.id, location_id: locId, visit_type: a.visit_type, date_from: from, date_to: to});
  const days = (avail.days || []).map(d => ({date: d.date, slots: (d.slots || []).filter(s => s.state === 'open' && s.slot_id !== a.slot_id)})).map(d => ({...d, open_count: d.slots.length}));
  const picked = days.some(d => d.date === q.get('day') && d.open_count) ? q.get('day') : '';
  const setQ = patch => {
    const u = new URLSearchParams(q);
    for (const [k, v] of Object.entries(patch)) if (v) u.set(k, v); else u.delete(k);
    ctx.replace(visitHref(id, 'reschedule') + (u.toString() ? '?' + u : ''));
    return ctx.refresh();
  };
  const card = h('section', {class: 'ap-card'}), ui = inline(card);
  const w = writer(ui, {reload: () => ctx.refresh(), onError: (e, u) => {
    const alts = e.code === 'slot_unavailable' ? slotIdsIn(e.message) : [];
    if (e.code === 'visit_overlap') u.error(e, null, h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: () => move({allow_overlap: true})}, 'Move it anyway'), overlapText(e.message));
    else if (e.code === 'patient_not_eligible') u.error(e, null, null, eligibleText(e.message, dateMedium));
    else if (e.code === 'slot_unavailable' && alts.length) u.error(e, null, h('div', {class: 'alt-list'}, alts.map(s => h('button', {type: 'button', class: 'slot-btn alt-btn', onclick: () => take(s)}, slotLabel(s, tz)))), 'That time is no longer open. These are:');
    else if (['hold_expired', 'coverage_inactive', 'coverage_required', 'out_of_network', 'intake_required'].includes(e.code)) u.error(e, null, link(visitHref(id), {class: 'btn btn-small btn-outline'}, 'Back to the visit'),
      e.code === 'hold_expired' ? 'We held that time for ten minutes, and they have passed. Pick a time again.' : e.code === 'intake_required' ? 'Every required question needs an answer first. Complete them on the visit’s page.' : 'The plan on this visit does not cover the new date. Change how you pay on the visit’s page, then pick the time again.');
    else return false;
    return true;
  }});
  const move = (more = {}) => w.submit('appointments.reschedule', {appointment_id: id, hold_id: held.hold_id, ...more}, r => ctx.navigate(visitHref(r.appointment.id) + '?done=moved'));
  const take = slotId => w.submit('slots.hold', {slot_id: slotId, patient_id: a.patient.id, visit_reason_id: a.visit_reason.id}, r => setQ({hold: r.hold.hold_id}));
  const place = h('select', {class: 'select', 'aria-label': 'Office'}, locs.map(l => h('option', {value: l.id}, addressText(l))));
  place.value = locId;
  place.addEventListener('change', () => setQ({loc: place.value, day: ''}));
  const times = picked ? h('div', {class: 'slot-list'}, h('p', {class: 'slot-list-title'}, dateLong(picked) + (tz ? ' (' + tz + ')' : '')), h('div', {class: 'slot-times'}, days.find(d => d.date === picked).slots.map(s => {
    const b = h('button', {type: 'button', class: 'slot-btn', dataset: {slot: s.slot_id}, onclick: () => take(s.slot_id)}, timeTz(s.start));
    return allowed('slots.hold') ? b : denied(b);
  }))) : null;
  if (held) {
    const confirm = h('button', {type: 'button', class: 'btn btn-primary btn-lg', onclick: () => move()}, 'Move the visit');
    if (!allowed('appointments.reschedule')) denied(confirm);
    card.append(h('h2', {class: 'ap-card-title'}, 'Move your visit to this time?'), h('dl', {class: 'review-list'}, h('dt', {}, 'Now'), h('dd', {}, instantLong(a.start, tz)), h('dt', {}, 'New time'), h('dd', {}, h('b', {}, instantLong(held.start, held.tz_label || tz))),
      h('dt', {}, 'Where'), h('dd', {}, a.visit_type === 'video' ? 'Video visit' : addressText(locs.find(l => l.id === held.location_id) || a.location))), h('p', {class: 'policy-note'}, 'We hold this time for you until ' + timeTz(held.expires_at, held.tz_label || tz) + '. Moving a visit costs nothing.'),
    ui.conflictBox, ui.errorBox, h('div', {class: 'btn-row'}, confirm, h('button', {type: 'button', class: 'btn btn-outline', onclick: () => w.submit('slots.release', {hold_id: held.hold_id}, () => setQ({hold: ''}))}, 'Pick another time')));
  } else {
    card.append(...[h('h2', {class: 'ap-card-title'}, 'Pick a new time'), q.get('hold') ? h('p', {class: 'np-note'}, 'The time you picked is not held any more. Pick one again.') : null, locs.length > 1 && a.visit_type !== 'video' ? place : null,
      h('div', {class: 'grid-head'}, h('span', {}, rangeText(from, to, today)), h('span', {class: 'range-nav'},
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Earlier dates', disabled: from <= today, onclick: () => setQ({from: addDays(from, -DAYS) <= today ? '' : addDays(from, -DAYS), day: ''})}, icon('chevron-left')),
        h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Later dates', onclick: () => setQ({from: addDays(from, DAYS), day: ''})}, icon('chevron-right')))),
      dayGrid(days, {onPick: d => setQ({day: d === picked ? '' : d}), picked}), days.some(d => d.open_count) ? null : h('p', {class: 'day-grid-note'}, 'No open times in these two weeks. Try later dates.'), ui.conflictBox, ui.errorBox, times].filter(Boolean));
  }
  return shell(a, 'Reschedule', 'Reschedule your visit', card, 'reschedule');
}

const REASONS = [['schedule_conflict', 'I have a schedule conflict'], ['feeling_better', 'I’m feeling better'], ['found_another_provider', 'I found another doctor'], ['cost_or_insurance', 'Cost or insurance'], ['booked_by_mistake', 'I booked it by mistake'], ['other', 'Another reason']];

export async function cancelPage(ctx) {
  const id = ctx.params.id, {appointment: a} = await read('appointments.get', {appointment_id: id});
  if (!a.upcoming) return tooLate(a, 'Cancel a visit');
  const t = a.cancellation || {}, fee = t.fee_if_cancelled_now_cents || 0;
  const card = h('section', {class: 'ap-card'}), ui = inline(card), w = writer(ui, {reload: () => ctx.refresh()});
  let reason = '';
  const note = h('textarea', {class: 'textarea', rows: 2, maxlength: 500, 'aria-label': 'Note for this visit'});
  const go = h('button', {type: 'button', class: 'btn btn-danger btn-lg', onclick: () => w.submit('appointments.cancel', {appointment_id: id, ...(reason ? {reason_code: reason} : {}), ...(note.value.trim() ? {note: note.value.trim()} : {})}, () => ctx.navigate(visitHref(id) + '?done=canceled'))},
    fee ? 'Cancel and accept the ' + money(fee) + ' fee' : 'Cancel this visit');
  if (!allowed('appointments.cancel')) denied(go);
  card.append(h('div', {class: fee ? 'conflict' : 'note-box', dataset: {fee: String(fee)}}, icon(fee ? 'warning' : 'info'), h('span', {}, fee ? 'It was free to cancel until ' + instantLong(t.free_until, a.tz_label) + '. Canceling now notes a late fee of ' + money(fee) + ' on your account.'
    : t.fee_waived || a.moved_by_practice ? 'This visit was moved, so canceling is free until it starts.' : t.inside_window ? 'There is no fee for canceling this visit late.' : 'Canceling is free until ' + instantLong(t.free_until, a.tz_label) + '.')),
  h('fieldset', {class: 'plain-set'}, h('legend', {class: 'field-label'}, 'Why are you canceling? (optional)'), h('div', {class: 'choice-list'}, REASONS.map(([v, l]) => h('label', {class: 'choice'}, h('input', {type: 'radio', name: 'why', value: v, onchange: () => { reason = v; }}), h('span', {class: 'choice-label'}, l))))),
  h('div', {class: 'field'}, h('span', {class: 'field-label'}, 'Note for this visit (optional)'), note), ui.conflictBox, ui.errorBox,
  h('div', {class: 'btn-row'}, go, link(visitHref(id), {class: 'btn btn-outline'}, 'Keep the visit'), link(visitHref(id, 'reschedule'), {class: 'btn btn-ghost'}, 'Reschedule instead')));
  return shell(a, 'Cancel your visit', 'Cancel your visit?', card, 'cancel');
}

// Five stars to pick from: radio buttons, so arrow keys work them.
function starPick(name, label, value, onPick) {
  const set = h('fieldset', {class: 'stars-pick', 'aria-label': label});
  const draw = v => [...set.querySelectorAll('img')].forEach((img, i) => { img.src = '/icons/' + (i < v ? 'star' : 'star-empty') + '.svg'; });
  set.append(...[1, 2, 3, 4, 5].map(n => h('label', {}, h('input', {type: 'radio', name, value: String(n), checked: value === n, 'aria-label': count(n, 'star'), onchange: () => { onPick(n); draw(n); }}), icon('star-empty'))));
  draw(value || 0);
  return h('div', {class: 'question'}, h('span', {class: 'question-label'}, label), set);
}
export async function reviewPage(ctx) {
  const id = ctx.params.id, {appointment: a} = await read('appointments.get', {appointment_id: id});
  const mine = a.review && a.review.review_id ? (await read('reviews.mine', {})).reviews.find(r => r.id === a.review.review_id) || null : null;
  if (!mine && !(a.review && a.review.can_review)) return shell(a, 'Review a visit', 'Review a visit', h('div', {class: 'ap-card'}, h('p', {}, ERRORS.visit_not_completed), h('div', {class: 'btn-row'}, link(visitHref(id), {class: 'btn btn-primary'}, 'See the visit'))), 'visit-closed');
  const r = mine ? {...mine.ratings} : {overall: 0, bedside: 0, wait: 0};
  const card = h('section', {class: 'ap-card'}), ui = inline(card), w = writer(ui, {reload: () => ctx.refresh()});
  const text = h('textarea', {class: 'textarea', rows: 5, maxlength: 2000, 'aria-label': 'Your review', placeholder: 'What should other patients know?'});
  text.value = mine ? mine.text || '' : '';
  const send = h('button', {type: 'button', class: 'btn btn-primary btn-lg'}, mine ? 'Save your review' : 'Post your review');
  const check = () => { send.disabled = !(r.overall && r.bedside && r.wait); };
  const pick = k => v => { r[k] = v; check(); };
  send.addEventListener('click', () => w.submit(mine ? 'reviews.update' : 'reviews.submit', {...(mine ? {review_id: mine.id} : {appointment_id: id}), ratings: {...r}, text: text.value.trim()}, () => { toast(mine ? 'Your review is saved.' : 'Thank you. Your review is saved.'); return ctx.navigate('/account/reviews'); }));
  check();
  if (!allowed(mine ? 'reviews.update' : 'reviews.submit')) denied(send);
  card.append(starPick('overall', 'Overall', r.overall, pick('overall')), starPick('bedside', 'Bedside manner', r.bedside, pick('bedside')), starPick('wait', 'Wait time', r.wait, pick('wait')),
    h('div', {class: 'field'}, h('span', {class: 'field-label'}, 'In your words (optional)'), text), h('p', {class: 'policy-note muted'}, 'Leave out names and health details. Your review shows as yours on this page and on the doctor’s; it does not change the published rating.'),
    ui.conflictBox, ui.errorBox, h('div', {class: 'btn-row'}, send, link(visitHref(id), {class: 'btn btn-ghost'}, 'Not now')));
  return shell(a, 'Review your visit', mine ? 'Your review' : 'How was your visit?', card, 'review');
}
