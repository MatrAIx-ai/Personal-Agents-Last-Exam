# Visitwise accounts: coverage

Written by `tools/coverage.cjs`; do not edit. Every account was loaded on its own through the real Core and read back with the Agent's tools over MCP. Counts by account, month and kind together are in `accounts.json`.

- 103 accounts in 10 cities, 206 people, 733 clinicians seen. 2 of the accounts belong to people who have not signed up yet; those hold nothing. The people are invented; the clinicians are the catalog's.
- 3,483 records: 2,875 visits, 89 fees, 264 reviews, 208 saved clinicians, 33 plan changes, 14 family changes. Each account in use has 26 / 34 / 87 (min / median / max). The App's 8,067 notices about them are counted apart.
- Visits from 2025-01-13 to 2027-04-19; the clock starts at 2026-12-19T09:00:00-08:00. By status: 171 booked, 108 cancelled by patient, 3 cancelled by practice, 2,513 completed, 16 no show, 64 rescheduled.
- Core loaded 12,045 objects in all (people and their plans, visits, fees, reviews, notices and saved clinicians); the files are 6,673,766 bytes.

A record is counted under visits: the day of the visit; fees: the day the fee was recorded; reviews: the day the review was written; saved clinicians: the day the clinician was saved; plan changes: the day a plan was entered after sign-up; family changes: the day a person was added or removed. Dates are local to the account's city.

## By city

| City | Accounts | People | Records | Visits | Fees | Reviews | Saved clinicians | Plan changes | Family changes | Notices | Records per account | Clinicians seen |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| New York City | 10 | 22 | 384 | 314 | 17 | 24 | 25 | 3 | 1 | 851 | 35 / 39 / 43 | 73 |
| Los Angeles | 11 | 23 | 430 | 358 | 9 | 37 | 22 | 4 | . | 1,004 | 31 / 34 / 87 | 80 |
| Chicago | 11 | 24 | 323 | 267 | 8 | 23 | 21 | 3 | 1 | 755 | 28 / 34 / 37 | 68 |
| Houston | 10 | 19 | 342 | 285 | 9 | 25 | 22 | 1 | . | 809 | 31 / 34 / 37 | 77 |
| Phoenix | 11 | 18 | 360 | 295 | 6 | 31 | 17 | 8 | 3 | 840 | 26 / 34 / 54 | 75 |
| Philadelphia | 10 | 20 | 346 | 285 | 6 | 23 | 28 | 3 | 1 | 796 | 32 / 35 / 38 | 71 |
| San Antonio | 10 | 24 | 325 | 272 | 8 | 27 | 14 | 3 | 1 | 768 | 28 / 32 / 36 | 74 |
| San Diego | 10 | 20 | 319 | 265 | 5 | 26 | 21 | 1 | 1 | 737 | 28 / 32 / 39 | 74 |
| Dallas | 10 | 17 | 321 | 256 | 8 | 27 | 24 | 2 | 4 | 716 | 27 / 32 / 39 | 72 |
| San Jose | 10 | 19 | 333 | 278 | 13 | 21 | 14 | 5 | 2 | 791 | 28 / 34 / 38 | 69 |
| **All** | 103 | 206 | 3,483 | 2,875 | 89 | 264 | 208 | 33 | 14 | 8,067 | 26 / 34 / 87 | 733 |

## By month and kind

| Month | Records | Visits | Fees | Reviews | Saved clinicians | Plan changes | Family changes | Notices | Accounts with a record |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 24 | 20 | . | 1 | 3 | . | . | 93 | 18 |
| 2025-02 | 105 | 82 | . | 7 | 16 | . | . | 262 | 53 |
| 2025-03 | 145 | 119 | 2 | 10 | 11 | 1 | 2 | 350 | 67 |
| 2025-04 | 146 | 107 | 4 | 12 | 23 | . | . | 317 | 67 |
| 2025-05 | 126 | 99 | 4 | 12 | 9 | . | 2 | 295 | 63 |
| 2025-06 | 156 | 124 | 3 | 14 | 13 | 1 | 1 | 359 | 75 |
| 2025-07 | 117 | 98 | 3 | 11 | 5 | . | . | 298 | 62 |
| 2025-08 | 124 | 96 | 2 | 16 | 7 | 2 | 1 | 273 | 53 |
| 2025-09 | 154 | 120 | 4 | 16 | 13 | 1 | . | 391 | 77 |
| 2025-10 | 235 | 199 | 7 | 18 | 11 | . | . | 544 | 90 |
| 2025-11 | 145 | 121 | 1 | 8 | 13 | . | 2 | 359 | 78 |
| 2025-12 | 103 | 82 | 2 | 10 | 2 | 7 | . | 209 | 62 |
| 2026-01 | 133 | 108 | 3 | 12 | 8 | 1 | 1 | 345 | 76 |
| 2026-02 | 159 | 132 | 4 | 12 | 10 | 1 | . | 388 | 78 |
| 2026-03 | 191 | 152 | 4 | 22 | 7 | 4 | 2 | 427 | 89 |
| 2026-04 | 178 | 142 | 5 | 15 | 13 | 2 | 1 | 416 | 86 |
| 2026-05 | 141 | 117 | 3 | 11 | 9 | 1 | . | 350 | 75 |
| 2026-06 | 158 | 124 | 12 | 16 | 3 | 3 | . | 341 | 81 |
| 2026-07 | 116 | 103 | 5 | 5 | 3 | . | . | 311 | 62 |
| 2026-08 | 121 | 106 | 4 | 7 | 3 | 1 | . | 293 | 67 |
| 2026-09 | 129 | 110 | 2 | 11 | 4 | 1 | 1 | 361 | 83 |
| 2026-10 | 185 | 164 | 4 | 9 | 8 | . | . | 447 | 89 |
| 2026-11 | 153 | 125 | 8 | 5 | 10 | 4 | 1 | 357 | 83 |
| 2026-12 | 89 | 75 | 3 | 4 | 4 | 3 | . | 281 | 58 |
| 2027-01 | 114 | 114 | . | . | . | . | . | . | 84 |
| 2027-02 | 28 | 28 | . | . | . | . | . | . | 25 |
| 2027-03 | 6 | 6 | . | . | . | . | . | . | 6 |
| 2027-04 | 2 | 2 | . | . | . | . | . | . | 2 |
| **All** | 3,483 | 2,875 | 89 | 264 | 208 | 33 | 14 | 8,067 | 103 |

## By city and month (records)

