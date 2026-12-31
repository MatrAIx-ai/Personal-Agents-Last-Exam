'use strict';
// Emergency access: both sections, the wait time, the emergency vault view, takeover
// and the Infra events for the other people involved.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('../src/core/crypto.cjs');
const {fixture, rejects, seedWith, event} = require('./support.cjs');

const NOW = '2026-12-28T09:00:00-05:00';
const DAY = 86400000;
const list = f => f.call('keyhollow.emergency.list');
const rowOf = (f, id) => { const l = list(f); return [...l.trusted, ...l.granted].find(r => r.id === id); };
// Every call is recorded, so the last test can show that each tool of the area ran here.
const exercised = new Set(['keyhollow.emergency.list']);
const call = (f, name, args) => { exercised.add('keyhollow.emergency.' + name); return f.call('keyhollow.emergency.' + name, args); };
// The household's organization on the Free plan and no other organization, so no Premium reaches the account.
const free = () => fixture({seed:seedWith(s => {
  const kept = ['member-1', 'member-2'];
  s.organizations = s.organizations.slice(0, 1);
  const org = s.organizations[0];
  Object.assign(org, {plan:'free', seats:2, subscription:null});
  org.members = org.members.filter(m => kept.includes(m.id));
  for (const c of org.collections) c.access = c.access.filter(a => a.member_id === null || kept.includes(a.member_id));
})});

test('emergency.list shows both sections with statuses, badges and when a pending request opens', () => {
  const l = list(fixture());
  assert.equal(l.premium, true);
  assert.deepEqual(l.trusted.map(r => [r.id, r.email, r.access_level, r.wait_days, r.status, r.badge]), [
    ['emergency-1', 'kofi.mensah@mail.example', 'View', 7, 'confirmed', null],
    ['emergency-3', 'dev.patel@mail.example', 'Takeover', 2, 'recovery_initiated', 'Emergency access initiated'],
    ['emergency-4', 'ama.okafor@mail.example', 'View', 1, 'invited', 'Invited'],
    ['emergency-5', 'nia.brooks@mail.example', 'View', 14, 'accepted', 'Needs confirmation'],
    ['emergency-6', 'marisol.vega@mail.example', 'View', 7, 'recovery_approved', 'Emergency access approved']]);
  assert.deepEqual(l.granted.map(r => [r.id, r.name, r.status]), [['emergency-2', 'Sol Reyes', 'invited'], ['emergency-7', 'Ivan Petrov', 'accepted'],
    ['emergency-8', 'Grace Okafor', 'confirmed'], ['emergency-9', 'Lena Fischer', 'recovery_initiated'], ['emergency-10', 'Omar Haddad', 'recovery_approved']]);
  assert.equal(l.trusted[1].access_opens_at, '2026-12-29T08:00:00-05:00');
  // The fingerprint phrase to compare is shown only for a contact waiting for confirmation.
  assert.deepEqual(l.trusted.map(r => r.fingerprint_phrase !== null), [false, false, false, true, false]);
  assert.match(l.trusted[3].fingerprint_phrase, /^[a-z]+(-[a-z]+){4}$/);
  assert.equal(list(free()).premium, false);
});

test('the wait time ends access at exactly the request time plus its days, for every wait time option', () => {
  for (const wait of [1, 2, 7, 14, 30, 90]) {
    const f = fixture({seed:seedWith(s => { s.emergency.granted[2].wait_days = wait; })});
    call(f, 'request_access', {id:'emergency-8'});
    const opens = Date.parse(NOW) + wait * DAY;
    assert.equal(Date.parse(rowOf(f, 'emergency-8').access_opens_at), opens, 'opens after ' + wait + ' days');
    f.at(new Date(opens - 1).toISOString());
    assert.equal(rowOf(f, 'emergency-8').status, 'recovery_initiated', wait + ' days less a millisecond');
    rejects(f, () => call(f, 'view_vault', {id:'emergency-8'}), 'not_allowed_for_status');
    f.at(new Date(opens).toISOString());
    assert.equal(rowOf(f, 'emergency-8').status, 'recovery_approved', wait + ' days');
    assert.equal(call(f, 'view_vault', {id:'emergency-8'}).items.length, 2);
  }
  // On the grantor's side, a pending request also opens by itself; nothing is stored for it.
  const g = fixture();
  g.at('2026-12-29T07:59:59.999-05:00');
  assert.equal(rowOf(g, 'emergency-3').status, 'recovery_initiated');
  g.at('2026-12-29T08:00:00-05:00');
  assert.deepEqual([rowOf(g, 'emergency-3').status, g.data.emergency.trusted[1].status], ['recovery_approved', 'recovery_initiated']);
  rejects(g, () => call(g, 'approve', {id:'emergency-3'}), 'not_allowed_for_status');
});

