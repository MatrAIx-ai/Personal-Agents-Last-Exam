'use strict';
// Consistency checks for a Ridgelog seed, written independently of dev/build-dataset.cjs. Run by the generator before
// it writes data/evaluation/ and by tests/business.test.cjs on the delivered files. Each problem is one line of text.
const TZ = 'America/Los_Angeles';
const dayFmt = new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'});
const localDate = iso => dayFmt.format(new Date(Date.parse(iso)));
const ms = Date.parse;
const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const inSeason = (from, until, date) => {const md = date.slice(5); return from <= until ? md >= from && md <= until : md >= from || md <= until;};
const WD = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const CLOSING = new Set(['closure', 'detour', 'fire_restriction', 'road']);
const COMMITTED = new Set(['confirmed', 'modified', 'affected']);
const unitsOf = p => p.slot_id !== null ? [[p.permit_type_id, p.entry_date, '', p.slot_id].join('|')]
  : Array.from({length: p.nights}, (_, i) => [p.permit_type_id, addDays(p.entry_date, i), p.zone_id, ''].join('|'));
const rowKey = r => [r.permit_type_id, r.date, r.zone_id ?? '', r.slot_id ?? ''].join('|');

// Word 5-gram sets and the pairs of report texts that share most of them (an inverted index keeps it fast).
function shingles(text) {
  const w = text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean), s = new Set();
  for (let i = 0; i + 5 <= w.length; i++) s.add(w.slice(i, i + 5).join(' '));
  return s;
}
function textOverlap(reports, threshold = 0.8) {
  const byText = new Map();
  for (const r of reports) byText.set(r.text, [...(byText.get(r.text) ?? []), r.report_id]);
  const identical = [...byText.values()].filter(ids => ids.length > 1);
  const sets = reports.map(r => shingles(r.text)), index = new Map();
  sets.forEach((s, i) => {for (const g of s) index.set(g, [...(index.get(g) ?? []), i]);});
  let max = 0, maxPair = null;
  const near = [];
  for (let i = 0; i < sets.length; i++) {
    const shared = new Map();
    for (const g of sets[i]) for (const j of index.get(g)) if (j > i) shared.set(j, (shared.get(j) ?? 0) + 1);
    for (const [j, inter] of shared) {
      const sim = inter / (sets[i].size + sets[j].size - inter);
      if (sim > max) {max = sim; maxPair = [reports[i].report_id, reports[j].report_id];}
      if (sim >= threshold) near.push([reports[i].report_id, reports[j].report_id, Math.round(sim * 1000) / 1000]);
    }
  }
  return {identical, near, max: Math.round(max * 1000) / 1000, max_pair: maxPair};
}

// The closing alert versions in force at noon (local) on a date, as sets of covered segments, trailheads and zones.
const hourFmt = new Intl.DateTimeFormat('en-US', {timeZone: TZ, hourCycle: 'h23', hour: '2-digit'});
// Noon in Los Angeles on a date (PDT or PST).
const laNoon = date => ['-07:00', '-08:00'].map(off => ms(date + 'T12:00:00' + off)).find(t => Number(hourFmt.format(new Date(t))) === 12);
function closingAt(alerts, date) {
  const noon = laNoon(date);
  const out = {segments: new Set(), trailheads: new Set(), zones: new Set(), ids: new Map()};
  for (const a of alerts) {
    if (a.lift && ms(a.lift.lifted_at) <= noon) continue;
    const v = [...a.versions].reverse().find(x => ms(x.issued_at) <= noon);
    if (!v || !CLOSING.has(v.type) || ms(v.effective_from) > noon || (v.effective_until && ms(v.effective_until) <= noon)) continue;
    for (const k of ['segments', 'trailheads', 'zones']) for (const id of v.covers[k]) {out[k].add(id); out.ids.set(k + id, a.alert_id);}
  }
  return out;
}

