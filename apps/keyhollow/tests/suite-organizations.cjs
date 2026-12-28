'use strict';
// The Admin Console: organization info, members and their statuses, groups, shared
// folders, event logs, the member events, and which plans and roles reach each tool.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, rejects, seedWith, onPlan, freeHousehold, event} = require('./support.cjs');

const HOME = 'organization-1', OFFICE = 'organization-2';
// The office with the account holder in another role; Hannah Kowalski becomes its owner.
const officeAs = (role, permissions = [], edit = () => {}) => fixture({seed:seedWith(s => {
  const org = s.organizations[1], me = org.members[0];
  org.members[1].role = 'owner';
  me.role = role;
  me.permissions = Object.fromEntries(Object.keys(me.permissions).map(p => [p, role === 'custom' && permissions.includes(p)]));
  edit(s, org);
})});
const office = (edit = () => {}) => fixture({seed:seedWith(s => edit(s, s.organizations[1]))});
const manage = id => ({member_id:id, group_id:null, level:'manage'});
const orgOf = (f, id) => f.data.organizations.find(o => o.id === id);
const newEvents = (f, id, before) => orgOf(f, id).events.slice(before).map(e => [e.type, e.member_id ?? e.group_id ?? e.collection_id ?? e.policy_type]);

test('organization.get shows the plan, the role, the Admin Console areas the role reaches and, for owners, Organization info', () => {
  const f = fixture(), o = f.call('keyhollow.organization.get', {organization_id:OFFICE}).organization;
  assert.deepEqual([o.name, o.plan_name, o.seats, o.occupied_seats, o.me.role, o.info.billing_email, o.info.settings.limit_collection_creation],
    ['Okafor Bookkeeping', 'Enterprise', 10, 7, 'owner', 'billing@okaforbooks.example', true]);
  assert.match(o.info.fingerprint_phrase, /^[a-z]+(-[a-z]+){4}$/);
  assert.ok(o.areas.every(a => a.access === 'allowed'));
  const home = f.call('keyhollow.organization.get', {organization_id:HOME}).organization;
  assert.deepEqual(home.areas.filter(a => a.access !== 'allowed').map(a => [a.area, a.access]),
    [['groups', 'plan_required'], ['event_logs', 'plan_required'], ['policies', 'plan_required']]);
  const auditor = officeAs('custom', ['access_event_logs']), view = auditor.call('keyhollow.organization.get', {organization_id:OFFICE}).organization;
  assert.deepEqual([view.info, view.me.permissions, view.areas.filter(a => a.access === 'allowed').map(a => a.area)], [null, ['access_event_logs'], ['event_logs']]);
  const user = officeAs('user');
  rejects(user, () => user.call('keyhollow.organization.get', {organization_id:OFFICE}), 'organization_access_denied', /Access denied/);
  rejects(f, () => f.call('keyhollow.organization.get', {organization_id:'organization-9'}), 'not_found');
});

test('organization.update saves Organization info and the shared folder settings, with one event for each change', () => {
  const f = fixture(), before = orgOf(f, OFFICE).events.length;
  const r = f.call('keyhollow.organization.update', {organization_id:OFFICE, name:' Okafor Books ', billing_email:'accounts@okaforbooks.example',
    settings:{limit_item_deletion:true, limit_collection_creation:false}});
  assert.deepEqual([r.organization.name, r.organization.info.billing_email, r.organization.info.settings.limit_item_deletion, r.message],
    ['Okafor Books', 'accounts@okaforbooks.example', true, 'Organization saved. Updated shared folder management setting']);
  const events = orgOf(f, OFFICE).events.slice(before);
  assert.deepEqual(events.map(e => e.type), [1600, 1614, 1611]);
  const list = f.call('keyhollow.events.list', {organization_id:OFFICE}).events;
  assert.deepEqual(list.slice(0, 3).map(e => e.description), ['Turned off Restrict shared folder creation setting organization-2.',
    'Turned on Restrict item deletion setting organization-2.', 'Edited Okafor Books vault settings.']);
  assert.equal(f.call('keyhollow.organization.update', {organization_id:HOME, settings:{allow_admin_access_all:false}}).message, 'Updated shared folder management setting');
  rejects(f, () => f.call('keyhollow.organization.update', {organization_id:OFFICE, name:'  '}), 'invalid_value', /Input is required/);
  rejects(f, () => f.call('keyhollow.organization.update', {organization_id:OFFICE, name:'x'.repeat(51)}), 'invalid_value', /50 characters/);
  rejects(f, () => f.call('keyhollow.organization.update', {organization_id:OFFICE, billing_email:'accounts'}), 'invalid_value', /not an email/);
  rejects(f, () => f.call('keyhollow.organization.update', {organization_id:OFFICE, name:'Okafor Books'}), 'invalid_value', /changes nothing/);
  const admin = officeAs('admin');
  rejects(admin, () => admin.call('keyhollow.organization.update', {organization_id:OFFICE, name:'Mine'}), 'organization_access_denied');
});

test('organization.leave takes the organization and its items out of the account; the last confirmed owner stays', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.organization.leave', {organization_id:HOME}), 'not_allowed_for_status', /at least one confirmed owner/);
  const g = fixture({seed:seedWith(s => { s.organizations[0].members[1].role = 'owner'; })});
  const r = g.call('keyhollow.organization.leave', {organization_id:HOME});
  assert.deepEqual([r.removed_item_ids, r.message], [['item-8', 'item-9', 'item-10', 'item-12', 'item-15'], 'You left the organization']);
  assert.deepEqual([g.data.organizations.map(o => o.id), g.data.items.some(i => i.organization_id === HOME)], [[OFFICE], false]);
  // A revoked member may still leave.
  const revoked = officeAs('user', [], (s, org) => Object.assign(org.members[0], {status:'revoked', revoked_from:'confirmed', revocation_reason:1,
    revoked_at:'2026-12-01T00:00:00-05:00'}));
  revoked.call('keyhollow.organization.leave', {organization_id:OFFICE});
  assert.deepEqual(revoked.data.organizations.map(o => o.id), [HOME]);
  rejects(f, () => f.call('keyhollow.organization.leave', {organization_id:'organization-9'}), 'not_found');
});