test('emergency.invite needs Premium and a new, valid address; the dialog\'s defaults are View and 7 days', () => {
  const f = fixture();
  const out = call(f, 'invite', {email:' theo.grant@mail.example '});
  assert.deepEqual([out.message, out.emergency.id, out.emergency.email, out.emergency.name, out.emergency.type, out.emergency.wait_days, out.emergency.badge],
    ['User(s) invited', 'emergency-11', 'theo.grant@mail.example', null, 'view', 7, 'Invited']);
  assert.deepEqual(call(f, 'invite', {email:'jun.park@mail.example', type:'takeover', wait_days:30}).emergency.access_level, 'Takeover');
  rejects(f, () => call(f, 'invite', {email:''}), 'invalid_value', /Input is required/);
  rejects(f, () => call(f, 'invite', {email:'not-an-address'}), 'invalid_value', /^Input is not an email address\.$/);
  rejects(f, () => call(f, 'invite', {email:'Rina.Okafor@mail.example'}), 'invalid_value', /your own emergency contact/);
  rejects(f, () => call(f, 'invite', {email:'KOFI.mensah@mail.example'}), 'invalid_value', /already one of your trusted/);
  rejects(f, () => call(f, 'invite', {email:'x@mail.example', wait_days:3}), 'invalid_value', /1, 2, 7, 14, 30 or 90/);
  rejects(f, () => call(f, 'invite', {email:'x@mail.example', type:'admin'}), 'invalid_value');
  const g = free();
  rejects(g, () => call(g, 'invite', {email:'theo.grant@mail.example'}), 'plan_required', /Premium/);
});

test('emergency.update, reinvite and confirm follow the trusted contact\'s row menu and dialog', () => {
  const f = fixture();
  const edited = call(f, 'update', {id:'emergency-1', type:'takeover', wait_days:14});
  assert.deepEqual([edited.message, edited.emergency.type, edited.emergency.wait_days], ['Edited user Kofi Mensah.', 'takeover', 14]);
  rejects(f, () => call(f, 'update', {id:'emergency-1'}), 'invalid_value');
  rejects(f, () => call(f, 'update', {id:'emergency-2', wait_days:1}), 'not_found', /Trusted emergency contact/);
  const g = free();
  rejects(g, () => call(g, 'update', {id:'emergency-1', wait_days:1}), 'plan_required');
  assert.equal(call(f, 'reinvite', {id:'emergency-4'}).message, 'ama.okafor@mail.example reinvited');
  rejects(f, () => call(f, 'reinvite', {id:'emergency-1'}), 'not_allowed_for_status');
  const confirmed = call(f, 'confirm', {id:'emergency-5'});
  assert.deepEqual([confirmed.message, confirmed.emergency.status, confirmed.emergency.badge], ['Nia Brooks confirmed.', 'confirmed', null]);
  rejects(f, () => call(f, 'confirm', {id:'emergency-4'}), 'not_allowed_for_status');
});

test('emergency.approve and reject answer a contact\'s request; reject also ends approved access', () => {
  const f = fixture();
  const approved = call(f, 'approve', {id:'emergency-3'});
  assert.deepEqual([approved.message, approved.emergency.status, f.data.emergency.trusted[1].status], ['Emergency access approved', 'recovery_approved', 'recovery_approved']);
  rejects(f, () => call(f, 'approve', {id:'emergency-3'}), 'not_allowed_for_status');
  rejects(f, () => call(f, 'approve', {id:'emergency-1'}), 'not_allowed_for_status');
  for (const id of ['emergency-3', 'emergency-6']) {
    const rejected = call(f, 'reject', {id});
    assert.deepEqual([rejected.message, rejected.emergency.status, rejected.emergency.recovery_initiated_at], ['Emergency access rejected', 'confirmed', null]);
  }
  rejects(f, () => call(f, 'reject', {id:'emergency-1'}), 'not_allowed_for_status', /no emergency access request/);
});

