/*
 * Admin Console, Settings (inventory section 8) and Integrations (section 9):
 * Organization info with its danger zone (Delete organization and Purge vault),
 * Policies with every policy's drawer, Two-step login, Import and Export work through the
 * tools. Claimed domains, Device approvals and Integrations keep their pages and controls,
 * disabled, each with the reason it cannot work here: they need an outside identity
 * provider, DNS records or outside services. Duo, Single sign-on and SCIM stay clickable
 * and say that they are not available here.
 *
 *   SETTINGS_ROUTES
 */
import {h, clear, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {button, iconButton, busy, avatar} from '../components/controls.js';
import {openDialog, confirm, simpleDialog} from '../components/dialog.js';
import {formField, textBox, passwordField, selectBox, checkbox, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {needsUpgrade} from '../components/upgrade.js';
import {strengthMeter} from '../components/strength.js';
import {base, guard, denied, settingsCrumbs, settingsHome, outsideLink} from './admin-common.js';
import {download} from '/shared/client.js';
import {notHere} from '../components/unavailable.js';
import {verifyDialog} from '../components/verify.js';
import {callout} from '../components/callout.js';

const IDP = 'Single sign-on needs an outside identity provider, which Keyhollow does not reach.';

/* ---------------- Organization info (inventory 8.1) ---------------- */

async function organizationInfo(ctx) {
  if (!guard(ctx, 'organization_info')) return;
  const org = ctx.organization, info = org.info;
  ctx.shell.header({breadcrumbs:settingsCrumbs(ctx, 'Organization info')});
  const name = textBox({value:org.name});
  const nameField = formField({label:'Organization name', required:true, control:name.box});
  const email = textBox({value:info.billing_email, type:'email'});
  const emailField = formField({label:'Billing email', required:true, control:email.box});
  const save = button('Save', {variant:'primary', type:'submit'});
  const form = h('form', {class:'org-info', novalidate:true, id:'org-info-form', onsubmit:async event => {
    event.preventDefault();
    const n = name.input.value.trim(), e = email.input.value.trim();
    let ok = true;
    if (!n) { nameField.setError(MESSAGES.required); ok = false; } else if ([...n].length > 50) { nameField.setError(MESSAGES.max(50)); ok = false; } else nameField.clearError();
    if (!e) { emailField.setError(MESSAGES.required); ok = false; } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { emailField.setError(MESSAGES.email); ok = false; }
    else if (e.length > 256) { emailField.setError(MESSAGES.max(256)); ok = false; } else emailField.clearError();
    if (!ok) return;
    await busy(save, async () => {
      try {
        const result = await write('keyhollow.organization.update', {organization_id:org.id, name:n, billing_email:e});
        toast(result.message);
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }}, h('div', {class:'org-info-grid'}, h('div', {}, nameField.el, emailField.el),
    h('div', {class:'org-identity'}, avatar({name:org.name, avatar_color:'#5a6d91'}),
      h('hr', {}), h('p', {}, 'Your organization\'s fingerprint phrase:', ' ', notHere(iconButton('question-circle', 'Learn about your account fingerprint phrase'), {feature:'The page this link opens', quiet:true,
        reason:'The fingerprint phrase article is on Bitwarden\'s help centre, an outside site; Keyhollow runs without outside sites.'})),
      h('code', {class:'fingerprint'}, info.fingerprint_phrase))), save);
  save.setAttribute('form', 'org-info-form');
  const SETTINGS = [['allow_admin_access_all', 'Allow owners and admins to manage all shared folders and items from the Admin Console'],
    ['limit_collection_creation', 'Restrict shared folder creation to owners and admins'], ['limit_collection_deletion', 'Restrict shared folder deletion to owners and admins'],
    ['limit_item_deletion', ['Restrict item deletion to members with the ', h('em', {}, 'Manage'), ' permission']]];
  const boxes = SETTINGS.map(([key, label]) => [key, checkbox({label, checked:info.settings[key]})]);
  const saveSettings = button('Save', {variant:'primary', onClick:event => busy(event.currentTarget, async () => {
    try {
      const result = await write('keyhollow.organization.update', {organization_id:org.id, settings:Object.fromEntries(boxes.map(([key, c]) => [key, c.input.checked]))});
      toast(result.message);
      ctx.refresh();
    } catch (error) { errorToast(error); }
  })});
  const api = ['teams', 'enterprise'].includes(org.plan) ? h('section', {class:'settings-block'}, h('h2', {}, 'API Key'),
    h('p', {}, 'Your API key can be used to authenticate to the Bitwarden public API.', ' ', outsideLink('Learn more about Bitwarden\'s API')),
    h('div', {class:'button-row'}, button('View API key', {onClick:() => apiKeyDialog(org, 'view')}), button('Rotate API key', {onClick:() => apiKeyDialog(org, 'rotate')}))) : null;
  ctx.shell.body.append(h('div', {class:'settings-page'}, form, api,
    h('section', {class:'settings-block'}, h('h2', {}, 'Shared folders settings'),
      h('p', {}, 'Configure how shared folders behave within the organization vault.', ' ', outsideLink('Learn more about shared folders')),
      boxes.map(([, c]) => c.el), saveSettings),
    h('section', {class:'settings-block'}, h('h2', {class:'danger-title'}, 'Danger zone'), h('div', {class:'danger-zone'},
      button('Delete organization', {variant:'danger', onClick:() => deleteOrganization(ctx)}),
      button('Purge vault', {variant:'danger', onClick:() => purgeVault(ctx)})))));
}

// The identity check both danger zone dialogs share: the master password with a show or hide toggle.
function identityCheck() {
  const field = passwordField({label:'Master password', required:true, autocomplete:'current-password', hint:'Confirm your identity to continue.'});
  return field;
}
const TYPE_NAMES = [['login', 'Login', 'Logins'], ['note', 'Secure note', 'Secure notes'], ['card', 'Card', 'Cards'], ['identity', 'Identity', 'Identities'],
  ['ssh_key', 'SSH key', 'SSH keys']];

// "Delete organization" (inventory 8.1): a warning, the items it deletes by type, and the master password.
function deleteOrganization(ctx) {
  const org = ctx.organization, counts = org.info.item_counts, password = identityCheck();
  const kinds = TYPE_NAMES.filter(([type]) => counts[type] > 0);
  const remove = button('Delete organization', {variant:'danger', onClick:async event => {
    if (!password.input.value) { errorToast(new Error('Master password is required.')); return; }
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.organization.delete', {organization_id:org.id, master_password:password.input.value});
        toast(result.message, {title:'Organization deleted'});
        d.close();
        go('/vault');
      } catch (error) { errorToast(error); }
    });
  }});
  const d = openDialog({title:'Delete organization', body:[
    h('div', {class:'callout warning'}, icon('warning'), h('div', {}, h('p', {}, `Deleting ${org.name} is permanent and irreversible.`))),
    kinds.length ? h('div', {class:'delete-summary'}, h('p', {}, `Enter the master password to confirm deletion of ${org.name} and all associated data. Vault data in ${org.name} includes:`),
      h('ul', {}, kinds.map(([type, one, many]) => h('li', {}, counts[type] + ' ' + (counts[type] === 1 ? one : many)))),
      h('p', {}, 'User accounts will remain active after deletion but will no longer be associated to this organization.')) : null,
    password.el], footer:[remove, button('Cancel', {onClick:() => d.close()})]});
  password.input.focus();
}

// "Purge vault" (inventory 8.1): every item of the organization goes after the master password.
function purgeVault(ctx) {
  const org = ctx.organization, password = identityCheck();
  const purge = button('Purge vault', {variant:'danger', onClick:async event => {
    if (!password.input.value) { errorToast(new Error('Master password is required.')); return; }
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.organization.purge_vault', {organization_id:org.id, master_password:password.input.value});
        toast(result.message);
        d.close();
        go(base(org) + '/vault');
      } catch (error) { errorToast(error); }
    });
  }});
  const d = openDialog({title:'Purge vault', body:[h('p', {}, 'Proceed below to delete all items in the organization\'s vault.'),
    h('div', {class:'callout warning'}, icon('warning'), h('div', {}, h('p', {}, 'Purging your vault is permanent. It cannot be undone.'))), password.el],
  footer:[purge, button('Close', {onClick:() => d.close()})]});
  password.input.focus();
}

