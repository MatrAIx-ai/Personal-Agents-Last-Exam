/*
 * Settings, Emergency access: "Trusted emergency contacts", where the account holder
 * is the grantor, and "Designated as emergency contact", where the account holder is
 * the grantee, with every action each status offers; the invite and edit dialog, the
 * fingerprint confirmation and the takeover dialog; the grantor's vault once view
 * access is open; and the public page that accepts an invitation.
 *
 *   EMERGENCY_ROUTES  /settings/emergency-access, /settings/emergency-access/:id and
 *                     the public /accept-emergency?id=&name=&email=.
 *
 * Keyhollow's invitation notice carries no link, and tells the account holder to accept
 * from this page, so an invited row in "Designated as emergency contact" also offers
 * "Accept"; the accept page does the same for an address built the web vault's way.
 * Access after the wait time is worked out by the App from its clock, so the page shows
 * the status the list returns.
 */
import {h, cssVar, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {button, iconButton, busy, upgradeChip, copyToClipboard, initials} from '../components/controls.js';
import {openDialog, confirm} from '../components/dialog.js';
import {openMenu} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {textField, passwordField, passwordBox, selectField, checkbox, formField, textBox, checkRequired, checkEmail, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {premiumRequired} from '../components/upgrade.js';
import {callout, badge, outsideLink, helpLink} from '../components/callout.js';
import {itemIcon, loadSiteIcons, TYPE} from './item.js';
import {anonFrame, returnAfterUnlock} from './auth.js';
import {settingsHeader, column, section, paragraph, ownsOrganization} from './settings-common.js';
import {linkToggles} from './security.js';
import {strengthMeter, confirmWeak} from '../components/strength.js';

const WAIT_DAYS = [1, 2, 7, 14, 30, 90];
const BADGE = {
  trusted:{invited:null, accepted:'warning', recovery_initiated:'warning', recovery_approved:'brand'},
  granted:{invited:'brand', accepted:'warning', recovery_initiated:'warning', recovery_approved:'success'}};
const SIGNUP_REASON = 'Keyhollow holds one existing account, so a new account cannot be created here.';
// "Never prompt to verify fingerprint phrases" lasts for this page load only, because Keyhollow keeps nothing in browser storage.
const memory = {skipFingerprint:false};
const who = r => r.name || r.email;
// Contacts carry no avatar colour, so each gets one of the preset colours from their email, the same on every visit.
const COLOURS = ['#007c95', '#c71800', '#175ddc', '#008236', '#8200db'];
const colourOf = email => COLOURS[[...email].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % COLOURS.length];

async function emergencyPage(ctx) {
  settingsHeader(ctx, 'Emergency access');
  let list;
  try { list = await read('keyhollow.emergency.list'); }
  catch (error) { errorToast(error); return go('/settings/account', {replace:true}); }
  const {account} = ctx.data;
  const add = button('Add emergency contact', {variant:'primary', icon:'plus', onClick:() => contactDialog(ctx, null, list.premium)});
  const trustedHead = [!list.premium && upgradeChip(() => premiumRequired()), h('div', {class:'section-end'}, list.premium ? add
    : withReason(add, 'A Premium membership is required to use this feature.'))];
  ctx.shell.body.append(column([
    section(null, [
      paragraph('Grant and manage emergency access for trusted contacts. Trusted contacts may request access to either View or Takeover your account in case of an emergency. Visit our help page for more information and details into how zero knowledge sharing works. ',
        outsideLink('Learn more about emergency access')),
      ownsOrganization(account) && callout({type:'warning', title:'Warning',
        text:'You are an owner of one or more organizations. If you give takeover access to an emergency contact, they will be able to use all your permissions as owner after a takeover.'})]),
    section('Trusted emergency contacts', list.trusted.length ? contactTable(ctx, list.trusted, 'trusted', list.premium)
      : paragraph('You have not added any emergency contacts yet, invite a trusted contact to get started.'), {headEnd:trustedHead}),
    section('Designated as emergency contact', list.granted.length ? contactTable(ctx, list.granted, 'granted', list.premium)
      : paragraph('You have not been designated as an emergency contact for anyone yet.'))]));
}

function contactTable(ctx, rows, kind, premium) {
  const nameCell = r => {
    const mark = cssVar(h('span', {class:'avatar', 'aria-hidden':'true'}, initials(who(r))), '--avatar', colourOf(r.email));
    const email = kind === 'trusted' ? h('button', {type:'button', class:'link-button contact-email', onclick:() => contactDialog(ctx, r, premium)}, r.email)
      : h('span', {class:'contact-email'}, r.email);
    return h('div', {class:'contact-cell'}, mark, h('div', {class:'contact-text'},
      h('div', {class:'contact-line'}, email, r.badge && badge(r.badge, BADGE[kind][r.status])), r.name && h('small', {class:'muted'}, r.name)));
  };
  const table = dataTable({label:kind === 'trusted' ? 'Trusted emergency contacts' : 'Designated as emergency contact', rows, columns:[
    {key:'name', label:'Name', className:'col-contact', render:nameCell},
    {key:'access', label:'Access level', className:'col-access', render:r => badge(r.access_level, 'brand')},
    {key:'options', label:'Options', align:'end', className:'col-options', render:r => iconButton('ellipsis-v', 'Options', {onClick:event =>
      openMenu(event.currentTarget, kind === 'trusted' ? trustedActions(ctx, r) : grantedActions(ctx, r), {label:'Options'})})}]});
  return h('div', {class:'table-card'}, h('div', {class:'table-scroll'}, table.el));
}

// One write per action; the page then reads the list again.
async function act(ctx, tool, args) {
  try {
    const result = await write(tool, args);
    toast(result.message);
    ctx.refresh();
    return result;
  } catch (error) { errorToast(error); return null; }
}
async function removeContact(ctx, r) {
  if (await confirm({title:who(r), text:'Are you sure you want to remove this user?'})) await act(ctx, 'keyhollow.emergency.remove', {id:r.id});
}

function trustedActions(ctx, r) {
  const s = r.status;
  return [
    s === 'invited' && {label:'Resend invitation', icon:'envelope', onSelect:() => act(ctx, 'keyhollow.emergency.reinvite', {id:r.id})},
    s === 'accepted' && {label:'Confirm', icon:'check', onSelect:() => confirmContact(ctx, r)},
    s === 'recovery_initiated' && {label:'Approve', icon:'check', onSelect:async () => {
      if (await confirm({title:who(r), accept:'Approve', cancel:'Cancel',
        text:`Are you sure you want to approve emergency access? This will allow ${who(r)} to ${r.access_level} your account.`})) await act(ctx, 'keyhollow.emergency.approve', {id:r.id});
    }},
    (s === 'recovery_initiated' || s === 'recovery_approved') && {label:'Reject', icon:'close', onSelect:() => act(ctx, 'keyhollow.emergency.reject', {id:r.id})},
    {label:'Remove', icon:'close', danger:true, onSelect:() => removeContact(ctx, r)}];
}

function grantedActions(ctx, r) {
  const s = r.status;
  return [
    s === 'invited' && {label:'Accept', icon:'check', onSelect:() => act(ctx, 'keyhollow.emergency.accept', {id:r.id})},
    s === 'confirmed' && {label:'Request Access', icon:'envelope', onSelect:async () => {
      if (await confirm({title:who(r), accept:'Request Access', cancel:'Cancel',
        text:`Are you sure you want to request emergency access? You will be provided access after ${r.wait_days} day(s) or whenever the user manually approves the request.`})) {
        await act(ctx, 'keyhollow.emergency.request_access', {id:r.id});
      }
    }},
    s === 'recovery_approved' && r.type === 'takeover' && {label:'Takeover', icon:'key', onSelect:() => takeoverDialog(ctx, r)},
    s === 'recovery_approved' && r.type === 'view' && {label:'View', icon:'eye', onSelect:() => go('/settings/emergency-access/' + encodeURIComponent(r.id))},
    {label:'Remove', icon:'close', danger:true, onSelect:() => removeContact(ctx, r)}];
}

async function confirmContact(ctx, r) {
  if (memory.skipFingerprint) return act(ctx, 'keyhollow.emergency.confirm', {id:r.id});
  const never = checkbox({label:'Never prompt to verify fingerprint phrases for invited users (not recommended)'});
  const ok = button('Confirm', {variant:'primary', onClick:() => busy(ok, async () => {
    if (never.input.checked) memory.skipFingerprint = true;
    if (await act(ctx, 'keyhollow.emergency.confirm', {id:r.id})) dialog.close();
  })});
  const dialog = openDialog({title:'Confirm user', subtitle:who(r), size:'large', body:[
    h('p', {class:'dialog-text'}, 'To ensure the integrity of your encryption keys, please verify the user\'s fingerprint phrase before continuing. ', outsideLink('Learn more')),
    h('p', {class:'fingerprint'}, r.fingerprint_phrase || ''), never.el], footer:[ok, button('Cancel', {onClick:() => dialog.close()})]});
}

function contactDialog(ctx, r, premium) {
  const editing = !!r;
  const email = editing ? null : textField({label:'Email', required:true, type:'email', autocomplete:'off'});
  const group = 'user-access-' + uniqueId('g');
  const radio = (v, label, hint) => {
    const input = h('input', {type:'radio', name:group, value:v, checked:(r?.type || 'view') === v, disabled:!premium});
    return h('label', {class:'radio-option'}, input, h('span', {}, h('span', {class:'radio-label'}, label), h('span', {class:'field-hint'}, hint)));
  };
  const access = h('fieldset', {class:'radio-group'}, h('legend', {class:'field-label'}, 'User access', helpLink('Learn more about user access')),
    radio('view', 'View', 'Can view all items in your own vault.'), radio('takeover', 'Takeover', 'Can reset your account with a new master password.'));
  const wait = selectField({label:'Wait time', required:true, hint:'Time required before automatically granting access.', value:String(r?.wait_days ?? 7), disabled:!premium,
    options:WAIT_DAYS.map(d => ({value:String(d), label:d === 1 ? '1 day' : d + ' days'}))});
  const save = button('Save', {variant:'primary', type:'submit', disabled:!premium});
  const id = uniqueId('contact-form');
  save.setAttribute('form', id);
  const form = h('form', {id, novalidate:true, onsubmit:event => {
    event.preventDefault();
    if (email && !checkEmail(email, email.input.value)) return;
    const type = form.querySelector(`input[name="${group}"]:checked`).value, wait_days = Number(wait.select.value);
    busy(save, async () => {
      try {
        const result = editing ? await write('keyhollow.emergency.update', {id:r.id, type, wait_days})
          : await write('keyhollow.emergency.invite', {email:email.input.value.trim(), type, wait_days});
        toast(result.message);
        dialog.close();
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }},
  !editing && h('p', {class:'dialog-text'}, 'Invite a new emergency contact by entering their Keyhollow account email address below. If they do not have a Keyhollow account already, they will be prompted to create a new account.'),
  email?.el, access, wait.el);
  const footer = [premium ? save : withReason(save, 'A Premium membership is required to use this feature.'), button('Cancel', {onClick:() => dialog.close()}),
    editing && h('div', {class:'end'}, iconButton('trash', 'Delete', {danger:true, onClick:() => { dialog.close(); removeContact(ctx, r); }}))];
  const dialog = openDialog({title:editing ? 'Edit emergency contact' : 'Invite emergency contact', subtitle:editing ? who(r) : null, size:'large',
    headerEnd:!premium && badge('Premium', 'brand'), body:form, footer});
}

function takeoverDialog(ctx, r) {
  const next = passwordField({label:'New master password', required:true, autocomplete:'new-password', suffix:[
    iconButton('generate', 'Generate password', {onClick:async event => {
      await busy(event.currentTarget, async () => {
        try { const {value} = await write('keyhollow.generator.generate', {type:'password'}, {fresh:true}); next.set(value); next.clearError(); meter.update(); }
        catch (error) { errorToast(error); }
      });
    }}),
    iconButton('clone', 'Copy password', {onClick:() => { if (next.input.value) copyToClipboard(next.input.value, 'Password'); }})]});
  const meter = strengthMeter({input:next.input, form:'takeover', emergencyId:r.id});
  const again = passwordField({label:'Confirm new master password', required:true, autocomplete:'new-password'});
  linkToggles([next, again]);
  const save = button('Save', {variant:'primary', type:'submit'});
  const id = uniqueId('takeover-form');
  save.setAttribute('form', id);
  const form = h('form', {id, novalidate:true, onsubmit:event => {
    event.preventDefault();
    const a = next.input.value, b = again.input.value;
    let ok = checkRequired(next, a) && ([...a].length >= 12 || (next.setError(MESSAGES.min(12)), false));
    ok = checkRequired(again, b) && (a === b || (again.setError('Master password confirmation does not match.'), false)) && ok;
    if (!ok) return;
    busy(save, async () => {
      try {
        if (!await confirmWeak(await meter.check())) return;
        const result = await write('keyhollow.emergency.takeover', {id:r.id, new_master_password:a, confirm_new_master_password:b});
        toast(result.message);
        dialog.close();
        ctx.refresh();
      } catch (error) { errorToast(error); }
    });
  }}, next.el, meter.el, again.el);
  const dialog = openDialog({title:'Takeover', subtitle:who(r), body:form, footer:[save, button('Cancel', {onClick:() => dialog.close()})]});
}

/* ---------------- the grantor's vault ---------------- */

async function emergencyVaultPage(ctx) {
  settingsHeader(ctx, 'Vault', {crumbs:[{label:'Emergency access', href:href('/settings/emergency-access')}]});
  let vault;
  try { vault = await read('keyhollow.emergency.view_vault', {id:ctx.params.id}); }
  catch (error) { errorToast(error); return go('/settings/emergency-access', {replace:true}); }
  await loadSiteIcons();
  const context = {preferences:ctx.data.preferences};
  const table = h('table', {class:'table emergency-vault', 'aria-label':'Vault of ' + who(vault.grantor)}, h('tbody', {}, vault.items.map(item =>
    h('tr', {}, h('td', {}, h('div', {class:'name-cell'}, itemIcon(item, context), h('div', {class:'name-text'},
      h('div', {class:'name-line'}, h('button', {type:'button', class:'item-name', title:'Edit item', onclick:() => viewItem(ctx, vault, item.id)}, item.name)),
      item.subtitle && h('span', {class:'item-sub'}, item.subtitle))))))));
  ctx.shell.body.append(vault.items.length ? h('div', {class:'table-card'}, h('div', {class:'table-scroll'}, table)) : h('div'));
}

async function viewItem(ctx, vault, itemId) {
  let item;
  try { ({item} = await read('keyhollow.emergency.view_vault', {id:ctx.params.id, item_id:itemId})); }
  catch (error) { errorToast(error); return; }
  const context = {preferences:ctx.data.preferences};
  const card = (title, rows) => rows.filter(Boolean).length ? h('section', {}, title && h('div', {class:'section-header'}, h('h3', {}, title)),
    h('div', {class:'card'}, rows.filter(Boolean))) : null;
  const copy = (label, text) => iconButton('clone', 'Copy ' + label.toLowerCase(), {onClick:() => copyToClipboard(text, label)});
  const plain = (label, text, {multiline} = {}) => text ? formField({label, control:textBox({value:text, readonly:true, multiline,
    rows:multiline ? Math.min(6, String(text).split('\n').length + 1) : undefined, suffix:[copy(label, text)]}).box}).el : null;
  const secret = (label, text) => text ? formField({label, control:passwordBox({value:text, readonly:true, suffix:[copy(label, text)]}).box}).el : null;
  const sections = [h('section', {}, h('div', {class:'card'}, h('div', {class:'item-head'}, h('div', {class:'item-head-icon'}, itemIcon(item, context, {large:true})),
    h('h3', {}, item.name))))];
  if (item.type === 'login' && item.login) {
    const l = item.login;
    sections.push(card('Login credentials', [plain('Username', l.username), secret('Password', l.password), secret('Authenticator key', l.totp)]),
      card('Autofill options', l.uris.map(u => plain('Website', u.uri))));
  }
  if (item.type === 'card' && item.card) {
    const c = item.card;
    sections.push(card((c.brand && c.brand !== 'Other' ? c.brand : 'Card') + ' details', [plain('Cardholder name', c.cardholder_name), secret('Number', c.number),
      (c.exp_month || c.exp_year) && plain('Expiration', (c.exp_month ? String(c.exp_month).padStart(2, '0') : '__') + ' / ' + (c.exp_year || '____')),
      secret('Security code (CVV)', c.code)]));
  }
  if (item.type === 'identity' && item.identity) {
    const i = item.identity;
    sections.push(card('Personal details', [plain('Name', [i.title, i.first_name, i.middle_name, i.last_name].filter(Boolean).join(' ')), plain('Username', i.username),
      plain('Company', i.company)]),
    card('Identification', [secret('Social Security number', i.ssn), secret('Passport number', i.passport_number), plain('License number', i.license_number)]),
    card('Contact info', [plain('Email', i.email), plain('Phone', i.phone), plain('Address', [i.address1, i.address2, i.address3,
      [i.city, i.state, i.postal_code].filter(Boolean).join(', '), i.country].filter(Boolean).join('\n'), {multiline:true})]));
  }
  if (item.type === 'ssh_key' && item.ssh_key) {
    sections.push(card('SSH key', [secret('Private key', item.ssh_key.private_key), plain('Public key', item.ssh_key.public_key), plain('Fingerprint', item.ssh_key.fingerprint)]));
  }
  if (item.notes) sections.push(card('Additional options', [plain('Note', item.notes, {multiline:true})]));
  if (item.fields?.length) {
    sections.push(card('Custom fields', item.fields.map(f => f.type === 'hidden' ? secret(f.name, f.value) : f.type === 'boolean'
      ? checkbox({label:f.name, checked:f.value === 'true', disabled:true}).el : plain(f.name, f.value ?? ''))));
  }
  const title = 'View ' + (item.type === 'ssh_key' ? 'SSH key' : TYPE[item.type]?.label || 'item');
  const dialog = openDialog({title, size:'large', alt:true, className:'item-dialog', body:sections.filter(Boolean),
    footer:[button('Cancel', {onClick:() => dialog.close()})]});
}

/* ---------------- public accept page ---------------- */

async function acceptPage(ctx) {
  const {id, name, email} = ctx.query;
  const {session} = await read('keyhollow.session.get');
  const failed = () => toast('Unable to accept invitation. Ask the user to send a new invitation.', {variant:'error', title:'An error has occurred.'});
  if (session.status === 'unlocked') {
    if (!id) { failed(); return go('/vault', {replace:true}); }
    try {
      await write('keyhollow.emergency.accept', {id});
      toast('You can access the emergency options for this user after your identity has been confirmed. We\'ll send you an email when that happens.', {title:'Invitation accepted'});
    } catch { failed(); }
    return go('/vault', {replace:true});
  }
  // Signed out or locked: the page asks for a log in, then returns here and accepts.
  const back = '/accept-emergency?' + new URLSearchParams(Object.entries({id, name, email}).filter(([, v]) => v)).toString();
  const card = h('div', {},
    name && h('p', {class:'accept-name'}, h('strong', {}, name)),
    h('p', {class:'page-note'}, 'You\'ve been invited to become an emergency contact for the user listed above. To accept the invitation, you need to log in or create a new Keyhollow account.'),
    h('div', {class:'form-spacer'}),
    button('Log in', {variant:'primary', block:true, onClick:() => { returnAfterUnlock(back); go(session.status === 'locked' ? '/lock' : '/login'); }}),
    withReason(button('Create account', {variant:'primary', block:true}), SIGNUP_REASON, {block:true}));
  anonFrame(ctx.root, {title:'Emergency access', illustration:'user', card, year:(session.since || '').slice(0, 4)});
  document.title = 'Emergency access | Keyhollow Web vault';
}

export const EMERGENCY_ROUTES = [
  {path:'/settings/emergency-access', layout:'app', title:'Emergency access', page:emergencyPage},
  {path:'/settings/emergency-access/:id', layout:'app', title:'Emergency access', page:emergencyVaultPage},
  {path:'/accept-emergency', layout:'public', title:'Emergency access', page:acceptPage}
];
