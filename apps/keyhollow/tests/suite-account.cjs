'use strict';
// My account, Security, Appearance, Domain rules and Subscription.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('../src/core/crypto.cjs');
const {fixture, rejects, seedWith, onPlan, freeHousehold, MASTER} = require('./support.cjs');

const EMAIL = 'rina.okafor@mail.example';
const codeFor = (key, instant) => crypto.totp(crypto.base32Decode(key), Math.floor(Date.parse(instant) / 1000));
// The fixture's organization on the Free plan, so no Premium reaches the account.
const free = () => fixture({seed:seedWith(freeHousehold)});
const card = {card_number:'9111 2222 3333 4444', exp_month:12, exp_year:2028, security_code:'123', country:'US', postal_code:'19146'};

test('account.get shows the profile, providers, Premium source and devices, and no secret', () => {
  const f = fixture(), a = f.call('keyhollow.account.get').account;
  assert.deepEqual([a.name, a.email, a.premium, a.master_password.hint_set, a.api_key.client_id],
    ['Rina Okafor', EMAIL, {status:'none', source:'organization'}, true, 'user.6d1f4b2a-8c3e-4f5a-9b7d-2e1c0a9f8b31']);
  assert.match(a.fingerprint_phrase, /^[a-z]+(-[a-z]+){4}$/);
  assert.deepEqual(a.devices.map(d => [d.name, d.recently_active]), [['Web app - Chrome', 'Current session'], ['Mobile - iOS', 'Past 7 days'],
    ['Extension - Chrome', 'Over 30 days ago']]);
  assert.deepEqual(a.two_step.providers.map(p => [p.provider, p.enabled, p.available]), [['email', false, true], ['authenticator', false, true],
    ['passkey', false, false], ['yubikey', false, false], ['duo', false, false]]);
  const text = JSON.stringify(a), data = f.data;
  for (const secret of [data.account.api_key.client_secret, data.account.master_password.hash, data.account.security_stamp]) assert.ok(!text.includes(secret));
});

