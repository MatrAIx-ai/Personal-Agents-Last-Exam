# PawStay validation · December 7, 2026

The [implementation](https://github.com/QYechang/Personal-Agents-Last-Exam/commit/a06d4153927fdec28c700500c009a58e368416b8) runs on [upstream 40393ae](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/tree/40393ae0b3678ed39435542f184b6b4c48c08ea4) with runtime 1.6.0, Core API 1.2.0 and Node 24.18.1. [Individual check results](validation-results.json) · [Reproduction commands](README.md#reproduction)

| Check | Observed result |
| --- | --- |
| Business tests and example | 19/19 passed in the working checkout and source archive. The example requested a stay, received an offer and confirmed the referenced care. |
| Core verifier | 40/40 passed locally. The upstream submission verifier also passed 40/40 on a clean App archive. |
| Agent and Infra MCP | 39/39 passed, including the full ledger on first read, clock cutoff, seed replacement, concurrent confirmation, retry, reset isolation and actual service events. |
| Shared Host in Chromium 141.0.7390.37 | 29/29 passed with Playwright 1.56.1. [34 screenshots](browser-report.json) include browser actions, MCP readback and 1280 × 900 and 390 × 844 captures of every view. |
| Layout | [Incomplete](layout/README.md). The reference returned a bot check. The candidate measurement succeeded. |

## Data and workflow checks

Fresh sandbox runs start at 2027-01-01 00:00 UTC. Before any manual load the Agent reads all 331 entries on 280 distinct UTC dates from January 2025 through December 2026. The [coverage report](dataset-coverage.json) counts 487 business records, 24 months and zero invalid or out-of-window activity timestamps. The [generator](../scripts/dataset.cjs) uses seed 250. Across 46 completed stays there are 19 distinct start days of the month and stays of one through five nights. Monthly volumes range from 6 to 22 entries. The ledger has 252 distinct times of day to the minute. The six earlier task snapshots retain their January 2026 cutoff.

Stays search now filters offers, requests, current and completed stays. Browser checks search for Otis, verify Maple's reservation disappears, clear an empty result and follow the selected dog and filter through Back, reload and Forward. The timeline shows 12 items per page. The test opens page two, reloads and returns to the newest entries. A test initially opened the completed-stays list before the checkout refresh finished. It now waits for the new virtual time. The care note capture also waits for the provider's text.

## Reproduce the upstream archive check

From a clone with both commits available, set `OUT` to an empty temporary directory outside the checkout. The verifier's package digest includes all evidence in the archived source revision. The later evidence commit records that source revision in the [manifest](manifest.json).

```sh
mkdir -p "$OUT/base" "$OUT/candidate"
git archive 40393ae0b3678ed39435542f184b6b4c48c08ea4 runtime package.json | tar -x -C "$OUT/base"
git archive a06d4153927fdec28c700500c009a58e368416b8 apps/pawstay | tar -x -C "$OUT/candidate"
node "$OUT/base/runtime/ci/verify-submissions.cjs" "$OUT/candidate" "$OUT/results"
```

[Earlier independent reproduction](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/250#issuecomment-7456035306) covers `9dc408d2`. The reviewer identified the repository-wide integrity lock in `example-tests` and `harbor-smoke`. The App uses its own local clock registry. Shared registries and lifepacks remain under upstream control.
