'use strict';
// The functions that used to stay disabled: creating an organization (Add plan and the
// Families trial), deleting an organization and purging its vault, cancelling and keeping
// an organization's subscription, adding and removing storage with a simulated payment,
// changing the account's payment method, pinning shared folders, resending a two-step code,
// the breach checks of a typed password, an organization's billing address and its API key.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, onPlan, seedWith, MASTER, DEV_MASTER} = require('./support.cjs');
const crypto = require('../src/core/crypto.cjs');

const HOME = 'organization-1', OFFICE = 'organization-2';
const CARD = {card_number:'9000 0000 0000 0001', exp_month:4, exp_year:2029, security_code:'123', country:'US', postal_code:'19146'};
const billing = (f, id) => f.call('keyhollow.billing.get', {organization_id:id}).billing;
// The office with Hannah Kowalski as its owner and the account holder as an admin.
const officeAdmin = () => fixture({seed:seedWith(s => { const m = s.organizations[1].members; m[1].role = 'owner'; m[0].role = 'admin'; })});
// The share of the billing year left, in whole days, as the App prorates.
const share = (renews, today) => (Date.parse(renews) - Date.parse(today)) / 86400000 / 365;

test('organization.create: Add plan creates a free or paid organization with its owner and a Default collection', () => {
  const f = fixture(), create = args => f.call('keyhollow.organization.create', {name:'Okafor Book Club', billing_email:'rina.okafor@mail.example', plan:'free', ...args});
  rejects(f, () => create({name:' '}), 'invalid_value', /Vault name: Input is required/);
  rejects(f, () => create({name:'x'.repeat(51)}), 'invalid_value', /50 characters/);
  rejects(f, () => create({billing_email:'not-an-email'}), 'invalid_value', /not an email/);
  const free = create({}).organization;
  assert.deepEqual([free.id, free.plan, free.seats, free.me.role, free.me.status], ['organization-3', 'free', 2, 'owner', 'confirmed']);
  const stored = f.state.organizations.find(o => o.id === 'organization-3');
  assert.deepEqual([stored.subscription, stored.collections.map(c => [c.name, c.access]), stored.members[0].account_id],
    [null, [['Default collection', [{member_id:'member-15', group_id:null, level:'manage'}]]], 'keyhollow-rina']);
  rejects(f, () => create({name:'Second club'}), 'not_allowed_for_status', /one free organization/);
  // A paid plan takes a test card and starts its free trial, so nothing is charged yet.
  rejects(f, () => create({name:'Okafor Clinic', plan:'teams', seats:3}), 'invalid_value', /Payment method/);
  rejects(f, () => create({name:'Okafor Clinic', plan:'teams', seats:3, payment_method:{...CARD, card_number:'4111111111111111'}}), 'invalid_value', /synthetic card/);
  const teams = create({name:'Okafor Clinic', plan:'teams', seats:3, additional_storage_gb:2, payment_method:CARD}).organization;
  const bill = billing(f, teams.id);
  assert.deepEqual([bill.subscription.status, bill.subscription.renews_on, bill.subscription.storage_gb, bill.invoices, bill.payment_method.last4],
    ['trialing', '2027-01-04', 7, [], '0001']);
  // Its first charge at the end of the trial: three seats at the reference price and two more GB.
  assert.equal(bill.subscription.next_charge.amount_cents, 3 * 4800 + 2 * 400);
  // The new organization is in the account's vault at once.
  assert.ok(f.call('keyhollow.account.get').account.organizations.some(o => o.name === 'Okafor Clinic'));
});