test('members.list follows the status toggle, search, badges, the confirm banner and each status\'s row menu', () => {
  const f = fixture(), list = args => f.call('keyhollow.members.list', {organization_id:HOME, ...args});
  const all = list({});
  assert.deepEqual(all.members.map(m => [m.id, m.status_label, m.role_label, m.actions.join(' ')]), [
    ['member-3', 'Needs confirmation', 'User', 'confirm update revoke remove'], ['member-2', null, 'User', 'update revoke remove'],
    ['member-4', 'Invited', 'User', 'reinvite update revoke remove'], ['member-1', null, 'Owner', 'update']]);
  assert.deepEqual([all.counts, all.seats, all.confirm_banner, all.user_management], [{all:4, invited:1, needs_confirmation:1, revoked:1}, {total:6, occupied:4}, true, true]);
  assert.deepEqual(all.members[1].collections.map(c => [c.name, c.level_label]), [['Household', 'Edit items'], ['Streaming', 'View items, hidden passwords']]);
  const revoked = list({status:'revoked'}).members;
  assert.deepEqual(revoked.map(m => [m.id, m.revocation_reason, m.actions.join(' ')]), [['member-5', 'Revoked by an admin', 'update restore remove']]);
  assert.deepEqual(list({status:'invited'}).members.map(m => m.email), ['kwame.okafor@mail.example']);
  assert.deepEqual(list({status:'needs_confirmation', search:'AMA'}).members.map(m => m.id), ['member-3']);
  assert.deepEqual(list({search:'member-2'}).members.map(m => m.name), ['Dev Patel']);
  const work = f.call('keyhollow.members.list', {organization_id:OFFICE});
  assert.equal(work.confirm_banner, false, 'more than two confirmed members');
  assert.deepEqual(work.members.find(m => m.id === 'member-8').permissions, ['access_event_logs', 'access_reports', 'manage_groups']);
  assert.deepEqual(work.members.find(m => m.id === 'member-10').groups.map(g => g.name), ['Bookkeepers', 'Front desk']);
  assert.deepEqual(work.members.find(m => m.id === 'member-9').actions, ['update', 'event_logs', 'revoke', 'remove']);
  // Account recovery alone gives the reduced page: the "All" view and no row actions.
  const recovery = officeAs('custom', ['manage_reset_password']), reduced = recovery.call('keyhollow.members.list', {organization_id:OFFICE, status:'revoked'});
  assert.deepEqual([reduced.status_filter, reduced.user_management, reduced.members.every(m => !m.actions.length)], ['all', false, true]);
  rejects(f, () => list({status:'staged'}), 'invalid_value');
  // Only a member waiting for confirmation carries the fingerprint phrase the "Confirm user" dialog shows.
  assert.match(all.members[0].fingerprint_phrase, /^[a-z]+(-[a-z]+){4}$/);
  assert.ok(all.members.slice(1).every(m => m.fingerprint_phrase === null));
  assert.equal(list({search:'member-3'}).members[0].fingerprint_phrase, all.members[0].fingerprint_phrase);
  const user = officeAs('user');
  rejects(user, () => user.call('keyhollow.members.list', {organization_id:OFFICE}), 'organization_access_denied', /Access denied/);
});

test('member status transitions follow each status\'s allowed actions', () => {
  // [member, status, action, expected code or the status after, event type]
  const table = [
    ['member-4', 'invited', 'reinvite', 'invited', 1528], ['member-4', 'invited', 'confirm', 'not_allowed_for_status'],
    ['member-4', 'invited', 'revoke', 'revoked', 1511], ['member-4', 'invited', 'restore', 'not_allowed_for_status'], ['member-4', 'invited', 'remove', null, 1503],
    ['member-3', 'accepted', 'reinvite', 'not_allowed_for_status'], ['member-3', 'accepted', 'confirm', 'confirmed', 1501],
    ['member-3', 'accepted', 'revoke', 'revoked', 1511], ['member-3', 'accepted', 'restore', 'not_allowed_for_status'], ['member-3', 'accepted', 'remove', null, 1503],
    ['member-2', 'confirmed', 'reinvite', 'not_allowed_for_status'], ['member-2', 'confirmed', 'confirm', 'not_allowed_for_status'],
    ['member-2', 'confirmed', 'revoke', 'revoked', 1511], ['member-2', 'confirmed', 'restore', 'not_allowed_for_status'], ['member-2', 'confirmed', 'remove', null, 1503],
    ['member-5', 'revoked', 'reinvite', 'not_allowed_for_status'], ['member-5', 'revoked', 'confirm', 'not_allowed_for_status'],
    ['member-5', 'revoked', 'revoke', 'not_allowed_for_status'], ['member-5', 'revoked', 'restore', 'confirmed', 1512], ['member-5', 'revoked', 'remove', null, 1503]];
  for (const [id, status, action, expected, type] of table) {
    const f = onPlan('teams'), call = () => f.call('keyhollow.member.' + action, {organization_id:HOME, id});
    assert.equal(f.data.organizations[0].members.find(m => m.id === id).status, status);
    const listed = f.call('keyhollow.members.list', {organization_id:HOME, status:status === 'revoked' ? 'revoked' : 'all'}).members.find(m => m.id === id).actions;
    if (expected === 'not_allowed_for_status') {
      assert.ok(!listed.includes(action), id + ' ' + action + ' is not in the row menu');
      rejects(f, call, expected);
      continue;
    }
    assert.ok(listed.includes(action), id + ' ' + action + ' is in the row menu');
    call();
    const after = f.data.organizations[0].members.find(m => m.id === id);
    assert.equal(after?.status ?? null, expected, id + ' ' + action);
    assert.deepEqual(f.data.organizations[0].events.map(e => [e.type, e.member_id]), [[type, id]], id + ' ' + action);
  }
});

