'use strict';
// What the weather service publishes beside a point's forecast: its forecast offices, their text products and those of
// the national centers, the map of the nation's watches, warnings and advisories, and the radar and satellite pictures.
// All of it is read as supplied; only the hazards of the App's own forecast zones follow the alert threads.
const { fail, ms, isoAt } = require('./util.cjs');
const { index, issuancesOf, alertOpen, effectiveMessage } = require('./model.cjs');
const { UNIT_NAMES } = require('./units.cjs');
const { placeOut, needSource } = require('./places.cjs');
const { dayOut, hourOut, observationOut } = require('./forecast.cjs');
const { hourlyRows, valuesOf, distancesOf } = require('./rows.cjs');
const { newestObservation } = require('./logs.cjs');

// The products by their AWIPS type or its first three letters, under the names the weather service gives them.
const PRODUCT_NAME = {
  AFD: 'Area Forecast Discussion', HWO: 'Hazardous Weather Outlook', TAF: 'Terminal Aerodrome Forecast', CLI: 'Climatological Report (Daily)',
  CF6: 'Preliminary Monthly Climate Data', CWF: 'Coastal Waters Forecast', NSH: 'Nearshore Marine Forecast', SRF: 'Surf Zone Forecast', FWF: 'Fire Weather Planning Forecast',
  REC: 'Recreational Forecast', ESF: 'Hydrologic Outlook', RVA: 'Hydrologic Summary', RVS: 'Hydrologic Statement', HYD: 'Daily Hydrometeorological Data Summary', DGT: 'Drought Information Statement',
  OMR: 'Other Marine Reports', LSR: 'Local Storm Report', MAN: 'Upper Air Observation', PMD: 'Prognostic Meteorological Discussion', PMDEPD: 'Extended Forecast Discussion', PMD90D: 'Seasonal Outlook Discussion',
  QPFERD: 'Excessive Rainfall Discussion', QPFHSD: 'Heavy Snow and Icing Discussion', SWO: 'Convective Outlook', FWD: 'Fire Weather Outlook', TWO: 'Tropical Weather Outlook',
  UVI: 'Ultraviolet Index Forecast', TSU: 'Tsunami Message', CODSUS: 'Coded Surface Analysis', CODSRP: 'Coded Forecast of Fronts', SIG: 'Convective SIGMET', OFF: 'Offshore Waters Forecast', HSF: 'High Seas Forecast',
  DAY: 'Space Weather Forecast',
  NPW: 'Non-precipitation Weather Message', WSW: 'Winter Weather Message', CFW: 'Coastal Hazard Message', MWW: 'Marine Weather Message', MWS: 'Marine Weather Statement', SMW: 'Special Marine Warning', RFW: 'Fire Weather Message',
  FFA: 'Flood Watch', FLW: 'Flood Warning', FLS: 'Flood Statement', FFW: 'Flash Flood Warning', FFS: 'Flash Flood Statement', SVR: 'Severe Thunderstorm Warning', SVS: 'Severe Weather Statement', TOR: 'Tornado Warning', WCN: 'Watch County Notification',
  SQW: 'Snow Squall Warning', DSW: 'Dust Storm Warning', TCV: 'Tropical Cyclone Watch and Warning', SPS: 'Special Weather Statement',
};
const nameOf = type => PRODUCT_NAME[type] ?? PRODUCT_NAME[type.slice(0, 3)] ?? type;
const newestFirst = (a, b) => ms(b.issued_at) - ms(a.issued_at) || (a.id < b.id ? 1 : -1);
// Two products belong to one series when their office, type and station agree: the versions of a product.
const sameSeries = (a, b) => a.type === b.type && (a.office_id ?? null) === (b.office_id ?? null) && (a.station ?? null) === (b.station ?? null);

