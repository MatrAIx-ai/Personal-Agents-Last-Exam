'use strict';
// Send: the list, the drawer, the public access page and the event for a recipient opening a link.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, int, bool, kindId, tool} = c;
const {DELETION} = require('../../src/areas/sends.cjs');

const send = obj({id:kindId('send'), access_id:{type:'string', pattern:'^[A-Za-z0-9_-]{22}$'}, type:en('text', 'file'), name:str(1, 1000),
  notes:nul(str(1, 10000)), text:nul(obj({text:str(1, 10000), hidden:bool})), file:nul(obj({file_name:str(1, 160), size:int(0), asset_id:str(1, 100)})),
  password:nul(obj({salt:str(1, 100), hash:str(1, 200)})), max_access_count:nul(int(1)), access_count:int(0), deletion_date:dt, expiration_date:nul(dt),
  hide_email:bool, disabled:bool, created_at:dt, revision_date:dt});

const sendType = en('text', 'file');
const rowProps = {id:any, type:sendType, name:any, deletion_date:dt, expiration_date:nul(dt), password_protected:bool, expired:bool,
  max_access_count_reached:bool, pending_deletion:bool, disabled:bool, policy_disabled:bool, available:bool};
const row = obj(rowProps);
const view = obj({...rowProps, notes:nul(any), text:nul(obj({text:any, hidden:bool})), file:nul(obj({file_name:any, size:int(0)})), link:nul(any),
  max_access_count:nul(int(1)), access_count:int(0), views_left:nul(int(0)), hide_email:bool, created_at:dt, revision_date:dt});
const file = obj({filename:any, mime_type:any, base64:{type:'string', maxLength:1500000}, sha256:any, media:c.loose}, ['filename', 'mime_type', 'base64', 'sha256']);
const deletion = en(...Object.keys(DELETION));
const options = {name:any, notes:nul(any), hide_text:bool, deletion, max_access_count:nul({type:'integer'}), password:any, hide_email:bool};

const tools = [
  tool('keyhollow.sends.list', true, 'List Sends as the Send page shows them, with their status flags and no content. search matches the name, private note, text and file name, ignoring case; type is text or file; sort by name (the default) or deletion_date, asc or desc. Also says whether a policy has removed Send and which types the Create menu offers (file Sends need Premium).',
    {search:any, type:any, sort:any, direction:en('asc', 'desc')},
    {sends:arr(row), count:int(0), send_removed:bool, available_types:arr(sendType)}),
  tool('keyhollow.send.get', true, 'Open one Send as the drawer shows it: text, file name and size, private note, options, access count and the Send link. The password is never returned.',
    {id:any}, {send:view}, ['id']),
  tool('keyhollow.send.create', false, 'Create a text Send (text, hide_text) or a file Send (file, Premium; up to 500 MB). deletion is one of "1 hour", "1 day", "2 days", "3 days", "7 days" (the default), "14 days" or "30 days"; the Send expires then too. Optional: max_access_count, password, hide_email and notes (the private note). Organization policies may remove Send, limit its types, fix the deletion date, require a password or forbid hiding the email.',
    {type:sendType, ...options, text:any, file}, {send:view, ...c.message, availability:any}, ['type', 'name']),
  tool('keyhollow.send.update', false, 'Edit a Send. Give only what changes; the file of a file Send cannot be replaced. A new deletion choice also moves the expiration. A password can be set only on a Send without one; use keyhollow.send.remove_password first. max_access_count null means no limit.',
    {id:any, ...options, text:any}, {send:view, ...c.message}, ['id']),
  tool('keyhollow.send.delete', false, 'Delete a Send for good. Allowed even when a policy has removed Send.', {id:any}, {id:any, ...c.message}, ['id']),
  tool('keyhollow.send.remove_password', false, 'Remove the password from a Send, unless a policy requires one.', {id:any}, {send:view, ...c.message}, ['id']),
  tool('keyhollow.send.access', false, 'Open a Send link as a recipient on the public page, with the password when the Send has one. Each successful opening counts one access. Refused once the Send is past its deletion or expiration date, has reached its maximum access count, or is disabled. A file Send returns its file.',
    {url:any, password:any},
    {send:obj({name:any, type:sendType, text:nul(obj({text:any, hidden:bool})),
      file:nul(obj({file_name:any, size:int(0), mime_type:any, base64:any, sha256:any})), sender_email:nul(any), expiration_date:nul(dt), warning:nul(any)}),
    ...c.message}, ['url'])
];
const events = [c.envelope('keyhollow.send.accessed', obj({send_id:c.ID}))];
module.exports = {seed:{}, accountSeed:{sends:arr(send, {maxItems:1000})}, tools, events};
