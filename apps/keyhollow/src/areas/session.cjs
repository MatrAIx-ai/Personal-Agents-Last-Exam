'use strict';
// Sign-in, two-step verification, lock and log out. These states gate the web pages
// only. The runtime gives the page and an MCP client the same identity, so the other
// tools do not check them, as the Bitwarden command-line client holds its own session.
// The browser holds one session at a time. It belongs to the account that last signed in,
// and every tool acts for that account; logging in as another account moves it there.
// Each account keeps its own part: its device for this web vault, the 30 days of "Remember
// me" for two-step login, and its "Log in with device" requests.
const {fail} = require('../domain-utils.cjs');
const {nextId} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const orgEvents = require('../core/org-events.cjs');
const notices = require('../core/notices.cjs');
const {needMasterPassword, validEmail} = require('../core/user.cjs');
const time = require('../time.cjs');

const HOST = 'vault.keyhollow.example';
const INVALID_LOGIN = `Invalid master password. Confirm your email is correct and your account was created on ${HOST}.`;
// The web vault offers the provider with the highest priority first: Authenticator app 1, Email 0.
const PROVIDERS = ['authenticator', 'email'];
const enabledProviders = data => PROVIDERS.filter(p => data.account.two_step[p].enabled);
const sameEmail = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const currentDevice = data => data.account.devices.find(d => d.id === data.session.device_id);
const REMEMBER_DAYS = 30;

// Requests this browser made with "Log in with device"; other devices' requests belong to the Devices tab.
const ownRequests = data => data.session.auth_requests.filter(r => r.device_id === data.session.device_id);
function sessionView(data) {
  const s = data.session, pending = ownRequests(data).filter(r => r.status === 'pending').at(-1), device = currentDevice(data);
  return {status:s.status, email:s.status === 'logged_out' && !s.challenge ? s.remembered_email : data.account.email, since:s.since,
    two_step:s.challenge ? {providers:[...s.challenge.providers], default_provider:s.challenge.providers[0], started_at:s.challenge.started_at,
      email_code_sent:s.challenge.email_code !== null} : null,
    auth_request:pending ? {id:pending.id, fingerprint_phrase:pending.fingerprint_phrase, requested_at:pending.requested_at} : null,
    device:{id:device.id, name:orgEvents.deviceName(device.type)}};
}
function unlock(data, now) {
  Object.assign(data.session, {account_id:data.account_id, status:'unlocked', since:now, challenge:null});
  currentDevice(data).last_activity_at = now;
}
// Finishes a log in once the master password, or another device, has vouched for it.
// Each emailed code replaces the one before it, as Bitwarden's server keeps one email token per log in.
function emailCode(data, now) {
  const code = crypto.digits(draw(data, 'two-step-email'), 6);
  notices.record(data, {type:'two_step_code', at:now, object_type:'account', object_id:data.account.id, ...notices.TEXTS.two_step_code(code)});
  return code;
}
function startSession(data, now) {
  const providers = enabledProviders(data), remembered = data.session.two_step_remembered_until;
  if (providers.length && !(remembered && Date.parse(now) < Date.parse(remembered))) {
    const code = providers.includes('email') ? emailCode(data, now) : null;
    Object.assign(data.session, {account_id:data.account_id, challenge:{started_at:now, providers, email_code:code}});
    return;
  }
  unlock(data, now);
  orgEvents.recordUser(data, 1000, now);
}
// A pending two-step challenge does not block a new log in, as "Back" on that page returns to it.
function needStatus(data, allowed, message) {
  if (!allowed.includes(data.session.status)) fail('not_allowed_for_status', message);
}

const READS = {
  'keyhollow.session.get'(ctx, data) {
    // The pages read this on every route and take today's date from now, never from the computer's clock.
    return {session:sessionView(data), now:ctx.virtual_now};
  }
};

