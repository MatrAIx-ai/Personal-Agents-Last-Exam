/*
 * Admin Console, Groups (inventory section 5, the default page): the search, the table
 * with its row and header menus, and the "Add group" and "Edit group" dialogs with the
 * "Group info", "Members" and "Shared folders" tabs.
 *
 *   GROUPS_ROUTES
 */
import {h, clear} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {button, iconButton, busy, copyToClipboard} from '../components/controls.js';
import {openDialog, confirm} from '../components/dialog.js';
import {openMenu, closeMenu} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {searchBox} from '../components/filters.js';
import {formField, textBox, MESSAGES} from '../components/forms.js';
import {toast, errorToast} from '../components/toast.js';
import {accessSelector} from '../components/access-selector.js';
import {guard} from './admin-common.js';

const ROLE_LABEL = {owner:'Owner', admin:'Admin', user:'User', custom:'Custom'};

async function deleteGroup(org, group) {
  if (!await confirm({title:group.name, text:'Are you sure you want to delete this group?'})) return false;
  try {
    const result = await write('keyhollow.group.delete', {organization_id:org.id, id:group.id});
    toast(result.message);
    return true;
  } catch (error) { errorToast(error); return false; }
}

async function openGroupDialog({ctx, group = null, tab = 'info', onDone}) {
  const org = ctx.organization;
  let members, collections;
  try {
    [members, collections] = await Promise.all([read('keyhollow.members.list', {organization_id:org.id}).then(r => r.members),
      read('keyhollow.collections.list', {organization_id:org.id}).then(r => r.collections)]);
  } catch (error) { return errorToast(error); }
  const settings = org.info?.settings;
  // Without "manage all shared folders" an admin cannot add themself to a group they are not in.
  const noSelf = !!group && settings && !settings.allow_admin_access_all;
  const me = members.find(m => m.me);
  const name = textBox({value:group?.name || ''});
  const nameField = formField({label:'Name', required:true, control:name.box, hint:'100 character maximum'});
  const info = h('div', {role:'tabpanel'}, nameField.el,
    group?.external_id ? formField({label:'External ID', control:textBox({value:group.external_id, readonly:true,
      suffix:iconButton('clone', 'Copy external ID', {onClick:() => copyToClipboard(group.external_id, 'External ID')})}).box,
      hint:'External ID is an unencrypted reference used by the Bitwarden Directory Connector and API.'}).el : null);
  const memberOption = m => ({key:m.id, label:m.name || m.email, sub:m.name && m.name !== m.email ? m.email : null, icon:'user', badge:m.status === 'invited' ? 'Invited' : null,
    note:{Role:ROLE_LABEL[m.role] || '-'}});
  const inGroup = new Set((group?.members || []).map(m => m.id));
  const memberPicker = accessSelector({options:members.filter(m => !(noSelf && m.id === me?.id && !inGroup.has(m.id))).map(memberOption),
    rows:members.filter(m => inGroup.has(m.id)).map(memberOption), selectLabel:'Select members', columns:['Member', 'Role'], emptyText:'No members added'});
  const assignable = new Set(collections.filter(c => c.permissions.edit || (settings?.allow_admin_access_all && ['owner', 'admin'].includes(org.me.role))).map(c => c.id));
  const folderRows = (group?.collections || []).map(c => ({key:c.id, label:c.name, icon:'shared-folder', level:c.level, locked:!assignable.has(c.id)}));
  const folderPicker = accessSelector({options:collections.filter(c => assignable.has(c.id)).map(c => ({key:c.id, label:c.name, icon:'shared-folder'})), rows:folderRows,
    permission:true, selectLabel:'Select shared folders', columns:['Shared folder', 'Permission'], emptyText:'No shared folders added'});
  const membersPanel = h('div', {role:'tabpanel', hidden:true}, h('p', {}, 'Grant members access to the group\'s assigned shared folders.', noSelf ? ' You cannot add yourself to a group.' : ''),
    memberPicker.el);
  const foldersPanel = h('div', {role:'tabpanel', hidden:true}, h('p', {}, 'Grant access to shared folders by adding them to this group.',
    collections.every(c => assignable.has(c.id)) ? '' : ' You can only assign shared folders you manage.'), folderPicker.el);
  const panels = {info, members:membersPanel, folders:foldersPanel};
  const tabs = h('div', {class:'tabs', role:'tablist'}, [['info', 'Group info'], ['members', 'Members'], ['folders', 'Shared folders']].map(([key, label]) =>
    h('button', {type:'button', role:'tab', 'data-tab':key, onclick:() => select(key)}, label)));
  let current = tab;
  function select(key) {
    current = key;
    for (const [k, p] of Object.entries(panels)) p.hidden = k !== key;
    tabs.querySelectorAll('[role=tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === key)));
  }
  select(tab);
  const save = button('Save', {variant:'primary', onClick:async event => {
    const value = name.input.value.trim();
    const error = !value ? MESSAGES.required : [...value].length > 100 ? MESSAGES.max(100) : null;
    if (error) {
      nameField.setError(error);
      if (current !== 'info') toast('A field on the \'Group info\' tab requires your attention.', {variant:'error', title:'An error has occurred.'});
      return;
    }
    nameField.clearError();
    const args = {organization_id:org.id, name:value, member_ids:memberPicker.rows().map(r => r.key),
      collections:folderPicker.editable().map(r => ({collection_id:r.key, level:r.level}))};
    await busy(event.currentTarget, async () => {
      try {
        const result = group ? await write('keyhollow.group.update', {...args, id:group.id}) : await write('keyhollow.group.create', args);
        toast(result.message);
        d.close();
        onDone();
      } catch (e) { errorToast(e); }
    });
  }});
  const d = openDialog({title:group ? 'Edit group' : 'Add group', subtitle:group?.name, size:'large', body:[tabs, info, membersPanel, foldersPanel],
    footer:[save, button('Cancel', {onClick:() => d.close()}),
      group ? h('div', {class:'end'}, iconButton('trash', 'Delete', {danger:true, onClick:async () => { if (await deleteGroup(org, group)) { d.close(); onDone(); } }})) : null]});
  name.input.focus();
}

async function groupsPage(ctx) {
  if (!guard(ctx, 'groups')) return;
  const org = ctx.organization;
  let term = ctx.query.search || '', groups = [], selected = new Set(), sort = {key:'name', direction:'asc'}, destroyed = false;
  const search = searchBox({value:term, placeholder:'Search groups', label:'Search groups', shortcut:false, onInput:value => { term = value.trim(); load(); }});
  const add = button('Add group', {variant:'primary', icon:'plus', onClick:() => openGroupDialog({ctx, onDone:load})});
  ctx.shell.header({title:'Groups', actions:[search.el, add]});
  const slot = h('div', {class:'groups-table'});
  ctx.shell.body.append(slot);
  async function load() {
    try {
      const result = await read('keyhollow.groups.list', {organization_id:org.id, ...(term ? {search:term} : {})});
      if (destroyed) return;
      groups = result.groups;
      draw();
    } catch (error) { errorToast(error); }
  }
  const edit = (g, tab) => openGroupDialog({ctx, group:g, tab, onDone:load});
  function draw() {
    if (!groups.length) return clear(slot, h('p', {class:'muted empty-line'}, 'There are no groups to list.'));
    const rows = [...groups].sort((a, b) => (sort.direction === 'desc' ? -1 : 1) * a.name.localeCompare(b.name, 'en', {sensitivity:'base'}));
    const bulk = iconButton('ellipsis-v', 'Options', {onClick:event => openMenu(event.currentTarget, [{label:'Delete', icon:'trash', danger:true, onSelect:async () => {
      // Checked groups that the search hides are deleted too, as the web vault reads every row.
      const chosen = groups.filter(g => selected.has(g.id));
      if (!chosen.length) return;
      if (!await confirm({title:`Are you sure you want to delete the following ${chosen.length} group(s)?`, text:chosen.map(g => g.name).join(', ')})) return;
      let deleted = 0;
      for (const g of chosen) {
        try { await write('keyhollow.group.delete', {organization_id:org.id, id:g.id}); deleted++; } catch (error) { errorToast(error); }
      }
      if (deleted) toast(`Deleted ${deleted} group(s).`);
      selected.clear();
      load();
    }}], {label:'Options'})});
    const columns = [
      {key:'name', label:'Name', sortable:true, className:'col-name', render:g => h('button', {type:'button', class:'item-name', onclick:() => edit(g, 'info')}, g.name)},
      {key:'folders', label:'Shared folders', className:'col-access', render:g => {
        const names = g.collections.map(c => c.name);
        const shown = names.length > 3 ? names.slice(0, 2) : names;
        return h('button', {type:'button', class:'cell-button', 'aria-label':'Shared folders of ' + g.name, onclick:() => edit(g, 'folders')},
          h('div', {class:'chip-list'}, shown.map(n => h('span', {class:'badge'}, n)), names.length > 3 ? h('span', {class:'badge'}, '+ ' + (names.length - 2) + ' more') : null));
      }},
      {key:'options', label:bulk, className:'col-options', align:'end', render:g => iconButton('ellipsis-v', 'Options for ' + g.name, {onClick:event => openMenu(event.currentTarget, [
        {label:'Edit info', icon:'pencil-square', onSelect:() => edit(g, 'info')},
        {label:'Members', icon:'user', onSelect:() => edit(g, 'members')},
        {label:'Shared folders', icon:'shared-folder', onSelect:() => edit(g, 'folders')},
        {label:'Delete', icon:'trash', danger:true, onSelect:async () => { if (await deleteGroup(org, g)) load(); }}], {label:'Options for ' + g.name})})}];
    const selection = {selected, onChange:next => { selected = next; selection.selected = next; table.update(rows); }};
    const table = dataTable({columns, rows, label:'Groups', sort, onSort:() => { sort = {key:'name', direction:sort.direction === 'asc' ? 'desc' : 'asc'}; draw(); }, selection});
    clear(slot, h('div', {class:'table-scroll'}, table.el));
  }
  await load();
  return {
    async update(next) {
      if (next.query.search !== undefined && next.query.search !== term) { term = next.query.search; search.input.value = term; await load(); }
    },
    destroy() { destroyed = true; closeMenu(); }
  };
}

export const GROUPS_ROUTES = [{path:'/organizations/:organizationId/groups', layout:'admin', title:'Groups', page:groupsPage}];
