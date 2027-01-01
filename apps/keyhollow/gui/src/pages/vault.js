/*
 * The vault pages: All items, My vault, an organization's vault, a shared folder,
 * a folder, Archive and Trash (one page with the chips above one full-width table),
 * plus the Shared folders list and the My folders list. The item dialog opens over
 * any of them from the URL's itemId and action.
 *
 *   VAULT_ROUTES   the routes, in the inventory's route map.
 *   loadVaultContext(ctx)  reads keyhollow.folders.list and keyhollow.collections.list for
 *     each organization; returns the context object the item dialog takes.
 *   openFolderDialog, deleteFolders, openCollectionDialog, deleteCollection
 *     the folder and shared folder dialogs, for other pages that offer them.
 *
 * Filters, sort and search are kept in the URL under "vault." as the web vault writes
 * them; the visible columns ("Customize") are kept only for this page load, because
 * Keyhollow keeps nothing in browser storage.
 */
import {h, clear, withReason} from '../core/dom.js';
import {icon} from '../core/icons.js';
import {read, write} from '../core/api.js';
import {go, href, setQuery} from '../core/router.js';
import {count} from '../core/format.js';
import {button, iconButton, busy, vaultTile, upgradeChip, copyToClipboard} from '../components/controls.js';
import {openDialog, confirm, simpleDialog} from '../components/dialog.js';
import {openMenu, closeMenu} from '../components/menu.js';
import {dataTable} from '../components/table.js';
import {searchBox, toggleChip, selectChip, multiChip, appliedChip} from '../components/filters.js';
import {formField, textBox, selectBox, switchCard, MESSAGES} from '../components/forms.js';
import {emptyState} from '../components/empty.js';
import {toast, errorToast} from '../components/toast.js';
import {askMasterPassword} from '../components/reprompt.js';
import {premiumRequired, upgradeOrganization, needsUpgrade} from '../components/upgrade.js';
import {orgVault} from '../shell.js';
import {TYPE, itemIcon, loadSiteIcons, openItemDialog, openAddItem, openAssign, openAttachments} from './item.js';

const TYPE_CODES = {login:'1', note:'2', card:'3', identity:'4', ssh_key:'5'};
const TYPE_ORDER = ['login', 'card', 'identity', 'note', 'ssh_key'];
const TYPE_FILTER = {login:'Login', card:'Card', identity:'Identity', note:'Secure note', ssh_key:'SSH key'};
const SORTS = {name:'name', vault:'vault', sharedFolders:'shared_folders', myFolders:'my_folders'};
// Columns hidden with "Customize your view", for this page load only.
const hiddenColumns = new Set();
const last = name => String(name || '').split('/').pop();
const depthOf = name => String(name || '').split('/').length - 1;
const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'});

export async function loadVaultContext(ctx) {
  const {data} = ctx;
  const [{folders}, ...lists] = await Promise.all([read('keyhollow.folders.list'),
    ...data.organizations.map(o => read('keyhollow.collections.list', {organization_id:o.id}))]);
  const collections = {}, canCreate = {};
  data.organizations.forEach((o, i) => { collections[o.id] = lists[i].collections; canCreate[o.id] = lists[i].can_create; });
  await loadSiteIcons();
  // refresh draws the page and the side navigation again, which lists the pinned shared folders.
  return {account:data.account, preferences:data.preferences, premium:data.premium, organizations:data.organizations, folders, collections, canCreate, refresh:ctx.refresh};
}

/* ---------------- scopes ---------------- */

function resolveScope(kind, ctx, context) {
  const {organizations, folders, collections} = context, several = organizations.length > 0, p = ctx.params;
  const personal = {kind:'personal', color:context.account.avatar_color};
  const base = {kind, columns:{vault:several, shared:several, folder:true}, orgs:organizations, defaults:{}, canAdd:true};
  if (kind === 'all') {
    if (!several) return {...base, kind:'my_vault', title:'My vault', tile:vaultTile(personal), args:{scope:'my_vault'}, columns:{vault:false, shared:false, folder:true}, orgs:[]};
    return {...base, title:'All items', tile:vaultTile({kind:'all'}), args:{scope:'all'}};
  }
  if (kind === 'my_vault') {
    if (!several) return {redirect:'/vault'};
    return {...base, title:'My vault', tile:vaultTile(personal), args:{scope:'my_vault'}, columns:{vault:false, shared:false, folder:true}, orgs:[]};
  }
  if (kind === 'archive') return {...base, title:'Archive', args:{scope:'archive'}, canAdd:false};
  if (kind === 'trash') return {...base, title:'Trash', args:{scope:'trash'}, canAdd:false};
  if (kind === 'my_items') return {redirect:'/vault/' + p.vaultId};
  if (kind === 'organization' || kind === 'shared_folder') {
    const org = organizations.find(o => o.id === p.vaultId);
    if (!org) return {redirect:'/vault'};
    const orgScope = {...base, org, orgs:[org], columns:{vault:false, shared:true, folder:true}, defaults:{organization_id:org.id}};
    if (kind === 'organization') return {...orgScope, title:'All vault items', tile:vaultTile(orgVault(org)), args:{scope:'organization', organization_id:org.id}};
    const collection = (collections[org.id] || []).find(c => c.id === p.collectionId);
    if (!collection) return {redirect:'/vault/' + org.id};
    const ancestors = [];
    for (let parent = collection.parent; parent; parent = (collections[org.id].find(c => c.name === parent)?.parent ?? null)) {
      const found = collections[org.id].find(c => c.name === parent);
      if (found) ancestors.unshift(found); else break;
    }
    return {...orgScope, collection, title:collection.display_name, defaults:{organization_id:org.id, collection_ids:[collection.id]},
      args:{scope:'shared_folder', collection_id:collection.id},
      breadcrumbs:[{label:org.name, href:href('/vault/' + org.id), tile:vaultTile(orgVault(org), {size:'xs'})},
        {label:'Shared folders', href:href('/vault/' + org.id + '/shared-folders'), icon:'shared-folder'},
        ...ancestors.map(c => ({label:c.display_name, href:href('/vault/' + org.id + '/shared-folders/' + c.id), icon:'shared-folder'})),
        {label:collection.display_name}]};
  }
  if (kind === 'folder') {
    const folder = folders.find(f => f.id === p.folderId);
    if (!folder) return {redirect:'/folders'};
    const ancestors = [];
    for (let parent = folder.parent_id; parent; parent = folders.find(f => f.id === parent)?.parent_id) {
      const found = folders.find(f => f.id === parent);
      if (found) ancestors.unshift(found); else break;
    }
    return {...base, folder, title:folder.display_name, columns:{vault:several, shared:several, folder:false}, defaults:{folder_id:folder.id},
      args:{scope:'folder', folder_id:folder.id},
      breadcrumbs:[{label:'My folders', href:href('/folders'), icon:'folder'},
        ...ancestors.map(f => ({label:f.display_name, href:href('/folders/' + f.id), icon:'folder'})), {label:folder.display_name}]};
  }
  return {redirect:'/vault'};
}

function readFilters(query) {
  const list = key => String(query[key] || '').split(',').filter(Boolean);
  return {type:Object.keys(TYPE_CODES).find(t => TYPE_CODES[t] === query['vault.type']) || '', favorites:query['vault.favorites'] === 'true',
    vaults:list('vault.vault'), shared:list('vault.sharedFolder'), folders:list('vault.folder'),
    sort:SORTS[query['vault.sort']] ? query['vault.sort'] : 'name', direction:query['vault.direction'] === 'desc' ? 'desc' : 'asc', search:query['vault.search'] || ''};
}
const filterKey = query => JSON.stringify(Object.entries(query).filter(([k]) => k.startsWith('vault.')).sort());
const matches = (row, f, skip) => (skip === 'type' || !f.type || row.type === f.type) && (skip === 'favorites' || !f.favorites || row.favorite) &&
  (skip === 'vaults' || !f.vaults.length || f.vaults.includes(row.organization_id ?? 'my_vault')) &&
  (skip === 'shared' || !f.shared.length || f.shared.some(c => row.collection_ids.includes(c))) &&
  (skip === 'folders' || !f.folders.length || f.folders.includes(row.folder_id ?? 'none'));
const chipsActive = f => !!(f.type || f.favorites || f.vaults.length || f.shared.length || f.folders.length);

/* ---------------- the vault page ---------------- */

