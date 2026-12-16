# Record kinds: Tidepool Audio, mirroring Spotify, Apple Podcasts and Pocket Casts

Collected: 2026-12-14 (MusicBrainz, Wikidata, and the public feeds of NASA's three podcasts and Hacker Public Radio), by `dev/import-real-catalog.cjs`; the parsed snapshot is `data/real/`, and the raw answers stay on the contributor's machine. Seed: `data/evaluation/seed.json` (the fixture `fixtures/minimal.json` and `examples/task-data/seed.json` hold the parts' subset).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles. `node dev/coverage-report.cjs --record-kinds` writes this file; `node dev/coverage-report.cjs` gives the same figures month by month.

Labels: **real**, every stored fact from a public source (derived fields, such as a track's file size or an episode's played marker, follow Tidepool's own rules); **mixed**, a real record with an unsourced part that describes the work, its field named; **synthetic**, written for this package. No record is `filled`. An episode item with no explicit flag takes its channel's `itunes:explicit`, as the podcast feed rules apply it, so that flag is the feed's statement and the episode stays real.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected (snapshot) | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| artists | yes | no | `musicbrainz`, `wikidata` | 1098 | 937 | 937 / 0 / 0 / 0 |  |
| albums (albums, EPs, singles) | yes | no | `musicbrainz` | 1219 | 1057 | 1057 / 0 / 0 / 0 |  |
| tracks | yes | no | `musicbrainz` | 4367 | 3670 | 309 / 3361 / 0 / 0 | mixed: MusicBrainz has no explicit flag for these recordings and their release has no clean twin, so the flag is unsourced (tr-saltline-14, which the story needs explicit with no clean version, carries a flag set by Tidepool) |
| shows | yes | no | `nasa-podcasts`, `hacker-public-radio`; synthetic: `authored` | 4 | 8 | 4 / 0 / 0 / 4 | No Tier A feed plays this part. Tier A means public domain or CC BY / CC BY-SA: the approved scope uses NASA's three podcasts and Hacker Public Radio, and on 2026-12-14 the feeds read from NOAA, NASA, CDC, NIH, NPS and USGS were too sparse, had stopped in 2025 or are for personal use only. So the show and its episodes stay synthetic. |
| episodes | yes | no | `nasa-podcasts`, `hacker-public-radio`; synthetic: `authored`, `generated` | 676 | 786 | 508 / 144 / 0 / 134 | mixed: NASA's three feeds give each enclosure a length of 0, so the file size is Tidepool's, computed at 16,000 bytes a second of the duration (field `size`); every other field is the feed's; Episodes of the four shows that stay synthetic (see shows). |
| plans | yes (Spotify publishes its plans and prices) | yes (current prices) | `authored` |  | 3 | 0 / 0 / 0 / 3 | Tidepool's own plans and prices (the reviewer allowed either on 2026-12-12); no source gives the 2025-26 price history behind the invoices. |
| members | no | no | `authored`, `generated` |  | 4 | 0 / 0 / 0 / 4 | The family's own records: the family stays private (reviewer, 2026-12-12). |
| invitations | no | no | `authored`, `generated` |  | 1 | 0 / 0 / 0 / 1 | The family's own records: the family stays private. |
| devices | no | no | `authored`, `generated` |  | 8 | 0 / 0 / 0 / 8 | The account's own devices. |
| sessions | no | no | `authored`, `generated` |  | 719 | 0 / 0 / 0 / 719 | The members' own listening; no public source exists. Generated around their routines against the real catalogue. |
| progress | no | no | `authored`, `generated` |  | 241 | 0 / 0 / 0 / 241 | Derived from the sessions by the App's rules. |
| plays | no | no | `authored`, `generated` |  | 141 | 0 / 0 / 0 / 141 | Derived from the sessions by the App's rules. |
| follows | no | no | `authored`, `generated` |  | 9 | 0 / 0 / 0 / 9 | The members' own follows. |
| past_follows | no | no | `authored`, `generated` |  | 3 | 0 / 0 / 0 / 3 | The members' own ended follows. |
| upnext | no | no | `authored`, `generated` |  | 2 | 0 / 0 / 0 / 2 | The members' own queues. |
| downloads | no | no | `authored`, `generated` |  | 111 | 0 / 0 / 0 / 111 | Device state written by the App's rules; the one-minute completion is a stated business rule. |
| library | no | no | `authored`, `generated` |  | 43 | 0 / 0 / 0 / 43 | The members' own saves. |
| playlists | no | no | `authored`, `generated` |  | 6 | 0 / 0 / 0 / 6 | The members' own playlists. |
| notifications | no | no | `authored`, `generated` |  | 239 | 0 / 0 / 0 / 239 | Notices written by the App's rules (new episodes of followed shows, playlist edits, a declined charge). |
| billing (plan changes and payments) | no | no | `authored`, `generated` |  | 26 | 0 / 0 / 0 / 26 | The account's own invoices and plan changes. |
| **All records** |  |  |  |  | 8014 | 2815 / 3505 / 0 / 1694 | 78.9% real or mixed; 35.1% real only |

Dated records (episodes, releases and the family's dated records): 1537 real and 144 mixed of 3031 (50.7% real, 55.5% real or mixed). Real records alone lead in 24 of 24 months; the lowest month is 2025-01 at 1.1 times its synthetic records. `node dev/coverage-report.cjs` gives each record kind month by month.

How the seed was chosen from the collection: the 27 artists sampled on 2026-12-14 (ten play the approved proposal's artist parts), with every 2025-26 release group and each one's latest studio album before 2025; every episode the four feeds list in the window; and, in each month where real dated records fell below 1.1 times the synthetic ones, that many top-up release groups from a MusicBrainz search of the month. The top-up ranks artists by their Wikidata item (a Commons portrait first, then Wikipedia sitelinks) and takes singles first, then albums up to the month's quota while the compact seed stays under 1,900,000 bytes (`data/real/top-up.json`).

The product's own count for the same query: not compared, because neither Spotify nor Apple Podcasts publishes a catalogue count that a signed-out visitor can read.

Advisory notes and exceptions:
- **Plans** stay Tidepool's own: the reviewer allowed either on 2026-12-12, and no source gives the 2025-26 price history behind the invoices.
- **Four shows** (Kettle Theory, Overtime Almanac, Bedtime Bramble, Loud Library) stay synthetic. No Tier A feed plays this part. Tier A means public domain or CC BY / CC BY-SA: the approved scope uses NASA's three podcasts and Hacker Public Radio, and on 2026-12-14 the feeds read from NOAA, NASA, CDC, NIH, NPS and USGS were too sparse, had stopped in 2025 or are for personal use only. So the show and its episodes stay synthetic.
- **The family's records** are private by the reviewer's rule (2026-12-12).
- **Names.** Real artist and host names are kept, as public credits (allowed on 2026-12-12); the family's names are written for Tidepool.
- **Episode text.** Real episodes carry a notes line built from the feed's facts and no chapters (the approved proposal's "chapters and short notes" are not copied from publishers); the synthetic shows keep written notes and chapters.
- **Coverage.** The full-window coverage and loading evidence is the coverage report (`docs/validation/tidepool/coverage.json`).
