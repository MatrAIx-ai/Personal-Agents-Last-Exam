# Record kinds: Dayline, mirroring Google News

Dayline holds two data sets. They are loaded by different commands and never together:

- **Real-news snapshot**, `data/real-news/seed.json`: 338 published news items, read on 2026-12-03, 2026-12-11, 2026-12-14 and 2026-12-29, plus a few invented reader records.
- **Evaluation data**, `data/evaluation/seed.json`: 940 editions, all invented. `fixtures/minimal.json` and `examples/task-data/` are small invented test sets; `minimal.json`'s 25 editions are also in the evaluation data.

An *edition* is one outlet's article; a *story* groups editions about one event.

Window: 2025-01-01 to 2026-12-31. No counting time zone is set in `real-data.json`: a Wikipedia item has a day but no time and is stored as midnight UTC, so a zone west of UTC would move two items of 1 December 2026 into November. Each record counts in the month it states. `docs/submission-evidence.md` section 3 asks for one declared zone, so this is a departure from it; in America/Los_Angeles, the App's own zone, the snapshot has 7 editions in November 2026 and 86 in December, in place of 5 and 88.

## Real-news snapshot

| Record kind | Public? | Source IDs | Taken into the snapshot | In the seed | Real / mixed / filled / synthetic | Reason |
| --- | --- | --- | ---: | ---: | --- | --- |
| Editions | yes, published by the source | `wikipedia-current-events` 158, `global-voices` 53, `wikinews` 46, `gov-uk` 46, `federal-reserve` 28, `usgs` 5, `nasa` 2 | 598 | 338 | 0 / 338 / 0 / 0 | Text, date and link are the source's. The byline is the source's for Global Voices and GOV.UK and the outlet's name (or "Wikipedia contributors", "Wikinews contributors") for the others. Mixed because Dayline added the section and the story group to every edition; a labelled Commons picture (or an agency photo) to 177; a headline for the 158 Wikipedia items, which have none (their first sentence); small text trims in 4 editions; and tracking parameters removed from the 5 USGS links. The 161 article pages added on 2026-12-29 carry the opening of their article, marked as an excerpt, and no picture. |
| Stories | yes | the edition's source | not counted | 300 | 0 / 300 / 0 / 0 | The title is the source's topic or headline; the grouping is Dayline's. 23 groups were made and titled by hand. |
| Outlets | yes | the outlet itself | not counted | 7 | 0 / 7 / 0 / 0 | Name, address and licence are the outlet's; the description and credit line are Dayline's. No page was saved for them, so they have no page hash. |
| Front pages | yes in the product | none | 0 | 6 | 0 / 0 / 0 / 6 | Dayline's scripts choose and order the entries; no source publishes these pages. The entries are the editions above. |
| Reading history | no | `reader-state` | | 3 | 0 / 0 / 0 / 3 | One reader's private record; the reader is invented. |
| Reading list | no | `reader-state` | | 2 | 0 / 0 / 0 / 2 | One reader's private record; the reader is invented. |

## Evaluation data

| Record kind | Public? | Source IDs | In the seed | Real / mixed / filled / synthetic | Reason |
| --- | --- | --- | ---: | --- | --- |
| Editions | yes in the product | `authored`, `generated` | 940 | 0 / 0 / 0 / 940 | The approved plan uses invented outlets, people, places and events, so that a Task's answers cannot be looked up. |
| Stories | yes in the product | `authored`, `generated` | 416 | 0 / 0 / 0 / 416 | As above. |
| Outlets | yes in the product | `authored` | 6 | 0 / 0 / 0 / 6 | As above. |
| Front pages | yes in the product | `authored`, `generated` | 5 | 0 / 0 / 0 / 5 | As above. |
| Reading history | no | `authored`, `generated` | 359 | 0 / 0 / 0 / 359 | One reader's private record; the reader is invented. |
| Reading list | no | `authored`, `generated` | 17 | 0 / 0 / 0 / 17 | One reader's private record; the reader is invented. |

`check_real_data.py` adds up a record kind over every seed, so its shares mix the two tables.

## Local collection

- **Read on 2026-12-29:** 401 usable articles (Wikinews 190, GOV.UK 98, Global Voices 90, Federal Reserve Board 23); 161 of them are in the seed. Their pages are kept outside the repository (401 files, 45,647,481 bytes), counted by `collect_stats.py`; the hash of the file list is in `real-data.json`.
- **Read before that: the raw answers were not kept.** Their number, size and list hash are missing from `real-data.json` and were not rebuilt. What remains is the request log, `data/real-news/refresh-report.json`: address, size and SHA-256 of each answer. A `page_sha256` in `labels.json` for one of those 177 editions comes from it and cannot now be checked against a file.
- **197 items taken before 2026-12-29**, by that log: the 177 in the seed, 15 declined at the picture review and 5 NASA teaching pages dropped by rule. By source: Wikipedia 171, Global Voices 8, NASA 7, Federal Reserve 5, USGS 5, CDC 1.
- **By month:** see Coverage by month in `README.md` (`node dev/real-news-months.cjs`).

How the snapshot was chosen: see `selection` in `real-data.json`.

Side-by-side pictures, in `examples/`: one article of each source read on 2026-12-29, the saved page beside the stored record. They were picked by hand and are not the checker's random draw, which fell on three Wikipedia records whose pages were not kept.

The product's own count for the same query: none. No Google News total was recorded.

## Known gaps

- Of the 250 editions before December 2026, 88 are Wikipedia summaries. Wikinews became read-only on 4 May 2026 (the notice on its pages), and its latest article here is from April 2026.
- 23 stories have two or more outlets; with three: M23 advance on Goma, January 2025, Death of Pope Francis. Counting a story in the month of its earliest edition, these months have none: 2025-02, 2025-11, 2026-04, 2026-07, 2026-08, 2026-09, 2026-10.
- The seed gives 2026-12-11 as the refresh time of four editions that were read on 2026-12-14 (`wikipedia-current-events-512a0ff7a7`, `wikipedia-current-events-e7f84333a3`, `nasa-2f3d2103e4`, `nasa-a9cee95191`). `labels.json` has the true date.
