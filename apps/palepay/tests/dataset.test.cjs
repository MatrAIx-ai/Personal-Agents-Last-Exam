'use strict';
// Evaluation dataset checks:
// 1. Reproducible coverage & no-generator-pattern check on data/seed.json;
// 2. History cutter at multiple mid-window dates produces valid seeds;
// 3. Real Core env.load_seed (< 2 MiB), full pagination of activity.list,
//    requests.list, splits.list, transfers.list matches export monthly counts,
//    and balance.get matches derived ledger balances.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');

const APP = path.resolve(__dirname, '..');
const REPO = path.resolve(APP, '../..');
const { analyze } = require('../scripts/coverage-report.cjs');
const { cutHistory } = require('../scripts/cut-history.cjs');
const { syncProvenance } = require('../scripts/sync-provenance.cjs');
const plugin = require('../plugin.cjs');

const TZ = 'America/Los_Angeles';
const fmtMonth = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' });
const localMonth = (iso) => fmtMonth.format(new Date(iso)).slice(0, 7);

describe('Evaluation dataset (2025-01-01 to 2026-12-31)', () => {
  it('passes coverage, monthly counts, size (< 2 MiB) and no-generator-pattern checks', () => {
    const rep = analyze(path.join(APP, 'data/seed.json'));
    assert.ok(rep.seed_bytes < 1.9 * 1024 * 1024, 'Compact seed must stay under 2 MiB');
    assert.equal(rep.empty_months.length, 0, 'Every month 2025-01..2026-12 must have payments and requests');
    assert.equal(rep.pattern_check.passed, true, 'Generator pattern check failed: ' + JSON.stringify(rep.pattern_check.flags));
    assert.ok(rep.totals.profiles >= 28);
    assert.ok(rep.totals.payments >= 550);
    assert.ok(rep.totals.requests >= 240);
    assert.ok(rep.totals.splits >= 24);
    assert.ok(rep.totals.transfers >= 45);
    assert.ok(rep.distinct_dates.global_deduplicated >= 400);
    assert.ok(rep.distinct_dates.earliest >= '2025-01-01');
    assert.ok(rep.distinct_dates.latest <= '2026-12-31');
    // Verify approved proposal monthly breakdown: 15-40 payments, 8-20 requests (with >= 4 from monthly rent split), 1-4 transfers.
    const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    for (const [ym, counts] of Object.entries(rep.by_month)) {
      assert.ok(counts.payments >= 15 && counts.payments <= 40, `Month ${ym} payments (${counts.payments}) outside 15-40`);
      assert.ok(counts.requests >= 8 && counts.requests <= 20, `Month ${ym} requests (${counts.requests}) outside 8-20`);
      assert.ok(counts.transfers >= 1 && counts.transfers <= 4, `Month ${ym} transfers (${counts.transfers}) outside 1-4`);
    }
    const rentSplits = seed.splits.filter((s) => /rent/i.test(s.title));
    assert.equal(rentSplits.length, 24, 'Expected 24 monthly rent splits across 2025-2026');
    const rentSplitIds = new Set(rentSplits.map((s) => s.split_id));
    const rentReqsByMonth = {};
    for (const rq of seed.requests) {
      if (rq.split_id && rentSplitIds.has(rq.split_id)) {
        const ym = localMonth(rq.created_at);
        rentReqsByMonth[ym] = (rentReqsByMonth[ym] || 0) + 1;
      }
    }
    for (const ym of Object.keys(rep.by_month)) {
      assert.ok((rentReqsByMonth[ym] || 0) >= 4, `Month ${ym} has only ${rentReqsByMonth[ym] || 0} rent-split requests (< 4)`);
    }
    const peakMonths = new Set(['2025-07', '2025-12', '2026-02', '2026-12']);
    const maxNonPeakPay = Math.max(
      ...Object.entries(rep.by_month)
        .filter(([ym]) => !peakMonths.has(ym))
        .map(([, c]) => c.payments)
    );
    for (const ym of peakMonths) {
      assert.ok(
        rep.by_month[ym].payments > maxNonPeakPay,
        `Peak month ${ym} (${rep.by_month[ym].payments} payments) must exceed max non-peak month (${maxNonPeakPay})`
      );
    }
  });

  it('cuts history cleanly at mid-window dates and reverts later transitions', () => {
    const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    // Cut mid-Tahoe split (2026-02-11T12:00:00-08:00, BEFORE Feb 12 15:30 adjustment):
    // split must restore exact pre-update $1,950 total and five $390 shares (1 paid, 4 open).
    const cut1 = cutHistory(seed, '2026-02-11T12:00:00-08:00');
    const tahoe = cut1.splits.find((s) => s.title.includes('Tahoe'));
    assert.ok(tahoe, 'Tahoe split should exist at 2026-02-11');
    assert.equal(tahoe.status, 'open');
    assert.equal(tahoe.total_cents, 195000, 'Pre-adjustment Tahoe total must be $1,950.00');
    assert.deepEqual(
      tahoe.shares.map((sh) => sh.amount_cents),
      [39000, 39000, 39000, 39000, 39000],
      'All five Tahoe shares must be $390.00 before Feb 12 adjustment'
    );
    const tahoeReqsBefore = tahoe.shares.map((sh) => cut1.requests.find((r) => r.payment_request_id === sh.payment_request_id));
    assert.equal(tahoeReqsBefore.filter((r) => r.status === 'paid').length, 1);
    assert.equal(tahoeReqsBefore.filter((r) => r.status === 'open').length, 4);

    // Cut AFTER Feb 12 15:30 adjustment (2026-02-12T16:00:00-08:00): $1,700 total (1 paid $390, 4 open $327.50).
    const cutAfterAdj = cutHistory(seed, '2026-02-12T16:00:00-08:00');
    const tahoeAfter = cutAfterAdj.splits.find((s) => s.title.includes('Tahoe'));
    assert.equal(tahoeAfter.total_cents, 170000);
    assert.deepEqual(
      tahoeAfter.shares.map((sh) => sh.amount_cents),
      [39000, 32750, 32750, 32750, 32750]
    );

    // Cut between Tessa friend request (2025-01-22 14:11) and acceptance (2025-01-23 09:42):
    // Tessa must appear in pending_friend_requests and NOT yet in friendships.
    const cutPendingFriend = cutHistory(seed, '2025-01-22T16:00:00-08:00');
    const pendingTessa = cutPendingFriend.pending_friend_requests.find((r) => r.profile_id === 'pr-tessa');
    assert.ok(pendingTessa, 'Tessa pending friend request must be restored at 2025-01-22 16:00');
    assert.equal(pendingTessa.sent_at, '2025-01-22T14:11:00-08:00');
    assert.match(String(pendingTessa.source_request_id || ''), /^req-.*friends-add$/, 'Tessa pending request must preserve original source_request_id');
    assert.ok(
      !cutPendingFriend.friendships.some((f) => f.pair.includes('pr-tessa') && f.pair.includes(seed.owner_profile_id)),
      'Tessa must not yet be in friendships before 2025-01-23'
    );
    const cutAcceptedFriend = cutHistory(seed, '2025-01-23T12:00:00-08:00');
    assert.ok(
      cutAcceptedFriend.friendships.some((f) => f.pair.includes('pr-tessa') && f.pair.includes(seed.owner_profile_id)),
      'Tessa must be in friendships after 2025-01-23 09:42'
    );
    assert.ok(!cutAcceptedFriend.pending_friend_requests.some((r) => r.profile_id === 'pr-tessa'));

    // Cut mid-2026 (2026-06-15T12:00:00-07:00): fewer payments, all balances derived cleanly.
    const cut2 = cutHistory(seed, '2026-06-15T12:00:00-07:00');
    assert.ok(cut2.payments.length < seed.payments.length);
    assert.ok(cut2.payments.length > cut1.payments.length);
    const bal = plugin.ledger.balances(cut2);
    assert.ok(bal.balance_cents >= 0 && bal.bank_balance_cents >= 0);

    // Cutting before a post-cut splits.update via Core preserves exact pre-update amounts via split history.
    const fixtureSeed = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/minimal.json'), 'utf8'));
    const updatedFixture = structuredClone(fixtureSeed);
    const sp = updatedFixture.splits.find((s) => s.split_id === 'sp-0001');
    sp.history = [
      {
        superseded_at: '2026-11-18T10:00:00-08:00',
        updated_at: sp.updated_at,
        total_cents: sp.total_cents,
        self_share_cents: sp.self_share_cents,
        note: sp.note,
        shares: sp.shares.map((sh) => ({
          ...sh,
          note: updatedFixture.requests.find((r) => r.payment_request_id === sh.payment_request_id).note,
        })),
      },
    ];
    sp.total_cents = 170000;
    sp.updated_at = '2026-11-18T10:00:00-08:00';
    for (const sh of sp.shares) {
      const rq = updatedFixture.requests.find((r) => r.payment_request_id === sh.payment_request_id);
      if (rq && rq.status === 'open') {
        sh.amount_cents = 32750;
        rq.amount_cents = 32750;
        rq.updated_at = '2026-11-18T10:00:00-08:00';
      }
    }
    const cutBeforeUpdate = cutHistory(updatedFixture, '2026-11-17T23:59:00-08:00');
    const cutSp = cutBeforeUpdate.splits.find((s) => s.split_id === 'sp-0001');
    assert.ok(cutSp);
    assert.equal(cutSp.status, 'open');
    assert.equal(cutSp.total_cents, 195000);
    const shareSum = cutSp.shares.reduce((s, sh) => {
      const rq = cutBeforeUpdate.requests.find((r) => r.payment_request_id === sh.payment_request_id);
      return s + rq.amount_cents;
    }, cutSp.self_share_cents);
    assert.equal(shareSum, cutSp.total_cents);

    // Provenance sync --check passes.
    const prov = syncProvenance({ check: true });
    assert.equal(prov.avatars, 16);
    const expectedLabels =
      seed.profiles.length +
      seed.payments.length +
      seed.requests.length +
      seed.splits.length +
      seed.transfers.length +
      seed.approvals.length +
      seed.ledger.length;
    assert.equal(prov.labels, expectedLabels);
  });

  it('loads into real Core via env.load_seed (< 2 MiB) and full paged queries match export monthly counts and balances', async () => {
    const { Client } = require(path.join(REPO, 'runtime/client.cjs'));
    const { prepare } = require(path.join(REPO, 'runtime/prepare.cjs'));
    const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    const clock = JSON.parse(fs.readFileSync(path.join(APP, 'data/clock.json'), 'utf8')).initial_time;
    const dataset = JSON.parse(fs.readFileSync(path.join(APP, 'data/dataset.json'), 'utf8'));
    const binding = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/binding.json'), 'utf8'));
    const policies = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/policies.json'), 'utf8'));
    const rep = analyze(path.join(APP, 'data/seed.json'));

    const payload = {
      data: seed,
      binding,
      policies,
      virtual_now: clock,
      bundle: {
        dataset,
        catalog: {
          schema_version: 'pale.asset-catalog.v1',
          catalog_id: 'palepay-eval-assets',
          app_id: 'palepay',
          dataset_ref: 'dataset.json',
          assets: [],
          extensions: [],
        },
        blobs: {},
      },
    };
    const reqBytes = Buffer.byteLength(JSON.stringify(payload));
    assert.ok(reqBytes < 2 * 1024 * 1024, `env.load_seed payload (${reqBytes} bytes) must stay under 2 MiB`);

    const prepared = prepare(APP);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'palepay-ds-'));
    const runId = 'palepay-ds-' + crypto.randomUUID().slice(0, 8);
    const infra = new Client('palepay', 'infra', runId, dir, 'ds-infra', { registry: prepared.registry });
    const agent = new Client('palepay', 'agent', runId, dir, 'ds-agent', { registry: prepared.registry });
    try {
      await infra.initialize();
      await agent.initialize();
      const snap = await infra.call('env.snapshot');
      const loaded = await infra.call('env.load_seed', {
        expected_version: snap.version,
        request_id: 'load-eval-dataset',
        ...payload,
      });
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));

      const pageAll = async (toolName, key) => {
        const all = [];
        let cursor = null;
        do {
          const res = await agent.call(toolName, { limit: 200, ...(cursor ? { cursor } : {}) });
          assert.equal(res.status, 'ok', JSON.stringify(res));
          all.push(...res[key]);
          cursor = res.next_cursor;
        } while (cursor);
        return all;
      };

      const payments = await pageAll('palepay.activity.list', 'payments');
      const requests = await pageAll('palepay.requests.list', 'requests');
      const splits = await pageAll('palepay.splits.list', 'splits');
      const transfers = await pageAll('palepay.transfers.list', 'transfers');

      // Group queried records by month in America/Los_Angeles and compare with export!
      const countMonths = (rows, field) => {
        const m = {};
        for (const r of rows) {
          const ym = localMonth(r[field]);
          m[ym] = (m[ym] || 0) + 1;
        }
        return m;
      };
      const qPay = countMonths(payments, 'completed_at');
      const qReq = countMonths(requests, 'created_at');
      const qSp = countMonths(splits, 'created_at');
      const qTr = countMonths(transfers, 'created_at');

      for (const [ym, exp] of Object.entries(rep.by_month)) {
        assert.equal(qPay[ym] || 0, exp.payments, `payments mismatch in ${ym}`);
        assert.equal(qReq[ym] || 0, exp.requests, `requests mismatch in ${ym}`);
        assert.equal(qSp[ym] || 0, exp.splits, `splits mismatch in ${ym}`);
        assert.equal(qTr[ym] || 0, exp.transfers, `transfers mismatch in ${ym}`);
      }

      const bal = await agent.call('palepay.balance.get', {});
      assert.equal(bal.balance_cents, rep.totals.derived_balance_cents);
      assert.equal(bal.bank_balance_cents, rep.totals.derived_bank_balance_cents);

      // Round 38 P1 #5: Record-only env.load_seed (without an explicit bundle) must succeed for valid seeds
      // containing active scripted grants AND consumed previews/approvals (records().length === objects().length).
      const { createDriver, copy: copySeed } = require('../scripts/driver.cjs');
      const minSeed = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/minimal.json'), 'utf8'));
      const minClock = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/clock.json'), 'utf8')).initial_time;
      const plusMin = (m) => new Date(Date.parse(minClock) + m * 60000).toISOString().replace('Z', '+00:00');
      const approvalBase = copySeed(minSeed);
      approvalBase.settings.approval_mode = 'required';
      const dApprovalSeed = createDriver({
        data: approvalBase,
        now: minClock,
      });
      dApprovalSeed.event({
        event_id: 'ev-rec-only-1',
        at: plusMin(1),
        operation: 'palepay.approval.recorded',
        payload: {
          approval_id: 'ap-rec-only-1',
          type: 'scripted',
          decision: 'granted',
          by_person_id: minSeed.owner_person_id,
          match: {
            kind: 'payment',
            counterparty_profile_id: 'pr-owen-1',
            amount_cents: 1500,
            funding_source: 'balance',
            audience: 'public',
            note: { exact: 'Record-only seed test' },
          },
        },
      });
      const snapBeforeRecOnly = await infra.call('env.snapshot');
      const recOnlyActive = await infra.call('env.load_seed', {
        expected_version: snapBeforeRecOnly.version,
        request_id: 'load-rec-only-active',
        data: copySeed(dApprovalSeed.data),
        binding,
        policies,
        virtual_now: plusMin(2),
      });
      assert.equal(recOnlyActive.status, 'ready', 'Record-only env.load_seed must accept active scripted approval: ' + JSON.stringify(recOnlyActive));
      const pvRecOnly = dApprovalSeed.call('palepay.payments.preview', {
        to_profile_id: 'pr-owen-1',
        amount_cents: 1500,
        funding_source: 'balance',
        audience: 'public',
        note: 'Record-only seed test',
      }).preview;
      assert.equal(
        dApprovalSeed.call('palepay.payments.send', {
          preview_id: pvRecOnly.preview_id,
          request_id: 'req-rec-only-send',
        }).status,
        'committed'
      );
      const snapBeforeRecOnlyUsed = await infra.call('env.snapshot');
      const recOnlyUsed = await infra.call('env.load_seed', {
        expected_version: snapBeforeRecOnlyUsed.version,
        request_id: 'load-rec-only-used',
        data: copySeed(dApprovalSeed.data),
        binding,
        policies,
        virtual_now: plusMin(3),
      });
      assert.equal(recOnlyUsed.status, 'ready', 'Record-only env.load_seed must accept consumed preview + used approval: ' + JSON.stringify(recOnlyUsed));
    } finally {
      await Promise.allSettled([infra.close(), agent.close()]);
      fs.rmSync(dir, { recursive: true, force: true });
      prepared.cleanup();
    }
  });

  it('sync-provenance CLI fails closed on missing or invalid --fee-file= argument spellings', () => {
    const { spawnSync } = require('node:child_process');
    const script = path.join(APP, 'scripts/sync-provenance.cjs');
    for (const args of [
      ['--check', '--fee-file=/no-such-fee-capture.html'],
      ['--check', '--fee-file='],
      ['--check', '--fee-file', '/no-such-fee-capture.html'],
      ['--check', '--fee-file'],
    ]) {
      const res = spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
      assert.notEqual(res.status, 0, `Expected non-zero exit for args ${JSON.stringify(args)}, got stdout=${res.stdout}`);
    }
  });
});
