'use strict';
const fs = require('node:fs');
const crypto = require('node:crypto');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const { ms, toIso } = require('../src/time.cjs');
const { applyDueTimers } = require('../src/timers.cjs');
const { listed } = require('../src/catalog.cjs');
const lib = require('./lib.cjs');

const observed = require('./observed.cjs');
const MENUS = 'dataset/menus.json', PLACES = 'dataset/restaurants.json', COLLECTION = 'dataset/collection.json';
const sourcesOf = declared => declared.sources.filter(s => s.source_id === 'delivery-dataset' || (s.kind === 'collected' && declared.record_source_ids.includes(s.source_id)));
const provenanceAt = (at, first, governing) => ms(at) < ms(first) ? 'assumed' : governing.slice(0, 7) === lib.localDate(at).slice(0, 7) ? 'observed' : 'inferred';

function catalogSources(at, menus, lines) {
  const records = new Map((menus.sources || []).map(s => [s.source_id, s]));
  return menus.restaurants.map(r => {
    const line = lines[r.restaurant_id];
    const governing = observed.governing(line, at, true);
    const record = records.get(governing.source_id) || {};
    return {
      restaurant_id: r.restaurant_id, source_id: governing.source_id, kind: record.kind || governing.kind,
      represented_date: governing.date, address: record.archive_url || record.page_url || null, collected_at: record.collected_at || null, page_sha256: record.page_sha256 || null,
      first_observation: line[0].date, provenance: provenanceAt(at, line[0].at, governing.date),
    };
  });
}
function listedSources(at, places, collection) {
  const seen = observed.collectedPages(places, collection), provenance = { observed: 0, inferred: 0, assumed: 0 }, from = {}, pages = new Set();
  for (const card of places.cards) {
    const page = seen.get(card.page);
    provenance[provenanceAt(at, page.page_of, lib.localDate(page.page_of))] += 1;
    from[page.source_id] = (from[page.source_id] || 0) + 1;
    for (const id of [card.page, card.store_page, card.hours_page]) if (id) pages.add(id);
  }
  return { restaurants: places.cards.length, by_source: from, pages: pages.size, provenance };
}
const dollars = cents => '$' + (cents / 100).toFixed(2);
const PAGE_SHOWS = {
  derived: () => 'only a two-for offer, from which the single price held here is derived',
  pickup: row => dollars(row.price_cents) + ', with Pickup chosen; no page with Delivery chosen shows this price',
  free: row => 'no price, in a section named "' + row.section + '"; the App holds 0 cents and sells it',
  not_shown: () => 'no price and no word that the dish is free; the App holds 0 cents and refuses it',
};
function priceExceptions(at, data, menus, lines) {
  const governing = Object.fromEntries(menus.restaurants.map(r => [r.restaurant_id, observed.governing(lines[r.restaurant_id], at, true)]));
  return data.dishes.flatMap((dish, slot) => {
    const page = governing[dish.restaurant_id], row = page.listed.get(slot);
    if (!listed(dish)) return [];
    if (!row) throw Error(dish.id + ' is on the menu at ' + at + ', but not on its governing page ' + page.source_id + '.');
    const standing = observed.priceStanding(row, dish.price_cents), provenance = observed.STANDINGS[standing];
    if (standing === 'synthetic') throw Error(dish.id + ' holds ' + dollars(dish.price_cents) + ' at ' + at + ', which its governing page ' + page.source_id + ' does not print.');
    return provenance ? [{ item_id: dish.id, restaurant_id: dish.restaurant_id, source_id: page.source_id, field: 'price_cents', price_cents: dish.price_cents, provenance, page_shows: PAGE_SHOWS[standing](row) }] : [];
  });
}
const compact = iso => new Date(ms(iso)).toISOString().replace(/[-:]/g, '');
const digest = (data, at) => crypto.createHash('sha256').update(JSON.stringify({ virtual_now: at, data: { ...data, seed_id: null } })).digest('hex').slice(0, 12);
const selectionId = (data, at) => lib.SEED_IDS.asOf + compact(at) + '-' + digest(data, at);
const exists = (data, step) => step.payload.order_id === undefined || data.orders.some(o => o.id === step.payload.order_id);
const outcome = o => o.status + (o.cancellation ? ' (' + o.cancellation.reason + ')' : '');
const read = (data, at, id) => plugin.handleTool({ app_id: 'plateway', run_id: lib.RUN, role: 'agent', virtual_now: at, binding: lib.BINDING }, data, 'plateway.orders.get', { order_id: id }).result.order;

function openOrders(data, at, staged, later, files) {
  const open = data.orders.map(o => ({ id: o.id, status: read(data, at, o.id).status })).filter(o => !['delivered', 'cancelled'].includes(o.status));
  if (!open.length) return [];
  const after = structuredClone(data);
  for (const step of staged) lib.apply(after, step);
  return open.map(o => {
    const projected = outcome(read(after, lib.END, o.id));
    const recorded = outcome(files.full.orders.find(x => x.id === o.id));
    return {
      order_id: o.id, status: o.status, after_staged_events: projected, in_dataset: recorded, completed_by_staged_events: projected === recorded,
      withheld_account_holder_steps: later.filter(s => s.by !== 'infra' && s.args.order_id === o.id).map(s => ({ id: s.id, at: s.at, tool: s.tool })),
    };
  });
}

