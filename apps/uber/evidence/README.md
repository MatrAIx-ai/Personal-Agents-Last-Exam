# Uber 0.7.0 review evidence

**All 31 clean-room stages passed.** This is a runnable five-city candidate for design/implementation discussion. Plan approval, reference-alternative acceptance, human realism/curb review and final merge acceptance remain pending.

## Review entry points

1. [Revised proposal](../../../proposals/environment/uber.md), [scope differences](SCOPE.md), and [specific decisions requested](REVIEW_REQUESTS.md).
2. [Rider requirements / driver cancellation](../REQUIREMENTS.md), [five-city acceptance](runs/2026-12-14-review/artifacts/requirements/report.json): 35 checks, including impossible budgets, capacity/preference selection, reload, forbidden Agent event injection, zero-charge driver cancellation and explicit retry.
3. [Reservations / guest rides](../BOOKING.md), [five-city acceptance](runs/2026-12-14-review/artifacts/booking/report.json): 75 checks, including identical reset replay and self/guest cancellation.
4. [Page comparison](references/README.md), [comparison gallery](references/comparison.html), [local page controls](runs/2026-12-14-review/artifacts/web-pages/report.json): 27 checks. [Public source dates/hashes/access outcomes](references/2026-12-14-review/sources.json).
5. [Five-city × four-scenario matrix](MATRIX.md): 20 combinations, 40 identical-reset browser executions; default UberX, not every product/constraint combination.
6. [Clean-room commands](CLEAN_ROOM.md), [ordered screenshots and state records](WORKFLOWS.md), [historical source adequacy](HISTORICAL_DATA.md), [all 296 unresolved curb points](CURB_REVIEW.csv).

## Tested identity

| Item | Value |
| --- | --- |
| App / Core / runtime | 0.7.0 / 1.2.0 / 1.6.0 |
| Implementation source commit | `3c68f4836cab178d7a2c1dec33428bd18c32da87`; [independent Git blob binding](COMMIT_BINDING.json) |
| Public baseline | `40393ae0b3678ed39435542f184b6b4c48c08ea4` |
| Payload SHA-256 | `3612be350325b7cbeeeb401a9d81c7abfe4cdbb95ed69565754337875d8f4a77` |
| Source files | 530; [source manifest](runs/2026-12-14-review/source-manifest.json) |
| Hashed artifacts | 355; [artifact manifest](runs/2026-12-14-review/artifact-manifest.json) |
| Clean run UTC | 2026-12-15T05:14:52.554268+00:00 to 2026-12-15T05:21:02.037246+00:00 |
| Browser | Chromium 141.0.7390.37 |
| Isolation | Fresh public-base exports, dependency/browser caches and state; shared host OS |

The clean runner's legacy `app_commit: null` metadata is not a claim that this implementation lacks a commit. The separate binding verifies every recorded source byte against the source commit above. Subsequent evidence-only commits can retain this exact tested payload; compare the manifest against the submitted head. GitHub CI results are checked separately for the submitted PR head, never inferred from local passes.

## Findings and remaining decisions

- [Stage report](runs/2026-12-14-review/clean-room-report.json): 31/31 passed with unchanged payload. Both candidate and independent public-base validators passed.
- The original missing supported rider constraints and driver-cancellation path are implemented. Arrival is estimated, preferences are limited to documented product classes, and driver cancellation retries require a new explicit booking.
- A November 10, 2026 official Uber product-context anchor was retrieved and hashed. All historical trips/fares remain synthetic; that source does not calibrate their distribution or prices. The reviewer must decide its adequacy.
- Official receipt instructions and a public GSA-hosted Uber visual guide are proposed alternatives for inaccessible authenticated screens. They do not prove current authenticated website parity.
- Provisional OSM endpoints are enabled only for offline simulation. No general city loading-zone document certifies an individual pickup coordinate. Point-specific verification or acceptance of the provisional scope is outstanding.
- No real ride, SMS or payment; no airport/flight integration, live traffic, concurrent reservations, automatic rematching, or private rider dataset.

Previous [0.6.0 booking](runs/2026-12-14-booking/clean-room-report.json), [0.5.0 web](runs/2026-12-14-web/clean-room-report.json) and earlier reports remain immutable historical evidence.
