# Tallyhorn and ESPN: layout comparison

This folder holds a layout measurement made with the `pale-env:gui-layout-compare` skill, which lives in `skills/env/skills/gui-layout-compare/` on `upstream/main` `a53babc`. It compares Tallyhorn's business web page with the live ESPN pages that the GUI evidence index ([../README.md](../README.md)) uses as references.
- **How it measures.** Both sides are opened in a real browser, and the structure the browser laid out is compared: top bar, columns, cards, list rows, picture share.
- **What it adds.** It adds to the screenshot pairs of the evidence index and replaces none of them.
- **What it is not.** It is a layout result, not App acceptance.

## Result

**Verdict: pass.** All six requested pairs were measured and scored. The average is **0.62**, against the default pass mark of 0.50. Before the layout update of 2026-12-01 (package `f186e0c`), the same pairs against the same reference measurement averaged **0.44**, a fail.

| Pair | ESPN page (live) | Tallyhorn page | Evidence pair | Before (`f186e0c`) | After (`343d097`) |
| --- | --- | --- | --- | ---: | ---: |
| standings | NBA standings 2026-27 | `#/standings`, run A | reference-w1-04 / w1b-01 | 0.34 | **0.83** |
| watch | Where to Watch, NBA, Tue Dec 1 2026 | `#/watch/2026-12-03`, run B | reference-w2-01 / e2-05 | 0.58 | **0.62** |
| schedule | Golden State Warriors schedule | `#/club/tm-herons`, run A | reference-w1-03 / w1b-02 | 0.55 | **0.61** |
| scoreboard | NBA scoreboard, Tue Dec 1 2026 | `#/scores/2026-11-30`, run A | reference-w1-01 / w1-01 | 0.14 | **0.60** |
| game | Box score, Pelicans 113–105 Kings (Nov 30) | `#/game/g-20261128-rsb-pah`, run A | reference-w1-02 / w1-03 | 0.53 | **0.56** |
| injuries | Golden State Warriors injuries | `#/club/tm-wrens`, run A (nearest equivalent) | reference-w4-01 / the team page's Injuries list | 0.50 | **0.53** |
| **Average** | | | | **0.44 → fail** | **0.62 → pass** |

The files:
- **[layout-compare.txt](layout-compare.txt)** has every structure row, giving Tallyhorn's value, ESPN's value and their agreement.
- **[layout-compare.before.txt](layout-compare.before.txt)** is the same comparison with Tallyhorn before the update. Its facts are in [candidate.before.json](candidate.before.json).
- **`report/index.html`** is the side-by-side report. It opens from a checkout, because GitHub shows HTML as source.

**Picture check.** Every pair in the report was looked at. Five show the same page in the same state:
- **scoreboard:** a day of games before tip-off;
- **game:** a final game's page with both box scores;
- **standings:** the league standings;
- **schedule:** one team's season schedule with results;
- **watch:** Where to watch for one day.

**The sixth, injuries, is the nearest equivalent rather than the same page.**
- ESPN's side is a dedicated injuries page.
- Tallyhorn has no injuries page, because the proposal's Web page plan has none. Its side is the Dunmore Wrens team page, whose main content is the schedule and whose Injuries list names Hollis Brandvold (out).
- The Wrens are the only team with an injury at the dataset clock. Without this pair the averages are 0.43 before and 0.64 after, so neither verdict changes.

**Live and pre-game states.** The original reference captures (`../reference-w1-01.jpg`, `../reference-w1-02.jpg`) showed a scoreboard with games live or final, and a game page during a live game. ESPN had no game in progress at 20:12 UTC, so this run measured a scoreboard before the day's games and the box score of a final game. The Tallyhorn sides (w1-01, w1-03) are in the same states.

**Flags.** The report flags game, injuries and scoreboard as "more alike another reference page". ESPN's NBA pages share one template: a scores strip, two navigation bars, a main column and a right rail of news cards. So a Tallyhorn page can score higher against a sibling ESPN page than against its own. The pictures confirm the game and scoreboard pairings. For injuries the flag is accurate: Tallyhorn's side is a team page.