test('account.update_profile changes the name and avatar colour, and keeps member records in step', () => {
  const f = fixture();
  const a = f.call('keyhollow.account.update_profile', {name:'Rina A. Okafor', avatar_color:'#C71800'}).account;
  assert.deepEqual([a.name, a.avatar_color, f.data.organizations[0].members[0].name], ['Rina A. Okafor', '#c71800', 'Rina A. Okafor']);
  assert.equal(f.call('keyhollow.account.update_profile', {avatar_color:null}).account.avatar_color, null);
  rejects(f, () => f.call('keyhollow.account.update_profile', {}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.account.update_profile', {avatar_color:'blue'}), 'invalid_value');
});

test('account.change_email and confirm_email_change: a code to the new address, then the change and a log out', () => {
  const f = fixture();
  f.call('keyhollow.session.login', {email:EMAIL, master_password:MASTER});
  rejects(f, () => f.call('keyhollow.account.change_email', {master_password:'wrong', new_email:'rina@home.example'}), 'invalid_master_password');
  rejects(f, () => f.call('keyhollow.account.change_email', {master_password:MASTER, new_email:EMAIL.toUpperCase()}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.account.confirm_email_change', {code:'123456'}), 'not_allowed_for_status');
  assert.match(f.call('keyhollow.account.change_email', {master_password:MASTER, new_email:'rina@home.example'}).message, /rina@home\.example/);
  const code = f.data.account.pending_email_change.code;
  assert.match(f.data.notices.at(-1).text, new RegExp(code));
  rejects(f, () => f.call('keyhollow.account.confirm_email_change', {code:'000000' === code ? '111111' : '000000'}), 'invalid_code');
  const done = f.call('keyhollow.account.confirm_email_change', {code});
  assert.deepEqual([done.email, done.session.status, f.data.organizations[0].members[0].email, f.data.session.remembered_email],
    ['rina@home.example', 'logged_out', 'rina@home.example', 'rina@home.example']);
});

test('account.change_master_password checks the web vault\'s rules, then logs out with the new password in force', () => {
  const f = onPlan('teams'), change = extra => f.call('keyhollow.account.change_master_password', {current_master_password:MASTER, ...extra});
  rejects(f, () => change({new_master_password:'short-one'}), 'invalid_value', /at least 12/);
  rejects(f, () => change({new_master_password:'river-lantern-2027', confirm_new_master_password:'river-lantern-2028'}), 'invalid_value', /does not match/);
  rejects(f, () => change({new_master_password:MASTER}), 'invalid_value', /cannot be the same as your current/);
  rejects(f, () => change({new_master_password:'river-lantern-2027', hint:'river-lantern-2027'}), 'invalid_value', /hint cannot be the same/);
  rejects(f, () => change({new_master_password:'river-lantern-2027', hint:'x'.repeat(51)}), 'invalid_value', /50/);
  rejects(f, () => f.call('keyhollow.account.change_master_password', {current_master_password:'nope', new_master_password:'river-lantern-2027'}), 'invalid_master_password');
  const before = f.call('keyhollow.account.get').account.fingerprint_phrase;
  const result = change({new_master_password:'kh-meadow-ZR6JT3WK8B-glow', hint:'the meter reading', rotate_key:true});
  assert.deepEqual([result.strength.label, result.exposed_count, result.key_rotated, result.session.status], ['Strong', 3, true, 'logged_out']);
  assert.notEqual(f.call('keyhollow.account.get').account.fingerprint_phrase, before);
  assert.deepEqual(f.data.organizations[0].events.map(e => e.type), [1001]);
  rejects(f, () => f.call('keyhollow.session.login', {email:EMAIL, master_password:MASTER}), 'invalid_master_password');
  assert.equal(f.call('keyhollow.session.login', {email:EMAIL, master_password:'kh-meadow-ZR6JT3WK8B-glow'}).session.status, 'unlocked');
});

test('password.strength rates a typed password as each form\'s meter does, with the weak master password warning', () => {
  const f = fixture(), rate = args => f.call('keyhollow.password.strength', args);
  // The account's own name and email count against a master password, not against a file password.
  const own = rate({password:'rinaokafor2026'});
  assert.deepEqual([own.strength, own.warning.title], [{score:1, label:'Weak', variant:'danger'}, 'Weak master password']);
  const file = rate({password:'rinaokafor2026', form:'file_password'});
  assert.deepEqual([file.strength, file.warning], [{score:4, label:'Strong', variant:'success'}, null]);
  // Bitwarden's own name counts in every form, as in the web vault.
  assert.deepEqual(rate({password:'bitwarden-lantern', form:'file_password'}).strength, {score:2, label:'Weak', variant:'warning'});
  // The Takeover dialog counts the grantor's name and email instead.
  assert.equal(rate({password:'lenafischer2026', form:'takeover', emergency_id:'emergency-9'}).strength.score, 1);
  assert.equal(rate({password:'rinaokafor2026', form:'takeover', emergency_id:'emergency-9'}).warning, null);
  rejects(f, () => rate({password:'lenafischer2026', form:'takeover', emergency_id:'emergency-99'}), 'not_found');
  rejects(f, () => rate({password:''}), 'invalid_value', /required/);
  rejects(f, () => rate({password:'x', form:'pin'}), 'invalid_value');
  // The meter agrees with what the save reports for the same password.
  const saved = f.call('keyhollow.account.change_master_password', {current_master_password:MASTER, new_master_password:'Okafor-Rina-2027'});
  assert.deepEqual(rate({password:'Okafor-Rina-2027'}).strength, saved.strength);
});

test('account.two_step.set turns providers on in two steps and off again; Premium providers keep their reason', () => {
  const f = fixture(), set = args => f.call('keyhollow.account.two_step.set', {master_password:MASTER, ...args});
  rejects(f, () => set({provider:'passkey', enabled:true}), 'not_supported', /authenticator/);
  rejects(f, () => set({provider:'yubikey', enabled:true}), 'not_supported', /physical security key/);
  rejects(f, () => set({provider:'sms', enabled:true}), 'invalid_value');
  rejects(f, () => set({provider:'email', enabled:false}), 'not_allowed_for_status');
  rejects(f, () => set({provider:'authenticator', enabled:true, code:'123456'}), 'not_allowed_for_status', /Start setting up/);
  rejects(f, () => f.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:'wrong'}), 'invalid_master_password');
  const {key, otpauth_uri, setup} = set({provider:'authenticator', enabled:true});
  assert.deepEqual([setup, otpauth_uri.startsWith('otpauth://totp/Bitwarden:rina.okafor%40mail.example?secret=' + key)], ['pending', true]);
  rejects(f, () => set({provider:'authenticator', enabled:true, code:'000000'}), 'invalid_code');
  assert.equal(set({provider:'authenticator', enabled:true, code:codeFor(key, f.ctx.virtual_now)}).setup, 'enabled');
  rejects(f, () => set({provider:'authenticator', enabled:true}), 'not_allowed_for_status', /already turned on/);
  assert.equal(set({provider:'authenticator', enabled:false}).setup, 'disabled');
  assert.deepEqual(f.data.account.two_step.authenticator, {enabled:false, key:null, since:null});
  // Without Premium the YubiKey and Duo providers need an upgrade first.
  const g = free();
  rejects(g, () => g.call('keyhollow.account.two_step.set', {provider:'duo', enabled:true, master_password:MASTER}), 'plan_required');
});

test('account.two_step.recovery_code shows the code only after a provider is on', () => {
  const f = fixture();
  assert.equal(f.call('keyhollow.account.two_step.recovery_code', {master_password:MASTER}).recovery_code, null);
  rejects(f, () => f.call('keyhollow.account.two_step.recovery_code', {master_password:'wrong'}), 'invalid_master_password');
});

test('account.kdf.set keeps the Keys tab\'s limits for each algorithm', () => {
  const f = fixture(), set = args => f.call('keyhollow.account.kdf.set', {master_password:MASTER, ...args});
  assert.deepEqual(set({type:'argon2id', iterations:6, memory_mib:32, parallelism:4}).kdf, {type:'argon2id', iterations:6, memory_mib:32, parallelism:4});
  for (const [args, message] of [[{type:'pbkdf2', iterations:599999}, /at least 600000/], [{type:'pbkdf2', iterations:2000001}, /not exceed 2000000/],
    [{type:'pbkdf2', iterations:600000, memory_mib:32}, /no memory_mib/], [{type:'argon2id', iterations:6, memory_mib:15, parallelism:4}, /at least 16/],
    [{type:'argon2id', iterations:6, memory_mib:32}, /required/], [{type:'scrypt', iterations:6}, /pbkdf2 or argon2id/]]) {
    rejects(f, () => set(args), 'invalid_value', message);
  }
  assert.deepEqual(set({type:'pbkdf2', iterations:2000000}).kdf, {type:'pbkdf2', iterations:2000000, memory_mib:null, parallelism:null});
});

test('account.api_key.view and api_key.rotate need the master password; rotation replaces the secret', () => {
  const f = fixture();
  const first = f.call('keyhollow.account.api_key.view', {master_password:MASTER}).api_key;
  assert.deepEqual([first.scope, first.grant_type, first.client_secret.length], ['api', 'client_credentials', 30]);
  rejects(f, () => f.call('keyhollow.account.api_key.view', {master_password:'wrong'}), 'invalid_master_password');
  rejects(f, () => f.call('keyhollow.account.api_key.rotate', {master_password:''}), 'invalid_master_password');
  const second = f.call('keyhollow.account.api_key.rotate', {master_password:MASTER}).api_key;
  assert.notEqual(second.client_secret, first.client_secret);
  assert.equal(second.rotated_at, '2026-12-28T09:00:00-05:00');
});

test('account.deauthorize_sessions logs out and forgets remembered two-step logins', () => {
  const f = fixture({seed:seedWith(s => { s.session.two_step_remembered_until = '2027-01-20T09:00:00-05:00'; })});
  f.call('keyhollow.session.login', {email:EMAIL, master_password:MASTER});
  rejects(f, () => f.call('keyhollow.account.deauthorize_sessions', {master_password:'wrong'}), 'invalid_master_password');
  const stamp = f.data.account.security_stamp;
  assert.equal(f.call('keyhollow.account.deauthorize_sessions', {master_password:MASTER}).session.status, 'logged_out');
  assert.deepEqual([f.data.session.two_step_remembered_until, f.data.account.security_stamp !== stamp], [null, true]);
});

test('account.purge_vault deletes personal items and folders only', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.account.purge_vault', {master_password:'wrong'}), 'invalid_master_password');
  assert.deepEqual(f.call('keyhollow.account.purge_vault', {master_password:MASTER}), {deleted_items:11, deleted_folders:3, message:'Vault purged.'});
  assert.deepEqual(f.data.items.map(i => i.id), ['item-8', 'item-9', 'item-10', 'item-12', 'item-15']);
  assert.deepEqual(f.data.folders, []);
});

test('account.delete is refused for the owner of a paid organization and closes the account otherwise', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.account.delete', {master_password:MASTER}), 'not_allowed_for_status', /owner of an organization/);
  const g = free();
  rejects(g, () => g.call('keyhollow.account.delete', {master_password:'wrong'}), 'invalid_master_password');
  const done = g.call('keyhollow.account.delete', {master_password:MASTER});
  assert.deepEqual(done.deleted_organization_ids, ['organization-1']);
  assert.deepEqual([g.data.items.length, g.data.organizations.length, g.data.session.status], [0, 0, 'logged_out']);
  assert.equal(g.call('keyhollow.account.get').account.deleted_at, '2026-12-28T09:00:00-05:00');
  rejects(g, () => g.call('keyhollow.folder.create', {name:'After'}), 'not_allowed_for_status', /deleted/);
});

