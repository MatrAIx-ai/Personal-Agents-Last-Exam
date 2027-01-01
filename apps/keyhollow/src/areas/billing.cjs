'use strict';
// Settings, Subscription: the Premium membership, Go Premium, Payment details and
// Billing history tabs; and an organization's Billing pages in the Admin Console:
// Subscription, Payment details and Billing history. Payment is synthetic: only test
// card numbers that start with 9 are accepted, and only their last four digits are kept.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {PLANS, personalPremiumStatus, premiumSource, BASE_STORAGE_GB, STORAGE_GB_ANNUAL_CENTS, MAX_STORAGE_ADJUSTMENT} = require('../core/plans.cjs');
const admin = require('../core/admin.cjs');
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
    // Every plan the Go Premium and Add plan pages offer, with its price and free trial.
    plans:data.reference.plans.map(p => ({id:p.id, name:p.name, annual_price_cents:p.annual_price_cents, monthly_price_cents:Math.round(p.annual_price_cents / 12),
      basis:p.price_basis === 'per_user' ? 'per_seat' : 'flat', trial_days:p.trial_days})),
    organization_storage:{base_gb:BASE_STORAGE_GB, price_cents_per_gb:STORAGE_GB_ANNUAL_CENTS, interval:'year'}};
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
function nextYear(date, years = 1) {
  const same = (Number(date.slice(0, 4)) + years) + date.slice(4);
  return time.validDate(same) ? same : same.slice(0, 8) + '28';
}
const methodText = m => m.type === 'card' ? (m.brand ? m.brand + ', ' : '') + '*' + m.last4 : m.type === 'paypal' ? 'PayPal' : m.bank_name;

// ---------- organization billing ----------
// Plans in upgrade order. Prices come from the reference records of the public pricing
// page, which gives annual prices only, so Keyhollow bills organizations annually.
const PLAN_ORDER = ['free', 'families', 'teams', 'enterprise'];
const STATUS_LABELS = {trialing:'Trial', active:'Active', past_due:'Past due', unpaid:'Unpaid', canceled:'Canceled', incomplete:'Update payment'};
function planPrice(data, id) {
  const plan = data.reference.plans.find(p => p.id === id);
  if (!plan) fail('not_found', 'The ' + PLANS[id].name + ' plan is not in this dataset\'s reference records.');
  return plan;
}
const perSeat = price => price.price_basis === 'per_user';
const extraStorage = org => Math.max(0, (org.subscription?.storage_gb ?? BASE_STORAGE_GB) - BASE_STORAGE_GB);
const annualCost = (data, org) => {
  const price = planPrice(data, org.plan);
  return (perSeat(price) ? price.annual_price_cents * org.seats : price.annual_price_cents) + extraStorage(org) * STORAGE_GB_ANNUAL_CENTS;
};
// The cancellation survey's reasons. Teams and Enterprise answer a radio group whose values
// Bitwarden's page sends as they are, even where they do not match the label; Free and
// Families pick from a shorter list.
const ORG_CANCEL_REASONS = {
  business:{missing_features:'Missing features or functionality', switched_service:'Too difficult to set up or manage', too_complex:'Cost was too high',
    unused:'Not enough usage by our team', too_expensive:'Our needs changed', customer_service:'Poor customer service', other:'Other'},
  families:{missing_features:'Missing features', moving_to_another_tool:'Moving to another tool', too_difficult:'Too difficult to use',
    not_using_enough:'Not using enough', switching_to_free:'Switching to free organization', other:'Other'}};
