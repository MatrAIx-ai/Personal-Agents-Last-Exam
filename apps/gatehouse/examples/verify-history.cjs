'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {prepare} = require('../../../runtime/prepare.cjs');
const {Client} = require('../../../runtime/client.cjs');

async function verify() {
  const appDirectory = path.resolve(__dirname, '..');
  const seed = JSON.parse(fs.readFileSync(path.join(__dirname, 'history/seed.json'), 'utf8'));
  const events = JSON.parse(fs.readFileSync(path.join(__dirname, 'history/events.json'), 'utf8'));
  const report = JSON.parse(fs.readFileSync(path.join(appDirectory, 'contribution/history-report.json'), 'utf8'));
  const prepared = prepare(appDirectory);
  const clients = [];

  async function connect(role) {
    const client = new Client(
      prepared.app,
      role,
      'gatehouse-history-check',
      path.join(prepared.root, 'state'),
      'gatehouse-history-verifier',
      {registry: prepared.registry}
    );
    clients.push(client);
    await client.initialize();
    return client;
  }

  async function replay(infra, initialVersion) {
    let version = initialVersion;
    for (const event of events) {
      const applied = await infra.call('env.apply_event', {expected_version: version, event});
      assert.equal(applied.status, 'committed', `Event did not commit: ${event.event_id}`);
      version = applied.version;
    }
    return version;
  }

  try {
    const infra = await connect('infra');
    const agent = await connect('agent');
    const initial = await infra.call('env.snapshot');
    const pkg = prepared.model.get(prepared.app);
    const bundle = structuredClone(pkg.bundle);
    bundle.dataset.dataset_id = 'gatehouse-history-2025-2026-run';
    bundle.dataset.expected_counts.records = pkg.plugin.records(seed).length;
    const loaded = await infra.call('env.load_seed', {
      expected_version: initial.version,
      request_id: 'gatehouse-history-seed-v1',
      data: seed,
      binding: require('../fixtures/binding.json'),
      policies: require('../fixtures/policies.json'),
      bundle,
      virtual_now: '2025-01-01T00:00:00Z'
    });
    assert.equal(loaded.status, 'ready', 'Historical baseline did not load through Infra MCP');
    const baseline = await infra.call('env.snapshot');
    assert.deepEqual(baseline.snapshot.data, seed, 'Loaded baseline differs from generated seed');

    const completedVersion = await replay(infra, baseline.version);
    const completed = await infra.call('env.snapshot');
    assert.equal(completed.snapshot.data.activity.length, report.coverage.actual_record_count);
    assert.equal(completed.snapshot.virtual_now, events.at(-1).at);

    for (const month of report.months) {
      const [year, monthNumber] = month.month.split('-').map(Number);
      const finalDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
      const startAt = `${month.month}-01T00:00:00Z`;
      const endAt = `${month.month}-${String(finalDay).padStart(2, '0')}T23:59:59.999Z`;
      const actual = [];
      let cursor;
      do {
        const page = await agent.call('gatehouse.activity.list', {
          start_at: startAt,
          end_at: endAt,
          limit: 2,
          ...(cursor ? {cursor} : {})
        });
        actual.push(...page.items.map(projectEvent));
        cursor = page.next_cursor;
      } while (cursor);
      assert.deepEqual(actual, month.events, `Agent MCP history differs for ${month.month}`);
    }

    const sessionState = Object.fromEntries(completed.snapshot.data.sessions.map(item => [item.id, {status: item.status}]));
    const forwardingState = completed.snapshot.data.forwarding_rules.map(({id, status}) => ({id, status})).sort(byId);
    const grantState = completed.snapshot.data.app_grants.map(({id, status}) => ({id, status})).sort(byId);
    assert.deepEqual(sessionState, report.final_state.sessions);
    assert.deepEqual(forwardingState, report.final_state.forwarding_rules);
    assert.deepEqual(grantState, report.final_state.app_grants);

    const duplicate = await infra.call('env.apply_event', {
      expected_version: completedVersion,
      event: events[0]
    });
    assert.equal(duplicate.duplicate, true, 'An identical historical event was not deduplicated');
    assert.deepEqual((await infra.call('env.snapshot')).version, completed.version);

    const reset = await infra.call('env.reset', {expected_version: completed.version});
    assert.equal(reset.status, 'ready');
    const restored = await infra.call('env.snapshot');
    assert.deepEqual(restored.snapshot.data, seed, 'Reset did not restore the loaded history baseline');
    assert.equal(restored.snapshot.virtual_now, '2025-01-01T00:00:00Z');

    const replayedVersion = await replay(infra, restored.version);
    const replayed = await infra.call('env.snapshot');
    assert.deepEqual(replayed.snapshot.data, completed.snapshot.data, 'Reset and replay produced different business state');
    assert.equal(replayed.snapshot.virtual_now, completed.snapshot.virtual_now);
    for (const event of [events[0], events.at(-1)]) {
      const status = await infra.call('env.event_status', {event_id: event.event_id});
      assert.equal(status.receipt.event_id, event.event_id);
    }

    return {
      app_id: prepared.app,
      runtime_version: require('../../../runtime/package.json').version,
      event_count: events.length,
      month_count: report.months.length,
      first_event_id: events[0].event_id,
      last_event_id: events.at(-1).event_id,
      replay_version: replayedVersion,
      monthly_agent_queries: report.months.length,
      status: 'passed'
    };
  } finally {
    await Promise.allSettled(clients.map(client => client.close()));
    prepared.cleanup();
  }
}

function projectEvent(item) {
  return {
    event_id: item.event_id,
    at: item.at,
    operation: item.operation,
    record_type: item.record_type,
    action: item.action,
    target_id: item.target_id,
    outcome: item.outcome
  };
}

function byId(a, b) {
  return a.id.localeCompare(b.id);
}

if (require.main === module) {
  verify().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {verify};