test('organization.create: "Start free Families trial" makes a Families organization; a single organization policy stops it', () => {
  const f = fixture();
  const families = f.call('keyhollow.organization.create', {name:'Okafor Cousins', billing_email:'rina.okafor@mail.example', plan:'families', payment_method:CARD});
  assert.deepEqual([families.organization.plan, families.organization.seats, families.message], ['families', 6, 'Your new organization is ready to go!']);
  // The office's Single organization membership policy binds a plain member, not its owner.
  const g = onPlan('enterprise', s => {
    s.organizations[1].members[0].role = 'user';
    s.organizations[1].members[1].role = 'owner';
    s.organizations[1].policies.find(p => p.type === 3).enabled = true;
  });
  rejects(g, () => g.call('keyhollow.organization.create', {name:'Side project', billing_email:'rina.okafor@mail.example', plan:'free'}),
    'not_allowed_for_status', /does not allow you to join more than one organization/);
});

test('organization.delete and organization.purge_vault take the owner\'s master password; members keep their accounts', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.organization.delete', {organization_id:HOME, master_password:'wrong-password'}), 'invalid_master_password');
  assert.deepEqual(f.call('keyhollow.organization.get', {organization_id:HOME}).organization.info.item_counts, {login:3, note:1, card:1, identity:0, ssh_key:0});
  f.call('keyhollow.collection.pin', {organization_id:HOME, id:'collection-2', pinned:true});
  assert.equal(f.call('keyhollow.organization.delete', {organization_id:HOME, master_password:MASTER}).message, 'The organization and all associated data has been deleted.');
  const state = f.state;
  assert.deepEqual([state.organizations.map(o => o.id), state.accounts.map(a => a.account_id), state.accounts[0].pinned_shared_folders, state.accounts[0].organization_item_settings],
    [[OFFICE], ['keyhollow-rina', 'keyhollow-dev'], [], []]);
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-8'}), 'not_found');
  // Purging needs an owner; a user's role does not reach the danger zone.
  const g = onPlan('enterprise');
  g.call('keyhollow.item.create', {type:'note', name:'Desk code', notes:'4417', organization_id:HOME, collection_ids:['collection-1']});
  const purged = g.call('keyhollow.organization.purge_vault', {organization_id:HOME, master_password:MASTER});
  assert.deepEqual([purged.deleted_items, g.state.organizations[0].items.length, g.data.organizations[0].events.at(-1).type], [6, 0, 1601]);
  const user = onPlan('enterprise', s => { s.organizations[0].members[0].role = 'user'; s.organizations[0].members[1].role = 'owner'; });
  rejects(user, () => user.call('keyhollow.organization.purge_vault', {organization_id:HOME, master_password:MASTER}), 'organization_access_denied');
});

test('billing.cancel and billing.reinstate: the survey, "Pending cancellation" until the renewal date, and "Keep subscription"', () => {
  const f = fixture();
  assert.deepEqual(billing(f, HOME).cancel_reasons.map(r => r.value), ['missing_features', 'moving_to_another_tool', 'too_difficult', 'not_using_enough', 'switching_to_free', 'other']);
  assert.deepEqual(billing(f, OFFICE).cancel_reasons.map(r => r.label).slice(0, 3), ['Missing features or functionality', 'Too difficult to set up or manage', 'Cost was too high']);
  rejects(f, () => f.call('keyhollow.billing.cancel', {organization_id:HOME, reason:'too_complex'}), 'invalid_value', /Select a reason/);
  rejects(f, () => f.call('keyhollow.billing.cancel', {organization_id:HOME, reason:'other', other_reason:'x'.repeat(401)}), 'invalid_value', /400 characters/);
  const canceled = f.call('keyhollow.billing.cancel', {organization_id:HOME, reason:'switching_to_free', feedback:'We share fewer logins now.'});
  assert.deepEqual([canceled.message, canceled.billing.subscription.status_label, canceled.billing.subscription.next_charge], ['Subscription canceled', 'Pending cancellation', null]);
  assert.deepEqual([f.state.organizations[0].subscription.cancel_reason, f.state.organizations[0].subscription.cancel_feedback], ['switching_to_free', 'We share fewer logins now.']);
  rejects(f, () => f.call('keyhollow.billing.cancel', {organization_id:HOME, reason:'other'}), 'not_allowed_for_status');
  rejects(f, () => f.call('keyhollow.billing.storage.update', {organization_id:HOME, adjustment_gb:1}), 'not_allowed_for_status', /pending cancellation/);
  const kept = f.call('keyhollow.billing.reinstate', {organization_id:HOME});
  assert.deepEqual([kept.message, kept.billing.subscription.status_label], ['Subscription is now active', 'Active']);
  rejects(f, () => f.call('keyhollow.billing.reinstate', {organization_id:HOME}), 'not_allowed_for_status');
  // Once the renewal date comes, a cancelled subscription reads as canceled and cannot be kept.
  f.call('keyhollow.billing.cancel', {organization_id:HOME, reason:'other'});
  f.at('2027-01-10T00:00:00-05:00');
  assert.equal(billing(f, HOME).subscription.status, 'canceled');
  rejects(f, () => f.call('keyhollow.billing.reinstate', {organization_id:HOME}), 'not_allowed_for_status');
});

