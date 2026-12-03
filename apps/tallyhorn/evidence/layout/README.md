# Tallyhorn and ESPN: layout comparison

This folder holds a measurement made with the `gui-layout-compare` skill. The skill's scripts were used unmodified from `skills/env/skills/gui-layout-compare/scripts/` on `main` `a53babc`. The measurement compares Tallyhorn's business web page with live ESPN pages, as the GUI standard asks: `docs/gui-standard.md`, part 3, on `main` `4d815e7`.
- **How it measures:** both sides are opened in a real browser, and the structure the browser laid out is compared: top bar, columns, cards, list rows and picture share.
- **What it is not:** a score supports the layout review; it is not App acceptance.

**Status: complete.** Every expected pair is scored: 7 at 1360 × 900 and 3 at 390 × 844. NBA League Pass's blackout guide, first planned as an 8th desktop pair, is N/A and is in neither list; the reason is in [Pairs not measured](#pairs-not-measured-na-with-the-reasons). The candidate side was re-checked on the final package; see the evidence index.

## Result

**Desktop, 1360 × 900: a pass.** All 7 pairs are scored (`complete: true`), with an average of **0.76** against the pass mark of 0.50. The package pushed before this round (`343d097`), measured against the same references, averages 0.63 over the same 7 pairs.

| Pair | Original page (captured live, signed out, 2026-12-02) | Tallyhorn route and state | Before (`343d097`) | After (`d11000b`) |
| --- | --- | --- | ---: | ---: |
| scoreboard | `https://www.espn.com/nba/scoreboard/_/date/20261201`: Tue Dec 1 2026, all games final | `#/scores/2026-11-20`: Fri Nov 20 2026, three finals | 0.60 | **0.84** |
| game | `https://www.espn.com/nba/boxscore/_/gameId/401910068`: Pacers 124–107 Cavaliers, final, box score | `#/game/g-20261120-grs-cbl`: Greymoor Shrikes 102–116 Calder Bay Lanterns, final, box score | 0.56 | **0.79** |
| standings | `https://www.espn.com/nba/standings`: 2026-27 | `#/standings`: 2026-27 | 0.90 | **0.90** |
| schedule | `https://www.espn.com/nba/team/schedule/_/name/gs`: Golden State Warriors 2026-27 | `#/club/tm-herons`: Port Alder Herons, record and schedule | 0.66 | **0.61** |
| player | `https://www.espn.com/nba/player/_/id/3975/stephen-curry` | `#/player/pl-dario-venn`: season averages and game log | 0.31 | **0.51** |
| watch | `https://www.espn.com/where-to-watch/leagues/nba/_/dates/20261202`: Wed Dec 2 2026, before tip-off | `#/watch/2026-12-02`: three games before tip-off | 0.75 | **0.75** |
| injuries | `https://www.espn.com/nba/injuries`: league-wide | `#/injuries` at 2026-11-01 12:00 Pacific: 3 injured players on 3 teams. The before package had no injury page, so its pair is the Dunmore Wrens' team page (`#/club/tm-wrens`) with its Injuries list. | 0.61 | **0.89** |
| **Average** | | | **0.63: pass** | **0.76: pass** |

**Phone, 390 × 844: a pass.** All 3 pairs are scored (`complete: true`), with an average of **0.58**; the pushed package averages 0.52. The proposal promised phone references; these are the capture list's three phone pages.

| Pair | Original page | Tallyhorn route and state | Before | After |
| --- | --- | --- | ---: | ---: |
| scoreboard | as above, at 390 × 844 | as above | 0.49 | **0.49** |
| game | as above | as above | 0.72 | **0.87** |
| standings | as above | as above | 0.36 | **0.37** |
| **Average** | | | **0.52: pass** | **0.58: pass** |

**The phone rail is kept.** On a phone, the rail of favourite teams and recent notices follows the main column on the scoreboard and standings. It carries workflow information: a favourite team's next game, whether the account's services can show it, and the latest notices.
- **What it costs:** the skill reads its stacked cards as a one-across card grid, which ESPN's phone pages don't have.
- **What hiding it would score,** measured at `d11000b` with the rail hidden: scoreboard 0.49, game 0.87, standings 0.59, average 0.65.
- **Why it stays:** hiding the rail only to raise the score would be tuning to the metric.

**Coverage.** The 10 expected pairs cover 7 distinct original pages and 7 distinct Tallyhorn routes, and all 10 are scored: 7 desktop pages and routes, plus 3 of them again at 390 × 844. No two pairs share a page within a viewport, so each average counts each page once.

**The files:**

