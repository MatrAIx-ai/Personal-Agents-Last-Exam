# Record kinds: Curbline, mirroring Uber (New York City)

Collected: 2026-12-17 (raw files on the contributor's machine; sizes and SHA-256 in `real-data.json` and `labels.json`).
Seeds: `examples/packs/household/seed.json`, `examples/packs/care/seed.json`, `examples/packs/school/seed.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.
Built by `scripts/real/` (`tlc_aggregate.py`, `bts_arrivals.py`, `osm_extract.py`, `build_nyc.py`, `routes.py`, `render_tiles.py`, `real_evidence.py`) into `data/nyc.json` and `data/fares.json`; the seeds are then written by `scripts/generate-fixtures.cjs`.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seeds | Real / mixed / filled / synthetic | Reason if not real |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| zones | yes | no | tlc-taxi-zones | 265 TLC zones | 75 (25 per pack) | 75 / 0 / 0 / 0 | |
| places | yes | no | osm-new-york; terminals by airline: wikipedia-airports | 83,253 named OSM features in the map box | 126 (42 per pack) | 84 / 42 / 0 / 0 | mixed: 14 private addresses per pack are real street corners (two are real buildings with an invented floor), so no rider's home is a real building |
| travel (zone pair x band) | yes | no | tlc-hvfhv | 318,481,126 Uber trips, 2025-01 to 2026-10 | 1,875 (625 per pack) | 0 / 1,869 / 6 / 0 | mixed: medians of real trips, miles stored as km; filled: 2 pairs with under 30 trips in every band |
| flights | yes | yes | bts-ontime | 435,762 arrivals at JFK and LGA | 16 | 14 / 0 / 2 / 0 | filled: 2 flights after 2026-10 (BTS publishes about two months late) take the same flight's October 2026 schedule |
| rate_cards | yes | yes | tlc-hvfhv | the same trips | 21 (7 per pack) | 0 / 21 / 0 / 0 | mixed: standard rates fitted to real base fares; Comfort and XL scaled by Curbline's own ratios |
| surcharges and taxes | yes | yes | tlc-hvfhv | the same trips | 24 (8 per pack) | 24 / 0 / 0 / 0 | |
| payment_methods | no | no | | | 5 | 0 / 0 / 0 / 5 | the account's own cards |
| bookings | no | no | | | 246 | 0 / 0 / 0 / 246 | the riders' own rides (drivers invented) |
| ledger | no | no | | | 442 | 0 / 0 / 0 / 442 | the account's own charges and refunds |
| shares | no | no | | | 24 | 0 / 0 / 0 / 24 | the account's own trip shares |
| support_cases | no | no | | | 6 | 0 / 0 / 0 / 6 | the account's own help requests |
| notifications | no | no | | | 56 | 0 / 0 / 0 / 56 | messages about the account's own rides |

Not declared as kinds, because their rows have no ID of their own: `supply` (vehicles per zone, band and option) and `market` (current busy-time multipliers). Both are the operator's private state, which Uber does not publish, and are synthetic. Busy-time pricing follows real wet and snowy days (noaa-central-park). The base map and the street routes are drawn from osm-new-york and osm-land-polygons; they are pictures and paths, not seed records.

Local collection per record kind (records by source and month, raw files, bytes, the SHA-256 of the sorted file list) is in `real-data.json`, written by `scripts/real/real_evidence.py`.

How the seeds were chosen from the local collection: the 25 TLC zones that hold a place the three accounts use; those places (JFK Terminals 4, 5 and 8 and LaGuardia Terminals B and C by the airlines that use them; hotels, hospitals, schools and venues found by name in OpenStreetMap; rider homes as street corners; Liberty State Park in Jersey City as a place outside the service area); travel for every ordered pair of the 25 zones; the flights the riders meet (for each airport pickup in a pack's story, the BTS arrival that day at that terminal's airline in the story's time window); one rate card per quarter; every surcharge and the date it changed.

Real names: zones, airports, terminals and places keep their real names and positions, as the reviewer asked (PR #169, 2026-12-09): they are public infrastructure and businesses that any rider types into Uber. No person in the seeds comes from a source. The contributor's leak scan (138,190 OSM element IDs, phone numbers, websites and emails of named OSM features, and raw file names) finds none of them in the seeds.

The product's own count for the same query: not applicable; Uber lists no catalogue of places or fares to count against.

Advisory notes: flights in 2026-12 are filled (two upcoming pickups after the last BTS month). The travel rows and rate cards are aggregates of real trips, labelled mixed, because Uber's rate cards and travel times are not published as records; the TLC trip records are the closest public source.
