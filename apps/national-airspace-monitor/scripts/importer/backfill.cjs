'use strict';
// nam-backfill: the small labelled generated set. It fills only calendar days (UTC) of the fill window on which no
// real advisory was collected, and writes ground delay program advisories (some later cancelled) and airport arrival
// delay advisories in the real ATCSCC format. It never writes a ground stop, a closure, a deicing entry or a
// zero-capacity state. Every value comes from the real records: airports and their program set-up (rate, flights
// included, departure scope, Canadian airports, delay assignment facility) from a real program at the same airport,
// impacting conditions from real programs at that airport, delays scaled from the template's own values, start
// hours, durations and lead times from the real distributions. Output is deterministic for (real records, config).
const { iso, ms, MIN, DAY_MS, rng, compact } = require('../../src/util.cjs');
const { classify } = require('./advisories.cjs');

const GENERATOR = 'nam-backfill';
const pad = (n, w = 2) => String(n).padStart(w, '0');
const ddhhmm = t => { const d = new Date(ms(t)); return `${pad(d.getUTCDate())}/${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`; };
const hhmm = t => { const d = new Date(ms(t)); return `${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`; };
const grab = (t, re) => { const m = re.exec(t); return m ? m[1].trim() : null; };

function templates(real) {
  const gdp = [], delay = [];
  for (const a of real) {
    if (a.type === 'ground_delay_program' && a.action === 'issue' && /^CTL ELEMENT: [A-Z]{3} ELEMENT TYPE: APT/.test(a.text)) {
      const per = /CUMULATIVE PROGRAM PERIOD: (\d{2})\/(\d{4})Z - (\d{2})\/(\d{4})Z/.exec(a.text);
      const f = {
        airport: grab(a.text, /CTL ELEMENT: (\S+)/), rate: grab(a.text, /PROGRAM RATE: (\S+)/), flt: grab(a.text, /FLT INCL: (.+?) DEP SCOPE:/), scope: grab(a.text, /DEP SCOPE: (.+?) CANADIAN/),
        can: grab(a.text, /CANADIAN DEP ARPTS INCLUDED: (.+?) DELAY ASSIGNMENT/), artcc: grab(a.text, /DELAY ASSIGNMENT TABLE APPLIES TO: (\S+)/),
        max: Number(grab(a.text, /MAXIMUM DELAY: (\d+)/)), avg: Number(grab(a.text, /AVERAGE DELAY: (\d+)/)), cond: grab(a.text, /IMPACTING CONDITION: (.+?) COMMENTS:/)
      };
      if (!per || Object.values(f).some(v => v === null || Number.isNaN(v))) continue;
      const { period } = require('../../src/util.cjs');
      const w = period(`${per[1]}/${per[2]}Z - ${per[3]}/${per[4]}Z`, a.issued_at);
      if (!w || !w.end) continue;
      gdp.push({ ...f, id: a.advisory_id, startHour: new Date(ms(w.start)).getUTCHours(), duration: Math.round((ms(w.end) - ms(w.start)) / MIN), lead: Math.max(15, Math.round((ms(w.start) - ms(a.issued_at)) / MIN)) });
    }
    const m = /^EVENT TIME: \d{2}\/\d{4} - \d{2}\/\d{4} CONSTRAINED FACILITIES: (Z[A-Z]{2}) USERS CAN EXPECT (POSSIBLE )?ARRIVAL DELAYS \/ AIRBORNE HOLDING INTO THE ([A-Z .'-]+?) AIRPORT OF UP TO (\d+) MINUTES DUE TO ([A-Z /-]+)\. UPDATES WILL FOLLOW IF NECESSARY\.$/.exec(a.text);
    const code = /^([A-Z]{3}) AIRPORT ARRIVAL DELAYS$/.exec(a.title);
    if (m && code) {
      const w = /EVENT TIME: (\d{2})\/(\d{4}) - (\d{2})\/(\d{4})/.exec(a.text);
      delay.push({ id: a.advisory_id, airport: code[1], artcc: m[1], possible: !!m[2], name: m[3], minutes: Number(m[4]), reason: m[5], hours: w ? ((Number(w[3]) - Number(w[1])) * 24 * 60 + Number(w[4].slice(0, 2)) * 60 + Number(w[4].slice(2)) - Number(w[2].slice(0, 2)) * 60 - Number(w[2].slice(2))) : 240 });
    }
  }
  return { gdp, delay };
}
function missingDays(real, fill) {
  const have = new Set(real.map(a => a.date));
  const out = [];
  for (let t = ms(fill.from + 'T00:00:00Z'); t <= ms(fill.to + 'T00:00:00Z'); t += DAY_MS) { const d = iso(t).slice(0, 10); if (!have.has(d)) out.push(d); }
  return out;
}
function record({ date, n, facility, title, issued, effEnd, text, template, config }) {
  const cls = classify(title);
  const header = `ATCSCC ADVZY ${n} ${facility} ${date.slice(5, 7)}/${date.slice(8, 10)}/${date.slice(0, 4)} ${title}`;
  const sig = `${date.slice(2, 4)}/${date.slice(5, 7)}/${date.slice(8, 10)} ${hhmm(issued).slice(0, 2)}:${hhmm(issued).slice(2)}`;
  const airport = facility.split('/')[0];
  return {
    advisory_id: `nam-adv-${compact(date)}-${n}`, number: n, date, facility, header, title, type: cls.type, action: cls.action, subtype: cls.subtype || null,
    issued_at: issued, effective: { start: issued, end: effEnd }, signature: sig, text, text_capture: 'generated',
    airports: [airport], facilities: [facility.split('/')[1]], links: { replaces: [], cancels: [] },
    provenance: { kind: 'generated', generator: GENERATOR, generator_version: config.version, seed: config.seed, template_advisory_id: template,
      method: 'Filled a day without collected advisories; values drawn from real records (see scripts/importer/backfill.cjs).' }
  };
}
function generate(real, config) {
  const T = templates(real.filter(a => a.provenance.kind === 'real'));
  if (!T.gdp.length) return [];
  const byAirport = new Map();
  for (const g of T.gdp) byAirport.set(g.airport, [...(byAirport.get(g.airport) || []), g]);
  const out = [];
  for (const date of missingDays(real, config.fill)) {
    const r = rng(`${config.seed}|${date}`), day = ms(date + 'T00:00:00Z');
    const items = [];
    const nGdp = r.int(config.per_day.gdp[0], config.per_day.gdp[1]), used = new Set();
    for (let i = 0; i < nGdp; i++) {
      let t = r.pick(T.gdp);
      if (used.has(t.airport)) continue;
      used.add(t.airport);
      const own = byAirport.get(t.airport), cond = r.pick(own).cond;
      const startHour = r.pick(T.gdp).startHour, startMin = r.pick([0, 15, 30, 45]);
      let start = day + startHour * 3600e3 + startMin * MIN;
      const lead = r.pick(T.gdp).lead;
      if (start - lead * MIN < day) start = day + lead * MIN + 30 * MIN;
      const dur = Math.max(120, r.pick(T.gdp).duration);
      const endT = start + dur * MIN, end = endT - (endT % 3600e3) + 59 * MIN; // ends on :59 like the real programs
      const issued = start - lead * MIN - (start - lead * MIN) % MIN;
      const scale = () => 0.75 + r.next() * 0.5;
      const avg = Math.max(8, Math.round(t.avg * scale())), max = Math.max(avg + 10, Math.round(t.max * scale()));
      const adl = issued - r.int(2, 6) * MIN;
      const per = `${ddhhmm(iso(start))}Z - ${ddhhmm(iso(end))}Z`;
      const text = `CTL ELEMENT: ${t.airport} ELEMENT TYPE: APT ADL TIME: ${hhmm(iso(adl))}Z DELAY ASSIGNMENT MODE: UDP ARRIVALS ESTIMATED FOR: ${per} CUMULATIVE PROGRAM PERIOD: ${per} PROGRAM RATE: ${t.rate} FLT INCL: ${t.flt} DEP SCOPE: ${t.scope} CANADIAN DEP ARPTS INCLUDED: ${t.can} DELAY ASSIGNMENT TABLE APPLIES TO: ${t.artcc} MAXIMUM DELAY: ${max} AVERAGE DELAY: ${avg} IMPACTING CONDITION: ${cond} COMMENTS:`;
      items.push({ issued: iso(issued), facility: `${t.airport}/${t.artcc}`, title: 'CDM GROUND DELAY PROGRAM', effEnd: iso(end), text, template: t.id });
      if (r.next() < config.per_day.cancel_share) {
        const cnx = start + Math.round(60 + r.next() * Math.max(30, dur - 120)) * MIN;
        const c = cnx - (cnx % MIN), cut = `${ddhhmm(iso(c))}Z - ${ddhhmm(iso(end))}Z`;
        items.push({ issued: iso(c + r.int(1, 4) * MIN), facility: `${t.airport}/${t.artcc}`, title: 'CDM GROUND DELAY PROGRAM CNX', effEnd: iso(c + 15 * MIN),
          text: `CTL ELEMENT: ${t.airport} ELEMENT TYPE: APT ADL TIME: ${hhmm(iso(c))}Z GDP CNX PERIOD: ${cut} COMMENTS:`, template: t.id });
      }
    }
    if (T.delay.length) {
      const nDelay = r.int(config.per_day.delay[0], config.per_day.delay[1]);
      for (let i = 0; i < nDelay; i++) {
        const t = r.pick(T.delay);
        if (used.has(t.airport)) continue;
        used.add(t.airport);
        const reason = r.pick(T.delay.filter(x => x.airport === t.airport)).reason, minutes = r.pick(T.delay).minutes;
        const start = day + r.int(11, 23) * 3600e3 + r.pick([0, 30]) * MIN, len = Math.max(120, Math.min(480, r.pick(T.delay).hours));
        const end = start + Math.round(len / 30) * 30 * MIN, issued = start - r.int(5, 20) * MIN;
        const text = `EVENT TIME: ${ddhhmm(iso(start))} - ${ddhhmm(iso(end))} CONSTRAINED FACILITIES: ${t.artcc} USERS CAN EXPECT ${r.next() < 0.5 ? 'POSSIBLE ' : ''}ARRIVAL DELAYS / AIRBORNE HOLDING INTO THE ${t.name} AIRPORT OF UP TO ${minutes} MINUTES DUE TO ${reason}. UPDATES WILL FOLLOW IF NECESSARY.`;
        items.push({ issued: iso(issued), facility: `${t.airport}/${t.artcc}`, title: `${t.airport} AIRPORT ARRIVAL DELAYS`, effEnd: iso(end + 30 * MIN), text, template: t.id });
      }
    }
    // Daily advisory numbers rise with issue time, with gaps for the advisories a real day also carries.
    items.sort((a, b) => a.issued.localeCompare(b.issued) || a.title.localeCompare(b.title));
    let n = r.int(4, 18);
    for (const it of items) {
      if (it.issued.slice(0, 10) !== date) continue; // an item that would fall on another day is dropped
      out.push(record({ date, n: pad(n, 3), ...it, config }));
      n += r.int(3, 14);
    }
  }
  return out;
}
// Template repetition check: generated texts with every digit masked. Reports the share of the most repeated masked
// text, the number of distinct masked texts and exact duplicates.
function repetition(generated) {
  const masked = new Map();
  for (const a of generated) { const k = a.text.replace(/\d/g, '#'); masked.set(k, (masked.get(k) || 0) + 1); }
  const exact = generated.length - new Set(generated.map(a => a.text)).size;
  const top = Math.max(0, ...masked.values());
  return { records: generated.length, distinct_masked_texts: masked.size, top_masked_share: generated.length ? Number((top / generated.length).toFixed(3)) : 0, exact_duplicates: exact };
}
module.exports = { generate, repetition, missingDays, templates, GENERATOR };
