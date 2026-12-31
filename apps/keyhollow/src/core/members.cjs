'use strict';
// Organization members and the accounts behind them. A member whose person has an
// account in the seed is linked to it once they accept the invitation, as Bitwarden's
// server links an organization user to a user; the App then reads that member's name,
// two-step login and other memberships from the account. For a member outside the seed
// the member record carries what the server would know.
const {findAccount} = require('../accounts.cjs');

const JOINED = ['accepted', 'confirmed'];
const linkedAccount = (data, m) => m.account_id ? findAccount(data.seed, m.account_id) ?? null : null;
const accountTwoStep = account => account.two_step.authenticator.enabled || account.two_step.email.enabled;
const twoStepOf = (data, m) => { const a = linkedAccount(data, m); return a ? accountTwoStep(a.account) : m.two_step_enabled; };
function inOtherOrganizations(data, org, m) {
  if (!m.account_id) return m.in_other_organizations;
  return data.seed.organizations.some(o => o.id !== org.id && o.members.some(x => x.account_id === m.account_id && JOINED.includes(x.status)));
}
// Removes a member with every access they had; the organization stays for the others.
function dropMember(data, org, member) {
  org.members = org.members.filter(m => m !== member);
  for (const g of org.groups) g.member_ids = g.member_ids.filter(id => id !== member.id);
  for (const c of org.collections) c.access = c.access.filter(a => a.member_id !== member.id);
  // An item's history keeps the change but can no longer name a member who has gone.
  for (const item of data.items) if (item.organization_id === org.id) for (const r of item.revisions) if (r.actor_member_id === member.id) r.actor_member_id = null;
}
module.exports = {linkedAccount, accountTwoStep, twoStepOf, inOtherOrganizations, dropMember};
