# Record kinds: Snowline, mirroring Epic Pass

Collected: 2026-12-14 (public pages; raw extracts stay on the contributor's machine).
Seed: `dataset/seeds/resort-001.json`. Window: 2025-01-01 to 2026-12-31, plus forward
bookings into 2027. Counting timezone: America/Los_Angeles.

Revised scope agreed with the reviewer before collection (PR #344 approval note):
real anonymised records are primary for public kinds; a guest's own passes, bookings
and rentals stay synthetic. This is also recorded in `contribution/dataset.json`.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| pass_products | yes | no | public-pass-prices | 20 | 20 | 0 / 20 / 0 / 0 | |
| lesson_offerings | yes | no | public-lesson-prices | 8 | 8 | 0 / 8 / 0 / 0 | |
| rental_offerings | yes | no | public-rental-prices | 12 | 12 | 0 / 12 / 0 / 0 | |
| lifts | yes | no | public-lift-status | 12 representative of 35 published | 12 | 0 / 12 / 0 / 0 | |
| trails | yes | no | public-lift-status | 30 representative of 188 published | 30 | 0 / 30 / 0 / 0 | |
| snow_reports | yes | yes | public-snow-report, filled-from-anchor | 2 | 27 | 2 / 0 / 25 / 0 | earlier months filled from the anchor, labelled |
| guests | no | no | | | 40 | 0 / 0 / 0 / 40 | invented people |
| passes | no | no | | | 80 | 0 / 0 / 0 / 80 | a guest's own passes are never published |
| lessons | no | no | | | 120 | 0 / 0 / 0 / 120 | a guest's own bookings are never published |
| rentals | no | no | | | 90 | 0 / 0 / 0 / 90 | a guest's own rentals are never published |
| warnings | no | no | | | 1 | 0 / 0 / 0 / 1 | scenario warning, not an observed forecast |

"Mixed" = invented anonymised name; price, duration, capacity, type, status and
count facts as published. Local collection statistics, the leak scan and the
real-share report are in `real-data.json` / `real-data-report.md`, written by
`collect_stats.py` and `check_real_data.py` (see `evidence/README.md`).

How the seed was chosen: catalogue kinds whole; 12 of 35 lifts across lift types
keeping the published open proportion (22/35; seed 8/12); 30 of 188 trails keeping
the difficulty mix (12/21/27/40%) and open proportion (38/188; seed 6/30); both
collected snow reports plus filled weekly earlier reports. One `env.load_seed`
load is capped at 2 MiB; the seed is about 0.3 MB.

The product's own counts: 35 lifts and 188 runs published 2026-12-13; passes off
sale after 2026-12-06 with last posted prices used.

Advisory notes: snow-report freshness — the seed clock (2026-11-15) precedes the
Dec 2026 collection because the approved seed separates history from forward
bookings; the Dec reports are the real anchor and earlier reports are filled.
