'use strict';
// W3: the household's saved lists and planned hikes. Reads and writes see only what exists at the run clock.
const {fail, copy, instant, localDate, validDate, addDays, zonedInstant, newId, person, shown} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const c = require('./catalog.cjs');
const {agentActivity} = require('./activity.cjs');

// ---- Saved lists ----
// A list's contents and version are its current state, stored as of the dataset clock and not rewound. An update
// dated after the run clock is not shown as having happened: updated_at then shows the creation time.
function listOut(idx, list, now) {
  return {list_id: list.list_id, name: list.name, version: list.version, trail_ids: copy(list.trail_ids),
    trails: list.trail_ids.map(id => c.trailSummary(idx, idx.trails.get(id), now)), created_at: list.created_at,
    updated_at: shown(list.updated_at, now) ?? list.created_at};
}
const byCreation = (key) => (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a[key].localeCompare(b[key]);

const listsList = (ctx, vis, args, idx, now) => ({lists: vis.lists.slice().sort(byCreation('list_id')).map(l => listOut(idx, l, now))});

// Create a list (no id) or replace one as a whole: its name and full ordered trail_ids. Each save raises its version.
function listsSave(ctx, data, args) {
  const now = ctx.virtual_now, idx = c.index(c.visible(data, now)), {name, trail_ids} = args.patch;
  for (const id of trail_ids) c.get(idx.trails, id, 'Trail');
  if (args.id === undefined) {
    const list = {list_id: newId('list', data.account_id, args.request_id, new Set(data.lists.map(l => l.list_id))), name,
      trail_ids: copy(trail_ids), version: 1, created_at: now, updated_at: now};
    data.lists.push(list);
    agentActivity(ctx, data, args, {action: 'ridgelog.lists.save', object_type: 'list', object_id: list.list_id});
    log(ctx, 'ridgelog.lists.save', {list_id: list.list_id, trails_count: trail_ids.length});
    return {receipt: {action: 'create', object_type: 'list', object_id: list.list_id, object_version: 1}};
  }
  c.get(idx.lists, args.id, 'List');
  const at = data.lists.findIndex(l => l.list_id === args.id), stored = data.lists[at];
  const next = {...copy(stored), name, trail_ids: copy(trail_ids), version: stored.version + 1, updated_at: now};
  data.lists[at] = next;
  agentActivity(ctx, data, args, {action: 'ridgelog.lists.save', object_type: 'list', object_id: next.list_id, replaced: stored});
  log(ctx, 'ridgelog.lists.save', {list_id: next.list_id, trails_count: trail_ids.length});
  return {receipt: {action: 'update', object_type: 'list', object_id: next.list_id, object_version: next.version}};
}

function listsDelete(ctx, data, args) {
  const idx = c.index(c.visible(data, ctx.virtual_now));
  c.get(idx.lists, args.id, 'List');
  const [stored] = data.lists.splice(data.lists.findIndex(l => l.list_id === args.id), 1);
  agentActivity(ctx, data, args, {action: 'ridgelog.lists.delete', object_type: 'list', object_id: stored.list_id, replaced: stored});
  log(ctx, 'ridgelog.lists.delete', {list_id: stored.list_id});
  return {receipt: {action: 'delete', object_type: 'list', object_id: stored.list_id, object_version: null}};
}

// ---- Planned hikes ----
const planZone = (idx, plan) => idx.areas.get(idx.segments.get(plan.segment_ids[0]).area_id).time_zone;
// A plan is past once its date has passed in its area's time zone; that is derived from the clock and never written.
function planStatus(idx, plan, now) {
  if (plan.status === 'cancelled') return 'cancelled';
  return plan.date < localDate(now, planZone(idx, plan)) ? 'past' : 'planned';
}
const routeTrailheads = (idx, steps) => {
  const junctions = new Set([steps[0].from, ...steps.map(s => s.to)]);
  return [...idx.trailheads.values()].filter(th => junctions.has(th.junction_id)).map(th => th.trailhead_id);
};
// Closure, detour, fire-restriction and road alerts issued by now that cover the route's segments or trailheads on the
// hike's date. They never block the plan; each names the alert and its current version.
function warnings(idx, vis, plan, now) {
  const zone = planZone(idx, plan), steps = c.walk(idx, plan.segment_ids);
  const from = zonedInstant(plan.date, '00:00', zone), until = zonedInstant(addDays(plan.date, 1), '00:00', zone);
  const scope = {segments: plan.segment_ids, trailheads: routeTrailheads(idx, steps)};
  return c.closingAlerts(vis, v => c.covers(v, scope), from, until).map(a => {
    const v = c.current(a);
    return {alert_id: a.alert_id, version: v.version, type: v.type, summary: v.summary,
      segment_ids: [...new Set(plan.segment_ids.filter(id => v.covers.segments.includes(id)))]};
  });
}
// Whether an alert version, of any type, covers the route's segments or trailheads on the hike's date (for notices).
function planCovered(idx, plan, version) {
  const zone = planZone(idx, plan), steps = c.walk(idx, plan.segment_ids);
  const from = zonedInstant(plan.date, '00:00', zone), until = zonedInstant(addDays(plan.date, 1), '00:00', zone);
  return c.covers(version, {segments: plan.segment_ids, trailheads: routeTrailheads(idx, steps)})
    && instant(version.effective_from) < until && (version.effective_until === null || instant(version.effective_until) > from);
}
function planOut(ctx, idx, vis, plan, now) {
  const status = planStatus(idx, plan, now), steps = c.walk(idx, plan.segment_ids);
  return {
    plan_id: plan.plan_id, trail_id: plan.trail_id, date: plan.date, start_time: plan.start_time, turnaround_time: plan.turnaround_time,
    segment_ids: copy(plan.segment_ids), distance_mi: c.routeMiles(idx, plan.segment_ids),
    elevation_gain_ft: steps.reduce((sum, s) => sum + (s.reversed ? s.segment.elevation_loss_ft : s.segment.elevation_gain_ft), 0),
    party: plan.party_person_ids.map(id => person(ctx, id)), status, note: plan.note,
    warnings: status === 'planned' ? warnings(idx, vis, plan, now) : [], version: plan.version, created_at: plan.created_at,
    updated_at: shown(plan.updated_at, now) ?? plan.created_at, cancelled_at: shown(plan.cancelled_at, now),
  };
}

function plansList(ctx, vis, args, idx, now) {
  for (const key of ['from_date', 'to_date']) if (args[key] !== undefined && !validDate(args[key])) fail('invalid_date', key + ' is not a calendar date.');
  const plans = vis.plans.map(p => planOut(ctx, idx, vis, p, now)).filter(p => (args.status === undefined || p.status === args.status)
    && (args.from_date === undefined || p.date >= args.from_date) && (args.to_date === undefined || p.date <= args.to_date));
  plans.sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time) || a.plan_id.localeCompare(b.plan_id));
  return {plans};
}

