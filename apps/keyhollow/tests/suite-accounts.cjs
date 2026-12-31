'use strict';
// Several accounts in one seed: the session moves between them, every tool acts for the
// signed-in account, organizations and their items are shared, each member keeps their
// own folder and favourite, emergency access links two accounts, notices reach each
// account's owner, Infra events find their account, and new accounts are created from the
// log in page and from an invitation.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('../src/core/crypto.cjs');
const {fixture, rejects, event, MASTER, DEV_MASTER} = require('./support.cjs');

const RINA = 'rina.okafor@mail.example', DEV = 'dev.patel@mail.example', DEV_KEY = 'JBSWY3DPEHPK3PXPKH4ZTEGBDEJWQYHA';
const login = (f, email, password) => f.call('keyhollow.session.login', {email, master_password:password}).session;
// Logs Dev in through his authenticator app, as his two-step login asks.
function asDev(f) {
  if (f.data.session.status !== 'logged_out') f.call('keyhollow.session.logout');
  login(f, DEV, DEV_MASTER);
  return f.call('keyhollow.session.two_step', {provider:'authenticator', code:crypto.totpCode(DEV_KEY, f.ctx.virtual_now).code}).session;
}
const linkOf = (text, page) => new URL(new RegExp('https://\\S+#/' + page + '\\?\\S+?(?=\\s|$)').exec(text)[0].replace(/\.$/, '').replace('#/', ''));

test('log out and log in as another account of the seed: the session and every tool move to it', () => {
  const f = fixture();
  assert.equal(login(f, RINA, MASTER).status, 'unlocked');
  assert.equal(f.call('keyhollow.account.get').account.email, RINA);
  // The browser holds one session, so another account waits until this one logs out.
  rejects(f, () => login(f, DEV, DEV_MASTER), 'not_allowed_for_status', /Log out first/);
  f.call('keyhollow.session.logout');
  const pending = login(f, DEV, DEV_MASTER);
  assert.deepEqual([pending.status, pending.email, pending.two_step.providers, pending.device.id], ['logged_out', DEV, ['authenticator'], 'device-4']);
  const session = asDev(f);
  assert.deepEqual([session.status, session.email, f.state.session.account_id], ['unlocked', DEV, 'keyhollow-dev']);
  // Dev sees his own items and the shared items his shared folders reach, never Rina's personal vault.
  const ids = f.call('keyhollow.items.list').items.map(i => i.id).sort((a, b) => a.slice(5) - b.slice(5));
  assert.deepEqual(ids, ['item-8', 'item-9', 'item-10', 'item-12', 'item-15', 'item-17', 'item-18']);
  rejects(f, () => f.call('keyhollow.item.get', {id:'item-1'}), 'not_found');
  assert.deepEqual([f.call('keyhollow.account.get').account.email, f.call('keyhollow.folders.list').folders.map(x => x.name)], [DEV, ['Commute']]);
  // His own Admin Console rights: a User of Okafor Family only.
  rejects(f, () => f.call('keyhollow.members.list', {organization_id:'organization-1'}), 'organization_access_denied');
  // Logging out keeps the session's account, so the log in page offers the remembered email and the tools stay with Dev.
  f.call('keyhollow.session.logout');
  assert.deepEqual([f.call('keyhollow.session.get').session.email, f.call('keyhollow.account.get').account.email], [RINA, DEV]);
  assert.equal(login(f, RINA, MASTER).status, 'unlocked');
  assert.equal(f.call('keyhollow.items.list').items.length, 14);
  // A master password belongs to its own account.
  f.call('keyhollow.session.logout');
  rejects(f, () => login(f, DEV, MASTER), 'invalid_master_password', /Invalid master password/);
});

test('organization items are shared, while each member keeps their own folder and favourite', () => {
  const f = fixture();
  asDev(f);
  // Rina keeps Netflix as a favourite; Dev files the shared Xfinity login in his own folder.
  assert.equal(f.call('keyhollow.item.get', {id:'item-10'}).item.favorite, false);
  f.call('keyhollow.item.update', {id:'item-8', folder_id:'folder-4', favorite:true, login:{password:'kh-meadow-T4WQ8ZN2KD-glow'}});
  const state = f.state, record = state.organizations[0].items.find(i => i.id === 'item-8');
  assert.deepEqual([record.folder_id, record.favorite, record.login.password], [null, false, 'kh-meadow-T4WQ8ZN2KD-glow']);
  assert.deepEqual(state.accounts[1].organization_item_settings, [{item_id:'item-8', folder_id:'folder-4', favorite:true}]);
  f.call('keyhollow.session.logout');
  login(f, RINA, MASTER);
  const xfinity = f.call('keyhollow.item.get', {id:'item-8'}).item;
  assert.deepEqual([xfinity.folder_id, xfinity.favorite, xfinity.revisions.at(-1).actor_member_id], [null, false, 'member-2']);
  assert.equal(f.call('keyhollow.item.reveal', {id:'item-8', field:'login.password'}).value, 'kh-meadow-T4WQ8ZN2KD-glow');
  assert.equal(f.call('keyhollow.item.get', {id:'item-10'}).item.favorite, true);
  // Leaving the organization takes Dev's folder choice with it, and the items stay for Rina.
  asDev(f);
  f.call('keyhollow.organization.leave', {organization_id:'organization-1'});
  assert.deepEqual([f.state.accounts[1].organization_item_settings, f.state.organizations[0].items.length, f.data.organizations.length], [[], 5, 0]);
});

