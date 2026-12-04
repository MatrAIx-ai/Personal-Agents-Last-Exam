'use strict';
// Read-side helpers: the clock cut, lookups, route walking, alert status and Agent-facing shapes.
// No business mutations here.
const {fail, copy, instant, localDate, person, personName, round2} = require('./domain-utils.cjs');

// What exists at the run clock. An alert version exists from its issued_at and a lift from its lifted_at, a trip
// report from its posted_at, a draw record from its drawn_at, a notice from its created_at, and the household's
// lists, plans, permits and lottery applications from the time they were made. Nothing is stored for this: later
// records appear when the clock reaches them. Catalog records (areas, trails, inventory) have no date.
function visible(data, now) {
  const t = instant(now), at = value => instant(value) <= t;
  return {
    ...data,
    alerts: data.alerts.map(a => ({...a, versions: a.versions.filter(v => at(v.issued_at)), lift: a.lift && at(a.lift.lifted_at) ? a.lift : null}))
      .filter(a => a.versions.length),
    reports: data.reports.filter(r => at(r.posted_at)),
    lists: data.lists.filter(l => at(l.created_at)),
    plans: data.plans.filter(p => at(p.created_at)),
    permits: data.permits.filter(p => at(p.created_at)),
    applications: data.applications.filter(a => at(a.submitted_at)),
    draws: data.draws.filter(d => at(d.drawn_at)),
    notices: data.notices.filter(n => at(n.created_at)),
    activity: data.activity.filter(a => at(a.at)),
  };
}

const byId = (list, key) => new Map(list.map(x => [x[key], x]));
function index(data) {
  return {
    areas: byId(data.areas, 'area_id'), junctions: byId(data.junctions, 'junction_id'), segments: byId(data.segments, 'segment_id'),
    trails: byId(data.trails, 'trail_id'), trailheads: byId(data.trailheads, 'trailhead_id'), zones: byId(data.zones, 'zone_id'),
    waterSources: byId(data.water_sources, 'water_source_id'), permitTypes: byId(data.permit_types, 'permit_type_id'),
    rules: byId(data.permit_rules, 'rule_id'), lotteries: byId(data.lotteries, 'lottery_id'), members: byId(data.members, 'member_id'),
    alerts: byId(data.alerts, 'alert_id'), reports: byId(data.reports, 'report_id'), lists: byId(data.lists, 'list_id'),
    plans: byId(data.plans, 'plan_id'), permits: byId(data.permits, 'permit_id'), applications: byId(data.applications, 'application_id'),
    draws: byId(data.draws, 'draw_id'), notices: byId(data.notices, 'notice_id'),
  };
}

function get(map, id, label) {
  const found = map.get(id);
  if (!found) fail('not_found', label + ' ' + id + ' does not exist in Ridgelog.');
  return found;
}

// Walk segments in the order given. Each segment may be hiked in either direction; consecutive segments must
// share a junction. Returns the steps with the junctions as walked, or null when the route does not connect.
// With loop set, the walk must also end where it started.
function walk(idx, segmentIds, {loop = false} = {}) {
  for (const firstReversed of [false, true]) {
    const steps = [];
    let at = null;
    for (const [i, id] of segmentIds.entries()) {
      const s = idx.segments.get(id);
      if (!s) return null;
      let reversed;
      if (i === 0) reversed = firstReversed;
      else if (s.from_junction_id === at) reversed = false;
      else if (s.to_junction_id === at) reversed = true;
      else break;
      const from = reversed ? s.to_junction_id : s.from_junction_id, to = reversed ? s.from_junction_id : s.to_junction_id;
      steps.push({segment: s, from, to, reversed});
      at = to;
    }
    if (steps.length === segmentIds.length && (!loop || steps[steps.length - 1].to === steps[0].from)) return steps;
  }
  return null;
}
// Routes list segments as hiked, so an out-and-back lists each segment out and back and its distance is the plain sum.
const routeMiles = (idx, segmentIds) => round2(segmentIds.reduce((sum, id) => sum + idx.segments.get(id).distance_mi, 0));
// Loops and out-and-backs end where they start.
const returnsToStart = trail => trail.kind !== 'point_to_point';

