/*
 * The item dialog for the five item types, opened over a vault page: view mode,
 * the edit form, the add form and the clone form, with the smaller dialogs that open
 * from it (add and edit field, attachments, password history, the generators, match
 * detection warning) and the "Add to shared folder" dialog the vault page shares.
 *
 *   openItemDialog({id, action, context, onChanged, onRoute, admin})
 *     action is view, edit or clone. Reads keyhollow.item.get, asks for the master
 *     password first when the item has re-prompt on, and keeps the password only
 *     while the dialog is open. onRoute(action or null) keeps the URL's itemId and
 *     action in step; onChanged() lets the page re-read its table. admin draws the
 *     Admin Console's variant: no vault line or vault choice, no favourite star, no
 *     "My folders" and no archive buttons.
 *     Returns {id, action, close(), setAction(action)} or null when it did not open.
 *   openAddItem({type, defaults, context, onChanged, admin})  the add form; defaults hold
 *     the organization_id, collection_ids and folder_id of the page it starts from.
 *   openAssign({items, context, password})  "Add to shared folder" for one item view or
 *     several rows; resolves to true after a save.
 *   openAttachments({item, password, context, onChanged})  the attachments dialog;
 *     onChanged(item) receives the item as read after each upload or deletion.
 *   TYPE  labels and icons per item type.
 *   itemIcon(row, context, {large})  the site icon of a login (by the host of its first
 *     website, when website icons are on), the brand logo of a card, or the type icon.
 *   loadSiteIcons()  reads the site icon manifest and the card brand manifest once.
 *
 * context is {account, preferences, premium, organizations, folders, collections}, where
 * collections maps an organization ID to its keyhollow.collections.list rows.
 */
