'use strict';
// W3: spoiler mode, seen games, score alert rules and notices. Reads never mark a game seen or change a setting.
// Each write replaces the account's seeded record with the same key dated after the clock (a later spoiler switch for
// the team, a later seen mark for the game, a later rule of the same kind for the team, a rule's later deletion): it
// never happens in this run, and only the diagnostics log counts it.
const {fail, copy, instant, newId, insertByTime, timeOrder} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {agentActivity} = require('./activity.cjs');
const {noticeOut} = require('./notices.cjs');
const c = require('./catalog.cjs');

const later = (list, test, T, key) => {const out = list.filter(x => !(test(x) && instant(x[key]) > T)); return [out, list.length - out.length];};
function ruleOut(v, r) {
  return {alert_id: r.alert_id, kind: r.kind, team: c.teamRef(v, r.team_id), margin: r.margin, created_at: c.at(r.created_at)};
}
function marginFits(kind, margin) {
  if (kind === 'close_game' && (margin === null || margin === undefined)) fail('invalid_arguments', 'A close_game rule needs a point margin.');
  if (kind !== 'close_game' && margin !== null && margin !== undefined) fail('invalid_arguments', 'Only a close_game rule has a margin.');
}

// ---- Reads ----
function alertsList(ctx, data, args, v) {
  if (args.team_id !== undefined) c.get(v.teams, args.team_id, 'Team');
  // Oldest first; rules made at one instant in the order they were made (timeOrder).
  return {alerts: timeOrder(v.rules.filter(r => r.active && (args.team_id === undefined || r.team_id === args.team_id) && (args.kind === undefined || r.kind === args.kind)),
    r => r.created_at).map(r => ruleOut(v, r))};
}
function noticesList(ctx, data, args, v) {
  if (args.team_id !== undefined) c.get(v.teams, args.team_id, 'Team');
  if (args.game_id !== undefined) c.get(v.games, args.game_id, 'Game');
  // Newest first; notices of one instant (one event's several notices, or events at one time) the last added first (timeOrder).
  const found = timeOrder(v.notices.filter(n => (args.kind === undefined || n.kind === args.kind) && (args.team_id === undefined || n.team_id === args.team_id)
    && (args.game_id === undefined || n.game_id === args.game_id) && (args.since === undefined || instant(n.created_at) >= instant(args.since))
    && (args.until === undefined || instant(n.created_at) <= instant(args.until))), n => n.created_at, {newestFirst: true});
  return {total: found.length, notices: found.slice(0, args.limit ?? 50).map(n => noticeOut(v, n, args.include_hidden === true))};
}

// ---- Writes ----
// Turning spoiler mode on sets since to now; turning on a team that is already on keeps its since.
function spoilersSet(ctx, data, args) {
  const T = instant(ctx.virtual_now), teams = c.byId(data.teams, 'team_id');
  c.get(teams, args.id, 'Team');
  let replaced;
  [data.account.spoiler_switches, replaced] = later(data.account.spoiler_switches, s => s.team_id === args.id, T, 'at');
  const before = c.view(data, ctx.virtual_now).spoilers.get(args.id) ?? {enabled: false, since: null};
  if (args.patch.enabled !== before.enabled) insertByTime(data.account.spoiler_switches, {team_id: args.id, enabled: args.patch.enabled, at: ctx.virtual_now, request_id: args.request_id}, 'at');
  const after = c.view(data, ctx.virtual_now).spoilers.get(args.id) ?? {enabled: false, since: null};
  agentActivity(ctx, data, args, {action: 'tallyhorn.spoilers.set', object_type: 'spoiler', object_id: args.id, replaced: copy(before)});
  log(ctx, 'tallyhorn.spoilers.set', {team_id: args.id, later_switches_count: replaced});
  return {receipt: {action: 'set', object_type: 'spoiler', object_id: args.id}, spoiler: {team_id: args.id, enabled: after.enabled, since: c.at(after.since)}};
}

// Marking a game seen reveals it in every read. A game that has not started (or is postponed) is not_started.
function markSeen(ctx, data, args) {
  const T = instant(ctx.virtual_now);
  if (!data.games.some(g => g.game_id === args.id)) fail('not_found', 'Game ' + args.id + ' does not exist in Tallyhorn.');
  let replaced;
  [data.seen, replaced] = later(data.seen, s => s.game_id === args.id, T, 'at');
  const v = c.view(data, ctx.virtual_now), {state} = v.games.get(args.id);
  if (state.status !== 'in_progress' && state.status !== 'final') fail('not_started', 'Game ' + args.id + ' has not started (' + state.status + '), so there is nothing to reveal.');
  const was = v.seen.has(args.id);
  if (!was) insertByTime(data.seen, {game_id: args.id, at: ctx.virtual_now, request_id: args.request_id}, 'at');
  agentActivity(ctx, data, args, {action: 'tallyhorn.games.mark_seen', object_type: 'game', object_id: args.id, replaced: {seen: was}});
  log(ctx, 'tallyhorn.games.mark_seen', {game_id: args.id, later_seen_count: replaced});
  return {receipt: {action: 'mark_seen', object_type: 'game', object_id: args.id}};
}

