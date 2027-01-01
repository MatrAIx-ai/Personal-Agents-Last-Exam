'use strict';
// The vault: My folders and items, with attachments, URI matching and bulk actions.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, int, bool, kindId, tool} = c;
const {SCOPES} = require('../../src/areas/items.cjs');

const folder = obj({id:kindId('folder'), name:str(1, 1000), revision_date:dt});
const item = obj({id:kindId('item'), type:c.itemType, organization_id:nul(kindId('organization')), folder_id:nul(kindId('folder')),
  collection_ids:arr(kindId('collection'), {uniqueItems:true, maxItems:500}), favorite:bool, reprompt:bool, ...c.content,
  password_history:arr(obj({password:str(1, 10000), last_used_date:dt}), {maxItems:5}),
  attachments:arr(obj({id:kindId('attachment'), file_name:str(1, 160), size:int(0), asset_id:str(1, 100)}), {maxItems:100}),
  created_at:dt, revision_date:dt, archived_at:nul(dt), deleted_at:nul(dt),
  revisions:arr(obj({number:int(1), at:dt, actor_member_id:nul(kindId('member')), changed:arr(str(1, 100), {uniqueItems:true}), content:obj(c.content)}),
    {minItems:1, maxItems:2000})});
// An account keeps its folders and personal items, and its own folder and favourite for
// organization items, which the organizations keep (see organizations.cjs).
const accountSeed = {folders:arr(folder, {maxItems:10000}), items:arr(item, {maxItems:10000}),
  organization_item_settings:arr(obj({item_id:kindId('item'), folder_id:nul(kindId('folder')), favorite:bool}), {maxItems:10000})};

// Rows and the item dialog, with secret values replaced by null.
const rowProps = {id:any, type:c.itemType, name:any, subtitle:nul(any), uri:nul(any), organization_id:nul(any), vault_name:any, collection_ids:arr(any),
  collection_names:arr(any), folder_id:nul(any), folder_name:nul(any), favorite:bool, reprompt:bool, has_attachments:bool, created_at:dt,
  revision_date:dt, archived_at:nul(dt), deleted_at:nul(dt)};
const row = obj(rowProps);
const hidden = {type:'null'};
const view = obj({...rowProps, permissions:obj({edit:bool, view_password:bool, manage:bool, delete:bool, restore:bool, clone:bool, assign:bool}),
  content_locked:bool, totp_code:nul(obj({code:any, period:int(1), remaining_seconds:int(1)})), notes:nul(any), fields:arr(obj({name:any, value:nul(any), type:any, linked_id:nul(any)})),
  login:nul(obj({username:nul(any), password:hidden, totp:hidden, uris:arr(obj({uri:any, match:nul(any)})), password_revision_date:nul(dt),
    fido2_credentials:arr(obj({credential_id:any, rp_id:any, user_name:nul(any), created_at:dt}))})),
  card:nul(obj({cardholder_name:nul(any), brand:nul(any), number:hidden, exp_month:nul(any), exp_year:nul(any), code:hidden})),
  identity:nul(obj({...Object.fromEntries(Object.keys(c.identity.properties).map(k => [k, nul(any)])), ssn:hidden, passport_number:hidden})),
  ssh_key:nul(obj({private_key:hidden, public_key:any, fingerprint:any})), hidden_fields:arr(any),
  password_history:arr(obj({password:hidden, last_used_date:dt})), attachments:arr(obj({id:any, file_name:any, size:int(0)})),
  revisions:arr(obj({number:int(1), at:dt, actor_member_id:nul(any), changed:arr(any)}))});
const folderView = obj({id:any, name:any, display_name:any, parent_id:nul(any), nested_folders:int(0), items:int(0), revision_date:dt});
const mp = {master_password:any};
const ownership = {organization_id:nul(any), collection_ids:arr(any, {maxItems:500}), folder_id:nul(any)};
const file = obj({filename:any, mime_type:any, base64:{type:'string', maxLength:1500000}, sha256:any, media:c.loose}, ['filename', 'mime_type', 'base64', 'sha256']);

