'use strict';
// My folders. As in the web vault, nesting lives in the stored name, a path joined
// by "/", while the dialog takes a name without "/" and a "Nest folder under" choice.
const {fail} = require('../domain-utils.cjs');
const {nextId, find} = require('../core/ids.cjs');
const {itemAccess, unassigned} = require('../core/access.cjs');

const parentOf = (data, folder) => {
  const cut = folder.name.lastIndexOf('/');
  return cut < 0 ? null : data.folders.find(f => f.name === folder.name.slice(0, cut)) ?? null;
};
const inside = (folder, other) => other.name.startsWith(folder.name + '/');
function folderView(data, folder) {
  // Item counts cover the folder and every folder nested under it, each item once.
  const ids = new Set([folder.id, ...data.folders.filter(f => inside(folder, f)).map(f => f.id)]);
  const parent = parentOf(data, folder);
  return {id:folder.id, name:folder.name, display_name:parent ? folder.name.slice(parent.name.length + 1) : folder.name,
    parent_id:parent?.id ?? null, nested_folders:data.folders.filter(f => parentOf(data, f) === folder).length,
    items:data.items.filter(i => ids.has(i.folder_id) && !i.deleted_at && !i.archived_at && !unassigned(i) && itemAccess(data, i).visible).length, revision_date:folder.revision_date};
}
function checkName(name) {
  const clean = typeof name === 'string' ? name.trim() : '';
  if (!clean) fail('invalid_value', 'Enter a name.');
  if (clean.includes('/')) fail('invalid_value', '/ is not allowed in folder names. Remove the /.');
  return clean;
}

const READS = {
  'keyhollow.folders.list'(ctx, data) {
    return {folders:[...data.folders].sort((a, b) => a.name.localeCompare(b.name)).map(f => folderView(data, f))};
  }
};

const WRITES = {
  'keyhollow.folder.create'(ctx, data, args) {
    const name = checkName(args.name), parent = args.parent_id ? find(data.folders, args.parent_id, 'Folder') : null;
    const folder = {id:nextId(data, 'folder'), name:parent ? parent.name + '/' + name : name, revision_date:ctx.virtual_now};
    data.folders.push(folder);
    return {folder:folderView(data, folder), message:'Folder added'};
  },
  'keyhollow.folder.update'(ctx, data, args) {
    const folder = find(data.folders, args.id, 'Folder'), current = folderView(data, folder);
    const name = args.name === undefined ? current.display_name : checkName(args.name);
    const parentId = args.parent_id === undefined ? current.parent_id : args.parent_id;
    const parent = parentId ? find(data.folders, parentId, 'Folder') : null;
    if (parent && (parent === folder || inside(folder, parent))) fail('invalid_value', 'A folder cannot be nested under itself or a folder inside it.');
    const before = folder.name, after = parent ? parent.name + '/' + name : name;
    if (before === after) fail('invalid_value', 'The update changes nothing.');
    // Nested folders keep their place under the renamed folder.
    for (const f of data.folders) if (f.name.startsWith(before + '/')) Object.assign(f, {name:after + f.name.slice(before.length), revision_date:ctx.virtual_now});
    Object.assign(folder, {name:after, revision_date:ctx.virtual_now});
    return {folder:folderView(data, folder), message:'Folder edited'};
  },
  'keyhollow.folder.delete'(ctx, data, args) {
    const folder = find(data.folders, args.id, 'Folder');
    // The folder is removed from every item it was applied to; the items stay, and so do nested folders.
    const cleared = data.items.filter(i => i.folder_id === folder.id).map(i => i.id);
    for (const item of data.items) if (item.folder_id === folder.id) Object.assign(item, {folder_id:null, revision_date:ctx.virtual_now});
    data.folders = data.folders.filter(f => f !== folder);
    return {id:folder.id, cleared_item_ids:cleared, message:'Folder deleted'};
  }
};
function validate(data, bad, {unique}) {
  unique(data.folders, 'folder');
  for (const f of data.folders) if (f.name.split('/').some(part => !part.trim())) bad('Folder ' + f.id + ' has an empty part in its path.');
}
module.exports = {READS, WRITES, folderView, validate};