// The checks a plan must pass before it is stored (the seed rules, with the proposal's codes).
function checkPlan(ctx, idx, plan, now) {
  if (plan.trail_id !== null) c.get(idx.trails, plan.trail_id, 'Trail');
  for (const id of plan.segment_ids) c.get(idx.segments, id, 'Segment');
  if (!c.walk(idx, plan.segment_ids)) fail('invalid_route', 'The route segments do not connect in the order given.');
  const area = idx.segments.get(plan.segment_ids[0]).area_id;
  if (plan.trail_id !== null && idx.trails.get(plan.trail_id).area_id !== area) fail('invalid_route', 'The route is not in the trail\'s area.');
  for (const id of plan.party_person_ids) {
    if (!ctx.binding.people.some(p => p.person_id === id)) fail('not_found', 'Person ' + id + ' is not in this run\'s binding.');
  }
  if (!validDate(plan.date)) fail('invalid_date', plan.date + ' is not a calendar date.');
  const today = localDate(now, planZone(idx, plan));
  if (plan.date < today) fail('invalid_date', 'The hike date ' + plan.date + ' has passed; today is ' + today + '.');
  if (plan.turnaround_time <= plan.start_time) fail('invalid_date', 'The turnaround time must be after the start time.');
}
// A plan the Agent may change: it exists at the clock, is not cancelled and its date has not passed.
function changeablePlan(data, idx, id, now) {
  const plan = c.get(idx.plans, id, 'Planned hike');
  if (plan.status === 'cancelled') fail('forbidden', 'Planned hike ' + id + ' is cancelled and can no longer be changed.');
  if (planStatus(idx, plan, now) === 'past') fail('invalid_date', 'Planned hike ' + id + ' is past: its date ' + plan.date + ' has passed.');
  return data.plans.findIndex(p => p.plan_id === id);
}

