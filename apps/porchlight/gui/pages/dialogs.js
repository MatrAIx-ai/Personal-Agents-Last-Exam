// Confirmation and form dialogs for the writes the portal offers in a dialog: cancelling a visit, or a repeating visit with all
// later ones (with the fee it would cost), withdrawing a request, and asking for or withdrawing a care plan change. Each sends its write through ctx.write.
import {el, avatar, hours, money, when, stamp, staffName, dateLong, timeRange, plural} from '../lib.js';

const field = (label, control, hint, cls = '') => el('label', {class: 'field ' + cls}, el('span', {class: 'field-label'}, label), control, hint ? el('span', {class: 'field-hint'}, hint) : null);
const fail = message => Object.assign(new Error(message), {code: 'invalid_input'});
function visitSummary(v) {
  return el('div', {class: 'dialog-visit'}, avatar(v.caregiver, 'sm'),
    el('div', {}, el('strong', {}, v.service + ' · ' + when(v.start, v.end)), el('span', {class: 'muted'}, (v.caregiver ? 'with ' + staffName(v.caregiver) : 'No Staff') + ' · ' + hours(v.length_minutes))));
}

// From a requested service's own page it reads as ShiftCare's Cancel Service on a requested shift; the write is the same.
export function withdrawChangeDialog(ctx, change, {asService = false} = {}) {
  const intro = change.kind === 'add' ? 'The agency will no longer consider the ' + (change.service || 'new service') + ' on ' + when(change.start, change.end) + '.' : 'The visit stays as it is now.';
  return ctx.formDialog(asService ? {
    title: 'Cancel this requested service?', intro, confirmLabel: 'Confirm Cancellation', cancelLabel: 'Back', danger: true,
    onConfirm: () => ctx.write('porchlight.change.withdraw', {id: change.id}), done: 'Requested service cancelled'
  } : {
    title: 'Withdraw this request?', intro, confirmLabel: 'Withdraw request', cancelLabel: 'Keep request', danger: true,
    onConfirm: () => ctx.write('porchlight.change.withdraw', {id: change.id}), done: 'Request withdrawn'
  });
}

