'use strict';

// BrightFold's public catalog — services, items and their categories, turnaround times, detergent types,
// the pickup and delivery window schedule, price books, fees and service areas — built from the real
// observations in data/public-sources.json (Rinse's San Francisco Bay Area market, collected by
// data/collect.cjs). Public facts keep Rinse's published names and values (item names, category headings,
// detergent types, turnaround, windows); BrightFold is the App's own name. Every price point carries its
// provenance: "real" when a source published that value while the price book was in effect, "synthetic"
// when no source covers it (then it is carried back from the first real observation).

const fs = require('node:fs');
const path = require('node:path');
const {instant, iso} = require('../src/time.cjs');

const SOURCES = JSON.parse(fs.readFileSync(path.join(__dirname, 'public-sources.json'), 'utf8'));
const OBSERVATIONS = SOURCES.observations;
const MARKET = SOURCES.market;
const PUBLISHER = 'Rinse';
const obsById = Object.fromEntries(OBSERVATIONS.map(o => [o.id, o]));

// Dry Cleaning items as each kind of source names them: the pages' price list (visible list, the data it is
// drawn from, structured data, the "from" list and the R02 capture) and the pricing endpoint. An endpoint
// entry with two names ("Comforter/Duvet", "Tie/Scarf" are two lines there) counts only when both agree.
// "Sheets/Blanket" is the 2025 item that the list split into Sheets and Blanket in January 2026.
const DRY_ITEMS = [
  {id: 'shirt', page: ['All Shirts'], api: ['Shirt']}, {id: 'polo', page: ['Polo'], api: ['Polo Shirt']},
  {id: 'blouse', page: ['Blouse'], api: ['Blouse']}, {id: 'sweater', page: ['Sweater'], api: ['Sweater']},
  {id: 'jacket', page: ['Jacket/Blazer'], api: ['Jacket']}, {id: 'vest', page: ['Vest'], api: ['Vest']},
  {id: 'pants', page: ['Pants'], api: ['Pants']}, {id: 'skirt', page: ['Skirt'], api: ['Skirt']}, {id: 'shorts', page: ['Shorts'], api: ['Shorts']},
  {id: 'casual_dress', page: ['Casual Dress'], api: ['Dress (Casual)']}, {id: 'formal_dress', page: ['Formal Dress'], api: ['Dress (Formal)']},
  {id: 'coat', page: ['Coat'], api: ['Coat']}, {id: 'suit', page: ['Suit (Jacket & Pants)'], api: ['JacketAndPants']},
  {id: 'bath_mat', page: ['Bath mat', 'Bath Mat'], api: ['Bath Mat']}, {id: 'sheets_blanket', page: ['Sheets/Blanket'], api: []},
  {id: 'sheets', page: ['Sheets'], api: ['Sheets']}, {id: 'blanket', page: ['Blanket'], api: ['Blanket']},
  {id: 'duvet_cover', page: ['Duvet cover', 'Duvet Cover'], api: ['Duvet Cover']}, {id: 'comforter', page: ['Comforter/Duvet'], api: ['Comforter', 'Duvet']},
  {id: 'tablecloth', page: ['Tablecloth'], api: ['Tablecloth']}, {id: 'napkin', page: ['Napkin'], api: ['Napkin']},
  {id: 'pillowcase', page: ['Pillowcase'], api: ['Pillow Case']}, {id: 'tie_scarf', page: ['Tie/Scarf'], api: ['Tie', 'Scarf']}
];
const pageItem = name => DRY_ITEMS.find(i => i.page.some(p => p.toLowerCase() === String(name).toLowerCase()));

// The published price lists with their headings ({heading: {name: cents}}), oldest first. The latest one gives
// each item's name, heading and place; an item it no longer lists keeps the name and heading of the last list that did.
const LISTS = OBSERVATIONS.filter(o => o.values.dry_cleaning_categories);
const slug = text => text.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
function itemCatalogue() {
  const placed = [];
  const categories = [];
  for (const list of [...LISTS].reverse()) {
    let previous = null;
    for (const [heading, entries] of Object.entries(list.values.dry_cleaning_categories)) {
      if (!categories.some(c => c.label === heading)) categories.push({id: slug(heading), label: heading});
      for (const name of Object.keys(entries)) {
        const item = pageItem(name);
        if (!item) throw new Error('Unmapped Dry Cleaning item on ' + list.id + ': ' + name);
        if (!placed.some(p => p.id === item.id)) {
          const at = previous ? placed.findIndex(p => p.id === previous) + 1 : placed.length;
          placed.splice(at, 0, {id: item.id, label: name, unit: 'item', category: slug(heading), named_by: list.id});
        }
        previous = item.id;
      }
    }
  }
  return {items: placed, categories};
}
const CATALOGUE = itemCatalogue();
const DRY_IDS = CATALOGUE.items.map(i => i.id);

