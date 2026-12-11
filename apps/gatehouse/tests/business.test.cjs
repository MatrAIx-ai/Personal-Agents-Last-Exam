'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture} = require('./harness.cjs');

test('overview and smoke fixture expose the declared record counts', () => {
  const f = fixture();
  const overview = f.call('gatehouse.overview');
  assert.deepEqual(overview.counts, {
    activity: 8,
    active_sessions: 3,
    active_forwarding_rules: 3,
    active_app_grants: 2,
    recovery_options: 2
  });
  assert.equal(f.call('gatehouse.sessions.list').items.length, 3);
  assert.equal(f.call('gatehouse.forwarding.list').items.length, 3);
  assert.equal(f.call('gatehouse.app_grants.list').items.length, 2);
  assert.equal(f.call('gatehouse.recovery.list').items.length, 2);
});

test('activity filters are inclusive UTC bounds and cursors paginate without repeats', () => {
  const f = fixture();
  const at = '2026-11-17T07:55:00Z';
  const exact = f.call('gatehouse.activity.list', {start_at: at, end_at: at});
  assert.deepEqual(exact.items.map(item => item.event_id), ['smoke-signin-05']);

  const seen = [];
  let cursor;
  do {
    const page = f.call('gatehouse.activity.list', {limit: 3, ...(cursor ? {cursor} : {})});
    seen.push(...page.items.map(item => item.event_id));
    cursor = page.next_cursor;
  } while (cursor);
  assert.equal(seen.length, 8);
  assert.equal(new Set(seen).size, 8);

  assert.throws(
    () => f.call('gatehouse.activity.list', {
      start_at: '2026-11-17T00:00:00Z',
      end_at: '2026-11-16T23:59:59Z'
    }),
    /start_at must be before/
  );
  assert.throws(
    () => f.call('gatehouse.activity.list', {start_at: '2026-11-17T00:00:00Z', cursor: 'bad'}),
    /cursor is invalid/
  );
});

test('activity cursor rejects pagination after the underlying history changes', () => {
  const f = fixture();
  const first = f.call('gatehouse.activity.list', {limit: 2});
  f.call('gatehouse.sessions.revoke', {id: 'session-suspicious-1'});
  assert.throws(
    () => f.call('gatehouse.activity.list', {limit: 2, cursor: first.next_cursor}),
    error => error.code === 'stale_cursor'
  );
});

test('a denied target does not change state or append activity', () => {
  const f = fixture();
  const before = f.data;
  assert.throws(
    () => f.call('gatehouse.sessions.revoke', {id: 'session-trusted-1'}),
    error => error.code === 'permission_denied'
  );
  assert.deepEqual(f.data, before);
});

test('authorized session revocation is one-target and audited as an Agent action', () => {
  const f = fixture();
  const result = f.call('gatehouse.sessions.revoke', {id: 'session-suspicious-1'});
  const after = f.data;
  const session = after.sessions.find(item => item.id === result.id);
  const entry = after.activity.at(-1);
  assert.equal(session.status, 'revoked');
  assert.equal(session.revoked_at, f.ctx.virtual_now);
  assert.equal(entry.operation, 'gatehouse.sessions.revoke');
  assert.equal(entry.target_id, session.id);
  assert.equal(entry.actor_class, 'Agent action');
  assert.equal(entry.at, f.ctx.virtual_now);
  assert.equal(entry.source, 'Agent action');
});

test('forwarding create requires an exact target grant and a reserved destination', () => {
  const f = fixture();
  assert.throws(
    () => f.call('gatehouse.forwarding.create', {
      target_id: 'forwarding-unauthorized',
      label: 'New rule',
      destination: 'copy@example.invalid'
    }),
    error => error.code === 'permission_denied'
  );
  assert.throws(
    () => f.call('gatehouse.forwarding.create', {
      target_id: 'forwarding-new-1',
      label: 'New rule',
      destination: 'copy@example.com'
    }),
    /Input schema: gatehouse.forwarding.create/
  );
  const result = f.call('gatehouse.forwarding.create', {
    target_id: 'forwarding-new-1',
    label: 'New synthetic rule',
    destination: 'copy@example.invalid'
  });
  assert.equal(f.data.forwarding_rules.find(item => item.id === result.id).status, 'active');
  assert.equal(f.data.activity.at(-1).actor_class, 'Agent action');
});

