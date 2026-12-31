'use strict';
// Authoring-time helpers for dev/noaa.cjs: reading National Weather Service text products as the Iowa Environmental
// Mesonet archives them (api/1/nwstext). Nothing here runs in the App.
//   header(text)            the WMO header, AWIPS ID, title, office and issue line of a product
//   issueInstant(line)      "221 PM MST Thu Dec 4 2025" -> instant (ms)
//   segments(text)          the product's segments (UGC line to $$), each with its zones expanded
//   pfm(segment)            a Point Forecast Matrices segment: the point, its position and its columns (an Area Forecast
//                           Matrices segment has the same columns for a zone: the point is then given)
//   zfpPeriods(segment)     a Zone Forecast Product segment's periods: [{ name, text }]
//   vtecSegment(seg, event) the facts of one VTEC event in one segment: action, times, headline, text

const MONTHS = { JAN: 0, FEB: 1, MAR: 2, APR: 3, MAY: 4, JUN: 5, JUL: 6, AUG: 7, SEP: 8, OCT: 9, NOV: 10, DEC: 11 };
const OFFSET = { UTC: 0, GMT: 0, EST: -5, EDT: -4, CST: -6, CDT: -5, MST: -7, MDT: -6, PST: -8, PDT: -7, AKST: -9, AKDT: -8, HST: -10 };

const lines = text => text.replace(/\r/g, '').split('\n');

// "221 PM MST Thu Dec 4 2025" (the climate center writes the month in full) -> instant in ms, or null.
function issueInstant(line) {
  const m = /^\s*(\d{1,4})\s+(AM|PM)\s+([A-Z]{3,4})\s+[A-Za-z]{3}\s+([A-Za-z]{3,9})\s+(\d{1,2})\s+(\d{4})\s*$/.exec(line);
  if (!m || OFFSET[m[3]] === undefined || MONTHS[m[4].slice(0, 3).toUpperCase()] === undefined) return null;
  const hhmm = m[1].padStart(3, '0'), h = +hhmm.slice(0, -2) % 12 + (m[2] === 'PM' ? 12 : 0), mi = +hhmm.slice(-2);
  return Date.UTC(+m[6], MONTHS[m[4].slice(0, 3).toUpperCase()], +m[5], h, mi) - OFFSET[m[3]] * 3600000;
}
const isIssueLine = line => issueInstant(line) !== null;

// The lines before the first segment: sequence number, WMO header, AWIPS ID, title lines, office, issue line.
function header(text) {
  const ls = lines(text).map(l => l.trimEnd());
  let i = 0;
  while (i < ls.length && !/^[A-Z]{4}\d{2} [A-Z]{4} \d{6}/.test(ls[i])) i++;
  const wmo = ls[i] || '', awips = (ls[i + 1] || '').trim();
  const rest = [];
  for (let j = i + 2; j < ls.length; j++) {
    if (/^[A-Z]{2}[CZ]\d{3}/.test(ls[j])) break;
    rest.push(ls[j]);
  }
  const body = rest.filter(l => l.trim());
  const issuedAt = body.findIndex(isIssueLine);
  const office = issuedAt > 0 ? body[issuedAt - 1].trim() : null;
  const title = issuedAt > 1 ? body.slice(0, issuedAt - 1).join(' ').trim() : null;
  return { wmo: wmo.trim(), awips, title, office, issued: issuedAt >= 0 ? body[issuedAt].trim() : null, at: issuedAt >= 0 ? issueInstant(body[issuedAt]) : null };
}

// "COZ031>034-036-051315-" -> ['COZ031', 'COZ032', 'COZ033', 'COZ034', 'COZ036'] (the expiry group dropped).
function ugcZones(ugc) {
  const out = [];
  let prefix = null;
  for (const part of ugc.replace(/\s+/g, '').split('-')) {
    if (!part) continue;
    let m = /^([A-Z]{2}[CZ])(\d{3})(?:>(\d{3}))?$/.exec(part);
    if (m) { prefix = m[1]; for (let n = +m[2]; n <= +(m[3] || m[2]); n++) out.push(prefix + String(n).padStart(3, '0')); continue; }
    m = /^(\d{3})(?:>(\d{3}))?$/.exec(part);
    if (m && prefix) { for (let n = +m[1]; n <= +(m[2] || m[1]); n++) out.push(prefix + String(n).padStart(3, '0')); continue; }
    // the six-digit expiry (ddhhmm) ends the group
  }
  return out;
}

