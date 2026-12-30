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

    // 5. Reset restores loaded baseline AND initial virtual_now, and binds preview IDs to epoch
    // so old handles are rejected EVEN AFTER new same-sequence previews are created in the new epoch!
    const snapPreReset = await infra.call('env.snapshot');
    const pvReqOld = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-old-req-pv',
      expected_version: snapPreReset.version,
      for_request: 'rq-in-001',
      audience: 'friends',
      funding_source: 'balance',
    });
    assert.equal(pvReqOld.status, 'committed');
    const pvTrOld = await agent.call('palepay.transfers.preview', {
      request_id: 'mcp-old-tr-pv',
      expected_version: pvReqOld.version,
      amount_cents: 1000,
      speed: 'standard',
    });
    assert.equal(pvTrOld.status, 'committed');

    const beforeReset = await infra.call('env.snapshot');
    const resetRes = await infra.call('env.reset', { expected_version: beforeReset.version });
    ok('Reset commits', resetRes.status === 'ready');
    const restored = await infra.call('env.snapshot');
    ok('Reset restores exact loaded seed data', JSON.stringify(restored.snapshot.data) === JSON.stringify(customSeed));
    ok('Reset restores initial virtual_now', restored.snapshot.virtual_now === CLOCK);
    ok('Reset advances epoch', restored.version.epoch === beforeReset.version.epoch + 1);

    // Now create fresh previews in the new epoch (same counter positions, different terms!) for all 3 kinds.
    const pvNewPay = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-new-epoch-pay-pv',
      expected_version: restored.version,
      to_profile_id: 'pr-theo',
      amount_cents: 25000,
      note: 'New epoch payment',
      audience: 'private',
      funding_source: 'balance',
    });
    assert.equal(pvNewPay.status, 'committed');
    const pvNewReq = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-new-epoch-req-pv',
      expected_version: pvNewPay.version,
      for_request: 'rq-in-001',
      audience: 'private',
      funding_source: 'bank',
    });
    assert.equal(pvNewReq.status, 'committed');
    const pvNewTr = await agent.call('palepay.transfers.preview', {
      request_id: 'mcp-new-epoch-tr-pv',
      expected_version: pvNewReq.version,
      amount_cents: 5000,
      speed: 'instant',
    });
    assert.equal(pvNewTr.status, 'committed');
    ok(
      'New-epoch preview IDs are distinct from old-epoch preview IDs',
      pvNewPay.preview.preview_id !== pvMismatch.preview.preview_id &&
        pvNewReq.preview.preview_id !== pvReqOld.preview.preview_id &&
        pvNewTr.preview.preview_id !== pvTrOld.preview.preview_id
    );

    const epoch2SnapBefore = await infra.call('env.snapshot');
    const oldPayUse = await agent.call('palepay.payments.send', {
      request_id: 'mcp-old-epoch-preview',
      expected_version: epoch2SnapBefore.version,
      preview_id: pvMismatch.preview.preview_id,
    });
    const oldReqUse = await agent.call('palepay.requests.respond', {
      request_id: 'mcp-old-epoch-req-preview',
      expected_version: epoch2SnapBefore.version,
      payment_request_id: 'rq-in-001',
      decision: 'accept',
      preview_id: pvReqOld.preview.preview_id,
    });
    const oldTrUse = await agent.call('palepay.transfers.create', {
      request_id: 'mcp-old-epoch-tr-preview',
      expected_version: epoch2SnapBefore.version,
      preview_id: pvTrOld.preview.preview_id,
    });
    const oldConfEvent = await infra.call('env.apply_event', {
      expected_version: epoch2SnapBefore.version,
      event: {
        event_id: 'ev-mcp-old-epoch-conf',
        at: '2026-11-18T09:05:00-08:00',
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-old-epoch-conf',
          type: 'confirmation',
          decision: 'granted',
          by_person_id: 'person-ana',
          preview_id: pvMismatch.preview.preview_id,
        },
      },
    });
    const epoch2SnapAfter = await infra.call('env.snapshot');
    ok(
      'Old-epoch preview handles fail after reset even when new-epoch previews exist (payment, request, transfer, live confirmation)',
      oldPayUse.status === 'not_found' &&
        oldReqUse.status === 'not_found' &&
        oldTrUse.status === 'not_found' &&
        oldConfEvent.status === 'invalid_event' &&
        epoch2SnapAfter.version.revision === epoch2SnapBefore.version.revision &&
        JSON.stringify(epoch2SnapAfter.snapshot.data) === JSON.stringify(epoch2SnapBefore.snapshot.data)
    );

    // 6. env.load_seed rejects snapshots containing open single-use previews so old handles cannot enter a new epoch.
    const loadOpenPv = await infra.call('env.load_seed', {
      expected_version: epoch2SnapAfter.version,
      request_id: 'mcp-load-open-preview-reject',
      data: epoch2SnapAfter.snapshot.data,
      binding: epoch2SnapAfter.snapshot.binding,
      policies: epoch2SnapAfter.snapshot.policies,
      virtual_now: CLOCK,
    });
    ok('env.load_seed rejects snapshots carrying open previews', loadOpenPv.status === 'invalid_seed');

    // 7. env.load_seed rejects a canceled split carrying an open payable share without mutating state/ledger/notifications.
    const badSplitSeed = JSON.parse(JSON.stringify(SEED));
    const badSp = badSplitSeed.splits.find((s) => s.split_id === 'sp-0001');
    badSp.status = 'canceled';
    badSp.canceled_at = CLOCK;
    const beforeBadSplitSnap = await infra.call('env.snapshot');
    const loadCanceledWithOpenShare = await infra.call('env.load_seed', {
      expected_version: beforeBadSplitSnap.version,
      request_id: 'mcp-load-canceled-split-open-share-reject',
      data: badSplitSeed,
      binding: BINDING,
      policies: POLICIES,
      bundle: beforeBadSplitSnap.snapshot.resources.bundle,
      virtual_now: CLOCK,
    });
    const afterBadSplitSnap = await infra.call('env.snapshot');
    ok(
      'env.load_seed rejects canceled split with open share and leaves ledger/notifications unchanged',
      loadCanceledWithOpenShare.status === 'invalid_seed' &&
        afterBadSplitSnap.version.epoch === beforeBadSplitSnap.version.epoch &&
        afterBadSplitSnap.version.revision === beforeBadSplitSnap.version.revision &&
        JSON.stringify(afterBadSplitSnap.snapshot.data.ledger) === JSON.stringify(beforeBadSplitSnap.snapshot.data.ledger) &&
        JSON.stringify(afterBadSplitSnap.snapshot.data.notifications) === JSON.stringify(beforeBadSplitSnap.snapshot.data.notifications)
    );

    // 8. env.load_seed rejects a request whose split_id has no matching share in that split, leaving state/ledger/notifications unchanged.
    const orphanReqSeed = JSON.parse(JSON.stringify(SEED));
    orphanReqSeed.requests.find((r) => r.payment_request_id === 'rq-0013').split_id = 'sp-0001';
    const beforeOrphanSnap = await infra.call('env.snapshot');
    const loadOrphanReq = await infra.call('env.load_seed', {
      expected_version: beforeOrphanSnap.version,
      request_id: 'mcp-load-orphan-split-req-reject',
      data: orphanReqSeed,
      binding: BINDING,
      policies: POLICIES,
      bundle: beforeOrphanSnap.snapshot.resources.bundle,
      virtual_now: CLOCK,
    });
    const afterOrphanSnap = await infra.call('env.snapshot');
    ok(
      'env.load_seed rejects split-linked request missing from parent shares and leaves ledger/notifications unchanged',
      loadOrphanReq.status === 'invalid_seed' &&
        afterOrphanSnap.version.epoch === beforeOrphanSnap.version.epoch &&
        afterOrphanSnap.version.revision === beforeOrphanSnap.version.revision &&
        JSON.stringify(afterOrphanSnap.snapshot.data.ledger) === JSON.stringify(beforeOrphanSnap.snapshot.data.ledger) &&
        JSON.stringify(afterOrphanSnap.snapshot.data.notifications) === JSON.stringify(beforeOrphanSnap.snapshot.data.notifications)
    );

    // 9. env.load_seed rejects a spent scripted approval tampered back to status='active', leaving state/ledger/notifications unchanged.
    const grantSeed = JSON.parse(JSON.stringify(SEED));
    grantSeed.settings.approval_mode = 'required';
    const vPreGrant = (await infra.call('env.snapshot')).version;
    const loadedGrant = await infra.call('env.load_seed', {
      expected_version: vPreGrant,
      request_id: 'mcp-load-for-spent-approval-check',
      data: grantSeed,
      binding: BINDING,
      policies: POLICIES,
      bundle: afterOrphanSnap.snapshot.resources.bundle,
      virtual_now: CLOCK,
    });
    assert.equal(loadedGrant.status, 'ready');
    const grantEvRes = await infra.call('env.apply_event', {
      expected_version: loadedGrant.version,
      event: {
        event_id: 'ev-mcp-scripted-grant-spent',
        at: CLOCK,
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-mcp-spent-1',
          type: 'scripted',
          decision: 'granted',
          by_person_id: 'person-ana',
          match: {
            kind: 'payment',
            counterparty_profile_id: 'pr-mira',
            amount_cents: 500,
            funding_source: 'balance',
            audience: 'private',
            note: { exact: 'MCP spent grant test' },
          },
        },
      },
    });
    assert.equal(grantEvRes.status, 'committed');
    const pvSpent = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-pv-spent-1',
      expected_version: (await agent.call('palepay.settings.get', {})).version,
      to_profile_id: 'pr-mira',
      amount_cents: 500,
      note: 'MCP spent grant test',
      audience: 'private',
      funding_source: 'balance',
    });
    const sentSpent = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-spent-1',
      expected_version: pvSpent.version,
      preview_id: pvSpent.preview.preview_id,
    });
    assert.equal(sentSpent.status, 'committed');
    const spentSnap = await infra.call('env.snapshot');
    const tamperedApSeed = JSON.parse(JSON.stringify(spentSnap.snapshot.data));
    tamperedApSeed.approvals.find((a) => a.approval_id === 'ap-mcp-spent-1').status = 'active';
    const loadTamperedAp = await infra.call('env.load_seed', {
      expected_version: spentSnap.version,
      request_id: 'mcp-load-tampered-spent-approval-reject',
      data: tamperedApSeed,
      binding: BINDING,
      policies: POLICIES,
      bundle: spentSnap.snapshot.resources.bundle,
      virtual_now: CLOCK,
    });
    const afterTamperedApSnap = await infra.call('env.snapshot');
    ok(
      'env.load_seed rejects spent scripted approval marked active and leaves ledger/notifications unchanged',
      loadTamperedAp.status === 'invalid_seed' &&
        afterTamperedApSnap.version.epoch === spentSnap.version.epoch &&
        afterTamperedApSnap.version.revision === spentSnap.version.revision &&
        JSON.stringify(afterTamperedApSnap.snapshot.data.ledger) === JSON.stringify(spentSnap.snapshot.data.ledger) &&
        JSON.stringify(afterTamperedApSnap.snapshot.data.notifications) === JSON.stringify(spentSnap.snapshot.data.notifications)
    );

    // 10. env.load_seed rejects reactivation of a co-consumed secondary scripted grant (live confirmation + scripted grant)
    // even when its used_at and used_by_object_id fields are cleared.
    const coGrantEv = await infra.call('env.apply_event', {
      expected_version: afterTamperedApSnap.version,
      event: {
        event_id: 'ev-mcp-co-scripted-grant',
        at: CLOCK,
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-mcp-co-scripted',
          type: 'scripted',
          decision: 'granted',
          by_person_id: 'person-ana',
          match: {
            kind: 'payment',
            counterparty_profile_id: 'pr-mira',
            amount_cents: 600,
            funding_source: 'balance',
            audience: 'private',
            note: { exact: 'MCP co-consumed grant test' },
          },
        },
      },
    });
    assert.equal(coGrantEv.status, 'committed');
    const pvCo = await agent.call('palepay.payments.preview', {
      request_id: 'mcp-pv-co-1',
      expected_version: coGrantEv.version,
      to_profile_id: 'pr-mira',
      amount_cents: 600,
      note: 'MCP co-consumed grant test',
      audience: 'private',
      funding_source: 'balance',
    });
    const coConfEv = await infra.call('env.apply_event', {
      expected_version: pvCo.version,
      event: {
        event_id: 'ev-mcp-co-confirm',
        at: CLOCK,
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-mcp-co-confirm',
          type: 'confirmation',
          decision: 'granted',
          by_person_id: 'person-ana',
          preview_id: pvCo.preview.preview_id,
        },
      },
    });
    assert.equal(coConfEv.status, 'committed');
    const sentCo = await agent.call('palepay.payments.send', {
      request_id: 'mcp-send-co-1',
      expected_version: coConfEv.version,
      preview_id: pvCo.preview.preview_id,
    });
    assert.equal(sentCo.status, 'committed');
    const coSnap = await infra.call('env.snapshot');
    const tamperedCoSeed = JSON.parse(JSON.stringify(coSnap.snapshot.data));
    const secAp = tamperedCoSeed.approvals.find((a) => a.approval_id === 'ap-mcp-co-scripted');
    secAp.status = 'active';
    secAp.used_at = null;
    secAp.used_by_object_id = null;
    const loadTamperedCo = await infra.call('env.load_seed', {
      expected_version: coSnap.version,
      request_id: 'mcp-load-tampered-co-approval-reject',
      data: tamperedCoSeed,
      binding: BINDING,
      policies: POLICIES,
      bundle: coSnap.snapshot.resources.bundle,
      virtual_now: CLOCK,
    });
    const afterTamperedCoSnap = await infra.call('env.snapshot');
    ok(
      'env.load_seed rejects reactivated co-consumed secondary scripted grant and leaves ledger/notifications unchanged',
      loadTamperedCo.status === 'invalid_seed' &&
        afterTamperedCoSnap.version.epoch === coSnap.version.epoch &&
        afterTamperedCoSnap.version.revision === coSnap.version.revision &&
        JSON.stringify(afterTamperedCoSnap.snapshot.data.ledger) === JSON.stringify(coSnap.snapshot.data.ledger) &&
        JSON.stringify(afterTamperedCoSnap.snapshot.data.notifications) === JSON.stringify(coSnap.snapshot.data.notifications)
    );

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