function vaultPage(kind) {
  return async ctx => {
    let context = await loadVaultContext(ctx);
    const scope = resolveScope(kind, ctx, context);
    if (scope.redirect) return go(scope.redirect, {replace:true});
    const {shell} = ctx;
    let query = ctx.query, filters = readFilters(query), rows = [], baseRows = [], dialog = null, destroyed = false;
    const selection = {selected:new Set(), max:500, onChange:next => { selection.selected = next; table.update(rows); drawBulk(); }};
    shell.fill(true);
    shell.header({title:scope.title, tile:scope.tile, breadcrumbs:scope.breadcrumbs, titleMenu:titleMenu()});

    function titleMenu() {
      if (scope.collection) return iconButton('angle-down', 'Options for ' + scope.collection.display_name, {onClick:event =>
        collectionMenu(event.currentTarget, scope.org, scope.collection, context, {onChanged:() => ctx.refresh(), viewing:true})});
      if (scope.folder) return iconButton('angle-down', 'Options', {onClick:event => openMenu(event.currentTarget, [
        {label:'Edit', icon:'pencil-square', onSelect:() => openFolderDialog({folder:scope.folder, context, onSaved:() => ctx.refresh()})},
        {label:'Delete', icon:'trash', danger:true, onSelect:async () => { if (await deleteFolders([scope.folder])) go('/folders'); }}], {label:'Options', align:'start'})});
      return null;
    }

    // The toolbar: search and the page buttons, then the chips, Clear all and the count.
    const search = searchBox({value:filters.search, onInput:value => setQuery({'vault.search':value || null})});
    const customize = button('Customize', {icon:'grid', onClick:() => customizeDialog(scope, () => drawTable())});
    const importButton = scope.canAdd ? button('Import', {icon:'download', onClick:() => go('/tools/import', {query:{organizationId:scope.org?.id, collectionId:scope.collection?.id}})}) : null;
    const addButton = scope.canAdd ? button('Add', {variant:'primary', icon:'plus', onClick:event => newMenu(event.currentTarget, {withFolders:true})}) : null;
    addButton?.setAttribute('aria-haspopup', 'menu');
    const filtersButton = h('button', {type:'button', class:'button filters-button', onclick:() => filtersDialog()}, icon('sliders'), h('span', {}, 'Filters'));
    const countNode = h('span', {class:'toolbar-count', 'aria-live':'polite'});
    const clearAll = button('Clear all', {icon:'clear', variant:'ghost', small:true, className:'clear-all', onClick:() => setQuery(clearedFilters())});
    const chips = buildChips(() => filters);
    const chipRow = h('div', {class:'toolbar-row chips-row', role:'group', 'aria-label':'Filters'}, filtersButton, chips.nodes, clearAll, countNode);
    const applied = h('div', {class:'applied-filters', 'aria-label':'Applied filters'});
    const tableSlot = h('div', {class:'table-scroll'});
    const card = h('section', {class:'table-card', 'aria-label':scope.title + ' items'},
      h('div', {class:'toolbar-row'}, search.el, h('div', {class:'toolbar-buttons'}, customize, importButton, addButton)), chipRow, applied, tableSlot);
    const gridSlot = h('div', {});
    const archiveNotice = scope.kind === 'archive' && !context.premium ? h('div', {class:'callout'}, icon('info'), h('div', {},
      h('p', {class:'callout-title'}, 'Your Premium subscription ended'),
      h('p', {}, 'To regain access to your archive, restart your Premium subscription. If you edit details for an archived item before restarting, it\'ll be moved back into your vault. ',
        h('a', {href:href('/settings/subscription/premium')}, 'Restart Premium')))) : null;
    const bulkBar = h('div', {class:'bulk-bar', role:'toolbar', 'aria-label':'Bulk actions', hidden:true});
    shell.body.append(archiveNotice || '', gridSlot, card, bulkBar);
    let table = null;

    function clearedFilters() { return {'vault.type':null, 'vault.favorites':null, 'vault.vault':null, 'vault.sharedFolder':null, 'vault.folder':null}; }
    function buildChips(get) {
      const set = patch => setQuery(patch);
      const type = selectChip({label:'Type', options:[], value:'', onChange:value => set({'vault.type':value ? TYPE_CODES[value] : null})});
      const favorites = toggleChip({label:'Favorites', icon:'star', onChange:on => set({'vault.favorites':on ? 'true' : null})});
      const vaults = multiChip({label:'Vault', options:[], onChange:list => set({'vault.vault':list.join(',') || null})});
      const shared = multiChip({label:'Shared folders', options:[], onChange:list => set({'vault.sharedFolder':list.join(',') || null})});
      const folderChip = multiChip({label:'My folders', options:[], onChange:list => set({'vault.folder':list.join(',') || null})});
      const parts = {type, favorites, vaults, shared, folderChip};
      const nodes = [type.el, h('span', {class:'chip-divider', 'aria-hidden':'true'}), favorites.el, scope.columns.vault && vaults.el, scope.orgs.length && shared.el,
        scope.kind !== 'folder' && folderChip.el].filter(Boolean);
      return {nodes, parts, update() {
        const f = get();
        const countFor = (skip, extra) => baseRows.filter(r => matches(r, f, skip) && extra(r)).length;
        type.update({value:f.type, options:TYPE_ORDER.filter(t => baseRows.some(r => r.type === t)).map(t => ({value:t, label:TYPE_FILTER[t], icon:TYPE[t].icon,
          count:countFor('type', r => r.type === t)}))});
        favorites.update({active:f.favorites, disabledReason:baseRows.some(r => r.favorite) ? null : 'Mark items as favorites to filter them here.'});
        vaults.update({value:f.vaults, options:[{value:'my_vault', label:'My vault', icon:'user', count:countFor('vaults', r => !r.organization_id)},
          ...context.organizations.filter(o => o.enabled).map(o => ({value:o.id, label:o.name, icon:['free', 'families'].includes(o.plan) ? 'family' : 'business',
            count:countFor('vaults', r => r.organization_id === o.id)}))]});
        const allShared = scope.orgs.flatMap(o => (context.collections[o.id] || []).map(c => ({...c, org:o})));
        shared.update({value:f.shared, disabledReason:!baseRows.some(r => r.organization_id) || !allShared.length ? 'Add items to a shared folder to filter here.' : null,
          options:allShared.sort((a, b) => byName(a.org, b.org) || byName(a, b)).map(c => ({value:c.id, label:c.display_name, depth:depthOf(c.name), icon:'shared-folder',
            group:allShared.length > 10 ? c.org.name : null, count:countFor('shared', r => r.collection_ids.includes(c.id))}))});
        folderChip.update({value:f.folders, disabledReason:context.folders.length ? null : 'Add folders to items to filter them here.',
          options:[{value:'none', label:'No folder', count:countFor('folders', r => !r.folder_id)},
            ...context.folders.map(fo => ({value:fo.id, label:fo.display_name, depth:depthOf(fo.name), icon:'folder', count:countFor('folders', r => r.folder_id === fo.id)}))]});
      }};
    }

    function filtersDialog() {
      const local = buildChips(() => filters);
      local.update();
      const stack = h('div', {class:'filters-stack'}, local.nodes.filter(n => !n.classList.contains('chip-divider')));
      const unsubscribe = () => { const i = extraChips.indexOf(local); if (i >= 0) extraChips.splice(i, 1); };
      extraChips.push(local);
      const d = openDialog({title:'Filters', size:'small', body:stack, onClose:unsubscribe,
        footer:[button('Done', {variant:'primary', onClick:() => d.close()}), button('Clear all', {icon:'clear', onClick:() => setQuery(clearedFilters())})]});
    }
    const extraChips = [];

    function columns() {
      const show = key => scope.columns[key] && !hiddenColumns.has(key);
      const cols = [{key:'name', label:'Name', sortable:true, className:'col-name', render:nameCell}];
      if (show('vault')) cols.push({key:'vault', label:'Vault', sortable:true, className:'col-vault', render:r => h('span', {class:'vault-cell'},
        r.organization_id ? vaultTile(orgVault(context.organizations.find(o => o.id === r.organization_id) || {plan:'free'}), {size:'xs'}) :
          vaultTile({kind:'personal', color:context.account.avatar_color}, {size:'xs'}), h('span', {}, r.vault_name))});
      if (show('shared')) cols.push({key:'sharedFolders', label:'Shared folders', sortable:true, className:'col-shared', render:r => r.collection_ids.length
        ? h('div', {class:'chip-list'}, r.collection_ids.map((id, i) => h('button', {type:'button', class:'folder-chip', title:r.collection_names[i],
          onclick:() => setQuery({'vault.sharedFolder':id})}, icon('shared-folder'), h('span', {}, last(r.collection_names[i])))))
        : h('span', {class:'dash'}, h('span', {'aria-hidden':'true'}, '—'), h('span', {class:'sr-only'}, 'No shared folder'))});
      if (show('folder')) cols.push({key:'myFolders', label:'My folders', sortable:true, className:'col-folder', render:r => r.folder_id
        ? h('button', {type:'button', class:'folder-chip', title:r.folder_name, onclick:() => setQuery({'vault.folder':r.folder_id})}, icon('folder'), h('span', {}, last(r.folder_name)))
        : h('span', {class:'dash'}, h('span', {'aria-hidden':'true'}, '—'), h('span', {class:'sr-only'}, 'No folder'))});
      cols.push({key:'options', label:'Options', className:'col-options', align:'end', render:optionsCell});
      return cols;
    }
    function nameCell(r) {
      const marks = [r.organization_id && icon('business', {label:'Organization'}), r.has_attachments && icon('paperclip', {label:'Attachments'}),
        r.favorite && icon('star', {label:'Favorite', filled:true, className:'fav'})].filter(Boolean);
      return h('div', {class:'name-cell'}, itemIcon(r, context), h('div', {class:'name-text'},
        h('div', {class:'name-line'}, h('button', {type:'button', class:'item-name', title:'Edit item - ' + r.name, onclick:() => openItem(r.id, 'view')}, r.name),
          marks.length ? h('span', {class:'marks'}, marks) : null),
        r.subtitle && h('span', {class:'item-sub'}, r.subtitle)));
    }
    function optionsCell(r) {
      const quick = [];
      if (r.type === 'login' && r.uri && /^(https?:\/\/)?[a-z0-9.-]+\.[a-z]{2,}/i.test(r.uri)) {
        quick.push(iconButton('external-link', 'Launch website', {className:'quick', onClick:() => window.open(/^https?:/i.test(r.uri) ? r.uri : 'http://' + r.uri, '_blank', 'noopener,noreferrer')}));
      }
      if (context.preferences.quick_copy && ['login', 'card'].includes(r.type)) {
        const each = r.type === 'login' ? [['user', 'Copy username', 'login.username', 'Username'], ['key', 'Copy password', 'login.password', 'Password'],
          ['clock', 'Copy verification code', 'login.totp_code', 'Verification code']] : [['hashtag', 'Copy number', 'card.number', 'Number'], ['key', 'Copy security code', 'card.code', 'Security code']];
        for (const [glyph, label, path, field] of each) quick.push(iconButton(glyph, label, {className:'quick', onClick:() => copyField(r, path, field)}));
      } else quick.push(iconButton('clone', 'Copy', {className:'quick', onClick:event => copyMenu(event.currentTarget, r)}));
      return h('div', {class:'options-cell'}, quick, iconButton('ellipsis-v', 'Options for ' + r.name, {onClick:event => rowMenu(event.currentTarget, r)}));
    }

    function drawTable() {
      const cols = columns();
      table = dataTable({columns:cols, rows, label:scope.title, sort:{key:filters.sort, direction:filters.direction},
        onSort:key => setQuery({'vault.sort':key, 'vault.direction':filters.sort === key && filters.direction === 'asc' ? 'desc' : 'asc'}),
        selection, onOpen:r => openItem(r.id, 'view'), onContextMenu:(r, event) => rowMenu(null, r, {x:event.clientX, y:event.clientY})});
      clear(tableSlot, rows.length ? table.el : emptyFor());
      chips.update();
      for (const extra of extraChips) extra.update();
      countNode.textContent = rows.length + ' items';
      clearAll.hidden = !chipsActive(filters);
      clear(filtersButton, icon('sliders'), h('span', {}, 'Filters'), chipsActive(filters) ? h('span', {class:'berry'},
        [filters.type, filters.favorites].filter(Boolean).length + filters.vaults.length + filters.shared.length + filters.folders.length) : null);
      drawApplied();
      drawBulk();
    }
    function drawApplied() {
      const list = [];
      if (filters.type) list.push(appliedChip(TYPE_FILTER[filters.type], () => setQuery({'vault.type':null})));
      if (filters.favorites) list.push(appliedChip('Favorites', () => setQuery({'vault.favorites':null})));
      for (const [key, values, label] of [['vault.vault', filters.vaults, v => v === 'my_vault' ? 'My vault' : context.organizations.find(o => o.id === v)?.name],
        ['vault.sharedFolder', filters.shared, v => last(Object.values(context.collections).flat().find(c => c.id === v)?.name)],
        ['vault.folder', filters.folders, v => v === 'none' ? 'No folder' : last(context.folders.find(f => f.id === v)?.name)]]) {
        for (const v of values) list.push(appliedChip(label(v) || v, () => setQuery({[key]:values.filter(x => x !== v).join(',') || null})));
      }
      clear(applied, list);
    }
    function emptyFor() {
      if (filters.search) return emptyState({illustration:'search', title:`No items match "${filters.search}"`,
        actions:button('Clear search', {icon:'clear', onClick:() => { search.input.value = ''; setQuery({'vault.search':null}); }})});
      if (chipsActive(filters)) return emptyState({illustration:'search', title:'No items match selected filters', actions:button('Clear all', {icon:'clear', onClick:() => setQuery(clearedFilters())})});
      const add = scope.canAdd ? button('Add', {variant:'primary', icon:'plus', onClick:event => newMenu(event.currentTarget, {withFolders:false})}) : null;
      const text = 'Add logins, IDs, cards, and other items to get started.';
      if (scope.kind === 'trash') return emptyState({illustration:'trash', title:'No items in trash', text:'Items you delete will appear here and be permanently deleted after 30 days.'});
      if (scope.kind === 'archive') return emptyState({illustration:'archive', title:'No items in archive', text:'Archived items will appear here and will be excluded from general search results and autofill suggestions.'});
      if (scope.collection) return emptyState({illustration:'business', title:'No items in ' + scope.collection.display_name,
        text:`Add items to this shared folder, then give access to other ${scope.org.name} members.`, actions:add});
      if (scope.kind === 'organization') return emptyState({illustration:'business', title:'No items in ' + scope.org.name, text, actions:add});
      if (scope.folder) return emptyState({illustration:'folder', title:'No items in ' + scope.folder.display_name,
        text:'Add items to this folder. You’ll be able to quickly access them using vault filters.', actions:add});
      if (scope.kind === 'my_vault') return emptyState({title:'No items in My vault', text, actions:add});
      return emptyState({title:'Your vaults are empty', text, actions:add});
    }

    function drawGrid() {
      let children = [], noun, title;
      if (scope.folder) {
        children = context.folders.filter(f => f.parent_id === scope.folder.id).map(f => ({name:f.display_name, href:href('/folders/' + f.id), icon:'folder',
          nested:f.nested_folders, items:f.items}));
        noun = ['folder', 'folders', 'nested folder', 'nested folders']; title = 'Folders in ' + scope.folder.display_name;
      } else if (scope.collection) {
        const all = context.collections[scope.org.id] || [];
        children = all.filter(c => c.parent === scope.collection.name).map(c => ({name:c.display_name, href:href('/vault/' + scope.org.id + '/shared-folders/' + c.id),
          icon:'shared-folder', nested:all.filter(x => x.parent === c.name).length, items:c.items}));
        noun = ['shared folder', 'shared folders', 'nested shared folder', 'nested shared folders']; title = 'Shared folders in ' + scope.collection.display_name;
      }
      if (!children.length) return clear(gridSlot);
      clear(gridSlot, cardGrid(title, children, noun));
    }

    async function reload({withContext = false} = {}) {
      if (withContext) context = await loadVaultContext(ctx);
      filters = readFilters(query);
      const baseArgs = {...scope.args, ...(filters.search ? {search:filters.search} : {}), sort:SORTS[filters.sort], direction:filters.direction};
      const chipArgs = {...(filters.type ? {type:filters.type} : {}), ...(filters.favorites ? {favorites:true} : {}), ...(filters.vaults.length ? {vaults:filters.vaults} : {}),
        ...(filters.shared.length ? {collection_ids:filters.shared} : {}), ...(filters.folders.length ? {folder_ids:filters.folders} : {})};
      const [base, filtered] = await Promise.all([read('keyhollow.items.list', baseArgs),
        Object.keys(chipArgs).length ? read('keyhollow.items.list', {...baseArgs, ...chipArgs}) : null]);
      if (destroyed) return;
      baseRows = base.items;
      rows = filtered ? filtered.items : base.items;
      const visible = new Set(rows.map(r => r.id));
      selection.selected = new Set([...selection.selected].filter(id => visible.has(id)));
      if (search.input.value !== filters.search && document.activeElement !== search.input) search.input.value = filters.search;
      drawGrid();
      drawTable();
    }
    const changed = () => reload({withContext:true}).catch(errorToast);

    /* ----- the item dialog, kept in step with the URL ----- */
    function openItem(id, action) { setQuery({itemId:id, action}, {replace:false}); }
    function routeFromDialog(mode, id) {
      if (destroyed) return;
      if (!mode) { dialog = null; setQuery({itemId:null, action:null}); return; }
      setQuery({itemId:id, action:mode});
    }
    async function syncDialog(q) {
      const id = q.itemId || q.cipherId, action = ['view', 'edit', 'clone'].includes(q.action) ? q.action : 'view';
      if (!id) { if (dialog) { const d = dialog; dialog = null; d.close({quiet:true}); } return; }
      if (dialog && dialog.id === id) { if (dialog.action !== action) dialog.setAction(action); return; }
      if (dialog) { const d = dialog; dialog = null; d.close({quiet:true}); }
      const opened = await openItemDialog({id, action, context, onChanged:changed, onRoute:routeFromDialog});
      if (destroyed) { opened?.close({quiet:true}); return; }
      if (opened) dialog = opened;
    }

    /* ----- menus ----- */
    function newMenu(anchor, {withFolders}) {
      const createIn = scope.org ? [scope.org] : scope.kind === 'all' ? context.organizations.filter(o => context.canCreate[o.id]) : [];
      const sharedEntry = withFolders && (scope.kind === 'all' || scope.org) && createIn.some(o => context.canCreate[o.id]);
      openMenu(anchor, [
        ...TYPE_ORDER.map(type => ({label:TYPE[type].label, icon:TYPE[type].icon, onSelect:() => addItem(type)})),
        withFolders && {divider:true},
        withFolders && {label:'Folder', icon:'folder', onSelect:() => openFolderDialog({parentId:scope.folder?.id, context, onSaved:changed})},
        sharedEntry && {label:'Shared folder', icon:'shared-folder', onSelect:() => openCollectionDialog({orgId:scope.org?.id, parent:scope.collection?.name || null,
          context, onSaved:changed})}
      ], {label:'Add', align:'end'});
    }
    async function addItem(type) {
      const handle = await openAddItem({type, defaults:scope.defaults, context, onChanged:changed, onRoute:(mode, id) => {
        if (destroyed) return;
        if (!mode) { if (dialog === stub) routeFromDialog(null); return; }
        stub.id = id; stub.action = mode; dialog = stub;
        setQuery({itemId:id, action:mode}, {replace:false});
      }});
      const stub = {id:null, action:'view', close:({quiet = false} = {}) => { handle.quiet = quiet; handle.dialog.close(); }, setAction:() => {}};
    }
    async function withReprompt(items) {
      const locked = items.find(i => i.reprompt);
      if (!locked) return undefined;
      return askMasterPassword(p => read('keyhollow.item.get', {id:locked.id, master_password:p}));
    }
    async function copyField(r, path, label, password) {
      try {
        if (password === undefined && r.reprompt) { password = await withReprompt([r]); if (password === null) return; }
        const {value} = await write('keyhollow.item.copy', {id:r.id, field:path, ...(password !== undefined ? {master_password:password} : {})}, {fresh:true});
        await copyToClipboard(value, label);
      } catch (error) { if (needsUpgrade(error)) premiumRequired(error.message); else errorToast(error); }
    }
    async function copyMenu(anchor, r) {
      try {
        let password;
        if (r.reprompt) { password = await withReprompt([r]); if (password === null) return; }
        const {item} = await read('keyhollow.item.get', {id:r.id, ...(password !== undefined ? {master_password:password} : {})});
        const has = path => item.hidden_fields.includes(path);
        const i = item.identity;
        const options = {
          login:[['Copy username', 'login.username', 'Username', !!item.login?.username], ['Copy password', 'login.password', 'Password', has('login.password') && item.permissions.view_password],
            ['Copy verification code', 'login.totp_code', 'Verification code', !!item.totp_code]],
          card:[['Copy number', 'card.number', 'Number', has('card.number')], ['Copy security code', 'card.code', 'Security code', has('card.code')]],
          identity:[['Copy username', 'identity.username', 'Username', !!i?.username], ['Copy email', 'identity.email', 'Email', !!i?.email],
            ['Copy phone', 'identity.phone', 'Phone', !!i?.phone], ['Copy address', 'identity.address', 'Address', !!(i?.address1 || i?.city || i?.country)]],
          note:[['Copy note', 'notes', 'Note', !!item.notes]],
          ssh_key:[['Copy private key', 'ssh_key.private_key', 'Private key', true], ['Copy public key', 'ssh_key.public_key', 'Public key', true],
            ['Copy fingerprint', 'ssh_key.fingerprint', 'Fingerprint', true]]
        }[r.type].filter(o => o[3]);
        if (!options.length) return toast('No details to copy', {variant:'info'});
        if (options.length === 1 && r.type !== 'ssh_key') return copyField(r, options[0][1], options[0][2], password);
        openMenu(anchor, options.map(([label, path, field]) => ({label, onSelect:() => copyField(r, path, field, password)})), {label:'Copy'});
      } catch (error) { errorToast(error); }
    }
    async function rowMenu(anchor, r, at) {
      let item;
      try { ({item} = await read('keyhollow.item.get', {id:r.id})); } catch (error) { return errorToast(error); }
      const p = item.permissions, deleted = !!item.deleted_at, archived = !!item.archived_at, premium = !!context.premium;
      const canWriteShared = context.organizations.some(o => (context.collections[o.id] || []).some(c => c.my_access && !c.my_access.read_only));
      const run = async (fn, items = [r]) => {
        try {
          const password = await withReprompt(items);
          if (password === null) return;
          await fn(password);
        } catch (error) { if (needsUpgrade(error)) premiumRequired(error.message); else errorToast(error); }
      };
      const tool = async (name, args, password) => {
        const result = await write(name, {...args, ...(password !== undefined ? {master_password:password} : {})});
        toast(result.message || 'Done');
        await changed();
      };
      const entries = [
        !deleted && (!archived || premium) && {label:item.favorite ? 'Unfavorite' : 'Favorite', icon:'star', filled:item.favorite, onSelect:() => run(async password => {
          await write('keyhollow.item.update', {id:r.id, favorite:!item.favorite, ...(password !== undefined ? {master_password:password} : {})});
          toast(item.favorite ? 'Item removed from favorites' : 'Item added to favorites');
          await changed();
        })},
        !deleted && p.edit && {label:'Edit', icon:'pencil-square', onSelect:() => openItem(r.id, 'edit')},
        !deleted && (!archived || premium) && (p.edit || item.attachments.length) && {label:'Attachments', icon:'paperclip', onSelect:() => run(async password => {
          if (!item.organization_id && !premium) return premiumRequired();
          const org = context.organizations.find(o => o.id === item.organization_id);
          if (org?.plan === 'free') return upgradeOrganization(org.id);
          const fresh = password !== undefined ? (await read('keyhollow.item.get', {id:r.id, master_password:password})).item : item;
          openAttachments({item:fresh, password, context, onChanged:changed});
        })},
        !deleted && p.clone && (!archived || premium) && {label:'Clone', icon:'copy', onSelect:() => openItem(r.id, 'clone')},
        !deleted && context.organizations.length && canWriteShared && {label:'Add to shared folder', icon:'shared-folder', onSelect:() => run(async password => {
          if (await openAssign({items:[item], context, password})) await changed();
        })},
        !deleted && !archived && (premium ? {label:'Archive', icon:'archive', onSelect:() => run(async password => {
          if (!await confirm({title:'Archive item', text:'Once archived, this item will be excluded from search results and autofill suggestions.', accept:'Archive', cancel:'Cancel', type:'info'})) return;
          await tool('keyhollow.item.archive', {id:r.id}, password);
        })} : {label:'Archive', icon:'archive', chip:upgradeChip(), onSelect:() => premiumRequired()}),
        !deleted && archived && {label:'Unarchive', icon:'undo', onSelect:() => tool('keyhollow.item.unarchive', {id:r.id}).catch(errorToast)},
        deleted && p.restore && {label:'Restore', icon:'undo', onSelect:() => run(password => tool('keyhollow.item.restore', {id:r.id}, password))},
        {divider:true},
        !deleted && p.delete && {label:'Delete', icon:'trash', danger:true, onSelect:() => run(async password => {
          if (!await confirm({title:'Delete item', text:'Do you really want to send to the trash?'})) return;
          await tool('keyhollow.item.delete', {id:r.id}, password);
        })},
        deleted && p.delete && {label:'Permanently delete', icon:'trash', danger:true, onSelect:() => run(async password => {
          if (!await confirm({title:'Permanently delete item', text:'Are you sure you want to permanently delete this item?'})) return;
          await tool('keyhollow.item.delete_permanently', {id:r.id}, password);
        })}
      ].filter(Boolean);
      while (entries.at(-1)?.divider) entries.pop();
      if (!entries.length) return;
      openMenu(anchor, entries, {label:'Options for ' + r.name, at});
    }

    /* ----- the bulk action bar ----- */
    function drawBulk() {
      const chosen = rows.filter(r => selection.selected.has(r.id));
      bulkBar.hidden = chosen.length === 0;
      if (!chosen.length) return clear(bulkBar);
      const inTrash = scope.kind === 'trash', anyArchived = chosen.some(r => r.archived_at), allArchived = chosen.every(r => r.archived_at);
      const orgIds = new Set(chosen.map(r => r.organization_id).filter(Boolean));
      const canWriteShared = context.organizations.some(o => (context.collections[o.id] || []).some(c => c.my_access && !c.my_access.read_only));
      const actions = [
        !inTrash && {label:'Add to folder', icon:'folder', run:() => bulkMove(chosen)},
        !inTrash && !anyArchived && context.organizations.length && orgIds.size <= 1 && canWriteShared && {label:'Add to shared folder', icon:'shared-folder', run:() => bulkAssign(chosen)},
        !inTrash && !anyArchived && context.premium && {label:'Archive', icon:'archive', run:() => bulkRun('archive', chosen)},
        !inTrash && allArchived && {label:'Unarchive', icon:'unarchive', run:() => bulkRun('unarchive', chosen)},
        inTrash && {label:'Restore', icon:'undo', run:() => bulkRun('restore', chosen)},
        {label:inTrash ? 'Permanently delete' : 'Delete', icon:'trash', run:() => bulkRun(inTrash ? 'delete_permanently' : 'delete', chosen)}
      ].filter(Boolean);
      const shown = actions.length > 3 ? actions.slice(0, 2) : actions, more = actions.length > 3 ? actions.slice(2) : [];
      clear(bulkBar, h('span', {class:'count'}, h('strong', {}, chosen.length), ' selected'),
        button('Clear', {icon:'clear', onClick:() => selection.onChange(new Set())}),
        shown.map(a => button(a.label, {icon:a.icon, onClick:a.run})),
        more.length ? iconButton('ellipsis-v', 'Additional actions', {onClick:event => openMenu(event.currentTarget, more.map(a => ({label:a.label, icon:a.icon, onSelect:a.run})),
          {label:'Additional actions'})}) : null);
    }
    async function bulkPassword(chosen) {
      const password = await withReprompt(chosen);
      return password;
    }
    async function bulkRun(action, chosen) {
      try {
        const password = await bulkPassword(chosen);
        if (password === null) return;
        const n = chosen.length;
        if (action === 'archive' && !await confirm({title:n > 1 ? `Archive ${n} items` : 'Archive item', type:'info', accept:'Archive', cancel:'Cancel',
          text:n > 1 ? 'Once archived, these items will be excluded from search results and autofill suggestions.' : 'Once archived, this item will be excluded from search results and autofill suggestions.'})) return;
        if (action === 'delete' && !await confirm({title:n > 1 ? `Delete ${n} items` : 'Delete item', danger:true, accept:'Delete', cancel:'Cancel',
          text:n > 1 ? 'These items will be sent to your trash. After 30 days there, they will be permanently deleted.' : 'This item will be sent to your trash. After 30 days there, it will be permanently deleted.'})) return;
        if (action === 'delete_permanently' && !await confirm({title:n > 1 ? `Delete ${n} items permanently` : 'Delete item permanently', danger:true, accept:'Delete', cancel:'Cancel',
          text:n > 1 ? 'You will not be able to recover these items.' : 'You will not be able to recover this item.'})) return;
        const result = await write('keyhollow.items.bulk', {action, ids:chosen.map(r => r.id), ...(password !== undefined ? {master_password:password} : {})});
        toast(result.message);
        selection.selected = new Set();
        await changed();
      } catch (error) { if (needsUpgrade(error)) premiumRequired(error.message); else errorToast(error); }
    }
    async function bulkMove(chosen) {
      const password = await bulkPassword(chosen);
      if (password === null) return;
      const folderIds = [...new Set(chosen.map(r => r.folder_id || ''))];
      const shared = folderIds.length === 1 ? folderIds[0] : null;
      const choice = selectBox({options:[{value:'__', label:'Select folder', disabled:true}, ...context.folders.map(f => ({value:f.id, label:f.name, disabled:f.id === shared})),
        {value:'', label:'No folder', disabled:shared === ''}], value:'__'});
      const save = button('Save', {variant:'primary', disabled:true, onClick:async event => {
        await busy(event.currentTarget, async () => {
          try {
            const result = await write('keyhollow.items.bulk', {action:'move', ids:chosen.map(r => r.id), folder_id:choice.select.value || null,
              ...(password !== undefined ? {master_password:password} : {})});
            toast(result.message);
            d.close();
            selection.selected = new Set();
            await changed();
          } catch (error) { errorToast(error); }
        });
      }});
      choice.select.addEventListener('change', () => { save.disabled = choice.select.value === '__' || chosen.every(r => (r.folder_id || '') === choice.select.value); });
      const d = openDialog({title:'Add to folder', size:'small', body:formField({label:'My folder', control:choice.box}).el,
        footer:[save, button('Cancel', {onClick:() => d.close()})]});
    }
    async function bulkAssign(chosen) {
      try {
        const password = await bulkPassword(chosen);
        if (password === null) return;
        if (await openAssign({items:chosen, context, password})) { selection.selected = new Set(); await changed(); }
      } catch (error) { errorToast(error); }
    }

    await reload();
    await syncDialog(query);
    return {
      async update(next) {
        const before = filterKey(query);
        query = next.query;
        ctx = {...ctx, ...next, shell:ctx.shell, data:ctx.data};
        if (filterKey(next.query) !== before) await reload();
        await syncDialog(next.query);
      },
      destroy() { destroyed = true; closeMenu(); if (dialog) { const d = dialog; dialog = null; d.close({quiet:true}); } }
    };
  };
}

