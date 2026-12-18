# Historical evaluation data: implemented synthetic dataset

Uber 0.7.0 retains the baseline introduced in 0.4.0: **336 synthetic trips, 336 quotes, and 312 receipts per city** covering all 24 months of 2025–2026. The data can be imported through Infra, queried through the rider GUI and Agent MCP, and restored with reset after new activity. See the [dataset and operating instructions](../data/history/README.md), [monthly coverage](../data/history/coverage.json), and [input/artifact hashes](../data/history/manifest.json).

## Implemented

- Fixed-seed generation through the same quote, booking, cancellation, driver-event, and settlement handlers as live simulated rides.
- 264 completed rides, 24 free cancellations, 24 paid cancellations, and 24 unavailable attempts followed by successful retries.
- Record-level synthetic provenance, separate reused OSM source attribution, and a runtime-compatible provenance bundle.
- Full-period default virtual time of January 1, 2027 at local midnight (05:00 UTC New York, 06:00 UTC Chicago, 08:00 UTC Pacific cities); configurable cutoff imports only complete chains ending strictly before evaluation start.
- Month/status/place/identifier queries, ordering, pagination, and filtered charged totals shared between GUI and MCP.
- Dated receipts, reload persistence, new rides on top of history, and reset to the imported data, provenance, and virtual clock.
- Determinism, schema/link/fare/timeline checks; real MCP and browser import/query/reset evidence in the [current delivery index](README.md).

The runtime counts trips as primary `records` (336); quotes and receipts bring the associated business-object count to 984. Empty smoke fixtures still declare zero records. Each historical import supplies its own exact trip count, including when a cutoff selects a smaller subset.

## Remaining acceptance work

The [repository contract](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/main/docs/submission-evidence.md#3-environment-dataset-coverage) requires realistic coverage from 2025-01-01 through 2026-12-31, source provenance, monthly/source reporting, and demonstrated loading/retrieval. Where earlier website history cannot be retrieved, it permits real source material around November 2026 as an anchor with synthetic completion of unavailable periods. This does not require a record every day or private Uber account histories.

The **synthetic coverage and technical import/retrieval work are implemented**. The following remain open:

1. A November 10, 2026 public Uber product-context reference is now documented in [reference-anchors.json](../data/history/reference-anchors.json), with source dates and response hash. It does not establish observed rider activity or city-specific fares. Reviewer acceptance of its adequacy or additional calibration is still required; December OSM geography alone is insufficient.
2. Obtain human review of travel patterns, distribution, realism, provenance, and license use. Fixed monthly cancellation/unavailability coverage is an authored benchmark assumption, not an observed user distribution.
3. Confirm whether the reviewer accepts applying frozen 2026 places/routes and current authored simulation prices across earlier dates. Historical venue availability, traffic, and actual Uber fares are not established.

All generated events remain synthetic, including future-dated portions relative to authoring. Dataset review status remains `pending`; passing automated checks does not constitute final Environment acceptance.
