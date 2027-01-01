/*
 * Admin Console, Members (inventory section 4): the status toggle, the table with its
 * row menus and the header "Options" menu, the invite and edit dialogs with custom
 * permissions, groups and shared folders, the fingerprint confirmation, the bulk
 * dialogs, the seat limit check and the member export.
 *
 *   MEMBERS_ROUTES        the Members route.
 *   openMemberDialog({ctx, memberId, tab, onDone})  the "Edit member" dialog, which the
 *     member access report also opens. tab is details, groups or shared_folders.
 *
 * Keyhollow keeps no Staged members, no claimed accounts, no Secrets Manager and no
 * account recovery enrolment, so "Send invite", "Delete", "Activate Secrets Manager" and
 * "Recover account" never apply, as on the web vault for such an organization.
 */
import {h, clear, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {button, iconButton, busy, avatar} from '../components/controls.js';
import {openDialog, confirm, simpleDialog} from '../components/dialog.js';
import {openMenu, closeMenu} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {searchBox} from '../components/filters.js';
import {formField, textBox, selectBox, checkbox, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {accessSelector} from '../components/access-selector.js';
import {guard, outsideLink, fileStamp, saveCsv, openEntityEvents, OUTSIDE} from './admin-common.js';
import {openChangePlan} from './admin-billing.js';
import {notHere} from '../components/unavailable.js';

const ROLES = [['user', 'User', 'Access and add items to assigned shared folders'], ['admin', 'Admin', 'Manage all shared folders, members, reporting, and security settings'],
  ['owner', 'Owner', 'Manage all aspects of your organization, including billing and subscriptions'], ['custom', 'Custom', 'Grant customized permissions to members']];
// The role sort follows the server's numbers: Owner 0, Admin 1, User 2, Custom 4.
const ROLE_ORDER = {owner:0, admin:1, user:2, custom:4};
const STATUS_TABS = [['all', 'All'], ['invited', 'Invited'], ['needs_confirmation', 'Needs confirmation'], ['revoked', 'Revoked']];
const EXPORT_STATUS = {invited:'Invited', accepted:'Accepted', confirmed:'Confirmed', revoked:'Revoked'};
const FIXED_SEATS = ['free', 'families'];
const NOT_APPLICABLE = 'This action is not applicable to any of the selected users.';
const EXCLUDED = 'Excluded, not applicable for this action';
const FINGERPRINT_TEXT = 'To ensure the integrity of your encryption keys, please verify the user\'s fingerprint phrase before continuing.';
const PERMISSION_COLUMNS = [
  [['access_event_logs', 'Access event logs'], ['access_import_export', 'Access import/export'], ['access_reports', 'Access reports']],
  'collections',
  [['manage_groups', 'Manage groups'], ['manage_sso', 'Manage SSO'], ['manage_policies', 'Manage policies'], ['manage_users', 'Manage users'],
    ['manage_reset_password', 'Manage account recovery']]];
const COLLECTION_PERMISSIONS = [['create_new_collections', 'Create new shared folders'], ['edit_any_collection', 'Edit any shared folder'],
  ['delete_any_collection', 'Delete any shared folder']];
const nameOf = m => m.name || m.email;
// "Never prompt to verify fingerprint phrases" lasts for this page load, because Keyhollow keeps nothing in browser storage.
const memory = {skipFingerprint:false};

/* ---------------- the seat limit check (inventory 4.4) ---------------- */

async function seatsAllow(ctx, seats, action) {
  const org = ctx.organization;
  if (!seats || seats.occupied < seats.total || !FIXED_SEATS.includes(org.plan)) return true;
  if (org.me.role === 'owner') return (await openChangePlan(ctx)) ? 'upgraded' : false;
  if (action === 'invite') {
    errorToast(new Error(`Seat limit of ${seats.total} has been reached. Contact your organization owner to upgrade the plan.`));
    return false;
  }
  await simpleDialog({title:'Cannot restore organization access', type:'warning', buttons:[{label:'Ok', value:true, variant:'primary'}],
    text:`${org.plan_name} organizations may have up to ${seats.total} members. Contact your organization owner to upgrade.`});
  return false;
}

/* ---------------- shared dialog parts ---------------- */

function permissionBoxes(given = []) {
  const boxes = {};
  const box = ([key, label], nested) => {
    const c = checkbox({label, checked:given.includes(key)});
    boxes[key] = c.input;
    if (nested) c.el.classList.add('nested');
    return c.el;
  };
  const children = COLLECTION_PERMISSIONS.map(p => box(p, true));
  const parent = checkbox({label:'Manage all shared folders'});
  const sync = () => {
    const states = COLLECTION_PERMISSIONS.map(([key]) => boxes[key].checked);
    parent.input.checked = states.every(Boolean);
    parent.input.indeterminate = states.some(Boolean) && !states.every(Boolean);
  };
  parent.input.addEventListener('change', () => { for (const [key] of COLLECTION_PERMISSIONS) boxes[key].checked = parent.input.checked; sync(); });
  for (const [key] of COLLECTION_PERMISSIONS) boxes[key].addEventListener('change', sync);
  sync();
  const el = h('fieldset', {class:'permission-grid'}, h('legend', {class:'sr-only'}, 'Custom permissions'),
    PERMISSION_COLUMNS.map(col => h('div', {class:'permission-column'}, col === 'collections' ? [parent.el, children] : col.map(p => box(p)))));
  // The parent box is not saved; only its three children are.
  return {el, value:() => Object.keys(boxes).filter(k => boxes[k].checked)};
}

function roleField(org, value = 'user') {
  const choice = selectBox({options:ROLES.map(([v, label]) => ({value:v, label, disabled:v === 'custom' && !org.abilities.custom_roles})), value});
  const field = formField({label:'Member role', control:choice.box, className:'with-help'});
  // The help link sits beside the label, outside it, so the select's name stays "Member role".
  field.label.after(notHere(iconButton('question-circle', 'Learn more about member roles and permissions', {className:'label-help'}), {feature:'The page this link opens', reason:OUTSIDE, quiet:true}));
  const describe = () => field.setHint(ROLES.find(r => r[0] === choice.select.value)?.[2]);
  choice.select.addEventListener('change', describe);
  describe();
  return {field, select:choice.select};
}

async function loadAccessData(org) {
  const [groups, collections] = await Promise.all([org.abilities.groups ? read('keyhollow.groups.list', {organization_id:org.id}).then(r => r.groups) : [],
    read('keyhollow.collections.list', {organization_id:org.id}).then(r => r.collections)]);
  return {groups, collections};
}
const folderOption = c => ({key:c.id, label:c.name, icon:'shared-folder'});
const groupOption = g => ({key:g.id, label:g.name, icon:'users'});

/* ---------------- the invite dialog (inventory 4.6) ---------------- */

async function openInvite(ctx, list, onDone) {
  const org = ctx.organization, fixed = FIXED_SEATS.includes(org.plan);
  let data;
  try { data = await loadAccessData(org); } catch (error) { return errorToast(error); }
  const remaining = Math.max(0, list.seats.total - list.seats.occupied);
  const limit = fixed ? Math.min(20, remaining) : 20;
  const hint = !fixed ? 'Enter up to 20 emails at a time, separated by commas.' : remaining > 1
    ? `Enter up to ${limit} emails by separating with a comma. (${remaining} seats remaining)` : remaining === 1 ? 'You have 1 invite remaining.' : 'You have 0 invites remaining.';
  const email = textBox({type:'text', autocomplete:'off'});
  const emailField = formField({label:'Email', required:true, control:email.box, hint});
  const role = roleField(org);
  const permissions = permissionBoxes();
  const permissionSlot = h('div', {hidden:true}, permissions.el);
  role.select.addEventListener('change', () => { permissionSlot.hidden = role.select.value !== 'custom'; });
  const groups = org.abilities.groups ? accessSelector({options:data.groups.map(groupOption), selectLabel:'Groups', columns:['Groups'], emptyText:'No groups added'}) : null;
  const folders = accessSelector({options:data.collections.filter(c => c.permissions.edit).map(folderOption), permission:true, selectLabel:'Shared folders',
    columns:['Shared folder', 'Permission'], emptyText:'No shared folders added',
    hint:org.abilities.groups ? 'Permissions set for a member will replace permissions set by that member\'s group.' : null});
  const moreBody = h('div', {class:'more-settings', hidden:true}, groups?.el, folders.el);
  const more = h('button', {type:'button', class:'link-button more-toggle', 'aria-expanded':'false', onclick:() => {
    moreBody.hidden = !moreBody.hidden;
    more.setAttribute('aria-expanded', String(!moreBody.hidden));
    clear(more, h('span', {}, 'More settings'), icon(moreBody.hidden ? 'angle-down' : 'angle-up'));
  }}, h('span', {}, 'More settings'), icon('angle-down'));
  const known = new Map(list.all.map(m => [m.email, m]));
  const check = () => {
    const entries = email.input.value.split(',').map(s => s.trim()).filter(Boolean);
    if (!entries.length) { emailField.setError(MESSAGES.required); return null; }
    if (entries.some(e => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) { emailField.setError('1 or more emails are invalid'); return null; }
    if (entries.some(e => list.all.some(m => m.status === 'revoked' && m.email.toLowerCase() === e.toLowerCase()))) {
      emailField.setError('1 or more emails belong to revoked members. Restore their access to reinvite.'); return null;
    }
    const fresh = [...new Set(entries)].filter(e => !known.has(e));
    if (fresh.length > limit) {
      emailField.setError(limit === 20 ? `You can only submit up to ${limit} emails at a time` : `Only ${limit} seats remain. Remove an email address, or upgrade your plan.`);
      return null;
    }
    emailField.clearError();
    return [...new Set(entries)];
  };
  email.input.addEventListener('input', () => { if (email.input.getAttribute('aria-invalid')) check(); });
  const invite = button('Invite', {variant:'primary', type:'submit'});
  const form = h('form', {novalidate:true, id:'invite-form-' + Date.now(), onsubmit:async event => {
    event.preventDefault();
    const emails = check();
    if (!emails) return email.input.focus();
    if (role.select.value === 'custom' && !org.abilities.custom_roles) return errorToast(new Error('To enable custom permissions the organization must be on an Enterprise 2020 plan.'));
    await busy(invite, async () => {
      try {
        const result = await write('keyhollow.member.invite', {organization_id:org.id, emails, member_role:role.select.value,
          ...(role.select.value === 'custom' ? {permissions:permissions.value()} : {}),
          ...(groups ? {group_ids:groups.rows().map(r => r.key)} : {}),
          collections:folders.rows().map(r => ({collection_id:r.key, level:r.level}))});
        toast(result.message);
        d.close();
        onDone();
      } catch (error) { errorToast(error); }
    });
  }}, h('p', {}, 'Invite a new user to your organization vault by entering their Bitwarden account email address below. If they do not have a Bitwarden account already, they will be prompted to create a new account.'),
  emailField.el, role.field.el, permissionSlot, h('div', {class:'form-gap'}, more), moreBody);
  invite.setAttribute('form', form.id);
  // Invite links need Bitwarden's server to admit whoever opens the link from an allowed domain.
  const tabs = org.plan === 'enterprise' ? h('div', {class:'tabs', role:'tablist'}, h('button', {type:'button', role:'tab', 'aria-selected':'true'}, 'By email'),
    withReason(h('button', {type:'button', role:'tab', 'aria-selected':'false'}, 'By link'),
      'An invite link admits anyone from an allowed email domain who opens it, which needs Bitwarden\'s server; Keyhollow invites members by email only.')) : null;
  const d = openDialog({title:'Invite members', size:'large', body:[tabs, form], footer:[invite, button('Cancel', {onClick:() => d.close()})]});
  email.input.focus();
}

/* ---------------- the edit dialog (inventory 4.7) ---------------- */

export async function openMemberDialog({ctx, memberId, tab = 'details', onDone = () => {}}) {
  const org = ctx.organization;
  let member, data, controls;
  try {
    const [list, revoked, loaded] = await Promise.all([read('keyhollow.members.list', {organization_id:org.id}),
      read('keyhollow.members.list', {organization_id:org.id, status:'revoked'}).catch(() => ({members:[]})), loadAccessData(org)]);
    member = [...list.members, ...revoked.members].find(m => m.id === memberId);
    controls = list.user_management;
    data = loaded;
  } catch (error) { return errorToast(error); }
  if (!member) return errorToast(new Error('Member details not found.'));
  const self = member.me && org.info && !org.info.settings.allow_admin_access_all;
  const role = roleField(org, member.role);
  const permissions = permissionBoxes(member.permissions);
  const permissionSlot = h('div', {hidden:member.role !== 'custom'}, permissions.el);
  role.select.addEventListener('change', () => { permissionSlot.hidden = role.select.value !== 'custom'; });
  const details = h('div', {role:'tabpanel'},
    formField({label:'Name', control:textBox({value:member.name || '', disabled:true}).box,
      hint:'This member does not have a claimed account. Contact the member to update their name.'}).el,
    formField({label:'Email', control:textBox({value:member.email, type:'email', disabled:true}).box,
      hint:'This member does not have a claimed account. Contact the member to update their email address.'}).el,
    role.field.el, permissionSlot);
  const memberGroups = data.groups.filter(g => g.members.some(m => m.id === member.id));
  const groups = org.abilities.groups ? accessSelector({options:data.groups.map(groupOption), rows:memberGroups.map(groupOption), selectLabel:'Select groups',
    columns:['Groups'], emptyText:'No groups added', readOnly:self}) : null;
  const editable = new Set(data.collections.filter(c => c.permissions.edit).map(c => c.id));
  const direct = member.collections.map(c => ({...folderOption(c), level:c.level, locked:!editable.has(c.id)}));
  const viaGroups = memberGroups.flatMap(g => g.collections.map(c => ({key:'group:' + g.id + ':' + c.id, label:c.name, icon:'shared-folder', level:c.level,
    locked:true, note:{Group:g.name}})));
  const folders = accessSelector({options:data.collections.filter(c => editable.has(c.id)).map(folderOption), rows:[...direct, ...viaGroups], permission:true,
    selectLabel:'Select shared folders', columns:org.abilities.groups ? ['Shared folder', 'Permission', 'Group'] : ['Shared folder', 'Permission'],
    emptyText:'No shared folders added', readOnly:self});
  const groupsPanel = groups ? h('div', {role:'tabpanel', hidden:true},
    h('p', {}, self ? 'You cannot add yourself to groups.' : 'Grant member access to shared folders by adding them to 1 or more groups.'), self ? null : groups.el) : null;
  const allEditable = data.collections.every(c => c.permissions.edit);
  const foldersPanel = h('div', {role:'tabpanel', hidden:true},
    self ? h('p', {}, 'You cannot add yourself to shared folders.') : [
      org.abilities.groups ? h('p', {}, 'Permissions set for a member will replace permissions set by that member\'s group.') : null,
      allEditable ? null : h('p', {}, 'You can only assign shared folders you manage.'), folders.el]);
  const panels = {details, groups:groupsPanel, shared_folders:foldersPanel};
  const tabList = h('div', {class:'tabs', role:'tablist'});
  const labels = [['details', 'Details'], ['groups', 'Groups'], ['shared_folders', 'Shared folders']].filter(([key]) => panels[key]);
  const select = key => {
    if (!panels[key]) key = 'shared_folders';
    for (const [k] of labels) panels[k].hidden = k !== key;
    tabList.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === key)));
  };
  for (const [key, label] of labels) tabList.append(h('button', {type:'button', role:'tab', 'data-tab':key, onclick:() => select(key)}, label));
  select(tab);
  const name = nameOf(member);
  const after = () => { d.close(); onDone(); };
  const save = button('Save', {variant:'primary', onClick:async event => {
    if (role.select.value === 'custom' && !org.abilities.custom_roles) return errorToast(new Error('To enable custom permissions the organization must be on an Enterprise 2020 plan.'));
    await busy(event.currentTarget, async () => {
      try {
        const result = await write('keyhollow.member.update', {organization_id:org.id, id:member.id, member_role:role.select.value,
          ...(role.select.value === 'custom' ? {permissions:permissions.value()} : {}),
          ...(groups && !self ? {group_ids:groups.rows().map(r => r.key)} : {}),
          ...(self ? {} : {collections:folders.editable().filter(r => !r.key.startsWith('group:')).map(r => ({collection_id:r.key, level:r.level}))})});
        toast(result.message);
        after();
      } catch (error) { errorToast(error); }
    });
  }});
  const moreActions = button('More actions', {endIcon:'angle-down', onClick:event => openMenu(event.currentTarget, [
    member.status === 'revoked' ? {label:'Restore member', icon:'undo', onSelect:() => restoreMember(ctx, member, after)}
      : {label:'Revoke member', icon:'minus-circle', onSelect:async () => {
        if (!await confirm({title:`Revoke ${name} access`, accept:'Revoke access', cancel:'Cancel',
          text:'When a member is revoked, they no longer have access to organization data. To quickly restore member access, go to the Revoked tab.'})) return;
        await act(ctx, 'keyhollow.member.revoke', member, after);
      }},
    {label:'Remove member', icon:'close', danger:true, onSelect:() => removeMember(ctx, member, after)}], {label:'More actions', align:'start'})});
  moreActions.setAttribute('aria-haspopup', 'menu');
  const d = openDialog({title:controls ? 'Edit member' : 'View member', subtitle:name, size:'large', body:[tabList, details, groupsPanel, foldersPanel],
    headerEnd:member.status === 'revoked' ? h('span', {class:'badge'}, 'Revoked') : null,
    footer:controls ? [save, moreActions] : [button('Close', {onClick:() => d.close()})]});
  return d;
}

