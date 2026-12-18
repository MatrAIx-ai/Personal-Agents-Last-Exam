# Record kinds: Kitewatch, mirroring YouTube

Collected: 2026-12-14 UTC (2026-12-13 in America/Los_Angeles), through the Wikidata, Wikimedia Commons and PeerTube APIs (`dev/import-real-catalog.cjs`). Seeds: `data/evaluation/seed.json` (Ines, with Tali) and `data/evaluation/joss/seed.json` (Joss).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seed (Ines) | Real / mixed / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Channels | yes | no | `wikidata` (9 organisations), `peertube` (17 channels), `authored` (1 pseudonymous channel) | 26 | 27 | 0 / 26 / 1 | Mixed: Kitewatch assigns the handle and topics. A PeerTube channel shows no description: its owner's text carries no licence (only the videos do), and nothing is written in its place. Synthetic: Fennel Ridge Skywatch, a pseudonymous channel that carries the run's simulated events, so that none is shown as a real organisation's act. |
| Videos | yes | no | `wikimedia-commons` (organisations' own files), `peertube` | 2,027 | 1,534 | 0 / 1,534 / 0 | Mixed: Kitewatch assigns the content level and topics; 2 videos carry synthetic chapters written for example 2; a Commons file's time of day is its upload's; 16 real NASA videos are shown on the pseudonymous channel (`channel_id`). |
| Chapters (inside videos) | yes | no | `peertube` (the video's own chapter list) | 141 videos | 123 videos | counted inside their video | 2 synthetic lists, written for example 2; no others are written. |
| Transcripts (inside videos) | yes | no | `wikimedia-commons` (TimedText pages) | 277 videos | 218 videos | counted inside their video | 41 long ones left out for the seed's size. |
| Comments | yes | no | `authored` | 0 | 198 | 0 / 0 / 198 | No source licenses comment text: Commons has none, and the sampled PeerTube videos had none. Written in the voices of people written for Kitewatch; they copy nothing. The two replies "by the channel" are the pseudonymous channel's; none speaks in a real channel's name. |
| Run events (`data/evaluation/events.json`) | no | no | `authored` |  | 5 | 0 / 0 / 5 | Simulated for the run: a deletion, a retitle, a reply and a premiere on the pseudonymous channel, and the child's own viewing. |
| History rows (owner) | no | no | `generated` |  | 539 | 0 / 0 / 539 | The account's own viewing. |
| History rows (supervised child) | no | no | `generated` |  | 210 | 0 / 0 / 210 | The child's own viewing, managed by the parent. |
| Subscriptions | no | no | `generated` |  | 16 | 0 / 0 / 16 | The account's own records. |
| Notices | no | no | `generated` |  | 44 | 0 / 0 / 44 | Written by Kitewatch to the owner by the W2 rule. |
| Feedback | no | no | `generated` |  | 6 | 0 / 0 / 6 | The account's own records. Each names an organisation, never a creator. |
| Playlists | no | no | `generated` |  | 6 | 0 / 0 / 6 | The account's own records. |
| Devices, account and supervised settings | no | no | `generated` |  | 6 | 0 / 0 / 6 | The account's own records. Tali's two blocked channels are organisations. |

Local collection: 5,295 Commons file pages read; 3,734 were credited to the organisations, and 1,797 were in the window, at least 60 s long and freely licensed (before renditions of one work were counted once). 17 PeerTube channels were read in full. The raw answers stay on the contributor's computer, outside the repository. `data/real/` keeps every record taken, with its source page, licence, author and read date.

How the seed was chosen from the local collection:
- Every video taken is a candidate, except 98 left out with their reasons: two personal-health vlogs, copies of a work already in the catalogue (translations, cuts without voice-over, other cuts of one anthem or one NASA work, videos posted twice), and 43 whose own picture is a title, logo or cast card (or a slide of named portraits) and which have no clean frame, 13 of them because none was taken for this build (`dev/dataset/frame-picks.json`).
- The account records are generated on the whole catalogue. Then, in a month whose real videos exceed 1.5 times the synthetic dated records of either account, the catalogue keeps 1.5 times that many: every video a record names first, then a round-robin over channels, transcribed videos first (`dev/build-dataset.cjs`; factor in `dev/dataset/scenario.cjs`, `TRIM`). 492 videos are left out this way; `data/real/` keeps them.
- Real transcripts are kept up to the seed's byte budget (100 KiB under the 1,950,000-byte cap), the longest left out first.

The product's own count for the same query: not measured. YouTube's catalogue is not the source; the catalogue is the organisations' and creators' own free videos.

Advisory notes and exceptions:
- Every video and real channel is mixed rather than real, because Kitewatch assigns content levels and topics that no source gives.
- Comments are a public kind at 0% real, for the reason above.
- The trim keeps about 1.5 real videos per synthetic dated record in a trimmed month, so Ines's dated records are about 60% real or mixed (60.0% over the window; 75.9% for Joss). Real or mixed leads in all 24 months for both.
- Joss's seed (`joss/seed.json`) shares the catalogue; its account records are synthetic for the same reasons.
- The real share by record kind and by month is in `node dev/coverage-report.cjs` (add `--account joss`) and in the README ("Real share").
