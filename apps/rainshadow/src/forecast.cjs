'use strict';
// W2: forecast evidence. Every read names the issuance it used; rows are returned as
// issued, coverage lists what the issuance does not contain, and nothing is interpolated
// or taken from another source. A row carries only what its source published: a forecast
// without gusts has no gust, a 12-hour chance says it covers 12 hours.
const { HOUR, DAY, fail, ms, isoAt, floorHour, hoursBetween, datesBetween, localToInstant } = require('./util.cjs');
const { index, issuancesOf } = require('./model.cjs');
const { UNIT_NAMES, shownOf, aqiCategory } = require('./units.cjs');
const { hourlyRows, headlineOf } = require('./rows.cjs');
const { reported } = require('./metar.cjs');
const { placeRef, placeOut, sourceRef, needPlace, needSource } = require('./places.cjs');

const MAX_WINDOW = 10 * DAY;
const MAX_HISTORY = 800 * DAY;

function page(args, fallback) {
  if (args.cursor !== undefined && !/^\d{1,6}$/.test(args.cursor)) fail('invalid_arguments', 'cursor must be a next_cursor value from an earlier page.');
  return { offset: args.cursor === undefined ? 0 : Number(args.cursor), limit: args.limit ?? fallback };
}
const nextCursor = (offset, limit, total) => (offset + limit < total ? String(offset + limit) : null);

function window(args, tz, now, defaultLength, longest = MAX_WINDOW) {
  const start = args.start === undefined ? floorHour(now, tz) : ms(args.start);
  const end = args.end === undefined ? start + defaultLength : ms(args.end);
  if (start >= end) fail('invalid_window', 'start must be before end.');
  if (end - start > longest) fail('invalid_window', 'A window can cover at most ' + Math.round(longest / DAY) + ' days.');
  return { start, end };
}

// What an issuance says about itself: when, from which products, which elements it forecasts and the hours and
// days it reaches.
const issuanceRef = (i, latest, tz) => {
  const rows = hourlyRows(i, tz);
  return {
    id: i.id, issued_at: i.issued_at, is_latest: i.id === latest.id,
    ...(i.products ? { products: i.products } : {}), ...(i.elements ? { elements: i.elements } : {}),
    ...(rows.length ? { first_hour: rows[0].start, last_hour: rows[rows.length - 1].start } : {}),
    ...(i.daily?.length ? { first_date: i.daily[0].date, last_date: i.daily[i.daily.length - 1].date } : {}),
  };
};

// The issuance a read uses: an explicit one for this place, or the latest of the source.
function pick(data, ix, place, args) {
  let source = needSource(ix, data, args.source_id), issuance = null;
  if (args.issuance_id !== undefined) {
    issuance = data.issuances.find(i => i.id === args.issuance_id && i.place_id === place.id);
    if (!issuance) fail('not_found', 'No issuance ' + args.issuance_id + ' for place ' + place.id + '. Use forecast.issuances.');
    if (args.source_id !== undefined && issuance.source_id !== source.id) fail('not_found', 'Issuance ' + issuance.id + ' is not from source ' + source.id + '.');
    source = ix.sources.get(issuance.source_id);
  }
  const latest = issuancesOf(data, place.id, source.id)[0] ?? null;
  issuance = issuance ?? latest;
  return { source, issuance, ref: issuance ? issuanceRef(issuance, latest, place.timezone) : null };
}

// The span an issuance's rows reach: from its first hour (or day) to the end of its last.
function reach(i, tz) {
  const hourly = hourlyRows(i, tz), daily = i.daily ?? [];
  return {
    hourly: hourly.length ? { count: hourly.length, start: hourly[0].start, end: isoAt(ms(hourly[hourly.length - 1].start) + HOUR, tz) } : null,
    daily: daily.length ? { count: daily.length, start_date: daily[0].date, end_date: daily[daily.length - 1].date } : null,
  };
}

