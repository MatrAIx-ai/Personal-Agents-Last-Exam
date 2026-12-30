# Archived TablePlan data coverage for Spoonfed

This report describes the earlier USD fixture. The [current GBP histories](../../fixtures/history/manifest.json) contain synthetic records only.

[Visual report](legacy-real-data-report.html) · [Checker output](legacy-real-data-report.md) · [Monthly ledger](legacy-monthly.csv) · [Seed readback](../../../../docs/review/tableplan-implementation/legacy-history.json)

## Merchant and demo sources

A real caterer publishes a menu without requiring sign-in. [The caterer’s ordering page](https://www.birleysandwiches.co.uk/order) points to its [Spoonfed storefront](https://api.getspoonfed.com/215/birley-sandwiches/). In a fresh anonymous Chromium session on 15 December 2026 UTC, we supplied a public London delivery postcode and selected 16 December at noon. Seven categories were available before login. We read those pages and never submitted a merchant order. The customer-facing name is TablePlan. The merchant name and contact details stay out of the seeds.

The [Spoonfed demo](https://api.getspoonfed.com/1329/chco-demo-site/) remains the workflow reference. Its two sites exposed six categories each for 15 December at noon, two time pickers and one provisional basket on 13 December UTC. The checker labels directly transcribed public page facts `real`. The **378 merchant records** below describe a commercial offer. The **223 demo observations** describe sample content. Neither includes actual customer transactions.

| Public kind | Merchant | Demo | Combined |
|---|---:|---:|---:|
| Menus | 16 | 14 | 30 |
| Items | 142 | 124 | 266 |
| Prices | 107 | 44 | 151 |
| Portions | 4 | 10 | 14 |
| Dietary | 109 | 28 | 137 |
| Windows | 0 | 2 | 2 |
| Charges | 0 | 1 | 1 |
| Total | 378 | 223 | 601 |

The merchant query covers its seven menu pages. We did not proceed to checkout or infer merchant charges from demo charges. The menu dates correspond to 14 and 13 December respectively in New York. Earlier months have zero public coverage.

## Record inventory

Counts use America/New_York from 2025-01-01 through 2026-12-31. Columns R, M, F and S mean real, mixed, filled and synthetic. Public rows use observation time. The final column gives the source or reason for simulation. Local counts refer only to collected observations.

| Kind | Public | Time sensitive | Local | Seed | R | M | F | S | Basis |
|---|---|---|---:|---:|---:|---:|---:|---:|---|
| menus | yes | no | 30 | 30 | 30 | 0 | 0 | 0 | All categories |
| items | yes | no | 266 | 266 | 266 | 0 | 0 | 0 | Components and individual products |
| prices | yes | yes | 151 | 151 | 151 | 0 | 0 | 0 | Published GBP pence |
| portions | yes | no | 14 | 14 | 14 | 0 | 0 | 0 | Guest minima or bundle minimum units and explicit choice counts |
| dietary | yes | no | 137 | 137 | 137 | 0 | 0 | 0 | Item badges or allergen lists |
| windows | yes | yes | 2 | 2 | 2 | 0 | 0 | 0 | Home page delivery controls |
| charges | yes | yes | 1 | 1 | 1 | 0 | 0 | 0 | Lunch basket |
| scenario_offers | public basis | yes | — | 97 | 0 | 2 | 95 | 0 | Reconstructed revisions of six adapted packages |
| scenario_terms | simulated public terms | yes | — | 96 | 0 | 0 | 0 | 96 | Fictional service area, capacity, deadlines, tax and fees |
| booking_windows | simulated public terms | yes | — | 108 | 0 | 0 | 0 | 108 | Nine future slots per isolated account at the full export clock |
| occasions | no | — | — | 96 | 0 | 0 | 0 | 96 | Customer events |
| candidates | no | — | — | 123 | 0 | 0 | 0 | 123 | Private alternatives |
| draft_revisions | no | — | — | 123 | 0 | 0 | 0 | 123 | Private edits |
| quotes | no | — | — | 123 | 0 | 0 | 0 | 123 | Customer-specific pricing |
| orders | no | — | — | 96 | 0 | 0 | 0 | 96 | Private bookings |
| revisions | no | — | — | 123 | 0 | 0 | 0 | 123 | Booking commitments |
| selection_lines | no | — | — | 300 | 0 | 0 | 0 | 300 | Simulated quantities per committed revision |
| disclosures | no | — | — | 123 | 0 | 0 | 0 | 123 | Merchant communications |
| fulfillment | no | — | — | 263 | 0 | 0 | 0 | 263 | Order status changes |
| cancellations | no | — | — | 16 | 0 | 0 | 0 | 16 | Customer cancellations |
| invoices | no | — | — | 80 | 0 | 0 | 0 | 80 | Private billing |
| notices | no | — | — | 368 | 0 | 0 | 0 | 368 | Account messages |

The skill report counts the seven observation arrays and six top-level private arrays. Its December 100% shares cover only the observations. [Monthly counts](legacy-monthly.csv) also include simulated terms, reconstructed offers and nested events, with zero counts and N/A for empty months. Terms have 0% real coverage throughout. Two December offer revisions follow capture and are mixed. The 108 simulated service offers are counted by publication date in the ledger. Their January service dates do not add historical activity to the MCP report. Entity and revision counts overlap. The MCP report counts dated events and observations, grouping reconstructed events under simulation.

## Selection and provenance

[Source registry](../../contribution/dataset.json) maps source IDs to URLs. [Capture index](legacy-captures.json) distinguishes site and basket states sharing a URL by HTML digest and UTC time. [Manifest](real-data.json) lists per-kind dates, sources, months, page counts, byte sizes, sorted file-list hashes and the identifier scan. The 22 captured HTML pages are stored locally. Menu names, item names and product brands retain the published spelling. Each distinct name appears once per menu. Duplicate Includes markup counts once. Menu pages and item names can repeat across delivery sites. [Independent heading and product counts](legacy-product-counts.json) agree with the parser. The filter warning reflects categories with fewer than five menu groups.

The [archived fixture](../../fixtures/legacy/catalogue.json) includes all 601 observations and no transactions. [History partitions](../../fixtures/legacy/history/manifest.json) each hold one demo category for a site. The first seven also hold one merchant category each. The [readback audit](../../../../docs/review/tableplan-implementation/legacy-history.json) verifies each row once across those partitions. Task exports join all observations strictly before the session clock and one customer’s private history. The largest partition and full task requests are 121,271 and 214,739 bytes respectively. The full history clock is 2027-01-01 05:00 UTC. The separate smoke fixture and historical ezCater captures contribute zero records to the counts above.

## Executable coverage

[Business audit](legacy-business-coverage.json) maps five per-person demo menus and the commercial **Chargrilled Vegetables with Salad** sandwich to six group-order offers. The sandwich comes from `items-187` and `prices-72` at £6.50 per item. The adaptation uses one per guest with a simulated four-guest minimum. The other merchant entries remain browsable. Bundle minimum units remain separate from per-person minimums. All conversions use the scenario rate of 1.25 USD/GBP rounded to cents per item. The observed £8.50 lunch becomes $10.63. The default seed charges zero delivery, tax and preparation fees. The order totals for 12 and 13 guests are $127.56 and $138.19.

[Package labels](legacy-labels.json) distinguish those mixed adaptations from [per-account revisions](legacy-account-labels.json). The 95 earlier price versions are filled. Two later versions are mixed. The simulation includes occasional 50-cent changes and reconstructed dates. The 96 historical service terms are synthetic. Historical quotes have no added tax or delivery fee. The 123 committed versions include 79 with choices and 44 fixed. Their 300 allocation lines represent 5,442 simulated portions including amendments and cancellations. The audit checks each selection and disclosure against the corresponding revision. Dietary information is item-specific and cross-contact remains unknown.

## Task exports

[Booking checks](../../../../docs/review/tableplan-implementation/legacy-booking.json) cover all twelve accounts at three session clocks. Each account has eight initial orders, one per quarter. Keyed draws vary menu preferences, repeat visits, preparation, delivery times, party sizes, edits, delays and cancellations. Across initial orders each account uses 4–6 packages, both preparation options and 6–8 party sizes. The fixed quarterly cadence and four bookings per month across accounts are simulation constraints. They do not estimate customer demand.

## Limits and sample interpretation

- Removing unchanged names from mixed package fields changed the deterministic sample. The [cake price](examples/prices-8.png) and [bowl item](examples/items-90.png) use saved demo captures. The merchant sample `prices-97` has no comparison image pending permission. The checker currently fails this requirement. Earlier examples do not count towards this draw.
- The manifest declares published menu and item names, including embedded brands, and categories as public. The anonymous observations have no private identifier fields. Zero scan terms means no non-public input values were declared for comparison. All account details and delivery notes are fictional.
- Wayback availability requests around 2026-01-01 for the six demo URLs and seven merchant category URLs all returned empty snapshot maps. These queries establish a retrieval gap. We recovered no earlier catalogue versions.
- Each demo site displayed 32 times. The £42.50 provisional basket showed £0 delivery and tax. Capacity, deadlines, the simulated location and virtual transactions remain local. No live customer deliveries or invoices were collected.
- [Photo credits](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/ff715d26645591502477107c32d930dfc3e4fb47/apps/tableplan/gui/public/credits.js) and the [dataset registry](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/ff715d26645591502477107c32d930dfc3e4fb47/apps/tableplan/contribution/dataset.json) identify the author, source and licence of each of the nine static GUI photographs. They are illustrative and excluded from the record count.

## Reproduction

Use Node 22 and Python 3.10+ from the repository root. Set SKILL to `skills/env/skills/env-real-data`. Run the following with the committed files.

```sh
python3 "$SKILL/scripts/check_real_data.py" --app apps/tableplan --manifest evidence/data/legacy-real-data.json --json /tmp/tableplan-check.json --html /tmp/tableplan-report.html
```

For local regeneration, RAW holds rendered HTML, matching PNG and JSON sidecars with at, url and text for each capture key. The two expanded sandwich rows use price-56.png and price-71.png. Use Beautiful Soup 4 and Playwright. Review crops whenever the sample or viewport changes.

```sh
python3 apps/tableplan/scripts/collect-menu.py "$RAW"
python3 apps/tableplan/scripts/data-report.py
python3 "$SKILL/scripts/collect_stats.py" --app apps/tableplan --manifest evidence/data/legacy-real-data.json --raw "$RAW" --parsed "$RAW/parsed.jsonl" --write
python3 "$SKILL/scripts/check_real_data.py" --app apps/tableplan --manifest evidence/data/legacy-real-data.json --json /tmp/tableplan-check.json
node apps/tableplan/scripts/data-examples.cjs "$RAW" /tmp/tableplan-check.json
python3 "$SKILL/scripts/check_real_data.py" --app apps/tableplan --manifest evidence/data/legacy-real-data.json --html apps/tableplan/evidence/data/legacy-real-data-report.html > apps/tableplan/evidence/data/legacy-real-data-report.md
```