function officeOut(data, o) {
  const mine = (data.products ?? []).filter(p => p.office_id === o.id), types = [...new Set(mine.map(p => p.type))];
  return {
    ...o,
    places: data.places.filter(p => p.office_id === o.id).map(p => ({ id: p.id, name: p.name, region: p.region, ...(p.lat === undefined ? {} : { lat: p.lat, lon: p.lon }) })),
    product_types: types.map(type => ({ type, name: nameOf(type), count: mine.filter(p => p.type === type).length })),
  };
}
// What an office's matrices add to each day of its forecast: the precipitation of the day and of the night (an amount for
// the twelve hours that end at 00 UTC, the day, and at 12 UTC, the night, printed at every hour of the period), and the
// wind and the sky at midday, at the hour nearest to noon that the matrices have, two hours from it at the most.
function byDay(issuance, tz, units, source) {
  const out = new Map(), half = 12 * 3600000, day = date => { if (!out.has(date)) out.set(date, {}); return out.get(date); };
  for (const r of hourlyRows(issuance, tz)) {
    const h = hourOut(r, units, source), from = Math.abs(Number(r.start.slice(11, 13)) - 12), today = r.start.slice(0, 10);
    if (from <= 2 && h.wind !== undefined && !(out.get(today)?.midday && Math.abs(Number(out.get(today).midday.at.slice(11, 13)) - 12) <= from)) {
      const { wind, wind_dir, wind_from, wind_char, gust, sky, sky_cover, sky_cover_min, sky_cover_max } = h;
      day(today).midday = Object.fromEntries(Object.entries({ at: r.start, wind, wind_dir, wind_from, wind_char, gust, sky, sky_cover, sky_cover_min, sky_cover_max }).filter(([, v]) => v !== undefined));
    }
    if (h.precip === undefined || h.precip === null || h.precip_hours !== 12) continue;
    const end = Math.ceil(ms(r.start) / half) * half;
    day(isoAt(end - half, tz).slice(0, 10))[(end / half) % 2 ? 'precip_night' : 'precip_day'] = h.precip;
  }
  return out;
}
const offices = (ctx, data) => ({ offices: (data.offices ?? []).map(o => officeOut(data, o)) });
// An office with the weather at each of its forecast points: the newest report, and the days from today of the newest
// issuance of a source (without the periods' full words, which forecast.daily gives). With at, also the hour of that
// issuance that holds then: the last one at or before it, six hours back at the most.
function office(ctx, data, args) {
  const ix = index(data), o = ix.offices.get(args.id), now = ms(ctx.virtual_now), units = args.units ?? data.preferences.units;
  if (!o) fail('not_found', 'No office ' + args.id + '. Use offices.list.');
  const source = needSource(ix, data, args.source_id);
  return {
    office: officeOut(data, o), source: { id: source.id, name: source.name }, units: UNIT_NAMES[units],
    points: data.places.filter(p => p.office_id === o.id).map(p => {
      const newest = newestObservation(data, p);
      const issuance = issuancesOf(data, p.id, source.id).find(i => ms(i.issued_at) <= now) ?? null, today = isoAt(now, p.timezone).slice(0, 10), more = issuance ? byDay(issuance, p.timezone, units, source) : new Map();
      const then = args.at && ms(args.at), hour = then && issuance ? hourlyRows(issuance, p.timezone).filter(r => ms(r.start) <= then && ms(r.start) > then - 6 * 3600000).at(-1) : null;
      return {
        place: placeOut(p), observation: newest && observationOut(newest, now, units), issuance_id: issuance ? issuance.id : null, issued_at: issuance ? issuance.issued_at : null, ...(then ? { hour: hour ? hourOut(hour, units, source) : null } : {}),
        days: (issuance?.daily ?? []).filter(d => d.date >= today).map(d => { const { summary, night_summary, ...rest } = dayOut(d, units); return { ...rest, ...more.get(d.date) }; }),
      };
    }),
  };
}

