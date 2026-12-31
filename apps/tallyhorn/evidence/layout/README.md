# Tallyhorn and ESPN: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill. The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` on `main` `a53babc`. The measurement compares Tallyhorn's business web page with ESPN's pages (public pages captured live, and ESPN Fantasy pages saved by hand while signed in), as the GUI standard asks: `docs/gui-standard.md`, part 3, on `main` `4d815e7`.
- **How it measures:** both sides are opened in a real browser, and the structure the browser laid out is compared: top bar, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review; it is not App acceptance.

**Status: complete.** Every expected pair is scored: 13 at 1360 × 900 and 3 at 390 × 844. The original pages that are not measured are N/A and in neither list, among them NBA League Pass's blackout guide and espn.com's favourites editor, which is shown as a reference picture instead. Each has its reason in [Pairs not measured](#pairs-not-measured-na-with-the-reasons). The page facts of `8307dbc`, measured on 2026-12-29, are the same as the committed ones for all 16 pages.

## Result

**Two pages have changed since this measurement.** On 2026-12-30 Players became one table and Claims gained a list for the player to drop, so `fantasy-players` and `fantasy-claims` look different at 1360 × 900. They were **not measured again**: their scores (0.88 and 0.92), their pictures in the report, and the averages of 0.80 that include them describe the pages before that change. The other 14 measured pages kept their positions and sizes in a comparison made before 16 games got another arena; none of those games is on a measured page.

**Desktop, 1360 × 900: a pass.** All 13 pairs are scored (`complete: true`), with an average of **0.80** against the pass mark of 0.50, and every pair is at or above 0.50. On 2026-12-29 the page facts of `8307dbc` were the same as the committed ones for all 16 pages (What changed in the revision of 2026-12-27, below). On 2026-12-26 no measured page looked different at the dataset clock, so no pair was measured again (What changed in the revision of 2026-12-26, below). On 2026-12-25 the `fantasy-team` pair was measured again, on the page code of `856b2ef`, where every unlocked starter row has Drop: 0.55, as before (What changed in the revision of 2026-12-25, below); every other pair is as measured on 2026-12-24. Tallyhorn's whole side (13 desktop and 3 phone pairs) was measured again on 2026-12-24, on the page code of `d66e870`, where every page shows the account's default picture in the header and the players and fantasy teams show drawings (What changed in the revision of 2026-12-24, below). Before that, six pairs whose pages show the pictures added on 2026-12-22 were measured again that day (What changed in the revision of 2026-12-22, below); the average is unchanged. The Tallyhorn side was measured again on 2026-12-14 on the page code and data of the revision of 2026-12-14 (records as of each game, a standings rail as of the game's day, a full injury report and a Picture credits footer on every page, below); the references are unchanged. Every score is of the screen in the pair's own picture: the injuries pair is now measured at the dataset clock, like the others. Two pairs (desktop `scoreboard` and `player`) are labelled **qualitative** under one rule ([below](#one-rule-for-the-qualitative-label)) and stay in the averages. The real-data revision (2026-12-12) and the picture revision (`912709b`) averaged 0.77, and the package pushed before the first review (`343d097`), measured against the same references, averages 0.61.
- **The 7 public pages** (captured live, signed out, on 2026-12-02) average 0.80, as since 2026-12-14 (`injuries` 0.92 since 2026-12-24; this line gave the picture revision's 0.76 until 2026-12-22); before, 0.63.
- **The 6 ESPN Fantasy pages** (saved by hand, signed in, on 2026-12-03 and, for Recent Activity, 2026-12-05, in an ESPN public league just after its draft) average 0.80 (0.78 until 2026-12-24); before, 0.51.

| Pair | Original page | Tallyhorn route and state | Before (`343d097`) | Picture revision (`912709b`) | Real data (2026-12-12, historical) | Revision of 2026-12-14 | Revision of 2026-12-22 | **Last measured (2026-12-25)** | Label |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| scoreboard | `https://www.espn.com/nba/scoreboard/_/date/20261201`: Tue Dec 1 2026, all games final | `#/scores/2026-11-20`: Fri Nov 20 2026, nine real finals | 0.60 | 0.84 | 0.83 | 0.83 | 0.83 | **0.83** | qualitative |
| game | `https://www.espn.com/nba/boxscore/_/gameId/401910068`: Pacers 124–107 Cavaliers, final, box score | `#/game/g-20261120-ind-cle`: Pacers 119–128 Cavaliers (the real final, the same matchup as ESPN's), box score | 0.56 | 0.79 | 0.79 | 0.79 | 0.79 | **0.79** | – |
| standings | `https://www.espn.com/nba/standings`: 2026-27 | `#/standings`: 2026-27 | 0.90 | 0.90 | 0.90 | 0.90 | 0.90 | **0.90** | – |
| schedule | `https://www.espn.com/nba/team/schedule/_/name/gs`: Golden State Warriors 2026-27 | `#/club/tm-gsw`: Golden State Warriors, record and schedule (the same team as ESPN's), and its injuries rail | 0.66 | 0.61 | 0.61 | 0.85 | 0.85 | **0.85** | – |
| player | `https://www.espn.com/nba/player/_/id/3975/stephen-curry` | `#/player/pl-dario-venn`: season averages, game log (with ESPN's shooting, block, steal and turnover columns, and since 2026-12-22 the opponent club's picture in each row) and injury report | 0.31 | 0.51 | 0.53 | 0.53 | 0.52 | **0.52** | qualitative |
| watch | `https://www.espn.com/where-to-watch/leagues/nba/_/dates/20261202`: Wed Dec 2 2026, before tip-off | `#/watch/2026-12-02`: the day's 11 real games before tip-off | 0.75 | 0.75 | 0.77 | 0.77 | 0.77 | **0.77** | – |
| injuries | `https://www.espn.com/nba/injuries`: league-wide | `#/injuries` at the dataset clock: 59 players on 28 teams (until 2026-12-12 measured in a second run at 2025-12-11, when the dataset held 3 injured players). The before package had no injury page, so its pair is the Dunmore Wrens' team page (`#/club/tm-wrens`) with its Injuries list. | 0.61 | 0.89 | 0.89 | 0.93 | 0.93 | **0.92** | – |
| fantasy-team | ESPN Fantasy's team page (`https://fantasy.espn.com/basketball/team`): a 10-team league's roster after its draft, starters by slot and then the bench, before the season starts on Monday 7 December | `#/team`: the Alder Street Hoopers, week 7 (Nov 30 – Dec 6), starters by slot and then the bench | 0.38 | 0.55 | 0.55 | 0.55 | 0.55 | **0.55** | – |
| fantasy-players | Add Players (`https://fantasy.espn.com/basketball/players/add`): the free agents | `#/players`: the free agents, 1–50 of 294 | 0.47 | 0.85 | 0.85 | 0.85 | 0.85 | **0.88** | – |
| fantasy-claims | Recent Activity (`https://fantasy.espn.com/basketball/recentactivity`): six entries (three waiver adds, two league-setting changes, the draft), saved again on 2026-12-05 | `#/claims`: one pending claim, then the past claims | 0.86 | 0.87 | 0.87 | 0.87 | 0.87 | **0.92** | – |
| fantasy-trade | Propose Trade (`https://fantasy.espn.com/basketball/team/trade`): both rosters, one player chosen on each side (J. Brunson and T. Young), nothing sent | `#/trades`: Propose a trade with Glass Cleaners, both rosters, nothing sent | 0.49 | 0.96 | 0.96 | 0.96 | 0.96 | **0.96** | – |
| fantasy-matchup | The league's Scoreboard (`https://fantasy.espn.com/basketball/league/scoreboard`): week 1's five matchups before the first game, all 0–0 | `#/matchup`: week 7 as it starts, the Alder Street Hoopers against Glass Cleaners, 0.0–0.0 | 0.62 | 0.67 | 0.67 | 0.67 | 0.68 | **0.69** | – |
| fantasy-standings | League Standings (`https://fantasy.espn.com/basketball/league/standings`): 10 teams, all 0–0 | `#/league`: the Mossgate League's 8 teams after week 6, with the waiver order | 0.72 | 0.76 | 0.76 | 0.76 | 0.78 | **0.78** | – |
| **Average** | | | **0.61: pass** | **0.77: pass** | **0.77: pass** | 0.79: pass | 0.79: pass | **0.80: pass** | |

**Phone, 390 × 844: a pass.** All 3 pairs are scored (`complete: true`), with an average of **0.57** (0.58 in the picture revision); the pushed package averages 0.52. The proposal promised phone references; these are the capture list's three phone pages.

| Pair | Original page | Tallyhorn route and state | Before | Real data (2026-12-12, historical) | Revision of 2026-12-14 | Revision of 2026-12-22 | **Last measured (2026-12-25)** | Label |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| scoreboard | as above, at 390 × 844 | as above | 0.49 | 0.48 | 0.48 | 0.48 | **0.48** | – |
| game | as above | as above | 0.72 | 0.87 | 0.87 | 0.87 | **0.87** | – |
| standings | as above | as above | 0.36 | 0.37 | 0.37 | 0.37 | **0.37** | – |
| **Average** | | | **0.52: pass** | **0.57: pass** | 0.57: pass | 0.57: pass | **0.57: pass** | |

**What changed in the revision of 2026-12-27** (player pages without a fantasy team, reasons on Where to watch, figures on one line, and choices kept through a refused save):
- **Page changes:** the status line grows with its text, figures in number cells stay on one line, and the bar for the day on Scores can show a Go button. These apply on measured pages too, but none of them changes a measured page's facts.
- **How it was checked:** the skill's own page facts (the script in `layout_facts.py` at upstream `main` `43bb3f3a`, read unmodified) were taken on 2026-12-29 in Google Chrome through the Node Playwright 1.56.1, on exact copies (`git archive`) of `1d2dab9` (code hash `798e0bf1…`) and `8307dbc` (`6d0c6b20…`), for all 13 desktop and 3 phone pages at the dataset clock. They are the same on all 16, and the same as the committed `candidate.json` and `candidate.phone.json`.
- **Scores:** they come from these facts, so they hold: desktop 0.80 and phone 0.57. The four `layout_compare.py` commands run again on the committed facts give the four `layout-compare*.txt` files byte for byte.

**What changed in the revision of 2026-12-26** (a Move between starting slots, records of one clock time in the order made, trade limits named, choices kept, and locked slots left out):
- **Page changes:** none in the measured states. A Move now empties the old slot and leaves out a slot held by a locked starter, but in the measured state of `fantasy-team` (week 7 at the dataset clock) nobody is locked, so the rows and Move lists are as before. The trade sentences and the kept choices appear only after a control is used, and the tie order matters only for records of one clock time, which the dataset does not have. My Team rows, Players rows and the trade form gained keys that are not drawn.
- **Scores:** not measured again; every pair as measured on 2026-12-25 and 2026-12-24. Desktop 0.80 and phone 0.57, as before; the same six desktop pairs are flagged.

**What changed in the revision of 2026-12-25** (Drop on starters, one lineup save per instant, and the wording of past trade offers):
- **Page changes:** on My Team every rostered player but a locked starter has Drop, so in the measured state (week 7 at the dataset clock, nobody locked) the seven starter rows gain a Drop button beside Move, as the five bench rows had. On Trades, a decided offer shows the time it was decided instead of "Expires …", and another team's decided offer says "offered"; in the measured state of `fantasy-trade` those cards are inside the closed Past offers section. No other page changed.
- **Scores:** `fantasy-team` stays at 0.55 (similarity 0.537 → 0.536): its content width is 1,171 px against ESPN's 1,133 (1,107 before, agreement 98% → 97%), as the Drop buttons on the starter rows reach further right; row height (51 px) and cells per row (8) are as before. `fantasy-trade` was measured again as a check, and its facts are unchanged. Desktop 0.80 and phone 0.57, as before; the same six desktop pairs are flagged.
- **Measured:** 2026-12-25 at 05:59 UTC, `measure.py app … --only fantasy-team`, on a Host started from a clean `git archive` of the code commit `856b2ef`, in the evaluation dataset at its clock, with the same tool and settings as on 2026-12-24 (the skill's scripts at upstream `main` `a5d737b5`, unmodified; Python 3.13, Playwright 1.56.0, installed Google Chrome 159.0.8154.113). The new picture was stored under the pair's existing name by `capture/slim.sh` and `capture/finish.py`, and the desktop report was built again; `candidate.json` changed only in that pair's two content-width values, and `layout-compare.txt` only in its similarity and content-width lines.

**What changed in the revision of 2026-12-24** (pictures for players, the account and fantasy teams):
- **Page changes:** every player and the account show one default picture, a silhouette drawing, where they showed initials, and each fantasy team its own drawing (Twemoji on Wikimedia Commons, CC BY 4.0). The header's account picture and the footer's words change every page; offer cards show the drops, which no measured state holds.
- **Scores:** `fantasy-claims` 0.87 → 0.92 (cells per row 5 → 4, as the initials no longer count as a cell, and content starts at 107 px against ESPN's 93, 75 before); `fantasy-players` 0.85 → 0.88 (content starts at 99 px against ESPN's 142, 71 before); `fantasy-matchup` 0.68 → 0.69 (content edge 76 → 79 px); `injuries` 0.93 → 0.92 (content edge 84 → 79 px, width 1,082 → 1,121 px against ESPN's 982); `fantasy-standings` stays at 0.78 (similarity 0.759 → 0.756, content edge 68 → 65 px). The other eight desktop pairs measured the same facts. Phone: every score as before; each page is 37 or 38 px taller, from the footer's longer words. Desktop 0.80 (0.79 before) and phone 0.57.
- **Flags:** six desktop pairs are flagged, as before; `fantasy-players` is now more alike ESPN's team page (0.90) than the trade page it was flagged with before ([below](#reading-the-pairs)).
- **Measured:** 2026-12-24 between 16:56 and 16:58 UTC, all 13 desktop and 3 phone pairs in one run of the evaluation dataset at its clock, on a Host started from a clean clone of the code commit `d66e870`, with the same tool and settings as before (`measure.py app`, unmodified; the skill's scripts at upstream `main` `a5d737b5`, unchanged since `a53babc`; Python 3.13.18, Playwright 1.56.0, installed Google Chrome 159.0.8154.113, Node v22.23.5). Every page changed, so every Tallyhorn picture was stored again under its name by `capture/slim.sh` and `capture/finish.py`; the references and the before facts are unchanged, the two before comparisons reproduce byte for byte, and `layout-compare.txt`, `layout-compare.phone.txt` and both reports were made again with the commands below.

**What changed in the revision of 2026-12-22** (pictures where ESPN shows them):
- **Page changes:** a game page's Game information shows the photograph of its home arena when the game is played there, as ESPN's Game Information does (none for a game moved to another arena); each row of a player's game log shows the opponent club's picture (22 px); every fantasy team shows its initials on its own colour beside its name (the matchup, the league table and waiver order, the My Team header, the trade sides and offers, and a rostered player's team on Players).
- **Scores:** `fantasy-matchup` 0.67 → 0.68 and `fantasy-standings` 0.76 → 0.78: with the tiles, the standings rows are 37 px tall against ESPN's 36 (33 before), and both pages' content starts a few pixels further right. `player` 0.53 → 0.52: the game-log rows are 35 px tall (33 before) against ESPN's 268 px news cards. `game` stays at 0.79 (similarity 0.770 → 0.764): its picture share now agrees 97% (3% against ESPN's 4%; it was 1%), and its Game information card, 318 px tall with the photograph against ESPN's 104 px cards, agrees 33% on card height. `fantasy-team` and `fantasy-trade` changed only in page height, which no score uses. Phone `game` stays at 0.87: only its page height changed, as the photograph is below the first 2400 px, where the skill counts pictures. Desktop 0.79 and phone 0.57, as before.
- **Flags:** `game` is no longer flagged as more alike ESPN's schedule page; six desktop pairs are flagged ([below](#reading-the-pairs)).
- **Measured:** 2026-12-22 between 06:05 and 06:08 UTC, all 13 desktop and 3 phone pairs in one run of the evaluation dataset at its clock, on the page code of `7c0af8c`, which the code commit `6c83a21` keeps unchanged (it changes only the browser test), with the same tool and settings as on 2026-12-14 (`measure.py app`, unmodified; Python 3.13.18, Playwright 1.56.0, installed Google Chrome 159.0.8154.113, Node v22.23.5). The seven pairs whose facts changed (desktop `game`, `player`, `fantasy-team`, `fantasy-trade`, `fantasy-matchup` and `fantasy-standings`, and phone `game`) were written to `candidate.json` and `candidate.phone.json` with their new pictures, which `capture/slim.sh` and `capture/finish.py` then stored as before; the other nine pairs measured the same facts and keep their stored pictures. The references and the before facts are unchanged, and `layout-compare.txt`, `layout-compare.phone.txt` and both reports were made again with the commands below.

**What changed in the revision of 2026-12-14** (the re-review of 2026-12-14 and the rules now applied to every PR):
- **Page changes:** each game on Scores and the game page shows both teams' records as of that game (`team_records` of `tallyhorn.games.list` and `tallyhorn.games.get`), and the game page's standings rail shows the table as of a final's day, from `tallyhorn.league.get` with `as_of` ("Standings as of Nov 20, 2026 (ET)" on the measured game page, naming the league's zone; "Standings now" for a game not yet final); Scores and Where to watch name the account's zone as "Pacific Time (Los Angeles)", not "America/Los Angeles"; on a phone a record no longer breaks across lines beside a long team name; a footer under every page links Picture credits at every width; the Injuries page reads the whole report in one `tallyhorn.players.search` call.
- **Data:** the dataset holds a full injury report (59 players on 28 teams at its clock; the package README, Evaluation dataset), so **the injuries pair is measured at the dataset clock**, like the other pairs. Its score, 0.93, is the score of that screen. The 0.89 of the earlier rounds was of a run at 11 December 2025, when the dataset held three injured players, and is historical.
- **Scores:** `injuries` 0.89 → 0.93 (the page now holds 28 team blocks: rows 267 px tall against ESPN's 257, and the page 6,948 px tall); `schedule` 0.61 → 0.85 (Golden State now lists injured players, and the team page's rail of their reports is read as a column of cards, 274 × 148 px against ESPN's news cards of 276 × 122); every other pair is as on 2026-12-12 to two decimals (`player` 0.53: Dario Venn has no injury update at the clock, as before; the first package of this revision, `0c07e5f`, gave him nine and measured 0.55). The footer adds 59 px to each page's height; the skill leaves a page's footer out of every other fact. Desktop 0.79 (0.77 before) and phone 0.57, as before.
- **Labels:** `scoreboard` and `player` (desktop) are qualitative under one rule ([below](#one-rule-for-the-qualitative-label)). The first package of this revision (`0c07e5f`) also labelled phone `game` qualitative; its pictures show that ESPN's counted picture there is the arena photograph under Game Information, which Tallyhorn shows too, so that pair is layout like the others and is no longer labelled.
- **Measured:** 2026-12-14 between 09:15 and 09:18 UTC, all 13 desktop and 3 phone pairs in one run of the evaluation dataset at its clock, on the page code of the revision; then, after the injury report was rebuilt as spells with fewer records (the package README, Evaluation dataset), the nine pairs whose page text changed were measured again between 10:33 and 10:35 UTC with `measure.py --only` (desktop `game`, `schedule`, `player`, `injuries`, `fantasy-team`, `fantasy-players`, `fantasy-trade` and `fantasy-standings`, and phone `game`). The other seven pages (desktop `scoreboard`, `standings`, `watch`, `fantasy-claims`, `fantasy-matchup`, and phone `scoreboard` and `standings`) show the same text on both datasets, compared page by page in Chrome, and keep the 09:15 measurement. Python 3.13.18, Playwright 1.56.0 and installed Google Chrome 158.0.8127.108, the Host of `main` `a53babc` merged into the branch, Node v22.23.5. The references and the before facts are unchanged, and the two before comparisons reproduce byte for byte. After the rail change and the phone records' `white-space: nowrap`, the four pairs whose pages change were measured a third time, between 13:21 and 13:23 UTC on 2026-12-14 with `measure.py --only`: desktop `game` and `scoreboard`, and phone `scoreboard` and `game` (only the two game pages' text changed, compared page by page in Chrome on the old and new code). Every score is unchanged to two decimals, and all four `layout-compare*.txt` files are byte-identical to the 10:35 ones; the desktop game page is 19 px shorter (1,839 px), and two pictures changed, desktop `game` (its rail) and phone `scoreboard` (records on one line). The desktop `scoreboard` picture is byte-identical; the phone `game` page's rail lies below its 2,400 px capture. The next change, counting the rail's day in the league's time zone, changes no measured page: all 13 routes at both sizes show the same text on the old and new code (compared in Chrome), as Ines's Pacific day and the league's day agree for every game, so no pair was measured again. The last page changes, the rail title's "(ET)" and the zone named as "Pacific Time (Los Angeles)" on Scores and Where to watch, change the text of five measured pages, and those five pairs were measured a fourth time, between 16:04 and 16:06 UTC on 2026-12-14 with `measure.py --only`: desktop `scoreboard`, `game` and `watch`, and phone `scoreboard` and `game`. Every fact is unchanged, so every score is unchanged and all four `layout-compare*.txt` files are byte-identical to the earlier ones. Four pictures changed in place (desktop `scoreboard`, `game` and `watch`, and phone `scoreboard`); the phone `game` picture is byte-identical, as its rail lies below its 2,400 px capture. On 2026-12-16 all 16 routes were measured again on the page code of `1926bc1` (after that day's audits), at the dataset clock, into a scratch copy with `measure.py app` (Python 3.13.18, Playwright 1.56.0, Google Chrome 159.0.8154.107): every fact is unchanged, field for field, so the committed facts, pictures and reports stand. On 2026-12-18 the same 16 routes were measured again on the page code of `298b505`, whose pages draw their side parts after their own content: every fact is unchanged again.

### One rule for the qualitative label

The rule Wirewalk (#209) uses: a pair is labelled **qualitative** when its two sides show different data and that difference, not the layout, explains its lowest-agreeing scored rows. A qualitative pair stays in the average, with its label. Tallyhorn's players, box scores, injuries and fantasy league are synthetic, and its league is the real NBA's; ESPN's pages show real players with their photographs, news and highlight videos, and on the ESPN Fantasy pages a different league in another week. How the rule is read here: content Tallyhorn has no source for (video, news, photographs of real players) is a difference of data; a module that Tallyhorn could fill from its own records but lays out differently, or not at all (a season series, a wider table, a rail of cards), is a difference of layout. Applied to all 16 pairs, with the rows of [`layout-compare.txt`](layout-compare.txt) and [`layout-compare.phone.txt`](layout-compare.phone.txt):

| Pair | Lowest-agreeing rows | What explains them | Label |
| --- | --- | --- | --- |
| scoreboard (desktop) | picture share 0% (none against 14%) | ESPN's scoreboard carries a highlight video and the top performers' headshots for each real game; Tallyhorn has no video and no player photographs, as its players are synthetic. The structure rows agree at 72% or more | qualitative |
| game (desktop) | card height 33%, cards across 50%, card width 51% | ESPN's two-across 152 × 104 px cards of the season series, which Tallyhorn could show from its own games, against its 300 px rail cards, among them Game information with the home arena's photograph (318 px tall): modules, so layout | – |
| standings (desktop) | content start 52%, card height 73% | where the table starts under ESPN's second navigation bar, and the rail cards | – |
| schedule (desktop) | picture share 0% (0% against none: both pages have no picture the skill counts), content width 66% | the tool's reading of two pages without counted pictures, and ESPN's 801 px schedule column against Tallyhorn's full-width schedule | – |
| player (desktop) | cards 0% (ESPN's 300 × 270 video card), list row height 13% (ESPN's 268 px news cards) | ESPN's Latest Videos and Latest News about a real player (Stephen Curry); Tallyhorn's player is synthetic and has neither | qualitative |
| watch (desktop) | content start 42%, list row height 59% | ESPN's centred column and its 180 px rows | – |
| injuries (desktop) | cells per row 71%, card height 72% | Tallyhorn's report has an Updated column (7 cells against 5), and the rail cards | – |
| fantasy-team | columns 0%, row width 45% | ESPN's roster as tables side by side against one full-width table | – |
| fantasy-players | content start 50%, cells per row 60% | where the table starts, and ESPN's extra columns | – |
| fantasy-claims | top bar 71% | Tallyhorn's header and section tabs (124 px against 88) | – |
| fantasy-trade | top bar 71% | as above | – |
| fantasy-matchup | list row height 34%, content start 55% | ESPN's scoreboard of five 122 px matchup boxes against Tallyhorn's one matchup with 41 px lineup rows: a different page design | – |
| fantasy-standings | cells per row 50%, row width 70% | ESPN's 8-column table against Tallyhorn's 4 columns beside the waiver order | – |
| scoreboard (phone) | cards 0% | Tallyhorn's kept rail of favourite teams, read as a card grid | – |
| game (phone) | picture share 46% (3% against 9%) | ESPN's one counted picture is the arena photograph under Game Information; Tallyhorn shows its clubs' arena photographs too, smaller (104 px), and since 2026-12-22 the home arena's photograph under Game information, which on a phone is below the first 2400 px, where the skill counts pictures. A picture of the same kind at another size: layout | – |
| standings (phone) | cards 0% | the kept rail, as on the phone scoreboard | – |

So **two pairs are qualitative**: their lowest rows compare ESPN's media about real players and games with Tallyhorn's synthetic players, who have none, and their scores compare the laid-out structure only. The other fourteen are scored as layout: their lowest rows come from the page designs. The pass mark, the "pass" and the averages are the tool's output, reported as it gives them.

**What changed in the real-data revision (2026-12-12), historical:**
- **Data:** the league, its 30 teams, arenas, seasons, schedule and scores are the real NBA's (the package README, Evaluation dataset); the club pictures are Commons photographs of the 30 home arenas. The routes follow: the box score is the real Pacers at Cavaliers final of 20 November (ESPN's reference is the same matchup), the team page is the Golden State Warriors' (ESPN's reference team), and Where to Watch on 2 December lists the day's 11 real games.
- **Page changes:** a Calendar section (15 section tabs; their padding went from 10 to 8 px so that all 15 fit at 1360 px, as the 14 did); the player's game log gained ESPN's FG, 3PT, FT, BLK, STL and TO columns (13 cells a row, as ESPN's); a finished game's Where to watch says the game has ended instead of "None of your services can show this game"; the tab title names the page; a playoff game's rail shows its regular season's standings; the standings rail keeps each record on one line; Where to watch reads the whole day in one call.
- **`player` (0.51 → 0.53):** measured on the real data first, the pair scored 0.49: Dario Venn has now played 20 games, so his game log fills most of the text and the content width (the 95th percentile of the text's right edges) fell from 1032 to 805 px. With the game log's full columns, cells per row agree at 100% and the pair scores 0.53.
- **`injuries`:** the dataset never holds more than three injured players at once; in the 2026-27 season at most two. With two teams' blocks there is no list of three rows to compare, and the pair scored 0.67, so it is measured at 11 December 2025, when three players on three teams are out (0.89, as before). Since this revision the season shown follows the clock, so that run's rail and scores show the 2025-26 season in progress (the Trail Blazers 9-15), not the next one.
- **Measured:** 2026-12-12 between about 12:55 and 13:10 UTC, on the page code of this revision (it changed afterwards only where no pair looks: a past date's records on Scores, the note before the fantasy season, the message for an empty trade offer, the title of a not-found record, and the box-score notes for seasons before 2026-27), with Python 3.13.18, Playwright 1.56.0 and installed Google Chrome 158.0.8127.108, the Host of `main` `a53babc` merged into the branch, Node v22.23.5. The references and the before facts are unchanged.

**What changed in the picture revision (2026-12-05):**
- **Pictures:** each club's picture is a Wikimedia Commons photograph of what it is named after; players and people show initials. A player's page shows the club's photograph large, so the `player` pair keeps a picture (0.51; it measured 0.44 without one).
- **Fantasy pages:** no scores strip above them, as ESPN Fantasy has none (the top bar is 124 px, against ESPN's 88 and 203 before). Add Players became two tables side by side with 48 px rows, as ESPN's is: `fantasy-players` 0.45 to 0.85. (Since 2026-12-30 it is one table, not measured again.)
- **`fantasy-claims` (0.43 → 0.87):** ESPN's Recent Activity page had been saved with a single entry, so it had no list rows to compare. The contributor saved it again on 2026-12-05 with six entries; the new reference has list rows 1196 px wide and 45 px high, and Tallyhorn's Claims rows (1218 px, 49 px) agree with them at 98% and 92%. Two cells of the new picture that showed other managers' team names inside the page's text were blurred by hand before it was stored (the capture script blurs names that are links or labels, not names inside a sentence). The saved page itself stays outside the repository.
- **Phone:** the three phone pairs are unchanged (0.87, 0.49, 0.37; average 0.58). Scoreboard and standings were already below 0.50 as pairs in the last round; the review of 2026-12-05 did not name them, and the phone rail's reason above still stands.
- **Measured:** 2026-12-05 at about 03:10Z, on the package of `b254dd6`; since then the page's code differs only in the club photographs' alt text and the credits page's licence links, which no layout fact measures, with Python 3.13.18, Playwright 1.56.0 and installed Google Chrome 158.0.8127.108, the Host of `main` `a53babc`, Node v22.23.5. The references and the earlier packages' facts are unchanged. `capture/slim.sh` was not run on this revision's new pictures, which are the skill's own JPEGs at quality 70.

**The phone rail is kept.** On a phone, the rail of favourite teams and recent notices follows the main column on the scoreboard and standings. It carries workflow information: a favourite team's next game, whether the account's services can show it, and the latest notices.
- **What it costs:** the skill reads its stacked cards as a one-across card grid, which ESPN's phone pages don't have.
- **What hiding it would score,** measured at `d11000b` with the rail hidden: scoreboard 0.49, game 0.87, standings 0.59, average 0.65.
- **Why it stays:** hiding the rail only to raise the score would be tuning to the metric.

**Coverage.** The 16 expected pairs cover 13 distinct original pages and 13 distinct Tallyhorn routes, and all 16 are scored: 13 desktop pages and routes, plus 3 of them again at 390 × 844. No two pairs share a page within a viewport, so each average counts each page once.

**The files:**

| File | What it is |
| --- | --- |
| `reference.json`, `candidate.json`, `layout-compare.txt`, `report/index.html` | Desktop |
| `reference.phone.json`, `candidate.phone.json`, `layout-compare.phone.txt`, `report-phone/index.html` | Phone |
| `candidate.before.json`, `layout-compare.before.txt`, `candidate.before.phone.json`, `layout-compare.before.phone.txt` | The pushed package `343d097`, measured without pictures |
| `reference.cleaning.json`, `reference.phone.cleaning.json` | For each reference page: what was removed, the facts that removal changed, and what was blurred in its picture |
| `report/shots/`, `report-phone/shots/` | The measured pictures, stored once. The facts' `shot` paths point here. |
| `capture/measure.py`, `capture/slim.sh`, `capture/finish.py` | The capture, cleaning and blur script, which also makes the two signed-in reference pictures; the lossless picture slimmer; the step that stores each picture once |
| `capture/blur-app.py`, `capture/app-blur.json` | The blur of the ESPN app's screenshots, which are shown beside Tallyhorn's screens in the evidence index, and the areas it blurs ([Compared by picture](#compared-by-picture-not-measured-the-espn-apps-screens-and-two-signed-in-espn-screens)) |

The reports open from a checkout, because GitHub shows HTML as source. They load nothing from elsewhere.

## How it was measured

From the repository root of the checkout, with Playwright 1.56.0 (Python 3.13.7, and 3.13.18 for the measurement of 2026-12-12) and installed Google Chrome 158.0.8127.107 (158.0.8127.108 on 2026-12-12; `channel="chrome"`, headless). The App side ran on the public Web Host of `runtime/web/server.cjs` on `main` `a53babc`, which is merged into the branch.

```sh
L=apps/tallyhorn/evidence/layout
# The Hosts: the evaluation dataset at its clock, and the pushed package 343d097 (git archive 343d097 apps/tallyhorn
# into a scratch folder, started with PALE_RUNTIME_ROOT=<checkout>/runtime). Until 2026-12-12 a third Host ran the
# dataset at the injuries pair's own clock (--clock 2025-12-11T12:00:00-08:00) and its URL was passed after ACCESS_URL.
node apps/tallyhorn/examples/web.cjs --run layout-after                                        # prints ACCESS_URL
node <343d097 copy>/apps/tallyhorn/examples/web.cjs --run layout-before                        # prints BEFORE_ACCESS_URL
python3 $L/capture/measure.py ref    $L/reference.json $L/shots-ref --mhtml DIR     # DIR: the saved pages (fantasy-*.mhtml)
python3 $L/capture/measure.py ref    $L/reference.phone.json $L/shots-ref-phone --phone
python3 $L/capture/measure.py app    $L/candidate.json $L/shots-app "$ACCESS_URL"
python3 $L/capture/measure.py app    $L/candidate.phone.json $L/shots-app-phone "$ACCESS_URL" --phone
python3 $L/capture/measure.py before $L/candidate.before.json - "$BEFORE_ACCESS_URL"
python3 $L/capture/measure.py before $L/candidate.before.phone.json - "$BEFORE_ACCESS_URL" --phone
sh $L/capture/slim.sh $L/shots-*/*.jpg
cd $L && S=../../../../skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_compare.py reference.json candidate.json --title "Tallyhorn and ESPN (1360 x 900)" > layout-compare.txt
python3 $S/layout_compare.py reference.phone.json candidate.phone.json --title "Tallyhorn and ESPN (390 x 844)" --report report-phone > layout-compare.phone.txt
python3 $S/layout_compare.py reference.json candidate.before.json --title "Tallyhorn 343d097 and ESPN (1360 x 900)" --no-report > layout-compare.before.txt
python3 $S/layout_compare.py reference.phone.json candidate.before.phone.json --title "Tallyhorn 343d097 and ESPN (390 x 844)" --no-report > layout-compare.before.phone.txt
python3 capture/finish.py .
LAYOUT_SCRIPTS=$S python3 capture/measure.py picture NAME <picture>.jpg --mhtml DIR   # NAME: espn-favorites, fantasy-claim-screen
```

- **`capture/measure.py`** imports the skill's own `FACTS`, `CHALLENGE`, `load`, `shoot`, `shot_name` and `summary`. It reaches each state by opening its URL or route, or the saved page, applies the cleaning and the blur below to the reference side, and writes the skill's JSON shape. Every facts file has `facts_version` 9.
- **The ESPN Fantasy pairs were added to the finished measurement.** `measure.py` was run with `--only NAME` for each of the six, on all three sides. That option replaces or adds one pair's entry and leaves every other entry as it was. Then the desktop commands above were run again, and `finish.py` again: it keeps the pictures it had stored, and removes the report's duplicate copies of them. The 7 public pairs' facts and pictures are unchanged.
- **Settle times:** 2,500 ms for the references and 1,500 ms for Tallyhorn, after the skill's own load wait. Tallyhorn's pages are also measured only once `#app` reports a finished render.
- **Pictures:**
  - the skill saves them as JPEG at quality 70;
  - `capture/slim.sh` then optimises them losslessly with `jpegtran`;
  - `capture/finish.py` stores each picture once, by pointing each facts file's `shot` at the report's copy (`report/shots/`, `report-phone/shots/`) and removing the capture folders. Only `shot` changes.
- **When:**
  - The public references were captured live on 2026-12-02, the final capture with the blur at 12:46 UTC.
  - The ESPN Fantasy pages were saved by hand in the contributor's Brave browser (Chromium) on 2026-12-03 between 06:01 and 06:03 UTC, as MHTML ("Save as, Webpage, Single File"), and measured from those files at 06:28 UTC. The saved pages stay outside the repository.
  - Tallyhorn's side of the public pairs was measured on 2026-12-02 at 14:19 UTC, at `d11000b`. Its side of the ESPN Fantasy pairs was measured on 2026-12-03 at about 06:55 UTC, at `ab1fe81`, with only this folder differing.
  - `fantasy-team` and `fantasy-players` were measured again on 2026-12-03 at 20:45 UTC, at `fdd6fc0`. The re-check of the package had found their content width 1–4 px off (1107 → 1108 and 824 → 820), and `1f0f05d`'s code gave the same new values. In today's render the native drop-down in each of their rows (Move to…, 101 px wide; Choose a player to drop…, 414 px) is 3–4 px wider than in the morning's pictures; the cause is not identified. No score, average or flag changes at two decimals.
  - **Tallyhorn's whole side (13 desktop and 3 phone pairs) was measured again on 2026-12-12 between about 12:55 and 13:10 UTC, on the real NBA data and the final page code of the real-data revision** (the injuries pair in a run at 2025-12-11 12:00 Pacific). That measurement replaces every earlier one of Tallyhorn's side; the references and the before facts are unchanged.
  - **`fantasy-team` was measured again on 2026-12-25 at 05:59 UTC, on the page code of `856b2ef`** ([above](#result)); its picture was stored again under its name, and every other pair is as measured on 2026-12-24.
  - **Tallyhorn's whole side (13 desktop and 3 phone pairs) was measured again on 2026-12-24 between 16:56 and 16:58 UTC, on the page code of `d66e870`** ([above](#result)); every picture of Tallyhorn's side was stored again under its name.
  - **Tallyhorn's whole side (13 desktop and 3 phone pairs) was measured again on 2026-12-14 between 09:15 and 09:18 UTC, every pair in one run of the evaluation dataset at its clock, and the nine pairs whose page text changed with the final injury report again between 10:33 and 10:35 UTC** (`measure.py --only`; Python 3.13.18, Playwright 1.56.0, Google Chrome 158.0.8127.108). These measurements replace every earlier one of Tallyhorn's side; the pictures of the re-measured pairs were stored by `finish.py` under the same names, and the others kept. The references and the before facts are unchanged. Pairs whose page text changed later were measured again the same way, at 13:21–13:23 UTC (four pairs) and 16:04–16:06 UTC (five pairs), with every fact unchanged ([above](#result)).
  - The before package was measured on 2026-12-02, and for the ESPN Fantasy pairs on 2026-12-03.
  - NBA League Pass's page was saved by hand only to read it; it is not published and not measured.
- **`--json`:** every run reports `complete: true`.

**Reproducing the result.**
- **Text files:** running the four `layout_compare.py` commands again on the committed facts files, with `--no-report`, reproduces the four `layout-compare*.txt` files byte for byte. Their text does not depend on the pictures.
- **Reports:** before `finish.py`, a second run of the two report commands into another folder gave the same `report/` and `report-phone/`, apart from one line: the skill's report states the minute it was built ("built … UTC").
- **After `finish.py`:** a later run should write its report elsewhere (`--report DIR2`) or not at all. The exception is a run that adds pairs; it is followed by `finish.py` again, as for the ESPN Fantasy pairs.
- **Pictures:** every `shot` path in the four facts files resolves inside this folder. `report/index.html` shows all 26 pictures and `report-phone/index.html` all 6, and neither loads anything from elsewhere; both were checked in Chrome.

**Tallyhorn's states.** Ines Albarran's account in the evaluation dataset (`apps/tallyhorn/data/evaluation/`: the real NBA's league, teams, arenas, schedule and scores, with synthetic players, injuries, carriage and account records) at its clock, Monday 30 November 2026, 12:00 Pacific.
- **The two choices of day:** the scoreboard and the box score are of Friday 20 November, a day of nine real finals; the box score is Indiana at Cleveland, the matchup of ESPN's box score (ESPN's are of the day before the capture). Where to Watch is of Wednesday 2 December, the same date as ESPN's, with the day's 11 real games before tip-off.
- **The injuries pair** is measured at the dataset clock, like every other pair, since the revision of 2026-12-14: the dataset then lists 59 players on 28 teams (52 out, 7 questionable). Until then the dataset held at most three injured players at once, one at its clock, so the pair was measured in a second run at another clock (11 December 2025 on 2026-12-12, 1 November 2026 before), and scored 0.48 at the clock with one team block.
- **Where to Watch at the dataset clock's own day** (Monday, two games, in the earlier rounds' data) scored 0.33: with two games there is no list of at least three rows for the skill to see.
- **The ESPN Fantasy pairs** are at the same clock: week 7 of Ines's Mossgate League (8 teams) has just begun, so her matchup stands at 0.0–0.0. ESPN's league is a 10-team public league that the contributor joined for this capture. It had just drafted, and its season starts on Monday 7 December. So its scoreboard is week 1 at 0–0, its standings are all 0–0, and its Recent Activity holds one entry, the draft. The dataset has no league before its first game, so Tallyhorn's league shows six weeks of records and past claims.

## Cleaning: what was removed from the reference pages, and the facts it changes

`capture/measure.py` measures each reference page as it loads (raw), removes what is not the page, measures again (clean), and records both in `reference.cleaning.json`. The clean facts are the ones scored. What was removed:
- **The viewport probe:** a transparent 99999 × 99999 SVG `<img>` that ESPN stretches over the window from `<body>`. The skill counted it as a picture covering the first window.
- **The ad slots:** Google ad iframes in ESPN's `.Ad` containers and `ad-slot-*` wrappers, 2 to 5 per page.
- **The Taboola sponsored feed** under the page. Its thumbnails counted as pictures, and its rows as a list.
- **The OneTrust consent layer.**

The facts that cleaning changed (raw → clean, desktop):

| Pair | Picture share | Other facts |
| --- | --- | --- |
| scoreboard | 57% → 14% | content width 965 → 974 |
| game | 58% → 4% | content width 1172 → 1230 |
| standings | 47% → 0% | — |
| schedule | 38% → 0% | — |
| player | 46% → 4% | — |
| watch | 40% → 0% | — |
| injuries | 42% → 0% | content width 1125 → 982; cards: a 300 × 250 ad → a 276 × 122 news card |

On the six ESPN Fantasy pages, cleaning removed 3 or 4 ad slots and changed no fact. Brave's ad blocking (Shields) may already have removed other ad slots from those pages when they were saved; the facts are of the pages as saved, after the same cleaning.

`reference.phone.cleaning.json` holds the same record for the phone pages. ESPN's own pictures (news and video thumbnails, team logos, player headshots) stay in the page for the measurement.

## Blur: the published reference pictures

The same treatment is used on every reference picture and both viewports: the CSS filter `blur(10px)`. The script applies it after measuring and before taking the picture, so it changes no fact and no score. It is applied to:
- every third-party photo and piece of artwork: each `<img>`, `<picture>`, `<video>`, `<canvas>` and `<iframe>`, and each element with a background image. That covers player headshots, team logos, news photos, video thumbnails and venue photos.
- every person's name that is not a listing:
  - bylines and author lines;
  - the news notes that credit a reporter by name, blurred whole: ESPN's injury comments ("… of the Locked On Podcast Network reports") and the player page's Rotowire notes;
  - the referees in the box score's officiating crew.

- on the signed-in pages (ESPN Fantasy, including the claim screen's picture, and the picture of espn.com with its favourites editor open), everything that belongs to the account or to the league's other members:
  - every fantasy team name and manager name, since they hold private people's first names, the contributor's included;
  - the team page's block of team name, league and manager;
  - the league's name beside each page heading;
  - the account's name and avatar;
  - on espn.com, every module built from the account's follows (the followed teams' scores, games and news, the Following links and the fantasy team), the homepage's game card behind the editor, whole (its score, buttons and story: the picture cannot show whether ESPN chose it or the follows did), and inside the favourites editor, the account's own lists (My Teams, My Players, My Reporters, My Leagues, My Fantasy) row by row. The editor's headings, search box and suggested teams stay readable.
- On the six ESPN Fantasy pages, the rule for reporter notes also catches the footer's copyright paragraph, through its licence line ("Officially Licensed Product of the National Basketball Players Association"). It is blurred too, and `reference.cleaning.json` counts it as a "note crediting a reporter".

What stays readable:
- the page structure;
- ESPN's interface text and its interface icons (inline SVG);
- headlines;
- NBA team names, scores, statistics, and players' names in the listings.

`reference*.cleaning.json` records what was blurred on each page. Every published reference picture was checked, whole and in zoomed crops. Tallyhorn's pictures are Commons photographs of the 30 clubs' home arenas, chosen without identifiable people, and are not blurred.

## Reading the pairs

- **Flags** (the measurement of 2026-12-24; as on 2026-12-22, except that `fantasy-players` is flagged with another page; as on 2026-12-14, except that `game` is no longer flagged, and on 2026-12-12 `schedule` was flagged too):
  - Six desktop pairs are flagged "more alike another reference page". A flag compares the Tallyhorn page with every reference page, so a page can match a sibling page's frame as well as its own.
  - game was flagged as more alike ESPN's schedule page (0.80) until its Game information card gained the home arena's photograph on 2026-12-22. ESPN's NBA pages share one frame: a scores strip, two navigation bars, a main column and a right rail of news cards.
  - player is flagged as more alike ESPN's box score (0.65), and watch as more alike ESPN Fantasy's matchup page (0.80). schedule was flagged as more alike ESPN Fantasy's team page (0.67) until its injuries rail filled.
  - fantasy-team is flagged as more alike ESPN Fantasy's standings (0.87), fantasy-matchup and fantasy-standings as more alike its Recent Activity page (0.86, 0.84), and fantasy-players as more alike its team page (0.90; its trade page, 0.87, until 2026-12-24). fantasy-claims and scoreboard are not flagged. ESPN Fantasy's pages share one frame: two navigation bars, then a white card with a heading and a table.
  - The phone standings pair is flagged as more alike ESPN's phone scoreboard (0.48).
  - Tallyhorn's picture of each of the 16 pairs measured again on 2026-12-24 shows the page and state the table names, with the default and team pictures.
  - Tallyhorn's picture of each of the seven pairs measured again on 2026-12-22 was opened and shows the page and state the table names, with the new pictures and tiles. Tallyhorn's final picture of each of the nine pairs measured again on 2026-12-14 after the injury model changed, and of the two pictures the third measurement changed, was opened and shows the page and state the table names; the references are unchanged. An independent audit of 2026-12-14 looked at the `injuries` and `schedule` pairs side by side: each shows the same page in the same state on both sides. All 13 desktop pairs were looked at side by side on 2026-12-12, on the real data (reference left, Tallyhorn right), by the contributor and again by an independent audit before the push: each shows the same kind of page on both sides, in the same state.
- **Pictures:** Tallyhorn's club pictures are real `<img>` photographs (`gui/public/img/clubs/`), but the skill counts pictures of at least 100 × 100 px only. That leaves the game page's 104 px club photographs and, since 2026-12-22, the home arena's photograph in Game information (3% together on the desktop; on a phone that photograph is below the first 2400 px, where the skill counts pictures), and the player page's 150 px club photograph (2%); the game log's 22 px club pictures are too small to count. ESPN's logos and headshots in lists are small too; its counted pictures are the right rail's news thumbnails (0–14%).
- **player, 0.52 (qualitative):** ESPN's player page has three columns (a biography column, the main column, and a right rail of news cards) and statistic blocks 268 px tall. Tallyhorn's has the season averages and game log beside the injury report, with no news rail, because Tallyhorn's players are synthetic and have no news or video.
- **schedule, 0.85 (0.61 on 2026-12-12):** ESPN's schedule has a right rail of news cards. Tallyhorn's club page has a rail of injuries and standings; now that Golden State lists injured players, their reports are read as a column of cards of about the size of ESPN's (274 × 148 px against 276 × 122), so the card rows agree. The schedule column is still narrower on ESPN (801 px against Tallyhorn's full width).
- **watch, 0.77:** ESPN's Where to Watch is a centred column starting at 169 px, with 180 px rows per game. Tallyhorn's rows run the page's full width and are 107 px tall.
- **The ESPN Fantasy pairs:**
  - **The top bar:** every pair agrees 71% on it (it was 43%). Tallyhorn's fantasy pages no longer carry the scores strip, so the top bar (124 px) is its header and navigation; ESPN Fantasy's (88 px) is two navigation bars with no scores strip.
  - **fantasy-trade, 0.96:** both pages show the two rosters side by side, about 600 px each.
  - **fantasy-standings, 0.78:** both are one table. ESPN's has 8 cells per row across the page; Tallyhorn's has 4 (team, manager, record, roster) beside the waiver order.
  - **fantasy-matchup, 0.68:** ESPN's scoreboard lists the league's five matchups as 122 px boxes. Tallyhorn's Matchup page shows the account's own matchup, two lineups side by side in 41 px rows.
  - **fantasy-players, 0.85 (was 0.45):** ESPN's player list is two tables side by side, each about 585 px wide, with 48 px rows. When it was measured, Tallyhorn's Players page was two tables side by side with 48 px rows too: the players with their status and the Add control, then their season averages. Since 2026-12-30 it is one table with the averages in the player's own row, because the two tables could show a player's averages beside another name; this page was not measured again.
  - **fantasy-team, 0.55 (was 0.52):** ESPN's roster is three tables side by side: a fixed table of players (with their actions), a scrolling table of statistics and a narrow table of fantasy points. The skill reads them as two columns, with rows 561 px wide. Tallyhorn's is one full-width table (1246 px), with the actions in the row, so the row width agrees 45%.
  - **fantasy-claims, 0.87 (was 0.36):** ESPN's Recent Activity is a white card with a heading, filters and a table of six dated rows; Tallyhorn's Claims page is a card of claim rows. Row width, height and cells agree 98%, 92% and 80%.
- **Phone:**
  - **game, 0.87:** both are one full-width column.
  - **scoreboard, 0.49:** Tallyhorn's game rows (90 px tall with their channels line) and the kept rail's cards read as a one-across card grid; ESPN's phone scoreboard has none.
  - **standings, 0.37:** ESPN's phone standings are two tables side by side, a frozen column of team abbreviations and a scrolling table of statistics, which the skill reads as two columns. Tallyhorn's is one table that scrolls sideways under a sticky rank and team column, so it reads as one column, and the kept rail's cards follow it.
  - **Starters and bench:** ESPN's phone game page also has tabs (Gamecast, Recap, Box Score, Play-by-Play, Team Stats) and splits its box score into starters and bench. Tallyhorn's records don't say who started, and play-by-play is outside the approved proposal.
- **The reference pictures** show ESPN's footer bar part-way down the page: it is fixed to the window, so a full-page picture shows it at the window's height. The skill leaves the site footer out of the facts.

## Pairs not measured (N/A), with the reasons

Following the skill and the GUI standard, these are left out of both measurement lists. The reasons go beside the screenshots in the GUI evidence index.

| Tallyhorn page | Original page it would pair with | Why N/A |
| --- | --- | --- |
| Settings (`#/settings`), favourite teams | espn.com's favourites editor ("Following") | The editor is not a page: it is a 720 × 440 dialog in its own frame over the signed-in homepage. Measuring the top page measures the homepage behind the dialog, and the skill measures both sides of a pair at one viewport, which the dialog's frame is not. Instead, the editor is shown beside Settings as a reference picture (see below), with the ESPN app's Manage Following screen. |
| Trades (`#/trades`), an incoming offer | ESPN Fantasy's screen for reviewing an offer | No trade offer has been received in the contributor's league; the propose-trade screen is paired (`fantasy-trade`). |
| Trades (`#/trades`) | NFL Fantasy's trade offer screen | NFL Fantasy (fantasy.nfl.com, named in the proposal) is a separate product from ESPN Fantasy; the contributor is in no NFL Fantasy league and has received no trade offer there. The trade pair uses ESPN Fantasy's propose-trade screen. |
| Notices (`#/notices`) | A list of past ESPN alerts | ESPN sends alerts as push notifications from its app; no ESPN web page lists them |
| Where to watch on the game page, with a blackout (`#/game/g-20261202-rsb-pah`) | NBA League Pass's blackout guide | NBA League Pass's blackout guide is no longer a page of its own: signed out, `nba.com/watch/league-pass-stream` redirects to the League Pass purchase page, whose only blackout content is a location-specific block (and nba.com refuses a scripted browser). Instead, ESPN's Where to Watch is measured for the channels of a day (`watch`, 0.77); the blackout itself is shown in sequence E2 and covered by business tests T03 and T04. |

No help or support article is used as a pair.

## Compared by picture, not measured: the ESPN app's screens and two signed-in ESPN screens

Five Tallyhorn screens are shown beside six screens of the ESPN mobile app; Alerts has two. Settings is also shown beside espn.com's favourites editor, and the claim step on Players beside ESPN Fantasy's claim screen. Each is a reference picture in the GUI evidence index, not a layout pair.
- **The app's screens:** the contributor took them on an iPhone in the ESPN app, signed in, on 2026-12-03 (UTC): five as iPhone screenshots, and the followed team's alert settings as a macOS screenshot of the iPhone through iPhone Mirroring, which holds the phone screen only. The skill measures web pages only.
- **Where the app is the only original:** Alerts, Spoiler mode and the game page's Where to watch. The day's Where to Watch is also measured as a layout pair (`watch`).
- **The favourites editor:** a dialog over espn.com's signed-in homepage, saved by hand in the contributor's Brave browser (Chromium) with the editor open on 2026-12-03 (UTC); why it is not a pair is in the table above.
- **The claim screen:** ESPN Fantasy's "Adjust Roster" screen for claiming one player on waivers (`https://fantasy.espn.com/basketball/rosterfix`), saved by hand in the contributor's Brave browser (Chromium) on 2026-12-03 at 07:06 UTC with nothing submitted. Tallyhorn's claim form is on Players, which is paired with ESPN's player list, and Claims is paired with Recent Activity; each route has one pair. So the claim screen is shown beside the claim step.
- **In place of the NBA app:** the proposal named the NBA app's broadcaster listing, and a hide-scores setting in the NBA app if one was offered. ESPN is the reference product, and its app has both: the Watch Options sheet and Spoiler Settings take their place.

| Tallyhorn screen | ESPN screen | Picture in the evidence index |
| --- | --- | --- |
| Alerts (`#/alerts`) | Settings → Manage Following → the bell on the followed team: its alert settings, "Choose the alerts you want to receive" (Live Activities, Team News Alerts, and Game Alerts: Game Start, Quarter & Final, Scoring Play, Close Game, Final) | `reference-app-team-alerts.jpg` |
| Alerts (`#/alerts`) | Settings → Trending Alerts: the app-wide news alerts (Breaking News, Kinda Sorta Sports), switched on or off | `reference-app-trending-alerts.jpg` |
| Settings (`#/settings`), favourite teams | Settings → Manage Following: the followed teams, "Tap to customize alerts" | `reference-app-manage-following.jpg` |
| Settings (`#/settings`), favourite teams | espn.com's favourites editor (web, signed in): Suggested Teams to follow, and the account's own lists | `reference-web-favorites-editor.jpg` |
| Players (`#/players`, On waivers), the claim step: choose a player to drop, then Claim | ESPN Fantasy's claim screen (web, signed in): the incoming player, the account's players with Drop, "Select any players to conditionally drop if this claim is successful", Cancel and Continue | `reference-web-fantasy-claim.jpg` |
| Spoiler mode (Settings, and the game page's Show result) | Settings → Video Settings → Spoiler Settings: "Live Scoring Data", "Turn off Live Scores" | `reference-app-spoiler-settings.jpg` |
| Where to watch (`#/watch/<day>`) | Where to Watch: the day's games with their channels | `reference-app-where-to-watch.jpg` |
| Where to watch on the game page | One NBA game's Watch Options sheet | `reference-app-game-watch-options.jpg` |

The pictures of the favourites editor and the claim screen are made by `capture/measure.py picture NAME`: the first window at 1360 × 900, from the saved page, with the blur of the signed-in pages described under [Blur](#blur-the-published-reference-pictures). The editor keeps its headings, search box and suggested teams readable; the account's lists are blurred row by row. The claim screen keeps the players' names readable; the team header, the matchups' team names and the account are blurred.

`capture/blur-app.py` makes the published pictures from the screenshots, which stay outside the repository:
- each screenshot is drawn 932 pixels wide: the phone's width, 466 points at 2×, for the five portrait screenshots, and the same width for the landscape iPhone Mirroring screenshot;
- each area listed for it in `capture/app-blur.json` is blurred with the treatment of the reference pages, `blur(10px)` at that scale;
- the result is saved as JPEG at quality 70.

The areas cover the top strip (the screen behind a sheet, which can show account rows), the followed team on Manage Following and on its alert screen, its name and logo (account data), the watch region (the contributor's location), and the team, channel and league logos (third-party artwork). The interface text and each game's broadcasters stay readable. Each picture was checked by eye, whole and zoomed.

## Privacy

- The public references were captured signed out, with no account, avatar, history or location on them.
- The signed-in references were saved by hand in the contributor's Brave browser (Chromium), from an ESPN account in an ESPN public league. The saved pages stay outside the repository. The league's and team's numbers appear nowhere here: `PAGES` in `capture/measure.py` gives each page's address without them, and the facts name each saved page by its file name only. The pictures show no fantasy team, manager, league or account name, no avatar and none of the account's follows (see [Blur](#blur-the-published-reference-pictures)).
- Third-party pictures and people's names are blurred as described above.
- The ESPN app's screenshots are published only blurred, at phone width; the originals are not committed.
- The facts, reports and README hold no local path, account name or access link:
  - App URLs are recorded as routes, without the Host's port or access token;
  - reference URLs are the public addresses above.
- The Tallyhorn pages show only the synthetic dataset.