test('billing.storage.update charges added storage and credits removed storage for the rest of the billing year', () => {
  const f = fixture(), today = '2026-12-28', added = Math.round(2 * 400 * share('2027-06-02', today));
  rejects(f, () => f.call('keyhollow.billing.storage.update', {organization_id:OFFICE, adjustment_gb:-1}), 'invalid_value', /includes 5 GB/);
  rejects(f, () => f.call('keyhollow.billing.storage.update', {organization_id:OFFICE, adjustment_gb:100}), 'invalid_value', /must not exceed 99/);
  const before = billing(f, OFFICE);
  const result = f.call('keyhollow.billing.storage.update', {organization_id:OFFICE, adjustment_gb:2});
  assert.deepEqual([result.message, result.billing.subscription.storage_gb, result.billing.subscription.storage.additional_gb], ['Adjusted 2 GB of storage.', 7, 2]);
  const invoice = result.billing.invoices[0], charge = result.billing.transactions[0];
  assert.deepEqual([invoice.amount_cents, invoice.description, invoice.status, charge.type, charge.amount_cents, charge.method],
    [added, 'Additional storage, prorated charge', 'paid', 'charge', added, 'Visa, *9264']);
  // The next annual charge carries the extra storage.
  assert.equal(result.billing.subscription.next_charge.amount_cents, before.subscription.next_charge.amount_cents + 800);
  const removed = f.call('keyhollow.billing.storage.update', {organization_id:OFFICE, adjustment_gb:-1});
  const credit = Math.round(400 * share('2027-06-02', today));
  assert.deepEqual([removed.message, removed.billing.credit_cents, removed.billing.transactions[0].type, removed.billing.transactions[0].amount_cents],
    ['Adjusted -1 GB of storage.', credit, 'credit', credit]);
  // A free organization has no storage to change.
  const g = fixture();
  g.call('keyhollow.organization.create', {name:'Okafor Book Club', billing_email:'rina.okafor@mail.example', plan:'free'});
  rejects(g, () => g.call('keyhollow.billing.storage.update', {organization_id:'organization-3', adjustment_gb:1}), 'plan_required');
});

test('subscription.payment_method.update keeps only a synthetic card\'s last four digits', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.subscription.payment_method.update', {payment_method:{...CARD, card_number:'4242424242424242'}}), 'invalid_value', /synthetic/);
  rejects(f, () => f.call('keyhollow.subscription.payment_method.update', {payment_method:{...CARD, exp_year:2025}}), 'invalid_value', /expired/);
  const result = f.call('keyhollow.subscription.payment_method.update', {payment_method:CARD});
  assert.deepEqual([result.message, result.subscription.payment_method], ['Your payment method has been updated.', {type:'card', brand:null, last4:'0001', exp_month:4, exp_year:2029}]);
  assert.ok(!JSON.stringify(f.state).includes('9000000000000001'));
});

