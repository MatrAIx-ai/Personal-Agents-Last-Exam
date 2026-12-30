# Record kinds: Kitewatch, mirroring YouTube

Kitewatch ships two separate sets of data. They share no video and no channel.

- **The evaluation dataset** (`data/evaluation/seed.json` for Ines, with her daughter Tali, and `data/evaluation/joss/seed.json` for Joss) has a real catalogue. `real-data.json` and the report cover it.
- **The small fixture set** (`fixtures/minimal.json` and `examples/task-data/seed.json`), used by the tests and examples, is written by hand and entirely synthetic. It is listed at the end and is in no count above it.

Collected: 2026-12-14, 04:25 to 06:26 UTC (the evening of 2026-12-13 in America/Los_Angeles), through the Wikidata, Wikimedia Commons and PeerTube APIs, by `dev/import-real-catalog.cjs`. The parsed snapshot is `data/real/`; the raw answers stay on the contributor's computer.
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles.

Labels: **real**, every published fact in the record comes from the source; **mixed**, a real record in which Kitewatch assigned or changed at least one field, each field named in `labels.json`; **synthetic**, written for Kitewatch. No record is `filled`.

## Evaluation dataset

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In Ines's seed | In Joss's seed | Real / mixed / filled / synthetic (Ines) | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | ---: | --- | --- |
| Channels | yes | no | `wikidata` (9 organisations), `peertube` (17 channels) | 26 | 27 | 27 | 0 / 26 / 0 / 1 | Mixed: Kitewatch assigns the topics and the organisations' handles. Synthetic: Fennel Ridge Skywatch, which carries the run's simulated events, so that none is shown as a real organisation's act. |
| Videos | yes | no | `wikimedia-commons` (1,063 in the seed), `peertube` (483) | 1,912 | 1,546 | 1,546 | 0 / 1,546 / 0 / 0 | Mixed: Kitewatch assigns the content level and topics of all. A Commons file gives its day, and the time of day is its upload's (1,063). 16 real NASA videos are shown on Fennel Ridge Skywatch. 17 titles are put together from the file page's own words, and 19 write out a date, time, part number or short code from the file name. 2 videos carry chapters written for Kitewatch. |
| Comments | yes | no | none | 0 | 199 | 187 | 0 / 0 / 0 / 199 | No source licenses comment text: Commons has no comments, and the sampled PeerTube videos had none. The writers are invented people. |
| History | no | no | | | 545 | 273 | 0 / 0 / 0 / 545 | The account's own viewing. |
| The child's viewing (inside the supervised account) | no | no | | | 217 | 0 | 0 / 0 / 0 / 217 | The child's own viewing. These rows sit inside another record, so the check does not count them. |
| Supervised accounts | no | no | | | 1 | 0 | 0 / 0 / 0 / 1 | The parent's settings. |
| Subscriptions | no | no | | | 16 | 6 | 0 / 0 / 0 / 16 | The account's own records. |
| Notices | no | no | | | 43 | 17 | 0 / 0 / 0 / 43 | Notices the App writes. |
| Feedback | no | no | | | 6 | 2 | 0 / 0 / 0 / 6 | The account's own records. |
| Playlists | no | no | | | 6 | 2 | 0 / 0 / 0 / 6 | The account's own records. |
| Devices | no | no | | | 4 | 2 | 0 / 0 / 0 / 4 | The account's own records. |
| Run events (`data/evaluation/events.json`) | no | no | | | 5 | 0 | 0 / 0 / 0 / 5 | Simulated for the run. A separate file, not part of the seed, so the check does not count them. |

Inside the videos: 118 have chapters (116 lists from the source, 2 written for Kitewatch), and 218 have a transcript from the file's own timed text. The transcripts of the 41 longest are left out to keep the seed under its size limit.

`real-data.json` holds, for each kind, the records by source and month, the raw files, their size, the collection dates and the SHA-256 of the raw file list. `real-data-joss.json` holds the same for Joss's seed. Both seeds have the same channels and videos.

How the seed was chosen: `data/real/` keeps 1,912 of the videos read, and names 213 more that were left out, each with its reason (another cut, copy or translation of a work already there, two personal videos of creators, no usable picture). One of the 1,912 is published by a run event and is not in the seed. In months where the real videos exceed 1.5 times an account's synthetic dated records, 365 videos that no record names are left out in a fixed order.

The product's own count for the same query: none. YouTube does not say how many videos it holds, and it is not the source.

## What the check reports

`real-data-report.md` (and `.html`) is the full output of the `env-real-data` skill's `check_real_data.py` from `main` at `43bb3f3a`, for Ines's seed; `real-data-report-joss.md` (and `.html`) is the same for Joss's. **The check fails, with the same five lines for both seeds.** Nothing was relabelled and no limit was changed to pass it.

| Failing line | Why it stays |
| --- | --- |
| channels: no product's own count | YouTube does not publish how many channels it holds, and it is not the source of these. |
| videos: no product's own count | The same. |
| comments: no collection date for a source | No comment was collected: all are written for Kitewatch, for the reason in the table above. |
| comments: no local collection statistics | The same. |
| videos: 3 drawn examples without a side-by-side picture | Not made yet. Each needs its source page opened beside the App. |

The review note about comments (22 months below 80% real) has the same reason as the two comment lines.

Two things the check does not show, because `title` and `description` are declared as public fields:

- 72 links in 67 real video descriptions, kept as published. One is to youtube.com, the product Kitewatch follows (`vid-p-gA3mLEg2wW6fVg41vZWJ6i`).
- 11 runs of ten digits in real descriptions that look like phone numbers. None is one: nine are NASA file codes and two are Kickstarter project numbers.

## Notes and exceptions

- **No video or real channel is wholly real**, because no source gives a content level or Kitewatch's topics. The title, description, length, day, licence, chapters and transcript come from the source, except the fields named in `labels.json`.
- **Comments** are a public kind with no real records, for the reason in the table.
- **Channel descriptions** of the 17 PeerTube channels are left empty: a channel's own text carries no licence there, only its videos do.
- **Tidied text.** Commons has no title field, so a title is the file name; 861 of the 1,063 leave out codes, sizes or other parts of it, or are among the 36 above. 888 descriptions (506 Commons, 382 PeerTube) are shorter than the source's or tidied. Leaving words out is not counted as a changed field; every line kept is the source's.
- **Links** in 67 real descriptions are kept as published.

## Fixture set, all synthetic

| Record kind | Records in `fixtures/minimal.json` | Label |
| --- | ---: | --- |
| Channels | 15 | synthetic |
| Videos (with their chapters and transcripts) | 75 | synthetic |
| Comments | 6 | synthetic |
| History, and the child's viewing | 34 and 15 | synthetic |
| Subscriptions, notices, feedback, playlists, devices, supervised accounts | 5, 14, 2, 3, 4, 1 | synthetic |

These are invented channels, videos and people, written in `dev/build-fixtures.cjs` (source `authored`). `examples/task-data/seed.json` uses the same channels and videos with Joss's own account.
