'use strict';
// The account, the policy, members and vault access.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith} = require('./support.cjs');
const asMember = seedWith(s => { s.members[0].role = 'member'; });

test('account.get and policy.get describe the bound member and every rule', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.account.get'), {account:{account_id:'keyhollow-rina', member_id:'mem-1', person_id:'person-rina',
    name:'Rina Okafor', role:'organizer', personal_vault_id:'vault-1'}, organization:{id:'org-1', name:'Okafor household',
    time_zone:'America/New_York'}, now:'2026-03-01T09:00:00-05:00'});
  const policy = f.call('keyhollow.policy.get');
  assert.deepEqual(policy.rules.map(r => r.rule), ['time','access_levels','organizer_powers','revealing','weak_passwords','reused_passwords',
    'breach_exposure','former_members','share_links','emergency_access','trash','site_matching','generated_passwords','one_time_codes','activity','statuses']);
  assert.equal(policy.common_passwords.count, 300);
  assert.ok(!JSON.stringify(policy).includes(f.data.organization.generator_seed), 'the generator seed is never returned');
  assert.throws(() => f.call('keyhollow.account.get', {member_id:'mem-2'}), /Input schema/);
  assert.throws(() => f.call('keyhollow.policy.get', {verbose:true}), /Input schema/);
});

test('members.list gives role, status and times', () => {
  const f = fixture(), members = f.call('keyhollow.members.list').members;
  assert.deepEqual(members.map(m => [m.id, m.name, m.role, m.status, m.invited_at, m.joined_at]), [
    ['mem-1', 'Rina Okafor', 'organizer', 'active', null, '2025-01-10T19:00:00-05:00'],
    ['mem-2', 'Dev Patel', 'member', 'active', '2025-01-12T10:00:00-05:00', '2025-01-13T08:30:00-05:00'],
    ['mem-3', 'Sol Reyes', 'member', 'active', '2025-02-28T12:00:00-05:00', '2025-03-01T09:15:00-05:00']]);
  assert.throws(() => f.call('keyhollow.members.list', {status:'active'}), /Input schema/);
});

test('vaults.list shows own levels, every member\'s level, and history only where the member manages', () => {
  const f = fixture(), vaults = f.call('keyhollow.vaults.list').vaults;
  assert.deepEqual(vaults.map(v => [v.id, v.my_level, v.members.length, 'access_history' in v]),
    [['vault-1', 'manage', 1, true], ['vault-2', 'manage', 3, true], ['vault-3', 'none', 1, false]]);
  const member = fixture({seed:asMember});
  assert.deepEqual(member.call('keyhollow.vaults.list').vaults.map(v => v.id), ['vault-1', 'vault-2']);
  assert.throws(() => f.call('keyhollow.vaults.list', {kind:'shared'}), /Input schema/);
});

test('vault.create gives the caller manage and checks role, name and members', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.vault.create', {name:'Work', access:[{member_id:'mem-2', level:'view'}]}),
    {id:'vault-4', name:'Work', members:[{member_id:'mem-1', level:'manage'}, {member_id:'mem-2', level:'view'}]});
  rejects(f, () => f.call('keyhollow.vault.create', {name:'Work'}), 'already_exists');
  rejects(f, () => f.call('keyhollow.vault.create', {name:'Garage', access:[{member_id:'mem-9', level:'view'}]}), 'not_a_member');
  rejects(f, () => f.call('keyhollow.vault.create', {name:'Garage', access:[{member_id:'mem-1', level:'view'}]}), 'invalid_value');
  const member = fixture({seed:asMember});
  rejects(member, () => member.call('keyhollow.vault.create', {name:'Garage'}), 'role_not_allowed');
  const allowed = fixture({seed:seedWith(s => { s.members[0].role = 'member'; s.organization.policy.members_can_create_vaults = true; })});
  assert.equal(allowed.call('keyhollow.vault.create', {name:'Garage'}).id, 'vault-4');
});

