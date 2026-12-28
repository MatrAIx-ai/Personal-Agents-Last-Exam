'use strict';
// Read operations over the dataset: city search, catalog and property detail, quotes. All figures go
// through src/pricing.cjs; nothing here invents a property, a rate or an availability state.
const D = require('./dataset.cjs');
const P = require('./pricing.cjs');
const { fail, addDays, localDate, cents } = require('./util.cjs');

const SORTS = ['distance', 'price_asc', 'price_desc', 'points_asc', 'category'];
const LIST_NOTE = 'list_rate and list_points are the search-list "Rates from" figures as recorded. They are never a bookable rate; book from the rates in hyott.hotels.quote.';

function cityOrFail(q) {
  const c = D.findCity(q);
  if (!c) fail('unknown_city', `"${q}" is not one of the ${D.load().hotels.cities.length} cities in the dataset. Use hyott.catalog.get with section "cities" for the list.`);
  return c;
}
function dateOrFail(date, now) {
  if (now && date < localDate(now)) fail('date_in_past', `Check-in ${date} is before today (${localDate(now)}).`);
}

function summary(rec, prop, cityId) {
  const opts = P.options(rec, prop);
  const lowest = opts.cash.length ? Math.min(...opts.cash.map(o => o.nightly)) : null;
  return {
    property_id: prop.property_id, name: prop.name, tier: prop.tier, category: rec.category_override || prop.category, rating: prop.rating, reviews: prop.reviews,
    distance_mi: rec.distance_mi ?? prop.distance_mi[cityId] ?? null, status: rec.status === 'bookable' ? 'available' : rec.status, status_note: rec.status_note,
    fallback: rec.fallback, record_level: rec.record_level,
    list_rate: rec.list_rate, list_points: rec.list_points,
    lowest_rate: lowest, member_rate: rec.member_rate, standard_rate: rec.standard_rate, members_save_more_rate: rec.members_save_more_rate,
    points_state: rec.status === 'bookable' ? rec.points_state : 'unavailable', points: opts.points ? opts.points.points : null,
    points_cash: opts.points_cash ? { points: opts.points_cash.points, cash: opts.points_cash.cash } : null,
    fee_per_night: rec.fee_per_night || 0, fee_label: rec.fee_label,
    bookable_cash: opts.cash.length > 0, bookable_points: !!opts.points,
    record_id: rec.record_id, origin: rec.provenance.origin, events_applied: rec.events_applied || []
  };
}

function search(a, data, now) {
  const city = cityOrFail(a.city);
  const nights = a.nights || 1;
  dateOrFail(a.check_in, now);
  const base = { city: { city_id: city.city_id, name: city.name, state: city.state }, check_in: a.check_in, check_out: addDays(a.check_in, nights), nights, list_note: LIST_NOTE };
  const limit = a.limit || 20, offset = a.offset || 0;
  const empty = reason => ({ ...base, total: 0, offset, limit, results: [], empty_reason: reason, sampled_dates: city.stay_dates });
  if (city.zero_supply) return empty(`The reference site returned no properties for ${city.name}, ${city.state} on every sampled date (real search outcome, recorded by the crawl). There is no Hyott property in this city.`);
  const recs = D.recordsFor(city.city_id, a.check_in);
  if (!recs.length) {
    if (city.zero_result_dates.includes(a.check_in)) return empty(`The reference site returned no properties for ${city.name} on ${a.check_in} (real search outcome).`);
    return empty(`No rates were recorded for ${city.name} on ${a.check_in}. The crawl sampled this city on: ${city.stay_dates.join(', ')}. Nothing is estimated for other dates.`);
  }
  let rows = recs.map(r => summary(P.effectiveRecord(r, data.overlay, now), D.property(r.property_id), city.city_id));
  if (a.payment === 'points') rows = rows.filter(r => r.bookable_points);
  if (a.tier) rows = rows.filter(r => r.tier.toLowerCase() === a.tier.toLowerCase());
  if (a.category) rows = rows.filter(r => r.category === a.category);
  if (a.available_only) rows = rows.filter(r => r.status === 'available');
  const key = { distance: r => r.distance_mi ?? 9999, price_asc: r => r.lowest_rate ?? r.list_rate ?? 1e9, price_desc: r => -(r.lowest_rate ?? r.list_rate ?? -1), points_asc: r => r.points ?? 1e9, category: r => r.category ?? 99 }[a.sort || 'distance'];
  rows.sort((x, y) => key(x) - key(y) || x.name.localeCompare(y.name));
  const out = { ...base, total: rows.length, offset, limit, results: rows.slice(offset, offset + limit), empty_reason: null, sampled_dates: city.stay_dates };
  if (nights > 1) out.multi_night_note = `Figures are for the night of ${a.check_in}. The crawl sampled single nights, so a ${nights}-night stay can be quoted only where every night was sampled (hyott.hotels.quote refuses otherwise).`;
  if (city.fallback_only) out.fallback_note = city.note;
  if (!rows.length) out.empty_reason = 'No property in this city matches the filters on this date.';
  return out;
}