test('emergency access between two accounts is one record that each side acts on', () => {
  const f = fixture();
  // Rina's takeover grant to Dev is in his "Designated as emergency contact" section.
  asDev(f);
  const granted = f.call('keyhollow.emergency.list').granted;
  assert.deepEqual(granted.map(g => [g.id, g.email, g.status]), [['emergency-3', RINA, 'recovery_initiated']]);
  rejects(f, () => f.call('keyhollow.emergency.request_access', {id:'emergency-3'}), 'not_allowed_for_status', /already open/);
  f.call('keyhollow.session.logout');
  login(f, RINA, MASTER);
  f.call('keyhollow.emergency.approve', {id:'emergency-3'});
  f.call('keyhollow.session.logout');
  asDev(f);
  const next = 'kh-test-Takeover-Rowhouse-2027';
  assert.match(f.call('keyhollow.emergency.takeover', {id:'emergency-3', new_master_password:next, confirm_new_master_password:next}).message, /Password reset for Rina Okafor/);
  // The takeover changes Rina's account as Bitwarden's server does; she stays the owner of her organizations.
  const rina = f.state.accounts[0].account;
  assert.ok(crypto.verifySecret(next, rina.master_password));
  assert.deepEqual([rina.master_password.hint, f.state.organizations.every(o => o.members.some(m => m.account_id === 'keyhollow-rina'))], [null, true]);
  f.call('keyhollow.session.logout');
  assert.equal(login(f, RINA, next).status, 'unlocked');
  // A grantee who removes the grant removes it from the grantor's list too.
  f.call('keyhollow.session.logout');
  asDev(f);
  f.call('keyhollow.emergency.remove', {id:'emergency-3'});
  assert.equal(f.state.accounts[0].emergency.trusted.some(e => e.id === 'emergency-3'), false);
});

test('inviting an address that has an account reaches it; the signed-in account accepts from the emailed link', () => {
  const f = fixture();
  login(f, RINA, MASTER);
  f.call('keyhollow.member.invite', {organization_id:'organization-2', emails:[DEV, 'new.bookkeeper@okaforbooks.example']});
  const notices = f.state.notices;
  assert.deepEqual(notices.map(n => [n.type, n.to, n.account_id, n.person_id]), [['organization_invitation', DEV, 'keyhollow-dev', 'person-dev'],
    ['organization_invitation', 'new.bookkeeper@okaforbooks.example', null, null]]);
  // The bound person's Mail gets neither; Dev's Mail gets his own invitation.
  assert.equal(f.call('keyhollow.outbound').notices.length, 0);
  assert.equal(f.call('keyhollow.outbound', {person_id:'person-dev'}).notices[0].data.content.title, 'Join Okafor Bookkeeping');
  const link = linkOf(notices[0].text, 'accept-organization'), args = Object.fromEntries(['organization_id', 'member_id', 'token'].map(k => [k, link.searchParams.get(k)]));
  assert.deepEqual(f.call('keyhollow.invitation.get', args).invitation, {organization_id:'organization-2', organization_name:'Okafor Bookkeeping', member_id:'member-15',
    email:DEV, account_exists:true});
  rejects(f, () => f.call('keyhollow.organization.accept', args), 'not_allowed_for_status', /was sent to dev\.patel/);
  rejects(f, () => f.call('keyhollow.invitation.get', {...args, token:'0'.repeat(32)}), 'not_found');
  asDev(f);
  // The office requires two-step login and single organization membership; Dev's account has the first, not the second.
  rejects(f, () => f.call('keyhollow.organization.accept', args), 'not_allowed_for_status', /leave or remove all other organizations/);
  f.call('keyhollow.organization.leave', {organization_id:'organization-1'});
  const accepted = f.call('keyhollow.organization.accept', args);
  assert.deepEqual([accepted.member_status, /once an administrator confirms/.test(accepted.message)], ['accepted', true]);
  const member = f.state.organizations[1].members.find(m => m.id === 'member-15');
  assert.deepEqual([member.status, member.account_id, member.name, member.person_id], ['accepted', 'keyhollow-dev', 'Dev Patel', 'person-dev']);
  rejects(f, () => f.call('keyhollow.invitation.get', args), 'not_found');
  f.call('keyhollow.session.logout');
  login(f, RINA, MASTER);
  f.call('keyhollow.member.confirm', {organization_id:'organization-2', id:'member-15'});
  asDev(f);
  assert.deepEqual(f.call('keyhollow.account.get').account.organizations.map(o => [o.name, o.status]), [['Okafor Bookkeeping', 'confirmed']]);
});

