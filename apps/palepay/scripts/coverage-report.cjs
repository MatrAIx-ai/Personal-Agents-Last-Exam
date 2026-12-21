#!/usr/bin/env node
'use strict';
// Reproducible coverage report + no-generator-pattern check for PalePay's
// 2025-01-01 through 2026-12-31 evaluation dataset (counted in America/Los_Angeles).
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const plugin = require('../plugin.cjs');

const ROOT = path.resolve(__dirname, '..');
const TZ = 'America/Los_Angeles';
const WINDOW_START = '2025-01-01';
const WINDOW_END = '2026-12-31';

const fmtDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function localDate(iso) {
  return fmtDate.format(new Date(iso)); // YYYY-MM-DD in America/Los_Angeles
}

function allWindowMonths() {
  const out = [];
  for (const y of [2025, 2026]) {
    for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return out;
}

function analyze(seedPath = path.join(ROOT, 'data/seed.json')) {
  const raw = fs.readFileSync(seedPath, 'utf8');
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  const seed = JSON.parse(raw);

  const months = allWindowMonths();
  const byMonth = Object.fromEntries(
    months.map((m) => [m, { payments: 0, requests: 0, splits: 0, transfers: 0, friendships: 0 }])
  );
  const perSourceDates = {
    payments: new Set(),
    requests: new Set(),
    splits: new Set(),
    transfers: new Set(),
    friendships: new Set(),
  };
  const globalDates = new Set();
  const preWindow = { profiles: 0, friendships: 0, opening_entries: 0 };

  for (const p of seed.profiles) {
    if (localDate(p.joined_at) < WINDOW_START) preWindow.profiles++;
  }
  for (const le of seed.ledger) {
    if (le.kind === 'opening') preWindow.opening_entries++;
  }

  const recordDate = (source, iso, countInMonth) => {
    if (!iso) return;
    const d = localDate(iso);
    if (d < WINDOW_START || d > WINDOW_END) return false;
    perSourceDates[source].add(d);
    globalDates.add(d);
    if (countInMonth) {
      const m = d.slice(0, 7);
      if (byMonth[m]) byMonth[m][source]++;
    }
    return true;
  };

  for (const pm of seed.payments) {
    recordDate('payments', pm.completed_at, true);
  }
  for (const rq of seed.requests) {
    recordDate('requests', rq.created_at, true);
    recordDate('requests', rq.paid_at, false);
    recordDate('requests', rq.declined_at, false);
    recordDate('requests', rq.canceled_at, false);
  }
  for (const sp of seed.splits) {
    recordDate('splits', sp.created_at, true);
  }
  for (const tr of seed.transfers) {
    recordDate('transfers', tr.created_at, true);
    recordDate('transfers', tr.completed_at, false);
    recordDate('transfers', tr.failed_at, false);
  }
  for (const f of seed.friendships) {
    const d = localDate(f.since);
    if (d < WINDOW_START) preWindow.friendships++;
    else recordDate('friendships', f.since, true);
  }

  const sortedGlobal = [...globalDates].sort();
  const emptyMonths = months.filter(
    (m) => byMonth[m].payments === 0 || byMonth[m].requests === 0
  );

  // ---- No-generator-pattern checks (payments, requests and transfers) ----
  const flags = [];
  const excludedSplitPayments = seed.payments.filter((pm) => Boolean(pm.split_id)).length;
  const excludedLoanPayments = seed.payments.filter((pm) => !pm.split_id && pm.note.toLowerCase().includes('loan')).length;
  const excludedSplitRequests = seed.requests.filter((rq) => Boolean(rq.split_id)).length;

  // 1. Repeated notes on non-split standalone payments and non-split standalone requests
  const payNoteCounts = new Map();
  for (const pm of seed.payments) {
    if (pm.split_id) continue;
    payNoteCounts.set(pm.note, (payNoteCounts.get(pm.note) || 0) + 1);
  }
  const repeatedPayNotes = [...payNoteCounts.entries()].filter(([, c]) => c > 1);
  if (repeatedPayNotes.length > 0) {
    flags.push({ check: 'repeated_payment_notes', count: repeatedPayNotes.length, examples: repeatedPayNotes.slice(0, 5) });
  }

  const reqNoteCounts = new Map();
  for (const rq of seed.requests) {
    if (rq.split_id) continue;
    reqNoteCounts.set(rq.note, (reqNoteCounts.get(rq.note) || 0) + 1);
  }
  const repeatedReqNotes = [...reqNoteCounts.entries()].filter(([, c]) => c > 1);
  if (repeatedReqNotes.length > 0) {
    flags.push({ check: 'repeated_request_notes', count: repeatedReqNotes.length, examples: repeatedReqNotes.slice(0, 5) });
  }

  // 2. Repeated exact amounts across standalone payments, standalone requests, and transfers
  const maxRepeat = (items) => {
    const m = new Map();
    for (const x of items) m.set(x.amount_cents, (m.get(x.amount_cents) || 0) + 1);
    return Math.max(0, ...m.values());
  };
  const maxPayAmt = maxRepeat(seed.payments.filter((pm) => !pm.split_id && !pm.note.toLowerCase().includes('loan')));
  if (maxPayAmt > Math.max(5, Math.ceil(seed.payments.length * 0.015))) {
    flags.push({ check: 'repeated_payment_amounts', max_count: maxPayAmt });
  }
  const maxReqAmt = maxRepeat(seed.requests.filter((rq) => !rq.split_id));
  if (maxReqAmt > 4) {
    flags.push({ check: 'repeated_request_amounts', max_count: maxReqAmt });
  }
  const maxTrAmt = maxRepeat(seed.transfers);
  if (maxTrAmt > 3) {
    flags.push({ check: 'repeated_transfer_amounts', max_count: maxTrAmt });
  }

  // 3. Fixed intervals between consecutive timestamps (payments, requests and transfers)
  const maxSameGap = (isos) => {
    const times = isos.map((t) => Date.parse(t)).sort((a, b) => a - b);
    const buckets = new Map();
    for (let i = 1; i < times.length; i++) {
      const mins = Math.round((times[i] - times[i - 1]) / 60000);
      buckets.set(mins, (buckets.get(mins) || 0) + 1);
    }
    return Math.max(0, ...buckets.values());
  };
  const maxPayGap = maxSameGap(seed.payments.filter((pm) => !pm.split_id).map((pm) => pm.completed_at));
  if (maxPayGap > 8) flags.push({ check: 'fixed_payment_intervals', max_same_minute_gap: maxPayGap });
  const maxReqGap = maxSameGap(seed.requests.filter((rq) => !rq.split_id).map((rq) => rq.created_at));
  if (maxReqGap > 5) flags.push({ check: 'fixed_request_intervals', max_same_minute_gap: maxReqGap });
  const maxTrGap = maxSameGap(seed.transfers.map((tr) => tr.created_at));
  if (maxTrGap > 3) flags.push({ check: 'fixed_transfer_intervals', max_same_minute_gap: maxTrGap });

  const bal = plugin.ledger.balances(seed);
  const samples = {
    payments: seed.payments.slice(0, 3).map((p) => ({ id: p.payment_id, at: p.completed_at, amount_cents: p.amount_cents, note: p.note, audience: p.audience })),
    splits: seed.splits.filter((s) => s.title.includes('Tahoe') || s.title.includes('Olympic')).map((s) => ({ id: s.split_id, at: s.created_at, title: s.title, total_cents: s.total_cents, shares: s.shares.length })),
    transfers: seed.transfers.slice(0, 3).map((t) => ({ id: t.transfer_id, at: t.created_at, speed: t.speed, amount_cents: t.amount_cents, fee_cents: t.fee_cents, status: t.status })),
  };

  return {
    schema: 'pale.palepay-coverage.v1',
    seed_file: path.relative(ROOT, seedPath),
    seed_sha256: sha256,
    seed_bytes: Buffer.byteLength(raw),
    timezone: TZ,
    window: { start: WINDOW_START, end: WINDOW_END },
    provenance_split: { real: 0, synthetic: plugin.records(seed).length, note: 'All account records are private-kind synthetic records.' },
    totals: {
      profiles: seed.profiles.length,
      payments: seed.payments.length,
      requests: seed.requests.length,
      splits: seed.splits.length,
      transfers: seed.transfers.length,
      money_records: seed.payments.length + seed.requests.length + seed.transfers.length,
      ledger_entries: seed.ledger.length,
      derived_balance_cents: bal.balance_cents,
      derived_bank_balance_cents: bal.bank_balance_cents,
    },
    pre_window: preWindow,
    distinct_dates: {
      payments: perSourceDates.payments.size,
      requests: perSourceDates.requests.size,
      splits: perSourceDates.splits.size,
      transfers: perSourceDates.transfers.size,
      friendships: perSourceDates.friendships.size,
      global_deduplicated: globalDates.size,
      earliest: sortedGlobal[0] || null,
      latest: sortedGlobal[sortedGlobal.length - 1] || null,
    },
    empty_months: emptyMonths,
    by_month: byMonth,
    pattern_check: {
      passed: flags.length === 0,
      excluded_counts: {
        split_payments: excludedSplitPayments,
        loan_installment_payments: excludedLoanPayments,
        split_share_requests: excludedSplitRequests,
      },
      repeated_standalone_payment_notes: repeatedPayNotes.length,
      repeated_standalone_request_notes: repeatedReqNotes.length,
      max_repeated_payment_amount: maxPayAmt,
      max_repeated_request_amount: maxReqAmt,
      max_repeated_transfer_amount: maxTrAmt,
      max_same_payment_minute_gap: maxPayGap,
      max_same_request_minute_gap: maxReqGap,
      max_same_transfer_minute_gap: maxTrGap,
      flags,
    },
    samples,
  };
}

function toMarkdown(rep) {
  const lines = [
    '# PalePay Evaluation Dataset Coverage Report (2025-01-01 to 2026-12-31)',
    '',
    `- **Seed file:** \`${rep.seed_file}\` (${(rep.seed_bytes / 1024).toFixed(1)} KiB, SHA-256 \`${rep.seed_sha256}\`)`,
    `- **Counting time zone:** \`${rep.timezone}\``,
    `- **Window:** ${rep.window.start} through ${rep.window.end} (inclusive)`,
    `- **Real / synthetic split:** 0 real / ${rep.provenance_split.synthetic} synthetic (100% synthetic — all account records are private-kind)`,
    `- **Totals:** ${rep.totals.profiles} profiles, ${rep.totals.payments} payments, ${rep.totals.requests} requests, ${rep.totals.splits} splits, ${rep.totals.transfers} transfers (${rep.totals.money_records} dated money records), ${rep.totals.ledger_entries} ledger entries`,
    `- **Pre-window records (reported separately):** ${rep.pre_window.profiles} profiles joined before 2025, ${rep.pre_window.friendships} pre-2025 friendships, ${rep.pre_window.opening_entries} opening ledger entries (\`2024-12-31T23:59:00-08:00\`)`,
    `- **Distinct calendar dates:** ${rep.distinct_dates.global_deduplicated} global deduplicated (${rep.distinct_dates.earliest} to ${rep.distinct_dates.latest}) — payments: ${rep.distinct_dates.payments}, requests: ${rep.distinct_dates.requests}, splits: ${rep.distinct_dates.splits}, transfers: ${rep.distinct_dates.transfers}, friendships: ${rep.distinct_dates.friendships}`,
    `- **Empty months:** ${rep.empty_months.length} (${rep.empty_months.length === 0 ? 'none' : rep.empty_months.join(', ')})`,
    `- **No-generator-pattern check:** **${rep.pattern_check.passed ? 'PASS' : 'FAIL'}** (repeated standalone notes: payments=${rep.pattern_check.repeated_standalone_payment_notes}, requests=${rep.pattern_check.repeated_standalone_request_notes}; max repeated amounts: payments=${rep.pattern_check.max_repeated_payment_amount}, requests=${rep.pattern_check.max_repeated_request_amount}, transfers=${rep.pattern_check.max_repeated_transfer_amount}; max same-minute gaps: payments=${rep.pattern_check.max_same_payment_minute_gap}, requests=${rep.pattern_check.max_same_request_minute_gap}, transfers=${rep.pattern_check.max_same_transfer_minute_gap}; excluded structural storylines: ${rep.pattern_check.excluded_counts.split_payments} split payments, ${rep.pattern_check.excluded_counts.loan_installment_payments} loan installments, ${rep.pattern_check.excluded_counts.split_share_requests} split share requests)`,
    '',
    '## Monthly Breakdown',
    '',
    '| Month | Payments | Requests | Splits | Transfers | New Friendships |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
  ];
  for (const [m, c] of Object.entries(rep.by_month)) {
    lines.push(`| ${m} | ${c.payments} | ${c.requests} | ${c.splits} | ${c.transfers} | ${c.friendships} |`);
  }
  lines.push('', '## Representative Samples', '', '```json', JSON.stringify(rep.samples, null, 2), '```', '');
  return lines.join('\n');
}

if (require.main === module) {
  const rep = analyze();
  const checkOnly = process.argv.includes('--check');
  const jsonText = JSON.stringify(rep, null, 2) + '\n';
  const mdText = toMarkdown(rep);
  const jsonPath = path.join(ROOT, 'evidence/data/coverage-report.json');
  const mdPath = path.join(ROOT, 'evidence/data/coverage-report.md');
  if (checkOnly) {
    if (!fs.existsSync(jsonPath) || fs.readFileSync(jsonPath, 'utf8') !== jsonText) {
      throw new Error('evidence/data/coverage-report.json is out of date');
    }
    if (!fs.existsSync(mdPath) || fs.readFileSync(mdPath, 'utf8') !== mdText) {
      throw new Error('evidence/data/coverage-report.md is out of date');
    }
    console.log('Coverage report matches data/seed.json (--check passed).');
  } else {
    fs.mkdirSync(path.join(ROOT, 'evidence/data'), { recursive: true });
    fs.writeFileSync(jsonPath, jsonText);
    fs.writeFileSync(mdPath, mdText);
    console.log(
      `Coverage report written: ${rep.totals.money_records} money records across ${rep.distinct_dates.global_deduplicated} distinct dates, ` +
      `${rep.empty_months.length} empty months, pattern_check=${rep.pattern_check.passed ? 'PASS' : 'FAIL'}.`
    );
  }
  if (!rep.pattern_check.passed || rep.empty_months.length > 0) {
    process.exitCode = 1;
  }
}

module.exports = { analyze, toMarkdown };
