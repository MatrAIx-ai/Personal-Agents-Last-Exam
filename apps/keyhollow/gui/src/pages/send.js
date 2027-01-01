/*
 * Send: the list of Sends, the drawer that creates, shows and edits a text or file
 * Send, the "Send created" drawer, and the public page a recipient opens from a link.
 *
 *   SEND_ROUTES  "/sends" (layout app) and "/send/:sendId/:key" (layout public).
 *
 * The list keeps its search, type filter and sort in the URL under "sends.", as the web
 * vault writes them. The drawer is not part of the URL, as in the web vault. A file Send
 * needs Premium; without it, "File" opens the upgrade prompt.
 */
import {h, clear} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {href, setQuery} from '../core/router.js';
import {dateTime, dateTimeShort, fileSize} from '../core/format.js';
import {button, iconButton, busy, upgradeChip, copyToClipboard} from '../components/controls.js';
import {openDrawer, confirm, simpleDialog} from '../components/dialog.js';
import {openMenu, closeMenu} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {searchBox, selectChip} from '../components/filters.js';
import {formField, textBox, passwordBox, passwordField, selectBox, checkbox, checkRequired, MESSAGES} from '../components/forms.js';
import {emptyState} from '../components/empty.js';
import {toast, errorToast} from '../components/toast.js';
import {premiumNudge} from '../components/nudge.js';
import {anonFrame} from './auth.js';
import {uploadFile} from '../core/files.js';
import {notHere} from '../components/unavailable.js';

const HOST = 'vault.keyhollow.example';
const DELETION = ['1 hour', '1 day', '2 days', '3 days', '7 days', '14 days', '30 days'];
const TYPE = {text:{label:'Text', icon:'file-text'}, file:{label:'File', icon:'file'}};
const SORTS = {name:'name', deletionDate:'deletion_date'};
const MAX_FILE = 524288000;
const SAVED_PASSWORD = '************';
const SPECIFIC_PEOPLE = 'Keyhollow keeps no recipient list for a Send and sends no verification codes, so a Send cannot be limited to specific people.';
const LEARN_MORE = 'The help page about receiving a Send is on an outside site; Keyhollow runs without outside sites.';
const WHO = {link:'Anyone with the link', email:'Specific people', password:'Anyone with a password set by you'};
const WHO_HINT = {password:'Individuals will need to enter the password to view this Send',
  email:'After sharing this Send link, individuals will need to verify their email with a code to view this Send.'};

const fileNudge = () => premiumNudge({title:'Send sensitive files without the risk',
  text:'Send files like tax returns, contracts, and IDs securely — and skip the risky email attachments.',
  features:['End-to-end encrypted', 'Auto-expiring links', 'Send files up to 500 MB']});

function readFilters(query) {
  return {search:query['sends.search'] || '', type:TYPE[query['sends.type']] ? query['sends.type'] : '',
    sort:SORTS[query['sends.sort']] ? query['sends.sort'] : 'name', direction:query['sends.direction'] === 'desc' ? 'desc' : 'asc'};
}
const filterKey = query => JSON.stringify(Object.entries(query).filter(([k]) => k.startsWith('sends.')).sort());

/* ---------------- the Send list ---------------- */

