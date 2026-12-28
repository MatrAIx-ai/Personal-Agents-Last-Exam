# ReceiptRecheck data and photographs

The four shopper histories contain 216 purchases across all 24 months from January 2025 to December 2026. The separate capture tray holds **five photographs of five real US grocery receipts**, dated July and September 2021. The November 2026 source is a set of USDA price observations. None of the photographs represents a November 2026 purchase.

## Replay and counts

Run these commands from the App directory.

```sh
node evidence/data/coverage.cjs
node tests/history.cjs
```

The [coverage calculation](coverage.cjs) reads the shipped JSON, validates the four partitions built by the [import helper](../../examples/history.cjs), checks the images and prints the [date and hash report](coverage.md). The [runtime replay](../../tests/history.cjs) loads one account per run through Infra and uses Agent MCP to check the purchase list, individual reconciliations, balances, isolation and reset. The [recorded results](../history.json) identify the early, middle and late examples for each account.

The count of 579 Core objects covers purchases, claims and posted credits. Each entry in the ledger has its own decision record. The report also counts those 310 supporting decisions and four source observations, giving 893 dated records. The `observations` array documents the prices used in the imported lines. It stays in the source file alongside the four partitions. Catalog rows, embedded lines, claim timeline steps, the five older photographs and separate smoke cases contribute zero additional dates.

For example, open `trip-d848686d` for `shopper-1`. The receipt lists two cartons of eggs. The initial credit covered one carton. The shopper filed `correction-d848686d-2` for 55 cents on December 31, 2025. The decision came that evening and the separate credit `entry-de839a92` posted on January 2, 2026. Counting by filing and posting dates puts these events in different months.

## Real observations and mixed baskets