| Month | New York City | Los Angeles | Chicago | Houston | Phoenix | Philadelphia | San Antonio | San Diego | Dallas | San Jose |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 4 | 1 | 4 | 2 | 3 | 4 | 2 | 2 | 2 | . |
| 2025-02 | 18 | 7 | 8 | 10 | 8 | 9 | 9 | 13 | 11 | 12 |
| 2025-03 | 21 | 12 | 12 | 18 | 13 | 11 | 23 | 15 | 10 | 10 |
| 2025-04 | 17 | 18 | 12 | 10 | 21 | 11 | 20 | 8 | 16 | 13 |
| 2025-05 | 10 | 21 | 9 | 15 | 9 | 14 | 13 | 3 | 14 | 18 |
| 2025-06 | 12 | 19 | 22 | 15 | 11 | 11 | 13 | 17 | 14 | 22 |
| 2025-07 | 8 | 13 | 12 | 8 | 15 | 12 | 13 | 11 | 15 | 10 |
| 2025-08 | 6 | 14 | 15 | 17 | 11 | 10 | 14 | 8 | 16 | 13 |
| 2025-09 | 16 | 12 | 10 | 18 | 17 | 16 | 22 | 20 | 12 | 11 |
| 2025-10 | 26 | 23 | 23 | 22 | 28 | 25 | 24 | 30 | 15 | 19 |
| 2025-11 | 15 | 22 | 5 | 8 | 16 | 21 | 15 | 11 | 19 | 13 |
| 2025-12 | 8 | 17 | 7 | 12 | 10 | 11 | 8 | 11 | 11 | 8 |
| 2026-01 | 11 | 26 | 6 | 13 | 16 | 11 | 12 | 9 | 12 | 17 |
| 2026-02 | 19 | 20 | 16 | 9 | 14 | 23 | 11 | 17 | 13 | 17 |
| 2026-03 | 23 | 25 | 13 | 22 | 22 | 22 | 14 | 18 | 19 | 13 |
| 2026-04 | 26 | 19 | 19 | 18 | 21 | 16 | 17 | 16 | 10 | 16 |
| 2026-05 | 12 | 14 | 17 | 9 | 19 | 15 | 17 | 9 | 12 | 17 |
| 2026-06 | 15 | 21 | 7 | 26 | 18 | 17 | 8 | 15 | 16 | 15 |
| 2026-07 | 13 | 19 | 12 | 9 | 9 | 14 | 10 | 7 | 6 | 17 |
| 2026-08 | 17 | 16 | 19 | 11 | 6 | 9 | 11 | 8 | 13 | 11 |
| 2026-09 | 14 | 14 | 13 | 16 | 14 | 14 | 10 | 11 | 10 | 13 |
| 2026-10 | 21 | 20 | 23 | 18 | 16 | 13 | 14 | 18 | 22 | 20 |
| 2026-11 | 20 | 25 | 17 | 15 | 18 | 12 | 10 | 16 | 12 | 8 |
| 2026-12 | 16 | 11 | 8 | 8 | 10 | 7 | 2 | 12 | 10 | 5 |
| 2027-01 | 13 | 17 | 9 | 9 | 11 | 15 | 10 | 12 | 8 | 10 |
| 2027-02 | 3 | 4 | 3 | 3 | 3 | 1 | 3 | 1 | 3 | 4 |
| 2027-03 | . | . | 2 | 1 | . | 2 | . | . | . | 1 |
| 2027-04 | . | . | . | . | 1 | . | . | 1 | . | . |
| **All** | 384 | 430 | 323 | 342 | 360 | 346 | 325 | 319 | 321 | 333 |

## By account

