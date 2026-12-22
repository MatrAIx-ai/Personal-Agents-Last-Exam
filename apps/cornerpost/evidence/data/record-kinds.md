# Record kinds: Cornerpost, modeled on Yelp

Collected: 2026-12-19 / refreshed 2026-12-21 (8 real public reference sources — Yelp Fusion category taxonomy, 6 official U.S. Census NAICS 2022 JSON definitions, OpenStreetMap `opening_hours` syntax — plus 33 openly licensed Wikimedia Commons photographs; no record-level business or review scraping per approved PR #66 scope).
Seed: `data/seed.json` (evaluation dataset) and `fixtures/minimal.json` (smoke fixture).
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/Los_Angeles`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed (`data/seed.json`) | Real / mixed / filled / synthetic | Reason if mixed or synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Category reference parameters (`data/anchor/category-params.json`) | yes | no | `param-yelp-categories`, `param-naics-*`, `param-osm-opening-hours` | 8 real sources | Referenced in `dataset.json` (3 categories) | 0 / 3 / 0 / 0 | **Mixed:** category aliases, NAICS 2022 codes/titles/descriptions, and 24-hour syntax come from the 8 real public sources; `typical_price_tiers`, `typical_hours`, and `seasonal_peak_months` are author-selected synthetic simulation defaults (not published by NAICS, Yelp category list, or OSM) |
| Photographs (listings & reviews) | yes | no | `wikimedia-mov-*`, `wikimedia-hom-*`, `wikimedia-cli-*` (`data/anchor/photos-manifest.json`) | 33 photos | 33 GUI photos + 20 review assets | 33 / 0 / 0 / 0 | Real openly licensed Wikimedia Commons photographs (PD / CC0 / CC BY / CC BY-SA), visually inspected for zero faces and zero real business signage |
| Business listings (`places`) | synthetic (approved) | no | `cornerpost-synthetic-generator` | 0 (by design) | 24 | 0 / 0 / 0 / 24 | Fictional businesses so synthetic storylines (price-dispute spikes, closures) never misrepresent real businesses |
| Reviewer profiles (`reviewers`) | synthetic (approved) | no | `cornerpost-synthetic-generator` | 0 (by design) | 600 | 0 / 0 / 0 / 600 | Real reviewer profiles are personal data |
| Customer reviews (`reviews`, replies, edits) | synthetic (approved) | no | `cornerpost-synthetic-generator` | 0 (by design) | 1381 | 0 / 0 / 0 / 1381 | Real customer reviews are personal data and third-party prose |
| Community Q&A (`questions`, answers) | synthetic (approved) | no | `cornerpost-synthetic-generator` | 0 (by design) | 90 | 0 / 0 / 0 / 90 | Tied to fictional listings |
| Review reports (`reports`) | no | no | `cornerpost-synthetic-generator` | 0 | 1 | 0 / 0 / 0 / 1 | Account-private moderation reports |
| Saved lists & notes (`lists`) | no | no | `cornerpost-synthetic-generator` | 0 | 2 | 0 / 0 / 0 / 2 | Account-private shortlists and private notes |

## Selection & provenance summary

Per PR #66 plan approval (2026-12-19), Cornerpost anchors on a synthetic November 15, 2026 state of 24 fictional businesses whose category taxonomy and NAICS 2022 definitions come from the 8 real public reference sources in `data/anchor/category-params.json` (with `typical_hours`, `typical_price_tiers`, and `seasonal_peak_months` explicitly marked synthetic), with all phone numbers in the reserved `+1-555-01xx` range and all websites on `.example`. Full 2025-01-01 through 2026-12-31 monthly coverage (1,889 dated records across 669 distinct dates, 0 empty months) is verified in `data/coverage.md` and `scripts/load-query-check.cjs`.