// ---- Alerts ----
// The current version is the latest one issued by the clock (callers pass a clock-cut alert).
const current = alert => alert.versions[alert.versions.length - 1];
function alertStatus(alert, now) {
  const v = current(alert), t = instant(now);
  if (alert.lift) return 'lifted';
  if (t < instant(v.effective_from)) return 'scheduled';
  if (v.effective_until !== null && t >= instant(v.effective_until)) return 'expired';
  return 'active';
}
// Every type except advisory closes what its current version covers during the effective window. A detour also
// names the segments to use instead (detour.via_segments).
const CLOSING = new Set(['closure', 'detour', 'fire_restriction', 'road']);
const closes = version => CLOSING.has(version.type);
const covers = (version, {segments = [], trailheads = [], zones = []}) =>
  segments.some(id => version.covers.segments.includes(id)) || trailheads.some(id => version.covers.trailheads.includes(id))
  || zones.some(id => version.covers.zones.includes(id));
const newestIssued = (a, b) => instant(current(b).issued_at) - instant(current(a).issued_at) || a.alert_id.localeCompare(b.alert_id);

function alertBrief(alert, now) {
  const v = current(alert);
  return {alert_id: alert.alert_id, version: v.version, type: v.type, status: alertStatus(alert, now), summary: v.summary,
    effective_from: v.effective_from, effective_until: v.effective_until};
}
function alertOut(alert, now, earlier) {
  const out = {alert_id: alert.alert_id, area_id: alert.area_id, status: alertStatus(alert, now), version_count: alert.versions.length,
    lifted_at: alert.lift ? alert.lift.lifted_at : null, lift_summary: alert.lift ? alert.lift.summary : null, current: copy(current(alert))};
  if (earlier) out.earlier_versions = copy(alert.versions.slice(0, -1));
  return out;
}
// Alerts still in force or announced (active or scheduled) touching the given segments, trailheads or zones.
const inForce = (data, now, scope) => data.alerts
  .filter(a => ['active', 'scheduled'].includes(alertStatus(a, now)) && covers(current(a), scope)).sort(newestIssued);
// Closing alerts (every type except advisory) issued by now and not lifted whose current version passes test and
// whose effective window overlaps [from, until) (instants in ms). Callers pass clock-cut data.
const closingAlerts = (data, test, from, until) => data.alerts.filter(a => {
  const v = current(a);
  return !a.lift && closes(v) && test(v) && instant(v.effective_from) < until && (v.effective_until === null || instant(v.effective_until) > from);
}).sort(newestIssued);

// ---- Areas, trails, trailheads ----
function areaClosed(area, now) {
  const today = localDate(now, area.time_zone);
  return area.closures.some(c => c.from_date <= today && today <= c.until_date);
}
function areaSummary(idx, data, area, now) {
  return {area_id: area.area_id, name: area.name, kind: area.kind, agency: area.agency, time_zone: area.time_zone,
    closed: areaClosed(area, now), trail_count: data.trails.filter(t => t.area_id === area.area_id).length};
}
function trailSummary(idx, trail, now) {
  const area = idx.areas.get(trail.area_id);
  return {trail_id: trail.trail_id, area_id: trail.area_id, area_name: area.name, name: trail.name, kind: trail.kind,
    difficulty: trail.difficulty, distance_mi: trail.distance_mi, elevation_gain_ft: trail.elevation_gain_ft,
    high_point_ft: trail.high_point_ft, closed: areaClosed(area, now)};
}
function trailheadClosed(data, now, trailheadId) {
  return data.alerts.some(a => alertStatus(a, now) === 'active' && closes(current(a)) && covers(current(a), {trailheads: [trailheadId]}));
}
function trailheadFields(data, th, now) {
  return {trailhead_id: th.trailhead_id, name: th.name, elevation_ft: th.elevation_ft, access_road: th.access_road,
    road_surface: th.road_surface, parking_spaces: th.parking_spaces, parking_note: th.parking_note,
    road_open: !trailheadClosed(data, now, th.trailhead_id)};
}
const junctionOut = (idx, id) => {const j = idx.junctions.get(id); return {junction_id: j.junction_id, name: j.name, elevation_ft: j.elevation_ft};};

function ruleOut(idx, rule) {
  return {rule_id: rule.rule_id, permit_type_id: rule.permit_type_id, permit_type_name: idx.permitTypes.get(rule.permit_type_id).name,
    applies_to: rule.applies_to, trail_ids: copy(rule.trail_ids), zone_ids: copy(rule.zone_ids), season_from: rule.season_from,
    season_until: rule.season_until, days_of_week: copy(rule.days_of_week), hours: copy(rule.hours), summary: rule.summary};
}

