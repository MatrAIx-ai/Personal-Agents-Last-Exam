'use strict';
// The vault: listing and opening items, showing and copying secrets, the item form,
// clone, trash, archive, shared folders, bulk actions, attachments and URI matching.
const {fail, copy} = require('../domain-utils.cjs');
const {nextId, find} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const crypto = require('../core/crypto.cjs');
const orgEvents = require('../core/org-events.cjs');
const access = require('../core/access.cjs');
const {PLANS, myMember, premiumSource, needPremium, needOrganizationAbility} = require('../core/plans.cjs');
const {needReprompt} = require('../core/user.cjs');
const model = require('../core/items.cjs');
const domains = require('../domains.cjs');
const {policyEnabled} = require('../core/policies.cjs');

const UNKNOWN = 'Unknown item, you may need to request permission to access this item.';
const MAX_SELECTION = 500;
// The centralized organization ownership policy removes My vault as a place to save items.
const OWNERSHIP = 'Due to an Enterprise Policy, you are restricted from saving items to your personal vault.';
const MAX_FILE_BYTES = 524288000;
const SCOPES = ['all', 'my_vault', 'organization', 'shared_folder', 'folder', 'archive', 'trash'];
const SORTS = ['name', 'vault', 'shared_folders', 'my_folders'];

const orgOf = (data, item) => item.organization_id && data.organizations.find(o => o.id === item.organization_id);
const vaultName = (data, item) => item.organization_id ? orgOf(data, item).name : 'My vault';
// A revision of a shared item names the member who made it, since several accounts of the
// seed may edit it; a personal item's revisions are always its owner's.
const actorOf = (data, item) => item.organization_id ? myMember(orgOf(data, item))?.id ?? null : null;
function findVisible(data, id) {
  const item = find(data.items, id, 'Item');
  if (!access.itemAccess(data, item).visible) fail('organization_access_denied', UNKNOWN);
  return item;
}
const needActive = item => { if (item.deleted_at) fail('not_allowed_for_status', 'The item is in the trash. Restore it first.'); };
// Built-in one-time codes need Premium, or an organization plan that has them for its items.
const totpAvailable = (data, item, now) => !!premiumSource(data, now) || (item.organization_id !== null && PLANS[orgOf(data, item).plan].totp);

// A vault table row. uri is a login's first website, which the table uses for the site icon and "Launch website".
function itemRow(data, item) {
  const org = orgOf(data, item), folder = data.folders.find(f => f.id === item.folder_id);
  return {id:item.id, type:item.type, name:item.name, subtitle:model.subtitle(item), uri:item.login?.uris[0]?.uri ?? null,
    organization_id:item.organization_id, vault_name:vaultName(data, item),
    collection_ids:[...item.collection_ids], collection_names:org ? org.collections.filter(c => item.collection_ids.includes(c.id)).map(c => c.name) : [],
    folder_id:item.folder_id, folder_name:folder?.name ?? null, favorite:item.favorite, reprompt:item.reprompt, has_attachments:item.attachments.length > 0,
    created_at:item.created_at, revision_date:item.revision_date, archived_at:item.archived_at, deleted_at:item.deleted_at};
}
function permissions(data, item) {
  const a = access.itemAccess(data, item);
  return {edit:a.edit, view_password:a.view_password, manage:a.manage, delete:a.delete, restore:a.delete,
    clone:item.organization_id === null || a.manage, assign:a.edit && a.view_password};
}
// The one-time code the item dialog shows beside the authenticator key, when built-in codes are available.
function totpView(data, item, now) {
  if (!item.login?.totp || !totpAvailable(data, item, now) || !access.itemAccess(data, item).view_password) return null;
  const code = crypto.totpCode(item.login.totp, now);
  return code ? {code:code.code, period:code.period, remaining_seconds:code.remaining} : null;
}
// The item dialog's content with every secret masked; a re-prompt item shows nothing until the master password is given.
function itemView(data, item, unlocked, now) {
  const view = {...itemRow(data, item), permissions:permissions(data, item), content_locked:!unlocked, totp_code:null, notes:null, fields:[],
    login:null, card:null, identity:null, ssh_key:null, hidden_fields:[], password_history:item.password_history.map(h => ({password:null, last_used_date:h.last_used_date})),
    attachments:item.attachments.map(a => ({id:a.id, file_name:a.file_name, size:a.size})),
    revisions:item.revisions.map(r => ({number:r.number, at:r.at, actor_member_id:r.actor_member_id, changed:[...r.changed]}))};
  if (!unlocked) return view;
  const masked = copy(model.contentOf(item));
  for (const path of model.SECRETS) { const [block, key] = path.split('.'); if (masked[block]?.[key]) masked[block][key] = null; }
  masked.fields = masked.fields.map(f => f.type === 'hidden' ? {...f, value:null} : f);
  return {...view, ...masked, totp_code:totpView(data, item, now), hidden_fields:model.secretPaths(item)};
}
const unlockedFor = (data, item, password) => {
  if (!item.reprompt) return true;
  if (password === undefined) return false;
  needReprompt(data, [item], password);
  return true;
};