// ---- Cancel Service ------------------------------------------------------------------------------
// A service that repeats asks which services to cancel, as the reference portal's "Cancel Recurring Shift?" does: this
// occurrence only, or this and all later ones. The box says what the choice costs before anything is saved.
export function cancelDialog(ctx, visit, policy) {
  const one = visit.cancel_now || {}, future = visit.repeats?.this_and_future, representative = ctx.account.account.role === 'representative';
  const reason = el('textarea', {name: 'reason', rows: 2, maxlength: 500, placeholder: 'On vacation'});
  const option = (value, title, text, checked) => el('label', {class: 'choice'}, el('input', {type: 'radio', name: 'scope', value, checked}), el('span', {}, el('strong', {}, title), el('span', {class: 'choice-text'}, text)));
  const choices = future ? el('div', {class: 'choices', role: 'radiogroup', 'aria-label': 'Which services to cancel', 'data-testid': 'cancel-scope'},
    option('this', 'Cancel this occurrence only', [['Date', dateLong(visit.local_date)], ['Time', timeRange(visit.start, visit.end)], ['Staff', visit.caregiver ? staffName(visit.caregiver) : 'No Staff'], ['Shift Type', visit.service],
      ['Care Recipient', ctx.account.client.name]].map(([label, value]) => el('span', {class: 'choice-row'}, label + ': ' + value)), true),
    option('this_and_future', 'Cancel this and all future occurrences', 'This will cancel the selected service and all following services in the recurring schedule (' + plural(future.visit_ids.length, 'service') + ').', false)) : null;
  const costBox = el('div', {'data-testid': 'cancel-fee'});
  // What else the choice ends: requests still pending and substitute offers still open for the services it cancels.
  const alsoBox = el('p', {class: 'note-box', 'data-testid': 'cancel-also'});
  const also = () => {
    const ids = scope() === 'this' ? [visit.pending_change_id, visit.pending_offer_id].map(x => (x ? 1 : 0)) : [future.withdrawn_change_ids.length, future.withdrawn_offer_ids.length];
    const parts = [ids[0] && plural(ids[0], 'pending change request'), ids[1] && plural(ids[1], 'open substitute offer')].filter(Boolean);
    alsoBox.hidden = !parts.length;
    alsoBox.textContent = parts.length ? 'Cancelling also withdraws ' + parts.join(' and ') + '.' : '';
  };
  const scope = () => choices?.querySelector('input:checked').value || 'this';
  const fee = () => scope() === 'this' ? one : {...future, late: future.fee_cents > 0};
  const free = () => visit.status !== 'scheduled' ? 'This visit has no staff member assigned, so cancelling it is free.'
    : Date.parse(ctx.account.now) <= Date.parse(visit.notice_limit) ? 'You are cancelling before ' + stamp(visit.notice_limit) + ', so there is no charge.' : 'No fee applies to this visit, so there is no charge.';
  const show = dialog => {
    const cost = fee();
    costBox.className = 'cost-box ' + (cost.late ? 'late' : 'free');
    costBox.replaceChildren(el('span', {class: 'cost-label'}, cost.late ? 'Late cancellation fee' : 'Cancellation fee'), el('strong', {class: 'cost'}, money(cost.late ? cost.fee_cents : 0)),
      el('span', {}, cost.late ? 'Free cancellation ended ' + stamp(visit.notice_limit) + '. The fee is ' + hours(cost.fee_minutes) + ' at ' + money(policy.hourly_rate_cents) + ' an hour.' +
        (representative ? '' : ' Only the authorized representative can agree to it.') : free()));
    also();
    if (dialog) dialog.querySelector('[data-action=confirm]').textContent = confirmLabel();
  };
  const confirmLabel = () => 'Confirm Cancellation' + (fee().late ? ' and pay ' + money(fee().fee_cents) : '');
  show();
  const dialog = ctx.formDialog({
    title: future ? 'Cancel Recurring Shift?' : 'Cancel Service?', intro: future ? 'You\'re about to cancel a recurring service. What would you like to do?' : null,
    body: [future ? choices : visitSummary(visit), costBox, alsoBox, field('Cancellation Reason', reason, 'Shared with the agency.')],
    confirmLabel: confirmLabel(), cancelLabel: 'Back', danger: true,
    onConfirm: () => ctx.write('porchlight.visit.cancel', {id: visit.id, ...(future ? {scope: scope()} : {}), ...(reason.value.trim() ? {reason: reason.value.trim()} : {})}),
    done: r => (r.also_cancelled.length ? plural(r.also_cancelled.length + 1, 'service') + ' cancelled' : 'Service cancelled') + (r.total_fee_cents ? ' · late fee ' + money(r.total_fee_cents) : ' at no charge')
  });
  choices?.addEventListener('change', () => show(dialog));
  return dialog;
}

// ---- Care plan changes ---------------------------------------------------------------------------
export function planChangeDialog(ctx) {
  const text = el('textarea', {name: 'description', rows: 5, maxlength: 2000, required: true, 'data-testid': 'plan-text',
    placeholder: 'For example: please add a short walk outside on dry days to the morning visits.'});
  return ctx.formDialog({
    title: 'Request a care plan change',
    intro: 'Tell the agency what you would like changed in the care plan. The care team reviews each request and approves or declines it.',
    body: [field('What should change', text)], confirmLabel: 'Send request', cancelLabel: 'Cancel',
    ask: () => {
      if (!text.value.trim()) throw fail('Write what you would like changed.');
      return {title: 'Send this request?', intro: 'The care team reviews it and approves or declines it.', confirmLabel: 'Confirm Request', facts: [['What should change', text.value.trim()]]};
    },
    onConfirm: () => ctx.write('porchlight.plan_change.create', {description: text.value.trim()}),
    done: 'Care plan request sent to the agency'
  });
}
export function withdrawPlanDialog(ctx, plan) {
  return ctx.formDialog({
    title: 'Withdraw this request?', intro: 'The agency will no longer consider: “' + plan.description + '”',
    confirmLabel: 'Withdraw request', cancelLabel: 'Keep request', danger: true,
    onConfirm: () => ctx.write('porchlight.plan_change.withdraw', {id: plan.id}),
    done: 'Request withdrawn'
  });
}