const tools = [
  tool('keyhollow.folders.list', true, 'List My folders by full path, with each folder\'s own name, its parent, nested folder count and the active items in it and below it.',
    {}, {folders:arr(folderView)}),
  tool('keyhollow.folder.create', false, 'Add a folder; "/" is not allowed in the name. parent_id nests it ("Nest folder under").',
    {name:any, parent_id:nul(any)}, {folder:folderView, ...c.message}, ['name']),
  tool('keyhollow.folder.update', false, 'Rename a folder or nest it elsewhere (parent_id null for none). Folders nested under it move with it.',
    {id:any, name:any, parent_id:nul(any)}, {folder:folderView, ...c.message}, ['id']),
  tool('keyhollow.folder.delete', false, 'Delete a folder. It is removed from every item it was applied to; the items themselves and nested folders stay.',
    {id:any}, {id:any, cleared_item_ids:arr(any), ...c.message}, ['id']),
  tool('keyhollow.items.list', true, 'List vault rows with no secrets; a login\'s row carries its first website as uri. scope is ' + SCOPES.join(', ') + ' (organization needs organization_id, shared_folder collection_id, folder folder_id). Filters as the chips: type, favorites, vaults ("my_vault" or organization IDs), collection_ids, folder_ids ("none" for no folder), and search over name, subtitle, website, notes and ID. Sort by name, vault, shared_folders or my_folders, asc or desc; name breaks ties. include_unassigned adds the organization items in no shared folder (empty collection_ids), which only the Admin Console lists, to owners, admins and custom users who may edit any shared folder; the Password Manager pages leave it out.',
    {scope:any, organization_id:any, collection_id:any, folder_id:any, type:any, favorites:bool, vaults:arr(any), collection_ids:arr(any), folder_ids:arr(any),
      search:any, sort:any, direction:en('asc', 'desc'), include_unassigned:bool}, {scope:any, items:arr(row), count:int(0)}),
  tool('keyhollow.item.get', true, 'Open one item as the item dialog shows it, with every secret value set to null and listed in hidden_fields (read them with keyhollow.item.reveal). totp_code is the current verification code at the App\'s clock, shown when built-in codes are available (Premium). A re-prompt item shows its content only with the master password.',
    {id:any, ...mp}, {item:view}, ['id']),
  tool('keyhollow.item.reveal', false, 'Show one hidden value: login.password, login.totp (the authenticator key), card.number, card.code, identity.ssn, identity.passport_number, ssh_key.private_key, fields.N (a hidden custom field) or password_history.N. Records the web vault\'s "Viewed" event for organization items; re-prompt items need the master password.',
    {id:any, field:any, ...mp}, {id:any, field:any, value:any}, ['id', 'field']),
  tool('keyhollow.item.copy', false, 'Copy one value, as the copy buttons do: any field path, such as login.username, login.password, login.totp_code (the current verification code, Premium), login.uris.N, card.number, identity.address, notes or fields.N. Records "Copied" events for organization items where the web vault does.',
    {id:any, field:any, ...mp}, {id:any, field:any, value:any, remaining_seconds:nul(int(0))}, ['id', 'field']),
  tool('keyhollow.item.create', false, 'Add a login, card, identity, note or ssh_key (a new SSH key is generated unless all three key fields are given). Give organization_id and collection_ids to add it to an organization\'s shared folders.',
    {type:any, ...c.contentInput, ...ownership, favorite:bool, reprompt:bool}, {item:view, ...c.message}, ['type', 'name']),
  tool('keyhollow.item.update', false, 'Edit an item. Give only what changes; a type block may be partial and login.uris replaces the list. A changed password, or a changed or removed hidden field, goes into password history (five kept). An item the user may only view still takes folder_id and favorite.',
    {id:any, ...c.contentInput, folder_id:nul(any), favorite:bool, reprompt:bool, ...mp}, {item:view, changed:arr(any), ...c.message}, ['id']),
  tool('keyhollow.item.clone', false, 'Clone an item as "<name> - Clone" (or name) in the same vault and shared folders; passkeys, attachments and password history are not copied.',
    {id:any, name:any, folder_id:nul(any), ...mp}, {item:view, ...c.message}, ['id']),
  tool('keyhollow.item.delete', false, 'Send an item to the trash.', {id:any, ...mp}, {item:row, ...c.message}, ['id']),
  tool('keyhollow.item.restore', false, 'Restore an item from the trash; an item archived before deletion returns to the archive.', {id:any, ...mp}, {item:row, ...c.message}, ['id']),
  tool('keyhollow.item.delete_permanently', false, 'Delete an item in the trash for good.', {id:any, ...mp}, {id:any, ...c.message}, ['id']),
  tool('keyhollow.item.archive', false, 'Archive an item (Premium); archived items leave search results and autofill.', {id:any, ...mp}, {item:row, ...c.message}, ['id']),
  tool('keyhollow.item.unarchive', false, 'Move an archived item back to the vault.', {id:any}, {item:row, ...c.message}, ['id']),
  tool('keyhollow.item.assign', false, 'Set an item\'s shared folders ("Add to shared folder"). A personal item moves to organization_id for good. Folders the user can only view stay.',
    {id:any, organization_id:nul(any), collection_ids:arr(any, {maxItems:500}), ...mp}, {item:row, ...c.message}, ['id', 'collection_ids']),
  tool('keyhollow.items.bulk', false, 'Act on up to 500 selected items at once: move (folder_id, null for no folder), assign (adds collection_ids; personal items move to organization_id), archive, unarchive, delete, restore or delete_permanently. All or nothing.',
    {action:any, ids:arr(any, {maxItems:1000}), folder_id:nul(any), organization_id:nul(any), collection_ids:arr(any, {maxItems:500}), ...mp},
    {action:any, ids:arr(any), count:int(0), ...c.message}, ['action', 'ids']),
  tool('keyhollow.item.attachment.add', false, 'Attach a file to an item (Premium for personal items, a paid plan for organization items). The bytes go to Core\'s file storage.',
    {id:any, file, ...mp}, {attachment:obj({id:any, file_name:any, size:int(0)}), ...c.message}, ['id', 'file']),
  tool('keyhollow.item.attachment.read', true, 'Download an item\'s attachment; re-prompt items need the master password.',
    {id:any, attachment_id:any, ...mp}, {attachment:obj({id:any, file_name:any, size:int(0), mime_type:any, base64:any, sha256:any})}, ['id', 'attachment_id']),
  tool('keyhollow.item.attachment.delete', false, 'Delete an attachment from an item.', {id:any, attachment_id:any, ...mp}, {id:any, attachment_id:any, ...c.message}, ['id', 'attachment_id']),
  tool('keyhollow.items.match', true, 'List the active logins whose websites match a page address under URI match detection: each website\'s own choice, or the account default for "Default"; base domain matching also uses the global and custom equivalent domains.',
    {url:any}, {url:any, base_domain:nul(any), equivalent_domains:arr(any), default_match:any,
      matches:arr(obj({item:row, uris:arr(obj({index:int(0), uri:any, strategy:any}))}))}, ['url'])
];
const changes = obj({name:any, notes:nul(any), fields:c.fieldInput, login:obj({username:nul(any), password:nul(any), totp:nul(any), uris:c.uriInput}, []),
  card:obj(Object.fromEntries(['cardholder_name', 'brand', 'number', 'exp_month', 'exp_year', 'code'].map(k => [k, nul(any)])), []),
  identity:obj(Object.fromEntries(Object.keys(c.identity.properties).map(k => [k, nul(any)])), [])}, []);
const events = [c.envelope('keyhollow.item.changed_by_member', obj({item_id:c.ID, member_id:c.ID, changes, device_type:c.deviceType}, ['item_id', 'member_id', 'changes']))];
module.exports = {seed:{}, accountSeed, tools, events, item};
