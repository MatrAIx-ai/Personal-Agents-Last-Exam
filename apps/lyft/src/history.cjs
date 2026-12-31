'use strict';
// Synthetic history is generated through the same business handlers used by riders and Infra.
const crypto = require('node:crypto');
const {handleTool} = require('./operations.cjs');
const {applyEvent} = require('./events.cjs');
const {validateSeed} = require('./model.cjs');
const {instant} = require('./domain.cjs');
const config = require('../data/history/config.json');
const {getCity, citySeed} = require('./cities.cjs');
function cityConfig(city = 'chicago') {
  const timezone = getCity(city).timezone;
  return {...config, timezone, dataset_id: `lyft-${city}-history-v1`, default_as_of: localInstant(2027, 1, 1, 0, 0, timezone)};
}
const binding = require('../fixtures/binding.json');
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const dateParts = timeZone => new Intl.DateTimeFormat('en-CA', {timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'});
function localInstant(year, month, day, hour, minute, timezone = config.timezone) {
  const desired = Date.UTC(year, month - 1, day, hour, minute);
  let utc = desired;
  // Scheduled daytime hours avoid ambiguous/nonexistent DST transition times.
  for (let i = 0; i < 3; i++) {
    const p = Object.fromEntries(dateParts(timezone).formatToParts(utc).map(x => [x.type, x.value]));
    utc += desired - Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  }
  return new Date(utc).toISOString();
}
function monthOf(at, timezone = config.timezone) {
  const p = Object.fromEntries(dateParts(timezone).formatToParts(new Date(at)).map(x => [x.type, x.value]));
  return p.year + '-' + p.month;
}
function generateHistory(randomSeed = config.random_seed, city = 'chicago') {
  const settings = cityConfig(city);
  if (!Number.isInteger(randomSeed) || randomSeed < 0 || randomSeed > 0xffffffff) throw new Error('Seed must be a uint32.');
  // Stable, independent city streams prevent identical calendars across cities.
  let rng = parseInt(sha(city + '/' + randomSeed).slice(0,8),16);
  const random = n => { rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0; return Math.floor(rng / 4294967296 * n); };
  const data = citySeed(city);
  const provenance = {kind: 'synthetic', dataset_id: settings.dataset_id, source_id: 'history-generator', generator_version: config.generator_version};
  const context = at => ({role: 'infra', virtual_now: at, binding});
  let sequence = 0;
  function ride(at, origin_id, destination_id, outcome) {
    data.supply_available = true;
    const options = require('../gui/ride-products.js').products;
    const ride_type = outcome === 'completed' ? options[random(options.length)].id : 'standard';
    const quote = handleTool(context(at), data, 'lyft.quotes.create', {origin_id, destination_id, ride_type}).result.quote;
    const requested = instant(at, 15);
    const trip = handleTool(context(requested), data, 'lyft.rides.request', {quote_id: quote.id}).result.trip;
    function event(status, seconds) {
      const time = instant(requested, seconds);
      applyEvent(context(time), data, {event_id: 'history-' + ++sequence, at: time, operation: 'lyft.ride.transition',
        payload: {trip_id: trip.id, status, ...(status === 'matched' ? {driver_id: data.config.driver_id} : {})}});
    }
    if (outcome === 'unavailable') { data.supply_available = false; event('unavailable', 30); }
    else {
      event('matched', 30); event('arriving', 60);
      if (outcome === 'free-cancellation' || outcome === 'paid-cancellation') {
        const time = instant(requested, 30 + data.config.free_cancel_s + (outcome === 'paid-cancellation' ? 1 : 0));
        handleTool(context(time), data, 'lyft.rides.cancel', {id: trip.id, accepted_fee_cents: outcome === 'paid-cancellation' ? data.config.cancel_fee_cents : 0, reason: outcome === 'paid-cancellation' ? 'Plans changed after matching' : 'Pickup plans changed'});
      } else {
        const arrival = 30 + quote.pickup_eta_s;
        event('arrived', arrival); event('in_progress', arrival + 30);
        event('completed', arrival + 30 + quote.duration_s);
      }
    }
    for (const item of [quote, trip, data.receipts.find(r => r.id === trip.receipt_id)].filter(Boolean)) item.provenance = {...provenance};
    return trip;
  }
  // Balanced pairs vary the cadence without changing the overall volume.
  const counts=[];
  for (let i=0;i<12;i++) {
    const n=settings.monthly_days_min+random(settings.monthly_days_max-settings.monthly_days_min+1);
    counts.push(n,settings.monthly_days_min+settings.monthly_days_max-n);
  }
  for(let i=counts.length-1;i>0;i--) {
    const j=random(i+1);
    [counts[i],counts[j]]=[counts[j],counts[i]];
  }
  for (let year = 2025; year <= 2026; year++) for (let month = 1; month <= 12; month++) {
    const n = counts.shift();
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const candidates = Array.from({length: days}, (_, i) => i + 1);
    for (let i = candidates.length - 1; i > 0; i--) { const j = random(i + 1); [candidates[i], candidates[j]] = [candidates[j], candidates[i]]; }
    const selected = candidates.slice(0, n).sort((a, b) => a - b);
    const outcomes = ['free-cancellation', 'paid-cancellation', 'unavailable', ...Array(n - 3).fill('completed')];
    for (let i = outcomes.length - 1; i > 0; i--) { const j = random(i + 1); [outcomes[i], outcomes[j]] = [outcomes[j], outcomes[i]]; }
    for (const [i, day] of selected.entries()) {
      // Recurring destinations coexist with varied places. This is an authored travel pattern.
      const recurring = random(100) < 60;
      const origin = data.locations[recurring ? 0 : random(data.locations.length)];
      let destination = data.locations[recurring ? [14, 19, Math.max(2, data.locations.findIndex(p => p.id === 'osm-way-202372249'))][random(3)] : random(data.locations.length)];
      if (destination.id === origin.id) destination = data.locations[(data.locations.indexOf(origin) + 1) % data.locations.length];
      const at = localInstant(year, month, day, [8, 12, 17, 19][random(4)], random(60), settings.timezone);
      ride(at, origin.id, destination.id, outcomes[i]);
      if (outcomes[i] === 'unavailable') ride(instant(at, 300), origin.id, destination.id, 'completed');
    }
  }
  data.supply_available = true;
  validateSeed(context(settings.default_as_of), data);
  return data;
}
function validateCutoff(asOf) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(asOf) || !Number.isFinite(Date.parse(asOf)) || new Date(asOf).toISOString().slice(0,19) !== asOf.slice(0,19)) throw new Error('as-of must be a valid UTC ISO timestamp.');
  return Date.parse(asOf);
}
function selectHistory(data, asOf = config.default_as_of) {
  const cutoff=validateCutoff(asOf);
  const selected = structuredClone(data);
  selected.trips = selected.trips.filter(t => Date.parse(t.updated_at) < cutoff);
  const tripIds = new Set(selected.trips.map(t => t.id));
  selected.quotes = selected.quotes.filter(q => tripIds.has(q.trip_id) && Date.parse(q.created_at) < cutoff);
  selected.receipts = selected.receipts.filter(r => tripIds.has(r.trip_id) && Date.parse(r.created_at) < cutoff);
  validateSeed({role: 'infra', virtual_now: asOf, binding}, selected);
  return selected;
}
function coverage(data) {
  const settings = cityConfig(data.city_id || 'chicago');
  const months = [];
  const calendar=new Intl.DateTimeFormat('en-CA',{timeZone:settings.timezone,year:'numeric',month:'2-digit',day:'2-digit'});
  const byDay={};
  for(const trip of data.trips) {
    const parts=Object.fromEntries(calendar.formatToParts(new Date(trip.created_at)).map(p=>[p.type,p.value]));
    const day=parts.year+'-'+parts.month+'-'+parts.day;
    (byDay[day] ??= []).push(trip.id);
  }
  for (let y = 2025; y <= 2026; y++) for (let m = 1; m <= 12; m++) {
    const month = y + '-' + String(m).padStart(2,'0'), trips = data.trips.filter(t => monthOf(t.created_at, settings.timezone) === month);
    const ids = new Set(trips.map(t => t.id)), receipts = data.receipts.filter(r => ids.has(r.trip_id));
    months.push({month, active_dates:Object.keys(byDay).filter(d=>d.startsWith(month)).length, trips: trips.length, quotes: data.quotes.filter(q => ids.has(q.trip_id)).length, receipts: receipts.length,
      completed: trips.filter(t => t.status === 'completed').length, cancelled: trips.filter(t => t.status === 'cancelled').length,
      unavailable: trips.filter(t => t.status === 'unavailable').length, free_cancellations: receipts.filter(r => r.kind === 'cancellation' && !r.amount_cents).length,
      paid_cancellations: receipts.filter(r => r.kind === 'cancellation' && r.amount_cents > 0).length,
      charged_cents: receipts.reduce((sum,r) => sum+r.amount_cents,0), real_trip_records: 0, synthetic_trip_records: trips.length});
  }
  return {schema: 'lyft.history-coverage.v1', timezone: settings.timezone, period: ['2025-01-01','2026-12-31'],
    dates:{field:'trips[].created_at',distinct:Object.keys(byDay).length,by_day:byDay},
    totals: {trips: data.trips.length, quotes: data.quotes.length, receipts: data.receipts.length, records: data.trips.length, business_objects: data.trips.length + data.quotes.length + data.receipts.length},
    source: {kind: 'synthetic', source_id: 'history-generator', real_trip_records: 0}, months,
    first_trip: data.trips[0]?.created_at || null, last_trip: data.trips.at(-1)?.created_at || null,
    limitations: ['Frozen 2026 geography is applied to past dates as a simulation assumption.', 'No observed Lyft fares, traffic, rider history, or historical venue availability.', config.reference_status]};
}
function bundleFor(data, asOf) {
  const city = data.city_id || 'chicago', settings = cityConfig(city);
  const dataset = structuredClone(require('../contribution/dataset.json'));
  dataset.dataset_id = settings.dataset_id; dataset.version = config.generator_version;
  dataset.description = 'Deterministic synthetic rider history, selected strictly before ' + asOf + '. No observed Lyft trips. Full artifact covers 2025–2026; selected history may cover less.';
  dataset.record_source_ids = ['history-generator', 'osm'];
  dataset.sources = dataset.sources.filter(s => s.source_id === 'osm');
  if (city !== 'chicago') {
    const source = require('../data/cities/' + city + '/collection.json');
    dataset.transformations = ['Select provisional local OSM endpoints and compute directed routes with a pinned OSRM car profile; all curb legality and venue identity reviews are pending.'];
    dataset.sources[0] = {...dataset.sources[0], description: 'OpenStreetMap places and road routes for ' + getCity(city).name + ', OSM snapshot ' + source.requested_snapshot + '.', uri: source.endpoint, collection: null};
  }
  dataset.sources.unshift({source_id: 'history-generator', kind: 'synthetic', description: 'Authored travel patterns and settlements generated through Lyft simulation business handlers.', uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: {method: 'deterministic simulation', tool: 'apps/lyft/scripts/generate-history.cjs', tool_version: config.generator_version, seed: String(config.random_seed), parameters: {...settings, city, as_of: asOf}}});
  dataset.transformations.push('Generate varied monthly rider activity with free/paid cancellation and unavailability/retry; compute fares with the existing simulation rules.', 'Retain only complete trip/quote/receipt chains ending strictly before the selected evaluation cutoff.');
  dataset.expected_counts = {records: data.trips.length, assets: 0};
  dataset.review.notes = config.reference_status;
  return {dataset, catalog: structuredClone(require('../contribution/assets.catalog.json')), blobs: {}};
}
module.exports = {validateCutoff, config, cityConfig, sha, localInstant, monthOf, generateHistory, selectHistory, coverage, bundleFor};