function propertyDetail(id, data, now) {
  const prop = D.property(id);
  if (!prop) fail('not_found', `Property ${id} does not exist.`);
  const dates = D.datesForProperty(id).map(date => {
    const r = P.effectiveRecord(D.recordForProperty(id, date), data.overlay, now);
    return { stay_date: date, status: r.status === 'bookable' ? 'available' : r.status, record_level: r.record_level, lowest_rate: r.rates.length ? Math.min(...r.rates.map(p => p.price)) : null, list_rate: r.list_rate, points_state: r.points_state, points: r.points_state === 'bookable' ? r.points : null, record_id: r.record_id };
  });
  const latest = D.recordForProperty(id, dates[dates.length - 1].stay_date);
  return { property: { ...prop, check_in_time: latest.check_in_time, check_out_time: latest.check_out_time, parking: latest.parking, fee_per_night: latest.fee_per_night, fee_label: latest.fee_label, cancel_note: latest.cancel_note },
    dates, note: 'Rates exist only for the stay dates listed. Use hyott.hotels.quote for the rate options of one date.' };
}

function catalog(a, data, now) {
  const d = D.load();
  const section = a.section || 'overview';
  if (section === 'property' || a.property_id) return { section: 'property', ...propertyDetail(a.property_id, data, now) };
  const tiers = () => { const m = new Map(); for (const p of d.hotels.properties) m.set(p.tier, (m.get(p.tier) || 0) + 1); return [...m].map(([tier, properties]) => ({ tier, properties })).sort((x, y) => y.properties - x.properties); };
  const categories = () => { const m = new Map(); for (const p of d.hotels.properties) m.set(p.category ?? null, (m.get(p.category ?? null) || 0) + 1); return [...m].map(([category, properties]) => ({ category, properties, award_chart: category ? d.rules.awardChart.standard[String(category)] : null })).sort((x, y) => (x.category ?? 99) - (y.category ?? 99)); };
  const cities = () => d.hotels.cities.map(c => ({ city_id: c.city_id, name: c.name, state: c.state, properties: c.properties, stay_dates: c.stay_dates, zero_supply: c.zero_supply, fallback_only: c.fallback_only, note: c.note }));
  const rules = () => ({ program: d.rules.program, ...d.rules, tax_note: P.TAX_NOTE, default_cancel_days: P.DEFAULT_CANCEL_DAYS });
  const meta = { dataset_id: d.dataset_id, version: d.version, source: d.hotels.source, label: 'real' };
  if (section === 'cities') return { section, dataset: meta, cities: a.city ? cities().filter(c => c.city_id === cityOrFail(a.city).city_id) : cities() };
  if (section === 'tiers') return { section, tiers: tiers() };
  if (section === 'categories') return { section, categories: categories() };
  if (section === 'rules') return { section, rules: rules() };
  if (section === 'city') {
    const c = cityOrFail(a.city);
    return { section, city: cities().find(x => x.city_id === c.city_id), properties: d.hotels.properties.filter(p => p.cities.includes(c.city_id)).map(p => ({ property_id: p.property_id, name: p.name, tier: p.tier, category: p.category, distance_mi: p.distance_mi[c.city_id] ?? null, dates_recorded: p.dates_recorded })) };
  }
  return { section: 'overview', dataset: meta, counts: { cities: d.hotels.cities.length, properties: d.hotels.properties.length, records: d.records.length, stay_dates: [...new Set(d.records.map(r => r.stay_date))].length },
    cities: cities().map(c => ({ city_id: c.city_id, name: c.name, state: c.state, properties: c.properties, zero_supply: c.zero_supply })), tiers: tiers(), categories: categories() };
}

// Without a payment: every rate option for the stay, priced per night, plus the refusals with reasons.
function quote(a, data, now) {
  dateOrFail(a.check_in, now);
  const prop = D.property(a.property_id);
  if (!prop) fail('not_found', `Property ${a.property_id} does not exist.`);
  const nights = a.nights || 1;
  const tierId = data.member.tier;
  const cityId = a.city ? cityOrFail(a.city).city_id : undefined;
  if (a.payment) return { quote: P.quote({ propertyId: a.property_id, checkIn: a.check_in, nights, payment: a.payment, optionId: a.option_id, ratePlan: a.rate_plan, room: a.room, overlay: data.overlay, now, tierId, cityId }) };
  const recs = P.nightsFor(a.property_id, a.check_in, nights, data.overlay, now, cityId);
  const opts = recs.map(r => P.options(r, prop));
  const priced = [];
  const tryQuote = args => { try { priced.push(P.quote({ propertyId: a.property_id, checkIn: a.check_in, nights, overlay: data.overlay, now, tierId, cityId, ...args })); } catch (e) { if (!e.code) throw e; } };
  for (const o of opts[0].cash) tryQuote({ payment: 'cash', optionId: o.option_id });
  if (opts[0].points) tryQuote({ payment: 'points' });
  if (opts[0].points_cash) tryQuote({ payment: 'points_cash' });
  const r0 = recs[0];
  return { property: { property_id: prop.property_id, name: prop.name, tier: prop.tier, category: r0.category_override || prop.category },
    check_in: a.check_in, check_out: addDays(a.check_in, nights), nights, availability: r0.status === 'bookable' ? 'available' : r0.status, availability_note: r0.status_note,
    list_rate: r0.list_rate, list_points: r0.list_points, list_note: LIST_NOTE,
    options: priced, refused: opts[0].refused, fee_note: r0.fee_label ? `${r0.fee_label}: $${r0.fee_per_night} per night (recorded); waived on Free Night Awards.` : null,
    tax_note: P.TAX_NOTE, points_note: r0.points_note, record_ids: recs.map(r => r.record_id), origin: r0.provenance.origin };
}

module.exports = { SORTS, LIST_NOTE, search, catalog, quote, propertyDetail, cityOrFail };
