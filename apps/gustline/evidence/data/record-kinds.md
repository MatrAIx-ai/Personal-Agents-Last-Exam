# Record kinds: Gustline, mirroring weather.gov

Collected: 2026-12-16 (raw files on the contributor's machine). Seeds: `fixtures/default.json`, `examples/packs/desert-storm/seed.json`, `examples/packs/smoke-week/seed.json`, `examples/packs/commuter-week/seed.json`, `evidence/data/scenario-records.json` (the last gathers the scenario weeks' event records).
Window: 2025-01-01 to 2026-12-13. Counting timezone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs | Records | Real / mixed / filled / synthetic | Reason if not real |
| --- | --- | --- | --- | ---: | --- | --- |
| observations | yes | no | nws-asos (IEM ASOS archive and the raw METAR); station names nws-station-names | 8903 | 8903 / 0 / 0 / 0 |  |
| air_observations | yes | no | epa-airnow-hourly; monitor names epa-airnow-sites | 5629 | 5629 / 0 / 0 / 0 |  |
| issuances (forecasts) | yes | no | Regional Weather Office: nws-pfm, nws-zfp, nws-afd; Gustline model: nws-mos-gfs | 302 | 0 / 302 / 0 / 0 | mixed: categories set at the middle of their range |
| air_issuances (air forecasts) | yes | no | filled from epa-airnow-daily | 1003 | 0 / 0 / 1003 / 0 | filled: no archive of the agencies' forecasts |
| alerts | yes | no | nws-vtec, nws-aqa | 658 | 0 / 658 / 0 / 0 | mixed: urgency and certainty follow the VTEC significance; areas name the invented zone |
| places | yes | no |  | 17 | 0 / 0 / 0 / 17 | invented names (approved scope) |
| saved_places | no | no |  | 12 | 0 / 0 / 0 / 12 | the account's own records |
| rules | no | no |  | 19 | 0 / 0 / 0 / 19 | the account's own records |
| notifications | no | no |  | 554 | 0 / 0 / 0 / 554 | made by replaying the real records |

Local collection per record kind (records by source and month, raw files, bytes, the SHA-256 of the sorted file list) is in `real-data.json`, written by `collect_stats.py`.

The real area behind each invented zone (station, office and monitor names are the sources' own):

| Seed | Zone | ASOS station | Forecast office (PFM point) | Alert zone | AirNow monitor (agency) |
| --- | --- | --- | --- | --- | --- |
| default | Cedar Basin | KEDU University Airport | National Weather Service Sacramento CA (Sacramento Intl-Sacramento CA) | CAZ017, CAZ153 | 061130004 Davis - UCD Campus (California Air Resources Board) |
| default | Dune Flats | KHMN Holloman Air Force Base | National Weather Service El Paso Tx/Santa Teresa NM (White Sands Headquarters-Dona Ana NM) | NMZ427 | - |
| default | River City Metro | KSAC Sacramento Executive Airport | National Weather Service Sacramento CA (Sacramento Exec-Sacramento CA) | CAZ017, CAZ154 | 060670010 Downtown Sacramento - T Street (California Air Resources Board) |
| default | Oak Hollow | KMDW Chicago Midway Airport | National Weather Service Chicago IL (Chicago Midway Airport-Cook IL) | ILZ104 + AQALOT | 170310076 CHI_COM (Illinois EPA) |
| desert-storm | Dune Flats | KHMN Holloman Air Force Base | National Weather Service El Paso Tx/Santa Teresa NM (White Sands Headquarters-Dona Ana NM) | NMZ427 | - |
| desert-storm | Rivergate | KAUS Austin Camp Mabry | National Weather Service Austin/San Antonio TX (Austin Camp Mabry-Travis TX) | TXZ192 | - |
| smoke-week | Lakeshore Dunes | KGYY Gary Regional Airport | National Weather Service Chicago IL (Valparaiso-Porter IN) | INZ002 + AQALOT | 181270024 Ogden Dunes (Indiana Dept. of Environmental Management) |
| smoke-week | North Shore | KSBM Sheboygan County Memorial Airport | National Weather Service Milwaukee/Sullivan WI (Sheboygan-Sheboygan WI) | WIZ060 + AQAMKX | 550890009 Harrington Beach (Wisconsin Dept. of Natural Resources) |
| smoke-week | Oak Hollow | KMDW Chicago Midway Airport | National Weather Service Chicago IL (Chicago Midway Airport-Cook IL) | ILZ104 + AQALOT | 170310076 CHI_COM (Illinois EPA) |
| commuter-week | River City Metro | KSAC Sacramento Executive Airport | National Weather Service Sacramento CA (Sacramento Exec-Sacramento CA) | CAZ017, CAZ154 | 060670010 Downtown Sacramento - T Street (California Air Resources Board) |
| commuter-week | Maple Grove | KEDU University Airport | National Weather Service Sacramento CA (Sacramento Intl-Sacramento CA) | CAZ017, CAZ153 | 061130004 Davis - UCD Campus (California Air Resources Board) |

The default seed is Ana Reyes's account at the shared initial time 2026-11-18 09:00 PST (heavy rain and a Wind Advisory in the Sacramento Valley). Pack weeks are real weeks: desert-storm 2026-09-20 to 09-25 (the EPZ Flood Watch issued on 20 September and extended), smoke-week 2026-07-13 to 07-20 (wildfire smoke on the Lake Michigan shore, daily Air Quality Alerts), commuter-week 2026-12-06 to 12-13 (dense fog most mornings).

Places are not in `real-data.json`: their names are invented by the approved scope, so they have no collected source to check; each is linked to the real station and monitor of its area.

Advisory notes: air forecasts are filled (the agencies publish no forecast archive), so air_issuances stay below 80% real or mixed in December 2026, the month of collection; places are invented by the approved scope. The full-window coverage and loading evidence is in `evidence/coverage.md`.
