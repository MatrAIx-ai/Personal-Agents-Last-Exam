'use strict';
// Emergency access, both sections: trusted emergency contacts and designated as emergency contact.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, any, dt, int, bool, kindId, tool} = c;
const {WAIT_DAYS, TYPES, STATUSES} = require('../../src/areas/emergency.cjs');

const contact = obj({name:nul(str(1, 200)), email:c.email});
// A trusted contact with an account in the seed is named by it, and sees the record among their own grants.
const grantee = obj({account_id:nul(c.ID), name:nul(str(1, 200)), email:c.email});
const accessType = en(...TYPES), waitDays = en(...WAIT_DAYS), status = en(...STATUSES);
const common = {type:accessType, wait_days:waitDays, status, created_at:dt, recovery_initiated_at:nul(dt), last_notification_at:nul(dt)};
// What a grantee with view access sees: the grantor's items, read only. A grant holds them
// from the start, as the server does, and shows them only once access opens.
const snapshotItem = obj({id:str(1, 100), type:c.itemType, ...c.content});
const seed = {emergency:obj({
  trusted:arr(obj({id:kindId('emergency'), grantee, ...common}), {maxItems:100}),
  granted:arr(obj({id:kindId('emergency'), grantor:contact, ...common, vault_snapshot:nul(obj({taken_at:dt, items:arr(snapshotItem, {maxItems:10000})})),
    // A takeover sets the grantor's new master password, kept only as a salted hash.
    takeover:nul(obj({at:dt, master_password:obj({salt:str(1, 100), hash:str(1, 200)})}))}), {maxItems:100})})};

const row = obj({id:any, email:any, name:nul(any), type:accessType, access_level:en('View', 'Takeover'), wait_days:int(1), status, badge:nul(any),
  created_at:dt, recovery_initiated_at:nul(dt), access_opens_at:nul(dt), fingerprint_phrase:nul(any)});
const id = {id:any};
const result = {emergency:row, ...c.message};
const tools = [
  tool('keyhollow.emergency.list', true, 'Read Settings, Emergency access: "Trusted emergency contacts" (people the account holder lets in) and "Designated as emergency contact" (people who let the account holder in), each with access level, wait time and status. A request opens by itself once the wait time has passed, so the status is worked out from the current time. premium says whether contacts can be added or edited.',
    {}, {premium:bool, trusted:arr(row), granted:arr(row)}),
  tool('keyhollow.emergency.invite', false, 'Invite a trusted emergency contact by email (Premium). type is view (the default) or takeover; wait_days is 1, 2, 7 (the default), 14, 30 or 90.',
    {email:any, type:any, wait_days:{type:'integer'}}, result, ['email']),
  tool('keyhollow.emergency.update', false, 'Change a trusted contact\'s access level or wait time (Premium).', {...id, type:any, wait_days:{type:'integer'}}, result, ['id']),
  tool('keyhollow.emergency.reinvite', false, 'Send the invitation again to a trusted contact who has not accepted yet.', id, result, ['id']),
  tool('keyhollow.emergency.confirm', false, 'Confirm a trusted contact who accepted the invitation ("Needs confirmation"). The list shows the fingerprint phrase to compare first.', id, result, ['id']),
  tool('keyhollow.emergency.remove', false, 'Remove an emergency access record from either section.', id, {id:any, ...c.message}, ['id']),
  tool('keyhollow.emergency.approve', false, 'Approve a trusted contact\'s request before the wait time ends.', id, result, ['id']),
  tool('keyhollow.emergency.reject', false, 'Reject a trusted contact\'s request, pending or approved; the contact returns to confirmed.', id, result, ['id']),
  tool('keyhollow.emergency.accept', false, 'Accept an invitation to be someone\'s emergency contact. The grantor must then confirm.', id, result, ['id']),
  tool('keyhollow.emergency.request_access', false, 'Request emergency access to a grantor who has confirmed the account holder. Access opens when the grantor approves or when the wait time has passed. Refused while a request is already open.',
    id, result, ['id']),
  tool('keyhollow.emergency.view_vault', true, 'View the grantor\'s vault once view access is open: the list of items, or one item in full with item_id.',
    {...id, item_id:any}, {grantor:contact, taken_at:nul(dt), items:arr(obj({id:any, type:c.itemType, name:any, subtitle:nul(any)})), item:nul(snapshotItem)}, ['id']),
  tool('keyhollow.emergency.takeover', false, 'Set a new master password for the grantor once takeover access is open. It needs 12 characters or more and the same value in confirm_new_master_password.',
    {...id, new_master_password:any, confirm_new_master_password:any}, {strength:obj({score:int(0, 4), label:any, variant:any}), ...c.message},
    ['id', 'new_master_password', 'confirm_new_master_password'])
];
const events = [
  // account_id names the account of the seed being invited; without it the bound account is.
  c.envelope('keyhollow.emergency.invited', obj({account_id:c.ID, email:c.email, name:nul(str(1, 200)), type:accessType, wait_days:waitDays}, ['email'])),
  c.envelope('keyhollow.emergency.accepted', obj({id:c.ID, name:nul(str(1, 200))}, ['id'])),
  c.envelope('keyhollow.emergency.recovery_initiated', obj({id:c.ID}))
];
module.exports = {seed:{}, accountSeed:seed, tools, events};
