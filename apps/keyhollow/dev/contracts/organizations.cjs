'use strict';
// Organizations. The record contract is complete; the Admin Console tools come in a later stage.
const c = require('./common.cjs');
const {obj, arr, nul, en, str, dt, date, int, bool, kindId, loose} = c;
const {LEVELS} = require('../../src/core/access.cjs');
const {PLANS} = require('../../src/core/plans.cjs');

const PERMISSIONS = ['access_event_logs', 'access_import_export', 'access_reports', 'create_new_collections', 'edit_any_collection',
  'delete_any_collection', 'manage_groups', 'manage_sso', 'manage_policies', 'manage_users', 'manage_reset_password'];
const status = en('invited', 'accepted', 'confirmed', 'revoked');
const member = obj({id:kindId('member'), person_id:nul(c.ID), name:nul(str(1, 200)), email:c.email, role:en('owner', 'admin', 'user', 'custom'),
  permissions:obj(Object.fromEntries(PERMISSIONS.map(p => [p, bool]))), status, revoked_from:nul(en('invited', 'accepted', 'confirmed')),
  revocation_reason:nul(int(0, 4)), two_step_enabled:bool, invited_at:dt, accepted_at:nul(dt), confirmed_at:nul(dt), revoked_at:nul(dt)});
const organization = obj({id:kindId('organization'), name:str(1, 200), billing_email:c.email, plan:en(...Object.keys(PLANS)), seats:int(1), enabled:bool,
  created_at:dt, my_member_id:kindId('member'),
  settings:obj({allow_admin_access_all:bool, limit_collection_creation:bool, limit_collection_deletion:bool, limit_item_deletion:bool}),
  subscription:nul(obj({status:en('active', 'trialing', 'past_due', 'canceled', 'unpaid', 'incomplete'), started_at:dt, renews_on:nul(date),
    canceled_at:nul(dt), interval:en('annually', 'monthly'), storage_gb:int(0)})),
  billing:c.billing,
  members:arr(member, {minItems:1, maxItems:1000}),
  groups:arr(obj({id:kindId('group'), name:str(1, 100), external_id:nul(str(1, 300)), member_ids:arr(kindId('member'), {uniqueItems:true})}), {maxItems:500}),
  collections:arr(obj({id:kindId('collection'), name:str(1, 1000), external_id:nul(str(1, 300)),
    access:arr(obj({member_id:nul(kindId('member')), group_id:nul(kindId('group')), level:en(...Object.keys(LEVELS))}), {maxItems:2000})}), {maxItems:2000}),
  policies:arr(obj({type:int(0, 99), enabled:bool, data:loose, revision_date:dt}), {maxItems:50}),
  events:arr(obj({id:kindId('event'), type:int(1000, 2999), at:dt, acting_member_id:nul(kindId('member')), member_id:nul(kindId('member')),
    item_id:nul(kindId('item')), collection_id:nul(kindId('collection')), group_id:nul(kindId('group')), policy_type:nul(int(0, 99)),
    send_id:nul(kindId('send')), device_type:nul(c.deviceType), ip_address:nul(str(2, 45))}), {maxItems:100000})});
module.exports = {seed:{organizations:arr(organization, {maxItems:20})}, tools:[], events:[], PERMISSIONS};