const WRITES = {
  'keyhollow.session.login'(ctx, data, args) {
    needStatus(data, ['logged_out'], 'You are already logged in. Log out first.');
    if (!validEmail(args.email)) fail('invalid_value', 'Input is not an email address.');
    if (data.account.deleted_at || !sameEmail(args.email, data.account.email)) fail('invalid_master_password', INVALID_LOGIN);
    if (!args.master_password) fail('invalid_master_password', 'Master password is required.');
    try { needMasterPassword(data, args.master_password); } catch { fail('invalid_master_password', INVALID_LOGIN); }
    if (args.remember_email !== undefined) data.session.remembered_email = args.remember_email ? data.account.email : null;
    startSession(data, ctx.virtual_now);
    return {session:sessionView(data)};
  },
  'keyhollow.session.two_step'(ctx, data, args) {
    const challenge = data.session.challenge, now = ctx.virtual_now, two = data.account.two_step;
    if (!challenge) fail('not_allowed_for_status', 'Your session has timed out. Please go back and try logging in again.');
    if (!args.code?.trim()) fail('invalid_code', 'Verification code is required.');
    if (args.provider === 'recovery_code') {
      // A recovery code turns off every provider and is used up, as on the Recover account page.
      if (args.code.replace(/\s/g, '').toUpperCase() !== two.recovery_code) fail('invalid_code', 'Invalid recovery code');
      for (const p of PROVIDERS) Object.assign(two[p], {enabled:false, since:null}, p === 'email' ? {email:null} : {key:null});
      two.recovery_code = crypto.randomText(draw(data, 'recovery-code'), 32, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789');
      unlock(data, now);
      orgEvents.recordUser(data, 1004, now);
      return {session:sessionView(data)};
    }
    if (!challenge.providers.includes(args.provider)) fail('invalid_value', 'That two-step login method is not set up on this account.');
    const ok = args.provider === 'authenticator' ? crypto.totpMatches(two.authenticator.key, now, args.code)
      : args.code.trim() === challenge.email_code;
    if (!ok) fail('invalid_code', 'Invalid verification code');
    if (args.remember) data.session.two_step_remembered_until = time.iso(time.addLocalDays(now, REMEMBER_DAYS, data.account.time_zone), data.account.time_zone);
    unlock(data, now);
    orgEvents.recordUser(data, 1000, now);
    return {session:sessionView(data)};
  },
  'keyhollow.session.resend_code'(ctx, data) {
    const challenge = data.session.challenge;
    if (!challenge) fail('not_allowed_for_status', 'Your session has timed out. Please go back and try logging in again.');
    if (!challenge.providers.includes('email')) fail('not_allowed_for_status', 'Two-step login by email is not set up on this account.');
    challenge.email_code = emailCode(data, ctx.virtual_now);
    return {session:sessionView(data), message:'Verification email sent to ' + data.account.email + '.'};
  },
  'keyhollow.session.unlock'(ctx, data, args) {
    if (data.session.status === 'unlocked') fail('not_allowed_for_status', 'Your vault is already unlocked.');
    if (data.session.challenge) fail('two_step_required', 'Finish two-step login first.');
    needStatus(data, ['locked'], 'You are logged out. Log in instead.');
    needMasterPassword(data, args.master_password);
    unlock(data, ctx.virtual_now);
    return {session:sessionView(data)};
  },
  'keyhollow.session.lock'(ctx, data) {
    needStatus(data, ['unlocked'], 'Only an unlocked vault can be locked.');
    Object.assign(data.session, {status:'locked', since:ctx.virtual_now});
    return {session:sessionView(data)};
  },
  'keyhollow.session.logout'(ctx, data) {
    if (data.session.status === 'logged_out' && !data.session.challenge) fail('not_allowed_for_status', 'You are already logged out.');
    Object.assign(data.session, {status:'logged_out', since:ctx.virtual_now, challenge:null});
    return {session:sessionView(data)};
  },
  'keyhollow.session.request_hint'(ctx, data, args) {
    if (!validEmail(args.email)) fail('invalid_value', 'Input is not an email address.');
    // The reply never says whether the address has an account.
    if (!data.account.deleted_at && sameEmail(args.email, data.account.email)) {
      notices.record(data, {type:'master_password_hint', at:ctx.virtual_now, object_type:'account', object_id:data.account.id,
        ...notices.TEXTS.master_password_hint(data.account.master_password.hint)});
    }
    return {message:'We\'ve sent you an email with your master password hint.'};
  },
  'keyhollow.session.login_with_device'(ctx, data, args) {
    needStatus(data, ['logged_out'], 'You are already logged in. Log out first.');
    if (!validEmail(args.email)) fail('invalid_value', 'Input is not an email address.');
    if (data.account.deleted_at || !sameEmail(args.email, data.account.email)) fail('not_found', 'No account uses this email address.');
    // The browser now waits on this account's request, so the session moves to it.
    Object.assign(data.session, {account_id:data.account_id, challenge:null});
    if (!data.account.devices.some(d => d.id !== data.session.device_id)) {
      fail('not_allowed_for_status', 'No other device has logged in to this account, so none can approve the request.');
    }
    const id = nextId(data, 'auth_request');
    const request = {id, device_id:data.session.device_id, requested_at:ctx.virtual_now, fingerprint_phrase:crypto.fingerprintPhrase('auth-request:' + id + ':' + data.random_seed),
      status:'pending', answered_at:null, approving_device_id:null};
    data.session.auth_requests.push(request);
    return {auth_request:{id, fingerprint_phrase:request.fingerprint_phrase, requested_at:request.requested_at}, session:sessionView(data)};
  }
};

// Another of the account's devices approves or denies a "Log in with device" request.
const EVENTS = {
  'keyhollow.auth_request.answered'(ctx, data, p, at) {
    const request = data.session.auth_requests.find(r => r.id === p.request_id);
    if (!request) fail('not_found', 'Login request ' + p.request_id + ' does not exist.');
    if (request.device_id !== data.session.device_id) fail('invalid_value', 'Login request ' + request.id + ' came from another device; the Devices tab answers it.');
    if (request.status !== 'pending') fail('not_allowed_for_status', 'This request is no longer valid.');
    const device = data.account.devices.find(d => d.id === p.device_id);
    if (!device || device.id === data.session.device_id) fail('invalid_value', 'The answer must come from another of the account\'s devices.');
    Object.assign(request, {status:p.approved ? 'approved' : 'denied', answered_at:at, approving_device_id:device.id});
    device.last_activity_at = at;
    const newest = ownRequests(data).filter(r => r.status !== 'denied').at(-1) === request;
    const waiting = data.session.account_id === data.account_id && data.session.status === 'logged_out' && !data.session.challenge;
    if (p.approved && newest && waiting) startSession(data, at);
  }
};
function validate(data, bad, {unique}) {
  const s = data.session, devices = new Set(data.account.devices.map(d => d.id));
  if (!devices.has(s.device_id) && !data.account.deleted_at) bad('The session names a device the account does not have.');
  // The pending two-step login belongs to the account of the session.
  if (s.challenge && s.account_id === data.account_id) {
    if (s.status !== 'logged_out') bad('A two-step challenge belongs to a log in that has not finished.');
    if (s.challenge.providers.some(p => !data.account.two_step[p].enabled)) bad('The two-step challenge offers a provider that is turned off.');
    if ((s.challenge.email_code !== null) !== s.challenge.providers.includes('email')) bad('Only an email challenge carries an emailed code.');
  }
  unique(s.auth_requests, 'login request');
  for (const r of s.auth_requests) {
    if ((r.status === 'pending') !== (r.answered_at === null) || (r.answered_at === null) !== (r.approving_device_id === null)) bad('Login request ' + r.id + ' has an answer that does not match its status.');
    if (!devices.has(r.device_id)) bad('Login request ' + r.id + ' names a device the account does not have.');
    if (r.approving_device_id !== null && (!devices.has(r.approving_device_id) || r.approving_device_id === r.device_id)) bad('Login request ' + r.id + ' was answered by an unknown device or by itself.');
    if (r.answered_at !== null && Date.parse(r.answered_at) < Date.parse(r.requested_at)) bad('Login request ' + r.id + ' was answered before it was made.');
  }
}
module.exports = {READS, WRITES, EVENTS, sessionView, PROVIDERS, validate};