| Account | City | People | Clinicians | Records | Visits | Fees | Reviews | Saved clinicians | Plan changes | Family changes | Notices | First visit | Last visit | Booked ahead |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `ines-valdovinos` | New York City | 1 | 6 | 42 | 34 | 2 | 4 | 1 | 1 | . | 96 | 2025-01-29 | 2027-01-12 | 2 |
| `guorong-shen` | New York City | 1 | 7 | 35 | 30 | . | 1 | 4 | . | . | 83 | 2025-02-10 | 2027-02-15 | 2 |
| `tamsin-vance` | New York City | 3 | 8 | 35 | 29 | . | 2 | 2 | 1 | 1 | 79 | 2025-04-16 | 2027-01-15 | 2 |
| `altagracia-brito` | New York City | 3 | 7 | 41 | 31 | 2 | 6 | 2 | . | . | 83 | 2025-02-03 | 2027-01-11 | 2 |
| `rafferty-doyle` | New York City | 1 | 8 | 42 | 32 | 3 | 4 | 2 | 1 | . | 89 | 2025-02-17 | 2027-01-04 | 2 |
| `priyanka-sundaram` | New York City | 2 | 8 | 36 | 31 | . | 1 | 4 | . | . | 90 | 2025-01-23 | 2027-01-18 | 2 |
| `concetta-scarpati` | New York City | 6 | 9 | 43 | 39 | 1 | 1 | 2 | . | . | 107 | 2025-01-27 | 2027-01-26 | 3 |
| `yelena-zhuravleva` | New York City | 3 | 8 | 35 | 32 | . | 1 | 2 | . | . | 86 | 2025-02-21 | 2027-02-18 | 4 |
| `stavros-kaloudis` | New York City | 1 | 5 | 36 | 27 | 4 | 2 | 3 | . | . | 72 | 2025-02-06 | 2027-01-15 | 2 |
| `kwabena-frimpong` | New York City | 1 | 8 | 39 | 29 | 5 | 2 | 3 | . | . | 66 | 2025-09-15 | 2026-12-21 | 1 |
| `default` | Los Angeles | 4 | 13 | 87 | 77 | 4 | 3 | 3 | . | . | 214 | 2025-02-18 | 2027-01-23 | 5 |
| `dashiell-brandt` | Los Angeles | 1 | 6 | 39 | 30 | 1 | 4 | 1 | 3 | . | 85 | 2025-02-04 | 2027-02-11 | 2 |
| `rosaura-meza` | Los Angeles | 4 | 6 | 32 | 27 | . | 4 | 1 | . | . | 76 | 2025-03-22 | 2027-01-18 | 1 |
| `myungsook-bang` | Los Angeles | 1 | 8 | 31 | 30 | . | 1 | . | . | . | 88 | 2025-01-27 | 2027-01-25 | 1 |
| `armen-vardanyan` | Los Angeles | 2 | 7 | 34 | 29 | 1 | 1 | 3 | . | . | 81 | 2025-04-10 | 2027-02-08 | 3 |
| `cody-fenwick` | Los Angeles | 1 | 7 | 31 | 25 | 1 | 3 | 2 | . | . | 72 | 2025-03-31 | 2026-12-21 | 1 |
| `talia-rosengarten` | Los Angeles | 4 | 7 | 38 | 33 | . | 2 | 3 | . | . | 89 | 2025-02-27 | 2027-02-24 | 3 |
| `jordan-oyelaran` | Los Angeles | 1 | 6 | 33 | 27 | 1 | 3 | 2 | . | . | 75 | 2025-09-04 | 2027-01-14 | 1 |
| `odalys-quintanar` | Los Angeles | 1 | 7 | 33 | 25 | . | 5 | 3 | . | . | 69 | 2025-02-14 | 2027-01-22 | 2 |
| `shirin-daneshvar` | Los Angeles | 2 | 8 | 36 | 28 | . | 6 | 1 | 1 | . | 78 | 2025-03-13 | 2027-01-21 | 3 |
| `terrell-whitlow` | Los Angeles | 2 | 6 | 36 | 27 | 1 | 5 | 3 | . | . | 77 | 2025-06-18 | 2027-01-27 | 2 |
| `bernadette-kuzma` | Chicago | 1 | 7 | 29 | 23 | 2 | 1 | 3 | . | . | 65 | 2025-01-27 | 2027-01-25 | 2 |
| `dorota-wojtas` | Chicago | 4 | 8 | 35 | 30 | 1 | 2 | 2 | . | . | 88 | 2025-03-03 | 2027-02-17 | 1 |
| `declan-thornton` | Chicago | 1 | 6 | 28 | 23 | . | 1 | 3 | 1 | . | 63 | 2025-01-13 | 2027-01-18 | 2 |
| `otis-pettway` | Chicago | 2 | 6 | 32 | 25 | . | 5 | 2 | . | . | 72 | 2025-03-25 | 2027-01-19 | 1 |
| `claire-benhaddou` | Chicago | 3 | 6 | 36 | 29 | 1 | 4 | 2 | . | . | 82 | 2025-04-14 | 2027-02-10 | 2 |
| `annika-sorensen` | Chicago | 2 | 11 | 34 | 27 | 1 | 4 | 2 | . | . | 75 | 2025-10-09 | 2027-01-14 | 2 |
| `marisela-ontiveros` | Chicago | 3 | 6 | 34 | 28 | 1 | 1 | 2 | 1 | 1 | 81 | 2025-01-28 | 2027-02-22 | 1 |
| `xochitl-barrientos` | Chicago | 1 | 7 | 28 | 24 | . | 1 | 2 | 1 | . | 66 | 2025-03-12 | 2027-01-28 | 1 |
| `latrice-goodwin` | Chicago | 6 | 6 | 37 | 32 | 2 | 1 | 2 | . | . | 90 | 2025-02-17 | 2027-03-08 | 1 |
| `gordon-lisecki` | Chicago | 1 | 7 | 30 | 26 | . | 3 | 1 | . | . | 73 | 2025-02-10 | 2027-03-16 | 2 |
| `wren-halloway` | Chicago | 0 | 0 | 0 | . | . | . | . | . | . | . | not signed up | . | . |
| `adaeze-obi` | Houston | 5 | 9 | 36 | 30 | . | 2 | 4 | . | . | 86 | 2025-08-19 | 2027-01-19 | 1 |
| `bich-dao` | Houston | 2 | 8 | 31 | 28 | . | 1 | 2 | . | . | 79 | 2025-02-03 | 2027-02-22 | 2 |
| `rosalind-eubanks` | Houston | 1 | 9 | 36 | 32 | . | 1 | 3 | . | . | 92 | 2025-01-20 | 2027-01-25 | 1 |
| `bryce-dunleavy` | Houston | 1 | 7 | 34 | 27 | 5 | 1 | 1 | . | . | 79 | 2025-04-03 | 2026-12-28 | 1 |
| `maybelle-purvis` | Houston | 2 | 7 | 32 | 28 | . | 2 | 2 | . | . | 80 | 2025-02-25 | 2027-01-12 | 2 |
| `keisha-thibodeaux` | Houston | 2 | 8 | 36 | 28 | . | 5 | 3 | . | . | 76 | 2025-02-13 | 2027-03-17 | 3 |
| `wenqian-luo` | Houston | 1 | 7 | 33 | 26 | 1 | 3 | 3 | . | . | 74 | 2025-01-30 | 2027-02-04 | 1 |
| `graciela-montemayor` | Houston | 2 | 7 | 37 | 32 | 1 | 3 | 1 | . | . | 91 | 2025-03-24 | 2027-01-13 | 1 |
| `vikram-rajagopal` | Houston | 1 | 7 | 34 | 28 | 2 | 4 | . | . | . | 76 | 2025-03-03 | 2027-02-22 | 3 |
| `delphine-arceneaux` | Houston | 2 | 9 | 33 | 26 | . | 3 | 3 | 1 | . | 76 | 2026-01-23 | 2027-01-12 | 1 |
| `colette-vanderhoek` | Phoenix | 4 | 10 | 54 | 39 | . | 5 | 3 | 5 | 2 | 112 | 2025-02-06 | 2027-01-29 | 2 |
| `harlan-ostrom` | Phoenix | 2 | 11 | 39 | 33 | 1 | 2 | 2 | 1 | . | 94 | 2025-02-18 | 2027-01-19 | 2 |
| `leilani-kahale` | Phoenix | 1 | 7 | 31 | 25 | . | 5 | 1 | . | . | 71 | 2025-06-05 | 2027-02-12 | 1 |
| `beatriz-peralta` | Phoenix | 3 | 4 | 38 | 32 | . | 5 | 1 | . | . | 90 | 2025-02-07 | 2027-01-21 | 2 |
| `rex-hollander` | Phoenix | 1 | 8 | 34 | 25 | 3 | 4 | 1 | 1 | . | 69 | 2025-02-24 | 2027-01-19 | 1 |
| `skylar-brinkerhoff` | Phoenix | 1 | 5 | 33 | 28 | 1 | 1 | 3 | . | . | 81 | 2025-09-10 | 2027-01-20 | 1 |
| `wilhelmina-oakley` | Phoenix | 2 | 9 | 34 | 28 | 1 | 1 | 2 | 1 | 1 | 80 | 2025-04-02 | 2027-02-12 | 2 |
| `yusuf-karagoz` | Phoenix | 1 | 9 | 30 | 26 | . | 1 | 3 | . | . | 74 | 2025-01-27 | 2027-02-22 | 2 |
| `travis-mulcahy` | Phoenix | 2 | 9 | 41 | 35 | . | 6 | . | . | . | 101 | 2025-01-24 | 2027-01-22 | 2 |
| `shoshana-feldbaum` | Phoenix | 1 | 8 | 26 | 24 | . | 1 | 1 | . | . | 68 | 2025-05-27 | 2027-04-19 | 2 |
| `tobias-lindqvist` | Phoenix | 0 | 0 | 0 | . | . | . | . | . | . | . | not signed up | . | . |
| `freya-tasdelen` | Philadelphia | 3 | 6 | 35 | 28 | . | 2 | 3 | 1 | 1 | 78 | 2025-02-24 | 2027-03-24 | 1 |
| `nadia-petrosyan` | Philadelphia | 1 | 8 | 32 | 27 | . | 2 | 3 | . | . | 74 | 2025-01-24 | 2027-01-28 | 2 |
| `augustus-wellborn` | Philadelphia | 1 | 6 | 35 | 29 | 1 | 1 | 3 | 1 | . | 83 | 2025-02-07 | 2027-01-21 | 2 |
| `sophea-chhim` | Philadelphia | 4 | 9 | 35 | 29 | 1 | 2 | 3 | . | . | 81 | 2025-03-24 | 2027-01-27 | 3 |
| `maureen-geraghty` | Philadelphia | 3 | 9 | 34 | 27 | 1 | 4 | 2 | . | . | 74 | 2025-08-26 | 2027-01-21 | 1 |
| `benedikt-hausler` | Philadelphia | 1 | 8 | 32 | 27 | . | 2 | 3 | . | . | 76 | 2025-01-21 | 2027-03-16 | 2 |
| `roxanne-delacroix` | Philadelphia | 2 | 4 | 35 | 31 | 1 | 1 | 2 | . | . | 87 | 2025-11-04 | 2027-01-18 | 2 |
| `cordelia-ravenel` | Philadelphia | 1 | 6 | 32 | 27 | . | 1 | 4 | . | . | 74 | 2025-01-30 | 2027-02-04 | 2 |
| `antonella-bevilacqua` | Philadelphia | 3 | 7 | 38 | 34 | 1 | 2 | 1 | . | . | 97 | 2025-02-10 | 2027-01-19 | 2 |
| `thaddeus-moyo` | Philadelphia | 1 | 8 | 38 | 26 | 1 | 6 | 4 | 1 | . | 72 | 2025-05-28 | 2027-01-27 | 2 |
| `courtney-stallworth` | San Antonio | 4 | 9 | 34 | 31 | . | 2 | 1 | . | . | 90 | 2025-07-09 | 2027-01-15 | 1 |
| `leroy-hutchins` | San Antonio | 1 | 8 | 32 | 28 | . | 2 | 2 | . | . | 80 | 2025-02-21 | 2027-01-22 | 1 |
| `yesenia-zaragoza` | San Antonio | 6 | 7 | 31 | 29 | 1 | 1 | . | . | . | 84 | 2025-02-14 | 2027-02-16 | 1 |
| `corinne-haverty` | San Antonio | 3 | 5 | 32 | 26 | . | 1 | 3 | 1 | 1 | 75 | 2025-09-23 | 2027-02-01 | 1 |
| `clay-roper` | San Antonio | 1 | 9 | 32 | 26 | 1 | 5 | . | . | . | 68 | 2025-03-05 | 2027-01-15 | 1 |
| `paloma-villasenor` | San Antonio | 3 | 8 | 33 | 28 | 1 | 1 | 3 | . | . | 78 | 2025-03-21 | 2027-01-22 | 2 |
| `tanya-muldrow` | San Antonio | 1 | 8 | 31 | 27 | 1 | 2 | 1 | . | . | 76 | 2025-02-27 | 2027-01-15 | 1 |
| `adrian-escarcega` | San Antonio | 3 | 9 | 28 | 23 | 1 | 2 | . | 2 | . | 65 | 2025-03-17 | 2027-01-15 | 1 |
| `buck-ledbetter` | San Antonio | 1 | 6 | 36 | 25 | 3 | 5 | 3 | . | . | 70 | 2025-03-03 | 2027-02-22 | 2 |
| `valentina-alegria` | San Antonio | 1 | 6 | 36 | 29 | . | 6 | 1 | . | . | 82 | 2025-01-22 | 2027-01-27 | 2 |
| `kiersten-aldridge` | San Diego | 3 | 9 | 31 | 27 | . | 3 | 1 | . | . | 71 | 2025-02-25 | 2027-01-27 | 4 |
| `elise-deshmukh` | San Diego | 3 | 7 | 30 | 24 | 1 | 2 | 3 | . | . | 64 | 2025-01-21 | 2027-01-12 | 1 |
| `gil-sandoval` | San Diego | 1 | 7 | 28 | 24 | . | 2 | 2 | . | . | 67 | 2025-02-26 | 2027-02-24 | 1 |
| `corazon-ilustre` | San Diego | 2 | 8 | 39 | 31 | 2 | 4 | 2 | . | . | 90 | 2025-02-13 | 2026-12-28 | 1 |
| `wyatt-kessler` | San Diego | 1 | 8 | 32 | 26 | 1 | 2 | 3 | . | . | 70 | 2026-02-05 | 2027-01-12 | 2 |
| `bronwyn-teague` | San Diego | 1 | 9 | 29 | 24 | . | 2 | 3 | . | . | 69 | 2025-03-03 | 2027-01-25 | 1 |
| `lorena-ybarra` | San Diego | 4 | 8 | 33 | 30 | . | 1 | 2 | . | . | 83 | 2025-02-10 | 2027-01-05 | 2 |
| `marguerite-fontenot` | San Diego | 2 | 5 | 35 | 28 | . | 5 | 2 | . | . | 80 | 2025-09-03 | 2027-01-28 | 2 |
| `walter-szymanski` | San Diego | 1 | 8 | 29 | 24 | . | 3 | 2 | . | . | 65 | 2025-02-11 | 2027-04-16 | 2 |
| `jasmine-okonjo` | San Diego | 2 | 5 | 33 | 27 | 1 | 2 | 1 | 1 | 1 | 78 | 2025-05-28 | 2027-01-14 | 1 |
| `savannah-merriweather` | Dallas | 1 | 9 | 33 | 27 | 3 | 1 | 2 | . | . | 70 | 2025-02-04 | 2026-12-29 | 1 |
| `ananya-venkatesan` | Dallas | 5 | 10 | 33 | 24 | . | 3 | 2 | . | 4 | 68 | 2025-03-10 | 2027-02-12 | 1 |
| `preston-aldenham` | Dallas | 1 | 8 | 30 | 27 | . | 1 | 2 | . | . | 68 | 2025-03-18 | 2027-01-19 | 2 |
| `mavis-tolliver` | Dallas | 1 | 6 | 32 | 26 | 1 | 3 | 2 | . | . | 76 | 2025-02-11 | 2027-01-21 | 1 |
| `heather-quarterman` | Dallas | 4 | 5 | 36 | 28 | 1 | 4 | 3 | . | . | 81 | 2025-02-10 | 2027-01-11 | 1 |
| `darnell-rutledge` | Dallas | 1 | 8 | 30 | 24 | 1 | 2 | 3 | . | . | 66 | 2025-03-26 | 2027-01-11 | 1 |
| `folasade-akinwumi` | Dallas | 1 | 6 | 31 | 24 | . | 4 | 3 | . | . | 69 | 2025-02-19 | 2027-01-20 | 1 |
| `eunice-broadnax` | Dallas | 1 | 9 | 30 | 24 | 1 | 1 | 2 | 2 | . | 68 | 2025-01-24 | 2027-02-19 | 2 |
| `caleb-sorrells` | Dallas | 1 | 7 | 27 | 22 | 1 | 1 | 3 | . | . | 62 | 2025-09-11 | 2027-02-02 | 2 |
| `judith-halvorsen` | Dallas | 1 | 6 | 39 | 30 | . | 7 | 2 | . | . | 88 | 2025-01-20 | 2027-01-26 | 1 |
| `kenji-morishige` | San Jose | 1 | 8 | 37 | 28 | 1 | 6 | 2 | . | . | 81 | 2025-02-04 | 2027-01-14 | 1 |
| `thuy-quach` | San Jose | 2 | 7 | 30 | 26 | . | 3 | 1 | . | . | 72 | 2025-02-03 | 2027-02-12 | 3 |
| `priya-narasimhan` | San Jose | 1 | 9 | 38 | 26 | 7 | 2 | 1 | 2 | . | 74 | 2025-05-09 | 2027-01-26 | 1 |
| `hetal-bhavsar` | San Jose | 3 | 6 | 36 | 30 | 1 | 1 | 2 | 1 | 1 | 87 | 2025-02-25 | 2027-01-07 | 1 |
| `monique-desrosiers` | San Jose | 2 | 6 | 34 | 31 | 1 | 1 | 1 | . | . | 88 | 2025-02-13 | 2027-01-25 | 2 |
| `ramon-batungbakal` | San Jose | 1 | 8 | 31 | 26 | 1 | 1 | 3 | . | . | 71 | 2025-02-11 | 2027-02-11 | 2 |
| `estelle-vandermolen` | San Jose | 2 | 5 | 37 | 32 | . | 4 | 1 | . | . | 94 | 2025-02-24 | 2027-01-05 | 1 |
| `naoko-hiraishi` | San Jose | 3 | 8 | 32 | 30 | . | 1 | 1 | . | . | 87 | 2025-05-21 | 2027-01-13 | 1 |
| `irina-volobueva` | San Jose | 1 | 8 | 28 | 24 | 1 | 1 | 1 | 1 | . | 66 | 2025-02-11 | 2027-03-05 | 2 |
| `meera-kulkarni` | San Jose | 3 | 5 | 30 | 25 | 1 | 1 | 1 | 1 | 1 | 71 | 2025-10-23 | 2027-01-22 | 1 |