function consistency(seed, {clock, window = ['2025-01-01', '2026-12-31']} = {}) {
  const problems = [], p = m => problems.push(m), clockMs = ms(clock);
  const junction = new Map(seed.junctions.map(j => [j.junction_id, j])), seg = new Map(seed.segments.map(s => [s.segment_id, s]));
  const th = new Set(seed.trailheads.map(t => t.trailhead_id)), zone = new Map(seed.zones.map(z => [z.zone_id, z]));
  const types = new Map(seed.permit_types.map(t => [t.permit_type_id, t]));
  // Segments connect two existing junctions; trails connect end to end and their distance is the sum.
  for (const s of seed.segments) {
    if (!junction.has(s.from_junction_id) || !junction.has(s.to_junction_id) || s.from_junction_id === s.to_junction_id) p(`segment ${s.segment_id} does not join two junctions`);
  }
  for (const t of seed.trails) {
    let at = null, ok = true;
    t.segment_ids.forEach((id, i) => {
      const s = seg.get(id);
      if (!s) {ok = false; return;}
      if (i === 0) {
        const next = seg.get(t.segment_ids[1]);
        at = next && t.segment_ids[1] !== id && [next.from_junction_id, next.to_junction_id].includes(s.from_junction_id) ? s.from_junction_id : s.to_junction_id;
      } else if (s.from_junction_id === at) at = s.to_junction_id;
      else if (s.to_junction_id === at) at = s.from_junction_id;
      else ok = false;
    });
    if (!ok) p(`trail ${t.trail_id} segments do not connect end to end`);
    const sum = Math.round(t.segment_ids.reduce((n, id) => n + (seg.get(id)?.distance_mi ?? 0), 0) * 100) / 100;
    if (Math.round(t.distance_mi * 100) / 100 !== sum) p(`trail ${t.trail_id} distance ${t.distance_mi} is not the sum of its segments (${sum})`);
  }
  // Reports: posted on or after the day hiked, inside the window; never on a segment closed that day.
  for (const r of seed.reports) {
    if (localDate(r.posted_at) < r.hiked_on) p(`report ${r.report_id} posted before ${r.hiked_on}`);
    if (r.hiked_on < window[0] || localDate(r.posted_at) > window[1]) p(`report ${r.report_id} is outside the window`);
    const closed = closingAt(seed.alerts, r.hiked_on), t = seed.trails.find(x => x.trail_id === r.trail_id);
    for (const s of r.segments) if (closed.segments.has(s.segment_id)) p(`report ${r.report_id} describes ${s.segment_id}, closed by ${closed.ids.get('segments' + s.segment_id)} on ${r.hiked_on}`);
    for (const id of t.trailhead_ids.slice(0, 1)) if (closed.trailheads.has(id)) p(`report ${r.report_id} starts at ${id}, closed by ${closed.ids.get('trailheads' + id)} on ${r.hiked_on}`);
  }
  // Alerts cover existing records; a version after the clock never closes permit places in season (nothing would mark
  // a permit affected, since only alert.publish events do that).
  for (const a of seed.alerts) {
    for (const v of a.versions) {
      for (const id of v.covers.segments) if (!seg.has(id)) p(`alert ${a.alert_id} covers unknown segment ${id}`);
      for (const id of v.covers.trailheads) if (!th.has(id)) p(`alert ${a.alert_id} covers unknown trailhead ${id}`);
      for (const id of v.covers.zones) if (!zone.has(id)) p(`alert ${a.alert_id} covers unknown zone ${id}`);
      for (const id of v.detour?.via_segments ?? []) if (!seg.has(id)) p(`alert ${a.alert_id} detours over unknown segment ${id}`);
      if (localDate(v.issued_at) > window[1]) p(`alert ${a.alert_id} version ${v.version} is issued after the window`);
      if (ms(v.issued_at) > clockMs && CLOSING.has(v.type)) {
        for (const row of seed.inventory) {
          const type = types.get(row.permit_type_id), t0 = ms(row.date + 'T00:00:00-07:00'), t1 = t0 + 86400000;
          if (ms(v.effective_from) >= t1 || (v.effective_until && ms(v.effective_until) <= t0)) continue;
          const hit = row.zone_id ? v.covers.zones.includes(row.zone_id) || zone.get(row.zone_id).trailhead_ids.every(id => v.covers.trailheads.includes(id))
            : type.trail_ids.some(id => seed.trails.find(t => t.trail_id === id).segment_ids.some(s => v.covers.segments.includes(s))) || type.trailhead_ids.some(id => v.covers.trailheads.includes(id));
          if (hit) {p(`alert ${a.alert_id} version ${v.version} (after the clock) closes ${rowKey(row)}`); break;}
        }
      }
    }
  }
  // Inventory: in season (and on rule days for day use), one quota per zone or slot, and never below zero.
  const places = new Map(), quotas = new Map();
  for (const x of seed.permits) if (x.account_id === seed.account_id && COMMITTED.has(x.status)) for (const k of unitsOf(x)) places.set(k, (places.get(k) ?? 0) + x.group_size);
  for (const row of seed.inventory) {
    const type = types.get(row.permit_type_id), rule = seed.permit_rules.find(r => r.permit_type_id === row.permit_type_id), key = rowKey(row);
    if (!inSeason(type.season_from, type.season_until, row.date)) p(`inventory ${key} is out of season`);
    if (type.kind === 'day_use' && rule && !rule.days_of_week.includes(WD[new Date(row.date + 'T12:00:00Z').getUTCDay()])) p(`inventory ${key} is on a day the rule does not cover`);
    if (row.booked_by_others < 0 || row.booked_by_others + (places.get(key) ?? 0) > row.quota) p(`inventory ${key} goes below zero`);
    const unit = row.zone_id ?? row.permit_type_id + row.slot_id;
    if (quotas.has(unit) && quotas.get(unit) !== row.quota) p(`inventory quota for ${unit} changes on ${row.date}`);
    quotas.set(unit, row.quota);
  }
  // Household records end at the clock, and so do every time they carry.
  const after = (label, v) => {if (v !== null && v !== undefined && ms(v) > clockMs) p(`${label} is dated after the clock (${v})`);};
  for (const l of seed.lists) {after('list ' + l.list_id, l.created_at); after('list ' + l.list_id + ' update', l.updated_at);}
  for (const x of seed.plans) {after('plan ' + x.plan_id, x.created_at); after('plan ' + x.plan_id + ' update', x.updated_at); after('plan ' + x.plan_id + ' cancel', x.cancelled_at);}
  for (const x of seed.permits.filter(x => x.account_id === seed.account_id)) {
    for (const k of ['created_at', 'confirmed_at', 'released_at', 'cancelled_at']) after('permit ' + x.permit_id + ' ' + k, x[k]);
    for (const c of x.changes) after('permit ' + x.permit_id + ' change', c.changed_at);
  }
  for (const a of seed.applications) {after('application ' + a.application_id, a.submitted_at); after('application ' + a.application_id + ' withdrawal', a.withdrawn_at);
    if (a.award) after('application ' + a.application_id + ' response', a.award.responded_at);}
  for (const d of seed.draws) after('draw ' + d.draw_id, d.drawn_at);
  for (const n of seed.notices) after('notice ' + n.notice_id, n.created_at);
  for (const r of seed.reports.filter(r => r.author_person_id !== null)) after('household report ' + r.report_id, r.posted_at);
  // At the clock, a committed own permit is affected exactly when a closing alert covers its places during its window.
  const atClock = localDate(clock);
  for (const x of seed.permits.filter(x => x.account_id === seed.account_id && COMMITTED.has(x.status))) {
    const end = x.slot_id ? x.entry_date : addDays(x.entry_date, x.nights);
    if (end < atClock) continue;
    for (const id of x.affected_by) {
      const a = seed.alerts.find(y => y.alert_id === id), v = a && [...a.versions].reverse().find(y => ms(y.issued_at) <= clockMs);
      if (!v || !CLOSING.has(v.type) || (a.lift && ms(a.lift.lifted_at) <= clockMs)) p(`permit ${x.permit_id} is affected by ${id}, which does not close anything at the clock`);
    }
    if (x.status === 'affected' && !x.affected_by.length) p(`permit ${x.permit_id} is affected by no alert`);
  }
  // The example events still apply: none of their IDs exist, and the Mill Creek alert is as the fixture has it.
  if (seed.alerts.some(a => a.alert_id === 'al-hollis-fire')) p('alert al-hollis-fire exists (an example event adds it)');
  if (seed.reports.some(r => r.report_id === 'rpt-larkspur-kai-0716')) p('report rpt-larkspur-kai-0716 exists (an example event adds it)');
  if (seed.draws.some(d => d.lottery_id === 'lot-larkspur-lakes-0905')) p('the Labor Day 2026 lottery is drawn (an example event draws it)');
  const mill = seed.alerts.find(a => a.alert_id === 'al-millcreek-bridge');
  if (!mill || mill.versions.length !== 1 || mill.lift) p('al-millcreek-bridge must keep only version 1, with no lift (example events add the rest)');
  // Report texts: no two identical, and no pair sharing 80% or more of their word 5-grams.
  const overlap = textOverlap(seed.reports);
  for (const ids of overlap.identical) p(`identical report texts: ${ids.join(', ')}`);
  for (const [a, b, sim] of overlap.near) p(`near-duplicate report texts ${a} and ${b} (5-gram Jaccard ${sim})`);
  return problems;
}

module.exports = {consistency, textOverlap, closingAt, localDate, laNoon};
