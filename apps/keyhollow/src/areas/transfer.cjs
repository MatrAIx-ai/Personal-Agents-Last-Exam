'use strict';
// Tools, Import data and Settings, Export vault. Import reads Bitwarden JSON (plain or
// password-protected), Bitwarden CSV and Chrome's CSV into My vault or an organization;
// export writes JSON, CSV or password-protected JSON after the master password.
const {fail} = require('../domain-utils.cjs');
const {nextId, find} = require('../core/ids.cjs');
const {draw} = require('../core/random.cjs');
const orgEvents = require('../core/org-events.cjs');
const access = require('../core/access.cjs');
const {PLANS, myMember} = require('../core/plans.cjs');
const {needMasterPassword} = require('../core/user.cjs');
const formats = require('../formats.cjs');
const time = require('../time.cjs');
const {createItem} = require('./items.cjs');

const IMPORT_FORMATS = ['bitwarden_json', 'bitwarden_csv', 'chrome_csv'];
const EXPORT_FORMATS = ['json', 'csv', 'encrypted_json'];
const CSV_HEADER = ['folder', 'favorite', 'type', 'name', 'notes', 'fields', 'reprompt', 'login_uri', 'login_username', 'login_password', 'login_totp'];
const ORG_CSV_HEADER = ['collections', ...CSV_HEADER.slice(1)];

// Each format as a list of folders (or collections) by name and items as item tool input.
function readFile(format, contents, filePassword) {
  if (format === 'bitwarden_json') {
    let file;
    try { file = JSON.parse(contents); } catch { fail('invalid_value', 'Import error: the file is not valid JSON.'); }
    if (file?.encrypted && file.passwordProtected) {
      try { file = JSON.parse(formats.unprotect(file, filePassword)); } catch (error) { if (error.code) throw error; fail('invalid_value', 'Import error: the decrypted file is not valid JSON.'); }
    } else if (file?.encrypted) {
      fail('not_supported', 'An account restricted export needs the exporting account\'s encryption key, which the App does not hold. Export it again as password protected.');
    }
    if (!Array.isArray(file?.items)) fail('invalid_value', 'Import error: the file has no items list.');
    const groups = (file.folders || file.collections || []).map(f => ({ref:f.id, name:String(f.name || '').trim()})).filter(f => f.name);
    return {groups, rows:file.items.map(raw => ({identifier:raw?.name ?? '', ...formats.fromBitwardenItem(raw)}))};
  }
  const rows = formats.parseCsv(contents), groups = [];
  const group = name => { if (name && !groups.some(g => g.name === name)) groups.push({ref:name, name}); return name || null; };
  if (format === 'chrome_csv') {
    if (rows.length && !('url' in rows[0] && 'password' in rows[0])) fail('invalid_value', 'Import error: a Chrome file has the columns name, url, username, password and note.');
    return {groups, rows:rows.map(r => ({identifier:r.name, input:{type:'login', name:r.name || r.url || '--', notes:r.note || null,
      login:{username:r.username || null, password:r.password || null, totp:null, uris:r.url ? [{uri:r.url, match:null}] : []}, folder_ref:null, collection_refs:[]}}))};
  }
  if (rows.length && !('login_uri' in rows[0])) fail('invalid_value', 'Import error: a Bitwarden CSV file has the columns ' + CSV_HEADER.join(', ') + '.');
  return {groups, rows:rows.map(r => {
    const type = r.type ? r.type.trim().toLowerCase() : 'login';
    if (!['login', 'note'].includes(type)) return {identifier:r.name, skip:'Bitwarden CSV files hold only logins and secure notes.'};
    const input = {type, name:r.name || '--', notes:r.notes || null, favorite:r.favorite === '1', reprompt:r.reprompt === '1',
      fields:formats.csvToFields(r.fields), folder_ref:group(r.folder?.trim()), collection_refs:(r.collections || '').split(',').map(s => group(s.trim())).filter(Boolean)};
    if (type === 'login') input.login = {username:r.login_username || null, password:r.login_password || null, totp:r.login_totp || null,
      uris:(r.login_uri || '').split(',').map(u => u.trim()).filter(Boolean).map(uri => ({uri, match:null}))};
    return {identifier:r.name, input};
  })};
}
// Import into an organization needs the owner or admin role, or the custom import permission.
function needImportRights(org) {
  const me = myMember(org);
  if (!['owner', 'admin'].includes(me.role) && !(me.role === 'custom' && me.permissions.access_import_export)) {
    fail('organization_access_denied', 'You lack the necessary permissions to import into ' + org.name + '.');
  }
}
// The file name carries the local time of the export as YYYYMMDDHHMMSS.
const stamp = (now, zone) => time.iso(Date.parse(now), zone).slice(0, 19).replace(/[-T:]/g, '');

