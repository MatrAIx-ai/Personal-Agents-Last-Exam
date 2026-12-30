# SpaceBook record kinds

[Reviewer scope](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/289#issuecomment-8170155281) permits an entirely synthetic fictional office. The full evaluation seed [evaluation.json](../../datasets/evaluation.json) spans 2025-01-01 through 2026-12-31 in America/Los_Angeles. The clock is the end-of-window load in [the MCP replay](../../tests/dataset.cjs).

| Kind | Public | Time-sensitive public data | Source | Collected | Seed | Real / mixed / filled / synthetic | Reason |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| resources | No | No | Authored inventory | 0 | 10 | 0 / 0 / 0 / 10 | Rooms and portable equipment belong to the fictional office's internal inventory. |
| holds | No | No | Deterministic simulation | 0 | 480 | 0 / 0 / 0 / 480 | Temporary allocations are private employee actions. |
| bookings | No | No | Deterministic simulation | 0 | 482 | 0 / 0 / 0 / 482 | Reservations and their replacement links belong to individual employees. |
| blocks | No | No | Deterministic simulation | 0 | 44 | 0 / 0 / 0 / 44 | Internal maintenance removes availability from the fictional office. |
| notifications | No | No | Deterministic simulation | 0 | 790 | 0 / 0 / 0 / 790 | Activity notices are visible only to their intended recipient. |

The [generator](../../scripts/dataset.cjs) takes the authored inventory from [the minimal seed](../../fixtures/minimal.json) and simulates private activity. The [source declaration](../../contribution/dataset.json) describes the authored smoke fixture. The evaluation seed contains all 1806 generated and authored records. The office and account are configuration, employee IDs refer to invented [bindings](../../fixtures/binding.json), and nested history belongs to its parent record. None are additional record arrays. Availability is computed at query time.

No public records, source dates, collection files, product counts or sampled real-record images apply. LibreBooking screenshots illustrate interactions only. The [coverage report](../../datasets/coverage.json) counts history events, maintenance creation and notices, including subsequent changes beyond the creation dates used for provenance. Regenerate with `node apps/spacebook/scripts/data-evidence.cjs` and run the official checker to refresh the [Markdown](real-data-report.md) and [HTML](real-data-report.html) reports.
