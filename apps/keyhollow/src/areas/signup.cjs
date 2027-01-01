'use strict';
// Creating an account, as the web vault's sign-up pages do, and joining an organization
// from its emailed invitation.
//
// Sign-up starts with the address and a name. The server emails a link that proves the
// address, and the link opens the page that sets the master password and its hint. An
// address that already has an account gets the same reply and no email, so the page never
// tells whether an account exists. An organization invitation proves the address too, so
// creating an account from one goes straight to the master password and then accepts the
// invitation; an administrator confirms the new member afterwards.
//
// No account of the seed holds the address being verified, so its email goes to the bound
// person's Mail: the runtime gives the page and the agent the bound person's identity, so
// the person at the browser asked for it. An account created here belongs to no person of
// the binding, so the notices about it reach nobody in the run.
const {fail} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const notices = require('../core/notices.cjs');
const {validEmail} = require('../core/user.cjs');
const {accountByEmail, sameEmail} = require('../accounts.cjs');
const {invitationToken, signupLink} = require('../core/invitations.cjs');
const strength = require('../strength.cjs');
const {sessionView} = require('./session.cjs');
const {checkMemberPolicies, linkedFields} = require('./organizations.cjs');

const ALPHANUMERIC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
const MIN_MASTER_PASSWORD = 12;
const EXPIRED = 'This link has expired. Please restart registration or try logging in. You may already have an account.';
const NO_INVITATION = 'Unable to accept invitation. Ask an organization admin to send a new invitation.';
const CHECK_EMAIL = 'Check your email. Follow the link in the email sent to the address and continue creating your account.';
const ACCEPTED = 'Invitation accepted. You can access this organization once an administrator confirms your membership. We\'ll send you an email when that happens.';

const loggedOut = data => {
  if (data.session.status !== 'logged_out') fail('not_allowed_for_status', 'You are already logged in. Log out first.');
};
const uuid = random => {
  const hex = random.bytes(16).toString('hex');
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-a' + hex.slice(17, 20) + '-' + hex.slice(20, 32);
};

// A new account as the server creates it, with the web vault's defaults and one device:
// the browser it was created in, which then logs in. The dataset generator builds the
// accounts of a household's other people with it.
function newAccount(data, {account_id, owner_person_id, email, name, master_password, hint, now, time_zone, device}) {
  const deviceId = nextId(data, 'device');
  return {account_id, owner_person_id,
    account:{id:uuid(draw(data, 'account-id')), name, email, email_verified:true, created_at:now, avatar_color:null, culture:'en-US', time_zone,
      master_password:{...crypto.saltedHash(master_password, draw(data, 'master-password-salt')), hint, changed_at:now},
      kdf:{type:'pbkdf2', iterations:600000, memory_mib:null, parallelism:null}, key_rotated_at:null,
      premium:{status:'none', since:null, renews_on:null, canceled_at:null, cancel_reason:null},
      billing:{payment_method:null, credit_cents:0, invoices:[], transactions:[]},
      two_step:{authenticator:{enabled:false, key:null, since:null}, email:{enabled:false, email:null, since:null}, recovery_code:null, pending:null},
      api_key:{client_secret:crypto.randomText(draw(data, 'api-key'), 30, ALPHANUMERIC), rotated_at:now},
      devices:[{id:deviceId, type:device.type, trusted:false, created_at:now, last_activity_at:now, ip_address:device.ip_address}],
      new_device_login_protection:true, security_stamp:crypto.randomText(draw(data, 'security-stamp'), 32, ALPHANUMERIC),
      pending_email_change:null, deleted_at:null},
    session:{device_id:deviceId, two_step_remembered_until:null, auth_requests:[]},
    preferences:{theme:'system', language:'default', website_icons:true, quick_copy:false, default_uri_match:'domain',
      session_timeout:{timeout:'15', custom:null, action:'lock'}},
    domain_rules:{custom:[], excluded_global:[]},
    generator:{options:{type:'password', password:{length:14, uppercase:true, lowercase:true, numbers:true, special:false, min_numbers:1, min_special:0,
      avoid_ambiguous:false}, passphrase:{num_words:3, word_separator:'-', capitalize:false, include_number:false},
    username:{type:'random_word', capitalize:false, include_number:false, email:null, catchall_type:'random', domain:null, service:null}}, history:[]},
    folders:[], items:[], organization_item_settings:[], pinned_shared_folders:[], sends:[], emergency:{trusted:[], granted:[]}};
}
// Trusted contact invitations to this address, made before it had an account, now reach it.
function linkGrants(seed, rec) {
  for (const other of seed.accounts) for (const e of other.emergency.trusted) {
    if (e.grantee.account_id === null && sameEmail(e.grantee.email, rec.account.email)) Object.assign(e.grantee, {account_id:rec.account_id, name:rec.account.name});
  }
}

