'use strict';
// Agent business tools. Every tool sees only what exists at the run clock (catalog.visible): a record dated later
// is absent from lists, counts and search, and not_found by ID. The acting person is the bound account holder
// (data.owner_person_id); no tool takes a person as the actor.
const {fail, copy, instant, localDate, validDate, newId, person} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {checkReportDates} = require('./model.cjs');

const HOLD_MINUTES = 15, CHANGE_WINDOW_DAYS = 2;
const byName = (a, b) => a.name.localeCompare(b.name) || Object.values(a)[0].localeCompare(Object.values(b)[0]);
const page = (list, limit, fallback) => ({total: list.length, items: list.slice(0, limit ?? fallback)});

// ---- W1 areas and trails ----
function areasSearch(ctx, data, args, idx, now) {
  const found = data.areas.filter(a => (args.kind === undefined || a.kind === args.kind) && c.matches(args.query, [a.name, a.agency, a.description]))
    .sort(byName);
  const {total, items} = page(found, args.limit, 20);
  return {total, areas: items.map(a => c.areaSummary(idx, data, a, now))};
}

function areasGet(ctx, data, args, idx, now) {
  const area = c.get(idx.areas, args.area_id, 'Area'), mine = x => x.area_id === area.area_id;
  return {area: {
    ...c.areaSummary(idx, data, area, now), description: area.description, closures: copy(area.closures),
    trails: data.trails.filter(mine).sort(byName).map(t => c.trailSummary(idx, t, now)),
    trailheads: data.trailheads.filter(mine).sort(byName).map(t => ({trailhead_id: t.trailhead_id, name: t.name})),
    zones: data.zones.filter(mine).sort(byName).map(z => ({zone_id: z.zone_id, name: z.name, party_cap: z.party_cap, trailhead_ids: copy(z.trailhead_ids)})),
    alert_ids: data.alerts.filter(a => mine(a) && ['active', 'scheduled'].includes(c.alertStatus(a, now))).sort(c.newestIssued).map(a => a.alert_id),
  }};
}

function trailsSearch(ctx, data, args, idx, now) {
  if (args.area_id !== undefined) c.get(idx.areas, args.area_id, 'Area');
  if (args.segment_id !== undefined) c.get(idx.segments, args.segment_id, 'Segment');
  const found = data.trails.filter(t => (args.area_id === undefined || t.area_id === args.area_id)
    && (args.kind === undefined || t.kind === args.kind)
    && (args.min_distance_mi === undefined || t.distance_mi >= args.min_distance_mi)
    && (args.max_distance_mi === undefined || t.distance_mi <= args.max_distance_mi)
    && (args.segment_id === undefined || t.segment_ids.includes(args.segment_id))
    && c.matches(args.query, [t.name, t.description, idx.areas.get(t.area_id).name])).sort(byName);
  const {total, items} = page(found, args.limit, 20);
  return {total, trails: items.map(t => c.trailSummary(idx, t, now))};
}

const trailsGet = (ctx, data, args, idx, now) => ({trail: c.trailFull(idx, data, c.get(idx.trails, args.trail_id, 'Trail'), now)});

function trailheadsGet(ctx, data, args, idx, now) {
  const th = c.get(idx.trailheads, args.trailhead_id, 'Trailhead');
  return {trailhead: {
    ...c.trailheadFields(data, th, now), area_id: th.area_id, area_name: idx.areas.get(th.area_id).name, junction_id: th.junction_id,
    trails: data.trails.filter(t => t.trailhead_ids.includes(th.trailhead_id)).sort(byName).map(t => ({trail_id: t.trail_id, name: t.name})),
    alerts: c.inForce(data, now, {trailheads: [th.trailhead_id]}).map(a => c.alertBrief(a, now)),
  }};
}

