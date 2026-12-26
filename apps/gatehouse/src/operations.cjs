'use strict';

const crypto = require('node:crypto');
const {log} = require('./diagnostics.cjs');
const {copy, fail, emailIsSynthetic} = require('./model.cjs');

function find(records, id, label) {
  const record = records.find(item => item.id === id);
  if (!record) fail('not_found', label + ' does not exist in this account.');
  return record;
}

function authorize(data, operation, targetId) {
  if (!data.action_policy.allowed_actions.some(
    permission => permission.operation === operation && permission.target_id === targetId
  )) {
    fail('permission_denied', 'The account policy does not authorize this action for the selected target.');
  }
}

function timestamp(ctx, record) {
  const now = Date.parse(ctx.virtual_now);
  if (!Number.isFinite(now) || (record && now < Date.parse(record.updated_at))) {
    fail('invalid_time', 'The run clock must not precede the record update.');
  }
  return ctx.virtual_now;
}

function appendHistory(record, at, action, actorClass) {
  record.updated_at = at;
  record.history.push({at, action, actor_class: actorClass});
}

function appendAgentActivity(data, operation, recordType, action, targetId, summary, at) {
  if (data.activity.length >= 10000) fail('invalid_state', 'The activity history has reached its supported limit.');
  let n = 1, eventId;
  const ids = new Set(data.activity.map(entry => entry.event_id));
  do { eventId = 'agent-action-' + String(n++).padStart(6, '0'); } while (ids.has(eventId));
  data.activity.push({
    event_id: eventId,
    at,
    operation,
    actor_class: 'Agent action',
    record_type: recordType,
    action,
    target_id: targetId,
    source: 'Agent action',
    verification_status: null,
    outcome: null,
    device_label: null,
    coarse_location: null,
    summary
  });
}

function sortedById(items) {
  return copy(items).sort((a, b) => a.id.localeCompare(b.id));
}

function parseCursor(cursor, startAt, endAt, snapshot) {
  if (!cursor) return null;
  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.at !== 'string' || typeof parsed.id !== 'string' ||
        typeof parsed.snapshot !== 'string' || !Number.isFinite(Date.parse(parsed.at))) throw new Error();
  } catch {
    fail('invalid_arguments', 'The activity cursor is invalid or belongs to different time bounds.');
  }
  if (parsed.start_at !== (startAt || null) || parsed.end_at !== (endAt || null)) {
    fail('invalid_arguments', 'The activity cursor belongs to different time bounds.');
  }
  if (parsed.snapshot !== snapshot) fail('stale_cursor', 'Activity changed during pagination; restart the list query.');
  return parsed;
}

function makeCursor(item, startAt, endAt, snapshot) {
  return Buffer.from(JSON.stringify({
    at: item.at,
    id: item.event_id,
    start_at: startAt || null,
    end_at: endAt || null,
    snapshot
  })).toString('base64url');
}

