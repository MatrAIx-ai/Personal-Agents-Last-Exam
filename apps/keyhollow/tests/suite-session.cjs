'use strict';
// Sign-in, two-step login, lock, log out, the hint and "Log in with device".
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('../src/core/crypto.cjs');
const {fixture, rejects, onPlan, event, MASTER} = require('./support.cjs');

const EMAIL = 'rina.okafor@mail.example';
const codeFor = (key, instant) => crypto.totp(crypto.base32Decode(key), Math.floor(Date.parse(instant) / 1000));
const login = f => f.call('keyhollow.session.login', {email:EMAIL, master_password:MASTER});
// Turns on the authenticator app through the two-step dialog and returns its key.
function withAuthenticator(f) {
  const {key} = f.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:MASTER});
  f.call('keyhollow.account.two_step.set', {provider:'authenticator', enabled:true, master_password:MASTER, code:codeFor(key, f.ctx.virtual_now)});
  return key;
}

test('session.get and session.login: the sign-in page logs in with the email and master password', () => {
  const f = fixture();
  assert.deepEqual(f.call('keyhollow.session.get').session, {status:'logged_out', email:EMAIL, since:'2026-12-27T22:40:00-05:00', two_step:null,
    auth_request:null, device:{id:'device-1', name:'Web app - Chrome'}});
  const s = login(f).session;
  assert.deepEqual([s.status, s.since, s.email], ['unlocked', '2026-12-28T09:00:00-05:00', EMAIL]);
  assert.equal(f.data.account.devices[0].last_activity_at, '2026-12-28T09:00:00-05:00');
  rejects(f, () => login(f), 'not_allowed_for_status');
});

test('session.get gives the App\'s clock, so the pages take today\'s date from it and not from the computer', () => {
  const f = fixture();
  assert.equal(f.call('keyhollow.session.get').now, '2026-12-28T09:00:00-05:00');
  // Infra moves the clock past the new year; the session's own start stays where it was.
  f.at('2027-01-02T10:00:00-05:00');
  const {session, now} = f.call('keyhollow.session.get');
  assert.deepEqual([now, session.since], ['2027-01-02T10:00:00-05:00', '2026-12-27T22:40:00-05:00']);
});

test('session.login refuses a wrong password or email with the web vault\'s message, and an empty password', () => {
  const f = fixture(), wrong = /^Invalid master password\. Confirm your email is correct and your account was created on vault\.keyhollow\.example\.$/;
  rejects(f, () => f.call('keyhollow.session.login', {email:EMAIL, master_password:'not-the-password'}), 'invalid_master_password', wrong);
  rejects(f, () => f.call('keyhollow.session.login', {email:'someone.else@mail.example', master_password:MASTER}), 'invalid_master_password', wrong);
  rejects(f, () => f.call('keyhollow.session.login', {email:EMAIL, master_password:''}), 'invalid_master_password', /required/);
  rejects(f, () => f.call('keyhollow.session.login', {email:'rina', master_password:MASTER}), 'invalid_value', /not an email/);
  // The email comparison ignores case, and "Remember email" can be turned off.
  assert.equal(f.call('keyhollow.session.login', {email:'Rina.Okafor@Mail.Example', master_password:MASTER, remember_email:false}).session.status, 'unlocked');
  assert.equal(f.data.session.remembered_email, null);
});

test('a log in records "Logged in" in organizations whose plan keeps event logs', () => {
  const families = fixture();
  login(families);
  assert.deepEqual(families.data.organizations[0].events, []);
  const teams = onPlan('teams'), next = 'event-' + (teams.data.counters.event + 1);
  login(teams);
  assert.deepEqual(teams.data.organizations[0].events.map(e => [e.id, e.type, e.acting_member_id, e.device_type]), [[next, 1000, 'member-1', 'web_chrome']]);
});

test('session.two_step: the authenticator app\'s code finishes a log in, and "remember" skips it for 30 days', () => {
  const f = fixture();
  const key = withAuthenticator(f);
  const started = login(f).session;
  assert.deepEqual([started.status, started.two_step.providers, started.two_step.default_provider], ['logged_out', ['authenticator'], 'authenticator']);
  rejects(f, () => f.call('keyhollow.session.two_step', {provider:'authenticator', code:'000000'}), 'invalid_code', /^Invalid verification code$/);
  rejects(f, () => f.call('keyhollow.session.two_step', {provider:'email', code:'123456'}), 'invalid_value', /not set up/);
  rejects(f, () => f.call('keyhollow.session.unlock', {master_password:MASTER}), 'two_step_required');
  // A code from the step before still counts, as a phone clock may lag.
  const previous = codeFor(key, new Date(Date.parse(f.ctx.virtual_now) - 30000).toISOString());
  const done = f.call('keyhollow.session.two_step', {provider:'authenticator', code:previous, remember:true}).session;
  assert.equal(done.status, 'unlocked');
  assert.equal(f.data.session.two_step_remembered_until, '2027-01-27T09:00:00-05:00');
  f.call('keyhollow.session.logout');
  assert.equal(login(f).session.status, 'unlocked');
  f.call('keyhollow.session.logout');
  f.at('2027-01-27T09:00:00-05:00');
  assert.equal(login(f).session.status, 'logged_out');
});

