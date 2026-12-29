'use strict';
// Materialise a small audit view of each loaded episode. Compare full seed hashes
// against the MCP history on ordinary runs. --prepare allows initial staging.
const { episodes } = require('./episodes.cjs');
const reg = require('./registration.json');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const app = path.resolve(__dirname, '..');
const dir = path.join(app, 'evidence/data');
const target = path.join(dir, 'real-data.json');
const old = fs.existsSync(target) ? JSON.parse(fs.readFileSync(target)) : {};
const history = process.argv.includes('--prepare') ? null : require('../evidence/mcp.json').history;
const labels = {};
const manifest = {
  schema: 'pale.real-data.v1',
  app: 'forecourt',
  product: 'Australian vehicle inventory (synthetic dealership)',
  timezone: 'Australia/Sydney',
  seed_files: [],
  labels: 'evidence/data/labels.json',
  kinds: [
    {
      kind: 'listings',
      path: 'listings',
      public: true,
      catalogue: true,
      time_sensitive: true,
      date_field: 'publish_at',
      filters: ['model', 'colour', 'year', 'trim', 'seats', 'condition', 'location'],
      distribution_fields: ['year'],
      public_fields: ['model', 'trim', 'colour'],
      identifying_fields: [],
      picture_fields: ['photo'],
      text_policy: 'facts-only',
    },
    ...Object.entries({
      accounts: ['at', 'Private opening balances and original order relationships'],
      offers: ['opens_at', 'Account-specific checkout terms for this buyer and order'],
      holds: ['placed_at', 'Personal VIN reservations including receipt and release status'],
      ledger: ['at', 'Buyer-only freezes and returns'],
    }).map(([kind, [date_field, reason]]) => ({
      kind,
      path: kind,
      date_field,
      public: false,
      reason,
      people: 'invented',
    })),
  ],
  clocks: {},
  product_domains: ['tesla.com'],
  product_counts: [
    {
      kind: 'listings',
      query:
        'Australian live stock, same Sydney search. Reference blocked with HTTP 403. No count observed.',
      count: 'unavailable',
      captured: '2026-12-28',
    },
  ],
  local_collection: old.local_collection || [],
  leak_scan: old.leak_scan || {},
  selection:
    'Complete listing projections from all 96 loaded seeds, including one scheduled publication each. Link eligible grades to earlier matching registration rows. The source counts are aggregate configurations, not cars listed for sale. Historical and future reconstructions are labelled filled. See record-kinds.md.',
  pictures: {
    policy:
      'Local representative photos by model and colour. Attribution, licences, files and hashes in gui/public/photos/credits.json.',
    licence: 'Per-image Wikimedia Commons permissions in credits.json',
  },
};
function privateRecord(id, fields) {
  assert(!labels[id]);
  labels[id] = { label: 'synthetic' };
  return { id, ...fields };
}
function compact(file, object) {
  const body = Object.entries(object).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v));
  fs.writeFileSync(file, '{\n' + body.join(',\n') + '\n}\n');
}
const monthly = {};
for (const [i, episode] of [...episodes()].entries()) {
  const { date, now, data, basis } = episode;
  const file = 'evidence/data/seeds/' + date + '.json';
  manifest.seed_files.push(file);
  manifest.clocks[file] = now;
  const digest = createHash('sha256').update(JSON.stringify(data)).digest('hex');
  if (history) {
    assert.equal(history[i].date, date);
    assert.equal(history[i].sha256, digest);
  }
  const prefix = date.replaceAll('-', '') + '-';
  const seed = {
    accounts: [
      privateRecord(prefix + 'buyer', {
        at: now,
        balance: data.opening_balance,
        order: data.order?.order_id ?? null,
      }),
    ],
    listings: [],
    offers: [],
    holds: data.holds.map((h) =>
      privateRecord(prefix + h.hold_id, {
        placed_at: h.placed_at,
        status: h.hold_status,
        listing: h.listing_id,
      }),
    ),
    ledger: data.ledger.map((h) => privateRecord(prefix + h.hold_id + '-' + h.kind, h)),
  };
  for (const [j, l] of data.listings.entries()) {
    const b = basis[j];
    assert.equal(b.listing_id, l.listing_id);
    const id = prefix + l.listing_id;
    const { model, trim, colour, year, location, condition, seats, publish_at, price, photo } = l;
    const row = {
      id,
      publish_at,
      model,
      trim,
      colour,
      year,
      location,
      condition,
      seats,
      price,
      photo,
      price_source: b.price_source,
    };
    assert(!labels[id]);
    if (b.month) {
      const source = reg.sources.find((s) => s.month === b.month);
      const raw = reg.rows.find((r) => r[0] === b.month && r[1] === b.line);
      assert.equal(raw[4], year);
      assert(source.resource_created.slice(0, 10) < date);
      row.registration = b.month + '#' + b.line;
      if (date.slice(0, 7) === reg.retrieved.slice(0, 7) && date <= reg.retrieved) {
        labels[id] = {
          label: 'mixed',
          source_id: 'vic-dtp',
          page_sha256: source.sha256,
          collected_at: reg.retrieved,
          fields: [
            'id',
            'publish_at',
            'location',
            'condition',
            'seats',
            'price',
            'photo',
            'price_source',
          ],
          reason: 'Registration supports configuration only. Dealer terms and stock are simulated.',
        };
      } else {
        labels[id] = { label: 'filled', based_on: 'vic-dtp/' + row.registration };
      }
    } else {
      labels[id] = { label: 'synthetic', reason: 'No eligible earlier configuration match.' };
    }
    seed.listings.push(row);
    for (const o of l.offers)
      seed.offers.push(
        privateRecord(prefix + o.offer_id, { opens_at: o.opens_at, freeze: o.freeze }),
      );
  }
  const m = date.slice(0, 7);
  const fields = (monthly[m] ??= {});
  for (const k of manifest.kinds) fields[k.kind] = (fields[k.kind] || 0) + seed[k.kind].length;
  compact(path.join(app, file), seed);
}
fs.writeFileSync(target, JSON.stringify(manifest, null, 2) + '\n');
compact(path.join(dir, 'labels.json'), labels);
fs.writeFileSync(path.join(dir, 'monthly.json'), JSON.stringify(monthly, null, 2) + '\n');
