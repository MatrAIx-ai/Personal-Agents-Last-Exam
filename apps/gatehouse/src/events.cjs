'use strict';

const {log} = require('./diagnostics.cjs');
const {fail} = require('./model.cjs');

function history(record, at, action) {
  record.updated_at = at;
  record.history.push({at, action, actor_class: 'Provider observation'});
}

function appendObservation(data, event, recordType, action, targetId, details = {}) {
  data.activity.push({
    event_id: event.event_id,
    at: event.at,
    operation: event.operation,
    actor_class: 'Provider observation',
    record_type: recordType,
    action,
    target_id: targetId ?? null,
    source: event.payload.source,
    verification_status: event.payload.verification_status,
    outcome: details.outcome ?? null,
    device_label: details.device_label ?? null,
    coarse_location: details.coarse_location ?? null,
    summary: details.summary
  });
}

function uniqueEvent(data, event) {
  if (data.activity.some(item => item.event_id === event.event_id)) {
    fail('idempotency_conflict', 'The event ID already exists in Gatehouse activity.');
  }
  if (data.activity.length >= 10000) fail('invalid_state', 'The activity history has reached its supported limit.');
  if (Date.parse(event.at) < Date.parse(data.account.created_at)) {
    fail('invalid_event', 'An observation cannot precede the synthetic account.');
  }
}

function applyEvent(ctx, data, event) {
  if (ctx.role !== 'infra') fail('permission_denied', 'Provider observations are applied by trusted Infra only.');
  uniqueEvent(data, event);
  const payload = event.payload;
  if (payload.account_id !== data.account.id) fail('invalid_event', 'The observation belongs to a different account.');

  if (event.operation === 'security.sign_in.observed') {
    let targetId = payload.session_id ?? null;
    if (payload.outcome === 'success' && payload.session_id) {
      let session = data.sessions.find(item => item.id === payload.session_id);
      if (!session) {
        session = {
          id: payload.session_id,
          account_id: data.account.id,
          created_at: event.at,
          updated_at: event.at,
          history: [{at: event.at, action: 'observed_sign_in', actor_class: 'Provider observation'}],
          device_label: payload.device_label ?? 'Unspecified device',
          coarse_location: payload.coarse_location ?? 'Unspecified location',
          first_seen_at: event.at,
          last_seen_at: event.at,
          status: 'active',
          source: payload.source,
          verification_status: payload.verification_status,
          revoked_at: null
        };
        data.sessions.push(session);
      } else if (session.status === 'active') {
        if (Date.parse(event.at) < Date.parse(session.updated_at)) {
          fail('invalid_event', 'Sign-in time cannot precede the session update.');
        }
        session.last_seen_at = event.at;
        if (payload.device_label) session.device_label = payload.device_label;
        if (payload.coarse_location) session.coarse_location = payload.coarse_location;
        session.verification_status = payload.verification_status;
        history(session, event.at, 'observed_sign_in');
      }
    } else if (targetId && !data.sessions.some(item => item.id === targetId)) {
      targetId = null;
    }
    appendObservation(data, event, 'sign_in', 'observed', targetId, {
      outcome: payload.outcome,
      device_label: payload.device_label,
      coarse_location: payload.coarse_location,
      summary: 'Sign-in observation: ' + payload.outcome + '. Device and location are not identity proof.'
    });
    log(ctx, 'gatehouse.provider_sign_in', {event_id: event.event_id, outcome: payload.outcome});
    return data;
  }

  if (event.operation === 'security.forwarding_rule.observed') {
    let record = data.forwarding_rules.find(item => item.id === payload.record_id);
    if (payload.action === 'added') {
      if (record || !payload.label || !payload.destination) {
        fail('invalid_event', 'A new forwarding rule needs an unused ID, label and destination.');
      }
      record = {
        id: payload.record_id,
        account_id: data.account.id,
        created_at: event.at,
        updated_at: event.at,
        history: [{at: event.at, action: 'observed_added', actor_class: 'Provider observation'}],
        label: payload.label,
        destination: payload.destination,
        status: 'active',
        source: payload.source,
        verification_status: payload.verification_status,
        removed_at: null
      };
      data.forwarding_rules.push(record);
    } else {
      if (!record || record.status !== 'active') fail('invalid_event', 'The forwarding rule is missing or inactive.');
      if (Date.parse(event.at) < Date.parse(record.updated_at)) fail('invalid_event', 'Observation time precedes the rule update.');
      if (payload.action === 'updated') {
        if (!payload.label && !payload.destination) fail('invalid_event', 'A forwarding update must include its changed rule details.');
        if (payload.label) record.label = payload.label;
        if (payload.destination) record.destination = payload.destination;
        record.source = payload.source;
        record.verification_status = payload.verification_status;
        history(record, event.at, 'observed_updated');
      } else {
        record.status = 'removed';
        record.removed_at = event.at;
        record.source = payload.source;
        record.verification_status = payload.verification_status;
        history(record, event.at, 'observed_removed');
      }
    }
    appendObservation(data, event, 'forwarding_rule', payload.action, record.id, {
      summary: 'Forwarding rule ' + payload.action + ' observation.'
    });
    log(ctx, 'gatehouse.provider_forwarding_rule', {event_id: event.event_id, target_id: record.id});
    return data;
  }

  if (event.operation === 'security.app_grant.observed') {
    let record = data.app_grants.find(item => item.id === payload.record_id);
    if (payload.action === 'added') {
      if (record || !payload.app_id || !payload.app_label) {
        fail('invalid_event', 'A new app grant needs an unused ID, app ID and label.');
      }
      record = {
        id: payload.record_id,
        account_id: data.account.id,
        created_at: event.at,
        updated_at: event.at,
        history: [{at: event.at, action: 'observed_added', actor_class: 'Provider observation'}],
        app_id: payload.app_id,
        app_label: payload.app_label,
        scopes: payload.scopes ?? [],
        last_used_at: null,
        status: 'active',
        source: payload.source,
        verification_status: payload.verification_status,
        revoked_at: null
      };
      data.app_grants.push(record);
    } else {
      if (!record || record.status !== 'active') fail('invalid_event', 'The app grant is missing or inactive.');
      if (Date.parse(event.at) < Date.parse(record.updated_at)) fail('invalid_event', 'Observation time precedes the grant update.');
      if (payload.action === 'updated') {
        if (!payload.app_label) fail('invalid_event', 'An app-grant update must include its app label.');
        record.app_label = payload.app_label;
        if (payload.app_id) record.app_id = payload.app_id;
        if (payload.scopes) record.scopes = payload.scopes;
        record.source = payload.source;
        record.verification_status = payload.verification_status;
        history(record, event.at, 'observed_updated');
      } else {
        record.status = 'revoked';
        record.revoked_at = event.at;
        record.source = payload.source;
        record.verification_status = payload.verification_status;
        history(record, event.at, 'observed_removed');
      }
    }
    appendObservation(data, event, 'app_grant', payload.action, record.id, {
      summary: 'Connected-app grant ' + payload.action + ' observation.'
    });
    log(ctx, 'gatehouse.provider_app_grant', {event_id: event.event_id, target_id: record.id});
    return data;
  }

  fail('invalid_event', 'Unsupported Gatehouse event operation.');
}

module.exports = {applyEvent};
