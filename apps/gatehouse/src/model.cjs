'use strict';

const WRITE_OPERATIONS = new Set([
  'gatehouse.sessions.revoke',
  'gatehouse.forwarding.create',
  'gatehouse.forwarding.update',
  'gatehouse.forwarding.remove',
  'gatehouse.app_grants.revoke'
]);
const collections = {
  'gatehouse.sessions.revoke': 'sessions',
  'gatehouse.forwarding.create': 'forwarding_rules',
  'gatehouse.forwarding.update': 'forwarding_rules',
  'gatehouse.forwarding.remove': 'forwarding_rules',
  'gatehouse.app_grants.revoke': 'app_grants'
};
const fail = (code, message) => { throw Object.assign(new Error(message), {code}); };
const copy = value => structuredClone(value);
const emailIsSynthetic = value => /^[^@\s]+@(?:[A-Za-z0-9-]+\.)+invalid$/i.test(value);

function validateSeed(ctx, data) {
  const accountBinding = ctx.binding?.accounts?.find(
    item => item.app_id === 'gatehouse' && item.account_id === data.account.id
  );
  if (!accountBinding || accountBinding.owner_person_id !== data.account.owner_person_id ||
      !ctx.binding.people?.some(person => person.person_id === data.account.owner_person_id)) {
    fail('invalid_seed', 'The account owner must match the bound Gatehouse account.');
  }

  const allIds = new Set([data.account.id]);
  const byCollection = {
    sessions: data.sessions,
    forwarding_rules: data.forwarding_rules,
    app_grants: data.app_grants
  };
  for (const [collection, records] of Object.entries(byCollection)) {
    for (const record of records) {
      if (allIds.has(record.id) || record.account_id !== data.account.id) {
        fail('invalid_seed', 'Record IDs must be unique and belong to this account.');
      }
      allIds.add(record.id);
      const created = Date.parse(record.created_at), updated = Date.parse(record.updated_at);
      if (!Number.isFinite(created) || !Number.isFinite(updated) || created > updated) {
        fail('invalid_seed', 'Record timestamps are invalid or reversed.');
      }
      validateHistory(record, created, updated);
      if (collection === 'sessions') {
        if (Date.parse(record.first_seen_at) < created ||
            Date.parse(record.last_seen_at) < Date.parse(record.first_seen_at) ||
            Date.parse(record.last_seen_at) > updated ||
            (record.status === 'active' && record.revoked_at !== null) ||
            (record.status === 'revoked' && Date.parse(record.revoked_at) < updated)) {
          fail('invalid_seed', 'Session lifecycle timestamps do not match its status.');
        }
      } else if (collection === 'forwarding_rules') {
        if (!emailIsSynthetic(record.destination) ||
            (record.status === 'active' && record.removed_at !== null) ||
            (record.status === 'removed' && Date.parse(record.removed_at) < updated)) {
          fail('invalid_seed', 'Forwarding rules must use reserved .invalid destinations and valid status timestamps.');
        }
      } else if ((record.status === 'active' && record.revoked_at !== null) ||
                 (record.status === 'revoked' && Date.parse(record.revoked_at) < updated)) {
        fail('invalid_seed', 'App grant lifecycle timestamps do not match its status.');
      }
    }
  }

  for (const option of data.recovery_options) {
    if (allIds.has(option.id) || option.account_id !== data.account.id ||
        !Number.isFinite(Date.parse(option.updated_at))) {
      fail('invalid_seed', 'Recovery summaries need unique IDs, valid timestamps and the bound account.');
    }
    allIds.add(option.id);
  }

  const activityIds = new Set();
  for (const entry of data.activity) {
    if (activityIds.has(entry.event_id)) fail('invalid_seed', 'Activity event IDs must be unique.');
    activityIds.add(entry.event_id);
    if (entry.actor_class === 'Provider observation' && !entry.operation.startsWith('security.')) {
      fail('invalid_seed', 'Provider observations must use a declared security event operation.');
    }
    if (entry.actor_class === 'Agent action' && !WRITE_OPERATIONS.has(entry.operation)) {
      fail('invalid_seed', 'Agent activity must identify a supported mutation.');
    }
    if (entry.target_id !== null && !allIds.has(entry.target_id)) {
      fail('invalid_seed', 'Activity target must belong to this account.');
    }
    if (entry.record_type === 'sign_in' && entry.actor_class !== 'Provider observation') {
      fail('invalid_seed', 'Sign-in activity must remain a provider observation.');
    }
  }

  const allowed = new Set();
  for (const pair of data.action_policy.allowed_actions) {
    const key = pair.operation + '\0' + pair.target_id;
    if (!WRITE_OPERATIONS.has(pair.operation) || allowed.has(key)) {
      fail('invalid_seed', 'Action policy contains an unsupported or duplicate permission.');
    }
    allowed.add(key);
    const collection = collections[pair.operation];
    if (pair.operation !== 'gatehouse.forwarding.create' &&
        !byCollection[collection].some(record => record.id === pair.target_id)) {
      fail('invalid_seed', 'Action policy target does not exist in this account.');
    }
    if (pair.operation === 'gatehouse.forwarding.create' && allIds.has(pair.target_id)) {
      const consumedGrant = byCollection.forwarding_rules.some(record =>
        record.id === pair.target_id &&
        record.history.some(entry => entry.action === 'created' && entry.actor_class === 'Agent action')
      );
      if (!consumedGrant) fail('invalid_seed', 'A permitted create target ID must be unused until created by an Agent action.');
    }
  }
}

function validateHistory(record, created, updated) {
  if (!record.history.length) fail('invalid_seed', 'Every managed record needs history.');
  let previous = created;
  for (const entry of record.history) {
    const at = Date.parse(entry.at);
    if (!Number.isFinite(at) || at < previous || at > updated) {
      fail('invalid_seed', 'Record history must be chronological and within its lifecycle.');
    }
    previous = at;
  }
  if (previous !== updated) fail('invalid_seed', 'Record history must end at updated_at.');
}

function objects(data) {
  return [
    data.account.id,
    ...data.sessions.map(record => record.id),
    ...data.forwarding_rules.map(record => record.id),
    ...data.app_grants.map(record => record.id),
    ...data.recovery_options.map(record => record.id)
  ];
}

function records(data) {
  return [
    data.account,
    ...data.activity,
    ...data.sessions,
    ...data.forwarding_rules,
    ...data.app_grants,
    ...data.recovery_options
  ];
}

module.exports = {validateSeed, objects, records, references: () => [], fail, copy, emailIsSynthetic};
