// Confirmation and form dialogs for every write the portal offers. Each one shows what the action will do
// (fee, new length, deadline) before it is confirmed, and sends the write through ctx.write.
import {el, avatar, markBadge, hours, money, when, stamp, endOf, clock, timeRange, localDate, localHM, instant, hmLabel, quarterHours,
  minutesBetween, addDays, dateShort, firstName, MARK, disputeWindow} from '../lib.js';

const field = (label, control, hint, cls = '') => el('label', {class: 'field ' + cls}, el('span', {class: 'field-label'}, label), control, hint ? el('span', {class: 'field-hint'}, hint) : null);
const select = (name, options, value) => el('select', {name}, options.map(([v, label]) => el('option', {value: v, selected: v === value}, label)));
const fail = message => Object.assign(new Error(message), {code: 'invalid_input'});
const isRep = ctx => ctx.account.account.role === 'representative';
const plusQuarter = (hm, n) => { const [h, m] = hm.split(':').map(Number), t = h * 60 + m + 15 * n; return t > 23 * 60 + 45 ? null : String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
function visitSummary(v) {
  return el('div', {class: 'dialog-visit'}, avatar(v.caregiver, 'sm'),
    el('div', {}, el('strong', {}, when(v.start, v.end)), el('span', {class: 'muted'}, (v.caregiver ? 'with ' + v.caregiver.name : 'Caregiver to be assigned') + ' · ' + hours(v.length_minutes))));
}
function privatePayBox(ctx, rate) {
  if (!isRep(ctx)) return el('p', {class: 'note-box'}, 'If this request would put the week above its authorized hours, only the representative can agree to private pay, and the portal will refuse it.');
  return el('label', {class: 'check'}, el('input', {type: 'checkbox', name: 'accept_private_pay'}),
    el('span', {}, 'If this puts the week above its authorized hours, I agree to pay ' + money(rate) + ' an hour privately for the extra time.'));
}

// ---- Change requests: move, extend, add ----------------------------------------------------------
export function requestChangeDialog(ctx, {kind, visit, policy, week, today}) {
  const notice = policy.notice_hours, min = policy.minimum_visit_minutes;
  const times = quarterHours('05:00', '23:45').map(t => [t, hmLabel(t)]);
  const kindBox = visit ? el('div', {class: 'segmented', role: 'radiogroup', 'aria-label': 'What do you want to change?'},
    ['move', 'extend'].map(k => el('label', {class: 'seg'}, el('input', {type: 'radio', name: 'kind', value: k, checked: k === kind}), el('span', {}, k === 'move' ? 'Move to another time' : 'Extend this visit')))) : null;
  const defaultDate = visit ? localDate(visit.start) : (week && week.week_start > today ? week.week_start : addDays(today, 2));
  const date = el('input', {type: 'date', name: 'date', value: defaultDate, min: today, required: true});
  const start = select('start', times, visit ? localHM(visit.start) : '09:00');
  const end = select('end', times, visit ? localHM(visit.end) : '12:00');
  const extendEnd = visit ? select('extend_end', times.filter(([t]) => t > localHM(visit.end)), plusQuarter(localHM(visit.end), 4) || plusQuarter(localHM(visit.end), 1)) : null;
  const note = el('textarea', {name: 'note', rows: 2, maxlength: 500, placeholder: kind === 'add' ? 'For example: an extra visit for the doctor\'s appointment' : 'Tell the agency why (optional)'});
  const moveFields = el('div', {class: 'field-grid'}, field('Date', date), field('Start', start), field('End', end));
  const extendFields = visit ? el('div', {class: 'field-grid'}, field('New end time', extendEnd, 'Currently ends at ' + clock(visit.end))) : null;
  const deadline = el('p', {class: 'deadline-line', 'data-testid': 'request-deadline'});
  function chosen(form) {
    const k = visit ? form.querySelector('[name=kind]:checked').value : 'add';
    if (k === 'extend') return {kind: k, start: visit.start, end: instant(localDate(visit.start), extendEnd.value)};
    if (!date.value) return {kind: k};
    let s = instant(date.value, start.value), e = instant(date.value, end.value);
    if (end.value <= start.value) e = instant(addDays(date.value, 1), end.value);
    return {kind: k, start: s, end: e};
  }
  function update() {
    const form = date.form; if (!form) return;
    const c = chosen(form);
    if (moveFields && visit) { moveFields.hidden = c.kind !== 'move'; extendFields.hidden = c.kind !== 'extend'; }
    if (!c.start) { deadline.textContent = 'Choose a date.'; return; }
    const earlier = visit && Date.parse(visit.start) < Date.parse(c.start) ? visit.start : c.start;
    const by = new Date(Date.parse(earlier) - notice * 3600000).toISOString();
    const len = minutesBetween(c.start, c.end), late = Date.parse(ctx.account.now) > Date.parse(by);
    deadline.classList.toggle('is-late', late);
    deadline.replaceChildren(el('strong', {}, (late ? 'Too late: requests for this time closed ' : 'Ask by ') + stamp(by)), ' · ' + notice + ' hours before ' + (visit && earlier === visit.start ? 'the visit\'s current start' : 'the new start') + '. ',
      'New visit: ' + timeRange(c.start, c.end) + ' (' + hours(len) + ')' + (len < min ? ' — shorter than the ' + hours(min) + ' minimum' : '') + '.');
  }
  const body = [visit ? visitSummary(visit) : null, kindBox, moveFields, extendFields, field('Note for the agency', note), deadline, privatePayBox(ctx, policy.hourly_rate_cents)];
  const dialog = ctx.formDialog({
    title: visit ? 'Request a change' : 'Request an extra visit',
    intro: 'The agency approves or declines each request. Until then your visit stays as it is.',
    body, confirmLabel: 'Send request',
    async onConfirm(form) {
      const c = chosen(form);
      if (!c.start) throw fail('Choose a date for the visit.');
      const args = {kind: c.kind};
      if (visit) args.visit_id = visit.id;
      if (c.kind !== 'extend') args.start = c.start;
      args.end = c.end;
      if (note.value.trim()) args.note = note.value.trim();
      const pp = form.querySelector('[name=accept_private_pay]');
      if (pp?.checked) args.accept_private_pay = true;
      return ctx.write('porchlight.change.create', args);
    },
    done: 'Request sent to the agency'
  });
  dialog.addEventListener('change', update);
  update();
  return dialog;
}

export function withdrawChangeDialog(ctx, change) {
  return ctx.formDialog({
    title: 'Withdraw this request?',
    intro: change.kind === 'add' ? 'The agency will no longer consider the extra visit on ' + when(change.start, change.end) + '.' : 'The visit stays as it is now.',
    confirmLabel: 'Withdraw request', cancelLabel: 'Keep request', danger: true,
    onConfirm: () => ctx.write('porchlight.change.withdraw', {id: change.id}),
    done: 'Request withdrawn'
  });
}

// ---- Cancel and shorten --------------------------------------------------------------------------
export function cancelDialog(ctx, visit, policy) {
  const cost = visit.cancel_now || {};
  const reason = el('textarea', {name: 'reason', rows: 2, maxlength: 500, placeholder: 'For example: Dad is in the hospital (optional)'});
  const costBox = cost.late
    ? el('div', {class: 'cost-box late', 'data-testid': 'cancel-fee'}, el('span', {class: 'cost-label'}, 'Late cancellation fee'), el('strong', {class: 'cost'}, money(cost.fee_cents)),
      el('span', {}, 'Free cancellation ended ' + stamp(visit.notice_limit) + '. The fee is ' + hours(cost.fee_minutes) + ' at ' + money(policy.hourly_rate_cents) + ' an hour.'))
    : el('div', {class: 'cost-box free', 'data-testid': 'cancel-fee'}, el('span', {class: 'cost-label'}, 'Cancellation fee'), el('strong', {class: 'cost'}, money(0)),
      el('span', {}, visit.status !== 'scheduled' ? 'This visit is not covered by a caregiver, so cancelling it is free.'
        : Date.parse(ctx.account.now) <= Date.parse(visit.notice_limit) ? 'You are cancelling before ' + stamp(visit.notice_limit) + ', so there is no charge.' : 'No fee applies to this visit, so there is no charge.'));
  return ctx.formDialog({
    title: 'Cancel this visit?', body: [visitSummary(visit), costBox, field('Reason', reason, 'Shared with the agency.'),
      visit.pending_change_id || visit.pending_offer_id ? el('p', {class: 'note-box'}, 'Cancelling also withdraws the pending ' + (visit.pending_offer_id ? 'substitute offer' : 'change request') + ' for this visit.') : null],
    confirmLabel: cost.late ? 'Cancel and pay ' + money(cost.fee_cents) : 'Cancel visit', cancelLabel: 'Keep visit', danger: true,
    onConfirm: () => ctx.write('porchlight.visit.cancel', {id: visit.id, ...(reason.value.trim() ? {reason: reason.value.trim()} : {})}),
    done: cost.late ? 'Visit cancelled · late fee ' + money(cost.fee_cents) : 'Visit cancelled at no charge'
  });
}

export function shortenDialog(ctx, visit, policy) {
  const startHM = localHM(visit.start), endHM = localHM(visit.end), day = localDate(visit.start);
  const options = quarterHours(startHM, '23:45').filter(t => t < endHM && minutesBetween(visit.start, instant(day, t)) >= policy.minimum_visit_minutes);
  const end = select('end', options.map(t => [t, hmLabel(t)]), options[options.length - 1]);
  const effect = el('p', {class: 'deadline-line', 'data-testid': 'shorten-effect'});
  const update = () => { const e = instant(day, end.value), len = minutesBetween(visit.start, e); effect.replaceChildren(el('strong', {}, 'New visit: ' + timeRange(visit.start, e) + ' (' + hours(len) + ')'), ' · ' + hours(visit.length_minutes - len) + ' less than now. ', 'Billed for the shorter length.'); };
  const body = options.length ? [visitSummary(visit), field('End the visit at', end, 'At least ' + hours(policy.minimum_visit_minutes) + ' long, on a quarter hour.'), effect,
    el('p', {class: 'note-box'}, 'Shortening does not lower a late cancellation fee: if you later cancel after the notice limit, the fee uses the length the visit had ' + policy.notice_hours + ' hours before it starts.')]
    : [visitSummary(visit), el('p', {class: 'note-box'}, 'This visit is already at the ' + hours(policy.minimum_visit_minutes) + ' minimum and cannot be shortened.')];
  const d = ctx.formDialog({
    title: 'Shorten this visit', body, confirmLabel: 'Shorten visit',
    onConfirm: () => { if (!options.length) throw fail('This visit cannot be shortened.'); return ctx.write('porchlight.visit.shorten', {id: visit.id, end: instant(day, end.value)}); },
    done: 'Visit shortened'
  });
  if (options.length) { end.addEventListener('change', update); update(); }
  return d;
}

// ---- Substitute offers ---------------------------------------------------------------------------
export function offerDialog(ctx, offer, answer, {usual, policy}) {
  const cg = offer.caregiver, v = offer.visit;
  const warn = cg.mark === 'do_not_send'
    ? el('div', {class: 'warn-box', 'data-testid': 'dns-warning'}, el('strong', {}, 'You marked ' + cg.name + ' “Do not send”.'), cg.note ? el('span', {}, 'Your note: “' + cg.note + '”') : null)
    : cg.mark === 'preferred' ? el('div', {class: 'ok-box'}, el('strong', {}, cg.name + ' is one of your preferred caregivers.')) : null;
  const body = [el('div', {class: 'dialog-visit'}, avatar(cg, 'sm'), el('div', {}, el('strong', {}, cg.name + ' for ' + when(v.start, v.end)),
      el('span', {class: 'muted'}, (usual ? 'In place of ' + usual.name + ' · ' : '') + 'Answer by ' + stamp(offer.respond_by)))), warn,
    answer === 'accept' ? privatePayBox(ctx, policy.hourly_rate_cents) : el('p', {class: 'note-box'}, 'If you decline, the visit is not covered unless the agency offers someone else. An uncovered visit is not billed.')];
  return ctx.formDialog({
    title: answer === 'accept' ? 'Accept ' + firstName(cg.name) + ' as the substitute?' : 'Decline this substitute?', body,
    confirmLabel: answer === 'accept' ? 'Accept substitute' : 'Decline offer', danger: answer !== 'accept', cancelLabel: 'Not now',
    onConfirm(form) {
      const args = {id: offer.id, answer};
      if (form.querySelector('[name=accept_private_pay]')?.checked) args.accept_private_pay = true;
      return ctx.write('porchlight.offer.respond', args);
    },
    done: answer === 'accept' ? cg.name + ' will cover the visit' : 'Offer declined'
  });
}

// ---- Caregiver marks -----------------------------------------------------------------------------
export function markDialog(ctx, cg, preset) {
  const current = preset || cg.mark || 'none';
  const note = el('textarea', {name: 'note', rows: 3, maxlength: 500, placeholder: 'Only you see this note. For example: knows Dad\'s routine'}, cg.note || '');
  const radios = el('div', {class: 'mark-choices', role: 'radiogroup', 'aria-label': 'Mark'},
    ['preferred', 'none', 'do_not_send'].map(m => el('label', {class: 'mark-choice mc-' + MARK[m][1]}, el('input', {type: 'radio', name: 'mark', value: m, checked: m === current}),
      el('span', {class: 'mc-title'}, MARK[m][0]),
      el('span', {class: 'mc-text'}, m === 'preferred' ? 'Someone you would like to see again.' : m === 'do_not_send' ? 'Someone you would rather not have at the door.' : 'No mark on this caregiver.'))));
  return ctx.formDialog({
    title: 'Your mark for ' + cg.name, intro: 'Marks are your own notes. The agency does not see them, and they do not change any visit.',
    body: [el('div', {class: 'dialog-visit'}, avatar(cg, 'sm'), el('div', {}, el('strong', {}, cg.name), el('span', {class: 'muted'}, (cg.languages || []).join(', ')))), radios, field('Note', note)],
    confirmLabel: 'Save mark',
    onConfirm(form) {
      const mark = form.querySelector('[name=mark]:checked').value;
      return ctx.write('porchlight.caregiver.mark', {id: cg.id, mark, note: note.value.trim()});
    },
    done: r => 'Saved: ' + MARK[r.caregiver?.mark || 'none'][0].toLowerCase() + ' for ' + cg.name
  });
}

// ---- Disputes ------------------------------------------------------------------------------------
function disputeIntro(record, now) {
  const win = disputeWindow(record, now);
  return (win.running ? 'You can dispute a record once, until ' + endOf(record.dispute_until) + '.' : 'The dispute window ' + win.text.replace(/^Closed/, 'closed') + '.')
    + ' The agency reviews it and tells you its decision.';
}
export function disputeDialog(ctx, record) {
  const day = localDate(record.check_in);
  const ci = el('input', {type: 'time', name: 'claimed_check_in', step: 60, value: localHM(record.check_in), required: true});
  const co = el('input', {type: 'time', name: 'claimed_check_out', step: 60, value: localHM(record.check_out), required: true});
  const reason = el('textarea', {name: 'reason', rows: 3, maxlength: 1000, required: true, placeholder: 'What happened? For example: the caregiver left at 11:30'});
  const effect = el('p', {class: 'deadline-line', 'data-testid': 'dispute-effect'});
  const claimed = () => {
    const a = instant(day, ci.value), b0 = instant(day, co.value);
    const b = co.value <= ci.value ? instant(addDays(day, 1), co.value) : b0;
    return [a, b];
  };
  const update = () => {
    if (!ci.value || !co.value) { effect.textContent = 'Enter both times.'; return; }
    const [a, b] = claimed(), mins = minutesBetween(a, b), billed = Math.ceil(mins / 15) * 15;
    effect.replaceChildren(el('strong', {}, 'You would be billed ' + hours(billed)), ' instead of ' + hours(record.billed_minutes) + ' (' + hours(mins) + ' rounded up to the quarter hour).');
  };
  const d = ctx.formDialog({
    title: 'Dispute recorded hours',
    intro: disputeIntro(record, Date.parse(ctx.account.now)),
    body: [el('div', {class: 'dialog-visit'}, avatar(record.caregiver, 'sm'), el('div', {}, el('strong', {}, dateShort(day) + ' · ' + (record.caregiver ? record.caregiver.name : '')),
      el('span', {class: 'muted'}, 'Recorded ' + timeRange(record.check_in, record.check_out) + ' · billed ' + hours(record.billed_minutes)))),
      el('div', {class: 'field-grid two'}, field('Actual arrival', ci), field('Actual departure', co)), effect, field('Reason', reason)],
    confirmLabel: 'Send dispute',
    onConfirm() {
      if (!reason.value.trim()) throw fail('Tell the agency what was wrong with the recorded time.');
      if (!ci.value || !co.value) throw fail('Enter the arrival and departure times you believe are right.');
      const [a, b] = claimed();
      return ctx.write('porchlight.record.dispute', {id: record.id, reason: reason.value.trim(), claimed_check_in: a, claimed_check_out: b});
    },
    done: 'Dispute sent to the agency'
  });
  ci.addEventListener('input', update); co.addEventListener('input', update); update();
  return d;
}

export function withdrawDisputeDialog(ctx, record) {
  return ctx.formDialog({
    title: 'Withdraw your dispute?', intro: 'The recorded time of ' + hours(record.billed_minutes) + ' stands. You cannot dispute this record again.',
    confirmLabel: 'Withdraw dispute', cancelLabel: 'Keep dispute', danger: true,
    onConfirm: () => ctx.write('porchlight.dispute.withdraw', {id: record.dispute.id}),
    done: 'Dispute withdrawn'
  });
}
export {markBadge};
