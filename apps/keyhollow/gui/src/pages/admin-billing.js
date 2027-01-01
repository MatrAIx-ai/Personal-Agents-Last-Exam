/*
 * Admin Console, Billing (inventory section 7): Subscription, Payment details and
 * Billing history, the change plan dialog, the payment method form, the storage
 * dialogs, the cancellation survey and "Keep subscription". Billing is synthetic:
 * Keyhollow takes no real payment, accepts only test card numbers that start with 9,
 * and bills organizations annually because the public pricing page gives annual prices
 * only. Each page says so.
 *
 *   BILLING_ROUTES
 *   openChangePlan(ctx)  the "Upgrade your plan" dialog; resolves to true after an upgrade.
 *     Members (seat limits) and Event logs ("Upgrade plan") open it too.
 */
import {h, clear, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go} from '../core/router.js';
import {date, fileSize} from '../core/format.js';
import {button, busy} from '../components/controls.js';
import {openDialog, confirm} from '../components/dialog.js';
import {formField, textBox, selectBox, checkbox, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {base, guard, money, longDate, NO_PAYMENT} from './admin-common.js';
import {notHere} from '../components/unavailable.js';

const FEATURES = {
  enterprise:['Advanced capabilities for larger organizations', ['Enterprise policies', 'Passwordless SSO', 'Account recovery', 'Custom roles']],
  teams:['Resilient protection for growing teams', ['Secure data sharing', 'Event log monitoring', 'Directory integration']],
  families:['Secure your family logins', ['6 premium accounts', 'Unlimited sharing', 'Unlimited shared folders']]};
const MONTHLY = 'Keyhollow bills organizations annually, because the public pricing page gives annual prices only.';
const FIRST_COUNTRIES = ['US', 'CN', 'FR', 'DE', 'CA', 'GB', 'AU', 'IN'];
const NOT_REGIONS = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ']);

function countries() {
  const names = new Intl.DisplayNames(['en'], {type:'region'}), all = [];
  for (let a = 65; a <= 90; a++) for (let b = 65; b <= 90; b++) {
    const code = String.fromCharCode(a, b);
    let name;
    try { name = names.of(code); } catch { continue; }
    if (name && name !== code && !NOT_REGIONS.has(code)) all.push({value:code, label:name});
  }
  all.sort((x, y) => x.label.localeCompare(y.label, 'en'));
  return [{value:'', label:'-- Select --'}, ...FIRST_COUNTRIES.map(c => all.find(x => x.value === c)), {value:'divider', label:'──────────', disabled:true}, ...all];
}

export const methodLine = m => !m ? 'No payment method on file.' : m.type === 'card'
  ? `${m.brand ? m.brand + ', ' : ''}*${m.last4}, ${String(m.exp_month).padStart(2, '0')}/${m.exp_year}` : m.type === 'paypal' ? 'PayPal' : m.bank_name;

// The payment method form: a synthetic credit card with its country and postal code.
export function paymentForm() {
  const kind = name => h('input', {type:'radio', name:'payment-kind', value:name, checked:name === 'card'});
  const card = kind('card');
  const kinds = h('div', {class:'radio-row', role:'radiogroup', 'aria-label':'Payment method'},
    h('label', {class:'check-field'}, card, h('span', {}, 'Credit card')),
    notHere(h('label', {class:'check-field'}, kind('bank'), h('span', {}, 'Bank account')), {feature:'Paying by bank account', quiet:true,
      reason:'Bank accounts are verified with micro-deposits through a payment processor, an outside service; Keyhollow takes no real payment.'}),
    notHere(h('label', {class:'check-field'}, kind('paypal'), h('span', {}, 'PayPal')), {feature:'PayPal', quiet:true,
      reason:'PayPal is an outside service; Keyhollow takes no real payment.'}));
  const number = textBox({inputmode:'numeric', autocomplete:'off', placeholder:'9xxx xxxx xxxx xxxx'});
  const numberField = formField({label:'Card number', required:true, control:number.box, hint:'Use a test card number: 16 digits starting with 9.'});
  const expiry = textBox({placeholder:'MM / YY', autocomplete:'off'});
  const expiryField = formField({label:'Expiration', required:true, control:expiry.box});
  const code = textBox({inputmode:'numeric', autocomplete:'off'});
  const codeField = formField({label:'Security code / CVV', required:true, control:code.box});
  const country = selectBox({options:countries(), value:'US'});
  const countryField = formField({label:'Country', required:true, control:country.box});
  const postal = textBox({autocomplete:'off'});
  const postalField = formField({label:'ZIP / Postal code', required:true, control:postal.box});
  const el = h('div', {class:'payment-form'}, kinds, numberField.el, h('div', {class:'field-row'}, expiryField.el, codeField.el),
    h('h4', {class:'form-subheading'}, 'Billing address'), h('div', {class:'field-row'}, countryField.el, postalField.el));
  function value() {
    let ok = true;
    const need = (field, input) => { if (!input.value.trim()) { field.setError(MESSAGES.required); ok = false; } else field.clearError(); };
    need(numberField, number.input); need(expiryField, expiry.input); need(codeField, code.input); need(countryField, country.select); need(postalField, postal.input);
    const m = /^\s*(\d{1,2})\s*\/\s*(\d{2}|\d{4})\s*$/.exec(expiry.input.value);
    if (expiry.input.value.trim() && !m) { expiryField.setError('Enter the expiration as MM / YY.'); ok = false; }
    if (!ok) return null;
    const year = Number(m[2]) < 100 ? 2000 + Number(m[2]) : Number(m[2]);
    return {card_number:number.input.value.replace(/[\s-]/g, ''), exp_month:Number(m[1]), exp_year:year, security_code:code.input.value.trim(),
      country:country.select.value, postal_code:postal.input.value.trim()};
  }
  return {el, value};
}

/* ---------------- the change plan dialog (inventory 7.3) ---------------- */

export async function openChangePlan(ctx) {
  const org = ctx.organization;
  let billing;
  try { billing = (await read('keyhollow.billing.get', {organization_id:org.id})).billing; } catch (error) { errorToast(error); return false; }
  if (!billing.upgrade_options.length) { errorToast(new Error('Enterprise is the highest plan, so there is no plan to upgrade to.')); return false; }
  return new Promise(resolve => {
    let upgraded = false, chosen = billing.upgrade_options.find(o => o.plan === 'enterprise') ?? billing.upgrade_options.at(-1), changing = !billing.payment_method;
    const current = billing.plan !== 'free' ? {plan:billing.plan, name:billing.plan_name, current:true} : null;
    const cards = h('div', {class:'plan-cards', role:'radiogroup', 'aria-label':'Select a plan'});
    const summary = h('div', {class:'plan-summary'});
    const payment = paymentForm();
    const paymentSlot = h('div', {});
    const seatsFor = plan => plan === 'families' ? 6 : Math.max(billing.seats, billing.occupied_seats);
    function drawCards() {
      clear(cards, [current, ...billing.upgrade_options].filter(Boolean).map(o => {
        const option = billing.upgrade_options.find(x => x.plan === o.plan);
        const [lead, bullets] = FEATURES[o.plan] || ['', []];
        const price = !option ? null : option.basis === 'per_seat' ? `${money(option.monthly_price_cents)} /month per member` : `${money(option.monthly_price_cents)} /month`;
        const selected = !o.current && chosen.plan === o.plan;
        return h('button', {type:'button', role:'radio', class:['plan-card', selected && 'selected', o.current && 'current'], 'aria-checked':String(selected),
          disabled:o.current || null, onclick:() => { chosen = option; drawCards(); drawSummary(); }},
          o.plan === 'enterprise' ? h('span', {class:'plan-band'}, 'Recommended') : null,
          h('span', {class:'plan-name'}, o.name, o.current ? h('span', {class:'badge'}, 'Current') : null),
          price ? h('span', {class:'plan-price'}, price) : null, h('span', {class:'plan-lead'}, lead),
          h('ul', {}, bullets.map(b => h('li', {}, icon('check'), b))));
      }));
    }
    function drawPayment() {
      clear(paymentSlot, h('h3', {}, 'Payment method'), changing ? payment.el : h('p', {class:'method-line'}, icon('credit-card'), methodLine(billing.payment_method), ' ',
        h('button', {type:'button', class:'link-button', onclick:() => { changing = true; drawPayment(); }}, 'Change payment method')),
      h('p', {class:'muted small'}, NO_PAYMENT));
    }
    function drawSummary() {
      const seats = seatsFor(chosen.plan), perSeat = chosen.basis === 'per_seat';
      const total = perSeat ? seats * chosen.annual_price_cents : chosen.annual_price_cents;
      clear(summary, h('div', {class:'cart-group'}, h('div', {class:'cart-group-title'}, 'Password Manager'),
        h('div', {class:'cart-line'}, h('span', {}, perSeat ? `${seats} ${seats === 1 ? 'member' : 'members'} x ${money(chosen.annual_price_cents)} / year`
          : `1 Password Manager plan price x ${money(chosen.annual_price_cents)} / year`), h('span', {}, money(total)))),
      h('div', {class:'cart-line'}, h('span', {}, 'Estimated tax'), h('span', {}, money(0))),
      h('div', {class:'cart-line total'}, h('span', {}, 'Total'), h('span', {}, money(total) + ' / year')),
      billing.subscription && billing.subscription.status !== 'trialing' ? h('p', {class:'muted small'}, 'Your final charge may differ slightly, since proration is calculated up to the moment you submit.') : null);
    }
    const interval = h('div', {class:'segmented', role:'group', 'aria-label':'Plan billing interval'},
      h('button', {type:'button', 'aria-pressed':'true'}, 'Annually'), withReason(h('button', {type:'button', 'aria-pressed':'false'}, 'Monthly'), MONTHLY));
    const upgrade = button('Upgrade', {variant:'primary', onClick:async event => {
      let method;
      if (changing) { method = payment.value(); if (!method) return; }
      await busy(event.currentTarget, async () => {
        try {
          const result = await write('keyhollow.billing.change_plan', {organization_id:org.id, plan:chosen.plan, ...(method ? {payment_method:method} : {})});
          toast(result.message);
          upgraded = true;
          d.close();
          go(base(org) + '/billing/subscription');
        } catch (error) { errorToast(error); }
      });
    }});
    drawCards(); drawPayment(); drawSummary();
    const d = openDialog({title:'Upgrade your plan', size:'large', className:'change-plan', onClose:() => resolve(upgraded),
      body:[h('p', {}, 'Upgrade your plan to invite members and experience powerful security features.'),
        h('div', {class:'plan-head'}, h('h3', {}, 'Select a plan'), interval), cards, paymentSlot, summary],
      footer:[upgrade, button('Cancel', {onClick:() => d.close()})]});
  });
}

/* ---------------- Subscription (inventory 7.2) ---------------- */

const STATUS_VARIANT = {Trial:'success', Active:'success', 'Pending cancellation':'warning', 'Past due':'warning', 'Update payment':'warning', Unpaid:'danger', Canceled:'danger'};

async function usedStorage(org) {
  // The organization's attachments, as the Storage block counts them.
  const {items} = await read('keyhollow.items.list', {scope:'organization', organization_id:org.id});
  const withFiles = items.filter(i => i.has_attachments);
  const sizes = await Promise.all(withFiles.map(i => read('keyhollow.item.get', {id:i.id}).then(r => r.item.attachments.reduce((t, a) => t + a.size, 0)).catch(() => 0)));
  return sizes.reduce((a, b) => a + b, 0);
}

async function subscriptionPage(ctx) {
  if (!guard(ctx, 'billing')) return;
  const org = ctx.organization, zone = ctx.data.account.time_zone;
  ctx.shell.header({title:'Subscription'});
  let billing, used = 0;
  try {
    [billing, used] = await Promise.all([read('keyhollow.billing.get', {organization_id:org.id}).then(r => r.billing), usedStorage(org).catch(() => 0)]);
  } catch (error) {
    ctx.shell.body.append(h('div', {class:'card'}, h('h2', {}, 'Subscription details not loading'),
      h('p', {}, 'Our billing service is unavailable, so we can\'t show your subscription and pricing right now. Your subscription itself hasn\'t been affected.'),
      button('Refresh', {onClick:() => ctx.refresh()})));
    return errorToast(error);
  }
  const s = billing.subscription, ended = s && (s.status === 'canceled' || s.canceled_at);
  const upgradeButton = org.plan !== 'enterprise' && !(s && s.status === 'canceled') ? button('Upgrade plan', {onClick:async () => { if (await openChangePlan(ctx)) ctx.refresh(); }}) : null;
  const parts = [h('div', {class:'callout'}, icon('info'), h('div', {}, NO_PAYMENT))];
  if (!s) {
    parts.push(h('section', {class:'billing-block'}, h('p', {class:'label-rule'}, h('strong', {}, 'Details')),
      h('table', {class:'plain-table'}, h('tbody', {}, h('tr', {}, h('td', {}, 'Password Manager - Free Organization'), h('td', {class:'align-end'}, 'Free'))))), upgradeButton);
  } else {
    const perSeat = s.price.basis === 'per_seat', planTotal = perSeat ? billing.seats * s.price.amount_cents : s.price.amount_cents;
    const storageCost = s.storage.additional_gb * s.storage.price_cents_per_gb, total = planTotal + storageCost;
    const details = h('div', {class:'cart-details'},
      h('div', {class:'cart-group'}, h('div', {class:'cart-group-title'}, 'Password Manager'),
        h('div', {class:'cart-line'}, h('span', {}, perSeat ? `${billing.seats} ${billing.seats === 1 ? 'member' : 'members'} x ${money(s.price.amount_cents)} / year`
          : `1 Password Manager plan price x ${money(s.price.amount_cents)} / year`), h('span', {}, money(planTotal))),
        storageCost ? h('div', {class:'cart-line'}, h('span', {}, `${s.storage.additional_gb} additional storage GB x ${money(s.storage.price_cents_per_gb)} / year`),
          h('span', {}, money(storageCost))) : null),
      h('div', {class:'cart-line'}, h('span', {}, 'Estimated tax'), h('span', {}, money(0))),
      h('div', {class:'cart-line total'}, h('span', {}, 'Total'), h('span', {}, money(total) + ' / year')));
    const toggleDetails = h('button', {type:'button', class:'icon-button', 'aria-expanded':'true', 'aria-label':'Collapse purchase details', onclick:() => {
      details.hidden = !details.hidden;
      toggleDetails.setAttribute('aria-expanded', String(!details.hidden));
      toggleDetails.setAttribute('aria-label', details.hidden ? 'Expand purchase details' : 'Collapse purchase details');
      clear(toggleDetails, icon(details.hidden ? 'angle-down' : 'angle-up'));
    }}, icon('angle-up'));
    const line = s.status_label === 'Pending cancellation' ? ['Your subscription will be canceled on ', h('strong', {}, longDate(s.renews_on, zone))]
      : s.status === 'canceled' ? ['Your subscription was canceled on ', h('strong', {}, longDate(s.canceled_at, zone))]
      : s.status === 'past_due' || s.status === 'incomplete' ? ['Your subscription will be suspended on ', h('strong', {}, longDate(s.renews_on, zone))]
      : s.status === 'unpaid' ? ['Your subscription is past due and has been paused.']
      : ['Your next charge is for ', h('strong', {}, money(s.next_charge?.amount_cents ?? total) + ' USD'), ' due on ', h('strong', {}, longDate(s.next_charge?.date ?? s.renews_on, zone))];
    const callout = s.status_label === 'Pending cancellation' ? h('div', {class:'callout warning'}, icon('warning'), h('div', {}, h('p', {class:'callout-title'}, 'Pending cancellation'),
      h('p', {}, 'The subscription has been marked for cancellation at the end of the current billing period.'),
      button('Keep subscription', {onClick:() => keepSubscription(ctx)})))
      : s.status === 'canceled' ? h('div', {class:'callout danger'}, icon('error'), h('div', {}, h('p', {class:'callout-title'}, 'Canceled'), h('p', {}, 'Your subscription is canceled')))
      : null;
    parts.push(h('section', {class:'card subscription-card', 'aria-label':s.title},
      h('div', {class:'subscription-head'}, h('h2', {}, s.title), s.status_label ? h('span', {class:['badge', STATUS_VARIANT[s.status_label]]}, s.status_label) : null),
      h('div', {class:'cart-head'}, h('p', {}, line), toggleDetails), details, callout), upgradeButton);
  }
  parts.push(h('h2', {class:'section-title'}, 'Manage subscription'), h('p', {}, billing.description));
  if (s && ['teams', 'enterprise'].includes(org.plan) && !ended) parts.push(seatForm(ctx, billing));
  if (['families', 'enterprise'].includes(org.plan)) {
    parts.push(h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Self-Hosting'),
      h('p', {}, 'To host Bitwarden on your own server, you will need to upload your license file. To support Free Families plans and advanced billing capabilities for your self-hosted organization, you will need to set up automatic sync in your self-hosted organization.'),
      h('div', {class:'button-row'}, notHere(button('Download license'), {feature:'The license file', quiet:true,
        reason:'A license file is for a self-hosted Bitwarden server, which Keyhollow does not run.'}),
        org.plan === 'enterprise' ? notHere(button('Set up billing sync'), {feature:'Billing sync', quiet:true,
          reason:'Billing sync connects a self-hosted Bitwarden server to this subscription; Keyhollow runs no self-hosted server.'}) : null)));
  }
  const gb = s ? s.storage_gb : 0, percent = gb ? Math.min(100, Math.round(used / (gb * 1073741824) * 100)) : 0;
  const bar = h('div', {class:'storage-bar', role:'progressbar', 'aria-valuemin':'0', 'aria-valuemax':'100', 'aria-valuenow':String(percent), 'aria-label':'Storage used'},
    h('span', {class:'storage-fill'}, percent + '%'));
  bar.firstChild.style.setProperty('width', Math.max(percent, 6) + '%');
  parts.push(h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Storage'),
    h('p', {}, `Your subscription has a total of ${gb} GB of encrypted file storage. You are currently using ${used ? fileSize(used) : '0 MB'}.`), bar,
    s && !ended ? h('div', {class:'button-row'}, button('Add storage', {onClick:() => adjustStorage(ctx, billing, 1)}),
      button('Remove storage', {onClick:() => adjustStorage(ctx, billing, -1)})) : null));
  parts.push(h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Additional options'),
    h('p', {}, 'For additional help in managing your subscription, please contact Customer Support.'),
    s && !ended ? button('Cancel subscription', {variant:'danger', onClick:() => cancelSubscription(ctx, billing)}) : null));
  ctx.shell.body.append(h('div', {class:'billing-page'}, parts));
  if (ctx.query.upgrade && org.plan !== 'enterprise') { if (await openChangePlan(ctx)) ctx.refresh(); }
}