test('preferences.get and preferences.set: Appearance and Session timeout save at once', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.preferences.get').preferences.session_timeout, {timeout:'15', custom:null, action:'lock'});
  const p = f.call('keyhollow.preferences.set', {theme:'dark', language:'pt-BR', quick_copy:true, session_timeout:{timeout:'custom', custom:{hours:2, minutes:30}, action:'logout'}}).preferences;
  assert.deepEqual([p.theme, p.language, p.quick_copy, p.session_timeout], ['dark', 'pt-BR', true, {timeout:'custom', custom:{hours:2, minutes:30}, action:'logout'}]);
  assert.deepEqual(f.call('keyhollow.preferences.set', {session_timeout:{timeout:'60'}}).preferences.session_timeout, {timeout:'60', custom:null, action:'logout'});
  rejects(f, () => f.call('keyhollow.preferences.set', {}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.preferences.set', {theme:'blue'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.preferences.set', {language:'xx'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.preferences.set', {default_uri_match:'fuzzy'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.preferences.set', {session_timeout:{timeout:'custom', custom:{hours:0, minutes:0}}}), 'invalid_value', /at least 1/);
  rejects(f, () => f.call('keyhollow.preferences.set', {session_timeout:{timeout:'custom', custom:{hours:1, minutes:60}}}), 'invalid_value', /59/);
});