test('create account from the log in page: the emailed link, the master password checks and the first log in', () => {
  const f = fixture(), email = 'nia.brooks@mail.example';
  rejects(f, () => f.call('keyhollow.signup.start', {email:'not-an-email'}), 'invalid_value', /not an email/);
  assert.match(f.call('keyhollow.signup.start', {email, name:'Nia Brooks', receive_marketing:true}).message, /^Check your email/);
  // An address with an account gets the same reply and no email.
  assert.match(f.call('keyhollow.signup.start', {email:DEV}).message, /^Check your email/);
  const sent = f.state.notices;
  assert.deepEqual(sent.map(n => [n.type, n.to, n.account_id, n.person_id]), [['signup_verification', email, null, 'person-rina']]);
  const link = linkOf(sent[0].text, 'finish-signup'), token = link.searchParams.get('token');
  assert.deepEqual([link.searchParams.get('email'), f.state.signups[0].token], [email, token]);
  const finish = args => f.call('keyhollow.signup.finish', {email, token, master_password:'kh-test-Harbor-Lamp-2027', confirm_master_password:'kh-test-Harbor-Lamp-2027', ...args});
  rejects(f, () => finish({token:'0'.repeat(32)}), 'invalid_value', /link has expired/);
  rejects(f, () => finish({master_password:'short-one', confirm_master_password:'short-one'}), 'invalid_value', /at least 12 characters/);
  rejects(f, () => finish({confirm_master_password:'kh-test-Harbor-Lamp-2028'}), 'invalid_value', /confirmation does not match/);
  rejects(f, () => finish({hint:'kh-test-Harbor-Lamp-2027'}), 'invalid_value', /hint cannot be the same/);
  const done = finish({hint:'Harbor lamp'});
  assert.deepEqual([done.account, done.session.status, done.session.email, done.message], [{account_id:'account-1', email, name:'Nia Brooks'}, 'unlocked', email,
    'Your new account has been created!']);
  const rec = f.state.accounts.at(-1);
  assert.deepEqual([rec.owner_person_id, rec.account.devices.map(d => d.type), f.state.signups, f.state.counters.account], [null, ['web_chrome'], [], 1]);
  assert.deepEqual([f.call('keyhollow.items.list').items, f.call('keyhollow.account.get').account.name], [[], 'Nia Brooks']);
  // The new account logs in again with its own master password, and its address cannot be registered twice.
  f.call('keyhollow.session.logout');
  assert.equal(login(f, email, 'kh-test-Harbor-Lamp-2027').status, 'unlocked');
  rejects(f, () => f.call('keyhollow.signup.start', {email:'someone@mail.example'}), 'not_allowed_for_status', /Log out first/);
  // The strength meter of the form counts the address and name, and checks the exposure records when asked.
  assert.equal(f.call('keyhollow.password.strength', {form:'signup', password:'Ama2015!', email, name:'Nia Brooks', check_breaches:true}).exposed_count, 14);
  assert.equal(f.call('keyhollow.password.strength', {form:'signup', password:'niabrooks2027', email, name:'Nia Brooks'}).warning.title, 'Weak master password');
});

