'use strict';
// Policies: the Policies page, each policy's options and the server's rules between
// them, and the effect of each policy outside Send on the area it changes.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, onPlan, MASTER} = require('./support.cjs');
const {checkPolicyData} = require('../src/areas/organizations.cjs');

const HOME = 'organization-1', OFFICE = 'organization-2';
// The office with the account holder in another role, so policies that spare owners and
// admins bind her; Hannah Kowalski becomes its owner.
const bound = (role = 'user', edit = () => {}) => fixture({seed:seedWith(s => {
  const org = s.organizations[1], me = org.members[0];
  org.members[1].role = 'owner';
  me.role = role;
  if (role === 'custom') me.permissions.manage_policies = true;
  edit(s, org);
})});
// Replaces one of the office's policies, with its options in the form the page saves.
const withPolicy = (type, enabled, data) => (s, org = s.organizations[1]) => {
  org.policies = org.policies.filter(p => p.type !== type);
  if (enabled !== null) org.policies.push({type, enabled, data:checkPolicyData(type, data, enabled), revision_date:'2026-12-01T00:00:00-05:00'});
};
const office = (...edits) => fixture({seed:seedWith(s => edits.forEach(e => e(s)))});
const set = (f, type, enabled, data, org = OFFICE) => f.call('keyhollow.policy.set', {organization_id:org, type, enabled, ...(data ? {data} : {})});
const orgOf = (f, id) => f.data.organizations.find(o => o.id === id);

test('policies.list shows the 22 policies in page order, with their status, options and the three the page hides', () => {
  const f = fixture(), list = f.call('keyhollow.policies.list', {organization_id:OFFICE}).policies;
  assert.deepEqual(list.map(p => p.type), [3, 5, 21, 10, 1, 8, 4, 0, 19, 9, 14, 2, 16, 22, 12, 11, 15, 13, 17, 20, 23, 18]);
  assert.deepEqual(list.filter(p => p.status === 'on').map(p => p.name), ['Single organization membership', 'Centralized organization ownership',
    'Manage Send and share', 'Master password requirements', 'Require two-step login', 'Session timeout', 'Default URI match detection']);
  assert.deepEqual(list.filter(p => !p.shown).map(p => p.type), [17, 23, 18]);
  const byType = Object.fromEntries(list.map(p => [p.type, p]));
  assert.deepEqual([byType[2].enabled, byType[2].data.min_length, byType[9].requires, byType[9].data, byType[22].data, byType[22].revision_date],
    [false, 16, 'Single organization membership', {type:'custom', minutes:240, action:'lock'}, {rules_url:'https://fillassist.bitwarden.com'}, null]);
  assert.equal(byType[21].data.who_can_access, 'password');
  // Each row also gives the options a new policy starts with, which the drawer's defaults use.
  assert.deepEqual([byType[9].default_data, byType[22].default_data], [{type:null, minutes:null, action:null}, {rules_url:'https://fillassist.bitwarden.com'}]);
  rejects(f, () => f.call('keyhollow.policies.list', {organization_id:HOME}), 'plan_required', /Enterprise/);
  const teams = onPlan('teams');
  rejects(teams, () => teams.call('keyhollow.policies.list', {organization_id:HOME}), 'plan_required');
  const user = bound('user');
  rejects(user, () => user.call('keyhollow.policies.list', {organization_id:OFFICE}), 'organization_access_denied');
});

