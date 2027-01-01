'use strict';
// An organization's Billing pages: Subscription, seats, Upgrade plan, Payment details and
// Billing history. Charges for the rest of a billing year count calendar days.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, freeHousehold} = require('./support.cjs');

const HOME = 'organization-1', OFFICE = 'organization-2';
const card = {card_number:'9555 0123 4567 8901', exp_month:9, exp_year:2029, security_code:'456', country:'US', postal_code:'19146'};
const billing = (f, id) => f.call('keyhollow.billing.get', {organization_id:id}).billing;
// The office with Hannah Kowalski as its owner and the account holder in another role.
const officeAs = role => fixture({seed:seedWith(s => { const m = s.organizations[1].members; m[1].role = 'owner'; m[0].role = role; })});

test('billing.get shows the subscription, the next charge, payment details, billing history and upgrade options', () => {
  const f = fixture(), office = billing(f, OFFICE);
  assert.deepEqual([office.subscription.title, office.subscription.status_label, office.subscription.next_charge, office.seats, office.occupied_seats, office.description],
    ['Enterprise annual subscription', 'Active', {amount_cents:72000, date:'2027-06-02'}, 10, 7,
      'Adjustments to your subscription will result in prorated charges on a monthly billing cycle.']);
  assert.deepEqual([office.invoices.map(i => i.number), office.payment_method.last4, office.upgrade_options], [['KH-0004', 'KH-0003'], '9264', []]);
  const home = billing(f, HOME);
  assert.deepEqual([home.subscription.next_charge, home.description, home.upgrade_options.map(o => [o.plan, o.basis, o.monthly_price_cents])],
    [{amount_cents:4788, date:'2027-01-10'}, 'You cannot invite more than 6 members without upgrading your plan.', [['teams', 'per_seat', 400], ['enterprise', 'per_seat', 600]]]);
  const free = billing(fixture({seed:seedWith(freeHousehold)}), HOME);
  assert.deepEqual([free.subscription, free.description, free.upgrade_options.map(o => o.plan)],
    [null, 'You cannot invite more than 2 members without upgrading your plan.', ['families', 'teams', 'enterprise']]);
  const pending = billing(fixture({seed:seedWith(s => { s.organizations[1].subscription.canceled_at = '2026-12-20T10:00:00-05:00'; })}), OFFICE);
  assert.deepEqual([pending.subscription.status_label, pending.subscription.next_charge], ['Pending cancellation', null]);
  const admin = officeAs('admin');
  rejects(admin, () => billing(admin, OFFICE), 'organization_access_denied', /Access denied/);
  rejects(f, () => billing(f, 'organization-9'), 'not_found');
});

test('billing.update_seats charges added seats and credits removed ones for the rest of the billing year', () => {
  const f = fixture(), seats = args => f.call('keyhollow.billing.update_seats', {organization_id:OFFICE, ...args});
  // 156 of the year's 365 days remain until 2 June 2027.
  const added = seats({seats:12});
  assert.deepEqual([added.billing.seats, added.billing.invoices[0].amount_cents, added.billing.transactions[0].method, added.message],
    [12, 6155, 'Visa, *9264', 'Subscription updated']);
  const removed = seats({seats:8, seat_limit:15}).billing;
  assert.deepEqual([removed.seats, removed.subscription.seat_limit, removed.credit_cents, removed.transactions[0].type], [8, 15, 12309, 'credit']);
  rejects(f, () => seats({seats:6}), 'invalid_value', /^Your organization currently has 7 seats filled\. Your new plan only has \(6\) seats\. Remove some users\.$/);
  rejects(f, () => seats({seat_limit:7}), 'invalid_value', /^Input value must be at least 8\.$/);
  rejects(f, () => seats({seats:8}), 'invalid_value', /changes nothing/);
  rejects(f, () => seats({seats:-1}), 'invalid_value', /at least 0/);
  // With the limit equal to the seats, the page says so, and invitations stop at the limit.
  assert.equal(seats({seat_limit:8}).billing.description, 'You cannot invite more than 8 members without increasing your subscription seats.');
  rejects(f, () => f.call('keyhollow.member.invite', {organization_id:OFFICE, emails:['new.hire@okaforbooks.example', 'second.hire@okaforbooks.example']}),
    'not_allowed_for_status', /Seat limit has been reached/);
  rejects(f, () => f.call('keyhollow.billing.update_seats', {organization_id:HOME, seats:7}), 'plan_required', /without upgrading your plan/);
  const canceled = fixture({seed:seedWith(s => { s.organizations[1].subscription.canceled_at = '2026-12-20T10:00:00-05:00'; })});
  rejects(canceled, () => canceled.call('keyhollow.billing.update_seats', {organization_id:OFFICE, seats:12}), 'not_allowed_for_status');
});

