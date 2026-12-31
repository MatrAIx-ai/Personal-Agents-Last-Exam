/*
 * Settings, Security: the tab bar and its five tabs. Session timeout saves each change
 * at once; Master password rates the new password with the strength meter, asks
 * before a weak one, changes the password and logs out, and below it Log in with
 * passkey stays clickable and says why it is not available; Two-step login sets up the email and
 * authenticator providers and shows the recovery code; Devices lists the account's
 * devices and answers another device's log-in request; Keys changes the encryption
 * key settings, rotates the account key and shows or rotates the API key.
 *
 *   SECURITY_ROUTES  /settings/security, which opens Session timeout, and
 *                    /settings/security/:tab.
 *
 * Every account in Keyhollow has a master password, so every tab shows.
 */
import {h, clear, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {dateTime} from '../core/format.js';
import {button, iconButton, busy, copyToClipboard} from '../components/controls.js';
import {openDialog, confirm} from '../components/dialog.js';
import {openPopover} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {textField, passwordField, selectField, checkbox, checkRequired, checkEmail, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {callout, badge, outsideLink, helpLink} from '../components/callout.js';
import {verifyDialog} from '../components/verify.js';
import {strengthMeter, confirmWeak} from '../components/strength.js';
import {qrCode} from '../components/qr.js';
import {settingsHeader, column, section, paragraph} from './settings-common.js';
import {notHere} from '../components/unavailable.js';

const TABS = [['session-timeout', 'Session timeout'], ['password', 'Master password'], ['two-factor', 'Two-step login'],
  ['device-management', 'Devices'], ['security-keys', 'Keys']];
const PASSKEY_REASON = 'Log in with passkey needs a hardware or platform authenticator, which the test browser cannot provide.';
const BREACH_REASON = 'Checking a typed password needs Have I Been Pwned\'s range service, which Keyhollow does not reach.';
const value = n => n.input.value;

async function securityPage(ctx) {
  const tab = TABS.find(([key]) => key === ctx.params.tab);
  if (!tab) return go('/settings/security/session-timeout', {replace:true});
  ctx.shell.title(tab[1]);
  settingsHeader(ctx, 'Security', {tabs:TABS.map(([key, label]) => ({label, href:href('/settings/security/' + key), active:key === tab[0]}))});
  const draw = {'session-timeout':sessionTimeout, password:masterPassword, 'two-factor':twoStep, 'device-management':devices, 'security-keys':keys}[tab[0]];
  ctx.shell.body.append(await draw(ctx));
  // Bitwarden keeps Log in with passkey under the master password form, not on a tab of its own.
  if (tab[0] === 'password') ctx.shell.body.append(passkeys());
}

/* ---------------- Session timeout ---------------- */

const TIMEOUTS = [['1', '1 minute'], ['5', '5 minutes'], ['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['240', '4 hours'],
  ['on_restart', 'On browser refresh'], ['custom', 'Custom']];

function sessionTimeout(ctx) {
  let saved = ctx.data.preferences.session_timeout;
  const timeout = selectField({label:'Timeout', options:TIMEOUTS.map(([v, label]) => ({value:v, label})), value:saved.timeout});
  const hours = textField({label:'Hours', type:'number', inputmode:'numeric'});
  const minutes = textField({label:'Minutes', type:'number', inputmode:'numeric'});
  const custom = h('div', {class:'field-row'}, hours.el, minutes.el);
  const action = selectField({label:'Timeout action', options:[{value:'lock', label:'Lock'}, {value:'logout', label:'Log out'}], value:saved.action});
  function fill() {
    timeout.select.value = saved.timeout;
    action.select.value = saved.action;
    custom.hidden = saved.timeout !== 'custom';
    const total = saved.custom ? saved.custom.hours * 60 + saved.custom.minutes : Number(saved.timeout) || 15;
    hours.input.value = String(Math.floor(total / 60));
    minutes.input.value = String(total % 60);
    syncLimits();
  }
  function syncLimits() {
    hours.input.min = '0';
    minutes.input.min = Number(hours.input.value) === 0 ? '1' : '0';
    minutes.input.max = '59';
  }
  const number = (field, min, max) => {
    const raw = value(field).trim(), n = Number(raw);
    if (raw === '') { field.setError(MESSAGES.required); return null; }
    if (!Number.isInteger(n) || n < min) { field.setError(`Input value must be at least ${min}.`); return null; }
    if (max !== undefined && n > max) { field.setError(`Input value must not exceed ${max}.`); return null; }
    field.clearError();
    return n;
  };
  async function save(patch) {
    try {
      const {preferences} = await write('keyhollow.preferences.set', {session_timeout:patch});
      saved = preferences.session_timeout;
    } catch (error) { errorToast(error); }
    fill();
  }
  function saveCustom() {
    syncLimits();
    const h1 = number(hours, 0), m1 = number(minutes, h1 === 0 ? 1 : 0, 59);
    if (h1 === null || m1 === null) return;
    if (saved.timeout === 'custom' && saved.custom?.hours === h1 && saved.custom?.minutes === m1) return;
    save({timeout:'custom', custom:{hours:h1, minutes:m1}});
  }
  timeout.select.addEventListener('change', () => {
    if (timeout.select.value === 'custom') { custom.hidden = false; saveCustom(); return; }
    save({timeout:timeout.select.value, custom:null});
  });
  hours.input.addEventListener('change', saveCustom);
  minutes.input.addEventListener('change', saveCustom);
  action.select.addEventListener('change', async () => {
    if (action.select.value === 'logout' && !await confirm({title:'Timeout action confirmation',
      text:'Logging out will remove all access to your vault and requires online authentication after the timeout period. Are you sure you want to use this setting?'})) {
      action.select.value = 'lock';
      if (saved.action === 'lock') return;
    }
    save({action:action.select.value});
  });
  fill();
  return column([h('h2', {class:'settings-section-title'}, 'Session timeout'), timeout.el, custom, action.el], {narrow:true});
}

/* ---------------- Master password ---------------- */

const SCORE_LABEL = ['Weak', 'Weak', 'Weak', 'Good', 'Strong'];
// Master password requirements bind owners too. The account holder reads the Policies
// page of each organization they manage; the App checks every binding policy on save.
async function masterPasswordRules(ctx) {
  const rules = [];
  for (const org of ctx.data.adminOrganizations) {
    try {
      const {policies} = await read('keyhollow.policies.list', {organization_id:org.id});
      const policy = policies.find(p => p.type === 1 && p.enabled);
      if (policy) rules.push(policy.data);
    } catch { /* this role does not reach the organization's policies */ }
  }
  if (!rules.length) return null;
  const max = key => Math.max(0, ...rules.map(r => r[key] ?? 0)), any = key => rules.some(r => r[key]);
  return {min_complexity:max('min_complexity'), min_length:max('min_length'), require_upper:any('require_upper'), require_lower:any('require_lower'),
    require_numbers:any('require_numbers'), require_special:any('require_special')};
}
export function policyList(rule) {
  return h('ul', {class:'st-policy-list'}, [
    rule.min_complexity > 0 && `Minimum complexity score of ${SCORE_LABEL[rule.min_complexity]} (${rule.min_complexity})`,
    rule.min_length > 0 && `Minimum length of ${rule.min_length}`,
    rule.require_upper && 'Contain one or more uppercase characters',
    rule.require_lower && 'Contain one or more lowercase characters',
    rule.require_numbers && 'Contain one or more numbers',
    rule.require_special && 'Contain one or more of the following special characters !@#$%^&*'].filter(Boolean).map(t => h('li', {}, t)));
}

// The show or hide toggles of one form are linked, so revealing one field reveals all of them.
export function linkToggles(fields) {
  let syncing = false;
  for (const field of fields) {
    field.toggle.addEventListener('click', () => {
      if (syncing) return;
      syncing = true;
      queueMicrotask(() => {
        const shown = field.revealed();
        for (const other of fields) if (other !== field && other.revealed() !== shown) other.toggle.click();
        syncing = false;
      });
    });
  }
}

async function masterPassword(ctx) {
  const rule = await masterPasswordRules(ctx);
  const minimum = Math.max(12, rule?.min_length ?? 0);
  const current = passwordField({label:'Current master password', required:true, autocomplete:'current-password'});
  const next = passwordField({label:'New master password', required:true, autocomplete:'new-password',
    hint:`Important: Your master password cannot be recovered if you forget it! ${minimum} character minimum.`});
  const meter = strengthMeter({input:next.input, form:'master_password'});
  const confirmField = passwordField({label:'Confirm new master password', required:true, autocomplete:'new-password'});
  const hint = textField({label:'Master password hint', onInput:() => countHint()});
  const countHint = () => hint.setHint(`If you forget your password, the password hint can be sent to your email. ${[...value(hint)].length}/50 character maximum.`);
  countHint();
  linkToggles([current, next, confirmField]);
  const breach = checkbox({label:'Check known data breaches for this password', checked:false});
  const rotate = checkbox({label:'Also rotate my account\'s encryption key', onChange:async () => {
    if (!rotate.input.checked) return;
    const sure = await confirm({title:'Rotate encryption key', text:'After updating your encryption key, you are required to log out and back in to all Keyhollow applications that you are currently using (such as the mobile app or browser extensions). Failure to log out and back in (which downloads your new encryption key) may result in data corruption. We will attempt to log you out automatically, however, it may be delayed. Any account restricted exports you have saved will become invalid. Are you sure you want to rotate your account\'s encryption key?'});
    if (!sure) rotate.input.checked = false;
  }});
  const submit = button('Change master password', {variant:'primary', type:'submit'});
  const form = h('form', {novalidate:true, 'aria-label':'Change master password', onsubmit:event => {
    event.preventDefault();
    const fields = [checkRequired(current, value(current)), checkRequired(next, value(next)) && lengthOk(), checkRequired(confirmField, value(confirmField)) && matches(), hintOk()];
    if (!fields.every(Boolean)) return;
    busy(submit, async () => {
      try {
        // A weak password asks first, as the web vault does before it checks the policy.
        if (!await confirmWeak(await meter.check())) return;
        await write('keyhollow.account.change_master_password', {current_master_password:value(current), new_master_password:value(next),
          confirm_new_master_password:value(confirmField), hint:value(hint).trim() || null, rotate_key:rotate.input.checked});
        toast('Master password saved');
        go('/login');
      } catch (error) { errorToast(error); }
    });
  }},
  callout({type:'warning', text:'After changing your password, you will need to log in with your new password. Active sessions on other devices will be logged out within one hour.'}),
  rule && callout({type:'info', text:['One or more organization policies require your master password to meet the following requirements:', policyList(rule)]}),
  current.el, next.el, meter.el, confirmField.el, hint.el,
  h('div', {class:'check-stack'}, withReason(breach.el, BREACH_REASON), h('div', {class:'check-with-help'}, rotate.el, helpLink('Impact of rotating your encryption key'))),
  submit);
  breach.input.disabled = true;
  breach.input.setAttribute('aria-describedby', breach.el.getAttribute('aria-describedby'));
  function lengthOk() {
    if ([...value(next)].length < minimum) { next.setError(MESSAGES.min(minimum)); return false; }
    if (value(next) === value(current)) { next.setError('Your new password cannot be the same as your current password.'); return false; }
    next.clearError();
    return true;
  }
  function matches() {
    if (value(confirmField) !== value(next)) { confirmField.setError('Master password confirmation does not match.'); return false; }
    confirmField.clearError();
    return true;
  }
  function hintOk() {
    const text = value(hint).trim();
    if ([...text].length > 50) { hint.setError(MESSAGES.max(50)); return false; }
    if (text && text === value(next)) { hint.setError('Your password hint cannot be the same as your password.'); return false; }
    hint.clearError();
    return true;
  }
  return column([h('h1', {class:'settings-section-title tab-title'}, 'Change master password'), form], {narrow:true});
}

/* ---------------- Passkeys ---------------- */

function passkeys() {
  return column([
    h('div', {class:'settings-section-head start'}, h('h2', {}, 'Log in with passkey'), badge('Off')),
    paragraph('Use a generated passkey that will automatically log you in without a password. Biometrics, like facial recognition or fingerprint, or another FIDO2 security method will verify your identity. ',
      outsideLink('Learn more about passwordless')),
    h('div', {class:'st-buttons'}, notHere(button('Turn on', {variant:'primary'}), {feature:'Log in with passkey', reason:PASSKEY_REASON, quiet:true})),
    callout({text:PASSKEY_REASON})], {className:'passkey-section'});
}

/* ---------------- Two-step login ---------------- */

const PROVIDER_ICON = {email:'send', authenticator:'mobile', passkey:'passkey', yubikey:'key', duo:'provider'};

function twoStep(ctx) {
  const {account} = ctx.data;
  const recovery = button('View recovery code', {className:'warning', onClick:() => verifyDialog({title:'Two-step login', subtitle:'Recovery code', label:'Continue',
    run:password => read('keyhollow.account.two_step.recovery_code', {master_password:password}),
    after:(result, dialog) => {
      clear(dialog.body, h('p', {class:'dialog-text'}, result.message),
        result.recovery_code && h('p', {class:'recovery-code'}, result.recovery_code));
      clear(dialog.footer, result.recovery_code && button('Print code', {variant:'primary', onClick:() => window.print()}),
        button('Close', {onClick:() => dialog.close(result)}));
    }})});
  const rows = account.two_step.providers.map(p => {
    let manage;
    if (!p.available) manage = notHere(button('Manage'), {feature:p.name, reason:p.unavailable_reason});
    else if (p.premium && !ctx.data.premium) manage = withReason(button('Manage'), 'A Premium membership is required to use this feature.');
    else manage = button('Manage', {onClick:() => manageProvider(ctx, p)});
    return h('li', {class:'st-provider-row'},
      h('span', {class:'st-provider-picture', 'aria-hidden':'true'}, icon(PROVIDER_ICON[p.provider])),
      h('div', {class:'st-provider-text'},
        h('h3', {}, p.name, p.enabled && h('span', {class:'turned-on', role:'img', 'aria-label':'Turned on', title:'Turned on'}, icon('check')),
          p.premium && badge('Premium', 'brand')),
        h('p', {}, p.description)),
      manage);
  });
  return column([
    h('h1', {class:'settings-section-title tab-title'}, 'Two-step login'),
    paragraph('Secure your account by requiring an additional step when logging in.'),
    callout({type:'warning', text:'Your single-use recovery code can be used to turn off two-step login in the event that you lose access to your two-step login provider. Keyhollow recommends you write down the recovery code and keep it in a safe place.',
      actions:recovery}),
    h('h2', {class:'settings-section-title'}, 'Providers'),
    h('ul', {class:'st-provider-list', 'aria-label':'Providers'}, rows)]);
}

async function manageProvider(ctx, provider) {
  // The verification dialog checks the master password with a read that changes nothing;
  // the provider's dialog then sends it with each change, as the web vault keeps the verified secret.
  let password = null;
  await verifyDialog({title:'Two-step login', subtitle:provider.name, label:'Continue',
    run:async secret => { await read('keyhollow.account.two_step.recovery_code', {master_password:secret}); password = secret; return true; }});
  if (password === null) return;
  providerDialog(ctx, provider, password);
}

function providerDialog(ctx, provider, password) {
  let changed = false, enabled = provider.enabled;
  const dialog = openDialog({title:'Two-step login', subtitle:provider.name, size:provider.provider === 'authenticator' ? 'large' : 'default',
    onClose:() => { if (changed) ctx.refresh(); }});
  const set = args => write('keyhollow.account.two_step.set', {provider:provider.provider, master_password:password, ...args});
  const close = button('Close', {onClick:() => dialog.close()});

  function turnedOn() {
    clear(dialog.body, callout({type:'success', title:'Turned on', text:'This two-step login provider is active on your account.'}));
    const off = button('Turn off', {variant:'primary', onClick:async () => {
      if (!await confirm({title:'Turn off', text:'Are you sure you want to turn off this two-step login provider?'})) return;
      await busy(off, async () => {
        try {
          const result = await set({enabled:false});
          changed = true;
          toast(result.message);
          dialog.close();
        } catch (error) { errorToast(error); }
      });
    }});
    clear(dialog.footer, off, close);
  }

  async function authenticatorSetup() {
    let setup;
    try { setup = await set({enabled:true}); } catch (error) { errorToast(error); dialog.close(); return; }
    const code = textField({label:'Verification code', required:true, autocomplete:'one-time-code', inputmode:'numeric'});
    const turnOn = button('Turn on', {variant:'primary', type:'submit'});
    const form = h('form', {novalidate:true, id:'authenticator-form', onsubmit:event => {
      event.preventDefault();
      if (!checkRequired(code, value(code))) return;
      if (value(code).replace(/\s/g, '').length < 6) { code.setError(MESSAGES.min(6)); return; }
      busy(turnOn, async () => {
        try { await set({enabled:true, code:value(code).replace(/\s/g, '')}); changed = enabled = true; turnedOn(); }
        catch (error) { errorToast(error); }
      });
    }},
    h('p', {class:'dialog-text'}, 'Download an authenticator app such as ', outsideLink('Aegis'), ', ', outsideLink('2FAS'), ', or ', outsideLink('Bitwarden Authenticator'), '.'),
    h('div', {class:'store-badges'}, withReason(button('Download on App Store', {icon:'download'}), 'The App Store is an outside site, and Keyhollow runs without outside sites.'),
      withReason(button('Get it on Google Play', {icon:'download'}), 'Google Play is an outside site, and Keyhollow runs without outside sites.')),
    h('p', {class:'dialog-text'}, setup.message),
    h('div', {class:'qr-block'}, qrCode(setup.otpauth_uri, {label:'QR code for the authenticator key'}),
      h('code', {class:'authenticator-key', title:'Key'}, setup.key.match(/.{1,4}/g).join(' ')),
      iconButton('clone', 'Copy key', {onClick:() => copyToClipboard(setup.key, 'Key')})),
    code.el);
    turnOn.setAttribute('form', 'authenticator-form');
    clear(dialog.body, form);
    clear(dialog.footer, turnOn, close);
    code.input.focus();
  }

  function emailSetup() {
    const email = textField({label:'1. Enter the email that you wish to receive verification codes', required:true, type:'email', value:ctx.data.account.email});
    const code = textField({label:'2. Enter the resulting 6 digit verification code from the email', required:true, autocomplete:'one-time-code', inputmode:'numeric'});
    const sent = h('span', {class:'sent-note', hidden:true}, icon('check-circle'), 'Email sent');
    const send = button('Send email', {variant:'primary', onClick:() => {
      if (!checkEmail(email, value(email))) return;
      busy(send, async () => {
        try { await set({enabled:true, email:value(email).trim()}); sent.hidden = false; }
        catch (error) { errorToast(error); }
      });
    }});
    const turnOn = button('Turn on', {variant:'primary', type:'submit'});
    const form = h('form', {novalidate:true, id:'email-two-step-form', onsubmit:event => {
      event.preventDefault();
      if (!checkRequired(code, value(code))) return;
      busy(turnOn, async () => {
        try { await set({enabled:true, code:value(code).trim()}); changed = enabled = true; turnedOn(); }
        catch (error) { errorToast(error); }
      });
    }}, h('p', {class:'dialog-text'}, 'Follow these steps to set up two-step login with email:'), email.el, h('div', {class:'st-buttons form-gap'}, send, sent), code.el);
    turnOn.setAttribute('form', 'email-two-step-form');
    clear(dialog.body, form);
    clear(dialog.footer, turnOn, close);
  }

  if (enabled) turnedOn();
  else if (provider.provider === 'authenticator') { clear(dialog.body, h('p', {class:'dialog-text'}, 'Loading')); authenticatorSetup(); }
  else emailSetup();
}

/* ---------------- Devices ---------------- */

const DEVICE_ICON = {web:'browser', desktop:'desktop', sdk:'desktop', server:'desktop', mobile:'mobile', cli:'cli', extension:'puzzle'};

function devices(ctx) {
  const {account} = ctx.data;
  // No sort is active at first, so the rows keep the App's order: this session, then
  // pending requests, then the most recent activity.
  let sort = null;
  const rank = d => d.current ? 0 : d.pending_auth_request ? 1 : 2;
  const KEYS = {name:d => d.name.toLowerCase(), recent:d => rank(d) * 1e13 - Date.parse(d.last_activity_at), first:d => Date.parse(d.first_login)};
  const sorted = () => {
    const list = [...account.devices];
    if (sort) list.sort((a, b) => { const x = KEYS[sort.key](a), y = KEYS[sort.key](b); return (x < y ? -1 : x > y ? 1 : 0) * (sort.direction === 'desc' ? -1 : 1); });
    return list;
  };
  const columns = [
    {key:'name', label:'Device', sortable:true, className:'col-device', render:d => h('div', {class:'device-cell'},
      h('span', {class:'device-icon', 'aria-hidden':'true'}, icon(DEVICE_ICON[d.type.split('_')[0]] || 'desktop')),
      h('div', {class:'device-text'}, d.pending_auth_request ? h('button', {type:'button', class:'link-button', onclick:() => loginRequest(ctx, d)}, d.name)
        : h('span', {class:'device-name'}, d.name), d.trusted && h('small', {class:'muted'}, 'Trusted')))},
    {key:'recent', label:'Recently active', sortable:true, className:'col-recent', render:d => d.recently_active === 'Current session' ? badge('Current session', 'brand')
      : d.recently_active === 'Request pending' ? badge('Request pending', 'warning') : d.recently_active || ''},
    {key:'first', label:'First login', sortable:true, className:'col-first', render:d => dateTime(d.first_login)}];
  const holder = h('div', {class:'table-card'});
  function draw() {
    const table = dataTable({label:'Devices', rowKey:d => d.id, sort:sort || undefined, columns, rows:sorted(), onSort:key => {
      sort = {key, direction:sort?.key === key && sort.direction === 'asc' ? 'desc' : 'asc'};
      draw();
    }});
    clear(holder, h('div', {class:'table-scroll'}, table.el));
  }
  draw();
  const help = iconButton('question-circle', 'What is a device?', {onClick:event => openPopover(event.currentTarget,
    h('div', {class:'popover-text'}, h('strong', {}, 'What is a device?'),
      h('p', {}, 'A device is a unique installation of the Keyhollow app where you have logged in. Reinstalling, clearing app data, or clearing your cookies could result in a device appearing multiple times.')),
    {label:'What is a device?'})});
  return column([h('div', {class:'settings-section-head start'}, h('h1', {class:'tab-title'}, 'Devices'), help),
    paragraph('Your account was logged in to each of the devices below.'), holder]);
}

function loginRequest(ctx, device) {
  const request = device.pending_auth_request, email = ctx.data.account.email;
  // The App's clock is not on the page; the session's start is the latest time the page knows.
  const minutes = Math.floor((Date.parse(ctx.session.since) - Date.parse(request.requested_at)) / 60000);
  const row = (label, content, mono) => h('div', {class:'request-row'}, h('strong', {}, label), h('span', {class:mono ? 'mono fingerprint-code' : null}, content));
  const answer = approved => busy(approved ? confirmButton : denyButton, async () => {
    try {
      const result = await write('keyhollow.account.auth_request.answer', {id:request.id, approved});
      toast(result.message, {variant:approved ? 'success' : 'info'});
      dialog.close();
      ctx.refresh();
    } catch (error) { errorToast(error); }
  });
  const confirmButton = button('Confirm access', {variant:'primary', onClick:() => answer(true)});
  const denyButton = button('Deny access', {onClick:() => answer(false)});
  const dialog = openDialog({title:'Login request', body:[h('p', {class:'dialog-text'}, `Access attempt by ${email}`),
    row('Fingerprint phrase', request.fingerprint_phrase, true), row('Device Type', device.name), row('Location', request.ip_address || ''),
    row('Time', minutes > 0 ? `Requested ${minutes} minutes ago` : 'Just now')], footer:[confirmButton, denyButton]});
}

/* ---------------- Keys ---------------- */

const KDF = {
  pbkdf2:{label:'PBKDF2 SHA-256', fields:[['iterations', 'KDF iterations', 600000, 600000, 2000000, 'We recommend 600,000 or more']]},
  argon2id:{label:'Argon2id', fields:[['memory_mib', 'KDF memory (MB)', 32, 16, 1024], ['iterations', 'KDF iterations', 6, 2, 10], ['parallelism', 'KDF parallelism', 4, 1, 16]]}
};

function keys(ctx) {
  const {account} = ctx.data;
  return h('div', {class:'keys-grid'}, encryptionSettings(ctx, account), rotateKey(), apiKey());
}

function encryptionSettings(ctx, account) {
  const algorithm = selectField({label:'Algorithm', value:account.kdf.type, options:Object.entries(KDF).map(([v, k]) => ({value:v, label:k.label})),
    labelEnd:iconButton('question-circle', 'About encryption algorithms', {onClick:event => openPopover(event.currentTarget,
      h('div', {class:'popover-text'}, h('strong', {}, 'About encryption algorithms'),
        h('p', {}, 'PBKDF2-SHA256 is a well-tested encryption method that balances security and performance. Good for all users.'),
        h('p', {}, 'Argon2id offers stronger protection against modern attacks. Best for advanced users with powerful devices.'),
        outsideLink('Learn more', {iconName:'external-link'})), {label:'About encryption algorithms'})})});
  const holder = h('div', {class:'kdf-fields'});
  let fields = [];
  function drawFields(type, current) {
    fields = KDF[type].fields.map(([key, label, fallback, min, max, hint]) => {
      const field = textField({label, type:'number', inputmode:'numeric', hint, value:String(current?.[key] ?? fallback)});
      Object.assign(field.input, {min:String(min), max:String(max)});
      return {key, min, max, field};
    });
    clear(holder, fields.map(f => f.field.el));
  }
  drawFields(account.kdf.type, account.kdf);
  // Switching the algorithm resets the fields to that algorithm's defaults.
  algorithm.select.addEventListener('change', () => drawFields(algorithm.select.value, algorithm.select.value === account.kdf.type ? account.kdf : null));
  const update = button('Update encryption settings', {variant:'primary', onClick:() => {
    const values = {};
    const ok = fields.map(({key, min, max, field}) => {
      const raw = value(field).trim(), n = Number(raw);
      if (raw === '') { field.setError(MESSAGES.required); return false; }
      if (!Number.isInteger(n) || n < min) { field.setError(`Input value must be at least ${min}.`); return false; }
      if (n > max) { field.setError(`Input value must not exceed ${max}.`); return false; }
      field.clearError();
      values[key] = n;
      return true;
    }).every(Boolean);
    if (!ok) return;
    const type = algorithm.select.value;
    verifyDialog({title:'Update your encryption settings', label:'Update settings', closeLabel:'Cancel',
      run:password => write('keyhollow.account.kdf.set', {master_password:password, type, iterations:values.iterations,
        memory_mib:type === 'argon2id' ? values.memory_mib : null, parallelism:type === 'argon2id' ? values.parallelism : null})})
      .then(result => { if (result) { toast(result.message); ctx.refresh(); } });
  }});
  return section('Encryption key settings', [
    paragraph('Choose how Keyhollow should encrypt your vault data. All options are secure, but stronger methods offer better protection - especially against brute-force attacks. Keyhollow recommends the default setting for most users.'),
    paragraph('Increasing the values above the default will improve security, but your vault may take longer to unlock as a result.'),
    h('div', {class:'kdf-form'}, algorithm.el, holder), update], {className:'keys-section'});
}

function rotateKey() {
  const open = () => {
    const field = passwordField({label:'Master password', required:true, autocomplete:'current-password'});
    const submit = button('Rotate key', {variant:'primary', type:'submit'});
    const form = h('form', {novalidate:true, id:'rotate-key-form', onsubmit:event => {
      event.preventDefault();
      if (!checkRequired(field, value(field))) return;
      busy(submit, async () => {
        try {
          const result = await write('keyhollow.account.rotate_key', {master_password:value(field)});
          dialog.close();
          toast(result.message);
          go('/login');
        } catch (error) { errorToast(error); }
      });
    }}, h('p', {class:'dialog-text'}, 'Generate a new key and re-encrypt all vault data. This is recommended if you believe your account may have been compromised.'),
    callout({text:'You\'ll be logged out and prompted to re-authenticate. To avoid data corruption, do not close your browser until the process is complete.'}), field.el);
    submit.setAttribute('form', 'rotate-key-form');
    const dialog = openDialog({title:'Rotate account encryption key', body:form, footer:[submit, button('Cancel', {onClick:() => dialog.close()})]});
  };
  return section('Rotate account encryption key', [
    paragraph('Rotating your account\'s encryption key generates a new encryption key that is used to re-encrypt all vault data. You should consider rotating your encryption key if your account has been compromised.'),
    button('Rotate key', {variant:'primary', onClick:open})], {className:'keys-section'});
}

function apiKey() {
  const intro = 'Your API key can be used to authenticate in the Bitwarden CLI.';
  const show = (result, dialog) => {
    const k = result.api_key;
    const line = (label, text) => h('div', {class:'api-line'}, h('strong', {}, label), h('code', {}, text));
    clear(dialog.body, callout({type:'warning', text:'Your API key is an alternative authentication mechanism. It should be kept secret.'}),
      h('div', {class:'callout info api-key'}, icon('key'), h('div', {class:'callout-body'}, h('p', {class:'callout-title'}, 'OAuth 2.0 Client Credentials'),
        line('client_id:', k.client_id), line('client_secret:', k.client_secret), line('scope:', k.scope), line('grant_type:', k.grant_type))));
    clear(dialog.footer, button('Close', {onClick:() => dialog.close(result)}));
  };
  const view = () => verifyDialog({title:'API Key', label:'View API key', body:h('p', {class:'dialog-text'}, intro),
    run:password => read('keyhollow.account.api_key.view', {master_password:password}), after:show});
  const rotate = () => verifyDialog({title:'API Key', label:'Rotate API key',
    body:h('p', {class:'dialog-text'}, 'Rotating the API key will invalidate the previous key. You can rotate your API key if you believe that the current key is no longer safe to use.'),
    run:password => write('keyhollow.account.api_key.rotate', {master_password:password}), after:show});
  return section('API Key', [paragraph(intro), h('div', {class:'st-buttons'}, button('View API key', {onClick:view}), button('Rotate API key', {onClick:rotate}))],
    {className:'keys-section'});
}

export const SECURITY_ROUTES = [
  {path:'/settings/security', layout:'app', title:'Session timeout', page:() => go('/settings/security/session-timeout', {replace:true})},
  {path:'/settings/security/:tab', layout:'app', title:'Security', page:securityPage}
];
