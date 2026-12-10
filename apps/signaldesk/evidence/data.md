# Source coverage and modelling decisions

## Change against approval

This revision follows the [submission evidence](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/40393ae0b3678ed39435542f184b6b4c48c08ea4/docs/submission-evidence.md) and [GUI standard](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/40393ae0b3678ed39435542f184b6b4c48c08ea4/docs/gui-standard.md) at `40393ae`.

The approved [proposal](../../../proposals/environment/signaldesk.md) at `9ddcff5` remains intact. Its “No crawling” restriction changed after the maintainer's [visual and collection review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7519650089) and [data clarification](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/174#issuecomment-7523832720). The contributor collected public pages offline on December 8, 2026. Only normalised facts, provenance, licensed interface photographs and review screenshots ship. No sign-in, remote call or payment is needed at runtime. History begins January 1, 2025 and the task begins January 1, 2026 under the corrected timeline.

## How to audit the numbers

The December 31 evaluation bundle has **5,857 observed and 699 synthetic records** (89.34% observed). The January 1 smoke bundle has **2,899 observed and 361 synthetic** (88.93% observed). No household data came from customers. See [all source URLs, timestamps and original SHA-256 hashes](public-sources.json), [normalised observations](../src/observations.json) and [machine-readable counts](date-coverage.json). Both reports count only snapshots visible by the selected clock. The live December observation is dated December 8. Later household events remain simulated.

