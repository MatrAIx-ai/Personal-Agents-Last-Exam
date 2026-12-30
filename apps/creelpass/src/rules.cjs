'use strict';
// Rule base evaluated by date (W1, R9). Pamphlet rules give the permanent rule for
// a water, species and edition; emergency rules override them from their effective
// time. An emergency rule is visible from its published_at; reads never show one
// earlier, and in_effect applies it only at or after effective_from.
const t = require('./time.cjs');
const {SPECIES, covers, specificity} = require('./catalog.cjs');
const {fail, water} = require('./common.cjs');
function inWindow(data, date) {
  if (date < data.window.from || date > data.window.to) {
    fail('out_of_range', 'Creelpass holds rules for ' + data.window.from + ' to ' + data.window.to + '; ' + date + ' is outside that window.');
  }
}
const visible = (rule, now) => t.notAfter(rule.published_at, now);
// The end of an emergency rule as known at `now`: its stated end, or a rescission
// that has already been published.
function endOf(rule, now) {
  let end = rule.effective_until;
  if (rule.rescinded && t.notAfter(rule.rescinded.published_at, now)) {
    if (!end || t.before(rule.rescinded.effective_at, end)) end = rule.rescinded.effective_at;
  }
  return end;
}
function stateAt(rule, instant, now) {
  if (t.before(instant, rule.effective_from)) return 'upcoming';
  const end = endOf(rule, now);
  return end && !t.before(instant, end) ? 'ended' : 'in_effect';
}
const appliesTo = (rule, w) => rule.waters.includes(w.water_id) || (w.parent_id && rule.waters.includes(w.parent_id));
const editionFor = (data, date) => data.editions.find(e => e.in_force_from <= date && date <= e.in_force_until) || null;
// An emergency rule may hold only at some times inside its dates: listed weekdays
// ("Thursdays through Mondays"), listed dates ("open April 30; May 1, 3, 7"), odd or
// even days of the month, or a weekly window ("12:01 a.m. Friday through 11:59 a.m. Monday").
function onDay(p, instant) {
  const {date, time} = t.parts(instant), dow = t.weekday(date);
  if (p.days_of_week && !p.days_of_week.includes(dow)) return false;
  if (p.dates && !p.dates.includes(date)) return false;
  if (p.day_parity && (Number(date.slice(8)) % 2 === 1 ? 'odd' : 'even') !== p.day_parity) return false;
  if (p.weekly) {
    const min = x => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
    const now = dow * 1440 + min(time), from = p.weekly.from_day * 1440 + min(p.weekly.from_time), to = p.weekly.to_day * 1440 + min(p.weekly.to_time) + 1;
    if (from <= to ? !(now >= from && now < to) : !(now >= from || now < to)) return false;
  }
  return true;
}
const restricted = p => !!(p.days_of_week || p.dates || p.day_parity || p.weekly);
// A pamphlet season holds from its first to its last day, on its weekdays or days of
// the month when it names them, and until `to_time` on its last day ("Aug. 4 (12:00 p.m.)").
const inPeriod = (p, instant) => {
  const {date, time} = t.parts(instant);
  return p.from <= date && date <= p.to && onDay(p, instant) && !(p.to_time && date === p.to && time >= p.to_time);
};
const openOn = (rule, instant) => rule.open_periods.some(p => inPeriod(p, instant.length === 10 ? t.at(instant, '12:00') : instant));
const ORDER = (a, b) => specificity(b.target) - specificity(a.target) || a.rule_id.localeCompare(b.rule_id);
// Among rows for one place, a row whose season includes the time wins; otherwise the
// most specific row says the place is closed then.
const pick = (rows, instant) => rows.filter(r => openOn(r, instant)).sort(ORDER)[0] || rows.slice().sort(ORDER)[0] || null;
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
// A water's own rows replace the statewide rows for the species they name. Rows that
// name a part of the water (`part`: a marine zone, a division of an area, a river reach)
// hold only there; the rest of the water keeps the water's own rows, or the statewide rows.
function pamphletRule(data, w, species, instant) {
  const edition = editionFor(data, t.localDate(instant));
  if (!edition) return {edition: null, rule: null, parts: [], own: false};
  const match = r => r.edition === edition.edition && covers(r.target, species);
  const own = data.pamphlet_rules.filter(r => match(r) && r.water_id === w.water_id);
  let main = own.filter(r => !r.part);
  const mainOwn = main.length > 0;
  if (!main.length) main = data.pamphlet_rules.filter(r => match(r) && r.water_id === null && r.default_for === w.kind);
  const names = [...new Map(own.filter(r => r.part).map(r => [r.part.toLowerCase(), r.part])).values()];
  return {edition, rule: pick(main, instant), own: mainOwn, parts: names.map(part => ({part, rule: pick(own.filter(r => r.part && same(r.part, part)), instant)}))};
}
const FIELDS = ['status', 'retain', 'daily_limit', 'min_size_in', 'marked_only'];
// Two places answer differently when their status differs or, both open, their limits do.
const differs = (a, b) => a.status !== b.status || (a.status === 'open' && FIELDS.some(k => a[k] !== b[k]));
// A division splits the water (a river reach, "Waters north of Ayock Point"); a zone is a
// small place inside it (a pier, a bay, a preserve) that WDFW lists as an exception.
const isDivision = (w, part) => w.kind === 'river' || /^(?:waters |the portion )?(?:north|south|east|west)\b/i.test(part);
function slice(data, w, species, instant, edition, rule, part) {
  const out = {part, status: 'unknown', retain: false, daily_limit: null, min_size_in: null, marked_only: false, gear: null, notes: [], sources: []};
  if (rule) {
    // Seasons that WDFW announces (Puget Sound crab, halibut): the pamphlet gives the
    // limits, and the season is known only from an order or a stated closure.
    const open = !rule.seasons_by_order && openOn(rule, instant);
    const closed = rule.seasons_by_order ? (rule.closed_periods || []).some(p => inPeriod(p, instant)) : !open;
    Object.assign(out, {status: open ? 'open' : closed ? 'closed' : 'unknown', retain: open && rule.retain !== false, daily_limit: rule.daily_limit,
      min_size_in: rule.min_size_in, marked_only: !!rule.marked_only, gear: rule.gear});
    if (rule.notes) out.notes.push(rule.notes);
    out.sources.push({kind: 'pamphlet', rule_id: rule.rule_id, edition: rule.edition, season_text: rule.season_text,
      page: rule.page || null, water_specific: rule.water_id !== null, part: rule.part || null});
    // "Statewide min. size/daily limit": the water sets the season, the statewide row the limits.
    if (rule.limits_from_statewide) {
      const base = data.pamphlet_rules.filter(r => r.edition === rule.edition && r.water_id === null && r.default_for === w.kind && covers(r.target, species))
        .sort(ORDER)[0];
      if (base) {
        Object.assign(out, {daily_limit: base.daily_limit, min_size_in: base.min_size_in, marked_only: out.marked_only || !!base.marked_only});
        if (base.notes) out.notes.push(base.notes);
        out.sources.push({kind: 'pamphlet', rule_id: base.rule_id, edition: base.edition, season_text: base.season_text, page: base.page || null, water_specific: false, part: null});
      }
    }
  } else if (!part) {
    out.notes.push(edition ? 'No pamphlet rule is encoded for this water and species in the ' + edition.edition + ' edition.'
      : 'No pamphlet edition covers this date.');
  }
  return out;
}
// Apply one emergency rule to a slice. An "open" limited to some days closes the
// other days inside its dates; any other limited rule holds only on its days.
function applyEmergency(out, r, instant, now) {
  const p = r.params || {}, today = onDay(p, instant);
  let action = r.action;
  if (!today) { if (action !== 'open' || !restricted(p)) return; action = 'close'; }
  if (action === 'close') Object.assign(out, {status: 'closed', retain: false});
  else if (action === 'open') {
    Object.assign(out, {status: 'open', retain: p.retain !== false});
    // An opening that states its own limits replaces the pamphlet's.
    for (const k of ['daily_limit', 'min_size_in', 'marked_only']) if (k in p) out[k] = p[k];
  } else if (action === 'retention_change') {
    if ('retain' in p) out.retain = out.status === 'open' && p.retain;
    if ('marked_only' in p) out.marked_only = p.marked_only;
    if ('daily_limit' in p) out.daily_limit = p.daily_limit;
  } else if (action === 'limit_change') {
    for (const k of ['daily_limit', 'min_size_in', 'marked_only']) if (k in p) out[k] = p[k];
  } else if (action === 'gear_change') out.gear = p.gear ?? out.gear;
  out.sources.push({kind: 'emergency', rule_id: r.rule_id, order_no: r.order_no, action: r.action, source: r.source,
    effective_from: r.effective_from, effective_until: endOf(r, now), summary: r.summary, part: p.part || null,
    applied: action === r.action ? r.action : 'close (not an open day)'});
}
// Emergency rules apply in order of their effective time, then filing, then their
// place in the order: rule IDs number an order's items, and its opening clause is item 0.
const byEffect = (a, b) => t.ms(a.effective_from) - t.ms(b.effective_from) || t.ms(a.published_at) - t.ms(b.published_at) ||
  a.rule_id.localeCompare(b.rule_id, 'en', {numeric: true});
