'use strict';
// Import data and Export vault.
const c = require('./common.cjs');
const {obj, arr, nul, any, int, tool} = c;
const {IMPORT_FORMATS, EXPORT_FORMATS} = require('../../src/areas/transfer.cjs');

const tools = [
  tool('keyhollow.vault.import', false, 'Import a file\'s text into My vault (with an optional destination folder_id) or an organization (organization_id and an optional collection_id). Formats: ' + IMPORT_FORMATS.join(', ') + '. A password-protected Bitwarden JSON file needs file_password.',
    {format:any, contents:{type:'string', maxLength:5000000}, organization_id:nul(any), folder_id:nul(any), collection_id:nul(any), file_password:any},
    {imported:obj({login:int(0), card:int(0), identity:int(0), note:int(0), ssh_key:int(0), folders:int(0), collections:int(0)},
      ['login', 'card', 'identity', 'note', 'ssh_key']), total:int(0), skipped:arr(obj({identifier:nul(any), description:any})), ...c.message},
    ['format', 'contents']),
  tool('keyhollow.vault.export', false, 'Export My vault, or an organization\'s vault, after the master password. Formats: ' + EXPORT_FORMATS.join(', ') + ' (password protected with file_password). Returns the file name and text; a CSV holds logins and notes only.',
    {format:any, master_password:any, file_password:any, organization_id:nul(any)},
    {file_name:any, mime_type:any, contents:any, item_count:int(0), ...c.message}, ['format', 'master_password'])
];
module.exports = {seed:{}, tools, events:[]};