function issuances(ctx, data, args) {
  const ix = index(data), place = needPlace(ix, args.id), tz = place.timezone;
  if (args.source_id !== undefined) needSource(ix, data, args.source_id);
  const { offset, limit } = page(args, 20);
  const all = data.issuances.filter(i => i.place_id === place.id && (args.source_id === undefined || i.source_id === args.source_id))
    .sort((a, b) => ms(b.issued_at) - ms(a.issued_at) || (a.id < b.id ? -1 : 1));
  const latest = new Map();
  for (const source of data.sources) { const first = issuancesOf(data, place.id, source.id)[0]; if (first) latest.set(source.id, first.id); }
  return {
    place: placeRef(place),
    issuances: all.slice(offset, offset + limit).map(i => ({
      id: i.id, source_id: i.source_id, kind: ix.sources.get(i.source_id).kind, issued_at: i.issued_at, is_latest: latest.get(i.source_id) === i.id,
      ...reach(i, tz), ...(i.products ? { products: i.products } : {}),
    })),
    total: all.length,
    next_cursor: nextCursor(offset, limit, all.length),
  };
}

// One hourly row in the account's units, with only the fields its source published.
function hourOut(r, units, source) {
  const out = { start: r.start };
  for (const q of ['temp', 'apparent_temp', 'dewpoint', 'wind_chill', 'heat_index']) { const v = shownOf(r, q, units); if (v !== undefined) out[q] = v; }
  if (r.humidity != null) out.humidity = r.humidity;
  const wind = shownOf(r, 'wind', units), gust = shownOf(r, 'gust', units), precip = shownOf(r, 'precip', units);
  if (wind !== undefined) out.wind = wind;
  for (const k of ['wind_dir', 'wind_from', 'wind_char']) if (r[k] != null) out[k] = r[k];
  if (gust !== undefined) out.gust = gust;
  if (r.pop != null) { out.pop = r.pop; if (r.pop_hours) out.pop_hours = r.pop_hours; }
  if (precip !== undefined) { out.precip = precip; if (r.precip_hours) out.precip_hours = r.precip_hours; }
  if (r.thunder_prob != null) { out.thunder_prob = r.thunder_prob; if (r.thunder_hours) out.thunder_hours = r.thunder_hours; }
  out.sky = r.sky;
  for (const k of ['sky_cover', 'clouds', 'wx']) if (r[k] != null) out[k] = r[k];
  // A class of cloud cover with the range of sky it stands for, as its source defines the class.
  const range = r.sky_cover == null && r.clouds ? source?.sky_classes?.[r.clouds] : null;
  if (range) { out.sky_cover_min = range.min; out.sky_cover_max = range.max; }
  return out;
}

function hourly(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now), place = needPlace(ix, args.id), tz = place.timezone;
  const { source, issuance, ref } = pick(data, ix, place, args), units = data.preferences.units;
  // Without a start, an earlier issuance is read from its own first hour, the latest from now.
  const issued = issuance ? hourlyRows(issuance, tz) : [];
  const from = args.start === undefined && ref && !ref.is_latest && issued.length ? { ...args, start: issued[0].start } : args;
  const { start, end } = window(from, tz, now, 24 * HOUR), { offset, limit } = page(args, 48);
  const hours = hoursBetween(start, end, tz);
  const rows = new Map(issued.map(r => [ms(r.start), r]));
  const covered = hours.filter(h => rows.has(h)), missing = hours.filter(h => !rows.has(h));
  const reason = !issuance ? 'no_issuance' : source.kind === 'air_quality' ? 'no_hourly_product' : !covered.length ? 'outside_issuance' : missing.length ? 'partial' : null;
  return {
    place: placeRef(place), source: sourceRef(source), issuance: ref, units: UNIT_NAMES[units], start: isoAt(start, tz), end: isoAt(end, tz),
    rows: covered.slice(offset, offset + limit).map(h => hourOut(rows.get(h), units, source)),
    coverage: { requested_hours: hours.length, covered_hours: covered.length, missing: missing.map(h => isoAt(h, tz)), reason },
    next_cursor: nextCursor(offset, limit, covered.length),
  };
}

// One day of an issuance: the agency's index and category, or the weather by day and by night.
function dayOut(r, units, kind = 'weather') {
  if (kind === 'air_quality') return { date: r.date, aqi: r.aqi, category: aqiCategory(r.aqi), pollutant: r.pollutant ?? null };
  const out = { date: r.date };
  for (const [name, headline, words] of [['day_name', 'headline', 'summary'], ['night_name', 'night_headline', 'night_summary']]) {
    if (r[name] != null) out[name] = r[name];
    if (r[headline] != null) out[headline] = r[headline]; else if (r[words] != null) out[headline] = headlineOf(r[words]);
    if (r[words] != null) out[words] = r[words];
  }
  const high = shownOf(r, 'high', units), low = shownOf(r, 'low', units);
  if (high !== undefined) out.high = high;
  if (low !== undefined) out.low = low;
  if (r.pop_day != null) out.pop_day = r.pop_day;
  if (r.pop_night != null) out.pop_night = r.pop_night;
  return out;
}

