'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const photos = require('../gui/public/photos/credits.json');
const { build, episodes } = require('../data/episodes.cjs');
const prices = require('../data/prices.json');
const registration = require('../data/registration.json');
const inputs = [...episodes()];

test('the same pale blue Model Y paint has one filter across all inventories', () => {
  for (const [name, item] of Object.entries(photos)) {
    const bytes = readFileSync(join(__dirname, '../gui/public/photos', name));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), item.sha256);
  }
  for (const name of ['stock-3.jpg', 'stock-12.jpg']) assert.equal(photos[name].colour, 'Blue');
  assert.equal(photos['stock-10.jpg'].colour, 'Grey');
  for (const { data } of inputs) {
    for (const row of data.listings) {
      assert.equal(row.colour, photos[row.photo].colour);
      assert.equal(row.model, photos[row.photo].model);
    }
  }
  assert.deepEqual(build().data, require('../fixtures/minimal.json'));
});

test('dated inventories vary independently of VIN, order and listing IDs', () => {
  const portfolios = new Set(),
    held = new Set();
  for (const { data, now } of inputs) {
    const live = data.listings.filter((l) => l.publish_at <= now);
    assert.equal(live.length, data.listings.length - 1);
    const cars = new Map(data.listings.map((l) => [l.vin, l]));
    assert(cars.size >= 35);
    portfolios.add(
      [...cars.values()]
        .map((l) => l.model + ' ' + l.colour)
        .sort()
        .join(','),
    );
    assert(
      new Set(live.filter((l) => l.condition === 'demonstrator').map((l) => l.trim)).size >= 2,
    );
    for (const h of data.holds) held.add(h.listing_id);
    // The opening account can always explain its cash purely from active VIN locks.
    const frozen = data.holds.filter((h) => h.closed_at === null).reduce((s, h) => s + h.freeze, 0);
    assert.equal(
      -frozen || 0,
      data.ledger.reduce((s, x) => s + x.delta, 0),
    );
  }
  assert.equal(portfolios.size, inputs.length);
  assert(held.size > 30);
});

test('every offer traces to a previously published model and trim price', () => {
  for (const { date, data, basis } of inputs) {
    for (const [j, l] of data.listings.entries()) {
      const b = basis[j];
      const price = prices.find((p) => p.id === b.price_source);
      assert.equal(l.model, price.model);
      assert(price.from <= date && price.published < date);
      assert.equal(b.list, price.aud_before_on_roads[l.trim]);
      assert.equal(
        l.price,
        b.list + b.paint + b.seatOptions - b.age - b.demoReduction + (b.aliasAdjustment || 0),
      );
      assert.equal(l.condition === 'demonstrator', b.demoReduction > 0);
      assert.equal(l.year >= (l.model === 'Model Y' ? 2025 : 2024), true);
      if (b.month) {
        const row = registration.rows.find((x) => x[0] === b.month && x[1] === b.line);
        assert.equal(
          row[2],
          (l.model === 'Model Y' ? 'MY' : 'M3') +
            ' ' +
            { 'Long Range': 'LR', Performance: 'PRF', 'Rear-Wheel Drive': 'RWD' }[l.trim],
        );
        assert.equal(
          row[3],
          { White: 'WHI', Silver: 'SIL', Blue: 'BLU', Grey: 'GRY', Black: 'BLK', Red: 'RED' }[
            l.colour
          ],
        );
        assert.equal(row[4], l.year);
      }
    }
  }
  const { data } = build();
  assert(data.listings[1].price > data.listings[3].price);
});

test('audit views reconcile to the loaded stock, offers and ledger', () => {
  const labels = require('../evidence/data/labels.json');
  for (const { date, data } of inputs) {
    const audit = require('../evidence/data/seeds/' + date + '.json');
    assert.equal(audit.listings.length, data.listings.length);
    assert.equal(audit.offers.length, data.listings.flatMap((l) => l.offers).length);
    assert.equal(audit.holds.length, data.holds.length);
    assert.equal(audit.ledger.length, data.ledger.length);
    for (const [index, record] of audit.listings.entries()) {
      const l = data.listings[index];
      assert.equal(record.id, date.replaceAll('-', '') + '-' + l.listing_id);
      assert(labels[record.id]);
      for (const key of [
        'price',
        'year',
        'model',
        'trim',
        'colour',
        'publish_at',
        'condition',
        'seats',
        'location',
        'photo',
      ])
        assert.equal(record[key], l[key]);
    }
  }
});