- **92 plan observations.** One tier per capture contains the full price vector for one through six people. Breakpoint duplicates and special offers are excluded. [November 1 tariffs](https://web.archive.org/web/20261101001142id_/https://fi.google.com/about/plans) give $135, $90 and $80 for three lines on Global, Family and Basic. Metered is $50 plus $10 per GB. The older premium and standard tiers map to Global and Family. Basic first appears in the May 2025 sample.
- **5,208 destination observations.** One listed place per monthly capture, 215–219 per month. Counts include recurring observations of unchanged coverage. [November 7 coverage](https://web.archive.org/web/20261107202606id_/https://fi.google.com/about/international-rates) lists 218 places. The common cellular roaming rule on Global and Metered is 20 US cents per minute abroad with included texts. Calls in Canada and Mexico are included. These are coverage observations with a shared tariff, not thousands of different prices. Wi-Fi calling and international calls originating in the US are outside scope.
- **210 phone list prices and 347 model-only observations.** [November 8 phones](https://web.archive.org/web/20261108210618id_/https://fi.google.com/about/phones) includes 27 priced models. The cards are joined to their public pricing payload by family key. USD micros are converted to cents. The archived documents through April 2026 supply model names but omit the separate pricing response. Those records have null prices. Only 210 of 557 model observations (37.7%) carry a price. No current price is copied backwards.
- **699 synthetic records.** One household, three lines, two pass products, 544 usage events, 36 charges, 12 booked passes, 84 notices and 17 receipts. Undated objects appear once in their own bucket. Statements aggregate charges and have no extra count. The real share for each of these kinds is zero. All available public record kinds have a 100% observed share. Zero denominators are null. The separate activity calendar counts 425 distinct UTC dates and checks the household timestamps.

The denominator is a monthly catalogue observation or a household record. Excluding all 347 unpriced listings still leaves 5,510 observed rows out of 6,209 (88.74%). Counting a destination again in a later month reflects another archived listing, even if its rate stayed the same. No subscriber records enter the public count.

## Monthly counts

Each public column counts observed rows. Household columns count synthetic rows. The final percentage includes dated rows only. The six undated synthetic objects are included in overall totals. For a full month-by-kind breakdown, see `evaluation.catalog_and_household.months` in the [JSON report](date-coverage.json).

| Month | Plans | Destinations | Priced phones | Models without price | Usage | Charges | Trips | Notices | Receipts | Observed share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 3 | 219 | 0 | 27 | 23 | 2 | 1 | 4 | 1 | 88.93% |
| 2025-02 | 3 | 219 | 0 | 17 | 23 | 2 | 1 | 4 | 1 | 88.52% |
| 2025-03 | 3 | 219 | 0 | 17 | 20 | 1 | 0 | 1 | 0 | 91.57% |
| 2025-04 | 3 | 219 | 0 | 18 | 20 | 1 | 0 | 1 | 0 | 91.60% |
| 2025-05 | 4 | 219 | 0 | 18 | 24 | 2 | 1 | 6 | 2 | 87.32% |
| 2025-06 | 4 | 216 | 0 | 19 | 28 | 2 | 1 | 9 | 1 | 85.36% |
| 2025-07 | 4 | 216 | 0 | 19 | 21 | 1 | 0 | 7 | 0 | 89.18% |
| 2025-08 | 4 | 216 | 0 | 20 | 23 | 2 | 1 | 11 | 2 | 86.02% |
| 2025-09 | 4 | 216 | 0 | 24 | 18 | 1 | 0 | 1 | 0 | 92.42% |
| 2025-10 | 4 | 216 | 0 | 23 | 18 | 1 | 0 | 1 | 0 | 92.40% |
| 2025-11 | 4 | 216 | 0 | 23 | 22 | 2 | 1 | 5 | 2 | 88.36% |
| 2025-12 | 4 | 216 | 0 | 23 | 29 | 1 | 0 | 1 | 0 | 88.69% |
| 2026-01 | 4 | 216 | 0 | 23 | 27 | 1 | 0 | 2 | 0 | 89.01% |
| 2026-02 | 4 | 216 | 0 | 23 | 23 | 2 | 1 | 4 | 1 | 88.69% |
| 2026-03 | 4 | 216 | 0 | 27 | 19 | 1 | 0 | 2 | 1 | 91.48% |
| 2026-04 | 4 | 215 | 0 | 26 | 23 | 2 | 1 | 4 | 1 | 88.77% |
| 2026-05 | 4 | 215 | 26 | 0 | 18 | 1 | 0 | 1 | 0 | 92.45% |
| 2026-06 | 4 | 215 | 27 | 0 | 26 | 1 | 0 | 1 | 0 | 89.78% |
| 2026-07 | 4 | 218 | 27 | 0 | 28 | 3 | 2 | 7 | 2 | 85.57% |
| 2026-08 | 4 | 218 | 24 | 0 | 18 | 1 | 0 | 2 | 1 | 91.79% |
| 2026-09 | 4 | 218 | 28 | 0 | 24 | 2 | 1 | 3 | 1 | 88.97% |
| 2026-10 | 4 | 218 | 27 | 0 | 19 | 1 | 0 | 2 | 0 | 91.88% |
| 2026-11 | 4 | 218 | 27 | 0 | 19 | 1 | 0 | 1 | 0 | 92.22% |
| 2026-12 | 4 | 218 | 24 | 0 | 31 | 2 | 1 | 4 | 1 | 86.32% |

## Reproduction and limits

1. Use the recorded `download` URLs for 23 archived months plus the three December live pages. Store originals outside the checkout under `<kind>-YYYYMM.html.gz` and each matching manifest entry under `<kind>-YYYYMM.meta`. Kinds are `plans`, `international-rates` and `phones`. Use the original decoded HTTP body for SHA-256. The archive index was filtered for successful same-month captures. For April 2026 plans the first result was HTTP 503 and the next valid capture was used. Archives and live sites can change. An exact replay requires the local bytes with the recorded hashes.
2. With Python, Beautiful Soup and lxml installed, run `python apps/signaldesk/fixtures/extract.py PRIVATE_DIRECTORY`. The extractor verifies hashes, source months, plan order, currency, model joins, unique destinations and complete monthly coverage. The runtime catalogue uses aliases for the carrier and manufacturers. Source names remain in provenance and review documentation. Plan and phone families use aliases. Household names, device assignments and non-dialable labels are fictional.
3. Rebuild the ordinary and year-end JSON seeds with `fixtures/build.cjs`, then run `node apps/signaldesk/fixtures/inventory.cjs` and `node apps/signaldesk/fixtures/date-coverage.cjs`. The same record enumerator supplies the PALE bundle counts. The catalogue lives in the package and appears in the agent and GUI at the corresponding virtual time.

Published rates set three-line prices in previews and billing. The first January 2025 bill uses the first available January tariff as a proxy. Later cycles use the most recent observation then available. The app pools the published per-person high-speed quantity across the household and keeps hotspot limits per line. Family has a simulated 500 MB travel bucket to exercise pass allocation. Global uses 50 GB of roaming and the service workflow supports six destinations. The reference archive has the full destination list. The two synthetic passes, Regional ($12 for 1.5 GB over three days) and World ($28 for 5 GB over seven days), preserve the approved workflow. Google Fi does not sell these products.

## Photographs

These five images are static frontend files under the [Pexels licence](https://www.pexels.com/license/). They are cropped by CSS in the browser. Photographers and subjects have no affiliation with the simulated household. The UI does not reproduce a phone storefront. Its archive is a text price lookup.

| Route | Photographer and source |
| --- | --- |
| Account | [Lisa Fotios](https://www.pexels.com/photo/person-holding-mobile-phone-3632645/) |
| Compare plans | [Reza Shahriari](https://www.pexels.com/photo/young-woman-with-suitcase-using-smartphone-outdoors-30445860/) |
| Manage plan | [Andrew Patrick Photo](https://www.pexels.com/photo/woman-smiling-while-talking-on-smartphone-outdoors-36789718/) |
| Travel passes | [Simo Ben Rachide](https://www.pexels.com/photo/men-sitting-at-airport-terminal-15913297/) |
| Statements | [Leeloo The First](https://www.pexels.com/photo/person-using-a-laptop-while-holding-a-credit-card-8938662/) |