// "Add storage" and "Remove storage" (inventory 7.2.14). sign is 1 to add and -1 to remove.
function adjustStorage(ctx, billing, sign) {
  const s = billing.subscription, adding = sign > 0, price = s.storage.price_cents_per_gb;
  const amount = textBox({type:'number', value:'0'});
  amount.input.min = '0'; amount.input.max = '99';
  const field = formField({label:adding ? 'GB of storage to add' : 'GB of storage to remove', required:true, control:amount.box});
  const hint = () => {
    const n = Number(amount.input.value) || 0;
    if (adding) field.setHint([h('strong', {}, 'Total'), ` ${n} GB × ${money(price)} per GB = ${money(n * price)} / year`]);
  };
  amount.input.addEventListener('input', hint);
  hint();
  const submit = button('Submit', {variant:'primary', onClick:async event => {
    const n = Number(amount.input.value);
    if (amount.input.value === '' || !Number.isInteger(n)) return field.setError(MESSAGES.required);
    if (n < 0) return field.setError('Input value must be at least 0.');
    if (n > 99) return field.setError('Input value must not exceed 99.');
    field.clearError();
    if (n === 0) { d.close(); return; }
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.billing.storage.update', {organization_id:ctx.organization.id, adjustment_gb:sign * n});
        toast(result.message);
        d.close();
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }});
  const d = openDialog({title:adding ? 'Add storage' : 'Remove storage', body:[
    h('p', {}, adding ? 'Adding storage will result in adjustments to your billing totals and immediately charge your payment method on file. The first charge will be prorated for the remainder of the current billing cycle.'
      : 'Removing storage will result in adjustments to your billing totals that will be prorated as credits toward your next billing charge.'),
    h('p', {class:'muted small'}, NO_PAYMENT), field.el], footer:[submit, button('Cancel', {onClick:() => d.close()})]});
  amount.input.focus();
}

