'use strict';
const {fail, copy, place: getPlace, rule: getRule, effectiveStatus} = require('./common.cjs');
const {render, ms, instantOf, addDays} = require('./time.cjs');
const {FIELDS, DAILY_FIELDS, DEFAULT_PROVIDER, PROVIDERS, LIMITS, OFFICES, VTEC} = require('./catalog.cjs');
const archive = require('./archive.cjs');
const solar = require('./solar.cjs');
const {withDerived} = require('./derive.cjs');

const view = p => ({place_id: p.place_id, name: p.name, time_zone: p.time_zone});
// Station names travel with their IDs and codes, so a page can show the station as weather.gov does ("University Airport (KEDU)").
const stationView = (data, id) => {
  const s = data.stations.find(x => x.station_id === id);
  return {station_id: id, name: s ? s.name : id, code: s && s.code ? s.code : null, latitude: s?.latitude ?? null, longitude: s?.longitude ?? null, elevation_m: s?.elevation_m ?? null};
};
// The zone and its forecast office, as published (NWS zone name, office name and address).
function zoneView(data, zoneId) {
  const z = data.zones.find(x => x.zone_id === zoneId);
  if (!z) return null;
  const o = z.office_id && OFFICES[z.office_id];
  return {zone_id: z.zone_id, ugc: z.ugc || null, name: z.name, office: o ? {office_id: z.office_id, ...copy(o)} : null};
}
// Forecast products with their archived text.
const productsOf = i => (i.products || []).map(p => copy(archive.resolve(p)));

// Latest issuance for a provider and zone at the virtual time (newest issued_at wins).
function currentIssuance(data, zoneId, provider, now) {
  return data.issuances.filter(i => i.zone_id === zoneId && i.provider === provider && Date.parse(i.issued_at) <= Date.parse(now))
    .sort((a, b) => Date.parse(b.issued_at) - Date.parse(a.issued_at))[0] || null;
}

// Render one record's measured fields in the account's units; absent fields are reported as null.
function convert(record, fields, units) {
  const out = {};
  for (const [key, spec] of Object.entries(fields)) {
    const value = record[key];
    if (units === 'us' && spec.us) out[spec.us] = typeof value === 'number' ? spec.convert(value) : null;
    else out[key] = value === undefined ? null : value;
  }
  return out;
}

function forecastGet(ctx, data, args) {
  const now = ctx.virtual_now, p = getPlace(data, args.place_id), provider = args.provider || DEFAULT_PROVIDER;
  const from = ms(args.from), to = ms(args.to);
  if (from > to) fail('invalid_window', 'The window must not end before it starts.');
  const issuance = currentIssuance(data, p.zone_id, provider, now);
  if (!issuance) fail('no_issuance', 'No forecast from this provider has been issued for this place yet.');
  const units = data.settings.units;
  let periods;
  if (args.granularity === 'hourly') {
    const horizon = Math.min(ms(issuance.valid_to), ms(issuance.issued_at) + LIMITS.hourly_hours * 3600e3);
    if (to > horizon || from < ms(issuance.valid_from)) fail('outside_horizon', 'The window is outside the current issuance.');
    periods = issuance.hourly.filter(h => ms(h.start) >= from && ms(h.start) <= to)
      .map(h => ({start: render(h.start, p.time_zone), ...convert(withDerived(h), FIELDS, units)}));
  } else {
    const firstDate = render(from, p.time_zone).slice(0, 10), lastDate = render(to, p.time_zone).slice(0, 10);
    if (lastDate > addDays(render(issuance.issued_at, p.time_zone).slice(0, 10), LIMITS.daily_days)) fail('outside_horizon', 'The window is beyond the daily horizon.');
    periods = issuance.daily.filter(d => d.date >= firstDate && d.date <= lastDate).map(d => ({date: d.date, ...convert(d, DAILY_FIELDS, units)}));
  }
  const notProvided = [...new Set(periods.flatMap(per => Object.keys(per).filter(k => per[k] === null)))].sort();
  const others = Object.keys(PROVIDERS).filter(x => x !== provider && currentIssuance(data, p.zone_id, x, now));
  return {place: view(p), provider, issuance_id: issuance.issuance_id, issued_at: render(issuance.issued_at, p.time_zone),
    as_of: render(now, p.time_zone), units, granularity: args.granularity, periods, products: productsOf(issuance), zone: zoneView(data, p.zone_id),
    not_provided: notProvided, other_providers_available: others};
}

