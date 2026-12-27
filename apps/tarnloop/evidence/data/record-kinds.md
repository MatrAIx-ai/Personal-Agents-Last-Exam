# Record kinds: Tarnloop, mirroring Strava

Collected: 2026-12-14 (05:56 UTC; 13 December in the counting zone), with the signed-out capture of 2026-12-03 for one more card and one earlier capture on 2026-12-09. Seed: `fixtures/minimal.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: `America/Los_Angeles`.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| challenges | yes | yes | `strava-challenges`, https://www.strava.com/challenges | 12 | 112 | 12 / 0 / 88 / 12 | 12 challenges outside the monthly series, each with its reason in `labels.json`: the product publishes no list of past months, and each exercises a rule the series does not (a count of activities, a swim, a challenge left after joining, one that spans two months) |
| activities | no | no | | | 324 | 0 / 0 / 0 / 324 | one athlete's own training log |
| places | no | no | | | 28 | 0 / 0 / 0 / 28 | the places of her activities, her home among them; invented |
| athletes | no | no | | | 43 | 0 / 0 / 0 / 43 | the people around one account; invented |
| followers | no | no | | | 37 | 0 / 0 / 0 / 37 | the follow requests of one account |
| companions | no | no | | | 53 | 0 / 0 / 0 / 53 | who was invited onto her activities |
| tags | no | no | | | 25 | 0 / 0 / 0 / 25 | tags other athletes put on this account |
| comments | no | no | | | 134 | 0 / 0 / 0 / 134 | comments on her activities |
| participations | no | no | | | 8 | 0 / 0 / 0 / 8 | which challenges she joined and left |
| notifications | no | no | | | 620 | 0 / 0 / 0 / 620 | the account's own notification list |
| log | no | no | | | 964 | 0 / 0 / 0 / 964 | the App's write log, read by graders |

Local collection, challenges: 12 records from two raw files (`strava-challenges`): the signed-out public list of 2026-12-14 (11 cards, all December 2026; 235,069 bytes) and the signed-out public list captured on 2026-12-03 (its lead card, Something Beats Nothing Challenge, 12 October to 6 December 2026; 217,986 bytes, committed as `evidence/reference/challenges.jpg` at commit 2f3fd33). The SHA-256 of the raw file list is in `real-data.json`, the SHA-256 of each page in `data/sources/strava-challenges/2026-12-14.json` and `2026-12-08.json` (`also_seen`), and in each real label. The capture of 2026-12-09 showed the same 11 December cards; its raw page was not kept and is not counted.

How the seed was chosen from the local collection: nothing was left out. All 11 cards of the December list and the October card are in the seed, one record each. Business names stay as published: the partner of the 400-minute card (Runna) is in its name. The filled earlier months of that series do not carry the partner.

What is filled: the four monthly totals of the list (Run 100K, Ride 200K, Elevation, 400-minute) for each month from February 2025 to November 2026, 88 records, with the goals, sports and whole-month dates of the December record of the same series. Each label names the record it is based on.

What could not be collected: any earlier month as a kept page. The list shows only the running month, and the page of a single challenge answered 403 to the same signed-out headless request on 14 December (December and November alike). The one earlier card in the seed is Something Beats Nothing Challenge, the lead card of the signed-out list captured on 3 December, with its title, goal line ("Activity for 15 minutes in one activity") and dates as the capture shows them.

The product's own count for the same query: 11 challenges on the public list, signed out, 2026-12-14.

Advisory notes and exceptions:

- 112 in the seed against 11 on the product: the product lists one month; the seed covers 23.
- January 2027 is below the default share (one synthetic challenge, `chl-newyear-ride`): the product had not published January on the collection date.
- Metric values with fewer than five records: `count` (2, both synthetic; the list has no such challenge), `longest_m` (4, the four single efforts of the list) and `longest_s` (1, the October card, the only one-effort-of-a-set-time challenge seen).
- The fixture clock is 18 November 2026, 26 days before the collection. The December challenges are in the seed as upcoming, published on 16 November; that publication time is Tarnloop's, not an observed one.
- The schedule adds one more challenge after the clock (`chl-27-jan-base`, synthetic). The check reads seeds only; `COVERAGE.md` counts it.

The full-window coverage and loading evidence is in `COVERAGE.md`.
