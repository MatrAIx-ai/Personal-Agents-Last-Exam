'use strict';
const { fail, open } = require('./holds.cjs');
const photos = require('../gui/public/photos/credits.json');
const ms = Date.parse;
function check(ok, reason) {
  if (!ok) fail('invalid_seed', reason);
}
function validateSeed(ctx, d) {
  const { account_id, owner_person_id } = d;
  check(
    ctx.binding.people.some((p) => p.person_id === owner_person_id) &&
      ctx.binding.accounts.some(
        (a) =>
          a.app_id === 'forecourt' &&
          a.account_id === account_id &&
          a.owner_person_id === owner_person_id,
      ),
    'Buyer does not match binding.',
  );
  const cursor = ms(d.settled_at);
  check(cursor <= ms(ctx.virtual_now), 'Settlement cannot be in the future.');
  const stock = new Map(),
    listings = new Map(),
    offers = new Set(),
    sites = new Set();
  for (const l of d.listings) {
    check(!listings.has(l.listing_id), 'Duplicate listing.');
    listings.set(l.listing_id, l);
    sites.add(l.location);
    const photo = photos[l.photo];
    check(
      photo && photo.model === l.model && photo.colour === l.colour,
      'Select a licensed photo for this model and colour.',
    );
    const fields = ['model', 'trim', 'colour', 'year', 'condition', 'seats'];
    const signature = JSON.stringify(fields.map((k) => l[k]));
    check(
      !stock.has(l.vin) || stock.get(l.vin) === signature,
      'Shared VIN specifications disagree.',
    );
    stock.set(l.vin, signature);
    for (const o of l.offers) {
      check(
        !offers.has(o.offer_id) && o.account_id === account_id,
        'Duplicate offer or different buyer.',
      );
      offers.add(o.offer_id);
      check(
        ms(l.publish_at) < ms(o.cutoff) &&
          ms(o.opens_at) < ms(o.cutoff) &&
          ms(o.cutoff) <= ms(o.expires_at) &&
          ms(o.expires_at) <= ms(l.delivery_at),
        'Invalid offer dates.',
      );
      check(o.discount <= l.price, 'Discount exceeds advertised price.');
      if (o.route === 'existing_order')
        check(
          d.order && d.order.order_id === o.order_id && o.freeze === 0,
          'Order route requires an active order and no freeze.',
        );
      else check(o.order_id === null, 'Independent offer cannot use an order.');
    }
  }
  check(stock.size >= 12 && sites.size >= 2, 'At least twelve VINs and two locations required.');
  const ids = new Set(),
    until = new Map(),
    expected = new Map();
  for (const h of [...d.holds].sort(
    (a, b) =>
      ms(a.placed_at) - ms(b.placed_at) ||
      ms(a.closed_at || '9999-12-31') - ms(b.closed_at || '9999-12-31'),
  )) {
    const l = listings.get(h.listing_id),
      o = l?.offers.find((x) => x.offer_id === h.offer_id);
    check(
      !ids.has(h.hold_id) && o && l.vin === h.vin && h.freeze === o.freeze,
      'Hold or price mismatch.',
    );
    ids.add(h.hold_id);
    const start = ms(h.placed_at),
      due = ms(h.receipt_at),
      expiry = ms(h.expires_at);
    check(
      start >= ms(l.publish_at) &&
        open(o, h.placed_at) &&
        start <= cursor &&
        due === start + o.receipt_minutes * 60000 &&
        expiry === ms(o.expires_at),
      'Invalid hold window.',
    );
    check(!until.has(h.vin) || until.get(h.vin) <= start, 'Overlapping holds for one VIN.');
    const end = h.closed_at === null ? Infinity : ms(h.closed_at);
    until.set(h.vin, end);
    if (h.hold_status === 'released')
      check(start <= end && end < expiry && end <= cursor, 'Invalid release.');
    else if (h.hold_status === 'expired') check(end === expiry && end <= cursor, 'Invalid expiry.');
    else
      check(
        end === Infinity &&
          expiry > cursor &&
          h.hold_status === (due <= cursor ? 'confirmed' : 'pending'),
        'Invalid active hold.',
      );
    const confirmed = due <= Math.min(cursor, end) && due < expiry;
    check(
      confirmed ? ms(h.confirmed_at) === due : h.confirmed_at === null,
      'Wrong receipt for this hold.',
    );
    if (h.freeze) {
      expected.set(h.hold_id + ':freeze', [start, -h.freeze]);
      if (h.closed_at !== null) expected.set(h.hold_id + ':return', [end, h.freeze]);
    }
  }
  let balance = d.opening_balance,
    last = -Infinity;
  for (const row of d.ledger) {
    const key = row.hold_id + ':' + row.kind,
      pair = expected.get(key);
    check(
      pair && pair[0] === ms(row.at) && pair[1] === row.delta && ms(row.at) >= last,
      'Unexpected ledger entry.',
    );
    expected.delete(key);
    last = ms(row.at);
    balance += row.delta;
    check(balance >= 0, 'Overdrawn balance.');
  }
  check(!expected.size, 'A freeze or return is missing.');
}
module.exports = {
  validateSeed,
  records: (d) => d.listings,
  objects: (d) => d.listings.map((l) => l.listing_id),
  references: () => [],
};
