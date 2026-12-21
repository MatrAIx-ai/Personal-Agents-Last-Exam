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
  });

  it('cuts history cleanly at mid-window dates and reverts later transitions', () => {
    const seed = JSON.parse(fs.readFileSync(path.join(APP, 'data/seed.json'), 'utf8'));
    // Cut mid-Tahoe split (2026-02-11T12:00:00-08:00): split is open, 1 share paid, others still open!
    const cut1 = cutHistory(seed, '2026-02-11T12:00:00-08:00');
    const tahoe = cut1.splits.find((s) => s.title.includes('Tahoe'));
    assert.ok(tahoe, 'Tahoe split should exist at 2026-02-11');
    assert.equal(tahoe.status, 'open');

    // Cut mid-2026 (2026-06-15T12:00:00-07:00): fewer payments, all balances derived cleanly.
    const cut2 = cutHistory(seed, '2026-06-15T12:00:00-07:00');
    assert.ok(cut2.payments.length < seed.payments.length);
    assert.ok(cut2.payments.length > cut1.payments.length);
    const bal = plugin.ledger.balances(cut2);
    assert.ok(bal.balance_cents >= 0 && bal.bank_balance_cents >= 0);

    // P1-3: Cutting before a post-cut splits.update produces a valid seed and keeps the
    // known cutter limit explicit (request amounts reflect latest state when no amount_history is stored).
    const fixtureSeed = JSON.parse(fs.readFileSync(path.join(APP, 'fixtures/minimal.json'), 'utf8'));
    const updatedFixture = structuredClone(fixtureSeed);
    const sp = updatedFixture.splits.find((s) => s.split_id === 'sp-0001');
    sp.total_cents = 170000;
    sp.updated_at = '2026-11-18T10:00:00-08:00';
    for (const sh of sp.shares) {
      const rq = updatedFixture.requests.find((r) => r.payment_request_id === sh.payment_request_id);
      if (rq && rq.status === 'open') {
        rq.amount_cents = 32750;
        rq.updated_at = '2026-11-18T10:00:00-08:00';
      }
    }
    const cutBeforeUpdate = cutHistory(updatedFixture, '2026-11-17T23:59:00-08:00');
    const cutSp = cutBeforeUpdate.splits.find((s) => s.split_id === 'sp-0001');
    assert.ok(cutSp);
    assert.equal(cutSp.status, 'open');
    // Sum of cut split shares always equals cut split total_cents so validateSeed passes.
    const shareSum = cutSp.shares.reduce((s, sh) => {
      const rq = cutBeforeUpdate.requests.find((r) => r.payment_request_id === sh.payment_request_id);
      return s + rq.amount_cents;
    }, cutSp.self_share_cents);
    assert.equal(shareSum, cutSp.total_cents);

    // Provenance sync --check passes.
    const prov = syncProvenance({ check: true });
    assert.equal(prov.avatars, 16);
    assert.ok(prov.labels >= 2100);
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
    } finally {
      await Promise.allSettled([infra.close(), agent.close()]);
      fs.rmSync(dir, { recursive: true, force: true });
      prepared.cleanup();
    }
  });
});
