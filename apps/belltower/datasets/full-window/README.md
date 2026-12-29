# Belltower full-window evaluation dataset

Two years of news and public notices, **1 January 2025 to 31 December 2026**, and what one reader (Dana Reyes, account `belltower-dana`) did with them, for the Environment's delivered evaluation data. Most of it is synthetic: six invented sources writing about the fictional city of Halden. **120 items are real**: things real publishers printed in those two years, with their real publishers, places, dates and links. It is separate from `fixtures/minimal.json`, which stays the small smoke-test fixture (three weeks in October and November 2026).

| File | What it is |
| --- | --- |
| `seed.json` | The App seed, as Infra passes it to `env.load_seed` (compact JSON, 1,223,893 bytes). |
| `clock.json` | The dataset clock, `2026-12-31T20:00:00-06:00`: pass it as `virtual_now` with the seed. |
| `dataset.json` | Provenance in the `pale.dataset.v1` contract: the generator, the three groups of real items, the twelve photographs, and the resulting counts. |
| `collected.json` | The real items as collected: their publishers and places, the link of every document, the photographs with their sources, licences and credits, and the items as they go into the seed. |
| `replaced.json` | Which synthetic item each real item replaced, and the candidates it was chosen from. |
| `coverage.json`, `coverage.md` | Date coverage by record family and month, with gaps, the effective periods kept apart, and states at the clock. |

The photographs are package assets (`assets/photos/`), declared in `contribution/assets.catalog.json` with their sources, licences and credits.

## Loading it

Infra loads it like any Task history: `env.load_seed` with `data` = `seed.json`, `virtual_now` = the clock above, and the package's binding (`fixtures/binding.json`, account `belltower-dana`). Belltower's seed rules do not read the clock, but every revision in it was received by the dataset clock, so load it at that time or later.

- `node tests/dataset.integration.cjs --runtime DIR` does this on the public runtime and reads the data back through the Agent's MCP tools (every month of the window, both ends, a corrected item with its copies, read marks, clippings, follow rules, notifications, real items with their text, summary, link and photograph), then makes one write and resets. The whole request stays inside Core's 2 MiB limit for one MCP message.
- `node examples/web.cjs --runtime DIR --dataset full-window` opens the web pages on it, at the dataset clock.

## What is in it

- **Halden and its sources** (synthetic): the city, areas and six sources of the smoke fixture: Halden Public Works and the City of Halden (official), The Halden Courier and the Old Quay Ledger (newsrooms), Halden Roundup and the Neighbourhood Bulletin (aggregators).
- **Items**: 869 items (550 articles, 319 public notices, 309 of them with the effective period they announce; the other 10 are real notices kept as summaries) with 965 revisions: 60 updates, 29 corrections with the publisher's note, 7 retractions. 749 items are synthetic and 120 real. 239 revisions are another source's copy or report (`based_on`). The synthetic stories follow the seasons: snow emergencies and water-main breaks in winter, street sweeping and hydrant flushing in spring and autumn, resurfacing, heat and the Harbour Festival in summer, leaf collection, flu clinics and the city election in the autumn, holiday collection changes, hearings, planning applications, library hours, bus detours, school board news, shop openings and closures, safety reports and community news all year. Two boil-water notices (one corrected because it named too wide an area), two newsroom articles withdrawn, and aggregators that withdraw their copy when the original is corrected.
- **Dana**: lives in Lower Ferry Hill, works in Old Quay and looks in on her father in Millbrook South. She sets up three follow rules in January 2025 and changes them over the two years (8 created, 8 changed including pauses, 1 removed; 7 at the clock), changes her preferences 7 times (digest time, corrections delivered immediately, email notices on and off, quiet hours), marks 345 revisions as read, and keeps clippings: 40 made, 15 changed (a newer revision, an added line), 11 removed; 29 kept at the clock.
- **Notifications and activity**: 289 notifications, written by the App's own rules from her follow rules, earlier notifications and watched clippings (immediate or in the daily digest, held in quiet hours, superseded when a newer revision arrives first; email copies only while email notices are on), and 1,689 activity rows.

## The real items

120 items (75 articles, 45 notices) from 87 real publishers (41 official bodies, 45 newsrooms, one aggregator) in 91 cities and towns of the United States and Canada, published from 2025-01-09 to 2026-12-04: at least 3 and at most 7 in every one of the 24 months. Item IDs say which kind they are: `fr-<Federal Register document number>`, `wn-<year>-<slug>` (Wikinews), `sum-<year>-<slug>` (summary only).

- **31 with the publisher's full text**, only where the publisher allows redistribution:
  - 19 U.S. Coast Guard notifications of enforcement of safety zones and special local regulations (fireworks, regattas, boat parades) from the Federal Register, works of the U.S. Government in the public domain. Each is a notice with the effective period it announces, and the Federal Register page as its link.
  - 12 Wikinews articles (CC BY 4.0), with the revision that published them; two of them are also in the real-world sample (`datasets/real-sample`), and here too they have their later revisions (2 updates, 1 correction).
- **89 as summaries only** (46 from newsrooms, 42 from official bodies such as cities, counties and school districts, one from an aggregator): Belltower's own summary of one to three sentences, with the publisher's headline, publication date, publisher name and a link to the original. Apart from the headline, nothing of the publisher's text is copied, and none of its photographs or other material. The item page says so beside the source: “text Belltower’s own summary and a link; the original is © the publisher”.
- **12 photographs**, on 12 items (Wikinews articles and Coast Guard notices), all from Wikimedia Commons under licences that allow redistribution: CC BY 4.0 (3), CC BY-SA 4.0 (2), CC BY-SA 3.0 (1), CC BY-SA 2.0 (2), CC BY 3.0 (1), CC0 (1) and public domain (2). The item page shows each one's credit and licence under it ("Photo: credit · licence"). One of them, of Summer Streets, is the photograph already in the real-world sample. No summary-only item has a photograph.