import {h, clear, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {dateTime, fileSize, count} from '../core/format.js';
import {button, iconButton, busy, vaultTile, upgradeChip, copyToClipboard} from '../components/controls.js';
import {openDialog, confirm, simpleDialog} from '../components/dialog.js';
import {openPopover} from '../components/menu.js';
import {formField, textBox, passwordBox, selectBox, checkbox, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {askMasterPassword} from '../components/reprompt.js';
import {premiumRequired, upgradeOrganization, needsUpgrade} from '../components/upgrade.js';
import {loadCardBrands, cardBrandLogo} from '../components/card-brand.js';
import {uploadFile} from '../core/files.js';

export const TYPE = {
  login:{label:'Login', title:'login', icon:'globe'},
  card:{label:'Card', title:'card', icon:'credit-card'},
  identity:{label:'Identity', title:'identity', icon:'id-card'},
  note:{label:'Note', title:'note', icon:'sticky-note', filter:'Secure note'},
  ssh_key:{label:'SSH key', title:'SSH key', icon:'key'}
};
const BRANDS = [['Visa', 'Visa'], ['Mastercard', 'Mastercard'], ['Amex', 'American Express'], ['Discover', 'Discover'], ['Diners Club', 'Diners Club'],
  ['JCB', 'JCB'], ['Maestro', 'Maestro'], ['UnionPay', 'UnionPay'], ['RuPay', 'RuPay'], ['Other', 'Other']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MATCHES = [['', 'Default'], ['domain', 'Base domain'], ['host', 'Host'], ['exact', 'Exact'], ['never', 'Never'], ['advanced', 'Advanced options'],
  ['starts_with', 'Starts with'], ['regex', 'Regular expression']];
const LINKABLE = {
  login:[['username', 'Username'], ['password', 'Password']],
  card:[['cardholder_name', 'Cardholder name'], ['number', 'Number'], ['brand', 'Brand'], ['exp_month', 'Expiration month'], ['exp_year', 'Expiration year'],
    ['code', 'Security code (CVV)']],
  identity:[['title', 'Title'], ['first_name', 'First name'], ['middle_name', 'Middle name'], ['full_name', 'Full name'], ['last_name', 'Last name'],
    ['username', 'Username'], ['company', 'Company'], ['ssn', 'Social Security number'], ['passport_number', 'Passport number'],
    ['license_number', 'License number'], ['email', 'Email'], ['phone', 'Phone'], ['address1', 'Address 1'], ['address2', 'Address 2'],
    ['address3', 'Address 3'], ['city', 'City / Town'], ['state', 'State / Province'], ['postal_code', 'ZIP / Postal code'], ['country', 'Country']]
};
const IDENTITY_FORM = [
  ['Personal details', [['title', 'Title'], ['first_name', 'First name'], ['middle_name', 'Middle name'], ['last_name', 'Last name'], ['username', 'Username'], ['company', 'Company']]],
  ['Identification', [['ssn', 'Social Security number', true], ['passport_number', 'Passport number', true], ['license_number', 'License number']]],
  ['Contact info', [['email', 'Email'], ['phone', 'Phone']]],
  ['Address', [['address1', 'Address 1'], ['address2', 'Address 2'], ['address3', 'Address 3'], ['city', 'City / Town'], ['state', 'State / Province'],
    ['postal_code', 'ZIP / Postal code'], ['country', 'Country']]]];
const REASONS = {
  owner:'To move this item into an organization, use "Add to shared folder" in its options menu.',
  folders:'To change this item\'s shared folders, use "Add to shared folder" in its options menu.'
};

let siteIcons = null;
export async function loadSiteIcons() {
  if (siteIcons) return siteIcons;
  const brands = loadCardBrands();
  try {
    const manifest = await (await fetch('/public/site-icons/manifest.json')).json();
    siteIcons = new Map(manifest.icons.map(i => [i.host, '/public/site-icons/' + i.file]));
  } catch { siteIcons = new Map(); }
  await brands;
  return siteIcons;
}
const hostOf = uri => { try { return new URL(uri).hostname; } catch { try { return new URL('http://' + uri).hostname; } catch { return null; } } };
const launchable = uri => /^https?:\/\//i.test(uri || '') || /^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(uri || '');
const launchUrl = uri => /^https?:\/\//i.test(uri) ? uri : 'http://' + uri;

export function itemIcon(row, context, {large} = {}) {
  const uri = row.uri ?? row.login?.uris?.[0]?.uri;
  const file = row.type === 'login' && context.preferences.website_icons && uri ? siteIcons?.get(hostOf(uri)) : null;
  if (file) return h('img', {class:'site-icon', src:file, alt:'', loading:'lazy'});
  if (large && row.type === 'login') return h('span', {class:'globe', 'aria-hidden':'true'}, icon('globe'));
  const typeIcon = () => h('span', {class:'type-icon', 'aria-hidden':'true'}, icon(TYPE[row.type]?.icon || 'globe'));
  return (row.type === 'card' && cardBrandLogo(row, typeIcon)) || typeIcon();
}

const orgOf = (context, id) => context.organizations.find(o => o.id === id);
const writable = (context, orgId) => (context.collections[orgId] || []).filter(c => c.my_access && !c.my_access.read_only);
const folderLabel = f => f.name;
// Reads one hidden value and keeps the master password out of every other call.
const withPassword = (args, password) => password === undefined ? args : {...args, master_password:password};

/* ---------------- view mode ---------------- */

function viewMode(state, ui) {
  const {item, context} = state;
  const sections = [];
  const section = (title, ...content) => h('section', {}, title && h('div', {class:'section-header'}, h('h3', {}, title)), h('div', {class:'card'}, content));
  const copyButton = (label, path, fieldLabel) => iconButton('clone', label, {onClick:event => doCopy(state, path, fieldLabel, event.currentTarget)});
  const plain = (label, value, {path, copyLabel, multiline, mono, extra = []} = {}) => {
    if (value === null || value === undefined || value === '') return null;
    const {box} = textBox({value, readonly:true, multiline, rows:multiline ? Math.min(6, String(value).split('\n').length + 1) : undefined, mono,
      suffix:[...extra, path && copyButton(copyLabel || 'Copy ' + label.toLowerCase(), path, label)].filter(Boolean)});
    return formField({label, control:box}).el;
  };
  const secret = (label, path, copyLabel, {characters = false} = {}) => {
    if (!item.hidden_fields.includes(path)) return null;
    const counter = h('div', {class:'char-count', hidden:true});
    const countToggle = iconButton('numbered-list', 'Show character count', {onClick:() => {
      counter.hidden = !counter.hidden;
      countToggle.setAttribute('aria-label', counter.hidden ? 'Show character count' : 'Hide character count');
    }});
    countToggle.hidden = true;
    const box = passwordBox({readonly:true, reveal:() => reveal(state, path), suffix:[characters && countToggle, copyButton(copyLabel, path, label)].filter(Boolean),
      onToggle:(error, shown, value) => {
        if (error) return errorToast(error);
        countToggle.hidden = !shown;
        if (!shown) counter.hidden = true;
        counter.replaceChildren(...[...value].map((ch, i) => h('span', {class:/\d/.test(ch) ? 'ch-digit' : /[^a-z0-9]/i.test(ch) ? 'ch-symbol' : null}, ch, h('small', {}, i + 1))));
      }});
    const field = formField({label, control:box.box});
    field.el.append(counter);
    return field.el;
  };

  // Item details: the icon and name, then where the item lives.
  const org = item.organization_id ? orgOf(context, item.organization_id) : null;
  const sharedFolders = item.collection_names.map(n => h('span', {}, icon('shared-folder'), n.split('/').pop()));
  // The Admin Console hides the vault line and lists only the shared folders.
  const places = state.admin ? (sharedFolders.length ? sharedFolders : [h('span', {}, icon('shared-folder'), 'No folder')])
    : [org ? h('span', {}, vaultTile({kind:'organization', plan:org.plan}, {size:'xs'}), org.name) : h('span', {}, icon('user'), 'My vault'),
      ...sharedFolders,
      item.folder_name ? h('span', {}, icon('folder'), item.folder_name.split('/').pop()) : null,
      !item.folder_name && !org ? h('span', {}, icon('folder'), 'No folder') : null];
  sections.push(h('section', {}, h('div', {class:'card'}, h('div', {class:'item-head'}, h('div', {class:'item-head-icon'}, itemIcon(item, context, {large:true})),
    h('h3', {}, item.name)), h('div', {class:'item-places', 'aria-label':'Where this item is'}, places))));

  if (item.content_locked) return sections;
  if (state.trashedReadOnly) sections.push(h('p', {class:'muted'}, 'You don\'t have permission to edit this item'));
  if (item.type === 'login') {
    const l = item.login, hasTotp = item.hidden_fields.includes('login.totp');
    const credentials = [plain('Username', l.username, {path:'login.username', copyLabel:'Copy username'}),
      item.permissions.view_password ? secret('Password', 'login.password', 'Copy password', {characters:true}) : null,
      l.fido2_credentials.length ? plain('Passkey', 'Created ' + dateTime(l.fido2_credentials[0].created_at)) : null,
      hasTotp ? totpField(state) : null].filter(Boolean);
    if (credentials.length) sections.push(section('Login credentials', credentials));
    if (l.uris.length) {
      sections.push(section('Autofill options', l.uris.map((u, i) => {
        const host = hostOf(u.uri) || u.uri;
        return plain('Website', host, {path:'login.uris.' + i, copyLabel:'Copy website', extra:[launchable(u.uri) &&
          iconButton('external-link', 'Launch ' + host, {onClick:() => window.open(launchUrl(u.uri), '_blank', 'noopener,noreferrer')})]});
      })));
    }
  }
  if (item.type === 'card') {
    const c = item.card, brand = c.brand && c.brand !== 'Other' ? BRANDS.find(b => b[0] === c.brand)?.[1] || c.brand : null;
    const rows = [plain('Cardholder name', c.cardholder_name, {path:'card.cardholder_name', copyLabel:'Copy cardholder name'}),
      secret('Number', 'card.number', 'Copy number'),
      (c.exp_month || c.exp_year) ? plain('Expiration', (c.exp_month ? c.exp_month.padStart(2, '0') : '__') + ' / ' + (c.exp_year || '____')) : null,
      secret('Security code (CVV)', 'card.code', 'Copy security code')].filter(Boolean);
    if (rows.length) sections.push(section((brand || 'Card') + ' details', rows));
  }
  if (item.type === 'identity') {
    const i = item.identity;
    const name = [i.title, i.first_name, i.middle_name, i.last_name].filter(Boolean).join(' ');
    const address = [i.address1, i.address2, i.address3, [i.city, i.state, i.postal_code].filter(Boolean).join(', '), i.country].filter(Boolean).join('\n');
    const personal = [plain('Name', name, {path:'identity.full_name', copyLabel:'Copy name'}), plain('Username', i.username, {path:'identity.username', copyLabel:'Copy username'}),
      plain('Company', i.company, {path:'identity.company', copyLabel:'Copy company'})].filter(Boolean);
    const ids = [secret('Social Security number', 'identity.ssn', 'Copy Social Security number'), secret('Passport number', 'identity.passport_number', 'Copy passport number'),
      plain('License number', i.license_number, {path:'identity.license_number', copyLabel:'Copy license number'})].filter(Boolean);
    const contact = [plain('Email', i.email, {path:'identity.email', copyLabel:'Copy email'}), plain('Phone', i.phone, {path:'identity.phone', copyLabel:'Copy phone'}),
      plain('Address', address, {path:'identity.address', copyLabel:'Copy address', multiline:true})].filter(Boolean);
    if (personal.length) sections.push(section('Personal details', personal));
    if (ids.length) sections.push(section('Identification', ids));
    if (contact.length) sections.push(section('Contact info', contact));
  }
  if (item.type === 'ssh_key') {
    sections.push(section('SSH key', [secret('Private key', 'ssh_key.private_key', 'Copy private key'),
      plain('Public key', item.ssh_key.public_key, {path:'ssh_key.public_key', copyLabel:'Copy public key', mono:true}),
      plain('Fingerprint', item.ssh_key.fingerprint, {path:'ssh_key.fingerprint', copyLabel:'Copy fingerprint', mono:true})].filter(Boolean)));
  }
  if (item.notes) sections.push(section('Additional options', plain('Note', item.notes, {path:'notes', copyLabel:'Copy notes', multiline:true})));
  if (item.fields.length) {
    sections.push(section('Custom fields', item.fields.map((f, index) => {
      if (f.type === 'boolean') return checkbox({label:f.name, checked:f.value === 'true', disabled:true}).el;
      if (f.type === 'linked') return plain('Linked: ' + f.name, (LINKABLE[item.type] || []).find(l => l[0] === f.linked_id)?.[1] || f.linked_id);
      if (f.type === 'hidden') return item.permissions.view_password ? secret(f.name, 'fields.' + index, 'Copy ' + f.name, {characters:true}) : null;
      return plain(f.name, f.value ?? '', {path:f.value ? 'fields.' + index : null, copyLabel:'Copy ' + f.name, multiline:String(f.value ?? '').length > 60});
    }).filter(Boolean)));
  }
  if (item.attachments.length) {
    sections.push(section('Attachments', item.attachments.map(a => attachmentRow(state, a, false))));
  }
  const history = [h('div', {class:'history-row'}, h('strong', {}, 'Last edited'), h('span', {}, dateTime(item.revision_date))),
    h('div', {class:'history-row'}, h('strong', {}, 'Created'), h('span', {}, dateTime(item.created_at))),
    item.type === 'login' && item.hidden_fields.includes('login.password') ?
      h('div', {class:'history-row'}, h('strong', {}, 'Password updated'), h('span', {}, dateTime(item.login.password_revision_date || item.created_at))) : null];
  sections.push(h('section', {}, h('div', {class:'section-header'}, h('h3', {}, 'Item history')), h('div', {class:'card'}, history,
    item.password_history.length ? button('Password history', {icon:'clock', block:true, className:'history-button', onClick:() => passwordHistory(state)}) : null)));
  return sections;
}

function totpField(state) {
  const {item} = state, code = item.totp_code;
  if (!code) {
    const {box} = textBox({value:'*** ***', readonly:true, mono:true, suffix:[iconButton('clone', 'Copy verification code', {disabled:true})]});
    return formField({label:'Verification code (TOTP)', control:box, labelEnd:upgradeChip(() => item.organization_id ? upgradeOrganization(item.organization_id) : premiumRequired())}).el;
  }
  // The App's clock stands still between Infra steps, so the code and its seconds left are as at that clock.
  const tenth = Math.max(0, Math.min(10, Math.round(code.remaining_seconds / code.period * 10)));
  const ring = h('span', {class:['totp-ring', code.remaining_seconds <= 7 && 'low'], title:code.remaining_seconds + ' seconds left in this period at Keyhollow\'s clock'});
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 36 36');
  svg.setAttribute('aria-hidden', 'true');
  for (const [cls, extra] of [['track', null], ['left', 'ring-' + tenth]]) {
    const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', '18'); c.setAttribute('cy', '18'); c.setAttribute('r', '15.9155'); c.setAttribute('pathLength', '100');
    c.setAttribute('class', [cls, extra].filter(Boolean).join(' '));
    svg.append(c);
  }
  ring.append(svg, h('span', {}, code.remaining_seconds));
  const value = code.code.length === 6 ? code.code.slice(0, 3) + ' ' + code.code.slice(3) : code.code;
  const {box} = textBox({value, readonly:true, mono:true, prefix:ring,
    suffix:[iconButton('clone', 'Copy verification code', {onClick:event => doCopy(state, 'login.totp_code', 'Verification code', event.currentTarget)})]});
  return formField({label:'Verification code (TOTP)', control:box}).el;
}

async function reveal(state, path) {
  const {value} = await write('keyhollow.item.reveal', withPassword({id:state.item.id, field:path}, state.password), {fresh:true});
  return value;
}
async function doCopy(state, path, label, control) {
  await busy(control, async () => {
    try {
      const {value} = await write('keyhollow.item.copy', withPassword({id:state.item.id, field:path}, state.password), {fresh:true});
      await copyToClipboard(value, label);
    } catch (error) { errorToast(error); }
  });
}

function attachmentRow(state, a, deletable, onDeleted) {
  const download = iconButton('download', 'Download ' + a.file_name, {onClick:event => busy(event.currentTarget, async () => {
    try {
      const {attachment} = await read('keyhollow.item.attachment.read', withPassword({id:state.item.id, attachment_id:a.id}, state.password));
      const bytes = Uint8Array.from(atob(attachment.base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], {type:attachment.mime_type}));
      const link = h('a', {href:url, download:attachment.file_name});
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      // The public host serves attachment files only once a resource registration for Keyhollow items is reviewed.
      errorToast(error.code === 'not_available' ? new Error('This host keeps the file but cannot serve it to the page yet: ' + error.message + '.') : error);
    }
  })});
  const remove = deletable ? iconButton('trash', 'Delete attachment ' + a.file_name, {danger:true, onClick:async () => {
    if (!await confirm({title:'Delete attachment', text:'Are you sure you want to permanently delete this attachment?', danger:true})) return;
    try {
      const {message} = await write('keyhollow.item.attachment.delete', withPassword({id:state.item.id, attachment_id:a.id}, state.password));
      toast(message);
      onDeleted?.();
    } catch (error) { errorToast(error); }
  }}) : null;
  return h('div', {class:'attachment-row'}, icon('paperclip'), h('span', {class:'file-name', title:a.file_name}, a.file_name),
    h('span', {class:'file-size'}, fileSize(a.size)), download, remove);
}

function passwordHistory(state) {
  const {item} = state;
  const rows = item.password_history.map((entry, index) => {
    const path = 'password_history.' + index;
    const box = passwordBox({readonly:true, reveal:() => reveal(state, path), onToggle:error => error && errorToast(error),
      suffix:[iconButton('clone', 'Copy password', {onClick:event => doCopy(state, path, 'Password', event.currentTarget)})]});
    return h('div', {class:'history-list-row'}, h('div', {class:'grow'}, box.box, h('small', {}, 'Last used: ' + dateTime(entry.last_used_date))));
  });
  const dialog = openDialog({title:'Password history', alt:true, body:rows.length ? rows : h('p', {class:'empty-state'}, 'There are no passwords to list.'),
    footer:button('Close', {variant:'primary', onClick:() => dialog.close()})});
}

/* ---------------- edit, add and clone forms ---------------- */

function collectionPicker(context, orgId, chosen, {disabled, reason} = {}) {
  const options = writable(context, orgId);
  const boxes = options.map(c => {
    const box = h('input', {type:'checkbox', class:'checkbox small', checked:chosen.includes(c.id), disabled, value:c.id});
    return h('label', {class:'check-field'}, box, icon('shared-folder'), h('span', {}, c.name));
  });
  const list = h('div', {class:'field-box picker', role:'group'}, boxes.length ? boxes : h('span', {class:'muted'}, 'No shared folders you can add items to'));
  const control = disabled && reason ? withReason(list, reason, {block:true}) : list;
  return {el:control, values:() => [...list.querySelectorAll('input:checked')].map(b => b.value)};
}

function formMode(state, ui) {
  const {item, context, mode} = state;
  const type = item.type, adding = mode === 'add', cloning = mode === 'clone';
  const readOnly = !adding && !cloning && !item.permissions.edit;
  const lockContent = readOnly || cloning;
  const fields = {};
  const sections = [];
  const sectionNode = (title, content, headerEnd) => h('section', {}, h('div', {class:'section-header'}, h('h3', {}, title), headerEnd), h('div', {class:'card'}, content));
  const textInput = (key, label, value, options = {}) => {
    const {box, input} = textBox({value:value ?? '', disabled:options.disabled ?? lockContent, ...options});
    const field = formField({label, required:options.required, control:box, hint:options.hint});
    fields[key] = {field, input, original:value ?? ''};
    return field.el;
  };

  // Item details
  let favorite = item.favorite;
  const star = iconButton('star', 'Favorite', {pressed:favorite, filled:favorite, onClick:() => {
    favorite = !favorite;
    star.setAttribute('aria-pressed', String(favorite));
    star.replaceChildren(icon('star', {filled:favorite}));
  }});
  const nameValue = cloning ? item.name + ' - Clone' : item.name;
  const details = [textInput('name', 'Item name', nameValue, {required:true, disabled:readOnly})];
  const orgOptions = [{value:'', label:'My vault'}, ...context.organizations.map(o => ({value:o.id, label:o.name}))];
  const ownerChoice = selectBox({options:orgOptions, value:item.organization_id || '', disabled:!adding});
  let picker = collectionPicker(context, item.organization_id, item.collection_ids, {disabled:!adding, reason:REASONS.folders});
  const pickerSlot = h('div', {});
  const pickerField = formField({label:'Shared folders', required:true, control:pickerSlot});
  const placePicker = () => {
    const orgId = ownerChoice.select.value;
    pickerField.el.hidden = !orgId;
    if (adding) picker = collectionPicker(context, orgId, orgId === item.organization_id ? item.collection_ids :
      (writable(context, orgId).length === 1 ? [writable(context, orgId)[0].id] : []), {});
    clear(pickerSlot, picker.el);
  };
  ownerChoice.select.addEventListener('change', placePicker);
  // The Admin Console's form has no vault choice, no favourite star and no "My folders"; its items stay in the organization.
  if (state.admin) {
    details.push(pickerField.el);
    placePicker();
  } else if (context.organizations.length) {
    details.push(formField({label:'Vault', control:adding ? ownerChoice.box : withReason(ownerChoice.box, REASONS.owner, {block:true})}).el, pickerField.el);
    placePicker();
  }
  const folderChoice = selectBox({options:[{value:'', label:'No folder'}, ...context.folders.map(f => ({value:f.id, label:folderLabel(f)}))], value:item.folder_id || ''});
  if (!state.admin) details.push(formField({label:'My folders', control:folderChoice.box}).el);
  sections.push(sectionNode('Item details', details, state.admin ? null : star));

  // Type sections
  const secrets = {};
  const secretInput = (key, label, path, value = '', options = {}) => {
    const known = adding || (!item.hidden_fields.includes(path));
    const parts = passwordBox({value:known ? value ?? '' : '', reveal:known ? null : () => reveal(state, path), disabled:options.disabled ?? lockContent,
      mono:true, suffix:options.suffix || [], onToggle:error => error && errorToast(error), hideToggle:options.hideToggle});
    const field = formField({label, control:parts.box, hint:options.hint, labelEnd:options.labelEnd});
    secrets[key] = {...parts, field, path, original:known ? value ?? '' : null};
    return field.el;
  };
  if (type === 'login') {
    const l = item.login;
    const generateUser = iconButton('generate', 'Generate username', {disabled:lockContent, onClick:async () => {
      const value = await openGenerator('username');
      if (value !== null) { fields.username.input.value = value; }
    }});
    const generatedHint = h('span', {}, 'Use the generator ', icon('generate'), ' to create a strong unique password');
    const generatePassword = iconButton('generate', 'Generate password', {disabled:lockContent || !item.permissions.view_password, onClick:async () => {
      const value = await openGenerator('password');
      if (value !== null) { secrets.password.set(value); secrets.password.field.setHint('Secure password generated! Don\'t forget to also update your password on the website.'); }
    }});
    // The household's exposure records stand for Have I Been Pwned's list, as in the Exposed passwords report.
    const exposed = iconButton('check-circle', 'Check if password has been exposed.', {disabled:lockContent, onClick:async () => {
      // Until the saved password is shown or retyped the field holds only dots, so the check names the item.
      const typed = secrets.password.known(), password = secrets.password.input.value;
      if (typed && !password) return;
      try {
        const {exposed_count:times} = await read('keyhollow.password.strength', typed ? {password, form:'item', check_breaches:true}
          : withPassword({id:item.id, check_breaches:true}, state.password));
        if (times > 0) toast(`This password has been exposed ${times} time(s) in data breaches. You should change it.`, {variant:'warning'});
        else toast('This password was not found in any known data breaches. It should be safe to use.');
      } catch (error) { errorToast(error); }
    }});
    const login = [textInput('username', 'Username', l?.username, {suffix:[generateUser]}),
      item.permissions.view_password ? secretInput('password', 'Password', 'login.password', l?.password, {suffix:[exposed, generatePassword], hint:generatedHint})
        : textInput('password-hidden', 'Password', '', {disabled:true, hint:'Your access to this item hides its password.'})];
    let removePasskey = false;
    if (l?.fido2_credentials?.length) {
      const passkeyRow = textInput('passkey', 'Passkey', 'Created ' + dateTime(l.fido2_credentials[0].created_at), {disabled:true,
        suffix:[iconButton('minus-circle', 'Remove passkey', {danger:true, disabled:lockContent || !item.permissions.view_password, onClick:async () => {
          if (!await confirm({title:'Delete passkey', text:'This passkey will be permanently deleted from your login item. This can\'t be undone.', accept:'Delete', cancel:'Cancel', danger:true})) return;
          removePasskey = true;
          passkeyRow.hidden = true;
        }})]});
      login.push(passkeyRow);
    }
    state.removePasskey = () => removePasskey;
    const help = iconButton('question-circle', 'Learn more about authenticators', {onClick:event => openPopover(event.currentTarget,
      h('div', {class:'popover-text'}, h('strong', {}, 'Make 2-step verification seamless'), h('p', {}, 'Keyhollow can store and fill 2-step verification codes. Copy and paste the key into this field.')),
      {label:'Make 2-step verification seamless'})});
    if (item.permissions.view_password) login.push(secretInput('totp', 'Authenticator key', 'login.totp', l?.totp, {labelEnd:help}));
    sections.push(sectionNode('Login credentials', login));
    sections.push(sectionNode('Autofill options', uriEditor(state, l?.uris || [], lockContent)));
  }
  if (type === 'card') {
    const c = item.card || {};
    const brand = selectBox({options:[{value:'', label:'-- Select --'}, ...BRANDS.map(([value, label]) => ({value, label}))], value:c.brand || '', disabled:lockContent});
    const month = selectBox({options:[{value:'', label:'-- Select --'}, ...MONTHS.map((m, i) => ({value:String(i + 1), label:String(i + 1).padStart(2, '0') + ' - ' + m}))],
      value:c.exp_month || '', disabled:lockContent});
    fields.brand = {select:brand.select, original:c.brand || ''};
    fields.exp_month = {select:month.select, original:c.exp_month || ''};
    const heading = () => (brand.select.value && brand.select.value !== 'Other' ? BRANDS.find(b => b[0] === brand.select.value)[1] : 'Card') + ' details';
    const title = h('h3', {}, heading());
    brand.select.addEventListener('change', () => { title.textContent = heading(); });
    const card = [textInput('cardholder_name', 'Cardholder name', c.cardholder_name), secretInput('number', 'Number', 'card.number', c.number),
      formField({label:'Brand', control:brand.box}).el,
      h('div', {class:'field-row'}, formField({label:'Expiration month', control:month.box}).el, textInput('exp_year', 'Expiration year', c.exp_year, {inputmode:'numeric'})),
      secretInput('code', 'Security code (CVV)', 'card.code', c.code)];
    // Typing a number sets the brand when its pattern matches, as the card form does.
    secrets.number.input.addEventListener('input', () => {
      const n = secrets.number.input.value.replace(/\D/g, '');
      const guess = /^3[47]/.test(n) ? 'Amex' : /^4/.test(n) ? 'Visa' : /^(5[1-5]|2(2[2-9]|[3-6]\d|7[01]|720))/.test(n) ? 'Mastercard' :
        /^(6011|65|64[4-9])/.test(n) ? 'Discover' : /^3(0[0-5]|[68])/.test(n) ? 'Diners Club' : /^35/.test(n) ? 'JCB' : null;
      if (guess) { brand.select.value = guess; title.textContent = heading(); }
    });
    sections.push(h('section', {}, h('div', {class:'section-header'}, title), h('div', {class:'card'}, card)));
  }
  if (type === 'identity') {
    const i = item.identity || {};
    for (const [heading, list] of IDENTITY_FORM) {
      sections.push(sectionNode(heading, list.map(([key, label, hidden]) => {
        if (key === 'title') {
          const title = selectBox({options:[{value:'', label:'-- Select --'}, ...['Mr', 'Mrs', 'Ms', 'Mx', 'Dr'].map(t => ({value:t, label:t}))], value:i.title || '', disabled:lockContent});
          fields.title = {select:title.select, original:i.title || ''};
          return formField({label, control:title.box}).el;
        }
        return hidden ? secretInput(key, label, 'identity.' + key, i[key]) : textInput(key, label, i[key]);
      })));
    }
  }
  if (type === 'ssh_key') {
    const k = item.ssh_key;
    sections.push(sectionNode('SSH key', adding ? [h('p', {class:'page-note'}, 'Keyhollow generates a new Ed25519 key pair when you save this item.'),
      textInput('private_key', 'Private key', '', {disabled:true}), textInput('public_key', 'Public key', '', {disabled:true}), textInput('fingerprint', 'Fingerprint', '', {disabled:true})]
      : [secretInput('private_key', 'Private key', 'ssh_key.private_key', '', {disabled:true}), textInput('public_key', 'Public key', k.public_key, {disabled:true, mono:true}),
        textInput('fingerprint', 'Fingerprint', k.fingerprint, {disabled:true, mono:true})]));
  }

  // Additional options and custom fields
  const notes = textBox({value:item.notes || '', multiline:true, rows:5, disabled:lockContent});
  fields.notes = {input:notes.input, original:item.notes || ''};
  const reprompt = checkbox({label:'Master password re-prompt', checked:item.reprompt, disabled:lockContent});
  state.customFields = item.fields.map((f, index) => ({...f, index, known:f.type !== 'hidden' || f.value !== null || !item.hidden_fields.includes('fields.' + index)}));
  state.fieldsChanged = false;
  const customSlot = h('div', {});
  const addFieldLink = h('button', {type:'button', class:'link-button', disabled:lockContent, onclick:() => editCustomField(state, null, redrawFields)}, icon('plus'), 'Add field');
  function redrawFields() {
    addFieldLink.remove();
    if (!state.customFields.length) { clear(customSlot); additional.append(addFieldLink); return; }
    clear(customSlot, sectionNode('Custom fields', [...state.customFields.map((f, position) => customFieldRow(state, f, position, lockContent, redrawFields)), addFieldLink]));
  }
  const additional = h('div', {class:'card'}, formField({label:'Notes', control:notes.box}).el, reprompt.el);
  sections.push(h('section', {}, h('div', {class:'section-header'}, h('h3', {}, 'Additional options')), additional), customSlot);
  redrawFields();

  if (!adding && !cloning) {
    const attachmentsRow = h('button', {type:'button', class:'nav-card-row', disabled:readOnly && !item.attachments.length, onclick:() => openAttachmentsFrom(state, ui)},
      icon('paperclip'), h('span', {class:'grow'}, 'Attachments'), !context.premium && !item.organization_id ? upgradeChip() : null, icon('angle-right'));
    sections.push(h('section', {}, attachmentsRow));
  }
  if (cloning) sections.unshift(h('div', {class:'callout'}, icon('info'), h('span', {}, 'The clone copies every field of this item. Change its name and folder here, then edit the clone after saving to change anything else.')));

  state.collect = () => ({fields, secrets, favorite, folder:folderChoice.select.value || null, organization:ownerChoice.select.value || null,
    collections:picker.values(), notes:notes.input.value, reprompt:reprompt.input.checked});
  return sections;
}

function uriEditor(state, uris, disabled) {
  const rows = uris.map(u => ({uri:u.uri, match:u.match ?? ''}));
  if (!rows.length) rows.push({uri:'', match:''});
  state.uris = rows;
  state.originalUris = JSON.stringify(uris.map(u => ({uri:u.uri, match:u.match ?? null})));
  const list = h('div', {});
  const add = h('button', {type:'button', class:'link-button', disabled, onclick:() => { rows.push({uri:'', match:''}); draw(); list.querySelectorAll('input')[rows.length - 1]?.focus(); }},
    icon('plus'), 'Add website');
  function draw() {
    clear(list, rows.map((row, index) => {
      const label = index === 0 ? 'Website (URI)' : 'Website (URI) ' + (index + 1);
      const {box, input} = textBox({value:row.uri, disabled});
      input.addEventListener('input', () => { row.uri = input.value; });
      let open = !!row.match;
      const matchSelect = selectBox({options:MATCHES.map(([value, text]) => ({value:value === 'advanced' ? '__advanced' : value, label:text, disabled:value === 'advanced'})), value:row.match, disabled});
      const warning = h('span', {});
      const setWarning = () => warning.replaceChildren(...(['starts_with', 'regex'].includes(row.match) ? [h('strong', {}, 'Warning:'), ' ',
        `"${row.match === 'regex' ? 'Regular expression' : 'Starts with'}" is an advanced option with increased risk of exposing credentials.`] : []));
      setWarning();
      matchSelect.select.addEventListener('change', async () => {
        const next = matchSelect.select.value;
        if (next === 'starts_with' || next === 'regex') {
          const label = next === 'regex' ? 'Regular expression' : 'Starts with';
          const choice = await simpleDialog({title:'Warning', type:'warning', text:h('span', {}, `"${label}" is an advanced option with increased risk of exposing credentials. `,
            h('span', {class:'muted'}, 'More about match detection is in Bitwarden\'s help centre.')), buttons:[{label:'Continue', value:true, variant:'primary'}, {label:'Cancel', value:false}]});
          if (!choice) { matchSelect.select.value = row.match; return; }
        }
        row.match = next;
        setWarning();
      });
      const matchField = formField({label:'Match detection', control:matchSelect.box, hint:[h('span', {}, 'URI match detection is how Keyhollow identifies autofill suggestions. '), warning]});
      matchField.el.classList.add('match-field');
      matchField.el.hidden = !open;
      const cog = iconButton('cog', open ? 'Hide match detection' : 'Show match detection', {pressed:open, disabled, onClick:() => {
        open = !open; matchField.el.hidden = !open;
        cog.setAttribute('aria-label', open ? 'Hide match detection' : 'Show match detection');
        cog.setAttribute('aria-pressed', String(open));
      }});
      const remove = rows.length > 1 ? iconButton('minus-circle', 'Delete website', {danger:true, disabled, onClick:() => { rows.splice(index, 1); draw(); }}) : null;
      const handle = rows.length > 1 ? h('button', {type:'button', class:'icon-button drag-handle', 'aria-label':'Reorder ' + label + '. Use arrow key to move item up or down.',
        draggable:'true', disabled}, icon('drag')) : null;
      handle?.addEventListener('keydown', event => {
        const to = event.key === 'ArrowUp' ? index - 1 : event.key === 'ArrowDown' ? index + 1 : null;
        if (to === null || to < 0 || to >= rows.length) return;
        event.preventDefault();
        rows.splice(to, 0, rows.splice(index, 1)[0]);
        draw();
        list.querySelectorAll('.drag-handle')[to]?.focus();
      });
      const field = formField({label, control:box});
      const rowNode = h('div', {class:'uri-block', 'data-index':index}, h('div', {class:'uri-row'}, field.el, h('div', {class:'uri-tools'}, cog, remove, handle)), matchField.el);
      handle?.addEventListener('dragstart', event => { event.dataTransfer.setData('text/plain', String(index)); rowNode.classList.add('dragging'); });
      handle?.addEventListener('dragend', () => rowNode.classList.remove('dragging'));
      rowNode.addEventListener('dragover', event => event.preventDefault());
      rowNode.addEventListener('drop', event => {
        event.preventDefault();
        const from = Number(event.dataTransfer.getData('text/plain'));
        if (Number.isInteger(from) && from !== index) { rows.splice(index, 0, rows.splice(from, 1)[0]); draw(); }
      });
      return rowNode;
    }));
  }
  draw();
  return [list, add];
}

function customFieldRow(state, f, position, disabled, redraw) {
  const {item} = state;
  const hiddenLocked = f.type === 'hidden' && !item.permissions.view_password;
  let control;
  if (f.type === 'boolean') {
    const box = checkbox({label:f.name, checked:f.value === 'true', disabled, onChange:() => { f.value = String(box.input.checked); state.fieldsChanged = true; }});
    control = box.el;
  } else if (f.type === 'linked') {
    const choice = selectBox({options:(LINKABLE[item.type] || []).map(([value, label]) => ({value, label})), value:f.linked_id, disabled,
      onChange:() => { f.linked_id = choice.select.value; state.fieldsChanged = true; }});
    control = formField({label:f.name, control:choice.box}).el;
  } else if (f.type === 'hidden') {
    const parts = passwordBox({value:f.known ? f.value ?? '' : '', reveal:f.known ? null : async () => { const v = await reveal(state, 'fields.' + f.index); f.value = v; f.known = true; return v; },
      disabled:disabled || hiddenLocked, onToggle:error => error && errorToast(error)});
    parts.input.addEventListener('input', () => { f.value = parts.input.value; f.known = true; state.fieldsChanged = true; });
    control = formField({label:f.name, control:parts.box}).el;
  } else {
    const {box, input} = textBox({value:f.value ?? '', disabled});
    input.addEventListener('input', () => { f.value = input.value; state.fieldsChanged = true; });
    control = formField({label:f.name, control:box}).el;
  }
  const edit = iconButton('pencil-square', 'Edit ' + f.name, {disabled:disabled || hiddenLocked, onClick:() => editCustomField(state, f, redraw)});
  const handle = state.customFields.length > 1 ? h('button', {type:'button', class:'icon-button', disabled:disabled || hiddenLocked,
    'aria-label':'Reorder ' + f.name + '. Use arrow key to move item up or down.'}, icon('drag')) : null;
  handle?.addEventListener('keydown', event => {
    const to = event.key === 'ArrowUp' ? position - 1 : event.key === 'ArrowDown' ? position + 1 : null;
    if (to === null || to < 0 || to >= state.customFields.length) return;
    event.preventDefault();
    state.customFields.splice(to, 0, state.customFields.splice(position, 1)[0]);
    state.fieldsChanged = true;
    redraw();
    toast(`${f.name} moved ${to < position ? 'up' : 'down'}, position ${to + 1} of ${state.customFields.length}`, {variant:'info'});
  });
  return h('div', {class:'uri-row custom-field-row'}, h('div', {class:'grow'}, control), h('div', {class:'uri-tools'}, edit, handle));
}

const FIELD_HINTS = {text:'Use text fields for data like security questions', hidden:'Use hidden fields for sensitive data like a password',
  boolean:'Use checkboxes if you\'d like to autofill a form\'s checkbox, like a remember email',
  linked:'Use a linked field when you are experiencing autofill issues for a specific website.'};
function editCustomField(state, existing, redraw) {
  const {item} = state;
  const types = [['text', 'Text'], ...(item.permissions.view_password ? [['hidden', 'Hidden']] : []), ['boolean', 'Checkbox'], ...(LINKABLE[item.type] ? [['linked', 'Linked']] : [])];
  const typeChoice = selectBox({options:types.map(([value, label]) => ({value, label})), value:'text'});
  const typeField = formField({label:'Field type', control:typeChoice.box, hint:FIELD_HINTS.text});
  const label = textBox({value:existing?.name || ''});
  const labelField = formField({label:'Field label', required:true, control:label.box});
  typeChoice.select.addEventListener('change', () => {
    typeField.setHint(FIELD_HINTS[typeChoice.select.value]);
    labelField.setHint(typeChoice.select.value === 'linked' ? 'Enter the field\'s HTML id, name, aria-label, or placeholder.' : null);
  });
  const primary = button(existing ? 'Save' : 'Add', {variant:'primary', type:'submit', disabled:!existing});
  label.input.addEventListener('input', () => { primary.disabled = !label.input.value.trim(); });
  const form = h('form', {novalidate:true, onsubmit:event => {
    event.preventDefault();
    const name = label.input.value.trim();
    if (!name) { labelField.setError(MESSAGES.required); return; }
    if (existing) existing.name = name;
    else {
      const type = typeChoice.select.value;
      state.customFields.push({name, type, value:type === 'boolean' ? 'false' : type === 'linked' ? null : '', linked_id:type === 'linked' ? LINKABLE[item.type][0][0] : null, known:true, index:null});
    }
    state.fieldsChanged = true;
    dialog.close();
    redraw();
  }}, existing ? null : typeField.el, labelField.el);
  form.id = uniqueId('field-form');
  primary.setAttribute('form', form.id);
  const dialog = openDialog({title:existing ? 'Edit field' : 'Add field', size:'small', body:form,
    footer:[primary, button('Cancel', {onClick:() => dialog.close()}),
      existing && h('div', {class:'end'}, iconButton('trash', 'Delete ' + existing.name, {danger:true, onClick:() => {
        state.customFields.splice(state.customFields.indexOf(existing), 1);
        state.fieldsChanged = true;
        dialog.close();
        redraw();
      }}))]});
}

async function openGenerator(kind) {
  return new Promise(resolve => {
    let type = kind === 'username' ? 'username' : 'password', value = '', chosen = null;
    const output = h('div', {class:'generated-value', 'aria-live':'polite'}, 'Generating');
    // Until the first value arrives there is nothing to use, so an early click cannot empty the field.
    const use = button('', {variant:'primary', disabled:true, onClick:() => { chosen = value; dialog.close(); }});
    const toggles = kind === 'username' ? null : h('div', {class:'segmented', role:'group', 'aria-label':'What would you like to generate?'},
      [['password', 'Password'], ['passphrase', 'Passphrase']].map(([t, text]) => h('button', {type:'button', 'aria-pressed':String(t === type), onclick:() => { type = t; draw(); generate(); }}, text)));
    const draw = () => {
      toggles?.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent.toLowerCase() === type)));
      use.querySelector('span').textContent = 'Use this ' + type;
    };
    async function generate() {
      try {
        const result = await write('keyhollow.generator.generate', {type}, {fresh:true});
        value = result.value; type = result.type; output.textContent = value; use.disabled = false; draw();
      } catch (error) { output.textContent = error.message; }
    }
    const dialog = openDialog({title:kind === 'username' ? 'Username generator' : 'Password generator', alt:true,
      body:[toggles, output, h('div', {class:'generator-actions'},
        button('Regenerate', {icon:'generate', onClick:generate}),
        button('Copy', {icon:'clone', onClick:() => value && copyToClipboard(value, type === 'username' ? 'Username' : 'Password')}),
        h('a', {href:'#/tools/generator', class:'link-button', onclick:() => dialog.close()}, 'Generator options'))],
      footer:use, onClose:() => resolve(chosen)});
    draw();
    generate();
  });
}

