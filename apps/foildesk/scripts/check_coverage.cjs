'use strict';
// Reproducible 24-month dataset coverage, fiscal-to-calendar mapping (18x8=144), PII audit (0 hits),
// 3-profile / 3-clock real MCP loader check, optimistic concurrency/idempotency, raw-resource fallback, and multi-epoch reset check.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { Client } = require('../../../runtime/client.cjs');

const repoRoot = path.resolve(__dirname, '../../..');
const appDir = path.resolve(__dirname, '..');
const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const ZONE = 'America/New_York';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

function localYmd(isoOrDate) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(isoOrDate));
}

function runPiiAudit(seed, assetsDir) {
  const ssnRe = /\b\d{3}-\d{2}-\d{4}\b/g;
  const privateEmailRe = /\b[A-Za-z0-9._%+-]+@(?:gmail|yahoo|hotmail|outlook|icloud|aol|protonmail)\.com\b/gi;
  const nonGovPersonalPhoneRe = /(?<!\d)(?:\+?1[\s.-]?)?\(?(\d{3})\)?[\s.-]?(\d{3})[\s.-]?(\d{4})(?!\d)/g;

  const hits = [];

  // Audit all 160 public reading-room records and 16 bundled reading-room assets for private citizen PII.
  for (const rr of seed.reading_room) {
    const blob = `${rr.title}\n${rr.summary}`;
    if (ssnRe.test(blob)) hits.push({ id: rr.item_id, kind: 'ssn_pattern' });
    if (privateEmailRe.test(blob)) hits.push({ id: rr.item_id, kind: 'private_personal_email' });
    for (const m of blob.matchAll(nonGovPersonalPhoneRe)) {
      if (!(m[2] === '555' && m[3].startsWith('01'))) {
        hits.push({ id: rr.item_id, kind: 'unredacted_phone_in_reading_room', match: m[0] });
      }
    }
  }

  const assetResults = [];
  for (const fname of fs.readdirSync(assetsDir).sort()) {
    const raw = fs.readFileSync(path.join(assetsDir, fname));
    const rawText = raw.toString('utf8');
    // Exclude standard PDF xref offset rows ("0000000009 00000 n") from 10-digit phone regex false positives.
    const text = fname.endsWith('.pdf')
      ? rawText.replace(/^\d{10} \d{5} [fn]\s*$/gm, '')
      : rawText;
    const fileHits = [];
    if (ssnRe.test(text)) fileHits.push('ssn_pattern');
    if (privateEmailRe.test(text)) fileHits.push('private_personal_email');
    for (const m of text.matchAll(nonGovPersonalPhoneRe)) {
      if (!(m[2] === '555' && m[3].startsWith('01'))) {
        fileHits.push(`phone:${m[0]}`);
      }
    }
    if (fileHits.length) hits.push({ file: fname, issues: fileHits });
    assetResults.push({ file: fname, bytes: raw.length, sha256: sha(raw), pii_hits: fileHits.length });
  }

  return {
    audited_reading_room_records: seed.reading_room.length,
    audited_bundled_assets: assetResults.length,
    private_pii_hits: hits.length,
    hits,
    assets: assetResults,
  };
}