const view = s => ({part: s.part, kind: s.kind, status: s.status, retain: s.retain, daily_limit: s.daily_limit, min_size_in: s.min_size_in,
  marked_only: s.marked_only, gear: s.gear, notes: s.notes, sources: s.sources});
const brief = s => s.part + ': ' + (s.status === 'open' && !s.retain ? 'open, release' : s.status);
function inEffect(data, waterId, species, instant, now) {
  const w = water(data, waterId);
  if (!SPECIES[species]) fail('invalid_arguments', 'Unknown species ' + species + '.');
  const date = t.localDate(instant);
  inWindow(data, date);
  const {edition, rule, parts, own} = pamphletRule(data, w, species, instant);
  const main = slice(data, w, species, instant, edition, rule, null);
  const others = parts.map(x => slice(data, w, species, instant, edition, x.rule, x.part));
  const emergency = data.emergency_rules
    .filter(r => visible(r, now) && appliesTo(r, w) && r.species.some(s => covers(s, species)) && stateAt(r, instant, now) === 'in_effect')
    .sort(byEffect);
  // A part first named by an order starts from the rest of the water's state there.
  const partOf = name => {
    let s = others.find(x => same(x.part, name));
    if (!s) { s = {...structuredClone(main), part: name}; others.push(s); }
    return s;
  };
  for (const r of emergency) {
    const p = r.params || {};
    if (p.part) { applyEmergency(partOf(p.part), r, instant, now); continue; }
    // "Area 10, except year-round piers": the named parts keep their rules.
    const kept = (p.except || []).map(partOf);
    for (const s of [main, ...others]) if (!kept.includes(s)) applyEmergency(s, r, instant, now);
  }
  for (const s of [main, ...others]) { if (s.status !== 'open') s.retain = false; s.kind = isDivision(w, s.part) ? 'division' : 'zone'; }
  // A water divided entirely into parts (Marine Area 6, Marine Area 12, a river by reach)
  // has no rest of its own: its answer comes from the divisions.
  const divisions = others.filter(s => s.kind === 'division');
  // A river's reaches need not cover it all: reaches not listed follow the statewide rules.
  const whole = !own && divisions.length > 0 && w.kind !== 'river' ? divisions : [main, ...divisions];
  const lead = whole[0];
  const out = {water_id: w.water_id, water_name: w.name, species, species_name: SPECIES[species].name, at: instant, date,
    status: lead.status, retain: lead.retain, daily_limit: lead.daily_limit, min_size_in: lead.min_size_in, marked_only: lead.marked_only,
    gear: lead.gear, notes: lead.notes.slice(), sources: lead.sources.slice(), basis: ['R9'], parts: [], exceptions: []};
  const rest = {...main, part: w.kind === 'river' ? 'Reaches not listed separately' : 'Rest of ' + w.name, kind: 'rest'};
  out.parts = [...(whole.includes(main) ? [rest] : []), ...others].map(view);
  // Divisions that disagree: the answer varies within the water.
  if (whole.some(s => differs(s, lead))) {
    const listed = whole.map(s => s === main ? rest : s);
    Object.assign(out, {status: 'varies', retain: false, daily_limit: null, min_size_in: null, marked_only: false, gear: null,
      notes: ['The rules differ within ' + w.name + ': ' + listed.map(brief).join('; ') + '.']});
    out.sources = [...new Map(listed.flatMap(s => s.sources).map(s => [s.rule_id, s])).values()];
  }
  // Zones with their own rule are listed as exceptions to the answer.
  out.exceptions = others.filter(s => s.kind === 'zone' && differs(s, lead)).map(s => ({part: s.part, status: s.status, retain: s.retain,
    daily_limit: s.status === 'open' ? s.daily_limit : null}));
  if (out.exceptions.length && out.status !== 'varies') out.notes.push('Except: ' + out.exceptions.map(brief).join('; ') + '.');
  // No limit is stated when the App does not know the rule.
  if (out.status === 'unknown' || out.status === 'varies') Object.assign(out, {daily_limit: null, min_size_in: null});
  return out;
}
function changeView(r, now) {
  const end = endOf(r, now);
  return {rule_id: r.rule_id, order_no: r.order_no, source: r.source, published_at: r.published_at,
    effective_from: r.effective_from, effective_until: end, status: stateAt(r, now, now), waters: r.waters.slice(),
    species: r.species.slice(), action: r.action, params: structuredClone(r.params || {}), summary: r.summary,
    reason: r.reason || null, rescinded: r.rescinded && t.notAfter(r.rescinded.published_at, now) ? structuredClone(r.rescinded) : null,
    citation: r.citation || null};
}
function changes(data, now, args = {}) {
  let rows = data.emergency_rules.filter(r => visible(r, now));
  if (args.rule_id) {
    rows = rows.filter(r => r.rule_id === args.rule_id);
    if (!rows.length) fail('not_found', 'Rule change ' + args.rule_id + ' is not published in this account.');
  }
  if (args.order_no) {
    rows = rows.filter(r => r.order_no === args.order_no);
    if (!rows.length) fail('not_found', args.order_no + ' is not published in this account.');
  }
  if (args.water_id) {
    const w = water(data, args.water_id);
    rows = rows.filter(r => appliesTo(r, w));
  }
  if (args.species) rows = rows.filter(r => r.species.some(s => covers(s, args.species) || covers(args.species, s)));
  if (args.published_from) rows = rows.filter(r => t.localDate(r.published_at) >= args.published_from);
  if (args.published_to) rows = rows.filter(r => t.localDate(r.published_at) <= args.published_to);
  let views = rows.map(r => changeView(r, now));
  if (args.status) views = views.filter(v => v.status === args.status);
  views.sort((a, b) => t.ms(b.published_at) - t.ms(a.published_at) || a.rule_id.localeCompare(b.rule_id));
  return views;
}
module.exports = {openOn, onDay, inEffect, changes, changeView, endOf, stateAt, appliesTo, visible, editionFor, pamphletRule, inWindow};
