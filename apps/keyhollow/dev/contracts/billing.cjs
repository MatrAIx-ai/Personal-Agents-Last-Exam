'use strict';
// Subscription: Premium membership, Go Premium, Payment details and Billing history.
const c = require('./common.cjs');
const {obj, arr, nul, en, any, date, dt, int, tool} = c;
const {CANCEL_REASONS} = require('../../src/areas/billing.cjs');

const view = obj({premium:obj({status:en('none', 'active', 'pending_cancellation', 'canceled'), source:nul(en('personal', 'organization')), since:nul(dt),
  renews_on:nul(date), canceled_at:nul(dt), price:obj({amount_cents:int(0), interval:{const:'year'}}),
  next_charge:nul(obj({amount_cents:int(0), date}))}),
  payment_method:nul(c.paymentMethod), credit_cents:int(0), invoices:c.billing.properties.invoices, transactions:c.billing.properties.transactions,
  plans:arr(obj({id:any, name:any, annual_price_cents:int(0), monthly_price_cents:int(0)}))});
const tools = [
  tool('keyhollow.subscription.get', true, 'Read Settings, Subscription: the Premium membership and where Premium comes from, the next charge, the payment method, account credit, invoices and transactions, and the Premium and Families prices.',
    {}, {subscription:view}),
  tool('keyhollow.premium.start', false, 'Upgrade to Premium ($19.80 a year) with a synthetic test card (16 digits starting with 9) or the card on file; on a pending cancellation it reinstates the subscription instead ("Keep subscription").',
    {payment_method:obj({card_number:any, exp_month:{type:'integer'}, exp_year:{type:'integer'}, security_code:any, country:any, postal_code:any},
      ['card_number', 'exp_month', 'exp_year', 'security_code', 'country', 'postal_code'])}, {subscription:view, ...c.message}),
  tool('keyhollow.premium.cancel', false, 'Cancel Premium with a survey reason (' + Object.keys(CANCEL_REASONS).join(', ') + '); it stays active until the renewal date.',
    {reason:any, details:any}, {subscription:view, ...c.message}, ['reason'])
];
module.exports = {seed:{}, tools, events:[]};
