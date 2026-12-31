'use strict';
// Real public records and the household's private exposure facts, read by URI
// matching, Domain rules and the reports.
const {GLOBAL_TYPES} = require('../domains.cjs');
const {validEmail} = require('../core/user.cjs');
const time = require('../time.cjs');
const PLAN_IDS = ['free', 'families', 'teams', 'enterprise', 'premium'];
// The public sources a reference record may come from; contribution/dataset*.json describes each.
const SOURCES = new Set(['sites-philadelphia', 'sites-united-states', 'hibp-breaches', 'bitwarden-server', '2fa-directory', 'bitwarden-pricing']);

// Have I Been Pwned's breach fields, in the order its API publishes them. A breach record
// keeps every one, in snake case, with its Name as the record ID.
const HIBP_FIELDS = ['Name', 'Title', 'Domain', 'BreachDate', 'AddedDate', 'ModifiedDate', 'PwnCount', 'Description', 'LogoPath', 'Attribution',
  'DisclosureUrl', 'DataClasses', 'IsVerified', 'IsFabricated', 'IsSensitive', 'IsRetired', 'IsSpamList', 'IsMalware', 'IsSubscriptionFree', 'IsStealerLog'];
const snake = name => name.replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase();
const breachRecord = published => ({id:published.Name, source_id:'hibp-breaches',
  ...Object.fromEntries(HIBP_FIELDS.map(k => [snake(k), structuredClone(published[k])]))});
// Whether Have I Been Pwned returns the breach for an address. Its API documentation says
// sensitive and retired breaches are never returned for an account, and Bitwarden's
// server asks with includeUnverified=false, so unverified breaches are left out too.
const searchable = breach => breach.is_verified && !breach.is_sensitive && !breach.is_retired;

function validateShared(data, bad) {
  const r = data.reference;
  for (const [kind, list] of Object.entries(r)) {
    if (new Set(list.map(x => x.id)).size !== list.length) bad('Reference ' + kind + ' repeat an ID.');
    for (const x of list) if (!SOURCES.has(x.source_id)) bad('Reference ' + kind + ' record ' + x.id + ' names an unknown source ' + x.source_id + '.');
  }
  for (const g of r.equivalent_domains) {
    if (GLOBAL_TYPES[g.type] !== g.id) bad('Equivalent domain group ' + g.id + ' does not carry Bitwarden\'s type number ' + g.type + '.');
  }
  for (const b of r.breaches) {
    if (!time.validDate(b.breach_date) || b.breach_date > b.added_date.slice(0, 10)) bad('Breach ' + b.id + ' must be added on or after its breach date.');
  }
  // The entries come from 2fa.directory's TOTP list, which the Inactive two-step login report reads.
  for (const e of r.two_factor_directory) if (!e.tfa.includes('totp')) bad('Two-step directory entry ' + e.id + ' does not list authenticator codes (totp).');
  for (const p of r.plans) if (!PLAN_IDS.includes(p.id)) bad('Plan ' + p.id + ' is not one the App knows.');
  const breaches = new Set(r.breaches.map(b => b.id));
  // The Data breach report checks an email address, ignoring case, so each address is listed once.
  const accounts = data.exposure.breached_accounts.map(a => a.account.toLowerCase());
  for (const a of data.exposure.breached_accounts) {
    if (!validEmail(a.account)) bad('Breached account ' + a.account + ' is not an email address.');
    if (a.breach_ids.some(id => !breaches.has(id))) bad('Breached account ' + a.account + ' names a breach that is not in the reference records.');
  }
  if (new Set(accounts).size !== accounts.length) bad('A breached account is listed twice.');
  if (new Set(data.exposure.password_exposures.map(e => e.sha1)).size !== data.exposure.password_exposures.length) bad('A password hash is listed twice.');
}
module.exports = {READS:{}, WRITES:{}, validateShared, PLAN_IDS, SOURCES, HIBP_FIELDS, snake, breachRecord, searchable};
