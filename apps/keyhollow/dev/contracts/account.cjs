'use strict';
// My account and Security: profile, email, master password, two-step login, keys and API key.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, date, int, bool, kindId, tool} = c;
const {sessionView} = require('./session.cjs');
const {TWO_STEP} = require('../../src/areas/account.cjs');
const {DEVICES} = require('../../src/core/org-events.cjs');

const base32 = {type:'string', pattern:'^[A-Z2-7]{16,128}$'};
const seed = {
  account:obj({id:c.uuid, name:nul(str(1, 50)), email:c.email, email_verified:bool, created_at:dt, avatar_color:nul({type:'string', pattern:'^#[0-9a-f]{6}$'}),
    culture:str(2, 20), time_zone:str(1, 100),
    master_password:obj({salt:str(1, 100), hash:str(1, 200), hint:nul(str(1, 50)), changed_at:dt}),
    kdf:obj({type:en('pbkdf2', 'argon2id'), iterations:int(1), memory_mib:nul(int(1)), parallelism:nul(int(1))}),
    key_rotated_at:nul(dt),
    premium:obj({status:en('none', 'active', 'pending_cancellation', 'canceled'), since:nul(dt), renews_on:nul(date), canceled_at:nul(dt),
      cancel_reason:nul(en('missing_features', 'moving_to_another_tool', 'too_difficult', 'not_using_enough', 'switching_to_free', 'other'))}),
    billing:c.billing,
    two_step:obj({authenticator:obj({enabled:bool, key:nul(base32), since:nul(dt)}), email:obj({enabled:bool, email:nul(c.email), since:nul(dt)}),
      recovery_code:nul({type:'string', pattern:'^[A-Z0-9]{32}$'}),
      pending:nul(obj({provider:en('authenticator', 'email'), key:nul(base32), email:nul(c.email), code:nul({type:'string', pattern:'^[0-9]{6}$'}), started_at:dt}))}),
    api_key:obj({client_secret:{type:'string', pattern:'^[A-Za-z0-9]{30}$'}, rotated_at:dt}),
    devices:arr(obj({id:kindId('device'), type:c.deviceType, trusted:bool, created_at:dt, last_activity_at:dt, ip_address:str(2, 45)}), {maxItems:200}),
    new_device_login_protection:bool, security_stamp:str(1, 100),
    pending_email_change:nul(obj({new_email:c.email, code:{type:'string', pattern:'^[0-9]{6}$'}, requested_at:dt})),
    deleted_at:nul(dt)})
};

const premiumStatus = en('none', 'active', 'pending_cancellation', 'canceled');
const accountView = obj({id:any, name:nul(any), email:any, email_verified:bool, created_at:dt, avatar_color:nul(any), culture:any, time_zone:any,
  fingerprint_phrase:any, kdf:obj({type:any, iterations:int(1), memory_mib:nul(int(1)), parallelism:nul(int(1))}), key_rotated_at:nul(dt),
  master_password:obj({changed_at:dt, hint_set:bool}),
  two_step:obj({providers:arr(obj({provider:en(...TWO_STEP.map(p => p.provider)), name:any, description:any, premium:bool, enabled:bool, available:bool,
    unavailable_reason:any}, ['provider', 'name', 'description', 'premium', 'enabled', 'available'])), recovery_code_set:bool,
    pending:nul(obj({provider:any, started_at:dt}))}),
  api_key:obj({client_id:any, rotated_at:dt}), premium:obj({status:premiumStatus, source:nul(en('personal', 'organization'))}),
  pending_email_change:nul(obj({new_email:any, requested_at:dt})),
  organizations:arr(obj({id:any, name:any, plan:any, role:any, status:any, enabled:bool})),
  devices:arr(obj({id:any, name:any, type:en(...Object.keys(DEVICES)), trusted:bool, current:bool, first_login:dt, last_activity_at:dt, recently_active:any,
    pending_auth_request:nul(obj({id:any, fingerprint_phrase:any, requested_at:dt, ip_address:any}))})),
  pinned_shared_folders:arr(obj({organization_id:any, id:any, name:any})),
  new_device_login_protection:bool, deleted_at:nul(dt)});
const apiKey = obj({client_id:any, client_secret:any, scope:{const:'api'}, grant_type:{const:'client_credentials'}, rotated_at:dt});
const mp = {master_password:any};

