'use strict';
// Sign-in, two-step verification, lock and log out.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, kindId, bool, tool} = c;

const providers = en('authenticator', 'email');
// The browser's one session, which names the account it belongs to; the challenge is that
// account's pending two-step login.
const seed = {
  session:obj({account_id:c.ID, status:en('logged_out', 'locked', 'unlocked'), remembered_email:nul(c.email), since:dt,
    challenge:nul(obj({started_at:dt, providers:arr(providers, {minItems:1, uniqueItems:true}), email_code:nul({type:'string', pattern:'^[0-9]{6}$'})}))})
};
// Each account's part of it: its device for this web vault, "Remember me" for two-step login and its login requests.
const accountSeed = {
  session:obj({device_id:kindId('device'), two_step_remembered_until:nul(dt),
    // device_id is the device that asked: this browser for "Log in with device", or another
    // device whose request the Devices tab answers.
    auth_requests:arr(obj({id:kindId('auth_request'), device_id:kindId('device'), requested_at:dt, fingerprint_phrase:str(1, 200),
      status:en('pending', 'approved', 'denied'), answered_at:nul(dt), approving_device_id:nul(kindId('device'))}), {maxItems:1000})})
};

const sessionView = obj({status:en('logged_out', 'locked', 'unlocked'), email:nul(any), since:dt,
  two_step:nul(obj({providers:arr(providers), default_provider:providers, started_at:dt, email_code_sent:bool})),
  auth_request:nul(obj({id:any, fingerprint_phrase:any, requested_at:dt})), device:obj({id:any, name:any})});
const session = {session:sessionView};
const tools = [
  tool('keyhollow.session.get', true, 'Read the web vault session: logged out, locked or unlocked, the email the sign-in or lock page shows, a pending two-step login and a pending "Log in with device" request. The session gates the web pages only; other tools do not check it. now is the App\'s clock, from which the pages take today\'s date.',
    {}, {...session, now:dt}),
  tool('keyhollow.session.login', false, 'Log in with the account email and master password ("Log in"). With two-step login on, the session waits for keyhollow.session.two_step; an emailed code goes to the account holder\'s Mail. remember_email sets "Remember email".',
    {email:any, master_password:any, remember_email:bool}, session, ['email', 'master_password']),
  tool('keyhollow.session.two_step', false, 'Finish a two-step login with a code from the authenticator app or the email, or with the recovery code, which turns off every provider. remember skips two-step login on this device for 30 days.',
    {provider:en('authenticator', 'email', 'recovery_code'), code:any, remember:bool}, session, ['provider', 'code']),
  tool('keyhollow.session.resend_code', false, 'Send a new two-step login code by email ("Resend code" on the Email page of a pending log in). The new code goes to the account holder\'s Mail and replaces the earlier one.',
    {}, {...session, ...c.message}),
  tool('keyhollow.session.unlock', false, 'Unlock a locked vault with the master password ("Unlock").', {master_password:any}, session, ['master_password']),
  tool('keyhollow.session.lock', false, 'Lock the vault now ("Lock now" in the account menu).', {}, session),
  tool('keyhollow.session.logout', false, 'Log out ("Log out" in the account menu or on the lock page).', {}, session),
  tool('keyhollow.session.request_hint', false, 'Request the master password hint ("Hint"). For the account\'s own email, the hint goes to the account holder\'s Mail; the reply is the same for any address.',
    {email:any}, c.message, ['email']),
  tool('keyhollow.session.login_with_device', false, 'Start "Log in with device": the request waits until another of the account\'s devices approves or denies it (Infra event keyhollow.auth_request.answered). Returns the fingerprint phrase to compare.',
    {email:any}, {auth_request:obj({id:kindId('auth_request'), fingerprint_phrase:any, requested_at:dt}), session:sessionView}, ['email'])
];
const events = [c.envelope('keyhollow.auth_request.answered', obj({request_id:c.ID, approved:bool, device_id:c.ID}))];
module.exports = {seed, accountSeed, tools, events, sessionView};
