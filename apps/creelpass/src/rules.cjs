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
const openOn = (rule, date) => rule.open_periods.some(p => p.from <= date && date <= p.to && (!p.days_of_week || p.days_of_week.includes(t.weekday(date))));
// A water's own rows replace the statewide rows for the species they name. Among
// them, a row whose season includes the date wins; otherwise the most specific row
// says the water is closed that day.
function pamphletRule(data, w, species, date) {
  const edition = editionFor(data, date);
  if (!edition) return {edition: null, rule: null};
  const match = r => r.edition === edition.edition && covers(r.target, species);
  let rows = data.pamphlet_rules.filter(r => match(r) && r.water_id === w.water_id);
  if (!rows.length) rows = data.pamphlet_rules.filter(r => match(r) && r.water_id === null && r.default_for === w.kind);
  const order = (a, b) => specificity(b.target) - specificity(a.target) || a.rule_id.localeCompare(b.rule_id);
  const open = rows.filter(r => openOn(r, date)).sort(order);
  return {edition, rule: open[0] || rows.sort(order)[0] || null};
}
function inEffect(data, waterId, species, instant, now) {
  const w = water(data, waterId);
  if (!SPECIES[species]) fail('invalid_arguments', 'Unknown species ' + species + '.');
  const date = t.localDate(instant);
  inWindow(data, date);
  const {edition, rule} = pamphletRule(data, w, species, date);
  const out = {water_id: w.water_id, water_name: w.name, species, species_name: SPECIES[species].name, at: instant, date,
    status: 'unknown', retain: false, daily_limit: null, min_size_in: null, marked_only: false, gear: null,
    notes: [], sources: [], basis: ['R9']};
  if (rule) {
    const open = openOn(rule, date);
    Object.assign(out, {status: open ? 'open' : 'closed', retain: open && rule.retain !== false, daily_limit: rule.daily_limit,
      min_size_in: rule.min_size_in, marked_only: !!rule.marked_only, gear: rule.gear});
    if (rule.notes) out.notes.push(rule.notes);
    out.sources.push({kind: 'pamphlet', rule_id: rule.rule_id, edition: rule.edition, season_text: rule.season_text,
      page: rule.page || null, water_specific: rule.water_id !== null});
    // "Statewide min. size/daily limit": the water sets the season, the statewide row the limits.
    if (rule.limits_from_statewide) {
      const base = data.pamphlet_rules.filter(r => r.edition === rule.edition && r.water_id === null && r.default_for === w.kind && covers(r.target, species))
        .sort((a, b) => specificity(b.target) - specificity(a.target))[0];
      if (base) {
        Object.assign(out, {daily_limit: base.daily_limit, min_size_in: base.min_size_in, marked_only: out.marked_only || !!base.marked_only});
        if (base.notes) out.notes.push(base.notes);
        out.sources.push({kind: 'pamphlet', rule_id: base.rule_id, edition: base.edition, season_text: base.season_text, page: base.page || null, water_specific: false});
      }
    }
  } else {
    out.notes.push(edition ? 'No pamphlet rule is encoded for this water and species in the ' + edition.edition + ' edition.'
      : 'No pamphlet edition covers this date.');
  }
  // A rule limited to some weekdays (for example a Thursday-Monday crab opening) applies only on those days.
  const dow = t.weekday(date);
  const emergency = data.emergency_rules
    .filter(r => visible(r, now) && appliesTo(r, w) && r.species.some(s => covers(s, species)) && stateAt(r, instant, now) === 'in_effect' &&
      (!r.params?.days_of_week || r.params.days_of_week.includes(dow)))
    .sort((a, b) => t.ms(a.effective_from) - t.ms(b.effective_from) || t.ms(a.published_at) - t.ms(b.published_at));
  for (const r of emergency) {
    const p = r.params || {};
    if (r.action === 'close') Object.assign(out, {status: 'closed', retain: false});
    else if (r.action === 'open') Object.assign(out, {status: 'open', retain: p.retain !== false});
    else if (r.action === 'retention_change') {
      if ('retain' in p) out.retain = out.status === 'open' && p.retain;
      if ('marked_only' in p) out.marked_only = p.marked_only;
    } else if (r.action === 'limit_change') {
      for (const k of ['daily_limit', 'min_size_in', 'marked_only']) if (k in p) out[k] = p[k];
    } else if (r.action === 'gear_change') out.gear = p.gear ?? out.gear;
    out.sources.push({kind: 'emergency', rule_id: r.rule_id, order_no: r.order_no, action: r.action, source: r.source,
      effective_from: r.effective_from, effective_until: endOf(r, now), summary: r.summary});
  }
  if (out.status !== 'open') out.retain = false;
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
module.exports = {openOn, inEffect, changes, changeView, endOf, stateAt, appliesTo, visible, editionFor, pamphletRule, inWindow};