// "Cancel subscription" opens the cancellation survey (inventory 7.2.18): a radio group for
// Teams and Enterprise, a select for Free and Families, "Other" with its own text, and details.
function cancelSubscription(ctx, billing) {
  const org = ctx.organization, business = ['teams', 'enterprise'].includes(org.plan), name = uniqueId('reason');
  let reason = '';
  const other = textBox({placeholder:'Describe your reason for canceling'});
  const otherField = formField({label:'Other', control:other.box});
  otherField.el.hidden = true;
  const details = textBox({multiline:true, rows:3});
  const detailsField = formField({label:'Additional details', control:details.box});
  const choose = value => { reason = value; complete.disabled = !reason; otherField.el.hidden = reason !== 'other'; };
  const reasons = business
    ? h('fieldset', {class:'radio-group block-radios'}, h('legend', {class:'sr-only'}, 'Reason for canceling'), billing.cancel_reasons.map(r =>
      h('label', {class:'radio-option'}, h('input', {type:'radio', name, value:r.value, onchange:() => choose(r.value)}), h('span', {class:'radio-label'}, r.label))))
    : (() => {
      const select = selectBox({options:[{value:'', label:'-- Select --'}, ...billing.cancel_reasons], value:'', onChange:event => choose(event.target.value)});
      return formField({label:'Select a reason for canceling', required:true, control:select.box}).el;
    })();
  const complete = button('Complete cancellation', {variant:'primary', onClick:async event => {
    const long = [other.input.value, details.input.value].some(t => [...t.trim()].length > 400);
    if (long) return detailsField.setError('Input must not exceed 400 characters in length.');
    await busy(event.currentTarget, async () => {
      try {
        const texts = {other_reason:reason === 'other' ? other.input.value.trim() : '', feedback:details.input.value.trim()};
        const result = await write('keyhollow.billing.cancel', {organization_id:org.id, reason, ...Object.fromEntries(Object.entries(texts).filter(([, t]) => t))});
        toast(result.message);
        d.close();
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }});
  complete.disabled = true;
  const d = openDialog({title:'Help us improve. Why are you canceling?', body:[reasons, otherField.el, detailsField.el],
    footer:[complete, button('Close', {onClick:() => d.close()})]});
}

// "Keep subscription" in the pending cancellation callout (inventory 7.2.13).
async function keepSubscription(ctx) {
  if (!await confirm({title:'Keep subscription', type:'info', text:'This will undo your cancellation request and reactivate your subscription.',
    accept:'Keep and reactivate', cancel:'Cancel'})) return;
  try {
    const result = await write('keyhollow.billing.reinstate', {organization_id:ctx.organization.id});
    toast(result.message);
    ctx.refresh();
  } catch (error) { errorToast(error); }
}

function seatForm(ctx, billing) {
  const s = billing.subscription, price = s.price.amount_cents;
  const seats = textBox({type:'number', value:String(billing.seats)});
  seats.input.min = '0'; seats.input.step = '1';
  const seatsField = formField({label:'Subscription seats', control:seats.box});
  const limited = checkbox({label:'Limit subscription (optional)', checked:s.seat_limit !== null});
  const limit = textBox({type:'number', value:s.seat_limit === null ? '' : String(s.seat_limit)});
  limit.input.min = String(billing.seats);
  const limitField = formField({label:'Seat Limit (optional)', control:limit.box});
  const hints = () => {
    const n = Number(seats.input.value) || 0, l = Number(limit.input.value) || 0;
    seatsField.setHint([h('strong', {}, 'Total:'), ` ${n} × ${money(price)} = ${money(n * price)} / year`]);
    limitField.setHint([h('strong', {}, 'Max potential seat cost:'), ` ${l} × ${money(price)} = ${money(l * price)} / year`]);
    limitField.el.hidden = !limited.input.checked;
    limit.input.min = String(n);
  };
  seats.input.addEventListener('input', hints); limit.input.addEventListener('input', hints); limited.input.addEventListener('change', hints);
  hints();
  const save = button('Save', {variant:'primary', onClick:async event => {
    const n = Number(seats.input.value);
    if (seats.input.value === '' || !Number.isInteger(n)) return seatsField.setError(MESSAGES.required);
    if (n < 0) return seatsField.setError('Input value must be at least 0.');
    seatsField.clearError();
    const l = limited.input.checked ? Number(limit.input.value) : null;
    if (limited.input.checked && (limit.input.value === '' || l < n)) return limitField.setError(`Input value must be at least ${n}.`);
    limitField.clearError();
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.billing.update_seats', {organization_id:ctx.organization.id, seats:n, seat_limit:l});
        toast(result.message);
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }});
  return h('section', {class:'billing-block seat-form'}, h('h3', {}, 'Password Manager'), seatsField.el,
    h('p', {class:'muted small'}, 'Set a seat limit for your subscription. Once this limit is reached, you will not be able to invite new members.'), limited.el, limitField.el, save);
}

/* ---------------- Payment details (inventory 7.6) ---------------- */

async function paymentPage(ctx) {
  if (!guard(ctx, 'billing')) return;
  const org = ctx.organization;
  ctx.shell.header({title:'Payment details'});
  let billing;
  try { billing = (await read('keyhollow.billing.get', {organization_id:org.id})).billing; } catch (error) { return errorToast(error); }
  const m = billing.payment_method;
  const change = button(m ? 'Change payment method' : 'Add payment method', {onClick:() => {
    const form = paymentForm();
    const save = button('Save', {variant:'primary', onClick:async event => {
      const method = form.value();
      if (!method) return;
      await busy(event.currentTarget, async () => {
        try {
          const result = await write('keyhollow.billing.payment_method.update', {organization_id:org.id, payment_method:method});
          toast(result.message);
          d.close();
          ctx.refresh();
        } catch (error) { errorToast(error); }
      });
    }});
    const d = openDialog({title:'Change payment method', size:'default', body:[h('p', {class:'muted small'}, NO_PAYMENT), form.el],
      footer:[save, button('Cancel', {onClick:() => d.close()})]});
  }});
  ctx.shell.body.append(h('div', {class:'billing-page'},
    h('div', {class:'callout'}, icon('info'), h('div', {}, NO_PAYMENT)),
    h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Payment method'),
      h('p', {class:'method-line'}, m ? icon('credit-card') : null, methodLine(m)), change),
    h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Billing address'), addressLines(billing.billing_address),
      button(billing.billing_address ? 'Edit billing address' : 'Add billing address', {onClick:() => editAddress(ctx, billing.billing_address)})),
    h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Account credit: ' + money(billing.credit_cents)),
      h('p', {}, 'Any available credit will be automatically applied towards invoices generated for this account.'),
      notHere(button('Add credit'), {feature:'Adding credit', reason:'Credit is bought through PayPal or BitPay, which are outside services; Keyhollow takes no real payment.'}))));
}