function bundle(data, at, applied, withheld, timers) {
  const declared = lib.read('contribution/dataset.json');
  const sources = sourcesOf(declared);
  return {
    dataset: {
      schema_version: declared.schema_version,
      dataset_id: data.seed_id,
      version: declared.version,
      description: 'As-of selection of the Plateway delivery dataset ' + lib.SEED_IDS.full + ' at ' + at + ': the account, the catalog as it stood at that instant and every record dated before it. Orders and every record dated before it are synthetic; the catalog is mixed: restaurants and dishes as DoorDash\'s pages print them, with synthetic fields (dataset/COVERAGE.md); orders still open at that instant have only the history they had then (see open_orders in the selection).',
      record_source_ids: sources.map(s => s.source_id),
      sources,
      transformations: ['Replayed the ' + applied + ' steps of ' + lib.FILES.replay + ' (sha256 ' + lib.sha256(lib.FILES.replay) + ') dated before ' + at + ' over ' + lib.FILES.base + ' (sha256 ' + lib.sha256(lib.FILES.base) + ') through the App handlers, then committed the ' + timers + ' timers due before that instant as the App\'s next write would; the ' + withheld + ' later steps are withheld.'],
      expected_counts: { records: plugin.records(data).length, assets: 0 },
      quality_policy: declared.quality_policy,
      review: declared.review,
    },
    catalog: lib.read('contribution/assets.catalog.json'),
    blobs: {},
  };
}

function asOf(text, files = lib.load()) {
  const at = lib.instant(text);
  if (ms(at) < ms(lib.START) || ms(at) > ms(lib.END)) throw Error('The instant must be from ' + lib.START + ' to ' + lib.END + ', the dataset window.');
  const { data, applied } = lib.replay(files.base, files.replay.steps, at);
  const timers = applyDueTimers(data, toIso(ms(at) - 1, lib.ZONE));
  data.seed_id = selectionId(data, at);
  const menus = lib.read(MENUS), places = lib.read(PLACES), lines = observed.timeline(menus);
  lib.validate(data, at);
  const later = files.replay.steps.slice(applied);
  const staged = later.filter(s => s.by === 'infra' && exists(data, s));
  return {
    schema: 'plateway.as-of.v1',
    dataset_id: files.replay.dataset_id,
    as_of: at,
    virtual_now: at,
    steps_applied: applied,
    steps_withheld: later.length,
    timers_committed: timers.map(t => ({ kind: t.kind, order_id: t.order_id, at: t.at })),
    summary: lib.summarize(data),
    catalog_sources: catalogSources(at, menus, lines),
    catalog_sources_note: 'For each of the six restaurants with a whole menu, the saved page or copy whose values the catalogue holds at this instant, by its ID in ' + MENUS + ' ("sources"), its address, the time it was collected and its SHA-256. The page that governs is the last one whose change date falls strictly before this instant, the cutoff dataset/lib.cjs replays the steps with, so the cited page is the one whose menu the selection holds: its dishes, sections, names, the facts of its descriptions (their text is rewritten), order hours and rating, and its prices except those named in catalog_exceptions. A dish with listed false is not on that page and keeps the values of a copy that lists it; a dish the page shows without a description has none; IDs, the available mark and allergens are synthetic throughout, and the option groups are read from the words of the descriptions (dataset/options.json). provenance is the class dataset/COVERAGE.md gives the value at this instant: observed where the governing page\'s own date falls in the instant\'s month, inferred where it falls in another month and the change-date rule carries the value in, and assumed before the restaurant\'s first observation (first_observation), where its first observed values are carried back.',
    listed_restaurants: listedSources(at, places, lib.read(COLLECTION)),
    listed_restaurants_note: 'Every other restaurant was seen once, on the page that ' + PLACES + ' names for it ("cards": a list page or a search, or its own store page, each with address, time and SHA-256 there or in ' + COLLECTION + '), and holds the values of that page at every instant; a street, dishes or hours that come from another page of its own are named there too. provenance counts the restaurants by the same three classes.',
    catalog_exceptions: priceExceptions(at, data, menus, lines),
    catalog_exceptions_note: 'Every price on the menu at this instant that the governing page does not print, classed as dataset/COVERAGE.md classes it: derived where the page shows only a two-for offer or was seen with Pickup chosen, and no_printed_price where the page shows none. page_shows is what the governing page shows instead. Every other price on the menu is the one its governing page prints.',
    data,
    open_orders: openOrders(data, at, staged, later, files),
    events: staged.map(lib.envelope),
    bundle: bundle(data, at, applied, later.length, timers.length),
  };
}

function main() {
  const argv = process.argv.slice(2);
  const option = name => { const i = argv.lastIndexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const at = option('--at');
  if (!at) {
    console.error('Usage: node dataset/as-of.cjs --at <instant> [--out FILE] [--summary]\n  <instant> is a date (local midnight in ' + lib.ZONE + ') or a date-time with an offset, from ' + lib.START + ' to ' + lib.END + '.');
    process.exit(2);
  }
  let selection;
  try { selection = asOf(at); } catch (e) { console.error(e.message); process.exit(1); }
  const { data, events, bundle: b, ...head } = selection;
  const brief = { ...head, seed_id: data.seed_id, counters: data.issued || {}, cart_lines: data.cart.lines.length, staged_events: events.length };
  const out = option('--out');
  if (out) {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, lib.pretty(selection));
    console.log(JSON.stringify({ ...brief, out }));
  } else if (argv.includes('--summary')) console.log(lib.pretty(brief).trimEnd());
  else process.stdout.write(lib.pretty(selection));
}

if (require.main === module) main();
module.exports = { asOf, compact, selectionId };
