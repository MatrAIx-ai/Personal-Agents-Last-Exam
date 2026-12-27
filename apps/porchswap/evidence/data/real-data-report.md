# Real data: porchswap mirroring OfferUp (the shape of the pages and workflows); listings come from GSA Auctions and Public Surplus, with real Seattle events for tickets

Collected sources (dataset.json): gsa-auctions-wa (2026-12-12), gsa-auctions-us (2026-12-12), public-surplus (2026-12-12), wikipedia-events (2026-12-12), pnb-nutcracker (2026-12-12), spl-pages (2026-12-12), seattle-gov-pages (2026-12-12), osm-overpass (2026-12-12), listing-photos (2026-12-12), profile-pictures (2026-12-24), usgs-topo (2026-12-27)

| Record kind | Month | real | mixed | filled | synthetic | Check |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| listings | 2025-01 | 0 | 8 | 0 | 2 | real+mixed+filled 80% |
| listings | 2025-02 | 0 | 6 | 0 | 1 | real+mixed+filled 86% |
| listings | 2025-03 | 0 | 12 | 0 | 3 | real+mixed+filled 80% |
| listings | 2025-04 | 0 | 6 | 0 | 1 | real+mixed+filled 86% |
| listings | 2025-05 | 0 | 9 | 0 | 1 | real+mixed+filled 90% |
| listings | 2025-06 | 0 | 8 | 0 | 2 | real+mixed+filled 80% |
| listings | 2025-07 | 0 | 9 | 0 | 2 | real+mixed+filled 82% |
| listings | 2025-08 | 0 | 8 | 0 | 2 | real+mixed+filled 80% |
| listings | 2025-09 | 0 | 3 | 4 | 1 | real+mixed+filled 88% |
| listings | 2025-10 | 0 | 4 | 4 | 2 | real+mixed+filled 80% |
| listings | 2025-11 | 0 | 12 | 0 | 3 | real+mixed+filled 80% |
| listings | 2025-12 | 0 | 6 | 0 | 1 | real+mixed+filled 86% |
| listings | 2026-01 | 0 | 5 | 0 | 1 | real+mixed+filled 83% |
| listings | 2026-02 | 0 | 5 | 0 | 1 | real+mixed+filled 83% |
| listings | 2026-03 | 0 | 8 | 0 | 2 | real+mixed+filled 80% |
| listings | 2026-04 | 0 | 5 | 0 | 1 | real+mixed+filled 83% |
| listings | 2026-05 | 0 | 6 | 0 | 1 | real+mixed+filled 86% |
| listings | 2026-06 | 0 | 5 | 0 | 1 | real+mixed+filled 83% |
| listings | 2026-07 | 0 | 4 | 1 | 0 | real+mixed+filled 100% |
| listings | 2026-08 | 0 | 6 | 0 | 1 | real+mixed+filled 86% |
| listings | 2026-09 | 0 | 11 | 1 | 3 | real+mixed+filled 80% |
| listings | 2026-10 | 0 | 17 | 3 | 5 | real+mixed+filled 80% |
| listings | 2026-11 | 0 | 16 | 4 | 5 | real+mixed+filled 80% |
| listings | 2026-12 | 0 | 16 | 0 | 1 | real+mixed 94% |
| meetup_spots | all | 0 | 4 | 0 | 0 | real+mixed 100% |
| members | all | 0 | 0 | 0 | 25 | private |
| offers | all | 0 | 0 | 0 | 39 | private |
| threads | all | 0 | 0 | 0 | 45 | private |
| orders | all | 0 | 0 | 0 | 34 | private |
| pickups | all | 0 | 0 | 0 | 31 | private |
| ledger | all | 0 | 0 | 0 | 81 | private |
| payouts | all | 0 | 0 | 0 | 13 | private |
| notifications | all | 0 | 0 | 0 | 22 | private |
| notices | all | 0 | 0 | 0 | 8 | private |
| login_codes | all | 0 | 0 | 0 | 5 | private |
| reports | all | 0 | 0 | 0 | 1 | private |

## Local collection against the seed

| Record kind | Collected locally | Pages | Raw files | Raw size | Months | In the seed | Seed share |
| --- | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| listings | 748 | 747 | 747 | 9 MB | 2025-01 29, 2025-02 19, 2025-03 49, 2025-04 28, 2025-05 21, 2025-06 27, 2025-07 27, 2025-08 34, 2025-09 35, 2025-10 23, 2025-11 49, 2025-12 14, 2026-01 15, 2026-02 25, 2026-03 32, 2026-04 22, 2026-05 29, 2026-06 23, 2026-07 15, 2026-08 18, 2026-09 42, 2026-10 51, 2026-11 51, 2026-12 70 | 255 | 34.1% |
| meetup_spots | 8 | 8 | 8 | 20 MB | 2026-12 8 | 4 | 50.0% |

## Seed clocks

- fixtures/history.json: 2026-12-31T22:00:00-08:00

## Examples: the saved page with personal data redacted beside the stored record

- listings: lst-0056, lst-0192, lst-0077

## Review notes (advisory)

- listings: 255 in the seed against 54253 on the product (GSA Auctions household categories (2025-01-01 to 2026-12-12, WA + U.S. household lots $5-$1,000) and Public Surplus consumer categories open on 2026-12-12)

## Evidence checks

PASS