const tools = [
  tool('keyhollow.account.get', true, 'Read Settings, My account and Security: name, email, avatar colour, fingerprint phrase, encryption key settings, which two-step providers are on (never their keys), Premium status and source, organizations, devices with "Recently active" and any pending log-in request from them, new device login protection, and a pending email change. No secret values.',
    {}, {account:accountView}),
  tool('keyhollow.account.update_profile', false, 'Change the account name or avatar colour (a hex colour, or null for the default) on My account.',
    {name:nul(any), avatar_color:nul(any)}, {account:accountView}),
  tool('keyhollow.account.change_email', false, 'Start an email change with the master password and the new email; a verification code goes to the account holder\'s Mail. Finish it with keyhollow.account.confirm_email_change.',
    {...mp, new_email:any}, c.message, ['master_password', 'new_email']),
  tool('keyhollow.account.confirm_email_change', false, 'Finish an email change with the emailed code. The email changes and the session logs out, as in the web vault.',
    {code:any}, {email:any, ...c.message, session:sessionView}, ['code']),
  tool('keyhollow.account.change_master_password', false, 'Change the master password (12 characters or more) with an optional hint of up to 50 characters, optionally rotating the account encryption key. Returns the strength meter and the breach count; the session logs out.',
    {current_master_password:any, new_master_password:any, confirm_new_master_password:any, hint:nul(any), rotate_key:bool},
    {strength:obj({score:int(0, 4), label:any, variant:any}), exposed_count:int(0), key_rotated:bool, ...c.message, session:sessionView},
    ['current_master_password', 'new_master_password']),
  tool('keyhollow.password.strength', true, 'Rate a typed password as the strength meter under it does: score 0 to 4 with the meter\'s label ("Weak", "Good" or "Strong") and colour, and warning, the dialog a master password form shows before saving a password that scores below 3. form is master_password (the default, Change master password, which counts the account\'s email and name against the password), takeover (the Takeover dialog; give emergency_id, and the grantor\'s email and name count) file_password (an export\'s file password, which has no warning), signup (Create account; give email and name, which count against the password) or item (an item\'s password, which has no warning). check_breaches also returns exposed_count, how often the household\'s exposure records say the password was found in data breaches, for the "Check known data breaches for this password" box and the item dialog\'s "Check if password has been exposed" button. The edit form keeps a saved password hidden until it is shown, so that button can give the item\'s id (and master_password when the item asks for it) in place of password; form is then item.',
    {password:any, form:any, emergency_id:any, email:any, name:any, check_breaches:bool, id:any, ...mp},
    {strength:obj({score:int(0, 4), label:any, variant:any}), warning:nul(obj({title:any, text:any})), exposed_count:nul(int(0))}, []),
  tool('keyhollow.account.two_step.set', false, 'Turn a two-step login provider on or off after the master password. Turning on takes two calls, as the dialogs do: without code the App returns an authenticator key, or emails a code; with code it turns the provider on. Passkey, YubiKey and Duo keep their entry with the reason they cannot work here.',
    {provider:any, enabled:bool, ...mp, code:any, email:any},
    {provider:any, setup:en('pending', 'code_sent', 'enabled', 'disabled'), key:nul(any), otpauth_uri:nul(any), email:nul(any), ...c.message},
    ['provider', 'enabled', 'master_password']),
  tool('keyhollow.account.two_step.recovery_code', true, 'Read the two-step login recovery code after the master password ("View recovery code"), in groups of four characters.',
    mp, {recovery_code:nul(any), ...c.message}, ['master_password']),
  tool('keyhollow.account.kdf.set', false, 'Change the encryption key settings on the Keys tab after the master password: PBKDF2 SHA-256 with 600,000 to 2,000,000 iterations, or Argon2id with 2 to 10 iterations, 16 to 1,024 MB and 1 to 16 threads.',
    {...mp, type:any, iterations:{type:'integer'}, memory_mib:nul({type:'integer'}), parallelism:nul({type:'integer'})},
    {kdf:obj({type:any, iterations:int(1), memory_mib:nul(int(1)), parallelism:nul(int(1))}), ...c.message}, ['master_password', 'type', 'iterations']),
  tool('keyhollow.account.api_key.view', true, 'Read the personal API key for the Bitwarden command-line client after the master password ("View API key").', mp, {api_key:apiKey}, ['master_password']),
  tool('keyhollow.account.api_key.rotate', false, 'Rotate the personal API key after the master password; the old secret stops working.', mp, {api_key:apiKey}, ['master_password']),
  tool('keyhollow.account.auth_request.answer', false, 'Answer another device\'s pending log-in request from the Devices tab ("Confirm access" or "Deny access"). Compare the fingerprint phrase that keyhollow.account.get shows for the device first.',
    {id:any, approved:bool}, {auth_request:obj({id:any, device_id:any, status:en('approved', 'denied'), answered_at:dt}), ...c.message}, ['id', 'approved']),
  tool('keyhollow.account.rotate_key', false, 'Rotate the account encryption key on the Keys tab after the master password. The fingerprint phrase changes and the session logs out.',
    mp, {key_rotated_at:dt, ...c.message, session:sessionView}, ['master_password']),
  tool('keyhollow.account.new_device_protection.set', false, 'Turn new device login protection on or off after the master password, as the "New device login" dialog does. The App stores the setting; its own log-ins always come from a known device, so no code is asked for. Turning it off without two-step login returns the dialog\'s warning.',
    {enabled:bool, ...mp}, {new_device_login_protection:bool, warning:nul(any), ...c.message}, ['enabled', 'master_password']),
  tool('keyhollow.account.deauthorize_sessions', false, 'Deauthorize every session after the master password; this session logs out and remembered two-step logins are forgotten.',
    mp, {...c.message, session:sessionView}, ['master_password']),
  tool('keyhollow.account.purge_vault', false, 'Purge the vault after the master password: every personal item, in the trash or not, and every folder is deleted for good. Organization items stay.',
    mp, {deleted_items:int(0), deleted_folders:int(0), ...c.message}, ['master_password']),
  tool('keyhollow.account.delete', false, 'Delete the account after the master password. Refused while the account owns a paid organization; a free organization it solely owns is deleted with it.',
    mp, {deleted_at:dt, deleted_organization_ids:arr(any), ...c.message}, ['master_password'])
];
// Sign-ups that sent their verification email and wait for the master password. The token
// is the one the emailed link carries.
const signups = arr(obj({email:c.email, name:nul(str(1, 50)), receive_marketing:bool, token:{type:'string', pattern:'^[0-9a-f]{32}$'}, requested_at:dt}), {maxItems:1000});
module.exports = {seed:{signups}, accountSeed:seed, tools, events:[]};