test('emergency.remove takes a record out of either section', () => {
  const f = fixture();
  assert.deepEqual(call(f, 'remove', {id:'emergency-1'}), {id:'emergency-1', message:'Removed user Kofi Mensah.'});
  assert.deepEqual(call(f, 'remove', {id:'emergency-2'}), {id:'emergency-2', message:'Removed user Sol Reyes.'});
  assert.deepEqual([f.data.emergency.trusted.length, f.data.emergency.granted.length], [4, 4]);
  rejects(f, () => call(f, 'remove', {id:'emergency-1'}), 'not_found');
});

test('emergency.accept and request_access: one contact holds at most one open request', () => {
  const f = fixture();
  const accepted = call(f, 'accept', {id:'emergency-2'});
  assert.deepEqual([accepted.emergency.status, accepted.emergency.badge], ['accepted', 'Needs confirmation']);
  assert.match(accepted.message, /^Invitation accepted\. You can access the emergency options/);
  rejects(f, () => call(f, 'accept', {id:'emergency-7'}), 'not_allowed_for_status', /^Unable to accept invitation\. Ask the user to send a new invitation\.$/);
  rejects(f, () => call(f, 'accept', {id:'emergency-1'}), 'not_found');
  const requested = call(f, 'request_access', {id:'emergency-8'});
  assert.deepEqual([requested.message, requested.emergency.status, requested.emergency.recovery_initiated_at, requested.emergency.access_opens_at],
    ['Emergency access requested for Grace Okafor. We\'ll notify you by email when it\'s possible to continue.', 'recovery_initiated', NOW, '2027-01-04T09:00:00-05:00']);
  // A second request while one is pending, or while access is already open, is refused.
  for (const id of ['emergency-8', 'emergency-9', 'emergency-10']) rejects(f, () => call(f, 'request_access', {id}), 'not_allowed_for_status', /already open/);
  f.at('2027-01-04T09:00:00-05:00');
  rejects(f, () => call(f, 'request_access', {id:'emergency-8'}), 'not_allowed_for_status', /already open/);
  rejects(f, () => call(f, 'request_access', {id:'emergency-7'}), 'not_allowed_for_status', /Only a confirmed/);
});

test('emergency.view_vault shows the grantor\'s items read only, once view access is open', () => {
  const f = fixture();
  const vault = call(f, 'view_vault', {id:'emergency-10'});
  assert.deepEqual([vault.grantor, vault.taken_at, vault.items, vault.item], [{name:'Omar Haddad', email:'omar.haddad@mail.example'}, '2026-12-22T09:00:00-05:00',
    [{id:'omar-item-1', type:'login', name:'Netflix', subtitle:'omar.haddad@mail.example'}, {id:'omar-item-2', type:'note', name:'Storage unit', subtitle:null}], null]);
  assert.equal(call(f, 'view_vault', {id:'emergency-10', item_id:'omar-item-1'}).item.login.password, 'kh-dune-P7KQ3XW9TB-reel');
  rejects(f, () => call(f, 'view_vault', {id:'emergency-10', item_id:'omar-item-9'}), 'not_found');
  rejects(f, () => call(f, 'view_vault', {id:'emergency-8'}), 'not_allowed_for_status', /not been approved/);
  rejects(f, () => call(f, 'view_vault', {id:'emergency-9'}), 'not_allowed_for_status', /takeover/);
  rejects(f, () => call(f, 'view_vault', {id:'emergency-6'}), 'not_found');
});

