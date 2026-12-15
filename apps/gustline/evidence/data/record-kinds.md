# Record kinds: Gustline, mirroring weather.gov

Collected: 2026-12-14 (raw files on the contributor's machine). Seed: `examples/packs/desert-storm/seed.json`, `examples/packs/smoke-week/seed.json`, `examples/packs/commuter-week/seed.json`.
Window: 2025-01-01 to 2026-12-13. Counting timezone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs | In the seed | Real / mixed / filled / synthetic | Reason if not real |
| --- | --- | --- | --- | ---: | --- | --- |
| observations | yes | no | nws-asos (IEM ASOS archive) | 4146 | 4146 / 0 / 0 / 0 |  |
| air_observations | yes | no | epa-airnow-hourly | 2089 | 2089 / 0 / 0 / 0 |  |
| issuances (forecasts) | yes | no | nws-mos-gfs, nws-mos-nam (to 2026-11-03), nws-nbm (after); discussions nws-afd | 65 | 0 / 65 / 0 / 0 |  |
| air_issuances (air forecasts) | yes | no | filled from epa-airnow-daily | 367 | 0 / 0 / 367 / 0 | filled: no archive of the agencies' forecasts |
| alerts | yes | no | nws-vtec, nws-aqa | 505 | 0 / 505 / 0 / 0 |  |
| places | yes | no |  | 12 | 0 / 0 / 0 / 12 | invented names (approved scope) |
| saved_places | no | no |  | 8 | 0 / 0 / 0 / 8 | the account's own records |
| rules | no | no |  | 15 | 0 / 0 / 0 / 15 | the account's own records |
| notifications | no | no |  | 293 | 0 / 0 / 0 / 293 | made by replaying the real records |

Local collection per record kind (records by source and month, raw files, bytes, the SHA-256 of the sorted file list) is in `real-data.json`, written by `collect_stats.py`.

Real areas behind the invented zones (data only; names stay Gustline's own):

| Pack | Zone | Real area | ASOS station | MOS | Forecast office | Alert zone | AirNow monitor |
| --- | --- | --- | --- | --- | --- | --- | --- |
| desert-storm | Dune Flats | holloman | HMN | KHMN (GFS, NAM) | EPZ | NMZ427 | - |
| desert-storm | Rivergate | austin | ATT | KAUS (GFS, NAM) | EWX | TXZ192 | - |
| smoke-week | Lakeshore Dunes | dunes_in | GYY | KGYY (GFS, NAM) | LOT | INZ002 + AQALOT | 181270024 |
| smoke-week | North Shore | harrington | SBM | KSBM (GFS, NAM) | MKX | WIZ060 + AQAMKX | 550890009 |
| smoke-week | Oak Hollow | chicago | MDW | KMDW (GFS, NAM) | LOT | ILZ104 + AQALOT | - |
| commuter-week | River City Metro | sacramento | SAC | KSAC (GFS, NAM) | STO | CAZ017, CAZ154 | 060670010 |
| commuter-week | Maple Grove | davis | EDU | KEDU (GFS, NAM) | STO | CAZ017, CAZ153 | - |

Pack weeks are real weeks: desert-storm 2026-09-20 to 09-25 (the EPZ Flood Watch issued on 20 September and extended), smoke-week 2026-07-13 to 07-20 (wildfire smoke on the Lake Michigan shore, daily Air Quality Alerts), commuter-week 2026-12-06 to 12-13 (dense fog most mornings).

Places are not in `real-data.json`: Gustline's places, zones, stations and monitors are invented by the approved scope (no real place is named), so they have no collected source to check; each stands for the real area in the table above.

Advisory notes: air forecasts are filled (the agencies publish no forecast archive), so air_issuances stay below 80% real or mixed in December 2026, the month of collection; places are invented by the approved scope. The full-window coverage and loading evidence is in `evidence/coverage.md`.