test('create account from an invitation: no verification email, then the invitation is accepted and the admin confirms', () => {
  const f = fixture(), email = 'nia.brooks@mail.example';
  login(f, RINA, MASTER);
  const invited = f.call('keyhollow.member.invite', {organization_id:'organization-1', emails:[email], collections:[{collection_id:'collection-2', level:'view'}]}).members[0];
  f.call('keyhollow.session.logout');
  const link = linkOf(f.state.notices.at(-1).text, 'accept-organization');
  assert.equal(link.searchParams.get('existing'), 'false');
  const invitation = {organization_id:'organization-1', member_id:invited.id, token:link.searchParams.get('token')};
  assert.equal(f.call('keyhollow.invitation.get', invitation).invitation.account_exists, false);
  rejects(f, () => f.call('keyhollow.signup.finish', {email:'other@mail.example', invitation, master_password:'kh-test-Harbor-Lamp-2027',
    confirm_master_password:'kh-test-Harbor-Lamp-2027'}), 'invalid_value', /expired/);
  const done = f.call('keyhollow.signup.finish', {email, invitation, master_password:'kh-test-Harbor-Lamp-2027', confirm_master_password:'kh-test-Harbor-Lamp-2027'});
  assert.deepEqual([done.invitation.status, done.session.status, f.state.notices.filter(n => n.type === 'signup_verification').length], ['accepted', 'unlocked', 0]);
  // Until Rina confirms her, Nia sees the organization but none of its items.
  assert.deepEqual([f.call('keyhollow.account.get').account.organizations.map(o => o.status), f.call('keyhollow.items.list').items.length], [['accepted'], 0]);
  f.call('keyhollow.session.logout');
  login(f, RINA, MASTER);
  f.call('keyhollow.member.confirm', {organization_id:'organization-1', id:invited.id});
  f.call('keyhollow.session.logout');
  login(f, email, 'kh-test-Harbor-Lamp-2027');
  assert.deepEqual(f.call('keyhollow.items.list').items.map(i => i.name), ['Netflix']);
});

test('Infra events name their account through the record they act on, or with account_id', () => {
  const f = fixture();
  const invited = event('ev-1', '2026-12-28T10:00:00-05:00', 'keyhollow.emergency.invited', {account_id:'keyhollow-dev', email:'ivan.petrov@mail.example',
    name:'Ivan Petrov', type:'view', wait_days:7});
  f.event(invited);
  const dev = f.view('keyhollow-dev');
  assert.deepEqual(dev.emergency.granted.map(g => [g.id, g.grantor?.email]), [['emergency-11', 'ivan.petrov@mail.example'], ['emergency-3', undefined]]);
  assert.deepEqual(f.state.notices.map(n => [n.type, n.account_id, n.person_id]), [['emergency_invitation', 'keyhollow-dev', 'person-dev']]);
  // Without account_id the event is for the bound account; an unknown account is refused.
  f.event(event('ev-2', '2026-12-28T10:05:00-05:00', 'keyhollow.emergency.invited', {email:'tomas.reyes@mail.example', name:'Tomas Reyes'}));
  assert.equal(f.view('keyhollow-rina').emergency.granted.at(-1).id, 'emergency-12');
  rejects(f, () => f.event(event('ev-3', '2026-12-28T10:10:00-05:00', 'keyhollow.emergency.invited', {account_id:'keyhollow-nobody', email:'x@mail.example'})), 'not_found');
  // A grantor with an account in the seed keeps the record in their own trusted list.
  f.event(event('ev-4', '2026-12-28T10:15:00-05:00', 'keyhollow.emergency.invited', {email:DEV, name:'Dev Patel', type:'takeover', wait_days:2}));
  assert.equal(f.state.accounts[1].emergency.trusted[0].grantee.account_id, 'keyhollow-rina');
  // The bound account's person acts through the tools, never through an event.
  rejects(f, () => f.event(event('ev-5', '2026-12-28T10:20:00-05:00', 'keyhollow.emergency.accepted', {id:'emergency-13'})), 'invalid_value', /through the tools/);
  // An invitee whose address has an account in the seed is linked to it when the event says they accepted.
  login(f, RINA, MASTER);
  f.call('keyhollow.member.invite', {organization_id:'organization-2', emails:[DEV]});
  f.call('keyhollow.session.logout');
  const g = fixture({seed:f.state, now:f.ctx.virtual_now});
  rejects(g, () => g.event(event('ev-6', '2026-12-28T10:30:00-05:00', 'keyhollow.member.accepted', {organization_id:'organization-2', member_id:'member-15'})),
    'not_allowed_for_status', /leave or remove all other organizations/);
});

test('deleting an account removes its memberships and grants and leaves the organizations to the others', () => {
  const f = fixture();
  asDev(f);
  f.call('keyhollow.account.delete', {master_password:DEV_MASTER});
  const state = f.state;
  assert.deepEqual([state.organizations[0].members.some(m => m.id === 'member-2'), state.organizations[0].items.length,
    state.accounts[0].emergency.trusted.some(e => e.id === 'emergency-3'), state.session.status], [false, 5, false, 'logged_out']);
  // The deleted account no longer signs in, and the other account does even while the session still names the deleted one.
  rejects(f, () => login(f, DEV, DEV_MASTER), 'invalid_master_password');
  assert.equal(login(f, RINA, MASTER).status, 'unlocked');
});