test('collection.pin keeps each account\'s pins in its own state', () => {
  const f = fixture();
  const pinned = f.call('keyhollow.collection.pin', {organization_id:HOME, id:'collection-2', pinned:true});
  assert.deepEqual([pinned.pinned_shared_folders, pinned.message], [['collection-2'], 'Pinned to sidebar']);
  rejects(f, () => f.call('keyhollow.collection.pin', {organization_id:HOME, id:'collection-2', pinned:true}), 'not_allowed_for_status', /already pinned/);
  f.call('keyhollow.collection.pin', {organization_id:OFFICE, id:'collection-5', pinned:true});
  assert.deepEqual(f.call('keyhollow.account.get').account.pinned_shared_folders, [{organization_id:HOME, id:'collection-2', name:'Streaming'},
    {organization_id:OFFICE, id:'collection-5', name:'Clients/Payroll'}]);
  assert.deepEqual(f.call('keyhollow.collections.list', {organization_id:HOME}).collections.map(c => [c.name, c.pinned]), [['Household', false], ['Streaming', true]]);
  // Dev's pins are his own.
  f.call('keyhollow.session.login', {email:'dev.patel@mail.example', master_password:DEV_MASTER});
  f.call('keyhollow.session.two_step', {provider:'authenticator', code:crypto.totpCode('JBSWY3DPEHPK3PXPKH4ZTEGBDEJWQYHA', f.ctx.virtual_now).code});
  assert.deepEqual(f.call('keyhollow.account.get').account.pinned_shared_folders, []);
  rejects(f, () => f.call('keyhollow.collection.pin', {organization_id:OFFICE, id:'collection-5', pinned:true}), 'not_found');
  f.call('keyhollow.collection.pin', {organization_id:HOME, id:'collection-1', pinned:true});
  assert.deepEqual(f.state.accounts.map(a => a.pinned_shared_folders), [['collection-2', 'collection-5'], ['collection-1']]);
  f.call('keyhollow.session.logout');
  f.call('keyhollow.session.login', {email:'rina.okafor@mail.example', master_password:MASTER});
  // Deleting a pinned shared folder takes the pin with it; unpinning keeps the others.
  f.call('keyhollow.collection.delete', {organization_id:OFFICE, id:'collection-5'});
  assert.deepEqual(f.state.accounts[0].pinned_shared_folders, ['collection-2']);
  assert.equal(f.call('keyhollow.collection.pin', {organization_id:HOME, id:'collection-2', pinned:false}).message, 'Unpinned from sidebar');
});

test('session.resend_code emails a new two-step code, and only the newest code finishes the log in', () => {
  const f = fixture(), email = f.data.account.email;
  rejects(f, () => f.call('keyhollow.session.resend_code'), 'not_allowed_for_status', /timed out/);
  f.call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:MASTER});
  f.call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:MASTER, code:f.data.notices.at(-1).text.match(/\d{6}/)[0]});
  f.call('keyhollow.session.login', {email, master_password:MASTER});
  const first = f.data.notices.at(-1).text.match(/\d{6}/)[0];
  const sent = f.call('keyhollow.session.resend_code');
  const second = f.data.notices.at(-1);
  assert.deepEqual([sent.message, sent.session.two_step.email_code_sent, second.type], ['Verification email sent to ' + email + '.', true, 'two_step_code']);
  const code = second.text.match(/\d{6}/)[0];
  assert.notEqual(code, first);
  rejects(f, () => f.call('keyhollow.session.two_step', {provider:'email', code:first}), 'invalid_code');
  assert.equal(f.call('keyhollow.session.two_step', {provider:'email', code}).session.status, 'unlocked');
});

test('password.strength checks an item\'s password against the exposure records, with no warning', () => {
  const f = fixture(), check = password => f.call('keyhollow.password.strength', {password, form:'item', check_breaches:true});
  assert.deepEqual([check('kh-meadow-ZR6JT3WK8B-glow').exposed_count, check('kh-meadow-ZR6JT3WK8B-glow').warning], [3, null]);
  assert.deepEqual([check('Quiet-Lantern-Harbor-73').exposed_count, check('abc').warning], [0, null]);
  // Change master password reads the same records when its breach check is on.
  assert.equal(f.call('keyhollow.password.strength', {password:'kh-meadow-ZR6JT3WK8B-glow', check_breaches:true}).exposed_count, 3);
});

