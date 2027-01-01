'use strict';
// Several accounts in one seed. Each account keeps its own profile, browser session part,
// preferences, folders, personal items, Sends, generator and emergency access; the
// organizations, their items, the reference records, the notices and the ID counters are
// shared by the whole seed. The area modules are written for one account at a time, so a
// tool or an event works on a view of one account: the view holds that account's records
// and the organizations it belongs to, and writing the view back stores every change in
// its place in the seed.
//
// Two parts of a view are not plain references to the seed:
// - An organization item's folder and favourite belong to each member, as on Bitwarden's
//   server, so the view shows a copy of each organization item with the account's own
//   folder and favourite, and writing back keeps the item's content shared and the
//   folder and favourite in the account's organization_item_settings.
// - An emergency access record between two accounts of the seed is stored once, in the
//   grantor's trusted list, and the grantee's view lists it among its grants.
const {fail} = require('./domain-utils.cjs');
const actor = require('./core/actor.cjs');

const SHARED_SESSION = ['account_id', 'status', 'since', 'remembered_email', 'challenge'];
const OWN_SESSION = ['device_id', 'two_step_remembered_until', 'auth_requests'];
const OWN = ['account', 'preferences', 'domain_rules', 'generator', 'folders', 'pinned_shared_folders', 'sends'];
const SHARED = ['signups', 'reference', 'exposure', 'notices', 'counters'];

const sameEmail = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
const findAccount = (seed, id) => seed.accounts.find(a => a.account_id === id);
// The account that signs in with this address; a deleted account no longer does.
const accountByEmail = (seed, email) => seed.accounts.find(a => !a.account.deleted_at && sameEmail(a.account.email, email));
const memberOf = (org, accountId) => org.members.find(m => m.account_id === accountId);
const pick = (record, keys) => Object.fromEntries(keys.map(k => [k, record[k]]));
// Items in the order they were created, as one account's vault always listed them.
const byNumber = (a, b) => Number(a.id.slice(5)) - Number(b.id.slice(5));
// The seed's grants to an account from other accounts of the seed, with each grantor.
function linkedGrants(seed, accountId) {
  const out = new Map();
  for (const other of seed.accounts) {
    if (other.account_id === accountId) continue;
    for (const e of other.emergency.trusted) if (e.grantee.account_id === accountId) out.set(e, other.account_id);
  }
  return out;
}

// Opens the view of one account. allOrganizations lists every organization of the seed,
// for the Infra events that act on an organization rather than on an account.
function open(seed, accountId, {allOrganizations = false} = {}) {
  const rec = findAccount(seed, accountId);
  if (!rec) fail('not_found', 'Account ' + accountId + ' does not exist in this seed.');
  const organizations = seed.organizations.filter(o => allOrganizations || memberOf(o, accountId));
  const settings = new Map(rec.organization_item_settings.map(s => [s.item_id, s]));
  const originals = new Map();
  const shared = organizations.flatMap(o => o.items.map(item => {
    const own = settings.get(item.id), copy = {...item, folder_id:own?.folder_id ?? null, favorite:own?.favorite ?? false};
    originals.set(copy, item);
    return copy;
  }));
  const linked = linkedGrants(seed, accountId);
  const view = {account_id:rec.account_id, owner_person_id:rec.owner_person_id, random_seed:seed.random_seed,
    ...pick(rec, OWN), session:{...pick(seed.session, SHARED_SESSION), ...pick(rec.session, OWN_SESSION)},
    items:[...rec.items, ...shared].sort(byNumber), emergency:{trusted:rec.emergency.trusted, granted:[...rec.emergency.granted, ...linked.keys()]},
    organizations, ...pick(seed, SHARED)};
  // Not enumerable, so a copy or a serialisation of the view never carries the whole seed.
  Object.defineProperty(view, 'seed', {value:seed});
  Object.defineProperty(view, 'scope', {value:{rec, organizations:[...organizations], originals, linked}});
  actor.push(accountId);
  return view;
}
const close = () => actor.pop();