test('domain_rules.get and domain_rules.set: custom groups and excluded global groups', () => {
  const f = fixture(), rules = f.call('keyhollow.domain_rules.get').domain_rules;
  assert.deepEqual(rules.custom, [['septa.org', 'septakey.org']]);
  assert.equal(rules.global.length, 22);
  assert.deepEqual(rules.global.find(g => g.type === 36), {type:36, name:'Comcast', domains:['comcast.com', 'comcast.net', 'xfinity.com'], excluded:false});
  assert.equal(rules.global.find(g => g.type === 91).excluded, true);
  const saved = f.call('keyhollow.domain_rules.set', {custom:[[' Phila.gov ', 'philasd.org', ''], []], excluded_global:[36]});
  assert.deepEqual([saved.domain_rules.custom, saved.message], [[['phila.gov', 'philasd.org']], 'Domains saved']);
  assert.deepEqual(f.data.domain_rules.excluded_global, [36]);
  rejects(f, () => f.call('keyhollow.domain_rules.set', {excluded_global:[2]}), 'not_found');
});

test('subscription.get shows Premium through the Families organization and the published prices', () => {
  const s = fixture().call('keyhollow.subscription.get').subscription;
  assert.deepEqual([s.premium.status, s.premium.source, s.premium.price, s.payment_method], ['none', 'organization', {amount_cents:1980, interval:'year'}, null]);
  assert.deepEqual(s.plans.map(p => [p.id, p.annual_price_cents, p.monthly_price_cents, p.basis, p.trial_days]), [['free', 0, 0, 'flat', null],
    ['premium', 1980, 165, 'flat', null], ['families', 4788, 399, 'flat', 7], ['teams', 4800, 400, 'per_seat', 7], ['enterprise', 7200, 600, 'per_seat', 7]]);
  assert.deepEqual(s.organization_storage, {base_gb:1, price_cents_per_gb:400, interval:'year'});
});