test('member.invite checks emails, seats, roles, groups and shared folders, and Teams and Enterprise add seats', () => {
  const f = fixture(), invite = (args, org = HOME) => f.call('keyhollow.member.invite', {organization_id:org, ...args});
  rejects(f, () => invite({emails:[' ', '']}), 'invalid_value', /Input is required/);
  rejects(f, () => invite({emails:['nia.okafor@mail.example', 'nia']}), 'invalid_value', /^1 or more emails are invalid$/);
  rejects(f, () => invite({emails:['Tessa.Lindqvist@mail.example']}), 'invalid_value', /belong to revoked members/);
  rejects(f, () => invite({emails:['ama.okafor@mail.example']}), 'invalid_value', /already belongs/);
  rejects(f, () => invite({emails:['a@mail.example', 'b@mail.example', 'c@mail.example']}), 'invalid_value', /^Only 2 seats remain/);
  rejects(f, () => invite({emails:['a@mail.example'], member_role:'custom', permissions:['manage_users']}), 'plan_required', /Enterprise 2020 plan/);
  rejects(f, () => invite({emails:['a@mail.example'], group_ids:['group-1']}), 'plan_required', /Teams and Enterprise/);
  rejects(f, () => invite({emails:['a@mail.example'], member_role:'guest'}), 'invalid_value');
  const r = invite({emails:['nia.okafor@mail.example', 'ama.okafor@mail.example', 'Nia.Okafor@mail.example', 'zoe.okafor@mail.example'],
    collections:[{collection_id:'collection-2', level:'view'}]});
  assert.deepEqual([r.members.map(m => [m.id, m.email, m.status, m.collections.map(c => c.level)]), r.skipped_emails, r.message],
    [[['member-15', 'nia.okafor@mail.example', 'invited', ['view']], ['member-16', 'zoe.okafor@mail.example', 'invited', ['view']]], ['ama.okafor@mail.example'], 'User(s) invited']);
  rejects(f, () => invite({emails:['a@mail.example']}), 'plan_required', /^Seat limit of 6 has been reached\. Upgrade your plan/);
  // Enterprise: custom roles, groups, the batch limit and seats that grow with a prorated charge.
  rejects(f, () => invite({emails:Array.from({length:21}, (_, i) => 'temp' + i + '@okaforbooks.example')}, OFFICE), 'invalid_value', /up to 20 emails/);
  rejects(f, () => invite({emails:['a@okaforbooks.example'], collections:[{collection_id:'collection-1', level:'view'}]}, OFFICE), 'not_found');
  rejects(f, () => invite({emails:['a@okaforbooks.example'], collections:[{collection_id:'collection-3', level:'own'}]}, OFFICE), 'invalid_value');
  const before = orgOf(f, OFFICE).events.length;
  const added = invite({emails:['ana@okaforbooks.example', 'bo@okaforbooks.example', 'cy@okaforbooks.example', 'di@okaforbooks.example'], member_role:'custom',
    permissions:['manage_users'], group_ids:['group-2'], collections:[{collection_id:'collection-3', level:'edit'}]}, OFFICE).members;
  assert.deepEqual([added.length, added[0].permissions, added[0].groups.map(g => g.name), orgOf(f, OFFICE).seats], [4, ['manage_users'], ['Front desk'], 11]);
  assert.deepEqual(orgOf(f, OFFICE).billing.invoices.at(-1), {id:'invoice-5', number:'KH-0005', date:f.ctx.virtual_now, amount_cents:3077, status:'paid',
    description:'Password Manager prorated charge'});
  assert.deepEqual(newEvents(f, OFFICE, before), [[1500, 'member-17'], [1500, 'member-18'], [1500, 'member-19'], [1500, 'member-20']]);
  const capped = office((s, org) => { org.subscription.seat_limit = 10; });
  rejects(capped, () => capped.call('keyhollow.member.invite', {organization_id:OFFICE, emails:Array.from({length:4}, (_, i) => 'x' + i + '@okaforbooks.example')}),
    'not_allowed_for_status', /Seat limit has been reached/);
  // Only owners invite owners; custom members do not manage admins or grant what they lack.
  const admin = officeAs('admin'), custom = officeAs('custom', ['manage_users']);
  rejects(admin, () => admin.call('keyhollow.member.invite', {organization_id:OFFICE, emails:['o@okaforbooks.example'], member_role:'owner'}), 'organization_access_denied', /Only an Owner/);
  rejects(custom, () => custom.call('keyhollow.member.invite', {organization_id:OFFICE, emails:['o@okaforbooks.example'], member_role:'admin'}), 'organization_access_denied', /Admins or Owners/);
  rejects(custom, () => custom.call('keyhollow.member.invite', {organization_id:OFFICE, emails:['o@okaforbooks.example'], member_role:'custom', permissions:['manage_policies']}),
    'organization_access_denied', /same custom permissions/);
  assert.equal(custom.call('keyhollow.member.invite', {organization_id:OFFICE, emails:['o@okaforbooks.example']}).members[0].role, 'user');
  const user = officeAs('user');
  rejects(user, () => user.call('keyhollow.member.invite', {organization_id:OFFICE, emails:['o@okaforbooks.example']}), 'organization_access_denied');
});