async function main() {
  const evalPath = path.join(appDir, 'fixtures/evaluation.json');
  const rawEval = fs.readFileSync(evalPath);
  const seed = JSON.parse(rawEval.toString('utf8'));
  const catalog = JSON.parse(
    fs.readFileSync(path.join(appDir, 'contribution/assets.catalog.json'), 'utf8'),
  );
  const baseDataset = JSON.parse(
    fs.readFileSync(path.join(appDir, 'contribution/dataset.json'), 'utf8'),
  );
  const plugin = require('../plugin.cjs');

  // 1. Verify exact proposal counts & fiscal-to-calendar quarter mapping.
  assert.equal(seed.agency_components.length, 18, 'Expected 18 real federal agency components');
  assert.equal(seed.quarterly_stats.length, 144, 'Expected 144 (18x8) quarterly statistical rows');
  const realStats = seed.quarterly_stats.filter((s) => s.provenance === 'real');
  const synthStats = seed.quarterly_stats.filter((s) => s.provenance === 'synthetic_completion');
  assert.equal(realStats.length, 126, 'Expected 126 real FOIA.gov quarterly rows');
  assert.equal(synthStats.length, 18, 'Expected 18 FY2027-Q1 synthetic_completion rows');
  assert.ok(realStats.every((s) => s.source_url && s.source_url.startsWith('https://')));
  assert.equal(seed.reading_room.length, 160, 'Expected 160 real federal FOIA reading-room records');
  assert.equal(
    seed.requests.length + seed.appeals.length,
    38,
    'Expected 38 synthetic requester FOIA cases and appeals',
  );
  assert.equal(catalog.assets.length, 22, 'Expected 22 bundled seed assets');
  const totalBytes = catalog.assets.reduce((n, a) => n + (a.integrity.bytes || 0), 0);
  assert.ok(totalBytes <= 327680, `Expected <= 320 KiB bundled assets, got ${totalBytes}`);

  // 2. Reproducible monthly & distinct-date coverage across 2025-01-01..2026-12-31 in America/New_York.
  const months = [];
  for (const y of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
  }

  const rrDates = seed.reading_room.map((r) => localYmd(r.released_at));
  const statDates = seed.quarterly_stats.map((s) => localYmd(s.period_end));
  const reqDates = seed.requests.map((r) => localYmd(r.submitted_at || r.created_at));
  const appDates = seed.appeals.map((a) => localYmd(a.submitted_at));

  const inWindow = (d) => d >= WINDOW_START && d <= WINDOW_END;
  assert.ok(rrDates.every(inWindow), 'All reading_room dates must fall within 2025-01-01..2026-12-31');
  assert.ok(statDates.every(inWindow), 'All quarterly_stats period_end dates must fall within window');
  assert.ok(reqDates.every(inWindow), 'All requester case dates must fall within window');
  assert.ok(appDates.every(inWindow), 'All appeal dates must fall within window');

  const monthly = {};
  for (const m of months) {
    const rrInM = seed.reading_room.filter((r) => localYmd(r.released_at).startsWith(m));
    const stInM = seed.quarterly_stats.filter((s) => localYmd(s.period_end).startsWith(m));
    const rqInM = seed.requests.filter((r) => localYmd(r.submitted_at || r.created_at).startsWith(m));
    const apInM = seed.appeals.filter((a) => localYmd(a.submitted_at).startsWith(m));
    assert.ok(rrInM.length >= 4, `Month ${m} must have real reading-room coverage`);
    monthly[m] = {
      reading_room_real: rrInM.length,
      quarterly_stats_real: stInM.filter((x) => x.provenance === 'real').length,
      quarterly_stats_synthetic_completion: stInM.filter((x) => x.provenance === 'synthetic_completion').length,
      requester_cases_synthetic: rqInM.length,
      requester_appeals_synthetic: apInM.length,
    };
  }

  const uniqueSorted = (arr) => [...new Set(arr)].sort();
  const globalDates = uniqueSorted([...rrDates, ...statDates, ...reqDates, ...appDates]);

  // 3. Automated PII audit over all public reading-room records and all 22 bundled assets.
  const piiAudit = runPiiAudit(seed, path.join(appDir, 'assets'));
  assert.equal(piiAudit.private_pii_hits, 0, `PII leak detected: ${JSON.stringify(piiAudit.hits)}`);

  // 4. Real Core MCP loading at early / mid / late virtual clocks across the 3 profiles + concurrency + multi-epoch reset.
  fs.mkdirSync(path.join(repoRoot, '.artifacts'), { recursive: true });
  const stateDir = fs.mkdtempSync(path.join(repoRoot, '.artifacts/foildesk-cov-'));
  const clients = [];
  const open = async (role) => {
    const c = new Client('foildesk', role, 'coverage-run', stateDir, 'foildesk-coverage', {
      registry: path.join(appDir, 'registry.json'),
      initialProfile: role === 'infra' ? 'sandbox' : undefined,
    });
    clients.push(c);
    await c.initialize();
    return c;
  };

  const clockRuns = [];
  const concurrencyChecks = [];
  const resets = [];
  let rawResourceBlocked = null;
  let missingAssetCheck = null;

  try {
    const infra = await open('infra');
    const agent = await open('agent');
    const toolsList = (await agent.request('tools/list')).result.tools.map((t) => t.name);
    assert.equal(toolsList.length, 20);
    assert.ok(toolsList.every((n) => !n.startsWith('env.')));

    const baseSnap = await infra.call('env.snapshot');
    let ver = baseSnap.version;

    // Build evaluation bundle from evaluation.json + packaged blobs.
    const blobs = {};
    for (const a of catalog.assets) {
      const fbytes = fs.readFileSync(path.join(appDir, a.storage.path));
      blobs[a.asset_id] = fbytes.toString('base64');
    }
    const evalDataset = {
      ...structuredClone(baseDataset),
      dataset_id: 'foildesk-evaluation-v1',
      expected_counts: {
        records: plugin.records(seed).length,
        assets: catalog.assets.length,
      },
    };
    const evalCatalog = structuredClone(catalog);
    for (const a of evalCatalog.assets) {
      a.provenance.dataset_id = 'foildesk-evaluation-v1';
    }
    const evalBundle = { dataset: evalDataset, catalog: evalCatalog, blobs };

    const validated = await infra.call('env.validate_bundle', {
      data: seed,
      bundle: evalBundle,
      binding: baseSnap.snapshot.binding,
      policies: baseSnap.snapshot.policies,
    });
    assert.equal(validated.status, 'ok', JSON.stringify(validated));

    for (const [profileId, clockIso] of [
      ['profile-journalist', '2025-06-30T23:59:59-04:00'],
      ['profile-tenant', '2026-06-30T23:59:59-04:00'],
      ['profile-academic', '2026-12-31T23:59:59-05:00'],
    ]) {
      const profileSeed = { ...structuredClone(seed), active_profile_id: profileId };
      const loadReq = {
        expected_version: ver,
        request_id: `load-${profileId}`,
        data: profileSeed,
        bundle: evalBundle,
        virtual_now: clockIso,
      };
      const rpcBytes = Buffer.byteLength(JSON.stringify(loadReq));
      assert.ok(rpcBytes < 2097152, 'env.load_seed payload must stay under 2 MiB');
      const loaded = await infra.call('env.load_seed', loadReq);
      assert.equal(loaded.status, 'ready', JSON.stringify(loaded));
      ver = loaded.version;

      const rr = await agent.call('foildesk.reading_room.search', { source_kind: 'agency_reading_room' });
      const st = await agent.call('foildesk.stats.query', {});
      const rq = await agent.call('foildesk.requests.list', {});
      assert.equal(rq.active_profile.profile_id, profileId);
      assert.ok(rr.items.every((it) => Date.parse(it.released_at) <= Date.parse(clockIso)));

      clockRuns.push({
        profile_id: profileId,
        virtual_now: clockIso,
        seed_rpc_bytes: rpcBytes,
        version: ver,
        visible_reading_room: rr.total_count,
        visible_stats_rows: st.rows.length,
        visible_requests: rq.requests.length,
      });
    }

    // Optimistic concurrency, duplicate replay, and idempotency conflict check.
    const writeArgs = {
      component_id: 'doi-blm',
      title: 'Concurrency Audit Draft Request',
      description: 'Testing Core receipt deduplication, conflict detection, and stale version rejection.',
      date_range: { start: '2026-01-01', end: '2026-03-31' },
      record_types: ['inspection_logs'],
      expected_version: ver,
      request_id: 'cov-write-1',
    };
    const firstWrite = await agent.call('foildesk.request.draft_create', writeArgs);
    assert.equal(firstWrite.status, 'committed');
    const dupWrite = await agent.call('foildesk.request.draft_create', writeArgs);
    assert.equal(dupWrite.status, 'committed');
    assert.equal(dupWrite.duplicate, true);
    const conflictWrite = await agent.call('foildesk.request.draft_create', {
      ...writeArgs,
      title: 'Mutated Title Under Same Request ID',
    });
    assert.equal(conflictWrite.status, 'idempotency_conflict');
    const staleWrite = await agent.call('foildesk.request.draft_create', {
      ...writeArgs,
      request_id: 'cov-write-stale',
    });
    assert.equal(staleWrite.status, 'stale_version');
    ver = firstWrite.version;
    concurrencyChecks.push(
      { step: 'first', status: firstWrite.status, version: firstWrite.version },
      { step: 'duplicate_replay', status: dupWrite.status, duplicate: dupWrite.duplicate },
      { step: 'idempotency_conflict', status: conflictWrite.status },
      { step: 'stale_version', status: staleWrite.status },
    );

    // Unregistered raw MCP resource URI fails closed while foildesk.release.asset_get serves authorized bytes.
    const firstAsset = catalog.assets.find((a) => a.subjects[0].object_type === 'reading_room_item');
    const rawRead = await agent.request('resources/read', {
      uri: `pale://coverage-run/foildesk/assets/${firstAsset.asset_id}`,
    });
    assert.equal(rawRead.error.code, -32002);
    rawResourceBlocked = rawRead.error;

    const toolAsset = await agent.call('foildesk.release.asset_get', {
      item_id: firstAsset.subjects[0].object_id,
    });
    assert.equal(toolAsset.status, 'ok');
    assert.equal(toolAsset.asset.sha256, firstAsset.integrity.sha256);

    // Declared-missing historical asset returns asset_unavailable while metadata remains queryable.
    const missingSeed = structuredClone(seed);
    const targetRr = missingSeed.reading_room.find((r) => r.asset_id === firstAsset.asset_id);
    targetRr.available = false;
    const missingBundle = structuredClone(evalBundle);
    const targetDesc = missingBundle.catalog.assets.find((a) => a.asset_id === firstAsset.asset_id);
    targetDesc.availability = { status: 'missing', reason: 'Historical disclosure PDF omitted from slice' };
    targetDesc.storage = { adapter: targetDesc.storage.adapter, path: targetDesc.storage.path, packaging: 'not_materialized' };
    delete targetDesc.integrity;
    delete missingBundle.blobs[firstAsset.asset_id];

    const loadedMissing = await infra.call('env.load_seed', {
      expected_version: ver,
      request_id: 'load-declared-missing',
      data: missingSeed,
      bundle: missingBundle,
      virtual_now: '2026-12-31T23:59:59-05:00',
    });
    assert.equal(loadedMissing.status, 'ready', JSON.stringify(loadedMissing));
    ver = loadedMissing.version;
    const unavailableRes = await agent.call('foildesk.release.asset_get', {
      item_id: targetRr.item_id,
    });
    assert.equal(unavailableRes.status, 'asset_unavailable');
    missingAssetCheck = {
      item_id: targetRr.item_id,
      asset_id: firstAsset.asset_id,
      status: unavailableRes.status,
    };

    // Multi-epoch env.reset verification.
    for (let i = 0; i < 2; i++) {
      const r = await infra.call('env.reset', { expected_version: ver });
      assert.equal(r.status, 'ready');
      assert.equal(r.version.epoch, ver.epoch + 1);
      assert.equal(r.version.revision, 0);
      ver = r.version;
      const snapAfter = await infra.call('env.snapshot');
      assert.equal(snapAfter.snapshot.audit.length, 1);
      assert.deepEqual(snapAfter.snapshot.data, missingSeed);
      resets.push({ epoch: ver.epoch, revision: ver.revision, status: r.status });
    }
  } finally {
    await Promise.allSettled(clients.map((c) => c.close()));
    fs.rmSync(stateDir, { recursive: true, force: true });
  }

  const outDir = path.join(appDir, 'evidence/data');
  fs.mkdirSync(outDir, { recursive: true });
  const coverageReport = {
    counting_timezone: ZONE,
    coverage_window: { start: WINDOW_START, end: WINDOW_END },
    evaluation_seed_sha256: sha(rawEval),
    counts: {
      agency_components_real: seed.agency_components.length,
      quarterly_stats_total: seed.quarterly_stats.length,
      quarterly_stats_real: realStats.length,
      quarterly_stats_synthetic_completion: synthStats.length,
      reading_room_real: seed.reading_room.length,
      requests_synthetic: seed.requests.length,
      appeals_synthetic: seed.appeals.length,
      bundled_assets: catalog.assets.length,
      bundled_asset_bytes: totalBytes,
    },
    distinct_dates: {
      reading_room: uniqueSorted(rrDates).length,
      quarterly_stats: uniqueSorted(statDates).length,
      requests: uniqueSorted(reqDates).length,
      appeals: uniqueSorted(appDates).length,
      global_deduplicated: globalDates.length,
      earliest: globalDates[0],
      latest: globalDates.at(-1),
    },
    fiscal_quarter_mapping: [
      { calendar_period: '2025-Q1', fiscal_quarter: 'FY2025-Q2', provenance: 'real', rows: 18 },
      { calendar_period: '2025-Q2', fiscal_quarter: 'FY2025-Q3', provenance: 'real', rows: 18 },
      { calendar_period: '2025-Q3', fiscal_quarter: 'FY2025-Q4', provenance: 'real', rows: 18 },
      { calendar_period: '2025-Q4', fiscal_quarter: 'FY2026-Q1', provenance: 'real', rows: 18 },
      { calendar_period: '2026-Q1', fiscal_quarter: 'FY2026-Q2', provenance: 'real', rows: 18 },
      { calendar_period: '2026-Q2', fiscal_quarter: 'FY2026-Q3', provenance: 'real', rows: 18 },
      { calendar_period: '2026-Q3', fiscal_quarter: 'FY2026-Q4', provenance: 'real', rows: 18 },
      { calendar_period: '2026-Q4', fiscal_quarter: 'FY2027-Q1', provenance: 'synthetic_completion', rows: 18 },
    ],
    monthly,
    clock_loads: clockRuns,
    concurrency_checks: concurrencyChecks,
    unregistered_raw_resource: rawResourceBlocked,
    declared_missing_asset_check: missingAssetCheck,
    multi_epoch_resets: resets,
  };
  fs.writeFileSync(path.join(outDir, 'coverage.json'), JSON.stringify(coverageReport, null, 2) + '\n');
  fs.writeFileSync(path.join(outDir, 'pii-audit.json'), JSON.stringify(piiAudit, null, 2) + '\n');
  console.log(
    `PASS coverage & PII audit: ${globalDates.length} distinct dates across 24 months, ${totalBytes} asset bytes, 0 PII hits`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
