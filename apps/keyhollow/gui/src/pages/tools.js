/*
 * Tools: the Generator page with its history dialog, Import (with the file password,
 * success, skipped items and error dialogs) and Export (with the "Confirm vault export"
 * dialog and the download of the file the tool returns).
 *
 *   TOOLS_ROUTES  "/tools" and "/tools/export" redirect, as in the web vault, to
 *                 "/tools/generator" and "/settings/export".
 *
 * Every generator option saves at once with keyhollow.generator.options.set, and the
 * page then shows the options as keyhollow.generator.options.get reads them, so a
 * Password generator policy that raises them shows at once. Import reads Bitwarden
 * JSON and CSV and the CSV files of Chrome and the browsers built on it; every other
 * format of the web vault's list stays in the list and says why it cannot be read.
 */
import {h, clear, withReason, uniqueId} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href} from '../core/router.js';
import {dateTime} from '../core/format.js';
import {button, iconButton, busy, copyToClipboard} from '../components/controls.js';
import {openDialog, confirm} from '../components/dialog.js';
import {formField, textBox, passwordBox, passwordField, selectBox, checkbox, checkRequired, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {strengthMeter} from '../components/strength.js';
import {TYPE} from './item.js';
import {colourValue} from './send.js';
import {explainNotHere} from '../components/unavailable.js';

const failToast = message => toast(message, {variant:'error', title:'An error has occurred.'});
// What the page keeps for this page load only: whether the spotlight callout was dismissed.
const memory = {spotlight:true};

/* ---------------- Generator ---------------- */

const USERNAME_TYPES = [
  ['plus_email', 'Plus addressed email', 'Use your email provider\'s sub-addressing capabilities.'],
  ['catchall_email', 'Catch-all email', 'Use your domain\'s configured catch-all inbox.'],
  ['forwarded_email', 'Forwarded email alias', 'Generate an email alias with an external forwarding service.'],
  ['random_word', 'Random word', null]];
const SERVICES = [['addy_io', 'Addy.io', ['domain', 'key', 'server']], ['duckduckgo', 'DuckDuckGo', ['key']], ['fastmail', 'Fastmail', ['key', 'prefix']],
  ['forward_email', 'Forward Email', ['domain', 'key']], ['firefox_relay', 'Firefox Relay', ['key']], ['simplelogin', 'SimpleLogin', ['domain', 'key', 'server']]];
const FORWARDER_REASON = 'A forwarded email alias needs an account with an outside forwarding service, which Keyhollow does not reach.';
// The words each button and toast use for what is generated.
function noun(type, options) {
  if (type !== 'username') return type;
  return options.username.type === 'random_word' ? 'username' : 'email';
}
const capital = text => text[0].toUpperCase() + text.slice(1);

async function generatorPage(ctx) {
  const {shell} = ctx;
  shell.header({title:'Generator'});
  let {options, policy} = await read('keyhollow.generator.options.get');
  let value = '', destroyed = false;
  const typeOf = () => options.type !== 'username' && policy?.password_type ? policy.password_type : options.type;
  const live = h('p', {class:'sr-only', 'aria-live':'polite'});
  const valueNode = h('div', {class:'generator-value'});
  const lengthLine = h('p', {class:'generator-length muted'});
  const regenerate = iconButton('generate', 'Generate password', {onClick:() => generate({announce:true})});
  const copy = iconButton('clone', 'Copy password', {onClick:() => value && copyToClipboard(value, capital(noun(typeOf(), options)))});
  const toggles = h('div', {class:'segmented generator-types', role:'group', 'aria-label':'Type'});
  const spotlight = memory.spotlight ? h('div', {class:'callout spotlight'}, icon('info'), h('div', {},
    h('p', {class:'callout-title'}, 'Quickly create passwords'),
    h('p', {}, 'Easily create strong and unique passwords by clicking on ', icon('generate', {label:'Generate password'}), ' to help you keep your logins secure.')),
  iconButton('close', 'Close', {className:'spotlight-close', onClick:() => { memory.spotlight = false; spotlight.remove(); }})) : null;
  const optionsSlot = h('section', {class:'generator-options'});
  shell.body.append(h('div', {class:'tool-page'}, toggles, spotlight,
    h('div', {class:'card generator-card'}, h('div', {class:'generator-output'}, valueNode, lengthLine), h('div', {class:'generator-buttons'}, regenerate, copy)),
    optionsSlot, h('button', {type:'button', class:'link-button', onclick:openHistory}, 'Generator history'), live));

  // refused(message) shows a refusal under the field that was typed in, which keeps what was typed.
  async function save(patch, refused) {
    try {
      await write('keyhollow.generator.options.set', patch, {fresh:true});
      ({options, policy} = await read('keyhollow.generator.options.get'));
      if (destroyed) return;
      draw();
      if (automatic()) await generate(); else { value = ''; drawValue(); }
    } catch (error) {
      if (refused) return refused(error.message);
      draw();
      errorToast(error);
    }
  }
  // Forwarded aliases come only from the regenerate button, and a catch-all needs its domain first.
  const automatic = () => !(typeOf() === 'username' && options.username.type === 'forwarded_email');
  const ready = () => !(typeOf() === 'username' && options.username.type === 'forwarded_email' && !options.username.service);
  async function generate({announce = false} = {}) {
    const type = typeOf();
    // A forwarded alias comes from the chosen forwarding service, which is outside Keyhollow,
    // so the button says so, as the other entry points that need an outside service do.
    if (type === 'username' && options.username.type === 'forwarded_email') {
      explainNotHere({feature:'Forwarded email alias', reason:FORWARDER_REASON});
      return;
    }
    if (type === 'username' && options.username.type === 'catchall_email' && !options.username.domain) { value = ''; return drawValue(); }
    try {
      const result = await write('keyhollow.generator.generate', {type}, {fresh:true});
      if (destroyed) return;
      value = result.value;
      drawValue();
      if (announce) live.textContent = capital(noun(type, options)) + ' generated';
    } catch (error) { value = ''; drawValue(); errorToast(error); }
  }
  function drawValue() {
    const type = typeOf(), word = noun(type, options);
    clear(valueNode, value ? colourValue(value) : h('span', {class:'muted'}, '-'));
    lengthLine.textContent = type === 'passphrase' && value ? 'Length: ' + [...value].length : '';
    lengthLine.hidden = !lengthLine.textContent;
    for (const [control, verb] of [[regenerate, 'Generate '], [copy, 'Copy ']]) {
      control.setAttribute('aria-label', verb + word); control.title = verb + word; control.disabled = !ready();
    }
  }

  function draw() {
    const type = typeOf();
    const types = policy?.password_type ? [policy.password_type, 'username'] : ['password', 'passphrase', 'username'];
    clear(toggles, types.map(t => h('button', {type:'button', 'aria-pressed':String(t === type), onclick:() => { if (t !== type) save({type:t}); }}, capital(t))));
    // Password options come in two cards, Length and then Include, as in the web vault; the others in one.
    const cards = type === 'password' ? passwordOptions() : [type === 'passphrase' ? passphraseOptions() : usernameOptions()];
    const note = policy && type !== 'username' ? h('p', {class:'field-hint policy-line'}, 'Enterprise policy requirements have been applied to your generator options.') : null;
    clear(optionsSlot, h('div', {class:'section-header'}, h('h3', {}, 'Options')),
      cards.map((body, i) => h('div', {class:'card'}, body, i === cards.length - 1 ? note : null)));
    drawValue();
  }
  // A number field saves when it changes; out of range, the field shows the tool's words and keeps the saved value.
  function numberField(label, current, min, max, hint, onSave) {
    const box = textBox({type:'number', value:current});
    Object.assign(box.input, {min, max, step:1});
    const field = formField({label, control:box.box, hint});
    box.input.addEventListener('change', () => {
      const next = Number(box.input.value);
      if (!Number.isInteger(next) || next < min || next > max) { field.setError(`Value must be between ${min} and ${max}.`); return; }
      field.clearError();
      onSave(next, message => field.setError(message));
    });
    return field.el;
  }
  const check = (label, checked, onChange, {title, aria, fixed} = {}) => {
    const c = checkbox({label, checked, disabled:fixed, onChange:event => onChange(event.target.checked)});
    if (title) c.el.title = title;
    if (aria) c.input.setAttribute('aria-label', aria);
    return c.el;
  };
  function passwordOptions() {
    const p = options.password, min = Math.max(5, policy?.min_length || 0);
    return [[
      numberField('Length', p.length, min, 128, 'Value must be between ' + min + ' and 128.' + (p.length <= 14 ? ' Use 14 characters or more to generate a strong password.' : ''),
        (length, refused) => save({password:{length}}, refused))], [
      h('p', {class:'include-label'}, 'Include'),
      h('div', {class:'include-row'},
        check('A-Z', p.uppercase, on => save({password:{uppercase:on}}), {title:'Include uppercase characters', fixed:policy?.uppercase}),
        check('a-z', p.lowercase, on => save({password:{lowercase:on}}), {title:'Include lowercase characters', fixed:policy?.lowercase}),
        check('0-9', p.numbers, on => save({password:{numbers:on}}), {title:'Include numbers', fixed:policy?.numbers}),
        check('!@#$%^&*', p.special, on => save({password:{special:on}}), {title:'Include special characters', aria:'Include special characters', fixed:policy?.special})),
      h('div', {class:'field-row'},
        numberField('Minimum numbers', p.min_numbers, policy?.min_numbers || 0, 9, null, (min_numbers, refused) => save({password:{min_numbers}}, refused)),
        numberField('Minimum special', p.min_special, policy?.min_special || 0, 9, null, (min_special, refused) => save({password:{min_special}}, refused))),
      check('Avoid ambiguous characters', p.avoid_ambiguous, on => save({password:{avoid_ambiguous:on}}))]];
  }
  function passphraseOptions() {
    const q = options.passphrase, min = Math.max(3, policy?.min_words || 0);
    const separator = textBox({value:q.word_separator});
    separator.input.maxLength = 1;
    separator.input.addEventListener('change', () => save({passphrase:{word_separator:separator.input.value}}));
    return [
      numberField('Number of words', q.num_words, min, 20, 'Value must be between ' + min + ' and 20.' + (q.num_words <= 6 ? ' Use 6 words or more to generate a strong passphrase.' : ''),
        (num_words, refused) => save({passphrase:{num_words}}, refused)),
      formField({label:'Word separator', control:separator.box}).el,
      check('Capitalize', q.capitalize, on => save({passphrase:{capitalize:on}}), {fixed:policy?.capitalize}),
      check('Include number', q.include_number, on => save({passphrase:{include_number:on}}), {fixed:policy?.include_number})];
  }
  function usernameOptions() {
    const u = options.username;
    const kind = selectBox({value:u.type, options:USERNAME_TYPES.map(([value, label]) => ({value, label})),
      onChange:event => save({username:{type:event.target.value}})});
    const parts = [formField({label:'Type', control:kind.box, hint:USERNAME_TYPES.find(t => t[0] === u.type)[2]}).el];
    if (u.type === 'plus_email') {
      const email = textBox({type:'email', value:u.email || '', placeholder:ctx.data.account.email});
      const field = formField({label:'Email', control:email.box});
      email.input.addEventListener('change', () => save({username:{email:email.input.value.trim() || null}}, message => field.setError(message)));
      parts.push(field.el);
    } else if (u.type === 'catchall_email') {
      const name = uniqueId('catchall');
      parts.push(h('fieldset', {class:'radio-group'}, h('legend', {}, 'Type'), [['random', 'Random'], ['website', 'Website name']].map(([v, label]) =>
        h('label', {class:'check-field'}, h('input', {type:'radio', name, value:v, checked:u.catchall_type === v, onchange:() => save({username:{catchall_type:v}})}), h('span', {}, label)))));
      const domain = textBox({value:u.domain || ''});
      const field = formField({label:'Domain name', required:true, control:domain.box});
      if (!u.domain) field.setError(MESSAGES.required);
      domain.input.addEventListener('change', () => save({username:{domain:domain.input.value.trim() || null}}, message => field.setError(message)));
      parts.push(field.el);
    } else if (u.type === 'forwarded_email') {
      const service = selectBox({value:u.service || '', options:[{value:'', label:'Select'}, ...SERVICES.map(([value, label]) => ({value, label}))],
        onChange:event => save({username:{service:event.target.value || null}})});
      parts.push(formField({label:'Service', control:service.box}).el);
      // The service's own fields need an account with that service, so they show without taking values.
      const fields = SERVICES.find(s => s[0] === u.service)?.[2] || [];
      const off = (label, control, hint) => h('div', {class:'has-reason block', title:FORWARDER_REASON}, formField({label, control, hint}).el);
      for (const f of fields) {
        if (f === 'domain') parts.push(off('Email domain', textBox({placeholder:'example.com', disabled:true}).box, 'Choose a domain that is supported by the selected service'));
        if (f === 'key') parts.push(off('API Key', passwordBox({disabled:true}).box));
        if (f === 'server') parts.push(off('Self-host server URL', textBox({disabled:true}).box));
        if (f === 'prefix') parts.push(h('div', {class:'has-reason block', title:FORWARDER_REASON}, checkbox({label:'Add website prefix', disabled:true,
          description:'When enabled, the current website\'s domain will be used as a prefix for the generated email address'}).el));
      }
      if (fields.length) parts.push(h('p', {class:'field-hint'}, FORWARDER_REASON));
    } else {
      parts.push(check('Capitalize', u.capitalize, on => save({username:{capitalize:on}})),
        check('Include number', u.include_number, on => save({username:{include_number:on}})));
    }
    return parts;
  }

  async function openHistory() {
    let history;
    try { ({history} = await read('keyhollow.generator.history.list')); } catch (error) { return errorToast(error); }
    const list = h('div', {class:'card history-card'});
    const clearButton = button('Clear history', {variant:'primary', onClick:async () => {
      if (!await confirm({title:'Clear generator history', accept:'Clear history', cancel:'Cancel',
        text:'If you continue, all entries will be permanently deleted from generator\'s history. Are you sure you want to continue?'})) return;
      try { await write('keyhollow.generator.history.clear', {}, {fresh:true}); history = []; drawHistory(); } catch (error) { errorToast(error); }
    }});
    function drawHistory() {
      clearButton.disabled = !history.length;
      if (!history.length) return clear(list, h('div', {class:'empty-state'}, h('div', {class:'illustration', 'aria-hidden':'true'}, icon('clock')),
        h('h2', {}, 'Nothing to show'), h('p', {}, 'You haven\'t generated anything recently')));
      clear(list, history.map(entry => h('div', {class:'history-list-row'}, h('div', {class:'grow'}, h('div', {class:'history-value'}, colourValue(entry.value)),
        h('small', {}, dateTime(entry.at))), iconButton('clone', 'Copy ' + entry.kind, {onClick:() => copyToClipboard(entry.value, capital(entry.kind))}))));
    }
    drawHistory();
    openDialog({title:'Generator history', alt:true, body:list, footer:clearButton});
  }

  draw();
  if (automatic()) await generate(); else drawValue();
  return {destroy() { destroyed = true; }};
}

/* ---------------- Import ---------------- */

const FEATURED = ['1Password', 'Bitwarden (json)', 'Bitwarden (csv)', 'Chrome', 'Dashlane (csv)', 'Firefox (csv)', 'KeePass 2 (xml)', 'Keeper', 'LastPass',
  'Safari and macOS (csv)'];
const OTHERS = ['1Password 6 and 7', 'Arc', 'Ascendo DataVault (csv)', 'Avast Passwords (csv)', 'Avast Passwords (json)', 'Avira (csv)', 'BlackBerry Password Keeper (csv)',
  'Blur (csv)', 'Brave', 'Buttercup (csv)', 'Clipperz (html)', 'Codebook (csv)', 'Dashlane (json)', 'Delinea (csv)', 'Delinea (xml)', 'Edge', 'Encryptr (csv)',
  'Enpass (csv)', 'Enpass (json)', 'F-Secure KEY (fsk)', 'GNOME/Seahorse (json)', 'Kaspersky Password Manager (txt)', 'KeePass (kdbx)', 'KeePassX (csv)',
  'LogMeOnce (csv)', 'Meldium (csv)', 'mSecure (csv)', 'Myki (csv)', 'Netwrix Password Secure (csv)', 'Nordpass (csv)', 'Opera', 'Padlock (csv)', 'Passbolt (csv)',
  'PassKeep (csv)', 'Passky (json)', 'Passman (json)', 'Passpack (csv)', 'Password Agent (csv)', 'Password Boss (json)', 'Password Depot 17 (xml)',
  'Password Dragon (xml)', 'Password Safe - pwsafe.org (xml)', 'Password XP (csv)', 'PasswordWallet (txt)', 'ProtonPass (zip/json)', 'Psono (json)', 'RememBear (csv)',
  'RoboForm (csv)', 'SafeInCloud (xml)', 'SaferPass (csv)', 'SecureSafe (csv)', 'SplashID (csv)', 'Sticky Password (xml)', 'True Key (csv)',
  'Universal Password Manager (csv)', 'Vivaldi', 'Yoti (csv)', 'Zoho Vault (csv)'];
// The formats the App reads. The browsers built on Chromium export Chrome's CSV, which the web vault reads with the same importer.
const READABLE = {'Bitwarden (json)':'bitwarden_json', 'Bitwarden (csv)':'bitwarden_csv', Chrome:'chrome_csv', Arc:'chrome_csv', Brave:'chrome_csv', Edge:'chrome_csv',
  Opera:'chrome_csv', Vivaldi:'chrome_csv'};
const METHODS = {'1Password':['1pux/json', '1pif'], '1Password 6 and 7':['Mac csv', 'Windows csv'], Keeper:['CSV', 'Json']};
const UNREADABLE = 'Keyhollow reads Bitwarden (json), Bitwarden (csv) and the CSV files of Chrome and the browsers built on it. Export from this source to one of those formats to import it here.';
const vendorOf = format => format.replace(/\s*\(.*\)$/, '');
const TYPE_ROWS = [['login', 'Login'], ['card', 'Card'], ['identity', 'Identity'], ['note', 'Note'], ['ssh_key', 'SSH key']];

async function importPage(ctx) {
  const {shell, data} = ctx;
  shell.header({title:'Import'});
  // Owners, admins and custom members may import into an organization; the tool checks a custom member's permission.
  const orgs = data.organizations.filter(o => o.enabled && ['owner', 'admin', 'custom'].includes(o.role));
  const [{folders}, ...lists] = await Promise.all([read('keyhollow.folders.list'), ...orgs.map(o => read('keyhollow.collections.list', {organization_id:o.id}))]);
  const collections = Object.fromEntries(orgs.map((o, i) => [o.id, lists[i].collections]));
  const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'});
  const startOrg = orgs.some(o => o.id === ctx.query.organizationId) ? ctx.query.organizationId : '';

  const vault = selectBox({value:startOrg, options:[{value:'', label:'My vault'}, ...orgs.map(o => ({value:o.id, label:o.name}))]});
  const folderSlot = h('div', {});
  let folder = null;
  function drawFolder(preset = '') {
    const orgId = vault.select.value;
    const list = orgId ? [...collections[orgId]].sort(byName) : [...folders].sort(byName);
    folder = selectBox({value:list.some(x => x.id === preset) ? preset : '', options:[{value:'', label:'-- Select --'}, ...list.map(x => ({value:x.id, label:x.name}))]});
    clear(folderSlot, formField({label:orgId ? 'Shared folder' : 'My folders', control:folder.box}).el);
  }
  vault.select.addEventListener('change', () => drawFolder());
  drawFolder(ctx.query.collectionId || '');

  const format = selectBox({value:'', options:[{value:'', label:'-- Select --'}, {value:'__common', label:'Common formats', disabled:true},
    ...FEATURED.map(f => ({value:f, label:f})), {value:'__divider', label:'------------------------------', disabled:true}, ...OTHERS.map(f => ({value:f, label:f}))]});
  const instructions = h('div', {});
  const methodSlot = h('div', {});
  const fileInput = h('input', {type:'file', class:'file-input'});
  const fileField = formField({label:'Select the import file', control:h('div', {class:'file-pick'}, fileInput)});
  const paste = textBox({multiline:true, rows:5});
  const pasteField = formField({label:'or copy/paste the import file contents', control:paste.box});
  const keepass = passwordField({label:'KeePass master password', required:true});
  const submitSlot = h('div', {class:'tool-submit'});
  const submit = button('Import', {variant:'primary', type:'submit'});
  function drawFormat() {
    const chosenFormat = format.select.value, readable = READABLE[chosenFormat], kdbx = chosenFormat === 'KeePass (kdbx)';
    clear(instructions, chosenFormat ? h('div', {class:'callout'}, icon('info'), h('div', {},
      h('p', {class:'callout-title'}, chosenFormat + ' Instructions'), h('p', {}, 'See detailed ' + vendorOf(chosenFormat) + ' instructions in our Help Center.'),
      readable ? null : h('p', {class:'callout-reason'}, UNREADABLE))) : null);
    clear(methodSlot, METHODS[chosenFormat] ? formField({label:'Method', control:selectBox({options:METHODS[chosenFormat].map(m => ({value:m, label:m}))}).box}).el : null);
    fileInput.accept = readable === 'bitwarden_json' ? '.json' : readable ? '.csv' : kdbx ? '.kdbx' : '';
    fileField.label.querySelector('span').textContent = kdbx ? 'KDBX file upload' : 'Select the import file';
    fileField.setHint(kdbx ? 'Accepted formats: kdbx' : null);
    pasteField.el.hidden = kdbx;
    keepass.el.hidden = !kdbx;
    const blocked = !!chosenFormat && !readable;
    if (!blocked) submit.removeAttribute('aria-describedby');
    clear(submitSlot, blocked ? withReason(submit, UNREADABLE) : submit);
    submit.disabled = blocked;
  }
  format.select.addEventListener('change', drawFormat);
  const form = h('form', {class:'tool-page', novalidate:true},
    h('section', {}, h('div', {class:'section-header'}, h('h3', {class:'import-heading'}, 'Destination')), h('div', {class:'card'}, formField({label:'Vault', control:vault.box}).el, folderSlot)),
    h('section', {}, h('div', {class:'section-header'}, h('h3', {class:'import-heading'}, 'Data')), h('div', {class:'card'}, formField({label:'File format', control:format.box}).el,
      instructions, methodSlot, keepass.el, fileField.el, pasteField.el)),
    submitSlot);
  drawFormat();
  form.addEventListener('submit', event => { event.preventDefault(); busy(submit, run); });
  shell.body.append(form);

  async function run() {
    const chosenFormat = format.select.value;
    if (!chosenFormat) return failToast('Select the format of the import file');
    const file = fileInput.files[0];
    if (!file && !paste.input.value.trim()) return failToast('Select a file.');
    const orgId = vault.select.value || null, target = folder.select.value || null, org = orgs.find(o => o.id === orgId);
    if (org && !await confirm({title:'Warning', text:`You are importing data to ${org.name}. Your data may be shared with members of this organization. Do you want to proceed?`})) return;
    const contents = file ? await file.text() : paste.input.value;
    const args = {format:READABLE[chosenFormat], contents, organization_id:orgId, ...(orgId ? {collection_id:target} : {folder_id:target})};
    let result;
    try {
      // A password-protected Bitwarden export asks for its file password first.
      result = isProtected(args) ? await askFilePassword(args) : await write('keyhollow.vault.import', args);
    } catch (error) { return importFailed(error, file); }
    if (!result) return;
    // The result shows over the vault, as in the web vault. Leaving this page closes what is open
    // over it, so the vault opens first.
    go(orgId ? '/vault/' + orgId : '/vault');
    if (result.skipped.length) skippedDialog(result.skipped);
    else successDialog(result);
  }
  function isProtected(args) {
    if (args.format !== 'bitwarden_json') return false;
    try { const file = JSON.parse(args.contents); return !!(file.encrypted && file.passwordProtected); } catch { return false; }
  }
  function askFilePassword(args) {
    return new Promise(resolve => {
      let result = null;
      const field = passwordField({label:'Confirm file password', required:true, autocomplete:'off'});
      const ok = button('Import', {variant:'primary', type:'submit'});
      const body = h('form', {novalidate:true, id:uniqueId('file-password')}, h('p', {class:'page-note dialog-note'}, 'This file is password-protected. Please enter the file password to import data.'),
        h('div', {class:'reprompt-field'}, field.el));
      ok.setAttribute('form', body.id);
      const dialog = openDialog({title:'Confirm vault import', size:'small', body, footer:[ok, button('Cancel', {onClick:() => dialog.close()})], onClose:() => resolve(result)});
      body.addEventListener('submit', event => {
        event.preventDefault();
        if (!checkRequired(field, field.input.value)) return;
        busy(ok, async () => {
          try { result = await write('keyhollow.vault.import', {...args, file_password:field.input.value}); dialog.close(); }
          catch (error) { if (/file password/.test(error.message)) field.setError(error.message); else { dialog.close(); importFailed(error); } }
        });
      });
      field.input.focus();
    });
  }
  function importFailed(error, file) {
    if (error.code !== 'invalid_value' || !/^Import error/.test(error.message)) return errorToast(error);
    const d = openDialog({title:'Import error', size:'small', body:[h('p', {class:'page-note'}, 'Resolve the errors below and try again.'),
      resultTable(['Name', 'Description'], [[file?.name || format.select.value, error.message.replace(/^Import error:\s*/, '')]])],
    footer:button('Ok', {variant:'primary', onClick:() => d.close()})});
  }
  function successDialog(result) {
    const counts = result.imported;
    const rows = TYPE_ROWS.filter(([key]) => counts[key]).map(([key, label]) => [h('span', {class:'type-label'}, icon(TYPE[key].icon), label), String(counts[key])]);
    if (counts.folders) rows.push([h('span', {class:'type-label'}, icon('folder'), 'Folders'), String(counts.folders)]);
    if (counts.collections) rows.push([h('span', {class:'type-label'}, icon('shared-folder'), 'Collections'), String(counts.collections)]);
    const d = openDialog({title:'Data successfully imported', size:'small', body:[h('p', {class:'page-note'}, result.message), resultTable(['Type', 'Total'], rows)],
      footer:button('Ok', {variant:'primary', onClick:() => d.close()})});
  }
  function skippedDialog(skipped) {
    const d = openDialog({title:skipped.length === 1 ? '1 item will be skipped' : skipped.length + ' items will be skipped', size:'small',
      body:[h('p', {class:'page-note'}, 'The following items could not be read and will not be included in your import:'),
        resultTable(['Identifier', 'Description'], skipped.map(s => [s.identifier || '—', s.description]))],
      footer:button('Close', {onClick:() => d.close()})});
  }
}
const resultTable = (headings, rows) => h('table', {class:'table result-table'}, h('thead', {}, h('tr', {}, headings.map(t => h('th', {scope:'col'}, t)))),
  h('tbody', {}, rows.map(cells => h('tr', {}, cells.map(c => h('td', {}, c))))));

/* ---------------- Export ---------------- */

const EXPORT_FORMATS = [['json', '.json'], ['csv', '.csv'], ['encrypted_json', '.json (Encrypted)'], ['zip', '.zip (with attachments)']];
const ZIP_REASON = 'Keyhollow writes .json and .csv files; a .zip file with attachments cannot be made here.';
const ACCOUNT_REASON = 'An account restricted file is encrypted with the account\'s own key, which Keyhollow does not hold. Choose Password protected.';
const CONFIRM_TEXT = {
  plain:'This export contains your vault data in an unencrypted format. You should not store or send the exported file over insecure channels (such as email). Delete it immediately after you are done using it.',
  account:'This export encrypts your data using your account\'s encryption key. If you ever rotate your account\'s encryption key you should export again since you will not be able to decrypt this export file.',
  password:'This file export will be password protected and require the file password to decrypt.'};

async function exportPage(ctx) {
  const {shell, data} = ctx;
  shell.header({breadcrumbs:[{label:'Settings', href:href('/settings/account'), icon:'cog'}, {label:'Export'}]});
  // "Export from" lists the organizations in which the user manages at least one shared folder.
  const lists = await Promise.all(data.organizations.map(o => read('keyhollow.collections.list', {organization_id:o.id}).catch(() => ({collections:[]}))));
  const orgs = data.organizations.filter((o, i) => o.enabled && (['owner', 'admin'].includes(o.role) || lists[i].collections.some(c => c.my_access?.manage)));
  const vault = selectBox({value:'', options:[{value:'', label:'My vault'}, ...orgs.map(o => ({value:o.id, label:o.name}))]});
  const fromField = formField({label:'Export from', control:vault.box});
  const formatSelect = selectBox({value:'json', options:EXPORT_FORMATS.map(([value, label]) => ({value, label}))});
  const name = uniqueId('export-type');
  const radios = [['account', 'Account restricted', 'Use your account encryption key, derived from your account\'s username and Master Password, to encrypt the export and restrict import to only the current Bitwarden account.'],
    ['password', 'Password protected', 'Set a file password to encrypt the export and import it to any Bitwarden account using the password for decryption.']]
    .map(([value, label, hint]) => ({value, input:h('input', {type:'radio', name, value, checked:value === 'account'}), label, hint}));
  const typeGroup = h('fieldset', {class:'radio-group'}, h('legend', {}, 'Export type'), radios.map(r => h('label', {class:'radio-option'}, r.input,
    h('span', {}, h('span', {class:'radio-label'}, r.label), h('small', {class:'field-hint'}, r.hint)))));
  const filePassword = passwordBox({autocomplete:'new-password', suffix:[
    iconButton('generate', 'Generate password', {onClick:async () => {
      try {
        const {value} = await write('keyhollow.generator.generate', {type:'password'}, {fresh:true});
        filePassword.set(value); confirmPassword.set(value); syncCopy(); meter.update();
      } catch (error) { errorToast(error); }
    }}),
    iconButton('clone', 'Password', {className:'copy-file-password', onClick:() => filePassword.input.value && copyToClipboard(filePassword.input.value, 'Password')})]});
  const copyButton = filePassword.box.querySelector('.copy-file-password');
  const syncCopy = () => { copyButton.disabled = !filePassword.input.value; };
  filePassword.input.addEventListener('input', syncCopy);
  const passwordField1 = formField({label:'File password', required:true, control:filePassword.box, hint:'This password will be used to export and import this file'});
  const meter = strengthMeter({input:filePassword.input, form:'file_password'});
  const confirmPassword = passwordBox({autocomplete:'new-password'});
  const passwordField2 = formField({label:'Confirm file password', required:true, control:confirmPassword.box});
  const passwordSlot = h('div', {}, passwordField1.el, meter.el, passwordField2.el);
  const reasonSlot = h('div', {});
  const submit = button('Export', {variant:'primary', type:'submit'});
  const submitSlot = h('div', {class:'tool-submit'});
  const kind = () => formatSelect.select.value === 'encrypted_json' ? radios.find(r => r.input.checked).value : formatSelect.select.value === 'zip' ? 'zip' : 'plain';
  function draw() {
    const org = orgs.find(o => o.id === vault.select.value);
    // ".zip" is offered for My vault only; choosing an organization resets it to ".json".
    const zip = formatSelect.select.querySelector('option[value="zip"]');
    zip.hidden = zip.disabled = !!org;
    if (org && formatSelect.select.value === 'zip') formatSelect.select.value = 'json';
    fromField.setHint(org ? `Only items associated with the ${org.name} vault will export. Items in individual vaults will not.` : 'Only items in your individual vault will export.');
    const encrypted = formatSelect.select.value === 'encrypted_json';
    typeGroup.hidden = !encrypted;
    passwordSlot.hidden = kind() !== 'password';
    syncCopy();
    const reason = kind() === 'zip' ? ZIP_REASON : kind() === 'account' ? ACCOUNT_REASON : null;
    clear(reasonSlot, reason ? h('p', {class:'field-hint'}, reason) : null);
    if (!reason) submit.removeAttribute('aria-describedby');
    clear(submitSlot, reason ? withReason(submit, reason) : submit);
    submit.disabled = !!reason;
  }
  for (const control of [vault.select, formatSelect.select, ...radios.map(r => r.input)]) control.addEventListener('change', draw);
  const form = h('form', {class:'tool-page', novalidate:true}, h('div', {class:'card'},
    orgs.length ? fromField.el : null,
    formField({label:'File format', control:formatSelect.box}).el, typeGroup, passwordSlot, reasonSlot), submitSlot);
  form.addEventListener('submit', event => { event.preventDefault(); start(); });
  shell.body.append(form);
  draw();

  async function start() {
    const mode = kind(), password = filePassword.input.value;
    if (mode === 'password') {
      let ok = checkRequired(passwordField1, password);
      ok = checkRequired(passwordField2, confirmPassword.input.value) && ok;
      if (!ok) return;
      if (password !== confirmPassword.input.value) return failToast('“File password” and “Confirm file password” do not match.');
    }
    const args = {format:formatSelect.select.value, organization_id:vault.select.value || null, ...(mode === 'password' ? {file_password:password} : {})};
    const file = await confirmExport(CONFIRM_TEXT[mode], args);
    if (!file) return;
    const link = h('a', {href:URL.createObjectURL(new Blob([file.contents], {type:file.mime_type})), download:file.file_name});
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast(file.message);
  }
  function confirmExport(text, args) {
    return new Promise(resolve => {
      let file = null;
      const field = passwordField({label:'Master password', required:true, hint:'Confirm your identity to continue.', autocomplete:'current-password'});
      const ok = button('Continue', {variant:'primary', type:'submit'});
      const body = h('form', {novalidate:true, id:uniqueId('export-confirm')}, h('p', {class:'page-note dialog-note'}, text), h('div', {class:'reprompt-field'}, field.el));
      ok.setAttribute('form', body.id);
      const dialog = openDialog({title:'Confirm vault export', size:'small', body, footer:[ok, button('Cancel', {onClick:() => dialog.close()})], onClose:() => resolve(file)});
      body.addEventListener('submit', event => {
        event.preventDefault();
        if (!checkRequired(field, field.input.value)) return;
        busy(ok, async () => {
          try { file = await write('keyhollow.vault.export', {...args, master_password:field.input.value}, {fresh:true}); dialog.close(); }
          catch (error) {
            if (error.code === 'invalid_master_password') field.setError('Invalid master password');
            else { dialog.close(); failToast(error.code === 'organization_access_denied' ? error.message : 'An error occurred while exporting your vault data'); }
          }
        });
      });
      field.input.focus();
    });
  }
}

export const TOOLS_ROUTES = [
  {path:'/tools', layout:'app', page:() => go('/tools/generator', {replace:true})},
  {path:'/tools/generator', layout:'app', title:'Generator', page:generatorPage},
  {path:'/tools/import', layout:'app', title:'Import', page:importPage},
  {path:'/tools/export', layout:'app', page:() => go('/settings/export', {replace:true})},
  {path:'/settings/export', layout:'app', title:'Export', page:exportPage}
];