test('emergency.takeover sets the grantor\'s new master password once takeover access is open', () => {
  const f = fixture(), take = args => call(f, 'takeover', {id:'emergency-9', ...args});
  rejects(f, () => take({new_master_password:'harbor-lights-2027', confirm_new_master_password:'harbor-lights-2027'}), 'not_allowed_for_status', /not been approved/);
  f.at('2027-01-01T21:00:00-05:00');
  rejects(f, () => take({new_master_password:'short-pass', confirm_new_master_password:'short-pass'}), 'invalid_value', /^Input must be at least 12 characters long\.$/);
  rejects(f, () => take({new_master_password:'harbor-lights-2027', confirm_new_master_password:'harbor-lights-2028'}), 'invalid_value', /does not match/);
  rejects(f, () => take({new_master_password:'harbor-lights-2027', confirm_new_master_password:''}), 'invalid_value', /required/);
  const out = take({new_master_password:'harbor-lights-2027', confirm_new_master_password:'harbor-lights-2027'});
  assert.equal(out.message, 'Password reset for Lena Fischer. You can now login using the new password.');
  assert.ok(out.strength.score >= 0 && out.strength.label);
  const stored = f.data.emergency.granted[3].takeover;
  assert.equal(stored.at, '2027-01-01T21:00:00-05:00');
  assert.ok(crypto.verifySecret('harbor-lights-2027', stored.master_password) && !JSON.stringify(stored).includes('harbor-lights'));
  rejects(f, () => call(f, 'takeover', {id:'emergency-10', new_master_password:'harbor-lights-2027', confirm_new_master_password:'harbor-lights-2027'}),
    'not_allowed_for_status', /viewing the vault/);
});

test('keyhollow.emergency.invited adds a grant to "Designated as emergency contact" and emails the account holder', () => {
  const f = fixture();
  f.event(event('ev-1', '2026-12-28T10:00:00-05:00', 'keyhollow.emergency.invited', {email:'theo.grant@mail.example', name:'Theo Grant', type:'takeover', wait_days:14}));
  const g = f.data.emergency.granted.at(-1);
  assert.deepEqual([g.id, g.grantor, g.type, g.wait_days, g.status, g.created_at], ['emergency-11', {name:'Theo Grant', email:'theo.grant@mail.example'}, 'takeover', 14,
    'invited', '2026-12-28T10:00:00-05:00']);
  const notice = f.data.notices.at(-1);
  assert.deepEqual([notice.type, notice.object_type, notice.object_id, notice.title], ['emergency_invitation', 'emergency', 'emergency-11', 'Emergency access invitation']);
  assert.match(notice.text, /^Theo Grant has invited you to become an emergency contact\./);
  const cloud = f.call('keyhollow.outbound').notices.at(-1);
  assert.deepEqual(cloud.data.source_object, {app_id:'keyhollow', account_id:'keyhollow-rina', object_type:'emergency', object_id:'emergency-11'});
  // Defaults follow the invitation dialog.
  f.event(event('ev-2', '2026-12-28T10:05:00-05:00', 'keyhollow.emergency.invited', {email:'jun.park@mail.example'}));
  assert.deepEqual([f.data.emergency.granted.at(-1).type, f.data.emergency.granted.at(-1).wait_days], ['view', 7]);
  rejects(f, () => f.event(event('ev-3', '2026-12-28T10:10:00-05:00', 'keyhollow.emergency.invited', {email:'SOL.REYES@mail.example'})), 'invalid_value', /already designated/);
  rejects(f, () => f.event(event('ev-4', '2026-12-28T10:10:00-05:00', 'keyhollow.emergency.invited', {email:'rina.okafor@mail.example'})), 'invalid_value');
});

test('keyhollow.emergency.accepted moves an invited trusted contact to "Needs confirmation"', () => {
  const f = fixture();
  f.event(event('ev-1', '2026-12-28T10:00:00-05:00', 'keyhollow.emergency.accepted', {id:'emergency-4', name:'Ama Okafor'}));
  assert.deepEqual(f.data.emergency.trusted[2].grantee, {account_id:null, name:'Ama Okafor', email:'ama.okafor@mail.example'});
  assert.equal(rowOf(f, 'emergency-4').badge, 'Needs confirmation');
  rejects(f, () => f.event(event('ev-2', '2026-12-28T10:01:00-05:00', 'keyhollow.emergency.accepted', {id:'emergency-1'})), 'not_allowed_for_status');
  rejects(f, () => f.event(event('ev-3', '2026-12-28T10:01:00-05:00', 'keyhollow.emergency.accepted', {id:'emergency-2'})), 'not_found');
});