test('policy.set checks each policy\'s options as its drawer does', () => {
  // [type, enabled, data, code, message]
  const table = [
    [1, true, {min_length:11}, 'invalid_value', /^Input value must be at least 12\.$/], [1, true, {min_length:129}, 'invalid_value', /not exceed 128/],
    [1, true, {min_complexity:5}, 'invalid_value', /not exceed 4/], [2, true, {min_length:4}, 'invalid_value', /at least 5/],
    [2, true, {override_password_type:'pin'}, 'invalid_value'], [9, true, {type:null}, 'invalid_value', /^Maximum allowed timeout is required\.$/],
    [9, true, {type:'custom', minutes:0}, 'invalid_value', /^Time is invalid\. Change at least one value\.$/],
    [16, true, {uri_match_detection:'regex'}, 'invalid_value', /^Please select a valid URI match detection option\.$/],
    [20, true, {description:' '}, 'invalid_value', /^Enter a description\.$/], [20, true, {header:'x'.repeat(41), description:'Hi'}, 'invalid_value', /header under 40/],
    [20, true, {button_text:'Open', description:'Hi'}, 'invalid_value', /enter a header to create a button/],
    [21, true, {allowed_send_types:[]}, 'invalid_value', /Send types/],
    [21, true, {who_can_access:'email_verification', allowed_domains:'okaforbooks, mail.example'}, 'invalid_value', /^One or more domains are invalid$/],
    [22, true, {rules_url:'http://rules.example'}, 'invalid_value', /valid URL for a custom rule set/],
    [5, true, {enable_individual_items_transfer:true}, 'invalid_value', /My items/], [0, true, {extra:true}, 'invalid_value', /has no option extra/],
    [17, true, {}, 'not_supported', /windows-desktop-autotype/], [18, true, {}, 'not_supported', /on request/], [99, true, {}, 'not_found'],
    [19, true, {}, 'not_allowed_for_status', /claim at least one domain/], [0, true, {}, 'invalid_value', /already has these settings/],
    [14, false, {}, 'invalid_value', /already has these settings/]];
  const f = fixture();
  for (const [type, enabled, data, code, pattern] of table) rejects(f, () => set(f, type, enabled, data), code, pattern);
});

test('policy.set saves a policy, records "Modified policy" and keeps Send\'s policy on with Send turned off', () => {
  const f = fixture(), before = orgOf(f, OFFICE).events.length;
  const banner = set(f, 20, true, {header:' Welcome ', description:' Store client logins in Clients. ', button_text:'Got it', show_after_every_login:true});
  assert.deepEqual([banner.policy.status, banner.policy.data, banner.message], ['on',
    {header:'Welcome', description:'Store client logins in Clients.', button_text:'Got it', show_after_every_login:true}, 'Edited policy Vault banner.']);
  const send = set(f, 21, false).policy;
  assert.deepEqual([send.enabled, send.status, send.data.disable_send, send.data.who_can_access], [true, 'off', true, 'password']);
  assert.deepEqual(set(f, 2, true, {min_length:20}).policy.data.min_length, 20);
  assert.deepEqual(set(f, 9, true, {type:'never', minutes:30}).policy.data, {type:'never', minutes:480, action:'lock'});
  const events = orgOf(f, OFFICE).events.slice(before);
  assert.deepEqual(events.map(e => [e.type, e.policy_type]), [[1700, 20], [1700, 21], [1700, 2], [1700, 9]]);
  assert.equal(f.call('keyhollow.events.list', {organization_id:OFFICE}).events[0].description, 'Modified policy 9.');
  const custom = bound('custom');
  assert.equal(set(custom, 10, true).policy.status, 'on');
});

test('policies that need Single organization membership, and turning it off', () => {
  const noSingle = office(withPolicy(3, null), withPolicy(9, null), withPolicy(16, null));
  rejects(noSingle, () => set(noSingle, 8, true), 'invalid_value',
    /^Turn on the Single organization membership policy because it is required for the Account recovery administration policy\.$/);
  const f = fixture();
  rejects(f, () => set(f, 3, false), 'invalid_value', /^Turn off all of the policies that require the Single organization membership policy\.$/);
  set(f, 16, false);
  rejects(f, () => set(f, 3, false), 'invalid_value', /^Turn off the Session timeout policy because it requires the Single organization membership policy\.$/);
  set(f, 9, false);
  assert.equal(set(f, 3, false).policy.status, 'off');
  // Account recovery keeps automatic enrolment only while it is on.
  assert.equal(set(f, 3, true).policy.status, 'on');
  assert.equal(set(f, 8, true, {auto_enroll_enabled:true}).policy.data.auto_enroll_enabled, true);
  assert.equal(set(f, 8, false).policy.data.auto_enroll_enabled, false);
});

