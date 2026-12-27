'use strict';
// Emergency access, both sections of the page. In "Trusted emergency contacts" the
// account holder is the grantor; in "Designated as emergency contact" the grantee.
// Access opens when the grantor approves, or when the wait time has passed since the
// request. The second is worked out from the current time, so nothing has to be
// stored when the wait ends.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const notices = require('../core/notices.cjs');
const {needPremium, premiumSource} = require('../core/plans.cjs');
const {policyEnabled} = require('../core/policies.cjs');
const {validEmail} = require('../core/user.cjs');
const {subtitle} = require('../core/items.cjs');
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
const personOf = e => e.grantee ?? e.grantor;
const who = e => personOf(e).name || personOf(e).email;
const fingerprint = e => crypto.fingerprintPhrase('emergency:' + e.id + ':' + personOf(e).email.toLowerCase());

function row(data, e, now) {
  const person = personOf(e), status = statusOf(e, now);
  return {id:e.id, email:person.email, name:person.name, type:e.type, access_level:e.type === 'view' ? 'View' : 'Takeover', wait_days:e.wait_days,
    status, badge:BADGES[status], created_at:e.created_at, recovery_initiated_at:e.recovery_initiated_at,
    access_opens_at:e.recovery_initiated_at === null ? null : time.iso(opensAt(e), data.account.time_zone),
    fingerprint_phrase:e.grantee && status === 'accepted' ? fingerprint(e) : null};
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
const sameEmail = (a, b) => a.toLowerCase() === b.toLowerCase();
// One contact holds at most one open request, so a second one while access is open is refused.
function startRecovery(e, now) {
  const status = statusOf(e, now);
  if (OPEN.includes(status)) fail('not_allowed_for_status', 'An emergency access request is already open for ' + who(e) + '.');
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
    needStatus(e, ctx.virtual_now, ['recovery_approved'], 'Emergency access to ' + who(e) + '\'s vault has not been approved yet.');
    const items = e.vault_snapshot?.items ?? [];
    let item = null;
    if (args.item_id !== undefined) {
      item = items.find(i => i.id === args.item_id);
      if (!item) fail('not_found', 'Item ' + args.item_id + ' is not in ' + who(e) + '\'s vault.');
    }
    return {grantor:copy(e.grantor), taken_at:e.vault_snapshot?.taken_at ?? null,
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
    const e = {id:nextId(data, 'emergency'), grantee:{name:null, email}, ...accessOptions(args, {type:'view', wait_days:7}), status:'invited',
      created_at:now, recovery_initiated_at:null, last_notification_at:null};
    data.emergency.trusted.push(e);
    return {emergency:row(data, e, now), message:'User(s) invited'};
  },
  'keyhollow.emergency.update'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'trusted', args.id);
    needPremium(data, ctx.virtual_now);
    if (args.type === undefined && args.wait_days === undefined) fail('invalid_value', 'Give the user access or the wait time to change.');
    Object.assign(e, accessOptions(args, e));
    return {emergency:row(data, e, ctx.virtual_now), message:'Edited user ' + who(e) + '.'};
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
    return {emergency:row(data, e, ctx.virtual_now), message:who(e) + ' confirmed.'};
  },
  'keyhollow.emergency.remove'(ctx, data, args) {
    needPage(data);
    const section = data.emergency.trusted.some(t => t.id === args.id) ? 'trusted' : 'granted', e = findIn(data, section, args.id);
    data.emergency[section] = data.emergency[section].filter(r => r !== e);
    return {id:e.id, message:'Removed user ' + who(e) + '.'};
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
    const e = findIn(data, 'granted', args.id);
    startRecovery(e, ctx.virtual_now);
    return {emergency:row(data, e, ctx.virtual_now),
      message:'Emergency access requested for ' + who(e) + '. We\'ll notify you by email when it\'s possible to continue.'};
  },
  'keyhollow.emergency.takeover'(ctx, data, args) {
    needPage(data);
    const e = findIn(data, 'granted', args.id), now = ctx.virtual_now;
    if (e.type !== 'takeover') fail('not_allowed_for_status', 'This emergency access is for viewing the vault, not for a takeover.');
    needStatus(e, now, ['recovery_approved'], 'Takeover of ' + who(e) + '\'s account has not been approved yet.');
    const next = args.new_master_password;
    if (!next || !args.confirm_new_master_password) fail('invalid_value', 'Input is required.');
    if ([...next].length < MIN_MASTER_PASSWORD) fail('invalid_value', `Input must be at least ${MIN_MASTER_PASSWORD} characters long.`);
    if (args.confirm_new_master_password !== next) fail('invalid_value', 'Master password confirmation does not match.');
    e.takeover = {at:now, master_password:crypto.saltedHash(next, draw(data, 'takeover-password'))};
    const inputs = [...e.grantor.email.split('@')[0].split(/[^a-z0-9]+/i), ...(e.grantor.name || '').split(/\s+/)];
    return {strength:strength.meter(strength.estimate(next, inputs).score),
      message:'Password reset for ' + who(e) + '. You can now login using the new password.'};
  }
};