// Event types for showing and copying secrets of organization items, per path kind.
const REVEAL_EVENTS = {'login.password':1108, 'card.code':1110, 'card.number':1117, 'login.totp':1118};
const COPY_EVENTS = {'login.password':1111, 'card.code':1113};
const eventFor = (table, path, hiddenType) => table[path] ?? (path.startsWith('fields.') ? hiddenType : null);
// Values the web vault can copy without showing them first.
function copyValue(data, item, path, now) {
  const [head, rest] = path.split('.');
  if (path === 'login.totp_code') {
    if (!item.login?.totp) fail('invalid_value', 'This item has no authenticator key.');
    if (!totpAvailable(data, item, now)) fail('plan_required', 'A Premium membership is required to use this feature.');
    const code = crypto.totpCode(item.login.totp, now);
    if (!code) fail('invalid_value', 'The authenticator key is not a valid base32 key or otpauth URI.');
    return {value:code.code, remaining_seconds:code.remaining};
  }
  if (head === 'fields' && /^\d+$/.test(rest)) {
    const field = item.fields[Number(rest)];
    if (!field || field.type === 'linked' || field.value === null) fail('invalid_value', 'This item has no value in custom field ' + rest + '.');
    return {value:field.value};
  }
  if (path === 'identity.full_name' && item.identity) return {value:model.fullName(item.identity)};
  if (path === 'identity.address' && item.identity) {
    const i = item.identity, line = [i.city, i.state, i.postal_code].filter(Boolean).join(', ');
    return {value:[i.address1, i.address2, i.address3, line, i.country].filter(Boolean).join('\n') || null};
  }
  if (head === 'login' && rest?.startsWith('uris')) return {value:item.login?.uris[Number(path.split('.')[2])]?.uri ?? null};
  if (head === 'notes') return {value:item.notes};
  const secret = model.secretValue(item, path);
  if (secret !== undefined) return {value:secret};
  if (item[head] && rest && Object.hasOwn(item[head], rest) && !Array.isArray(item[head][rest])) return {value:item[head][rest]};
  fail('invalid_value', 'Unknown field ' + path + ' for this ' + model.TYPE_LABELS[item.type].toLowerCase() + '.');
}

// Organization and shared folders for a new or moved item. Every shared folder must be
// one the account holder may add items to.
function checkCollections(data, orgId, ids) {
  const org = access.needConfirmed(data, orgId);
  if (!Array.isArray(ids) || !ids.length) fail('invalid_value', 'Shared folders: Input is required.');
  const writable = access.writableCollections(org).map(c => c.id);
  for (const id of ids) {
    if (!org.collections.some(c => c.id === id)) fail('not_found', 'Shared folder ' + id + ' does not exist in ' + org.name + '.');
    if (!writable.includes(id)) fail('organization_access_denied', 'You cannot add items to shared folder ' + id + '.');
  }
  return org;
}
function checkFolder(data, id) {
  if (id !== null && id !== undefined) find(data.folders, id, 'Folder');
  return id ?? null;
}
// Fills a new item's type block, generating an SSH key as the web form does when none is given.
function newContent(data, type, args) {
  const block = model.BLOCK[type];
  for (const other of ['login', 'card', 'identity', 'ssh_key']) {
    if (other !== block && args[other] !== undefined) fail('invalid_value', `A ${model.TYPE_LABELS[type].toLowerCase()} has no ${other} details.`);
  }
  const out = {login:null, card:null, identity:null, ssh_key:null};
  if (block === 'ssh_key') {
    const given = args.ssh_key;
    if (given && model.KEYS.ssh_key.some(k => typeof given[k] !== 'string' || !given[k])) fail('invalid_value', 'Give all three SSH key fields, or none to generate a key.');
    out.ssh_key = given ? model.buildBlock('ssh_key', model.emptyBlock('ssh_key'), given) : crypto.generateSshKey(draw(data, 'ssh-key'));
  } else if (block) {
    out[block] = model.buildBlock(block, model.emptyBlock(block), args[block]);
  }
  return out;
}
function createItem(data, ctx, input, {organization_id = null, collection_ids = []} = {}) {
  if (!model.TYPES.includes(input.type)) fail('invalid_value', 'Item types are ' + model.TYPES.join(', ') + '.');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name) fail('invalid_value', 'Item name: Input is required.');
  const now = ctx.virtual_now, item = {id:nextId(data, 'item'), type:input.type, organization_id, folder_id:checkFolder(data, input.folder_id),
    collection_ids:[...collection_ids], favorite:!!input.favorite, reprompt:!!input.reprompt, name, notes:typeof input.notes === 'string' && input.notes ? input.notes : null,
    fields:model.checkFields(input.type, input.fields ?? []), ...newContent(data, input.type, input), password_history:[], attachments:[],
    created_at:now, revision_date:now, archived_at:null, deleted_at:null, revisions:[]};
  model.addRevision(item, now, actorOf(data, item));
  data.items.push(item);
  orgEvents.recordItem(data, item, 1100, now);
  return item;
}
// Applies a partial content change. Returns the changed paths; records nothing.
function applyContent(item, args) {
  if (args.name !== undefined) {
    if (typeof args.name !== 'string' || !args.name.trim()) fail('invalid_value', 'Item name: Input is required.');
    item.name = args.name.trim();
  }
  if (args.notes !== undefined) item.notes = typeof args.notes === 'string' && args.notes ? args.notes : null;
  if (args.fields !== undefined) item.fields = model.checkFields(item.type, args.fields);
  if (args.ssh_key !== undefined) fail('invalid_value', 'The SSH key fields are read-only.');
  for (const block of ['login', 'card', 'identity']) {
    if (args[block] === undefined) continue;
    if (model.BLOCK[item.type] !== block) fail('invalid_value', `A ${model.TYPE_LABELS[item.type].toLowerCase()} has no ${block} details.`);
    item[block] = model.buildBlock(block, item[block], args[block]);
  }
}
const CONTENT_KEYS = ['name', 'notes', 'fields', 'login', 'card', 'identity', 'ssh_key', 'reprompt'];

