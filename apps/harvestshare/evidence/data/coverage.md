# HarvestShare dataset coverage

Seed: `dataset/seeds/farm-001.json` (1681034 bytes, under the 2 MiB env.load_seed cap), loaded with virtual_now 2026-11-15T09:00:00-08:00. Timezone America/Los_Angeles. One labelled month-by-source table for the single shipping bundle; authoritative date field per kind in the header.

| Month | categories (listed_at) | products (listed_at) | share_options (listed_at) | pickup_sites (opened_at) | households (joined_at) | shares (subscribed_at) | boxes (pickup_date) | addon_orders (ordered_at) | credits (issued_at) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 0 | 0 | 0 | 8 (synthetic 8) | 128 (synthetic 128) | 60 (synthetic 60) | 62 (synthetic 62) | 0 | 0 |
| 2025-02 | 0 | 0 | 0 | 0 | 135 (synthetic 135) | 84 (synthetic 84) | 62 (synthetic 62) | 0 | 0 |
| 2025-03 | 0 | 0 | 0 | 0 | 137 (synthetic 137) | 39 (synthetic 39) | 62 (synthetic 62) | 0 | 0 |
| 2025-04 | 0 | 0 | 0 | 0 | 0 | 0 | 250 (synthetic 250) | 69 (synthetic 69) | 0 |
| 2025-05 | 0 | 0 | 0 | 0 | 0 | 0 | 250 (synthetic 250) | 72 (synthetic 72) | 0 |
| 2025-06 | 0 | 0 | 0 | 0 | 0 | 0 | 400 (synthetic 400) | 146 (synthetic 146) | 70 (synthetic 70) |
| 2025-07 | 0 | 0 | 0 | 0 | 0 | 0 | 400 (synthetic 400) | 147 (synthetic 147) | 74 (synthetic 74) |
| 2025-08 | 0 | 0 | 0 | 0 | 0 | 48 (synthetic 48) | 400 (synthetic 400) | 155 (synthetic 155) | 62 (synthetic 62) |
| 2025-09 | 0 | 0 | 0 | 0 | 0 | 18 (synthetic 18) | 400 (synthetic 400) | 85 (synthetic 85) | 38 (synthetic 38) |
| 2025-10 | 0 | 0 | 0 | 0 | 0 | 0 | 400 (synthetic 400) | 79 (synthetic 79) | 19 (synthetic 19) |
| 2025-11 | 0 | 0 | 0 | 0 | 0 | 0 | 250 (synthetic 250) | 76 (synthetic 76) | 36 (synthetic 36) |
| 2025-12 | 0 | 0 | 0 | 0 | 0 | 0 | 62 (synthetic 62) | 71 (synthetic 71) | 0 |
| 2026-01 | 0 | 0 | 0 | 0 | 0 | 60 (synthetic 60) | 62 (synthetic 62) | 0 | 0 |
| 2026-02 | 0 | 0 | 0 | 0 | 0 | 64 (synthetic 64) | 62 (synthetic 62) | 0 | 0 |
| 2026-03 | 0 | 0 | 0 | 0 | 0 | 31 (synthetic 31) | 62 (synthetic 62) | 0 | 0 |
| 2026-04 | 0 | 0 | 0 | 0 | 0 | 0 | 250 (synthetic 250) | 66 (synthetic 66) | 0 |
| 2026-05 | 0 | 0 | 0 | 0 | 0 | 0 | 250 (synthetic 250) | 64 (synthetic 64) | 0 |
| 2026-06 | 0 | 0 | 0 | 0 | 0 | 0 | 400 (synthetic 400) | 154 (synthetic 154) | 69 (synthetic 69) |
| 2026-07 | 0 | 0 | 0 | 0 | 0 | 0 | 400 (synthetic 400) | 145 (synthetic 145) | 66 (synthetic 66) |
| 2026-08 | 0 | 0 | 0 | 0 | 0 | 62 (synthetic 62) | 400 (synthetic 400) | 145 (synthetic 145) | 70 (synthetic 70) |
| 2026-09 | 0 | 0 | 0 | 0 | 0 | 34 (synthetic 34) | 400 (synthetic 400) | 80 (synthetic 80) | 40 (synthetic 40) |
| 2026-10 | 0 | 0 | 0 | 0 | 0 | 0 | 400 (synthetic 400) | 99 (synthetic 99) | 29 (synthetic 29) |
| 2026-11 | 150 (real 150) | 110 (mixed 110) | 8 (mixed 8) | 0 | 0 | 0 | 253 (synthetic 253) | 71 (synthetic 71) | 27 (synthetic 27) |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 63 (synthetic 63) | 76 (synthetic 76) | 0 |

| Total | 150 | 110 | 8 | 8 | 400 | 500 | 6000 | 1800 | 600 |

Provenance: categories real (whole published taxonomy); products and share options mixed (published names/prices/sizes, anonymised producers, synthetic stock/pictures); households, shares, boxes, add-on orders, credits and pickup sites synthetic. Catalogue availability before the 2026-12-14 collection is filled in from the collected records (see evidence/data/labels.json), not observed history. Boxes peak Jun-Oct (400/month), shoulder Apr-May/Nov (250/month), winter-storage Dec-Mar (62/month), plus the member boxes around the seed clock.