function buildChanges(state) {
  const {item, mode} = state, c = state.collect(), adding = mode === 'add';
  const changes = {};
  const value = key => c.fields[key]?.input ? c.fields[key].input.value : c.fields[key]?.select?.value;
  const changed = key => c.fields[key] && value(key) !== c.fields[key].original;
  const textOrNull = v => v === '' ? null : v;
  if (adding || changed('name')) changes.name = value('name').trim();
  if (adding ? c.notes : c.notes !== (item.notes || '')) changes.notes = textOrNull(c.notes);
  if (adding ? c.favorite : c.favorite !== item.favorite) changes.favorite = c.favorite;
  if (adding ? c.reprompt : c.reprompt !== item.reprompt) changes.reprompt = c.reprompt;
  if (adding ? c.folder : c.folder !== item.folder_id) changes.folder_id = c.folder;
  const block = {};
  const secretValue = key => c.secrets[key] && (adding || c.secrets[key].edited()) ? c.secrets[key].input.value : undefined;
  if (item.type === 'login') {
    if (adding ? value('username') : changed('username')) block.username = textOrNull(value('username'));
    for (const key of ['password', 'totp']) { const v = secretValue(key); if (v !== undefined && (adding ? v : true)) block[key] = textOrNull(v); }
    const uris = state.uris.filter(u => u.uri.trim()).map(u => ({uri:u.uri.trim(), match:u.match || null}));
    if (adding ? uris.length : JSON.stringify(uris) !== state.originalUris) block.uris = uris;
    if (state.removePasskey?.()) block.fido2_credentials = [];
  }
  if (item.type === 'card') {
    for (const key of ['cardholder_name', 'exp_year']) if (adding ? value(key) : changed(key)) block[key] = textOrNull(value(key));
    for (const key of ['brand', 'exp_month']) if (adding ? value(key) : changed(key)) block[key] = textOrNull(value(key));
    for (const key of ['number', 'code']) { const v = secretValue(key); if (v !== undefined && (adding ? v : true)) block[key] = textOrNull(v); }
  }
  if (item.type === 'identity') {
    for (const [, list] of IDENTITY_FORM) for (const [key, , hidden] of list) {
      if (hidden) { const v = secretValue(key); if (v !== undefined && (adding ? v : true)) block[key] = textOrNull(v); }
      else if (adding ? value(key) : changed(key)) block[key] = textOrNull(value(key));
    }
  }
  const blockName = {login:'login', card:'card', identity:'identity'}[item.type];
  if (blockName && Object.keys(block).length) changes[blockName] = block;
  if (adding ? state.customFields.length : state.fieldsChanged) changes.fields = state.customFields;
  return {changes, c};
}

