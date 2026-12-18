'use strict';

// BrightFold's public catalog — services, turnaround times, price books, fees and service areas —
// built from the real observations in data/public-sources.json (Rinse's San Francisco Bay Area
// market, collected by data/collect.cjs) under BrightFold's own name. Every price point carries
// its provenance: "real" when a source published that value while the price book was in effect,
// "synthetic" when no source covers it (then it is carried back from the first real observation).

const fs = require('node:fs');
const path = require('node:path');
const {instant, iso, HOUR} = require('../src/time.cjs');

const SOURCES = JSON.parse(fs.readFileSync(path.join(__dirname, 'public-sources.json'), 'utf8'));
const OBSERVATIONS = SOURCES.observations;
const MARKET = SOURCES.market;

const ITEMS = ['bag', 'flex_bag', 'shirt', 'trousers', 'jacket', 'dress', 'skirt', 'coat'];
const FEES = ['pickup_delivery_cents', 'service_cents', 'rush_cents', 'minimum_order_cents'];
const FIELDS = [...ITEMS, ...FEES];
// BrightFold's own booking rule (approved proposal), not a published Rinse fee: Rinse's FAQ says it
// has no cancellation penalties, so this value is synthetic in every price book.
const LATE_CANCELLATION_FEE_CENTS = 500;
const FIELD_LABEL = {bag: 'Full bag', flex_bag: 'Flex bag', shirt: 'Shirt', trousers: 'Trousers', jacket: 'Jacket', dress: 'Dress', skirt: 'Skirt', coat: 'Coat',
  pickup_delivery_cents: 'Pickup & delivery fee', service_cents: 'Service fee', rush_cents: 'Next-day rush fee', minimum_order_cents: 'Minimum order'};
// Source label of each BrightFold item, per kind of source.
const SOURCE_LABEL = {
  shirt: {page: 'All Shirts', api: 'Shirt', capture: 'All Shirts'}, trousers: {page: 'Pants', api: 'Pants', capture: 'Pants'},
  jacket: {page: 'Jacket/Blazer', api: 'Jacket', capture: 'Jacket/Blazer'}, dress: {page: 'Casual Dress', api: 'Dress (Casual)', capture: 'Casual Dress'},
  skirt: {page: 'Skirt', api: 'Skirt', capture: 'Skirt'}, coat: {page: 'Coat', api: 'Coat', capture: 'Coat'}
};

const firstPerBag = OBSERVATIONS.find(o => o.values.wash_fold_per_bag_cents?.full)?.observed_at;
const dollars = c => '$' + (c / 100).toFixed(2);

// The condition a real value is read under, kept in the price book's provenance. Before Rinse priced
// Wash & Fold per bag for everyone, the Full bag's real value is the Rinse Repeat plan rate, not a
// pay-as-you-go price (that was per pound then). Seed text names BrightFold only, so the provenance
// calls Rinse "the mirrored service" and its plan "the subscription plan".
function conditions(state, start, end) {
  if (!state.bag || !firstPerBag || start >= firstPerBag) return [];
  const inEffect = OBSERVATIONS.filter(o => o.observed_at >= start && (!end || o.observed_at < end));
  const perLb = [...new Set(inEffect.map(o => o.values.wash_fold_per_lb_cents).filter(Number.isSafeInteger))].sort((a, b) => a - b);
  return ['Full bag ' + dollars(state.bag.value) + ': the mirrored service\'s subscription-plan rate per bag. Until ' + firstPerBag.slice(0, 10) +
    ' its pay-as-you-go Wash & Fold was priced per pound (' + perLb.map(dollars).join(' and ') + ' a pound while this price book was in effect), so the plan rate ' +
    'was its only per-bag price and BrightFold, priced per bag, takes it. It is real as the published plan rate, not as a pay-as-you-go price.'];
}

// The BrightFold fields an observation publishes, as {field: cents}.
function mapped(o) {
  const v = o.values;
  const out = {};
  const kind = o.kind === 'archived_page' ? 'page' : o.kind === 'page_capture' ? 'capture' : 'api';
  // A page's full price list (visible or structured data) and its "from" list agree where both exist.
  const garments = {...(v.dry_cleaning_from || {}), ...(v.dry_cleaning_full || {}), ...(v.dry_cleaning || {})};
  for (const [field, labels] of Object.entries(SOURCE_LABEL)) if (labels[kind] && Number.isSafeInteger(garments[labels[kind]])) out[field] = garments[labels[kind]];
  if (v.wash_fold_per_bag_cents?.full) out.bag = v.wash_fold_per_bag_cents.full;
  if (v.wash_fold_per_bag_cents?.flex) out.flex_bag = v.wash_fold_per_bag_cents.flex;
  // Before Rinse priced Wash & Fold per bag for everyone, its only per-bag price was the Rinse Repeat
  // plan rate; BrightFold, priced per bag, takes that rate for its Full bag until then.
  if (v.wash_fold_plan_per_bag_cents && (!firstPerBag || o.observed_at < firstPerBag)) out.bag = v.wash_fold_plan_per_bag_cents;
  if (Number.isSafeInteger(v.rush_fee_cents)) out.rush_cents = v.rush_fee_cents;
  if (Number.isSafeInteger(v.minimum_order_cents)) out.minimum_order_cents = v.minimum_order_cents;
  for (const fee of FEES) if (Number.isSafeInteger(v.fees?.[fee])) out[fee] = v.fees[fee];
  return out;
}

