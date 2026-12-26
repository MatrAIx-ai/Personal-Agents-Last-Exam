# PriceWatch · public observations

## Scope and attribution

[Market data](market.json) contains 228 French shelf-price observations across 105 distinct local dates from January 6, 2025 through December 9, 2026. It covers 35 cities, 54 Open Prices location IDs and three retail chains. There are observations in all 24 months, with gaps for individual items and stores. The December 2026 sample ends at the last matching observation visible when collected. No future or interpolated prices enter this file.

The reusable database in this directory, including its statistical projection, is made available under the [Open Data Commons Open Database License v1.0](https://opendatacommons.org/licenses/odbl/1-0/). Price and catalogue data come from [Open Prices, Open Food Facts and their contributors](https://huggingface.co/datasets/openfoodfacts/open-prices). Store locations © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). This publication provides the transformed records and reproducible extraction. Preserve attribution and the database license when sharing derived databases. The repository software license applies separately to the extraction scripts. See the application asset catalogue for photo attribution and licenses.

## Observation evidence

The [source export](https://huggingface.co/datasets/openfoodfacts/open-prices/resolve/d86ea0485ad98b3f620b955f98ebfd29a532ab5b/prices.parquet) was downloaded December 12, 2026 at 22:05:35 in America/Chicago. The file contains 85,698,074 bytes. Its SHA-256 is `8d0b7d85098a02f0ce5c9c0860e74af55faa0a53cbdb8271f396710197f82db8`. The release is pinned to revision `d86ea0485ad98b3f620b955f98ebfd29a532ab5b`. The delivered market JSON SHA-256 is `5fd5d1c666c5966be32d23e5e3153652257299fe873168abbab41776ac338e8e`.

The selection targets five single-jar products with substantial coverage and three chains with published loyalty rules. Only EUR price-tag observations in France were eligible. We omitted records marked as duplicates, branches without a city and Drive locations. Of 247 matching observations, 11 redundant same-branch, same-product, same-day records were removed, retaining the lowest observation ID when the terms matched. Six records with conflicting prices for the same day, branch and barcode were excluded together. Two more involved fractions of a cent. This leaves 228 exact observed prices. No private receipts, proof photos or contributor identifiers are supplied.

| Product | GTIN | Weight | Observations | Months | Last sighting |
| --- | --- | ---: | ---: | ---: | --- |
| Menguy's creamy peanut butter | 3327272107259 | 454 g | 52 | 24 | 2026-12-09 |
| Menguy's crunchy peanut butter | 3327272107266 | 454 g | 42 | 23 | 2026-12-09 |
| Menguy's 100% peanut butter | 3327272107969 | 454 g | 45 | 22 | 2026-12-09 |
| Nutella | 3017620422003 | 400 g | 45 | 15 | 2026-11-05 |
| Bonne Maman hazelnut and cocoa spread | 3608580065340 | 360 g | 44 | 17 | 2026-11-28 |

Each quote carries its original observation ID, source URL, GTIN, branch, city, location ID and date. Brand and product names come from the product fields in the same release. English display labels and chain keys are editorial normalizations. Multiple branches may have different shelf prices. The extraction scripts do not infer actual offer end times, inventory, account eligibility, web checkout fees or historical purchase confirmations.

The 228 retained rows were cross-checked against the pinned file with a separate DuckDB read. A spot check on December 12, 2026 also retrieved the following public API records. All six returned HTTP 200 and matched GTIN, location ID, date, amount, discount flag and discount type.

| Open Prices | Day | Store and city | EUR | Terms on the observation |
| --- | --- | --- | ---: | --- |
| [65051](https://prices.openfoodfacts.org/api/v1/prices/65051) | 2025-01-06 | Carrefour City, Seyssinet-Pariset | 5.70 | Regular |
| [69288](https://prices.openfoodfacts.org/api/v1/prices/69288) | 2025-01-20 | Auchan Supermarché, Grenoble | 3.79 | Regular |
| [147804](https://prices.openfoodfacts.org/api/v1/prices/147804) | 2025-10-08 | E.Leclerc, Canteleu | 2.57 | Quantity promotion |
| [239238](https://prices.openfoodfacts.org/api/v1/prices/239238) | 2026-03-07 | Auchan Supermarché, Grenoble | 5.67 | Regular |
| [369984](https://prices.openfoodfacts.org/api/v1/prices/369984) | 2026-11-28 | Carrefour City, Lyon | 4.87 | Regular |
| [376787](https://prices.openfoodfacts.org/api/v1/prices/376787) | 2026-12-09 | E.Leclerc, Saint-Loup | 4.07 | Loyalty programme |

## Amounts and retailer conditions

Prices are exact euro cents converted from tax-inclusive shelf prices. The [French Ministry of Economy](https://www.economie.gouv.fr/particuliers/mes-droits-conso/bien-consommer/affichage-des-prix-ce-que-vous-devez-savoir) explains the tax-inclusive display rule. A zero additional tax line means tax is already included. In-store observations have no shipping line. A separate tax breakdown was not collected.

There are 207 tags with no discount, 13 quantity promotions, three loyalty promotions, three sale tags and two discounts without a recorded type. All October 2025 observations are conditional on quantity. All December 2026 observations carry a loyalty condition. Discounted prices already reflect the published offer and must not be discounted again. A conditional tag alone cannot establish what a particular person buying one jar would pay.

Three retailer programme summaries were checked on December 12, 2026 against [E.Leclerc](https://faq.e.leclerc/hc/fr/articles/360014893637-Comment-cumuler-des-Tickets-E-Leclerc), [Carrefour](https://www.carrefour.fr/conditions-generales-carte-carrefour) and [Auchan](https://www.auchan.fr/cgu-waaoh/ep-cgu-waaoh). These are paraphrased general rules current at collection. The observed discount type, where available, is specific to each historical tag. No current policy is applied retroactively to infer a historical discount or membership.

## Reproduction

Run the commands from this directory. Use an existing copy of the [pinned source](https://huggingface.co/datasets/openfoodfacts/open-prices/resolve/d86ea0485ad98b3f620b955f98ebfd29a532ab5b/prices.parquet) named `prices.parquet` outside the checkout. The optional extraction uses Python and PyArrow 22.0.0. The application itself requires neither PyArrow nor access to the source website.

```sh
python3 -B extract.py /path/to/prices.parquet --output /tmp/rebuilt-market.json
cmp /tmp/rebuilt-market.json market.json
```

[Optional env-real-data audit](projection/evidence/data/record-kinds.md) · [HTML report](projection/evidence/data/real-data-report.html) · [Markdown report](projection/evidence/data/real-data-report.md)

The audit covers the 228 prices and dates alone. It tests the statistical projection with merchant, product, location and observation identifiers removed. Its two scans apply only to that projection. The application uses real merchant and product names and a source URL for every quote per the [implementation review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7647572531). The audit cannot establish the real share of the complete application, certify private histories or test runtime availability.

The check uses the repository skill at commit `ee1be4bf7f991443a531f49180a6b27f900ba746`. To reproduce its review without the source file, run the following from this directory with the repository checked out.

```sh
scripts="$(git rev-parse --show-toplevel)/skills/env/skills/env-real-data/scripts"
python3 -B "$scripts/check_real_data.py" --app projection
```

To rebuild the projection in a separate output folder, point `--local` to a scratch directory outside the checkout. Chrome renders a side-by-side view of the selected fields in each sampled Parquet row and its projection. The skill stamps the current day on the local scan. Counts and record distributions remain reproducible.

```sh
python3 -B project.py /path/to/prices.parquet --scripts "$scripts" --local /path/to/scratch --output /path/to/rebuilt-projection --chrome /path/to/chrome
```
