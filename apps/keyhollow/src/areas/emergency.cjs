'use strict';
// Emergency access, both sections of the page. In "Trusted emergency contacts" the
// account holder is the grantor; in "Designated as emergency contact" the grantee.
// Access opens when the grantor approves, or when the wait time has passed since the
// request. The second is worked out from the current time, so nothing has to be
// stored when the wait ends.
//
// A record between two accounts of the seed is stored once, in the grantor's trusted
// list, with the grantee's account_id; the grantee's view lists it among its grants (see
// src/accounts.cjs), and each side acts on it with its own tools. A grant from someone
// outside the seed stays in the grantee's account and holds a copy of what the grantor's
// vault shows.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const notices = require('../core/notices.cjs');
const {needPremium, premiumSource} = require('../core/plans.cjs');
const {policyEnabled} = require('../core/policies.cjs');
const {validEmail} = require('../core/user.cjs');
const {subtitle, contentOf} = require('../core/items.cjs');
const {accountByEmail, findAccount, sameEmail} = require('../accounts.cjs');
const {dropMember} = require('../core/members.cjs');
const strength = require('../strength.cjs');
const time = require('../time.cjs');

const ms = Date.parse;
const DAY = 86400000;
const TYPES = ['view', 'takeover'];
const WAIT_DAYS = [1, 2, 7, 14, 30, 90];
const STATUSES = ['invited', 'accepted', 'confirmed', 'recovery_initiated', 'recovery_approved'];
const OPEN = ['recovery_initiated', 'recovery_approved'];
const BADGES = {invited:'Invited', accepted:'Needs confirmation', confirmed:null, recovery_initiated:'Emergency access initiated',
  recovery_approved:'Emergency access approved'};
const AUTOMATIC_USER_CONFIRMATION = 18;
const MIN_MASTER_PASSWORD = 12;

// The wait counts whole days from the request, as the server's timeout job does.
const opensAt = e => e.recovery_initiated_at === null ? null : ms(e.recovery_initiated_at) + e.wait_days * DAY;
const statusOf = (e, now) => e.status === 'recovery_initiated' && ms(now) >= opensAt(e) ? 'recovery_approved' : e.status;
// A grant from another account of the seed: the grantor's trusted record, seen by the grantee.
const grantorAccount = (data, e) => data.scope.linked.has(e) ? findAccount(data.seed, data.scope.linked.get(e)) : null;
// The other person of a record, as the account holder sees it.
function personOf(data, e) {
  if (data.emergency.trusted.includes(e)) return e.grantee;
  const grantor = grantorAccount(data, e);
  return grantor ? {name:grantor.account.name, email:grantor.account.email} : e.grantor;
}
const who = (data, e) => personOf(data, e).name || personOf(data, e).email;
const fingerprint = (data, e) => crypto.fingerprintPhrase('emergency:' + e.id + ':' + personOf(data, e).email.toLowerCase());
// The account of a contact in the seed, for the notices the server would email them.
function noticeTo(data, account, fields) {
  notices.record(data, {...fields, to:account.account.email, account_id:account.account_id, person_id:account.owner_person_id});
}

function row(data, e, now) {
  const person = personOf(data, e), status = statusOf(e, now);
  return {id:e.id, email:person.email, name:person.name, type:e.type, access_level:e.type === 'view' ? 'View' : 'Takeover', wait_days:e.wait_days,
    status, badge:BADGES[status], created_at:e.created_at, recovery_initiated_at:e.recovery_initiated_at,
    access_opens_at:e.recovery_initiated_at === null ? null : time.iso(opensAt(e), data.account.time_zone),
    fingerprint_phrase:data.emergency.trusted.includes(e) && status === 'accepted' ? fingerprint(data, e) : null};
}
// The page and its tools are gone while an Automatic user confirmation policy binds the account holder.
function needPage(data) {
  if (policyEnabled(data, AUTOMATIC_USER_CONFIRMATION)) {
    fail('not_allowed_for_status', 'Emergency access is not available, because the Automatic user confirmation policy of one of your organizations removes it.');
  }
}
function findIn(data, section, id) {
  const e = data.emergency[section].find(r => r.id === id);
  if (!e) fail('not_found', (section === 'trusted' ? 'Trusted emergency contact ' : 'Emergency access granted to you ') + id + ' does not exist.');
  return e;
}
function needStatus(e, now, allowed, message) {
  if (!allowed.includes(statusOf(e, now))) fail('not_allowed_for_status', message);
}
function accessOptions(args, current) {
  const type = args.type ?? current.type, wait = args.wait_days ?? current.wait_days;
  if (!TYPES.includes(type)) fail('invalid_value', 'User access is view or takeover.');
  if (!WAIT_DAYS.includes(wait)) fail('invalid_value', 'Wait time is 1, 2, 7, 14, 30 or 90 days.');
  return {type, wait_days:wait};
}
// One contact holds at most one open request, so a second one while access is open is refused.
function startRecovery(data, e, now) {
  const status = statusOf(e, now);
  if (OPEN.includes(status)) fail('not_allowed_for_status', 'An emergency access request is already open for ' + who(data, e) + '.');
  if (status !== 'confirmed') fail('not_allowed_for_status', 'Only a confirmed emergency contact can request access.');
  Object.assign(e, {status:'recovery_initiated', recovery_initiated_at:now, last_notification_at:now});
}