const addressLines = a => !a ? h('p', {}, 'No address on file.') : h('address', {class:'billing-address'},
  [a.line1, a.line2, [a.city, a.state, a.postal_code].filter(Boolean).join(', '), new Intl.DisplayNames(['en'], {type:'region'}).of(a.country),
    a.tax_id && 'VAT/GST Tax ID: ' + a.tax_id].filter(Boolean).map(line => h('div', {}, line)));

function editAddress(ctx, current) {
  const a = current || {country:'US'};
  const country = selectBox({options:countries(), value:a.country});
  const countryField = formField({label:'Country', required:true, control:country.box});
  const text = (label, value, required = false) => { const box = textBox({value:value || '', autocomplete:'off'}); return {box, field:formField({label, required, control:box.box})}; };
  const postal = text('Zip / Postal code', a.postal_code, true), line1 = text('Address 1', a.line1), line2 = text('Address 2', a.line2);
  const city = text('City / Town', a.city), state = text('State / Province', a.state), tax = text('VAT/GST Tax ID', a.tax_id);
  const save = button('Save', {variant:'primary', onClick:async event => {
    let ok = true;
    for (const [field, input] of [[countryField, country.select], [postal.field, postal.box.input]]) {
      if (!input.value.trim()) { field.setError(MESSAGES.required); ok = false; } else field.clearError();
    }
    if (!ok) return;
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.billing.address.update', {organization_id:ctx.organization.id, address:{country:country.select.value,
          postal_code:postal.box.input.value, line1:line1.box.input.value, line2:line2.box.input.value, city:city.box.input.value, state:state.box.input.value,
          tax_id:tax.box.input.value}});
        toast(result.message);
        d.close();
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }});
  const d = openDialog({title:current ? 'Edit billing address' : 'Add billing address', size:'default',
    body:[h('div', {class:'field-row'}, countryField.el, postal.field.el), line1.field.el, line2.field.el, h('div', {class:'field-row'}, city.field.el, state.field.el), tax.field.el],
    footer:[save, button('Cancel', {onClick:() => d.close()})]});
}