test('member.reinvite, confirm, revoke, restore and remove keep owners, seats and policies in check', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.member.reinvite', {organization_id:HOME, id:'member-9'}), 'not_found');
  assert.equal(f.call('keyhollow.member.reinvite', {organization_id:HOME, id:'member-4'}).message, 'kwame.okafor@mail.example reinvited');
  assert.equal(f.call('keyhollow.member.confirm', {organization_id:HOME, id:'member-3'}).message, 'Ama Okafor confirmed.');
  rejects(f, () => f.call('keyhollow.member.revoke', {organization_id:HOME, id:'member-1'}), 'not_allowed_for_status', /^You cannot revoke yourself\.$/);
  rejects(f, () => f.call('keyhollow.member.remove', {organization_id:HOME, id:'member-1'}), 'not_allowed_for_status', /^You cannot remove yourself\.$/);
  const revoked = f.call('keyhollow.member.revoke', {organization_id:HOME, id:'member-2'});
  assert.deepEqual([revoked.member.status, revoked.member.revocation_reason, revoked.message], ['revoked', 'Revoked by an admin', 'Revoked organization access for Dev Patel.']);
  assert.equal(f.call('keyhollow.member.restore', {organization_id:HOME, id:'member-2'}).member.status, 'confirmed');
  // Removing a member keeps the item history but no longer names them.
  assert.equal(f.data.items.find(i => i.id === 'item-8').revisions[1].actor_member_id, 'member-2');
  assert.equal(f.call('keyhollow.member.remove', {organization_id:HOME, id:'member-2'}).message, 'Removed user Dev Patel.');
  const data = f.data, org = data.organizations[0];
  assert.deepEqual([org.members.some(m => m.id === 'member-2'), org.collections.flatMap(c => c.access).some(a => a.member_id === 'member-2'),
    data.items.find(i => i.id === 'item-8').revisions[1].actor_member_id], [false, false, null]);
  // A full Families organization cannot take a restored member.
  const full = fixture({seed:seedWith(s => { s.organizations[0].seats = 4; })});
  rejects(full, () => full.call('keyhollow.member.restore', {organization_id:HOME, id:'member-5'}), 'plan_required', /^Families organizations may have up to 4 members\. Upgrade/);
  const helper = fixture({seed:seedWith(s => { const m = s.organizations[0].members; s.organizations[0].seats = 4; m[0].role = 'admin'; m[1].role = 'owner'; })});
  rejects(helper, () => helper.call('keyhollow.member.restore', {organization_id:HOME, id:'member-5'}), 'plan_required', /Contact your organization owner to upgrade\.$/);
  rejects(helper, () => helper.call('keyhollow.member.revoke', {organization_id:HOME, id:'member-2'}), 'organization_access_denied', /Only an Owner/);
  // The office's revoked members do not meet its two-step login and single organization policies.
  const o = fixture();
  rejects(o, () => o.call('keyhollow.member.restore', {organization_id:OFFICE, id:'member-13'}), 'not_allowed_for_status', /enable two-step login/);
  rejects(o, () => o.call('keyhollow.member.restore', {organization_id:OFFICE, id:'member-14'}), 'not_allowed_for_status', /leave or remove all other organizations/);
  assert.equal(o.call('keyhollow.member.confirm', {organization_id:OFFICE, id:'member-11'}).member.status, 'confirmed');
  const lax = office((s, org) => Object.assign(org.members[5], {two_step_enabled:false}));
  rejects(lax, () => lax.call('keyhollow.member.confirm', {organization_id:OFFICE, id:'member-11'}), 'not_allowed_for_status', /^User does not have two-step login enabled\.$/);
  const elsewhere = office((s, org) => Object.assign(org.members[5], {in_other_organizations:true}));
  rejects(elsewhere, () => elsewhere.call('keyhollow.member.confirm', {organization_id:OFFICE, id:'member-11'}), 'not_allowed_for_status', /Cannot confirm this member/);
  // The last confirmed owner keeps the organization.
  const sole = fixture({seed:seedWith(s => { const m = s.organizations[0].members; m[0].role = 'admin'; m[1].role = 'owner'; })});
  rejects(sole, () => sole.call('keyhollow.member.remove', {organization_id:HOME, id:'member-2'}), 'organization_access_denied', /Only an Owner/);
});

