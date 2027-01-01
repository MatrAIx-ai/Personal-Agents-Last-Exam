# Record kinds: Tidepool Audio, mirroring Spotify, Apple Podcasts and Pocket Casts

Collected: 2026-12-14 (MusicBrainz, Wikidata, and the public feeds of NASA's three podcasts and Hacker Public Radio), by `dev/import-real-catalog.cjs`; the parsed snapshot is `data/real/`, and the raw answers stay on the contributor's machine. Seed: `data/evaluation/seed.json` (the fixture `fixtures/minimal.json` and `examples/task-data/seed.json` hold the parts' subset).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles. `node dev/coverage-report.cjs --record-kinds` writes this file; `node dev/coverage-report.cjs` gives the same figures month by month.

Labels: **real**, every stored fact from a public source (derived fields, such as a track's file size or an episode's played marker, follow Tidepool's own rules); **mixed**, a real record with an unsourced part that describes the work, its field named; **synthetic**, written for this package. No record is `filled`. An episode item with no explicit flag takes its channel's `itunes:explicit`, as the podcast feed rules apply it, so that flag is the feed's statement and the episode stays real.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected (snapshot) | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| artists | yes | no | `musicbrainz`, `wikidata` | 1098 | 267 | 267 / 0 / 0 / 0 |  |
| albums (albums, EPs, singles) | yes | no | `musicbrainz` | 1219 | 333 | 333 / 0 / 0 / 0 |  |
| tracks | yes | no | `musicbrainz` | 4367 | 1425 | 219 / 1206 / 0 / 0 | mixed: MusicBrainz has no explicit flag for these recordings and their release has no clean twin, so the flag is unsourced (tr-saltline-14, which the story needs explicit with no clean version, carries a flag set by Tidepool) |
| shows | yes | no | `nasa-podcasts`, `hacker-public-radio`; synthetic: `authored` | 4 | 8 | 4 / 0 / 0 / 4 | No Tier A feed plays this part. Tier A means public domain or CC BY / CC BY-SA: the approved scope uses NASA's three podcasts and Hacker Public Radio, and on 2026-12-14 the feeds read from NOAA, NASA, CDC, NIH, NPS and USGS were too sparse, had stopped in 2025 or are for personal use only. So the show and its episodes stay synthetic. |
| episodes | yes | no | `nasa-podcasts`, `hacker-public-radio`; synthetic: `authored`, `generated` | 676 | 786 | 508 / 144 / 0 / 134 | mixed: NASA's three feeds give each enclosure a length of 0, so the file size is Tidepool's, computed at 16,000 bytes a second of the duration (field `size`); every other field is the feed's; Episodes of the four shows that stay synthetic (see shows). |
| plans | yes (Spotify publishes its plans and prices) | yes (current prices) | `authored` |  | 3 | 0 / 0 / 0 / 3 | Tidepool's own plans and prices (the reviewer allowed either on 2026-12-12); no source gives the 2025-26 price history behind the invoices. |
| members | no | no | `authored`, `generated` |  | 4 | 0 / 0 / 0 / 4 | The family's own records: the family stays private (reviewer, 2026-12-12). |
| invitations | no | no | `authored`, `generated` |  | 1 | 0 / 0 / 0 / 1 | The family's own records: the family stays private. |
| devices | no | no | `authored`, `generated` |  | 8 | 0 / 0 / 0 / 8 | The account's own devices. |
| sessions | no | no | `authored`, `generated` |  | 716 | 0 / 0 / 0 / 716 | The members' own listening; no public source exists. Generated around their routines against the real catalogue. |
| progress | no | no | `authored`, `generated` |  | 243 | 0 / 0 / 0 / 243 | Derived from the sessions by the App's rules. |
| plays | no | no | `authored`, `generated` |  | 146 | 0 / 0 / 0 / 146 | Derived from the sessions by the App's rules. |
| follows | no | no | `authored`, `generated` |  | 9 | 0 / 0 / 0 / 9 | The members' own follows. |
| past_follows | no | no | `authored`, `generated` |  | 3 | 0 / 0 / 0 / 3 | The members' own ended follows. |
| upnext | no | no | `authored`, `generated` |  | 2 | 0 / 0 / 0 / 2 | The members' own queues. |
| downloads | no | no | `authored`, `generated` |  | 115 | 0 / 0 / 0 / 115 | Device state written by the App's rules; the one-minute completion is a stated business rule. |
| library | no | no | `authored`, `generated` |  | 43 | 0 / 0 / 0 / 43 | The members' own saves. |
| playlists | no | no | `authored`, `generated` |  | 6 | 0 / 0 / 0 / 6 | The members' own playlists. |
| notifications | no | no | `authored`, `generated` |  | 239 | 0 / 0 / 0 / 239 | Notices written by the App's rules (new episodes of followed shows, playlist edits, a declined charge). |
| billing (plan changes and payments) | no | no | `authored`, `generated` |  | 26 | 0 / 0 / 0 / 26 | The account's own invoices and plan changes. |
| **All records** |  |  |  |  | 4383 | 1331 / 1350 / 0 / 1702 | 61.2% real or mixed; 30.4% real only |

Dated records (episodes, releases and the family's dated records): 824 real and 144 mixed of 2319 (35.5% real, 41.7% real or mixed). Real records alone lead in 8 of 24 months; the lowest month is 2026-08 at 0.37 times its synthetic records. `node dev/coverage-report.cjs` gives each record kind month by month.

How the seed was chosen from the collection: only artists with a licensed Commons photograph, so that every artist and album shows a picture (267 artists): of the 27 artists sampled on 2026-12-14, those with one (the ten that play the approved proposal's artist parts among them; the halcyon and kestrel parts moved from Floating Points and Turnpike Troubadours, who have no free portrait, to Bonobo and Olivia Dean), with every 2025-26 release group and each one's latest studio album before 2025; every group of the monthly top-up pool (a MusicBrainz search of each month, `data/real/music.json`) whose artist has one (`data/real/top-up.json`); and every episode the four feeds list in the window. No month is topped up to a share of its synthetic records any more.

The product's own count for the same query: not compared, because neither Spotify nor Apple Podcasts publishes a catalogue count that a signed-out visitor can read.

Advisory notes and exceptions:
- **Plans** stay Tidepool's own: the reviewer allowed either on 2026-12-12, and no source gives the 2025-26 price history behind the invoices.
- **Four shows** (Kettle Theory, Overtime Almanac, Bedtime Bramble, Loud Library) stay synthetic. No Tier A feed plays this part. Tier A means public domain or CC BY / CC BY-SA: the approved scope uses NASA's three podcasts and Hacker Public Radio, and on 2026-12-14 the feeds read from NOAA, NASA, CDC, NIH, NPS and USGS were too sparse, had stopped in 2025 or are for personal use only. So the show and its episodes stay synthetic.
- **Months.** Real dated records alone outnumber synthetic ones in 8 of 24 months (10 with the mixed ones); not in 2025-01, 2025-04, 2025-05, 2025-08, 2025-09, 2026-01, 2026-02, 2026-03, 2026-04, 2026-05, 2026-06, 2026-07, 2026-08, 2026-09, 2026-10, 2026-11. Only artists with a licensed Commons photograph are kept, so fewer releases are dated each month, and the family's history is private and synthetic by design. Until the review of 2026-12-17 real records alone led every month by 1.10 times or more; that no longer holds. Each public kind's monthly share is in `docs/validation/tidepool/coverage.json` (`real_share.public_kinds`): releases are all real, episodes reach the 80% default in 19 of 24 months.
- **Episode numbers.** Six Houston We Have a Podcast episodes take the number their own notes state, where the item's itunes:episode disagrees (ep-fieldnotes-037 368 → 369, ep-fieldnotes-042 373 → 374, ep-fieldnotes-044 374 → 376, ep-fieldnotes-060 390 → 392, ep-fieldnotes-062 393 → 394, ep-fieldnotes-073 404 → 405).
- **The family's records** are private by the reviewer's rule (2026-12-12).
- **Names.** Real artist and host names are kept, as public credits (allowed on 2026-12-12); the family's names are written for Tidepool.
- **Show and episode text.** A real show's description and its episodes' notes are the feed's own text under the feed's licence (text policy `licensed`): NASA's three feeds are works of NASA, public domain in the United States; Hacker Public Radio's text is CC BY-SA 4.0, credited to each episode's host, and stays CC BY-SA 4.0 after it is shortened. It is stored as plain text: HTML removed, every sentence holding a link, e-mail address (also "name at host dot com"), social handle or phone number left out whole, and the text cut at a sentence end at 600 characters; an item with no text left has no notes (13 of Hacker Public Radio's, whose text is only links). Real episodes carry no chapters; the synthetic shows keep written notes and chapters.
- **Coverage.** The full-window coverage and loading evidence is the coverage report (`docs/validation/tidepool/coverage.json`).

## The labels of the real-data check are stricter

`labels.json`, `real-data.json` and `real-data-report.md` (also `.html`) are the files of the `env-real-data` skill. Their labels count a record as mixed as soon as Tidepool computed or set any field in it, also a file size or the point where an episode counts as played. The table above and `docs/validation/tidepool/coverage.json` do not count such computed fields for tracks and for Hacker Public Radio's episodes. Each label in `labels.json` names its fields.

| Record kind | Real / mixed / synthetic, table above | Real / mixed / synthetic, `labels.json` |
| --- | --- | --- |
| tracks | 219 / 1206 / 0 | 0 / 1425 / 0 |
| episodes | 508 / 144 / 134 | 0 / 652 / 134 |
| **All records** | 1331 / 1350 / 1702 | 604 / 2077 / 1702 |

Real or mixed together is the same, 61.2%. Real only is 30.4% by the table above and 13.8% by the stricter rule. `labels.json` has 4382 labels for 4383 records: records without an ID are keyed by their time, and one play and one save share theirs (both synthetic).

**The check fails**, with 8 lines, by default and with `--dataset data/evaluation/dataset.json`:

- **Artists, albums, tracks and shows have no count from the product (4 lines).** None is published where a signed-out visitor can read it, so none is given.
- **Plans have no source and no collection statistics (2 lines).** The real products publish their plans; the three here are Tidepool's own, for the reason above.
- **Three pictures that put a source page beside the stored record are not made (2 lines):** two albums and one track.

It also advises that shows are 50% real, that episodes are below 80% in five months and that plans are 0%. Nothing was relabelled to pass.
