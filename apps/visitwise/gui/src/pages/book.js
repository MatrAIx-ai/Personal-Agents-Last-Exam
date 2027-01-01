// vw-book /book/<hold_id>?reason=…&patient=…: book a held time in five numbered steps: visit reason, patient, plan or
// self-pay, the practice's intake questions, then review and confirm (visitwise.appointments.book). An active hold
// comes with household.get (its holds); any other is read with visitwise.holds.get (an unknown id is the router's
// not-found page). Every choice except free-text intake answers is in the URL, so reload and back/forward return
// here. The hold's status and slot_unavailable_reason (why the held time cannot be booked now, or null) set the page
// state:
// - active, reason null: bookable until expires_at;
// - active, with a reason: someone else took the time, or the practice blocked it (booking says slot_unavailable).
//   The page says which, and offers the App's own alternatives (the same provider and visit type, open, soonest
//   first, from the slot's date or today through the next 14 days, as appointments.book lists them); holding one
//   continues this booking with the same choices;
// - expired or released: the hold ended. Hold it again while the time is open (reason null: an ended hold no longer
//   blocks it), or the same alternatives if it has been taken or blocked since;
// - booked: the visit it became (appointment_id), with a link to it.
// Answering a question updates the count of answers and the Book button at once, with no App call. Choosing a reason
// or a way to pay draws the page again from the reads it already holds: nothing is sent until Book, which the App
// checks again. Choosing the patient, or Reload, reads the App again.
import {h, icon, link, denied} from '../dom.js';
import {read, allowed} from '../bridge.js';
import {portrait} from '../avatar.js';
import {practiceMark} from '../marks.js';
import {inline, writer} from '../dialog.js';
import {addressText, catalog, reasonRank} from '../parts.js';
import {searchBar} from '../searchbar.js';
import {dateLong, dateMedium, time, timeTz, instant, localDate, money, plural, addDays, age, ageText} from '../format.js';
import {answerPlace} from '../places.js';
import {ERRORS, slotIdsIn, relationshipLabel, visitTypeLabel, coverageText, planText, eligibleText, overlapText, UNCONFIRMED, TERMS_NOTE, OWN_TIMES, upToText} from '../meta.js';
import {navigate} from '../router.js';
import {slotLabel} from './provider.js';

const answersByHold = new Map();     // free-text intake answers survive a re-render, not a reload
let again = null;                    // the reads of this page, kept for one re-draw after a choice it has not sent

// Why a held time cannot be booked, by the App's reason code (slot_unavailable_reason, or "Reason: <code>." in a
// slot_unavailable message).
const LOST = {
  taken: 'Someone else took this time',
  blocked_by_practice: 'This time was taken off the calendar',
  held_by_household: 'Another of your holds holds this time',
  booked_by_household: 'Your household already booked this time'
};
const SINCE = {taken: 'someone else has taken the time since', blocked_by_practice: 'the time has been taken off the calendar since'};
// "Someone else took this time after you held it, so it cannot be booked."
function lostSentence(code, afterHold) {
  if (code === 'started') return 'This time has already started, so it cannot be booked.';
  if (!LOST[code]) return 'This time is no longer available, so it cannot be booked.';
  return LOST[code] + (afterHold && SINCE[code] ? ' after you held it' : '') + ', so it cannot be booked.';
}

export function parseSlot(id) {
  const m = /^slot:([^:]+):([^:]+):([a-z_-]+):(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})$/.exec(String(id || ''));
  return m ? {provider_id: m[1], location_id: m[2], visit_type: m[3], date: m[4] + '-' + m[5] + '-' + m[6], hhmm: m[7] + ':' + m[8]} : null;
}