async function save(state, ui, saveButton) {
  const {item, mode} = state, c = state.collect();
  // Validation: the item name, and the shared folders of an item added to an organization.
  let invalid = 0;
  const name = c.fields.name;
  if (!name.input.value.trim()) { name.field.setError(MESSAGES.required); invalid++; } else name.field.clearError();
  if (mode === 'add' && c.organization && !c.collections.length) { invalid++; toast('Choose at least one shared folder.', {variant:'error', title:'An error has occurred.'}); }
  if (invalid) return toast(invalid === 1 ? '1 field needs your attention.' : invalid + ' fields need your attention.', {variant:'error', title:'An error has occurred.'});
  await busy(saveButton, async () => {
    try {
      if (mode === 'clone') {
        const folder = c.folder;
        const result = await write('keyhollow.item.clone', withPassword({id:item.id, name:name.input.value.trim(), ...(folder !== item.folder_id ? {folder_id:folder} : {})}, state.password));
        toast(result.message);
        ui.changed();
        return ui.switchTo(result.item, 'view');
      }
      const {changes} = buildChanges(state);
      if (changes.fields) {
        // Hidden values the form never read are read now, so saving the list does not erase them.
        for (const f of changes.fields) if (f.type === 'hidden' && !f.known && f.index !== null) { f.value = await reveal(state, 'fields.' + f.index); f.known = true; }
        changes.fields = changes.fields.map(f => ({name:f.name, type:f.type, value:f.type === 'linked' ? null : f.value ?? null, ...(f.type === 'linked' ? {linked_id:f.linked_id} : {})}));
      }
      if (mode === 'add') {
        const args = {type:item.type, ...changes, name:name.input.value.trim(), ...(c.organization ? {organization_id:c.organization, collection_ids:c.collections} : {})};
        const result = await write('keyhollow.item.create', args);
        toast(result.message);
        ui.changed();
        return ui.switchTo(result.item, 'view');
      }
      if (!Object.keys(changes).length) return ui.switchTo(item, 'view');
      const result = await write('keyhollow.item.update', withPassword({id:item.id, ...changes}, state.password));
      toast(result.message);
      ui.changed();
      ui.switchTo(result.item, 'view');
    } catch (error) {
      if (needsUpgrade(error)) premiumRequired(error.message); else errorToast(error);
    }
  });
}

