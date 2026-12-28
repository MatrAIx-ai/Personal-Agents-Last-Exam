/*
 * Settings, My account: the profile form with "Customize avatar" and the fingerprint
 * phrase, the "Change email" form in its two steps, and the "Danger zone" with new
 * device login protection, "Deauthorize sessions", "Purge vault" and "Delete account".
 *
 *   ACCOUNT_ROUTES  the route /settings/account.
 *
 * The App's own sign-ins always come from a known device, so the protection setting is
 * stored and shown but never asks for a code. A change that ends the session (a new
 * email, deauthorizing sessions, deleting the account) returns to the log in page.
 */
import {h, cssVar} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go} from '../core/router.js';
import {button, busy, initials} from '../components/controls.js';
import {openDialog, simpleDialog, confirm} from '../components/dialog.js';
import {textField, passwordField, checkRequired, checkEmail} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {callout, helpLink} from '../components/callout.js';
import {verifyDialog} from '../components/verify.js';
import {settingsHeader, column, section} from './settings-common.js';

// The five preset colours of "Customize avatar", in the web vault's order.
const PALETTE = [['Teal', '#007c95'], ['Coral', '#c71800'], ['Blue', '#175ddc'], ['Green', '#008236'], ['Purple', '#8200db']];
const DEFAULT_AVATAR = '#8200db';
const TWO_STEP_EMAIL = 'Proceeding will change your account email address. It will not change the email address used for two-step login authentication. You can change this email address in the two-step login settings.';
const LOG_OUT_WARNING = 'Proceeding will log you out of your current session, requiring you to log back in. Active sessions on other devices may continue to remain active for up to one hour.';

async function accountPage(ctx) {
  const {account} = await read('keyhollow.account.get');
  settingsHeader(ctx, 'My account');
  ctx.shell.body.append(column([profile(ctx, account), changeEmail(ctx, account), dangerZone(ctx, account)]));
}

/* ---------------- profile ---------------- */