function cardGrid(title, children, [one, many, nestedOne, nestedMany]) {
  let open = true;
  const grid = h('div', {class:'card-grid'}, children.map(c => h('a', {class:'folder-card', href:c.href},
    h('span', {class:'tile tile-folder', 'aria-hidden':'true'}, icon(c.icon)),
    h('span', {class:'card-text'}, h('strong', {}, c.name), c.nested ? h('small', {}, c.nested === 1 ? '1 ' + nestedOne : c.nested + ' ' + nestedMany) : null),
    h('span', {class:'card-count'}, count(c.items, 'item', 'items')), icon('angle-right'))));
  const head = h('button', {type:'button', class:'card-grid-head', 'aria-expanded':'true', onclick:() => {
    open = !open; grid.hidden = !open; head.setAttribute('aria-expanded', String(open));
  }}, icon('angle-down'), h('span', {}, title), h('span', {class:'count'}, h('strong', {}, children.length), ' ', children.length === 1 ? one : many));
  return h('section', {class:'card-grid-section'}, head, grid);
}

/* ---------------- folder dialogs ---------------- */

export function openFolderDialog({folder = null, parentId = null, context, onSaved}) {
  const name = textBox({value:folder ? folder.display_name : ''});
  const nameField = formField({label:'Folder name', required:true, control:name.box});
  const excluded = folder ? new Set([folder.id, ...context.folders.filter(f => f.name.startsWith(folder.name + '/')).map(f => f.id)]) : new Set();
  const parent = selectBox({options:[{value:'', label:'None'}, ...context.folders.filter(f => !excluded.has(f.id)).map(f => ({value:f.id, label:f.name}))],
    value:folder ? folder.parent_id || '' : parentId || ''});
  const save = button('Save', {variant:'primary', type:'submit'});
  const form = h('form', {novalidate:true, id:'folder-form', onsubmit:async event => {
    event.preventDefault();
    const value = name.input.value.trim();
    if (!value) return nameField.setError('Enter a name.');
    if (value.includes('/')) return nameField.setError('/ is not allowed in folder names. Remove the /.');
    nameField.clearError();
    await busy(save, async () => {
      try {
        const result = folder ? await write('keyhollow.folder.update', {id:folder.id, name:value, parent_id:parent.select.value || null})
          : await write('keyhollow.folder.create', {name:value, parent_id:parent.select.value || null});
        toast(result.message);
        d.close();
        onSaved?.(result.folder);
      } catch (error) { errorToast(error); }
    });
  }}, nameField.el, formField({label:'Nest folder under', control:parent.box}).el);
  save.setAttribute('form', 'folder-form');
  const d = openDialog({title:folder ? 'Edit folder' : 'Add folder', size:'small', body:form, footer:[save, button('Cancel', {onClick:() => d.close()})]});
  return d;
}