// The invitation an emailed link names, while it is still open.
function openInvitation(seed, args, message = NO_INVITATION) {
  const org = seed.organizations.find(o => o.id === args?.organization_id), member = org?.members.find(m => m.id === args.member_id);
  if (!member || member.status !== 'invited' || args.token !== invitationToken(seed, member)) fail('not_found', message);
  return {org, member};
}
// The account joins: the member links to it and waits for an administrator to confirm it.
function accept(data, org, member, rec, now) {
  const joined = {...member, status:'accepted', accepted_at:now, ...linkedFields(rec)};
  checkMemberPolicies(data, org, joined, 'accept');
  Object.assign(member, joined);
}

// The checks the master password form makes before it creates the account, with the
// inviting organization's master password requirements when an invitation proves the address.
function checkMasterPassword(args, email, name, rules) {
  const next = args.master_password ?? '', hint = args.hint?.trim() || null;
  const minimum = Math.max(MIN_MASTER_PASSWORD, ...rules.map(r => r.min_length ?? 0));
  if (!next) fail('invalid_value', 'Master password: Input is required.');
  if ([...next].length < minimum) fail('invalid_value', `Master password must be at least ${minimum} characters long.`);
  if (args.confirm_master_password !== next) fail('invalid_value', 'Master password confirmation does not match.');
  if (hint !== null && [...hint].length > 50) fail('invalid_value', 'Master password hint: Input must not exceed 50 characters in length.');
  if (hint === next) fail('invalid_value', 'Your password hint cannot be the same as your password.');
  const score = strength.estimate(next, strength.formInputs(email, name)).score;
  if (rules.some(r => (r.min_complexity ?? 0) > score || (r.require_upper && !/[A-Z]/.test(next)) || (r.require_lower && !/[a-z]/.test(next)) ||
    (r.require_numbers && !/[0-9]/.test(next)) || (r.require_special && !/[!@#$%^&*]/.test(next)))) {
    fail('invalid_value', 'Your new password does not meet the policy requirements.');
  }
  return {next, hint, score};
}

const READS = {
  // The "Join organization" page reads the link before anyone logs in.
  'keyhollow.invitation.get'(ctx, data, args) {
    const {org, member} = openInvitation(data.seed, args, 'This invitation is no longer valid. Ask an organization admin to send a new invitation.');
    return {invitation:{organization_id:org.id, organization_name:org.name, member_id:member.id, email:member.email,
      account_exists:!!accountByEmail(data.seed, member.email)}};
  }
};

const WRITES = {
  'keyhollow.signup.start'(ctx, data, args) {
    loggedOut(data);
    const email = typeof args.email === 'string' ? args.email.trim() : '';
    if (!email) fail('invalid_value', 'Email address: Input is required.');
    if (!validEmail(email)) fail('invalid_value', 'Input is not an email address.');
    const name = typeof args.name === 'string' && args.name.trim() ? args.name.trim() : null;
    if (name !== null && [...name].length > 50) fail('invalid_value', 'Name: Input must not exceed 50 characters in length.');
    const now = ctx.virtual_now, seed = data.seed;
    if (!accountByEmail(seed, email)) {
      // A second request replaces the first, so only the newest link works.
      const token = crypto.randomText(draw(data, 'signup-token'), 32, '0123456789abcdef');
      data.signups = [...data.signups.filter(s => !sameEmail(s.email, email)), {email, name, receive_marketing:!!args.receive_marketing, token, requested_at:now}];
      // Mail's wire schema forbids "@" in object IDs, so the notice names the request by its token, not the address.
      notices.record(data, {type:'signup_verification', at:now, object_type:'signup', object_id:token, ...notices.TEXTS.signup_verification(signupLink(email, token)),
        to:email, account_id:null, person_id:seed.owner_person_id});
    }
    return {email, message:CHECK_EMAIL};
  },
  'keyhollow.signup.finish'(ctx, data, args) {
    loggedOut(data);
    const email = typeof args.email === 'string' ? args.email.trim() : '', now = ctx.virtual_now, seed = data.seed;
    if (!validEmail(email)) fail('invalid_value', 'Input is not an email address.');
    // The emailed link proves the address: a sign-up link, or an organization invitation to it.
    let invitation = null, pending = null;
    if (args.invitation) {
      invitation = openInvitation(seed, args.invitation, EXPIRED);
      if (!sameEmail(invitation.member.email, email)) fail('invalid_value', EXPIRED);
    } else {
      pending = data.signups.find(s => sameEmail(s.email, email));
      if (!pending || pending.token !== args.token) fail('invalid_value', EXPIRED);
    }
    if (accountByEmail(seed, email)) fail('invalid_value', `Email '${email}' is already taken.`);
    const name = pending?.name ?? null;
    const rules = invitation ? invitation.org.policies.filter(p => p.type === 1 && p.enabled).map(p => p.data) : [];
    const {next, hint, score} = checkMasterPassword(args, email, name, rules);
    // The browser that creates the account becomes its first device and logs in.
    const browser = data.account.devices.find(d => d.id === data.session.device_id) ?? {type:'web_chrome', ip_address:'192.0.2.1'};
    const id = nextId(data, 'account');
    const rec = newAccount(data, {account_id:id, owner_person_id:null, email:invitation?.member.email ?? pending.email, name, master_password:next, hint, now,
      time_zone:data.account.time_zone, device:browser});
    seed.accounts.push(rec);
    data.signups = data.signups.filter(s => !sameEmail(s.email, email));
    linkGrants(seed, rec);
    Object.assign(data.session, {account_id:id, status:'unlocked', since:now, challenge:null});
    let joined = null;
    if (invitation) {
      // The account exists either way; a policy that stops the member joining leaves the invitation open.
      try {
        accept(data, invitation.org, invitation.member, rec, now);
        joined = {organization_id:invitation.org.id, status:'accepted', message:ACCEPTED};
      } catch (error) {
        if (error.code !== 'not_allowed_for_status') throw error;
        joined = {organization_id:invitation.org.id, status:'invited', message:error.message};
      }
    }
    return {account:{account_id:id, email:rec.account.email, name}, strength:strength.meter(score), invitation:joined,
      session:sessionView({session:{...data.session, ...rec.session}, account:rec.account}), message:'Your new account has been created!'};
  },
  // A signed-in account accepts an invitation sent to its own address.
  'keyhollow.organization.accept'(ctx, data, args) {
    const {org, member} = openInvitation(data.seed, args), now = ctx.virtual_now;
    if (!sameEmail(member.email, data.account.email)) {
      fail('not_allowed_for_status', `This invitation was sent to ${member.email}. Log in with that account to accept it.`);
    }
    accept(data, org, member, data.scope.rec, now);
    return {organization_id:org.id, member_id:member.id, member_status:'accepted', message:ACCEPTED};
  }
};

function validateShared(data, bad) {
  const emails = data.signups.map(s => s.email.toLowerCase());
  if (new Set(emails).size !== emails.length) bad('A pending sign-up is listed twice.');
  if (data.signups.some(s => accountByEmail(data, s.email))) bad('A pending sign-up names an address that already has an account.');
}
module.exports = {READS, WRITES, validateShared, newAccount, linkGrants, EXPIRED};