test('keyhollow.emergency.recovery_initiated starts a trusted contact\'s request once, and emails the account holder', () => {
  const f = fixture();
  f.event(event('ev-1', '2026-12-28T10:00:00-05:00', 'keyhollow.emergency.recovery_initiated', {id:'emergency-1'}));
  const kofi = f.data.emergency.trusted[0];
  assert.deepEqual([kofi.status, kofi.recovery_initiated_at, kofi.last_notification_at], ['recovery_initiated', '2026-12-28T10:00:00-05:00', '2026-12-28T10:00:00-05:00']);
  const notice = f.data.notices.at(-1);
  assert.deepEqual([notice.type, notice.object_id, notice.title], ['emergency_recovery_initiated', 'emergency-1', 'Emergency access initiated']);
  assert.equal(notice.text, 'Kofi Mensah has initiated an emergency request to view your account. You can log in to approve or reject this request. ' +
    'If you do nothing, the request will be approved automatically after 7 day(s).');
  // The reviewer's case: a contact with a pending or approved request cannot ask again.
  for (const id of ['emergency-1', 'emergency-3', 'emergency-6']) {
    rejects(f, () => f.event(event('ev-' + id, '2026-12-28T10:05:00-05:00', 'keyhollow.emergency.recovery_initiated', {id})), 'not_allowed_for_status', /already open/);
  }
  rejects(f, () => f.event(event('ev-5', '2026-12-28T10:05:00-05:00', 'keyhollow.emergency.recovery_initiated', {id:'emergency-5'})), 'not_allowed_for_status', /Only a confirmed/);
  rejects(f, () => f.event(event('ev-6', '2026-12-28T10:05:00-05:00', 'keyhollow.emergency.recovery_initiated', {id:'emergency-8'})), 'not_found');
  assert.equal(f.data.notices.length, 1);
  // After a rejection the contact may ask again.
  call(f, 'reject', {id:'emergency-1'});
  f.event(event('ev-7', '2026-12-28T11:00:00-05:00', 'keyhollow.emergency.recovery_initiated', {id:'emergency-1'}));
  assert.equal(f.data.emergency.trusted[0].status, 'recovery_initiated');
});

test('the Automatic user confirmation policy removes emergency access for members it binds', () => {
  const bound = role => fixture({seed:seedWith(s => {
    const org = s.organizations[0];
    org.plan = 'enterprise';
    org.members[0].role = role;
    org.members[1].role = 'owner';
    org.policies = [3, 18].map(type => ({type, enabled:true, data:{}, revision_date:'2026-12-01T09:00:00-05:00'}));
  })});
  const f = bound('user');
  rejects(f, () => list(f), 'not_allowed_for_status', /Automatic user confirmation/);
  rejects(f, () => call(f, 'request_access', {id:'emergency-8'}), 'not_allowed_for_status', /Automatic user confirmation/);
  assert.equal(list(bound('admin')).trusted.length, 5);
});

test('validateSeed keeps one record per person and a vault only on view grants', () => {
  const {invalidSeed} = require('./support.cjs');
  invalidSeed(s => { s.emergency.granted[1].grantor.email = 'sol.reyes@mail.example'; }, /grantor is listed twice/);
  invalidSeed(s => { s.emergency.granted[0].takeover = null; s.emergency.granted[2].takeover = {at:'2026-12-27T00:00:00-05:00', master_password:{salt:'a', hash:'b'}}; },
    /takeover it could not make/);
  invalidSeed(s => { s.emergency.granted[3].vault_snapshot = {taken_at:'2026-12-27T00:00:00-05:00', items:[]}; }, /only view access/);
});

test('emergency: each of the twelve tools ran in this suite', () => {
  for (const name of ['keyhollow.emergency.list', 'keyhollow.emergency.invite', 'keyhollow.emergency.update', 'keyhollow.emergency.reinvite', 'keyhollow.emergency.confirm', 'keyhollow.emergency.remove', 'keyhollow.emergency.approve', 'keyhollow.emergency.reject', 'keyhollow.emergency.accept', 'keyhollow.emergency.request_access', 'keyhollow.emergency.view_vault', 'keyhollow.emergency.takeover']) assert.ok(exercised.has(name), name);
});