test('password.strength checks an item\'s saved password by id, which the edit form shows as dots', () => {
  const f = fixture(), check = args => f.call('keyhollow.password.strength', {check_breaches:true, ...args});
  // PECO's saved password is in the exposure records; the check changes nothing and records no event.
  assert.deepEqual([check({id:'item-2'}).exposed_count, check({id:'item-2'}).warning], [3, null]);
  rejects(f, () => check({id:'item-6'}), 'invalid_master_password');
  assert.equal(check({id:'item-6', master_password:MASTER}).exposed_count, 0);
  rejects(f, () => check({id:'item-14'}), 'invalid_value', /Input is required/);
  rejects(f, () => check({id:'item-404'}), 'not_found');
});

test('billing.address.update adds and changes an organization\'s billing address, for owners only', () => {
  const f = fixture();
  assert.equal(billing(f, OFFICE).billing_address, null);
  rejects(f, () => f.call('keyhollow.billing.address.update', {organization_id:OFFICE, address:{country:'', postal_code:'19146'}}), 'invalid_value', /Country/);
  rejects(f, () => f.call('keyhollow.billing.address.update', {organization_id:OFFICE, address:{country:'US', postal_code:' '}}), 'invalid_value', /Postal code/);
  rejects(f, () => f.call('keyhollow.billing.address.update', {organization_id:OFFICE, address:{country:'US', postal_code:'19146', line1:'x'.repeat(101)}}), 'invalid_value', /100 characters/);
  const r = f.call('keyhollow.billing.address.update', {organization_id:OFFICE, address:{country:'us', postal_code:'19146', line1:'1500 Example Street', city:'Philadelphia', state:'PA'}});
  assert.deepEqual([r.message, r.billing.billing_address], ['Your billing address has been updated.',
    {country:'US', postal_code:'19146', line1:'1500 Example Street', line2:null, city:'Philadelphia', state:'PA', tax_id:null}]);
  f.call('keyhollow.billing.address.update', {organization_id:OFFICE, address:{country:'CA', postal_code:'M5V 2T6', tax_id:'123456789RT0001'}});
  assert.deepEqual(billing(f, OFFICE).billing_address, {country:'CA', postal_code:'M5V 2T6', line1:null, line2:null, city:null, state:null, tax_id:'123456789RT0001'});
  const helper = officeAdmin();
  rejects(helper, () => helper.call('keyhollow.billing.address.update', {organization_id:OFFICE, address:{country:'US', postal_code:'19146'}}), 'organization_access_denied');
});

test('organization.api_key.view and rotate: owners of Teams and Enterprise see and replace the public API key', () => {
  const f = fixture(), view = (id = OFFICE) => f.call('keyhollow.organization.api_key.view', {organization_id:id, master_password:MASTER}).api_key;
  rejects(f, () => f.call('keyhollow.organization.api_key.view', {organization_id:OFFICE, master_password:'wrong-password'}), 'invalid_master_password');
  rejects(f, () => view(HOME), 'plan_required', /Teams and Enterprise/);
  const first = view();
  assert.deepEqual([first.client_id, first.scope, first.grant_type, first.rotated_at], ['organization.' + OFFICE, 'api.organization', 'client_credentials', null]);
  assert.match(first.client_secret, /^[A-Za-z0-9]{30}$/);
  assert.deepEqual(view(), first, 'a key never rotated reads the same each time');
  const rotated = f.call('keyhollow.organization.api_key.rotate', {organization_id:OFFICE, master_password:MASTER}).api_key;
  assert.notEqual(rotated.client_secret, first.client_secret);
  assert.deepEqual([rotated.rotated_at, view().client_secret], [f.ctx.virtual_now, rotated.client_secret]);
  const helper = officeAdmin();
  rejects(helper, () => helper.call('keyhollow.organization.api_key.view', {organization_id:OFFICE, master_password:MASTER}), 'organization_access_denied');
});