const BAG_ITEMS = ['bag', 'flex_bag'];
const ITEM_IDS = [...BAG_ITEMS, ...DRY_IDS];
const FEES = ['pickup_delivery_cents', 'service_cents', 'rush_cents', 'minimum_order_cents'];
const FIELDS = [...ITEM_IDS, ...FEES];
// R04 offers a 1-hour Priority Window "for a small fee" and names no amount (capture-R04: priority_fee_published
// false), so BrightFold's amount is synthetic in every price book. Rinse publishes no cancellation fee (R08 and
// the live FAQ: "There are no cancellation penalties"), so BrightFold charges none.
const PRIORITY_WINDOW_FEE_CENTS = 495;
const FIELD_LABEL = {bag: 'Full bag', flex_bag: 'Flex bag', ...Object.fromEntries(CATALOGUE.items.map(i => [i.id, i.label])),
  pickup_delivery_cents: 'Pickup & delivery fee', service_cents: 'Service fee', rush_cents: 'Next-day rush fee', minimum_order_cents: 'Minimum order',
  priority_window_cents: 'Priority Window fee'};

const firstPerBag = OBSERVATIONS.find(o => o.values.wash_fold_per_bag_cents?.full)?.observed_at;
const dollars = c => '$' + (c / 100).toFixed(2);

// The condition a real value is read under, kept in the price book's provenance. Before Rinse priced
// Wash & Fold per bag for everyone, the Full bag's real value is the Rinse Repeat plan rate, not a
// pay-as-you-go price (that was per pound then).
function conditions(state, start, end) {
  if (!state.bag || !firstPerBag || start >= firstPerBag) return [];
  const inEffect = OBSERVATIONS.filter(o => o.observed_at >= start && (!end || o.observed_at < end));
  const perLb = [...new Set(inEffect.map(o => o.values.wash_fold_per_lb_cents).filter(Number.isSafeInteger))].sort((a, b) => a - b);
  return ['Full bag ' + dollars(state.bag.value) + ': the Rinse Repeat plan rate per bag. Until ' + firstPerBag.slice(0, 10) +
    ' Rinse priced pay-as-you-go Wash & Fold per pound (' + perLb.map(dollars).join(' and ') + ' a pound while this price book was in effect), so the plan rate ' +
    'was its only per-bag price and BrightFold, priced per bag, takes it. It is real as the published plan rate, not as a pay-as-you-go price.'];
}

