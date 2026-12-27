# Record kinds: Lungelot, a member portal of an invented 12-club gym chain

Collected: bls-cpi-serf01 2026-12-15, hfa-consumer-report-2025 2026-12-15, opm-federal-holidays 2026-12-15 (scripts/fetch-anchors.cjs); the approved plan's reference pages read 2026-11-29 (calibration only, not loaded). Seeds: `apps/lungelot/data/default-seed.json` (2026-11-18T09:00:00-07:00), `apps/lungelot/data/end-seed.json` (2026-12-31T21:00:00-07:00).
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Denver.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| plans | yes (a chain publishes its tiers) | no | invented brand | - | default 2; end 2 | 0 / 0 / 0 / 2 | invented brand; fee levels pinned by the approved plan; no chain prices in the package |
| price book entries | yes | yes | - | - | default 5; end 5 | 0 / 0 / 0 / 5 | as plans; every level lies below the loaded 2024 median dues figure |
| price notices | yes (a club's posted notice) | yes | bls-cpi-serf01 | - | default 2; end 2 | 0 / 1 / 0 / 1 | the 2027 notice is the approved plan's example |
| CPI values (price_index) | yes (BLS) | yes (monthly) | bls-cpi-serf01, https://data.bls.gov/timeseries/CUUR0000SERF01 | 34 (BLS monthly values 2024-01 to 2026-11) | default 22; end 22 | 22 / 0 / 0 / 0 |  |
| dues figures (market_facts) | yes (HFA report, as published) | yes (yearly) | hfa-consumer-report-2025 | 4 | default 4; end 4 | 4 / 0 / 0 / 0 |  |
| clubs | yes | no | - | - | default 12; end 12 | 0 / 0 / 0 / 12 | invented brand and places (no real addresses) |
| hours changes | yes | yes | opm-federal-holidays, https://www.opm.gov/policy-data-oversight/pay-leave/federal-holidays/ | 22 (OPM holidays) | default 27; end 27 | 0 / 22 / 0 / 5 | non-holiday changes are storyline events |
| announcements | yes | no | - | - | default 35; end 35 | 0 / 0 / 0 / 35 | club news of an invented brand (drafted text) |
| trainers | yes (staff pages) | no | - | - | default 9; end 9 | 0 / 0 / 0 / 9 | invented people |
| add-ons | no (one member's account) | no | - | - | default 2; end 2 | 0 / 0 / 0 / 2 | the account's own records; no real person's data |
| plan changes | no (one member's account) | no | - | - | default 3; end 3 | 0 / 0 / 0 / 3 | the account's own records; no real person's data |
| cards | no (one member's account) | no | - | - | default 3; end 3 | 0 / 0 / 0 / 3 | the account's own records; no real person's data |
| charges | no (one member's account) | no | - | - | default 28; end 29 | 0 / 0 / 0 / 28 | the account's own records; no real person's data |
| payments | no (one member's account) | no | - | - | default 28; end 29 | 0 / 0 / 0 / 28 | the account's own records; no real person's data |
| receipts | no (one member's account) | no | - | - | default 28; end 29 | 0 / 0 / 0 / 28 | the account's own records; no real person's data |
| freezes | no (one member's account) | no | - | - | default 1; end 1 | 0 / 0 / 0 / 1 | the account's own records; no real person's data |
| cancellations | no (one member's account) | no | - | - | default 1; end 1 | 0 / 0 / 0 / 1 | the account's own records; no real person's data |
| guests | no (one member's account) | no | - | - | default 8; end 9 | 0 / 0 / 0 / 8 | the account's own records; no real person's data |
| guest passes | no (one member's account) | no | - | - | default 18; end 19 | 0 / 0 / 0 / 18 | the account's own records; no real person's data |
| check-ins | no (one member's account) | no | - | - | default 601; end 666 | 0 / 0 / 0 / 601 | the account's own records; no real person's data |
| PT packages | no (one member's account) | no | - | - | default 2; end 2 | 0 / 0 / 0 / 2 | the account's own records; no real person's data |
| PT sessions | no (one member's account) | no | - | - | default 20; end 23 | 0 / 0 / 0 / 20 | the account's own records; no real person's data |
| notices | no (one member's account) | no | - | - | default 10; end 12 | 0 / 0 / 0 / 10 | the account's own records; no real person's data |
| agreement and terms | partly (published terms); the signed agreement is private | no | reference pages (calibration) | - | 1 | 0 / 0 / 0 / 1 | invented terms per the approved plan |

Local collection, per record kind: only source facts were collected, one request per page, kept in `apps/lungelot/data/sources/` with URI, terms, retrieval date and the SHA-256 of the artifact read (bls-cpi-serf01 35 facts, SHA-256 `656feb6818ed2c00`; hfa-consumer-report-2025 4 facts, SHA-256 `040119ff9d4ef36d`; opm-federal-holidays 22 facts, SHA-256 `43ec44d688fe5888`). The raw artifacts stay outside the repository. No page was crawled and no reference chain page was fetched by a package script.

How the seed was chosen: all records come from the generator; the real ones are written directly from `data/sources/*.json`: every CPI value of a month from 2025-01 released on or before the default seed's clock date plus the 2024-09 base month (the end seed holds the same ones), all four dues figures, and one chain-wide holiday-hours entry per OPM holiday of 2025 and 2026 (hours invented).

The product's own count for the same query: N/A (invented brand).

Advisory notes and exceptions: the public kinds of an invented brand (plans, prices, clubs, trainers, announcements) stay synthetic, because the approved plan pins invented fee levels and the package carries no chain names, prices or text; the published figures are loaded as their own dated records instead. The account's own records are private kinds. Real data loaded as records: 22 published values of the U.S. consumer price index for club membership and participant sports fees (BLS, the 2024-09 base month and one per month from 2025-01 to 2026-10; October 2025 was never published) and 4 published U.S. fitness-facility dues figures (HFA). Mixed records: 22 holiday-hours entries (OPM date and name; hours invented) and 1 price notice (BLS CPI 12-month change). Everything else (822 records) is synthetic. Calibration-only sources load nothing.
