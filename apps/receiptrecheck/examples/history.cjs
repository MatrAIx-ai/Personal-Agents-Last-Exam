'use strict';

const {accounts, purchases, claims, decisions, ledger} = require('../data/history.json');
const catalog = require('../data/catalog.json');
const {find} = require('../src/model.cjs');
const {calendar} = require('../src/offer-calendar.cjs');
const importClock = '2026-12-31T23:59:59-08:00';

// A task binds one shopper per run. Images are private to the separate capture demo.
function partition(accountId) {
  const {name} = find(accounts, accountId);
  const personId = 'person-' + accountId;
  const owned = rows => rows.filter(row => row.accountId === accountId);
  // Project only the live shelf. Completed purchases carry their own frozen terms.
  const day = importClock.slice(0, 10);
  const offers = catalog.offers.map(offer => {
    const run = calendar(offer).find(t => t.startsOn <= day && day <= t.endsOn);
    if (!run) throw new Error('No promotion scheduled for ' + offer.id + ' on ' + day);
    return run;
  });
  const data = {
    account_id: accountId, owner_person_id: personId, name, ...catalog, offers,
    purchases: owned(purchases), claims: owned(claims), decisions: owned(decisions), ledger: owned(ledger),
    active: [], activations: [], captures: [], notices: []
  };
  const binding = {
    people: [{person_id: personId, name}],
    accounts: [{app_id: 'receiptrecheck', account_id: accountId, owner_person_id: personId}],
    objects: {receiptrecheck: data.purchases.map(p => p.id)}
  };
  return {data, binding};
}

async function loadHistory(infra, accountId) {
  const {data, binding} = partition(accountId);
  const {snapshot, version} = await infra.call('env.snapshot');
  const {dataset, catalog} = snapshot.resources.bundle;
  const source = {
    source_id: 'rewards-history', kind: 'synthetic',
    description: 'Seeded fictional shopping records with dated USDA price anchors. See evidence/data for field provenance.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'SHA-256 counter', tool: 'ReceiptRecheck', tool_version: '1.0.0', seed: 'RR-1.0', parameters: {}}
  };
  const observations = {
    source_id: 'ams-2995-00353-p3', kind: 'reused', usage: 'permitted',
    description: 'USDA AMS advertised dairy prices, 27 November 2026, national table on page 3.',
    uri: 'https://mymarketnews.ams.usda.gov/filerepo/sites/default/files/2995/2026-11-23/1368446/ams_2995_00353.pdf',
    license: 'US government factual observations', collection: null, generation: null
  };
  const bundle = {
    dataset: {...dataset, dataset_id: 'rewards-history', description: source.description,
      sources: [source, observations], record_source_ids: [source.source_id, observations.source_id],
      transformations: ['Purchases reference observed prices by observationId. All reward outcomes are fictional.'],
      expected_counts: {records: data.purchases.length + data.claims.length + data.ledger.length, assets: 0}},
    catalog: {...catalog, assets: []}, blobs: {}
  };
  return infra.call('env.load_seed', {
    data, binding, bundle, expected_version: version, request_id: 'import-' + accountId + '-' + version.epoch,
    virtual_now: importClock
  });
}

module.exports = {partition, loadHistory};
