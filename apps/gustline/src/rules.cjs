'use strict';
// Rule evaluation. Runs only inside business event handlers ("now" is the event's `at`), never on reads
// or clock movement. Each notification is identified by its trigger key.
const {log, notificationId, effectiveStatus} = require('./common.cjs');
const {parts, instantOf, render, windowDate, quietRelease, ms, addDays} = require('./time.cjs');
const {METRICS, SEVERITIES, PROVIDERS} = require('./catalog.cjs');
const archive = require('./archive.cjs');
const {affects} = require('./reads.cjs');
const {withDerived} = require('./derive.cjs');

// Notice text is written for the person, in the account's units: names instead of keys, times as the pages show them.
const LABELS = {temp_max_c: 'High temperature', temp_min_c: 'Low temperature', temp_c: 'Temperature', feels_like_c: 'Feels-like temperature',
  precip_prob_pct: 'Chance of precipitation', precip_mm: 'Precipitation', thunder_prob_pct: 'Chance of thunder', gust_kph: 'Wind gust',
  uv_index: 'UV index'};
const cap = s => s[0].toUpperCase() + s.slice(1);
// A notice carries the opening of the product's precautionary text (whole sentences, up to 280 characters); the alert
// itself keeps the whole product.
function firstSentences(text) {
  // Links in the product's text stay in the product; the notice leaves them out.
  const flat = text.replace(/(?:https?:\/\/|www\.)\S+/gi, '').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
  if (flat.length <= 280) return flat;
  const cut = flat.slice(0, 280), end = cut.lastIndexOf('. ');
  return end > 40 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, '') + '…';
}
// A rule's value in the account's units, with its unit: "77 °F", "31 mph", "0.25 in", "40%".
function amount(metric, value, units) {
  const us = units === 'us';
  if (/^(temp|feels_like)/.test(metric)) return us ? `${Math.round(value * 9 / 5 + 32)} °F` : `${Math.round(value * 10) / 10} °C`;
  if (metric === 'gust_kph') return us ? `${Math.round(value / 1.609344)} mph` : `${Math.round(value)} km/h`;
  if (metric === 'precip_mm') return us ? `${Math.round(value / 25.4 * 100) / 100} in` : `${value} mm`;
  if (/_pct$/.test(metric)) return `${value}%`;
  return String(value);
}
const parts12 = (instant, zone, opts) => new Intl.DateTimeFormat('en-US', {timeZone: zone, ...opts}).formatToParts(new Date(instant));
// "10:00 pm PDT Tue, Mar 31", as the pages write a time.
function human(instant, zone) {
  const p = Object.fromEntries(parts12(instant, zone, {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZoneName: 'short'}).map(x => [x.type, x.value]));
  return `${p.hour}:${p.minute} ${p.dayPeriod.toLowerCase()} ${p.timeZoneName} ${p.weekday}, ${p.month} ${p.day}`;
}
// "Sat, Oct 10" for a local date.
const dayText = date => new Intl.DateTimeFormat('en-US', {timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric'}).format(new Date(date + 'T12:00:00Z'));
// "7:00 am" for a wall-clock "07:00".
const clockText = hm => { const [H, M] = hm.split(':').map(Number); return `${(H + 11) % 12 + 1}:${String(M).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
const lower = label => (/^[A-Z]{2,}\b/.test(label) ? label : label[0].toLowerCase() + label.slice(1));
const compare = (rule, value) => typeof value === 'number' && (rule.comparator === 'gte' ? value >= rule.threshold : value <= rule.threshold);
const thresholdText = (rule, units) => `${lower(LABELS[rule.metric])} ${amount(rule.metric, rule.threshold, units)} or ${rule.comparator === 'gte' ? 'higher' : 'lower'}`;
function windowText(rule, zone) {
  const w = rule.window;
  if (!w) return '';
  if (w.type === 'absolute') return `, from ${human(ms(w.from), zone)} to ${human(ms(w.to), zone)}`;
  const days = w.days.length === 5 && [1, 2, 3, 4, 5].every(d => w.days.includes(d)) ? 'weekdays'
    : w.days.length === 7 ? 'every day' : w.days.map(d => ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][d]).join(', ');
  return `, ${days} ${clockText(w.start)} to ${clockText(w.end)}`;
}
const providerText = p => (PROVIDERS[p] ? PROVIDERS[p].name : p);

// The window occurrence that contains an instant, as a stable key; null when outside the window.
function occurrence(rule, zone, instant) {
  const w = rule.window;
  if (!w) return parts(instant, zone).date;
  if (w.type === 'absolute') return instant >= ms(w.from) && instant < ms(w.to) ? w.from : null;
  const startDate = windowDate(instant, zone, w.start, w.end);
  if (!startDate) return null;
  const start = instantOf(startDate, w.start, zone);
  return w.days.includes(parts(start, zone).weekday) ? render(start, zone) : null;
}

function placeFor(data, rule) {
  const saved = data.saved_places.find(s => s.saved_place_id === rule.saved_place_id);
  return saved && {saved, place: data.places.find(p => p.place_id === saved.place_id)};
}

function withdrawHeld(data, predicate, now) {
  for (const n of data.notifications) {
    if (n.status === 'held_quiet_hours' && Date.parse(now) < Date.parse(n.release_at) && predicate(n)) n.status = 'withdrawn';
  }
}

function notify(ctx, data, rule, {key, phase, source, title, body, severe = false}) {
  if (data.notifications.some(n => n.trigger_key === key)) return null;
  const now = ctx.virtual_now, zone = data.settings.time_zone;
  let status = 'in_app', release = null;
  if (rule.delivery === 'mail') {
    release = quietRelease(ms(now), zone, rule.quiet_hours);
    if (release !== null && severe && rule.severe_override) release = null;
    status = release === null ? 'pending_delivery' : 'held_quiet_hours';
  }
  const n = {notification_id: notificationId(key), rule_id: rule.rule_id, trigger_key: key, phase, source,
    created_at: render(now, zone), release_at: release === null ? null : render(release, zone), delivery: rule.delivery, status,
    title: title.slice(0, 200), body: body.slice(0, 2000), time: render(release === null ? ms(now) : release, zone),
    recipient_person_id: data.owner_person_id, outcome: null, acknowledged_at: null};
  data.notifications.push(n);
  log(ctx, 'gustline.notification_created', {rule_id: rule.rule_id, notification_id: n.notification_id, status});
  return n;
}

// Threshold rules, per window occurrence. The person hears "met" once; repeated exceedances add nothing.
// When the condition stops being met: a met notice still held by quiet hours is withdrawn (the person never
// heard it, so no "cleared" follows); a met notice already released is followed by "cleared" if
// notify_on_clear. If the condition returns, a held "cleared" is withdrawn, and a new "met" is created only
// when the person last heard "cleared" or never heard "met". Repeats use keys met|2, cleared|2, ...
function settle(ctx, data, rule, place, met, evaluated, source, describe) {
  const now = ctx.virtual_now, prefix = rule.rule_id + '|';
  const history = occ => data.notifications.filter(n => n.rule_id === rule.rule_id && n.trigger_key.startsWith(prefix + occ + '|'));
  const key = (occ, phase) => { const n = history(occ).filter(x => x.phase === phase).length + 1; return prefix + occ + '|' + phase + (n > 1 ? '|' + n : ''); };
  const heard = n => n.status !== 'withdrawn' && effectiveStatus(n, now) !== 'held_quiet_hours';
  const held = n => n.status === 'held_quiet_hours' && effectiveStatus(n, now) === 'held_quiet_hours';
  for (const occ of new Set([...met.keys(), ...evaluated])) {
    const past = history(occ), lastHeard = past.filter(heard).at(-1), pendingMet = past.find(n => n.phase === 'met' && held(n));
    if (met.has(occ)) {
      for (const n of past) if (n.phase === 'cleared' && held(n)) n.status = 'withdrawn';
      if (pendingMet || (lastHeard && lastHeard.phase === 'met')) continue;
      notify(ctx, data, rule, {key: key(occ, 'met'), phase: 'met', source, ...describe(met.get(occ), true)});
    } else if (pendingMet) {
      pendingMet.status = 'withdrawn';
    } else if (lastHeard && lastHeard.phase === 'met' && rule.notify_on_clear) {
      notify(ctx, data, rule, {key: key(occ, 'cleared'), phase: 'cleared', source, ...describe({occ}, false)});
    }
  }
}

function forecastRules(ctx, data, issuance) {
  const at = ms(ctx.virtual_now);
  for (const rule of active(data, 'forecast_threshold')) {
    if (rule.provider !== issuance.provider) continue;
    const ref = placeFor(data, rule);
    if (!ref || ref.place.zone_id !== issuance.zone_id) continue;
    const end = at + rule.look_ahead_hours * 3600e3, field = METRICS[rule.metric].field, met = new Map(), evaluated = new Set();
    // High and low temperature rules compare each occurrence's warmest or coolest forecast hour, so
    // "high at most X" means the whole period stays at or below X, not that one cool hour exists.
    const extreme = {temp_max_c: Math.max, temp_min_c: Math.min}[rule.metric], peaks = new Map();
    for (const h of issuance.hourly.map(withDerived)) {
      const t = ms(h.start);
      if (t < at || t >= end) continue;
      const occ = occurrence(rule, ref.place.time_zone, t);
      if (!occ) continue;
      evaluated.add(occ);
      if (extreme) {
        const cur = peaks.get(occ);
        if (typeof h[field] === 'number' && (!cur || extreme(cur.value, h[field]) !== cur.value)) peaks.set(occ, {occ, value: h[field], at: t});
      } else if (compare(rule, h[field]) && !met.has(occ) && (rule.window || met.size === 0)) met.set(occ, {occ, value: h[field], at: t});
    }
    for (const [occ, d] of peaks) if (compare(rule, d.value) && (rule.window || met.size === 0)) met.set(occ, d);
    const units = data.settings.units, tz = ref.place.time_zone;
    settle(ctx, data, rule, ref.place, met, evaluated, {kind: 'issuance', id: issuance.issuance_id, version: null}, (d, isMet) => isMet ? {
      title: `${LABELS[rule.metric]} ${amount(rule.metric, d.value, units)} forecast at ${ref.saved.label}`,
      body: `The ${providerText(issuance.provider)} forecast issued ${human(ms(issuance.issued_at), tz)} shows ${lower(LABELS[rule.metric])} ${amount(rule.metric, d.value, units)} at ${human(d.at, tz)} for ${ref.saved.label} (${ref.place.name}). Your rule: ${thresholdText(rule, units)} within ${rule.look_ahead_hours} hours${windowText(rule, tz)}.`
    } : {
      title: `${LABELS[rule.metric]} no longer forecast to reach your limit at ${ref.saved.label}`,
      body: `The ${providerText(issuance.provider)} forecast issued ${human(ms(issuance.issued_at), tz)} no longer meets your rule (${thresholdText(rule, units)}) for ${ref.saved.label}.`
    });
  }
}

function observationRules(ctx, data, record) {
  for (const rule of active(data, 'observation_threshold')) {
    const ref = placeFor(data, rule);
    if (!ref) continue;
    const zone = ref.place.time_zone, t = ms(record.observed_at);
    if (ref.place.station_id !== record.station_id) continue;
    const value = withDerived(record)[METRICS[rule.metric].field];
    const occ = occurrence(rule, zone, t);
    if (!occ || typeof value !== 'number') continue;
    const met = compare(rule, value) ? new Map([[occ, {value}]]) : new Map();
    const label = LABELS[rule.metric], units = data.settings.units;
    settle(ctx, data, rule, ref.place, met, new Set([occ]),
      {kind: 'observation', id: record.observation_id, version: null}, (d, isMet) => isMet ? {
        title: `${label} ${amount(rule.metric, d.value, units)} at ${ref.saved.label}`,
        body: `${label} at ${ref.saved.label} reached ${amount(rule.metric, d.value, units)} at ${human(t, zone)}. Your rule: ${thresholdText(rule, units)}${windowText(rule, zone)}.`
      } : {
        title: `${label} back within your limit at ${ref.saved.label}`,
        body: `${label} at ${ref.saved.label} no longer meets your rule (${thresholdText(rule, units)}) as of ${human(t, zone)}.`
      });
  }
}

function alertRules(ctx, data, alert) {
  const version = archive.resolve(alert.versions[alert.versions.length - 1]);
  for (const rule of active(data, 'official_alert')) {
    // A newer version replaces a held notification for an earlier version, even if it no longer matches.
    withdrawHeld(data, n => n.rule_id === rule.rule_id && n.source.kind === 'alert' && n.source.id === alert.alert_id, ctx.virtual_now);
    const ref = placeFor(data, rule);
    if (!ref || !affects(version, ref.place)) continue;
    if (rule.alert_events.length && !rule.alert_events.includes(version.event)) continue;
    if (rule.min_severity && SEVERITIES.indexOf(version.severity) < SEVERITIES.indexOf(rule.min_severity)) continue;
    if (version.msg_type === 'cancel' && !rule.notify_on_clear) continue;
    const zone = ref.place.time_zone;
    notify(ctx, data, rule, {key: `${rule.rule_id}|${alert.alert_id}|${version.version}`, phase: version.msg_type,
      source: {kind: 'alert', id: alert.alert_id, version: version.version},
      severe: ['severe', 'extreme'].includes(version.severity),
      title: (version.msg_type === 'cancel' ? 'Cancelled: ' : version.msg_type === 'update' ? 'Updated: ' : '') + version.headline,
      body: `${version.issuer}: ${version.headline}. In effect ${human(ms(version.onset), zone)} to ${human(ms(version.expires), zone)} for ${ref.saved.label} (${ref.place.name}). Severity: ${cap(version.severity)}.${version.instruction ? ' ' + firstSentences(version.instruction) : ''}`});
  }
}

const active = (data, kind) => data.rules.filter(r => r.status === 'active' && r.kind === kind)
  .sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || (a.rule_id < b.rule_id ? -1 : 1));

module.exports = {forecastRules, observationRules, alertRules, occurrence, human};