// Outside people: a trusted contact accepts or asks for access, or someone names the account holder.
const EVENTS = {
  'keyhollow.emergency.invited'(ctx, data, p, at) {
    if (sameEmail(p.email, data.account.email)) fail('invalid_value', 'The account holder cannot be their own emergency contact.');
    if (data.emergency.granted.some(g => sameEmail(g.grantor.email, p.email))) fail('invalid_value', p.email + ' has already designated the account holder.');
    const e = {id:nextId(data, 'emergency'), grantor:{name:p.name ?? null, email:p.email}, ...accessOptions(p, {type:'view', wait_days:7}),
      status:'invited', created_at:at, recovery_initiated_at:null, last_notification_at:null, vault_snapshot:null, takeover:null};
    data.emergency.granted.push(e);
    notices.record(data, {type:'emergency_invitation', at, object_type:'emergency', object_id:e.id, ...notices.TEXTS.emergency_invitation(who(e))});
  },
  'keyhollow.emergency.accepted'(ctx, data, p, at) {
    const e = findIn(data, 'trusted', p.id);
    needStatus(e, at, ['invited'], 'Only an invited contact can accept.');
    e.status = 'accepted';
    if (p.name) e.grantee.name = p.name;
  },
  'keyhollow.emergency.recovery_initiated'(ctx, data, p, at) {
    const e = findIn(data, 'trusted', p.id);
    startRecovery(e, at);
    notices.record(data, {type:'emergency_recovery_initiated', at, object_type:'emergency', object_id:e.id,
      ...notices.TEXTS.emergency_recovery_initiated(who(e), e.type === 'view' ? 'view' : 'take over', e.wait_days)});
  }
};

function validate(data, bad, {unique}) {
  const all = [...data.emergency.trusted, ...data.emergency.granted];
  unique(all, 'emergency access record');
  for (const e of all) {
    const where = 'Emergency access ' + e.id;
    if (sameEmail(personOf(e).email, data.account.email)) bad(where + ' names the account holder as their own contact.');
    if (OPEN.includes(e.status) !== (e.recovery_initiated_at !== null)) bad(where + ' has a recovery time that does not match its status.');
    if (e.recovery_initiated_at !== null && ms(e.recovery_initiated_at) < ms(e.created_at)) bad(where + ' started recovery before it was created.');
  }
  for (const g of data.emergency.granted) {
    if (g.vault_snapshot !== null && g.type !== 'view') bad('Emergency access ' + g.id + ' holds a vault, which only view access shows.');
    if (g.takeover !== null && (g.type !== 'takeover' || ms(g.takeover.at) < ms(g.created_at))) bad('Emergency access ' + g.id + ' records a takeover it could not make.');
  }
  // One record per person in each section, so no one can hold two open requests.
  for (const [section, key] of [['trusted', 'grantee'], ['granted', 'grantor']]) {
    const emails = data.emergency[section].map(e => e[key].email.toLowerCase());
    if (new Set(emails).size !== emails.length) bad(section === 'trusted' ? 'A trusted emergency contact is listed twice.' : 'A grantor is listed twice.');
  }
}
module.exports = {READS, WRITES, EVENTS, TYPES, WAIT_DAYS, STATUSES, validate};