Each real item took the place of one synthetic Halden item, so the total stays at 869. Only synthetic items that nothing else depends on could be replaced: one revision, no copy or report of them, no notification, read mark or clipping, not part of a scripted big day; 230 qualified. 107 of the 120 replaced an item of the same month, and the other 13 the nearest one, by whole months, whose date keeps another record (16 to 118 days away). `replaced.json` lists every pair.

The rest is unchanged. `dev/dataset.cjs` builds the two years twice: once synthetic only, then without the replaced items but drawing the same random numbers for them, and checks that the follow rules, preferences, read marks and clippings are identical, and that the notifications, the activity log and the remaining 749 synthetic items are identical apart from the App's running sequence number. So every scenario of the synthetic history is still there: Dana's follow rules and the notifications they write, the corrections and retractions with their aggregators' copies, the clippings and the quiet hours. The real items are about real places, so none of her follow rules (all about Halden) matches them and they write no notifications; they are in the item list, search and the item pages like any other item. Real items reach the account 3 minutes after the publisher's time.

## Dates

Counting zone: America/Chicago (the account's zone). A revision counts on the date it was received. From `coverage.md`:

- Actions (the activity log: every arriving revision, every account write and their effects) on **615** of the 730 dates, from 2025-01-01 to 2026-12-31 (604 before the real items: no date lost its records and 11 gained some); Dana's own writes on 279 dates; new items on 525 dates, 109 of them with a real item. The longest stretch without any record is four days, as before.
- New items were on 540 dates before: 35 dates whose only new item was replaced keep other records, and the real items added 20 new dates.
- The effective periods of notices (closures, bans, opening hours, safety zones) are what the notices announce, not history: they are excluded from every count. At the clock 20 notices are in effect and 1 starts after it.

## Provenance and how it was made

The synthetic part is generated by `dev/dataset.cjs` with a seeded generator (mulberry32, seed 20250102): story templates for each kind of source, with seasonal rules, slots for streets, places and dates, follow-ups (updates, corrections with the right fact, retractions) and other sources' copies and reports; a script of big days (snow emergencies, boil-water notices, elections, holidays, the festival); and Dana's actions (follow rules and preferences on fixed dates; reading, clipping and tidying driven by what reaches her). Each event and call goes through the App's own handlers in time order, so revisions, read marks, clippings, notifications and the activity log follow the App rules. Every call and event is checked against `tools.json` and `schemas/events.schema.json`, and the whole state against the seed schema and seed rules every 300 steps and at the end.

The real items were collected on 4 December 2026 (`collected.json` gives each document's link):

- Federal Register: the document pages on federalregister.gov. The text is the notice from its docket line to the signature, as published; left out are the heading (it is the headline), the contact block (an officer's name, telephone number and e-mail address) and the page furniture. The Federal Register gives a publication date only; the item is published at 00:00 Eastern that day.
- Wikinews: the publishing revision of each article (its address in `collected.json` names the revision), its paragraphs as rendered; the dateline, gallery and Sources list are left out, photo captions are kept with the photograph.
- Summaries: found by searching for dated local news of each month; the headline, date, place and link are the publisher's, and the summary is written for Belltower. When the publisher gives a date and no time (26 of the 89), the item is published at 09:00 local time.
- Photographs: the Wikimedia Commons file pages, for author, licence and date; the package holds a smaller JPEG rendition (18 KB to 48 KB), one cropped to leave out spectators; the Summer Streets file is the real-world sample's. The size and SHA-256 of each file are in `contribution/assets.catalog.json`.

On 29 December 2026 every real item was compared with a saved copy of its page: the texts word by word, the summaries by headline, time, publisher and the numbers and names they state. 38 summaries were corrected: 37 publication times (stored as 09:00 although the page states a time, or read in the wrong time zone; six of them were a day off) and the links of two pages that had moved. [`evidence/data/`](../../evidence/data/record-kinds.md) lists each page with its address and SHA-256, gives every record a label (real, mixed or synthetic) and holds the report of the repository's real-data check.

No item mixes synthetic and real: Halden's sources, areas and items are synthetic, and each real item keeps its real publisher and place. (The record labels in `evidence/data/` call the summaries `mixed` only because their text is Belltower's own.)

## Reproduce

```
node dev/dataset.cjs --check     # rebuild from the seed and collected.json, compare with seed.json, clock.json, dataset.json, replaced.json
node dev/coverage.cjs --check    # recount and compare with coverage.json, coverage.md
node tests/dataset.integration.cjs --runtime DIR
```

`npm run check:dataset` runs the first two; `node dev/dataset.cjs && node dev/coverage.cjs` rewrites the files.

## Limits

- Synthetic realism is a judgment for review: the wording comes from templates with a limited set of phrasings, and the rates of publishing, corrections and retractions are chosen, not measured.
- The real items are a sample, not a feed: about five a month, chosen for variety of places and kinds, and spread over many cities rather than one. Their times of receipt are set 3 minutes after publication; summary-only items with no published time are placed at 09:00.
- Summaries are Belltower's words and can lose detail; the publisher's page is the reference. Links can move or go behind a paywall after the collection date.
- About 1.2 items a day in all; the smoke fixture is denser (two a day) because it was written by hand around its test cases.
- Removed clippings and follow rules are no longer stored: their dates are only in the activity log.
- The dataset clock is the end of the window. A Task that starts earlier should select the history before its first session and stage later items as scenario events.
