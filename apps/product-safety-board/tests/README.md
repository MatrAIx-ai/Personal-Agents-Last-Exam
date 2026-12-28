# Tests

Run from the repository root: `node --test apps/product-safety-board/tests/*.test.cjs`

- `business.test.cjs` (12 tests): dataset counts and provenance, virtual-time visibility, history-unavailable
  gating, every search filter (product, manufacturer, hazard, category, dates, UPC, model, sort, paging),
  recall detail and images, account reads, the six household seeds, invalid seeds, saved / watchlist /
  preferences / alerts writes, version and request_id rules, not-implemented tools and events change nothing.
  Uses `harness.cjs` (App-only Core simulator with schema checks on every input, output and data).
- `oracle-checks.test.cjs` (10 tests): dataset-level pins over the 996 records (raw/normalized parity,
  provenance, coverage, image pool SHA-256, debranding, order, search, dates, hazards, household labeling).
- `cases.json`: the read used by `npm run app:verify`.

Still to add with the next stages: matching (positive, near-miss, missing-field), claims, events, Mail
delivery, browser tests.
