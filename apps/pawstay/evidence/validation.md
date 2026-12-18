# PawStay validation · December 17, 2026

The [implementation](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/9bff05869e980e9132231eb57085923434c25595) uses the shared Host from 40393ae and was verified against [upstream 02a6c57](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/02a6c570be386b9b0fb52437439313efafc66eb5) with runtime 1.6.0, Core API 1.2.0 and Node 24.18.1. [Individual check results](validation-results.json) · [Reproduction commands](README.md#reproduction)

| Check | Observed result |
| --- | --- |
| Business tests and example | 23/23 passed in the working checkout and source archive. The example requested a stay, received an offer and confirmed the referenced care. |
| Core verifier | 40/40 passed locally. The upstream submission verifier also passed 40/40 on a clean App archive. |
| Agent and Infra MCP | 39/39 passed, including the full ledger on first read, clock cutoff, seed replacement, concurrent confirmation, retry, reset isolation and actual service events. |
| Shared Host in Chromium 141.0.7390.37 | 34/34 passed with Playwright 1.56.1. [39 screenshots](browser-report.json) include browser actions, MCP readback and 1280 × 900 and 390 × 844 captures of every view. |
| Layout | [Incomplete](layout/README.md). Both reference pages returned a bot check. Both App pages measured successfully at 1280 px. |
| Real-data check | [Failed](data/real-data-report.md). The six providers and twelve blocked intervals are synthetic. No collection dates, raw inventory or raw-name scan exist. |

The first working-directory check detected concurrent screenshot writes. With the package held still the verifier passed. The clean archive is a separate run. The package digest in [the results](validation-results.json) identifies the source archive, including its evidence at that revision. The final delivery adds reports and images, which change the package digest. The source digest excludes evidence. App text uses LF including LICENSE, .gitattributes and layout output. The generator normalizes schema and license text copied from the shared runtime.

## Data and workflow checks

Estimates, offers and receipts use the capped 11% fee. Boundary tests exercise the noon cutoff, partial care refunds, the seven-night limit and provider cancellation. Retention of the booking fee on late cancellation is provisional. The 48 care revisions include nine instruction sets for Maple and eleven for Otis. Monthly receipts use names such as “December 2026”.

Fresh sandbox runs start at 2027-01-01 00:00 UTC. Before any manual load the Agent reads all 331 entries on 280 distinct UTC dates from January 2025 through December 2026. The [coverage report](dataset-coverage.json) counts 499 business records, 24 months and zero invalid or out-of-window activity timestamps. The [generator](../scripts/dataset.cjs) uses seed 250. Across 46 completed stays there are 19 distinct start days of the month and stays of one through five nights. Monthly volumes range from 6 to 22 entries. The ledger has 252 distinct times of day to the minute. The six earlier task snapshots retain their January 2026 cutoff.

Stays search now filters offers, requests, current and completed stays. Browser checks search for Otis, verify Maple's reservation disappears, clear an empty result and follow the selected dog and filter through Back, reload and Forward. The timeline shows 12 items per page. The test opens page two, reloads and returns to the newest entries. A test initially opened the completed-stays list before the checkout refresh finished. It now waits for the new virtual time. The care note capture also waits for the provider's text.

## Reproduce the upstream archive check

From a clone with both commits available, set `OUT` to an empty temporary directory outside the checkout. The verifier's package digest includes all evidence in the archived source revision. The later evidence commit records that source revision in the [manifest](manifest.json).

```sh
mkdir -p "$OUT/base" "$OUT/candidate"
git archive 02a6c570be386b9b0fb52437439313efafc66eb5 runtime package.json | tar -x -C "$OUT/base"
git archive 9bff05869e980e9132231eb57085923434c25595 apps/pawstay | tar -x -C "$OUT/candidate"
node "$OUT/base/runtime/ci/verify-submissions.cjs" "$OUT/candidate" "$OUT/results"
```

[Earlier independent reproduction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7456035306) covers `9dc408d2`. The reviewer identified the repository-wide integrity lock in `example-tests` and `harbor-smoke`. The App uses its own local clock registry. Shared registries and lifepacks remain under upstream control.