## What changed between the two measurements

The layout update (package `343d097`, "Tallyhorn: scores strip, right rail and fuller standings, laid out like ESPN") changed only the web page and its browser test. No tool, schema, rule or record changed.
- **A scores strip across the top of every page,** as on ESPN. It holds the current day's games and the day before's, each with its score and Final, period and clock, or start time.
  - It reads only the default `tallyhorn.games.list`, so a game hidden by spoiler mode shows "Score hidden" and no score.
  - Tallyhorn's header is now 203 px tall; it was 124. ESPN's is 242–300.
- **A right rail on Scores and Standings,** beside the main column, 300 px wide. ESPN's is 268–276 px. It holds two lists:
  - **Your teams:** each favourite team's record and streak, its next game, and whether the account's services can show it;
  - **Recent notices:** the three latest notices.
- **Standings with 13 columns, like ESPN's:** PPG, Opp PPG, Diff and L10 are added. They are computed from the season's final games as the default read gives them, so a hidden game is left out of them as it is of the records.
- **One-line schedule rows,** 33 px tall where they were 54 (ESPN 28). The TV list is shortened to its first channel and "+N".

The browser test (`apps/tallyhorn/tests/browser.cjs`) checks each new element against the Agent reads. It includes a hidden game in the strip, the rail and the standings columns, a live game in the strip, and the strip in Noa's time zone. It passes 84 checks on Node 22.23.2 and 18.20.8.

## Remaining gaps (after)

| Structure | Pages | Tallyhorn / ESPN | Why |
| --- | --- | --- | --- |
| Picture share | all six | 0% / 38–60% | See the measurement caveats. Tallyhorn has no photos, logos or video (`capabilities.resources: false`), and its canvas marks are under the 100 px the skill counts. |
| List rows | scoreboard | none / 900×146 px, 16 cells | ESPN lists the day's games as full-width rows. Tallyhorn's two game cards are fewer than the three blocks a list needs, because the Corvane League plays 2–3 games a day. |
| Cards | game, schedule, injuries | none / 1–2 across, 152–276 px | ESPN's right rail of news cards. Tallyhorn's rail is on Scores and Standings only. |
| List row height | injuries | 33 / 253 px | On a probed load, ESPN's measured rows here were its sponsored feed, not the injuries (see the caveats). |
| Content start | scoreboard, game, standings, watch | 56–79 / 36–156 px | Where the main text begins: ESPN indents its scoreboard, standings and Where to Watch text more, and its box score less. |

## N/A pairs, and why

These references are left out of both measurement lists, as the skill requires for justified N/A pairs:

| Reference | Stands in for | Why N/A |
| --- | --- | --- |
| reference-w4-02, ESPN Fan Support "Lineup Lock Times" | ESPN Fantasy's team page (W4) | A help article, not the step's page. The team page needs a signed-in ESPN Fantasy account in a league, and the author has no ESPN Fantasy league. The review on #255 accepted the help pages as the evidence's alternative. |
| reference-w5-01, "Claim a Player Off Waivers" | ESPN Fantasy's waiver claim screen (W5) | The same reason |
| reference-w5-02, "Waivers Overview" | ESPN Fantasy's waiver order and claims (W5) | The same reason |
| reference-w5-03, "Proposing and Accepting Trade Offers" | ESPN Fantasy's trade screens (W5) | The same reason |

**Evidence rows with no reference page, so nothing to measure:**
- **W3, spoiler mode, alerts and settings.** No spoiler-mode setting was found, as the proposal anticipated. The ESPN app's favourite-team and alert settings are app screens behind sign-in and were not captured.
- **W2, the NBA app's broadcaster listing and League Pass's blackout guide.** Neither was captured; ESPN's Where to Watch page stands in and is measured here as `watch`.
- **N1, Noa's game page with Where to watch.** ESPN's Where to Watch is a day listing, not a game page, so the one Where to Watch pair uses Tallyhorn's day page, e2-05.
- **S1, the live scoreboard.** No ESPN game was in progress at measurement time.