export async function deleteFolders(folders, onDeleted) {
  const one = folders.length === 1;
  const ok = await simpleDialog({title:one ? 'Delete folder' : `Delete ${folders.length} folders`, type:'danger',
    text:one ? h('span', {}, 'When you delete the ', h('em', {}, folders[0].display_name), ' folder, it will be removed from every item it\'s been applied to. The items themselves won\'t be deleted.')
      : 'When you delete these folders, they will be removed from every item they\'ve been applied to. The items themselves won\'t be deleted.',
    buttons:[{label:'Delete', value:true, variant:'danger'}, {label:'Cancel', value:false}]});
  if (!ok) return false;
  try {
    for (const f of folders) await write('keyhollow.folder.delete', {id:f.id});
    toast(one ? 'Folder deleted' : 'Folders deleted');
    onDeleted?.();
    return true;
  } catch (error) { errorToast(error); onDeleted?.(); return false; }
}

/* ---------------- shared folder dialogs ---------------- */

const LEVEL_LABELS = [['view_hidden', 'View items, hidden passwords'], ['view', 'View items'], ['edit_hidden', 'Edit items, hidden passwords'], ['edit', 'Edit items'], ['manage', 'Manage']];
const permissionLabel = c => !c.my_access ? (c.permissions.edit ? 'Manage' : '—') : c.my_access.manage ? 'Manage' :
  c.my_access.read_only ? (c.my_access.hide_passwords ? 'View items, hidden passwords' : 'View items') : (c.my_access.hide_passwords ? 'Edit items, hidden passwords' : 'Edit items');