const READS = {
  'keyhollow.emergency.list'(ctx, data) {
    needPage(data);
    const now = ctx.virtual_now;
    return {premium:!!premiumSource(data, now), trusted:data.emergency.trusted.map(e => row(data, e, now)),
      granted:data.emergency.granted.map(e => row(data, e, now))};
  },
  'keyhollow.emergency.view_vault'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'granted', args.id);
    if (e.type !== 'view') fail('not_allowed_for_status', 'This emergency access is for a takeover, not for viewing the vault.');
    needStatus(e, ctx.virtual_now, ['recovery_approved'], 'Emergency access to ' + who(data, e) + '\'s vault has not been approved yet.');
    const grantor = grantorAccount(data, e);
    // A grantor in the seed shows their own vault as it is now, as the server reads it; one
    // outside the seed shows the copy the grant holds.
    const items = grantor ? grantor.items.filter(i => !i.deleted_at).map(i => ({id:i.id, type:i.type, ...contentOf(i)})) : e.vault_snapshot?.items ?? [];
    let item = null;
    if (args.item_id !== undefined) {
      item = items.find(i => i.id === args.item_id);
      if (!item) fail('not_found', 'Item ' + args.item_id + ' is not in ' + who(data, e) + '\'s vault.');
    }
    return {grantor:copy(personOf(data, e)), taken_at:grantor ? null : e.vault_snapshot?.taken_at ?? null,
      items:items.map(i => ({id:i.id, type:i.type, name:i.name, subtitle:subtitle(i)})), item:item && copy(item)};
  }
};