| File | What it is |
| --- | --- |
| `reference.json`, `candidate.json`, `layout-compare.txt`, `report/index.html` | Desktop |
| `reference.phone.json`, `candidate.phone.json`, `layout-compare.phone.txt`, `report-phone/index.html` | Phone |
| `candidate.before.json`, `layout-compare.before.txt`, `candidate.before.phone.json`, `layout-compare.before.phone.txt` | The pushed package `343d097`, measured without pictures |
| `reference.cleaning.json`, `reference.phone.cleaning.json` | For each reference page: what was removed, the facts that removal changed, and what was blurred in its picture |
| `report/shots/`, `report-phone/shots/` | The measured pictures, stored once. The facts' `shot` paths point here. |
| `capture/measure.py`, `capture/slim.sh`, `capture/finish.py` | The capture, cleaning and blur script; the lossless picture slimmer; the step that stores each picture once |

The reports open from a checkout, because GitHub shows HTML as source. They load nothing from elsewhere.

## How it was measured

From the repository root of the checkout, with Playwright 1.56.0 (Python 3.13.7) and installed Google Chrome 158.0.8127.107 (`channel="chrome"`, headless). The App side ran on the public Web Host of `runtime/web/server.cjs` on `main` `a53babc`, which is merged into the branch.

```sh
L=apps/tallyhorn/evidence/layout
# The Hosts: the evaluation dataset at its clock, the same at the injuries clock, and the pushed package 343d097
# (git archive 343d097 apps/tallyhorn into a scratch folder, started with PALE_RUNTIME_ROOT=<checkout>/runtime).
node apps/tallyhorn/examples/web.cjs --run layout-after                                        # prints ACCESS_URL
node apps/tallyhorn/examples/web.cjs --run layout-injuries --clock 2026-11-01T12:00:00-08:00   # prints INJURY_ACCESS_URL
node <343d097 copy>/apps/tallyhorn/examples/web.cjs --run layout-before                        # prints BEFORE_ACCESS_URL
python3 $L/capture/measure.py ref    $L/reference.json $L/shots-ref                 # add --mhtml DIR for hand-saved pages
python3 $L/capture/measure.py ref    $L/reference.phone.json $L/shots-ref-phone --phone
python3 $L/capture/measure.py app    $L/candidate.json $L/shots-app "$ACCESS_URL" "$INJURY_ACCESS_URL"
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
```

- **`capture/measure.py`** imports the skill's own `FACTS`, `CHALLENGE`, `load`, `shoot`, `shot_name` and `summary`. It reaches each state by opening its URL or route, applies the cleaning and the blur below to the reference side, and writes the skill's JSON shape. Every facts file has `facts_version` 9.
- **Settle times:** 2,500 ms for the references and 1,500 ms for Tallyhorn, after the skill's own load wait. Tallyhorn's pages are also measured only once `#app` reports a finished render.
- **Pictures:**
  - the skill saves them as JPEG at quality 70;
  - `capture/slim.sh` then optimises them losslessly with `jpegtran`;
  - `capture/finish.py` stores each picture once, by pointing each facts file's `shot` at the report's copy (`report/shots/`, `report-phone/shots/`) and removing the capture folders. Only `shot` changes.
- **When:**
  - The references were captured on 2026-12-02, the final capture with the blur at 12:46 UTC.
  - Tallyhorn was measured on 2026-12-02 at 14:19 UTC, at `d11000b`, the branch's commit for this measurement.
  - The before package was measured on 2026-12-02.
  - No MHTML was used for the measured pairs. NBA League Pass's page was saved by hand only to read it; it is not published and not measured.
- **`--json`:** every run reports `complete: true`.

**Reproducing the result.**
- **Text files:** running the four `layout_compare.py` commands again on the committed facts files, with `--no-report`, reproduces the four `layout-compare*.txt` files byte for byte. Their text does not depend on the pictures.
- **Reports:** before `finish.py`, a second run of the two report commands into another folder gave the same `report/` and `report-phone/`, apart from one line: the skill's report states the minute it was built ("built … UTC").
- **After `finish.py`:** a later run should write its report elsewhere (`--report DIR2`) or not at all.
- **Pictures:** every `shot` path in the four facts files resolves inside this folder. `report/index.html` shows all 14 pictures and `report-phone/index.html` all 6, and neither loads anything from elsewhere; both were checked in Chrome.