export async function openCollectionDialog({orgId = null, collection = null, parent = null, tab = 'details', context, onSaved}) {
  const editing = !!collection, readOnly = editing && !collection.permissions.edit;
  const orgs = orgId ? context.organizations.filter(o => o.id === orgId) : context.organizations.filter(o => context.canCreate[o.id]);
  let organization = orgId || orgs[0]?.id;
  const name = textBox({value:collection?.display_name || '', disabled:readOnly});
  const nameField = formField({label:'Name', required:true, control:name.box});
  const orgChoice = selectBox({options:orgs.map(o => ({value:o.id, label:o.name})), value:organization});
  const parentSlot = h('div', {});
  let parentChoice;
  const drawParent = () => {
    const list = (context.collections[organization] || []).filter(c => !collection || (c.id !== collection.id && !c.name.startsWith(collection.name + '/')));
    const current = collection ? collection.parent : parent;
    const options = [{value:'', label:'No shared folder'}, ...list.map(c => ({value:c.name, label:c.name}))];
    if (current && !list.some(c => c.name === current)) options.push({value:current, label:current + ' (Deleted)', disabled:true});
    parentChoice = selectBox({options, value:current || '', disabled:readOnly});
    clear(parentSlot, formField({label:'Nest shared folder under', control:parentChoice.box}).el);
  };
  drawParent();
  orgChoice.select.addEventListener('change', () => { organization = orgChoice.select.value; drawParent(); drawAccess(); });

  // Access: the members and groups the account holder may see, with a permission each.
  let entries = (collection?.access || []).map(a => ({member_id:a.member_id, group_id:a.group_id, name:a.name, level:a.level}));
  let people = null;
  const accessSlot = h('div', {});
  async function loadPeople() {
    const org = context.organizations.find(o => o.id === organization);
    const [members, groups] = await Promise.all([read('keyhollow.members.list', {organization_id:organization}).catch(() => null),
      org && ['teams', 'enterprise'].includes(org.plan) ? read('keyhollow.groups.list', {organization_id:organization}).catch(() => null) : null]);
    people = [...(groups?.groups || []).map(g => ({key:'g:' + g.id, group_id:g.id, member_id:null, name:g.name, group:true})),
      ...(members?.members || []).filter(m => m.status !== 'revoked').map(m => ({key:'m:' + m.id, member_id:m.id, group_id:null, name:m.name || m.email}))];
    if (!editing && !entries.length) {
      const me = members?.members.find(m => m.me);
      if (me) entries = [{member_id:me.id, group_id:null, name:me.name || me.email, level:'manage'}];
    }
    drawAccess();
  }
  function drawAccess() {
    const groups = people?.some(p => p.group);
    const keyOf = e => e.group_id ? 'g:' + e.group_id : 'm:' + e.member_id;
    const available = (people || []).filter(p => !entries.some(e => keyOf(e) === p.key));
    const who = selectBox({options:[{value:'', label:groups ? 'Select groups and members' : 'Select members'}, ...available.map(p => ({value:p.key, label:p.name}))], disabled:readOnly || !people});
    const level = selectBox({options:LEVEL_LABELS.map(([value, label]) => ({value, label})), value:'view', disabled:readOnly});
    const add = button('Add', {disabled:readOnly || !people, onClick:() => {
      const p = people.find(x => x.key === who.select.value);
      if (!p) return;
      entries.push({member_id:p.member_id, group_id:p.group_id, name:p.name, level:level.select.value});
      drawAccess();
    }});
    clear(accessSlot,
      h('p', {class:'page-note'}, groups ? 'Grant groups or members access to this shared folder.' : 'Grant members access to this shared folder.'),
      h('div', {class:'field-row access-add'}, formField({label:groups ? 'Select groups and members' : 'Select members', control:who.box,
        hint:'Permissions set for a member will replace permissions set by that member\'s group.'}).el, formField({label:'Permission', control:level.box}).el),
      h('div', {class:'form-gap'}, add),
      h('div', {class:'access-list', role:'table', 'aria-label':groups ? 'Group/Member' : 'Member'}, entries.length ? entries.map((e, i) => {
        const choice = selectBox({options:LEVEL_LABELS.map(([value, label]) => ({value, label})), value:e.level, disabled:readOnly, onChange:() => { e.level = choice.select.value; }});
        return h('div', {class:'access-row', role:'row'}, icon(e.group_id ? 'users' : 'user'), h('span', {class:'grow'}, e.name), choice.box,
          iconButton('close', 'Remove ' + e.name, {disabled:readOnly, onClick:() => { entries.splice(i, 1); drawAccess(); }}));
      }) : h('p', {class:'access-row muted'}, groups ? 'No members or groups added' : 'No members added')));
  }
  drawAccess();
  loadPeople();

  const details = h('div', {role:'tabpanel'}, nameField.el, !orgId && !editing && orgs.length > 1 ? formField({label:'Organization', control:orgChoice.box}).el : null, parentSlot,
    collection?.external_id ? formField({label:'External ID', control:textBox({value:collection.external_id, readonly:true}).box,
      hint:'External ID is an unencrypted reference used by the Bitwarden Directory Connector and API.'}).el : null);
  const access = h('div', {role:'tabpanel', hidden:true}, accessSlot);
  const tabs = h('div', {class:'tabs', role:'tablist'});
  const tabButton = (key, label, panel) => h('button', {type:'button', role:'tab', 'aria-selected':String(key === tab), onclick:() => select(key)}, label);
  function select(key) {
    tab = key;
    details.hidden = key !== 'details'; access.hidden = key !== 'access';
    tabs.querySelectorAll('[role=tab]').forEach((b, i) => b.setAttribute('aria-selected', String((i === 0) === (key === 'details'))));
  }
  tabs.append(tabButton('details', 'Details'), tabButton('access', readOnly ? 'View access' : 'Edit access'));
  select(tab);
  const save = button('Save', {variant:'primary', disabled:readOnly, onClick:async event => {
    const value = name.input.value.trim();
    if (!value) { select('details'); nameField.setError(MESSAGES.required); return toast('A field on the \'Details\' tab requires your attention.', {variant:'error', title:'An error has occurred.'}); }
    if (value.includes('/')) { select('details'); return nameField.setError('The following characters are not allowed: /'); }
    nameField.clearError();
    const args = {organization_id:organization, name:value, parent:parentChoice.select.value || null,
      ...(people || editing ? {access:entries.map(e => ({member_id:e.member_id, group_id:e.group_id, level:e.level}))} : {})};
    await busy(event.currentTarget, async () => {
      try {
        const result = editing ? await write('keyhollow.collection.update', {...args, id:collection.id}) : await write('keyhollow.collection.create', args);
        toast(result.message);
        d.close();
        onSaved?.(result.collection);
      } catch (error) { if (needsUpgrade(error)) upgradeOrganization(organization); else errorToast(error); }
    });
  }});
  const d = openDialog({title:editing ? (readOnly ? 'View shared folder' : 'Edit shared folder') : 'Add shared folder', subtitle:editing ? collection.display_name : null,
    size:'large', body:[tabs, details, access],
    footer:[save, button('Cancel', {onClick:() => d.close()}), editing && collection.permissions.delete ? h('div', {class:'end'},
      iconButton('trash', 'Delete', {danger:true, onClick:async () => { if (await deleteCollection(organization, collection, context)) { d.close(); onSaved?.(null); } }})) : null]});
  return d;
}