const cancelReasons = org => ORG_CANCEL_REASONS[['teams', 'enterprise'].includes(org.plan) ? 'business' : 'families'];
// A cancellation takes effect at the start of the renewal date, in the account's zone.
const ended = (data, s, now) => !!s.canceled_at && !!s.renews_on && Date.parse(now) >= time.fromLocal(s.renews_on, '00:00:00', data.account.time_zone);
const subscriptionStatus = (data, s, now) => ended(data, s, now) ? 'canceled' : s.status;
// The share of the billing year still to run, in calendar days of the account's zone.
function remainingShare(data, org, now) {
  const day = date => Date.parse(date + 'T00:00:00Z') / 86400000, end = org.subscription.renews_on;
  const left = day(end) - day(time.localDate(now, data.account.time_zone));
  return Math.min(1, Math.max(0, left / (day(end) - day(nextYear(end, -1)))));
}
function invoice(data, billing, now, amount, description) {
  const id = nextId(data, 'invoice'), paid = billing.payment_method !== null;
  billing.invoices.push({id, number:'KH-' + id.split('-')[1].padStart(4, '0'), date:now, amount_cents:amount, status:paid ? 'paid' : 'unpaid', description});
  if (paid) billing.transactions.push({id:nextId(data, 'transaction'), date:now, type:'charge', amount_cents:amount, method:methodText(billing.payment_method), refunded:false});
}
// A mid-year change is charged, or credited, for the rest of the billing year, as the
// subscription page says; a trial is not charged until it ends.
function prorate(data, org, now, delta, description) {
  if (org.subscription.status === 'trialing') return;
  const amount = Math.round(delta * remainingShare(data, org, now));
  if (amount > 0) invoice(data, org.billing, now, amount, description);
  if (amount < 0) {
    org.billing.credit_cents += -amount;
    org.billing.transactions.push({id:nextId(data, 'transaction'), date:now, type:'credit', amount_cents:-amount, method:'Account credit', refunded:false});
  }
}
// Teams and Enterprise add seats on their own when members are invited or restored, up
// to the seat limit the owner may set on the Subscription page.
function addSeats(data, org, count, now) {
  const limit = org.subscription?.seat_limit ?? null;
  if (limit !== null && org.seats + count > limit) fail('not_allowed_for_status', 'Seat limit has been reached.');
  org.seats += count;
  prorate(data, org, now, planPrice(data, org.plan).annual_price_cents * count, 'Password Manager prorated charge');
}
function description(org) {
  const s = org.subscription;
  if (FIXED.includes(org.plan)) return `You cannot invite more than ${org.seats} members without upgrading your plan.`;
  if (s.seat_limit === org.seats) return `You cannot invite more than ${org.seats} members without increasing your subscription seats.`;
  return s.interval === 'monthly' ? 'Adjustments to your subscription will result in prorated charges to your billing totals on your next billing period.'
    : 'Adjustments to your subscription will result in prorated charges on a monthly billing cycle.';
}
const FIXED = ['free', 'families'];
function organizationBilling(data, org, now) {
  const s = org.subscription, plan = PLANS[org.plan], price = planPrice(data, org.plan), status = s && subscriptionStatus(data, s, now);
  const pending = !!s?.canceled_at && ['active', 'trialing'].includes(status);
  // Newest first; records made in one change keep the later one first.
  const newest = list => copy(list).sort((x, y) => Date.parse(y.date) - Date.parse(x.date) || Number(y.id.split('-')[1]) - Number(x.id.split('-')[1]));
  return {organization_id:org.id, plan:org.plan, plan_name:plan.name, seats:org.seats, occupied_seats:admin.seated(org),
    subscription:s && {title:`${plan.name} ${s.interval === 'monthly' ? 'monthly' : 'annual'} subscription`, status,
      status_label:pending ? 'Pending cancellation' : STATUS_LABELS[status] ?? null, interval:s.interval, started_at:s.started_at, renews_on:s.renews_on,
      canceled_at:s.canceled_at, cancel_reason:s.cancel_reason, seat_limit:s.seat_limit, storage_gb:s.storage_gb,
      price:{amount_cents:price.annual_price_cents, basis:perSeat(price) ? 'per_seat' : 'flat', interval:'year'},
      storage:{base_gb:BASE_STORAGE_GB, additional_gb:extraStorage(org), price_cents_per_gb:STORAGE_GB_ANNUAL_CENTS, interval:'year'},
      next_charge:['active', 'trialing'].includes(status) && !pending && s.renews_on ? {amount_cents:annualCost(data, org), date:s.renews_on} : null},
    cancel_reasons:s ? Object.entries(cancelReasons(org)).map(([value, label]) => ({value, label})) : [],
    description:description(org), payment_method:copy(org.billing.payment_method), billing_address:copy(org.billing.address ?? null), credit_cents:org.billing.credit_cents,
    invoices:newest(org.billing.invoices), transactions:newest(org.billing.transactions),
    upgrade_options:PLAN_ORDER.slice(PLAN_ORDER.indexOf(org.plan) + 1).map(id => {
      const p = planPrice(data, id);
      return {plan:id, name:PLANS[id].name, annual_price_cents:p.annual_price_cents, basis:perSeat(p) ? 'per_seat' : 'flat',
        monthly_price_cents:Math.round(p.annual_price_cents / 12)};
    })};
}
const ownerBilling = (data, id) => admin.adminOrganization(data, id, 'billing');