function listItems(data, args) {
  const scope = args.scope ?? 'all';
  if (!SCOPES.includes(scope)) fail('invalid_value', 'Scope is one of ' + SCOPES.join(', ') + '.');
  if (args.type !== undefined && !model.TYPES.includes(args.type)) fail('invalid_value', 'Item types are ' + model.TYPES.join(', ') + '.');
  if (args.sort !== undefined && !SORTS.includes(args.sort)) fail('invalid_value', 'Sort by ' + SORTS.join(', ') + '.');
  let inScope;
  if (scope === 'organization') { access.needConfirmed(data, args.organization_id); inScope = i => i.organization_id === args.organization_id; }
  else if (scope === 'shared_folder') {
    const org = data.organizations.find(o => o.collections.some(c => c.id === args.collection_id));
    if (!org) fail('not_found', 'Shared folder ' + args.collection_id + ' does not exist.');
    access.needConfirmed(data, org.id);
    if (!access.collectionAccess(org, org.collections.find(c => c.id === args.collection_id))) fail('organization_access_denied', 'You cannot reach this shared folder.');
    inScope = i => i.collection_ids.includes(args.collection_id);
  } else if (scope === 'folder') { find(data.folders, args.folder_id, 'Folder'); inScope = i => i.folder_id === args.folder_id; }
  else if (scope === 'my_vault') inScope = i => i.organization_id === null;
  else inScope = () => true;
  const state = scope === 'trash' ? i => !!i.deleted_at : scope === 'archive' ? i => !i.deleted_at && !!i.archived_at : i => !i.deleted_at && !i.archived_at;
  const search = args.search ? model.fold(args.search.trim()) : '';
  const rows = data.items.filter(i => access.itemAccess(data, i).visible && (args.include_unassigned || !access.unassigned(i)) && inScope(i) && state(i) &&
    (args.type === undefined || i.type === args.type) && (!args.favorites || i.favorite) &&
    (!args.vaults?.length || args.vaults.includes(i.organization_id ?? 'my_vault')) &&
    (!args.collection_ids?.length || args.collection_ids.some(c => i.collection_ids.includes(c))) &&
    (!args.folder_ids?.length || args.folder_ids.includes(i.folder_id ?? 'none')) &&
    (!search || model.searchText(i).includes(search))).map(i => itemRow(data, i));
  // Name is always the secondary sort; items with no shared folder or folder sort last when ascending.
  const byName = (a, b) => a.name.localeCompare(b.name, 'en', {sensitivity:'base'}) || a.id.localeCompare(b.id);
  const key = {vault:r => r.vault_name, shared_folders:r => r.collection_names[0], my_folders:r => r.folder_name}[args.sort ?? 'name'];
  const sign = args.direction === 'desc' ? -1 : 1;
  rows.sort((a, b) => {
    if (!key) return sign * byName(a, b);
    const x = key(a), y = key(b);
    if (x == null || y == null) return x == null && y == null ? byName(a, b) : (x == null ? 1 : -1) * sign;
    return sign * x.localeCompare(y, 'en', {sensitivity:'base'}) || byName(a, b);
  });
  return {scope, items:rows, count:rows.length};
}