export async function deleteCollection(orgId, collection) {
  const ok = await simpleDialog({title:'Delete shared folder', type:'danger',
    text:h('span', {}, 'The shared folder ', h('em', {}, collection.display_name), ' will be permanently deleted. The items in the folder won\'t be deleted.'),
    buttons:[{label:'Delete', value:true, variant:'danger'}, {label:'Cancel', value:false}]});
  if (!ok) return false;
  try {
    await write('keyhollow.collection.delete', {organization_id:orgId, id:collection.id});
    toast('Shared folder deleted');
    return true;
  } catch (error) { errorToast(error); return false; }
}

function collectionMenu(anchor, org, collection, context, {onChanged, viewing}) {
  openMenu(anchor, [
    {label:collection.pinned ? 'Unpin from sidebar' : 'Pin to sidebar', icon:'pin', onSelect:() => pinCollection(org.id, collection, context)},
    collection.permissions.edit && {label:'Edit info', icon:'pencil-square', onSelect:() => openCollectionDialog({orgId:org.id, collection, context, onSaved:onChanged})},
    collection.permissions.edit && {label:'Edit access', icon:'users', onSelect:() => openCollectionDialog({orgId:org.id, collection, tab:'access', context, onSaved:onChanged})},
    collection.permissions.delete && {label:'Delete', icon:'trash', danger:true, onSelect:async () => {
      if (!await deleteCollection(org.id, collection)) return;
      if (viewing) go('/vault/' + org.id + '/shared-folders'); else onChanged();
    }}
  ].filter(Boolean), {label:'Options for ' + collection.display_name, align:viewing ? 'start' : 'end'});
}

