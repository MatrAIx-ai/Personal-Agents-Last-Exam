# Birley public menu coverage

[Review request](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/290#issuecomment-8058196932) · [Real-data check](../real-data-report.md) · [Rendered check](../real-data-report.html) · [Reproduction](../../../README.md#birley-observation-audit)

Anonymous [storefront](https://api.getspoonfed.com/215/birley-sandwiches/) observations on 29 December 2026, Europe/London. Service dates are in January 2027. No historical prices are inferred. The [store list](https://www.birleysandwiches.co.uk/) supplies delivery postcodes, not the identity of the fulfilling kitchen.

## Currency and rounding

The fixed [Federal Reserve DEXUSUK observation](https://fred.stlouisfed.org/data/DEXUSUK) for 2025-01-02 is 1 GBP = 1.2376 USD. See the [rate file](../../../data/exchange-rate.json). Source pence remain unchanged. The 144 standalone offers and seven bundles carry a derived usd_cents field marked mixed in [labels](../labels.json). Unpriced rows and components have no derived price.

Round each unit and the GBP 35 minimum half up to cents before multiplication. The USD 43.32 minimum applies before VAT. Recompute simulated VAT per product on the USD subtotal, allocating rounding differences across lines. Quotes, order revisions and invoices retain the same cents. Source screenshots show GBP.

## Delivery matrix

The first seven rows are the 42 requested weekday selections. Bank Street and Mark Lane extend the check to 54. Each cell shows the observed offer sets at 08:00 and 12:00 in that order. The final columns count options in the date selector.

| Postcode | Delivery label | 5 Jan | 6 Jan | 7 Jan | Sat 9 Jan | 29 Dec | Control 5 Jan |
| --- | --- | --- | --- | --- | ---: | ---: | ---: |
| EC2M 1JJ | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| EC4N 8AF | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| EC4M 7LS | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| EC4A 3BF | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| E14 5RB | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| E14 5EQ | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| E14 5AX | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| E14 5JP | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |
| EC3R 7NQ | London (Mark Lane) | set-1 / set-2 | set-1 / set-2 | set-1 / set-2 | 0 | 0 | 12 |

Both M1 1AE and B1 1BB returned the outside-zone message before date selection. They have no delivery timestamp.

The same-day check ran before 08:00 on 29 December, after the published previous-day 16:00 deadline. Each session then tested 5 January. An empty time list alone cannot distinguish a deadline from a holiday closure, lead time or lack of capacity. No precise enforcement threshold was measured.

## Catalogue and prices

| Set | Selections | Categories | Menu cards | Priced offers | Unpriced individual rows |
| --- | ---: | ---: | ---: | ---: | ---: |
| set-1 | 27 | 5 | 12 | 102 | 2 |
| set-2 | 27 | 7 | 16 | 108 | 0 |

The [offer index](offer-index.json) maps each selection to exact menu versions and integer GBP pence. Listed prices exclude any additional checkout calculation. Bundle components are linked to their parent, never counted as separate offers. A missing price is unknown, never zero.

151 distinct priced identifiers. 0 had multiple observed prices. 60 bundle component records. Unpriced individual rows include Brown Sauce, Tomato Ketchup.

| Category | Cards | Item records | Individual prices | Bundle prices |
| --- | ---: | ---: | ---: | ---: |
| Breakfast Bundles | 3 | 14 | 0 | 3 |
| Breakfasts | 3 | 42 | 40 | 0 |
| Dessert Items | 3 | 23 | 23 | 0 |
| Savoury & Sweet Snacks | 2 | 25 | 25 | 0 |
| Drinks | 2 | 15 | 15 | 0 |
| Lunch Bundles | 4 | 46 | 0 | 4 |
| Sandwich Platters & Individual Sandwiches | 2 | 24 | 24 | 0 |
| Sharing Buffets & Grazing Platters | 1 | 6 | 6 | 0 |
| Salads - Sharing & Individual | 2 | 11 | 11 | 0 |

A card count below five reflects what the site displayed. Counts include distinct source IDs with equal names and preserve section membership. Observing the same card on another date does not increase its count.

## Sources and images

416 hashed page states, including 324 category pages. [Page ledger](pages.json) and [record labels](../labels.json) link the [catalogue](catalogue.json) to capture times and hashes. Full anonymous session HTML stays private.

169 of 169 distinct referenced images decoded in Chromium. 2 item records lack a picture reference. See [image checks](images.json). No separate banner is inferred from the logo filename. No stock photography, account data, raw session fields or image bytes are included in the catalogue.

The [image inventory](assets.json) retains URL and digest metadata only. The storefront uses [original summaries](descriptions.json) instead of merchant prose. The [comparison screenshots](../../layout/birley/README.md) are separate third-party references. See [source restrictions](../../../README.md#source-material-and-licensing). This report does not verify payment, stock or fulfilment.