const READS = {
  'keyhollow.items.list'(ctx, data, args) {
    return listItems(data, args);
  },
  'keyhollow.item.get'(ctx, data, args) {
    const item = findVisible(data, args.id);
    return {item:itemView(data, item, unlockedFor(data, item, args.master_password), ctx.virtual_now)};
  },
  'keyhollow.items.match'(ctx, data, args) {
    const url = typeof args.url === 'string' ? args.url.trim() : '';
    if (!domains.parseUri(url)) fail('invalid_value', 'Give a web address, for example https://www.example.com/login.');
    // Archived and deleted items are left out of autofill suggestions.
    const items = data.items.filter(i => i.type === 'login' && !i.deleted_at && !i.archived_at && !access.unassigned(i) && access.itemAccess(data, i).visible);
    const base = domains.baseDomain(url);
    return {url, base_domain:base, equivalent_domains:[...domains.equivalentDomains(data, base)].sort(), default_match:domains.defaultMatch(data),
      matches:domains.matchLogins(data, items, url).map(m => ({item:itemRow(data, m.item),
        uris:m.uris.map(u => ({index:u.index, uri:m.item.login.uris[u.index].uri, strategy:u.strategy}))}))};
  },
  'keyhollow.item.attachment.read'(ctx, data, args) {
    const item = findVisible(data, args.id), attachment = find(item.attachments, args.attachment_id, 'Attachment');
    needReprompt(data, [item], args.master_password);
    if (!ctx.assets) fail('not_supported', 'This host does not provide file storage.');
    const file = ctx.assets.read(attachment.asset_id);
    return {attachment:{id:attachment.id, file_name:attachment.file_name, size:attachment.size, mime_type:file.mime_type, base64:file.base64, sha256:file.sha256}};
  }
};