// Stores every change the view holds back in the seed.
function commit(view) {
  const {seed} = view, {rec, organizations:before, originals, linked} = view.scope;
  for (const key of OWN) rec[key] = view[key];
  for (const key of SHARED) seed[key] = view[key];
  for (const key of SHARED_SESSION) seed.session[key] = view.session[key];
  for (const key of OWN_SESSION) rec.session[key] = view.session[key];
  rec.items = view.items.filter(i => i.organization_id === null);
  // Organizations the view removed are deleted; organizations it added are new.
  const kept = new Set(view.organizations), known = new Set(seed.organizations);
  seed.organizations = [...seed.organizations.filter(o => !before.includes(o) || kept.has(o)), ...view.organizations.filter(o => !known.has(o))];
  // Organization items: shared content back to the stored record, folder and favourite to the account.
  const recordOf = new Map(), settings = [];
  for (const item of view.items) {
    if (item.organization_id === null) continue;
    const record = originals.get(item) ?? item;
    if (record !== item) Object.assign(record, item);
    if (item.folder_id !== null || item.favorite) settings.push({item_id:item.id, folder_id:item.folder_id, favorite:item.favorite});
    Object.assign(record, {folder_id:null, favorite:false});
    recordOf.set(record, item.organization_id);
  }
  for (const org of seed.organizations) {
    if (before.includes(org) || !known.has(org)) {
      const existing = org.items.filter(r => recordOf.has(r));
      org.items = [...existing, ...[...recordOf].filter(([r, id]) => id === org.id && !existing.includes(r)).map(([r]) => r)];
    }
  }
  rec.organization_item_settings = settings;
  // Emergency access: grants from outside the seed stay with the grantee; a grant from
  // another account that the grantee removed leaves the grantor's list.
  rec.emergency = {trusted:view.emergency.trusted, granted:view.emergency.granted.filter(e => !linked.has(e))};
  for (const [e, grantorId] of linked) {
    if (view.emergency.granted.includes(e)) continue;
    const grantor = findAccount(seed, grantorId);
    grantor.emergency.trusted = grantor.emergency.trusted.filter(x => x !== e);
  }
  tidy(seed);
}

// Per-account choices that name organization records an account no longer reaches: an
// organization item's folder or favourite, and a pinned shared folder.
function tidy(seed) {
  for (const a of seed.accounts) {
    const orgs = seed.organizations.filter(o => memberOf(o, a.account_id));
    const items = new Set(orgs.flatMap(o => o.items.map(i => i.id))), collections = new Set(orgs.flatMap(o => o.collections.map(c => c.id)));
    if (a.organization_item_settings.some(s => !items.has(s.item_id))) a.organization_item_settings = a.organization_item_settings.filter(s => items.has(s.item_id));
    if (a.pinned_shared_folders.some(id => !collections.has(id))) a.pinned_shared_folders = a.pinned_shared_folders.filter(id => collections.has(id));
  }
}

// Runs fn on the view of one account and stores what it changed.
function run(seed, accountId, fn, options) {
  const view = open(seed, accountId, options);
  try {
    const out = fn(view);
    commit(view);
    return out;
  } finally { close(); }
}
// Runs fn on the view of one account without storing anything, for reads and checks.
function peek(seed, accountId, fn, options) {
  const view = open(seed, accountId, options);
  try { return fn(view); } finally { close(); }
}

// Every record a tool can name by ID, across the whole seed.
const allItems = seed => [...seed.accounts.flatMap(a => a.items), ...seed.organizations.flatMap(o => o.items)];
const allSends = seed => seed.accounts.flatMap(a => a.sends);
const holderOf = (seed, list, id) => seed.accounts.find(a => list(a).some(r => r.id === id))?.account_id ?? null;

module.exports = {open, close, commit, run, peek, tidy, findAccount, accountByEmail, memberOf, sameEmail, allItems, allSends, holderOf,
  SHARED_SESSION, OWN_SESSION};