test('member.update changes the role, permissions, groups and shared folders, with the edit and group events', () => {
  const f = fixture(), update = args => f.call('keyhollow.member.update', {organization_id:OFFICE, ...args}), before = orgOf(f, OFFICE).events.length;
  const promoted = update({id:'member-9', member_role:'admin'});
  assert.deepEqual([promoted.member.role, promoted.message], ['admin', 'Edited user Priya Raman.']);
  const custom = update({id:'member-10', member_role:'custom', permissions:['access_reports', 'manage_users'], group_ids:['group-1'],
    collections:[{collection_id:'collection-6', level:'view_hidden'}]}).member;
  assert.deepEqual([custom.permissions, custom.groups.map(g => g.id), custom.collections.map(c => [c.id, c.level])],
    [['access_reports', 'manage_users'], ['group-1'], [['collection-6', 'view_hidden']]]);
  assert.deepEqual(newEvents(f, OFFICE, before), [[1502, 'member-9'], [1502, 'member-10'], [1504, 'member-10']]);
  rejects(f, () => update({id:'member-10', group_ids:['group-1']}), 'invalid_value', /changes nothing/);
  rejects(f, () => update({id:'member-10'}), 'invalid_value', /Give a role/);
  rejects(f, () => update({id:'member-10', permissions:['manage_users'], member_role:'user'}), 'invalid_value', /Only the Custom role/);
  rejects(f, () => update({id:'member-10', permissions:['fly']}), 'invalid_value', /Unknown custom permission/);
  rejects(f, () => update({id:'member-6', member_role:'admin'}), 'not_allowed_for_status', /at least one confirmed owner/);
  rejects(f, () => f.call('keyhollow.member.update', {organization_id:HOME, id:'member-2', member_role:'custom'}), 'plan_required', /Enterprise 2020/);
  // Without "manage all shared folders", an admin may not add themselves to groups or shared folders.
  const admin = officeAs('admin', [], (s, org) => { org.settings.allow_admin_access_all = false; org.collections[1].access[0] = manage('member-7'); });
  rejects(admin, () => admin.call('keyhollow.member.update', {organization_id:OFFICE, id:'member-6', group_ids:['group-1']}), 'organization_access_denied', /add yourself to groups/);
  rejects(admin, () => admin.call('keyhollow.member.update', {organization_id:OFFICE, id:'member-7', member_role:'user'}), 'organization_access_denied', /Only an Owner/);
  rejects(admin, () => admin.call('keyhollow.member.update', {organization_id:OFFICE, id:'member-9', collections:[{collection_id:'collection-4', level:'edit'}]}),
    'organization_access_denied', /shared folders you manage/);
});

test('member events: an invited member accepts and waits for confirmation, and a member leaves', () => {
  const f = fixture();
  f.event(event('accept-1', '2026-12-28T10:00:00-05:00', 'keyhollow.member.accepted', {organization_id:HOME, member_id:'member-4', name:'Kwame Okafor', two_step_enabled:true}));
  const kwame = f.call('keyhollow.members.list', {organization_id:HOME, status:'needs_confirmation'}).members.find(m => m.id === 'member-4');
  assert.deepEqual([kwame.name, kwame.status, kwame.accepted_at, kwame.two_step_enabled, kwame.actions[0]], ['Kwame Okafor', 'accepted', '2026-12-28T10:00:00-05:00', true, 'confirm']);
  assert.equal(f.call('keyhollow.member.confirm', {organization_id:HOME, id:'member-4'}).member.status, 'confirmed');
  const bad = (payload, code, pattern) => rejects(f, () => f.event(event('bad', '2026-12-28T11:00:00-05:00', 'keyhollow.member.accepted', payload)), code, pattern);
  bad({organization_id:HOME, member_id:'member-3'}, 'not_allowed_for_status', /invited member/);
  bad({organization_id:HOME, member_id:'member-1'}, 'invalid_value', /account holder/);
  bad({organization_id:HOME, member_id:'member-99'}, 'not_found');
  bad({organization_id:OFFICE, member_id:'member-12'}, 'not_allowed_for_status', /enable two-step login/);
  bad({organization_id:OFFICE, member_id:'member-12', two_step_enabled:true, in_other_organizations:true}, 'not_allowed_for_status', /leave or remove all other/);
  f.event(event('accept-2', '2026-12-28T11:00:00-05:00', 'keyhollow.member.accepted', {organization_id:OFFICE, member_id:'member-12', two_step_enabled:true}));
  assert.equal(orgOf(f, OFFICE).members.find(m => m.id === 'member-12').status, 'accepted');
  // A member leaves: the office records "User ... left", and the household loses the member's access.
  const before = orgOf(f, OFFICE).events.length;
  f.event(event('left-1', '2026-12-28T12:00:00-05:00', 'keyhollow.member.left', {organization_id:OFFICE, member_id:'member-9'}));
  const left = orgOf(f, OFFICE).events.slice(before);
  assert.deepEqual(left.map(e => [e.type, e.acting_member_id, e.member_id, e.device_type]), [[1516, 'member-9', 'member-9', null]]);
  assert.equal(f.call('keyhollow.events.list', {organization_id:OFFICE}).events[0].description, 'User member-9 left Okafor Bookkeeping vault');
  assert.ok(!orgOf(f, OFFICE).groups.some(g => g.member_ids.includes('member-9')));
  const gone = (payload, code, pattern) => rejects(f, () => f.event(event('bad', '2026-12-28T13:00:00-05:00', 'keyhollow.member.left', payload)), code, pattern);
  const invited = fixture();
  rejects(invited, () => invited.event(event('bad', '2026-12-28T13:00:00-05:00', 'keyhollow.member.left', {organization_id:OFFICE, member_id:'member-12'})),
    'not_allowed_for_status', /has not joined/);
  gone({organization_id:OFFICE, member_id:'member-6'}, 'invalid_value', /account holder/);
  const g = fixture({seed:seedWith(s => { const m = s.organizations[0].members; m[0].role = 'user'; m[1].role = 'owner'; })});
  rejects(g, () => g.event(event('bad', '2026-12-28T13:00:00-05:00', 'keyhollow.member.left', {organization_id:HOME, member_id:'member-2'})),
    'not_allowed_for_status', /at least one confirmed owner/);
});