## By account and month (records)

Columns are the months from 2025-01 to 2027-04; a dot is a month without a record.

| Account | 2025-01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 | 2026-01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 10 | 11 | 12 | 2027-01 | 02 | 03 | 04 |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `ines-valdovinos` | 1 | 3 | 2 | 3 | 3 | . | 1 | . | 4 | 3 | 1 | 2 | 1 | 3 | 2 | 1 | 1 | . | 2 | 3 | 1 | 2 | 1 | 1 | 1 | . | . | . |
| `guorong-shen` | . | 1 | 2 | 2 | 1 | 1 | 1 | . | 2 | 2 | 2 | 1 | 1 | 2 | 1 | 2 | 3 | 1 | 2 | 1 | 1 | 2 | 1 | 1 | 1 | 1 | . | . |
| `tamsin-vance` | . | . | . | 1 | . | . | . | . | 1 | . | 1 | . | . | . | 1 | 3 | 2 | 3 | 2 | 2 | 4 | 4 | 7 | 2 | 2 | . | . | . |
| `altagracia-brito` | . | 1 | 3 | 3 | 1 | 2 | . | . | 1 | 4 | 2 | . | 2 | . | 1 | 4 | 2 | 2 | . | 2 | 2 | 3 | 2 | 3 | 1 | . | . | . |
| `rafferty-doyle` | . | 1 | 7 | 3 | 1 | 1 | 2 | . | 1 | 2 | 1 | 2 | 1 | 4 | 5 | 1 | 1 | 1 | . | 1 | . | 3 | . | 3 | 1 | . | . | . |
| `priyanka-sundaram` | 1 | 3 | 1 | 2 | 1 | 4 | 2 | . | 2 | 3 | 3 | 1 | . | 1 | 1 | 1 | 1 | . | . | . | 1 | 1 | 3 | 2 | 2 | . | . | . |
| `concetta-scarpati` | 2 | 1 | 2 | 1 | . | 2 | 1 | 5 | 1 | 3 | 2 | . | 2 | 3 | 3 | 1 | 1 | 1 | 2 | 4 | 1 | 1 | 1 | . | 3 | . | . | . |
| `yelena-zhuravleva` | . | 4 | 1 | . | 1 | . | . | 1 | 1 | 2 | 1 | . | . | 1 | 2 | 3 | . | 5 | 3 | 1 | 1 | 4 | . | 1 | 1 | 2 | . | . |
| `stavros-kaloudis` | . | 4 | 3 | 2 | 2 | 2 | 1 | . | . | 2 | 1 | 1 | 2 | 1 | 2 | 5 | . | 1 | . | 2 | 1 | . | 2 | 1 | 1 | . | . | . |
| `kwabena-frimpong` | . | . | . | . | . | . | . | . | 3 | 5 | 1 | 1 | 2 | 4 | 5 | 5 | 1 | 1 | 2 | 1 | 2 | 1 | 3 | 2 | . | . | . | . |
| `default` | . | 3 | 2 | 3 | 9 | 4 | 3 | 1 | 3 | 3 | 5 | 2 | 3 | 1 | 5 | 6 | 2 | 4 | 5 | 4 | 3 | 2 | 8 | 3 | 3 | . | . | . |
| `dashiell-brandt` | . | 1 | 3 | 5 | 1 | 3 | 2 | 3 | . | 1 | 2 | . | 3 | 1 | 1 | 1 | . | 2 | 2 | 1 | 2 | . | 2 | 1 | 1 | 1 | . | . |
| `rosaura-meza` | . | . | 2 | 2 | . | 1 | . | 2 | 2 | 3 | 1 | . | 1 | 1 | 3 | 2 | 1 | 2 | . | 1 | 2 | 3 | 2 | . | 1 | . | . | . |
| `myungsook-bang` | 1 | . | 1 | 1 | 1 | 4 | 2 | . | 1 | 1 | 4 | 3 | 1 | . | 1 | 1 | 1 | 1 | . | . | 1 | 1 | 4 | . | 1 | . | . | . |
| `armen-vardanyan` | . | . | . | 2 | 3 | 3 | 1 | 1 | 1 | 2 | 1 | 1 | 2 | . | 4 | 2 | 2 | 1 | 1 | . | 1 | 2 | . | 1 | 2 | 1 | . | . |
| `cody-fenwick` | . | . | 1 | 1 | 1 | 1 | 3 | . | 2 | 5 | 2 | 2 | 4 | . | 1 | 1 | . | 1 | 3 | . | 1 | . | 1 | 1 | . | . | . | . |
| `talia-rosengarten` | . | 2 | 2 | . | 3 | . | 1 | 2 | . | 1 | 1 | 2 | 2 | 3 | . | 1 | . | 3 | 2 | 5 | 2 | 3 | . | . | 1 | 2 | . | . |
| `jordan-oyelaran` | . | . | . | . | . | . | . | . | 1 | 3 | 1 | 7 | 3 | 6 | 3 | 1 | 2 | . | . | 1 | 1 | . | 1 | 2 | 1 | . | . | . |
| `odalys-quintanar` | . | 1 | . | 1 | 2 | 1 | 1 | 2 | . | 2 | 2 | . | 2 | 3 | 1 | 1 | 1 | 1 | 3 | 1 | . | 5 | 1 | . | 2 | . | . | . |
| `shirin-daneshvar` | . | . | 1 | 3 | 1 | 1 | . | 3 | 1 | 2 | 2 | . | 2 | 1 | 3 | 1 | 3 | 3 | 2 | . | . | 1 | 1 | 2 | 3 | . | . | . |
| `terrell-whitlow` | . | . | . | . | . | 1 | . | . | 1 | . | 1 | . | 3 | 4 | 3 | 2 | 2 | 3 | 1 | 3 | 1 | 3 | 5 | 1 | 2 | . | . | . |
| `bernadette-kuzma` | 2 | 1 | 3 | 1 | . | 2 | . | . | 2 | 1 | 2 | 1 | 1 | 3 | 1 | . | 1 | . | . | . | 1 | 1 | 4 | . | 2 | . | . | . |
| `dorota-wojtas` | . | . | 3 | 1 | 1 | 3 | . | 3 | . | 2 | . | 1 | 1 | . | 5 | 6 | 2 | . | . | 3 | 1 | 1 | . | 1 | . | 1 | . | . |
| `declan-thornton` | 1 | . | . | 1 | . | 2 | 1 | 1 | . | 2 | . | 1 | 1 | 2 | . | 4 | 1 | 1 | 1 | . | 1 | 5 | 1 | 1 | 1 | . | . | . |
| `otis-pettway` | . | . | 1 | 3 | 1 | 3 | 1 | . | 1 | 3 | 1 | . | 1 | 1 | 1 | 2 | 3 | . | 1 | 1 | 1 | 5 | 1 | . | 1 | . | . | . |
| `claire-benhaddou` | . | . | . | 1 | 2 | 6 | 2 | . | 2 | 4 | 1 | 1 | . | 3 | 1 | 1 | 3 | . | . | . | 2 | 1 | 3 | 1 | 1 | 1 | . | . |
| `annika-sorensen` | . | . | . | . | . | . | . | . | . | 2 | . | . | . | . | . | 1 | 2 | 2 | 8 | 6 | 4 | 4 | 2 | 1 | 2 | . | . | . |
| `marisela-ontiveros` | 1 | 2 | 1 | 2 | 2 | 2 | 2 | 7 | 2 | 2 | . | 1 | . | 1 | 1 | . | 1 | 1 | . | 1 | . | 2 | 2 | . | . | 1 | . | . |
| `xochitl-barrientos` | . | . | 1 | 1 | . | 1 | 1 | . | 2 | 2 | 1 | 1 | 1 | 2 | . | 2 | . | 1 | 2 | 3 | 1 | 1 | 1 | 3 | 1 | . | . | . |
| `latrice-goodwin` | . | 2 | 1 | 1 | . | . | . | 4 | . | 5 | . | . | 1 | 2 | 2 | 3 | 3 | 1 | . | 4 | 1 | 3 | 2 | 1 | . | . | 1 | . |
| `gordon-lisecki` | . | 3 | 2 | 1 | 3 | 3 | 5 | . | 1 | . | . | 1 | . | 2 | 2 | . | 1 | 1 | . | 1 | 1 | . | 1 | . | 1 | . | 1 | . |
| `wren-halloway` | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . |
| `adaeze-obi` | . | . | . | . | . | . | . | 5 | 3 | 6 | 2 | 1 | . | . | 1 | 1 | . | 6 | . | 2 | 2 | 5 | 1 | . | 1 | . | . | . |
| `bich-dao` | . | 1 | 2 | 1 | 4 | 1 | . | 2 | 1 | 3 | . | . | 1 | 1 | 3 | 1 | . | 1 | 1 | 2 | 1 | 2 | 1 | . | 1 | 1 | . | . |
| `rosalind-eubanks` | 1 | 4 | 6 | 3 | 2 | 3 | . | . | 1 | 2 | . | . | 2 | . | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 1 | 1 | . | 1 | . | . | . |
| `bryce-dunleavy` | . | . | . | 1 | 4 | 1 | 1 | 4 | 6 | 1 | . | 3 | . | 1 | 1 | 1 | . | 3 | 1 | . | 2 | 1 | 2 | 1 | . | . | . | . |
| `maybelle-purvis` | . | 1 | 2 | 3 | 1 | 3 | 1 | . | 1 | 3 | . | 1 | 2 | . | 2 | 1 | . | 2 | . | 1 | 2 | 2 | 1 | 1 | 2 | . | . | . |
| `keisha-thibodeaux` | . | 2 | 2 | . | 1 | 1 | . | . | 1 | 3 | 5 | 2 | 2 | 2 | 1 | 2 | . | 2 | 1 | 1 | 2 | 2 | . | 2 | 1 | . | 1 | . |
| `wenqian-luo` | 1 | 2 | 3 | . | . | 2 | . | 1 | 3 | . | 1 | 2 | 3 | . | 1 | 3 | 1 | 2 | . | 1 | 1 | 1 | 4 | . | . | 1 | . | . |
| `graciela-montemayor` | . | . | 1 | 2 | . | 1 | 5 | 2 | 2 | 1 | . | 2 | 1 | 2 | 4 | 2 | 1 | 2 | 1 | 1 | 2 | 1 | . | 3 | 1 | . | . | . |
| `vikram-rajagopal` | . | . | 2 | . | 3 | 3 | 1 | 3 | . | 3 | . | 1 | . | 2 | 3 | . | 1 | 3 | 1 | . | 1 | 2 | 2 | 1 | 1 | 1 | . | . |
| `delphine-arceneaux` | . | . | . | . | . | . | . | . | . | . | . | . | 2 | 1 | 5 | 6 | 5 | 4 | 1 | 2 | 2 | 1 | 3 | . | 1 | . | . | . |
| `colette-vanderhoek` | . | 3 | 1 | 2 | . | 1 | . | . | 1 | 3 | 1 | . | . | 1 | 10 | 6 | 7 | 5 | 2 | 1 | 2 | 2 | 2 | 2 | 2 | . | . | . |
| `harlan-ostrom` | . | 1 | 5 | 6 | . | . | . | . | . | 6 | 3 | 1 | 2 | 3 | 2 | 2 | . | . | . | . | . | 3 | 2 | 1 | 2 | . | . | . |
| `leilani-kahale` | . | . | . | . | . | 2 | 2 | 3 | 1 | 1 | 1 | . | 2 | . | 2 | 1 | 1 | 3 | 1 | 1 | 5 | 2 | 2 | . | . | 1 | . | . |
| `beatriz-peralta` | . | 1 | 1 | 4 | 6 | 2 | 2 | 2 | . | 3 | . | 2 | 2 | 1 | . | 1 | . | 1 | . | 1 | 1 | 3 | 2 | 2 | 1 | . | . | . |
| `rex-hollander` | . | 1 | 3 | 1 | . | 1 | 1 | . | 2 | 1 | . | 1 | 2 | 2 | 1 | 3 | 7 | 3 | . | 1 | . | 2 | 1 | . | 1 | . | . | . |
| `skylar-brinkerhoff` | . | . | . | . | . | . | . | . | 5 | 4 | 4 | 3 | 2 | 2 | 1 | 2 | 1 | . | . | 1 | 2 | 1 | 3 | 1 | 1 | . | . | . |
| `wilhelmina-oakley` | . | . | 1 | 6 | 1 | 2 | 3 | 3 | 1 | 1 | 2 | . | 1 | 3 | 1 | 1 | 1 | 1 | 1 | . | 1 | 1 | 1 | . | 1 | 1 | . | . |
| `yusuf-karagoz` | 1 | . | 2 | 2 | 1 | 2 | 1 | 1 | 1 | 2 | 2 | 2 | 2 | 1 | 2 | 1 | . | 1 | 1 | . | 1 | . | 1 | 1 | 1 | 1 | . | . |
| `travis-mulcahy` | 2 | 2 | . | . | . | . | 4 | . | 5 | 5 | 1 | . | 3 | 1 | 3 | 3 | 1 | 2 | 1 | 1 | 1 | 1 | 2 | 1 | 2 | . | . | . |
| `shoshana-feldbaum` | . | . | . | . | 1 | 1 | 2 | 2 | 1 | 2 | 2 | 1 | . | . | . | 1 | 1 | 2 | 3 | . | 1 | 1 | 2 | 2 | . | . | . | 1 |
| `tobias-lindqvist` | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . | . |
| `freya-tasdelen` | . | 2 | 6 | 3 | 3 | 4 | 4 | 2 | 1 | . | 1 | 1 | . | . | 2 | . | . | 1 | . | 1 | 1 | 1 | 1 | . | . | . | 1 | . |
| `nadia-petrosyan` | 2 | . | . | 2 | 2 | 1 | 2 | 1 | 3 | 3 | . | 1 | 1 | 2 | 1 | 1 | 2 | . | 2 | . | 2 | . | 2 | . | 2 | . | . | . |
| `augustus-wellborn` | . | 3 | 1 | . | 2 | 1 | 1 | 2 | 1 | 3 | 1 | 1 | 1 | 1 | 3 | 1 | 1 | 2 | 1 | 3 | . | 2 | 2 | . | 2 | . | . | . |
| `sophea-chhim` | . | . | 1 | 3 | 3 | 1 | 1 | 1 | 1 | 2 | 1 | 2 | . | 4 | 2 | 1 | 1 | . | 1 | 2 | 2 | 1 | 1 | 2 | 2 | . | . | . |
| `maureen-geraghty` | . | . | . | . | . | . | . | 2 | 2 | 6 | 6 | 2 | 1 | 2 | . | 1 | 1 | 1 | 1 | 2 | 1 | 2 | 2 | 1 | 1 | . | . | . |
| `benedikt-hausler` | 1 | 1 | 1 | . | 1 | 1 | 1 | . | 2 | 3 | 2 | 1 | 2 | 1 | 1 | 1 | . | 3 | 1 | . | 2 | 3 | 1 | 1 | 1 | . | 1 | . |
| `roxanne-delacroix` | . | . | . | . | . | . | . | . | . | . | 2 | 3 | 1 | 3 | 4 | 6 | 4 | 3 | 1 | . | 2 | 2 | 1 | 1 | 2 | . | . | . |
| `cordelia-ravenel` | 1 | . | . | 2 | 1 | 1 | 1 | . | . | 1 | 2 | . | 2 | 2 | 2 | 3 | 2 | 1 | 5 | 1 | 1 | . | 1 | 1 | 1 | 1 | . | . |
| `antonella-bevilacqua` | . | 3 | 2 | 1 | 1 | 2 | 1 | 2 | 1 | 1 | 1 | . | 1 | 4 | 3 | 2 | 4 | 2 | 2 | . | 2 | 1 | . | . | 2 | . | . | . |
| `thaddeus-moyo` | . | . | . | . | 1 | . | 1 | . | 5 | 6 | 5 | . | 2 | 4 | 4 | . | . | 4 | . | . | 1 | 1 | 1 | 1 | 2 | . | . | . |
| `courtney-stallworth` | . | . | . | . | . | . | 5 | 6 | 2 | 2 | 2 | . | 1 | 3 | 2 | 2 | 2 | 1 | 2 | . | 1 | 2 | . | . | 1 | . | . | . |
| `leroy-hutchins` | . | 1 | 2 | 2 | 3 | 2 | 3 | 2 | 1 | 1 | 1 | 1 | 1 | . | 1 | 1 | 2 | 1 | . | . | 2 | 3 | 1 | . | 1 | . | . | . |
| `yesenia-zaragoza` | . | 1 | 2 | 2 | 1 | 2 | . | 3 | 1 | 5 | 1 | . | 1 | 1 | 1 | 1 | . | . | . | 3 | 2 | 2 | 1 | . | . | 1 | . | . |
| `corinne-haverty` | . | . | . | . | . | . | . | . | 1 | 2 | 5 | 1 | 2 | 2 | 2 | 6 | 3 | 1 | 2 | 1 | 1 | . | 2 | . | . | 1 | . | . |
| `clay-roper` | . | . | 5 | 4 | 3 | . | . | . | . | 2 | 3 | 3 | . | 1 | 2 | 2 | 2 | . | . | . | 2 | . | 2 | . | 1 | . | . | . |
| `paloma-villasenor` | . | . | 3 | 1 | . | 1 | . | 1 | 8 | 7 | 1 | . | 1 | 1 | . | 2 | 1 | 1 | . | 1 | . | 2 | . | . | 2 | . | . | . |
| `tanya-muldrow` | . | 1 | 2 | 6 | 1 | 1 | 1 | . | 3 | 1 | 1 | . | 1 | 1 | 1 | 1 | . | 3 | 2 | 1 | . | 1 | 1 | 1 | 1 | . | . | . |
| `adrian-escarcega` | . | . | 1 | . | 2 | 1 | . | 2 | 1 | 1 | 1 | 2 | 1 | 1 | 2 | 1 | 4 | 1 | . | 2 | . | 2 | 1 | 1 | 1 | . | . | . |
| `buck-ledbetter` | . | . | 4 | 4 | 2 | 3 | 3 | . | 4 | 2 | . | . | . | 1 | 2 | . | 2 | . | 3 | . | 1 | 2 | 1 | . | 1 | 1 | . | . |
| `valentina-alegria` | 2 | 6 | 4 | 1 | 1 | 3 | 1 | . | 1 | 1 | . | 1 | 4 | . | 1 | 1 | 1 | . | 1 | 3 | 1 | . | 1 | . | 2 | . | . | . |
| `kiersten-aldridge` | . | 2 | . | 1 | . | 1 | . | . | 1 | 1 | 1 | . | . | 3 | 4 | 2 | . | 1 | . | 1 | . | 3 | 5 | 2 | 3 | . | . | . |
| `elise-deshmukh` | 2 | 2 | 1 | 1 | 1 | . | 1 | . | 1 | 4 | 2 | 1 | 1 | . | 2 | . | 1 | 2 | 2 | . | . | 5 | . | . | 1 | . | . | . |
| `gil-sandoval` | . | 1 | 3 | . | 1 | . | 1 | 2 | . | 6 | 1 | 1 | . | 2 | . | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | . | 1 | . | . |
| `corazon-ilustre` | . | 5 | 6 | . | . | 1 | . | . | 4 | 3 | 2 | 1 | 1 | 3 | 4 | . | 1 | 2 | 1 | . | 1 | 2 | 1 | 1 | . | . | . | . |
| `wyatt-kessler` | . | . | . | . | . | . | . | . | . | . | . | . | . | 3 | 2 | 7 | 2 | 1 | . | . | 4 | 2 | 4 | 5 | 2 | . | . | . |
| `bronwyn-teague` | . | . | 2 | 1 | . | 4 | 4 | 1 | . | 3 | . | 2 | 1 | . | 1 | 1 | 2 | 2 | . | 1 | 1 | 1 | 1 | . | 1 | . | . | . |
| `lorena-ybarra` | . | 1 | 1 | 3 | . | 2 | 1 | 3 | . | 4 | 1 | . | 1 | 3 | . | 2 | . | 2 | 1 | 4 | 1 | . | 1 | 1 | 1 | . | . | . |
| `marguerite-fontenot` | . | . | . | . | . | . | . | . | 7 | 3 | 3 | 4 | 1 | 3 | 2 | 2 | 2 | 2 | . | 1 | 1 | 1 | 1 | . | 2 | . | . | . |
| `walter-szymanski` | . | 2 | 2 | 2 | . | 3 | . | . | 1 | 3 | 1 | 1 | 1 | . | 2 | 1 | . | 1 | 1 | . | 1 | 2 | 2 | 1 | 1 | . | . | 1 |
| `jasmine-okonjo` | . | . | . | . | 1 | 6 | 4 | 2 | 6 | 3 | . | 1 | 3 | . | 1 | . | . | 1 | 1 | . | 1 | 1 | . | 1 | 1 | . | . | . |
| `savannah-merriweather` | . | 2 | 2 | 5 | 1 | 2 | 1 | 1 | 1 | 1 | 2 | . | . | 4 | 1 | 1 | . | 4 | . | 2 | 1 | 1 | . | 1 | . | . | . | . |
| `ananya-venkatesan` | . | . | 1 | 2 | 4 | 1 | 2 | 3 | . | 3 | 3 | 1 | . | 1 | 2 | 1 | 1 | 2 | . | 2 | . | 1 | . | 2 | . | 1 | . | . |
| `preston-aldenham` | . | . | 1 | . | . | 1 | 1 | . | 3 | . | 1 | 2 | 1 | . | 1 | 2 | 2 | 1 | 1 | 2 | . | 2 | 5 | 3 | 1 | . | . | . |
| `mavis-tolliver` | . | 1 | . | 2 | . | 2 | 1 | 1 | 2 | 1 | 5 | 4 | . | 1 | 1 | 1 | 1 | 1 | 2 | 2 | . | 2 | . | 1 | 1 | . | . | . |
| `heather-quarterman` | . | 1 | 2 | 1 | 2 | 1 | 3 | 3 | 1 | 2 | 2 | . | 1 | 2 | 2 | 2 | 3 | . | 1 | 1 | 1 | 3 | 1 | . | 1 | . | . | . |
| `darnell-rutledge` | . | . | 1 | 3 | 1 | 1 | 2 | 3 | 1 | 2 | 2 | . | 1 | . | 1 | 1 | . | 4 | 1 | . | 2 | 1 | . | 2 | 1 | . | . | . |
| `folasade-akinwumi` | . | 1 | . | 1 | 1 | 1 | . | 2 | . | 3 | 1 | 1 | 2 | 1 | 6 | . | 2 | 1 | 1 | . | 2 | 2 | 2 | . | 1 | . | . | . |
| `eunice-broadnax` | 1 | 1 | 1 | 1 | 3 | 1 | 1 | . | 1 | 1 | 1 | 2 | 2 | 2 | 1 | . | 1 | . | . | 3 | 1 | 3 | 1 | . | 1 | 1 | . | . |
| `caleb-sorrells` | . | . | . | . | . | . | . | . | 1 | 2 | 1 | 1 | 3 | 2 | 3 | 2 | . | 1 | . | 1 | 3 | 3 | 1 | 1 | 1 | 1 | . | . |
| `judith-halvorsen` | 1 | 5 | 2 | 1 | 2 | 4 | 4 | 3 | 2 | . | 1 | . | 2 | . | 1 | . | 2 | 2 | . | . | . | 4 | 2 | . | 1 | . | . | . |
| `kenji-morishige` | . | 2 | 4 | 5 | 6 | 1 | . | 2 | 1 | 4 | 1 | . | . | 1 | 1 | . | 2 | . | 3 | . | 1 | 1 | 1 | . | 1 | . | . | . |
| `thuy-quach` | . | 3 | 1 | 1 | 1 | 1 | 1 | . | . | 2 | 2 | 1 | 2 | 4 | . | 1 | 2 | 1 | 1 | . | . | 2 | 1 | . | 1 | 2 | . | . |
| `priya-narasimhan` | . | . | . | . | 3 | 3 | 3 | 2 | 3 | 1 | 2 | 1 | 3 | 2 | . | 2 | 1 | 3 | 1 | 1 | 1 | 4 | 1 | . | 1 | . | . | . |
| `hetal-bhavsar` | . | 2 | 1 | 1 | 1 | 1 | 1 | 3 | 1 | 1 | . | . | 1 | 1 | 1 | 1 | 1 | 4 | 2 | 4 | 4 | 3 | 1 | . | 1 | . | . | . |
| `monique-desrosiers` | . | 1 | 2 | 3 | 3 | 5 | 1 | . | 1 | 2 | 1 | 1 | 1 | 1 | 3 | 1 | 1 | . | 1 | . | 2 | 1 | 1 | . | 2 | . | . | . |
| `ramon-batungbakal` | . | 1 | . | 2 | 1 | . | . | 2 | 2 | 3 | 1 | . | . | 2 | 1 | 3 | 2 | 3 | . | 1 | 2 | 2 | 1 | . | 1 | 1 | . | . |
| `estelle-vandermolen` | . | 2 | 1 | 1 | . | 4 | 1 | 1 | 2 | 3 | 2 | . | 1 | 1 | 1 | 1 | 2 | 1 | 6 | 1 | 1 | 2 | 1 | 1 | 1 | . | . | . |
| `naoko-hiraishi` | . | . | . | . | 1 | 6 | . | 1 | 1 | 2 | . | . | 2 | 2 | 2 | 6 | 3 | . | . | 1 | 1 | 2 | . | 1 | 1 | . | . | . |
| `irina-volobueva` | . | 1 | 1 | . | 2 | 1 | 3 | 2 | . | . | 2 | 2 | . | 1 | 1 | . | 1 | 1 | . | 2 | 1 | 1 | 1 | 3 | . | 1 | 1 | . |
| `meera-kulkarni` | . | . | . | . | . | . | . | . | . | 1 | 2 | 3 | 7 | 2 | 3 | 1 | 2 | 2 | 3 | 1 | . | 2 | . | . | 1 | . | . | . |

