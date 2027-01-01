'use strict';
// Normalizes airport status captures into a common entry list. Two input shapes are accepted:
// 1. The collector's JSON snapshot: { label, source, updated, airports: { CODE: { name, lat, lon } }, events: [...],
//    enRouteActive, afpActive, forecast, announcements } (event types groundStop, groundDelay, arrivalDelay,
//    departureDelay, closure, deicing).
// 2. The live XML feed as served (root AIRPORT_STATUS_INFORMATION with Update_Time and Delay_type groups).
//    This reader follows the feed's published element names; no raw XML capture has been delivered (the final
//    collection sends only the index of its live polls), so it is exercised only by tests/importer.cases.cjs with a
//    hand-made sample.
const { sha256, iso, ms, HOUR, DAY_MS } = require('../../src/util.cjs');
const { airportCode } = require('./advisories.cjs');

const FEED_URL = 'https://nasstatus.faa.gov/api/airport-status-information';
const num = v => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));

function fromJson(file, json, bytes, warnings) {
  if (json.label && json.label !== 'REAL') throw Error(`${file}: label is ${json.label}; only REAL captures are imported.`);
  if (!json.updated || Number.isNaN(ms(json.updated))) throw Error(`${file}: snapshot without a valid updated time.`);
  const at = iso(ms(json.updated)), entries = [];
  for (const e of json.events || []) {
    const airport = airportCode(e.apt) || e.apt;
    const adv = e.advisory && e.advisory.date && e.advisory.n ? { date: e.advisory.date, n: String(e.advisory.n).padStart(3, '0') } : null;
    if (e.type === 'groundStop') entries.push({ type: 'ground_stop', airport, start: e.start || null, end: e.end || null, end_local: e.endLocal || null, reason: e.reason || null,
      impacting_condition: e.impact || null, avg_delay_min: num(e.avg), max_delay_min: num(e.max), total_delay_min: num(e.total), facilities_included: e.scope || null, probability_of_extension: e.probExt || null, advisory: adv });
    else if (e.type === 'groundDelay') entries.push({ type: 'ground_delay_program', airport, start: e.start || null, end: e.end || null, reason: e.reason || null, impacting_condition: e.impact || null,
      avg_delay_min: num(e.avg), max_delay_min: num(e.max), program_rate: e.rate || null, dep_scope: e.depScope || null, flights_included: e.fltIncl || null, control_element: e.ctl || null, advisory: adv });
    else if (e.type === 'arrivalDelay' || e.type === 'departureDelay') entries.push({ type: 'delay', airport, direction: e.type === 'arrivalDelay' ? 'arrival' : 'departure', reason: e.reason || null,
      min_delay_min: num(e.min), max_delay_min: num(e.max), trend: e.trend || null });
    else if (e.type === 'closure') entries.push({ type: 'closure', airport, start: e.start || null, end: e.end || null, notam: e.notam || null, text: e.text || null });
    else if (e.type === 'deicing') entries.push({ type: 'deicing', airport });
    else warnings.push(`${file}: unknown status entry type ${e.type}; skipped.`);
  }
  const airports = {};
  for (const [code, a] of Object.entries(json.airports || {})) airports[airportCode(code) || code] = { name: a.name || null, lat: num(a.lat), lon: num(a.lon) };
  return { captured_at: at, format: 'snapshot-json', source_url: FEED_URL, source_note: json.source || null, file_sha256: sha256(bytes), entries, airports,
    en_route_active: json.enRouteActive || [], afp_active: json.afpActive ?? null, announcements: json.announcements || [] };
}

