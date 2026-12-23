# Record kinds: Gustline, mirroring weather.gov

Collected: 2026-12-23 (raw files on the contributor's machine). Seeds: `fixtures/default.json`, `examples/packs/desert-storm/seed.json`, `examples/packs/smoke-week/seed.json`, `examples/packs/commuter-week/seed.json`, `evidence/data/scenario-records.json` (the last gathers the scenario weeks' event records).
Window: 2025-01-01 to 2026-12-13. Counting timezone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs | Records | Real / mixed / filled / synthetic | Reason if not real |
| --- | --- | --- | --- | ---: | --- | --- |
| observations | yes | no | nws-asos (IEM ASOS archive and the raw METAR); station names nws-station-names | 10336 | 10336 / 0 / 0 / 0 |  |
| issuances (forecasts) | yes | no | Regional Weather Office: nws-pfm, nws-zfp, nws-afd, nws-fwf, nws-nsh; Gustline model: nws-mos-gfs | 401 | 0 / 401 / 0 / 0 | mixed: categories set at the middle of their range |
| alerts | yes | no | nws-vtec, nws-aqa | 821 | 0 / 821 / 0 / 0 | mixed: urgency and certainty follow the VTEC significance |
| places | no | no | names: nws-point-labels | 15 | 0 / 0 / 0 / 15 | the account's own points, named as weather.gov labels them |
| saved_places | no | no |  | 12 | 0 / 0 / 0 / 12 | the account's own records |
| rules | no | no |  | 19 | 0 / 0 / 0 / 19 | the account's own records |
| notifications | no | no |  | 661 | 0 / 0 / 0 / 661 | made by replaying the real records |

Local collection per record kind (records by source and month, raw files, bytes, the SHA-256 of the sorted file list) is in `real-data.json`, written by `collect_stats.py`.

Each seed's NWS zones, with their stations and offices (names as published):

| Seed | Zone | ASOS station | Forecast office (PFM point) | Alert zones (UGC) |
| --- | --- | --- | --- | --- |
| default | Central Yolo and Northeast Solano Counties Including Woodland and Davis (CAZ153) (until 2026-04-16: Southern Sacramento Valley, CAZ017) | KEDU University Airport | National Weather Service Sacramento CA (Sacramento Intl-Sacramento CA) | CAZ017, CAZ153 |
| default | West Central Tularosa Basin/White Sands (NMZ427) | KHMN Holloman Air Force Base | National Weather Service El Paso Tx/Santa Teresa NM (White Sands Headquarters-Dona Ana NM) | NMZ427 |
| default | Sacramento Metro and Western El Dorado and Amador Counties (CAZ154) (until 2026-04-16: Southern Sacramento Valley, CAZ017) | KSAC Sacramento Executive Airport | National Weather Service Sacramento CA (Sacramento Exec-Sacramento CA) | CAZ017, CAZ154 |
| default | Central Cook (ILZ104) | KMDW Chicago, Chicago Midway Airport | National Weather Service Chicago IL (Chicago Midway Airport-Cook IL) | ILZ104 + AQALOT |
| desert-storm | West Central Tularosa Basin/White Sands (NMZ427) | KHMN Holloman Air Force Base | National Weather Service El Paso Tx/Santa Teresa NM (White Sands Headquarters-Dona Ana NM) | NMZ427 |
| desert-storm | Travis (TXZ192) | KAUS Austin City Austin Camp Mabry | National Weather Service Austin/San Antonio TX (Austin Camp Mabry-Travis TX) | TXZ192 |
| smoke-week | Porter (INZ002) | KGYY Gary Regional Airport | National Weather Service Chicago IL (Valparaiso-Porter IN) | INZ002 + AQALOT |
| smoke-week | Ozaukee (WIZ060) | KSBM Sheboygan County Memorial Airport | National Weather Service Milwaukee/Sullivan WI (Sheboygan-Sheboygan WI) | WIZ060 + AQAMKX |
| smoke-week | Central Cook (ILZ104) | KMDW Chicago, Chicago Midway Airport | National Weather Service Chicago IL (Chicago Midway Airport-Cook IL) | ILZ104 + AQALOT |
| commuter-week | Sacramento Metro and Western El Dorado and Amador Counties (CAZ154) (until 2026-04-16: Southern Sacramento Valley, CAZ017) | KSAC Sacramento Executive Airport | National Weather Service Sacramento CA (Sacramento Exec-Sacramento CA) | CAZ017, CAZ154 |
| commuter-week | Central Yolo and Northeast Solano Counties Including Woodland and Davis (CAZ153) (until 2026-04-16: Southern Sacramento Valley, CAZ017) | KEDU University Airport | National Weather Service Sacramento CA (Sacramento Intl-Sacramento CA) | CAZ017, CAZ153 |

The default seed is Ana Reyes's account at the shared initial time 2026-11-18 09:00 PST (heavy rain and a Wind Advisory in the Sacramento Valley). Pack weeks are real weeks: desert-storm 2026-09-20 to 09-25 (the EPZ Flood Watch issued on 20 September and extended), smoke-week 2026-07-13 to 07-20 (wildfire smoke on the Lake Michigan shore, daily Air Quality Alerts), commuter-week 2026-12-06 to 12-13 (dense fog most mornings).

Places are the account's own points (private): each is named as weather.gov labels it (MapClick.php, 2026-12-23), and weather.gov's current conditions for each point come from the same station as Gustline's. The full-window coverage and loading evidence is in `evidence/coverage.md`.