async function sendPage(ctx) {
  const {shell} = ctx, premium = !!ctx.data.premium;
  // The legacy "type" parameter picks the filter once: text always, file only with Premium.
  if (ctx.query.type) {
    const legacy = ctx.query.type === 'text' || (ctx.query.type === 'file' && premium) ? ctx.query.type : null;
    setQuery({type:null, 'sends.type':legacy});
    return undefined;
  }
  let query = ctx.query, filters = readFilters(query), meta = {send_removed:false, available_types:[]}, destroyed = false, drawer = null;
  shell.fill(true);
  shell.header({title:'Send'});
  const search = searchBox({value:filters.search, shortcut:false, onInput:value => setQuery({'sends.search':value || null})});
  const typeChip = selectChip({label:'Type', value:filters.type, options:Object.entries(TYPE).map(([value, t]) => ({value, label:t.label, icon:t.icon})),
    onChange:value => setQuery({'sends.type':value || null})});
  const create = createButton();
  const callout = h('div', {});
  const tableSlot = h('div', {class:'table-scroll'});
  shell.body.append(callout, h('section', {class:'table-card', 'aria-label':'Sends'},
    h('div', {class:'toolbar-row'}, h('div', {class:'send-search'}, search.el), typeChip.el, h('div', {class:'toolbar-buttons'}, create)), tableSlot));

  function createButton() {
    const control = button('Create', {variant:'primary', icon:'plus', onClick:event => createMenu(event.currentTarget)});
    control.setAttribute('aria-haspopup', 'menu');
    return control;
  }
  // Without Premium the menu still offers File, marked Premium, which opens the upgrade prompt.
  function offered() { return meta.send_removed ? [] : premium ? meta.available_types : ['text', 'file'].filter(t => t === 'file' || meta.available_types.includes(t)); }
  function createMenu(anchor) {
    const types = offered();
    if (types.length === 1) return newSend(types[0]);
    openMenu(anchor, types.map(t => ({label:TYPE[t].label, icon:TYPE[t].icon, chip:t === 'file' && !premium ? upgradeChip(null, 'Premium') : null,
      onSelect:() => newSend(t)})), {label:'Create', align:'end'});
  }
  function newSend(type, copyOf = null) {
    if (type === 'file' && !premium) return fileNudge();
    openSendDrawer({type, copyOf});
  }

  const columns = [
    {key:'name', label:'Name', sortable:true, className:'col-send-name', render:nameCell},
    {key:'deletionDate', label:'Deletion date', sortable:true, className:'col-send-date', render:r => h('span', {class:'send-date'}, dateTime(r.deletion_date))},
    {key:'options', label:'Options', className:'col-options', align:'end', render:r => iconButton('ellipsis-v', 'Options', {onClick:event => rowMenu(event.currentTarget, r)})}
  ];
  function nameCell(r) {
    const marks = [r.password_protected && ['lock', 'Password protected'], r.policy_disabled && ['warning', 'Not compliant with your organization\'s Send policy'],
      r.expired && ['clock', 'Expired'], r.max_access_count_reached && ['warning', 'Max access count reached'], r.pending_deletion && ['trash', 'Pending deletion']].filter(Boolean);
    return h('div', {class:'name-cell'}, h('span', {class:'tile tile-soft', 'aria-hidden':'true'}, icon(TYPE[r.type].icon)),
      h('div', {class:'name-line'}, h('button', {type:'button', class:'item-name', title:'Edit item - ' + r.name, onclick:() => openSendDrawer({id:r.id})}, r.name,
        marks.map(([, text]) => h('span', {class:'sr-only'}, ', ' + text))),
      marks.length ? h('span', {class:'marks', 'aria-hidden':'true'}, marks.map(([glyph, text]) => h('span', {title:text}, icon(glyph)))) : null));
  }

  async function reload() {
    filters = readFilters(query);
    const order = {sort:SORTS[filters.sort], direction:filters.direction};
    const narrowed = filters.search || filters.type;
    const [all, shown] = await Promise.all([read('keyhollow.sends.list', order),
      narrowed ? read('keyhollow.sends.list', {...order, ...(filters.search ? {search:filters.search} : {}), ...(filters.type ? {type:filters.type} : {})}) : null]);
    if (destroyed) return;
    meta = all;
    const rows = (shown || all).sends;
    clear(callout, meta.send_removed ? h('div', {class:'callout warning'}, icon('warning'), h('div', {},
      h('p', {class:'callout-title'}, 'Send removed'), h('p', {}, 'Due to an Enterprise policy, you are only able to delete an existing Send.'))) : null);
    create.hidden = meta.send_removed;
    typeChip.update({value:filters.type});
    typeChip.el.hidden = !filters.type && meta.available_types.length < 2;
    if (search.input.value !== filters.search && document.activeElement !== search.input) search.input.value = filters.search;
    if (!all.count) {
      return clear(tableSlot, emptyState({illustration:'send', title:'You have no Sends', text:'Share text or files securely with anyone. Your information will be end-to-end encrypted.',
        actions:meta.send_removed ? null : createButton()}));
    }
    if (!rows.length) {
      return clear(tableSlot, emptyState({illustration:'folder', title:'No items match selected filters', actions:button('Clear all', {icon:'clear', onClick:() => {
        search.input.value = ''; setQuery({'sends.search':null, 'sends.type':null});
      }})}));
    }
    const table = dataTable({columns, rows, label:'Sends', sort:{key:filters.sort, direction:filters.direction},
      onSort:key => setQuery({'sends.sort':key, 'sends.direction':filters.sort === key && filters.direction === 'asc' ? 'desc' : 'asc'}),
      onOpen:r => openSendDrawer({id:r.id})});
    table.el.classList.add('send-table');
    clear(tableSlot, table.el);
  }
  const changed = () => reload().catch(errorToast);

  function rowMenu(anchor, r) {
    openMenu(anchor, [
      !r.policy_disabled && {label:'Copy Send link', icon:'clone', onSelect:() => copyLink(r.id)},
      r.password_protected && !r.disabled && !r.policy_disabled && {label:'Remove password', icon:'close', onSelect:() => removePassword(r.id)},
      {label:'Delete', icon:'trash', danger:true, onSelect:() => deleteSend(r.id)}
    ].filter(Boolean), {label:'Options'});
  }
  async function copyLink(id) {
    try { const {send} = await read('keyhollow.send.get', {id}); await copyToClipboard(send.link, 'Send link'); }
    catch (error) { errorToast(error); }
  }
  async function removePassword(id) {
    if (!await confirm({title:'Remove password', text:'Are you sure you want to remove the password requirement from this Send?'})) return null;
    try {
      const result = await write('keyhollow.send.remove_password', {id});
      toast(result.message);
      await changed();
      return result.send;
    } catch (error) { errorToast(error); return null; }
  }
  async function deleteSend(id, {permanently = false} = {}) {
    if (!await confirm({title:'Delete Send', text:permanently ? 'Are you sure you want to permanently delete this Send?' : 'Are you sure you want to delete this Send?'})) return false;
    try {
      const result = await write('keyhollow.send.delete', {id});
      toast(result.message);
      await changed();
      return true;
    } catch (error) { errorToast(error); return false; }
  }

  /* ----- the drawer ----- */
  async function openSendDrawer({id = null, type = null, copyOf = null}) {
    let send = null;
    if (id) {
      try { ({send} = await read('keyhollow.send.get', {id})); } catch (error) { return errorToast(error); }
    }
    if (drawer) drawer.close();
    const kind = send ? send.type : type;
    let mode = send ? 'view' : 'new', removedPassword = false, form = null, initial = '', generator = null;
    const handle = openDrawer({title:'', onClose:() => { if (drawer === handle) drawer = null; }});
    drawer = handle;
    handle.el.classList.add('dialog-alt', 'send-drawer');
    const title = handle.el.querySelector('.dialog-header h2');
    // Closing with unsaved edits asks first; the header's close button returns from the generator instead.
    handle.el.addEventListener('cancel', event => { event.preventDefault(); requestClose(); });
    handle.el.querySelector('.dialog-header').addEventListener('click', event => {
      if (!event.target.closest('button[aria-label="Close"]')) return;
      event.preventDefault(); event.stopPropagation();
      requestClose();
    }, true);
    async function requestClose() {
      if (generator) return leaveGenerator(null);
      if (form && snapshot() !== initial && !await discardEdits()) return;
      handle.close();
    }
    const discardEdits = async () => await simpleDialog({title:'Discard edits', type:null, text:'If you close this view, your unsaved edits will be discarded.',
      buttons:[{label:'Discard edits', value:true, variant:'danger'}, {label:'Keep editing', value:false}]}) === true;

    function draw() {
      title.textContent = (mode === 'new' ? 'New ' : mode === 'view' ? 'View ' : 'Edit ') + TYPE[kind].label.toLowerCase();
      form = mode === 'view' ? null : buildForm();
      clear(handle.body, mode === 'view' ? viewBody() : form.el);
      initial = form ? snapshot() : '';
      drawFooter();
      handle.body.scrollTop = 0;
    }
    function drawFooter() {
      const remove = send ? h('div', {class:'end'}, iconButton('trash', 'Delete', {danger:true, onClick:async () => {
        if (await deleteSend(send.id, {permanently:true})) handle.close();
      }})) : null;
      if (send?.policy_disabled) {
        return clear(handle.footer, kind === 'text' ? [button('Make a copy', {variant:'primary', onClick:() => { handle.close(); newSend('text', send); }}), remove]
          : button('Delete', {variant:'danger', onClick:async () => { if (await deleteSend(send.id, {permanently:true})) handle.close(); }}));
      }
      if (mode === 'view') return clear(handle.footer, button('Edit', {onClick:() => { mode = 'edit'; draw(); }}), remove);
      const save = button('Save', {variant:'primary', type:'submit'});
      save.setAttribute('form', form.el.id);
      clear(handle.footer, save, button('Cancel', {onClick:async () => {
        if (snapshot() !== initial && !await discardEdits()) return;
        if (mode === 'new') return handle.close();
        mode = 'view'; removedPassword = false; draw();
      }}), mode === 'edit' ? remove : null);
    }

    function viewBody() {
      const readOnly = (label, value, {multiline, hint} = {}) => formField({label, hint, control:textBox({value, readonly:true, multiline, rows:multiline ? 1 : undefined}).box}).el;
      const details = [readOnly('Send name', send.name)];
      if (kind === 'text') {
        details.push(readOnly('Text to share', send.text.text, {multiline:true}));
        if (send.text.hidden) details.push(checkbox({label:'Hide text by default', checked:true, disabled:true}).el);
      } else details.push(fileLine());
      details.push(readOnly('Deletion date', dateTimeShort(send.deletion_date)));
      details.push(readOnly('Who can view', send.password_protected ? WHO.password : WHO.link));
      if (send.password_protected) details.push(formField({label:'Password', control:passwordBox({value:SAVED_PASSWORD, disabled:true, hideToggle:true}).box}).el);
      const extra = [];
      if (send.max_access_count !== null) extra.push(readOnly('Maximum access count', String(send.max_access_count), {hint:send.views_left + ' views left'}));
      if (send.hide_email) extra.push(checkbox({label:'Hide my email address from recipients.', checked:true, disabled:true}).el);
      if (send.notes) extra.push(readOnly('Private note', send.notes, {multiline:true}));
      return [policyCallout(), send.link ? h('section', {class:'card send-link-card'}, h('h3', {}, 'Send link'), h('p', {class:'send-link', title:send.link}, send.link),
        button('Copy', {variant:'primary', icon:'clone', block:true, onClick:() => copyToClipboard(send.link, 'Send link')})) : null,
        section('Send details', details), extra.length ? section('Additional options', extra) : null];
    }
    function policyCallout() {
      if (!send?.policy_disabled) return null;
      return h('div', {class:'callout'}, icon('info'), h('div', {},
        h('p', {class:'callout-title'}, meta.send_removed ? 'Not compliant with your organization\'s Send policy' : TYPE[kind].label + ' Sends are not allowed for your organization'),
        h('p', {}, 'This Send will automatically expire at the set deletion date')));
    }
    const section = (heading, children) => h('section', {}, h('div', {class:'section-header'}, h('h3', {}, heading)), h('div', {class:'card'}, children));
    const fileLine = () => formField({label:'File', control:h('div', {class:'send-file'}, h('span', {}, send.file.file_name), h('small', {class:'muted'}, fileSize(send.file.size)))}).el;

    function buildForm() {
      const source = send || copyOf;
      const f = {};
      f.name = textBox({value:source?.name || ''});
      f.nameField = formField({label:'Send name', required:true, control:f.name.box});
      const details = [f.nameField.el];
      if (kind === 'text') {
        f.text = textBox({value:source?.text?.text || '', multiline:true, rows:1});
        f.text.input.classList.add('autosize');
        f.textField = formField({label:'Text to share', required:true, control:f.text.box});
        f.hideText = checkbox({label:'Hide text by default', checked:!!source?.text?.hidden});
        details.push(f.textField.el, f.hideText.el);
      } else if (send) {
        details.push(fileLine());
      } else {
        f.file = h('input', {type:'file', class:'file-input'});
        f.file.addEventListener('change', () => {
          if (f.file.files[0]?.size > MAX_FILE) { f.file.value = ''; toast('Maximum file size is 500 MB.', {variant:'error', title:'An error has occurred.'}); }
        });
        f.fileField = formField({label:'File to share', required:true, hint:'Maximum file size is 500 MB.', control:h('div', {class:'file-pick'}, f.file)});
        details.push(f.fileField.el);
      }
      f.deletion = selectBox({value:send ? '' : '7 days', options:[...(send ? [{value:'', label:dateTimeShort(send.deletion_date)}] : []),
        ...DELETION.map(d => ({value:d, label:d}))]});
      details.push(formField({label:'Deletion date', required:true, hint:'The Send will be permanently deleted on this date.', control:f.deletion.box}).el);
      f.who = selectBox({value:send?.password_protected ? 'password' : 'link', options:Object.entries(WHO).map(([value, label]) => ({value, label, disabled:value === 'email'}))});
      f.who.select.querySelector('option[value="email"]').title = SPECIFIC_PEOPLE;
      f.whoField = formField({label:'Who can view', control:f.who.box});
      const passwordSlot = h('div', {});
      f.who.select.addEventListener('change', () => { drawPassword(); f.whoField.setHint(WHO_HINT[f.who.select.value] || null); });
      f.whoField.setHint(WHO_HINT[f.who.select.value] || null);
      details.push(f.whoField.el, passwordSlot);
      function drawPassword() {
        f.password = null;
        if (f.who.select.value !== 'password') return clear(passwordSlot);
        if (send?.password_protected && !removedPassword) {
          const removeButton = iconButton('minus-circle', 'Remove password', {onClick:async () => {
            const updated = await removePassword(send.id);
            if (!updated) return;
            send = {...send, password_protected:false};
            removedPassword = true;
            drawPassword();
          }});
          return clear(passwordSlot, formField({label:'Password', control:passwordBox({value:SAVED_PASSWORD, disabled:true, hideToggle:true,
            suffix:send.disabled || send.policy_disabled ? [] : [removeButton]}).box}).el);
        }
        const box = passwordBox({value:'', autocomplete:'new-password', suffix:[
          iconButton('generate', 'Generate password', {onClick:() => openGenerator(box)}),
          iconButton('clone', 'Copy password', {onClick:() => box.input.value && copyToClipboard(box.input.value, 'Password')})]});
        f.password = box;
        f.passwordField = formField({label:removedPassword ? 'New password' : 'Password', required:true, control:box.box});
        box.input.addEventListener('input', () => { if (box.box.classList.contains('invalid')) checkRequired(f.passwordField, box.input.value); });
        clear(passwordSlot, f.passwordField.el);
      }
      drawPassword();
      f.max = textBox({type:'number', value:source?.max_access_count ?? ''});
      Object.assign(f.max.input, {min:1, step:1});
      f.maxField = formField({label:'Maximum access count', control:f.max.box,
        hint:[h('span', {}, 'No one can view this Send after the limit is reached.'), send?.max_access_count != null ? h('span', {class:'hint-line'}, send.views_left + ' views left') : null]});
      f.hideEmail = checkbox({label:'Hide my email address from recipients.', checked:!!source?.hide_email});
      f.notes = textBox({value:source?.notes || '', multiline:true, rows:3});
      // A field that showed an error checks itself again as the user types.
      for (const [field, box] of [[f.nameField, f.name], [f.textField, f.text]]) box?.input.addEventListener('input', () => { if (box.box.classList.contains('invalid')) checkRequired(field, box.input.value); });
      const formNode = h('form', {novalidate:true, id:'send-form-' + Date.now()}, policyCallout(), section('Send details', details),
        section('Additional options', [f.maxField.el, f.hideEmail.el, formField({label:'Private note', control:f.notes.box}).el]));
      formNode.addEventListener('submit', event => { event.preventDefault(); save(handle.footer.querySelector('button[type=submit]')); });
      f.el = formNode;
      return f;
    }
    function snapshot() {
      const f = form;
      return JSON.stringify([f.name.input.value, f.text?.input.value, f.hideText?.input.checked, f.file?.files[0]?.name, f.deletion.select.value,
        f.who.select.value, f.password?.input.value, f.max.input.value, f.hideEmail.input.checked, f.notes.input.value, removedPassword]);
    }

    async function save(control) {
      const f = form;
      let ok = checkRequired(f.nameField, f.name.input.value);
      if (f.text) ok = checkRequired(f.textField, f.text.input.value) && ok;
      if (f.file && !f.file.files[0]) { f.fileField.setError(MESSAGES.required); ok = false; } else f.fileField?.clearError();
      if (f.password) ok = checkRequired(f.passwordField, f.password.input.value) && ok;
      const maxText = f.max.input.value.trim();
      const max = maxText === '' ? null : Number(maxText);
      if (max !== null && !Number.isInteger(max)) { f.maxField.setError('Input must be numeric'); ok = false; }
      else if (max !== null && max < 1) { f.maxField.setError('Input value must be at least 1.'); ok = false; }
      else f.maxField.clearError();
      if (!ok) return;
      const notes = f.notes.input.value || null;
      await busy(control, async () => {
        try {
          if (mode === 'new') {
            const args = {type:kind, name:f.name.input.value, notes, deletion:f.deletion.select.value, max_access_count:max, hide_email:f.hideEmail.input.checked,
              ...(f.password ? {password:f.password.input.value} : {})};
            if (kind === 'text') Object.assign(args, {text:f.text.input.value, hide_text:f.hideText.input.checked});
            else args.file = await uploadFile(f.file.files[0]);
            const result = await write('keyhollow.send.create', args);
            form = null;
            handle.close();
            await changed();
            return createdDrawer(result);
          }
          const changes = {};
          if (f.name.input.value !== send.name) changes.name = f.name.input.value;
          if (kind === 'text' && f.text.input.value !== send.text.text) changes.text = f.text.input.value;
          if (kind === 'text' && f.hideText.input.checked !== send.text.hidden) changes.hide_text = f.hideText.input.checked;
          if (f.deletion.select.value) changes.deletion = f.deletion.select.value;
          if (max !== send.max_access_count) changes.max_access_count = max;
          if (f.hideEmail.input.checked !== send.hide_email) changes.hide_email = f.hideEmail.input.checked;
          if (notes !== send.notes) changes.notes = notes;
          if (f.password) changes.password = f.password.input.value;
          // Choosing "Anyone with the link" for a Send with a password removes the password.
          if (f.who.select.value === 'link' && send.password_protected) await write('keyhollow.send.remove_password', {id:send.id});
          let message = 'Item saved';
          if (Object.keys(changes).length) ({message} = await write('keyhollow.send.update', {id:send.id, ...changes}));
          ({send} = await read('keyhollow.send.get', {id:send.id}));
          toast(message);
          mode = 'view'; removedPassword = false;
          draw();
          await changed();
        } catch (error) { errorToast(error); }
      });
    }

    // The inline generator: the drawer shows a password or passphrase in place of the form.
    function openGenerator(box) {
      let type = 'password', value = '';
      const output = h('div', {class:'generated-value', 'aria-live':'polite'});
      const toggles = h('div', {class:'segmented', role:'group', 'aria-label':'Type'}, [['password', 'Password'], ['passphrase', 'Passphrase']].map(([t, text]) =>
        h('button', {type:'button', 'aria-pressed':String(t === type), onclick:() => { type = t; generate(); }}, text)));
      const use = button('Use this password', {variant:'primary', disabled:true, onClick:() => leaveGenerator(value)});
      async function generate() {
        try {
          const result = await write('keyhollow.generator.generate', {type}, {fresh:true});
          value = result.value; type = result.type;
          use.disabled = false;
          clear(output, colourValue(value));
          toggles.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.textContent.toLowerCase() === type)));
          use.querySelector('span').textContent = 'Use this ' + type;
        } catch (error) { errorToast(error); }
      }
      generator = {box, body:[...handle.body.childNodes], footer:[...handle.footer.childNodes], title:title.textContent};
      title.textContent = 'Password generator';
      clear(handle.body, h('div', {class:'card'}, toggles, output, h('div', {class:'generator-actions'},
        button('Regenerate', {icon:'generate', onClick:generate}), button('Copy', {icon:'clone', onClick:() => value && copyToClipboard(value, type === 'password' ? 'Password' : 'Passphrase')}))));
      clear(handle.footer, use, button('Cancel', {onClick:() => leaveGenerator(null)}));
      generate();
    }
    function leaveGenerator(value) {
      const g = generator;
      generator = null;
      clear(handle.body, g.body);
      clear(handle.footer, g.footer);
      title.textContent = g.title;
      if (value) { g.box.input.value = value; g.box.input.dispatchEvent(new Event('input')); }
    }

    draw();
  }

  function createdDrawer(result) {
    const link = result.send.link;
    const copy = () => copyToClipboard(link, 'Send link');
    const field = textBox({value:link, readonly:true, suffix:iconButton('clone', 'Copy link', {onClick:copy})});
    const created = openDrawer({title:'Send created',
      body:h('div', {class:'send-created'}, h('div', {class:'illustration', 'aria-hidden':'true'}, icon('send')), h('h3', {}, 'Send created successfully!'),
        h('p', {}, result.availability), formField({label:'Send link', control:field.box}).el),
      footer:[button('Copy link', {variant:'primary', onClick:copy}), button('Close', {onClick:() => created.close()})]});
  }

  await reload();
  return {
    async update(next) {
      const before = filterKey(query);
      query = next.query;
      if (filterKey(query) !== before) await reload();
    },
    destroy() { destroyed = true; closeMenu(); drawer?.close(); }
  };
}

