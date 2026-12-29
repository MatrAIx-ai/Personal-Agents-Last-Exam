'use strict';
const { active, balance, fail, settle, open, place, release } = require('./holds.cjs');
const published = (l, now) => Date.parse(l.publish_at) <= Date.parse(now);
function display(data, l, now, details = false) {
  const hold = data.holds.find((h) => h.vin === l.vin && active(h)) || null;
  const availability = hold ? 'held' : l.offers.some((o) => open(o, now)) ? 'available' : 'closed';
  const { offers, ...item } = l;
  const shared_vin = data.listings.some(
    (other) => other.vin === l.vin && other.listing_id !== l.listing_id && published(other, now),
  );
  const view = { ...item, availability, shared_vin };
  if (!details) return view;
  return {
    ...view,
    hold,
    offers: offers.map((o) => ({ ...o, open: open(o, now), net_price: l.price - o.discount })),
  };
}
function inventory(
  d,
  now,
  { filters = {}, sort = { by: 'price', direction: 'asc' }, page = 1, page_size = 12 },
) {
  const all = d.listings.filter((l) => published(l, now)).map((l) => display(d, l, now));
  const facets = {};
  for (const field of ['model', 'location', 'trim', 'colour', 'seats', 'year'])
    facets[field] = [...new Set(all.map((l) => l[field]))].sort();
  const { query = '', min_price = 0, max_price = Infinity, ...exact } = filters;
  if (min_price > max_price)
    fail('invalid_arguments', 'Minimum price must not exceed maximum price.');
  // Match each word independently, including across fields and in any order.
  // Numeric tokens must match a complete number. A date embedded in a VIN
  // is not the vehicle's model year. Complete VIN queries are still supported.
  const words = (text) =>
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean);
  const terms = words(query);
  function matchesQuery(l) {
    if (!terms.length) return !query.trim();
    const values = words(
      [
        l.listing_id,
        l.model,
        l.trim,
        l.year,
        l.location,
        l.colour,
        l.condition,
        l.availability,
        l.seats,
        'seats',
        l.price,
      ].join(' '),
    );
    return terms.every(
      (term) =>
        l.vin.toLowerCase() === term ||
        values.some((word) => (/^\d+$/.test(term) ? word === term : word.startsWith(term))),
    );
  }
  const matches = all.filter(
    (l) =>
      l.price >= min_price &&
      l.price <= max_price &&
      Object.entries(exact).every(([k, v]) => l[k] === v) &&
      matchesQuery(l),
  );
  const value = (l) => (sort.by === 'delivery_at' ? Date.parse(l.delivery_at) : l[sort.by]);
  matches.sort(
    (a, b) =>
      (value(a) - value(b)) * (sort.direction === 'desc' ? -1 : 1) ||
      (a.listing_id < b.listing_id ? -1 : a.listing_id > b.listing_id ? 1 : 0),
  );
  return {
    items: matches.slice((page - 1) * page_size, page * page_size),
    total: matches.length,
    page,
    page_size,
    facets,
  };
}
function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  // Reads project effective state without persisting any scheduled transitions.
  const writing = ['forecourt.reserve', 'forecourt.release'].includes(name);
  const d = settle(structuredClone(data), now);
  function lookup(id) {
    const l = d.listings.find((row) => row.listing_id === id && published(row, now));
    if (!l) fail('not_found', 'Listing unavailable.');
    return l;
  }
  let result;
  switch (name) {
    case 'forecourt.list':
      result = inventory(d, now, args);
      break;
    case 'forecourt.detail':
      result = { item: display(d, lookup(args.listing_id), now, true) };
      break;
    case 'forecourt.compare':
      if (
        args.listing_ids.length < 2 ||
        args.listing_ids.length > 4 ||
        new Set(args.listing_ids).size !== args.listing_ids.length
      )
        fail('invalid_arguments', 'Choose two to four different listings.');
      result = { items: args.listing_ids.map((id) => display(d, lookup(id), now, true)) };
      break;
    case 'forecourt.account': {
      const { order, opening_balance, holds, ledger } = d;
      const quotes = d.listings.flatMap((l) =>
        l.offers.map((o) => ({
          listing_id: l.listing_id,
          offer_id: o.offer_id,
          freeze: o.freeze,
          refund: published(l, now) || !o.terms_at_release ? o.refund : null,
          published: published(l, now),
        })),
      );
      result = { order, opening_balance, available_balance: balance(d), holds, ledger, quotes };
      break;
    }
    case 'forecourt.reserve':
    case 'forecourt.release': {
      const hold =
        name === 'forecourt.reserve'
          ? place(d, lookup(args.listing_id), args.offer_id, now)
          : release(d, args.hold_id, now);
      result = { hold, hold_status: hold.hold_status, available_balance: balance(d) };
      break;
    }
    default:
      fail('invalid_arguments', 'Unknown operation.');
  }
  return { data: writing ? d : data, result: { ...result, as_of: now } };
}
function applyEvent(ctx, data, event) {
  if (
    ctx.role !== 'infra' ||
    event.operation !== 'forecourt.settle' ||
    Date.parse(event.at) !== Date.parse(ctx.virtual_now)
  )
    fail('invalid_event', 'Expected an Infra settlement at the virtual time.');
  return settle(data, ctx.virtual_now);
}
module.exports = { handleTool, applyEvent };