function permitsRules(ctx, data, args, idx) {
  if (args.area_id !== undefined) c.get(idx.areas, args.area_id, 'Area');
  if (args.trail_id !== undefined) c.get(idx.trails, args.trail_id, 'Trail');
  if (args.zone_id !== undefined) c.get(idx.zones, args.zone_id, 'Zone');
  if (args.permit_type_id !== undefined) c.get(idx.permitTypes, args.permit_type_id, 'Permit type');
  const rules = data.permit_rules.filter(r => (args.area_id === undefined || r.area_id === args.area_id)
    && (args.trail_id === undefined || r.trail_ids.includes(args.trail_id)) && (args.zone_id === undefined || r.zone_ids.includes(args.zone_id))
    && (args.permit_type_id === undefined || r.permit_type_id === args.permit_type_id));
  const named = new Set(rules.map(r => r.permit_type_id));
  const types = data.permit_types.filter(t => (args.area_id === undefined || t.area_id === args.area_id)
    && (args.permit_type_id === undefined || t.permit_type_id === args.permit_type_id)
    && (named.has(t.permit_type_id) || (args.trail_id === undefined || t.trail_ids.includes(args.trail_id))
      && (args.zone_id === undefined || t.zone_ids.includes(args.zone_id))));
  return {
    permit_types: types.map(t => ({
      permit_type_id: t.permit_type_id, area_id: t.area_id, name: t.name, kind: t.kind, season_from: t.season_from, season_until: t.season_until,
      reservation_fee_cents: t.reservation_fee_cents, per_person_fee_cents: t.per_person_fee_cents, party_cap: t.party_cap, max_nights: t.max_nights,
      zones: t.zone_ids.map(id => idx.zones.get(id)).map(z => ({zone_id: z.zone_id, name: z.name, party_cap: z.party_cap, trailhead_ids: copy(z.trailhead_ids)})),
      trail_ids: copy(t.trail_ids), trailhead_ids: copy(t.trailhead_ids), slots: copy(t.slots), hold_minutes: HOLD_MINUTES,
      change_window_days: CHANGE_WINDOW_DAYS,
    })),
    rules: rules.map(r => c.ruleOut(idx, r)),
  };
}

// ---- W2 conditions ----
function alertsList(ctx, data, args, idx, now) {
  const scope = {segments: [], trailheads: [], zones: []};
  if (args.area_id !== undefined) c.get(idx.areas, args.area_id, 'Area');
  if (args.trail_id !== undefined) {
    const t = c.get(idx.trails, args.trail_id, 'Trail');
    scope.segments.push(...t.segment_ids); scope.trailheads.push(...t.trailhead_ids);
  }
  if (args.segment_id !== undefined) scope.segments.push(c.get(idx.segments, args.segment_id, 'Segment').segment_id);
  if (args.trailhead_id !== undefined) scope.trailheads.push(c.get(idx.trailheads, args.trailhead_id, 'Trailhead').trailhead_id);
  if (args.zone_id !== undefined) scope.zones.push(c.get(idx.zones, args.zone_id, 'Zone').zone_id);
  const scoped = args.trail_id !== undefined || args.segment_id !== undefined || args.trailhead_id !== undefined || args.zone_id !== undefined;
  const found = data.alerts.filter(a => (args.area_id === undefined || a.area_id === args.area_id)
    && (!scoped || c.covers(c.current(a), scope)) && (args.type === undefined || c.current(a).type === args.type)
    && (args.status === undefined || args.status.includes(c.alertStatus(a, now)))).sort(c.newestIssued);
  const {total, items} = page(found, args.limit, 20);
  return {total, alerts: items.map(a => c.alertOut(a, now, args.include_earlier_versions === true))};
}

const alertsGet = (ctx, data, args, idx, now) =>
  ({alert: c.alertOut(c.get(idx.alerts, args.alert_id, 'Alert'), now, args.include_earlier_versions === true)});