test('groups: the list, add, edit and delete dialogs on Teams and Enterprise', () => {
  const f = fixture(), groups = f.call('keyhollow.groups.list', {organization_id:OFFICE}).groups;
  assert.deepEqual(groups.map(g => [g.name, g.external_id, g.members.map(m => m.id), g.collections.map(c => [c.name, c.level_label])]), [
    ['Bookkeepers', null, ['member-9', 'member-10', 'member-11'], [['Banking', 'Edit items, hidden passwords'], ['Clients', 'Edit items']]],
    ['Front desk', 'ad-group-frontdesk', ['member-10', 'member-12'], [['Office', 'Edit items']]]]);
  assert.deepEqual(f.call('keyhollow.groups.list', {organization_id:OFFICE, search:'GROUP-2'}).groups.map(g => g.id), ['group-2']);
  const before = orgOf(f, OFFICE).events.length;
  const made = f.call('keyhollow.group.create', {organization_id:OFFICE, name:' Partners ', member_ids:['member-7'], collections:[{collection_id:'collection-5', level:'manage'}]});
  assert.deepEqual([made.group.id, made.group.name, made.group.collections.map(c => c.level), made.message], ['group-3', 'Partners', ['manage'], 'Group created']);
  const edited = f.call('keyhollow.group.update', {organization_id:OFFICE, id:'group-3', name:'Partners and leads', member_ids:['member-8'],
    collections:[{collection_id:'collection-3', level:'view'}]});
  assert.deepEqual([edited.group.members.map(m => m.id), edited.group.collections.map(c => c.name), edited.message], [['member-8'], ['Banking'], 'Group edited']);
  assert.equal(f.call('keyhollow.group.delete', {organization_id:OFFICE, id:'group-3'}).message, 'Deleted group Partners and leads.');
  assert.ok(!orgOf(f, OFFICE).collections.some(c => c.access.some(a => a.group_id === 'group-3')));
  assert.deepEqual(newEvents(f, OFFICE, before), [[1400, 'group-3'], [1504, 'member-7'], [1401, 'group-3'], [1504, 'member-8'], [1504, 'member-7'], [1402, 'group-3']]);
  rejects(f, () => f.call('keyhollow.group.create', {organization_id:OFFICE, name:' '}), 'invalid_value', /Input is required/);
  rejects(f, () => f.call('keyhollow.group.create', {organization_id:OFFICE, name:'x'.repeat(101)}), 'invalid_value', /100 characters/);
  rejects(f, () => f.call('keyhollow.group.create', {organization_id:OFFICE, name:'Temp', member_ids:['member-1']}), 'not_found');
  rejects(f, () => f.call('keyhollow.group.update', {organization_id:OFFICE, id:'group-1', name:'Bookkeepers'}), 'invalid_value', /changes nothing/);
  rejects(f, () => f.call('keyhollow.group.delete', {organization_id:OFFICE, id:'group-3'}), 'not_found');
  rejects(f, () => f.call('keyhollow.groups.list', {organization_id:HOME}), 'plan_required', /Teams and Enterprise/);
  // A custom member with "Manage groups" edits groups; without "manage all" an admin may not join one.
  const custom = officeAs('custom', ['manage_groups']);
  assert.equal(custom.call('keyhollow.group.update', {organization_id:OFFICE, id:'group-2', member_ids:['member-10']}).group.members.length, 1);
  const admin = officeAs('admin', [], (s, org) => { org.settings.allow_admin_access_all = false; });
  rejects(admin, () => admin.call('keyhollow.group.update', {organization_id:OFFICE, id:'group-1', member_ids:['member-6']}), 'organization_access_denied', /add yourself/);
  const user = officeAs('user');
  rejects(user, () => user.call('keyhollow.group.create', {organization_id:OFFICE, name:'Mine'}), 'organization_access_denied');
});

