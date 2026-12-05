# Subscription Exit evaluation history (v4)

Origin: **100% original synthetic, MIT**. No external account data or media; explanation derived from public product documentation only. Synthetic December 2026 records are simulated, not observed. A November real-data anchor does not apply to these fictional private accounts (see #20 delivery review).

- Source: `accounts-v1.json`, SHA-256 `c74308f2ffde5c657db28ee22f1adc2c6e946901ce00884817a36b66f7736a95`. Eight independently bound, overlapping subscriber histories with distinct billing anniversaries, load clocks, saved-entry times and varied cancel/withdrawal patterns. The records include Individual and Student plan amounts, overlapping early cohorts, actual synthetic user decisions and varied favourite collections. Billing timestamps reflect different account anniversaries; account-page visits are not inventory records. Coverage counts the final dated inventory, not the defaults twice; smoke data is excluded.
- Occurrence fields: `history.at`, `saved.saved_at`, `action_receipts.confirmed_at` (UTC); 229 dated records; 215 distinct recorded occurrences after coalescing a confirmation receipt with its paired history entry; 201 global distinct days; 2025-01-01–2026-12-31. Distinct dates by record source: history 114, saved 99, action_receipts 14.
- 24/24 months. No missing months, malformed or out-of-window counted dates. Preview creation is an intermediate action and excluded; scenario clocks, future period/renewal boundaries and receipt effective dates do not count again.
- Runtime cutoff: run `node evaluation/build.cjs --until 2026-11-20T12:00:00Z --account listener-cohort-4 --snapshot /tmp/infra-snapshot.json` where the input JSON is the public `env.snapshot` result. Pass stdout directly as `env.load_seed` arguments; the bundle and record count match without hand edits. Add a unique `--request-id` when loading repeatedly into the same run. Earlier cutoffs expose only records at or before the clock. Before the authored subscription start, the account is free with no ended subscription and no paid action.
- Recount actual delivered bytes: `node evaluation/build.cjs --check`. Deterministically rebuild the dataset and report: `node evaluation/build.cjs`.

| Month | Subscription history | Saved entries | Confirmation receipts | Distinct dates (dedup) |
| --- | ---: | ---: | ---: | ---: |
| 2025-01 | 2 | 4 | 0 | 6 |
| 2025-02 | 3 | 6 | 0 | 9 |
| 2025-03 | 3 | 7 | 0 | 10 |
| 2025-04 | 7 | 4 | 3 | 11 |
| 2025-05 | 5 | 5 | 1 | 9 |
| 2025-06 | 4 | 5 | 0 | 7 |
| 2025-07 | 4 | 5 | 0 | 8 |
| 2025-08 | 4 | 4 | 0 | 7 |
| 2025-09 | 4 | 4 | 0 | 8 |
| 2025-10 | 6 | 2 | 2 | 8 |
| 2025-11 | 5 | 4 | 0 | 8 |
| 2025-12 | 6 | 5 | 1 | 10 |
| 2026-01 | 7 | 4 | 1 | 11 |
| 2026-02 | 6 | 4 | 1 | 10 |
| 2026-03 | 4 | 2 | 0 | 6 |
| 2026-04 | 6 | 5 | 2 | 11 |
| 2026-05 | 4 | 3 | 0 | 6 |
| 2026-06 | 4 | 2 | 0 | 6 |
| 2026-07 | 4 | 4 | 0 | 7 |
| 2026-08 | 5 | 4 | 0 | 9 |
| 2026-09 | 5 | 5 | 0 | 8 |
| 2026-10 | 7 | 4 | 2 | 9 |
| 2026-11 | 6 | 4 | 1 | 10 |
| 2026-12 | 4 | 4 | 0 | 7 |