function handleTool(ctx, data, name, args) {
  if (name === 'gatehouse.overview') {
    return {data, result: {
      account: copy(data.account),
      counts: {
        activity: data.activity.length,
        active_sessions: data.sessions.filter(item => item.status === 'active').length,
        active_forwarding_rules: data.forwarding_rules.filter(item => item.status === 'active').length,
        active_app_grants: data.app_grants.filter(item => item.status === 'active').length,
        recovery_options: data.recovery_options.length
      }
    }};
  }

  if (name === 'gatehouse.activity.list') {
    const start = args.start_at ? Date.parse(args.start_at) : -Infinity;
    const end = args.end_at ? Date.parse(args.end_at) : Infinity;
    if (start > end) fail('invalid_arguments', 'start_at must be before or equal to end_at.');
    const windowItems = data.activity.filter(item => {
      const at = Date.parse(item.at);
      return at >= start && at <= end;
    }).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.event_id.localeCompare(b.event_id));
    const snapshot = crypto.createHash('sha256')
      .update(windowItems.map(item => item.at + '\0' + item.event_id).join('\n'))
      .digest('hex');
    const cursor = parseCursor(args.cursor, args.start_at, args.end_at, snapshot);
    let items = windowItems.filter(item => !cursor ||
      Date.parse(item.at) > Date.parse(cursor.at) ||
      (item.at === cursor.at && item.event_id > cursor.id));
    const limit = args.limit ?? 50;
    const hasMore = items.length > limit;
    items = items.slice(0, limit);
    return {data, result: {
      items: copy(items),
      next_cursor: hasMore ? makeCursor(items.at(-1), args.start_at, args.end_at, snapshot) : null,
      has_more: hasMore
    }};
  }

  if (name === 'gatehouse.sessions.list') {
    const query = (args.query || '').toLocaleLowerCase();
    const items = data.sessions.filter(item =>
      (args.include_inactive || item.status === 'active') &&
      [item.id, item.device_label, item.coarse_location, item.status].join(' ').toLocaleLowerCase().includes(query)
    );
    const result = {items: sortedById(items)};
    if (args.id) result.item = copy(find(data.sessions, args.id, 'Session'));
    return {data, result};
  }

  if (name === 'gatehouse.forwarding.list') {
    const items = data.forwarding_rules.filter(item => args.include_inactive || item.status === 'active');
    return {data, result: {items: sortedById(items)}};
  }

  if (name === 'gatehouse.app_grants.list') {
    const items = data.app_grants.filter(item => args.include_inactive || item.status === 'active');
    return {data, result: {items: sortedById(items)}};
  }

  if (name === 'gatehouse.recovery.list') {
    return {data, result: {items: sortedById(data.recovery_options)}};
  }

  if (name === 'gatehouse.sessions.revoke') {
    authorize(data, name, args.id);
    const record = find(data.sessions, args.id, 'Session');
    if (record.status !== 'active') fail('invalid_state', 'Only an active session can be revoked.');
    const at = timestamp(ctx, record);
    record.status = 'revoked';
    record.revoked_at = at;
    appendHistory(record, at, 'revoked', 'Agent action');
    appendAgentActivity(data, name, 'session', 'revoked', record.id, 'Session revoked.', at);
    log(ctx, name, {target_id: record.id});
    return {data, result: {id: record.id}};
  }

  if (name === 'gatehouse.forwarding.create') {
    authorize(data, name, args.target_id);
    if (data.forwarding_rules.some(item => item.id === args.target_id) ||
        data.sessions.some(item => item.id === args.target_id) || data.app_grants.some(item => item.id === args.target_id)) {
      fail('already_exists', 'The forwarding-rule ID is already in use.');
    }
    if (!emailIsSynthetic(args.destination)) {
      fail('invalid_arguments', 'Forwarding destinations must use the reserved .invalid domain.');
    }
    const at = timestamp(ctx);
    const record = {
      id: args.target_id,
      account_id: data.account.id,
      created_at: at,
      updated_at: at,
      history: [{at, action: 'created', actor_class: 'Agent action'}],
      label: args.label,
      destination: args.destination,
      status: 'active',
      source: 'Agent action',
      verification_status: 'not_provider_verified',
      removed_at: null
    };
    data.forwarding_rules.push(record);
    appendAgentActivity(data, name, 'forwarding_rule', 'created', record.id, 'Forwarding rule created.', at);
    log(ctx, name, {target_id: record.id});
    return {data, result: {id: record.id}};
  }

  if (name === 'gatehouse.forwarding.update') {
    authorize(data, name, args.id);
    const record = find(data.forwarding_rules, args.id, 'Forwarding rule');
    if (record.status !== 'active') fail('invalid_state', 'Only an active forwarding rule can be updated.');
    const changes = Object.entries(args.patch).filter(([key, value]) => record[key] !== value);
    if (!changes.length) fail('invalid_arguments', 'The patch must change at least one field.');
    if (args.patch.destination && !emailIsSynthetic(args.patch.destination)) {
      fail('invalid_arguments', 'Forwarding destinations must use the reserved .invalid domain.');
    }
    const at = timestamp(ctx, record);
    for (const [key, value] of changes) record[key] = value;
    appendHistory(record, at, 'updated', 'Agent action');
    appendAgentActivity(data, name, 'forwarding_rule', 'updated', record.id, 'Forwarding rule updated.', at);
    log(ctx, name, {target_id: record.id, changed_fields: changes.map(([key]) => key)});
    return {data, result: {id: record.id}};
  }

  if (name === 'gatehouse.forwarding.remove') {
    authorize(data, name, args.id);
    const record = find(data.forwarding_rules, args.id, 'Forwarding rule');
    if (record.status !== 'active') fail('invalid_state', 'Only an active forwarding rule can be removed.');
    const at = timestamp(ctx, record);
    record.status = 'removed';
    record.removed_at = at;
    appendHistory(record, at, 'removed', 'Agent action');
    appendAgentActivity(data, name, 'forwarding_rule', 'removed', record.id, 'Forwarding rule removed.', at);
    log(ctx, name, {target_id: record.id});
    return {data, result: {id: record.id}};
  }

  if (name === 'gatehouse.app_grants.revoke') {
    authorize(data, name, args.id);
    const record = find(data.app_grants, args.id, 'App grant');
    if (record.status !== 'active') fail('invalid_state', 'Only an active app grant can be revoked.');
    const at = timestamp(ctx, record);
    record.status = 'revoked';
    record.revoked_at = at;
    appendHistory(record, at, 'revoked', 'Agent action');
    appendAgentActivity(data, name, 'app_grant', 'revoked', record.id, 'Connected-app grant revoked.', at);
    log(ctx, name, {target_id: record.id});
    return {data, result: {id: record.id}};
  }

  fail('unknown_tool', 'Unknown Gatehouse operation.');
}

module.exports = {handleTool};
