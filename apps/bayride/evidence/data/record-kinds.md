# Record kinds: BayRide, mirroring MBTA Greater Boston Transit (mbta.com)

Collected: 2026-12-29. Seed: `fixtures/full-window.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/New_York.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| routes | yes | no | `mbta-v3-api` (`https://api-v3.mbta.com`) | 49 | 49 | 49 / 0 / 0 / 0 | |
| stops | yes | no | `mbta-v3-api` (`https://api-v3.mbta.com`) | 292 | 292 | 292 / 0 / 0 / 0 | |
| schedules | yes | no | `mbta-v3-api` (`https://api-v3.mbta.com`) | 195 | 195 | 195 / 0 / 0 / 0 | |
| alerts | yes | no | `massdot-alerts-2025`, `massdot-alerts-2026`, `mbta-v3-api` | 97,462 | 174 | 174 / 0 / 0 / 0 | |
| cards | no | no | | | 2 | 0 / 0 / 0 / 2 | Private rider transit cards owned by the synthetic user account. |
| passes | no | no | | | 23 | 0 / 0 / 0 / 23 | Private rider monthly pass orders across 2025 to 2026. |
| trips | no | no | | | 229 | 0 / 0 / 0 / 229 | Private rider tap and ride history across 2025 to 2026. |
| tickets | no | no | | | 3 | 0 / 0 / 0 / 3 | Private mobile Commuter Rail tickets owned by the synthetic rider account. |
| subscriptions | no | no | | | 3 | 0 / 0 / 0 / 3 | Private saved commutes and alert subscriptions owned by the synthetic account. |
| claims | no | no | | | 1 | 0 / 0 / 0 / 1 | Private fare-adjustment claim owned by the synthetic rider account. |

## Local collection and selection rule

- Public transit records come verbatim from the MBTA V3 Public API and the MassDOT Open Data Portal (`MBTA Service Alerts 2025` and `MBTA Service Alerts 2026` monthly CSV collections, 97,462 unique alerts across 2025-01 through 2026-12), redistributed under the MassDOT Developers License Agreement with credit to MassDOT / MBTA.
- All 24 months from `2025-01` through `2026-12` contain 100% real official public alerts (`2025-01` through `2026-05` from MassDOT historical CSV archives and `2026-06` through `2026-12` from live MBTA V3 alerts). Selection prioritizes high-severity and accessibility-related disruptions on the 49 included subway, light rail, Commuter Rail, bus, and ferry lines, which explains the higher share of severe and accessibility alerts compared to the full raw archive.
- Maps and hub station photographs come exclusively from verified Creative Commons files on Wikimedia Commons listed in `NOTICE` and `contribution/assets.catalog.json`.

## Automated checker report

- Manifest: [real-data.json](real-data.json)
- Per-record labels: [labels.json](labels.json)
- Exact-head report: [real-data-report.md](real-data-report.md) and [real-data-report.html](real-data-report.html)
- Drawn side-by-side provenance examples: [alrt-massdot-659239.png](examples/alrt-massdot-659239.png), [sch-0022.png](examples/sch-0022.png), [place-WML-0442.png](examples/place-WML-0442.png)