/* ---------------- single-member actions ---------------- */

async function act(ctx, tool, member, done) {
  try {
    const result = await write(tool, {organization_id:ctx.organization.id, id:member.id});
    toast(result.message);
    done();
  } catch (error) { errorToast(error); }
}
async function removeMember(ctx, member, done) {
  if (!await confirm({title:`Remove ${nameOf(member)} access`,
    text:'When a member is removed, they no longer have access to organization data and this action is irreversible. To add the member back to the organization, they must be invited and onboarded again.'})) return;
  await act(ctx, 'keyhollow.member.remove', member, done);
}
async function restoreMember(ctx, member, done) {
  let seats;
  try { seats = (await read('keyhollow.members.list', {organization_id:ctx.organization.id})).seats; } catch (error) { return errorToast(error); }
  if (!await seatsAllow(ctx, seats, 'restore')) return;
  await act(ctx, 'keyhollow.member.restore', member, done);
}
function confirmUser(ctx, member, done) {
  if (memory.skipFingerprint) return act(ctx, 'keyhollow.member.confirm', member, done);
  const never = checkbox({label:'Never prompt to verify fingerprint phrases for invited users (not recommended)'});
  const ok = button('Confirm', {variant:'primary', onClick:async event => {
    await busy(event.currentTarget, async () => {
      if (never.input.checked) memory.skipFingerprint = true;
      d.close();
      await act(ctx, 'keyhollow.member.confirm', member, done);
    });
  }});
  const d = openDialog({title:'Confirm user', subtitle:nameOf(member), size:'small', footer:[ok, button('Cancel', {onClick:() => d.close()})],
    body:[h('p', {}, FINGERPRINT_TEXT, ' ', outsideLink('Learn more')), h('p', {class:'fingerprint'}, member.fingerprint_phrase), never.el]});
}

