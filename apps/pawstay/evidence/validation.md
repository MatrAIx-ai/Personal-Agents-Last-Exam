# PawStay validation · December 22, 2026

The [implementation](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/70236136e806287ad0f91171f6ea098f386cf895) uses the shared Host from 40393ae and was verified against [upstream a5d737b](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/a5d737b532bbe3713d831ac755a0a163953011ff) with runtime 1.6.0, Core API 1.2.0 and Node 24.18.1. [Individual check results](validation-results.json) · [Reproduction commands](README.md#reproduction)

| Check | Observed result |
| --- | --- |
| Business tests and example | 25/25 passed in the working checkout and source archive. The example requested a stay, received an offer and confirmed the referenced care. |
| Core verifier | 40/40 passed locally. The upstream submission verifier also passed 40/40 on a clean App archive. |
| Agent and Infra MCP | 42/42 passed, including the full ledger on first read, clock cutoff, seed replacement, concurrent confirmation, retry, reset isolation and actual service events. |
| Shared Host in Chromium 141.0.7390.37 | 44/44 passed with Playwright 1.56.1. [40 screenshots](browser-report.json) include browser actions, MCP readback and 1280 × 900 and 390 × 844 captures of every view. |
| Layout | [Two scored pairs](layout/README.md) at 1280 px. Search 0.71, sitter 0.67, average 0.69. The pages still use simulations. |
| Real-data check | [Failed](data/real-data-report.md). The 60 providers and 120 blocked intervals are synthetic. No collection dates, raw inventory or raw-name scan exist. |

The browser test targeted hidden text after the Filters control changed. It now clicks the visible summary control, exercises the filters and checks the resulting profiles. The clean archive is a separate run. The package digest in [the results](validation-results.json) identifies the source archive, including its evidence at that revision. The final delivery adds reports and images, which change the package digest. The source digest excludes evidence. App text uses LF including LICENSE, .gitattributes and layout output. The generator normalizes schema and license text copied from the shared runtime.

## Data and workflow checks

Estimates, offers and receipts use the capped 11% fee. Boundary tests exercise the noon cutoff, partial care refunds, the seven-night limit and provider cancellation. The [reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7854555123) supported retaining the fee on late cancellation. The 48 care revisions include nine instruction sets for Maple and eleven for Otis. Monthly receipts use names such as “December 2026”.

Fresh sandbox runs start at 2027-01-01 00:00 UTC. Before any manual load the Agent reads all 331 entries on 280 distinct UTC dates from January 2025 through December 2026. The [coverage report](dataset-coverage.json) counts 661 business records, 24 months and zero invalid or out-of-window activity timestamps. The [generator](../scripts/dataset.cjs) uses seed 250. Across 46 completed stays there are 19 distinct start days of the month and stays of one through five nights. Monthly volumes range from 6 to 22 entries. The ledger has 252 distinct times of day to the minute. The six earlier task snapshots retain their January 2026 cutoff.

The full Infra load used 186,272 bytes. MCP returned five same-day matches in Juniper Falls. The browser exercised city changes, price and policy filters, reload, ZIP search, the shortlist, photo viewer, home constraints, services, neighborhood shortcuts and the Contact action. [Per-city filter counts](data/filter-counts.json).

Stays search filters offers, requests, current and completed stays. Browser checks search for Otis, verify Maple's reservation disappears, clear an empty result and follow the selected dog and filter through Back, reload and Forward. The timeline shows 12 items per page. The test opens page two, reloads and returns to the newest entries. A test initially opened the completed-stays list before the checkout refresh finished. It now waits for the new virtual time. The care note capture also waits for the provider's text.

## Reproduce the upstream archive check

From a clone with both commits available, set `OUT` to an empty temporary directory outside the checkout. The verifier's package digest includes all evidence in the archived source revision. The later evidence commit records that source revision in the [manifest](manifest.json).

```sh
mkdir -p "$OUT/base" "$OUT/candidate"
git archive a5d737b532bbe3713d831ac755a0a163953011ff runtime package.json | tar -x -C "$OUT/base"
git archive 70236136e806287ad0f91171f6ea098f386cf895 apps/pawstay | tar -x -C "$OUT/candidate"
node "$OUT/base/runtime/ci/verify-submissions.cjs" "$OUT/candidate" "$OUT/results"
```

[Earlier independent reproduction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7456035306) covers `9dc408d2`. The reviewer identified the repository-wide integrity lock in `example-tests` and `harbor-smoke`. The App uses its own local clock registry. Shared registries and lifepacks remain under upstream control.