const WRITES = {
  'keyhollow.item.reveal'(ctx, data, args) {
    const item = findVisible(data, args.id);
    needReprompt(data, [item], args.master_password);
    const value = model.secretValue(item, args.field ?? '');
    if (value === undefined || value === null) fail('invalid_value', 'This item has no hidden value at ' + args.field + '.');
    if (model.isPasswordLike(args.field)) access.needItemAccess(data, item, 'view_password', 'Your access to this item hides its passwords.');
    const type = eventFor(REVEAL_EVENTS, args.field, 1109) ?? 1107;
    orgEvents.recordItem(data, item, type, ctx.virtual_now);
    return {id:item.id, field:args.field, value};
  },
  'keyhollow.item.copy'(ctx, data, args) {
    const item = findVisible(data, args.id), path = args.field ?? '';
    needReprompt(data, [item], args.master_password);
    const hidden = path.startsWith('fields.') && item.fields[Number(path.split('.')[1])]?.type === 'hidden';
    if (hidden || path === 'login.totp_code' || (model.isPasswordLike(path) && !path.startsWith('fields.'))) {
      access.needItemAccess(data, item, 'view_password', 'Your access to this item hides its passwords.');
    }
    const result = copyValue(data, item, path, ctx.virtual_now);
    if (result.value === null || result.value === undefined) fail('invalid_value', 'No details to copy.');
    const type = COPY_EVENTS[path] ?? (hidden ? 1112 : null);
    if (type) orgEvents.recordItem(data, item, type, ctx.virtual_now);
    return {id:item.id, field:path, remaining_seconds:null, ...result};
  },
  'keyhollow.item.create'(ctx, data, args) {
    let org = null;
    if (args.organization_id) org = checkCollections(data, args.organization_id, args.collection_ids);
    else if (args.collection_ids?.length) fail('invalid_value', 'Shared folders belong to an organization; choose the organization too.');
    else if (policyEnabled(data, 5)) fail('organization_access_denied', OWNERSHIP);
    const item = createItem(data, ctx, args, {organization_id:org?.id ?? null, collection_ids:org ? args.collection_ids : []});
    return {item:itemView(data, item, true, ctx.virtual_now), message:'Item added'};
  },
  'keyhollow.item.update'(ctx, data, args) {
    const item = findVisible(data, args.id), now = ctx.virtual_now;
    needActive(item);
    needReprompt(data, [item], args.master_password);
    const contentChange = CONTENT_KEYS.some(k => args[k] !== undefined);
    // A read-only item still lets the user change its folder and favourite.
    if (contentChange) access.needItemAccess(data, item, 'edit', 'You do not have permission to edit this item.');
    // With hidden passwords, the form keeps the password, the authenticator key and hidden fields as they are.
    const hiddenOf = list => JSON.stringify(list.filter(f => f.type === 'hidden'));
    if ((args.login?.password !== undefined || args.login?.totp !== undefined || (args.fields !== undefined && hiddenOf(args.fields) !== hiddenOf(item.fields))) &&
      !access.itemAccess(data, item).view_password) fail('organization_access_denied', 'Your access to this item hides its passwords, so they cannot be changed here.');
    if (!contentChange && args.folder_id === undefined && args.favorite === undefined) fail('invalid_value', 'The update changes nothing.');
    const before = copy(item);
    applyContent(item, args);
    if (args.reprompt !== undefined) item.reprompt = !!args.reprompt;
    if (args.favorite !== undefined) item.favorite = !!args.favorite;
    if (args.folder_id !== undefined) item.folder_id = checkFolder(data, args.folder_id);
    if (JSON.stringify(before) === JSON.stringify(item)) fail('invalid_value', 'The update changes nothing.');
    model.updateHistory(item, before, now);
    // Saving an archived item without Premium moves it back to the vault ("Unarchive and save").
    const unarchived = !!item.archived_at && !premiumSource(data, now);
    if (unarchived) item.archived_at = null;
    item.revision_date = now;
    const changed = JSON.stringify(model.contentOf(before)) !== JSON.stringify(model.contentOf(item)) ? model.addRevision(item, now, actorOf(data, item)) : [];
    if (changed.length || before.reprompt !== item.reprompt) orgEvents.recordItem(data, item, 1101, now);
    return {item:itemView(data, item, true, ctx.virtual_now), changed, message:unarchived ? 'Item has been restored' : 'Item saved'};
  },
  'keyhollow.item.clone'(ctx, data, args) {
    const source = findVisible(data, args.id), now = ctx.virtual_now;
    needActive(source);
    needReprompt(data, [source], args.master_password);
    if (!permissions(data, source).clone) fail('organization_access_denied', 'Only a manager of one of this item\'s shared folders can clone it.');
    if (source.organization_id === null && policyEnabled(data, 5)) fail('organization_access_denied', OWNERSHIP);
    if (source.archived_at) needPremium(data, now);
    const content = model.contentOf(source), block = model.BLOCK[source.type];
    // The passkey is not copied to the clone, as the web vault warns, and neither is the password's history.
    const blockInput = !block ? {} : block === 'login' ? {login:{username:content.login.username, password:content.login.password,
      totp:content.login.totp, uris:content.login.uris}} : {[block]:content[block]};
    const writable = source.organization_id ? access.writableCollections(orgOf(data, source)).map(c => c.id) : [];
    const collections = source.collection_ids.filter(id => writable.includes(id));
    if (source.organization_id && !collections.length) fail('organization_access_denied', access.DENIED);
    const item = createItem(data, ctx, {type:source.type, name:args.name ?? source.name + ' - Clone', notes:content.notes, fields:content.fields,
      folder_id:args.folder_id === undefined ? source.folder_id : args.folder_id, favorite:source.favorite, reprompt:source.reprompt, ...blockInput},
      {organization_id:source.organization_id, collection_ids:collections});
    return {item:itemView(data, item, true, ctx.virtual_now), message:'Item added'};
  },
  'keyhollow.item.delete'(ctx, data, args) {
    const item = findVisible(data, args.id);
    needActive(item);
    needReprompt(data, [item], args.master_password);
    access.needItemAccess(data, item, 'delete');
    Object.assign(item, {deleted_at:ctx.virtual_now, revision_date:ctx.virtual_now});
    orgEvents.recordItem(data, item, 1115, ctx.virtual_now);
    return {item:itemRow(data, item), message:'Item sent to trash'};
  },
  'keyhollow.item.restore'(ctx, data, args) {
    const item = findVisible(data, args.id);
    if (!item.deleted_at) fail('not_allowed_for_status', 'The item is not in the trash.');
    needReprompt(data, [item], args.master_password);
    access.needItemAccess(data, item, 'delete');
    Object.assign(item, {deleted_at:null, revision_date:ctx.virtual_now});
    orgEvents.recordItem(data, item, 1116, ctx.virtual_now);
    return {item:itemRow(data, item), message:item.archived_at ? 'Archived item restored' : 'Item restored'};
  },
  'keyhollow.item.delete_permanently'(ctx, data, args) {
    const item = findVisible(data, args.id);
    if (!item.deleted_at) fail('not_allowed_for_status', 'Only an item in the trash can be deleted permanently. Delete it first.');
    needReprompt(data, [item], args.master_password);
    access.needItemAccess(data, item, 'delete');
    data.items = data.items.filter(i => i !== item);
    orgEvents.recordItem(data, item, 1102, ctx.virtual_now);
    return {id:item.id, message:'Item permanently deleted'};
  },
  'keyhollow.item.archive'(ctx, data, args) {
    const item = findVisible(data, args.id);
    needActive(item);
    if (item.archived_at) fail('not_allowed_for_status', 'The item is already archived.');
    needPremium(data, ctx.virtual_now);
    needReprompt(data, [item], args.master_password);
    Object.assign(item, {archived_at:ctx.virtual_now, revision_date:ctx.virtual_now});
    return {item:itemRow(data, item), message:'Item archived'};
  },
  'keyhollow.item.unarchive'(ctx, data, args) {
    const item = findVisible(data, args.id);
    needActive(item);
    if (!item.archived_at) fail('not_allowed_for_status', 'The item is not archived.');
    Object.assign(item, {archived_at:null, revision_date:ctx.virtual_now});
    return {item:itemRow(data, item), message:'Item unarchived'};
  },
  'keyhollow.item.assign'(ctx, data, args) {
    const item = findVisible(data, args.id);
    needActive(item);
    needReprompt(data, [item], args.master_password);
    if (!Array.isArray(args.collection_ids) || !args.collection_ids.length) fail('invalid_value', 'You have not selected anything.');
    assign(data, ctx, [item], args.organization_id ?? item.organization_id, args.collection_ids, 'replace');
    return {item:itemRow(data, item), message:args.collection_ids.length > 1 ? 'Item added to shared folders' : 'Item added to shared folder'};
  },
  'keyhollow.items.bulk'(ctx, data, args) {
    const ids = args.ids ?? [];
    if (!ids.length || new Set(ids).size !== ids.length) fail('invalid_value', 'Select one or more distinct items.');
    if (ids.length > MAX_SELECTION) fail('invalid_value', `At most ${MAX_SELECTION} items can be selected.`);
    const items = ids.map(id => findVisible(data, id)), now = ctx.virtual_now;
    // The master password is asked once when any selected item has re-prompt on.
    needReprompt(data, items, args.master_password);
    const inTrash = items.filter(i => i.deleted_at).length;
    const need = right => { if (!items.every(i => access.itemAccess(data, i)[right])) fail('organization_access_denied', access.DENIED); };
    let changed = items, message;
    switch (args.action) {
      case 'move': {
        if (inTrash) fail('not_allowed_for_status', 'Items in the trash cannot be moved.');
        const folder = checkFolder(data, args.folder_id);
        changed = items.filter(i => i.folder_id !== folder);
        if (!changed.length) fail('invalid_value', 'The selected items are already in that folder.');
        for (const i of changed) Object.assign(i, {folder_id:folder, revision_date:now});
        message = folder ? (changed.length > 1 ? 'Items added to folder' : 'Item added to folder') : (changed.length > 1 ? 'Items now have no folder' : 'Item now has no folder');
        break;
      }
      case 'assign': {
        if (inTrash || items.some(i => i.archived_at)) fail('not_allowed_for_status', 'Items in the trash or the archive cannot be added to a shared folder.');
        const orgs = new Set(items.map(i => i.organization_id).filter(Boolean));
        if (orgs.size > 1) fail('invalid_value', 'All selected organization items must belong to the same organization.');
        if (!Array.isArray(args.collection_ids) || !args.collection_ids.length) fail('invalid_value', 'You have not selected anything.');
        assign(data, ctx, items, [...orgs][0] ?? args.organization_id, args.collection_ids, 'add');
        message = (items.length > 1 ? 'Items' : 'Item') + ' added to shared folder' + (args.collection_ids.length > 1 ? 's' : '');
        break;
      }
      case 'archive':
        needPremium(data, now);
        if (inTrash || items.some(i => i.archived_at)) fail('not_allowed_for_status', 'Only items that are neither archived nor in the trash can be archived.');
        for (const i of items) Object.assign(i, {archived_at:now, revision_date:now});
        message = items.length > 1 ? 'Items archived' : 'Item archived';
        break;
      case 'unarchive':
        if (inTrash || !items.every(i => i.archived_at)) fail('not_allowed_for_status', 'Every selected item must be archived.');
        for (const i of items) Object.assign(i, {archived_at:null, revision_date:now});
        message = items.length > 1 ? 'Items unarchived' : 'Item unarchived';
        break;
      case 'delete':
        if (inTrash) fail('not_allowed_for_status', 'Some selected items are already in the trash.');
        need('delete');
        for (const i of items) { Object.assign(i, {deleted_at:now, revision_date:now}); orgEvents.recordItem(data, i, 1115, now); }
        message = items.length > 1 ? 'Items sent to trash' : 'Item sent to trash';
        break;
      case 'restore':
        if (inTrash !== items.length) fail('not_allowed_for_status', 'Every selected item must be in the trash.');
        need('delete');
        for (const i of items) { Object.assign(i, {deleted_at:null, revision_date:now}); orgEvents.recordItem(data, i, 1116, now); }
        message = items.every(i => i.archived_at) ? (items.length > 1 ? 'Archived items restored' : 'Archived item restored') : (items.length > 1 ? 'Items restored' : 'Item restored');
        break;
      case 'delete_permanently':
        if (inTrash !== items.length) fail('not_allowed_for_status', 'Every selected item must be in the trash.');
        need('delete');
        data.items = data.items.filter(i => !items.includes(i));
        for (const i of items) orgEvents.recordItem(data, i, 1102, now);
        message = items.length > 1 ? 'Items permanently deleted' : 'Item permanently deleted';
        break;
      default:
        fail('invalid_value', 'Bulk actions are move, assign, archive, unarchive, delete, restore and delete_permanently.');
    }
    return {action:args.action, ids:changed.map(i => i.id), count:changed.length, message};
  },
  'keyhollow.item.attachment.add'(ctx, data, args) {
    const item = findVisible(data, args.id), file = args.file ?? {};
    needActive(item);
    needReprompt(data, [item], args.master_password);
    access.needItemAccess(data, item, 'edit', 'You do not have permission to edit this item.');
    if (item.organization_id) needOrganizationAbility(orgOf(data, item), 'storage');
    else needPremium(data, ctx.virtual_now);
    if (!file.filename) fail('invalid_value', 'Select a file.');
    if (item.attachments.some(a => a.file_name === file.filename)) fail('invalid_value', 'Items cannot have multiple attachments with the same file name');
    const size = Buffer.from(String(file.base64 ?? ''), 'base64').length;
    if (size > MAX_FILE_BYTES) fail('invalid_value', 'Maximum file size is 500 MB.');
    if (!ctx.assets) fail('not_supported', 'This host does not provide file storage.');
    const [assetId] = ctx.assets.add({object_type:'item', object_id:item.id, files:[{filename:file.filename, mime_type:file.mime_type,
      base64:file.base64, sha256:file.sha256, ...(file.media ? {media:file.media} : {})}]});
    const attachment = {id:nextId(data, 'attachment'), file_name:file.filename, size, asset_id:assetId};
    item.attachments.push(attachment);
    item.revision_date = ctx.virtual_now;
    orgEvents.recordItem(data, item, 1103, ctx.virtual_now);
    return {attachment:{id:attachment.id, file_name:attachment.file_name, size}, message:'Attachment saved'};
  },
  'keyhollow.item.attachment.delete'(ctx, data, args) {
    const item = findVisible(data, args.id), attachment = find(item.attachments, args.attachment_id, 'Attachment');
    needReprompt(data, [item], args.master_password);
    access.needItemAccess(data, item, 'edit', 'You do not have permission to edit this item.');
    item.attachments = item.attachments.filter(a => a !== attachment);
    item.revision_date = ctx.virtual_now;
    orgEvents.recordItem(data, item, 1104, ctx.virtual_now);
    return {id:item.id, attachment_id:attachment.id, message:'Deleted attachment'};
  }
};