const productRef = (data, p) => ({
  id: p.id, type: p.type, name: nameOf(p.type), office_id: p.office_id ?? null, station: p.station ?? null, title: p.title, issuer: p.issuer, issued_at: p.issued_at,
  is_latest: !data.products.some(q => q !== p && sameSeries(p, q) && newestFirst(q, p) < 0),
});
function products(ctx, data, args) {
  const all = data.products ?? [];
  if (args.office_id !== undefined && !index(data).offices.has(args.office_id)) fail('not_found', 'No office ' + args.office_id + '. Use offices.list.');
  if (args.cursor !== undefined && !/^\d{1,6}$/.test(args.cursor)) fail('invalid_arguments', 'cursor must be a next_cursor value from an earlier page.');
  const offset = args.cursor === undefined ? 0 : Number(args.cursor), limit = args.limit ?? 100;
  const hits = all.filter(p => (args.office_id === undefined || p.office_id === args.office_id) && (args.type === undefined || p.type === args.type)
    && (args.station === undefined || p.station === args.station) && (args.national !== true || p.office_id === undefined)).sort(newestFirst);
  return { products: hits.slice(offset, offset + limit).map(p => ({ ...productRef(data, p), ...(p.events ? { events: p.events } : {}), ...(args.with_text ? { ...(p.note ? { note: p.note } : {}), text: p.text } : {}) })), total: hits.length, next_cursor: offset + limit < hits.length ? String(offset + limit) : null };
}
function product(ctx, data, args) {
  if ((args.id === undefined) === (args.type === undefined)) fail('invalid_arguments', 'Name a product by its id, or a type (with office_id or station) for its latest.');
  const p = args.id !== undefined ? (data.products ?? []).find(x => x.id === args.id)
    : (data.products ?? []).filter(x => x.type === args.type && (args.office_id === undefined || x.office_id === args.office_id) && (args.station === undefined || x.station === args.station)).sort(newestFirst)[0];
  if (!p) fail('not_found', args.id !== undefined ? 'No product ' + args.id + '. Use products.list.' : 'No product of type ' + args.type + ' is held for that office or station. Use products.list.');
  return { product: { ...productRef(data, p), ...(p.events ? { events: p.events } : {}), ...(p.note ? { note: p.note } : {}), text: p.text, versions: data.products.filter(q => sameSeries(p, q)).sort(newestFirst).map(q => ({ id: q.id, issued_at: q.issued_at })) } };
}

// A zone line as the products write it ("CAZ508>510-513-COZ039") as its zones, and back.
function zonesOf(line) {
  const out = [];
  let prefix = '';
  for (const part of line.split('-')) {
    const m = /^([A-Z]{2}[CZ])?(\d{3})(?:>(\d{3}))?$/.exec(part);
    if (!m) continue;
    prefix = m[1] ?? prefix;
    for (let n = +m[2]; n <= +(m[3] ?? m[2]); n++) out.push(prefix + String(n).padStart(3, '0'));
  }
  return out;
}
// The hazards in effect in the nation: the newest map issued by now, with the App's own forecast zones brought up to date
// from their alert threads. (A county of those places stays as the map has it: county warnings follow polygons.)
function hazards(ctx, data, args) {
  const now = ms(ctx.virtual_now), map = (data.hazard_maps ?? []).filter(h => ms(h.valid_at) <= now).sort((a, b) => ms(b.valid_at) - ms(a.valid_at))[0] ?? null;
  const own = new Set(data.zones.filter(z => z.type !== 'county').map(z => z.id)), byEvent = new Map();
  const add = (event, color, zone, alertId) => {
    if (!byEvent.has(event)) byEvent.set(event, { event, color: color ?? null, zones: new Set(), alert_ids: new Set() });
    const h = byEvent.get(event);
    h.color ??= color ?? null; h.zones.add(zone);
    if (alertId) h.alert_ids.add(alertId);
  };
  for (const h of map?.hazards ?? []) for (const z of zonesOf(h.zones)) if (!own.has(z)) add(h.event, h.color, z);
  const colors = new Map((map?.hazards ?? []).map(h => [h.event, h.color]));
  for (const a of data.alerts) if (alertOpen(a, now)) { const e = effectiveMessage(a).event; for (const z of a.zone_ids) add(e, colors.get(e), z, a.id); }
  const inState = z => args.state === undefined || z.startsWith(args.state);
  const texts = event => (data.products ?? []).filter(p => p.events?.includes(event)).sort(newestFirst).map(p => p.id);
  const list = [...byEvent.values()].map(h => ({ event: h.event, color: h.color, zones: [...h.zones].filter(inState).sort(), alert_ids: [...h.alert_ids].sort(), product_ids: texts(h.event) })).filter(h => h.zones.length);
  return { valid_at: map ? map.valid_at : isoAt(now, 'UTC'), source: map ? map.source : null, hazards: list.sort((a, b) => (a.event < b.event ? -1 : 1)), total: list.length };
}

