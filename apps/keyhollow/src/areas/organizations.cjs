'use strict';
// Organizations: plan, members, groups, shared folders, policies, billing and event
// logs. The records are defined and checked now; the Admin Console tools come in a
// later stage. Vault tools already use the roles and access levels kept here.
const {PLANS, myMember} = require('../core/plans.cjs');
const {TYPES: EVENT_TYPES} = require('../core/org-events.cjs');
const {checkBilling} = require('./billing.cjs');
const ms = Date.parse;
const SEATED = ['invited', 'accepted', 'confirmed'];

function validate(data, bad, {unique, people}) {
  unique(data.organizations, 'organization');
  unique(data.organizations.flatMap(o => o.members), 'member');
  unique(data.organizations.flatMap(o => o.groups), 'group');
  unique(data.organizations.flatMap(o => o.collections), 'shared folder');
  unique(data.organizations.flatMap(o => o.events), 'event');
  for (const org of data.organizations) {
    const where = 'Organization ' + org.id, plan = PLANS[org.plan], me = myMember(org);
    if (!me) bad(where + ' does not list the account holder as a member.');
    if (me.email.toLowerCase() !== data.account.email.toLowerCase() || me.person_id !== data.owner_person_id) bad(where + ': the account holder\'s member record names someone else.');
    for (const m of org.members) {
      if (m.person_id !== null && !people.has(m.person_id)) bad(where + ': member ' + m.id + ' refers to a person outside the binding.');
      const at = {accepted:m.accepted_at, confirmed:m.confirmed_at, revoked:m.revoked_at};
      const reached = {invited:true, accepted:['accepted', 'confirmed'].includes(m.status) || ['accepted', 'confirmed'].includes(m.revoked_from),
        confirmed:m.status === 'confirmed' || m.revoked_from === 'confirmed', revoked:m.status === 'revoked'};
      for (const step of ['accepted', 'confirmed', 'revoked']) if ((at[step] !== null) !== reached[step]) bad(where + ': member ' + m.id + ' has times that do not match its status.');
      if ((m.status === 'revoked') !== (m.revoked_from !== null)) bad(where + ': only a revoked member records the status it was revoked from.');
      const times = [m.invited_at, m.accepted_at, m.confirmed_at].filter(Boolean).map(ms);
      if (times.some((t, i) => i && t < times[i - 1])) bad(where + ': member ' + m.id + ' was confirmed before accepting or accepted before being invited.');
      if (m.role === 'custom' && !plan.custom_roles) bad(where + ': the ' + plan.name + ' plan has no custom role.');
      if (m.role !== 'custom' && Object.values(m.permissions).some(Boolean)) bad(where + ': only a custom member has custom permissions.');
    }
    if (!org.members.some(m => m.role === 'owner' && m.status === 'confirmed')) bad(where + ' has no confirmed owner.');
    const seated = org.members.filter(m => SEATED.includes(m.status)).length;
    if (seated > org.seats || (plan.max_seats !== null && org.seats > plan.max_seats)) bad(where + ' uses more seats than its plan allows.');
    const memberIds = new Set(org.members.map(m => m.id)), groupIds = new Set(org.groups.map(g => g.id));
    if (!plan.groups && org.groups.length) bad(where + ': the ' + plan.name + ' plan has no groups.');
    for (const g of org.groups) if (g.member_ids.some(id => !memberIds.has(id))) bad(where + ': group ' + g.id + ' lists someone who is not a member.');
    if (plan.max_collections !== null && org.collections.length > plan.max_collections) bad(where + ' has more shared folders than its plan allows.');
    for (const c of org.collections) {
      const keys = c.access.map(a => {
        if ((a.member_id === null) === (a.group_id === null)) bad(where + ': each access entry of ' + c.id + ' names one member or one group.');
        if ((a.member_id !== null && !memberIds.has(a.member_id)) || (a.group_id !== null && !groupIds.has(a.group_id))) bad(where + ': ' + c.id + ' gives access to someone outside the organization.');
        return a.member_id ?? a.group_id;
      });
      if (new Set(keys).size !== keys.length) bad(where + ': ' + c.id + ' lists one member or group twice.');
    }
    if (new Set(org.policies.map(p => p.type)).size !== org.policies.length) bad(where + ' lists a policy type twice.');
    if (!plan.policies && org.policies.some(p => p.enabled)) bad(where + ': the ' + plan.name + ' plan has no policies.');
    if (!plan.events && org.events.length) bad(where + ': the ' + plan.name + ' plan keeps no event logs.');
    for (const e of org.events) if (!EVENT_TYPES[e.type]) bad(where + ': event ' + e.id + ' has an unknown type ' + e.type + '.');
    if (org.events.some((e, i) => i && ms(e.at) < ms(org.events[i - 1].at))) bad(where + ': events are out of time order.');
    if ((org.plan === 'free') !== (org.subscription === null)) bad(where + ': only a paid plan has a subscription.');
    checkBilling(org.billing, where, bad);
  }
}
module.exports = {READS:{}, WRITES:{}, validate};
