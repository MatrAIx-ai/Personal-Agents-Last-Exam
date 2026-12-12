# Paperfield Goods evaluation history v3

[Catalogue and retail policy](catalogue.json) preserve 21 original Arduino Store product listings with their published names, EUR prices, same-item photographs, and one publicly documented return policy. Collection date: 2026-12-12. The snapshot is reference material for all 24 simulated months; it is not historical pricing or stock data. The [Arduino content-use guide](https://www.arduino.cc/en/trademark/guides/trademark-guide-for-websites-and-publications/#content-from-arduinocc) covers the separately licensed product photography. Downscaled copies retain CC BY-SA 4.0; check the [per-photo attribution, source URLs and SHA-256 values](../gui/photos/credits.json). The catalogue records the source for the May 2025 Modulino launch and applies that date as an earliest-use guard. Shop names and marks are used for attribution, not as claims of merchant affiliation.

The 57 orders and 13 requests describe one synthetic shopper. The 22 real references are 23.9% of 92 typed records (21 product facts and 1 policy); all 70 private records are synthetic. Every evaluation order and all six smoke orders have a matching product photograph. The [coverage report](coverage.json) separates the public observation date from synthetic activity dates and shows event counts, products referenced and photo coverage by UTC month. The separate smoke fixture is excluded from these counts.

`timeline.json` is the deterministic source ledger, and `seed.json` is its end-of-window projection. Receipt events and the 30-day due date implement the published standard online-store window in virtual time. Test cases encode individual eligibility and historical request outcomes separately; those outcomes are not scraped from or assertions about Arduino. This benchmark does not model any specialized service, exceptions, seasonal extension, legal remedy, addresses, real payment data or tracking. Public offers are mapped to order merchandise amounts; synthetic fees are not refundable. The 13 attempts are 1 awaiting dispatch, 3 cancelled, 6 dispatched and 3 rejected. Creation, submission and resolution are distinct events. A cutoff excludes orders not yet at the recorded receipt and requests not yet submitted, then computes the last status actually observed by that cutoff.

From the app directory:
```sh
node evaluation/recount.cjs
node evaluation/recount.cjs --generate
node evaluation/recount.cjs --until 2026-11-20T09:00:00Z
node tests/core.cjs
```

Suggested Task profile cutoffs (UTC): 2026-09-07T09:00:00Z, 2026-11-20T09:00:00Z, and 2026-12-11T09:00:00Z. Use the `--until` projection and replace the runtime bundle's dataset metadata with the returned metadata. Choose the eligible order and request state required by the Task in that projection, not by consulting future orders or events in the full history. The test loads all three profiles and the exact instant before/after a recorded resolution through independent Core clients. `env.load_seed` sets explicit `virtual_now`, uses the existing account and policies, and reloads only the materialized subset.