// Puts items into an organization's shared folders. Personal items move to the
// organization for good. `mode` replace sets the item's folders, as the single-item
// dialog does; add keeps the current ones, as the bulk action does. Folders the user
// can only view, or cannot see, always stay, as the dialog will not remove them.
function assign(data, ctx, items, orgId, ids, mode) {
  if (!orgId) fail('invalid_value', 'Choose the organization to move the item to.');
  const org = checkCollections(data, orgId, ids), now = ctx.virtual_now;
  const writable = access.writableCollections(org).map(c => c.id);
  for (const item of items) {
    if (item.organization_id && item.organization_id !== org.id) fail('invalid_value', 'An organization item cannot move to another organization.');
    if (!permissions(data, item).assign) fail('organization_access_denied', access.DENIED);
    if (item.organization_id === null) {
      Object.assign(item, {organization_id:org.id, collection_ids:[...ids], revision_date:now});
      orgEvents.recordItem(data, item, 1105, now);
      continue;
    }
    const kept = item.collection_ids.filter(id => !writable.includes(id));
    const next = [...new Set([...kept, ...(mode === 'add' ? item.collection_ids : []), ...ids])];
    if (JSON.stringify(next) === JSON.stringify(item.collection_ids)) continue;
    Object.assign(item, {collection_ids:next, revision_date:now});
    orgEvents.recordItem(data, item, 1106, now);
  }
}
// Another member of the organization edits a shared item from their own device.
const EVENTS = {
  'keyhollow.item.changed_by_member'(ctx, data, p, at) {
    const item = find(data.items, p.item_id, 'Item'), org = orgOf(data, item);
    if (!org) fail('invalid_value', 'Only an organization item can be changed by another member.');
    const member = org.members.find(m => m.id === p.member_id);
    if (!member || member.id === myMember(org)?.id) fail('invalid_value', 'The change must come from another member of ' + org.name + '.');
    if (!access.itemAccess(data, item, member.id).edit) fail('organization_access_denied', 'Member ' + member.id + ' cannot edit this item.');
    needActive(item);
    const before = copy(item);
    applyContent(item, p.changes);
    if (JSON.stringify(model.contentOf(before)) === JSON.stringify(model.contentOf(item))) fail('invalid_value', 'The change repeats the current values.');
    model.updateHistory(item, before, at);
    item.revision_date = at;
    model.addRevision(item, at, member.id);
    orgEvents.record(data, org, 1101, {acting_member_id:member.id, item_id:item.id, device_type:p.device_type ?? null}, at);
  }
};