const READS = {
  'keyhollow.subscription.get'(ctx, data) {
    return {subscription:subscriptionView(data, ctx.virtual_now)};
  },
  'keyhollow.billing.get'(ctx, data, args) {
    return {billing:organizationBilling(data, ownerBilling(data, args.organization_id), ctx.virtual_now)};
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
  },
  'keyhollow.billing.update_seats'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id), s = org.subscription, now = ctx.virtual_now;
    if (FIXED.includes(org.plan)) fail('plan_required', description(org));
    if (!['active', 'trialing'].includes(s.status) || s.canceled_at) fail('not_allowed_for_status', 'Seats cannot change while the subscription is canceled or pending cancellation.');
    const seats = args.seats ?? org.seats, limit = args.seat_limit === undefined ? s.seat_limit : args.seat_limit, occupied = admin.seated(org);
    if (!Number.isInteger(seats) || seats < 0) fail('invalid_value', 'Input value must be at least 0.');
    if (seats < occupied) fail('invalid_value', `Your organization currently has ${occupied} seats filled. Your new plan only has (${seats}) seats. Remove some users.`);
    if (limit !== null && (!Number.isInteger(limit) || limit < seats)) fail('invalid_value', `Input value must be at least ${seats}.`);
    if (seats === org.seats && limit === s.seat_limit) fail('invalid_value', 'The update changes nothing.');
    const added = seats - org.seats;
    Object.assign(org, {seats});
    s.seat_limit = limit;
    if (added) prorate(data, org, now, planPrice(data, org.plan).annual_price_cents * added, 'Password Manager prorated charge');
    return {billing:organizationBilling(data, org, now), message:'Subscription updated'};
  },
  'keyhollow.billing.change_plan'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id), now = ctx.virtual_now, from = PLAN_ORDER.indexOf(org.plan), to = PLAN_ORDER.indexOf(args.plan);
    if (org.plan === 'enterprise') fail('not_allowed_for_status', 'Enterprise is the highest plan, so there is no plan to upgrade to.');
    if (to < 1) fail('invalid_value', 'Plans are families, teams and enterprise.');
    if (to <= from) fail('invalid_value', 'Choose a plan above ' + PLANS[org.plan].name + '.');
    if (org.subscription && (org.subscription.status === 'canceled' || org.subscription.canceled_at)) {
      fail('not_allowed_for_status', 'The subscription is canceled or pending cancellation, so the plan cannot change.');
    }
    if (args.payment_method) org.billing.payment_method = syntheticCard(args.payment_method, now, data.account.time_zone);
    if (!org.billing.payment_method) fail('invalid_value', 'Add a payment method.');
    // The dialog keeps the seat count, except that Families always has its six seats.
    const before = org.subscription ? annualCost(data, org) : 0;
    Object.assign(org, {plan:args.plan, seats:args.plan === 'families' ? PLANS.families.max_seats : Math.max(org.seats, admin.seated(org))});
    if (!org.subscription) {
      // A free organization starts the new plan's trial; the first charge comes when it ends.
      const trial = planPrice(data, args.plan).trial_days ?? 0, today = time.localDate(now, data.account.time_zone);
      org.subscription = {status:trial ? 'trialing' : 'active', started_at:now, renews_on:trial ? time.shiftDate(today, trial) : nextYear(today),
        canceled_at:null, cancel_reason:null, cancel_feedback:null, interval:'annually', storage_gb:BASE_STORAGE_GB, seat_limit:null};
      if (!trial) invoice(data, org.billing, now, annualCost(data, org), PLANS[args.plan].name + ' plan, annual');
    } else {
      prorate(data, org, now, annualCost(data, org) - before, 'Password Manager prorated charge');
    }
    return {billing:organizationBilling(data, org, now), message:'Organization upgraded'};
  },
  'keyhollow.billing.payment_method.update'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id);
    org.billing.payment_method = syntheticCard(args.payment_method ?? {}, ctx.virtual_now, data.account.time_zone);
    return {billing:organizationBilling(data, org, ctx.virtual_now), message:'Your payment method has been updated.'};
  },
  'keyhollow.billing.address.update'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id), a = args.address ?? {};
    const country = String(a.country ?? '').trim().toUpperCase(), postal = String(a.postal_code ?? '').trim();
    if (!/^[A-Z]{2}$/.test(country)) fail('invalid_value', 'Country is required, as a two-letter country code.');
    if (!postal) fail('invalid_value', 'Zip / Postal code is required.');
    if (postal.length > 20) fail('invalid_value', 'Zip / Postal code must not exceed 20 characters in length.');
    const optional = (key, label, max) => {
      const value = String(a[key] ?? '').trim();
      if ([...value].length > max) fail('invalid_value', label + ' must not exceed ' + max + ' characters in length.');
      return value || null;
    };
    org.billing.address = {country, postal_code:postal, line1:optional('line1', 'Address 1', 100), line2:optional('line2', 'Address 2', 100),
      city:optional('city', 'City / Town', 100), state:optional('state', 'State / Province', 100), tax_id:optional('tax_id', 'VAT/GST Tax ID', 40)};
    return {billing:organizationBilling(data, org, ctx.virtual_now), message:'Your billing address has been updated.'};
  },
  // "Cancel subscription" with the cancellation survey: the plan runs to the end of the
  // billing year (or of the trial), and the page shows "Pending cancellation" until then.
  'keyhollow.billing.cancel'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id), s = org.subscription, now = ctx.virtual_now;
    if (!s || !['active', 'trialing'].includes(subscriptionStatus(data, s, now)) || s.canceled_at) fail('not_allowed_for_status', 'There is no active subscription to cancel.');
    const reasons = cancelReasons(org);
    if (!reasons[args.reason]) fail('invalid_value', 'Select a reason for canceling: ' + Object.keys(reasons).join(', ') + '.');
    const other = String(args.other_reason ?? '').trim(), details = String(args.feedback ?? '').trim();
    if ([...other].length > 400 || [...details].length > 400) fail('invalid_value', 'Input must not exceed 400 characters in length.');
    const feedback = [args.reason === 'other' ? other : '', details].filter(Boolean).join('\n') || null;
    Object.assign(s, {canceled_at:now, cancel_reason:args.reason, cancel_feedback:feedback});
    return {billing:organizationBilling(data, org, now), message:'Subscription canceled'};
  },
  // "Keep subscription" on a pending cancellation undoes it.
  'keyhollow.billing.reinstate'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id), s = org.subscription, now = ctx.virtual_now;
    if (!s?.canceled_at || ended(data, s, now)) fail('not_allowed_for_status', 'Only a subscription pending cancellation can be kept.');
    Object.assign(s, {canceled_at:null, cancel_reason:null, cancel_feedback:null});
    return {billing:organizationBilling(data, org, now), message:'Subscription is now active'};
  },
  // "Add storage" and "Remove storage": added storage is charged at once for the rest of
  // the billing year; removed storage is credited toward the next charge.
  'keyhollow.billing.storage.update'(ctx, data, args) {
    const org = ownerBilling(data, args.organization_id), s = org.subscription, now = ctx.virtual_now, change = args.adjustment_gb;
    if (!s || !PLANS[org.plan].storage) fail('plan_required', 'This feature is not available for free organizations. Switch to a paid plan to unlock more features.');
    if (!['active', 'trialing'].includes(subscriptionStatus(data, s, now)) || s.canceled_at) fail('not_allowed_for_status', 'Storage cannot change while the subscription is canceled or pending cancellation.');
    if (!Number.isInteger(change) || change === 0) fail('invalid_value', 'Input is required.');
    if (Math.abs(change) > MAX_STORAGE_ADJUSTMENT) fail('invalid_value', `Input value must not exceed ${MAX_STORAGE_ADJUSTMENT}.`);
    const next = s.storage_gb + change;
    if (next < BASE_STORAGE_GB) fail('invalid_value', `You cannot remove more storage than you have added. Your plan includes ${BASE_STORAGE_GB} GB.`);
    const used = data.items.filter(i => i.organization_id === org.id).reduce((n, i) => n + i.attachments.reduce((t, a) => t + a.size, 0), 0);
    if (used > next * 1073741824) fail('invalid_value', 'You are currently using more storage than that. Delete some stored data first.');
    if (change > 0 && !org.billing.payment_method) fail('invalid_value', 'Add a payment method.');
    s.storage_gb = next;
    prorate(data, org, now, change * STORAGE_GB_ANNUAL_CENTS, change > 0 ? 'Additional storage, prorated charge' : 'Removed storage, prorated credit');
    return {billing:organizationBilling(data, org, now), message:`Adjusted ${change} GB of storage.`};
  },
  // Payment details, "Change payment method" for the account's own subscription.
  'keyhollow.subscription.payment_method.update'(ctx, data, args) {
    data.account.billing.payment_method = syntheticCard(args.payment_method ?? {}, ctx.virtual_now, data.account.time_zone);
    return {subscription:subscriptionView(data, ctx.virtual_now), message:'Your payment method has been updated.'};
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
module.exports = {READS, WRITES, CANCEL_REASONS, PLAN_ORDER, ORG_CANCEL_REASONS, checkBilling, addSeats, syntheticCard, nextYear, planPrice, invoice, annualCost, validate};
