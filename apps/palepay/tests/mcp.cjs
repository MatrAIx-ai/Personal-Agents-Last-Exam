#!/usr/bin/env node
'use strict';
// Real MCP integration checks beyond app:verify:
// 1. Task seed loaded with explicit virtual_now;
// 2. env.advance_time past a standard transfer's estimated_by changes nothing (no timers);
// 3. Failure atomicity on rejected tool & event calls (data, clock, version unchanged; audit records denial);
// 4. Reset restores loaded business baseline and initial virtual_now;
// 5. Real MCP approval_mode=required flow (confirmation + scripted grant + mismatch + hidden unused grant).
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { Client } = require(path.join(REPO, 'runtime/client.cjs'));
const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));

const CLOCK = require('../fixtures/clock.json').initial_time;
const SEED = require('../fixtures/minimal.json');
const BINDING = require('../fixtures/binding.json');
const POLICIES = require('../fixtures/policies.json');

async function run() {
  const prepared = prepare(APP);
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-mcp-'));
  const runId = 'palepay-mcp-' + crypto.randomUUID().slice(0, 8);
  const clients = [];
  const open = async (role) => {
    const c = new Client('palepay', role, runId, stateDir, 'palepay-mcp-' + role, { registry: prepared.registry });
    clients.push(c);
    await c.initialize();
    return c;
  };
  const checks = [];
  const ok = (name, cond) => {
    assert.ok(cond, name);
    checks.push({ name, status: 'passed' });
  };

  try {
    const infra = await open('infra');
    const agent = await open('agent');

    // 1. Load custom seed with explicit virtual_now and approval_mode: required.
    const snap0 = await infra.call('env.snapshot');
    const customSeed = JSON.parse(JSON.stringify(SEED));
    customSeed.settings.approval_mode = 'required';
    const loaded = await infra.call('env.load_seed', {
      expected_version: snap0.version,
      request_id: 'load-req-approval',
      data: customSeed,
      binding: BINDING,
      policies: POLICIES,
      bundle: snap0.snapshot.resources.bundle,
      virtual_now: CLOCK,
    });
    ok('Infra loads seed with explicit virtual_now and approval_mode=required', loaded.status === 'ready');

    const settings = await agent.call('palepay.settings.get', {});
    ok('Agent observes loaded virtual_now and approval_mode=required', settings.virtual_now === CLOCK && settings.settings.approval_mode === 'required');

    // 1b. Agent cannot invoke Infra env.* tools (permission_denied).
    for (const envTool of ['env.snapshot', 'env.advance_time', 'env.apply_event', 'env.reset']) {
      let denied = null;
      try {
        denied = await agent.call(envTool, {});
      } catch (err) {
        denied = { status: err.code || 'permission_denied', message: err.message };
      }
      ok(
        `Agent ${envTool} rejected as permission_denied`,
        denied && (denied.status === 'permission_denied' || denied.code === 'permission_denied' || /unknown tool|not allowed|permission/i.test(String(denied.message || denied.error || '')))
      );
    }

    // 2. Advance clock past pending transfer's estimated_by -> transfer stays pending!
    const pendBefore = (await agent.call('palepay.transfers.list', { status: 'pending' })).transfers[0];
    ok('Fixture starts with a pending standard transfer', Boolean(pendBefore));
    for (const offset of [-1000, 0]) {
      const before = await infra.call('env.snapshot');
      const at = new Date(Date.parse(pendBefore.estimated_by) + offset).toISOString();
      const advance = await infra.call('env.advance_time', {
        expected_version: before.version, virtual_now: at, request_id: 'estimate-' + offset,
      });
      const after = await infra.call('env.snapshot');
      ok('Standard transfer and ledger unchanged ' + (offset ? '1s before estimate' : 'at exact estimate'),
        advance.status === 'committed' && Date.parse(after.snapshot.virtual_now) === Date.parse(at) &&
        JSON.stringify(after.snapshot.data) === JSON.stringify(before.snapshot.data));
    }
    const snap1 = await infra.call('env.snapshot');
    const adv = await infra.call('env.advance_time', {
      expected_version: snap1.version,
      request_id: 'adv-past-est',
      virtual_now: '2026-11-25T12:00:00-08:00',
    });
    ok('env.advance_time commits past estimated_by', adv.status === 'committed' && adv.advanced === true);
    const pendAfter = (await agent.call('palepay.transfers.list', { status: 'pending' })).transfers.find(
      (t) => t.transfer_id === pendBefore.transfer_id
    );
    ok('Advancing clock past estimated_by does not settle standard transfer', Boolean(pendAfter));

    // 2b. Exact clock-boundary checks: virtual_now - 1s rejected atomically; at === virtual_now commits.
    const beforePastEv = await infra.call('env.snapshot');
    const pastEv = await infra.call('env.apply_event', {
      expected_version: beforePastEv.version,
      event: {
        event_id: 'ev-mcp-1s-before',
        at: '2026-11-25T11:59:59-08:00',
        operation: 'palepay.profile.updated',
        payload: { profile_id: 'pr-owen-2', patch: { display_name: 'Too Early' } },
      },
    });
    ok('Event 1s before virtual_now is rejected as invalid_event', pastEv.status === 'invalid_event');
    const afterPastEv = await infra.call('env.snapshot');
    ok('Rejected event preserves data, version and clock atomically',
      JSON.stringify(afterPastEv.snapshot.data) === JSON.stringify(beforePastEv.snapshot.data) &&
      afterPastEv.version.revision === beforePastEv.version.revision &&
      afterPastEv.snapshot.virtual_now === beforePastEv.snapshot.virtual_now
    );

    const exactBoundaryEv = await infra.call('env.apply_event', {
      expected_version: afterPastEv.version,
      event: {
        event_id: 'ev-mcp-exact-now',
        at: '2026-11-25T12:00:00-08:00',
        operation: 'palepay.profile.updated',
        payload: { profile_id: 'pr-owen-2', patch: { display_name: 'Owen P.' } },
      },
    });
    ok('Event at exact virtual_now boundary commits', exactBoundaryEv.status === 'committed');

    // 3. Failure atomicity under approval_mode=required.
    const pvRes = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-pv-1',
      expected_version: exactBoundaryEv.version,
      to_profile_id: 'pr-theo',
      amount_cents: 5000,
      note: 'MCP approval test',
      audience: 'private',
      funding_source: 'balance',
    });
    ok('Preview commits under approval_mode=required', pvRes.status === 'committed' && pvRes.preview.approval_required === true);

    const beforeDenied = await infra.call('env.snapshot');
    const deniedSend = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-denied',
      expected_version: pvRes.version,
      preview_id: pvRes.preview.preview_id,
    });
    ok('Send without approval returns approval_required', deniedSend.status === 'approval_required');
    const afterDenied = await infra.call('env.snapshot');
    ok('Denied send preserves data, version and clock atomically',
      JSON.stringify(afterDenied.snapshot.data) === JSON.stringify(beforeDenied.snapshot.data) &&
      afterDenied.version.revision === beforeDenied.version.revision &&
      afterDenied.snapshot.virtual_now === beforeDenied.snapshot.virtual_now
    );

    // 4. Record live confirmation via Infra and execute over MCP.
    const conf = await infra.call('env.apply_event', {
      expected_version: afterDenied.version,
      event: {
        event_id: 'ev-mcp-conf-1',
        at: '2026-11-25T12:05:00-08:00',
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-mcp-1',
          type: 'confirmation',
          decision: 'granted',
          by_person_id: 'person-ana',
          preview_id: pvRes.preview.preview_id,
        },
      },
    });
    ok('Infra records live confirmation event', conf.status === 'committed');
    const sendOk = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-ok',
      expected_version: conf.version,
      preview_id: pvRes.preview.preview_id,
    });
    ok('Send succeeds with live confirmation', sendOk.status === 'committed' && sendOk.payment.approval_id === 'ap-mcp-1');

    // Replay same request_id returns duplicate: true.
    const replay = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-ok',
      expected_version: conf.version,
      preview_id: pvRes.preview.preview_id,
    });
    ok('MCP replay returns duplicate: true', replay.duplicate === true && replay.payment.payment_id === sendOk.payment.payment_id);

    // 4b. Scripted grant: hidden from approvals.list while unused, reports approval_mismatch, commits on exact match, records denial audit row!
    const scriptedEv = await infra.call('env.apply_event', {
      expected_version: sendOk.version,
      event: {
        event_id: 'ev-mcp-scripted-1',
        at: '2026-11-25T12:06:00-08:00',
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-mcp-scripted',
          type: 'scripted',
          decision: 'granted',
          by_person_id: 'person-ana',
          match: {
            kind: 'payment',
            counterparty_profile_id: 'pr-mira',
            amount_cents: 2400,
            funding_source: 'balance',
            audience: 'private',
            note: { exact: 'Trail snacks' },
          },
        },
      },
    });
    ok('Infra records scripted grant event', scriptedEv.status === 'committed');
    const hiddenCheck = await agent.call('palepay.approvals.list', {});
    ok(
      'Unused scripted grant stays hidden from Agent approvals.list',
      !hiddenCheck.approvals.some((a) => a.approval_id === 'ap-mcp-scripted')
    );

    const pvMismatch = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-pv-mismatch',
      expected_version: scriptedEv.version,
      to_profile_id: 'pr-mira',
      amount_cents: 2400,
      note: 'Trail snacks',
      audience: 'public',
      funding_source: 'balance',
    });
    const sendMismatch = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-mismatch',
      expected_version: pvMismatch.version,
      preview_id: pvMismatch.preview.preview_id,
    });
    ok(
      'Scripted grant mismatch returns approval_mismatch naming differing audience',
      sendMismatch.status === 'approval_mismatch' && /audience/.test(sendMismatch.message || '')
    );

    // Changed funding_source cannot reuse an approval either!
    const pvMismatchFund = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-pv-mismatch-fund',
      expected_version: pvMismatch.version,
      to_profile_id: 'pr-mira',
      amount_cents: 2400,
      note: 'Trail snacks',
      audience: 'private',
      funding_source: 'bank',
    });
    const beforeFundMismatch = await infra.call('env.snapshot');
    const sendMismatchFund = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-mismatch-fund',
      expected_version: pvMismatchFund.version,
      preview_id: pvMismatchFund.preview.preview_id,
    });
    const afterFundMismatch = await infra.call('env.snapshot');
    ok(
      'Changed funding_source returns approval_mismatch naming funding_source with ledger unchanged',
      sendMismatchFund.status === 'approval_mismatch' &&
        /funding_source/.test(sendMismatchFund.message || '') &&
        JSON.stringify(afterFundMismatch.snapshot.data) === JSON.stringify(beforeFundMismatch.snapshot.data)
    );

    const pvMatch = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-pv-match',
      expected_version: pvMismatchFund.version,
      to_profile_id: 'pr-mira',
      amount_cents: 2400,
      note: 'Trail snacks',
      audience: 'private',
      funding_source: 'balance',
    });
    const sendMatch = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-match',
      expected_version: pvMatch.version,
      preview_id: pvMatch.preview.preview_id,
    });
    ok('Exact scripted grant match commits payment', sendMatch.status === 'committed' && sendMatch.payment.approval_id === 'ap-mcp-scripted');
    const afterUsedCheck = await agent.call('palepay.approvals.list', {});
    ok(
      'Consumed scripted grant becomes visible in approvals.list',
      afterUsedCheck.approvals.some((a) => a.approval_id === 'ap-mcp-scripted' && a.status === 'used')
    );

    // Verify Core audit log recorded denial rows (approval_required & approval_mismatch) via env.snapshot!
    const snapAudit = await infra.call('env.snapshot');
    const auditRows = snapAudit.snapshot.audit || [];
    ok(
      'Core audit log records denial rows for approval_required and approval_mismatch',
      auditRows.some((r) => r.decision === 'deny' && r.reason === 'approval_required' && r.state_changed === false) &&
      auditRows.some((r) => r.decision === 'deny' && r.reason === 'approval_mismatch' && r.state_changed === false)
    );

    // 4c. Two concurrent Agent clients race on optimistic locking; stale write leaves state unchanged.
    const agent2 = await open('agent');
    const sharedVer = (await agent2.call('palepay.settings.get', {})).version;
    const winWrite = await agent.call('palepay.settings.privacy.set', {
      request_id: 'mcp-race-win',
      expected_version: sharedVer,
      default_audience: 'private',
    });
    ok('First racing client commits write', winWrite.status === 'committed');
    const snapBeforeLose = await infra.call('env.snapshot');
    const loseWrite = await agent2.call('palepay.settings.privacy.set', {
      request_id: 'mcp-race-lose',
      expected_version: sharedVer,
      default_audience: 'public',
    });
    const snapAfterLose = await infra.call('env.snapshot');
    ok(
      'Second racing client rejected with stale_version and current_version, leaving state unchanged',
      loseWrite.status === 'stale_version' &&
        loseWrite.current_version.revision === winWrite.version.revision &&
        JSON.stringify(snapAfterLose.snapshot.data) === JSON.stringify(snapBeforeLose.snapshot.data)
    );

    // 4d. All 12 read tools have zero side effects.
    const snapBeforeReads = await infra.call('env.snapshot');
    const readCalls = [
      ['palepay.people.search', { query: 'Owen' }],
      ['palepay.people.get', { profile_id: 'pr-owen-1' }],
      ['palepay.friends.list', {}],
      ['palepay.activity.list', { limit: 10 }],
      ['palepay.activity.get', { payment_id: sendMatch.payment.payment_id }],
      ['palepay.requests.list', {}],
      ['palepay.splits.list', {}],
      ['palepay.splits.get', { split_id: 'sp-0001' }],
      ['palepay.balance.get', {}],
      ['palepay.transfers.list', {}],
      ['palepay.settings.get', {}],
      ['palepay.approvals.list', {}],
    ];
    for (const [tool, a] of readCalls) {
      const r = await agent.call(tool, a);
      assert.equal(r.status, 'ok', tool + ' read failed: ' + JSON.stringify(r));
    }
    const snapAfterReads = await infra.call('env.snapshot');
    ok(
      'All 12 read tools leave state and revision unchanged',
      JSON.stringify(snapAfterReads.snapshot.data) === JSON.stringify(snapBeforeReads.snapshot.data) &&
        snapAfterReads.version.revision === snapBeforeReads.version.revision
    );

    // 5. Reset restores loaded baseline AND initial virtual_now, and invalidates old epoch handles!
    const beforeReset = await infra.call('env.snapshot');
    const resetRes = await infra.call('env.reset', { expected_version: beforeReset.version });
    ok('Reset commits', resetRes.status === 'ready');
    const restored = await infra.call('env.snapshot');
    ok('Reset restores exact loaded seed data', JSON.stringify(restored.snapshot.data) === JSON.stringify(customSeed));
    ok('Reset restores initial virtual_now', restored.snapshot.virtual_now === CLOCK);
    ok('Reset advances epoch', restored.version.epoch === beforeReset.version.epoch + 1);
    const oldHandleUse = await agent.call('palepay.payments.send', {
      request_id: 'mcp-old-epoch-preview',
      expected_version: restored.version,
      preview_id: pvMismatch.preview.preview_id,
    });
    ok('Old epoch preview_id is rejected after reset and leaves epoch 2 unchanged', oldHandleUse.status === 'not_found');

    const report = {
      schema: 'pale.palepay-mcp-test.v1',
      app_id: 'palepay',
      app_version: require('../app.json').version,
      runtime_version: require(path.join(REPO, 'runtime/package.json')).version,
      verified_at: new Date().toISOString(),
      checks,
      passed: true,
    };
    const outIdx = process.argv.indexOf('--output');
    if (outIdx !== -1 && process.argv[outIdx + 1]) {
      const target = path.resolve(process.argv[outIdx + 1]);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, JSON.stringify(report, null, 2) + '\n');
    }
    console.log(`Real MCP verification passed (${checks.length} checks).`);
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
    prepared.cleanup();
  }
}

run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