const WRITES = {
  'keyhollow.emergency.invite'(ctx, data, args) {
    needPage(data);
    const now = ctx.virtual_now, email = typeof args.email === 'string' ? args.email.trim() : '';
    needPremium(data, now);
    if (!email) fail('invalid_value', 'Email: Input is required.');
    if (!validEmail(email)) fail('invalid_value', 'Input is not an email address.');
    if (sameEmail(email, data.account.email)) fail('invalid_value', 'You cannot be your own emergency contact.');
    if (data.emergency.trusted.some(t => sameEmail(t.grantee.email, email))) fail('invalid_value', email + ' is already one of your trusted emergency contacts.');
    // An address with an account in the seed reaches that account, which sees the invitation at once.
    const contact = accountByEmail(data.seed, email);
    const e = {id:nextId(data, 'emergency'), grantee:{account_id:contact?.account_id ?? null, name:contact?.account.name ?? null, email:contact?.account.email ?? email},
      ...accessOptions(args, {type:'view', wait_days:7}), status:'invited', created_at:now, recovery_initiated_at:null, last_notification_at:null};
    data.emergency.trusted.push(e);
    if (contact) noticeTo(data, contact, {type:'emergency_invitation', at:now, object_type:'emergency', object_id:e.id,
      ...notices.TEXTS.emergency_invitation(data.account.name || data.account.email)});
    return {emergency:row(data, e, now), message:'User(s) invited'};
  },
  'keyhollow.emergency.update'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'trusted', args.id);
    needPremium(data, ctx.virtual_now);
    if (args.type === undefined && args.wait_days === undefined) fail('invalid_value', 'Give the user access or the wait time to change.');
    Object.assign(e, accessOptions(args, e));
    return {emergency:row(data, e, ctx.virtual_now), message:'Edited user ' + who(data, e) + '.'};
  },
  'keyhollow.emergency.reinvite'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'trusted', args.id);
    needStatus(e, ctx.virtual_now, ['invited'], 'Only a contact who has not accepted yet can be invited again.');
    return {emergency:row(data, e, ctx.virtual_now), message:e.grantee.email + ' reinvited'};
  },
  'keyhollow.emergency.confirm'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'trusted', args.id);
    needStatus(e, ctx.virtual_now, ['accepted'], 'Only a contact who has accepted the invitation can be confirmed.');
    e.status = 'confirmed';
    return {emergency:row(data, e, ctx.virtual_now), message:who(data, e) + ' confirmed.'};
  },
  'keyhollow.emergency.remove'(ctx, data, args) {
    needPage(data);
    const section = data.emergency.trusted.some(t => t.id === args.id) ? 'trusted' : 'granted', e = findIn(data, section, args.id);
    const message = 'Removed user ' + who(data, e) + '.';
    // A grant from another account leaves the grantor's list when the view is stored.
    data.emergency[section] = data.emergency[section].filter(r => r !== e);
    return {id:e.id, message};
  },
  'keyhollow.emergency.approve'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'trusted', args.id);
    needStatus(e, ctx.virtual_now, ['recovery_initiated'], 'Only a pending emergency access request can be approved.');
    e.status = 'recovery_approved';
    return {emergency:row(data, e, ctx.virtual_now), message:'Emergency access approved'};
  },
  'keyhollow.emergency.reject'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'trusted', args.id);
    needStatus(e, ctx.virtual_now, OPEN, 'There is no emergency access request to reject.');
    Object.assign(e, {status:'confirmed', recovery_initiated_at:null});
    return {emergency:row(data, e, ctx.virtual_now), message:'Emergency access rejected'};
  },
  'keyhollow.emergency.accept'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'granted', args.id);
    needStatus(e, ctx.virtual_now, ['invited'], 'Unable to accept invitation. Ask the user to send a new invitation.');
    e.status = 'accepted';
    return {emergency:row(data, e, ctx.virtual_now),
      message:'Invitation accepted. You can access the emergency options for this user after your identity has been confirmed. We\'ll send you an email when that happens.'};
  },
  'keyhollow.emergency.request_access'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'granted', args.id), now = ctx.virtual_now;
    startRecovery(data, e, now);
    const grantor = grantorAccount(data, e);
    if (grantor) noticeTo(data, grantor, {type:'emergency_recovery_initiated', at:now, object_type:'emergency', object_id:e.id,
      ...notices.TEXTS.emergency_recovery_initiated(data.account.name || data.account.email, e.type === 'view' ? 'view' : 'take over', e.wait_days)});
    return {emergency:row(data, e, ctx.virtual_now),
      message:'Emergency access requested for ' + who(data, e) + '. We\'ll notify you by email when it\'s possible to continue.'};
  },
  'keyhollow.emergency.takeover'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'granted', args.id), now = ctx.virtual_now;
    if (e.type !== 'takeover') fail('not_allowed_for_status', 'This emergency access is for viewing the vault, not for a takeover.');
    needStatus(e, now, ['recovery_approved'], 'Takeover of ' + who(data, e) + '\'s account has not been approved yet.');
    const next = args.new_master_password;
    if (!next || !args.confirm_new_master_password) fail('invalid_value', 'Input is required.');
    if ([...next].length < MIN_MASTER_PASSWORD) fail('invalid_value', `Input must be at least ${MIN_MASTER_PASSWORD} characters long.`);
    if (args.confirm_new_master_password !== next) fail('invalid_value', 'Master password confirmation does not match.');
    const hash = crypto.saltedHash(next, draw(data, 'takeover-password')), grantor = grantorAccount(data, e), person = personOf(data, e);
    if (grantor) takeOver(data, grantor, hash, now);
    else e.takeover = {at:now, master_password:hash};
    return {strength:strength.meter(strength.estimate(next, strength.formInputs(person.email, person.name)).score),
      message:'Password reset for ' + who(data, e) + '. You can now login using the new password.'};
  }
};