// "Pin to sidebar" and "Unpin from sidebar". The pins are kept in the account's own state, so
// they last across page loads and show in the side navigation under the organization.
export async function pinCollection(orgId, collection, context) {
  try {
    const result = await write('keyhollow.collection.pin', {organization_id:orgId, id:collection.id, pinned:!collection.pinned});
    toast(result.message);
    context.refresh();
  } catch (error) { errorToast(error); }
}

/* ---------------- the Shared folders list and the My folders list ---------------- */

// The frame of the two list pages: a search box, page buttons, optional chips, a
// sortable table read whole and the bulk action bar.
function listFrame(ctx, {label, toolbarButtons, chips = [], onSearch, columns, emptyFor, selectable, bulkActions, sortValue}) {
  ctx.shell.fill(true);
  let currentRows = [], sort = {key:'name', direction:'asc'}, searching = false;
  const selection = {selected:new Set(), selectable, onChange:next => { selection.selected = next; drawTable(); }};
  const search = searchBox({onInput:value => onSearch(value)});
  const countNode = h('span', {class:'toolbar-count'});
  const tableSlot = h('div', {class:'table-scroll'});
  const bulkBar = h('div', {class:'bulk-bar', role:'toolbar', 'aria-label':'Bulk actions', hidden:true});
  const chipRow = chips.length ? h('div', {class:'toolbar-row chips-row'}, chips.map(c => c.el), countNode) : null;
  ctx.shell.body.append(h('section', {class:'table-card', 'aria-label':label},
    h('div', {class:'toolbar-row'}, search.el, h('div', {class:'toolbar-buttons'}, toolbarButtons), chipRow ? null : countNode), chipRow, tableSlot), bulkBar);
  function drawTable() {
    const rows = sortRows(currentRows, sort, sortValue);
    const table = dataTable({columns, rows, label, selection:selectable ? selection : null, sort,
      onSort:key => { sort = {key, direction:sort.key === key && sort.direction === 'asc' ? 'desc' : 'asc'}; drawTable(); }});
    countNode.textContent = rows.length + ' items';
    clear(tableSlot, rows.length ? table.el : emptyFor(searching));
    const chosen = rows.filter(r => selection.selected.has(r.id));
    bulkBar.hidden = !chosen.length;
    clear(bulkBar, chosen.length ? [h('span', {class:'count'}, h('strong', {}, chosen.length), ' selected'),
      button('Clear', {icon:'clear', onClick:() => selection.onChange(new Set())}), bulkActions(chosen)] : []);
  }
  return {search, draw(rows, options) {
    currentRows = rows;
    searching = options.searching;
    selection.selected = new Set([...selection.selected].filter(id => rows.some(r => r.id === id)));
    drawTable();
  }, clearSelection() { selection.selected = new Set(); }};
}

function sortRows(rows, sort, value) {
  const sign = sort.direction === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = value(a, sort.key), y = value(b, sort.key);
    return sign * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'en', {sensitivity:'base'})) || byName(a, b);
  });
}

