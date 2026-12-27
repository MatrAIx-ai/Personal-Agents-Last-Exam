'use strict';
const {fail, copy, log, place: getPlace, rule: getRule, savedPlace, nextId} = require('./common.cjs');
const {validateRule} = require('./model.cjs');
const {validZone, render} = require('./time.cjs');
const {LIMITS, DEFAULT_PROVIDER} = require('./catalog.cjs');

const RULE_FIELDS = ['saved_place_id', 'metric', 'comparator', 'threshold', 'provider', 'look_ahead_hours', 'window',
  'alert_events', 'min_severity', 'notify_on_clear', 'delivery', 'quiet_hours', 'severe_override'];
// A deleted rule is a tombstone: readable, never changed again.
function live(data, id) {
  const rule = getRule(data, id);
  if (rule.status === 'deleted') fail('rule_not_found', 'The rule was deleted.');
  return rule;
}
const stamp = (ctx, data) => render(ctx.virtual_now, data.settings.time_zone);
// A label is what the person reads in every menu and title, so surrounding spaces are dropped and an empty one is refused.
function cleanLabel(label) {
  const text = String(label ?? '').replace(/\s+/g, ' ').trim();
  if (!/[\p{L}\p{N}]/u.test(text)) fail('invalid_label', 'A label needs at least one letter or number.');
  return text;
}
// Every setting of a rule; two live rules with all the same settings would send the same notice twice.
const SAME_RULE = ['kind', 'saved_place_id', 'metric', 'comparator', 'threshold', 'provider', 'look_ahead_hours', 'window', 'alert_events', 'min_severity',
  'notify_on_clear', 'delivery', 'quiet_hours', 'severe_override'];
function noDuplicate(data, rule) {
  const key = r => JSON.stringify(SAME_RULE.map(k => (k === 'alert_events' ? [...(r[k] || [])].sort() : r[k] ?? null)));
  if (data.rules.some(r => r !== rule && r.status !== 'deleted' && key(r) === key(rule))) fail('duplicate_rule', 'An identical rule already exists for this place.');
}
// A rule must be able to fire: an absolute window has to end after now, and a weekly window has to have some length.
function canFire(ctx, rule) {
  const w = rule.window;
  if (!w) return;
  if (w.type === 'absolute' && Date.parse(w.to) <= Date.parse(ctx.virtual_now)) fail('invalid_rule', 'The time window has already ended.');
  if (w.type === 'recurring' && w.start === w.end) fail('invalid_rule', 'The weekly window starts and ends at the same time.');
}

function history(ctx, data, rule, action, changes) {
  rule.history.push({revision: rule.revision, at: stamp(ctx, data), action, changes: copy(changes)});
}

