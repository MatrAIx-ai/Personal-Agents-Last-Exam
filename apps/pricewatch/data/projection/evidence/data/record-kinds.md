# PriceWatch shelf-price projection

The optional real-data check covers [date and price observations](../../fixtures/observations.json) only. The application’s [public market data](../../../market.json) retains merchant names and source URLs as requested by [the reviewer](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/221#issuecomment-7647572531). The claim of zero identifier hits applies only to the small projection. See the separate application evidence for private histories, seed counts, controls and runtime loading.

| Record kind | Public | Time-sensitive | Source | Local records in scope | Projected | Real | Mixed | Filled | Synthetic |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Shelf-price observations | Yes | Yes | [open-prices](../../contribution/dataset.json) | 247 | 228 | 228 | 0 | 0 | 0 |

Collected on 12 December 2026 in America/Chicago. The source gives date-only observation days in France. The audit clock marks collection time. The full source file is the pinned Open Prices release. Counts above restrict the source query to French EUR shelf tags for the five selected barcodes and three retailer chains in the 2025–2026 window through collection. See [extraction notes](../../../SOURCES.md) for exclusions. Observations cover all 24 months. Gaps within months reflect actual reporting, with no interpolation. The projection omits branches, cities, GTINs, names, external IDs, links and uploader details. Anonymous sample keys are local sequence numbers. Day and price can still be compared to the public market table.

Each label uses the SHA-256 of the original binary Parquet export. The three examples show selected fields decoded from that export beside the exact stored record. The source has no original HTML page. No merchant screenshots or product photos enter this audit. The 228 rows duplicate the same observations for statistical review only. Do not add them a second time when counting the application dataset.

[Full report](real-data-report.html) · [Markdown](real-data-report.md) · [Open Data Commons ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/)
