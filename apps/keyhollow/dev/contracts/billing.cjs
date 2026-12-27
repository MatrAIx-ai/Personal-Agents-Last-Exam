'use strict';
// Subscription: Premium membership, Go Premium, Payment details and Billing history;
// and an organization's Billing pages in the Admin Console.
const c = require('./common.cjs');
const {obj, arr, nul, en, any, date, dt, int, tool} = c;
const {CANCEL_REASONS, PLAN_ORDER} = require('../../src/areas/billing.cjs');

const view = obj({premium:obj({status:en('none', 'active', 'pending_cancellation', 'canceled'), source:nul(en('personal', 'organization')), since:nul(dt),
  renews_on:nul(date), canceled_at:nul(dt), price:obj({amount_cents:int(0), interval:{const:'year'}}),
  next_charge:nul(obj({amount_cents:int(0), date}))}),
  payment_method:nul(c.paymentMethod), credit_cents:int(0), invoices:c.billing.properties.invoices, transactions:c.billing.properties.transactions,
  plans:arr(obj({id:any, name:any, annual_price_cents:int(0), monthly_price_cents:int(0)}))});
const card = obj({card_number:any, exp_month:{type:'integer'}, exp_year:{type:'integer'}, security_code:any, country:any, postal_code:any},
  ['card_number', 'exp_month', 'exp_year', 'security_code', 'country', 'postal_code']);
// An organization's Billing pages in the Admin Console.
const orgView = obj({organization_id:any, plan:any, plan_name:any, seats:int(0), occupied_seats:int(0),
  subscription:nul(obj({title:any, status:any, status_label:nul(any), interval:any, started_at:dt, renews_on:nul(date), canceled_at:nul(dt), seat_limit:nul(int(1)),
    storage_gb:int(0), price:obj({amount_cents:int(0), basis:en('per_seat', 'flat'), interval:{const:'year'}}), next_charge:nul(obj({amount_cents:int(0), date}))})),
  description:any, payment_method:nul(c.paymentMethod), credit_cents:int(0), invoices:c.billing.properties.invoices, transactions:c.billing.properties.transactions,
  upgrade_options:arr(obj({plan:en(...PLAN_ORDER), name:any, annual_price_cents:int(0), basis:en('per_seat', 'flat'), monthly_price_cents:int(0)}))});
const org = {organization_id:any};
const tools = [
  tool('keyhollow.subscription.get', true, 'Read Settings, Subscription: the Premium membership and where Premium comes from, the next charge, the payment method, account credit, invoices and transactions, and the Premium and Families prices.',
    {}, {subscription:view}),
  tool('keyhollow.premium.start', false, 'Upgrade to Premium ($19.80 a year) with a synthetic test card (16 digits starting with 9) or the card on file; on a pending cancellation it reinstates the subscription instead ("Keep subscription").',
    {payment_method:card}, {subscription:view, ...c.message}),
  tool('keyhollow.premium.cancel', false, 'Cancel Premium with a survey reason (' + Object.keys(CANCEL_REASONS).join(', ') + '); it stays active until the renewal date.',
    {reason:any, details:any}, {subscription:view, ...c.message}, ['reason']),
  tool('keyhollow.billing.get', true, 'Read an organization\'s Billing pages (owners): the subscription with its status, seats, seat limit, next charge and the sentence under "Manage subscription", the payment method, account credit, invoices and transactions, and the plans it can upgrade to. A Free organization has no subscription.',
    org, {billing:orgView}, ['organization_id']),
  tool('keyhollow.billing.update_seats', false, 'Change a Teams or Enterprise subscription\'s seats (at least the occupied seats) and its optional seat limit (null for none). Added seats are charged, and removed seats credited, for the rest of the billing year.',
    {...org, seats:{type:'integer'}, seat_limit:nul({type:'integer'})}, {billing:orgView, ...c.message}, ['organization_id']),
  tool('keyhollow.billing.change_plan', false, 'Upgrade an organization to Families, Teams or Enterprise ("Upgrade plan"), with a synthetic test card (16 digits starting with 9) or the card on file. A Free organization starts the plan\'s 7-day trial; a paid one is charged the difference for the rest of the billing year.',
    {...org, plan:any, payment_method:card}, {billing:orgView, ...c.message}, ['organization_id', 'plan']),
  tool('keyhollow.billing.payment_method.update', false, 'Change an organization\'s payment method to a synthetic test card (16 digits starting with 9); only its last four digits are kept.',
    {...org, payment_method:card}, {billing:orgView, ...c.message}, ['organization_id', 'payment_method'])
];
module.exports = {seed:{}, tools, events:[]};
