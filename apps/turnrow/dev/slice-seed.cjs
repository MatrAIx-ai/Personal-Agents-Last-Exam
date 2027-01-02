'use strict';
// A smaller seed for a task's own dates. Keeps the shows that take place on or after a given day (local date in the
// account's time zone, on the show's start as scheduled or as rescheduled) with everything about them: their venues,
// other fans' market listings, and the account's tickets, listings, sales, purchases, claims, alerts, ledger rows and
// notices for those shows. Records about those shows that are dated earlier (an announcement, a season-ticket import, a
// purchase made weeks ahead) stay, because they are the account's state on that day; everything about earlier shows
// goes. Every reference stays intact, so the result loads with one env.load_seed and passes seed validation. The
// activity log starts empty.
// Core checks a loaded seed against the record count its bundle's dataset record declares, so a slice needs its own
// dataset record: --dataset-out writes one, derived from data/evaluation/dataset.json. Load the slice with
//   env.load_seed {data: <slice>, bundle: {dataset: <dataset record>, catalog: contribution/assets.catalog.json, blobs: {}}, ...}
// (examples/dataset-demo.cjs does exactly this).
// Usage, from the package directory:
//   node dev/slice-seed.cjs --from 2026-01-01 [--seed data/evaluation/seed.json] [--out <file>] [--dataset-out <file>]
// Without --out the seed is written to standard output.
const fs = require('node:fs'), path = require('node:path');
const {localDate} = require('../src/domain-utils.cjs');

function sliceFrom(seed, from) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) throw Error('--from takes a date, YYYY-MM-DD');
  const tz = seed.time_zone, onOrAfter = iso => localDate(iso, tz) >= from;
  const shows = seed.shows.filter(s => onOrAfter(s.starts_at) || s.changes.some(c => c.new_starts_at !== null && onOrAfter(c.new_starts_at)));
  const keep = new Set(shows.map(s => s.show_id)), venues = new Set(shows.map(s => s.venue_id));
  const purchases = seed.purchases.filter(p => keep.has(p.show_id)), bought = new Set(purchases.map(p => p.purchase_id));
  const sales = seed.sales.filter(s => keep.has(s.show_id)), sold = new Set(sales.map(s => s.sale_id));
  const claims = seed.claims.filter(c => bought.has(c.purchase_id)), claimed = new Set(claims.map(c => c.claim_id));
  const alerts = seed.alerts.filter(a => keep.has(a.show_id)), watched = new Set(alerts.map(a => a.alert_id));
  return {
    ...seed, venues: seed.venues.filter(v => venues.has(v.venue_id)), shows,
    market_listings: seed.market_listings.filter(m => keep.has(m.show_id)), wallet: seed.wallet.filter(k => keep.has(k.show_id)),
    listings: seed.listings.filter(l => keep.has(l.show_id)), sales, purchases, claims, alerts,
    ledger: seed.ledger.filter(e => sold.has(e.sale_id) || bought.has(e.purchase_id)),
    notices: seed.notices.filter(n => keep.has(n.show_id) && (n.sale_id === null || sold.has(n.sale_id)) && (n.purchase_id === null || bought.has(n.purchase_id))
      && (n.claim_id === null || claimed.has(n.claim_id)) && (n.alert_id === null || watched.has(n.alert_id))),
    activity: [],
  };
}

// The dataset record for a slice: the full dataset's provenance, with the slice's own ID, description and count.
function datasetFor(base, sliced, from) {
  const plugin = require('../plugin.cjs');
  return {...base, dataset_id: base.dataset_id + '-from-' + from,
    description: 'The Turnrow evaluation dataset sliced from ' + from + ' with dev/slice-seed.cjs: the shows on or after that day and every record about them. ' + base.description,
    transformations: [...base.transformations, 'Sliced from ' + from + ' by dev/slice-seed.cjs: shows on or after that day (local date, as scheduled or rescheduled) with their venues, market listings and every account record about them.'],
    expected_counts: {records: plugin.records(sliced).length, assets: 0}};
}

if (require.main === module) {
  const arg = name => {const i = process.argv.indexOf('--' + name); return i > 0 ? process.argv[i + 1] : undefined;};
  const pkg = path.resolve(__dirname, '..'), from = arg('from');
  if (!from) {console.error('Usage: node dev/slice-seed.cjs --from YYYY-MM-DD [--seed file] [--out file]'); process.exitCode = 2;}
  else {
    const seed = JSON.parse(fs.readFileSync(path.resolve(pkg, arg('seed') ?? 'data/evaluation/seed.json'), 'utf8'));
    const sliced = sliceFrom(seed, from), text = JSON.stringify(sliced, null, 2) + '\n';
    if (arg('out')) fs.writeFileSync(path.resolve(arg('out')), text); else process.stdout.write(text);
    if (arg('dataset-out')) {
      const base = JSON.parse(fs.readFileSync(path.join(pkg, 'data/evaluation/dataset.json'), 'utf8'));
      fs.writeFileSync(path.resolve(arg('dataset-out')), JSON.stringify(datasetFor(base, sliced, from), null, 2) + '\n');
    }
  }
}

module.exports = {sliceFrom, datasetFor};