test('shared folders: who sees, creates, edits and deletes them, nesting by name, access rules and the Free limit', () => {
  const f = fixture(), list = (org = OFFICE, g = f) => g.call('keyhollow.collections.list', {organization_id:org});
  const rows = list().collections;
  assert.deepEqual(rows.map(c => [c.name, c.display_name, c.parent]), [['Banking', 'Banking', null], ['Clients', 'Clients', null],
    ['Clients/Payroll', 'Payroll', 'Clients'], ['Office', 'Office', null]]);
  assert.deepEqual(rows[1].access.map(a => [a.name, a.level_label]), [['Bookkeepers', 'Edit items'], ['Rina Okafor', 'Manage'], ['Theo Brandt', 'View items']]);
  assert.equal(list(HOME).collections.find(c => c.name === 'Streaming').items, 1);
  // A plain user sees the folders they reach, directly or through a group, without the access list.
  const user = officeAs('user', [], (s, org) => {
    org.groups[0].member_ids.push('member-6');
    for (const c of org.collections) c.access = c.access.filter(a => a.member_id !== 'member-6');
  });
  const mine = list(OFFICE, user);
  assert.deepEqual([mine.all_shared_folders, mine.can_create, mine.collections.map(c => [c.name, c.access, c.permissions.edit])],
    [false, false, [['Banking', null, false], ['Clients', null, false]]]);
  rejects(user, () => user.call('keyhollow.collection.create', {organization_id:OFFICE, name:'Mine'}), 'organization_access_denied');
  rejects(user, () => user.call('keyhollow.collection.update', {organization_id:OFFICE, id:'collection-3', name:'Bank'}), 'organization_access_denied');
  const before = orgOf(f, OFFICE).events.length;
  const made = f.call('keyhollow.collection.create', {organization_id:OFFICE, name:'Tax 2026', parent:'Clients'});
  assert.deepEqual([made.collection.id, made.collection.name, made.collection.access.map(a => [a.member_id, a.level]), made.message],
    ['collection-7', 'Clients/Tax 2026', [['member-6', 'manage']], 'Shared folder added Clients/Tax 2026.']);
  const moved = f.call('keyhollow.collection.update', {organization_id:OFFICE, id:'collection-7', name:'Tax returns', parent:null,
    access:[{group_id:'group-1', level:'manage'}, {member_id:'member-7', level:'edit'}]});
  assert.deepEqual([moved.collection.name, moved.collection.access.map(a => a.name), moved.message], ['Tax returns', ['Bookkeepers', 'Hannah Kowalski'], 'Edited shared folder Tax returns.']);
  rejects(f, () => f.call('keyhollow.collection.create', {organization_id:OFFICE, name:'A/B'}), 'invalid_value', /^The following characters are not allowed: \/$/);
  rejects(f, () => f.call('keyhollow.collection.create', {organization_id:OFFICE, name:' '}), 'invalid_value', /Input is required/);
  rejects(f, () => f.call('keyhollow.collection.create', {organization_id:OFFICE, name:'Old', parent:'Archive'}), 'not_found');
  rejects(f, () => f.call('keyhollow.collection.update', {organization_id:OFFICE, id:'collection-4', parent:'Clients/Payroll'}), 'invalid_value', /under itself/);
  rejects(f, () => f.call('keyhollow.collection.update', {organization_id:OFFICE, id:'collection-4', access:[{member_id:'member-7', group_id:'group-1', level:'view'}]}), 'invalid_value', /one member or one group/);
  rejects(f, () => f.call('keyhollow.collection.update', {organization_id:OFFICE, id:'collection-4', name:'Clients'}), 'invalid_value', /changes nothing/);
  assert.equal(f.call('keyhollow.collection.delete', {organization_id:OFFICE, id:'collection-7'}).message, 'Deleted shared folder Tax returns.');
  assert.deepEqual(newEvents(f, OFFICE, before), [[1300, 'collection-7'], [1301, 'collection-7'], [1302, 'collection-7']]);
  // Deleting a folder keeps its items.
  const h = fixture();
  h.call('keyhollow.collection.delete', {organization_id:HOME, id:'collection-2'});
  assert.deepEqual(h.data.items.find(i => i.id === 'item-10').collection_ids, []);
  // Without "manage all shared folders", one entry must have Manage.
  const strict = fixture({seed:seedWith(s => { s.organizations[0].settings.allow_admin_access_all = false; })});
  rejects(strict, () => strict.call('keyhollow.collection.create', {organization_id:HOME, name:'Kids', access:[{member_id:'member-2', level:'edit'}]}),
    'invalid_value', /can manage permission/);
  rejects(strict, () => strict.call('keyhollow.collection.create', {organization_id:HOME, name:'Kids', access:[{group_id:'group-1', level:'manage'}]}), 'plan_required');
  // Deletion is restricted to owners and admins in the office, so a manager who is a user may not delete.
  const manager = officeAs('user');
  rejects(manager, () => manager.call('keyhollow.collection.delete', {organization_id:OFFICE, id:'collection-3'}), 'organization_access_denied');
  const free = fixture({seed:seedWith(freeHousehold)});
  rejects(free, () => free.call('keyhollow.collection.create', {organization_id:HOME, name:'Kids'}), 'plan_required', /^Free organizations may have up to 2 shared folders\. Upgrade/);
  // A folder whose parent was deleted keeps that parent's name, as the dialog lists it.
  const orphan = fixture();
  orphan.call('keyhollow.collection.delete', {organization_id:OFFICE, id:'collection-4'});
  assert.equal(orphan.call('keyhollow.collection.update', {organization_id:OFFICE, id:'collection-5', name:'Payroll 2027'}).collection.name, 'Clients/Payroll 2027');
});

test('items.list with include_unassigned lists Unassigned items to owners and admins only; the Password Manager lists never do', () => {
  // Deleting Streaming leaves Netflix (item-10) in no shared folder.
  const unassign = f => { f.call('keyhollow.collection.delete', {organization_id:HOME, id:'collection-2'}); return f; };
  const ids = (f, args) => f.call('keyhollow.items.list', args).items.map(i => i.id);
  const f = unassign(fixture()), inHome = {scope:'organization', organization_id:HOME};
  assert.ok(!ids(f, {}).includes('item-10') && !ids(f, inHome).includes('item-10'));
  assert.ok(!f.call('keyhollow.items.match', {url:'https://www.netflix.com/login'}).matches.length, 'no autofill suggestion either');
  const row = f.call('keyhollow.items.list', {...inHome, include_unassigned:true}).items.find(i => i.id === 'item-10');
  assert.deepEqual([row.collection_ids, row.vault_name], [[], 'Okafor Family']);
  // Unassigned items stay fully editable for those who see them, and reach the trash with include_unassigned too.
  assert.deepEqual(f.call('keyhollow.item.get', {id:'item-10'}).item.permissions, {edit:true, view_password:true, manage:true, delete:true, restore:true, clone:true, assign:true});
  assert.equal(f.call('keyhollow.item.update', {id:'item-10', name:'Netflix (family)'}).message, 'Item saved');
  f.call('keyhollow.item.delete', {id:'item-10'});
  assert.deepEqual([ids(f, {scope:'trash', vaults:[HOME]}).includes('item-10'), ids(f, {scope:'trash', vaults:[HOME], include_unassigned:true}).includes('item-10')], [false, true]);
  // A member with the User role sees no Unassigned item and cannot open one.
  const user = unassign(fixture({seed:seedWith(s => { const m = s.organizations[0].members; m[0].role = 'user'; m[1].role = 'owner'; })}));
  assert.ok(!ids(user, {...inHome, include_unassigned:true}).includes('item-10'));
  rejects(user, () => user.call('keyhollow.item.get', {id:'item-10'}), 'organization_access_denied');
});