/* ---------------- Policies (inventory 8.2) ---------------- */

const CATEGORIES = ['Data controls', 'Authentication', 'Vault management'];
const SINGLE_ORG = 'You must enable the single organization membership policy before enabling this one.';
const DRAWER_TEXT = {
  3:'Members cannot join other organization vaults. Existing members who belong to other organizations will have their access revoked when this policy is enabled. This policy won\'t be enforced for owners and admins.',
  21:'Manage how members use Send and share Vault items. This policy won\'t be enforced for owners and admins.',
  10:'Do not allow members to export their vault data. This policy won\'t be enforced for owners and admins.',
  4:'Require members to log in using SSO. This policy won\'t be enforced for owners and admins.',
  0:'Require members to set up two-step login. This policy won\'t be enforced for owners and admins.',
  19:'Block members from using your claimed domain to create Bitwarden accounts outside of your organization vault.',
  16:'Set a default for which parts of a website address (URI) need to match for Bitwarden to suggest a login for autofill. This policy won\'t be enforced for owners and admins.',
  12:'When users launch an app from your identity provider, their login details will be automatically filled and submitted, creating a one-click, secure login.',
  15:'Do not allow members to create and store credit card items. When this policy is turned on, existing cards will be automatically hidden.'};
// Policies whose form writes its own paragraph instead of the standard description.
const OWN_TEXT = new Set([5, 1, 8, 9, 2, 11]);
const PREREQUISITE = {8:SINGLE_ORG, 4:SINGLE_ORG, 9:SINGLE_ORG, 16:SINGLE_ORG, 22:SINGLE_ORG,
  19:['Before turning on this policy, you must claim a domain.', ' ', 'Learn more about claimed domains'],
  20:'The single organization membership policy must be turned on before activating this policy.'};
const WARNING = {0:'Enabling this policy will revoke any users who do not have two-step login enabled on their accounts. Affected users will be notified by email.'};

function switchControl(label, checked) {
  const input = h('input', {type:'checkbox', role:'switch', class:'switch', checked});
  return {input, el:h('label', {class:'switch-row'}, input, h('span', {}, label))};
}
const numberBox = (label, value, min, max, {hint} = {}) => {
  const box = textBox({type:'number', value:value === null || value === undefined ? '' : String(value)});
  if (min !== undefined) box.input.min = String(min);
  if (max !== undefined) box.input.max = String(max);
  const field = formField({label, control:box.box, hint});
  return {field, input:box.input, value:() => box.input.value === '' ? null : Number(box.input.value),
    check() {
      const v = box.input.value === '' ? null : Number(box.input.value);
      if (v !== null && min !== undefined && v < min) { field.setError(`Input value must be at least ${min}.`); return false; }
      if (v !== null && max !== undefined && v > max) { field.setError(`Input value must not exceed ${max}.`); return false; }
      field.clearError(); return true;
    }};
};
const selectField = (label, options, value) => { const s = selectBox({options, value}); return {field:formField({label, control:s.box}), select:s.select}; };