// The segments of a product: from a UGC line (which may run over several lines) to its "$$".
function segments(text) {
  const ls = lines(text), out = [];
  let i = 0;
  while (i < ls.length) {
    if (/^[A-Z]{2}[CZ]\d{3}[->]/.test(ls[i])) {
      let ugc = ls[i].trim(), j = i + 1;
      while (!/-\d{6}-\s*$/.test(ugc) && j < ls.length && /^[\d>A-Z-]+-?\s*$/.test(ls[j].trim())) ugc += ls[j++].trim();
      const body = [], printed = ls.slice(i, j).map(l => l.trim()).join('\n');
      while (j < ls.length && !/^\$\$/.test(ls[j])) body.push(ls[j++]);
      out.push({ ugc, printed, zones: ugcZones(ugc), lines: body.map(l => l.trimEnd()) });
      i = j + 1;
    } else i++;
  }
  return out;
}

// ---- Point Forecast Matrices ----------------------------------------------------------------------------------------
// A segment: the point line ("Granby-Grand CO"), its position ("40.09N 105.94W Elev. 8174 ft"), its issue line, then
// blocks that each open with a "Date" line and an hour line in local time and in UTC ("UTC 3hrly", "UTC 6hrly").
// Values are right-aligned under the hours, three characters to a column; the 12-hour values (QPF, snow) may be
// wider and are read as words ending under their hour.
const WIDE = new Set(['qpf 12hr', 'snow 12hr']);
function pfm(seg, issuedAt, given = null) {
  const ls = seg.lines;
  const where = given ? ls.findIndex(l => /^\s*Date\b/.test(l)) - 1 : ls.findIndex(l => /^\s*\d+\.\d+[NS]\s+\d+\.\d+[EW]\s+Elev\.\s+-?\d+\s*ft/.test(l));
  if (where < 1) return null;
  if (given) return columns({ point: given.name, name: given.name, county: null, state: null, lat: given.lat, lon: given.lon, elevation_ft: given.elevation_ft ?? null, blocks: [] }, ls, where, issuedAt);
  const pos = /^\s*(\d+\.\d+)([NS])\s+(\d+\.\d+)([EW])\s+Elev\.\s+(-?\d+)\s*ft/.exec(ls[where]);
  const point = ls[where - 1].trim();
  // "Oakland Airport-Alameda CA"; the Los Angeles office gives no county ("Santa Barbara CA").
  const named = /^(.*)-([^-]+?)\s+([A-Z]{2})$/.exec(point) ?? /^(.*?)()\s+([A-Z]{2})$/.exec(point);
  const out = {
    point, name: named ? named[1].trim() : point, county: named?.[2] ? named[2].trim() : null, state: named ? named[3] : null,
    lat: +pos[1] * (pos[2] === 'S' ? -1 : 1), lon: +pos[3] * (pos[4] === 'W' ? -1 : 1), elevation_ft: +pos[5], blocks: [],
  };
  return columns(out, ls, where, issuedAt);
}
function columns(out, ls, where, issuedAt) {
  let previousEnd = null;
  for (let i = where + 1; i < ls.length; i++) {
    const m = /^\s*UTC\s+(3|6)hrly/.exec(ls[i]);
    if (!m) continue;
    const step = +m[1], ends = [], hours = [];
    for (const h of ls[i].matchAll(/\d{2}/g)) if (h.index > 8) { ends.push(h.index + 2); hours.push(+h[0]); }
    // The block's rows run to the next "Date" line or the end of the segment.
    let stop = i + 1;
    while (stop < ls.length && !/^\s*Date\b/.test(ls[stop])) stop++;
    // Times: the first 3-hourly column is the latest instant at its UTC hour within 12 hours of the issue time; each
    // later column is the next instant at its hour; a 6-hourly block continues after the 3-hourly one.
    const times = [];
    let t;
    if (previousEnd === null) {
      t = Math.floor(issuedAt / 86400000) * 86400000 + hours[0] * 3600000;
      if (t - issuedAt > 12 * 3600000) t -= 86400000; else if (issuedAt - t > 12 * 3600000) t += 86400000;
    } else { t = Math.floor(previousEnd / 86400000) * 86400000 + hours[0] * 3600000; while (t <= previousEnd) t += 86400000; }
    times.push(t);
    for (let k = 1; k < hours.length; k++) { let u = Math.floor(times[k - 1] / 86400000) * 86400000 + hours[k] * 3600000; while (u <= times[k - 1]) u += 86400000; times.push(u); }
    const rows = {};
    for (let j = i + 1; j < stop; j++) {
      const line = ls[j];
      if (!line.trim() || /^\s*(UTC|[A-Z]ST|[A-Z]DT)\s+\dhrly/.test(line)) continue;
      const label = line.slice(0, Math.max(0, ends[0] - 3)).trim();
      if (!label) continue;
      const key = label.toLowerCase(), vals = ends.map(() => '');
      if (WIDE.has(key)) {
        for (const w of line.matchAll(/\S+/g)) {
          if (w.index < ends[0] - 3) continue;
          const e = w.index + w[0].length, k = ends.findIndex(x => Math.abs(x - e) <= 1);
          if (k >= 0) vals[k] = w[0];
        }
      } else ends.forEach((e, k) => { vals[k] = line.slice(Math.max(0, e - 3), e).trim(); });
      rows[key] = { label, vals };
    }
    out.blocks.push({ step, times, rows });
    previousEnd = times[times.length - 1];
  }
  return out;
}