function write(ctx, data, name, args) {
  switch (name) {
    case 'gustline.saved_places.add': {
      getPlace(data, args.place_id);
      const label = cleanLabel(args.label);
      if (data.saved_places.length >= LIMITS.saved_places) fail('saved_place_limit', 'At most 20 saved places.');
      if (data.saved_places.some(s => s.place_id === args.place_id || s.label === label)) fail('duplicate_saved_place', 'That place or label is already saved.');
      const saved_place_id = nextId(data.saved_places, 'saved_place_id', 'sp', data.rules.map(r => r.saved_place_id));
      data.saved_places.push({saved_place_id, place_id: args.place_id, label, created_at: stamp(ctx, data)});
      return {saved_place_id};
    }
    case 'gustline.saved_places.rename': {
      const s = savedPlace(data, args.saved_place_id), label = cleanLabel(args.label);
      if (data.saved_places.some(x => x !== s && x.label === label)) fail('duplicate_saved_place', 'That label is already used.');
      s.label = label;
      return {saved_place_id: s.saved_place_id};
    }
    case 'gustline.saved_places.remove': {
      const s = savedPlace(data, args.saved_place_id);
      if (data.rules.some(r => r.status !== 'deleted' && r.saved_place_id === s.saved_place_id)) fail('saved_place_in_use', 'A rule refers to this saved place; delete or retarget it first.');
      data.saved_places = data.saved_places.filter(x => x !== s);
      if (data.settings.default_saved_place_id === s.saved_place_id) data.settings.default_saved_place_id = null;
      return {saved_place_id: s.saved_place_id};
    }
    case 'gustline.settings.update': {
      const {expected_version, request_id, ...changes} = args;
      if (!Object.keys(changes).length) fail('invalid_preferences', 'Nothing to change.');
      if (changes.time_zone !== undefined && !validZone(changes.time_zone)) fail('invalid_preferences', 'Unknown time zone.');
      if (changes.default_saved_place_id) savedPlace(data, changes.default_saved_place_id);
      Object.assign(data.settings, changes);
      return {settings: copy(data.settings)};
    }
    case 'gustline.rules.create': {
      if (data.rules.filter(r => r.status !== 'deleted').length >= LIMITS.rules) fail('rule_limit', 'At most 25 rules.');
      const alert = args.kind === 'official_alert';
      const rule = {rule_id: nextId(data.rules, 'rule_id', 'rule'), saved_place_id: args.saved_place_id, kind: args.kind,
        metric: alert ? null : (args.metric ?? null), comparator: alert ? null : (args.comparator ?? null),
        threshold: alert ? null : (args.threshold ?? null), provider: args.provider || DEFAULT_PROVIDER,
        look_ahead_hours: args.kind === 'forecast_threshold' ? (args.look_ahead_hours ?? 24) : null,
        window: args.window ?? null, alert_events: args.alert_events || [], min_severity: args.min_severity ?? null,
        notify_on_clear: args.notify_on_clear ?? false, delivery: args.delivery || 'in_app', quiet_hours: args.quiet_hours ?? null,
        severe_override: args.severe_override ?? false, status: 'active', created_at: stamp(ctx, data), revision: 1, history: []};
      if (alert && (args.metric !== undefined || args.threshold !== undefined || args.comparator !== undefined)) fail('invalid_rule', 'Alert rules take events and a minimum severity, not a metric.');
      validateRule(data, rule);
      canFire(ctx, rule);
      noDuplicate(data, rule);
      history(ctx, data, rule, 'created', Object.fromEntries(RULE_FIELDS.map(k => [k, rule[k]])));
      data.rules.push(rule);
      log(ctx, 'gustline.rule_created', {rule_id: rule.rule_id});
      return {rule_id: rule.rule_id, revision: 1};
    }
    case 'gustline.rules.update': {
      const rule = live(data, args.rule_id);
      if (!Object.keys(args.patch).length) fail('invalid_rule', 'Patch must change a field.');
      Object.assign(rule, copy(args.patch));
      validateRule(data, rule);
      if (args.patch.window !== undefined) canFire(ctx, rule);
      noDuplicate(data, rule);
      rule.revision++;
      history(ctx, data, rule, 'updated', args.patch);
      return {rule_id: rule.rule_id, revision: rule.revision};
    }
    case 'gustline.rules.pause':
    case 'gustline.rules.resume': {
      const rule = live(data, args.rule_id), pause = name.endsWith('pause');
      if (pause && rule.status === 'paused') fail('already_paused', 'The rule is already paused.');
      if (!pause && rule.status === 'active') fail('not_paused', 'The rule is not paused.');
      rule.status = pause ? 'paused' : 'active';
      rule.revision++;
      history(ctx, data, rule, pause ? 'paused' : 'resumed', {status: rule.status});
      return {rule_id: rule.rule_id, revision: rule.revision};
    }
    case 'gustline.rules.delete': {
      // A tombstone keeps the rule's ID and revision history; notifications not yet sent are withdrawn.
      const rule = live(data, args.rule_id);
      rule.status = 'deleted';
      rule.revision++;
      history(ctx, data, rule, 'deleted', {status: 'deleted'});
      for (const n of data.notifications) {
        if (n.rule_id === rule.rule_id && ['held_quiet_hours', 'pending_delivery'].includes(n.status)) n.status = 'withdrawn';
      }
      return {rule_id: rule.rule_id};
    }
    case 'gustline.notifications.acknowledge': {
      const n = data.notifications.find(x => x.notification_id === args.notification_id);
      if (!n) fail('notification_not_found', 'Notification does not exist.');
      n.acknowledged_at = n.acknowledged_at || stamp(ctx, data);
      return {notification_id: n.notification_id, acknowledged_at: n.acknowledged_at};
    }
    default: fail('unknown_tool', 'Unknown business operation.');
  }
}

module.exports = {write};