// Each policy's form: {el, value() -> {enabled, data}, valid()}. data uses the App's option names.
function policyForm(policy, ctx) {
  const d = policy.data, t = policy.type;
  const enable = switchControl(t === 21 ? 'Enable Send' : t === 20 ? 'Enable banner' : 'Enable policy', t === 21 ? policy.status === 'on' || !policy.revision_date : policy.enabled);
  const simple = extra => ({el:h('div', {}, enable.el, extra), value:() => ({enabled:enable.input.checked, data:{}}), valid:() => true});
  switch (t) {
    case 5: return {el:h('div', {}, h('p', {}, 'All member items will be owned and managed by the organization. This policy won\'t be enforced for owners and admins. ',
      outsideLink('Learn more about centralized ownership'), '.'), h('p', {}, h('strong', {}, 'Benefits:')),
      h('ul', {class:'bullets'}, h('li', {}, 'Gain full visibility into credential health, including shared and unshared items.'),
        h('li', {}, 'Easily transfer items during member offboarding and succession, ensuring there are no access gaps.'),
        h('li', {}, 'Give all users a dedicated My items space for managing their own logins.')), enable.el),
      value:() => ({enabled:enable.input.checked, data:{enable_individual_items_transfer:false}}), valid:() => true};
    case 21: {
      const types = [['text', 'Text'], ['file', 'File']].map(([v, label]) => [v, checkbox({label, checked:d.allowed_send_types.includes(v)})]);
      const who = selectField('Access options', [{value:'any', label:'Any'}, {value:'email_verification', label:'Email verification'}, {value:'password', label:'Password set by member'}], d.who_can_access);
      const domains = textBox({value:d.allowed_domains || ''});
      const domainField = formField({label:'Allowed domains', control:domains.box, hint:'Separate domains with a comma'});
      const enforce = checkbox({label:'Enforce deletion date', checked:d.deletion_hours !== null});
      const hours = selectField('Deletion date', [[1, '1 hour'], [24, '1 day'], [48, '2 days'], [72, '3 days'], [168, '7 days'], [336, '14 days'], [720, '30 days']]
        .map(([v, label]) => ({value:String(v), label})), String(d.deletion_hours ?? 72));
      const showEmail = checkbox({label:'Always show member\'s email address with recipients', checked:d.disable_hide_email});
      const typeGroup = h('fieldset', {class:'check-group'}, h('legend', {}, 'Send types'), types.map(([, c]) => c.el));
      const options = h('div', {}, typeGroup, who.field.el, domainField.el, h('p', {class:'muted small'}, 'Additional options'), enforce.el, hours.field.el, showEmail.el);
      const sync = () => {
        options.hidden = !enable.input.checked;
        domainField.el.hidden = who.select.value !== 'email_verification';
        hours.field.el.hidden = !enforce.input.checked;
      };
      who.select.addEventListener('change', () => { if (who.select.value !== 'email_verification') domains.input.value = ''; sync(); });
      enforce.input.addEventListener('change', () => { if (enforce.input.checked) hours.select.value = '72'; sync(); });
      enable.input.addEventListener('change', sync);
      sync();
      return {el:h('div', {}, enable.el, options), value:() => ({enabled:enable.input.checked, data:{allowed_send_types:types.filter(([, c]) => c.input.checked).map(([v]) => v),
        who_can_access:who.select.value, allowed_domains:who.select.value === 'email_verification' ? (domains.input.value.trim() || null) : null,
        disable_hide_email:showEmail.input.checked, deletion_hours:enforce.input.checked ? Number(hours.select.value) : null}}),
      valid:() => types.some(([, c]) => c.input.checked) && (who.select.value !== 'email_verification' || !domains.input.value.trim() ||
        domains.input.value.split(',').map(s => s.trim()).filter(Boolean).every(s => /^[^\s@]+\.[^\s@.]+$/.test(s)))};
    }
    case 1: {
      const enforce = checkbox({label:'Require existing members to change their passwords', checked:d.enforce_on_login});
      const complexity = selectField('Minimum complexity score', [{value:'', label:'-- Select --'}, ...[0, 1, 2, 3, 4].map(n => ({value:String(n),
        label:(n < 3 ? 'Weak' : n === 3 ? 'Good' : 'Strong') + ` (${n})`}))], d.min_complexity === null ? '' : String(d.min_complexity));
      const length = numberBox('Minimum character length', d.min_length, 12, 128);
      const req = [['require_upper', 'Uppercase'], ['require_lower', 'Lowercase'], ['require_numbers', 'Numbers'], ['require_special', 'Special characters (e.g. !, @, $)']]
        .map(([key, label]) => [key, checkbox({label, checked:d[key]})]);
      return {el:h('div', {}, h('p', {}, 'Set requirements for master password strength.'), enable.el, enforce.el, complexity.field.el, length.field.el,
        h('p', {class:'muted small'}, 'Character requirements'), req.map(([, c]) => c.el)),
      value:() => ({enabled:enable.input.checked, data:{enforce_on_login:enforce.input.checked, min_complexity:complexity.select.value === '' ? null : Number(complexity.select.value),
        min_length:length.value(), ...Object.fromEntries(req.map(([key, c]) => [key, c.input.checked]))}}),
      valid:() => length.check() && length.value() !== null};
    }
    case 8: {
      const auto = checkbox({label:'Automatically enroll new members in account recovery', checked:d.auto_enroll_enabled});
      const sync = () => { auto.input.disabled = !enable.input.checked; if (!enable.input.checked) auto.input.checked = false; };
      enable.input.addEventListener('change', sync); sync();
      return {el:h('div', {}, h('p', {}, 'Allow admins to help members regain access to their accounts when they\'re enrolled in ', outsideLink('account recovery'),
        '. Once this policy is turned on, existing members can enroll and, if you choose, new members will be automatically enrolled.'), enable.el, auto.el),
      value:() => ({enabled:enable.input.checked, data:{auto_enroll_enabled:auto.input.checked}}), valid:() => true};
    }
    case 9: {
      const type = selectField('Maximum allowed timeout', [{value:'', label:'-- Select --'}, {value:'immediately', label:'Immediately'}, {value:'custom', label:'Custom'},
        {value:'on_system_lock', label:'On system lock'}, {value:'on_app_restart', label:'On app restart'}, {value:'never', label:'Never'}], d.type ?? '');
      const hoursBox = numberBox('Hours', d.type === 'custom' ? Math.floor(d.minutes / 60) : 8, 0);
      const minutesBox = numberBox('Minutes', d.type === 'custom' ? d.minutes % 60 : 0, 0, 59);
      const action = selectField('Session timeout action', [{value:'', label:'User preference'}, {value:'lock', label:'Lock'}, {value:'logout', label:'Log out'}], d.action ?? '');
      const custom = h('div', {class:'field-row'}, hoursBox.field.el, minutesBox.field.el);
      let previous = type.select.value;
      const sync = () => { custom.hidden = type.select.value !== 'custom'; };
      type.select.addEventListener('change', async () => {
        const next = type.select.value;
        let ok = true;
        if (next === 'never') ok = await simpleDialog({title:'Are you certain you want to allow a maximum timeout of "Never" for all members?', type:'warning',
          text:'This option will save your members\' encryption keys on their devices. If you choose this option, ensure that their devices are adequately protected.',
          buttons:[{label:'Yes', value:true, variant:'primary'}, {label:'No', value:false}]});
        if (next === 'on_system_lock') ok = await simpleDialog({title:'"System lock" will only apply to the browser and desktop app', type:'info',
          text:'The mobile and web app will use "on app restart" as their maximum allowed timeout, since the option is not supported.',
          buttons:[{label:'Continue', value:true, variant:'primary'}, {label:'Cancel', value:false}]});
        if (!ok) type.select.value = previous;
        previous = type.select.value;
        sync();
        type.select.dispatchEvent(new Event('input', {bubbles:true}));
      });
      sync();
      return {el:h('div', {}, h('p', {}, 'Set a maximum session timeout for all members except owners.'), enable.el, type.field.el, custom, action.field.el),
        value:() => ({enabled:enable.input.checked, data:{type:type.select.value || null,
          minutes:type.select.value === 'custom' ? (hoursBox.value() || 0) * 60 + (minutesBox.value() || 0) : type.select.value ? 480 : null, action:action.select.value || null}}),
        valid:() => !!type.select.value && (type.select.value !== 'custom' || (hoursBox.check() && minutesBox.check() && hoursBox.value() !== null && minutesBox.value() !== null))};
    }
    case 2: {
      const kind = selectField('Password type', [{value:'', label:'User preference'}, {value:'password', label:'Password'}, {value:'passphrase', label:'Passphrase'}], d.override_password_type ?? '');
      const min = numberBox('Minimum length', d.min_length, 5, 128), nums = numberBox('Minimum numbers', d.min_numbers, 0, 9), special = numberBox('Minimum special characters', d.min_special, 0, 9);
      const words = numberBox('Minimum number of words', d.min_number_words, 3, 20);
      const boxes = [['use_upper', 'Uppercase'], ['use_lower', 'Lowercase'], ['use_numbers', 'Numbers'], ['use_special', 'Special characters (e.g. !, @, $)']]
        .map(([key, label]) => [key, checkbox({label, checked:d[key]})]);
      const phrase = [['capitalize', 'Uppercase'], ['include_number', 'Numbers']].map(([key, label]) => [key, checkbox({label, checked:d[key]})]);
      const password = h('div', {}, h('h3', {}, 'Generated password'), h('div', {class:'field-row'}, min.field.el, nums.field.el, special.field.el),
        h('p', {class:'muted small'}, 'Character requirements'), boxes.map(([, c]) => c.el));
      const passphrase = h('div', {}, h('h3', {}, 'Generated passphrase'), words.field.el, h('p', {class:'muted small'}, 'Character requirements'), phrase.map(([, c]) => c.el));
      const sync = () => { password.hidden = kind.select.value === 'passphrase'; passphrase.hidden = kind.select.value === 'password'; };
      kind.select.addEventListener('change', sync); sync();
      return {el:h('div', {}, h('p', {}, 'Select a set of minimum requirements for any member-generated passwords.'), enable.el, kind.field.el, password, passphrase),
        value:() => ({enabled:enable.input.checked, data:{override_password_type:kind.select.value || null, min_length:min.value(), min_numbers:nums.value(),
          min_special:special.value(), ...Object.fromEntries(boxes.map(([k, c]) => [k, c.input.checked])), min_number_words:words.value(),
          ...Object.fromEntries(phrase.map(([k, c]) => [k, c.input.checked]))}}),
        valid:() => [min, nums, special, words].map(x => x.check()).every(Boolean)};
    }
    case 16: {
      const match = selectField('Default URI match detection', [{value:'domain', label:'Base domain'}, {value:'host', label:'Host'}, {value:'exact', label:'Exact'},
        {value:'never', label:'Never'}], d.uri_match_detection);
      return {el:h('div', {}, enable.el, match.field.el), value:() => ({enabled:enable.input.checked, data:{uri_match_detection:match.select.value}}), valid:() => !!match.select.value};
    }
    case 22: {
      const DEFAULT = policy.default_data.rules_url, isCustom = d.rules_url && d.rules_url !== DEFAULT;
      const name = uniqueId('rule-set');
      const radio = (value, label, hint) => h('label', {class:'radio-option'}, h('input', {type:'radio', name, value, checked:(value === 'custom') === !!isCustom}),
        h('span', {}, label, h('small', {class:'muted'}, hint)));
      const group = h('fieldset', {class:'check-group'}, h('legend', {}, 'Autofill rule set'), radio('default', 'Default', 'Use the Bitwarden-reviewed autofill rule set.'),
        radio('custom', 'Custom', 'Enter your own custom rule set.'));
      const url = textBox({value:isCustom ? d.rules_url.replace(/^https:\/\//, '') : '', prefix:'https://'});
      const urlField = formField({label:'Custom rule set', required:true, control:url.box, hint:outsideLink('Learn more about custom rules')});
      url.input.addEventListener('blur', () => { url.input.value = url.input.value.replace(/^https:\/\//i, ''); });
      const chosen = () => group.querySelector('input:checked').value;
      const sync = () => { urlField.el.hidden = chosen() !== 'custom'; };
      group.addEventListener('change', sync); sync();
      const full = () => 'https://' + url.input.value.trim().replace(/^https:\/\//i, '').replace(/\/+$/, '');
      return {el:h('div', {}, enable.el, group, urlField.el), value:() => ({enabled:enable.input.checked, data:{rules_url:chosen() === 'custom' ? full() : DEFAULT}}),
        valid:(show = false) => {
          if (chosen() !== 'custom') { urlField.clearError(); return true; }
          let ok = false;
          try { ok = !!url.input.value.trim() && !/^[a-z]+:/i.test(url.input.value.trim()) && new URL(full()).protocol === 'https:'; } catch { ok = false; }
          if (ok) urlField.clearError(); else if (show) urlField.setError('Enter a valid URL for a custom rule set.');
          return ok;
        }};
    }
    case 12: {
      const host = textBox({value:d.idp_host || ''});
      return {el:h('div', {}, enable.el, formField({label:'Identity provider host', control:host.box,
        hint:'Enter your identity provider host URL. Enter multiple URLs by separating with a comma.'}).el),
      value:() => ({enabled:enable.input.checked, data:{idp_host:host.input.value.trim() || null}}), valid:() => true};
    }
    case 11: return {...simple(null), el:h('div', {}, h('p', {}, 'Enable autofill on page load setting in the browser extension for all existing and new members. Once this policy is on, members must adjust their personal settings to turn on autofill. Be aware that compromised or untrustworthy websites can ',
      outsideLink('exploit autofill on page load'), '.'), enable.el)};
    case 20: {
      const header = textBox({value:d.header || ''}), desc = textBox({value:d.description || '', multiline:true, rows:3}), buttonText = textBox({value:d.button_text || ''});
      const headerField = formField({label:'Header', control:header.box, hint:'Maximum of 40 characters'});
      const descField = formField({label:'Description', required:true, control:desc.box, hint:'Maximum of 250 characters'});
      const buttonField = formField({label:'Button', control:buttonText.box, hint:'Maximum of 20 characters',
        labelEnd:h('span', {class:'help-mark', title:'You must enter a header to create a button.'}, icon('question-circle', {label:'You must enter a header to create a button.'}))});
      const every = checkbox({label:'Show after every login', checked:d.show_after_every_login, description:''});
      const everyHint = h('p', {class:'field-hint'}, 'Users will see the message after every login even if they dismiss it.');
      const sync = () => {
        const on = enable.input.checked;
        for (const input of [header.input, desc.input, every.input]) input.disabled = !on;
        buttonText.input.disabled = !on || !header.input.value.trim();
      };
      enable.input.addEventListener('change', sync); header.input.addEventListener('input', sync); sync();
      return {el:h('div', {}, enable.el, h('h3', {}, 'Create banner message'), headerField.el, descField.el, buttonField.el, every.el, everyHint),
        value:() => ({enabled:enable.input.checked, data:enable.input.checked ? {header:header.input.value.trim() || null, description:desc.input.value.trim() || null,
          button_text:buttonText.input.value.trim() || null, show_after_every_login:every.input.checked} : {}}),
        valid:(show = false) => {
          if (!enable.input.checked) return true;
          let ok = true;
          const check = (field, test, message) => { if (test) { if (show) field.setError(message); ok = false; } else field.clearError(); };
          check(headerField, header.input.value.trim().length > 40, 'Enter a header under 40 characters.');
          check(descField, !desc.input.value.trim() ? true : desc.input.value.trim().length > 250, !desc.input.value.trim() ? 'Enter a description.' : 'Enter a description under 250 characters.');
          check(buttonField, buttonText.input.value.trim().length > 20, 'Create a button that\'s under 20 characters.');
          return ok;
        }};
    }
    default: return simple(null);
  }
}

// The side drawer with the "Discard edits" check, which the shared drawer does not have.
function openPolicyDrawer(ctx, policy, onSaved) {
  const form = policyForm(policy, ctx);
  let dirty = false, saved = false;
  const titleId = uniqueId('drawer-title');
  const badge = h('span', {class:['badge', policy.status === 'on' && 'success']}, policy.status === 'on' ? 'On' : 'Off');
  const prerequisite = PREREQUISITE[policy.type];
  const body = h('div', {class:'dialog-body policy-body'},
    prerequisite ? h('div', {class:'callout'}, icon('info'), h('div', {}, h('p', {class:'callout-title'}, 'Prerequisite'),
      h('p', {}, Array.isArray(prerequisite) ? [prerequisite[0], prerequisite[1], outsideLink(prerequisite[2])] : prerequisite))) : null,
    WARNING[policy.type] ? h('div', {class:'callout warning'}, icon('warning'), h('div', {}, WARNING[policy.type])) : null,
    OWN_TEXT.has(policy.type) ? null : h('p', {}, DRAWER_TEXT[policy.type] || policy.description), form.el);
  const start = JSON.stringify(form.value());
  const save = button('Save', {variant:'primary', disabled:true});
  const refreshSave = () => { save.disabled = JSON.stringify(form.value()) === start || !form.valid(); };
  body.addEventListener('input', () => { dirty = true; refreshSave(); });
  body.addEventListener('change', () => { dirty = true; refreshSave(); });
  // A field's error shows once the field is left, as the web vault marks touched fields.
  body.addEventListener('focusout', event => { if (event.target.matches('input:not([type=checkbox]):not([type=radio]), textarea')) form.valid(true); });
  const el = h('dialog', {class:'drawer policy-drawer', 'aria-labelledby':titleId});
  const attemptClose = async () => {
    if (dirty && !saved) {
      const choice = await simpleDialog({title:'Discard edits', text:'If you close this view, your unsaved edits will be discarded.', type:null,
        buttons:[{label:'Discard edits', value:true, variant:'danger'}, {label:'Back to editing', value:false}]});
      if (!choice) return false;
    }
    saved = true;
    el.close();
    return true;
  };
  el.addEventListener('cancel', event => { event.preventDefault(); attemptClose(); });
  el.append(h('header', {class:'dialog-header'}, h('h2', {id:titleId}, policy.name), badge, iconButton('close', 'Close', {large:true, onClick:attemptClose})), body,
    h('footer', {class:'dialog-footer'}, save));
  save.addEventListener('click', () => busy(save, async () => {
    if (!form.valid(true)) return;
    const {enabled, data} = form.value();
    try {
      const result = await write('keyhollow.policy.set', {organization_id:ctx.organization.id, type:policy.type, enabled, data});
      toast(result.message);
      saved = true;
      el.close();
      onSaved();
    } catch (error) { errorToast(error); }
  }));
  el.addEventListener('close', () => el.remove());
  document.body.append(el);
  el.showModal();
  return {close:attemptClose};
}

async function policiesPage(ctx) {
  const org = ctx.organization;
  // Bitwarden refuses Policies on a plan without them, with no upgrade page and no Settings entry.
  if (!guard(ctx, 'policies')) return;
  ctx.shell.header({breadcrumbs:settingsCrumbs(ctx, 'Policies')});
  const slot = h('div', {class:'policy-list'});
  ctx.shell.body.append(slot);
  let policies = [], drawer = null;
  async function load() {
    try { policies = (await read('keyhollow.policies.list', {organization_id:org.id})).policies; } catch (error) { return errorToast(error); }
    clear(slot, CATEGORIES.map(category => {
      const list = policies.filter(p => p.shown && p.category === category);
      if (!list.length) return null;
      return h('section', {class:'policy-section'}, h('h2', {}, category), h('div', {class:'policy-group', role:'group', 'aria-label':category},
        list.map(p => h('button', {type:'button', class:'policy-row', 'data-type':String(p.type), onclick:() => open(p)},
          h('span', {class:'policy-text'}, h('span', {class:'policy-name'}, p.name), h('span', {class:'policy-desc'}, p.description)),
          h('span', {class:['badge', p.status === 'on' && 'success']}, p.status === 'on' ? 'On' : 'Off')))));
    }));
  }
  async function open(p) {
    if (drawer && !await drawer.close()) return;
    const row = slot.querySelector(`[data-type="${p.type}"]`);
    drawer = openPolicyDrawer(ctx, p, load);
    document.querySelector('dialog.policy-drawer')?.addEventListener('close', () => { drawer = null; row?.focus(); });
  }
  await load();
  const deep = ctx.query.policyId !== undefined ? policies.find(p => String(p.type) === String(ctx.query.policyId) && p.shown) : null;
  if (deep) open(deep);
  return {async update(next) {
    const target = next.query.policyId !== undefined ? policies.find(p => String(p.type) === String(next.query.policyId) && p.shown) : null;
    if (target) open(target);
  }, destroy() { if (drawer) document.querySelector('dialog.policy-drawer')?.close(); }};
}

/* ---------------- Two-step login (inventory 8.3) ---------------- */

async function twoStepPage(ctx) {
  const org = ctx.organization;
  if (org.me.role !== 'owner' || !['teams', 'enterprise'].includes(org.plan)) return denied(ctx);
  ctx.shell.header({breadcrumbs:settingsCrumbs(ctx, 'Two-step login')});
  const b = base(org);
  const intro = org.plan === 'enterprise'
    ? [h('p', {}, 'Enforce Bitwarden Two-step Login options for members by using the ', h('a', {href:href(b + '/settings/policies')}, 'Two-step Login Policy.'), h('br'),
      'To enforce Two-step Login through Duo, use the options below.'), h('p', {}, 'If you have setup SSO or plan to, Two-step Login may already be enforced through your Identity Provider.')]
    : [h('p', {}, 'Enable two-step login for your organization.', h('br'), 'To enforce Two-step Login through Duo, use the options below.')];
  ctx.shell.body.append(h('div', {class:'settings-page'}, intro, h('h2', {class:'section-title'}, 'Providers'),
    h('div', {class:'provider-row'}, h('span', {class:'provider-logo', 'aria-hidden':'true'}, 'Duo'),
      h('div', {class:'provider-text'}, h('strong', {}, 'Duo (Organization)'),
        h('p', {}, 'Verify with Duo Security for your organization using the Duo Mobile app, SMS, phone call, or U2F security key.')),
      notHere(button('Manage'), {feature:'Duo (Organization)', reason:'Duo is an outside service that checks each log in against the Duo Admin panel; Keyhollow does not reach outside services.'}))));
}

/* ---------------- Import (inventory 8.4) ---------------- */

const FORMATS = [['bitwarden_json', 'Bitwarden (json)', 'Use the Bitwarden JSON file from Tools, Export vault, or a password-protected one.'],
  ['bitwarden_csv', 'Bitwarden (csv)', 'Use the Bitwarden CSV file from Tools, Export vault. It holds logins and secure notes.'],
  ['chrome_csv', 'Chrome', 'In Chrome, open Password Manager, Settings, then Download file under Export passwords.']];
const TYPE_ROWS = [['login', 'Login', 'globe'], ['card', 'Card', 'credit-card'], ['identity', 'Identity', 'id-card'], ['note', 'Secure note', 'sticky-note'], ['ssh_key', 'SSH key', 'key']];

async function importPage(ctx) {
  if (!guard(ctx, 'import_export')) return;
  const org = ctx.organization;
  ctx.shell.header({breadcrumbs:settingsCrumbs(ctx, 'Import')});
  let collections = [];
  try { collections = (await read('keyhollow.collections.list', {organization_id:org.id})).collections; } catch (error) { errorToast(error); }
  const folder = selectBox({options:[{value:'', label:'-- Select --'}, ...collections.map(c => ({value:c.id, label:c.name}))], value:''});
  const format = selectBox({options:[{value:'', label:'-- Select --'}, {group:'Common formats', options:FORMATS.map(([value, label]) => ({value, label}))}], value:''});
  const formatField = formField({label:'File format', required:true, control:format.box,
    hint:'Keyhollow reads Bitwarden (json), Bitwarden (csv) and Chrome files; the other formats need their vendors\' parsers, which Keyhollow does not include.'});
  const instructions = h('div', {});
  const file = h('input', {type:'file', class:'sr-only', 'aria-label':'Select the import file'});
  const fileName = h('span', {class:'muted'}, 'No file selected');
  file.addEventListener('change', () => { fileName.textContent = file.files[0]?.name || 'No file selected'; });
  const paste = textBox({multiline:true, rows:6});
  format.select.addEventListener('change', () => {
    const f = FORMATS.find(x => x[0] === format.select.value);
    clear(instructions, f ? h('div', {class:'callout'}, icon('info'), h('div', {}, h('p', {class:'callout-title'}, f[1] + ' Instructions'), h('p', {}, f[2]))) : null);
  });
  const importButton = button('Import', {variant:'primary', onClick:event => busy(event.currentTarget, run)});
  ctx.shell.body.append(h('div', {class:'settings-page'},
    h('h2', {class:'section-title import-heading'}, 'Destination'), h('div', {class:'card'}, formField({label:'Shared folder', control:folder.box}).el),
    h('h2', {class:'section-title import-heading'}, 'Data'), h('div', {class:'card'}, formatField.el, instructions,
      formField({label:'Select the import file', control:h('div', {class:'file-pick'}, h('label', {class:'button'}, h('span', {}, 'Choose File'), file), fileName)}).el,
      formField({label:'or copy/paste the import file contents', control:paste.box}).el),
    importButton));
  async function run() {
    if (!format.select.value) return formatField.setError(MESSAGES.required);
    formatField.clearError();
    if (!await confirm({title:'Warning', text:`You are importing data to ${org.name}. Your data may be shared with members of this organization. Do you want to proceed?`})) return;
    const contents = file.files[0] ? await file.files[0].text() : paste.input.value;
    if (!contents.trim()) return errorToast(new Error('Select a file.'));
    let filePassword;
    if (format.select.value === 'bitwarden_json') {
      try { const parsed = JSON.parse(contents); if (parsed?.encrypted && parsed.passwordProtected) filePassword = await askFilePassword(); } catch { /* the tool reports the format */ }
      if (filePassword === null) return;
    }
    try {
      const result = await write('keyhollow.vault.import', {organization_id:org.id, format:format.select.value, contents, ...(folder.select.value ? {collection_id:folder.select.value} : {}),
        ...(filePassword ? {file_password:filePassword} : {})});
      await (result.skipped.length ? skippedDialog(result.skipped) : successDialog(result));
      go(base(org) + '/vault');
    } catch (error) {
      if (needsUpgrade(error)) return errorToast(error);
      errorDialog(error.message);
    }
  }
}
function askFilePassword() {
  return new Promise(resolve => {
    let answer = null;
    const field = passwordField({label:'Confirm file password', required:true});
    const ok = button('Import', {variant:'primary', onClick:() => { if (!field.input.value) return field.setError(MESSAGES.required); answer = field.input.value; d.close(); }});
    const d = openDialog({title:'Confirm vault import', size:'small', onClose:() => resolve(answer),
      body:[h('p', {}, 'This file is password-protected. Please enter the file password to import data.'), field.el], footer:[ok, button('Cancel', {onClick:() => d.close()})]});
  });
}
function resultDialog(options) {
  return new Promise(resolve => { const d = openDialog({...options, onClose:resolve}); options.footer[0].addEventListener('click', () => d.close()); });
}
function successDialog(result) {
  const rows = TYPE_ROWS.filter(([key]) => result.imported[key]).map(([key, label, glyph]) => h('tr', {}, h('td', {}, icon(glyph), ' ', label), h('td', {}, String(result.imported[key]))));
  if (result.imported.collections) rows.push(h('tr', {}, h('td', {}, icon('shared-folder'), ' Collections'), h('td', {}, String(result.imported.collections))));
  return resultDialog({title:'Data successfully imported', size:'small', footer:[button('Ok', {variant:'primary'})],
    body:[h('p', {}, `A total of ${result.total} items were imported.`), h('table', {class:'table plain-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Type'), h('th', {}, 'Total'))), h('tbody', {}, rows))]});
}
function skippedDialog(skipped) {
  return resultDialog({title:skipped.length === 1 ? '1 item will be skipped' : skipped.length + ' items will be skipped', size:'default', footer:[button('Close', {variant:'primary'})],
    body:[h('p', {}, 'The following items could not be read and will not be included in your import:'), h('table', {class:'table plain-table'},
      h('thead', {}, h('tr', {}, h('th', {}, 'Identifier'), h('th', {}, 'Description'))),
      h('tbody', {}, skipped.map(s => h('tr', {}, h('td', {}, s.identifier || '—'), h('td', {}, s.description)))))]});
}
function errorDialog(message) {
  return resultDialog({title:'Import error', size:'default', footer:[button('Ok', {variant:'primary'})],
    body:[h('p', {}, 'Resolve the errors below and try again.'), h('table', {class:'table plain-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Name'), h('th', {}, 'Description'))),
      h('tbody', {}, message.split('\n').map(line => h('tr', {}, h('td', {}), h('td', {}, line)))))]});
}

// "View API key" and "Rotate API key" ask for the master password, then show the client credentials, as Security, Keys does.
function apiKeyDialog(org, action) {
  const intro = 'Your API key can be used to authenticate to the Bitwarden public API.';
  const show = (result, dialog) => {
    const k = result.api_key;
    const line = (label, text) => h('div', {class:'api-line'}, h('strong', {}, label), h('code', {}, text));
    clear(dialog.body, callout({type:'warning', text:'Your API key is an alternative authentication mechanism. It should be kept secret.'}),
      h('div', {class:'callout info api-key'}, icon('key'), h('div', {class:'callout-body'}, h('p', {class:'callout-title'}, 'OAuth 2.0 Client Credentials'),
        line('client_id:', k.client_id), line('client_secret:', k.client_secret), line('scope:', k.scope), line('grant_type:', k.grant_type))));
    clear(dialog.footer, button('Close', {onClick:() => dialog.close(result)}));
  };
  const rotate = action === 'rotate';
  return verifyDialog({title:'API Key', label:rotate ? 'Rotate API key' : 'View API key',
    body:h('p', {class:'dialog-text'}, rotate ? 'Rotating the API key will invalidate the previous key. You can rotate your API key if you believe that the current key is no longer safe to use.' : intro),
    run:password => rotate ? write('keyhollow.organization.api_key.rotate', {organization_id:org.id, master_password:password})
      : read('keyhollow.organization.api_key.view', {organization_id:org.id, master_password:password}), after:show});
}

/* ---------------- Export (inventory 8.5) ---------------- */

async function exportPage(ctx) {
  if (!guard(ctx, 'import_export')) return;
  const org = ctx.organization;
  ctx.shell.header({breadcrumbs:settingsCrumbs(ctx, 'Export')});
  let ownership = false;
  try { ownership = (await read('keyhollow.policies.list', {organization_id:org.id})).policies.some(p => p.type === 5 && p.enabled); } catch { ownership = false; }
  const from = selectBox({options:[{value:org.id, label:org.name}], value:org.id, disabled:true});
  const format = selectBox({options:[{value:'json', label:'.json'}, {value:'csv', label:'.csv'}, {value:'encrypted_json', label:'.json (Encrypted)'}], value:'json'});
  const name = uniqueId('export-type');
  const restricted = h('input', {type:'radio', name, value:'account', disabled:true});
  const protectedRadio = h('input', {type:'radio', name, value:'password', checked:true});
  const typeGroup = h('fieldset', {class:'check-group'}, h('legend', {}, 'Export type'),
    withReason(h('label', {class:'radio-option'}, restricted, h('span', {}, 'Account restricted', h('small', {class:'muted'},
      'Use your account encryption key, derived from your account\'s username and Master Password, to encrypt the export and restrict import to only the current Bitwarden account.'))),
    'An account restricted export is encrypted with the organization\'s key, which Keyhollow does not hold; choose Password protected.'),
    h('label', {class:'radio-option'}, protectedRadio, h('span', {}, 'Password protected', h('small', {class:'muted'},
      'Set a file password to encrypt the export and import it to any Bitwarden account using the password for decryption.'))));
  const filePassword = passwordField({label:'File password', required:true, hint:'This password will be used to export and import this file', autocomplete:'new-password'});
  const meter = strengthMeter({input:filePassword.input, form:'file_password'});
  const confirmPassword = passwordField({label:'Confirm file password', required:true, autocomplete:'new-password'});
  const encrypted = h('div', {hidden:true}, typeGroup, filePassword.el, meter.el, confirmPassword.el);
  format.select.addEventListener('change', () => {
    encrypted.hidden = format.select.value !== 'encrypted_json'; filePassword.input.value = ''; confirmPassword.input.value = ''; meter.update();
  });
  const exportButton = button('Export', {variant:'primary', onClick:event => busy(event.currentTarget, run)});
  ctx.shell.body.append(h('div', {class:'settings-page'}, h('div', {class:'card'},
    formField({label:'Export from', control:from.box, hint:ownership ? `Only the organization vault associated with ${org.name} will be exported. My items collections will not be included.`
      : `Only items associated with the ${org.name} vault will export. Items in individual vaults will not.`}).el,
    formField({label:'File format', control:format.box}).el, encrypted), exportButton));
  async function run() {
    const kind = format.select.value;
    if (kind === 'encrypted_json') {
      let ok = true;
      for (const f of [filePassword, confirmPassword]) { if (!f.input.value) { f.setError(MESSAGES.required); ok = false; } else f.clearError(); }
      if (!ok) return;
      if (filePassword.input.value !== confirmPassword.input.value) return errorToast(new Error('“File password” and “Confirm file password” do not match.'));
    }
    const master = passwordField({label:'Master password', required:true, hint:'Confirm your identity to continue.', autocomplete:'current-password'});
    const text = kind === 'encrypted_json' ? 'This file export will be password protected and require the file password to decrypt.'
      : 'This export contains your vault data in an unencrypted format. You should not store or send the exported file over insecure channels (such as email). Delete it immediately after you are done using it.';
    const go2 = button('Continue', {variant:'primary', onClick:async event => {
      if (!master.input.value) return master.setError(MESSAGES.required);
      await busy(event.currentTarget, async () => {
        try {
          const result = await write('keyhollow.vault.export', {organization_id:org.id, format:kind, master_password:master.input.value,
            ...(kind === 'encrypted_json' ? {file_password:filePassword.input.value} : {})}, {fresh:true});
          download(result.file_name, result.mime_type, result.contents);
          toast(result.message);
          d.close();
        } catch (error) {
          if (error.code === 'invalid_master_password') { master.setError('Incorrect password'); toast('User verification failed.', {variant:'error', title:'Error'}); }
          else errorToast(error);
        }
      });
    }});
    const d = openDialog({title:'Confirm vault export', size:'small', body:[h('p', {}, text), master.el], footer:[go2, button('Cancel', {onClick:() => d.close()})]});
    master.input.focus();
  }
}

/* ---------------- pages that need outside services ---------------- */

function unavailable(ctx, {title, crumbs = true, reason, intro, controls}) {
  ctx.shell.header(crumbs ? {breadcrumbs:settingsCrumbs(ctx, title)} : {title});
  ctx.shell.body.append(h('div', {class:'settings-page unavailable-page'}, h('div', {class:'callout warning'}, icon('warning'), h('div', {}, h('p', {class:'callout-title'}, 'Not available in Keyhollow'),
    h('p', {}, reason))), intro, controls));
}
const enterpriseOnly = (ctx, roles = ['owner', 'admin']) => {
  const org = ctx.organization;
  if (org.plan !== 'enterprise' || !(roles.includes(org.me.role) || org.me.permissions.includes('manage_sso'))) { denied(ctx); return false; }
  return true;
};
// The page's warning already gives the reason, so each control keeps it out of its row and the dialog gives it.
const off = (control, reason, feature = 'This setting') => notHere(control, {feature, reason, quiet:true});

function claimedDomains(ctx) {
  if (!enterpriseOnly(ctx)) return;
  const reason = 'Claiming a domain needs a DNS TXT record that Bitwarden\'s server checks on the internet; Keyhollow does not reach DNS.';
  unavailable(ctx, {title:'Claimed domains', reason,
    intro:h('p', {}, 'Claim a domain to own member accounts. The SSO identifier page will be skipped during login for members with claimed domains and administrators will be able to delete claimed accounts.'),
    controls:[off(button('Add domain', {variant:'primary', icon:'plus'}), reason, 'Claiming a domain'),
      h('div', {class:'empty-state'}, h('div', {class:'illustration', 'aria-hidden':'true'}, icon('globe')), h('h2', {}, 'No domains'),
        h('p', {}, 'Connecting a domain allows members to skip the SSO identifier field during Login with SSO.'))]});
}
function singleSignOn(ctx) {
  if (!enterpriseOnly(ctx)) return;
  const field = (label, control) => formField({label, control}).el;
  unavailable(ctx, {title:'Single sign-on', crumbs:false, reason:IDP,
    intro:h('p', {}, 'Use the ', h('a', {href:href(base(ctx.organization) + '/settings/policies')}, 'require single sign-on authentication policy'), ' to require all members to log in with SSO.'),
    // Save sits outside the disabled fields, so it can say why single sign-on is not available.
    controls:[h('fieldset', {class:'disabled-form', disabled:true}, h('legend', {class:'sr-only'}, 'Single sign-on settings'),
      checkbox({label:'Allow SSO authentication', disabled:true}).el,
      field('SSO identifier', textBox({disabled:true}).box),
      h('fieldset', {class:'check-group'}, h('legend', {}, 'Member decryption options'),
        h('label', {class:'radio-option'}, h('input', {type:'radio', name:'decryption', checked:true, disabled:true}), h('span', {}, 'Master password')),
        h('label', {class:'radio-option'}, h('input', {type:'radio', name:'decryption', disabled:true}), h('span', {}, 'Trusted devices'))),
      field('Type', selectBox({options:[{value:'', label:'Select SSO type'}, {value:'oidc', label:'OpenID Connect'}, {value:'saml', label:'SAML 2.0'}], value:'', disabled:true}).box)),
      notHere(button('Save', {variant:'primary'}), {feature:'Single sign-on', reason:IDP, quiet:true})]});
}
function deviceApprovals(ctx) {
  const org = ctx.organization;
  if (org.plan !== 'enterprise' || !(['owner', 'admin'].includes(org.me.role) || org.me.permissions.includes('manage_reset_password'))) return denied(ctx);
  const reason = 'Device approvals follow log ins through single sign-on with trusted devices, which need an outside identity provider that Keyhollow does not reach.';
  unavailable(ctx, {title:'Device approvals', crumbs:false, reason,
    intro:h('p', {}, 'Approve login requests below to allow the requesting member to finish logging in. Unapproved requests expire after 1 week. Verify the member’s information before approving.'),
    controls:h('table', {class:'table plain-table', 'aria-label':'Device approvals'}, h('thead', {}, h('tr', {}, h('th', {}, 'Member'), h('th', {}, 'Device info'), h('th', {}, 'Time'),
      h('th', {class:'align-end'}, off(iconButton('ellipsis-v', 'Options'), reason, 'Device approvals')))), h('tbody', {}, h('tr', {}, h('td', {colspan:'4', class:'muted'}, 'No device approval requests.'))))});
}
function scim(ctx) {
  const org = ctx.organization;
  if (!['teams', 'enterprise'].includes(org.plan) || !['owner', 'admin'].includes(org.me.role)) return denied(ctx);
  const reason = 'SCIM provisioning lets an outside identity provider create and remove members; Keyhollow does not reach outside services.';
  const toggle = h('input', {type:'checkbox', role:'switch', class:'switch', 'aria-label':'SCIM provisioning'});
  unavailable(ctx, {title:'SCIM', crumbs:false, reason, intro:null,
    controls:h('div', {class:'card scim-card'}, h('div', {}, h('h2', {}, 'SCIM provisioning'),
      h('p', {}, 'Automatically provision users and groups by configuring your preferred identity provider with the SCIM URL and API key.', ' ', outsideLink('Learn more about SCIM'))),
    notHere(toggle, {feature:'SCIM provisioning', reason, quiet:true}))});
}
// Each tab's sections: [heading, text, cards]; every card opens a guide on Bitwarden's site.
const INTEGRATIONS = {
  'single-sign-on':['Single sign-on', IDP, [['Single sign-on', 'Configure single sign-on for Bitwarden using the implementation guide for your Identity Provider.',
    ['AD FS', 'Auth0', 'AWS', 'Microsoft Entra ID', 'Duo', 'Google', 'JumpCloud', 'KeyCloak', 'Okta', 'OneLogin', 'PingFederate']]]],
  'user-provisioning':['User provisioning', 'User provisioning lets an outside identity provider or directory create and remove members; Keyhollow does not reach outside services.', [
    ['SCIM', 'Configure SCIM (System for Cross-domain Identity Management) to automatically provision users and groups to Bitwarden using the implementation guide for your Identity Provider.',
      ['Microsoft Entra ID', 'Okta', 'OneLogin', 'JumpCloud', 'Ping Identity']],
    ['Bitwarden Directory Connector', 'Configure Bitwarden Directory Connector to automatically provision users and groups using the implementation guide for your Identity Provider.',
      ['Active Directory', 'Microsoft Entra ID', 'Google Workspace', 'Okta', 'OneLogin']]]],
  'event-management':['Event management', 'Event management sends the event log to an outside SIEM service; Keyhollow does not reach outside services.', [['Event management',
    'Integrate Bitwarden event logs with your SIEM (system information and event management) system by using the implementation guide for your platform.',
    ['Microsoft Sentinel', 'Rapid7', 'Elastic', 'Panther', 'Sumo Logic']]]],
  'device-management':['Device management', 'Device management deploys Bitwarden through an outside device manager; Keyhollow does not reach outside services.', [['Device management',
    'Configure device management for Bitwarden using the implementation guide for your platform.', ['Microsoft Intune']]]]};
function integrations(tab) {
  return ctx => {
    const org = ctx.organization, m = org.me;
    if (!['teams', 'enterprise'].includes(org.plan) || !(['owner', 'admin'].includes(m.role) || ['manage_users', 'manage_groups', 'access_event_logs'].some(p => m.permissions.includes(p)))) return denied(ctx);
    if (!tab) return go(base(org) + '/integrations/single-sign-on', {replace:true});
    const b = base(org), [, reason, sections] = INTEGRATIONS[tab];
    const tabs = [['single-sign-on', 'Single sign-on'], ['user-provisioning', 'User provisioning'], org.abilities.event_logs && ['event-management', 'Event management'],
      ['device-management', 'Device management']].filter(Boolean).map(([key, label]) => ({label, href:href(b + '/integrations/' + key), active:key === tab}));
    ctx.shell.header({title:'Integrations', tabs});
    const guide = 'Each guide is on Bitwarden\'s help centre, an outside site. ' + reason;
    ctx.shell.body.append(h('div', {class:'settings-page'}, h('div', {class:'callout warning'}, icon('warning'), h('div', {}, reason)),
      sections.map(([heading, text, cards]) => h('section', {class:'settings-block'}, h('h2', {class:'section-title'}, heading), h('p', {}, text),
        h('div', {class:'integration-grid'}, cards.map(name => off(h('button', {type:'button', class:'integration-card', 'aria-label':'open ' + name + ' implementation guide in a new tab.'},
          h('span', {class:'integration-logo', 'aria-hidden':'true'}, icon('external-link')), h('strong', {}, name)), guide, 'The ' + name + ' implementation guide')))))));
  };
}

export const SETTINGS_ROUTES = [
  {path:'/organizations/:organizationId/settings', layout:'admin', title:'Settings', page:ctx => { const home = settingsHome(ctx.organization); return home ? go(home, {replace:true}) : denied(ctx); }},
  {path:'/organizations/:organizationId/settings/account', layout:'admin', title:'Organization info', page:organizationInfo},
  {path:'/organizations/:organizationId/settings/policies', layout:'admin', title:'Policies', page:policiesPage},
  {path:'/organizations/:organizationId/settings/two-factor', layout:'admin', title:'Two-step login', page:twoStepPage},
  {path:'/organizations/:organizationId/settings/tools/import', layout:'admin', title:'Import', page:importPage},
  {path:'/organizations/:organizationId/settings/tools/export', layout:'admin', title:'Export', page:exportPage},
  {path:'/organizations/:organizationId/settings/domain-verification', layout:'admin', title:'Claimed domains', page:claimedDomains},
  {path:'/organizations/:organizationId/settings/sso', layout:'admin', title:'Single sign-on', page:singleSignOn},
  {path:'/organizations/:organizationId/settings/device-approvals', layout:'admin', title:'Device approvals', page:deviceApprovals},
  {path:'/organizations/:organizationId/settings/scim', layout:'admin', title:'SCIM', page:scim},
  {path:'/organizations/:organizationId/integrations', layout:'admin', title:'Integrations', page:integrations(null)},
  {path:'/organizations/:organizationId/integrations/single-sign-on', layout:'admin', title:'Integrations', page:integrations('single-sign-on')},
  {path:'/organizations/:organizationId/integrations/user-provisioning', layout:'admin', title:'Integrations', page:integrations('user-provisioning')},
  {path:'/organizations/:organizationId/integrations/event-management', layout:'admin', title:'Integrations', page:integrations('event-management')},
  {path:'/organizations/:organizationId/integrations/device-management', layout:'admin', title:'Integrations', page:integrations('device-management')}
];