function pictures(ctx, data, args) {
  const now = ms(ctx.virtual_now);
  return { pictures: (data.pictures ?? []).filter(p => (args.kind === undefined || p.kind === args.kind) && (args.office_id === undefined || p.office_id === args.office_id) && ms(p.valid_at) <= now).sort((a, b) => ms(b.valid_at) - ms(a.valid_at) || (a.id < b.id ? -1 : 1)) };
}

// The river gauges. A gauge's levels are stored as lines (a first instant, the hours from it, the values); the flood category
// is the highest stage the newest level reaches, null where the gauge has no flood stages.
const HOUR = 3600000, STAGES = ['action', 'minor', 'moderate', 'major'];
function levelRows(table, tz) {
  const start = ms(table.start), at = distancesOf(table.offsets), of = line => (line ? valuesOf(line).map(v => (v === '-' ? null : +v)) : null), level = of(table.level), flow = of(table.flow);
  return at.map((h, k) => ({ at: isoAt(start + h * HOUR, tz), level: level[k] ?? null, flow: flow?.[k] ?? null }));
}
function gaugeOut(data, g) {
  const tz = index(data).offices.get(g.office_id).timezone, ahead = g.forecast ? levelRows(g.forecast, tz) : [], highest = ahead.reduce((a, r) => (r.level !== null && (!a || r.level > a.level) ? r : a), null);
  const stages = g.flood_stages && Object.keys(g.flood_stages).length ? g.flood_stages : null;
  return {
    id: g.id, lid: g.lid, name: g.name, county: g.county ?? null, office_id: g.office_id, lat: g.lat, lon: g.lon, parameter: g.parameter, unit: g.unit, flow_unit: g.flow_unit ?? null, flood_stages: stages,
    flood_category: stages ? STAGES.reduce((c, s) => (stages[s] !== undefined && g.latest.level >= stages[s] ? s : c), 'none') : null,
    latest: { at: g.latest.at, level: g.latest.level, flow: g.latest.flow ?? null }, highest_forecast: highest && { at: highest.at, level: highest.level }, forecast_issued_at: g.forecast?.issued_at ?? null,
  };
}
function gauges(ctx, data, args) {
  if (args.office_id !== undefined && !index(data).offices.has(args.office_id)) fail('not_found', 'No office ' + args.office_id + '. Use offices.list.');
  const list = (data.gauges ?? []).filter(g => args.office_id === undefined || g.office_id === args.office_id).map(g => gaugeOut(data, g)).sort((a, b) => (a.office_id === b.office_id ? (a.name < b.name ? -1 : 1) : a.office_id < b.office_id ? -1 : 1));
  return { gauges: list, total: list.length };
}
function gauge(ctx, data, args) {
  const g = (data.gauges ?? []).find(x => x.id === args.id || x.lid === args.id);
  if (!g) fail('not_found', 'No river gauge ' + args.id + '. Use gauges.list.');
  const tz = index(data).offices.get(g.office_id).timezone;
  return { gauge: { ...gaugeOut(data, g), observed: levelRows(g.observed, tz), forecast: g.forecast ? levelRows(g.forecast, tz) : [] } };
}

module.exports = { offices, office, products, product, hazards, pictures, gauges, gauge, zonesOf, PRODUCT_NAME };