/* ---------------- Billing history (inventory 7.7) ---------------- */

async function historyPage(ctx) {
  if (!guard(ctx, 'billing')) return;
  ctx.shell.header({title:'Billing history'});
  let billing;
  try { billing = (await read('keyhollow.billing.get', {organization_id:ctx.organization.id})).billing; } catch (error) { return errorToast(error); }
  const NO_DOCUMENT = 'Bitwarden\'s invoice documents are kept by Stripe, its payment processor, an outside service; Keyhollow\'s invoices are synthetic records with no document.';
  const invoiceTable = (list, empty, label) => list.length ? h('table', {class:'table plain-table history-table', 'aria-label':label}, h('tbody', {}, list.map(i => h('tr', {},
    h('td', {}, date(i.date)),
    h('td', {}, h('span', {class:'invoice-link'}, notHere(h('button', {type:'button', class:'icon-button', 'aria-label':'Download invoice'}, icon('file-text')), {feature:'The invoice document', reason:NO_DOCUMENT, quiet:true}),
      h('span', {title:i.description}, 'Invoice #' + i.number))),
    h('td', {}, money(i.amount_cents)),
    h('td', {}, i.status === 'paid' ? h('span', {class:'paid'}, icon('check'), 'Paid') : h('span', {class:'muted'}, icon('error'), 'Unpaid')))))) : h('p', {class:'muted'}, empty);
  const t = billing.transactions;
  ctx.shell.body.append(h('div', {class:'billing-page'},
    h('div', {class:'callout'}, icon('info'), h('div', {}, NO_PAYMENT)),
    h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Unpaid Invoices'),
      invoiceTable(billing.invoices.filter(i => i.status !== 'paid'), 'No unpaid invoices.', 'Unpaid Invoices')),
    h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Paid Invoices'),
      invoiceTable(billing.invoices.filter(i => i.status === 'paid'), 'No paid invoices.', 'Paid Invoices')),
    h('section', {class:'billing-block'}, h('h2', {class:'section-title'}, 'Transactions'),
      t.length ? h('table', {class:'table plain-table history-table', 'aria-label':'Transactions'}, h('tbody', {}, t.map(x => h('tr', {},
        h('td', {}, date(x.date)), h('td', {}, x.type === 'refund' ? 'Refund' : 'Charge'),
        h('td', {}, h('span', {class:'method-line'}, icon(x.method === 'Account credit' ? 'bank' : 'credit-card'), x.method)),
        h('td', {}, x.refunded ? h('s', {title:'Refunded'}, money(x.amount_cents)) : money(x.amount_cents)))))) : h('p', {class:'muted'}, 'No transactions.'),
      h('p', {class:'muted small'}, '* Any charges will appear on your statement as BITWARDEN.'))));
}

export const BILLING_ROUTES = [
  {path:'/organizations/:organizationId/billing', layout:'admin', title:'Billing', page:ctx => go(base(ctx.organization) + '/billing/subscription', {replace:true})},
  {path:'/organizations/:organizationId/billing/subscription', layout:'admin', title:'Subscription', page:subscriptionPage},
  {path:'/organizations/:organizationId/billing/payment-details', layout:'admin', title:'Payment details', page:paymentPage},
  {path:'/organizations/:organizationId/billing/history', layout:'admin', title:'Billing history', page:historyPage}
];