test('vault.access.set changes one level, records history and keeps a manager', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.vault.access.set', {vault_id:'vault-2', member_id:'mem-2', level:'manage'}),
    {vault_id:'vault-2', member_id:'mem-2', level:'manage', previous_level:'edit'});
  const history = f.data.vaults[1].access_history.filter(e => e.member_id === 'mem-2');
  assert.deepEqual(history.map(e => [e.level, e.to, e.opened_by, e.closed_by]),
    [['edit', '2026-03-01T09:00:00-05:00', 'seed', 'request:local-1'], ['manage', null, 'request:local-1', null]]);
  // The organizer may set access on a shared vault without an entry of their own.
  assert.equal(f.call('keyhollow.vault.access.set', {vault_id:'vault-3', member_id:'mem-3', level:'view'}).level, 'view');
  rejects(f, () => f.call('keyhollow.vault.access.set', {vault_id:'vault-3', member_id:'mem-2', level:'none'}), 'last_manager');
  rejects(f, () => f.call('keyhollow.vault.access.set', {vault_id:'vault-1', member_id:'mem-2', level:'view'}), 'personal_vault');
  rejects(f, () => f.call('keyhollow.vault.access.set', {vault_id:'vault-2', member_id:'mem-2', level:'manage'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.vault.access.set', {vault_id:'vault-2', member_id:'mem-9', level:'view'}), 'not_found');
  f.call('keyhollow.member.remove', {id:'mem-3'});
  rejects(f, () => f.call('keyhollow.vault.access.set', {vault_id:'vault-2', member_id:'mem-3', level:'view'}), 'not_a_member');
  const member = fixture({seed:asMember});
  rejects(member, () => member.call('keyhollow.vault.access.set', {vault_id:'vault-3', member_id:'mem-3', level:'view'}), 'vault_access_denied');
});

test('member.invite creates an invited member whose entries start on acceptance', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.member.invite', {person_id:'person-kofi', access:[{vault_id:'vault-2', level:'view'}]}),
    {id:'mem-4', member_status:'invited', pending_access:[{vault_id:'vault-2', level:'view'}]});
  assert.equal(f.call('keyhollow.vaults.list').vaults[1].members.length, 3);
  rejects(f, () => f.call('keyhollow.member.invite', {person_id:'person-kofi'}), 'already_member');
  rejects(f, () => f.call('keyhollow.member.invite', {person_id:'person-dev'}), 'already_member');
  rejects(f, () => f.call('keyhollow.member.invite', {person_id:'person-ama', access:[{vault_id:'vault-1', level:'view'}]}), 'personal_vault');
  rejects(f, () => f.call('keyhollow.member.invite', {person_id:'person-nobody'}), 'not_found');
  const member = fixture({seed:asMember});
  rejects(member, () => member.call('keyhollow.member.invite', {person_id:'person-kofi'}), 'role_not_allowed');
});

test('member.remove ends access, revokes the member\'s links and leaves items in place', () => {
  const f = fixture({seed:seedWith(s => { s.links[0].created_by_member_id = 'mem-2'; })});
  // Dev is the only manager of vault-3, so the organizer first takes manage there.
  f.call('keyhollow.vault.access.set', {vault_id:'vault-3', member_id:'mem-1', level:'manage'});
  const result = f.call('keyhollow.member.remove', {id:'mem-2'});
  assert.deepEqual(result, {id:'mem-2', member_status:'removed', removed_at:'2026-03-01T09:00:00-05:00', closed_vault_ids:['vault-2', 'vault-3'],
    revoked_link_ids:['link-1']});
  assert.equal(f.data.items.filter(i => i.vault_id === 'vault-3').length, 1);
  assert.equal(f.call('keyhollow.members.list').members[1].removed_by_member_id, 'mem-1');
  rejects(f, () => f.call('keyhollow.member.remove', {id:'mem-2'}), 'invalid_transition');
  rejects(f, () => f.call('keyhollow.member.remove', {id:'mem-1'}), 'invalid_value');
  rejects(f, () => f.call('keyhollow.member.remove', {id:'mem-9'}), 'not_found');
  const member = fixture({seed:asMember});
  rejects(member, () => member.call('keyhollow.member.remove', {id:'mem-3'}), 'role_not_allowed');
  const sole = fixture();
  rejects(sole, () => sole.call('keyhollow.member.remove', {id:'mem-2'}), 'last_manager');
});