test('turning on two-step login or single organization membership revokes the members who do not meet it', () => {
  const f = onPlan('enterprise'), twoStep = set(f, 0, true, null, HOME);
  assert.deepEqual(twoStep.revoked_member_ids, ['member-3'], 'Ama has no two-step login; Dev has; Rina is the owner; Kwame is only invited');
  const ama = f.data.organizations[0].members.find(m => m.id === 'member-3');
  assert.deepEqual([ama.status, ama.revoked_from, ama.revocation_reason], ['revoked', 'accepted', 2]);
  assert.deepEqual(f.data.organizations[0].events.map(e => [e.type, e.member_id ?? e.policy_type]), [[1700, 0], [1520, 'member-3']]);
  // Dev's account also belongs to the office, which the App reads from his account.
  const g = onPlan('enterprise', s => {
    s.organizations[1].members.push({...s.organizations[0].members[1], id:'member-15', role:'user'});
    s.counters.member = 15;
  });
  assert.deepEqual(set(g, 3, true, null, HOME).revoked_member_ids, ['member-2'], 'the owner is exempt though she belongs to the office too');
  assert.equal(g.data.organizations[0].members[1].revocation_reason, 4);
  // A custom member who manages policies is not exempt: turning the policy on revokes her own seat.
  const custom = bound('custom', s => [3, 9, 16].forEach(t => withPolicy(t, null)(s)));
  assert.deepEqual(set(custom, 3, true).revoked_member_ids, ['member-6']);
  assert.equal(custom.data.organizations[1].members[0].status, 'revoked');
});

test('master password requirements bind every member, owners included, on change_master_password', () => {
  // [policy change, new password, expected error or null]
  const table = [
    [null, 'river-lantern-quiet-2027', /does not meet the policy requirements/], [null, 'RIVER-LANTERN-QUIET-2027', /does not meet the policy requirements/],
    [null, 'River-Lantern-Quiet-Moon', /does not meet the policy requirements/], [null, 'Password2027', /does not meet the policy requirements/],
    [null, 'Rina-Okafor-2027', null], [{min_complexity:4}, 'Rina-Okafor-2027', /does not meet the policy requirements/],
    [{require_special:true}, 'Rina-Okafor-2027', /does not meet the policy requirements/], [{require_special:true}, 'Rina!Okafor-2027', null],
    [{min_length:20}, 'kh-Meadow-ZR6JT3WK8', /^Input must be at least 20 characters long\.$/], ['off', 'river-lantern-quiet-2027', null]];
  for (const [change, password, error] of table) {
    const base = {min_complexity:3, require_upper:true, require_lower:true, require_numbers:true};
    const f = office(change === 'off' ? withPolicy(1, false, base) : withPolicy(1, true, {...base, ...change}));
    const call = () => f.call('keyhollow.account.change_master_password', {current_master_password:MASTER, new_master_password:password});
    if (error) rejects(f, call, 'invalid_value', error);
    else assert.equal(call().message, 'Master password saved', password);
  }
});

