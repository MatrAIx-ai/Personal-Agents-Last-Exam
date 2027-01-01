/*
 * Admin Console, Shared folders: the organization vault page (inventory sections 2 and
 * 3) with its filter panel, the shared folder rows and "Unassigned" at the root, the
 * items inside a folder or a type view or the trash, the permission column, the folder
 * and item menus, the bulk bar with "Assign access", and the item dialog.
 *
 *   ADMIN_VAULT_ROUTES
 *
 * The state lives in the query, as the web vault keeps it: sharedFolderId (or the older
 * collectionId), type, search, itemId with action, and viewEvents. The type views, the
 * trash and "Unassigned" read with include_unassigned, so owners, admins and custom
 * users who may edit any shared folder also see the items in no shared folder; anyone
 * else meets the access restricted state in "Unassigned". The item permission still
 * reads from the account holder's own shared folders. Keyhollow's trash keeps items
 * until they are deleted permanently, so the 30-day callout is left out as on the
 * Password Manager trash page.
 */
import {h, clear, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href, setQuery} from '../core/router.js';
import {button, iconButton, busy, copyToClipboard} from '../components/controls.js';
import {openDialog, confirm, simpleDialog} from '../components/dialog.js';
import {openMenu, closeMenu} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {emptyState} from '../components/empty.js';
import {toast, errorToast} from '../components/toast.js';
import {askMasterPassword} from '../components/reprompt.js';
import {upgradeOrganization} from '../components/upgrade.js';
import {accessSelector} from '../components/access-selector.js';
import {base, guard, OUTSIDE, openEntityEvents} from './admin-common.js';
import {loadVaultContext, openCollectionDialog} from './vault.js';
import {TYPE, itemIcon, openItemDialog, openAddItem, openAssign, openAttachments} from './item.js';
import {notHere} from '../components/unavailable.js';

const TYPES = [['login', 'Login', 'globe'], ['card', 'Card', 'credit-card'], ['identity', 'Identity', 'id-card'], ['note', 'Secure note', 'sticky-note'], ['sshKey', 'SSH key', 'key']];
const MODEL_TYPE = {login:'login', card:'card', identity:'identity', note:'note', sshKey:'ssh_key'};
const PLACEHOLDER = {trash:'Search trash', login:'Search logins', card:'Search cards', identity:'Search identities', note:'Search secure notes', sshKey:'Search SSH keys'};
const RANK = {'Manage':5, 'Edit items':4, 'Edit items, hidden passwords':3, 'View items':2, 'View items, hidden passwords':1, 'No access':0};
const DENIED = 'You lack the necessary permissions to perform this action.';
const last = name => String(name || '').split('/').pop();
const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'});
// Collapsing "All items" lasts for this page load, because Keyhollow keeps nothing in browser storage.
const memory = {typesOpen:true};

function folderPermission(c) {
  const a = c.my_access;
  if (!a) return 'No access';
  if (a.manage) return 'Manage';
  return a.read_only ? (a.hide_passwords ? 'View items, hidden passwords' : 'View items') : (a.hide_passwords ? 'Edit items, hidden passwords' : 'Edit items');
}

function readView(query) {
  const type = query.type || '', folder = query.sharedFolderId || query.collectionId || '';
  if (type === 'trash') return {kind:'trash', type};
  if (type === 'all' || MODEL_TYPE[type]) return {kind:'type', type};
  if (folder === 'unassigned') return {kind:'unassigned'};
  if (folder) return {kind:'folder', id:folder};
  return {kind:'root'};
}
const viewKey = q => JSON.stringify([q.type || '', q.sharedFolderId || q.collectionId || '', q.search || '']);