## Situations at the start of a run

`seeds/index.json` says what each means and names the visits and people.

| Situation | Accounts | Which |
| :--- | ---: | :--- |
| `books_for_an_adult` | 7 | `armen-vardanyan`, `corazon-ilustre`, `dorota-wojtas`, `graciela-montemayor`, `paloma-villasenor`, `sophea-chhim`, `yelena-zhuravleva` |
| `child_on_another_plan` | 7 | `corinne-haverty`, `freya-tasdelen`, `heather-quarterman`, `hetal-bhavsar`, `keisha-thibodeaux`, `tamsin-vance`, `terrell-whitlow` |
| `first_visit_upcoming` | 7 | `antonella-bevilacqua`, `beatriz-peralta`, `jasmine-okonjo`, `kiersten-aldridge`, `preston-aldenham`, `tamsin-vance`, `wyatt-kessler` |
| `grandchild_or_other_child` | 1 | `altagracia-brito` |
| `inside_cancellation_window` | 6 | `cody-fenwick`, `default`, `keisha-thibodeaux`, `kwabena-frimpong`, `vikram-rajagopal`, `yelena-zhuravleva` |
| `late_fee` | 51 | `adrian-escarcega`, `altagracia-brito`, `annika-sorensen`, `antonella-bevilacqua`, `armen-vardanyan`, `bernadette-kuzma`, `bryce-dunleavy`, `buck-ledbetter` and 43 more |
| `many_unread_notices` | 21 | `altagracia-brito`, `bich-dao`, `bryce-dunleavy`, `clay-roper`, `cody-fenwick`, `dashiell-brandt`, `ines-valdovinos`, `jordan-oyelaran` and 13 more |
| `missed_visit_fee` | 12 | `altagracia-brito`, `augustus-wellborn`, `bryce-dunleavy`, `corazon-ilustre`, `default`, `dorota-wojtas`, `harlan-ostrom`, `ines-valdovinos`, `kwabena-frimpong`, `latrice-goodwin`, `stavros-kaloudis`, `yesenia-zaragoza` |
| `moved_home` | 2 | `freya-tasdelen`, `jasmine-okonjo` |
| `no_medical_plan` | 3 | `antonella-bevilacqua`, `darnell-rutledge`, `stavros-kaloudis` |
| `not_signed_up` | 2 | `tobias-lindqvist`, `wren-halloway` |
| `office_canceled_visit` | 2 | `default`, `gil-sandoval` |
| `office_moved_visit` | 1 | `marguerite-fontenot` |
| `password_was_reset` | 1 | `thaddeus-moyo` |
| `plan_change_in_january` | 9 | `adrian-escarcega`, `augustus-wellborn`, `colette-vanderhoek`, `eunice-broadnax`, `harlan-ostrom`, `irina-volobueva`, `rafferty-doyle`, `thaddeus-moyo`, `xochitl-barrientos` |
| `plan_ends_before_visit` | 2 | `irina-volobueva`, `thaddeus-moyo` |
| `plan_no_longer_accepted` | 2 | `elise-deshmukh`, `preston-aldenham` |
| `reminders_off` | 2 | `kwabena-frimpong`, `skylar-brinkerhoff` |
| `removed_person` | 2 | `ananya-venkatesan`, `wilhelmina-oakley` |
| `returning_patient` | 100 | `adaeze-obi`, `adrian-escarcega`, `altagracia-brito`, `ananya-venkatesan`, `annika-sorensen`, `antonella-bevilacqua`, `armen-vardanyan`, `augustus-wellborn` and 92 more |
| `review_to_write` | 43 | `adrian-escarcega`, `ananya-venkatesan`, `annika-sorensen`, `armen-vardanyan`, `beatriz-peralta`, `benedikt-hausler`, `bernadette-kuzma`, `caleb-sorrells` and 35 more |
| `same_day_visits` | 8 | `concetta-scarpati`, `harlan-ostrom`, `maybelle-purvis`, `paloma-villasenor`, `shirin-daneshvar`, `sophea-chhim`, `talia-rosengarten`, `thuy-quach` |
| `saved_clinician_closed` | 2 | `adaeze-obi`, `darnell-rutledge` |
| `self_pay_visit_upcoming` | 3 | `darnell-rutledge`, `dashiell-brandt`, `kwabena-frimpong` |
| `signed_out` | 3 | `bronwyn-teague`, `tobias-lindqvist`, `wren-halloway` |
| `three_or_more_upcoming` | 11 | `armen-vardanyan`, `concetta-scarpati`, `default`, `keisha-thibodeaux`, `kiersten-aldridge`, `shirin-daneshvar`, `sophea-chhim`, `talia-rosengarten`, `thuy-quach`, `vikram-rajagopal`, `yelena-zhuravleva` |
| `unfinished_intake` | 4 | `graciela-montemayor`, `guorong-shen`, `shoshana-feldbaum`, `yelena-zhuravleva` |
| `waived_fee` | 1 | `default` |

