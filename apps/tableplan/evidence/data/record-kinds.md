# TablePlan data and sources

[Default report](real-data-report.md) · [HTML](real-data-report.html) · [Manifest](real-data.json) · [Public labels](labels.json) · [Source registry](../../contribution/dataset.json)

The [December 25 review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932) revised the fictional USD scope to published Birley Sandwiches business facts in GBP. Store 215 was observed on 29 December 2026. London local time determines dates and cutoffs. Historical customer activity covers January 2025 through December 2026. There is no historical price series.

| Kind | Public | Time-sensitive | Source | Local observations | Included | Real / mixed / filled / synthetic | Basis |
|---|---|---|---|---:|---:|---|---|
| Selections | Yes | Yes | birley-store-215 | 54 | 54 | 54 / 0 / 0 / 0 | Exact postcode, date and time |
| Boundary states | Yes | Yes | birley-store-215 | 38 | 38 | 38 / 0 / 0 / 0 | Refusals, weekend, same-day and controls |
| Categories | Yes | Yes | birley-store-215 | 324 | 9 | 9 / 0 / 0 / 0 | Published category IDs |
| Menus | Yes | Yes | birley-store-215 | 756 | 22 | 15 / 7 / 0 / 0 | Seven converted bundle prices |
| Items | Yes | Yes | birley-store-215 | 7,155 | 206 | 62 / 144 / 0 / 0 | Menu, section and item ID |
| Branding | Yes | Yes | birley-store-215 | 54 | 1 | 1 / 0 / 0 / 0 | Logo |
| Accounts | No | No | history-generator | — | 12 | 0 / 0 / 0 / 12 | Fictional private identities |
| Occasions | No | No | history-generator | — | 482 | 0 / 0 / 0 / 482 | 96 authored and 386 recurring or occasional visits |
| Candidate revisions and quotes | No | No | history-generator | — | 1,124 | 0 / 0 / 0 / 1,124 | Simulated customer decisions |
| Commitments | No | No | history-generator | — | 562 | 0 / 0 / 0 / 562 | 482 initial orders and 80 changes |
| Invoices and cancellations | No | No | history-generator | — | 482 | 0 / 0 / 0 / 482 | 439 settlements and 43 cancellations |
| Fulfilment events and notices | No | No | history-generator | — | 3,247 | 0 / 0 / 0 / 3,247 | Simulated merchant updates |
| Replay publications and occupied window terms | No | No | history-generator | — | 494 | 0 / 0 / 0 / 494 | Simulated publication times and service terms |

## Currency

Under the [December 30 revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8216416823), the runtime uses **USD** at the fixed [Federal Reserve DEXUSUK rate](https://fred.stlouisfed.org/data/DEXUSUK) of **1 GBP = 1.2376 USD on 2025-01-02**. Each priced item or bundle retains source `pence` and adds `usd_cents`. Its label is `mixed` with `fields: ["usd_cents"]`. The offer index remains in published pence.

Round each unit and the £35 minimum half up to cents. The $43.32 threshold uses the pre-tax item subtotal. VAT is calculated on USD line amounts per SKU. The same amounts flow through tools, revisions and invoices. Six £6.50 sandwiches therefore cost 6 × $8.04 = $48.24. See the [rate](../../data/exchange-rate.json) and [coverage](birley/README.md). The sampled examples pair extracts of the hashed HTML and public capture context with the seed.

## From observation to runtime

The [source ledger](birley/pages.json) covers 416 hashed page states. The [matrix](birley/README.md) and [price index](birley/offer-index.json) retain every fully observed selection and source-specific component. The manifest lists collection dates, per-source/month counts, file sizes, digests and local distributions. Identical cards are counted once. The source itself returned one to four menus per category. The checker flags this as an advisory. The [public catalogue](birley/catalogue.json) includes all 22 distinct menus and all 206 item records found in the 324 category pages.

The [seed builder](../../scripts/birley-seed.cjs) maps those records to the [default fixture](../../fixtures/catalogue.json). Seven bundles are priced at menu level. Sixty component rows belong to bundles, 144 standalone rows have prices and two sauces have no listed price. The GUI retains unpriced rows without selling them. [Supplementary delivery probes](birley/delivery-probes.json) are separate observations of visible categories and one anonymous provisional basket. They do not increase the hashed census. The simulation extrapolates the two observed offer sets to other eligible slots and SW1A. It has no live inventory or address verification.

## Permission and privacy

The [170 image references](birley/assets.json) are metadata only. The public catalogue excludes original menu descriptions. The [22 summaries](birley/descriptions.json) are authored separately and mapped by menu ID. The merchant source is marked `review_required`. No merchant licence is claimed. See the [material boundaries](../../README.md#source-material-and-licensing) and [licence exclusions](../../LICENSE).

The [basket migration](../../../../docs/review/tableplan-implementation/basket-mix.json) maps the fictional events to 93 distinct priced IDs. The product set is chosen for each visit and uses simulated portions. The [account ledger](account-labels.json) and [monthly counts](monthly.csv) cover 6,391 dated simulation records across 24 months. Keys include account, type and local ID. Static identity fields and the [24 destinations](../../fixtures/history/coverage.json) are fictional. The default account reuses customer 2 and adds no records to these counts. Replayed prices do not establish past prices. The [history manifest](../../fixtures/history/manifest.json) links the twelve seeds to their hashes and the [readback report](../../../../docs/review/tableplan-implementation/history.json). Service slots generated for new tasks are simulated and excluded from historical counts.

See [reproduction commands](../../README.md#birley-observation-audit). The [archived USD report](legacy-record-kinds.md) has a missing sampled image and is excluded from the current audit.