/* ---------------- the dialog ---------------- */

const titleFor = (mode, type) => ({view:'View ', edit:'Edit ', add:'Add ', clone:'Add '}[mode]) + TYPE[type].title;

function mountDialog(state, {onChanged, onRoute}) {
  const ui = {
    changed:() => onChanged?.(),
    switchTo(item, mode) { state.item = item; state.mode = mode; onRoute?.(item.id && mode !== 'add' ? mode : null, item.id); draw(); }
  };
  const archived = h('span', {class:'badge archived-chip'}, 'Archived');
  const dialog = openDialog({title:titleFor(state.mode, state.item.type), size:'large', alt:true, headerEnd:archived, className:'item-dialog',
    onClose:() => { state.closed = true; onRoute?.(null); }});
  function draw() {
    const {item, mode} = state;
    dialog.setTitle(titleFor(mode, item.type));
    archived.hidden = !item.archived_at;
    const deleted = !!item.deleted_at;
    state.trashedReadOnly = deleted && !item.permissions.edit;
    if (mode === 'view') {
      clear(dialog.body, viewMode(state, ui));
      const primary = deleted ? (item.permissions.restore ? button('Restore', {variant:'primary', onClick:event => itemAction(state, ui, 'restore', event.currentTarget)})
        : button('Close', {onClick:() => dialog.close()}))
        : button('Edit', {variant:'primary', onClick:() => ui.switchTo(item, 'edit')});
      const end = h('div', {class:'end'},
        !deleted && !state.admin && item.archived_at ? iconButton('unarchive', 'Unarchive', {onClick:event => itemAction(state, ui, 'unarchive', event.currentTarget)}) : null,
        !deleted && !state.admin && !item.archived_at && state.context.premium ? iconButton('archive', 'Archive', {onClick:event => itemAction(state, ui, 'archive', event.currentTarget)}) : null,
        iconButton('trash', 'Delete', {danger:true, disabled:!item.permissions.delete, onClick:event => itemAction(state, ui, deleted ? 'delete_permanently' : 'delete', event.currentTarget)}));
      clear(dialog.footer, primary, end);
    } else {
      clear(dialog.body, formMode(state, ui));
      const saveButton = button(item.archived_at && !state.context.premium && mode === 'edit' ? 'Unarchive and save' : 'Save', {variant:'primary', type:'submit',
        onClick:() => save(state, ui, saveButton)});
      // Cancel shows the item as last read, which an attachment added meanwhile has changed.
      const cancel = button('Cancel', {onClick:() => mode === 'edit' ? ui.switchTo(state.item, 'view') : dialog.close()});
      clear(dialog.footer, saveButton, cancel, mode === 'edit' ? h('div', {class:'end'}, iconButton('trash', 'Delete', {danger:true, disabled:!item.permissions.delete,
        onClick:event => itemAction(state, ui, 'delete', event.currentTarget)})) : null);
    }
    dialog.body.scrollTop = 0;
  }
  draw();
  return {dialog, draw, ui};
}

