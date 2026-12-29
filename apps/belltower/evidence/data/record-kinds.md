# Record kinds: Belltower

Collected: 3 and 4 December 2026; every real record was compared again with a saved copy of its page on 29 December 2026.
Seeds: `datasets/full-window/seed.json` (the delivered evaluation dataset, clock 2026-12-31T20:00:00-06:00), `datasets/real-sample/seed.json`
(the small real-world sample, clock 2026-03-27T09:00:00-04:00) and `fixtures/minimal.json` (the smoke-test fixture, clock
2026-11-17T17:00:00-06:00).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Chicago.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | Evaluation dataset | Sample, beyond it | Fixture | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| Articles and notices, one row per revision (`revisions`) | yes | no | `belltower-full-window-federal-register`, `-wikinews`, `-summaries` | 123 | 965 | 0 | 70 | 34 / 89 / 0 / 912 | the synthetic history of the approved plan, less what the review replaced |
| The sample's notices of 2013 and 2021 (`notices_before_2025`) | yes | no | `federal-register-2013-23383`, `-2021-15986` | 4 | 0 | 4 | 0 | 2 / 2 / 0 / 0 |  |
| Publishers (`sources`) | yes | no | the pages of their items | 87 | 93 | 0 | 6 | 87 / 0 / 0 / 12 | the six invented publishers of Halden |
| Places (`areas`) | yes | no | the pages of their items | 97 | 104 | 2 | 9 | 97 / 0 / 0 / 18 | Halden and its eight areas |
| The reader's follow rules (`follows`) | no | no |  |  | 7 | 0 | 5 | 0 / 0 / 0 / 12 | the account holder's own settings |
| What the reader marked as read (`read_marks`) | no | no |  |  | 345 | 0 | 14 | 0 / 0 / 0 / 359 | one person's reading record |
| Saved items with the reader's notes (`clippings`) | no | no |  |  | 29 | 0 | 4 | 0 / 0 / 0 / 33 | one person's notes |
| Notifications to the reader (`notifications`) | no | no |  |  | 289 | 0 | 12 | 0 / 0 / 0 / 301 | written by the App from that person's own rules |
| The account's activity log (`activity`) | no | no |  |  | 1,689 | 9 | 110 | 0 / 0 / 0 / 1,808 | written by the App for each arriving revision and each write |
| **All** | | | | | **3,521** | **15** | **230** | **220 / 91 / 0 / 3,455** | |

The real-world sample repeats 5 revisions, 2 sources and 5 areas of the evaluation dataset; they are counted once, there. The
account holder's `preferences` are a single object, not a list, so the check does not count them; the leak scan reads
them like everything else.

## Why most items are synthetic

The advisory notes of the report flag every month of `revisions` below 80% real. That is the agreed scope:

- The approved plan collects nothing (`proposals/environment/belltower.md`, "Data and image collection": N/A). Its history
  is written about an invented city, so that corrections, retractions and copies that name what they copied can be tested
  against known facts and no invented correction is attributed to a real publisher.
- The data review of 4 December 2026 on [PR #172](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/172) asked for real items in place of synthetic ones, as many as practical (about
  120 agreed), with the total kept at 869 items, full text only where the publisher allows it and summaries for the rest.
  `datasets/full-window/README.md` and `replaced.json` say which item each real one replaced.

So the evaluation dataset has 120 real items (3 to 7 in every month) among 869, in 123 of its 965 revisions: 34 with the
publisher's text and 89 as summaries. Of its publishers and places, 87 of 93 and 95 of 104 are real.

## What each label means here

- **real** (220): the record carries what its page prints. Federal Register notices: the text from the docket line to the
  signature, without the contact block (in the real-world sample, the parts its card names); the signs ° and § stand for
  the plain-text copy's `[deg]` and `Sec.`; the page gives a date, stored as 00:00 Eastern. Wikinews: the article's paragraphs and the revision's own time. Publishers and
  places: the name; `labels.json` says which page prints it (`named_on`).