On December 7, 2026, the national conventional dairy table on page 3 of USDA AMS volume 93, issue 48 supplied four rows. The issue date is November 27 and the advertised period runs from November 21 through December 3. The following prices are national weighted averages from advertised offers. Individual store prices, reward terms, accounts and purchases in the examples are simulated. [USDA AMS report, page 3](https://mymarketnews.ams.usda.gov/filerepo/sites/default/files/2995/2026-11-23/1368446/ams_2995_00353.pdf#page=3)

| Real observation ID | Product and pack | Advertised price | Mixed purchase | Linked line |
| --- | --- | ---: | --- | --- |
| `ams-2026-48-yogurt-greek` | Greek yogurt, 32 oz | $5.41 | `trip-dcd8da1c` | `line-4` |
| `ams-2026-48-yogurt-plain` | Traditional yogurt, 32 oz | $3.66 | `trip-efb5fcb9` | `line-6` |
| `ams-2026-48-butter` | Butter, 1 lb | $3.34 | `trip-491222c8` | `line-5` |
| `ams-2026-48-milk` | Milk, all fat tests, half gallon | $1.58 | `trip-1a534cfe` | `line-7` |

The four `real` rows retain the product group, package size, store count, period and advertised price in integer cents. Their source ID is `ams-2995-00353-p3`. The coverage report hashes the extracted rows in stored order. The package redistributes these attributed US government facts. The source PDF remains with USDA. Each `mixed` basket contains one matching `observationId`. Product names and prices elsewhere in the catalog are illustrative. The 150 g and 100 g yogurt cases and their reward terms are independent fictional tests.

The [kind and month tables](coverage.md#source-and-real-share-by-kind) count real rows separately from mixed baskets. For each month and kind, real share divides wholly real observations by all records of that kind. Empty months have no percentage. On December 17 we rechecked the four prices and store counts against page 3 of the linked USDA report.

## Historical completion

Private shopper histories and merchant reward decisions were unavailable. The [history file](../../data/history.json) supplies 212 fully synthetic purchases plus the four mixed baskets. The catalog spans three stores, 48 products and 36 versioned offer terms. Store names identify the shopping context. Separate short promotions cover the dates on the photographed receipts. All claims, decision rows and credits are synthetic, including those associated with mixed baskets. The seven purchases after December 7, 2026 are simulated future examples. A task starting earlier in the period should select records through its own cutoff.

**Offers and prices.** The sign-in requirement prevented collection of the retailer's terms. All 36 current catalog offers and the separate yogurt demo use synthetic promotions. The 48 catalog price entries are an illustrative December 5 snapshot. The four observed prices belong to specific purchase lines and do not turn the catalog into a set of observed store prices. The two yogurt test sizes are outside the 48-product catalog.

**Frozen terms.** A shopper saves an offer by ID. The activation records the displayed revision. The printed store date selects a single applicable interval at submission. The September 8 paper uses the September 5–13, 2021 hummus promotion (revision 1, limit one). The December 2–13, 2026 promotion is revision 102 with a limit of two. Both pay 50¢ per unit. The [MCP run](../mcp.json) shows which revision was used.

The [synthetic calendar](../../src/offer-calendar.cjs) takes only catalog data. Each December campaign keeps its own dates. Regular seven-day runs extend backward and forward to cover 2025 and 2026, with fourteen-day runs for the listed pantry products. Each interval advances the revision even when nobody shops. A purchase stores a copy of the terms for the interval containing its date. The [coverage check](coverage.md#fixed-promotion-windows) reconstructs these schedules and compares all 331 frozen records and the seven purchases copied into the demo. Changing a shopping date within a run leaves its boundaries and revision unchanged.

**Store dates.** Fieldbrook Grocer is a fictional alias. Its July receipt, 87 history purchases and the corresponding demo imports use America/Chicago, including winter and summer offsets. The conversion from Pacific preserves instants and business dates. Reporting uses America/Los_Angeles. Claims and postings follow the shopper clock.

The offline fixture builder used a deterministic SHA-256 counter beginning at `RR-1.0:0`, taking the first 32 bits of each digest as an unsigned fraction. The delivered JSON is the replay input. Monthly allocations range from six to twelve shopping trips. Each shopper favors different pantry, breakfast, produce and dinner baskets. A seasonal pool changes the likelihood of berries, citrus and other produce. Price variation, multi-unit buys, discounts and checkout tax are simulated. The small set of printed abbreviations helps distinguish each store's wording. Unit prices are in cents and `discountCents` applies once to the entire line.

The builder sampled a checkout time, submission and processing delays, then applied the frozen offer rate and cap. It sometimes withheld eligible units and varied the time to file, decide and settle a correction. The delivered cases include ten denials and two partial approvals. The coverage check compares basket composition by SKU and quantity, verifies each ledger link and matches totals to the cent. Stable IDs connect receipt lines, awards, claims, decisions and postings. The App's MIT license covers the authored catalog and synthetic records.

## Receipt photographs

The public photographs below are by Cryptogoth. Each derivative retains [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The [photo manifest](photos.json) lists the original file pages, licenses, creators, original SHA-1 values, collection date, edits, delivered byte counts and SHA-256 values. The [capture records](../../data/captures.json) supply the printed dates and selected observed lines. Report dates, photographed purchase dates and download dates serve different purposes.

| Capture | Printed date | Original photograph | Example transcribed item | Total |
| --- | --- | --- | --- | ---: |
| `capture-1` | 2021-09-08 | [Walmart](https://commons.wikimedia.org/wiki/File:Walmart_Food_Receipt_8_Sep_2021.jpeg) | HUMMUS W/RO, $4.72 | $29.02 |
| `capture-2` | 2021-09-11 | [Walmart](https://commons.wikimedia.org/wiki/File:Walmart_Food_Receipt_11_Sep_2021.jpeg) | CHOLULA ORI, $2.82 | $31.53 |
| `capture-3` | 2021-09-12 | [Trader Joe’s](https://commons.wikimedia.org/wiki/File:Trader_Joe%E2%80%99s_Food_Receipt_12_Sep_2021.jpeg) | Three separate pasta lines at $1.29 | $186.06 |
| `capture-4` | 2021-07-21 | [Fieldbrook Grocer (alias)](https://commons.wikimedia.org/?curid=108024498) | Brown eggs, $3.99 | $87.79 |
| `capture-5` | 2021-07-25 | [Walmart](https://commons.wikimedia.org/wiki/File:OSE_Apprenticeship_Food_Receipt_-_WalMart_25_July_2021.jpeg) | Strawberries, $2.18 | $191.13 |

The July 21 derivative masks the entire merchant header above the printed date. The attribution uses the Commons page ID. The selected lines total $14.46 ($3.99 + $1.79 + $6.79 + $1.89). Adding $67.35 of other items and $5.98 of tax gives $87.79. The [receipt view](../screens/02c-eggs.jpg) shows the result.

The photos were rotated, cropped, masked to remove payment details and transaction codes, stripped of EXIF and resized. The printed quantities, line prices, dates and totals were checked at delivery resolution. The capture parser exposes selected product lines. `otherItemsCents` holds the difference between the printed subtotal and those lines, including any discounts on omitted items. `taxCents` holds the printed tax. The store-local timestamps use the summer Central offset for Missouri. The shopper, lane and transaction IDs are local surrogates. Catalog links and eligibility decisions are simulated. Folds, wear and unreadable portions remain visible.

Five of eight targeted original receipts had a verified reusable source. The search yielded no cleared grocery slips from around November 2026, independent retakes or corresponding package barcode photographs. The five authorized originals and a sixth protected JPEG total **878,349 bytes**. The sixth file is the top 451 pixels of the cleared September 8 photo. It inherits the original timestamp, shows the product lines and cuts off the total. Its parser omits the total and tax. The [crop](../screens/02d-clipped.jpg) leads to the [complete photo](../screens/03-receipt.jpg). Both represent one transaction and one original source. The image-access rules apply to them all. Historical records have no photograph attached.

## Retailer images

The store picker, receipt tray and earnings list use three [local files](../../web/stores/). The [manifest](photos.json) records each creator, file page, download URL, rights label, byte count and digest under `stores`. The checks use LF for SVG text and exact JPEG bytes.

| Retailer | Source and attribution | Rights and use |
| --- | --- | --- |
| Walmart | [Walmart, 2025 wordmark](https://commons.wikimedia.org/wiki/File:Walmart_logo_%282025%29.svg) | Commons marks the original SVG as public domain under PD-textlogo. |
| Trader Joe’s | [Trader Joe’s, wordmark](https://commons.wikimedia.org/wiki/File:Trader_Joes_Logo.svg) | Commons marks the original SVG as public domain under PD-textlogo. |
| Fieldbrook Grocer | [Raysonho @ Open Grid Scheduler / Grid Engine, VegetablesSupermarket5](https://commons.wikimedia.org/wiki/File:VegetablesSupermarket5.jpg) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The 500 px Commons thumbnail shows a produce display with no store sign. The picture is unrelated to the anonymized merchant. |

The two unmodified wordmarks identify retailers. Their trademarks remain with their owners. No affiliation or endorsement is implied.

## Public product pictures

The 50 distinct [local product photos](../../web/photos/) include one per catalog SKU and two additional yogurt illustrations. They depict the item or food category. The receipt and offer data determine the pack size and eligibility. Each image was downloaded from Wikimedia Commons, resized to a maximum side of 500 pixels, stripped of metadata and encoded locally as JPEG. The [individual credits and licenses](photos.json) apply to these derivatives, including the share-alike terms where listed. Public product pictures ship with the page files and require no remote connection.