// Letters stay in the text colour; digits and special characters are coloured, as the web vault shows passwords.
export function colourValue(value) {
  return h('span', {class:'password-value'}, [...value].map(ch => /\d/.test(ch) ? h('span', {class:'ch-digit'}, ch) : /[^\p{L}\d]/u.test(ch) ? h('span', {class:'ch-symbol'}, ch) : ch));
}

/* ---------------- the public Send page ---------------- */

async function accessPage(ctx) {
  const {sendId, key} = ctx.params;
  const url = 'https://' + HOST + '/#/send/' + sendId + '/' + key;
  const explainer = () => h('p', {class:'send-explainer'}, 'Keyhollow Send transmits sensitive, temporary information to others easily and securely. Learn more about Keyhollow Send or ',
    h('a', {href:href('/signup')}, 'sign up'), ' to try it today.');
  const frame = (title, subtitle, card) => anonFrame(ctx.root, {title, subtitle, illustration:'send', card, secondary:explainer()});
  // Each opening counts one access, so the page opens the Send once and keeps what it got.
  const open = password => write('keyhollow.send.access', {url, ...(password ? {password} : {})}, {fresh:true});
  try { show(await open()); }
  catch (error) {
    if (error.code === 'invalid_value' && /^Enter the password/.test(error.message)) passwordStep();
    else failed(error);
  }

  function passwordStep() {
    const field = passwordField({label:'Password', required:true, autocomplete:'off',
      hint:'Don\'t know the password? Ask the sender for the password needed to access this Send.'});
    const submit = button('Continue', {variant:'primary', type:'submit', icon:'sign-in', block:true});
    const form = h('form', {novalidate:true}, field.el, submit);
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!checkRequired(field, field.input.value)) return;
      busy(submit, async () => {
        try { show(await open(field.input.value)); }
        catch (error) {
          if (error.code === 'invalid_value' && /^Invalid password/.test(error.message)) field.setError(error.message);
          else failed(error);
        }
      });
    });
    frame('Enter the password to view this Send', null, form);
    field.input.focus();
  }
  function failed(error) {
    const gone = ['send_closed', 'not_found'].includes(error.code);
    frame('View Send', null, h('p', {class:'send-unavailable', role:'alert'},
      gone ? 'The Send you are trying to access does not exist or is no longer available.' : 'An unexpected error has occurred while loading this Send. Try again later.'));
  }
  function show(result) {
    const s = result.send;
    const warning = s.warning ? h('div', {class:'callout warning'}, icon('warning'), h('div', {}, h('p', {class:'callout-title'}, 'Warning'), h('p', {}, s.warning, ' '),
      notHere(h('button', {type:'button', class:'link-button'}, 'Learn more'), {feature:'The page this link opens', reason:LEARN_MORE, quiet:true}))) : null;
    const body = [warning, h('p', {class:'send-access-name'}, s.name)];
    if (s.type === 'text') {
      let shown = !s.text.hidden;
      const area = h('textarea', {class:'send-access-text', rows:8, readonly:true, 'aria-label':s.name});
      const toggle = button('Toggle visibility', {icon:'eye', block:true, onClick:() => { shown = !shown; fill(); }});
      // A hidden text shows as dots until the recipient asks to see it.
      const fill = () => { area.value = shown ? s.text.text : s.text.text.replace(/[^\n]/g, '•'); toggle.querySelector('.icon').replaceWith(icon(shown ? 'eye-slash' : 'eye')); };
      fill();
      body.push(area, s.text.hidden ? toggle : null, button('Copy value', {variant:'primary', icon:'clone', block:true, onClick:() => copyToClipboard(s.text.text, 'Text')}));
    } else {
      body.push(h('p', {class:'send-access-file'}, s.file.file_name), button('Download attachments (' + fileSize(s.file.size) + ')', {variant:'primary', icon:'download', block:true,
        onClick:() => {
          const bytes = Uint8Array.from(atob(s.file.base64), c => c.charCodeAt(0));
          const link = h('a', {href:URL.createObjectURL(new Blob([bytes], {type:s.file.mime_type})), download:s.file.file_name});
          document.body.append(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(link.href), 1000);
        }}));
    }
    if (s.expiration_date) {
      // A recipient has no account, so the time is in the browser's own zone.
      const at = new Date(s.expiration_date), local = options => new Intl.DateTimeFormat('en-US', options).format(at).replace(/\u202f/g, ' ');
      body.push(h('p', {class:'send-expires'}, 'This Send expires at ' + local({hour:'numeric', minute:'2-digit'}) + ' on ' + local({month:'short', day:'numeric', year:'numeric'})));
    }
    frame('View Send', s.sender_email ? result.message : null, h('div', {class:'send-access'}, body));
  }
}

export const SEND_ROUTES = [
  {path:'/sends', layout:'app', title:'Send', page:sendPage},
  {path:'/send/:sendId/:key', layout:'public', page:accessPage}
];
