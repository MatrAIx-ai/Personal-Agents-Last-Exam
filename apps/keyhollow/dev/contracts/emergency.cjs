'use strict';
// Emergency access, both sections. The record contract is complete; the tools come in a later stage.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, dt, kindId} = c;

const contact = obj({name:nul(str(1, 200)), email:c.email});
const common = {type:en('view', 'takeover'), wait_days:en(1, 2, 7, 14, 30, 90),
  status:en('invited', 'accepted', 'confirmed', 'recovery_initiated', 'recovery_approved'), created_at:dt, recovery_initiated_at:nul(dt),
  last_notification_at:nul(dt)};
// What a grantee sees after view access is approved: the grantor's items, read only.
const snapshotItem = obj({id:str(1, 100), type:c.itemType, ...c.content});
const seed = {emergency:obj({
  trusted:arr(obj({id:kindId('emergency'), grantee:contact, ...common}), {maxItems:100}),
  granted:arr(obj({id:kindId('emergency'), grantor:contact, ...common, vault_snapshot:nul(obj({taken_at:dt, items:arr(snapshotItem, {maxItems:10000})}))}), {maxItems:100})})};
module.exports = {seed, tools:[], events:[]};
