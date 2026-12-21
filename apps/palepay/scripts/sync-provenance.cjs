#!/usr/bin/env node
'use strict';
// Synchronizes M4 provenance across contribution/dataset.json, data/dataset.json,
// evidence/data/record-kinds.md, evidence/data/real-data.json and evidence/data/labels.json.
// Supports `--check` to verify committed provenance files have zero drift.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');

const ROOT = path.resolve(__dirname, '..');
const RECORDED_FEE_SHA = 'a40f6268ebcd6e3d9702b40304f878cf5db9203d85d639069a94964f9df0b3b9';

function writeOrCheck(relPath, content, checkOnly) {
  const full = path.join(ROOT, relPath);
  if (checkOnly) {
    if (!fs.existsSync(full) || fs.readFileSync(full, 'utf8') !== content) {
      throw new Error(`${relPath} is out of date; run node apps/palepay/scripts/sync-provenance.cjs`);
    }
    return;
  }
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

function syncProvenance({ check = false, feeFile = process.env.PALEPAY_FEE_CAPTURE || null } = {}) {
  const credits = JSON.parse(fs.readFileSync(path.join(ROOT, 'gui/public/avatars/credits.json'), 'utf8'));

  // Verify every credited avatar file exists on disk, matches SHA-256, is <= 100 KiB and has license/author/URL.
  for (const c of credits) {
    const full = path.join(ROOT, 'gui/public', c.file);
    if (!fs.existsSync(full)) throw new Error('Missing avatar file: ' + c.file);
    const buf = fs.readFileSync(full);
    if (buf.length > 100 * 1024) throw new Error('Avatar exceeds 100 KiB: ' + c.file);
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (sha !== c.sha256) throw new Error('Avatar SHA-256 mismatch: ' + c.file);
    if (!c.license || !c.author || !c.source_url) throw new Error('Incomplete provenance for ' + c.file);
  }

  const feeSha = feeFile && fs.existsSync(feeFile)
    ? crypto.createHash('sha256').update(fs.readFileSync(feeFile)).digest('hex')
    : RECORDED_FEE_SHA;

  const smokeSeed = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/minimal.json'), 'utf8'));
  const smokeClock = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures/clock.json'), 'utf8')).initial_time;
  const evalSeedRaw = fs.readFileSync(path.join(ROOT, 'data/seed.json'), 'utf8');
  const evalSeed = JSON.parse(evalSeedRaw);
  const evalSeedSha = crypto.createHash('sha256').update(evalSeedRaw).digest('hex');
  const evalClock = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/clock.json'), 'utf8')).initial_time;

  const evalMoneyCount = evalSeed.payments.length + evalSeed.requests.length + evalSeed.transfers.length;
  const evalRecordCount = plugin.records(evalSeed).length;
  const smokeRecordCount = plugin.records(smokeSeed).length;
  const avatarCount = credits.length;

  const smokeSource = {
    source_id: 'synthetic-fixture',
    kind: 'synthetic',
    description:
      'Private-kind synthetic account records (profiles, friendships, blocks, payments, requests, splits, transfers, approvals and ledger entries) generated deterministically by scripts/build-fixture.cjs. Private person-to-person payment histories have no public source and must not be collected.',
    uri: null,
    license: 'MIT',
    usage: 'permitted',
    collection: null,
    generation: {
      method: 'seeded script executing PalePay tool and event handlers',
      tool: 'scripts/build-fixture.cjs',
      tool_version: '1.0.0',
      seed: 'palepay-smoke-2026-11',
      parameters: {
        window_end: smokeClock,
        profiles: smokeSeed.profiles.length,
      },
    },
  };

  const evalSource = {
    source_id: 'synthetic-eval-2025-2026',
    kind: 'synthetic',
    description:
      'Private-kind synthetic account history across 2025-01-01 through 2026-12-31 (America/Los_Angeles). Private person-to-person payment histories have no public source and must not be collected.',
    uri: null,
    license: 'MIT',
    usage: 'permitted',
    collection: null,
    generation: {
      method: 'seeded chronological storyline simulation executing PalePay tool and event handlers',
      tool: 'scripts/generate-dataset.cjs',
      tool_version: '1.0.0',
      seed: 'palepay-eval-2025-2026-v1',
      parameters: {
        window_start: '2025-01-01',
        window_end: '2026-12-31',
        timezone: 'America/Los_Angeles',
        opening_at: '2024-12-31T23:59:00-08:00',
        seed_sha256: evalSeedSha,
      },
    },
  };

  const publicFeeSource = {
    source_id: 'venmo-fee-reference',
    kind: 'collected',
    description:
      'Published public Venmo fee and bank-transfer timing reference read on 2026-12-19 (raw HTML kept locally outside git, SHA-256 ' +
      feeSha +
      '). Used solely as factual reference for standard (free, 1-3 business days) vs instant transfer fee/minimum structure; no Venmo text, branding, or user data is stored.',
    uri: 'https://venmo.com/resources/our-fees',
    license: 'Factual fee and timing reference only; no Venmo text, branding or assets redistributed.',
    usage: 'permitted',
    collection: {
      method: 'Public signed-out HTTP GET of venmo.com/about/fees/ (redirected to venmo.com/resources/our-fees); raw HTML archived locally outside the repository.',
      collected_at: '2026-12-19T20:17:00Z',
    },
    generation: null,
  };

  const avatarSources = credits.map((c) => ({
    source_id: 'avatar-' + c.profile_id,
    kind: 'reused',
    description:
      `Openly licensed non-person profile picture for ${c.profile_id} (${c.file}, ${c.bytes} bytes, SHA-256 ${c.sha256}): "${c.title}" by ${c.author}. Resized to 320px width and credited in GUI (gui/public/avatars/credits.json).`,
    uri: c.source_url,
    license: c.license + (c.license_url ? ` (${c.license_url})` : ''),
    usage: 'permitted',
    collection: {
      method: 'Retrieved 320px JPEG thumbnail from Wikimedia Commons API; verified non-person subject, open license and <= 100 KiB size.',
      collected_at: c.collected_at,
    },
    generation: null,
  }));

  // 1. contribution/dataset.json (package dataset manifest, declaring both synthetic sources + public fee + avatars)
  const smokeDataset = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'palepay-smoke-fixture',
    version: '1.0.0',
    description:
      `Synthetic PalePay smoke fixture: ${smokeSeed.profiles.length} profiles (including two displayed as Owen Park), friendship graph, ${smokeSeed.payments.length} payments, ${smokeSeed.requests.length} requests, ${smokeSeed.splits.length} splits, ${smokeSeed.transfers.length} transfers and ${smokeSeed.ledger.length} ledger entries. All account records are private-kind synthetic records; public fee reference and ${avatarCount} openly licensed non-person GUI profile pictures are documented with provenance.`,
    record_source_ids: ['synthetic-fixture'],
    sources: [smokeSource, evalSource, publicFeeSource, ...avatarSources],
    transformations: [
      'Opening balance entries are verified by validateLedger so load-time balances derive strictly from the ledger.',
      'Transient previews, notifications and applied_events are cleared before writing the seed.',
    ],
    expected_counts: {
      records: smokeRecordCount,
      assets: 0,
    },
    quality_policy: {
      duplicate_records: 'reject',
      duplicate_assets: 'reject',
      missing_assets: 'allow_declared',
    },
    review: {
      status: 'pending',
      reviewer: null,
      notes: `All account records are private-kind synthetic records. Public fee reference and ${avatarCount} openly licensed Wikimedia Commons profile pictures carry source URL, author, license, collection date and SHA-256.`,
    },
  };
  writeOrCheck('contribution/dataset.json', JSON.stringify(smokeDataset, null, 2) + '\n', check);

  // 2. data/dataset.json (evaluation dataset manifest)
  const evalDataset = {
    schema_version: 'pale.dataset.v1',
    dataset_id: 'palepay-eval-2025-2026',
    version: '1.0.0',
    description:
      `Full 2025-01-01 through 2026-12-31 synthetic PalePay evaluation dataset: ${evalSeed.profiles.length} profiles, ${evalSeed.payments.length} payments, ${evalSeed.requests.length} requests, ${evalSeed.splits.length} splits, ${evalSeed.transfers.length} transfers and ${evalSeed.ledger.length} ledger entries.`,
    record_source_ids: ['synthetic-eval-2025-2026'],
    sources: [evalSource, publicFeeSource, ...avatarSources],
    transformations: [
      'Executed chronologically via PalePay tools and event handlers; steps that would take a balance below zero are skipped.',
      'Transient previews, notification records and applied_events are cleared before export.',
    ],
    expected_counts: {
      records: evalRecordCount,
      assets: 0,
    },
    quality_policy: {
      duplicate_records: 'reject',
      duplicate_assets: 'reject',
      missing_assets: 'allow_declared',
    },
    review: {
      status: 'pending',
      reviewer: null,
      notes: 'All account records are private-kind synthetic records. See evidence/data/ for coverage, no-generator-pattern and env-real-data reports.',
    },
  };
  writeOrCheck('data/dataset.json', JSON.stringify(evalDataset, null, 2) + '\n', check);

  // 3. evidence/data/real-data.json & labels.json (for the delivered evaluation seed data/seed.json)
  const kinds = [
    { kind: 'profiles', path: 'profiles', id_field: 'profile_id', date_field: 'joined_at', public: false, reason: 'Private account social graph and synthetic counterparties; real Venmo accounts must not be scraped.', people_fields: ['display_name', 'handle'], people: 'invented', picture_fields: ['avatar'] },
    { kind: 'payments', path: 'payments', id_field: 'payment_id', date_field: 'completed_at', public: false, reason: 'Private person-to-person payment history has no lawful public source and must not be collected.', text_fields: ['note'], text_policy: 'rewritten' },
    { kind: 'requests', path: 'requests', id_field: 'payment_request_id', date_field: 'created_at', public: false, reason: 'Private payment requests exist only inside a signed-in account.', text_fields: ['note'], text_policy: 'rewritten' },
    { kind: 'splits', path: 'splits', id_field: 'split_id', date_field: 'created_at', public: false, reason: 'Private group expense splits exist only inside a signed-in account.', text_fields: ['title', 'note'], text_policy: 'rewritten' },
    { kind: 'transfers', path: 'transfers', id_field: 'transfer_id', date_field: 'created_at', public: false, reason: 'Private bank transfer history exists only inside a signed-in account.' },
    { kind: 'approvals', path: 'approvals', id_field: 'approval_id', date_field: 'recorded_at', public: false, reason: 'Private user approval decisions exist only inside a signed-in account.' },
    { kind: 'ledger', path: 'ledger', id_field: 'entry_id', date_field: 'at', public: false, reason: 'Internal double-checked account balance ledger derived from synthetic account activity.' },
  ];

  const labels = {};
  for (const k of kinds) {
    for (const row of evalSeed[k.path]) {
      labels[row[k.id_field]] = {
        label: 'synthetic',
        source_id: 'synthetic-eval-2025-2026',
        reason: k.reason,
      };
    }
  }

  const realData = {
    schema: 'pale.real-data.v1',
    app: 'palepay',
    timezone: 'America/Los_Angeles',
    product: 'Venmo',
    seed_files: ['data/seed.json'],
    labels: 'evidence/data/labels.json',
    kinds,
    local_collection: [],
    selection:
      `All PalePay account record kinds (profiles, friendships, blocks, payments, requests, splits, transfers, approvals and ledger entries) are private-kind synthetic records. The evaluation dataset (data/seed.json) spans 2025-01-01 through 2026-12-31 with ${evalSeed.profiles.length} profiles and ${evalMoneyCount} dated money records; fixtures/minimal.json is a smaller ${smokeSeed.profiles.length}-profile smoke fixture for fast tests.`,
    product_counts: [],
    clocks: {
      'data/seed.json': evalClock,
    },
    product_domains: ['venmo.com'],
    pictures: {
      policy:
        `${avatarCount} openly licensed non-person photographs (scenery, objects and animals) from Wikimedia Commons under Public domain, CC BY or CC BY-SA (<= 100 KiB each in gui/public/avatars/), paired with distinct colored monogram avatars for the remaining profiles. No real people and no repeated placeholder.`,
      licence: [...new Set(credits.map((c) => c.license))].sort().join(' / '),
    },
  };

  writeOrCheck('evidence/data/real-data.json', JSON.stringify(realData, null, 2) + '\n', check);
  writeOrCheck('evidence/data/labels.json', JSON.stringify(labels, null, 2) + '\n', check);

  // 4. evidence/data/record-kinds.md (all counts computed programmatically)
  const rkLines = [
    '# Record kinds: PalePay, mirroring Venmo',
    '',
    `Collected: N/A for private account records; public Venmo fee reference collected 2026-12-19 and ${avatarCount} Wikimedia Commons profile pictures collected 2026-12-19 to 2026-12-21. Seed: \`data/seed.json\` (evaluation), \`fixtures/minimal.json\` (smoke).`,
    'Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/Los_Angeles`.',
    '',
    '| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In evaluation seed | Real / mixed / filled / synthetic | Reason if synthetic |',
    '| --- | --- | --- | --- | ---: | ---: | --- | --- |',
    `| profiles | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.profiles.length} | 0 / 0 / 0 / ${evalSeed.profiles.length} | Private account contacts/counterparties; real user accounts must not be scraped |`,
    `| friendships (edge list) | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.friendships.length} | 0 / 0 / 0 / ${evalSeed.friendships.length} | Private social graph (edge collection without standalone ID field) |`,
    `| blocks (edge list) | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.blocks.length} | 0 / 0 / 0 / ${evalSeed.blocks.length} | Private account safety list (edge collection without standalone ID field) |`,
    `| payments | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.payments.length} | 0 / 0 / 0 / ${evalSeed.payments.length} | Private person-to-person payment history has no lawful public source |`,
    `| requests | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.requests.length} | 0 / 0 / 0 / ${evalSeed.requests.length} | Private payment requests exist only inside a signed-in account |`,
    `| splits | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.splits.length} | 0 / 0 / 0 / ${evalSeed.splits.length} | Private group expense splits |`,
    `| transfers | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.transfers.length} | 0 / 0 / 0 / ${evalSeed.transfers.length} | Private bank transfer history |`,
    `| approvals | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.approvals.length} | 0 / 0 / 0 / ${evalSeed.approvals.length} | Private user approval records (populated at runtime via events) |`,
    `| ledger | no | no | \`synthetic-eval-2025-2026\` | 0 | ${evalSeed.ledger.length} | 0 / 0 / 0 / ${evalSeed.ledger.length} | Account balance ledger derived from synthetic movements |`,
    '',
    '## Public references and openly licensed GUI pictures',
    '',
    `- **Fee/timing reference (\`venmo-fee-reference\`):** \`https://venmo.com/resources/our-fees\` collected 2026-12-19T20:17:00Z (raw capture kept locally outside git, SHA-256 \`${feeSha}\`).`,
    `- **GUI profile pictures (${avatarCount} files in \`gui/public/avatars/\`):** Openly licensed non-person photographs (scenery, objects, animals) from Wikimedia Commons under Public domain, CC BY, or CC BY-SA, each <= 100 KiB. Full author, license, URL, collection date and SHA-256 metadata is recorded in \`contribution/dataset.json\`, \`data/dataset.json\`, and \`gui/public/avatars/credits.json\`. Remaining profiles use distinct colored monogram avatars.`,
    '',
    '## Selection and advisory notes',
    '',
    'All PalePay account records are private-kind synthetic records per the approved proposal (`proposals/environment/palepay-person-to-person-payments.md`). No real November 2026 account anchor applies because private payment histories must not be obtained. Full 2025-2026 monthly coverage, extended no-generator-pattern verification (payments, requests and transfers), and real Core load/query parity are reported in `evidence/data/coverage-report.md` and `tests/dataset.test.cjs`.',
    '',
  ];
  writeOrCheck('evidence/data/record-kinds.md', rkLines.join('\n'), check);

  console.log(
    check
      ? `Provenance verified (--check passed): ${avatarCount} avatars, ${Object.keys(labels).length} labels.`
      : `Provenance synced: ${avatarCount} avatars verified, ${Object.keys(labels).length} labels written.`
  );
  return { avatars: avatarCount, labels: Object.keys(labels).length };
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  const fi = process.argv.indexOf('--fee-file');
  const feeFile = fi !== -1 ? process.argv[fi + 1] : process.env.PALEPAY_FEE_CAPTURE || null;
  syncProvenance({ check, feeFile });
}

module.exports = { syncProvenance };