- **mixed** (91): 89 summaries, where the headline, date, publisher and link are the publisher's and the `body` is
  Belltower's own (for 26 of them the page prints no time of day, and `published_at` is 09:00 local time); and the two
  Federal Register corrections of the real-world sample, whose `body` is the first notice with the printed correction applied.
- **synthetic** (3,455): everything about Halden, and everything the reader did.

`kind` (article or notice), `received_at`, `topics`, `area_ids` and `priority` of an item, `kind` and `license` of a
source, and `level` and `parent_id` of an area are the App's own filing. They are ours in every row, real ones included, and no label covers them.

## The comparison of 29 December 2026

`pages.json` lists the saved page behind each of the 127 real revisions: address, size, SHA-256 and time. The pages stay on
the contributor's machine; 79 of the 89 summary pages are the Internet Archive's copies, whose address holds the capture
time, so anyone can open the same page. Texts were compared word by word, summaries by headline, time, publisher and the
numbers and names they state. 38 of the 120 items were corrected in `datasets/full-window/collected.json`:

| What was wrong | Items |
| --- | --- |
| The date: one day off, for five of them because the page's UTC time was read as local | `sum-2025-fortwayne-acpl`, `sum-2026-porterville-library`, `sum-2026-memphis-schools`, `sum-2026-kc-united-market`, `sum-2026-clark-schools`, `sum-2026-bvsd-schools` |
| The time of day: stored as 09:00 although the page states a time (Fresno: the page's UTC time read as local) | `sum-2025-richmond-water`, `sum-2025-sanjose-fmsd`, `sum-2025-toronto-potholes`, `sum-2025-summerlin-wholefoods`, `sum-2025-miami-lumber-fire`, `sum-2025-mta-queens-ambassadors`, `sum-2025-atl-xpress`, `sum-2025-wmata-bbn`, `sum-2025-elgin-u46`, `sum-2025-norwalk-schools`, `sum-2025-atlanta-grocery`, `sum-2025-aline-pomona`, `sum-2025-cook-flu`, `sum-2026-maplewood-library`, `sum-2026-toronto-snow`, `sum-2026-wccusd-cuts`, `sum-2026-laverne-bikes`, `sum-2026-pittsburgh-markets`, `sum-2026-jjhill-library`, `sum-2026-southpas-fremont`, `sum-2026-albany-solano`, `sum-2026-dorchester-schools`, `sum-2026-nashville-schools`, `sum-2026-fresno-schools`, `sum-2026-stpaul-aldi`, `sum-2026-pinehurst-station`, `sum-2026-philly-cityhall-bikelane`, `sum-2026-siouxfalls-sixmile`, `sum-2026-stl-schools`, `sum-2026-mission-library`, `sum-2026-lasvegas-swearing-in` |
| The link: the city's page is gone, and the same release is on its bulletin service; Minnesota's transport department removed its 2025 releases, and the Archive has the page | `sum-2026-pittsburgh-markets`, `sum-2025-duluth-i35` |

## How the seeds were chosen

The evaluation dataset has 120 real items, about the number agreed in review, 3 to 7 for each month of 2025 and 2026, from 91 cities and towns: 19 Coast Guard notices of enforcement and 12 Wikinews articles in full, because their terms allow it, and 89 dated local stories and announcements, found by searching month by month, as summaries. The real-world sample adds two Coast Guard notices, of 2013 and 2021, that their publisher corrected. All the pages saved are in the seeds. In `real-data.json`, `local_collection` gives the records by source and by month, the pages, their total size and the
SHA-256 of the sorted file list, as `collect_stats.py` wrote them.

## Files

- `flat/`: the three seeds with one row per revision, which is the form the check can read, and the two notices from before
  2025 in a list of their own. Generated; the App never loads them.
- `labels.json`: one label per record. Short IDs that occur in more than one seed (`fl-0001`, the first rows of the
  activity log) name every generator (`also`).
- `examples/`: the records the check drew, each beside its page.
- `real-data-report.md` and `.html`: the output of the check at this revision.

From the repository root:

```
python3 apps/belltower/evidence/data/build.py --check
python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/belltower
```
