# Lanternbox data coverage

Written by `node scripts/coverage.cjs`; `node scripts/coverage.cjs --check` recomputes it and compares. Do not edit by hand.

- **Window:** 2025-01-01 to 2026-12-31, inclusive.
- **Counting time zone:** `America/New_York`. Every timestamp carries an offset and is converted to this zone before its date is taken. There are no date-only records.
- **Clock:** `2026-11-18T09:00:00-08:00`. The seed holds the history before it. What comes after it is the schedule, plus a few catalog dates in the seed that the App reads against the clock.
- **Provenance:** mixed, by record kind; see "Real and synthetic" below. In short: the catalog facts and pictures, the plans with their prices and price changes, and the carried-from date of every title that was already there when the history starts are real. Lanternbox's own programme inside the window (arrivals, end dates, new episodes) and everything the household did are synthetic.
- **Delivered dataset:** `fixtures/minimal.json` with `fixtures/schedules/late-2026.json` is the delivered Environment evaluation dataset. The tests load the same seed; there is no separate, smaller smoke fixture.

## Files

| File | SHA-256 |
| --- | --- |
| `fixtures/minimal.json` | `49090a976cdc9a1f0257f1087066ffc873c4c6b5ec7fa6a1ad2a7e984aca7694` |
| `fixtures/schedules/late-2026.json` | `3d1525a1bed92ba4dec5a74b99138ebdb7b6e6c816edc4d777cf49422eb325fa` |
| `fixtures/clock.json` | `91175196e63e32a9fe2b1659daf1456822c237edd6c5358e2dba5eea8e20b963` |
| `data/catalog/catalog.json` | `c8546deac9c4b4242ae3f68bb6cb9e52d7a1239a0a26731b18430bbc99e9e3a0` |
| `data/catalog/pictures.json` | `4bff8d4620566ed02c44e45d018a870dbd0b7a8e897e60d7b1e690d2e22eec23` |
| `data/sources/wikidata/titles.json` | `7c279d8a272fb024d6e3a8a8d09d756eda6e781ba26ffe6844d8fb7c85d2efe7` |
| `data/sources/wikipedia/extracts.json` | `a57b4d2927e623ebb8e05d94f21dc0dfd4fdae34e5e9c197dfa49aeab8d40ce3` |
| `data/sources/archive/items.json` | `4b4a13ed312dffc9d7aa48180d965921d3a0c1146ff8318f76a70c47aaf0750c` |
| `data/sources/archive/dates.json` | `b4cfe4dee333a5cabcf074f640e707d6da4afb4343b8b630ea5a6a1a20c6caf3` |
| `data/sources/netflix/plans.json` | `daf31f951102ed6747143f4a878be6a84840e99238cd6e40f599e9206eacc80d` |

## Real and synthetic

| Record kind | Label | Records | Real | Real share | What is real, and why the rest is not |
| --- | --- | --- | ---: | ---: | --- |
| `plans`: name, price, video quality | real | 3 | 3 | 100.0% | Names, monthly prices and video quality as the Netflix Help Center lists them for the United States (`data/sources/netflix/plans.json`). The plan IDs and the profile limits are Lanternbox's own rules. |
| plan price changes (2025-01 to 2026-12) | real | 6 | 6 | 100.0% | 2025-01-21 and 2026-03-26, for all three plans, from dated press reports. The seed starts on the prices of 2 January 2025 and each change is applied on its date. |
| `titles`: name, year, people, synopsis, picture | real | 45 | 45 | 100.0% | Wikidata, Wikipedia and the Internet Archive, as listed under "Real source data". |
| `titles`: carried from, carried until | real or synthetic | 45 | 23 | 51.1% | Real: the day the Internet Archive published the copy used (`data/sources/archive/dates.json`), for titles already there when the history starts. Synthetic: 22 titles that arrive, leave or are still to come inside the window. No public source dates when a service carries a public-domain film, and tasks need arrivals and departures during 2025 and 2026. |
| `episodes`: name, year, running time, picture | real | 67 | 67 | 100.0% | The Internet Archive item of each short film. |
| `episodes`: release date | real or synthetic | 67 | 12 | 17.9% | Real: the Archive's publication date, for seasons already there when the history starts. Synthetic: 55 episodes of seasons that Lanternbox puts up inside the window, some one a week. |
| `profiles` | synthetic | 4 | 0 | 0.0% | The members of one household. Private. |
| `history` | synthetic | 380 | 0 | 0.0% | What each profile watched, when and on which device. Private. |
| `progress` | synthetic | 216 | 0 | 0.0% | Where each profile stopped. Private. |
| `watchlist` | synthetic | 22 | 0 | 0.0% | Each profile's own list. Private. |
| `devices` | synthetic | 6 | 0 | 0.0% | The household's own devices. Private. |
| `charges` | synthetic | 25 | 0 | 0.0% | The household's payments. Private. Each amount is the real plan price in force on the day of the charge. |
| `notifications` | synthetic | 30 | 0 | 0.0% | Written by the App for this account. |
| `activity` | synthetic | 451 | 0 | 0.0% | The App's own log of changes. |