// A rule is active until deleted and fires at most once per game. A second active rule of the same kind for the same
// team is duplicate_alert.
function dropLaterRules(data, T, kind, teamId) {
  const gone = data.alert_rules.filter(r => r.kind === kind && r.team_id === teamId && instant(r.created_at) > T).map(r => r.alert_id);
  data.alert_rules = data.alert_rules.filter(r => !gone.includes(r.alert_id));
  const notices = data.notices.length;
  data.notices = data.notices.filter(n => !gone.includes(n.rule_id));
  return {later_rules_count: gone.length, later_notices_count: notices - data.notices.length};
}
function duplicate(v, kind, teamId, except) {
  if (v.rules.some(r => r.active && r.kind === kind && r.team_id === teamId && r.alert_id !== except)) {
    fail('duplicate_alert', 'An active ' + kind + ' rule for ' + v.teams.get(teamId).name + ' already exists.');
  }
}
function alertsCreate(ctx, data, args) {
  const T = instant(ctx.virtual_now);
  c.get(c.byId(data.teams, 'team_id'), args.team_id, 'Team');
  marginFits(args.kind, args.margin);
  const counts = dropLaterRules(data, T, args.kind, args.team_id);
  duplicate(c.view(data, ctx.virtual_now), args.kind, args.team_id, null);
  const id = newId('ar', data.account_id, args.request_id, new Set(data.alert_rules.map(r => r.alert_id)));
  data.alert_rules.push({alert_id: id, kind: args.kind, team_id: args.team_id, margin: args.margin ?? null, created_at: ctx.virtual_now, deleted_at: null});
  agentActivity(ctx, data, args, {action: 'tallyhorn.alerts.create', object_type: 'alert_rule', object_id: id, replaced: null});
  log(ctx, 'tallyhorn.alerts.create', {alert_id: id, ...counts});
  return {receipt: {action: 'create', object_type: 'alert_rule', object_id: id}};
}
function activeRule(data, ctx, id) {
  const rule = c.view(data, ctx.virtual_now).rules.find(r => r.alert_id === id && r.active);
  if (!rule) fail('not_found', 'Alert rule ' + id + ' does not exist in Tallyhorn.');
  return data.alert_rules.find(r => r.alert_id === id);
}
function alertsUpdate(ctx, data, args) {
  const T = instant(ctx.virtual_now), rule = activeRule(data, ctx, args.id), before = copy(rule);
  const next = {...rule, ...args.patch};
  if (args.patch.team_id !== undefined) c.get(c.byId(data.teams, 'team_id'), next.team_id, 'Team');
  if (args.patch.kind !== undefined && args.patch.kind !== 'close_game' && args.patch.margin === undefined) next.margin = null;
  marginFits(next.kind, next.margin);
  const laterDeletion = rule.deleted_at !== null ? 1 : 0;
  const counts = dropLaterRules(data, T, next.kind, next.team_id);
  duplicate(c.view(data, ctx.virtual_now), next.kind, next.team_id, rule.alert_id);
  Object.assign(data.alert_rules.find(r => r.alert_id === args.id), {kind: next.kind, team_id: next.team_id, margin: next.margin, deleted_at: null});
  agentActivity(ctx, data, args, {action: 'tallyhorn.alerts.update', object_type: 'alert_rule', object_id: args.id,
    replaced: {kind: before.kind, team_id: before.team_id, margin: before.margin}});
  log(ctx, 'tallyhorn.alerts.update', {alert_id: args.id, changed_fields: Object.keys(args.patch), later_deletions_count: laterDeletion, ...counts});
  return {receipt: {action: 'update', object_type: 'alert_rule', object_id: args.id}};
}
function alertsDelete(ctx, data, args) {
  const rule = activeRule(data, ctx, args.id), laterDeletion = rule.deleted_at !== null ? 1 : 0;
  rule.deleted_at = ctx.virtual_now;
  agentActivity(ctx, data, args, {action: 'tallyhorn.alerts.delete', object_type: 'alert_rule', object_id: args.id,
    replaced: {kind: rule.kind, team_id: rule.team_id, margin: rule.margin}});
  log(ctx, 'tallyhorn.alerts.delete', {alert_id: args.id, later_deletions_count: laterDeletion});
  return {receipt: {action: 'delete', object_type: 'alert_rule', object_id: args.id}};
}

module.exports = {
  READS: {'tallyhorn.alerts.list': alertsList, 'tallyhorn.notices.list': noticesList},
  WRITES: {'tallyhorn.spoilers.set': spoilersSet, 'tallyhorn.games.mark_seen': markSeen, 'tallyhorn.alerts.create': alertsCreate,
    'tallyhorn.alerts.update': alertsUpdate, 'tallyhorn.alerts.delete': alertsDelete},
};
