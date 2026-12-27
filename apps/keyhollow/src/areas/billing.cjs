'use strict';
// Settings, Subscription: the Premium membership, Go Premium, Payment details and
// Billing history tabs. Payment is synthetic: only test card numbers that start
// with 9 are accepted, and only their last four digits are kept.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {personalPremiumStatus, premiumSource} = require('../core/plans.cjs');
const time = require('../time.cjs');

const CANCEL_REASONS = {missing_features:'Missing features', moving_to_another_tool:'Moving to another tool',
  too_difficult:'Too difficult to use', not_using_enough:'Not using enough', switching_to_free:'Switching to free plan', other:'Other'};

function premiumPlan(data) {
  const plan = data.reference.plans.find(p => p.id === 'premium');
  if (!plan) fail('not_found', 'The Premium plan is not in this dataset\'s reference records.');
  return plan;
}
function subscriptionView(data, now) {
  const a = data.account, zone = a.time_zone, status = personalPremiumStatus(a.premium, now, zone), plan = premiumPlan(data);
  return {premium:{status, source:premiumSource(data, now), since:a.premium.since, renews_on:a.premium.renews_on, canceled_at:a.premium.canceled_at,
    price:{amount_cents:plan.annual_price_cents, interval:'year'},
    next_charge:status === 'active' ? {amount_cents:plan.annual_price_cents, date:a.premium.renews_on} : null},
    payment_method:copy(a.billing.payment_method), credit_cents:a.billing.credit_cents,
    invoices:copy(a.billing.invoices).sort((x, y) => Date.parse(y.date) - Date.parse(x.date)),
    transactions:copy(a.billing.transactions).sort((x, y) => Date.parse(y.date) - Date.parse(x.date)),
    plans:data.reference.plans.filter(p => ['premium', 'families'].includes(p.id)).map(p => ({id:p.id, name:p.name,
      annual_price_cents:p.annual_price_cents, monthly_price_cents:Math.round(p.annual_price_cents / 12)}))};
}
function syntheticCard(card, now, zone) {
  const number = String(card.card_number ?? '').replace(/[\s-]/g, '');
  if (!/^9\d{15}$/.test(number)) fail('invalid_value', 'Keyhollow accepts only synthetic card numbers: 16 digits starting with 9.');
  const year = Number(time.localDate(now, zone).slice(0, 4)), month = Number(time.localDate(now, zone).slice(5, 7));
  if (!Number.isInteger(card.exp_month) || card.exp_month < 1 || card.exp_month > 12) fail('invalid_value', 'The expiration month is 1 to 12.');
  if (!Number.isInteger(card.exp_year) || card.exp_year < year || (card.exp_year === year && card.exp_month < month)) fail('invalid_value', 'The card has expired.');
  if (!/^\d{3,4}$/.test(String(card.security_code ?? ''))) fail('invalid_value', 'The security code has 3 or 4 digits.');
  if (!String(card.country ?? '').trim() || !String(card.postal_code ?? '').trim()) fail('invalid_value', 'Country and ZIP / Postal code are required.');
  return {type:'card', brand:null, last4:number.slice(-4), exp_month:card.exp_month, exp_year:card.exp_year};
}
// A year after 29 February renews on 28 February.
function nextYear(date) {
  const same = (Number(date.slice(0, 4)) + 1) + date.slice(4);
  return time.validDate(same) ? same : same.slice(0, 8) + '28';
}
const methodText = m => m.type === 'card' ? (m.brand ? m.brand + ', ' : '') + '*' + m.last4 : m.type === 'paypal' ? 'PayPal' : m.bank_name;

const READS = {
  'keyhollow.subscription.get'(ctx, data) {
    return {subscription:subscriptionView(data, ctx.virtual_now)};
  }
};

const WRITES = {
  'keyhollow.premium.start'(ctx, data, args) {
    const a = data.account, now = ctx.virtual_now, zone = a.time_zone, status = personalPremiumStatus(a.premium, now, zone);
    if (status === 'active') fail('not_allowed_for_status', 'You already have Premium.');
    // "Keep subscription" on a pending cancellation reinstates it without a new charge.
    if (status === 'pending_cancellation') {
      Object.assign(a.premium, {status:'active', canceled_at:null, cancel_reason:null});
      return {subscription:subscriptionView(data, now), message:'The subscription has been reinstated.'};
    }
    if (premiumSource(data, now) === 'organization') fail('not_allowed_for_status', 'You already have Premium through an organization.');
    if (args.payment_method) a.billing.payment_method = syntheticCard(args.payment_method, now, zone);
    if (!a.billing.payment_method) fail('invalid_value', 'Add a payment method.');
    const plan = premiumPlan(data), date = time.localDate(now, zone);
    const invoice = nextId(data, 'invoice');
    a.billing.invoices.push({id:invoice, number:'KH-' + invoice.split('-')[1].padStart(4, '0'), date:now, amount_cents:plan.annual_price_cents,
      status:'paid', description:'1 Premium membership'});
    a.billing.transactions.push({id:nextId(data, 'transaction'), date:now, type:'charge', amount_cents:plan.annual_price_cents,
      method:methodText(a.billing.payment_method), refunded:false});
    a.premium = {status:'active', since:now, renews_on:nextYear(date), canceled_at:null, cancel_reason:null};
    return {subscription:subscriptionView(data, now), message:'Upgraded to Premium'};
  },
  'keyhollow.premium.cancel'(ctx, data, args) {
    const a = data.account;
    if (personalPremiumStatus(a.premium, ctx.virtual_now, a.time_zone) !== 'active') fail('not_allowed_for_status', 'There is no active Premium subscription to cancel.');
    if (!CANCEL_REASONS[args.reason]) fail('invalid_value', 'Select a reason for canceling: ' + Object.keys(CANCEL_REASONS).join(', ') + '.');
    Object.assign(a.premium, {status:'pending_cancellation', canceled_at:ctx.virtual_now, cancel_reason:args.reason});
    return {subscription:subscriptionView(data, ctx.virtual_now), message:'Subscription canceled'};
  }
};
// Billing records shared by the account and by organizations.
function checkBilling(billing, where, bad) {
  for (const list of [billing.invoices, billing.transactions]) {
    if (new Set(list.map(r => r.id)).size !== list.length) bad(where + ' lists a billing record twice.');
  }
  if (new Set(billing.invoices.map(i => i.number)).size !== billing.invoices.length) bad(where + ' has two invoices with one number.');
}
function validate(data, bad) {
  const p = data.account.premium, where = 'The account';
  const set = {none:[], active:['since', 'renews_on'], pending_cancellation:['since', 'renews_on', 'canceled_at'], canceled:['since', 'canceled_at']}[p.status];
  for (const key of ['since', 'renews_on', 'canceled_at']) if ((p[key] !== null) !== set.includes(key)) bad(where + '\'s Premium ' + key + ' does not match its status ' + p.status + '.');
  if ((p.cancel_reason !== null) !== (p.canceled_at !== null)) bad(where + '\'s Premium cancellation needs both a time and a reason.');
  if (p.renews_on !== null && !time.validDate(p.renews_on)) bad(where + '\'s Premium renewal date is not a calendar date.');
  checkBilling(data.account.billing, where, bad);
}
module.exports = {READS, WRITES, CANCEL_REASONS, checkBilling, validate};