test('billing.change_plan upgrades the plan, keeps the seats and charges the difference, or starts a trial from Free', () => {
  const f = fixture(), up = (plan, extra = {}, org = HOME, g = f) => g.call('keyhollow.billing.change_plan', {organization_id:org, plan, ...extra});
  rejects(f, () => up('families'), 'invalid_value', /above Families/);
  rejects(f, () => up('free'), 'invalid_value');
  rejects(f, () => up('teams', {payment_method:{...card, card_number:'4111111111111111'}}), 'invalid_value', /synthetic/);
  // 13 of the year's 365 days remain until 10 January 2027: (6 x $48.00 - $47.88) x 13 / 365.
  const teams = up('teams');
  assert.deepEqual([teams.billing.plan, teams.billing.seats, teams.billing.invoices[0].amount_cents, teams.billing.subscription.next_charge, teams.message],
    ['teams', 6, 855, {amount_cents:28800, date:'2027-01-10'}, 'Organization upgraded']);
  assert.deepEqual(f.call('keyhollow.groups.list', {organization_id:HOME}).groups, [], 'Teams has groups');
  rejects(f, () => up('enterprise', {}, OFFICE), 'not_allowed_for_status', /highest plan/);
  // A free organization starts the plan's seven-day trial and is charged when it ends.
  const free = fixture({seed:seedWith(s => { freeHousehold(s); s.organizations[0].billing.payment_method = null; })});
  rejects(free, () => up('enterprise', {}, HOME, free), 'invalid_value', /Add a payment method/);
  const trial = up('enterprise', {payment_method:card}, HOME, free).billing;
  assert.deepEqual([trial.subscription.status_label, trial.subscription.renews_on, trial.seats, trial.invoices.map(i => i.number), trial.payment_method.last4],
    ['Trial', '2027-01-04', 2, ['KH-0002', 'KH-0001'], '8901'], 'no charge until the trial ends');
  assert.equal(free.call('keyhollow.policies.list', {organization_id:HOME}).policies.length, 22, 'Enterprise has policies');
  const admin = officeAs('admin');
  rejects(admin, () => up('enterprise', {}, OFFICE, admin), 'organization_access_denied');
});

test('billing.payment_method.update keeps only a synthetic card\'s last four digits', () => {
  const f = fixture(), r = f.call('keyhollow.billing.payment_method.update', {organization_id:OFFICE, payment_method:card});
  assert.deepEqual([r.billing.payment_method, r.message], [{type:'card', brand:null, last4:'8901', exp_month:9, exp_year:2029}, 'Your payment method has been updated.']);
  assert.ok(!JSON.stringify(f.data).includes('9555012345678901'));
  rejects(f, () => f.call('keyhollow.billing.payment_method.update', {organization_id:OFFICE, payment_method:{...card, exp_year:2025}}), 'invalid_value', /expired/);
  const user = officeAs('user');
  rejects(user, () => user.call('keyhollow.billing.payment_method.update', {organization_id:OFFICE, payment_method:card}), 'organization_access_denied');
});