## Measurement caveats on ESPN's side

- **An invisible full-window image.** Every ESPN page carries an `<img width="99999" height="99999">` whose source is a transparent SVG data URI, absolutely positioned at 99% of the window, with `pointer-events: none`.
  - It shows nothing, but its opacity is 1, so the skill counts it as a picture.
  - In a diagnostic run on 2026-12-01 at 18:47 UTC, removing only that element lowered ESPN's picture share on the six pages from 38–60% to 0–28%.
  - A probe of two of the pages (scoreboard and injuries, 18:45 UTC) found the rest of their share to be mostly advertising frames, sponsored thumbnails and a video thumbnail. On those two pages, player headshots and team logos were under 100 px and not counted. Other pages carry more: the game page has a video panel and a venue photo.
- **Advertising feeds measured as lists.** The 18:45 UTC probe of the injuries page found that the largest list the skill measured there was the Taboola "Sponsored Headlines" feed below the injuries (`div.tbl-feed-card`, rows 900×287 px), not the injuries. The published 20:12 measurement's rows (900×253 px, 8 cells) sit where that feed does, but were not probed. If they are the feed, that row compares Tallyhorn's schedule with advertising.
- **Advertising varies between loads,** so ESPN's facts move slightly from one measurement to the next. An earlier measurement at 18:37 UTC gave the same rounded before and after scores.

## Pictures

The ESPN pictures are public sports pages, captured signed out, as the evidence's references are.
- **What was blurred.** Before each picture was taken, every advertising frame (`<iframe>`, 14–16 per page) and every Taboola sponsored element (2 groups per page, none on Where to Watch) was blurred.
- **Why it doesn't affect the facts.** The blur was applied through the CSS object model after the facts were measured.
- **What remains** are teams, players, scores and ESPN's own news items with journalists' bylines.
- **The ESPN footer** appears partway down each picture. It is fixed to the window, and the measurement leaves the site footer out.

The Tallyhorn pictures show the synthetic evaluation dataset. Their URLs are loopback addresses without the Hosts' access links.

## How it was measured

| Item | Value |
| --- | --- |
| Skill | `skills/env/skills/gui-layout-compare/` at `upstream/main` `a53babc` |
| Script changes | `layout_facts.py` also catches bot-check pages inside iframes. No page here was a bot check. |
| Python and browser | Python 3.13.7 with Playwright 1.65.2, installed Google Chrome 158.0.8127.88, headless |
| Viewport and settle time | 1360×900 on both sides, the desktop viewport of the evidence's Tallyhorn screenshots; default settle time, 1200 ms |
| Tallyhorn | App package `apps/tallyhorn/` at `343d0976e9be6803359f6e1a2be8ba610b66107e`, clean tree, package SHA-256 `74c06ab4a9125601a1d55d44740d62448be310fdac65ca64fb528739585e5cbe`, on Node v22.23.2 |
| Before | Package `f186e0c97f45fa6633b0d0be03c4269c8bafa2aa`, measured on 2026-12-01 at 18:39 UTC the same way |
| Web Host | `runtime/web/server.cjs` at the PR's base, `7a05aa9`, as in the GUI evidence |
| Runs | The Host started twice through `apps/tallyhorn/examples/web.cjs` with the evaluation dataset: Ines Albarran's account, synthetic, clock 2026-11-30 12:00 PST. **Run A** is as shipped. **Run B** is after Infra applies the 14 events of `examples/events.json` up to Wednesday 8:00 am and moves the clock there, as `tests/browser.cjs` does before sequence E2. Each run's access URL was opened first (`--first`). |
| Measured | ESPN on 2026-12-01 at 20:12 UTC; Tallyhorn right after |

Each page on both sides:

| Pair | ESPN URL, page title | Tallyhorn URL |
| --- | --- | --- |
| scoreboard | https://www.espn.com/nba/scoreboard, "NBA Scores, 2026-27 Season - ESPN" (Tuesday, Dec 1) | `http://127.0.0.1:<port A>/#/scores/2026-11-30` |
| game | https://www.espn.com/nba/boxscore/_/gameId/401910067, "Pelicans 113-105 Kings (Nov 30, 2026) Box Score - ESPN" | `http://127.0.0.1:<port A>/#/game/g-20261128-rsb-pah` |
| standings | https://www.espn.com/nba/standings, "NBA Standings - 2026-27 season - ESPN" | `http://127.0.0.1:<port A>/#/standings` |
| schedule | https://www.espn.com/nba/team/schedule/_/name/gs, "Golden State Warriors 2026-27 Regular Season NBA Schedule - ESPN" | `http://127.0.0.1:<port A>/#/club/tm-herons` |
| injuries | https://www.espn.com/nba/team/injuries/_/name/gs, "Golden State Warriors Injury Status - ESPN" | `http://127.0.0.1:<port A>/#/club/tm-wrens` |
| watch | https://www.espn.com/where-to-watch/leagues/nba/_/dates/20261201, "Where to Watch NBA Games on TV and Streaming on December 1, …" | `http://127.0.0.1:<port B>/#/watch/2026-12-03` |

The reference screenshots of the GUI evidence (`../reference-*.jpg`) were captured on 2026-12-01 from these URLs. Their provenance is in [../reference-provenance.json](../reference-provenance.json).

**Commands.** Run from the folder holding the skill's scripts (`F`); `<A>` and `<B>` are the two runs' page addresses.

```sh
# Step 2, ESPN: the skill's measurement; the pictures here were blurred as described above
python3 $F/layout_facts.py reference.json --width 1360 --height 900 --shots shots-ref \
  scoreboard=https://www.espn.com/nba/scoreboard game=https://www.espn.com/nba/boxscore/_/gameId/401910067 \
  standings=https://www.espn.com/nba/standings schedule=https://www.espn.com/nba/team/schedule/_/name/gs \
  injuries=https://www.espn.com/nba/team/injuries/_/name/gs watch=https://www.espn.com/where-to-watch/leagues/nba/_/dates/20261201
# Step 2, Tallyhorn: run A, then run B; the two outputs are merged into candidate.json in the reference's order
python3 $F/layout_facts.py cand-a.json --width 1360 --height 900 --shots shots-app --first "<run A access URL>" \
  scoreboard="<A>#/scores/2026-11-30" game="<A>#/game/g-20261128-rsb-pah" standings="<A>#/standings" \
  schedule="<A>#/club/tm-herons" injuries="<A>#/club/tm-wrens"
python3 $F/layout_facts.py cand-b.json --width 1360 --height 900 --shots shots-app --first "<run B access URL>" watch="<B>#/watch/2026-12-03"
# Step 3
python3 $F/layout_compare.py reference.json candidate.json --title "Tallyhorn and ESPN" > layout-compare.txt
python3 $F/layout_compare.py reference.json candidate.before.json --title "Tallyhorn before the layout update (package f186e0c) and ESPN" --report report-before > layout-compare.before.txt
```

The ESPN side was measured with a short script. It runs the skill's own `load`, `FACTS` and `shoot` functions, and blurs the elements named above between `FACTS` and `shoot`. The plain `layout_facts.py` command gives the same kind of facts, with unblurred pictures.

## Where these files sit, and what is not here

- **Placement.** The skill suggests `apps/<app>/evidence/layout/`. Tallyhorn keeps all its review evidence under `docs/validation/tallyhorn/`, and any file added under `apps/tallyhorn/` would change the package hash that every report records. So the layout files sit with the rest of the GUI evidence, in `docs/validation/tallyhorn/evidence/layout/`.
- **Pictures not included.**
  - The measurement folders' own pictures (`shots-ref/`, `shots-app/`) are not included; the report holds copies.
  - Rerunning step 3 from `reference.json` and `candidate.json` gives the same text and scores. The rebuilt report, though, says "no picture" until step 2 is run again.
- **No MHTML** was needed: every reference was measured live.
- **No access links.** The Hosts' access links are not published, and both Hosts are stopped.
