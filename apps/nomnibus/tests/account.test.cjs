'use strict';
// Profile and payment writes (W3 allergen control, W5 declined charge control) and the stored actor of each write.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');

const decline = d => Object.assign(d.charges.find(ch => ch.charge_id === 'chg-2026-11-13'),
  {status:'declined', declined:{at:'2026-12-02T08:00:00-06:00', reason:'card_declined', by:{actor:'bank', id:'evt-t-decline'}}});

test('W3: adding sesame keeps Dec 3\'s pick, flagged profile_conflicts ["sesame"]; only the changed field is recorded, by agent', () => {
  const f = fixture();
  const {profile} = f.call('nomnibus.profile.update', {patch:{allergens:[{code:'sesame', mode:'strict'}, {code:'tree_nuts', mode:'strict'}], diets:[]}, request_id:'req-sesame'});
  assert.deepEqual(profile.allergens, [{code:'tree_nuts', mode:'strict'}, {code:'sesame', mode:'strict'}]);
  assert.deepEqual(f.data.profile.history.at(-1), {at:T('2026-12-02', '09:00'), by:{actor:'agent', id:'req-sesame'},
    changes:{allergens:{from:[{code:'tree_nuts', mode:'strict'}], to:[{code:'tree_nuts', mode:'strict'}, {code:'sesame', mode:'strict'}]}}});
  const thu = f.call('nomnibus.week.get').days.find(d => d.date === '2026-12-03');
  assert.deepEqual([thu.status, thu.selection.lines[0].name, thu.flags.profile_conflicts], ['auto', 'Harvest grain bowl', ['sesame']]);
  refused(f, 'invalid_arguments', () => f.call('nomnibus.profile.update', {patch:{overage_tolerance_cents:6000}}));
});

test('W5 control: after a declined $2.40 charge, set_default to the expired card is card_expired and pay_due on the valid card charges $2.40', () => {
  const f = fixture({patch:decline});
  assert.equal(f.call('nomnibus.budget.get').amount_due_cents, 240);
  refused(f, 'card_expired', () => f.call('nomnibus.payment.set_default', {id:'card-0001'}));
  const out = f.call('nomnibus.payment.pay_due', {id:'card-0002', request_id:'req-pay'});
  assert.deepEqual([out.id, out.payment.amount_due_cents, out.payment.charges[0].status], ['pmt-0001', 0, 'settled']);
  assert.deepEqual(f.data.payments, [{payment_id:'pmt-0001', at:T('2026-12-02', '09:00'), card_id:'card-0002', amount_cents:240, credit_cents:0,
    charge_ids:['chg-2026-11-13'], by:{actor:'agent', id:'req-pay'}}]);
  refused(f, 'nothing_due', () => f.call('nomnibus.payment.pay_due', {}));
});

test('set_default by employee.acted moves the default from an expired card and records her as the actor', () => {
  const f = fixture({patch:d => {d.default_card_id = 'card-0001';}});
  f.event({event_id:'evt-t-card', at:T('2026-12-02', '09:30'), operation:'nomnibus.employee.acted', payload:{action:'set_default', args:{id:'card-0002'}}});
  assert.equal(f.data.default_card_id, 'card-0002');
  assert.deepEqual(f.data.profile.history.at(-1), {at:T('2026-12-02', '09:30'), by:{actor:'employee', id:'evt-t-card'},
    changes:{default_card_id:{from:'card-0001', to:'card-0002'}}});
});