test('the password generator policy raises the generator\'s options and can fix the password type', () => {
  const plain = fixture().call('keyhollow.generator.generate', {type:'password'}).value;
  assert.equal(plain.length, 14);
  const f = office(withPolicy(2, true, {min_length:16, min_numbers:2, min_special:1, use_upper:true, use_lower:true, use_numbers:true, use_special:true}));
  for (let i = 0; i < 5; i++) {
    const value = f.call('keyhollow.generator.generate', {type:'password'}).value;
    assert.ok(value.length === 16 && /[A-Z]/.test(value) && /[a-z]/.test(value) && (value.match(/[0-9]/g) || []).length >= 2 && /[!@#$%^&*]/.test(value), value);
  }
  assert.equal(f.data.generator.options.password.length, 14, 'the saved options stay as the user set them');
  // The Generator page reads the raised options and what the policy fixes.
  const shown = f.call('keyhollow.generator.options.get');
  assert.deepEqual([shown.options.password.length, shown.options.password.special, shown.policy.min_length, shown.policy.special, shown.policy.password_type],
    [16, true, 16, true, null]);
  const g = office(withPolicy(2, true, {override_password_type:'passphrase', min_number_words:8, capitalize:true}));
  const phrase = g.call('keyhollow.generator.generate', {type:'password'});
  assert.equal(phrase.type, 'passphrase');
  assert.equal(g.call('keyhollow.generator.options.get').policy.password_type, 'passphrase');
  assert.ok(phrase.value.split('-').length === 8 && phrase.value.split('-').every(w => /^[A-Z]/.test(w)), phrase.value);
  assert.equal(g.call('keyhollow.generator.generate', {type:'username'}).type, 'username');
});

test('the session timeout policy caps the timeout and sets the action for members other than owners', () => {
  const f = bound('user'), timeout = session_timeout => f.call('keyhollow.preferences.set', {session_timeout});
  rejects(f, () => timeout({timeout:'custom', custom:{hours:5, minutes:0}}), 'invalid_value', /^Maximum timeout cannot exceed 4 hour\(s\) and 0 minute\(s\)$/);
  rejects(f, () => timeout({timeout:'on_restart'}), 'invalid_value', /Maximum timeout cannot exceed/);
  rejects(f, () => timeout({action:'logout'}), 'invalid_value', /^This setting is managed by your organization\.$/);
  assert.deepEqual(timeout({timeout:'custom', custom:{hours:3, minutes:30}}).preferences.session_timeout, {timeout:'custom', custom:{hours:3, minutes:30}, action:'lock'});
  assert.equal(timeout({timeout:'240'}).preferences.session_timeout.timeout, '240');
  const stale = bound('user', s => { s.preferences.session_timeout = {timeout:'on_restart', custom:null, action:'lock'}; });
  rejects(stale, () => stale.call('keyhollow.preferences.set', {session_timeout:{action:'lock'}}), 'invalid_value',
    /^Your vault timeout exceeds the restrictions set by your organization\.$/);
  assert.equal(stale.call('keyhollow.preferences.set', {theme:'dark'}).preferences.theme, 'dark', 'other preferences still save');
  const admin = bound('admin');
  rejects(admin, () => admin.call('keyhollow.preferences.set', {session_timeout:{timeout:'on_restart'}}), 'invalid_value', /Maximum timeout/);
  const owner = fixture();
  assert.equal(owner.call('keyhollow.preferences.set', {session_timeout:{timeout:'on_restart', action:'logout'}}).preferences.session_timeout.action, 'logout');
});

test('the default URI match policy replaces the account\'s default for matching', () => {
  const owner = fixture().call('keyhollow.items.match', {url:'https://www.chase.com/'});
  assert.deepEqual([owner.default_match, owner.matches.map(m => m.item.id)], ['domain', ['item-1']]);
  const f = bound('user'), member = f.call('keyhollow.items.match', {url:'https://www.chase.com/'});
  assert.deepEqual([member.default_match, member.matches], ['host', []]);
  assert.deepEqual(f.call('keyhollow.items.match', {url:'https://secure.chase.com/web/auth/dashboard'}).matches.map(m => [m.item.id, m.uris[0].strategy]), [['item-1', 'host']]);
  // A login saved with its own match detection keeps it.
  assert.deepEqual(f.call('keyhollow.items.match', {url:'https://mail.google.com/'}).matches.map(m => m.item.id), ['item-4']);
  rejects(f, () => f.call('keyhollow.items.match', {url:'not a page'}), 'invalid_value');
});

test('centralized organization ownership removes My vault from item creation for members it binds', () => {
  const f = bound('user');
  rejects(f, () => f.call('keyhollow.item.create', {type:'note', name:'Desk notes', notes:'x'}), 'organization_access_denied', /restricted from saving items to your personal vault/);
  rejects(f, () => f.call('keyhollow.item.clone', {id:'item-3'}), 'organization_access_denied', /personal vault/);
  const made = f.call('keyhollow.item.create', {type:'note', name:'Desk notes', notes:'x', organization_id:OFFICE, collection_ids:['collection-6']}).item;
  assert.equal(made.organization_id, OFFICE);
  assert.equal(fixture().call('keyhollow.item.create', {type:'note', name:'Desk notes', notes:'x'}).item.organization_id, null, 'owners are exempt');
});

test('with two-step login required, turning off the last provider revokes the account holder where the policy binds her', () => {
  const withEmail = s => Object.assign(s.account.two_step, {email:{enabled:true, email:'rina.okafor@mail.example', since:'2026-01-01T00:00:00-05:00'},
    recovery_code:'K7QX4MP2ZHN8VR3TWB6YCD9FJL5GSA2E'});
  const off = f => f.call('keyhollow.account.two_step.set', {provider:'email', enabled:false, master_password:MASTER});
  const f = bound('user', withEmail), before = orgOf(f, OFFICE).events.length;
  off(f);
  const me = orgOf(f, OFFICE).members[0];
  assert.deepEqual([me.status, me.revoked_from, me.revocation_reason], ['revoked', 'confirmed', 2]);
  assert.deepEqual(orgOf(f, OFFICE).events.slice(before).map(e => [e.type, e.member_id]), [[1003, 'member-6'], [1520, 'member-6']]);
  assert.equal(orgOf(f, HOME).members[0].status, 'confirmed', 'the household has no such policy');
  const owner = fixture({seed:seedWith(withEmail)});
  off(owner);
  assert.equal(orgOf(owner, OFFICE).members[0].status, 'confirmed', 'owners are exempt');
});