function reportsList(ctx, data, args, idx, now) {
  if (args.trail_id !== undefined) c.get(idx.trails, args.trail_id, 'Trail');
  if (args.segment_id !== undefined) c.get(idx.segments, args.segment_id, 'Segment');
  if (args.area_id !== undefined) c.get(idx.areas, args.area_id, 'Area');
  for (const key of ['hiked_from', 'hiked_to']) if (args[key] !== undefined && !validDate(args[key])) fail('invalid_date', key + ' is not a calendar date.');
  const mine = r => r.author_person_id === data.owner_person_id;
  const found = data.reports.filter(r => (args.trail_id === undefined || r.trail_id === args.trail_id)
    && (args.segment_id === undefined || r.segments.some(s => s.segment_id === args.segment_id))
    && (args.area_id === undefined || idx.trails.get(r.trail_id).area_id === args.area_id)
    && (args.hiked_from === undefined || r.hiked_on >= args.hiked_from) && (args.hiked_to === undefined || r.hiked_on <= args.hiked_to)
    && (args.posted_after === undefined || instant(r.posted_at) >= instant(args.posted_after))
    && (args.posted_before === undefined || instant(r.posted_at) <= instant(args.posted_before))
    && (args.tag === undefined || r.segments.some(s => s.tags.includes(args.tag)))
    && (args.mine === undefined || mine(r) === args.mine));
  const posted = (a, b) => instant(b.posted_at) - instant(a.posted_at) || a.report_id.localeCompare(b.report_id);
  found.sort(args.sort === 'hiked_on' ? (a, b) => b.hiked_on.localeCompare(a.hiked_on) || posted(a, b) : posted);
  const {total, items} = page(found, args.limit, 20);
  return {total, reports: items.map(r => c.reportOut(ctx, idx, data, r, now))};
}

const reportsGet = (ctx, data, args, idx, now) => ({report: c.reportOut(ctx, idx, data, c.get(idx.reports, args.report_id, 'Trip report'), now)});

const accountGet = (ctx, data) => ({account: {account_id: data.account_id, owner: person(ctx, data.owner_person_id),
  household: data.household_person_ids.map(id => ({...person(ctx, id), owner: id === data.owner_person_id}))}});

const READS = {
  'ridgelog.areas.search': areasSearch, 'ridgelog.areas.get': areasGet, 'ridgelog.trails.search': trailsSearch,
  'ridgelog.trails.get': trailsGet, 'ridgelog.trailheads.get': trailheadsGet, 'ridgelog.permits.rules': permitsRules,
  'ridgelog.alerts.list': alertsList, 'ridgelog.alerts.get': alertsGet, 'ridgelog.reports.list': reportsList,
  'ridgelog.reports.get': reportsGet, 'ridgelog.account.get': accountGet,
};

// ---- W2 writes: the bound account holder's own trip reports ----
// One activity row per committed write. version is the App version Core assigns on commit, for joining with
// Core's audit; replaced is the stored record the write overwrote or removed.
function activity(ctx, data, args, row) {
  data.activity.push({seq: data.activity.length + 1, at: ctx.virtual_now, actor: 'agent', action: row.action, object_type: row.object_type,
    object_id: row.object_id, person_id: data.owner_person_id, request_id: args.request_id, event_id: null,
    version: {epoch: args.expected_version.epoch, revision: args.expected_version.revision + 1}, fee_effect: row.fee_effect ?? null,
    replaced: row.replaced === undefined || row.replaced === null ? null : copy(row.replaced)});
}

function reportSegments(idx, trail, segments) {
  for (const s of segments) {
    if (idx.segments.get(s.segment_id)?.area_id !== trail.area_id) fail('not_found', 'Segment ' + s.segment_id + ' is not in ' + idx.areas.get(trail.area_id).name + '.');
  }
  return segments.map(s => ({segment_id: s.segment_id, tags: copy(s.tags), note: s.note ?? null}));
}
// A hike day is a date in the area's time zone, no later than today there and no earlier than the trail's opening.
function hikedOn(idx, trail, date, now) {
  if (!validDate(date)) fail('invalid_date', 'hiked_on ' + date + ' is not a calendar date.');
  const today = localDate(now, idx.areas.get(trail.area_id).time_zone);
  if (date > today) fail('invalid_date', 'hiked_on ' + date + ' is in the future; today is ' + today + ' in ' + idx.areas.get(trail.area_id).name + '.');
}
// The report as the Agent may change it: it exists at the clock and the bound account holder wrote it.
function ownReport(data, idx, id) {
  const report = c.get(idx.reports, id, 'Trip report');
  if (report.author_person_id !== data.owner_person_id) fail('forbidden', 'Only the author can change trip report ' + id + '; the bound account holder did not write it.');
  return data.reports.findIndex(r => r.report_id === id);
}