/* ---------------- bulk dialogs (inventory 4.9.2 and 4.10) ---------------- */

function bulkDialog({title, members, applies, intro, primary, columns = ['User'], before, run, success, after}) {
  const eligible = members.filter(applies);
  const results = new Map();
  let done = false;
  const userCell = m => h('div', {class:'bulk-user'}, avatar({name:m.name, email:m.email}, {small:true}), h('div', {}, h('div', {}, m.email), m.name ? h('small', {class:'muted'}, m.name) : null));
  const tableSlot = h('div', {});
  const draw = () => clear(tableSlot, h('table', {class:'table bulk-table', 'aria-label':title},
    h('thead', {}, h('tr', {}, (done ? [columns[0], 'Status'] : columns).map(c => h('th', {scope:'col'}, c)))),
    h('tbody', {}, members.map(m => h('tr', {}, h('td', {}, userCell(m)), done ? h('td', {class:results.get(m.id)?.ok === false ? 'error-text' : null},
      applies(m) ? results.get(m.id)?.text ?? EXCLUDED : EXCLUDED) : columns.slice(1).map(c => h('td', {}, before?.(m, c) ?? (applies(m) ? '' : EXCLUDED))))))));
  const primaryButton = button(primary, {variant:'primary', onClick:async event => {
    await busy(event.currentTarget, async () => {
      for (const m of eligible) {
        try { await run(m); results.set(m.id, {ok:true, text:success}); }
        catch (error) { results.set(m.id, {ok:false, text:error.message}); }
      }
      done = true;
      primaryButton.hidden = true;
      draw();
      const failed = [...results.values()].some(r => !r.ok);
      if (failed && after) tableSlot.prepend(after);
    });
  }});
  primaryButton.hidden = !eligible.length;
  draw();
  const d = openDialog({title, size:'large', body:[eligible.length ? intro : h('div', {class:'callout danger'}, icon('error'), h('div', {}, NOT_APPLICABLE)), tableSlot],
    footer:[primaryButton, button('Close', {onClick:() => d.close()})]});
  return new Promise(resolve => d.el.addEventListener('close', () => resolve(done)));
}

