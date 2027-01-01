'use strict';
// Maintainer script (not run by tests or the verifier). Writes the evaluation dataset, data/evaluation/ (seed.json,
// binding.json, clock.json, policies.json, dataset.json), for 2025-01-01 through 2026-12-31 in Europe/Berlin, with the
// dataset clock at 2026-12-03 09:00 (example 3's clock). It is deterministic (data/real/ plus a fixed seed; no host
// clock), so it rebuilds byte-identically:
// - the world (dev/dataset/catalog.cjs, market.cjs): the three real venues with the sections read off their charts,
//   every real event of the window at them as a show (data/real/events.json), and other fans' market listings, kept in
//   proportion (a few per upcoming show); shows and market listings after the clock are included and appear as the run
//   clock reaches them;
// - Ines's account (dev/dataset/timeline.cjs): her history replayed through the App's own handlers and events in time
//   order, ending at the clock, so every sale, payout, refund, notice and ledger row is what Turnrow writes. The
//   replay's activity rows are not kept;
// - the smoke fixtures' records (the six listings for the 12 December Hertha game, the Chicago listing and purchase,
//   Ines's wallet tickets) verbatim.
// Usage, from the package directory: node dev/build-dataset.cjs
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const out = path.resolve(__dirname, '..');
const plugin = require('../plugin.cjs');
const V = require('../src/views.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const catalog = require('./dataset/catalog.cjs');
const {generator, ms} = require('./dataset/util.cjs');
const {generateMarket} = require('./dataset/market.cjs');
const {plan, CLOCK} = require('./dataset/timeline.cjs');

const SEED = 20261203;
const read = file => JSON.parse(fs.readFileSync(path.join(out, file), 'utf8'));

function build() {
  const g = generator(SEED);
  const sellPair = read('fixtures/sell-pair.json'), twoSeats = read('fixtures/two-seats.json'), neverArrived = read('fixtures/never-arrived.json');
  const binding = read('fixtures/binding.json');
  const smoke = {market: [...twoSeats.market_listings, ...neverArrived.market_listings], wallet: sellPair.wallet, purchases: neverArrived.purchases,
    ledger: neverArrived.ledger};
  const timeline = plan(g, catalog, smoke), market = generateMarket(g, catalog, timeline.reserved);
  timeline.personal(market.used);

  const data = {account_id: sellPair.account_id, owner_person_id: sellPair.owner_person_id, city: sellPair.city, time_zone: sellPair.time_zone,
    card_label: sellPair.card_label, payout_method_label: sellPair.payout_method_label, fee_schedule: sellPair.fee_schedule,
    venues: catalog.venues, shows: catalog.shows.map(s => structuredClone(s.record)),
    market_listings: [...market.listings, ...smoke.market].sort((a, b) => ms(a.created_at) - ms(b.created_at) || a.listing_id.localeCompare(b.listing_id)),
    wallet: [], listings: [], sales: [], purchases: [], claims: [], alerts: [], ledger: [], notices: [], activity: []};

  // The smoke fixtures' Chicago purchase and its charge, verbatim; then the shows' own changes as events (none: see catalog.cjs).
  const steps = [...timeline.steps];
  for (const p of smoke.purchases) steps.push({at: p.purchased_at, label: 'purchase ' + p.purchase_id, run: R => {
    R.inject('purchases', p); for (const e of smoke.ledger.filter(x => x.purchase_id === p.purchase_id)) R.inject('ledger', e);
  }});
  for (const e of catalog.showChanges) steps.push({at: e.at, label: e.event_id, run: R => R.event(e)});
  steps.forEach((s, i) => {s.order = i;});
  steps.sort((a, b) => ms(a.at) - ms(b.at) || a.order - b.order);

  // The replay: each step runs at its own time through the App's handlers (Core's checks are not needed here; the
  // finished seed is validated as a whole below).
  let requests = 0;
  const ctx = now => ({app_id: 'turnrow', role: 'agent', virtual_now: now, binding});
  const R = {
    data, ids: {}, state: {}, now: null,
    agent(name, args, key) {
      const res = plugin.handleTool(ctx(R.now), R.data, name, {expected_version: {epoch: 1, revision: requests}, request_id: 'ines-' + String(++requests).padStart(4, '0'), ...args});
      R.data = res.data;
      if (key) R.ids[key] = res.result;
      return res.result;
    },
    event(e) {R.data = plugin.applyEvent({...ctx(e.at), role: 'infra'}, R.data, e);},
    inject(kind, record) {R.data[kind].push(structuredClone(record));},
  };
  for (const s of steps) {
    R.now = s.at;
    try {s.run(R);} catch (error) {error.message = s.label + ' at ' + s.at + ': ' + error.message; throw error;}
  }
  const seed = R.data;
  seed.activity = [];
  // A payout that reached pays_on before the clock carries its paid_at.
  const S = V.state(seed, CLOCK);
  for (const s of seed.sales) {
    const shown = S.idx.sales.get(s.sale_id);
    if (shown && V.saleState(S, shown).payout.status === 'paid') s.payout.paid_at = V.saleState(S, shown).payout.paid_at;
  }
  const seedValid = compile(read('schemas/seed.schema.json'), path.join(out, 'schemas'));
  if (!seedValid(seed)) throw Error('The dataset does not match the seed schema.');
  plugin.validateSeed({app_id: 'turnrow', role: 'agent', virtual_now: CLOCK, binding}, seed);
  return {seed, binding, steps: steps.length};
}

if (require.main === module) {
  const {seed, binding} = build();
  const dir = path.join(out, 'data/evaluation');
  fs.mkdirSync(dir, {recursive: true});
  const text = JSON.stringify(seed, null, 2) + '\n', sha256 = crypto.createHash('sha256').update(text).digest('hex');
  const write = (file, value) => fs.writeFileSync(path.join(dir, file), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
  write('seed.json', text);
  write('binding.json', binding);
  write('clock.json', {initial_time: CLOCK});
  write('policies.json', read('fixtures/policies.json'));
  const count = (list, fn) => list.filter(fn).length;
  const {sourcesFor} = require('./real-sources.cjs');
  const used = ['dfl', 'openfootball', 'olympiastadion-berlin', 'waldbuehne-berlin', 'volksoper-wien', 'wikipedia-facts', 'wikidata', 'commons-charts', 'stubhub-user-agreement'];
  const realEvents = JSON.parse(fs.readFileSync(path.join(out, 'data/real/events.json'), 'utf8')).events;
  const byVenue = id => count(seed.shows, s => s.venue_id === id);
  write('dataset.json', {
    schema_version: 'pale.dataset.v1', dataset_id: 'turnrow-evaluation-2025-2026', version: '2.0.0',
    description: 'Evaluation dataset for Turnrow, 2025-01-01 through 2026-12-31 (Europe/Berlin): three real venues, the Olympiastadion Berlin, the Waldbühne and the Volksoper Wien, '
      + 'with ' + seed.venues.reduce((n, v) => n + v.sections.length, 0) + ' sections read off their freely licensed seating charts, and ' + seed.shows.length + ' real shows ('
      + byVenue('venue-olympiastadion-berlin') + ' at the Olympiastadion, ' + count(seed.shows, s => s.performer === 'Hertha BSC') + ' of them Hertha BSC home games; '
      + byVenue('venue-waldbuehne-berlin') + ' Waldbühne concerts; ' + byVenue('venue-volksoper-wien') + ' Volksoper performances), each with its real title and date, its start time (a typical or assumed one where the page gives only a date), and the end time where the Volksoper\'s page publishes one. '
      + 'Synthetic, with the reason in dataset.json and the README: ' + seed.market_listings.length + ' other fans\' market listings (no ticket site allows reusing its listings), '
      + 'face values, resale rules and the Berlin venues\' row ranges (not published), end times the source does not give and announcement times (derived by stated rules, dev/dataset/times.cjs), the fee rates (not published), and the history of Ines Varela\'s account '
      + '(acct-ines; private by nature): ' + seed.wallet.length + ' wallet tickets, ' + seed.listings.length + ' listings, ' + seed.sales.length + ' sales, ' + seed.purchases.length
      + ' purchases, ' + seed.claims.length + ' claims and ' + seed.alerts.length + ' price alerts. The dataset clock is ' + CLOCK + '; shows and market listings after it appear as '
      + 'the run clock reaches them, and the account\'s records end at it. dev/coverage-report.cjs gives the real share by record kind and by month. Not a benchmark task.',
    record_source_ids: [...used, 'authored', 'generated'],
    sources: [
      ...sourcesFor(used),
      {source_id: 'authored', kind: 'synthetic', description: 'The smoke fixtures\' hand-written records (dev/build-fixtures.cjs), copied verbatim: the six market listings for the '
        + '12 December Hertha game, the Chicago listing, purchase and charge, and Ines\'s wallet tickets for Hänsel und Gretel and that game.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'manual', tool: 'dev/build-fixtures.cjs', tool_version: '1.0.0', seed: null, parameters: {}}},
      {source_id: 'generated', kind: 'synthetic', description: 'Records written by dev/build-dataset.cjs with a fixed-seed generator: the Berlin venues\' row ranges, each show\'s '
        + 'end time where the source gives none and its announcement time (both by the stated rules of dev/dataset/times.cjs), face values, resale rules and demand, other fans\' market listings with their price drift (sellers by first name and initial), and '
        + 'Ines\'s account history replayed through the App\'s own handlers and events. No listing, price, seller or account record was collected from a website: StubHub and '
        + 'SeatGeek inform the interaction design only.',
        uri: null, license: 'MIT', usage: 'permitted', collection: null,
        generation: {method: 'template', tool: 'dev/build-dataset.cjs', tool_version: '2.0.0', seed: SEED, parameters: {window: ['2025-01-01', '2026-12-31'],
          time_zone: 'Europe/Berlin', clock: CLOCK, real_events: realEvents.length, outputs: {'seed.json': {bytes: Buffer.byteLength(text), sha256}}}}},
    ],
    transformations: ['Each real event in data/real/events.json becomes one show with its real title, kind, performer, venue, date and start time (a typical or assumed one where the page gives only a date), and its published end time where '
      + 'the source gives one; any other end time and the announcement time follow the stated rules of dev/dataset/times.cjs, and the face values, resale rules and demand are '
      + 'generated (dev/dataset/catalog.cjs). The smoke fixtures\' four shows keep the face values and rules written in dev/build-fixtures.cjs; their end and announcement times '
      + 'follow the same rules.',
      'The smoke fixtures\' market listings, wallet tickets, purchase and charge are included verbatim.',
      'Ines\'s listings, sales, purchases, claims, alerts, ledger rows and notices come from replaying her timeline through the App\'s handlers and events up to the dataset clock; '
      + 'the activity rows of that replay are not kept, and payouts that reached pays_on before the clock carry their paid_at.'],
    expected_counts: {records: plugin.records(seed).length, assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'Automated consistency and realism checks (tests/consistency.cjs, tests/realism.cjs) do not replace human review.'},
  });
  console.log('wrote data/evaluation: ' + plugin.records(seed).length + ' records, ' + Buffer.byteLength(text) + ' bytes, sha256 ' + sha256);
}

module.exports = {build, SEED};