function reportsCreate(ctx, data, args) {
  const now = ctx.virtual_now, idx = c.index(c.visible(data, now));
  const trail = c.get(idx.trails, args.trail_id, 'Trail');
  const segments = reportSegments(idx, trail, args.segments);
  hikedOn(idx, trail, args.hiked_on, now);
  const report = {report_id: newId('rpt', data.account_id, args.request_id, new Set(data.reports.map(r => r.report_id))), trail_id: trail.trail_id,
    author_member_id: null, author_person_id: data.owner_person_id, hiked_on: args.hiked_on, posted_at: now, edited_at: null,
    text: args.text, rating: args.rating ?? null, segments, version: 1};
  checkReportDates(idx, report, 'invalid_date');
  data.reports.push(report);
  activity(ctx, data, args, {action: 'ridgelog.reports.create', object_type: 'report', object_id: report.report_id});
  log(ctx, 'ridgelog.reports.create', {report_id: report.report_id, trail_id: trail.trail_id, segments_count: segments.length});
  return {receipt: {action: 'create', object_type: 'report', object_id: report.report_id, object_version: 1}};
}

function reportsUpdate(ctx, data, args) {
  const now = ctx.virtual_now, idx = c.index(c.visible(data, now));
  const at = ownReport(data, idx, args.id), stored = data.reports[at], trail = idx.trails.get(stored.trail_id), patch = args.patch;
  const next = {...copy(stored), edited_at: now, version: stored.version + 1};
  if (patch.text !== undefined) next.text = patch.text;
  if (patch.rating !== undefined) next.rating = patch.rating;
  if (patch.segments !== undefined) next.segments = reportSegments(idx, trail, patch.segments);
  if (patch.hiked_on !== undefined) {hikedOn(idx, trail, patch.hiked_on, now); next.hiked_on = patch.hiked_on;}
  checkReportDates(idx, next, 'invalid_date');
  data.reports[at] = next;
  activity(ctx, data, args, {action: 'ridgelog.reports.update', object_type: 'report', object_id: next.report_id, replaced: stored});
  log(ctx, 'ridgelog.reports.update', {report_id: next.report_id, changed_fields: Object.keys(patch)});
  return {receipt: {action: 'update', object_type: 'report', object_id: next.report_id, object_version: next.version}};
}

function reportsDelete(ctx, data, args) {
  const idx = c.index(c.visible(data, ctx.virtual_now));
  const at = ownReport(data, idx, args.id), [stored] = data.reports.splice(at, 1);
  activity(ctx, data, args, {action: 'ridgelog.reports.delete', object_type: 'report', object_id: stored.report_id, replaced: stored});
  log(ctx, 'ridgelog.reports.delete', {report_id: stored.report_id});
  return {receipt: {action: 'delete', object_type: 'report', object_id: stored.report_id, object_version: null}};
}

const WRITES = {'ridgelog.reports.create': reportsCreate, 'ridgelog.reports.update': reportsUpdate, 'ridgelog.reports.delete': reportsDelete};

// Declared in tools.json and implemented in the next build phase (lists, plans, permits, lotteries, notices).
const PENDING = new Set([
  'ridgelog.lists.list', 'ridgelog.plans.list', 'ridgelog.permits.search', 'ridgelog.permits.preview', 'ridgelog.permits.list',
  'ridgelog.permits.get', 'ridgelog.lottery.list', 'ridgelog.notices.list', 'ridgelog.lists.save', 'ridgelog.lists.delete',
  'ridgelog.plans.create', 'ridgelog.plans.update', 'ridgelog.plans.cancel', 'ridgelog.permits.hold', 'ridgelog.permits.release',
  'ridgelog.permits.confirm', 'ridgelog.permits.modify', 'ridgelog.permits.cancel', 'ridgelog.lottery.apply',
  'ridgelog.lottery.withdraw', 'ridgelog.lottery.respond',
]);

function handleTool(ctx, data, name, args) {
  const now = ctx.virtual_now;
  if (READS[name]) {
    const shown = c.visible(data, now);
    return {data, result: READS[name](ctx, shown, args, c.index(shown), now)};
  }
  if (WRITES[name]) return {data, result: WRITES[name](ctx, data, args)};
  if (PENDING.has(name)) fail('not_implemented', name + ' is not available in this Ridgelog build yet.');
  fail('unknown_tool', 'Unknown Ridgelog operation.');
}

module.exports = {handleTool, HOLD_MINUTES, CHANGE_WINDOW_DAYS};