A title or episode record is counted **real** when its facts, its picture and its dates all come from a source (Lanternbox adds only its own ID and, to a title, its own maturity rating): 23 of 45 titles and 12 of 67 episodes. The others are **mixed**: real facts and pictures with a programme date of Lanternbox's own.

- **Where the real dates fall.** The Archive published these copies between 2004-08-15 and 2023-10-23, so the real catalog dates lie before the window. Two of the copies used were published inside the window (Charade on 2026-04-14 and The Gold Rush on 2026-09-20); the household has viewings of both films before those days, so those two titles keep an earlier date of Lanternbox's own and are counted as mixed.
- **Price changes.** The pages give the day a change was announced and took effect for new members. They do not give the day an existing member first paid the new price. In the dataset the household pays a new price from its first monthly charge after the change. For March 2026 the report of 27 March says 'this week' and gives no day; 26 March 2026 is used, the date in the address of the Reuters report of the change (https://www.reuters.com/business/media-telecom/netflix-raises-subscription-prices-across-all-plans-us-2026-03-26/), which could not be opened from here.

### Real share by month

Every dated record of the window, seed and schedule together. "Real" counts the plan price changes of the month. "Mixed" counts the titles and episodes whose programme date falls in the month. The real catalog dates are before the window and are not in this table.

| Month | Real | Mixed | Synthetic | All | Real share | Real or mixed share |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 3 | 1 | 33 | 37 | 8.1% | 10.8% |
| 2025-02 | 0 | 6 | 31 | 37 | 0.0% | 16.2% |
| 2025-03 | 0 | 4 | 60 | 64 | 0.0% | 6.3% |
| 2025-04 | 0 | 9 | 34 | 43 | 0.0% | 20.9% |
| 2025-05 | 0 | 9 | 72 | 81 | 0.0% | 11.1% |
| 2025-06 | 0 | 0 | 66 | 66 | 0.0% | 0.0% |
| 2025-07 | 0 | 1 | 50 | 51 | 0.0% | 2.0% |
| 2025-08 | 0 | 0 | 51 | 51 | 0.0% | 0.0% |
| 2025-09 | 0 | 0 | 47 | 47 | 0.0% | 0.0% |
| 2025-10 | 0 | 0 | 28 | 28 | 0.0% | 0.0% |
| 2025-11 | 0 | 7 | 46 | 53 | 0.0% | 13.2% |
| 2025-12 | 0 | 1 | 42 | 43 | 0.0% | 2.3% |
| 2026-01 | 0 | 1 | 40 | 41 | 0.0% | 2.4% |
| 2026-02 | 0 | 0 | 20 | 20 | 0.0% | 0.0% |
| 2026-03 | 3 | 0 | 46 | 49 | 6.1% | 6.1% |
| 2026-04 | 0 | 0 | 33 | 33 | 0.0% | 0.0% |
| 2026-05 | 0 | 0 | 45 | 45 | 0.0% | 0.0% |
| 2026-06 | 0 | 0 | 39 | 39 | 0.0% | 0.0% |
| 2026-07 | 0 | 1 | 40 | 41 | 0.0% | 2.4% |
| 2026-08 | 0 | 0 | 41 | 41 | 0.0% | 0.0% |
| 2026-09 | 0 | 2 | 25 | 27 | 0.0% | 7.4% |
| 2026-10 | 0 | 11 | 87 | 98 | 0.0% | 11.2% |
| 2026-11 | 0 | 10 | 70 | 80 | 0.0% | 12.5% |
| 2026-12 | 0 | 6 | 99 | 105 | 0.0% | 5.7% |

## Record types

| Record type | Date field | Seed | Seed dates | Seed range | After clock | After-clock dates | After-clock range |
| --- | --- | ---: | ---: | --- | ---: | ---: | --- |
| `profiles` | `created_at` | 4 | 3 | 2025-01-02 to 2025-06-01 | 0 | 0 | none |
| `titles` | `available_from` | 11 | 11 | 2025-01-20 to 2026-10-23 | 3 | 3 | 2026-11-27 to 2026-12-18 |
| `episodes` | `released_at` | 48 | 13 | 2025-02-14 to 2026-11-13 | 7 | 6 | 2026-11-20 to 2026-12-25 |
| `history` | `started_at` | 342 | 271 | 2025-01-14 to 2026-11-15 | 38 | 23 | 2026-11-19 to 2026-12-31 |
| `progress` | `updated_at` | 195 | 171 | 2025-01-14 to 2026-11-16 | 32 | 20 | 2026-11-19 to 2026-12-31 |
| `watchlist` | `added_at` | 22 | 22 | 2025-07-04 to 2026-10-29 | 0 | 0 | none |
| `devices` | `first_seen_at` | 5 | 4 | 2025-01-02 to 2025-03-10 | 1 | 1 | 2026-12-25 to 2026-12-25 |
| `charges` | `at` | 24 | 24 | 2025-01-03 to 2026-11-03 | 1 | 1 | 2026-12-03 to 2026-12-03 |
| `notifications` | `at` | 16 | 10 | 2025-01-02 to 2026-11-13 | 14 | 5 | 2026-12-04 to 2026-12-25 |
| `activity` | `at` | 405 | 305 | 2025-01-02 to 2026-11-16 | 46 | 26 | 2026-11-19 to 2026-12-31 |

"After clock" has two parts. 137 records exist only once the 46 events of `fixtures/schedules/late-2026.json` (2026-11-19 to 2026-12-31) have been applied: they are in no seed, and a read at the clock returns none of them. 5 are catalog dates stored in the seed (2 films not yet available, 3 episodes not yet released): the App shows such a film as `upcoming` and such an episode as not released, and refuses to play or mark either, until the clock reaches the date. Neither part is history before the clock.

| Scope | Records | Distinct dates | Range |
| --- | ---: | ---: | --- |
| Seed, dated before the clock (history) | 1072 | 315 | 2025-01-02 to 2026-11-16 |
| Seed, catalog dates after the clock | 5 | 3 | 2026-11-20 to 2026-12-11 |
| Schedule (after the clock) | 137 | 27 | 2026-11-19 to 2026-12-31 |
| All | 1214 | 343 | 2025-01-02 to 2026-12-31 |

## By month

Counts are seed records dated before the clock, except the last three columns. "Dates" is the number of distinct calendar dates in the month.

| Month | profiles | titles | episodes | history | progress | watchlist | devices | charges | notifications | activity | Seed total | Seed dates | After-clock records | After-clock dates | All dates |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 2025-01 | 2 | 1 | 0 | 6 | 5 | 0 | 4 | 1 | 4 | 11 | 34 | 10 | 0 | 0 | 10 |
| 2025-02 | 0 | 0 | 6 | 12 | 5 | 0 | 0 | 1 | 0 | 13 | 37 | 9 | 0 | 0 | 9 |
| 2025-03 | 1 | 1 | 3 | 21 | 10 | 0 | 1 | 1 | 1 | 25 | 64 | 17 | 0 | 0 | 17 |
| 2025-04 | 0 | 1 | 8 | 13 | 6 | 0 | 0 | 1 | 0 | 14 | 43 | 13 | 0 | 0 | 13 |
| 2025-05 | 0 | 2 | 7 | 26 | 18 | 0 | 0 | 1 | 0 | 27 | 81 | 18 | 0 | 0 | 18 |
| 2025-06 | 1 | 0 | 0 | 25 | 12 | 0 | 0 | 1 | 0 | 27 | 66 | 19 | 0 | 0 | 19 |
| 2025-07 | 0 | 1 | 0 | 16 | 12 | 2 | 0 | 1 | 0 | 19 | 51 | 16 | 0 | 0 | 16 |
| 2025-08 | 0 | 0 | 0 | 20 | 9 | 0 | 0 | 1 | 0 | 21 | 51 | 17 | 0 | 0 | 17 |
| 2025-09 | 0 | 0 | 0 | 18 | 6 | 1 | 0 | 1 | 0 | 21 | 47 | 17 | 0 | 0 | 17 |
| 2025-10 | 0 | 0 | 0 | 10 | 6 | 0 | 0 | 1 | 0 | 11 | 28 | 9 | 0 | 0 | 9 |
| 2025-11 | 0 | 0 | 7 | 15 | 10 | 2 | 0 | 1 | 0 | 18 | 53 | 14 | 0 | 0 | 14 |
| 2025-12 | 0 | 1 | 0 | 14 | 8 | 2 | 0 | 1 | 0 | 17 | 43 | 16 | 0 | 0 | 16 |
| 2026-01 | 0 | 1 | 0 | 17 | 4 | 0 | 0 | 1 | 0 | 18 | 41 | 17 | 0 | 0 | 17 |
| 2026-02 | 0 | 0 | 0 | 5 | 5 | 1 | 0 | 1 | 0 | 8 | 20 | 8 | 0 | 0 | 8 |
| 2026-03 | 0 | 0 | 0 | 17 | 8 | 1 | 0 | 1 | 0 | 19 | 46 | 13 | 0 | 0 | 13 |
| 2026-04 | 0 | 0 | 0 | 11 | 6 | 0 | 0 | 2 | 1 | 13 | 33 | 13 | 0 | 0 | 13 |
| 2026-05 | 0 | 0 | 0 | 14 | 9 | 3 | 0 | 1 | 0 | 18 | 45 | 13 | 0 | 0 | 13 |
| 2026-06 | 0 | 0 | 0 | 14 | 7 | 1 | 0 | 1 | 0 | 16 | 39 | 14 | 0 | 0 | 14 |
| 2026-07 | 0 | 1 | 0 | 14 | 6 | 2 | 0 | 1 | 0 | 17 | 41 | 12 | 0 | 0 | 12 |
| 2026-08 | 0 | 0 | 0 | 16 | 7 | 0 | 0 | 1 | 0 | 17 | 41 | 13 | 0 | 0 | 13 |
| 2026-09 | 0 | 1 | 1 | 6 | 4 | 3 | 0 | 1 | 0 | 11 | 27 | 8 | 0 | 0 | 8 |
| 2026-10 | 0 | 1 | 10 | 23 | 22 | 4 | 0 | 1 | 6 | 31 | 98 | 19 | 0 | 0 | 19 |
| 2026-11 | 0 | 0 | 6 | 9 | 10 | 0 | 0 | 1 | 4 | 13 | 43 | 10 | 37 | 7 | 17 |
| 2026-12 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 105 | 21 | 21 |

## By source and month

Every dated record of the window, seed and schedule together, by where it comes from. A catalog record is counted on the date Lanternbox carries it from; inside the window that date is Lanternbox's own, and the film it describes is real.

| Month | Mixed: titles | Mixed: episodes | Synthetic: household | All |
| --- | ---: | ---: | ---: | ---: |
| 2025-01 | 1 | 0 | 33 | 34 |
| 2025-02 | 0 | 6 | 31 | 37 |
| 2025-03 | 1 | 3 | 60 | 64 |
| 2025-04 | 1 | 8 | 34 | 43 |
| 2025-05 | 2 | 7 | 72 | 81 |
| 2025-06 | 0 | 0 | 66 | 66 |
| 2025-07 | 1 | 0 | 50 | 51 |
| 2025-08 | 0 | 0 | 51 | 51 |
| 2025-09 | 0 | 0 | 47 | 47 |
| 2025-10 | 0 | 0 | 28 | 28 |
| 2025-11 | 0 | 7 | 46 | 53 |
| 2025-12 | 1 | 0 | 42 | 43 |
| 2026-01 | 1 | 0 | 40 | 41 |
| 2026-02 | 0 | 0 | 20 | 20 |
| 2026-03 | 0 | 0 | 46 | 46 |
| 2026-04 | 0 | 0 | 33 | 33 |
| 2026-05 | 0 | 0 | 45 | 45 |
| 2026-06 | 0 | 0 | 39 | 39 |
| 2026-07 | 1 | 0 | 40 | 41 |
| 2026-08 | 0 | 0 | 41 | 41 |
| 2026-09 | 1 | 1 | 25 | 27 |
| 2026-10 | 1 | 10 | 87 | 98 |
| 2026-11 | 1 | 9 | 70 | 80 |
| 2026-12 | 2 | 4 | 99 | 105 |

### Real source data

| Source | What is taken from it | Records | Retrieved | Licence |
| --- | --- | --- | --- | --- |
| Wikidata (`data/sources/wikidata/titles.json`) | name, year, directors, cast, genres, running time, copyright status | 43 titles | 2026-12-06 | CC0 1.0 |
| English Wikipedia (`data/sources/wikipedia/extracts.json`) | synopsis: the first sentences of the article | 45 titles | 2026-12-06 | CC BY-SA 4.0 |
| Internet Archive (`data/sources/archive/dates.json`) | the day each item was published: the carried-from date of titles and the release date of episodes that were there before the window | 106 items | 2026-12-11 | facts |
| Netflix Help Center and two press reports (`data/sources/netflix/plans.json`) | plan names, prices, video quality, dates of the price changes | 3 plans, 6 price changes | 2026-12-11 | facts |
| Internet Archive (`data/sources/archive/items.json`) | episode running times; one frame per film and episode as its picture | 106 items, 112 pictures | 2026-12-06 | public domain or CC BY, per title |

The films were first released between 1913 and 2019, so their own dates lie outside the window; the real data is the anchor for what the catalog contains, collected in December 2026. Inside the window the real dated records are the plan price changes; every other dated record is one Lanternbox or the household produced. `node scripts/build-catalog.cjs --check` rebuilds the catalog from the three source files and verifies each picture by its SHA-256.

## Gaps

- Months with no record: none.
- Months with no `profiles` record: 21 of 24.
- Months with no `titles` record: 12 of 24.
- Months with no `episodes` record: 15 of 24.
- Months with no `history` record: none.
- Months with no `progress` record: none.
- Months with no `watchlist` record: 13 of 24.
- Months with no `devices` record: 21 of 24.
- Months with no `charges` record: none.
- Months with no `notifications` record: 18 of 24.
- Months with no `activity` record: none.
- Runs of 7 or more days with no record of any type (window edges included): 
  - 8 days between 2025-01-05 and 2025-01-14
  - 7 days between 2025-02-23 and 2025-03-03
  - 8 days between 2025-07-07 and 2025-07-16
  - 8 days between 2025-10-10 and 2025-10-19
  - 7 days between 2026-02-10 and 2026-02-18
  - 11 days between 2026-05-17 and 2026-05-29
  - 8 days between 2026-07-12 and 2026-07-21
  - 7 days between 2026-08-03 and 2026-08-11
- Longest run: 11 days.

The window opens on 2025-01-01 and the account opens on 2025-01-02. `profiles` and `devices` are few by nature (4 and 5), and there is one charge a month.

## Left out

- Catalog dates before 2025-01-01 are outside the window and not counted: 31 of 44 titles (`available_from`) and 12 of 63 episodes (`released_at`). The titles themselves stay in the catalog; only their dates are left out of the counts.
- Other records dated before the window: none. Records dated after the window: none.
- `plans` and the account record have no date field and are not counted (3 plans).
- Secondary and planned dates are not counted: `available_until`, `paid_through`, charge `period_start` and `period_end`, history `recorded_at`, device `last_used_at`.
- A progress row is counted at its latest `updated_at`; a row the schedule updates is counted again at the new date.
- Records with a missing or invalid date: 0.