async function adminVaultPage(ctx) {
  if (!guard(ctx, 'shared_folders')) return;
  const org = ctx.organization, b = base(org), groupsOn = org.abilities.groups;
  const canEditUnassigned = ['owner', 'admin'].includes(org.me.role) || org.me.permissions.includes('edit_any_collection');
  let query = ctx.query, view = readView(query), context = await loadVaultContext(ctx), collections = [], canCreate = false, items = [], restricted = false;
  let selected = new Set(), sort = {key:'permission', direction:'desc'}, dialog = null, destroyed = false;
  ctx.shell.fill(true);

  const searchInput = h('input', {type:'search', 'aria-label':'Search'});
  let timer;
  searchInput.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => setQuery({search:searchInput.value || null}), 200); });
  const panel = h('aside', {class:'filter-panel', 'aria-label':'Filters'});
  const content = h('div', {class:'vault-content'});
  const bulkBar = h('div', {class:'bulk-bar', role:'toolbar', 'aria-label':'Bulk actions', hidden:true});
  ctx.shell.body.append(h('div', {class:'admin-vault'}, panel, content), bulkBar);

  const folderById = id => collections.find(c => c.id === id);
  const viewHref = q => href(b + '/vault', q);

  function drawPanel() {
    const entry = (label, iconName, q, active) => h('a', {class:['filter-entry', active && 'active'], href:viewHref(q), 'aria-current':active ? 'page' : null}, icon(iconName), h('span', {}, label));
    const typesList = h('div', {class:'filter-children', hidden:!memory.typesOpen}, TYPES.map(([code, label, glyph]) => entry(label, glyph, {type:code}, view.type === code)));
    const chevron = iconButton(memory.typesOpen ? 'angle-down' : 'angle-right', 'Toggle collapse: All items', {expanded:memory.typesOpen, onClick:() => {
      memory.typesOpen = !memory.typesOpen; drawPanel();
    }});
    searchInput.placeholder = PLACEHOLDER[view.type] || (view.kind === 'root' || view.kind === 'folder' ? 'Search shared folder' : 'Search vault');
    if (document.activeElement !== searchInput) searchInput.value = query.search || '';
    clear(panel, h('div', {class:'filter-head'}, h('span', {class:'filter-title'}, 'Filters'),
      notHere(iconButton('question-circle', 'Learn more about searching your vault'), {feature:'The page this link opens', reason:OUTSIDE, quiet:true})),
    h('div', {class:'filter-body'}, h('div', {class:'search filter-search'}, icon('search'), searchInput),
      h('div', {class:'filter-group'}, h('div', {class:'filter-group-head'}, chevron, entry('All items', 'list', {type:'all'}, view.type === 'all')), typesList),
      entry('Shared folders', 'shared-folder', {}, view.kind === 'root' || view.kind === 'folder' || view.kind === 'unassigned'),
      entry('Trash', 'trash', {type:'trash'}, view.kind === 'trash')));
  }

  function header() {
    const folder = view.kind === 'folder' ? folderById(view.id) : null;
    let crumbs = null, title = 'Shared folders', titleMenu = null;
    if (folder) {
      const ancestors = [];
      for (let p = folder.parent; p; p = collections.find(c => c.name === p)?.parent) { const f = collections.find(c => c.name === p); if (f) ancestors.unshift(f); else break; }
      crumbs = [{label:'Shared folders', href:viewHref({}), icon:'shared-folder'}, ...ancestors.map(a => ({label:a.display_name, href:viewHref({sharedFolderId:a.id}), icon:'shared-folder'})),
        {label:folder.display_name}];
      if (folder.permissions.edit || folder.permissions.delete || folder.permissions.view_access) {
        titleMenu = iconButton('angle-down', 'Edit shared folder', {onClick:event => folderMenu(event.currentTarget, folder, {viewing:true})});
      }
    } else if (view.kind === 'unassigned') crumbs = [{label:'Shared folders', href:viewHref({}), icon:'shared-folder'}, {label:'Unassigned'}];
    const canAdd = view.kind !== 'trash' && view.kind !== 'unassigned';
    let add = null;
    if (canAdd && !org.enabled) add = withReason(button(canCreate ? 'Add shared folder' : 'Add', {variant:'primary', icon:'plus'}), 'Organization is suspended');
    else if (canAdd) {
      add = button('Add', {variant:'primary', icon:'plus', onClick:event => openMenu(event.currentTarget, [
        ...['login', 'card', 'identity', 'note'].map(t => ({label:TYPE[t].label, icon:TYPE[t].icon, onSelect:() => addItem(t)})),
        canCreate && {divider:true},
        canCreate && {label:'Shared folder', icon:'shared-folder', onSelect:() => addFolder(folder)}].filter(Boolean), {label:'Add'})});
      add.setAttribute('aria-haspopup', 'menu');
    }
    ctx.shell.header({title, breadcrumbs:crumbs, titleMenu, actions:[add]});
    if (crumbs) ctx.shell.main.querySelector('.page-title h1')?.prepend(icon('shared-folder'));
  }

  async function reload() {
    view = readView(query);
    const term = (query.search || '').trim().toLowerCase();
    try {
      const listed = await read('keyhollow.collections.list', {organization_id:org.id});
      collections = listed.collections;
      canCreate = listed.can_create;
      context.collections[org.id] = collections;
      restricted = false;
      const args = {...(term ? {search:term} : {})};
      if (view.kind === 'folder') {
        const folder = folderById(view.id);
        if (!folder) { errorToast(new Error('Unknown shared folder.')); return go(b + '/vault', {replace:true}); }
        if (!folder.my_access) { restricted = true; items = []; }
        else items = (await read('keyhollow.items.list', {scope:'shared_folder', collection_id:folder.id, ...args})).items;
      } else if (view.kind === 'type') {
        items = (await read('keyhollow.items.list', {scope:'organization', organization_id:org.id, include_unassigned:true,
          ...(MODEL_TYPE[view.type] ? {type:MODEL_TYPE[view.type]} : {}), ...args})).items;
      } else if (view.kind === 'trash') {
        items = (await read('keyhollow.items.list', {scope:'trash', vaults:[org.id], include_unassigned:true, ...args})).items;
      } else if (view.kind === 'unassigned') {
        if (!canEditUnassigned) { restricted = true; items = []; }
        else items = (await read('keyhollow.items.list', {scope:'organization', organization_id:org.id, include_unassigned:true, ...args})).items
          .filter(i => !i.collection_ids.length);
      } else items = [];
    } catch (error) { errorToast(error); items = []; }
    if (destroyed) return;
    selected = new Set();
    drawPanel();
    header();
    drawTable();
  }

  function folderRowsFor() {
    const term = (query.search || '').trim().toLowerCase();
    if (view.kind === 'root') {
      const top = term ? collections.filter(c => c.name.toLowerCase().includes(term)) : collections.filter(c => !c.parent || !folderById(collections.find(x => x.name === c.parent)?.id));
      const rows = top.map(c => ({kind:'folder', id:c.id, folder:c, name:c.name}));
      if (!term || 'unassigned'.includes(term)) rows.push({kind:'unassigned', id:'unassigned', name:'Unassigned'});
      return rows;
    }
    if (view.kind === 'folder') {
      const folder = folderById(view.id);
      return collections.filter(c => term ? c.name.startsWith(folder.name + '/') && c.display_name.toLowerCase().includes(term) : c.parent === folder.name)
        .map(c => ({kind:'folder', id:c.id, folder:c, name:c.display_name}));
    }
    return [];
  }
  const itemPermission = r => {
    const labels = r.collection_ids.map(id => folderById(id)).filter(Boolean).map(folderPermission);
    if (!r.collection_ids.length) return {label:'Manage'};
    const mine = labels.filter(l => l !== 'No access');
    if (!mine.length) return {label:'No access'};
    const top = mine.sort((x, y) => RANK[y] - RANK[x])[0];
    return {label:top, tip:mine.length > 1 ? r.collection_ids.map(id => folderById(id)).filter(Boolean).map(c => c.name + ': ' + folderPermission(c)).join('\n') : null};
  };
  const permissionOf = row => row.kind === 'unassigned' ? (canEditUnassigned ? 'Edit items' : 'No access') : row.kind === 'folder' ? folderPermission(row.folder) : itemPermission(row.item).label;
  function rows() {
    const list = [...folderRowsFor(), ...items.map(i => ({kind:'item', id:i.id, item:i, name:i.name}))];
    const sign = sort.direction === 'desc' ? -1 : 1;
    const firstGroup = r => r.kind === 'folder' ? (r.folder.access || []).filter(a => a.group_id).map(a => a.name).sort()[0] : undefined;
    // Shared folders stay before items whatever the direction, as the code's comments intend.
    return list.sort((x, y) => {
      const fx = x.kind === 'item' ? 1 : 0, fy = y.kind === 'item' ? 1 : 0;
      if (fx !== fy) return fx - fy;
      if (sort.key === 'permission') return sign * (RANK[permissionOf(x)] - RANK[permissionOf(y)]) || byName(x, y);
      if (sort.key === 'groups') {
        const gx = firstGroup(x), gy = firstGroup(y);
        if (gx === undefined || gy === undefined) return gx === gy ? byName(x, y) : gx === undefined ? 1 : -1;
        return sign * gx.localeCompare(gy) || byName(x, y);
      }
      return sign * byName(x, y);
    });
  }
  const badges = (names, label) => {
    const shown = names.length > 3 ? names.slice(0, 2) : names;
    return h('div', {class:'chip-list', 'aria-label':label}, shown.map(n => h('span', {class:'badge', title:n}, last(n))),
      names.length > 3 ? h('span', {class:'badge'}, '+ ' + (names.length - 2) + ' more') : null);
  };
  function columns() {
    const typeView = view.kind === 'type' || view.kind === 'trash';
    const cols = [{key:'name', label:'Name', sortable:true, className:'col-name', render:nameCell}];
    if (typeView) cols.push({key:'folders', label:'Shared folders', className:'col-shared', render:r => r.kind === 'item' ? badges(r.item.collection_names, 'Shared folders') : null});
    if (!typeView && groupsOn) cols.push({key:'groups', label:'Groups', sortable:true, className:'col-shared',
      render:r => r.kind === 'folder' ? badges((r.folder.access || []).filter(a => a.group_id).map(a => a.name).sort(), 'Groups') : null});
    cols.push({key:'permission', label:'Permission', sortable:true, className:'col-permission', render:r => {
      const tip = r.kind === 'unassigned' ? 'This shared folder is only accessible from the admin console' : r.kind === 'item' ? itemPermission(r.item).tip : null;
      return h('span', {class:'muted', title:tip}, permissionOf(r));
    }});
    cols.push({key:'options', label:'Options', className:'col-options', align:'end', render:optionsCell});
    return cols;
  }
  function nameCell(r) {
    if (r.kind !== 'item') {
      return h('div', {class:'name-cell'}, h('span', {class:'tile tile-folder', 'aria-hidden':'true'}, icon('shared-folder')),
        h('div', {class:'name-text'}, h('a', {class:'item-name', href:viewHref({sharedFolderId:r.id}), title:'View shared folder - ' + r.name}, r.name)));
    }
    const i = r.item;
    return h('div', {class:'name-cell'}, itemIcon(i, context), h('div', {class:'name-text'},
      h('div', {class:'name-line'}, h('button', {type:'button', class:'item-name', title:'Edit item - ' + i.name, onclick:() => openItem(i.id, 'view')}, i.name),
        i.has_attachments ? h('span', {class:'marks'}, icon('paperclip', {label:'Attachments'})) : null),
      i.subtitle ? h('span', {class:'item-sub'}, i.subtitle) : null));
  }
  function optionsCell(r) {
    if (r.kind === 'unassigned') return null;
    if (r.kind === 'folder') {
      const f = r.folder;
      return f.permissions.edit || f.permissions.delete || f.permissions.view_access ? iconButton('ellipsis-v', 'Options for ' + r.name, {onClick:event => folderMenu(event.currentTarget, f)}) : null;
    }
    const i = r.item, quick = [];
    if (i.type === 'login' && i.uri && /^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}/i.test(i.uri) && !i.deleted_at) {
      quick.push(iconButton('external-link', 'Launch website', {className:'quick', onClick:() => window.open(/^https?:/i.test(i.uri) ? i.uri : 'http://' + i.uri, '_blank', 'noopener,noreferrer')}));
    }
    if (!i.deleted_at) quick.push(iconButton('clone', 'Copy', {className:'quick', onClick:event => copyMenu(event.currentTarget, i)}));
    return h('div', {class:'options-cell'}, quick, iconButton('ellipsis-v', 'More options', {onClick:event => itemMenu(event.currentTarget, i)}));
  }

  function drawTable() {
    if (restricted) {
      // Unassigned has no folder to edit or view, so its restricted state offers no button.
      const f = view.kind === 'folder' ? folderById(view.id) : null;
      return clear(content, emptyState({illustration:'shared-folder', title:'You do not have permissions to this shared folder', actions:!f ? null : f.permissions.edit
        ? button('Edit shared folder', {icon:'pencil-square', onClick:() => editFolder(f, 'details')})
        : f.permissions.view_access ? button('View access', {icon:'users', onClick:() => editFolder(f, 'access')}) : null}));
    }
    const list = rows();
    if (!list.length) {
      const addable = !['trash', 'unassigned'].includes(view.kind) && (view.kind !== 'folder' || !folderById(view.id).my_access?.read_only);
      const add = addable ? (org.enabled ? button('Add item', {icon:'plus', onClick:() => addItem(MODEL_TYPE[view.type] || 'login')})
        : withReason(button('Add item', {icon:'plus'}), 'Organization is suspended')) : null;
      return clear(content, emptyState({illustration:'search', title:'There are no items to list.', actions:add}));
    }
    const selectable = r => r.kind === 'folder' ? (r.folder.permissions.edit || r.folder.permissions.delete) : r.kind === 'item';
    const selection = {selected, selectable, max:500, onChange:next => { selected = next; selection.selected = next; table.update(list); drawBulk(list); }};
    const table = dataTable({columns:columns(), rows:list, rowKey:r => r.kind + ':' + r.id, label:'Shared folders', sort,
      onSort:key => { sort = {key, direction:sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'}; drawTable(); }, selection,
      onContextMenu:(r, event) => {
        if (event.shiftKey && event.ctrlKey) return;
        if (r.kind === 'folder') folderMenu(null, r.folder, {at:{x:event.clientX, y:event.clientY}});
        if (r.kind === 'item') itemMenu(null, r.item, {x:event.clientX, y:event.clientY});
      }});
    clear(content, h('section', {class:'table-card'}, h('div', {class:'table-scroll'}, table.el)));
    drawBulk(list);
  }

  /* ----- folders ----- */
  const editFolder = (f, tab) => openCollectionDialog({orgId:org.id, collection:f, tab, context, onSaved:reload});
  async function addFolder(parent) {
    if (org.plan === 'free' && collections.length >= org.abilities.max_collections) {
      const owner = org.me.role === 'owner', count = org.abilities.max_collections;
      const choice = await simpleDialog({title:'Upgrade organization', type:'info', text:owner
        ? `Free organizations may have up to ${count} shared folders. Upgrade to a paid plan to add more shared folders.`
        : `Free organizations may have up to ${count} shared folders. Contact your organization owner to upgrade.`,
      buttons:owner ? [{label:'Upgrade', value:'upgrade', variant:'primary'}, {label:'Cancel', value:null}] : [{label:'Ok', value:null, variant:'primary'}]});
      if (choice === 'upgrade') go(b + '/billing/subscription', {query:{upgrade:'true'}});
      return;
    }
    openCollectionDialog({orgId:org.id, parent:parent && parent.permissions.edit ? parent.name : null, context, onSaved:reload});
  }
  async function deleteFolder(f, viewing) {
    if (!f.permissions.delete) return errorToast(new Error(DENIED));
    if (!await confirm({title:f.name, text:'Are you sure you want to delete this shared folder?'})) return;
    try {
      const result = await write('keyhollow.collection.delete', {organization_id:org.id, id:f.id});
      toast(result.message);
      const parent = collections.find(c => c.name === f.parent);
      if (viewing) go(b + '/vault', {query:parent ? {sharedFolderId:parent.id} : {}}); else reload();
    } catch (error) { errorToast(error); }
  }
  function folderMenu(anchor, f, {viewing = false, at} = {}) {
    const p = f.permissions;
    const entries = [p.edit && {label:'Edit info', icon:'pencil-square', onSelect:() => editFolder(f, 'details')},
      p.edit && {label:'Edit access', icon:'users', onSelect:() => editFolder(f, 'access')},
      !p.edit && p.view_access && {label:'View info', icon:'pencil-square', onSelect:() => editFolder(f, 'details')},
      !p.edit && p.view_access && {label:'View access', icon:'users', onSelect:() => editFolder(f, 'access')},
      p.delete && {label:'Delete', icon:'trash', danger:true, onSelect:() => deleteFolder(f, viewing)}].filter(Boolean);
    if (entries.length) openMenu(anchor, entries, {label:viewing ? 'Edit shared folder' : 'Options', align:viewing ? 'start' : 'end', at});
  }

  /* ----- items ----- */
  function openItem(id, action) { setQuery({itemId:id, action}, {replace:false}); }
  const changed = () => reload();
  async function syncDialog(q) {
    const id = q.itemId || q.cipherId, action = ['view', 'edit', 'clone'].includes(q.action) ? q.action : 'view';
    if (!id) { if (dialog) { const d = dialog; dialog = null; d.close({quiet:true}); } return; }
    if (dialog && dialog.id === id) { if (dialog.action !== action) dialog.setAction(action); return; }
    if (dialog) { const d = dialog; dialog = null; d.close({quiet:true}); }
    const opened = await openItemDialog({id, action, context, admin:true, onChanged:changed, onRoute:(mode, itemId) => {
      if (destroyed) return;
      if (!mode) { dialog = null; setQuery({itemId:null, action:null}); return; }
      setQuery({itemId, action:mode});
    }});
    if (destroyed) { opened?.close({quiet:true}); return; }
    if (opened) dialog = opened;
    else setQuery({itemId:null, action:null});
  }
  // The events dialog opens once for each viewEvents value, however often the query changes meanwhile.
  let eventsFor = null;
  async function viewEvents(q) {
    if (q.viewEvents === eventsFor) return;
    eventsFor = q.viewEvents || null;
    if (!q.viewEvents) return;
    try {
      const {item} = await read('keyhollow.item.get', {id:q.viewEvents});
      if (item.organization_id !== org.id || !org.abilities.event_logs) throw new Error();
      openEntityEvents({ctx:{...ctx, query:q}, subtitle:item.name, filter:{item_id:item.id}});
    } catch {
      errorToast(new Error('Unknown item, you may need to request permission to access this item.'));
      setQuery({viewEvents:null});
    }
  }
  async function addItem(type) {
    await openAddItem({type, defaults:{organization_id:org.id, collection_ids:view.kind === 'folder' ? [view.id] : []}, context, admin:true, onChanged:changed, onRoute:() => {}});
  }
  async function withReprompt(list) {
    const locked = list.find(i => i.reprompt);
    if (!locked) return undefined;
    return askMasterPassword(p => read('keyhollow.item.get', {id:locked.id, master_password:p}));
  }
  async function copyField(i, path, label, password) {
    try {
      const {value} = await write('keyhollow.item.copy', {id:i.id, field:path, ...(password !== undefined ? {master_password:password} : {})}, {fresh:true});
      await copyToClipboard(value, label);
    } catch (error) { errorToast(error); }
  }
  async function copyMenu(anchor, i) {
    try {
      const password = await withReprompt([i]);
      if (password === null) return;
      const {item} = await read('keyhollow.item.get', {id:i.id, ...(password !== undefined ? {master_password:password} : {})});
      const has = path => item.hidden_fields.includes(path), d = item.identity;
      const options = {
        login:[['Copy username', 'login.username', 'Username', !!item.login?.username], ['Copy password', 'login.password', 'Password', has('login.password') && item.permissions.view_password],
          ['Copy verification code', 'login.totp_code', 'Verification code', !!item.totp_code]],
        card:[['Copy number', 'card.number', 'Number', has('card.number')], ['Copy security code', 'card.code', 'Security code', has('card.code')]],
        identity:[['Copy username', 'identity.username', 'Username', !!d?.username], ['Copy email', 'identity.email', 'Email', !!d?.email],
          ['Copy phone', 'identity.phone', 'Phone', !!d?.phone], ['Copy address', 'identity.address', 'Address', !!(d?.address1 || d?.city || d?.country)]],
        note:[['Copy note', 'notes', 'Note', !!item.notes]],
        ssh_key:[['Copy private key', 'ssh_key.private_key', 'Private key', true], ['Copy public key', 'ssh_key.public_key', 'Public key', true],
          ['Copy fingerprint', 'ssh_key.fingerprint', 'Fingerprint', true]]}[i.type].filter(o => o[3]);
      if (!options.length) return toast('No details to copy', {variant:'info'});
      if (options.length === 1) return copyField(i, options[0][1], options[0][2], password);
      openMenu(anchor, options.map(([label, path, field]) => ({label, onSelect:() => copyField(i, path, field, password)})), {label:'Copy'});
    } catch (error) { errorToast(error); }
  }
  async function itemMenu(anchor, row, at) {
    let item;
    try { ({item} = await read('keyhollow.item.get', {id:row.id})); } catch (error) { return errorToast(error); }
    const p = item.permissions, deleted = !!item.deleted_at;
    const run = async fn => {
      try {
        const password = await withReprompt([row]);
        if (password === null) return;
        await fn(password);
      } catch (error) { errorToast(error); }
    };
    const pw = password => (password !== undefined ? {master_password:password} : {});
    const entries = [
      !deleted && p.edit && {label:'Edit', icon:'pencil-square', onSelect:() => openItem(row.id, 'edit')},
      !deleted && (p.edit || item.attachments.length) && {label:'Attachments', icon:'paperclip', onSelect:() => run(async password => {
        if (org.plan === 'free') return upgradeOrganization(org.id);
        const fresh = password !== undefined ? (await read('keyhollow.item.get', {id:row.id, master_password:password})).item : item;
        openAttachments({item:fresh, password, context, onChanged:changed});
      })},
      !deleted && p.clone && {label:'Clone', icon:'copy', onSelect:() => openItem(row.id, 'clone')},
      !deleted && p.assign && {label:'Add to shared folder', icon:'shared-folder', onSelect:() => run(async password => {
        if (await openAssign({items:[item], context, password})) changed();
      })},
      org.abilities.event_logs && org.areas.find(a => a.area === 'event_logs')?.access === 'allowed' &&
        {label:'Event logs', icon:'file-text', onSelect:() => openEntityEvents({ctx, subtitle:item.name, filter:{item_id:item.id}})},
      deleted && p.restore && {label:'Restore', icon:'undo', onSelect:() => run(async password => {
        await write('keyhollow.item.restore', {id:row.id, ...pw(password)});
        toast('Item restored');
        changed();
      })},
      {divider:true},
      p.delete && {label:deleted ? 'Permanently delete' : 'Delete', icon:'trash', danger:true, onSelect:() => run(async password => {
        if (!await confirm({title:deleted ? 'Permanently delete item' : 'Delete item', text:deleted ? 'Are you sure you want to permanently delete this item?' : 'Do you really want to send to the trash?'})) return;
        await write(deleted ? 'keyhollow.item.delete_permanently' : 'keyhollow.item.delete', {id:row.id, ...pw(password)});
        toast(deleted ? 'Item permanently deleted' : 'Item sent to trash');
        changed();
      })}].filter(Boolean);
    while (entries.at(-1)?.divider) entries.pop();
    if (entries.length) openMenu(anchor, entries, {label:'More options', at});
  }

  /* ----- the bulk bar (inventory 2.9 and 3.5) ----- */
  function drawBulk(list) {
    const chosen = list.filter(r => selected.has(r.kind + ':' + r.id));
    bulkBar.hidden = !chosen.length;
    if (!chosen.length) return clear(bulkBar);
    const chosenItems = chosen.filter(r => r.kind === 'item').map(r => r.item), chosenFolders = chosen.filter(r => r.kind === 'folder').map(r => r.folder);
    const trash = view.kind === 'trash';
    const actions = [
      chosenItems.length && !chosenItems.some(i => i.archived_at) && {label:'Add to shared folder', icon:'shared-folder', run:async () => {
        const password = await withReprompt(chosenItems);
        if (password === null) return;
        if (await openAssign({items:chosenItems, context, password})) changed();
      }},
      chosenFolders.length && {label:'Edit access', icon:'users', run:() => chosenFolders.every(f => f.permissions.edit) ? assignAccess(chosenFolders) : errorToast(new Error(DENIED))},
      trash && chosenItems.length && !chosenFolders.length && {label:'Restore', icon:'undo', run:() => bulkItems('restore', chosenItems)},
      chosenFolders.every(f => f.permissions.delete) && {label:trash ? 'Permanently delete' : 'Delete', icon:'trash', run:() => bulkDelete(chosenItems, chosenFolders)}].filter(Boolean);
    const shown = actions.length > 3 ? actions.slice(0, 2) : actions, more = actions.length > 3 ? actions.slice(2) : [];
    clear(bulkBar, h('span', {class:'count'}, h('strong', {}, chosen.length), ' selected'),
      button('Clear', {icon:'clear', onClick:() => { selected = new Set(); drawTable(); }}),
      actions.length ? shown.map(a => button(a.label, {icon:a.icon, onClick:a.run})) : h('span', {class:'none'}, 'No actions available'),
      more.length ? iconButton('ellipsis-v', 'Additional actions', {onClick:event => openMenu(event.currentTarget, more.map(a => ({label:a.label, icon:a.icon, onSelect:a.run})),
        {label:'Additional actions'})}) : null);
  }
  async function bulkItems(action, list) {
    const password = await withReprompt(list);
    if (password === null) return;
    try {
      await write('keyhollow.items.bulk', {action, ids:list.map(i => i.id), ...(password !== undefined ? {master_password:password} : {})});
      toast(action === 'restore' ? (list.length === 1 ? 'Item restored' : 'Items restored') : '');
      changed();
    } catch (error) { errorToast(error); }
  }
  async function bulkDelete(list, folders) {
    const trash = view.kind === 'trash', n = list.length, f = folders.length;
    const [title, text] = n && f ? ['Delete selection', 'The selected items and shared folders will be permanently deleted.']
      : f === 1 ? ['Delete shared folder', h('span', {}, 'The shared folder ', h('em', {}, folders[0].name), ' will be permanently deleted. The items in the folder won\'t be deleted.')]
      : f ? [`Delete ${f} shared folders`, 'These shared folders will be permanently deleted. The items in the folders won\'t be deleted.']
      : trash ? [n === 1 ? 'Delete item permanently' : `Delete ${n} items permanently`, n === 1 ? 'You will not be able to recover this item.' : 'You will not be able to recover these items.']
      : [n === 1 ? 'Delete item' : `Delete ${n} items`, n === 1 ? 'This item will be sent to your trash. After 30 days there, it will be permanently deleted.' : 'These items will be sent to your trash. After 30 days there, they will be permanently deleted.'];
    const ok = await simpleDialog({title, text, type:'danger', buttons:[{label:'Delete', value:true, variant:'danger'}, {label:'Cancel', value:false}]});
    if (!ok) return;
    const password = await withReprompt(list);
    if (password === null) return;
    try {
      if (n) {
        await write('keyhollow.items.bulk', {action:trash ? 'delete_permanently' : 'delete', ids:list.map(i => i.id), ...(password !== undefined ? {master_password:password} : {})});
        toast(trash ? (n === 1 ? 'Item permanently deleted' : 'Items permanently deleted') : (n === 1 ? 'Item sent to trash' : 'Items sent to trash'));
      }
      if (f) {
        for (const folder of folders) await write('keyhollow.collection.delete', {organization_id:org.id, id:folder.id});
        toast(f === 1 ? 'Shared folder deleted' : 'Shared folders deleted');
      }
    } catch (error) { errorToast(error); }
    changed();
  }
  async function assignAccess(folders) {
    let members, groups;
    try {
      [members, groups] = await Promise.all([read('keyhollow.members.list', {organization_id:org.id}).then(r => r.members),
        groupsOn ? read('keyhollow.groups.list', {organization_id:org.id}).then(r => r.groups) : []]);
    } catch (error) { return errorToast(error); }
    const options = [...groups.map(g => ({key:'g:' + g.id, label:g.name, icon:'users', group:true})),
      ...members.map(m => ({key:'m:' + m.id, label:m.name || m.email, sub:m.name ? m.email : null, icon:'user', badge:m.status === 'invited' ? 'Invited' : null}))];
    const keyOf = a => a.group_id ? 'g:' + a.group_id : 'm:' + a.member_id;
    const signature = f => JSON.stringify((f.access || []).map(a => [keyOf(a), a.level]).sort());
    // Several folders start from their access only when every one has exactly the same.
    const same = folders.every(f => signature(f) === signature(folders[0]));
    const start = same ? (folders[0].access || []).map(a => ({...options.find(o => o.key === keyOf(a)), level:a.level})).filter(r => r.key) : [];
    const selector = accessSelector({options, rows:start, permission:true, selectLabel:groupsOn ? 'Select groups and members' : 'Select members',
      columns:[groupsOn ? 'Group/Member' : 'Member', 'Permission'], emptyText:groupsOn ? 'No members or groups added' : 'No members added',
      hint:groupsOn ? 'Permissions set for a member will replace permissions set by that member\'s group.' : null,
      order:(a, b2) => (a.group ? 0 : 1) - (b2.group ? 0 : 1) || a.label.localeCompare(b2.label, 'en', {sensitivity:'base'})});
    const save = button('Save', {variant:'primary', onClick:async event => {
      const entries = selector.rows().map(r => ({member_id:r.key.startsWith('m:') ? r.key.slice(2) : null, group_id:r.key.startsWith('g:') ? r.key.slice(2) : null, level:r.level}));
      await busy(event.currentTarget, async () => {
        try {
          for (const f of folders) await write('keyhollow.collection.update', {organization_id:org.id, id:f.id, access:entries});
          toast(folders.length === 1 ? 'Shared folder edited' : 'Shared folders edited');
          d.close();
          changed();
        } catch (error) { errorToast(error); }
      });
    }});
    const d = openDialog({title:'Assign access', subtitle:folders.length + (folders.length === 1 ? ' Shared folder' : ' Shared folders'), size:'large', body:selector.el,
      footer:[save, button('Cancel', {onClick:() => d.close()})]});
  }

  await reload();
  await syncDialog(query);
  await viewEvents(query);
  return {
    async update(next) {
      const before = viewKey(query);
      query = next.query;
      ctx = {...ctx, ...next, shell:ctx.shell, data:ctx.data, organization:ctx.organization};
      if (viewKey(next.query) !== before) { sort = {key:'permission', direction:'desc'}; await reload(); }
      await syncDialog(next.query);
      await viewEvents(next.query);
    },
    destroy() { destroyed = true; closeMenu(); if (dialog) { const d = dialog; dialog = null; d.close({quiet:true}); } }
  };
}

export const ADMIN_VAULT_ROUTES = [{path:'/organizations/:organizationId/vault', layout:'admin', title:'Vaults', page:adminVaultPage}];
