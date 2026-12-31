# Record kinds: Tallyhorn, mirroring ESPN, the NBA app and ESPN Fantasy

Collected: 2026-12-12 UTC, from the balldontlie NBA API, Wikidata, English Wikipedia and news pages; and 2026-12-30 UTC, from Wikidata and English Wikipedia, for the arenas that are no team's home, the 16 games played there and the NBA Cup championship of 2024. Seed: `data/evaluation/seed.json` (Ines's account; clock 2026-11-30 12:00 Pacific). The second account's seed, `data/evaluation/noa/seed.json`, holds the same league records. The sources are declared in `data/evaluation/dataset.json`.
Window: 2025-01-01 to 2026-12-31. Counting timezone: America/Los_Angeles.

| Record kind | Public? | Time-sensitive? | Source IDs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic or mixed |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| Games | yes | no | `balldontlie`; `game-locations` for the arena of 16 | 3,237 | 3,146 | 0 / 3,146 / 0 / 0 | Real: date, tip-off, teams, final score and end-of-quarter scores, and the arena of the 16 games played away from the home team's arena. Invented: the minutes of the start, score and final updates (2,937 games played by the clock); the box scores and one late fourth-quarter score with its clock (296 games of 2026-27); the channels that carry the game (all but 36 games, whose national network is as published); one change of broadcast. |
| Teams | yes | no | `balldontlie` | 89 | 30 | 0 / 30 / 0 / 0 | Mixed: the broadcast region is assigned by hand. |
| Seasons | yes | no | `balldontlie` | 5 | 5 | 0 / 5 / 0 / 0 | Mixed: the source marks each game with its season and whether it is a playoff game, but has no season record. The start and end dates are computed from its game list; the end of the 2026-27 regular season comes from the published schedule. |
| Arenas | yes | no | `wikidata` (30 home arenas), `wikidata-other-arenas` (6) | 6 (the 30 not kept) | 36 | 0 / 36 / 0 / 0 | Mixed: the city was written by hand. The name is Wikidata's. |
| League calendar | yes | no | `wikipedia` (47), `news-reports` (7) | 1 (the other 53 not kept) | 54 | 54 / 0 / 0 / 0 | |
| Channels | yes | no | `wikipedia` (5 national partners), `authored` | not kept | 36 | 5 / 0 / 0 / 31 | 30 regional channels and the league pass are invented: no source that may be reused gives carriage by region. |
| Broadcast regions | yes | no | `authored` | 0 | 30 | 0 / 0 / 0 / 30 | Drawn up from real metropolitan areas, for the same reason. |
| Services | yes | no | `authored` | 0 | 6 | 0 / 0 / 0 / 6 | The same reason. |
| Players | yes | no | `authored`, `generated` | 0 | 390 | 0 / 0 / 0 / 390 | The source has no current rosters, box scores or injuries on its free tier, and made-up statistics must not be attributed to real people. None shares a name with the 7,513 real players the source lists. |
| Injury updates (not read by the check, see below) | yes | no | `authored`, `generated` | 0 | 1,610 | 0 / 0 / 0 / 1,610 | They concern the invented players. |
| Alert rules | no | no | `generated` | | 3 | 0 / 0 / 0 / 3 | The account's own records. |
| Notices | no | no | `generated` | | 209 | 0 / 0 / 0 / 209 | Written by Tallyhorn to the account. |
| Fantasy league: teams, lineup saves, waiver claims, trade offers | no | no | `authored`, `generated` | | 8, 49, 28, 11 | 0 / 0 / 0 / 96 | The account's private league, built on the invented players. |
| Fantasy league: matchups, weekly results, roster moves, waiver runs (not read by the check) | no | no | `authored`, `generated` | | 100, 200, 156, 6 | 0 / 0 / 0 / 462 | The same reason. |
| Seen marks, spoiler switches, account (not read by the check) | no | no | `generated` | | 150, 5, 1 | 0 / 0 / 0 / 156 | The account's own records. |