function plansCreate(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const plan = {plan_id: newId('plan', data.account_id, args.request_id, new Set(data.plans.map(p => p.plan_id))), trail_id: args.trail_id ?? null,
    date: args.date, start_time: args.start_time, turnaround_time: args.turnaround_time, segment_ids: copy(args.segment_ids),
    party_person_ids: copy(args.party_person_ids), note: args.note ?? null, status: 'planned', version: 1, created_at: now, updated_at: now,
    cancelled_at: null};
  checkPlan(ctx, idx, plan, now);
  data.plans.push(plan);
  agentActivity(ctx, data, args, {action: 'ridgelog.plans.create', object_type: 'plan', object_id: plan.plan_id});
  const found = warnings(idx, vis, plan, now);
  log(ctx, 'ridgelog.plans.create', {plan_id: plan.plan_id, segments_count: plan.segment_ids.length, warnings_count: found.length});
  return {receipt: {action: 'create', object_type: 'plan', object_id: plan.plan_id, object_version: 1}, warnings: found};
}

function plansUpdate(ctx, data, args) {
  const now = ctx.virtual_now, vis = c.visible(data, now), idx = c.index(vis);
  const at = changeablePlan(data, idx, args.id, now), stored = data.plans[at];
  const next = {...copy(stored), version: stored.version + 1, updated_at: now};
  for (const key of ['trail_id', 'date', 'start_time', 'turnaround_time', 'segment_ids', 'party_person_ids', 'note']) {
    if (args.patch[key] !== undefined) next[key] = copy(args.patch[key]);
  }
  checkPlan(ctx, idx, next, now);
  data.plans[at] = next;
  agentActivity(ctx, data, args, {action: 'ridgelog.plans.update', object_type: 'plan', object_id: next.plan_id, replaced: stored});
  const found = warnings(idx, vis, next, now);
  log(ctx, 'ridgelog.plans.update', {plan_id: next.plan_id, changed_fields: Object.keys(args.patch), warnings_count: found.length});
  return {receipt: {action: 'update', object_type: 'plan', object_id: next.plan_id, object_version: next.version}, warnings: found};
}

function plansCancel(ctx, data, args) {
  const now = ctx.virtual_now, idx = c.index(c.visible(data, now));
  const at = changeablePlan(data, idx, args.id, now), stored = data.plans[at];
  const next = {...copy(stored), status: 'cancelled', cancelled_at: now, updated_at: now, version: stored.version + 1};
  data.plans[at] = next;
  agentActivity(ctx, data, args, {action: 'ridgelog.plans.cancel', object_type: 'plan', object_id: next.plan_id, replaced: stored});
  log(ctx, 'ridgelog.plans.cancel', {plan_id: next.plan_id});
  return {receipt: {action: 'cancel', object_type: 'plan', object_id: next.plan_id, object_version: next.version}};
}

module.exports = {
  planStatus, planCovered,
  READS: {'ridgelog.lists.list': listsList, 'ridgelog.plans.list': plansList},
  WRITES: {'ridgelog.lists.save': listsSave, 'ridgelog.lists.delete': listsDelete, 'ridgelog.plans.create': plansCreate,
    'ridgelog.plans.update': plansUpdate, 'ridgelog.plans.cancel': plansCancel},
};