**Tallyhorn's states.** Ines Albarran's account in the evaluation dataset (`apps/tallyhorn/data/evaluation/`, fully synthetic) at its clock, Monday 30 November 2026, 12:00 Pacific.
- **The two choices of day:** the scoreboard and the box score are of Friday 20 November, the latest day with three finals with box scores (ESPN's are of the day before the capture). Where to Watch is of Wednesday 2 December, the same date as ESPN's, three games before tip-off.
- **The injuries pair** is measured in a second run of the same dataset at Sunday 1 November 2026, 12:00 Pacific. The dataset never holds more than three injured players at once, and at that moment it holds three, on three teams. At its own clock it holds one: the page then has one team block, and the pair scored 0.48 when measured so. ESPN's injury report always lists many teams, so the moment with the fullest report is the closest state.
- **Where to Watch at the dataset clock's own day** (Monday, two games) scored 0.33: with two games there is no list of at least three rows for the skill to see.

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

`reference.phone.cleaning.json` holds the same record for the phone pages. ESPN's own pictures (news and video thumbnails, team logos, player headshots) stay in the page for the measurement.

## Blur: the published reference pictures

The same treatment is used on every reference picture and both viewports: the CSS filter `blur(10px)`. The script applies it after measuring and before taking the picture, so it changes no fact and no score. It is applied to:
- every third-party photo and piece of artwork: each `<img>`, `<picture>`, `<video>`, `<canvas>` and `<iframe>`, and each element with a background image. That covers player headshots, team logos, news photos, video thumbnails and venue photos.
- every person's name that is not a listing:
  - bylines and author lines;
  - the news notes that credit a reporter by name, blurred whole: ESPN's injury comments ("… of the Locked On Podcast Network reports") and the player page's Rotowire notes;
  - the referees in the box score's officiating crew.

What stays readable:
- the page structure;
- ESPN's interface text and its interface icons (inline SVG);
- headlines;
- team names, scores, statistics, and players' names in the listings.

`reference*.cleaning.json` records what was blurred on each page. Every published reference picture was checked, whole and in zoomed crops. Tallyhorn's pictures are its own artwork and are not blurred.

## Reading the pairs

- **Flags:**
  - Four desktop pairs are flagged "more alike another reference page": game, player, schedule and scoreboard. ESPN's NBA pages share one frame: a scores strip, two navigation bars, a main column and a right rail of news cards. So a page can match a sibling page's frame as well as its own.
  - The phone standings pair is flagged as more alike ESPN's phone scoreboard.
  - The pictures in the reports show each pair as the same kind of page in the same state.
- **Pictures:** Tallyhorn's crests and headshots are real `<img>` files (`gui/public/img/`), but the skill counts pictures of at least 100 × 100 px only. That leaves the game page's 104 px crests and the player page's 150 px headshot, each about 2%. ESPN's logos and headshots in lists are small too; its counted pictures are the right rail's news thumbnails (0–14%).
- **player, 0.51:** ESPN's player page has three columns (a biography column, the main column, and a right rail of news cards) and statistic blocks 268 px tall. Tallyhorn's has the season averages and game log beside the injury report, with no news rail, because Tallyhorn has no news.
- **schedule, 0.61:** ESPN's schedule has a right rail of news cards. Tallyhorn's club page has a rail of injuries and standings, which is not a card grid.
- **watch, 0.75:** ESPN's Where to Watch is a centred column starting at 169 px, with 180 px rows per game. Tallyhorn's rows run the page's full width and are 107 px tall.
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
| My Team (`#/team`) | ESPN Fantasy team page | Exists only inside an ESPN Fantasy league; the contributor has none and did not create one for this submission |
| Matchup (`#/matchup`) | ESPN Fantasy matchup | Same reason |
| Players (`#/players`) | ESPN Fantasy available players | Same reason |
| Claims (`#/claims`) | ESPN Fantasy waivers | Same reason |
| Trades (`#/trades`) | ESPN Fantasy trade page, and NFL Fantasy's trade offer screen | Same reason (NFL Fantasy: the contributor has no NFL Fantasy league either) |
| Fantasy league (`#/league`) | ESPN Fantasy league standings | Same reason |
| Alerts (`#/alerts`) | ESPN app alert settings | Only in the ESPN mobile app; there is no web page |
| Notices (`#/notices`) | A list of past ESPN alerts | ESPN sends alerts as push notifications from its app; no ESPN web page lists them |
| Spoiler mode (Settings, the game page's Show result) | A spoiler-mode or hide-scores setting | ESPN has none; the NBA app's, if offered, is in the mobile app only. The proposal expected this: "otherwise no matching page" |
| Settings (`#/settings`) | espn.com favourites editor | Needs a signed-in ESPN account; the contributor is not signed in to ESPN |
| Where to watch on the game page | The NBA app's broadcaster listing | Only in the NBA mobile app |
| Where to watch on the game page, with a blackout (`#/game/g-20261202-rsb-pah`) | NBA League Pass's blackout guide | NBA League Pass's blackout guide is no longer a page of its own: signed out, `nba.com/watch/league-pass-stream` redirects to the League Pass purchase page, whose only blackout content is a location-specific block (and nba.com refuses a scripted browser). Instead, ESPN's Where to Watch is measured for the channels of a day (`watch`, 0.75); the blackout itself is shown in sequence E2 and covered by business tests T03 and T04. |

No help or support article is used as a pair.

## Privacy

- All references are public pages, captured signed out, with no account, avatar, history or location on them. Third-party pictures and people's names are blurred as described above.
- The facts, reports and README hold no local path, account name or access link:
  - App URLs are recorded as routes, without the Host's port or access token;
  - reference URLs are the public addresses above.
- The Tallyhorn pages show only the synthetic dataset.