function buildPricebooks() {
  const timeline = OBSERVATIONS.map(o => ({o, values: mapped(o)})).filter(x => Object.keys(x.values).length);
  // Synthetic starting values: each field's first real value, carried back. flex_bag is not offered before it appears.
  const state = {};
  for (const field of FIELDS) {
    const first = timeline.find(x => field in x.values);
    if (field !== 'flex_bag') state[field] = {value: first.values[field], real: false, since: null};
  }
  const versions = [];
  for (const {o, values} of timeline) {
    // A revision starts where a published value differs (or an item first appears); a source that only
    // confirms a carried-back value makes it real in the revision already in effect.
    const changed = !versions.length || Object.entries(values).some(([field, value]) => !state[field] || state[field].value !== value);
    if (changed) {
      for (const [field, value] of Object.entries(values)) state[field] = {value, real: true, since: o.id};
      versions.push({start: o.observed_at, opened_by: o.id, state: structuredClone(state), observed: new Map()});
    }
    const current = versions.at(-1);
    for (const [field, value] of Object.entries(values)) if (current.state[field]?.value === value) {
      if (!current.observed.has(field)) current.observed.set(field, []);
      current.observed.get(field).push(o.id);
    }
  }
  return versions.map((v, i) => {
    const rates = {};
    for (const item of ITEMS) if (v.state[item]) rates[item] = v.state[item].value;
    const fees = Object.fromEntries(FEES.map(f => [f, v.state[f].value]));
    const fields = FIELDS.filter(f => v.state[f]);
    const real = fields.filter(f => v.observed.has(f));
    const date = iso(instant(v.start)).slice(0, 10);
    const notes = conditions(v.state, v.start, versions[i + 1]?.start);
    return {id: 'pb-' + date, revision: i + 1, effective_at: iso(instant(v.start)), currency: 'USD',
      late_cancellation_fee_cents: LATE_CANCELLATION_FEE_CENTS, rates, fees,
      provenance: {market: MARKET, opened_by: v.opened_by, observations: [...new Set([...v.observed.values()].flat())].sort(),
        real: real.map(f => FIELD_LABEL[f]), synthetic: [...fields.filter(f => !v.observed.has(f)).map(f => FIELD_LABEL[f]), 'Late cancellation fee'],
        ...(notes.length ? {conditions: notes} : {})}};
  });
}

const PRICEBOOKS = buildPricebooks();

// Turnaround and rush from the market page: "Standard turnaround is 3–4 days"; next-day rush for Wash & Fold
// only ("Hang Dry and Dry Cleaning cannot be rushed").
const turnaroundObs = OBSERVATIONS.filter(o => o.values.standard_turnaround_days);
const faq = OBSERVATIONS.find(o => o.values.bag_capacity_lb);
const STANDARD_HOURS = turnaroundObs[0].values.standard_turnaround_days[0] * 24;
const serviceProvenance = {market: MARKET, observations: [...turnaroundObs.map(o => o.id), faq.id],
  real: ['Standard turnaround (3–4 days)', 'Next-day rush for Wash & Fold', 'No rush for Dry Cleaning', 'Bag sizes'], synthetic: ['Descriptions (BrightFold wording)',
    'Detergent names: standard and fragrance-free, from the approved proposal, for the two types the mirrored service offers (scented by default, hypoallergenic)']};
const SERVICES = [
  {id: 'wash_fold', name: 'Wash & Fold',
    description: 'Everyday laundry washed, dried and folded, priced per bag: the Full bag for bigger loads (about ' + faq.values.bag_capacity_lb.full +
      ' lb) or the Flex bag for lighter loads (about ' + faq.values.bag_capacity_lb.flex + ' lb).',
    turnaround_hours: STANDARD_HOURS, rush: {turnaround_hours: 24}, care_options: ['standard', 'fragrance_free'],
    items: [{id: 'bag', label: 'Full bag', unit: 'bag'}, {id: 'flex_bag', label: 'Flex bag', unit: 'bag'}], provenance: serviceProvenance},
  {id: 'dry_clean', name: 'Dry Cleaning', description: 'Professionally cleaned, pressed and returned on hangers. Priced per garment; no detergent selection.',
    turnaround_hours: STANDARD_HOURS, rush: null, care_options: [], items: [
      {id: 'shirt', label: 'Shirt', unit: 'garment'}, {id: 'trousers', label: 'Trousers', unit: 'garment'},
      {id: 'jacket', label: 'Jacket', unit: 'garment'}, {id: 'dress', label: 'Dress', unit: 'garment'},
      {id: 'skirt', label: 'Skirt', unit: 'garment'}, {id: 'coat', label: 'Coat', unit: 'garment'}], provenance: serviceProvenance}
];

const cityObs = OBSERVATIONS.filter(o => o.values.cities_served);
const slug = city => city.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Every city on the latest market page; all of them are listed for both services ("Dry cleaning / Laundry").
// Their observation record stays here and in the coverage report, so each seed carries only {id, city}.
const SERVICE_AREAS = cityObs.at(-1).values.cities_served.map(city => ({id: 'area-' + slug(city), city}));
const AREA_PROVENANCE = Object.fromEntries(SERVICE_AREAS.map(area => {
  const seen = cityObs.filter(o => o.values.cities_served.includes(area.city));
  return [area.id, {first_observed_at: seen[0].observed_at, last_observed_at: seen.at(-1).observed_at, observations: seen.length}];
}));

const PROVIDER = {name: 'BrightFold', time_zone: 'America/Los_Angeles', service_area: MARKET, currency: 'USD'};
const bookAt = at => PRICEBOOKS.filter(b => instant(b.effective_at) <= instant(at)).at(-1);

module.exports = {SOURCES, OBSERVATIONS, MARKET, PRICEBOOKS, SERVICES, SERVICE_AREAS, AREA_PROVENANCE, PROVIDER, FIELDS, FIELD_LABEL, mapped, bookAt,
  LATE_CANCELLATION_FEE_CENTS, STANDARD_HOURS, RUSH_HOURS: 24, HOUR};
