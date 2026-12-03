'use strict';
// Account slice: quorumble.account.get (profile, organization, policy, auto-delete days in effect, storage with status,
// her defaults and the locked settings). accountView is shared with account.settings.update (src/lifecycle.cjs).
const c = require('./common.cjs');
const rules = require('./time-rules.cjs');

const SETTING_KEYS = ['waiting_room', 'who_can_join', 'join_before_host', 'passcode_new_meetings', 'auto_recording', 'transcript', 'summary', 'summary_recipients', 'save_chat'];
function accountView(ctx, data) {
  const n = rules.autoDeleteDays(data), s = data.settings, org = data.org;
  return {id:data.account_id, account_id:data.account_id, user:c.copy(data.user),
    org:{org_id:org.org_id, name:org.name, domain:org.domain, members:c.copy(org.members)},
    policy:c.copy(org.policy), auto_delete:{days:n.days, source:n.source}, storage:rules.storage(data, c.now(ctx)),
    settings:{...Object.fromEntries(SETTING_KEYS.map(k => [k, s[k]])), auto_delete_days:s.auto_delete_days},
    locks:SETTING_KEYS.filter(k => Object.hasOwn(org.locks, k)).map(k => ({setting:k, value:org.locks[k]}))};
}
module.exports = {
  ops:{'account.get':(ctx, data) => ({account:accountView(ctx, data)})},
  events:{},
  accountView, SETTING_KEYS
};