// A takeover of a grantor in the seed, as Bitwarden's server makes it: the grantee's new
// master password replaces the grantor's, two-step login is turned off so that it cannot
// block the log in, the grantor leaves every organization they do not own, and the
// grantor's sessions end.
function takeOver(data, grantor, hash, now) {
  const a = grantor.account;
  a.master_password = {...hash, hint:null, changed_at:now};
  Object.assign(a.two_step, {authenticator:{enabled:false, key:null, since:null}, email:{enabled:false, email:null, since:null}, pending:null});
  a.security_stamp = crypto.randomText(draw(data, 'security-stamp'), 32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789');
  for (const org of data.seed.organizations) {
    const m = org.members.find(x => x.account_id === grantor.account_id);
    if (m && m.role !== 'owner') dropMember({items:org.items}, org, m);
  }
  if (data.session.account_id === grantor.account_id) Object.assign(data.session, {status:'logged_out', since:now, challenge:null});
}

// Contacts act on their own devices; Infra's events stand for them. The bound account's
// person is the one the Task follows, so they act through the tools.
function outsideContact(data, e) {
  if (e.grantee.account_id !== null && e.grantee.account_id === data.seed.account_id) fail('invalid_value', 'The account holder acts through the tools, not through an event.');
}
const EVENTS = {
  // Someone names the account holder as their emergency contact. A grantor with an account
  // in the seed keeps the record in their own trusted list.
  'keyhollow.emergency.invited'(ctx, data, p, at) {
    if (sameEmail(p.email, data.account.email)) fail('invalid_value', 'The account holder cannot be their own emergency contact.');
    if (data.emergency.granted.some(g => sameEmail(personOf(data, g).email, p.email))) fail('invalid_value', p.email + ' has already designated the account holder.');
    const grantor = accountByEmail(data.seed, p.email), options = accessOptions(p, {type:'view', wait_days:7});
    if (grantor?.account_id === data.seed.account_id) fail('invalid_value', 'The account holder acts through the tools, not through an event.');
    let e;
    if (grantor) {
      e = {id:nextId(data, 'emergency'), grantee:{account_id:data.account_id, name:data.account.name, email:data.account.email}, ...options,
        status:'invited', created_at:at, recovery_initiated_at:null, last_notification_at:null};
      grantor.emergency.trusted.push(e);
    } else {
      e = {id:nextId(data, 'emergency'), grantor:{name:p.name ?? null, email:p.email}, ...options,
        status:'invited', created_at:at, recovery_initiated_at:null, last_notification_at:null, vault_snapshot:null, takeover:null};
      data.emergency.granted.push(e);
    }
    notices.record(data, {type:'emergency_invitation', at, object_type:'emergency', object_id:e.id,
      ...notices.TEXTS.emergency_invitation(grantor ? grantor.account.name || grantor.account.email : p.name || p.email)});
  },
  'keyhollow.emergency.accepted'(ctx, data, p, at) {
    const e = findIn(data, 'trusted', p.id);
    outsideContact(data, e);
    needStatus(e, at, ['invited'], 'Only an invited contact can accept.');
    e.status = 'accepted';
    if (p.name && e.grantee.account_id === null) e.grantee.name = p.name;
  },
  'keyhollow.emergency.recovery_initiated'(ctx, data, p, at) {
    const e = findIn(data, 'trusted', p.id);
    outsideContact(data, e);
    startRecovery(data, e, at);
    notices.record(data, {type:'emergency_recovery_initiated', at, object_type:'emergency', object_id:e.id,
      ...notices.TEXTS.emergency_recovery_initiated(who(data, e), e.type === 'view' ? 'view' : 'take over', e.wait_days)});
  }
};

function validate(data, bad, {unique}) {
  const all = [...data.emergency.trusted, ...data.emergency.granted];
  unique(all, 'emergency access record');
  for (const e of all) {
    const where = 'Emergency access ' + e.id;
    if (sameEmail(personOf(data, e).email, data.account.email)) bad(where + ' names the account holder as their own contact.');
    if (OPEN.includes(e.status) !== (e.recovery_initiated_at !== null)) bad(where + ' has a recovery time that does not match its status.');
    if (e.recovery_initiated_at !== null && ms(e.recovery_initiated_at) < ms(e.created_at)) bad(where + ' started recovery before it was created.');
  }
  for (const t of data.emergency.trusted) {
    const contact = t.grantee.account_id === null ? null : findAccount(data.seed, t.grantee.account_id);
    if (t.grantee.account_id !== null && (!contact || contact.account.deleted_at || !sameEmail(contact.account.email, t.grantee.email) ||
      contact.account.name !== t.grantee.name)) bad('Emergency access ' + t.id + ' names an account of the seed that does not match it.');
  }
  for (const g of data.emergency.granted.filter(e => !data.scope.linked.has(e))) {
    if (accountByEmail(data.seed, g.grantor.email)) bad('Emergency access ' + g.id + ' comes from an account of the seed, which keeps it in its own trusted list.');
    if (g.vault_snapshot !== null && g.type !== 'view') bad('Emergency access ' + g.id + ' holds a vault, which only view access shows.');
    if (g.takeover !== null && (g.type !== 'takeover' || ms(g.takeover.at) < ms(g.created_at))) bad('Emergency access ' + g.id + ' records a takeover it could not make.');
  }
  // One record per person in each section, so no one can hold two open requests.
  for (const section of ['trusted', 'granted']) {
    const emails = data.emergency[section].map(e => personOf(data, e).email.toLowerCase());
    if (new Set(emails).size !== emails.length) bad(section === 'trusted' ? 'A trusted emergency contact is listed twice.' : 'A grantor is listed twice.');
  }
}
module.exports = {READS, WRITES, EVENTS, TYPES, WAIT_DAYS, STATUSES, personOf, validate};