async function itemAction(state, ui, action, control) {
  const {item} = state;
  const id = item.id, args = withPassword({id}, state.password);
  try {
    if (action === 'delete' && !await confirm({title:'Delete item', text:'Do you really want to send to the trash?'})) return;
    if (action === 'delete_permanently' && !await confirm({title:'Delete item', text:'Are you sure you want to permanently delete this item?'})) return;
    if (action === 'archive' && !await confirm({title:'Archive item', text:'Once archived, this item will be excluded from search results and autofill suggestions.',
      accept:'Archive', cancel:'Cancel', type:'info'})) return;
    await busy(control, async () => {
      const result = await write('keyhollow.item.' + action, action === 'unarchive' ? {id} : args);
      toast(result.message);
      ui.changed();
      if (['delete', 'delete_permanently', 'restore'].includes(action)) { state.handle.dialog.close(); return; }
      const {item:fresh} = await read('keyhollow.item.get', withPassword({id}, state.password));
      ui.switchTo(fresh, 'view');
    });
  } catch (error) {
    if (needsUpgrade(error)) premiumRequired(error.message); else errorToast(error);
  }
}

export async function openItemDialog({id, action = 'view', context, onChanged, onRoute, admin = false}) {
  await loadSiteIcons();
  let item, password;
  try { ({item} = await read('keyhollow.item.get', {id})); }
  catch (error) { errorToast(error); onRoute?.(null); return null; }
  if (item.content_locked) {
    password = await askMasterPassword(async p => { ({item} = await read('keyhollow.item.get', {id, master_password:p})); });
    if (password === null) { onRoute?.(null); return null; }
  }
  if (action === 'edit' && item.deleted_at) action = 'view';
  if (action === 'clone' && !item.permissions.clone) { toast('Only a manager of one of this item\'s shared folders can clone it.', {variant:'error', title:'An error has occurred.'}); action = 'view'; }
  if (action === 'clone' && item.login?.fido2_credentials?.length) {
    const go = await confirm({title:'Passkey will not be copied', text:'The passkey will not be copied to the cloned item. Do you want to continue cloning this item?', type:'info'});
    if (!go) { onRoute?.(null); return null; }
  }
  const state = {item, password, mode:action, context, admin};
  const handle = mountDialog(state, {onChanged, onRoute:(mode, newId) => {
    // A dialog the page closes itself, because the URL already moved on, leaves the URL alone.
    if (handle.quiet) return;
    if (state.closed) return onRoute?.(null);
    // A saved clone is a new item; the URL follows it.
    if (newId && newId !== handle.id) handle.id = newId;
    handle.action = mode;
    onRoute?.(mode, handle.id);
  }});
  state.handle = handle;
  handle.id = id;
  handle.action = action;
  handle.close = ({quiet = false} = {}) => { handle.quiet = quiet; handle.dialog.close(); };
  handle.setAction = next => { if (next !== state.mode && ['view', 'edit'].includes(next)) { state.mode = next; handle.action = next; handle.draw(); } };
  return handle;
}