test('premium.start takes only a synthetic card, charges $19.80 and renews a year later', () => {
  const g = fixture();
  rejects(g, () => g.call('keyhollow.premium.start', {payment_method:card}), 'not_allowed_for_status', /through an organization/);
  const f = free();
  rejects(f, () => f.call('keyhollow.premium.start', {}), 'invalid_value', /payment method/);
  rejects(f, () => f.call('keyhollow.premium.start', {payment_method:{...card, card_number:'4111111111111111'}}), 'invalid_value', /synthetic/);
  rejects(f, () => f.call('keyhollow.premium.start', {payment_method:{...card, exp_month:11, exp_year:2026}}), 'invalid_value', /expired/);
  const s = f.call('keyhollow.premium.start', {payment_method:card}).subscription;
  assert.deepEqual([s.premium.status, s.premium.source, s.premium.renews_on, s.payment_method], ['active', 'personal', '2027-12-28',
    {type:'card', brand:null, last4:'4444', exp_month:12, exp_year:2028}]);
  assert.deepEqual(s.invoices.map(i => [i.number, i.amount_cents, i.status]), [['KH-0005', 1980, 'paid']]);
  assert.deepEqual(s.transactions.map(t => [t.type, t.method]), [['charge', '*4444']]);
  assert.ok(!JSON.stringify(f.data).includes('9111222233334444'), 'only the last four digits are kept');
  rejects(f, () => f.call('keyhollow.premium.start', {}), 'not_allowed_for_status', /already have Premium/);
});

test('premium.cancel keeps Premium until the renewal date; premium.start reinstates a pending cancellation', () => {
  const f = free();
  rejects(f, () => f.call('keyhollow.premium.cancel', {reason:'other'}), 'not_allowed_for_status');
  f.call('keyhollow.premium.start', {payment_method:card});
  rejects(f, () => f.call('keyhollow.premium.cancel', {reason:'too_expensive'}), 'invalid_value');
  assert.equal(f.call('keyhollow.premium.cancel', {reason:'not_using_enough'}).subscription.premium.status, 'pending_cancellation');
  assert.equal(f.call('keyhollow.premium.start', {}).message, 'The subscription has been reinstated.');
  f.call('keyhollow.premium.cancel', {reason:'switching_to_free'});
  f.at('2027-12-28T00:00:00-05:00');
  assert.deepEqual(f.call('keyhollow.subscription.get').subscription.premium.status, 'canceled');
  assert.equal(f.call('keyhollow.account.get').account.premium.source, null);
});

// Another of the account's devices asks to log in with "Log in with device".
const pendingFrom = (device, extra = () => {}) => fixture({seed:seedWith(s => {
  s.session.auth_requests = [{id:'auth_request-1', device_id:device, requested_at:'2026-12-28T08:58:00-05:00', fingerprint_phrase:'alpha-bravo-charlie-delta-echo',
    status:'pending', answered_at:null, approving_device_id:null}];
  s.counters.auth_request = 1;
  extra(s);
})});