test('session.two_step: an emailed code reaches Mail, and the recovery code turns every provider off', () => {
  const f = fixture();
  f.call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:MASTER});
  const setup = f.data.notices.at(-1).text.match(/\d{6}/)[0];
  f.call('keyhollow.account.two_step.set', {provider:'email', enabled:true, master_password:MASTER, code:setup});
  const recovery = f.call('keyhollow.account.two_step.recovery_code', {master_password:MASTER}).recovery_code;
  assert.match(recovery, /^[A-Z0-9]{4}( [A-Z0-9]{4}){7}$/);
  assert.equal(login(f).session.two_step.email_code_sent, true);
  const notice = f.data.notices.at(-1);
  assert.deepEqual([notice.type, notice.object_id], ['two_step_code', f.data.account.id]);
  assert.equal(f.call('keyhollow.session.two_step', {provider:'email', code:notice.text.match(/\d{6}/)[0]}).session.status, 'unlocked');
  f.call('keyhollow.session.logout');
  login(f);
  rejects(f, () => f.call('keyhollow.session.two_step', {provider:'recovery_code', code:'AAAA BBBB'}), 'invalid_code', /recovery code/);
  assert.equal(f.call('keyhollow.session.two_step', {provider:'recovery_code', code:recovery.toLowerCase()}).session.status, 'unlocked');
  assert.equal(f.data.account.two_step.email.enabled, false);
  assert.notEqual(f.data.account.two_step.recovery_code, recovery.replace(/ /g, ''));
  rejects(f, () => f.call('keyhollow.session.two_step', {provider:'email', code:'123456'}), 'not_allowed_for_status', /timed out/);
});

test('session.lock, session.unlock and session.logout follow the lock page', () => {
  const f = fixture();
  rejects(f, () => f.call('keyhollow.session.lock'), 'not_allowed_for_status');
  rejects(f, () => f.call('keyhollow.session.unlock', {master_password:MASTER}), 'not_allowed_for_status', /logged out/);
  rejects(f, () => f.call('keyhollow.session.logout'), 'not_allowed_for_status');
  login(f);
  rejects(f, () => f.call('keyhollow.session.unlock', {master_password:MASTER}), 'not_allowed_for_status', /already unlocked/);
  assert.equal(f.call('keyhollow.session.lock').session.status, 'locked');
  rejects(f, () => f.call('keyhollow.session.unlock', {master_password:'wrong-one'}), 'invalid_master_password', /^Invalid master password$/);
  rejects(f, () => f.call('keyhollow.session.unlock', {master_password:''}), 'invalid_master_password', /required/);
  assert.equal(f.call('keyhollow.session.unlock', {master_password:MASTER}).session.status, 'unlocked');
  assert.equal(f.call('keyhollow.session.logout').session.status, 'logged_out');
});

test('session.request_hint emails the hint only to the account\'s own address, with the same reply for any address', () => {
  const f = fixture();
  const reply = f.call('keyhollow.session.request_hint', {email:EMAIL});
  assert.equal(reply.message, 'We\'ve sent you an email with your master password hint.');
  assert.match(f.data.notices[0].text, /Two places from the river walk and the year/);
  assert.deepEqual(f.call('keyhollow.session.request_hint', {email:'stranger@mail.example'}), reply);
  assert.equal(f.data.notices.length, 1);
  rejects(f, () => f.call('keyhollow.session.request_hint', {email:'not an email'}), 'invalid_value');
});

test('session.login_with_device waits for another device, and keyhollow.auth_request.answered decides it', () => {
  const f = fixture();
  const started = f.call('keyhollow.session.login_with_device', {email:EMAIL});
  assert.equal(started.auth_request.id, 'auth_request-1');
  assert.match(started.auth_request.fingerprint_phrase, /^[a-z]+(-[a-z]+){4}$/);
  assert.equal(f.call('keyhollow.session.get').session.auth_request.id, 'auth_request-1');
  rejects(f, () => f.call('keyhollow.session.login_with_device', {email:'stranger@mail.example'}), 'not_found');
  rejects(f, () => f.call('keyhollow.session.login_with_device', {email:'nope'}), 'invalid_value');
  rejects(f, () => f.event(event('ev-0', '2026-12-28T09:01:00-05:00', 'keyhollow.auth_request.answered', {request_id:'auth_request-1', approved:true, device_id:'device-1'})), 'invalid_value');
  rejects(f, () => f.event(event('ev-x', '2026-12-28T09:01:00-05:00', 'keyhollow.auth_request.answered', {request_id:'auth_request-9', approved:true, device_id:'device-2'})), 'not_found');
  f.event(event('ev-1', '2026-12-28T09:01:00-05:00', 'keyhollow.auth_request.answered', {request_id:'auth_request-1', approved:true, device_id:'device-2'}));
  assert.equal(f.data.session.status, 'unlocked');
  assert.deepEqual([f.data.session.auth_requests[0].status, f.data.account.devices[1].last_activity_at], ['approved', '2026-12-28T09:01:00-05:00']);
  rejects(f, () => f.event(event('ev-2', '2026-12-28T09:02:00-05:00', 'keyhollow.auth_request.answered', {request_id:'auth_request-1', approved:false, device_id:'device-2'})), 'not_allowed_for_status', /no longer valid/);
  rejects(f, () => f.call('keyhollow.session.login_with_device', {email:EMAIL}), 'not_allowed_for_status');
  // A denial leaves the browser logged out.
  const g = fixture();
  g.call('keyhollow.session.login_with_device', {email:EMAIL});
  g.event(event('ev-3', '2026-12-28T09:03:00-05:00', 'keyhollow.auth_request.answered', {request_id:'auth_request-1', approved:false, device_id:'device-3'}));
  assert.deepEqual([g.data.session.status, g.data.session.auth_requests[0].status], ['logged_out', 'denied']);
});