export async function openAddItem({type, defaults = {}, context, onChanged, onRoute, admin = false}) {
  await loadSiteIcons();
  const empty = {login:{username:null, password:null, totp:null, uris:[], fido2_credentials:[]}, card:{}, identity:{}, ssh_key:{}};
  const orgId = defaults.organization_id || null;
  const item = {id:null, type, name:'', notes:null, favorite:false, reprompt:false, folder_id:defaults.folder_id || null, organization_id:orgId,
    collection_ids:defaults.collection_ids || [], collection_names:[], folder_name:null, fields:[], hidden_fields:[], password_history:[], attachments:[],
    permissions:{edit:true, view_password:true, manage:true, delete:true, restore:true, clone:true, assign:true},
    login:type === 'login' ? empty.login : null, card:type === 'card' ? empty.card : null, identity:type === 'identity' ? empty.identity : null,
    ssh_key:type === 'ssh_key' ? empty.ssh_key : null};
  const state = {item, password:undefined, mode:'add', context, admin};
  // The add form writes no itemId; once saved, the URL names the new item, as for any open item.
  const handle = mountDialog(state, {onChanged, onRoute:(mode, id) => { if (!handle.quiet) onRoute?.(state.closed ? null : mode, id); }});
  state.handle = handle;
  return handle;
}