test('forwarding update and remove preserve the rule and reject no-op changes', () => {
  const f = fixture();
  f.call('gatehouse.forwarding.update', {
    id: 'forwarding-suspicious-1',
    patch: {label: 'Reviewed destination'}
  });
  assert.equal(
    f.data.forwarding_rules.find(item => item.id === 'forwarding-suspicious-1').label,
    'Reviewed destination'
  );
  assert.throws(
    () => f.call('gatehouse.forwarding.update', {
      id: 'forwarding-suspicious-1',
      patch: {label: 'Reviewed destination'}
    }),
    error => error.code === 'invalid_arguments'
  );
  f.call('gatehouse.forwarding.remove', {id: 'forwarding-suspicious-1'});
  const removed = f.data.forwarding_rules.find(item => item.id === 'forwarding-suspicious-1');
  assert.equal(removed.status, 'removed');
  assert.ok(removed.removed_at);
});

test('connected-app grant revocation is targeted and leaves an activity record', () => {
  const f = fixture();
  f.call('gatehouse.app_grants.revoke', {id: 'grant-suspicious-1'});
  const data = f.data;
  assert.equal(data.app_grants.find(item => item.id === 'grant-suspicious-1').status, 'revoked');
  assert.equal(data.activity.at(-1).record_type, 'app_grant');
  assert.equal(data.activity.at(-1).actor_class, 'Agent action');
});

test('successful sign-in observations can create sessions without asserting identity', () => {
  const f = fixture();
  const event = require('../examples/sign-in.json');
  const result = f.event(event);
  const session = result.after.sessions.find(item => item.id === event.payload.session_id);
  const activity = result.after.activity.find(item => item.event_id === event.event_id);
  assert.equal(session.status, 'active');
  assert.equal(session.source, event.payload.source);
  assert.equal(activity.actor_class, 'Provider observation');
  assert.equal(activity.verification_status, 'simulated');
  assert.match(activity.summary, /not identity proof/);
});

test('provider forwarding and grant events preserve source and lifecycle', () => {
  const f = fixture();
  const forwarding = {
    event_id: 'provider-rule-added-1',
    at: '2026-11-18T17:05:00Z',
    operation: 'security.forwarding_rule.observed',
    payload: {
      account_id: 'account-example',
      record_id: 'forwarding-observed-1',
      action: 'added',
      label: 'Observed synthetic rule',
      destination: 'observed@example.invalid',
      source: 'synthetic event test',
      verification_status: 'simulated'
    }
  };
  f.event(forwarding);
  const grant = {
    event_id: 'provider-grant-added-1',
    at: '2026-11-18T17:06:00Z',
    operation: 'security.app_grant.observed',
    payload: {
      account_id: 'account-example',
      record_id: 'grant-observed-1',
      action: 'added',
      app_id: 'example-integration',
      app_label: 'Example Integration',
      scopes: ['calendar.read'],
      source: 'synthetic event test',
      verification_status: 'simulated'
    }
  };
  f.event(grant);
  const data = f.data;
  assert.equal(data.forwarding_rules.find(item => item.id === 'forwarding-observed-1').source, 'synthetic event test');
  assert.equal(data.app_grants.find(item => item.id === 'grant-observed-1').status, 'active');
  assert.equal(data.activity.at(-1).actor_class, 'Provider observation');
});

test('invalid and conflicting observations leave business state unchanged', () => {
  const f = fixture();
  const before = f.data;
  const wrongAccount = structuredClone(require('../examples/sign-in.json'));
  wrongAccount.payload.account_id = 'another-account';
  assert.throws(
    () => f.event(wrongAccount),
    error => error.code === 'invalid_event'
  );
  assert.deepEqual(f.data, before);

  const reusedId = structuredClone(require('../examples/sign-in.json'));
  reusedId.event_id = 'smoke-signin-01';
  assert.throws(
    () => f.event(reusedId),
    error => error.code === 'idempotency_conflict'
  );
  assert.deepEqual(f.data, before);
});