// ---- Zone Forecast Product ------------------------------------------------------------------------------------------
// The periods of a zone's segment: ".TODAY...Sunny. Highs 40 to 45." up to the next period, "&&" or the end.
function zfpPeriods(seg) {
  const out = [];
  let cur = null;
  for (const line of seg.lines) {
    if (/^&&/.test(line)) break;
    const m = /^\.([A-Z][A-Z0-9 '/-]*?)\.\.\.(.*)$/.exec(line);
    if (m) { if (cur) out.push(cur); cur = { name: m[1].trim(), text: m[2].trim() }; continue; }
    if (cur && line.trim()) cur.text += ' ' + line.trim();
  }
  if (cur) out.push(cur);
  return out.map(p => ({ name: p.name, text: p.text.replace(/\s+/g, ' ').trim() }));
}
// The header lines of a segment: the zone line (UGC) as printed, the event codes under it (P-VTEC, and the H-VTEC of a
// river product), the zone names, "Including ..." and the issue line. A river product (FFA and FLS for a forecast point)
// prints no zone names: its time line follows its codes.
const isCode = line => /^\/[OTEX]\./.test(line) || /^\/[A-Z0-9]{5}\.[0-9A-Z]\.[A-Z]{2}\./.test(line);
function segmentHead(seg) {
  const head = [], codes = [];
  for (const line of seg.lines) {
    if (!head.length && isCode(line)) { codes.push(line.trim()); continue; }
    if (!line.trim()) { if (head.length) break; continue; }
    head.push(line.trimEnd());
    if (isIssueLine(line)) break;
  }
  const at = head.findIndex(isIssueLine);
  return { ugc: seg.printed, codes: codes.join('\n'), areas: (at >= 0 ? head.slice(0, at) : head).join('\n'), issued: at >= 0 ? head[at].trim() : null };
}

// ---- VTEC ----------------------------------------------------------------------------------------------------------
const vtecInstant = s => (/^000000T0000Z$/.test(s) ? null : Date.UTC(2000 + +s.slice(0, 2), +s.slice(2, 4) - 1, +s.slice(4, 6), +s.slice(7, 9), +s.slice(9, 11)));
// The facts one segment gives about one event (office, phenomenon, significance, number): its VTEC action, begin and
// end, the headline about it, the text after the headlines up to the precautionary actions, and those actions.
function vtecSegment(seg, ev) {
  const re = new RegExp('/O\\.([A-Z]{3})\\.K' + ev.wfo + '\\.' + ev.phenomena + '\\.' + ev.significance + '\\.' + String(ev.eventid).padStart(4, '0') + '\\.(\\d{6}T\\d{4}Z)-(\\d{6}T\\d{4}Z)/');
  const line = seg.lines.find(l => re.test(l));
  if (!line) return null;
  const v = re.exec(line);
  // Headlines: paragraphs that open and close with "...".
  const text = seg.lines.join('\n');
  const after = text.slice(text.indexOf(segmentHead(seg).issued || '') + (segmentHead(seg).issued || '').length);
  const paras = after.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean);
  const headlines = [];
  let k = 0;
  while (k < paras.length && /^\.\.\./.test(paras[k])) {
    for (const h of paras[k].split(/\.\.\.\s*\n\s*\.\.\./)) headlines.push(h.replace(/^\.\.\./, '').replace(/\.\.\.$/, '').replace(/\s*\n\s*/g, ' ').trim());
    k++;
  }
  const rest = paras.slice(k).filter(p => !/^&&$/.test(p));
  const actionAt = rest.findIndex(p => /^PRECAUTIONARY\/PREPAREDNESS ACTIONS\.\.\./.test(p));
  const bodyParas = (actionAt >= 0 ? rest.slice(0, actionAt) : rest).filter(p => !/^&&/.test(p));
  const actions = actionAt >= 0 ? rest.slice(actionAt + 1).filter(p => !/^&&/.test(p)) : [];
  return {
    action: v[1], begin: vtecInstant(v[2]), end: vtecInstant(v[3]), vtec: line.trim(), headlines,
    description: bodyParas.join('\n\n').replace(/\n?&&[\s\S]*$/, '').trim(), instruction: actions.join('\n\n').replace(/\n?&&[\s\S]*$/, '').trim(),
    ...segmentHead(seg),
  };
}

module.exports = { lines, issueInstant, header, ugcZones, segments, pfm, zfpPeriods, segmentHead, vtecSegment, vtecInstant };