test('account.auth_request.answer: the Devices tab shows another device\'s request and confirms or denies it', () => {
  const f = pendingFrom('device-3'), devices = f.call('keyhollow.account.get').account.devices;
  // This session first, then the device with a pending request, then by activity.
  assert.deepEqual(devices.map(d => [d.id, d.recently_active]), [['device-1', 'Current session'], ['device-3', 'Request pending'], ['device-2', 'Past 7 days']]);
  assert.deepEqual(devices[1].pending_auth_request, {id:'auth_request-1', fingerprint_phrase:'alpha-bravo-charlie-delta-echo', requested_at:'2026-12-28T08:58:00-05:00',
    ip_address:'192.0.2.24'});
  assert.equal(f.call('keyhollow.session.get').session.auth_request, null, 'the sign-in page shows only this browser\'s own request');
  const approved = f.call('keyhollow.account.auth_request.answer', {id:'auth_request-1', approved:true});
  assert.deepEqual(approved, {auth_request:{id:'auth_request-1', device_id:'device-3', status:'approved', answered_at:'2026-12-28T09:00:00-05:00'},
    message:'Login request approved for rina.okafor@mail.example on Extension - Chrome'});
  assert.deepEqual([f.data.session.auth_requests[0].approving_device_id, f.data.account.devices[2].last_activity_at], ['device-1', '2026-12-28T09:00:00-05:00']);
  assert.equal(f.call('keyhollow.account.get').account.devices[1].pending_auth_request, null);
  rejects(f, () => f.call('keyhollow.account.auth_request.answer', {id:'auth_request-1', approved:false}), 'not_allowed_for_status', /^This request is no longer valid\.$/);
  rejects(f, () => f.call('keyhollow.account.auth_request.answer', {id:'auth_request-9', approved:true}), 'not_found');
  const g = pendingFrom('device-2');
  const denied = g.call('keyhollow.account.auth_request.answer', {id:'auth_request-1', approved:false});
  assert.deepEqual([denied.auth_request.status, denied.message, g.data.account.devices[1].last_activity_at],
    ['denied', 'You denied a login attempt from another device. If this was you, try to log in with the device again.', '2026-12-27T08:30:00-05:00']);
});

test('account.auth_request.answer and keyhollow.auth_request.answered each answer only their own kind of request', () => {
  const {event} = require('./support.cjs');
  const f = fixture();
  f.call('keyhollow.session.login_with_device', {email:EMAIL});
  rejects(f, () => f.call('keyhollow.account.auth_request.answer', {id:'auth_request-1', approved:true}), 'invalid_value', /This browser made that request/);
  const g = pendingFrom('device-2');
  rejects(g, () => g.event(event('ev-1', '2026-12-28T09:01:00-05:00', 'keyhollow.auth_request.answered', {request_id:'auth_request-1', approved:true, device_id:'device-3'})),
    'invalid_value', /Devices tab/);
});

test('account.rotate_key rotates the encryption key after the master password and logs out', () => {
  const f = fixture();
  f.call('keyhollow.session.login', {email:EMAIL, master_password:MASTER});
  const before = f.call('keyhollow.account.get').account.fingerprint_phrase;
  rejects(f, () => f.call('keyhollow.account.rotate_key', {master_password:'wrong-password'}), 'invalid_master_password', /^Incorrect password$/);
  rejects(f, () => f.call('keyhollow.account.rotate_key', {master_password:''}), 'invalid_master_password', /required/);
  const out = f.call('keyhollow.account.rotate_key', {master_password:MASTER});
  assert.deepEqual([out.key_rotated_at, out.message, out.session.status], ['2026-12-28T09:00:00-05:00', 'Account encryption key rotated', 'logged_out']);
  const after = f.call('keyhollow.account.get').account;
  assert.notEqual(after.fingerprint_phrase, before);
  assert.equal(after.key_rotated_at, '2026-12-28T09:00:00-05:00');
  // The master password itself is unchanged.
  assert.equal(f.call('keyhollow.session.login', {email:EMAIL, master_password:MASTER}).session.status, 'unlocked');
});

test('account.new_device_protection.set turns the protection off and on, warning when no two-step login is set up', () => {
  const f = fixture(), set = (enabled, password = MASTER) => f.call('keyhollow.account.new_device_protection.set', {enabled, master_password:password});
  assert.equal(f.call('keyhollow.account.get').account.new_device_login_protection, true);
  rejects(f, () => set(true), 'not_allowed_for_status', /already on/);
  rejects(f, () => set(false, 'wrong-password'), 'invalid_master_password', /^Incorrect password$/);
  const off = set(false);
  assert.deepEqual([off.new_device_login_protection, off.message], [false, 'New device login protection changes saved']);
  assert.match(off.warning, /^With new device login protection turned off, anyone with your master password can access your account from any device\./);
  assert.equal(f.data.account.new_device_login_protection, false);
  rejects(f, () => set(false), 'not_allowed_for_status', /already off/);
  assert.deepEqual(set(true), {new_device_login_protection:true, warning:null, message:'New device login protection changes saved'});
  // With two-step login on, turning it off gives no warning.
  const {key} = f.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:MASTER});
  f.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:MASTER, code:codeFor(key, f.ctx.virtual_now)});
  assert.equal(set(false).warning, null);
});
