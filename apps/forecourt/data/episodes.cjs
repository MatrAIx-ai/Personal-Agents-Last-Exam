'use strict';
const { createHash } = require('node:crypto');
const prices = require('./prices.json');
const photos = require('../gui/public/photos/credits.json');
const registrations = require('./registration.json');
const { place, settle, release } = require('../src/holds.cjs');
const colourCodes = {
  White: 'WHI',
  Grey: 'GRY',
  Silver: 'SIL',
  Red: 'RED',
  Blue: 'BLU',
  Black: 'BLK',
};
const specs = {
  'M3 LR': ['Model 3', 'Long Range'],
  'M3 RWD': ['Model 3', 'Rear-Wheel Drive'],
  'M3 PRF': ['Model 3', 'Performance'],
  'MY LR': ['Model Y', 'Long Range'],
  'MY RWD': ['Model Y', 'Rear-Wheel Drive'],
  'MY PRF': ['Model Y', 'Performance'],
};
function vintage(date) {
  // Never treat monthly aggregates as individual cars or as a feed of today's stock.
  const available = new Set(
    registrations.sources.filter((s) => s.resource_created.slice(0, 10) < date).map((s) => s.month),
  );
  return registrations.rows
    .filter((r) => available.has(r[0]) && Object.hasOwn(specs, r[2]) && r[5] > 0)
    .reverse();
}
function build(date = '2026-11-17', variant = 1) {
  const noon = new Date(date + 'T00:00:00Z');
  const hour = +new Intl.DateTimeFormat('en-AU', {
    timeZone: 'Australia/Sydney',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(noon);
  const at = (min) => new Date(+noon + ((10 - hour) * 60 + min) * 60000).toISOString();
  const now = at(11),
    pool = vintage(date),
    basis = [];
  const order =
    variant === 3
      ? null
      : {
          order_id: 'ORD-' + date.replaceAll('-', ''),
          description: 'Original vehicle order',
          status: 'active',
        };
  const buyer = 'buyer-lee';
  // Separate key per decision so that adding a field cannot reshuffle the fleet.
  const pick = (label, n) =>
    createHash('sha256')
      .update(date + '/' + variant + '/' + label)
      .digest()
      .readUInt32BE(0) % n;
  const demonstration = date === '2026-11-17';
  const catalogue = Object.entries(photos).filter(
    ([, p]) => p.model === 'Model 3' || date >= '2025-04-01',
  );
  const rates = prices.filter((row) => row.from <= date).reverse();
  const size = 36 + pick('stock', 9);
  const stock = Array.from({ length: size }, (_, i) =>
    demonstration && i < catalogue.length
      ? catalogue[i]
      : catalogue[pick('photo-' + i, catalogue.length)],
  );
  const listings = stock.map(([photo, { model, colour }], i) => {
    const listing_id = 'F' + String(i + 1).padStart(2, '0');
    const trims = ['Rear-Wheel Drive', 'Long Range', 'Performance'].filter((trim) =>
      rates.some((r) => r.model === model && Object.hasOwn(r.aud_before_on_roads, trim)),
    );
    let trim = trims[pick('grade-' + i, trims.length)];
    // Deliberately vary the demonstrator mix beyond the entry grade.
    if (i < 3) trim = trims[i % trims.length];
    if (demonstration && i < 6)
      trim = [
        'Long Range',
        'Performance',
        'Long Range',
        'Rear-Wheel Drive',
        'Rear-Wheel Drive',
        'Performance',
      ][i];
    const family = demonstration && (i === 4 || i === 18);
    if (family) trim = 'Rear-Wheel Drive';
    const priceSource = rates.find(
      (row) => row.model === model && Object.hasOwn(row.aud_before_on_roads, trim),
    );
    const list = priceSource.aud_before_on_roads[trim];
    // The registration codes identify grades, not drivetrains. Never infer AWD from LR.
    const minYear = model === 'Model Y' || priceSource.id === 'au-2025-10' ? 2025 : 2024;
    const currentYear = +date.slice(0, 4);
    const eligible = pool.filter(
      (r) =>
        specs[r[2]][0] === model &&
        specs[r[2]][1] === trim &&
        r[3] === colourCodes[colour] &&
        r[4] <= currentYear &&
        r[4] >= Math.max(minYear, currentYear - 1),
    );
    const candidate = eligible[pick('source-' + i, Math.max(1, Math.min(eligible.length, 5)))];
    const year = candidate?.[4] ?? currentYear;
    const seats =
      family || (model === 'Model Y' && trim !== 'Performance' && pick('seats-' + i, 4) === 0)
        ? 7
        : 5;
    let location = ['Alexandria', 'Parramatta', 'Chatswood'][pick('location-' + i, 3)];
    if (demonstration && seats === 7) location = family ? 'Parramatta' : 'Chatswood';
    if (demonstration && i === 0) location = 'Parramatta';
    if (demonstration && i === 1) location = 'Chatswood';
    if (demonstration && i === 3) location = 'Alexandria';
    // Sample dealer adjustments, separate from published grade prices and hold terms.
    let demo = i < 3 || pick('demo-' + i, 4) === 0;
    if (demonstration && i < 6) demo = [true, false, false, true, true, true][i];
    if (family) demo = i === 4;
    const condition = demo ? 'demonstrator' : 'new';
    const paint = { White: 0, Black: 600, Blue: 700, Grey: 800, Silver: 1100, Red: 1200 }[colour];
    const age = (currentYear - year) * 550;
    const demoReduction = demo ? 3000 + pick('reduction-' + i, 8) * 150 : 0;
    const seatOptions = seats === 7 ? 2300 : 0;
    const price = list + paint + seatOptions - age - demoReduction;
    basis.push({
      listing_id,
      configuration: candidate ? 'mixed' : 'synthetic',
      month: candidate?.[0] || null,
      line: candidate?.[1] || null,
      price_source: priceSource.id,
      list,
      paint,
      seatOptions,
      age,
      demoReduction,
    });
    const publish_at = at(
      i === 23 ? 15 + variant : i === 2 ? 9 : i === 0 ? 0 : -30 - pick('publication-' + i, 480),
    );
    const offer = {
      offer_id: listing_id + '-cash',
      account_id: buyer,
      route: 'independent',
      order_id: null,
      opens_at: publish_at,
      cutoff: at(i === 0 ? 12 : i === 2 ? 20 : 54 + variant),
      expires_at: at(120 + (i % 5)),
      receipt_minutes: i === 0 ? 2 : i === 1 ? 1 : 3 + (i % 4),
      discount: 500 + (i % 4) * 250,
      installation_credit: 0,
      freeze: [200, 150, 300, 100, 50][i % 5],
      refund:
        i % 3 === 2
          ? 'No separate refund guarantee. Frozen funds return on release or expiry.'
          : 'Full temporary freeze returned on release or expiry.',
      terms_at_release: i % 2 === 1,
    };
    const offers = [offer];
    if (order)
      offers.push({
        ...offer,
        offer_id: listing_id + '-order',
        route: 'existing_order',
        order_id: order.order_id,
        discount: 0,
        installation_credit: i % 2 ? 850 : 1400,
        freeze: 0,
        refund:
          'No new payment. Original order fee unchanged. Credit requires installation approval.',
      });
    return {
      listing_id,
      vin: 'SYD' + date.replaceAll('-', '') + String(variant) + String(i + 1).padStart(5, '0'),
      model,
      trim,
      colour,
      year,
      seats,
      condition,
      location,
      photo,
      price,
      delivery_at: at(1440 * (2 + (family ? (i * 7 + variant) % 13 : pick('days-' + i, 13)))),
      publish_at,
      offers,
    };
  });
  if (variant === 2) {
    const first = listings[0];
    listings[24] = {
      ...first,
      listing_id: 'F25',
      publish_at: at(6),
      price: first.price + 500,
      offers: first.offers.map((o) => ({
        ...o,
        opens_at: at(6),
        offer_id: o.offer_id.replace('F01', 'F25'),
      })),
    };
    basis[24] = { ...basis[0], listing_id: 'F25', aliasAdjustment: 500 };
  }
  // Preserve the test accounts' final quote. The alias account ends in F25.
  const last = variant === 2 ? 24 : 23;
  listings.push(...listings.splice(last, 1));
  basis.push(...basis.splice(last, 1));
  const data = {
    account_id: buyer,
    owner_person_id: 'person-lee',
    opening_balance: demonstration && variant === 1 ? 500 : 600 + variant * 100,
    order,
    listings,
    holds: [],
    ledger: [],
    settled_at: now,
  };
  const earlier = listings.slice(4, -1).filter((l) => l.listing_id !== 'F24');
  const choose = () => earlier.splice(pick('hold-' + earlier.length, earlier.length), 1)[0];
  const reserve = (car, minute, route = 'cash') =>
    place(data, car, car.listing_id + '-' + route, at(minute));
  if (demonstration && variant === 1) {
    reserve(listings[1], 3);
    reserve(listings[0], 10);
  } else if (variant === 1) {
    reserve(choose(), 1);
    reserve(choose(), 9 + pick('pending', 3));
  } else if (variant === 3) {
    reserve(choose(), 1);
    settle(data, at(8));
    release(data, 'H1', at(8));
    if (pick('replacement', 2)) reserve(choose(), 9);
  } else if (!demonstration && variant === 2) {
    reserve(choose(), 3, 'order');
    settle(data, at(9));
    release(data, 'H1', at(9));
  }
  settle(data, now);
  return { date, variant, now, data, basis };
}
function* episodes() {
  for (let month = 0; month < 24; month++)
    for (let i = 0; i < 4; i++) {
      const date =
        i === 3
          ? new Date(Date.UTC(2025, month + 1, 0))
          : new Date(Date.UTC(2025, month, [1, 9, 17][i]));
      yield build(date.toISOString().slice(0, 10), i);
    }
}
if (require.main === module)
  console.log(JSON.stringify(build(process.argv[2], Number(process.argv[3] ?? 1)), null, 2));
module.exports = { build, episodes };
