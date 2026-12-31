/*
 * Settings, Subscription: the tab bar and its pages. "Subscription" is the Premium
 * membership page when the account has its own subscription (active, pending
 * cancellation or canceled) and the Go Premium page otherwise; then Payment details
 * and Billing history.
 *
 *   SUBSCRIPTION_ROUTES  /settings/subscription and its four tabs.
 *
 * Keyhollow takes no real payment. Go Premium and the Families trial accept only a
 * synthetic test card, the App keeps its last four digits, and the pages say so where a
 * card is asked for. "Start free Families trial" creates a Families organization, and
 * Payment details changes the card on file. The license file and account credit need
 * outside services, so their controls stay disabled with the reason.
 */
import {h, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {date} from '../core/format.js';
import {button, busy} from '../components/controls.js';
import {openDialog, confirm} from '../components/dialog.js';
import {textField, selectField, checkRequired} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {callout, badge, outsideLink} from '../components/callout.js';
import {settingsHeader, column, section, paragraph, dollars} from './settings-common.js';
import {paymentForm} from './admin-billing.js';
import {notHere} from '../components/unavailable.js';

export const NO_REAL_PAYMENT = 'Keyhollow takes no real payment. Use a synthetic test card: 16 digits starting with 9, such as 9000 0000 0000 0001.';
const REASONS = {
  license:'A license file is for a self-hosted server, which Keyhollow does not include.',
  bank:'A bank account is verified through a payment processor, and Keyhollow takes no real payment.',
  credit:'Adding credit hands the payment to PayPal or BitPay, outside services that Keyhollow does not reach.',
  paypal:'PayPal is an outside service that Keyhollow does not reach.',
  accountCredit:'Account credit is bought through PayPal or BitPay, outside services that Keyhollow does not reach, so Premium is paid with a synthetic test card.'
};
const CANCEL_REASONS = [['missing_features', 'Missing features'], ['moving_to_another_tool', 'Moving to another tool'], ['too_difficult', 'Too difficult to use'],
  ['not_using_enough', 'Not using enough'], ['switching_to_free', 'Switching to free plan'], ['other', 'Other']];
// ISO 3166 country codes; their English names come from the browser's Intl data.
const COUNTRIES = ('AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR ' +
  'CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN ' +
  'IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA ' +
  'NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD ' +
  'TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW').split(' ');
const PREMIUM_FEATURES = ['Built-in authenticator', 'Secure file storage', 'Emergency access', 'Breach monitoring', 'And more!'];
const FAMILIES_FEATURES = ['6 premium accounts', 'Unlimited sharing - choose who sees what', 'Unlimited family shared folders', 'Shared storage for important family info'];

const hasOwn = sub => sub.premium.status !== 'none';
const tabs = (sub, active) => [
  {label:'Subscription', href:href(hasOwn(sub) ? '/settings/subscription/user-subscription' : '/settings/subscription/premium'), active:active === 'subscription'},
  {label:'Payment details', href:href('/settings/subscription/payment-details'), active:active === 'payment'},
  {label:'Billing history', href:href('/settings/subscription/billing-history'), active:active === 'history'}];
const methodText = m => m.type === 'card' ? [m.brand, '*' + m.last4 + (m.exp_month ? ', ' + String(m.exp_month).padStart(2, '0') + '/' + m.exp_year : '')].filter(Boolean).join(', ')
  : m.type === 'paypal' ? m.email || 'PayPal' : m.bank_name;

function subscriptionPage(tab) {
  return async ctx => {
    const {subscription:sub} = await read('keyhollow.subscription.get');
    if (tab === 'user-subscription' && !hasOwn(sub)) return go('/settings/subscription/premium', {replace:true});
    if (tab === 'premium' && hasOwn(sub)) return go('/settings/subscription/user-subscription', {replace:true});
    if (tab === 'premium' && sub.premium.source === 'organization') return go('/vault', {replace:true});
    const active = {'user-subscription':'subscription', premium:'subscription', 'payment-details':'payment', 'billing-history':'history'}[tab];
    settingsHeader(ctx, 'Subscription', {tabs:tabs(sub, active)});
    const draw = {'user-subscription':membership, premium:goPremium, 'payment-details':paymentDetails, 'billing-history':billingHistory}[tab];
    ctx.shell.body.append(draw(ctx, sub));
  };
}

/* ---------------- Premium membership ---------------- */

const STATUS = {active:['Active', 'success'], pending_cancellation:['Pending cancellation', 'warning'], canceled:['Canceled', 'danger']};

function membership(ctx, sub) {
  const p = sub.premium, [statusText, statusVariant] = STATUS[p.status] || STATUS.active;
  const price = p.price.amount_cents;
  const summary = p.status === 'active' ? `Your next charge is for ${dollars(price)} USD due on ${date(p.renews_on + 'T12:00:00')}`
    : p.status === 'pending_cancellation' ? `Your subscription will be canceled on ${date(p.renews_on + 'T12:00:00')}`
      : `Your subscription was canceled on ${date(p.canceled_at)}`;
  const detail = h('div', {class:'cost-detail', hidden:true},
    h('p', {class:'cost-group'}, 'Password Manager'),
    h('div', {class:'cost-line'}, h('span', {}, '1 Premium membership'), h('span', {}, dollars(price))),
    h('div', {class:'cost-line'}, h('span', {}, 'Subtotal'), h('span', {}, dollars(price))),
    h('div', {class:'cost-line'}, h('span', {}, 'Estimated tax'), h('span', {}, dollars(0))),
    h('div', {class:'cost-line total'}, h('span', {}, 'Total'), h('span', {}, dollars(price) + ' / year')));
  const toggle = h('button', {type:'button', class:'icon-button', 'aria-label':'Show cost details', 'aria-expanded':'false', onclick:() => {
    detail.hidden = !detail.hidden;
    toggle.setAttribute('aria-expanded', String(!detail.hidden));
    toggle.replaceChildren(icon(detail.hidden ? 'angle-down' : 'angle-up'));
  }}, icon('angle-down'));
  let note = null;
  if (p.status === 'pending_cancellation') {
    const keep = button('Keep subscription', {onClick:async () => {
      if (!await confirm({title:'Reinstate subscription', text:'Are you sure you want to remove the pending cancellation request and reinstate your subscription?'})) return;
      await busy(keep, async () => {
        try { const result = await write('keyhollow.premium.start', {}); toast(result.message); ctx.refresh(); }
        catch (error) { errorToast(error); }
      });
    }});
    note = callout({type:'warning', title:'Pending cancellation', text:'The subscription has been marked for cancellation at the end of the current billing period.', actions:keep});
  }
  if (p.status === 'canceled') {
    note = callout({type:'danger', title:'Canceled', text:'Your subscription is canceled', actions:button('Resubscribe', {onClick:() => checkout(ctx, sub)})});
  }
  const ended = p.status !== 'active';
  const cancel = button('Cancel subscription', {variant:'danger', onClick:() => cancelSurvey(ctx)});
  return column([
    h('div', {class:'st-plan-head'}, h('h2', {}, 'You have Premium'), h('p', {class:'settings-text'}, 'View and manage your Premium subscription')),
    h('div', {class:'billing-card'}, h('div', {class:'billing-card-head'}, h('h3', {}, 'Premium membership'), badge(statusText, statusVariant)),
      h('div', {class:'cost-summary'}, h('div', {class:'cost-head'}, h('span', {}, summary), toggle), detail), note),
    h('div', {class:'billing-card'}, h('h3', {}, 'Additional options'),
      paragraph('For additional help in managing your subscription, please contact Customer Support.'),
      h('div', {class:'st-buttons'}, notHere(button('Download license'), {feature:'The license file', reason:REASONS.license, quiet:true}),
        ended ? withReason(cancel, p.status === 'canceled' ? 'The subscription is already canceled.' : 'The subscription is already marked for cancellation.') : cancel))],
  {className:'billing-column'});
}

function cancelSurvey(ctx) {
  const reason = selectField({label:'Select a reason for canceling', options:[{value:'', label:'-- Select --'}, ...CANCEL_REASONS.map(([value, label]) => ({value, label}))]});
  const other = textField({label:'Other', placeholder:'Describe your reason for canceling'});
  const details = textField({label:'Additional details', multiline:true, rows:3});
  other.el.hidden = true;
  const complete = button('Complete cancellation', {variant:'primary', disabled:true, onClick:() => busy(complete, async () => {
    try {
      const text = [reason.select.value === 'other' ? other.input.value.trim() : '', details.input.value.trim()].filter(Boolean).join('\n');
      const result = await write('keyhollow.premium.cancel', {reason:reason.select.value, ...(text ? {details:text} : {})});
      toast(result.message);
      dialog.close();
      ctx.refresh();
    } catch (error) { errorToast(error); }
  })});
  reason.select.addEventListener('change', () => { complete.disabled = !reason.select.value; other.el.hidden = reason.select.value !== 'other'; });
  const dialog = openDialog({title:'Help us improve. Why are you canceling?', body:[reason.el, other.el, details.el],
    footer:[complete, button('Close', {onClick:() => dialog.close()})]});
}

/* ---------------- Go Premium and checkout ---------------- */

function goPremium(ctx, sub) {
  const plan = id => sub.plans.find(p => p.id === id);
  const monthly = id => dollars(plan(id).monthly_price_cents) + ' / Monthly';
  const card = (title, tagline, id, action, features) => h('div', {class:'price-card'},
    h('h3', {}, title), h('p', {class:'muted'}, tagline), h('p', {class:'price'}, monthly(id)), action,
    h('ul', {class:'feature-list'}, features.map(f => h('li', {}, icon('check'), f))));
  const upgrade = button('Upgrade to Premium', {variant:'primary', block:true, onClick:() => checkout(ctx, sub)});
  if (ctx.query.callToAction === 'upgradeToPremium') queueMicrotask(() => checkout(ctx, sub));
  return column([
    h('div', {class:'st-plan-head'}, badge('You have the Bitwarden Free plan'), h('h2', {}, 'Upgrade for complete security'),
      h('p', {class:'settings-text'}, 'Unlock more security features with Premium, or start sharing items with Families')),
    h('div', {class:'price-cards'},
      card('Premium', 'Advanced online security', 'premium', upgrade, PREMIUM_FEATURES),
      card('Families', 'Premium security for your family', 'families', button('Start free Families trial', {block:true, onClick:() => checkout(ctx, sub, 'families')}), FAMILIES_FEATURES)),
    h('p', {class:'price-note'}, 'Prices exclude tax and are billed annually.'),
    outsideLink('View business plans', {iconName:'external-link'}),
    callout({text:NO_REAL_PAYMENT, className:'payment-note'})], {className:'billing-column'});
}

// The upgrade dialog at its payment step, for Premium or for the Families trial, which
// creates a Families organization owned by the account.
function checkout(ctx, sub, kind = 'premium') {
  const families = kind === 'families', plan = sub.plans.find(p => p.id === kind), price = plan.annual_price_cents, onFile = families ? null : sub.payment_method;
  let useFile = !!onFile;
  const vault = textField({label:'Vault name', required:true, hint:'Your organization name will appear in invitations you send to members.'});
  const ownsFree = ctx.data.account.organizations.some(o => o.plan === 'free' && o.role === 'owner' && o.status === 'confirmed');
  const group = uniqueId('payment');
  const choice = (value, label, reason) => {
    const input = h('input', {type:'radio', name:group, value, checked:value === 'card'});
    const option = h('label', {class:'radio-option inline'}, input, h('span', {class:'radio-label'}, label));
    return reason ? notHere(option, {feature:label, reason, quiet:true}) : option;
  };
  const number = textField({label:'Card number', required:true, autocomplete:'off', inputmode:'numeric', placeholder:'9000 0000 0000 0001'});
  const expiry = textField({label:'Expiration', required:true, autocomplete:'off', placeholder:'MM / YY'});
  const cvv = textField({label:'Security code / CVV', required:true, autocomplete:'off', inputmode:'numeric'});
  const regions = new Intl.DisplayNames(['en'], {type:'region'});
  const country = selectField({label:'Country', required:true, value:'US', options:COUNTRIES.map(code => ({value:code, label:regions.of(code)}))
    .sort((a, b) => a.label.localeCompare(b.label, 'en'))});
  const postal = textField({label:'ZIP / Postal code', required:true, autocomplete:'off'});
  const cardForm = h('div', {class:'card-form', hidden:useFile}, h('div', {class:'field-row'}, number.el),
    h('div', {class:'field-row'}, expiry.el, cvv.el), h('h3', {class:'form-subhead'}, 'Billing address'), h('div', {class:'field-row'}, country.el, postal.el));
  const fileLine = onFile && h('div', {class:'st-method', hidden:!useFile}, icon('credit-card'), h('span', {}, methodText(onFile)),
    h('button', {type:'button', class:'link-button', onclick:() => { useFile = false; fileLine.hidden = true; cardForm.hidden = false; number.input.focus(); }}, 'Change payment method'));
  const total = h('div', {class:'cost-summary'}, h('div', {class:'cost-head'}, h('strong', {}, `Total: ${dollars(price)} USD / year`)),
    h('div', {class:'cost-detail'}, h('p', {class:'cost-group'}, 'Password Manager'),
      h('div', {class:'cost-line'}, h('span', {}, families ? '1 Families membership' : '1 Premium membership'), h('span', {}, dollars(price))),
      h('div', {class:'cost-line'}, h('span', {}, 'Subtotal'), h('span', {}, dollars(price))),
      h('div', {class:'cost-line'}, h('span', {}, 'Estimated tax'), h('span', {}, dollars(0))),
      h('div', {class:'cost-line total'}, h('span', {}, 'Total'), h('span', {}, dollars(price)))));
  const submit = button('Upgrade', {variant:'primary', type:'submit'});
  const trial = families && plan.trial_days ? h('p', {class:'settings-text'}, `Your plan comes with a free ${plan.trial_days} day trial. Your payment method will not be charged until the trial has ended. You may cancel at any time.`) : null;
  const id = uniqueId('checkout');
  submit.setAttribute('form', id);
  const form = h('form', {id, novalidate:true, onsubmit:event => {
    event.preventDefault();
    let payment;
    const named = !families || checkRequired(vault, vault.input.value);
    if (!useFile) {
      payment = cardDetails();
      if (!payment) return;
    }
    if (!named) return;
    busy(submit, async () => {
      try {
        if (families) {
          const result = await write('keyhollow.organization.create', {name:vault.input.value.trim(), billing_email:ctx.data.account.email, plan:'families', payment_method:payment});
          toast(result.message, {title:'Organization created'});
          dialog.close();
          return go('/organizations/' + result.organization.id);
        }
        const result = await write('keyhollow.premium.start', payment ? {payment_method:payment} : {});
        toast(result.message);
        dialog.close();
        go('/settings/subscription/user-subscription');
      } catch (error) { errorToast(error); }
    });
  }},
  callout({text:NO_REAL_PAYMENT}),
  families && ownsFree ? callout({text:'Completing this form will create a new Families organization. You can upgrade your Free organization from the Admin Console.'}) : null,
  families ? vault.el : null,
  h('fieldset', {class:'radio-group'}, h('legend', {class:'field-label'}, 'Payment method'),
    h('div', {class:'st-radio-row'}, choice('card', 'Credit card'), families ? choice('bank', 'Bank account', REASONS.bank) : null, choice('paypal', 'PayPal', REASONS.paypal),
      families ? null : choice('credit', 'Account credit', REASONS.accountCredit))),
  fileLine, cardForm, total, trial);
  function cardDetails() {
    const digits = number.input.value.replace(/[\s-]/g, ''), exp = /^\s*(\d{1,2})\s*\/\s*(\d{2}|\d{4})\s*$/.exec(expiry.input.value);
    const checks = [checkRequired(number, digits) && (/^\d{12,19}$/.test(digits) || (number.setError('Input is not a valid card number.'), false)),
      checkRequired(expiry, expiry.input.value) && (exp ? true : (expiry.setError('Enter the expiration as MM / YY.'), false)),
      checkRequired(cvv, cvv.input.value), checkRequired(postal, postal.input.value)];
    if (!checks.every(Boolean)) return null;
    const year = Number(exp[2]);
    return {card_number:digits, exp_month:Number(exp[1]), exp_year:year < 100 ? 2000 + year : year, security_code:cvv.input.value.trim(),
      country:country.select.value, postal_code:postal.input.value.trim()};
  }
  const dialog = openDialog({title:families ? 'Start free Families trial' : 'Upgrade to Premium', size:'large', body:form, footer:[submit, button('Back', {onClick:() => dialog.close()})]});
}

// "Change payment method" on Payment details: a synthetic test card with its billing address.
function changeMethod(ctx, sub) {
  const form = paymentForm();
  const save = button('Save', {variant:'primary', onClick:async event => {
    const method = form.value();
    if (!method) return;
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.subscription.payment_method.update', {payment_method:method});
        toast(result.message);
        dialog.close();
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }});
  const dialog = openDialog({title:'Change payment method', body:[callout({text:NO_REAL_PAYMENT}), form.el], footer:[save, button('Cancel', {onClick:() => dialog.close()})]});
}

/* ---------------- Payment details ---------------- */

function paymentDetails(ctx, sub) {
  const m = sub.payment_method;
  return column([
    section('Payment method', [
      m ? h('p', {class:'st-method'}, icon(m.type === 'card' ? 'credit-card' : 'bank'), h('span', {}, methodText(m))) : paragraph('No payment method on file.'),
      button(m ? 'Change payment method' : 'Add payment method', {onClick:() => changeMethod(ctx, sub)})]),
    section('Account credit: ' + dollars(sub.credit_cents), [
      paragraph('Any available credit will be automatically applied towards invoices generated for this account.'),
      notHere(button('Add credit'), {feature:'Adding credit', reason:REASONS.credit})]),
    callout({text:'Keyhollow takes no real payment. The card on file is a synthetic test card, of which only the last four digits are kept.'})]);
}

/* ---------------- Billing history ---------------- */

function billingHistory(ctx, sub) {
  const invoiceTable = (list, empty) => list.length ? h('table', {class:'table st-table'}, h('tbody', {}, list.map(i => h('tr', {},
    h('td', {}, date(i.date)),
    h('td', {}, h('span', {class:'invoice-ref'}, icon('file-text'), 'Invoice #' + i.number)),
    h('td', {}, dollars(i.amount_cents)),
    h('td', {}, i.status === 'paid' ? h('span', {class:'st-paid'}, icon('check'), 'Paid') : h('span', {class:'st-unpaid'}, icon('error'), 'Unpaid')))))) : paragraph(empty);
  const transactions = sub.transactions.length ? h('table', {class:'table st-table'}, h('tbody', {}, sub.transactions.map(t => h('tr', {},
    h('td', {}, date(t.date)),
    h('td', {}, t.type === 'refund' ? 'Refund' : t.type === 'credit' ? 'Credit' : 'Charge'),
    h('td', {}, h('span', {class:'invoice-ref'}, icon('credit-card'), t.method)),
    h('td', {}, t.refunded ? h('s', {title:'Refunded'}, dollars(t.amount_cents)) : dollars(t.amount_cents)))))) : paragraph('No transactions.');
  return column([
    h('h2', {class:'settings-section-title'}, 'Billing history'),
    section('Unpaid Invoices', invoiceTable(sub.invoices.filter(i => i.status !== 'paid'), 'No unpaid invoices.'), {level:'h3'}),
    section('Paid Invoices', invoiceTable(sub.invoices.filter(i => i.status === 'paid'), 'No paid invoices.'), {level:'h3'}),
    section('Transactions', [transactions, h('p', {class:'fine-print muted'}, '* Keyhollow takes no real payment, so no charge appears on any statement.')], {level:'h3'})]);
}

export const SUBSCRIPTION_ROUTES = [
  {path:'/settings/subscription', layout:'app', title:'Subscription', page:async () => {
    const {subscription:sub} = await read('keyhollow.subscription.get');
    go(hasOwn(sub) ? '/settings/subscription/user-subscription' : '/settings/subscription/premium', {replace:true});
  }},
  {path:'/settings/subscription/user-subscription', layout:'app', title:'Premium membership', page:subscriptionPage('user-subscription')},
  {path:'/settings/subscription/premium', layout:'app', title:'Go Premium', page:subscriptionPage('premium')},
  {path:'/settings/subscription/payment-details', layout:'app', title:'Payment details', page:subscriptionPage('payment-details')},
  {path:'/settings/subscription/billing-history', layout:'app', title:'Billing history', page:subscriptionPage('billing-history')}
];
