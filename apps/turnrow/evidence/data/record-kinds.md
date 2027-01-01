# Record kinds: Turnrow, mirroring StubHub and SeatGeek

Collected: 2026-12-14 UTC, from bundesliga.com, the venues' own pages (most through the Internet Archive), German Wikipedia, Wikidata and Wikimedia Commons (`dev/import-real-events.cjs`). Seed: `data/evaluation/seed.json`; clock 2026-12-03 09:00 Berlin.
Window: 2025-01-01 to 2026-12-31. Counting timezone: Europe/Berlin.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Shows | yes | no | `volksoper-wien` (582), `waldbuehne-berlin` (52), `dfl` (43), `olympiastadion-berlin` (25), `wikipedia-facts` (1) | 1,099 | 703 | 0 / 703 / 0 / 0 | Real: title (see below), performer, venue, date and, for 675, the published start time. Invented in every show: face values and resale rules. Derived by a stated rule: the announcement time, and the end time of 347 shows whose source gives none. 27 shows have a typical start time, and one has an assumed one, because the page gives only a date. |
| Venues, with their 78 sections | yes | no | `wikidata`, `commons-charts` | 3 | 3 | 0 / 3 / 0 / 0 | Real: names, addresses, and the sections read off each venue's seating chart. Invented: the rows and seats of the two Berlin venues, whose charts show blocks only. The Volksoper's row numbers are the chart's; its seat ranges are approximate. |
| Market listings (other fans' offers) | yes | yes | `authored`, `generated` | 0 | 191 | 0 / 0 / 0 / 191 | No ticket site allows its listings, prices or sellers to be reused. Listings, prices and sellers' names are invented; the shows and sections are real. |
| Fee schedule (not read by the check) | yes | no | `generated` | 0 | 1 | 0 / 0 / 0 / 1 | StubHub publishes no fee figures. |
| Wallet tickets | no | no | `authored`, `generated` | | 154 | 0 / 0 / 0 / 154 | The account's own records. |
| Listings | no | no | `generated` | | 33 | 0 / 0 / 0 / 33 | The account's own records. |
| Sales | no | no | `generated` | | 30 | 0 / 0 / 0 / 30 | The account's own records. Buyers are invented. |
| Purchases | no | no | `authored`, `generated` | | 14 | 0 / 0 / 0 / 14 | The account's own records. |
| Claims | no | no | `generated` | | 2 | 0 / 0 / 0 / 2 | The account's own records. |
| Price alerts | no | no | `generated` | | 26 | 0 / 0 / 0 / 26 | The account's own records. |
| Ledger rows | no | no | `authored`, `generated` | | 15 | 0 / 0 / 0 / 15 | The account's own records. |
| Notices | no | no | `generated` | | 61 | 0 / 0 / 0 / 61 | Written by Turnrow to the account. |

**In all.** 1,232 records: none wholly real, 706 mixed (57.3%) and 526 synthetic. A record is wholly real only when every fact it stores is from a public source; one with a field that Turnrow computed or set is mixed. The counts are those of `labels.json`; the package README and `docs/validation/turnrow/coverage.json` give the same ones. Before 2027-01-01 those two counted the 3 venues and their 78 sections as 81 real records, and gave 747 of 1,269 records (58.9%) as real or mixed.

**Published schedule, not observed attendance.** 646 of the 703 shows come from a page archived before the show took place, so they state what the venue announced; a later change or cancellation would not appear. 58 shows were still ahead when the pages were read on 2026-12-14. Eight of the 2027 league games have a kick-off the league marks as not yet fixed.

**Titles and names.** Every Volksoper and Olympiastadion title appears in the kept page as written, punctuation aside. The Waldbühne prints some names in capitals, and 20 titles here are in ordinary case; one of them, Neil Young & The Chrome Hearts, also corrects the spacing of the page's "CHROMEHEARTS". The venues' names were written by hand: Olympiastadion Berlin and Volksoper Wien match Wikidata's German labels, and the Waldbühne's label there is "Berliner Waldbühne". The cup final of 2027 was read from revision 273027069 of the German Wikipedia article; the kept file is the API's answer for that revision, not the web page its label links to.

**Local collection.** Every page is kept with its address and the time it was read. The counts by source and by month, the pages, sizes and hashes for each kind are in `real-data.json`. The 1,099 show entries were counted once per event, before the seed's rules were applied; league games were counted only where they are Hertha BSC's home games. The seating charts are kept as well, and their checksums match those in `data/real/sections.json`.

**Reproducibility.** With network access blocked, the importer rebuilds `data/real/` from the kept pages, and the two generators rebuild every seed from it, byte for byte.

**How the seed was chosen from the local collection.** Nothing was sampled. The three venues are those whose seating charts are freely licensed on Wikimedia Commons. The seed holds every event of the window that the sources read list there, and those already announced for 2027. Left out are the Volksoper's other stages, its performances of the 2024 autumn season and of 2027, and the Olympiastadion's runs, the Pyronale and the Euro 2024 matches.

**The product's own count for the same query:** not measured. No saved page shows StubHub's or SeatGeek's count for these three venues, and the check reports that.

**The check fails.** `check_real_data.py` of the `env-real-data` skill, on `main` at `43bb3f3a`, ends with exit code 1. Nothing was relabelled and no limit was changed. [real-data-report.md](real-data-report.md) is its full output with the default options: 9 lines. With `--dataset data/evaluation/dataset.json`, which declares this seed's sources, 5 are left.

| Lines | Reason |
| --- | --- |
| Three sources of shows not declared, and the 78 shows from them (4; gone with the option) | `contribution/dataset.json`, which the check reads by default, describes the small seeds only |
| Market listings without a collection date and without local statistics (2) | They are invented, so nothing was collected |
| Shows without the product's own count (1) | Not measured, see above |
| 3 drawn examples without a side-by-side picture (1) | Not made |
| 25 phone numbers (1) | False alarms: 22 are a date and a time in the ID of a show or of a listing for it, 3 are digits in an alert's hashed ID |

**Advisory note.** In all 22 months that have market listings, less than 80% of them are real, because none is.

Coverage of the full window, by month and source, is in `node dev/coverage-report.cjs`.