// One item's own consistency. org is its organization record, or null for a personal item.
function checkItem(item, org, bad, checked) {
  const ms = Date.parse, where = 'Item ' + item.id, block = model.BLOCK[item.type];
  for (const b of ['login', 'card', 'identity', 'ssh_key']) if ((item[b] !== null) !== (b === block)) bad(where + ' must hold exactly the details of a ' + item.type + '.');
  if (item.collection_ids.some(id => !org?.collections.some(c => c.id === id))) bad(where + ' is in a shared folder outside its organization.');
  checked(() => {
    if (JSON.stringify(model.checkFields(item.type, item.fields)) !== JSON.stringify(item.fields)) bad(where + ' has custom fields in a form the web vault would not save.');
  }, where);
  // Password history may predate the item, when an import brought it from another manager.
  const times = [item.archived_at, item.deleted_at, item.login?.password_revision_date].filter(Boolean);
  if (ms(item.revision_date) < ms(item.created_at) || times.some(t => ms(t) > ms(item.revision_date) || ms(t) < ms(item.created_at)) ||
    item.password_history.some(h => ms(h.last_used_date) > ms(item.revision_date))) bad(where + ' has a change dated outside its life.');
  // The newest revision always holds the item's current content, so every secret the item
  // ever held is in some revision or in its password history.
  item.revisions.forEach((r, i) => {
    const prior = item.revisions[i - 1];
    if (r.number !== i + 1 || (prior && ms(r.at) < ms(prior.at)) || ms(r.at) > ms(item.revision_date)) bad(where + ' revision ' + r.number + ' is out of sequence.');
    if (JSON.stringify(r.changed) !== JSON.stringify(model.changedPaths(prior ? prior.content : null, r.content))) bad(where + ' revision ' + r.number + ' does not list exactly what it changed.');
    if (r.actor_member_id !== null && !org?.members.some(m => m.id === r.actor_member_id)) bad(where + ' revision ' + r.number + ' names someone outside the item\'s organization.');
  });
  if (item.revisions[0].at !== item.created_at) bad(where + ' must start with a revision at its creation.');
  if (JSON.stringify(item.revisions.at(-1).content) !== JSON.stringify(model.contentOf(item))) bad(where + '\'s newest revision does not hold its current content.');
}
// One account's view: its personal items in full, and the folder it gave each organization item.
function validate(data, bad, {unique, checked}) {
  unique(data.items, 'item');
  unique(data.items.flatMap(i => i.attachments), 'attachment');
  const folders = new Set(data.folders.map(f => f.id));
  for (const item of data.items) {
    if (item.folder_id !== null && !folders.has(item.folder_id)) bad('Item ' + item.id + ' is in a folder that does not exist.');
    if (item.organization_id === null) checkItem(item, null, bad, checked);
  }
  const settings = data.scope.rec.organization_item_settings, shared = new Set(data.items.filter(i => i.organization_id !== null).map(i => i.id));
  if (new Set(settings.map(x => x.item_id)).size !== settings.length || settings.some(x => !shared.has(x.item_id) || (x.folder_id === null && !x.favorite))) {
    bad('The account\'s folders and favourites of organization items must each name a shared item once and change something.');
  }
}
// Organization items, once for the seed; each organization keeps its own.
function validateShared(data, bad, {checked}) {
  for (const a of data.accounts) if (a.items.some(i => i.organization_id !== null)) bad('Account ' + a.account_id + ' keeps an organization item among its own.');
  for (const org of data.organizations) for (const item of org.items) {
    if (item.organization_id !== org.id) bad('Item ' + item.id + ' is stored under an organization it does not belong to.');
    if (item.folder_id !== null || item.favorite) bad('Item ' + item.id + ' keeps a folder or favourite of its own, which each member keeps instead.');
    checkItem(item, org, bad, checked);
  }
}
module.exports = {READS, WRITES, EVENTS, itemRow, itemView, createItem, findVisible, SCOPES, validate, validateShared};