test('events.list reads Event logs by date range, 50 at a time, with the member, item and Send filters', () => {
  const f = fixture(), list = args => f.call('keyhollow.events.list', {organization_id:OFFICE, ...args});
  const first = list({});
  assert.deepEqual([first.start, first.end, first.events.length], ['2026-11-28T00:00:00-05:00', '2026-12-28T23:59:59.999-05:00', 50]);
  // $ID$ is the subject's whole ID, because the App's short IDs would merge if cut to 8 characters.
  assert.deepEqual([first.events[0], first.events.find(e => e.type === 1500 && e.member_id === 'member-12')].map(e => [e.description, e.client, e.member_name, e.member_email]), [
    ['Resent invite to user member-12.', 'Web vault - Chrome', 'Rina Okafor', 'rina.okafor@mail.example'],
    ['Invited user member-12.', 'Web vault - Chrome', 'Hannah Kowalski', 'hannah.kowalski@okaforbooks.example']]);
  assert.ok(first.events.every((e, i) => !i || Date.parse(e.at) <= Date.parse(first.events[i - 1].at)), 'newest first');
  const ids = [...first.events.map(e => e.id)];
  for (let token = first.continuation_token; token;) { const page = list({continuation_token:token}); ids.push(...page.events.map(e => e.id)); token = page.continuation_token; }
  const inRange = f.data.organizations[1].events.filter(e => Date.parse(e.at) >= Date.parse(first.start));
  assert.deepEqual(ids.sort(), inRange.map(e => e.id).sort());
  const september = list({start:'2026-09-15T00:00', end:'2026-09-15T23:59'}).events;
  assert.deepEqual(september.filter(e => e.type >= 1500).map(e => e.description), [
    'Modified policy 1.', 'Revoked Okafor Bookkeeping vault access for member-13 for non-compliance with the two-factor login policy.', 'Modified policy 0.',
    'Revoked Okafor Bookkeeping vault access for member-14 for non-compliance with the single organization membership policy.', 'Modified policy 3.']);
  const hannah = list({member_id:'member-7', start:'2026-12-01T00:00', end:'2026-12-31T23:59'}).events;
  assert.ok(hannah.length > 10 && hannah.every(e => e.acting_member_id === 'member-7'));
  assert.deepEqual(list({item_id:'item-1'}).events, []);
  rejects(f, () => list({start:'2026-12-10T00:00', end:'2026-12-01T00:00'}), 'invalid_value', /^Invalid date range\.$/);
  rejects(f, () => list({start:'12/01/2026'}), 'invalid_value', /^Invalid date range\.$/);
  rejects(f, () => list({start:'2025-01-01T00:00', end:'2026-12-01T00:00'}), 'invalid_value', /^Date range must be < 367 days\.$/);
  rejects(f, () => list({continuation_token:'event-1'}), 'invalid_value', /continuation token/);
  rejects(f, () => list({member_id:'member-99'}), 'not_found');
  rejects(f, () => f.call('keyhollow.events.list', {organization_id:HOME}), 'plan_required', /Upgrade to a Teams or Enterprise plan/);
  const auditor = officeAs('custom', ['access_event_logs']);
  assert.equal(auditor.call('keyhollow.events.list', {organization_id:OFFICE}).events.length, 50);
});

test('plan rules: a tool the plan does not include returns plan_required', () => {
  const free = () => fixture({seed:seedWith(freeHousehold)});
  const plans = {free, families:() => fixture(), teams:() => onPlan('teams'), enterprise:() => onPlan('enterprise')};
  // [tool, arguments, the plans that include it]
  const table = [
    ['keyhollow.members.list', {}, ['free', 'families', 'teams', 'enterprise']],
    ['keyhollow.collections.list', {}, ['free', 'families', 'teams', 'enterprise']],
    ['keyhollow.groups.list', {}, ['teams', 'enterprise']],
    ['keyhollow.events.list', {}, ['teams', 'enterprise']],
    ['keyhollow.policies.list', {}, ['enterprise']],
    ['keyhollow.member.invite', {emails:['custom@mail.example'], member_role:'custom', permissions:['access_reports']}, ['enterprise']],
    ['keyhollow.group.create', {name:'Parents'}, ['teams', 'enterprise']]];
  for (const [name, args, included] of table) {
    for (const [plan, make] of Object.entries(plans)) {
      const f = make(), call = () => f.call(name, {organization_id:HOME, ...args});
      if (included.includes(plan)) call(); else rejects(f, call, 'plan_required');
    }
  }
});

test('role rules: owners, admins and custom roles reach what their permissions allow; a plain user is turned away', () => {
  const tools = [['keyhollow.organization.get', {}], ['keyhollow.members.list', {}], ['keyhollow.groups.list', {}], ['keyhollow.events.list', {}],
    ['keyhollow.policies.list', {}], ['keyhollow.billing.get', {}], ['keyhollow.organization.update', {name:'Renamed office'}]];
  // [role, custom permissions, the tools it reaches]
  const table = [
    ['owner', [], tools.map(t => t[0])],
    ['admin', [], ['keyhollow.organization.get', 'keyhollow.members.list', 'keyhollow.groups.list', 'keyhollow.events.list', 'keyhollow.policies.list']],
    ['custom', ['manage_users'], ['keyhollow.organization.get', 'keyhollow.members.list']],
    ['custom', ['manage_groups'], ['keyhollow.organization.get', 'keyhollow.groups.list']],
    ['custom', ['access_event_logs'], ['keyhollow.organization.get', 'keyhollow.events.list']],
    ['custom', ['manage_policies'], ['keyhollow.organization.get', 'keyhollow.policies.list']],
    ['user', [], []]];
  for (const [role, permissions, reached] of table) {
    for (const [name, args] of tools) {
      const f = role === 'owner' ? fixture() : officeAs(role, permissions), call = () => f.call(name, {organization_id:OFFICE, ...args});
      if (reached.includes(name)) call(); else rejects(f, call, 'organization_access_denied', /Access denied/);
    }
  }
});