// The BrightFold fields an observation publishes, as {field: cents}.
function mapped(o) {
  const v = o.values;
  const out = {};
  if (o.kind.endsWith('api')) {
    for (const item of DRY_ITEMS) {
      const prices = item.api.map(name => v.dry_cleaning?.[name]);
      if (item.api.length && prices.every(Number.isSafeInteger) && new Set(prices).size === 1) out[item.id] = prices[0];
    }
  } else {
    // A page's price list in every form it gives (with headings, structured data, the visible full list, the
    // "from" list, a capture of the price cards); where two forms name the same item they agree.
    const listed = Object.assign({}, ...Object.values(v.dry_cleaning_categories || {}));
    const garments = {...(v.dry_cleaning_from || {}), ...(v.dry_cleaning_full || {}), ...(v.dry_cleaning || {}), ...listed};
    for (const [name, cents] of Object.entries(garments)) {
      const item = pageItem(name);
      if (item && Number.isSafeInteger(cents)) out[item.id] = cents;
    }
  }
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

// Items a complete price list no longer shows are withdrawn from it on (a list with headings is complete).
const withdrawn = o => o.values.dry_cleaning_categories ? DRY_IDS.filter(id => !Object.values(o.values.dry_cleaning_categories)
  .some(list => Object.keys(list).some(name => pageItem(name)?.id === id))) : [];

function buildPricebooks() {
  const timeline = OBSERVATIONS.map(o => ({o, values: mapped(o), gone: withdrawn(o)})).filter(x => Object.keys(x.values).length);
  // Synthetic starting values: each field's first real value, carried back to the first price book. Fees are carried
  // back (no page published them before 2026-04-01, though orders paid them); an item is carried back only if it is
  // on the first price list, so items that appear later (the Flex bag, Sheets, Blanket) start where they appear.
  const firstList = timeline.find(x => DRY_IDS.some(id => id in x.values));
  const state = {};
  for (const field of FIELDS) {
    const first = timeline.find(x => field in x.values);
    if (!first) continue;
    if (FEES.includes(field) || field === 'bag' || (DRY_IDS.includes(field) && field in firstList.values)) state[field] = {value: first.values[field], real: false, since: null};
  }
  const versions = [];
  for (const {o, values, gone} of timeline) {
    // A revision starts where a published value differs, an item first appears or a complete list drops one;
    // a source that only confirms a carried-back value makes it real in the revision already in effect.
    const changed = !versions.length || gone.some(id => state[id]) || Object.entries(values).some(([field, value]) => !state[field] || state[field].value !== value);
    if (changed) {
      for (const id of gone) delete state[id];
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
    for (const item of ITEM_IDS) if (v.state[item]) rates[item] = v.state[item].value;
    const fees = {...Object.fromEntries(FEES.map(f => [f, v.state[f].value])), priority_window_cents: PRIORITY_WINDOW_FEE_CENTS};
    const fields = FIELDS.filter(f => v.state[f]);
    const real = fields.filter(f => v.observed.has(f));
    const date = iso(instant(v.start)).slice(0, 10);
    const notes = conditions(v.state, v.start, versions[i + 1]?.start);
    const opener = obsById[v.opened_by];
    return {id: 'pb-' + date, revision: i + 1, effective_at: iso(instant(v.start)), currency: 'USD', rates, fees,
      provenance: {publisher: PUBLISHER, market: MARKET, url: opener.url, ...(opener.archive_url ? {archive_url: opener.archive_url} : {}),
        opened_by: v.opened_by, observations: [...new Set([...v.observed.values()].flat())].sort(),
        real: real.map(f => FIELD_LABEL[f]), synthetic: [...fields.filter(f => !v.observed.has(f)).map(f => FIELD_LABEL[f]), FIELD_LABEL.priority_window_cents],
        ...(notes.length ? {conditions: notes} : {})}};
  });
}

const PRICEBOOKS = buildPricebooks();

// Turnaround and rush from the market page: "Standard turnaround is 3–4 days"; next-day rush for Wash & Fold
// only ("Hang Dry and Dry Cleaning cannot be rushed"). Detergents from the FAQ (capture-R03): Scented, the
// default, and Hypoallergenic. BrightFold books the earliest standard return on the evening three days after
// pickup (the lower end of 3–4 days); src/domain.cjs applies it.
const turnaroundObs = OBSERVATIONS.filter(o => o.values.standard_turnaround_days);
const STANDARD_DAYS = turnaroundObs.at(-1).values.standard_turnaround_days;
if (!turnaroundObs.every(o => o.values.standard_turnaround_days.join() === STANDARD_DAYS.join())) throw new Error('The published standard turnaround changed; review the services.');
const faq = OBSERVATIONS.find(o => o.values.bag_capacity_lb);
const detergentObs = OBSERVATIONS.find(o => o.values.detergents);
const CARE = detergentObs.values.detergents.map(name => ({id: slug(name), label: name, default: name === detergentObs.values.default_detergent}));
// The market page (the one that lists the cities) gives the services' source link: its latest capture.
const marketPage = OBSERVATIONS.filter(o => o.values.cities_served && o.values.standard_turnaround_days).at(-1);
// observations: the ones each real fact is read from (the latest market page for the turnaround and rush terms,
// the price lists that name the items, the FAQ for bag sizes and detergents). All 61 pages that publish the same
// turnaround are in data/public-sources.json and evidence/coverage.md.
const serviceProvenance = (extra, real) => ({publisher: PUBLISHER, market: MARKET, url: marketPage.url, archive_url: marketPage.archive_url,
  observations: [...new Set([marketPage.id, ...extra])].sort(), real, synthetic: []});
const SERVICES = [
  {id: 'wash_fold', name: 'Wash & Fold',
    description: 'Everyday laundry washed, dried and folded, priced per bag: the Full bag for bigger loads (about ' + faq.values.bag_capacity_lb.full +
      ' lb) or the Flex bag for lighter loads (about ' + faq.values.bag_capacity_lb.flex + ' lb).',
    turnaround_days: STANDARD_DAYS, rush: {turnaround_days: 1}, care_options: CARE.map(c => c.id), default_care: CARE.find(c => c.default).id,
    categories: [], provenance: serviceProvenance([faq.id, detergentObs.id], ['Standard turnaround (3–4 days)', 'Next-day rush', 'Bag sizes (about 30 and 15 lb)', 'Detergents (Scented, the default, and Hypoallergenic)'])},
  {id: 'dry_clean', name: 'Dry Cleaning', description: 'Professionally cleaned, pressed and returned on hangers, priced per item. It takes the standard turnaround (no rush) and no detergent selection.',
    turnaround_days: STANDARD_DAYS, rush: null, care_options: [], default_care: null,
    categories: CATALOGUE.categories, provenance: serviceProvenance(CATALOGUE.items.map(i => i.named_by),
      ['Standard turnaround (3–4 days)', 'No rush for Dry Cleaning', 'Item names and headings, as on the price list (' + CATALOGUE.items.length + ' items under ' + CATALOGUE.categories.length + ' headings)'])}
];

// The items a customer can order, one record each: the two Wash & Fold bags (as the FAQ and the Wash & Fold page
// name them) and every item of the Dry Cleaning price list under its published name and heading. Which ones a price
// book offers is its rates; Sheets/Blanket is offered until the list split it in January 2026.
const bagObs = OBSERVATIONS.find(o => o.id === 'capture-R01');
const ITEMS = [{id: 'bag', service_id: 'wash_fold', label: 'Full bag', unit: 'bag', category: null}, {id: 'flex_bag', service_id: 'wash_fold', label: 'Flex bag', unit: 'bag', category: null},
  ...CATALOGUE.items.map(({named_by, ...item}) => ({id: item.id, service_id: 'dry_clean', label: item.label, unit: item.unit, category: item.category}))];
// The observation each item's name (and heading) is read from, for its label (evidence/data/labels.json).
const ITEM_SOURCE = {bag: bagObs.id, flex_bag: bagObs.id, ...Object.fromEntries(CATALOGUE.items.map(i => [i.id, i.named_by]))};

// The window schedule from R04: the standard window 8–10 PM seven nights a week, and the narrower 1-hour Priority
// Windows inside it plus the earlier 7–8 PM one, at the Priority Window fee. Dated windows and their capacity are
// generated: Rinse shows them only inside an account.
const windowObs = OBSERVATIONS.filter(o => o.values.service_hours);
const priorityObs = OBSERVATIONS.find(o => o.values.priority_window_hours);
const [STD_FROM, STD_TO] = priorityObs.values.service_hours;
const PRIORITY_FROM = priorityObs.values.priority_window_earliest[0];
const WINDOWS = [{type: 'standard', start: STD_FROM, end: STD_TO, capacity: 3},
  ...Array.from({length: STD_TO - PRIORITY_FROM}, (_, k) => ({type: 'priority', start: PRIORITY_FROM + k, end: PRIORITY_FROM + k + priorityObs.values.priority_window_hours, capacity: 1}))];
if (!windowObs.every(o => o.values.service_hours.join() === priorityObs.values.service_hours.join())) throw new Error('The published service hours changed; review WINDOWS.');

const cityObs = OBSERVATIONS.filter(o => o.values.cities_served);
const areaSlug = city => city.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Every city on the latest market page; all of them are listed for both services ("Dry cleaning / Laundry").
// Their observation record stays here and in the coverage report, so each seed carries only {id, city}.
const SERVICE_AREAS = cityObs.at(-1).values.cities_served.map(city => ({id: 'area-' + areaSlug(city), city}));
const AREA_PROVENANCE = Object.fromEntries(SERVICE_AREAS.map(area => {
  const seen = cityObs.filter(o => o.values.cities_served.includes(area.city));
  return [area.id, {first_observed_at: seen[0].observed_at, last_observed_at: seen.at(-1).observed_at, observations: seen.length}];
}));

const PROVIDER = {name: 'BrightFold', time_zone: 'America/Los_Angeles', service_area: MARKET, currency: 'USD'};
const bookAt = at => PRICEBOOKS.filter(b => instant(b.effective_at) <= instant(at)).at(-1);

module.exports = {SOURCES, OBSERVATIONS, MARKET, PUBLISHER, PRICEBOOKS, SERVICES, ITEMS, ITEM_SOURCE, SERVICE_AREAS, AREA_PROVENANCE, PROVIDER, FIELDS, FIELD_LABEL, mapped, bookAt,
  CATALOGUE, DRY_ITEMS, WINDOWS, PRIORITY_WINDOW_FEE_CENTS, STANDARD_DAYS, CARE, windowObs, priorityObs, detergentObs};