function forecastHistory(ctx, data, args) {
  const now = ctx.virtual_now, p = getPlace(data, args.place_id);
  const provider = args.provider || DEFAULT_PROVIDER, current = currentIssuance(data, p.zone_id, provider, now);
  const list = data.issuances.filter(i => i.zone_id === p.zone_id && i.provider === provider).map(i => ({
      issuance_id: i.issuance_id, provider, issued_at: render(i.issued_at, p.time_zone),
      valid_from: render(i.valid_from, p.time_zone), valid_to: render(i.valid_to, p.time_zone),
      status: current && current.issuance_id === i.issuance_id ? 'current' : 'superseded',
      hourly_count: i.hourly.length, daily_count: i.daily.length, products: productsOf(i), ...(i.issuer ? {issuer: i.issuer} : {})}));
  list.sort((a, b) => ms(b.issued_at) - ms(a.issued_at));
  return {place: view(p), as_of: render(now, p.time_zone), issuances: list};
}

function observationsGet(ctx, data, args) {
  const now = ctx.virtual_now, p = getPlace(data, args.place_id);
  if (!p.station_id) fail('no_station_for_place', 'This place has no observing station.');
  const from = ms(args.from), to = ms(args.to);
  if (from > to) fail('invalid_window', 'The window must not end before it starts.');
  if (to > ms(now)) fail('not_yet_observed', 'Part of the window is after the current virtual time.');
  const units = data.settings.units;
  const rows = data.observations.filter(o => o.station_id === p.station_id && ms(o.observed_at) >= from && ms(o.observed_at) <= to)
    .sort((a, b) => ms(a.observed_at) - ms(b.observed_at))
    .map(o => ({observation_id: o.observation_id, observed_at: render(o.observed_at, p.time_zone), ...convert(withDerived(o), FIELDS, units),
      corrected: o.corrected, revisions: o.revisions.map(r => ({observation_id: r.observation_id, values: convert(r.values, FIELDS, units)}))}))
    .map(row => { for (const k of Object.keys(row)) if (row[k] === null) delete row[k]; return row; });
  return {place: view(p), station_id: p.station_id, station: stationView(data, p.station_id), as_of: render(now, p.time_zone), units, observations: rows};
}

function astroGet(ctx, data, args) {
  const p = getPlace(data, args.place_id);
  // Compute for the UTC date nearest local noon so the local calendar date matches.
  const noon = instantOf(args.date, '12:00', p.time_zone), utcDate = new Date(noon).toISOString().slice(0, 10);
  const d = solar.day(utcDate, p.latitude, p.longitude);
  const fmt = v => (v === null ? null : render(v, p.time_zone));
  return {place: view(p), date: args.date, civil_dawn: fmt(d.civil_dawn), sunrise: fmt(d.sunrise), sunset: fmt(d.sunset), civil_dusk: fmt(d.civil_dusk)};
}

// Alert status from its latest message and the virtual time: cancelled, upcoming, active or expired.
function alertStatus(alert, now) {
  const latest = alert.versions[alert.versions.length - 1], t = Date.parse(now);
  if (latest.msg_type === 'cancel') return 'cancelled';
  if (t < Date.parse(latest.onset)) return 'upcoming';
  if (t < Date.parse(latest.expires)) return 'active';
  return 'expired';
}
const affects = (version, p) => (version.areas.zone_ids || []).includes(p.zone_id) || (version.areas.place_ids || []).includes(p.place_id);

// detail: 'full' (each version with its text), 'latest' (the latest version with its text, no chain) or 'headlines'
// (the latest version's headline and times only).
function alertView(alert, now, zone, version, detail = 'full') {
  const chosen = version ? alert.versions.find(v => v.version === version) : alert.versions[alert.versions.length - 1];
  if (!chosen) fail('alert_version_not_found', 'That version of the alert does not exist.');
  const times = v => ({issued_at: render(v.issued_at, zone), onset: render(v.onset, zone), expires: render(v.expires, zone)});
  const r = v => ({...copy(archive.resolve(v)), ...times(v)});
  const head = {alert_id: alert.alert_id, status: alertStatus(alert, now), latest_version: alert.versions.length};
  if (detail === 'headlines') {
    const {text_id, description, instruction, text, ...rest} = copy(chosen);
    return {...head, version: {...rest, ...times(chosen)}};
  }
  if (detail === 'latest') return {...head, version: r(chosen)};
  return {...head, version: r(chosen), chain: alert.versions.map(r)};
}