// ---- XML feed
const tags = (xml, name) => [...xml.matchAll(new RegExp(`<${name}(\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'g'))].map(m => ({ attrs: m[1] || '', body: m[2] }));
const tag = (xml, name) => { const t = tags(xml, name)[0]; return t ? decode(t.body.trim()) : null; };
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
// "36 minutes", "1 hour and 12 minutes" -> minutes.
function minutes(text) {
  if (!text) return null;
  const h = /(\d+)\s*hours?/.exec(text), m = /(\d+)\s*minutes?/.exec(text);
  if (!h && !m) return num(text);
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
}
const ZONES = { EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7, AKST: -9, AKDT: -8, HST: -10, UTC: 0, GMT: 0, Z: 0 };
// "10:45 am MST" at a capture time -> the first such moment after the capture (within a day).
function localEnd(text, capturedAt) {
  const m = /(\d{1,2}):(\d{2})\s*(am|pm)\s*([A-Z]{1,4})/i.exec(text || '');
  if (!m || !(m[4].toUpperCase() in ZONES)) return null;
  let h = Number(m[1]) % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0);
  const off = ZONES[m[4].toUpperCase()], c = new Date(ms(capturedAt));
  let t = Date.UTC(c.getUTCFullYear(), c.getUTCMonth(), c.getUTCDate(), h - off, Number(m[2]));
  while (t < ms(capturedAt) - HOUR) t += DAY_MS;
  return iso(t);
}
const MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
// "Sat Dec 6 17:21:19 2026 GMT"
function feedTime(text) {
  const m = /([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d{2}):(\d{2}):(\d{2})\s+(\d{4})/.exec(text || '');
  return m && m[1] in MONTHS ? iso(Date.UTC(Number(m[6]), MONTHS[m[1]], Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]))) : null;
}
// "May 27 at 18:26 UTC." relative to the capture year (the nearest year).
function closureTime(text, capturedAt) {
  const m = /([A-Z][a-z]{2})\s+(\d{1,2})\s+at\s+(\d{2}):(\d{2})\s*UTC/.exec(text || '');
  if (!m || !(m[1] in MONTHS)) return null;
  const y = new Date(ms(capturedAt)).getUTCFullYear();
  const options = [y - 1, y, y + 1].map(yy => Date.UTC(yy, MONTHS[m[1]], Number(m[2]), Number(m[3]), Number(m[4])));
  return iso(options.sort((a, b) => Math.abs(a - ms(capturedAt)) - Math.abs(b - ms(capturedAt)))[0]);
}
// NOTAM validity "2605271826-2705281600" (yymmddhhmm-yymmddhhmm).
function notamWindow(notam) {
  const m = /(\d{10})-(\d{10})\s*$/.exec(notam || '');
  if (!m) return null;
  const t = s => `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}T${s.slice(6, 8)}:${s.slice(8, 10)}:00Z`;
  return { start: t(m[1]), end: t(m[2]) };
}
function fromXml(file, xml, warnings) {
  if (!/<AIRPORT_STATUS_INFORMATION/.test(xml)) throw Error(`${file}: not an airport status feed capture.`);
  const at = feedTime(tag(xml, 'Update_Time'));
  if (!at) throw Error(`${file}: no readable Update_Time.`);
  const entries = [];
  for (const g of tags(xml, 'Ground_Delay')) entries.push({ type: 'ground_delay_program', airport: airportCode(tag(g.body, 'ARPT')) || tag(g.body, 'ARPT'), start: null, end: null,
    reason: tag(g.body, 'Reason'), impacting_condition: null, avg_delay_min: minutes(tag(g.body, 'Avg')), max_delay_min: minutes(tag(g.body, 'Max')), program_rate: null, dep_scope: null, flights_included: null, control_element: null, advisory: null });
  for (const g of tags(xml, 'Program')) {
    const endText = tag(g.body, 'End_Time');
    entries.push({ type: 'ground_stop', airport: airportCode(tag(g.body, 'ARPT')) || tag(g.body, 'ARPT'), start: null, end: localEnd(endText, at), end_local: endText, reason: tag(g.body, 'Reason'),
      impacting_condition: null, avg_delay_min: null, max_delay_min: null, total_delay_min: null, facilities_included: null, probability_of_extension: null, advisory: null });
  }
  for (const d of tags(xml, 'Delay')) for (const ad of tags(d.body, 'Arrival_Departure')) {
    const dir = /Type="([^"]+)"/.exec(ad.attrs);
    entries.push({ type: 'delay', airport: airportCode(tag(d.body, 'ARPT')) || tag(d.body, 'ARPT'), direction: dir && /arr/i.test(dir[1]) ? 'arrival' : 'departure', reason: tag(d.body, 'Reason'),
      min_delay_min: minutes(tag(ad.body, 'Min')), max_delay_min: minutes(tag(ad.body, 'Max')), trend: (tag(ad.body, 'Trend') || '').toLowerCase() || null });
  }
  for (const c of tags(xml, 'Airport')) {
    const reason = tag(c.body, 'Reason'), w = notamWindow(reason);
    entries.push({ type: 'closure', airport: airportCode(tag(c.body, 'ARPT')) || tag(c.body, 'ARPT'), start: w ? w.start : closureTime(tag(c.body, 'Start'), at), end: w ? w.end : closureTime(tag(c.body, 'Reopen'), at),
      notam: reason, text: reason });
  }
  return { captured_at: at, format: 'feed-xml', source_url: FEED_URL, source_note: null, file_sha256: sha256(xml), entries, airports: {}, en_route_active: [], afp_active: null, announcements: [] };
}
module.exports = { fromJson, fromXml, feedTime, notamWindow, minutes, localEnd, FEED_URL };