/* ---------------- attachments and "Add to shared folder" ---------------- */

function openAttachmentsFrom(state, ui) {
  const {item, context} = state;
  if (item.organization_id) {
    const org = orgOf(context, item.organization_id);
    if (org?.plan === 'free') return upgradeOrganization(item.organization_id);
  } else if (!context.premium) return premiumRequired();
  openAttachments({item, password:state.password, context, onChanged:fresh => { state.item = fresh; ui.changed(); }});
}

export function openAttachments({item, password, context, onChanged}) {
  const state = {item, password, context};
  const canEdit = item.permissions.edit;
  const list = h('div', {});
  const draw = () => clear(list, item.attachments.length ? item.attachments.map(a => attachmentRow(state, a, canEdit && item.permissions.delete, refreshList))
    : h('p', {class:'muted'}, 'There are no attachments.'));
  async function refreshList() {
    try { ({item} = await read('keyhollow.item.get', withPassword({id:item.id}, password))); state.item = item; draw(); onChanged?.(item); } catch (error) { errorToast(error); }
  }
  draw();
  const input = h('input', {type:'file', class:'file-input', 'aria-label':'Add attachment'});
  const chosen = h('span', {class:'muted'}, 'No file selected');
  input.addEventListener('change', () => { chosen.textContent = input.files[0] ? 'File chosen: ' + input.files[0].name : 'No file selected'; });
  const upload = button(canEdit ? 'Upload' : 'Close', {variant:'primary', onClick:async event => {
    if (!canEdit) return dialog.close();
    if (!input.files[0]) return toast('Select a file.', {variant:'error', title:'An error has occurred.'});
    await busy(event.currentTarget, async () => {
      try {
        const file = await uploadFile(input.files[0]);
        const result = await write('keyhollow.item.attachment.add', withPassword({id:item.id, file}, password));
        toast(result.message);
        await refreshList();
        dialog.close();
      } catch (error) { errorToast(error); }
    });
  }});
  const dialog = openDialog({title:'Attachments', subtitle:item.name, alt:true, body:[h('div', {class:'card'}, list),
    canEdit ? h('div', {class:'card'}, formField({label:'Add attachment', control:h('div', {class:'file-pick'}, input, chosen), hint:'Maximum file size is 500 MB'}).el) : null],
    footer:upload});
  return dialog;
}

export function openAssign({items, context, password}) {
  return new Promise(resolve => {
    const personal = items.filter(i => !i.organization_id), orgIds = [...new Set(items.map(i => i.organization_id).filter(Boolean))];
    const fixedOrg = orgIds[0] || null;
    const editable = items.filter(i => !i.permissions || i.permissions.assign);
    const vault = selectBox({options:[{value:'', label:'-- Select --'}, ...context.organizations.map(o => ({value:o.id, label:o.name}))], value:fixedOrg || (context.organizations.length === 1 ? context.organizations[0].id : '')});
    const slot = h('div', {});
    const text = h('p', {class:'page-note assign-text'});
    let picker = null, done = false;
    const one = items.length === 1;
    function draw() {
      const orgId = fixedOrg || vault.select.value;
      const org = orgOf(context, orgId);
      const orgName = org ? h('em', {}, org.name) : 'the selected vault';
      const transfer = personal.length === 1 ? ['1 item will be permanently transferred to ', orgName, '. You will no longer own this item. ']
        : personal.length > 1 ? [personal.length + ' items will be permanently transferred to ', orgName, '. You will no longer own these items. '] : [];
      clear(text, ...transfer, `Only vault members with access to these shared folders will be able to see the item${editable.length > 1 ? 's' : ''}.`,
        editable.length < items.length ? ` You have selected ${items.length} items. You cannot update ${items.length - editable.length} of the items because you do not have edit permissions.` : '');
      const current = one ? items[0].collection_ids || [] : [];
      const readOnly = one && orgId ? (context.collections[orgId] || []).filter(c => current.includes(c.id) && c.my_access?.read_only) : [];
      picker = orgId ? collectionPicker(context, orgId, current) : null;
      clear(slot, formField({label:'Shared folder', required:true, control:picker ? picker.el : h('span', {class:'muted'}, 'Choose a vault first'),
        hint:readOnly.length ? 'You cannot remove shared folders with View only permissions: ' + readOnly.map(c => c.name).join(', ') : null}).el);
      submit.querySelector('span').textContent = personal.length ? 'Transfer and add' : 'Add';
    }
    const submit = button('Add', {variant:'primary', onClick:async event => {
      const orgId = fixedOrg || vault.select.value, ids = picker?.values() || [];
      if (!editable.length || !orgId || !ids.length) return toast('You have not selected anything.', {variant:'error', title:'An error has occurred.'});
      await busy(event.currentTarget, async () => {
        try {
          const result = one ? await write('keyhollow.item.assign', withPassword({id:items[0].id, organization_id:orgId, collection_ids:ids}, password))
            : await write('keyhollow.items.bulk', withPassword({action:'assign', ids:editable.map(i => i.id), organization_id:orgId, collection_ids:ids}, password));
          toast(result.message);
          done = true;
          dialog.close();
        } catch (error) { errorToast(error); }
      });
    }});
    vault.select.addEventListener('change', draw);
    const dialog = openDialog({title:'Add to shared folder', subtitle:count(editable.length, 'item', 'items'), size:'large',
      body:[text, !fixedOrg ? formField({label:'Vault', required:true, control:vault.box}).el : null, slot],
      footer:[submit, button('Cancel', {onClick:() => dialog.close()})], onClose:() => resolve(done)});
    draw();
  });
}