export async function bookPage(ctx) {
  const holdId = ctx.params.id;
  const q = ctx.query;
  const reuse = again && again.holdId === holdId ? again : null;
  again = null;
  const household = reuse ? ctx.useHousehold(reuse.household) : await ctx.household();
  const hold = reuse ? reuse.hold : (household.holds || []).find(x => x.hold_id === holdId) || (await read('holds.get', {hold_id: holdId})).hold;
  const slotId = hold.slot_id;
  const exp = hold.expires_at;
  const parsed = {provider_id: hold.provider_id, location_id: hold.location_id, visit_type: hold.visit_type, date: localDate(hold.start)};
  const patients = household.patients || [];
  const holder = patients.find(p => p.relationship === 'self') || patients[0];
  // A pediatric specialty is booked for patients up to an age: nobody older is the patient, and without one the step stays open.
  const upTo = reuse ? reuse.upTo : (await read('providers.get', {provider_id: hold.provider_id})).provider.patients_up_to;
  const tooOld = x => !!(upTo && x && age(x.birth_date, parsed.date) > upTo), fits = pid => patients.some(x => x.id === pid && !tooOld(x));
  const patientId = fits(q.get('patient')) ? q.get('patient') : fits(hold.patient_id) ? hold.patient_id : holder && fits(holder.id) ? holder.id : '';
  const patient = patients.find(p => p.id === patientId);
  // An App that reports slot_unavailable_reason on the hold needs no availability read for the held day.
  const known = hold.slot_unavailable_reason !== undefined;
  const [prov, avail] = reuse ? [reuse.prov, reuse.avail] : await Promise.all([
    read('providers.get', {provider_id: parsed.provider_id, ...(patientId ? {patient_id: patientId} : {})}),
    known ? null : read('providers.availability', {provider_id: parsed.provider_id, location_id: parsed.location_id, date_from: parsed.date, date_to: parsed.date})
  ]);
  const practice = reuse ? reuse.practice : await read('practices.get', {practice_id: prov.practice.id});
  const p = prov.provider;
  const slot = avail ? ((avail.days || [])[0] || {slots: []}).slots.find(s => s.slot_id === slotId) || null : null;
  const today = await ctx.today();
  // Why the held time cannot be booked now (null: it can). From the hold, or else from the slot's state that day.
  const code = known ? hold.slot_unavailable_reason
    : slot ? (slot.state === 'open' || (slot.state === 'held' && hold.status === 'active') ? null : 'taken')
      : today && parsed.date < today ? 'started' : 'gone';
  const bookedAlready = hold.status === 'booked';
  const ended = hold.status === 'expired' || hold.status === 'released';
  const alive = hold.status === 'active' && code === null;
  const passed = !alive && !bookedAlready && code === 'started';
  // The time can no longer be held again: taken, blocked by the practice, or held or booked elsewhere.
  const lost = !alive && !bookedAlready && !passed && code !== null;
  const taken = lost && hold.status === 'active';
  const openAgain = ended && code === null;
  let alternatives = reuse ? reuse.alternatives : [];
  if (lost && !reuse) {
    const from = today && parsed.date < today ? today : parsed.date;
    const wide = await read('providers.availability', {provider_id: parsed.provider_id, visit_type: parsed.visit_type, date_from: from, date_to: addDays(from, 13)});
    alternatives = (wide.days || []).flatMap(d => d.slots || []).filter(x => x.state === 'open' && x.slot_id !== slotId).slice(0, 3).map(x => x.slot_id);
  }
  const loc = (prov.locations || []).find(l => l.id === parsed.location_id);
  const tz = hold.tz_label || (loc && loc.tz_label) || '';          // the office's zone, after every time
  const visitDate = parsed.date;
  const status = prov.patient_status || 'new';

  // Choices from the URL.
  const reasons = (prov.visit_reasons || []).filter(r => (status !== 'new' || r.new_patient_ok) && (parsed.visit_type !== 'video' || r.video_ok));
  const reasonId = reasons.some(r => r.id === q.get('reason')) ? q.get('reason') : '';
  const reason = reasons.find(r => r.id === reasonId);
  const covs = (patient && patient.coverages) || [];
  const activeOn = c => (!c.from || c.from <= visitDate) && (!c.to || visitDate < c.to);
  const linkOf = planId => (prov.accepted_plans || []).find(a => a.plan_id === planId && (!a.from || a.from <= visitDate) && (!a.to || visitDate < a.to)), inNet = planId => !!linkOf(planId);
  const selfPay = q.get('pay') === 'self';
  // Only a plan the visit can be booked with is chosen in advance: active and in network on the visit date. Without one, the
  // step stays open and says so.
  const usable = c => activeOn(c) && inNet(c.plan_id);
  let covId = covs.some(c => c.id === q.get('cov') && usable(c)) ? q.get('cov') : '';
  if (!covId && !selfPay) {
    const wanted = q.get('plan');
    const pick = covs.find(c => usable(c) && c.plan_id === wanted) || covs.find(usable);
    covId = pick ? pick.id : '';
  }
  const cov = covs.find(c => c.id === covId);
  const questions = (practice.intake_questions || []).filter(x => !x.specialty_ids || x.specialty_ids.some(s => (p.specialties || []).some(ps => ps.id === s)));
  const answers = answersByHold.get(holdId) || {};
  answersByHold.set(holdId, answers);
  // Yes/no and choice answers are in the URL (a.<question id>); free-text answers stay in this page only.
  for (const x of questions) {
    const v = q.get('a.' + x.id);
    if (v === null) continue;
    if (x.kind === 'yes_no') answers[x.id] = v === 'yes';
    else if (x.kind === 'choice' && (x.options || []).includes(v)) answers[x.id] = v;
  }

  // The address with some keys changed. Answers are written to it without a re-render, so it is read from the page's
  // own address, not from the query this render started with.
  const address = patch => {
    const u = new URLSearchParams(location.search);
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === undefined || v === '') u.delete(k); else u.set(k, String(v)); }
    ctx.replace(location.pathname + '?' + u.toString());
  };
  // A choice: the page again. `local`: a choice the reads do not depend on (reason, plan or self-pay), drawn from them.
  const set = (patch, {local = false} = {}) => {
    address(patch);
    const kept = local ? (again = {holdId, household, hold, prov, avail, practice, alternatives, upTo}) : null;
    return Promise.resolve(ctx.refresh()).finally(() => { if (kept && again === kept) again = null; });
  };

  // Booking errors and the holding state.
  const box = h('div', {class: 'book-actions'});
  const ui = inline(box);
  const reHold = sid => w.submit('slots.hold', {slot_id: sid, ...(patientId ? {patient_id: patientId} : {})}, r => {
    const u = new URLSearchParams(location.search);
    u.delete('slot'); u.delete('exp');
    answersByHold.set(r.hold.hold_id, answers);
    return navigate('/book/' + encodeURIComponent(r.hold.hold_id) + '?' + u.toString());
  });
  // Every booking error gets its own wording and the control that fixes it. Core's coded errors carry a status and a
  // message only, so a few cases (which record was not found, why a reason does not fit) are told apart by the message.
  const backHref = q.get('back') || ('/doctor/' + encodeURIComponent(p.id));
  // An alternative at another of the provider's locations names its street.
  const altLabel = sid => {
    const a = parseSlot(sid), l = a && a.location_id !== parsed.location_id ? (prov.locations || []).find(x => x.id === a.location_id) : null;
    return slotLabel(sid, tz) + (l ? ' · ' + l.street : '');
  };
  const backBtn = label => link(backHref, {class: 'btn btn-small btn-outline'}, label || 'Back to the profile');
  const row = (...xs) => h('div', {class: 'btn-row'}, xs);
  const reloadRow = () => row(h('button', {type: 'button', class: 'btn btn-small btn-outline', onclick: () => ctx.refresh()}, 'Reload'));
  const selfPayBtn = () => h('button', {type: 'button', class: 'btn btn-small btn-outline', onclick: () => set({pay: 'self', cov: ''})}, 'Pay for this visit myself');
  const allQuestions = practice.intake_questions || [];
  const label = id => { const x = allQuestions.find(y => y.id === id); return x ? '"' + x.label + '"' : 'one question'; };
  const named = msg => { const ids = String(msg || '').split(/[\s,:.]+/); return allQuestions.filter(x => ids.includes(x.id)).map(x => '"' + x.label + '"'); };
  const bookError = (e, u) => {
    const msg = String(e.message || '');
    switch (e.code) {
      case 'slot_unavailable': {
        const alts = slotIdsIn(msg), why = / Reason: ([a-z_]+)\. /.exec(msg);
        u.error(e, null, alts.length
          ? h('div', {class: 'alt-list'}, h('span', {class: 'muted'}, 'Hold one of these instead:'),
            alts.map(sid => h('button', {type: 'button', class: 'slot-btn alt-btn', dataset: {slot: sid}, onclick: () => reHold(sid)}, altLabel(sid))))
          : row(backBtn('Pick another time')),
        lostSentence(why ? why[1] : '', true) + (alts.length
          ? ' The clinician\'s next open ' + (alts.length === 1 ? 'time is' : 'times are') + ' below.'
          : ' The clinician has no other open time in the next 14 days.'));
        return true;
      }
      case 'hold_expired':
        u.error(e, null, row(h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: () => reHold(slotId)}, 'Hold this time again'), backBtn('Pick another time')));
        return true;
      case 'not_found': {
        const visit = /already booked as (appt-[\w-]+)/i.exec(msg);
        if (visit) u.error(e, null, row(link('/appointments/' + encodeURIComponent(visit[1]), {class: 'btn btn-small btn-outline'}, 'See the visit')),
          'This hold was booked already: it is now a visit. Nothing new was booked.');
        else if (/\bwas released at\b/i.test(msg)) u.error(e, null, row(h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: () => reHold(slotId)}, 'Hold this time again'), backBtn('Pick another time')),
          'You let this time go, so there is nothing to book. Hold it again while it is open, or pick another time.');
        else if (/^No hold\b/i.test(msg)) u.error(e, null, row(backBtn('Pick a time again')), 'This hold is no longer on record, so there is nothing to book. Pick the time again from the profile.');
        else if (/plan on file/i.test(msg)) u.error(e, null, row(selfPayBtn()), 'That plan is no longer on file for this patient. Choose another plan above, or pay for the visit yourself.');
        else if (/\bpatient in this household\b/i.test(msg)) u.error(e, null, reloadRow(), 'This patient is no longer in your household. Reload and choose who the visit is for again.');
        else if (/visit reason/i.test(msg)) u.error(e, null, reloadRow(), 'That visit reason is no longer offered. Reload and choose the reason again.');
        else u.error(e, null, reloadRow());
        return true;
      }
      case 'invalid_visit_reason':
        u.error(e, null, row(backBtn('Pick another time')), /in-person/i.test(msg)
          ? 'This reason needs an in-person visit, and the time you held is a video visit. Choose another reason, or pick an in-person time.'
          : /returning/i.test(msg)
            ? 'This reason is only for patients the practice has seen before, and this patient would be new. Choose another reason.'
            : ERRORS.invalid_visit_reason);
        return true;
      case 'patient_not_eligible':
        u.error(e, null, null, eligibleText(msg, dateMedium));
        return true;
      case 'not_accepting_new_patients':
        u.error(e, null, row(backBtn()), 'This clinician is not taking new patients on ' + dateLong(visitDate) + ', and ' + (patient ? patient.first_name : 'this patient')
          + ' has not been seen at ' + prov.practice.name + ' before. Choose another patient, or another clinician.');
        return true;
      case 'invalid_arguments':
        u.error(e, null, reloadRow(), /self_pay/.test(msg) ? 'Choose either a plan or self-pay for this visit, not both.' : ERRORS.invalid_arguments);
        return true;
      case 'coverage_inactive':
        u.error(e, null, row(selfPayBtn()), (cov ? planText(cov.carrier_name, cov.plan_name) : 'That plan') + ' is not active for ' + (patient ? patient.first_name : 'this patient')
          + ' on ' + dateLong(visitDate) + '. Choose another plan on file, or pay for the visit yourself.');
        return true;
      case 'coverage_required':
        u.error(e, null, row(selfPayBtn()), (patient ? patient.first_name : 'This patient') + ' has no plan on file for ' + dateLong(visitDate)
          + ', so the visit can only be booked as self-pay.');
        return true;
      case 'out_of_network':
        u.error(e, null, row(selfPayBtn()), p.display_name + ' is out of network for ' + (cov ? planText(cov.carrier_name, cov.plan_name) : 'this plan') + ' on '
          + dateLong(visitDate) + '. Choose another plan on file, or pay for the visit yourself.');
        return true;
      case 'invalid_intake_answer': {
        const m = /(?:Question|answer to) (\S+?)(?: is| must|\.)/.exec(msg);
        u.error(e, null, /not on this practice/i.test(msg) ? reloadRow() : null, /not on this practice/i.test(msg)
          ? 'One answer is for a question that is no longer asked. Reload to see the current questions, then book again.'
          : 'The answer to ' + (m ? label(m[1]) : 'one question') + ' is not one of the answers offered. Check it in step 4 and book again.');
        return true;
      }
      case 'visit_overlap':
        u.error(e, null, row(h('button', {type: 'button', class: 'btn btn-small btn-primary', onclick: () => send({allow_overlap: true})}, 'Book it anyway'), backBtn('Pick another time')), overlapText(msg));
        return true;
      case 'intake_required': {
        const names = named(msg);
        u.error(e, null, null, (names.length ? 'An answer to ' + names.join(', ') + ' is needed' : 'Every required question needs an answer') + ' before the visit can be booked. Answer it in step 4.');
        return true;
      }
      case 'idempotency_conflict':
        u.error(e, null, reloadRow(), 'This booking was already sent with different choices. Reload to see where it stands before sending it again.');
        return true;
      default:
        return false;
    }
  };
  const w = writer(ui, {reload: () => ctx.refresh(), onError: bookError});

  // Steps.
  const answered = x => x.kind === 'yes_no' ? typeof answers[x.id] === 'boolean' : String(answers[x.id] ?? '').trim() !== '';
  const intakeDone = () => questions.every(x => !x.required || answered(x));
  const answeredText = () => questions.filter(answered).length + ' of ' + questions.length + ' answered';
  const done = {reason: !!reason, patient: !!patient, coverage: selfPay || !!cov, intake: intakeDone()};
  const firstOpen = ['reason', 'patient', 'coverage', 'intake'].find(k => !done[k]) || 'review';
  const step = (n, key, title, value, body) => h('section', {class: 'step' + (done[key] ? ' is-done' : '') + (firstOpen === key ? ' is-open' : ''), id: 'step-' + key,
    'aria-labelledby': 'step-' + key + '-title'},
  h('div', {class: 'step-head'}, h('span', {class: 'step-num'}, done[key] ? icon('check-white', 'icon-sm') : String(n)),
    h('h2', {class: 'step-title', id: 'step-' + key + '-title'}, title), value ? h('span', {class: 'step-value'}, value) : null),
  h('div', {class: 'step-body'}, body));

  const radio = (name, value, checked, label, sub, onPick, disabled) => h('label', {class: 'choice' + (checked ? ' is-on' : '') + (disabled ? ' is-off' : '')},
    h('input', {type: 'radio', name, value, checked, disabled: !!disabled, onchange: onPick}),
    h('span', {class: 'choice-text'}, h('span', {class: 'choice-label'}, label), sub ? h('span', {class: 'choice-sub'}, sub) : null));

  // The reasons for the patient's age first, a listing's popular ones among them, and those for another age last. A long list (a listing can name nearly 200) shows
  // the first ones and the chosen one, then "Show all".
  const popular = new Set((prov.popular_visit_reasons || []).map(r => r && r.id));
  const order = {specialty: p.primary_specialty.id, birth: patient && patient.birth_date, date: visitDate}, rank = r => reasonRank(r, order) + (popular.has(r.id) ? -5 : 0);
  reasons.sort((x, y) => rank(x) - rank(y));
  const reasonRadio = r => radio('reason', r.id, r.id === reasonId, r.label,
    [r.new_patient_ok ? '' : 'Returning patients', r.ages && r.ages.label ? 'For ' + r.ages.label : ''].filter(Boolean).join(' · '), () => set({reason: r.id}, {local: true}));
  const firstReasons = reasons.length > 14 ? reasons.filter((r, i) => i < 10 || r.id === reasonId) : reasons;
  const reasonList = h('div', {class: 'choice-list'}, firstReasons.map(reasonRadio));
  const reasonMore = firstReasons.length < reasons.length ? h('button', {type: 'button', class: 'link-btn more-reasons', onclick: ev => {
    reasonList.replaceChildren(...reasons.map(reasonRadio)); ev.currentTarget.remove(); }}, 'Show all ' + reasons.length + ' reasons') : null;
  const s1 = step(1, 'reason', 'Reason for the visit', reason && reason.label,
    reasons.length ? h('div', {}, reasonList, reasonMore)
      : h('p', {class: 'muted'}, 'No visit reason fits this time for this patient.'));
  const s2 = step(2, 'patient', 'Who the visit is for', patient && patient.first_name + ' ' + patient.last_name,
    [h('div', {class: 'choice-list'}, patients.map(x => radio('patient', x.id, x.id === patientId, x.first_name + ' ' + x.last_name + (x.relationship === 'self' ? ' (you)' : ''),
      relationshipLabel(x.relationship) + ' · ' + ageText(x.birth_date, today) + (x.is_dependent ? ' · you book as guardian' : ''),
      () => set({patient: x.id, cov: '', pay: '', reason: ''}), tooOld(x)))),
    upTo ? h('p', {class: 'np-note', dataset: {note: 'age'}}, upToText(p) + (patients.some(x => !tooOld(x)) ? '' : ' Nobody in your family is that young: let this time go, and look for a doctor for adults.')) : null,
    !patient ? null : h('p', {class: 'policy-note'}, status === 'returning'
      ? (patient ? patient.first_name : 'This patient') + ' has been seen at ' + prov.practice.name + ' before: this is a returning-patient visit.'
      : (patient ? patient.first_name : 'This patient') + ' is new to ' + prov.practice.name + '.' + (p.accepting_new_today === false ? ' The clinician is not taking new patients today.' : '')), // The Family page leads back here, with what is chosen by then.
      link('/account/family', {class: 'ulink small', onclick: ev => { ev.currentTarget.href = '/account/family?back=' + encodeURIComponent(location.pathname + location.search); }}, 'Add someone to your family')]);
  const s3 = step(3, 'coverage', 'How the visit is paid', selfPay ? 'Self-pay' : cov ? planText(cov.carrier_name, cov.plan_name) : '',
    h('div', {class: 'choice-list choice-list-1'},
      covs.length && !covs.some(usable) ? h('p', {class: 'np-note'}, (patient ? patient.first_name : 'This patient') + ' has no plan that ' + p.display_name + ' takes on ' + dateLong(visitDate) + '. You can pay for the visit yourself, or pick another day or doctor.') : null,
      covs.map(c => {
        const on = activeOn(c), net = on && linkOf(c.plan_id);
        return radio('coverage', c.id, !selfPay && c.id === covId, coverageText(c),
          (on ? (net ? 'In-network on ' + dateLong(visitDate) + (net.source && net.source !== 'published' ? ' (' + UNCONFIRMED + ')' : '') : 'Out of network on the visit date') : 'Not active on the visit date')
          + ' · Member ' + c.member_id, () => set({cov: c.id, pay: ''}, {local: true}), !net);
      }),
      radio('coverage', 'self', selfPay, 'Pay for this visit myself', 'No plan is used, and nothing is paid here.', () => set({pay: 'self', cov: ''}, {local: true}))));
  const intakeBody = questions.length ? questions.map(x => {
    let control;
    // An answer: kept, written to the address (yes/no and choice), and the count and Book button updated at once.
    const onInput = v => { answers[x.id] = v; paint(); };
    if (x.kind === 'yes_no') {
      control = h('div', {class: 'yes-no', role: 'radiogroup', 'aria-label': x.label},
        [[true, 'Yes'], [false, 'No']].map(([v, label]) => h('label', {class: 'choice choice-inline' + (answers[x.id] === v ? ' is-on' : '')},
          h('input', {type: 'radio', name: 'q-' + x.id, value: v ? 'yes' : 'no', checked: answers[x.id] === v, onchange: ev => {
            for (const l of control.querySelectorAll('.choice')) l.classList.toggle('is-on', l.contains(ev.target));
            address({['a.' + x.id]: v ? 'yes' : 'no'}); onInput(v);
          }}), h('span', {}, label))));
    } else if (x.kind === 'choice') {
      control = h('select', {class: 'select', 'aria-label': x.label, onchange: ev => { address({['a.' + x.id]: ev.target.value}); onInput(ev.target.value); }},
        h('option', {value: ''}, 'Choose an answer'), (x.options || []).map(o => h('option', {value: o}, o)));
      control.value = answers[x.id] || '';
    } else {
      control = h('textarea', {class: 'input textarea', rows: 2, 'aria-label': x.label, oninput: ev => onInput(ev.target.value)});
      control.value = answers[x.id] || '';
    }
    return h('div', {class: 'question'}, h('span', {class: 'question-label'}, x.label, x.required ? h('span', {class: 'question-req', 'aria-label': 'required'}, '*') : null), control);
  }) : h('p', {class: 'muted'}, 'There are no questions to answer before this visit.');
  const s4 = step(4, 'intake', 'Questions before the visit', questions.length ? answeredText() : '', intakeBody);

  const policy = practice.policy || {};
  const confirm = h('button', {type: 'button', class: 'btn btn-primary btn-lg'}, 'Book this visit');
  const release = h('button', {type: 'button', class: 'btn btn-ghost'}, 'Let this time go');
  const readyNow = () => done.reason && done.patient && done.coverage && intakeDone() && alive;
  // Why Book is not available yet, in words next to the button (not only its disabled state).
  const whyNow = () => {
    const unanswered = questions.filter(x => x.required && !answered(x)).length;
    const todo = [!done.reason && 'choose a reason for the visit (step 1)', !done.patient && 'choose who the visit is for (step 2)',
      !done.coverage && 'choose a plan on file or self-pay (step 3)',
      unanswered && 'answer ' + (unanswered === 1 ? 'the required question' : unanswered + ' required questions') + ' (step 4)'].filter(Boolean);
    return !allowed('appointments.book') ? 'Booking is not allowed in this session.'
      : !alive ? (bookedAlready ? 'This time has been booked already.'
        : lost ? lostSentence(code, false) + ' Hold one of the other times above, or pick another time.'
          : passed ? 'This time has passed, so it cannot be booked. Pick another time.'
            : hold.status === 'released' ? 'You let this time go, so it cannot be booked. Hold it again or pick another time above.'
              : 'The hold on this time has ended, so it cannot be booked. Hold it again or pick another time above.')
        : todo.length ? 'To book, still ' + todo.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.' : '';
  };
  const why = h('p', {class: 'book-why', id: 'book-why'});
  if (!allowed('appointments.book')) denied(confirm);
  // The count of answers, step 4's check, the Book button and its reason, from the answers as they are now.
  function paint() {
    const ok = intakeDone(), whyText = whyNow();
    const value = s4.querySelector('.step-value');
    if (value) value.textContent = answeredText();
    s4.classList.toggle('is-done', ok);
    s4.querySelector('.step-num').replaceChildren(ok ? icon('check-white', 'icon-sm') : '4');
    why.textContent = whyText;
    why.hidden = !whyText;
    if (whyText) confirm.setAttribute('aria-describedby', 'book-why'); else confirm.removeAttribute('aria-describedby');
    if (allowed('appointments.book')) {
      confirm.disabled = !readyNow();
      if (confirm.disabled) confirm.title = whyText; else confirm.removeAttribute('title');
    }
  }
  paint();
  confirm.addEventListener('click', () => send());
  // `more`: what the person has just agreed to (a visit at the same time as another).
  function send(more = {}) {
    const intake = {};
    for (const x of questions) if (answers[x.id] !== undefined && answers[x.id] !== '') intake[x.id] = answers[x.id];
    const args = {hold_id: holdId, patient_id: patientId, visit_reason_id: reasonId, intake_answers: intake, ...more};
    if (selfPay) args.self_pay = true; else if (covId) args.coverage_id = covId;
    if (note.value.trim()) args.note = note.value.trim();
    // A resent request that Core had already applied comes back as a `duplicate` receipt of the same booking.
    w.submit('appointments.book', args, r => {
      answersByHold.delete(holdId);
      return navigate('/appointments/' + encodeURIComponent(r.appointment.id) + '?booked=' + (r.duplicate ? 'again' : '1'));
    });
  }
  if (!allowed('slots.release')) denied(release);
  release.addEventListener('click', () => w.submit('slots.release', {hold_id: holdId}, () => navigate(q.get('back') || ('/doctor/' + encodeURIComponent(p.id)))));
  if (!alive) release.disabled = true;
  box.append(ui.conflictBox, ui.errorBox, h('div', {class: 'btn-row'}, confirm, release), why);
  // A note with the visit, kept in the page until it is sent with the booking.
  const note = h('textarea', {class: 'textarea', rows: 2, maxlength: 500, 'aria-label': 'Note for this visit', placeholder: 'Anything worth knowing before the visit', oninput: ev => { answers['note:'] = ev.target.value; }});
  note.value = answers['note:'] || '';
  const s5 = step(5, 'review', 'Review and book', '', [
    h('dl', {class: 'review-list'},
      h('dt', {}, 'Visit'), h('dd', {}, (reason ? reason.label : 'Reason not chosen') + ' · ' + visitTypeLabel(parsed.visit_type)),
      h('dt', {}, 'When'), h('dd', {}, dateLong(visitDate) + ' at ' + timeTz((slot || hold).start, tz)),
      h('dt', {}, 'Patient'), h('dd', {}, patient ? patient.first_name + ' ' + patient.last_name + ' (' + (status === 'returning' ? 'returning' : 'new') + ' patient)' : ''),
      h('dt', {}, 'Payment'), h('dd', {}, selfPay ? 'Self-pay' : cov ? planText(cov.carrier_name, cov.plan_name) : 'Not chosen')),
    h('div', {class: 'field'}, h('span', {class: 'field-label'}, 'Note for this visit (optional)'), note),
    h('p', {class: 'policy-note'}, 'Cancel at least ' + policy.cancel_window_hours + ' ' + plural(policy.cancel_window_hours, 'hour')
      + ' ahead or pay ' + money(policy.late_cancel_fee_cents) + '; a missed visit costs ' + money(policy.no_show_fee_cents) + '. These are ' + TERMS_NOTE + (questions.length ? ' The questions above are ours too.' : '')
      + (policy.intake_cutoff_hours ? ' Answers can be changed until ' + policy.intake_cutoff_hours + ' hours before the visit.' : '')),
    box]);

  // Hold bar and summary.
  const pickAnother = link(backHref, {class: 'btn btn-small btn-ghost'}, 'Pick another time');
  const altButtons = () => h('div', {class: 'alt-list'}, alternatives.length && allowed('slots.hold') ? alternatives.map(sid =>
    h('button', {type: 'button', class: 'slot-btn alt-btn', dataset: {slot: sid}, onclick: () => reHold(sid)}, altLabel(sid))) : null, pickAnother);
  const nextTimes = () => alternatives.length
    ? 'The clinician\'s next open ' + (alternatives.length === 1 ? 'time is' : 'times are') + ' below; holding one keeps your choices.'
    : 'The clinician has no other open time in the next 14 days.';
  const endedText = hold.status === 'released' ? 'You let this time go' + (hold.released_at ? ' at ' + timeTz(hold.released_at, tz) : '') + ', so it is no longer held'
    : 'The hold on this time has ended' + (exp ? ' (it was kept until ' + instant(exp, tz) + ')' : '');
  const holdBar = alive
    ? h('div', {class: 'hold-bar', role: 'status'}, icon('clock', 'icon'), h('span', {}, 'This time is held for you until ', h('span', {class: 'hold-time'}, exp ? timeTz(exp, tz) : 'the hold ends'), '. Book before then.'))
    : taken
      ? h('div', {class: 'hold-bar is-expired is-taken', role: 'alert', dataset: {code: 'slot_unavailable', reason: code}}, icon('warning', 'icon'),
        h('div', {class: 'hold-body'}, h('span', {}, lostSentence(code, true) + ' ' + nextTimes()), altButtons()))
      : lost
        ? h('div', {class: 'hold-bar is-expired is-taken', role: 'alert', dataset: {code: hold.status === 'released' ? 'released' : 'hold_expired', reason: code}}, icon('warning', 'icon'),
          h('div', {class: 'hold-body'}, h('span', {}, endedText + ', and ' + (SINCE[code] || 'the time is no longer open') + '. ' + nextTimes()), altButtons()))
        : h('div', {class: 'hold-bar is-expired', role: 'alert', dataset: {code: bookedAlready ? 'booked' : passed ? 'passed' : hold.status === 'released' ? 'released' : 'hold_expired'}}, icon('warning', 'icon'),
          h('span', {}, bookedAlready ? 'This time has been booked.' : passed ? 'This time has passed.' : endedText + '.'),
          bookedAlready && hold.appointment_id ? link('/appointments/' + encodeURIComponent(hold.appointment_id), {class: 'btn btn-small btn-outline'}, 'See the visit') : null,
          openAgain && allowed('slots.hold') ? h('button', {type: 'button', class: 'btn btn-small btn-outline', onclick: () => reHold(slotId)}, 'Hold it again') : null,
          pickAnother);
  const summary = h('aside', {class: 'summary-card', 'aria-label': 'Visit summary'},
    h('div', {class: 'summary-head'}, portrait(p, {size: 72}),
      h('div', {}, link('/doctor/' + encodeURIComponent(p.id), {class: 'pcard-name'}, p.display_name), h('p', {class: 'pcard-spec'}, p.primary_specialty.label))),
    h('div', {class: 'summary-lines'},
      h('div', {class: 'summary-line'}, icon('calendar', 'icon'), h('div', {}, h('p', {class: 'summary-strong'}, dateLong(visitDate)),
        h('p', {}, time(hold.start) + ' – ' + timeTz(hold.end, tz)), h('p', {class: 'muted small'}, OWN_TIMES))),
      h('div', {class: 'summary-line'}, icon(parsed.visit_type === 'video' ? 'video' : 'pin', 'icon'), h('div', {},
        h('p', {class: 'summary-strong'}, parsed.visit_type === 'video' ? 'Video visit' : prov.practice.name),
        h('p', {}, parsed.visit_type === 'video' ? 'From wherever you are.' : addressText(loc)))),
      h('div', {class: 'summary-line'}, practiceMark(prov.practice.mark, {size: 22}), h('p', {}, prov.practice.name))));

  const node = h('div', {class: 'book-page'},
    link(q.get('back') || ('/doctor/' + encodeURIComponent(p.id)), {class: 'sheet-back'}, icon('chevron-left', 'icon-sm'), h('span', {}, 'Back to the profile')),
    h('div', {class: 'book-layout'},
      h('div', {}, h('h1', {class: 'book-h1'}, 'Book your visit with ' + p.display_name), holdBar,
        h('div', {class: 'steps'}, s1, s2, s3, s4, s5)),
      summary));
  return {title: 'Book with ' + p.display_name, frame: 'app', route: 'book', cls: 'page-book', search: searchBar({variant: 'compact', values: {zip: (loc && loc.zip) || household.home_zip || ''}, catalog: await catalog(), household, where: loc ? answerPlace(loc) : ''}), node};
}
