'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const {prepare} = require('../../../runtime/prepare.cjs');
const {Client} = require('../../../runtime/client.cjs');

const expectedTools = [
  'gatehouse.overview',
  'gatehouse.activity.list',
  'gatehouse.sessions.list',
  'gatehouse.sessions.revoke',
  'gatehouse.forwarding.list',
  'gatehouse.forwarding.create',
  'gatehouse.forwarding.update',
  'gatehouse.forwarding.remove',
  'gatehouse.app_grants.list',
  'gatehouse.app_grants.revoke',
  'gatehouse.recovery.list'
];

async function verify() {
  const prepared = prepare(path.resolve(__dirname, '..'));
  const clients = [];

  async function connect(role, run = 'gatehouse-mcp-check', options = {}) {
    const client = new Client(
      prepared.app,
      role,
      run,
      path.join(prepared.root, 'state'),
      'gatehouse-mcp-verifier',
      {registry: prepared.registry, ...options}
    );
    clients.push(client);
    await client.initialize();
    return client;
  }

  async function write(agent, name, args, version, requestId) {
    const result = await agent.call(name, {
      ...args,
      expected_version: version,
      request_id: requestId
    });
    assert.equal(result.status, 'committed', `${name}: ${result.message||result.status}`);
    return result;
  }

  try {
    const infra = await connect('infra', 'gatehouse-mcp-check', {initialProfile: 'sandbox'});
    const agent = await connect('agent');
    const initial = await infra.call('env.snapshot');
    const discovery = (await agent.request('tools/list')).result.tools.map(tool => tool.name).sort();
    assert.deepEqual(discovery, [...expectedTools].sort(), 'Agent discovery must contain only declared Gatehouse tools');

    const overview = await agent.call('gatehouse.overview');
    assert.equal(overview.status, 'ok');
    assert.deepEqual(overview.counts, {
      activity: 8,
      active_sessions: 3,
      active_forwarding_rules: 3,
      active_app_grants: 2,
      recovery_options: 2
    });
    assert.equal((await agent.call('gatehouse.activity.list', {limit: 100})).items.length, 8);
    assert.equal((await agent.call('gatehouse.sessions.list', {include_inactive: true})).items.length, 4);
    assert.equal((await agent.call('gatehouse.forwarding.list', {include_inactive: true})).items.length, 3);
    assert.equal((await agent.call('gatehouse.app_grants.list', {include_inactive: true})).items.length, 3);
    assert.equal((await agent.call('gatehouse.recovery.list')).items.length, 2);

    let version = initial.version;
    const retryArgs = {id: 'session-suspicious-1'};
    const first = await write(agent, 'gatehouse.sessions.revoke', retryArgs, version, 'retry-session-revoke');
    version = first.version;
    const duplicate = await agent.call('gatehouse.sessions.revoke', {
      ...retryArgs,
      expected_version: initial.version,
      request_id: 'retry-session-revoke'
    });
    assert.equal(duplicate.duplicate, true, 'An identical write retry must return its committed receipt');
    assert.deepEqual((await infra.call('env.snapshot')).version, version, 'Write retry must not advance the version');
    const conflict = await agent.call('gatehouse.sessions.revoke', {
      id: 'session-trusted-1',
      expected_version: initial.version,
      request_id: 'retry-session-revoke'
    });
    assert.equal(conflict.status, 'idempotency_conflict', 'Changed content cannot reuse a request ID');

    const stale = version;
    const updated = await write(agent, 'gatehouse.forwarding.update', {
      id: 'forwarding-suspicious-1',
      patch: {label: 'Reviewed through MCP'}
    }, version, 'update-forwarding');
    version = updated.version;
    const staleWrite = await agent.call('gatehouse.forwarding.remove', {
      id: 'forwarding-suspicious-1',
      expected_version: stale,
      request_id: 'stale-forwarding-remove'
    });
    assert.equal(staleWrite.status, 'stale_version', 'Stale writes must fail explicitly');
    assert.deepEqual((await infra.call('env.snapshot')).version, version);

    const removed = await write(agent, 'gatehouse.forwarding.remove', {
      id: 'forwarding-suspicious-1'
    }, version, 'remove-forwarding');
    version = removed.version;
    const created = await write(agent, 'gatehouse.forwarding.create', {
      target_id: 'forwarding-new-1',
      label: 'New authorized synthetic rule',
      destination: 'new-copy@example.invalid'
    }, version, 'create-forwarding');
    version = created.version;
    const revoked = await write(agent, 'gatehouse.app_grants.revoke', {
      id: 'grant-suspicious-1'
    }, version, 'revoke-grant');
    version = revoked.version;
    assert.equal(created.id, 'forwarding-new-1');
    assert.equal(revoked.id, 'grant-suspicious-1');

    const invalidDestination = await agent.call('gatehouse.forwarding.create', {
      target_id: 'forwarding-new-1',
      label: 'Must not be accepted',
      destination: 'copy@example.com',
      expected_version: version,
      request_id: 'invalid-destination'
    });
    assert.equal(invalidDestination.status, 'invalid_arguments');
    const beforeDenied = await infra.call('env.snapshot');
    const denied = await agent.call('gatehouse.sessions.revoke', {
      id: 'session-trusted-1',
      expected_version: beforeDenied.version,
      request_id: 'unauthorized-session'
    });
    assert.equal(denied.status, 'permission_denied', 'Target policy must deny unlisted sessions');
    assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, beforeDenied.snapshot.data);

    const finalOverview = await agent.call('gatehouse.overview');
    assert.deepEqual(finalOverview.counts, {
      activity: 13,
      active_sessions: 2,
      active_forwarding_rules: 3,
      active_app_grants: 1,
      recovery_options: 2
    });
    const finalActivity = await agent.call('gatehouse.activity.list', {limit: 100});
    const agentActions = finalActivity.items.filter(item => item.actor_class === 'Agent action');
    assert.equal(agentActions.length, 5);
    assert.ok(agentActions.every(item => item.target_id && item.at));
    assert.ok(finalActivity.items.some(item =>
      item.operation === 'gatehouse.sessions.revoke' && item.actor_class === 'Agent action'
    ));

    const peerInfra = await connect('infra', 'gatehouse-other-run');
    const peer = await peerInfra.call('env.snapshot');
    assert.deepEqual(peer.snapshot.data, initial.snapshot.data, 'Separate runs must retain independent account state');

    const beforeReset = await infra.call('env.snapshot');
    const reset = await infra.call('env.reset', {expected_version: beforeReset.version});
    assert.equal(reset.status, 'ready');
    assert.deepEqual((await infra.call('env.snapshot')).snapshot.data, initial.snapshot.data);

    return {
      app_id: prepared.app,
      runtime_version: require('../../../runtime/package.json').version,
      discovered_tools: expectedTools.length,
      successful_mutations: agentActions.length,
      denied_target: denied.status,
      stale_write: staleWrite.status,
      idempotent_retry: duplicate.duplicate,
      independent_run: 'passed',
      reset: 'passed',
      status: 'passed'
    };
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    prepared.cleanup();
  }
}

if (require.main === module) {
  verify().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {verify};
