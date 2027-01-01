'use strict';
// Record consistency, object IDs and the statuses that are derived from stored records
// and the supplied time. Core owns persistence, versions and policy.
const { fail, ms, unique, byId, validTimeZone, validDate, isLocalHour } = require('./util.cjs');
const { VARIABLES, FIELDS, valueIn } = require('./units.cjs');
const { tableFault, valuesOf, distancesOf } = require('./rows.cjs');
const { reported } = require('./metar.cjs');
const { logFault } = require('./logs.cjs');

// ---- lookups --------------------------------------------------------------
function index(data) {
  return {
    zones: new Set(data.zones.map(z => z.id)),
    places: byId(data.places),
    sources: byId(data.sources),
    alerts: byId(data.alerts),
    watches: byId(data.watches),
    offices: byId(data.offices ?? []),
    saved: new Map(data.saved_places.map(s => [s.place_id, s])),
  };
}
const newestFirst = (a, b) => ms(b.issued_at) - ms(a.issued_at) || (a.id < b.id ? 1 : -1);
// Issuances of one source for one place, newest first. Everything stored counts as issued.
const issuancesOf = (data, placeId, sourceId) => data.issuances.filter(i => i.place_id === placeId && i.source_id === sourceId).sort(newestFirst);

// ---- derived statuses -------------------------------------------------------------
const latestMessage = thread => thread.messages[thread.messages.length - 1];
// The latest message that carries timing and severity (a cancel message carries neither).
function effectiveMessage(thread) {
  for (let i = thread.messages.length - 1; i >= 0; i--) if (thread.messages[i].type !== 'cancel') return thread.messages[i];
  return thread.messages[0];
}
function alertStatus(thread, now) {
  const last = latestMessage(thread);
  if (last.type === 'cancel') return 'cancelled';
  if (now < ms(last.onset)) return 'upcoming';
  return now < ms(last.ends) ? 'active' : 'expired';
}
const alertOpen = (thread, now) => ['upcoming', 'active'].includes(alertStatus(thread, now));
// A storm-based product (a flash flood or thunderstorm warning, some flood advisories) lists whole counties but is in
// effect only inside its polygon: with one, a place is affected when the polygon holds it.
function inside(place, polygon) {
  let within = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [x1, y1] = polygon[i], [x2, y2] = polygon[j];
    if ((y1 > place.lat) !== (y2 > place.lat) && place.lon < (x2 - x1) * (place.lat - y1) / (y2 - y1) + x1) within = !within;
  }
  return within;
}
const sharesZone = (place, thread) => place.zone_ids.some(z => thread.zone_ids.includes(z)) && (!thread.polygon || place.lat === undefined || inside(place, thread.polygon));
const isAcknowledged = (data, thread) => data.acknowledgements.some(a => a.alert_id === thread.id && a.message_id === latestMessage(thread).message_id);

// Time-based states are never stored. A watch is open until it is cancelled or its window
// end passes; a notice is held until its release time passes. Every read, every write check
// and the Infra-run sender derive them from the supplied time in this one place.
const watchOpen = (watch, now) => !watch.cancelled_at && ms(watch.end) > now;
function watchStatus(watch, now) {
  if (watch.cancelled_at) return 'cancelled';
  if (ms(watch.end) <= now) return 'ended';
  return watch.evaluation.status;
}
const noticeState = (notice, now) => (ms(notice.release_at) > now ? 'held' : 'released');

// ---- seed / state validation ------------------------------------------------------------------
// A value is stored once, in the unit its source published it in.
const twice = row => Object.values(FIELDS).some(q => Object.keys(q.fields).filter(f => row[f] !== undefined).length > 1);
// Every call checks the whole state again, and the packed tables and logs in it stay as the seed gave them. One found
// right in the state before is not read line by line a second time; its text is the key.
let right = new Set();