**Games by month** (home-arena date; every one mixed): 2024-10 71, 2024-11 222, 2024-12 191, 2025-01 227, 2025-02 176, 2025-03 238, 2025-04 149, 2025-05 39, 2025-06 7, 2025-10 80, 2025-11 219, 2025-12 197, 2026-01 233, 2026-02 166, 2026-03 239, 2026-04 144, 2026-05 38, 2026-06 5, 2026-10 88, 2026-11 215, 2026-12 202. The check shows games in one row, because their date is nested in the record.

**Played or scheduled.** 2,937 games were played by the seed's clock and carry their real final score. 59 more were played by the day of collection, but the seed shows them as scheduled, because its clock is earlier; `data/evaluation/league-events.json` has the results of 48 of them. The last 150 had not been played when collected: their date, tip-off and teams are the published schedule, and their labels say so.

**Local collection.** The five seasons are the season and playoff groups found in the game files, not separate records. The API's answers are kept as five files: four game lists and the team list. The pages read on 2026-12-30 are kept too: the six arena items, the article on the 2024 NBA Cup and the season articles that place the 16 games (two per game, listed in each label under `also`). The counts by month, sizes and hashes are in `real-data.json`; the season articles are not counted there, because no record is made from them alone. The API's files carry no time of their own, so the times in the labels are the files' last-modified times. The answer for the 30 home arenas from Wikidata and the pages read by hand for the other 53 calendar dates and the 5 national partners were not saved. Those 88 records name their source page or item, or `dataset.json`'s source for the five partners, but have no page hash, and the check reports that.

**Reproducibility.** With network access blocked, the game importer and both generators rebuild the package's data, both accounts included, from the kept files byte for byte. The list of home arenas cannot be rebuilt that way: its answer was not kept. `dev/import-venues.cjs` now saves the answer, for a later run.

**How the seed was chosen from the local collection.** Nothing was sampled. The seed holds every NBA game the source lists from 2024-10-22 to 2026-12-31, except the three NBA Cup championships, which count neither in the standings nor in the playoffs; the 30 teams that play in them; and the seasons they belong to. April 2027 (88 games) was read only for the last day of the regular season.

**The product's own count for the same query:** not measured. The league's schedule is complete, so no kind is declared as a catalogue picked from a larger one.

**Advisory notes and exceptions.**
- Players, regions, services and most channels are public kinds with no real record, for the reasons above.
- The seed stores injury updates as arrays, which the check cannot read. They are counted here instead: 1,610, all synthetic. They are the largest synthetic public kind.
- Every game names the arena it was played in: the home team's, except for 16 games. The game API gives no arena, so all 3,146 games were compared with the game logs in both teams' Wikipedia season articles.
- `node dev/coverage-report.cjs` and the README count teams and arenas as real. Here they are mixed, because the broadcast region and the city were written by hand; seasons are mixed because their dates are computed. Real and mixed together come to the same.
- Coverage of the full window, by month and source, is in `node dev/coverage-report.cjs`.

## What the check reports

`real-data-report.md` (and `.html`) is the full output of the `env-real-data` skill's `check_real_data.py` from `main` at `43bb3f3a`, run with `--dataset data/evaluation/dataset.json`. **The check fails, with 15 lines.** Nothing was relabelled and no limit was changed to pass it.

| Failing lines | Why they stay |
| --- | --- |
| arenas, calendar dates, national channels: 30, 53 and 5 records without a page hash (3) | The pages of 2026-12-12 were not saved. A hash would need a new collection, with a new date. |
| arenas and calendar dates: fewer records collected locally than in the seed (2) | The same: only the 6 arenas and the 1 date of 2026-12-30 have saved pages. That is also why the report shows 600% and 5,400% as their share. |
| channels, regions, services, players: no collection date and no local statistics (8) | Regions, services and players are written for Tallyhorn. The five real channels have no saved page. |
| games: 3 drawn examples without a side-by-side picture (1) | Not made. Each needs its source page opened beside the App. |
| leak scan: 1 phone number (1) | Not a phone number: it is part of a notice's ID, `nt-9e9576248024`, made from a hash. |

Without `--dataset`, the check reads `contribution/dataset.json`. That file describes the small test seeds, which hold none of the 16 games, so it does not declare the two sources of 2026-12-30. The check then prints three more lines, all about the six arenas' source.

The second account's seed has no manifest of its own: its league records are the same, and its other records are synthetic.
