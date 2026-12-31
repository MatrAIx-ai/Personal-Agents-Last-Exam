'use strict';
// A station's report as it was sent (a METAR or SPECI) and the values it publishes, in its own units: degrees C
// (tenths from the T group of the remarks when present), knots, statute miles, inches of mercury, millibars (SLP),
// hundredths of an inch of precipitation. An observation stored as its report alone is read through this file.
// Nothing is computed that the report does not give.

const WX = /^(?:[-+]|VC)?(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS)+$/;
const SKY = /^(SKC|CLR|NSC|NCD|FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)?(CB|TCU)?$/;
const signed = (sign, digits) => (sign === '1' || sign === 'M' ? -1 : 1) * digits;

function fraction(text) {
  const m = /^(M|P)?(?:(\d+) )?(\d+)(?:\/(\d+))?SM$/.exec(text);
  if (!m) return null;
  const whole = m[2] ? +m[2] : 0, value = m[4] ? whole + +m[3] / +m[4] : whole + +m[3];
  return Math.round(value * 100) / 100;
}

// text: "KSFO 010056Z 10004KT 10SM FEW009 BKN039 OVC180 15/12 A2976 RMK AO2 SLP078 T01500122"
function parse(text) {
  const out = {};
  const [body, remarks = ''] = text.split(/\sRMK\s/);
  const tokens = body.trim().split(/\s+/);
  let i = 0;
  if (/^(METAR|SPECI)$/.test(tokens[i])) { out.report_type = tokens[i] === 'SPECI' ? 'special' : 'routine'; i++; }
  if (tokens[i] === 'COR') i++;   // a corrected report
  out.station = tokens[i++];
  i++;   // ddhhmmZ
  while (/^(AUTO|COR|RTD)$/.test(tokens[i] || '')) i++;
  const wind = /^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?KT$/.exec(tokens[i] || '');
  if (wind) {
    if (wind[1] === 'VRB') out.wind_variable = true; else if (+wind[2] > 0) out.wind_dir = +wind[1];
    out.wind_kt = +wind[2];
    if (wind[3]) out.gust_kt = +wind[3];
    i++;
    if (/^\d{3}V\d{3}$/.test(tokens[i] || '')) i++;
  }
  // Visibility: "10SM", "1/2SM", "M1/4SM" or "1 1/2SM" (two tokens).
  if (/^\d+$/.test(tokens[i] || '') && /^\d+\/\d+SM$/.test(tokens[i + 1] || '')) { out.visibility_mi = fraction(tokens[i] + ' ' + tokens[i + 1]); i += 2; }
  else if (/SM$/.test(tokens[i] || '')) { const v = fraction(tokens[i]); if (v !== null) out.visibility_mi = v; i++; }
  while (/^R\d/.test(tokens[i] || '')) i++;   // runway visual range
  const weather = [], sky = [];
  for (; i < tokens.length; i++) {
    const t = tokens[i];
    if (WX.test(t)) { weather.push(t); continue; }
    const s = SKY.exec(t);
    if (s) { sky.push({ cover: s[1], ...(s[2] && s[2] !== '///' ? { base_ft: +s[2] * 100 } : {}) }); continue; }
    const td = /^(M?\d{2})\/(M?\d{2})?$/.exec(t);
    if (td) {
      out.temp_c = +td[1].replace('M', '-');
      if (td[2]) out.dewpoint_c = +td[2].replace('M', '-');
      continue;
    }
    const alt = /^A(\d{4})$/.exec(t);
    if (alt) { out.altimeter_inhg = +alt[1] / 100; continue; }
  }
  if (weather.length) out.weather = weather.join(' ');
  if (sky.length) out.sky = sky;
  // Remarks: the T group (tenths), sea-level pressure, 6-hour extremes and precipitation.
  for (const r of remarks.trim().split(/\s+/)) {
    let m = /^T([01])(\d{3})(?:([01])(\d{3}))?$/.exec(r);
    if (m) { out.temp_c = signed(m[1], +m[2]) / 10; if (m[3]) out.dewpoint_c = signed(m[3], +m[4]) / 10; continue; }
    m = /^SLP(\d{3})$/.exec(r);
    if (m) { const v = +m[1] / 10; out.pressure_mb = Math.round((v < 50 ? 1000 + v : 900 + v) * 10) / 10; continue; }
    m = /^1([01])(\d{3})$/.exec(r);
    if (m) { out.max_6h_c = signed(m[1], +m[2]) / 10; continue; }
    m = /^2([01])(\d{3})$/.exec(r);
    if (m) { out.min_6h_c = signed(m[1], +m[2]) / 10; continue; }
    m = /^P(\d{4})$/.exec(r);
    if (m) { out.precip_in = +m[1] / 100; continue; }
    m = /^6(\d{4})$/.exec(r);
    if (m) { out._precip_36 = +m[1] / 100; continue; }
  }
  return out;
}

// The words of the App for a report's weather and sky (its `conditions`).
function conditions(r) {
  const w = r.weather || '';
  if (/TS/.test(w)) return 'thunderstorm';
  if (/FZRA|FZDZ|PL|IC|GS/.test(w)) return 'sleet';
  if (/SN|SG/.test(w)) return 'snow';
  if (/\+(?:SH)?RA/.test(w)) return 'heavy_rain';
  if (/RA/.test(w)) return 'rain';
  if (/DZ/.test(w)) return 'drizzle';
  if (/FG/.test(w)) return 'fog';
  if (/FU/.test(w)) return 'smoke';
  if (/HZ|DU|SA/.test(w)) return 'haze';
  const order = ['SKC', 'CLR', 'NSC', 'NCD', 'FEW', 'SCT', 'BKN', 'OVC', 'VV'], most = (r.sky || []).reduce((a, s) => Math.max(a, order.indexOf(s.cover)), 0);
  return ['clear', 'clear', 'clear', 'clear', 'mostly_clear', 'partly_cloudy', 'mostly_cloudy', 'cloudy', 'cloudy'][most];
}

// The values of an observation: the ones it stores, or, for one stored as its report alone, the ones the report
// publishes. A 6RRRR group is the last six hours' precipitation at 00, 06, 12 and 18 UTC and the last three hours' at the
// main hours between. A report without a temperature gives none. The App reads the same reports at every call, so what a
// report says is kept by its time and text.
const said = new Map();
function reported(o) {
  if (!o.metar || o.temp_c !== undefined || o.temp_f !== undefined) return o;
  const key = o.observed_at + ' ' + o.metar;
  let v = said.get(key);
  if (!v) {
    const { _precip_36: amount, ...values } = parse(o.metar);
    if (amount !== undefined) {
      const hour = new Date(Date.parse(o.observed_at) + 20 * 60000).getUTCHours();
      if (hour % 6 === 0) values.precip_6h_in = amount; else if (hour % 3 === 0) values.precip_3h_in = amount;
    }
    v = { conditions: conditions(values), ...values };
    if (said.size >= 8000) said.clear();
    said.set(key, v);
  }
  return { ...v, ...o };
}

module.exports = { parse, conditions, reported };