function validateSeed(ctx, data) {
  const bad = message => fail('invalid_seed', message);
  const person = ctx.binding.people.some(p => p.person_id === data.owner_person_id);
  const account = ctx.binding.accounts.some(a => a.app_id === ctx.app_id && a.account_id === data.account_id && a.owner_person_id === data.owner_person_id);
  if (!person || !account) bad('Account and owner must be declared in the supplied binding.');

  if (!unique(objects(data))) bad('Record IDs must be unique across every kind of record.');
  const ix = index(data), still = new Set(), once = (key, check) => { if (!right.has(key)) check(); still.add(key); };

  for (const p of data.places) {
    if (!validTimeZone(p.timezone)) bad('Place ' + p.id + ' has an unknown time zone.');
    if (p.zone_ids.some(z => !ix.zones.has(z))) bad('Place ' + p.id + ' names an unknown zone.');
    if (p.office_id !== undefined && !ix.offices.has(p.office_id)) bad('Place ' + p.id + ' names an unknown office.');
  }

  const issued = new Set();
  for (const i of data.issuances) {
    const source = ix.sources.get(i.source_id), place = ix.places.get(i.place_id);
    if (!source || !place) bad('Issuance ' + i.id + ' names an unknown source or place.');
    const key = i.source_id + '|' + i.place_id + '|' + ms(i.issued_at);
    if (issued.has(key)) bad('Issuance ' + i.id + ' repeats a source, place and issue time.');
    issued.add(key);
    const hourly = i.hourly || [], daily = i.daily || [];
    if (i.hourly && i.hours) bad('Issuance ' + i.id + ' gives its hours twice, as rows and as lines.');
    if (!hourly.length && !i.hours && !daily.length) bad('Issuance ' + i.id + ' has no rows.');
    if (i.hours) once(place.timezone + JSON.stringify(i.hours), () => {
      if (!isLocalHour(i.hours.start, place.timezone)) bad('Issuance ' + i.id + ': the first hour must be a whole hour written with the place\'s own UTC offset.');
      const fault = tableFault(i.hours);
      if (fault) bad('Issuance ' + i.id + ': ' + fault + '.');
      if (twice(i.hours)) bad('Issuance ' + i.id + ': the hourly lines give one quantity in two units.');
    });
    let previous = -Infinity;
    for (const row of hourly) {
      const t = ms(row.start);
      if (!isLocalHour(row.start, place.timezone)) bad('Issuance ' + i.id + ': hourly rows must be whole hours written with the place\'s own UTC offset.');
      if (t <= previous) bad('Issuance ' + i.id + ': hourly rows must be in ascending order without repeats.');
      previous = t;
    }
    for (const row of hourly) if (twice(row)) bad('Issuance ' + i.id + ': an hourly row gives one quantity in two units.');
    let day = '';
    for (const row of daily) {
      if (!validDate(row.date) || row.date <= day) bad('Issuance ' + i.id + ': daily rows need valid dates in ascending order without repeats.');
      if (twice(row)) bad('Issuance ' + i.id + ': a daily row gives one quantity in two units.');
      const high = valueIn(row, 'high', 'C'), low = valueIn(row, 'low', 'C');
      if (high !== null && low !== null && high < low - 1e-9) bad('Issuance ' + i.id + ': daily high is below the low.');
      day = row.date;
    }
  }

  const observed = new Set();
  for (const o of data.observations) {
    if (!ix.sources.has(o.source_id) || !ix.places.has(o.place_id)) bad('Observation ' + o.id + ' names an unknown source or place.');
    const key = o.source_id + '|' + o.place_id + '|' + ms(o.observed_at);
    if (observed.has(key)) bad('Observation ' + o.id + ' repeats a source, place and observation time.');
    if (twice(o)) bad('Observation ' + o.id + ' gives one quantity in two units.');
    const v = reported(o);
    if (v.temp_c === undefined && v.temp_f === undefined) bad('Observation ' + o.id + ': its report gives no temperature.');
    if (v.conditions === undefined) bad('Observation ' + o.id + ' has no conditions and no report to read them from.');
    observed.add(key);
  }

  const logged = new Set();
  for (const l of data.station_logs ?? []) {
    const place = ix.places.get(l.place_id), key = l.source_id + '|' + l.place_id + '|' + l.date;
    if (!ix.sources.has(l.source_id) || !place) bad('Station log ' + l.id + ' names an unknown source or place.');
    if (!validDate(l.date) || !l.id.endsWith('-' + l.date.replace(/-/g, ''))) bad('Station log ' + l.id + ': its ID must end with its date.');
    if (logged.has(key)) bad('Station log ' + l.id + ' repeats a source, place and date.');
    logged.add(key);
    once(place.timezone + l.date + l.reports, () => {
      const fault = logFault(l, place.timezone);
      if (fault) bad('Station log ' + l.id + ': ' + fault + '.');
    });
  }

  const messageIds = [];
  for (const a of data.alerts) {
    if (!ix.sources.has(a.source_id)) bad('Alert ' + a.id + ' names an unknown source.');
    if (a.zone_ids.some(z => !ix.zones.has(z))) bad('Alert ' + a.id + ' names an unknown zone.');
    let sent = -Infinity;
    a.messages.forEach((m, n) => {
      messageIds.push(m.message_id);
      const expected = n === 0 ? ['alert'] : ['update', 'cancel'];
      if (!expected.includes(m.type)) bad('Alert ' + a.id + ': a thread starts with an alert message and continues with updates or one cancel.');
      if (m.type === 'cancel' && n !== a.messages.length - 1) bad('Alert ' + a.id + ': a cancel message closes the thread.');
      if (m.type !== 'cancel') {
        if (['event', 'severity', 'urgency', 'certainty', 'onset', 'ends'].some(k => m[k] === undefined)) bad('Alert message ' + m.message_id + ' lacks timing, severity or event.');
        if (ms(m.onset) >= ms(m.ends)) bad('Alert message ' + m.message_id + ': onset must be before ends.');
      }
      if (ms(m.sent_at) <= sent) bad('Alert ' + a.id + ': messages must be in sending order.');
      sent = ms(m.sent_at);
    });
  }
  if (!unique(messageIds)) bad('Alert message IDs must be unique.');

  const prefs = data.preferences;
  if (!ix.sources.has(prefs.default_source_id)) bad('The default source is unknown.');
  if (!validTimeZone(prefs.timezone)) bad('The account time zone is unknown.');
  if (prefs.quiet_hours.start === prefs.quiet_hours.end) bad('Quiet hours cannot start and end at the same time.');

  if (!unique(data.saved_places.map(s => s.place_id))) bad('A place can be saved once.');
  if (data.saved_places.some(s => !ix.places.has(s.place_id))) bad('A saved place names an unknown place.');

  const acks = new Set();
  for (const a of data.acknowledgements) {
    const thread = ix.alerts.get(a.alert_id), key = a.alert_id + '|' + a.message_id;
    if (!thread || !thread.messages.some(m => m.message_id === a.message_id)) bad('An acknowledgement names an unknown alert message.');
    if (acks.has(key)) bad('An alert message can be acknowledged once.');
    acks.add(key);
  }

  const issuanceIds = new Set(data.issuances.map(i => i.id));
  for (const w of data.watches) {
    if (!ix.places.has(w.place_id)) bad('Watch ' + w.id + ' names an unknown place.');
    if (!ix.sources.has(w.source_id)) bad('Watch ' + w.id + ' names an unknown source.');
    if (ms(w.start) >= ms(w.end)) bad('Watch ' + w.id + ': start must be before end.');
    for (const c of w.conditions) {
      if (c.variable !== 'alert' && !VARIABLES[c.variable].units.includes(c.unit)) bad('Watch ' + w.id + ': unit ' + c.unit + ' does not fit ' + c.variable + '.');
    }
    if (w.evaluation.issuance && !issuanceIds.has(w.evaluation.issuance.id)) bad('Watch ' + w.id + ': the evaluation names an unknown issuance.');
  }

  for (const n of data.notices) {
    if (n.object.type === 'alert') {
      const thread = ix.alerts.get(n.object.id);
      if (!thread || (n.message_id !== undefined && !thread.messages.some(m => m.message_id === n.message_id))) bad('Notice ' + n.id + ' names an unknown alert message.');
    } else if (!ix.watches.has(n.object.id)) bad('Notice ' + n.id + ' names an unknown watch.');
    if (n.place_ids.some(p => !ix.places.has(p))) bad('Notice ' + n.id + ' names an unknown place.');
    if (ms(n.release_at) < ms(n.created_at)) bad('Notice ' + n.id + ': the release time cannot be before the creation time.');
  }

  // The weather service's offices, their text products, the map of the nation's hazards and the radar and satellite pictures.
  for (const p of data.products ?? []) if (p.office_id !== undefined && !ix.offices.has(p.office_id)) bad('Product ' + p.id + ' names an unknown office.');
  for (const h of data.hazard_maps ?? []) if (!unique(h.hazards.map(x => x.event))) bad('Hazard map ' + h.id + ' lists an event twice.');

  for (const p of data.pictures ?? []) if (p.office_id !== undefined && !ix.offices.has(p.office_id)) bad('Picture ' + p.id + ' names an unknown office.');
  for (const g of data.gauges ?? []) {
    if (!ix.offices.has(g.office_id)) bad('River gauge ' + g.id + ' names an unknown office.');
    for (const t of [g.observed, g.forecast]) if (t && new Set([distancesOf(t.offsets), valuesOf(t.level), ...(t.flow === undefined ? [] : [valuesOf(t.flow)])].map(l => l.length)).size > 1) bad('River gauge ' + g.id + ': every line must have a value per hour.');
  }

  let seq = 0;
  for (const row of data.activity) {
    if (row.seq <= seq) bad('Activity rows must have increasing sequence numbers.');
    seq = row.seq;
  }
  right = still;
}

// One object ID per record, so record-only imports count the same things.
const records = data => [...data.zones, ...data.places, ...data.sources, ...data.issuances, ...data.observations, ...(data.station_logs ?? []), ...data.alerts, ...data.watches, ...data.notices,
  ...(data.offices ?? []), ...(data.products ?? []), ...(data.hazard_maps ?? []), ...(data.gauges ?? []), ...(data.pictures ?? [])];
function objects(data) { return records(data).map(x => x.id); }
// Rainshadow keeps no reference into another App: linked_object is opaque and never dereferenced.
const references = () => [];

module.exports = {
  validateSeed, records, objects, references,
  index, issuancesOf, latestMessage, effectiveMessage, alertStatus, alertOpen, sharesZone, isAcknowledged, watchOpen, watchStatus, noticeState,
};