/* ---------------- the page ---------------- */

async function membersPage(ctx) {
  if (!guard(ctx, 'members')) return;
  const org = ctx.organization, {shell} = ctx;
  let status = 'all', term = ctx.query.search || '', list = null, sort = {key:'name', direction:'asc'}, selected = new Set(), destroyed = false;
  const search = searchBox({value:term, placeholder:'Search members', label:'Search members', shortcut:false, onInput:value => { term = value.trim(); load(); }});
  const invite = button('Invite member', {variant:'primary', icon:'plus', disabled:true, onClick:async () => {
    const seats = await seatsAllow(ctx, list.seats, 'invite');
    if (!seats) return;
    // After a plan change the dialog needs the new plan's seats, and the page redraws when it closes.
    if (seats === 'upgraded') {
      try { ctx.organization = (await read('keyhollow.organization.get', {organization_id:org.id})).organization; await load(); }
      catch (error) { return errorToast(error); }
    }
    openInvite(ctx, list, () => (seats === 'upgraded' ? ctx.refresh() : load()));
  }});
  shell.header({title:'Members', actions:[search.el, invite]});
  const toggle = h('div', {class:'status-toggle', role:'group', 'aria-label':'Member status filter'});
  const banner = h('div', {});
  const tableSlot = h('div', {class:'members-table'});
  shell.body.append(toggle, banner, tableSlot);

  async function load() {
    try {
      const [shown, everyone] = await Promise.all([read('keyhollow.members.list', {organization_id:org.id, status, ...(term ? {search:term} : {})}),
        read('keyhollow.members.list', {organization_id:org.id})]);
      if (destroyed) return;
      list = {...shown, all:everyone.members};
      // The invite check also needs revoked addresses, which the "All" view leaves out.
      if (shown.user_management) list.all = [...everyone.members, ...(await read('keyhollow.members.list', {organization_id:org.id, status:'revoked'})).members];
      selected = new Set([...selected].filter(id => shown.members.some(m => m.id === id)));
      draw();
    } catch (error) { errorToast(error); }
  }
  function draw() {
    const controls = list.user_management;
    invite.hidden = !controls;
    invite.disabled = false;
    toggle.hidden = !controls;
    clear(toggle, STATUS_TABS.map(([key, label]) => h('button', {type:'button', 'aria-pressed':String(status === key), onclick:() => { status = key; selected.clear(); load(); }},
      h('span', {}, label), list.counts[key] ? h('span', {class:'berry'}, list.counts[key]) : null)));
    clear(banner, list.confirm_banner ? h('div', {class:'callout'}, icon('check-circle'), h('div', {}, h('p', {class:'callout-title'}, 'Confirm members'),
      h('p', {}, 'You have members that have accepted their invitation, but still need to be confirmed. Members will not have access to the organization until they are confirmed.'))) : null);
    const rows = [...list.members].sort((a, b) => {
      const sign = sort.direction === 'desc' ? -1 : 1;
      if (sort.key === 'role') return sign * (ROLE_ORDER[a.role] - ROLE_ORDER[b.role]) || a.email.localeCompare(b.email);
      return sign * a.email.localeCompare(b.email, 'en', {sensitivity:'base'});
    });
    if (!rows.length) return clear(tableSlot, h('p', {class:'muted empty-line'}, 'There are no members to list.'));
    const header = controls ? h('span', {class:'header-tools'}, iconButton('download', 'Export', {onClick:exportMembers}),
      iconButton('ellipsis-v', 'Options', {onClick:event => bulkMenu(event.currentTarget)})) : null;
    const columns = [
      {key:'name', label:'Name', sortable:true, className:'col-member', render:m => h('div', {class:'name-cell'}, avatar({name:m.name, email:m.email, avatar_color:null}),
        h('div', {class:'name-text'}, h('div', {class:'name-line'}, controls ? h('button', {type:'button', class:'item-name', onclick:() => edit(m, 'details')}, nameOf(m))
          : h('span', {class:'item-name plain'}, nameOf(m)), statusBadge(m)), m.name ? h('span', {class:'item-sub'}, m.email) : null))},
      {key:'access', label:org.abilities.groups ? 'Groups' : 'Shared folders', className:'col-access', render:m => {
        const names = org.abilities.groups ? m.groups.map(g => g.name) : m.collections.map(c => c.name);
        const shown = names.length > 3 ? names.slice(0, 2) : names;
        const chips = h('div', {class:'chip-list'}, shown.map(n => h('span', {class:'badge'}, n)), names.length > 3 ? h('span', {class:'badge'}, '+ ' + (names.length - 2) + ' more') : null);
        return controls ? h('button', {type:'button', class:'cell-button', 'aria-label':(org.abilities.groups ? 'Groups of ' : 'Shared folders of ') + nameOf(m),
          onclick:() => edit(m, org.abilities.groups ? 'groups' : 'shared_folders')}, chips) : chips;
      }},
      {key:'role', label:'Role', sortable:true, className:'col-role', render:m => controls ? h('button', {type:'button', class:'cell-button muted', onclick:() => edit(m, 'details')}, m.role_label)
        : h('span', {class:'muted'}, m.role_label)},
      {key:'policies', label:'Policies', className:'col-policies', render:m => m.two_step_enabled
        ? h('span', {class:'policy-mark', title:'This user is using two-step login to protect their account.'}, icon('lock', {label:'This user is using two-step login to protect their account.'})) : null},
      {key:'options', label:header || h('span', {class:'sr-only'}, 'Options'), className:'col-options', align:'end',
        render:m => iconButton('ellipsis-v', 'Options for ' + nameOf(m), {onClick:event => rowMenu(event.currentTarget, m)})}];
    const selection = {selected, onChange:next => { selected = next; selection.selected = next; table.update(rows); }};
    const table = dataTable({columns, rows, label:'Members', sort, onSort:key => { sort = {key, direction:sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'}; draw(); },
      selection:controls ? selection : null});
    clear(tableSlot, h('div', {class:'table-scroll'}, table.el));
  }
  function statusBadge(m) {
    if (m.status === 'invited') return h('span', {class:'badge'}, 'Invited');
    if (m.status === 'accepted') return h('span', {class:'badge warning'}, 'Needs confirmation');
    if (m.status === 'revoked') return h('span', {class:'badge', title:m.revocation_reason}, icon('info'), 'Revoked', h('span', {class:'sr-only'}, ', ' + m.revocation_reason));
    return null;
  }
  const edit = (m, tab) => openMemberDialog({ctx, memberId:m.id, tab, onDone:load});
  function rowMenu(anchor, m) {
    const can = a => m.actions.includes(a), controls = list.user_management;
    const first = [can('reinvite') && {label:'Resend invitation', icon:'send', onSelect:() => act(ctx, 'keyhollow.member.reinvite', m, load)},
      can('confirm') && {label:'Confirm', icon:'check', onSelect:() => confirmUser(ctx, m, load)}].filter(Boolean);
    const entries = controls ? [...first, first.length && {divider:true},
      {label:'Member role', icon:'user', onSelect:() => edit(m, 'details')},
      org.abilities.groups && {label:'Groups', icon:'users', onSelect:() => edit(m, 'groups')},
      {label:'Shared folders', icon:'shared-folder', onSelect:() => edit(m, 'shared_folders')},
      {divider:true},
      can('event_logs') && {label:'Event logs', icon:'file-text', onSelect:() => openEntityEvents({ctx, subtitle:nameOf(m), filter:{member_id:m.id}, showMember:false})},
      can('restore') && {label:'Restore access', icon:'undo', onSelect:() => restoreMember(ctx, m, load)},
      can('revoke') && {label:'Revoke access', icon:'minus-circle', onSelect:async () => {
        if (!await confirm({title:'Revoke access', accept:'Revoke access', cancel:'Cancel',
          text:'When a member is revoked, they no longer have access to organization data. To quickly restore member access, go to the Revoked tab.'})) return;
        await act(ctx, 'keyhollow.member.revoke', m, load);
      }},
      can('remove') && {label:'Remove', icon:'close', danger:true, onSelect:() => removeMember(ctx, m, load)}].filter(Boolean) : [];
    while (entries.at(-1)?.divider) entries.pop();
    // The web vault opens the menu on every row, even when it is empty.
    openMenu(anchor, entries.length ? entries : [{header:h('span', {class:'muted'}, 'No actions available')}], {label:'Options for ' + nameOf(m)});
  }
  function bulkMenu(anchor) {
    const chosen = list.members.filter(m => selected.has(m.id));
    const every = test => chosen.every(test);
    const invited = chosen.filter(m => m.status === 'invited');
    const finish = changed => { if (changed) { selected.clear(); } load(); };
    openMenu(anchor, [
      chosen.length && every(m => m.status === 'invited') && {label:invited.length === 1 ? 'Resend invitation' : 'Resend invitations', icon:'send', onSelect:async () => {
        let sent = 0;
        const errors = new Set();
        for (const m of invited) {
          try { await write('keyhollow.member.reinvite', {organization_id:org.id, id:m.id}); sent++; } catch (error) { errors.add(error.message); }
        }
        if (sent) toast(sent === 1 ? '1 invitation sent' : sent + ' invitations sent');
        if (errors.size) errorToast(new Error([...errors].join(' ')));
        finish(true);
      }},
      every(m => m.status === 'accepted') && {label:'Confirm selected', icon:'check', onSelect:async () => finish(await bulkDialog({title:'Confirm members', members:chosen,
        applies:m => m.status === 'accepted', primary:'Confirm', columns:['User', 'Fingerprint'], success:'Confirmed successfully',
        intro:h('p', {}, FINGERPRINT_TEXT, ' ', outsideLink('Learn more')), before:m => m.status === 'accepted' ? h('code', {class:'fingerprint-cell'}, m.fingerprint_phrase) : EXCLUDED,
        run:m => write('keyhollow.member.confirm', {organization_id:org.id, id:m.id})}))},
      every(m => m.status === 'revoked') && {label:'Restore access', icon:'undo', onSelect:async () => {
        if (!await seatsAllow(ctx, list.seats, 'restore')) return;
        finish(await bulkDialog({title:'Restore members', members:chosen, applies:m => m.status === 'revoked', primary:'Restore members', columns:['Member'],
          success:'Restored organization access successfully', intro:null, run:m => write('keyhollow.member.restore', {organization_id:org.id, id:m.id}),
          after:h('div', {class:'callout danger'}, icon('error'), h('div', {}, h('p', {class:'callout-title'}, 'Non-compliant members'),
            h('p', {}, 'Members that are non-compliant with the Single organization or Two-step login policy cannot be restored until they adhere to the policy requirements')))}));
      }},
      every(m => m.status !== 'revoked') && {label:'Revoke access', icon:'minus-circle', onSelect:async () => finish(await bulkDialog({title:'Revoke members', members:chosen,
        applies:m => m.status !== 'revoked', primary:'Revoke members', columns:['Member'], success:'Revoked organization access successfully',
        intro:h('p', {}, 'When member(s) are revoked, they no longer have access to organization data. To quickly restore member access, go to the Revoked tab. The process may take a few seconds to complete and cannot be interrupted or canceled.'),
        run:m => write('keyhollow.member.revoke', {organization_id:org.id, id:m.id})}))},
      {label:'Remove', icon:'close', danger:true, onSelect:async () => finish(await bulkDialog({title:'Remove members', members:chosen, applies:() => true,
        primary:'Remove members', columns:['User'], success:'Removed successfully',
        intro:h('div', {class:'callout warning'}, icon('warning'), h('div', {}, 'When member(s) are removed, they no longer have access to organization data and this action is irreversible. To add the member back to the organization, they must be invited and onboarded again. The process may take a few seconds to complete and cannot be interrupted or canceled.')),
        run:m => write('keyhollow.member.remove', {organization_id:org.id, id:m.id})}))}
    ].filter(Boolean), {label:'Options'});
  }
  async function exportMembers() {
    try {
      const [all, revoked] = await Promise.all([read('keyhollow.members.list', {organization_id:org.id}), read('keyhollow.members.list', {organization_id:org.id, status:'revoked'})]);
      const members = [...all.members, ...revoked.members].sort((a, b) => a.email.localeCompare(b.email));
      if (!members.length) return errorToast(new Error('There are no members to export.'));
      const columns = ['Email', 'Name', 'Status', 'Role', 'Two-step login', 'Account recovery', 'Secrets Manager', 'Groups'];
      saveCsv('bitwarden_org-members_export_' + fileStamp(ctx.data.account.time_zone) + '.csv', columns, members.map(m => ({Email:m.email, Name:m.name || '',
        Status:EXPORT_STATUS[m.status], Role:m.role_label, 'Two-step login':m.two_step_enabled ? 'Enabled' : 'Disabled', 'Account recovery':'Not enrolled',
        'Secrets Manager':'Disabled', Groups:m.groups.map(g => g.name).join(', ')})));
      toast('Data successfully exported');
    } catch (error) { errorToast(error); }
  }
  // The events dialog opens once for each viewEvents value, however often the query changes meanwhile.
  let eventsFor = null;
  function viewEvents(query) {
    if (query.viewEvents === eventsFor) return;
    eventsFor = query.viewEvents || null;
    if (!query.viewEvents) return;
    const m = list?.all.find(x => x.id === query.viewEvents);
    if (m && m.status === 'confirmed') openEntityEvents({ctx, subtitle:nameOf(m), filter:{member_id:m.id}, showMember:false});
  }
  await load();
  viewEvents(ctx.query);
  return {
    async update(next) {
      ctx = {...ctx, ...next, shell:ctx.shell, data:ctx.data, organization:ctx.organization};
      if ((next.query.search || '') !== term && next.query.search !== undefined) { term = next.query.search; search.input.value = term; await load(); }
      viewEvents(next.query);
    },
    destroy() { destroyed = true; closeMenu(); }
  };
}

export const MEMBERS_ROUTES = [{path:'/organizations/:organizationId/members', layout:'admin', title:'Members', page:membersPage}];
