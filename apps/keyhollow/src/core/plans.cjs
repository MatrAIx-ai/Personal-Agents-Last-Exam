'use strict';
// Plans decide access, as on the web vault. The web vault reads abilities such as
// useEvents from its server; the App keeps the same table in code, taken from the
// Admin Console inventory (section 11) and the public pricing pages, so a dataset
// can change prices but never what a plan allows.
const time = require('../time.cjs');
const actor = require('./actor.cjs');
const {fail} = require('../domain-utils.cjs');

const PLANS = {
  free:{name:'Free', premium_for_members:false, totp:false, storage:false, groups:false, events:false, policies:false,
    custom_roles:false, reports:false, member_access_report:false, max_collections:2, max_seats:2},
  families:{name:'Families', premium_for_members:true, totp:true, storage:true, groups:false, events:false, policies:false,
    custom_roles:false, reports:true, member_access_report:false, max_collections:null, max_seats:6},
  teams:{name:'Teams', premium_for_members:true, totp:true, storage:true, groups:true, events:true, policies:false,
    custom_roles:false, reports:true, member_access_report:false, max_collections:null, max_seats:null},
  enterprise:{name:'Enterprise', premium_for_members:true, totp:true, storage:true, groups:true, events:true, policies:true,
    custom_roles:true, reports:true, member_access_report:true, max_collections:null, max_seats:null}
};
const PREMIUM_REQUIRED = 'A Premium membership is required to use this feature.';
// Every paid organization plan includes 5 GB of file storage, and more is sold in 1 GB
// steps at $4 per GB a year. Both figures are those of Bitwarden's plan list, which its web
// vault reads from https://api.bitwarden.com/plans (read on 1 January 2027); its public pricing
// pages do not give the storage price, so it is not part of the dataset's plan records.
const BASE_STORAGE_GB = 5, STORAGE_GB_ANNUAL_CENTS = 400, MAX_STORAGE_ADJUSTMENT = 99;
const FREE_ORGANIZATION = 'This feature is not available for free organizations. Switch to a paid plan to unlock more features.';

// A cancellation takes effect at the start of the renewal date, in the account's zone.
function personalPremiumStatus(premium, now, zone) {
  if (premium.status === 'pending_cancellation' && Date.parse(now) >= time.fromLocal(premium.renews_on, '00:00:00', zone)) return 'canceled';
  return premium.status;
}
// The acting account's own membership, or undefined in an organization it does not belong to.
const myMember = org => { const id = actor.current(); return id === null ? undefined : org.members.find(m => m.account_id === id); };
// An organization's data reaches the account holder only once confirmed in an enabled organization.
const confirmedIn = org => org.enabled && myMember(org)?.status === 'confirmed';

// Premium from any source: a personal subscription, or membership of an organization whose plan gives it.
function premiumSource(data, now) {
  if (['active', 'pending_cancellation'].includes(personalPremiumStatus(data.account.premium, now, data.account.time_zone))) return 'personal';
  if (data.organizations.some(o => confirmedIn(o) && PLANS[o.plan].premium_for_members)) return 'organization';
  return null;
}
function needPremium(data, now) {
  if (!premiumSource(data, now)) fail('plan_required', PREMIUM_REQUIRED);
}
function needOrganizationAbility(org, ability, message = FREE_ORGANIZATION) {
  if (!PLANS[org.plan][ability]) fail('plan_required', message);
}
module.exports = {PLANS, PREMIUM_REQUIRED, FREE_ORGANIZATION, BASE_STORAGE_GB, STORAGE_GB_ANNUAL_CENTS, MAX_STORAGE_ADJUSTMENT, personalPremiumStatus, myMember, confirmedIn, premiumSource, needPremium,
  needOrganizationAbility};