## Cross-checks

For each account:

- 103 of 103: Core's `loaded` is the number of records in the seed
- 103 of 103: Core's stored state is the seed file
- 103 of 103: Core's provenance check passes
- 103 of 103: the run starts at data/clock.json
- 103 of 103: city and account (household.get, account.get)
- 103 of 103: people of the household today (household.get)
- 103 of 103: visits by id (appointments.list)
- 103 of 103: visits by status (appointments.list, index)
- 103 of 103: visits by month (appointments.list)
- 103 of 103: fees by id (fees.list)
- 103 of 103: reviews by id (reviews.mine)
- 103 of 103: notices by id (notices.list)
- 103 of 103: unread notices (notices.list)
- 103 of 103: every clinician of a visit is in the catalog, at the practice of the visit (providers.get)
- 103 of 103: every clinician of a visit is in the care team (care_team.get)
- 103 of 103: past visits are settled and booked visits are ahead of the clock
- 103 of 103: every fee, notice and review of a visit names a visit of the account
- 103 of 103: records by kind (index)
- 103 of 103: records in all (index)
- 103 of 103: size and SHA-256 (index)

For all of them:

- pass: the totals by city, by account and by month are the same for every kind
- pass: the records by city and month, and by account and month, add up to all records
- pass: ten cities, each with at least 10 accounts in use
- pass: an account of somebody who has not signed up holds nothing
- pass: one account to an id, and one id to a person
- pass: accounts, records, visits and notices of each city (index)
- pass: the index lists every account file

Agent calls: `account.get` 103, `appointments.list` 103, `care_team.get` 103, `fees.list` 103, `household.get` 103, `notices.list` 103, `providers.get` 747, `reviews.mine` 103.

## Commands

```sh
cd apps/visitwise
npm run check:coverage
npm run check:accounts
npm run check:seeds
```