const WRITES = {
  'keyhollow.vault.import'(ctx, data, args) {
    if (!IMPORT_FORMATS.includes(args.format)) fail('invalid_value', 'Select the format of the import file: ' + IMPORT_FORMATS.join(', ') + '.');
    if (typeof args.contents !== 'string' || !args.contents.trim()) fail('invalid_value', 'Select a file.');
    const now = ctx.virtual_now, org = args.organization_id ? access.needConfirmed(data, args.organization_id) : null;
    if (org) needImportRights(org);
    if (org && args.folder_id) fail('invalid_value', 'My folders apply to My vault; choose a shared folder for an organization.');
    if (!org && args.collection_id) fail('invalid_value', 'Shared folders belong to an organization; choose the organization too.');
    const target = org ? (args.collection_id ? find(org.collections, args.collection_id, 'Shared folder') : null)
      : (args.folder_id ? find(data.folders, args.folder_id, 'Folder') : null);
    if (org && target && !access.writableCollections(org).includes(target)) fail('organization_access_denied', 'You cannot add items to shared folder ' + target.name + '.');
    const {groups, rows} = readFile(args.format, args.contents, args.file_password);
    // As in the web vault, the file's folders are nested under the chosen destination, and
    // items with no folder go into the destination itself.
    const nameFor = g => target ? target.name + '/' + g.name : g.name;
    const refs = new Map(), created = [];
    for (const g of groups) {
      const list = org ? org.collections : data.folders;
      let record = list.find(r => r.name === nameFor(g));
      if (record && org && !access.writableCollections(org).includes(record)) fail('organization_access_denied', 'You cannot add items to shared folder ' + record.name + '.');
      if (!record) {
        if (org) {
          const limit = PLANS[org.plan].max_collections;
          if (limit !== null && org.collections.length >= limit) fail('plan_required', `Free organizations may have up to ${limit} shared folders. Upgrade to a paid plan to add more shared folders.`);
          record = {id:nextId(data, 'collection'), name:nameFor(g), external_id:null, access:[{member_id:org.my_member_id, group_id:null, level:'manage'}]};
          org.collections.push(record);
          orgEvents.recordMine(data, org, 1300, {collection_id:record.id}, now);
        } else {
          record = {id:nextId(data, 'folder'), name:nameFor(g), revision_date:now};
          data.folders.push(record);
        }
        created.push(record.id);
      }
      refs.set(g.ref, record.id);
    }
    const counts = {login:0, card:0, identity:0, note:0, ssh_key:0}, skipped = [];
    for (const row of rows) {
      if (row.skip) { skipped.push({identifier:row.identifier || null, description:row.skip}); continue; }
      const {folder_ref, collection_refs, password_history = [], ...input} = row.input;
      let item;
      if (org) {
        const ids = [...new Set(collection_refs.map(r => refs.get(r)).filter(Boolean))];
        if (!ids.length && target) ids.push(target.id);
        if (!ids.length) fail('invalid_value', 'File contains unassigned items.');
        item = createItem(data, ctx, input, {organization_id:org.id, collection_ids:ids});
      } else {
        item = createItem(data, ctx, {...input, folder_id:refs.get(folder_ref) ?? target?.id ?? null});
      }
      // The file's password history comes along, as Bitwarden's importer keeps it.
      item.password_history = password_history.filter(h => Date.parse(h.last_used_date) <= Date.parse(ctx.virtual_now));
      counts[input.type] += 1;
    }
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    return {imported:{...counts, [org ? 'collections' : 'folders']:created.length}, total, skipped,
      message:`A total of ${total} items were imported.`};
  },
  'keyhollow.vault.export'(ctx, data, args) {
    needMasterPassword(data, args.master_password);
    if (!EXPORT_FORMATS.includes(args.format)) fail('invalid_value', 'The file format is json, csv or encrypted_json.');
    if (args.format === 'encrypted_json' && !args.file_password) fail('invalid_value', 'File password: Input is required.');
    const now = ctx.virtual_now, zone = data.account.time_zone;
    let org = null, items;
    if (args.organization_id) {
      org = access.needConfirmed(data, args.organization_id);
      // "Export from" lists organizations where the user manages at least one shared folder;
      // owners and admins export the whole organization vault, others the folders they manage.
      const managed = org.collections.filter(c => access.collectionAccess(org, c)?.manage).map(c => c.id);
      const admin = ['owner', 'admin'].includes(myMember(org).role) || (myMember(org).role === 'custom' && myMember(org).permissions.access_import_export);
      if (!admin && !managed.length) fail('organization_access_denied', 'You lack the necessary permissions to export from ' + org.name + '.');
      items = data.items.filter(i => i.organization_id === org.id && !i.deleted_at && (admin || i.collection_ids.some(c => managed.includes(c))));
    } else {
      items = data.items.filter(i => i.organization_id === null && !i.deleted_at);
    }
    let contents, mime = 'application/json';
    if (args.format === 'csv') {
      // Bitwarden's CSV holds logins and secure notes only.
      const rows = items.filter(i => ['login', 'note'].includes(i.type)).map(i => ({
        folder:data.folders.find(f => f.id === i.folder_id)?.name ?? '', collections:org ? org.collections.filter(c => i.collection_ids.includes(c.id)).map(c => c.name).join(',') : '',
        favorite:i.favorite ? '1' : '', type:i.type, name:i.name, notes:i.notes ?? '', fields:formats.fieldsToCsv(i.fields), reprompt:i.reprompt ? '1' : '0',
        login_uri:i.login?.uris.map(u => u.uri).join(',') ?? '', login_username:i.login?.username ?? '', login_password:i.login?.password ?? '', login_totp:i.login?.totp ?? ''}));
      contents = formats.toCsv(org ? ORG_CSV_HEADER : CSV_HEADER, rows);
      mime = 'text/csv';
    } else {
      const body = org ? {encrypted:false, collections:org.collections.map(c => ({id:c.id, organizationId:org.id, name:c.name, externalId:c.external_id})),
        items:items.map(formats.toBitwardenItem)}
        : {encrypted:false, folders:data.folders.map(f => ({id:f.id, name:f.name})), items:items.map(formats.toBitwardenItem)};
      const json = JSON.stringify(body, null, 2);
      contents = args.format === 'json' ? json : JSON.stringify(formats.protect(json, args.file_password, draw(data, 'export')), null, 2);
    }
    if (org) orgEvents.recordMine(data, org, 1602, {}, now);
    else orgEvents.recordUser(data, 1007, now);
    const prefix = 'bitwarden_' + (args.format === 'encrypted_json' ? 'encrypted_' : '') + (org ? 'org_' : '') + 'export_';
    return {file_name:prefix + stamp(now, zone) + (args.format === 'csv' ? '.csv' : '.json'), mime_type:mime, contents, item_count:items.length,
      message:'Vault data exported'};
  }
};
module.exports = {READS:{}, WRITES, IMPORT_FORMATS, EXPORT_FORMATS};