async function sharedFoldersPage(ctx) {
  const context = await loadVaultContext(ctx);
  const org = context.organizations.find(o => o.id === ctx.params.vaultId);
  if (!org) return go('/vault', {replace:true});
  ctx.shell.header({breadcrumbs:[{label:org.name, href:href('/vault/' + org.id), tile:vaultTile(orgVault(org), {size:'xs'})}, {label:'Shared folders'}]});
  let term = '', permissionFilter = [], all = context.collections[org.id] || [];
  const refresh = async () => {
    const result = await read('keyhollow.collections.list', {organization_id:org.id, ...(term ? {search:term} : {})});
    all = result.collections;
    if (!term) context.collections[org.id] = result.collections;
    draw();
  };
  const nested = c => all.filter(x => x.parent === c.name).length;
  // The Pinned chip lists only the shared folders the account pinned.
  let pinnedOnly = false;
  const pinnedButton = h('button', {type:'button', 'aria-pressed':'false', onclick:() => {
    pinnedOnly = !pinnedOnly;
    pinnedButton.setAttribute('aria-pressed', String(pinnedOnly));
    pinned.classList.toggle('active', pinnedOnly);
    draw();
  }}, icon('pin'), h('span', {class:'chip-text'}, 'Pinned'));
  const pinned = h('span', {class:'filter-chip'}, pinnedButton);
  const permissions = multiChip({label:'Permissions', options:[], onChange:list => { permissionFilter = list; draw(); }});
  const addButton = context.canCreate[org.id] ? button('Add', {variant:'primary', icon:'plus', onClick:() => openCollectionDialog({orgId:org.id, context, onSaved:refresh})}) : null;
  const columns = [
    {key:'name', label:'Name', sortable:true, className:'col-name', render:c => h('div', {class:'name-cell'}, h('span', {class:'tile tile-folder', 'aria-hidden':'true'}, icon('shared-folder')),
      h('div', {class:'name-text'}, h('a', {class:'item-name', href:href('/vault/' + org.id + '/shared-folders/' + c.id)}, c.display_name),
        nested(c) ? h('span', {class:'item-sub'}, nested(c) === 1 ? '1 nested shared folder' : nested(c) + ' nested shared folders') : null))},
    {key:'permission', label:'Permissions', sortable:true, className:'col-permission', render:c => permissionLabel(c)},
    {key:'items', label:'Items', sortable:true, className:'col-count', render:c => String(c.items)},
    {key:'options', label:'Options', className:'col-options', align:'end', render:c =>
      iconButton('ellipsis-v', 'Options for ' + c.display_name, {onClick:event => collectionMenu(event.currentTarget, org, c, context, {onChanged:refresh})})}];
  const frame = listFrame(ctx, {label:'Shared folders', toolbarButtons:[addButton], chips:[{el:pinned}, permissions],
    onSearch:value => { term = value.trim(); refresh().catch(errorToast); }, columns,
    sortValue:(c, key) => key === 'items' ? c.items : key === 'permission' ? LEVEL_LABELS.findIndex(l => l[1] === permissionLabel(c)) : c.display_name,
    selectable:c => c.permissions.edit || c.permissions.delete,
    emptyFor:searching => searching ? emptyState({illustration:'search', title:'No matching items', text:'Clear filters or try another search term',
      actions:permissionFilter.length ? button('Clear all', {icon:'clear', onClick:() => { permissionFilter = []; draw(); }}) : null})
      : emptyState({illustration:'shared-folder', title:'No shared folders added', text:'Add a shared folder to securely share vault items with other members.'}),
    bulkActions:chosen => [
      chosen.length === 1 && chosen[0].permissions.edit ? button('Edit access', {icon:'users', onClick:() => openCollectionDialog({orgId:org.id, collection:chosen[0], tab:'access', context, onSaved:refresh})})
        : withReason(button('Edit access', {icon:'users'}), 'Select one shared folder you can edit to change its access here; the Admin Console edits several at once.'),
      chosen.every(c => c.permissions.delete) ? button('Delete', {icon:'trash', onClick:async () => {
        if (chosen.length === 1) { if (await deleteCollection(org.id, chosen[0])) { frame.clearSelection(); refresh(); } return; }
        const ok = await simpleDialog({title:`Delete ${chosen.length} shared folders`, type:'danger', text:'These shared folders will be permanently deleted. The items in the folders won\'t be deleted.',
          buttons:[{label:'Delete', value:true, variant:'danger'}, {label:'Cancel', value:false}]});
        if (!ok) return;
        try { for (const c of chosen) await write('keyhollow.collection.delete', {organization_id:org.id, id:c.id}); toast('Shared folders deleted'); }
        catch (error) { errorToast(error); }
        frame.clearSelection(); refresh();
      }}) : withReason(button('Delete', {icon:'trash'}), 'You cannot delete every selected shared folder.')]});
  function draw() {
    // Top-level folders only, unless searching or listing pins; a folder whose parent is not visible is listed at the top.
    const visible = pinnedOnly ? all.filter(c => c.pinned) : all.filter(c => term || !c.parent || !all.some(x => x.name === c.parent));
    const levels = [...new Set(visible.map(permissionLabel))];
    permissions.update({value:permissionFilter, options:[...LEVEL_LABELS.map(l => l[1]), '—'].filter(l => levels.includes(l))
      .map(l => ({value:l, label:l, count:visible.filter(c => permissionLabel(c) === l).length}))});
    permissions.el.hidden = levels.length < 2;
    frame.draw(visible.filter(c => !permissionFilter.length || permissionFilter.includes(permissionLabel(c))), {searching:!!term || permissionFilter.length > 0 || pinnedOnly});
  }
  draw();
}

async function myFoldersPage(ctx) {
  let context = await loadVaultContext(ctx);
  ctx.shell.header({title:'My folders'});
  let term = '';
  const refresh = async () => { context = await loadVaultContext(ctx); draw(); };
  const columns = [
    {key:'name', label:'Name', sortable:true, className:'col-name', render:f => h('div', {class:'name-cell'}, h('span', {class:'tile tile-folder', 'aria-hidden':'true'}, icon('folder')),
      h('div', {class:'name-text'}, h('a', {class:'item-name', href:href('/folders/' + f.id)}, f.display_name || '—'),
        f.nested_folders ? h('span', {class:'item-sub'}, f.nested_folders === 1 ? '1 nested folder' : f.nested_folders + ' nested folders') : null))},
    {key:'items', label:'Items', sortable:true, className:'col-count', render:f => String(f.items)},
    {key:'options', label:'Options', className:'col-options', align:'end', render:f => h('div', {class:'options-cell'},
      iconButton('pencil-square', 'Edit ' + f.display_name, {onClick:() => openFolderDialog({folder:f, context, onSaved:refresh})}),
      iconButton('trash', 'Delete ' + f.display_name, {danger:true, onClick:() => deleteFolders([f], refresh)}))}];
  const addFolder = () => openFolderDialog({context, onSaved:refresh});
  const frame = listFrame(ctx, {label:'My folders', columns, selectable:() => true, sortValue:(f, key) => key === 'items' ? f.items : f.display_name,
    toolbarButtons:[button('Add folder', {variant:'primary', icon:'plus', onClick:addFolder})],
    onSearch:value => { term = value.trim().toLowerCase(); draw(); },
    emptyFor:searching => searching ? emptyState({illustration:'search', title:`No items match "${term}"`, actions:button('Clear search', {icon:'clear', onClick:() => {
      term = ''; frame.search.input.value = ''; draw(); }})})
      : emptyState({illustration:'folder', title:'You have no folders', text:'Use folders to organize vault items. They\'re just for you. No one else will see or use them.',
        actions:button('Add folder', {variant:'primary', icon:'plus', onClick:addFolder})}),
    bulkActions:chosen => [button('Delete', {icon:'trash', onClick:async () => { if (await deleteFolders(chosen, refresh)) frame.clearSelection(); }})]});
  function draw() {
    // The list shows top-level folders; a search matches each folder's own name at any depth.
    frame.draw(context.folders.filter(f => term ? f.display_name.toLowerCase().includes(term) : !f.parent_id), {searching:!!term});
  }
  draw();
}

function customizeDialog(scope, onChange) {
  const options = [['vault', 'Vault'], ['shared', 'Shared folders'], ['folder', 'My folders']];
  const reset = button('Reset to default', {icon:'refresh', onClick:() => { hiddenColumns.clear(); draw(); onChange(); }});
  const body = h('div', {role:'group', 'aria-label':'Show columns'});
  function draw() {
    clear(body, h('p', {class:'section-header'}, h('h3', {}, 'Show columns')), options.map(([key, label]) => switchCard({label, checked:!hiddenColumns.has(key), onChange:event => {
      if (event.target.checked) hiddenColumns.delete(key); else hiddenColumns.add(key);
      reset.hidden = hiddenColumns.size === 0;
      onChange();
    }}).el));
    reset.hidden = hiddenColumns.size === 0;
  }
  draw();
  const d = openDialog({title:'Customize your view', size:'small', body, footer:[button('Done', {variant:'primary', onClick:() => d.close()}), reset]});
}

export const VAULT_ROUTES = [
  {path:'/vault', layout:'app', title:'Vaults', page:vaultPage('all')},
  {path:'/vault/my-vault', layout:'app', title:'Vaults', page:vaultPage('my_vault')},
  {path:'/vault/archive', layout:'app', title:'Vaults', page:vaultPage('archive')},
  {path:'/vault/trash', layout:'app', title:'Vaults', page:vaultPage('trash')},
  {path:'/vault/:vaultId/my-items', layout:'app', title:'Vaults', page:vaultPage('my_items')},
  {path:'/vault/:vaultId/shared-folders', layout:'app', title:'Shared folders', page:sharedFoldersPage},
  {path:'/vault/:vaultId/shared-folders/:collectionId', layout:'app', title:'Vaults', page:vaultPage('shared_folder')},
  {path:'/vault/:vaultId', layout:'app', title:'Vaults', page:vaultPage('organization')},
  {path:'/folders', layout:'app', title:'My folders', page:myFoldersPage},
  {path:'/folders/:folderId', layout:'app', title:'Vaults', page:vaultPage('folder')}
];