function profile(ctx, account) {
  const big = h('span', {class:'avatar avatar-2xl', 'aria-hidden':'true'});
  const name = textField({label:'Name', value:account.name || '', autocomplete:'name', onInput:() => drawAvatar()});
  const email = textField({label:'Email', value:account.email, readonly:true});
  // The initials follow the typed name at once, as the web vault's avatar does.
  const drawAvatar = () => { big.textContent = initials(name.input.value.trim() || account.email); cssVar(big, '--avatar', account.avatar_color || DEFAULT_AVATAR); };
  drawAvatar();
  const save = button('Save', {variant:'primary', type:'submit'});
  const form = h('form', {novalidate:true, class:'profile-form', 'aria-label':'Profile', onsubmit:event => {
    event.preventDefault();
    busy(save, async () => {
      try {
        await write('keyhollow.account.update_profile', {name:name.input.value});
        toast('Account saved');
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }},
  h('div', {class:'profile-grid'},
    h('div', {class:'profile-fields'}, name.el, email.el),
    h('div', {class:'profile-side'}, big,
      button('Customize', {icon:'pencil-square', onClick:() => customizeAvatar(ctx, account, name.input.value)}),
      h('hr', {class:'rule'}),
      h('p', {class:'fingerprint-line'}, 'Your account\'s fingerprint phrase:', helpLink('Learn about your account fingerprint phrase')),
      h('code', {class:'fingerprint-code'}, account.fingerprint_phrase))),
  save);
  return form;
}

function customizeAvatar(ctx, account, typedName) {
  let chosen = account.avatar_color;
  const letters = initials(typedName.trim() || account.email);
  const custom = h('input', {type:'color', class:'sr-only', tabindex:'-1', 'aria-hidden':'true'});
  const presets = PALETTE.map(([label, hex]) => cssVar(h('button', {type:'button', class:'avatar-choice', title:label, 'aria-label':label,
    onclick:() => pick(hex)}, letters), '--avatar', hex));
  const customButton = h('button', {type:'button', class:'avatar-choice custom', title:'Custom Color', 'aria-label':'Custom Color', onclick:() => {
    try { custom.showPicker(); } catch { custom.click(); }
  }}, icon('pencil-square'));
  custom.addEventListener('input', () => pick(custom.value, true));
  // Clicking the selected preset again clears the choice, which returns the avatar to its default colour.
  function pick(hex, fromPicker = false) {
    chosen = !fromPicker && chosen === hex ? null : hex.toLowerCase();
    draw();
  }
  function draw() {
    const preset = PALETTE.some(([, hex]) => hex === chosen);
    presets.forEach((b, i) => { b.classList.toggle('selected', PALETTE[i][1] === chosen); b.setAttribute('aria-pressed', String(PALETTE[i][1] === chosen)); });
    customButton.classList.toggle('selected', !!chosen && !preset);
    customButton.setAttribute('aria-pressed', String(!!chosen && !preset));
    if (chosen && !preset) {
      cssVar(customButton, '--avatar', chosen);
      customButton.classList.toggle('dark-mark', luminance(chosen) > 0.55);
    } else customButton.style.removeProperty('--avatar');
  }
  draw();
  const save = button('Save', {variant:'primary', onClick:() => busy(save, async () => {
    try {
      await write('keyhollow.account.update_profile', {avatar_color:chosen});
      toast('Avatar updated');
      dialog.close();
      ctx.refresh();
    } catch (error) { errorToast(error); }
  })});
  const dialog = openDialog({title:'Customize avatar', size:'large', body:[h('p', {class:'dialog-text'}, 'Pick an avatar color'),
    h('div', {class:'avatar-choices', role:'group', 'aria-label':'Pick an avatar color'}, presets, customButton, custom)],
    footer:[save, button('Close', {onClick:() => dialog.close()})]});
}
// The pencil on a custom colour turns black on light colours and white on dark ones.
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/* ---------------- change email ---------------- */

function changeEmail(ctx, account) {
  const twoStepEmail = account.two_step.providers.some(p => p.provider === 'email' && p.enabled);
  const password = passwordField({label:'Master password', required:true, autocomplete:'current-password'});
  const newEmail = textField({label:'New email', required:true, type:'email', autocomplete:'email'});
  const code = textField({label:'Code', required:true, autocomplete:'one-time-code'});
  const proceed = button('Continue', {variant:'primary', type:'submit'});
  const change = button('Change email', {variant:'primary', type:'submit'});
  const sentText = h('p', {class:'settings-text'});
  const stepTwo = h('div', {class:'email-step', hidden:true}, h('hr', {class:'rule'}), sentText, callout({type:'warning', text:LOG_OUT_WARNING}),
    h('div', {class:'half'}, code.el), h('div', {class:'st-buttons'}, change, button('Cancel', {variant:'ghost', onClick:() => showStep(1)})));
  let step = 1;
  function showStep(n, message) {
    step = n;
    password.input.disabled = newEmail.input.disabled = n === 2;
    proceed.hidden = n === 2;
    stepTwo.hidden = n === 1;
    if (n === 1) { code.input.value = ''; code.clearError(); password.input.focus(); }
    else { sentText.textContent = message; code.input.focus(); }
  }
  const form = h('form', {novalidate:true, 'aria-label':'Change email', onsubmit:event => {
    event.preventDefault();
    if (step === 1) {
      if (![checkRequired(password, password.input.value), checkEmail(newEmail, newEmail.input.value)].every(Boolean)) return;
      busy(proceed, async () => {
        try {
          const result = await write('keyhollow.account.change_email', {master_password:password.input.value, new_email:newEmail.input.value.trim()});
          showStep(2, result.message);
        } catch (error) { errorToast(error); }
      });
    } else {
      if (!checkRequired(code, code.input.value)) return;
      busy(change, async () => {
        try {
          await write('keyhollow.account.confirm_email_change', {code:code.input.value.trim()});
          toast('Please log back in.', {title:'Email saved'});
          go('/login');
        } catch (error) { errorToast(error); }
      });
    }
  }},
  twoStepEmail && callout({type:'warning', text:TWO_STEP_EMAIL}),
  h('div', {class:'half'}, password.el, newEmail.el), proceed, stepTwo);
  // An email change started earlier, here or through MCP, waits for its code.
  const pending = account.pending_email_change;
  if (pending) {
    newEmail.input.value = pending.new_email;
    queueMicrotask(() => showStep(2, `We have emailed a verification code to ${pending.new_email}. Please check your email for this code and enter it below to finalize the email address change.`));
  }
  return section('Change email', form, {level:'h1', className:'major'});
}

/* ---------------- danger zone ---------------- */

function dangerZone(ctx, account) {
  const protection = account.new_device_login_protection;
  const twoStep = account.two_step.providers.some(p => p.enabled);
  const p = text => h('p', {class:'dialog-text'}, text);
  const done = (title, message, route) => result => {
    if (!result) return;
    toast(message, {title});
    if (route) go(route); else ctx.refresh();
  };
  const newDeviceLogin = enabled => verifyDialog({title:'New device login',
    body:[p(enabled ? 'Proceed below to have Keyhollow send you verification emails when you login from a new device.'
      : 'Proceed below to turn off the verification emails Keyhollow sends when you login from a new device.'),
      !enabled && !twoStep && callout({type:'warning', text:'With new device login protection turned off, anyone with your master password can access your account from any device. To protect your account without verification emails, set up two-step login.'})],
    label:enabled ? 'Turn on' : 'Turn off', variant:enabled ? 'primary' : 'danger',
    run:password => write('keyhollow.account.new_device_protection.set', {enabled, master_password:password})})
    .then(result => { if (result) { toast(result.message); ctx.refresh(); } });
  const deauthorize = () => verifyDialog({title:'Deauthorize sessions',
    body:[p('Concerned your account is logged in on another device? Proceed below to deauthorize all computers or devices that you have previously used. This security step is recommended if you previously used a public computer or accidentally saved your password on a device that isn\'t yours. This step will also clear all previously remembered two-step login sessions.'),
      callout({type:'warning', text:'Proceeding will also log you out of your current session, requiring you to log back in. You will also be prompted for two-step login again, if set up. Active sessions on other devices may continue to remain active for up to one hour.'})],
    label:'Deauthorize sessions', variant:'danger', run:password => write('keyhollow.account.deauthorize_sessions', {master_password:password})})
    .then(done('All sessions deauthorized', 'Please log back in.', '/login'));
  const purge = () => verifyDialog({title:'Purge vault',
    body:[p('Proceed below to delete all items and folders in your vault. Items that belong to an organization that you share with will not be deleted.'),
      callout({type:'warning', text:'Purging your vault is permanent. It cannot be undone.'})],
    label:'Purge vault', variant:'danger', run:password => write('keyhollow.account.purge_vault', {master_password:password})})
    .then(result => { if (result) { toast(result.message); ctx.refresh(); } });
  async function deleteAccount() {
    const owned = account.organizations.filter(o => o.role === 'owner' && o.status === 'confirmed');
    if (owned.some(o => o.plan !== 'free')) {
      return simpleDialog({title:'Cannot delete account', type:'danger', buttons:[{label:'Close', value:null}],
        text:'You cannot delete your account while you are the owner of an organization. Transfer ownership or delete the organization first.'});
    }
    if (owned.length && !await confirm({title:'Delete account', accept:'Delete account', cancel:'Cancel',
      text:'You are the owner of at least one organization. Deleting your account will also delete any organizations you are the sole owner of.'})) return null;
    return verifyDialog({title:'Delete account', body:[p('Proceed below to delete your account and all vault data.'),
      callout({type:'warning', text:'Deleting your account is permanent. It cannot be undone.'})],
    label:'Delete account', variant:'danger', run:password => write('keyhollow.account.delete', {master_password:password})})
      .then(done('Account deleted', 'Your account has been closed and all associated data has been deleted.', '/login'));
  }
  const buttons = [
    protection ? button('Turn off new device login protection', {variant:'danger', onClick:() => newDeviceLogin(false)})
      : button('Turn on new device login protection', {onClick:() => newDeviceLogin(true)}),
    button('Deauthorize sessions', {variant:'danger', onClick:deauthorize}),
    button('Purge vault', {variant:'danger', onClick:purge}),
    button('Delete account', {variant:'danger', onClick:deleteAccount})];
  return section('Danger zone', h('div', {class:'danger-box'}, buttons), {level:'h1', className:'major st-danger-zone'});
}

export const ACCOUNT_ROUTES = [{path:'/settings/account', layout:'app', title:'My account', page:accountPage}];