function trailFull(idx, data, trail, now) {
  const steps = walk(idx, trail.segment_ids, {loop: returnsToStart(trail)});
  let mile = 0;
  const segments = steps.map(({segment: s, from, to, reversed}) => {
    const start = mile;
    mile = round2(mile + s.distance_mi);
    return {segment_id: s.segment_id, name: s.name, from_junction: junctionOut(idx, from), to_junction: junctionOut(idx, to),
      distance_mi: s.distance_mi, start_mile: start, end_mile: mile,
      elevation_gain_ft: reversed ? s.elevation_loss_ft : s.elevation_gain_ft, elevation_loss_ft: reversed ? s.elevation_gain_ft : s.elevation_loss_ft,
      high_point_ft: s.high_point_ft, aspect: s.aspect, description: s.description};
  });
  const routeJunctions = [steps[0].from, ...steps.map(s => s.to)];
  const top = routeJunctions.map(id => idx.junctions.get(id)).find(j => j.elevation_ft === trail.high_point_ft);
  // Water sources are placed on the first pass over their segment (the way out on an out-and-back).
  const startMile = new Map();
  for (const s of segments) if (!startMile.has(s.segment_id)) startMile.set(s.segment_id, s.start_mile);
  const water = data.water_sources.filter(w => startMile.has(w.segment_id)).map(w => {
    const step = steps.find(s => s.segment.segment_id === w.segment_id);
    const along = step.reversed ? step.segment.distance_mi - w.at_mile : w.at_mile;
    return {water_source_id: w.water_source_id, name: w.name, segment_id: w.segment_id, mile: round2(startMile.get(w.segment_id) + along),
      kind: w.kind, reliability: w.reliability};
  }).sort((a, b) => a.mile - b.mile || a.water_source_id.localeCompare(b.water_source_id));
  return {
    ...trailSummary(idx, trail, now), description: trail.description, opened_on: trail.opened_on,
    high_point_junction: top ? {junction_id: top.junction_id, name: top.name} : null, segments,
    trailheads: trail.trailhead_ids.map(id => trailheadFields(data, idx.trailheads.get(id), now)),
    water_sources: water,
    permit_rules: data.permit_rules.filter(r => r.trail_ids.includes(trail.trail_id)).map(r => ruleOut(idx, r)),
    alerts: inForce(data, now, {segments: trail.segment_ids, trailheads: trail.trailhead_ids}).map(a => alertBrief(a, now)),
  };
}

// ---- Trip reports ----
function reportOut(ctx, idx, data, report, now) {
  const trail = idx.trails.get(report.trail_id), member = report.author_member_id ? idx.members.get(report.author_member_id) : null;
  return {
    report_id: report.report_id, trail_id: report.trail_id, trail_name: trail.name, area_id: trail.area_id,
    author: {member_id: report.author_member_id, person_id: report.author_person_id,
      display_name: member ? member.display_name : personName(ctx, report.author_person_id),
      household: report.author_person_id !== null && data.household_person_ids.includes(report.author_person_id)},
    own: report.author_person_id === data.owner_person_id,
    // The stored report is as of the dataset clock; an edit dated after the run clock is not shown as having happened.
    hiked_on: report.hiked_on, posted_at: report.posted_at,
    edited_at: report.edited_at !== null && instant(report.edited_at) <= instant(now) ? report.edited_at : null,
    text: report.text, rating: report.rating,
    segments: report.segments.map(s => ({segment_id: s.segment_id, segment_name: idx.segments.get(s.segment_id).name, tags: copy(s.tags), note: s.note})),
    version: report.version,
  };
}

// Case- and accent-insensitive word-start matching, as in the other PALE Apps.
const fold = value => String(value).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const words = value => fold(value).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const matches = (query, fields) => {
  const terms = words(query || ''), haystack = words(fields.join(' '));
  return terms.every(term => haystack.some(word => word.startsWith(term)));
};

module.exports = {
  visible, index, get, walk, routeMiles, returnsToStart, current, alertStatus, closes, covers, newestIssued, alertBrief, alertOut, inForce, closingAlerts,
  areaClosed, areaSummary, trailSummary, trailheadFields, trailFull, ruleOut, reportOut, matches, person, junctionOut,
};
