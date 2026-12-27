'use strict';
// Record consistency for seeds and for the data after every commit. Core runs the
// seed schema first; these checks cover what a schema cannot express: references
// between records, statuses that must agree with their times, and the ID counters.
const {fail} = require('./domain-utils.cjs');
const AREAS = require('./areas/index.cjs');

// Every record with a counter-made ID, as [kind, list].
const counted = data => [
  ['item', data.items], ['folder', data.folders], ['attachment', data.items.flatMap(i => i.attachments)], ['generated', data.generator.history],
  ['auth_request', data.session.auth_requests], ['device', data.account.devices], ['send', data.sends],
  ['emergency', [...data.emergency.trusted, ...data.emergency.granted]], ['organization', data.organizations],
  ['member', data.organizations.flatMap(o => o.members)], ['group', data.organizations.flatMap(o => o.groups)],
  ['collection', data.organizations.flatMap(o => o.collections)], ['event', data.organizations.flatMap(o => o.events)],
  ['invoice', [data.account.billing, ...data.organizations.map(o => o.billing)].flatMap(b => b.invoices)],
  ['transaction', [data.account.billing, ...data.organizations.map(o => o.billing)].flatMap(b => b.transactions)]];

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const people = new Set(ctx.binding.people.map(p => p.person_id));
  if (!people.has(data.owner_person_id) || !ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id &&
    a.owner_person_id === data.owner_person_id)) bad('The account and its owner must be in the binding.');
  const helpers = {people,
    unique:(list, what) => { if (new Set(list.map(r => r.id)).size !== list.length) bad('Duplicate ' + what + ' ID.'); },
    // Runs a check written for tool input and reports its failure as a seed problem.
    checked:(fn, where) => { try { fn(); } catch (error) { if (error.code === 'invalid_seed') throw error; bad(where + ': ' + error.message); } }};
  for (const area of AREAS) area.validate?.(data, bad, helpers);
  // IDs that tools create come from these counters, so a counter may not lag behind.
  for (const [kind, list] of counted(data)) for (const record of list) {
    if (Number(record.id.slice(kind.length + 1)) > data.counters[kind]) bad('Counter ' + kind + ' is behind ID ' + record.id + '.');
  }
}

// Hooks Core uses for asset bundles. Items and Sends are the records, and both can own
// files; Core expects one object per record, so the two lists stay the same length.
const records = data => [...data.items, ...data.sends];
const objects = data => records(data).map(r => r.id);
const assetReferences = data => [...data.items.flatMap(i => i.attachments.map(a => ({asset_id:a.asset_id, object_type:'item', object_id:i.id}))),
  ...data.sends.filter(s => s.file).map(s => ({asset_id:s.file.asset_id, object_type:'send', object_id:s.id}))];
module.exports = {validateSeed, records, objects, references:() => [], assetReferences};