function alertsList(ctx, data, args) {
  const now = ctx.virtual_now, p = getPlace(data, args.place_id);
  const alerts = data.alerts.filter(a => affects(a.versions[a.versions.length - 1], p))
    .filter(a => { const st = alertStatus(a, now); return !args.status || (Array.isArray(args.status) ? args.status.includes(st) : st === args.status); })
    .map(a => alertView(a, now, p.time_zone, null, args.detail || 'full'));
  return {place: view(p), as_of: render(now, p.time_zone), alerts};
}

function alertsGet(ctx, data, args) {
  const alert = data.alerts.find(a => a.alert_id === args.alert_id);
  if (!alert) fail('alert_not_found', 'Alert does not exist.');
  return {as_of: render(ctx.virtual_now, data.settings.time_zone), alert: alertView(alert, ctx.virtual_now, data.settings.time_zone, args.version)};
}

// ---- weather.gov reference pages ----
// The hazards map: the watches, warnings and advisories in effect across the lower 48 states from the archived national
// snapshot taken at or up to 12 hours before the virtual time, and the account's own alerts in effect now for its zones
// (a task's new alert shows at once). Each area carries the map's name and colour for its product.
// Everything the point forecast page shows, in one read: the place with its zone, office and station; the current
// issuance of the source with its window, daily periods and hourly periods (to 72 hours); the latest observation; the
// alerts in effect or upcoming (headline and times, without their version chains).
function forecastPoint(ctx, data, args) {
  const now = ctx.virtual_now, p = getPlace(data, args.place_id), provider = args.provider || DEFAULT_PROVIDER;
  const issuance = currentIssuance(data, p.zone_id, provider, now), units = data.settings.units;
  let forecast = null;
  if (issuance) {
    const horizon = Math.min(ms(issuance.valid_to), ms(issuance.issued_at) + LIMITS.hourly_hours * 3600e3);
    forecast = {provider, issuance_id: issuance.issuance_id, issued_at: render(issuance.issued_at, p.time_zone),
      valid_from: render(issuance.valid_from, p.time_zone), valid_to: render(issuance.valid_to, p.time_zone),
      hourly: issuance.hourly.filter(h => ms(h.start) <= horizon).map(h => ({start: render(h.start, p.time_zone), ...convert(withDerived(h), FIELDS, units)})),
      daily: issuance.daily.map(d => ({date: d.date, ...convert(d, DAILY_FIELDS, units)})),
      products: (issuance.products || []).map(x => ({kind: x.kind, title: x.title || null, issued_at: x.issued_at ? render(x.issued_at, p.time_zone) : null}))};
  }
  const others = Object.keys(PROVIDERS).filter(x => x !== provider && currentIssuance(data, p.zone_id, x, now));
  let latest = null;
  if (p.station_id) {
    const o = data.observations.filter(x => x.station_id === p.station_id && ms(x.observed_at) <= ms(now)).sort((a, b) => ms(b.observed_at) - ms(a.observed_at))[0];
    if (o) { latest = {observation_id: o.observation_id, observed_at: render(o.observed_at, p.time_zone), ...convert(withDerived(o), FIELDS, units)}; for (const k of Object.keys(latest)) if (latest[k] === null) delete latest[k]; }
  }
  const alerts = data.alerts.filter(a => affects(a.versions[a.versions.length - 1], p)).map(a => ({a, status: alertStatus(a, now)}))
    .filter(x => x.status === 'active' || x.status === 'upcoming').map(({a, status}) => {
      const v = a.versions[a.versions.length - 1];
      return {alert_id: a.alert_id, status, event: v.event, headline: v.headline, issuer: v.issuer, severity: v.severity,
        onset: render(v.onset, p.time_zone), expires: render(v.expires, p.time_zone)};
    });
  return {place: copy(p), zone: zoneView(data, p.zone_id), station: p.station_id ? stationView(data, p.station_id) : null,
    as_of: render(now, p.time_zone), units, forecast, other_providers_available: others, latest_observation: latest, alerts};
}