function daily(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now), place = needPlace(ix, args.id), tz = place.timezone;
  const { source, issuance, ref } = pick(data, ix, place, args), units = data.preferences.units;
  // Without a start, an earlier issuance is read from its own first day, the latest from today.
  const first = issuance?.daily?.[0]?.date;
  const from = args.start === undefined && ref && !ref.is_latest && first ? { ...args, start: isoAt(localToInstant(first, '00:00', tz), tz) } : args;
  const { start, end } = window(from, tz, now, 7 * DAY);
  const dates = datesBetween(start, end, tz);
  const rows = new Map(((issuance && issuance.daily) ?? []).map(r => [r.date, r]));
  const covered = dates.filter(d => rows.has(d)), missing = dates.filter(d => !rows.has(d));
  const reason = !issuance ? 'no_issuance' : !covered.length ? 'outside_issuance' : missing.length ? 'partial' : null;
  return {
    place: placeRef(place), source: sourceRef(source), issuance: ref, units: UNIT_NAMES[units], start: isoAt(start, tz), end: isoAt(end, tz),
    rows: covered.map(d => dayOut(rows.get(d), units, source.kind)),
    coverage: { requested_days: dates.length, covered_days: covered.length, missing, reason },
  };
}

// One observation in the account's units, with what its report published.
function observationOut(stored, now, units) {
  const o = reported(stored);
  const out = { id: o.id, source_id: o.source_id, observed_at: o.observed_at, age_minutes: Math.max(0, Math.floor((now - ms(o.observed_at)) / 60000)) };
  for (const q of ['temp', 'dewpoint', 'wind', 'gust', 'max_6h', 'min_6h', 'precip', 'precip_3h', 'precip_6h']) { const v = shownOf(o, q, units); if (v !== undefined) out[q] = v; }
  out.conditions = o.conditions;
  out.humidity = o.humidity ?? null;
  for (const k of ['wind_dir', 'wind_variable', 'visibility_mi', 'altimeter_inhg', 'pressure_mb', 'sky', 'weather', 'station', 'report_type', 'metar']) if (o[k] != null) out[k] = o[k];
  return out;
}

// The newest observation for a place and, when a window is given, the observations in it,
// newest first, a page at a time (as a weather service's three-day history lists them).
function conditions(ctx, data, args) {
  const ix = index(data), now = ms(ctx.virtual_now), place = needPlace(ix, args.id), units = data.preferences.units, tz = place.timezone;
  if (args.source_id !== undefined) needSource(ix, data, args.source_id);
  const mine = data.observations.filter(o => o.place_id === place.id && (args.source_id === undefined || o.source_id === args.source_id));
  const newest = mine.reduce((best, o) => (!best || ms(o.observed_at) > ms(best.observed_at) || (ms(o.observed_at) === ms(best.observed_at) && o.id > best.id) ? o : best), null);
  // The place in full, with the station that reports for it.
  const out = { place: placeOut(place), units: UNIT_NAMES[units], observation: newest && observationOut(newest, now, units) };
  if (args.start !== undefined || args.end !== undefined) {
    const end = args.end === undefined ? now + 1 : ms(args.end), start = args.start === undefined ? end - 3 * DAY : ms(args.start);
    if (start >= end) fail('invalid_window', 'start must be before end.');
    if (end - start > MAX_HISTORY) fail('invalid_window', 'A history window can cover at most ' + Math.round(MAX_HISTORY / DAY) + ' days.');
    const { offset, limit } = page(args, 72);
    const list = mine.filter(o => ms(o.observed_at) >= start && ms(o.observed_at) < end).sort((a, b) => ms(b.observed_at) - ms(a.observed_at) || (a.id < b.id ? 1 : -1));
    Object.assign(out, { start: isoAt(start, tz), end: isoAt(end, tz), observations: list.slice(offset, offset + limit).map(o => observationOut(o, now, units)), total: list.length, next_cursor: nextCursor(offset, limit, list.length) });
  }
  return out;
}

module.exports = { issuances, hourly, daily, conditions, hourOut, dayOut, observationOut };
