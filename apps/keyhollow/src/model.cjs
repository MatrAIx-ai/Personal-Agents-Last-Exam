'use strict';
// Record consistency for seeds and for the data after every commit. Core runs the
// seed schema first; these checks cover what a schema cannot express: the accounts and
// their binding, references between records, statuses that must agree with their times,
// and the ID counters. Each area checks one account's view with validate and the shared
// records once with validateShared.
const {fail} = require('./domain-utils.cjs');
const AREAS = require('./areas/index.cjs');
const accounts = require('./accounts.cjs');

const RUN_ACCOUNT = /^account-[1-9][0-9]*$/;
// Every record with a counter-made ID, as [kind, list], across the whole seed.
const counted = data => {
  const accs = data.accounts, orgs = data.organizations, items = accounts.allItems(data);
  const bills = [...accs.map(a => a.account.billing), ...orgs.map(o => o.billing)];
  return [
    ['item', items], ['folder', accs.flatMap(a => a.folders)], ['attachment', items.flatMap(i => i.attachments)],
    ['generated', accs.flatMap(a => a.generator.history)], ['auth_request', accs.flatMap(a => a.session.auth_requests)],
    ['device', accs.flatMap(a => a.account.devices)], ['send', accounts.allSends(data)],
    ['emergency', accs.flatMap(a => [...a.emergency.trusted, ...a.emergency.granted])], ['organization', orgs],
    ['member', orgs.flatMap(o => o.members)], ['group', orgs.flatMap(o => o.groups)], ['collection', orgs.flatMap(o => o.collections)],
    ['event', orgs.flatMap(o => o.events)], ['invoice', bills.flatMap(b => b.invoices)], ['transaction', bills.flatMap(b => b.transactions)],
    // Accounts created during a run take counter IDs; the seed's own accounts are named by the binding.
    ['account', accs.filter(a => RUN_ACCOUNT.test(a.account_id)).map(a => ({id:a.account_id}))]];
};

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  const bound = ctx.binding.accounts.filter(a => a.app_id === ctx.app_id);
  if (!people.has(data.owner_person_id) || !bound.some(a => a.account_id === data.account_id && a.owner_person_id === data.owner_person_id)) {
    bad('The account and its owner must be in the binding.');
  }
  const ids = data.accounts.map(a => a.account_id);
  if (new Set(ids).size !== ids.length) bad('Two accounts share one ID.');
  const top = accounts.findAccount(data, data.account_id);
  if (!top || top.owner_person_id !== data.owner_person_id) bad('The bound account must be one of the seed\'s accounts, with the same owner.');
  for (const a of data.accounts) {
    // An account the seed brings belongs to a person of the binding; one created in a run belongs to no one the binding knows.
    if (a.owner_person_id === null ? !RUN_ACCOUNT.test(a.account_id) : !bound.some(b => b.account_id === a.account_id && b.owner_person_id === a.owner_person_id)) {
      bad('Account ' + a.account_id + ' and its owner must be in the binding, or be an account created in the run without an owner.');
    }
  }
  const emails = data.accounts.filter(a => !a.account.deleted_at).map(a => a.account.email.toLowerCase());
  if (new Set(emails).size !== emails.length) bad('Two accounts sign in with the same email address.');
  if (!accounts.findAccount(data, data.session.account_id)) bad('The session names an account the seed does not have.');
  const helpers = {people,
    unique:(list, what) => { if (new Set(list.map(r => r.id)).size !== list.length) bad('Duplicate ' + what + ' ID.'); },
    // Runs a check written for tool input and reports its failure as a seed problem.
    checked:(fn, where) => { try { fn(); } catch (error) { if (error.code === 'invalid_seed') throw error; bad(where + ': ' + error.message); } }};
  for (const area of AREAS) area.validateShared?.(data, bad, helpers);
  for (const a of data.accounts) {
    accounts.peek(data, a.account_id, view => { for (const area of AREAS) area.validate?.(view, bad, helpers); });
  }
  // IDs come from one counter per kind for the whole seed, so they are unique across
  // accounts and a counter may not lag behind them.
  for (const [kind, list] of counted(data)) {
    helpers.unique(list, kind);
    for (const record of list) if (Number(record.id.slice(kind.length + 1)) > data.counters[kind]) bad('Counter ' + kind + ' is behind ID ' + record.id + '.');
  }
}

// Hooks Core uses for asset bundles. Items and Sends are the records, and both can own
// files; Core expects one object per record, so the two lists stay the same length.
// Core keeps every file under the bound account, whichever account's record owns it.
const records = data => [...accounts.allItems(data), ...accounts.allSends(data)];
const objects = data => records(data).map(r => r.id);
const assetReferences = data => [...accounts.allItems(data).flatMap(i => i.attachments.map(a => ({asset_id:a.asset_id, object_type:'item', object_id:i.id}))),
  ...accounts.allSends(data).filter(s => s.file).map(s => ({asset_id:s.file.asset_id, object_type:'send', object_id:s.id}))];
module.exports = {validateSeed, records, objects, references:() => [], assetReferences};