function hazardsMap(ctx, data) {
  const now = ms(ctx.virtual_now), colors = archive.reference('hazard-colors.json') || [];
  const byCode = new Map();
  for (const c of colors) for (const code of String(c.phenomena_significance || '').split(',').filter(Boolean)) if (!byCode.has(code)) byCode.set(code, c);
  const byName = new Map(colors.map(c => [c.name.toLowerCase(), c]));
  const style = (code, label) => byCode.get(code) || byName.get(String(label || '').toLowerCase()) || null;
  const snap = archive.snapshots().filter(x => x.at <= now && now - x.at <= 12 * 3600e3).pop() || null;
  const areas = new Map();
  const add = (ugc, code, label, from) => {
    const c = style(code, label);
    if (!c) return;
    const known = areas.get(ugc);
    if (!known || c.priority < known.priority || (c.priority === known.priority && from === 'account')) areas.set(ugc, {ugc, code, name: c.name, color: c.hex, priority: c.priority, from});
  };
  if (snap) for (const r of archive.reference(snap.file) || []) if (r.in_effect && ms(r.issue) <= now && ms(r.expire) > now) add(r.ugc, r.code, null, 'archive');
  for (const a of data.alerts) {
    if (alertStatus(a, ctx.virtual_now) !== 'active') continue;
    const v = a.versions[a.versions.length - 1], code = VTEC[v.event];
    for (const zid of v.areas.zone_ids || []) { const z = data.zones.find(x => x.zone_id === zid); if (z && z.ugc) add(z.ugc, code, v.event.replace(/_/g, ' '), 'account'); }
  }
  const list = [...areas.values()].sort((a, b) => a.priority - b.priority || (a.ugc < b.ugc ? -1 : 1));
  const legend = [];
  for (const x of list) { const l = legend.find(y => y.name === x.name); if (l) l.areas++; else legend.push({name: x.name, color: x.color, priority: x.priority, areas: 1}); }
  return {as_of: render(ctx.virtual_now, data.settings.time_zone), snapshot_at: snap ? render(snap.at, data.settings.time_zone) : null,
    areas: list.map(({priority, ...x}) => x), legend: legend.map(({priority, ...x}) => x)};
}
function glossaryList(args) {
  const all = archive.reference('glossary.json') || [], q = (args.query || '').trim().toLocaleLowerCase();
  const letterOf = t => (/^[a-z]/i.test(t) ? t[0].toUpperCase() : '#');
  const letters = [...new Set(all.map(x => letterOf(x.term)))];
  const every = args.letter === 'all';
  const terms = q ? all.filter(x => x.term.toLocaleLowerCase().includes(q)) : every ? all : all.filter(x => letterOf(x.term) === (args.letter || 'A'));
  return {letters, letter: q ? null : (args.letter || 'A'), query: q || null, terms: every ? terms : terms.slice(0, 500), total: terms.length};
}
function radioStations(data, args) {
  const ref = archive.reference('nwr.json') || {}, all = ref.transmitters || [];
  const states = args.state ? [args.state] : [...new Set(data.zones.map(z => (z.ugc || '').slice(0, 2)).filter(Boolean))];
  return {states, current_on: ref.current_on ? render(ref.current_on, data.settings.time_zone) : null, transmitters: all.filter(t => states.includes(t.state))};
}

function read(ctx, data, name, args) {
  switch (name) {
    case 'gustline.places.search': {
      const q = (args.query || '').toLocaleLowerCase();
      return {places: copy(data.places.filter(p => p.name.toLocaleLowerCase().includes(q) || p.place_id.includes(q)))};
    }
    case 'gustline.places.get': return {place: copy(getPlace(data, args.place_id)), zone: zoneView(data, getPlace(data, args.place_id).zone_id),
      station: getPlace(data, args.place_id).station_id ? stationView(data, getPlace(data, args.place_id).station_id) : null};
    case 'gustline.saved_places.list': return {saved_places: data.saved_places.map(s => ({...copy(s),
      place_name: data.places.find(p => p.place_id === s.place_id).name}))};
    case 'gustline.settings.get': return {settings: copy(data.settings)};
    case 'gustline.forecast.get': return forecastGet(ctx, data, args);
    case 'gustline.forecast.history': return forecastHistory(ctx, data, args);
    case 'gustline.observations.get': return observationsGet(ctx, data, args);
    case 'gustline.astro.get': return astroGet(ctx, data, args);
    case 'gustline.alerts.list': return alertsList(ctx, data, args);
    case 'gustline.alerts.get': return alertsGet(ctx, data, args);
    case 'gustline.forecast.point': return forecastPoint(ctx, data, args);
    case 'gustline.hazards.map': return hazardsMap(ctx, data);
    case 'gustline.glossary.list': return glossaryList(args);
    case 'gustline.radio.stations': return radioStations(data, args);
    case 'gustline.rules.list': return {rules: copy(data.rules)};
    case 'gustline.rules.get': return {rule: copy(getRule(data, args.rule_id))};
    case 'gustline.notifications.list': {
      const now = ctx.virtual_now;
      const list = data.notifications.map(n => ({...copy(n), status: effectiveStatus(n, now)})).filter(n => !args.status || n.status === args.status);
      return {as_of: render(now, data.settings.time_zone), notifications: list};
    }
    default: return null;
  }
}

module.exports = {read, currentIssuance, alertStatus, affects, zoneView};
