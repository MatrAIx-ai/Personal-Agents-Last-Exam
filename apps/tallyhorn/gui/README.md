# Tallyhorn web page

`index.html` and `src/app.js` are Tallyhorn's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a fan uses for that job, under Tallyhorn's own name, mark and colours:
- **Scores strip:** across the top of every page, as on ESPN, the games of the current day and the day before. The current day is the day of a game in progress, otherwise of the next game. Each game shows both teams, then its score and Final, its period and clock, or its start time. Each links to its game page, and "Full scoreboard" opens Scores.
- **Scores:** a day's games as full-width rows, as on ESPN's scoreboard: the status (Final, period and clock, or start time), both teams with their pictures and their records as of that game (`team_records` of `tallyhorn.games.list`: a final includes the game, an upcoming game shows the record before it, a play-in or playoff game the regular season before it), the score by quarter once final (where recorded) and the total, then the venue, the channels and a link to the game page.
- **Game page:** the score at the top between both clubs' pictures, each team with its record as of the game (`team_records` of `tallyhorn.games.get`); below it the line score (when the game's records hold the score at the end of every period before the last) and both box scores (ESPN's game page). The box scores do not record who started, so there is no starters and bench split. A game from an earlier season says that Tallyhorn keeps box scores for the 2026–27 season only.
- **Right rail:** beside the main column on every league page, as on ESPN:
  - Scores and Standings: **Your teams** (each favourite team's current record and streak, its next game, and whether the account's services can show that game) and **Recent notices** (the three latest, with a link to all of them);
  - the game page: Where to watch, the game's information and the standings with both teams marked, titled by what they show: "Standings now" during a season, "Final 2025-26 standings" once that regular season is over (a play-in or playoff game shows its regular season's), so a past game's page does not pass the season's later records off as the game's;
  - the team page: the team's injuries and the standings with the team marked.
- **Where to watch for a date:** the day's games by start time, each with its channels, the ones the account holds, any blackout, and whether its services can show it (ESPN's Where to Watch).
- **Where to watch:** a panel on each game page with each available channel, the services that carry it and whether the account holds one, each blacked-out channel with its reason, and one line saying whether the account's services can show the game. A region picker answers for another region without changing the account (the NBA app's broadcaster listing and League Pass's blackout guide).
- **Standings, team and player pages:** ESPN is the reference for all three.
  - **Standings:** the table with W, L, Pct, GB, home and away, streak and the record over the last ten. It also has points per game for and against and their difference, computed from the season's final games as `tallyhorn.games.list` returns them. Each column header sorts the table, and the sort is part of the route.
  - **Team page:** the record, the season's whole schedule (results, then upcoming games) and the roster table. Each schedule row stays on one line, with the TV list shortened to its first channel and "+N".
  - **Player page:** season averages, game log (minutes, field goals, threes, free throws, rebounds, assists, blocks, steals, turnovers, points and fantasy points, as ESPN's game log) and injury report.
- **Injuries:** the league's current injury report, as on ESPN's NBA injuries page: every player listed questionable, doubtful or out, grouped by team under its picture, with his position, expected return, status, the latest note and when it was updated, and the right rail.
- **Calendar:** the league calendar by month (draft, free agency, the Summer League, training camps, the NBA Cup rounds, the playoffs), each dated event with its kind, place and a link to the public page it comes from. ESPN has no such page; it serves the off-season months, which have no games.
- **Settings, Alerts and Notices:** region, time zone, held services, favourite teams, spoiler mode per team with the time it was turned on, score alert rules with Add, Edit and Delete, and the notices, newest first (the ESPN app's favourite-team and alert settings).
- **Fantasy:**
  - My Team: the seven slots, then the bench, each player with his next game this week, his games this week (and how many are left), his season average of fantasy points, a starter's fantasy points so far this week, his lock time, Move, Drop, and a week picker;
  - Matchup;
  - Players: available players with their season averages and Add or Claim, 50 to a page;
  - Claims: pending claims in rank order with Move up, Move down and Cancel, then every past claim;
  - Trades: offers to the account with Accept and Reject, its own offers with Cancel, and a Propose form with both rosters side by side, each player's season averages and a running total of each side;
  - the fantasy league's table and waiver order.

  These follow ESPN Fantasy's team, matchup, waiver and trade screens.

**On a phone** (390 px wide; below 620 px), as ESPN's phone pages do:
- the scoreboard shows compact game rows: teams, records and totals, the status and the game link at the right, and the channels on a line below (the venue and the quarters are on the game page);
- the game page's sections run the screen's full width;
- the standings table scrolls sideways under a fixed rank and team column, which shows team abbreviations (the full name is the link's label);
- the rail of favourite teams and recent notices, and Where to watch on the game page, follow the main column as on a desktop.

**Addresses with no page.** A link to a game, team or player that doesn't exist, or an address Tallyhorn has no page for (`#/nonsense`), shows "Not found" with a link to Scores. No section is highlighted for an unknown address.

**Spoiler mode.** The page reads with spoiler mode applied, as the Agent's reads do. A hidden game shows "Score hidden" on every page: the scores strip, the scoreboard, the game page, schedules, player game logs and notices, including those in the rail. Records, averages, fantasy points and the standings' points columns leave it out and say so. Only Show result on the game page, which calls `tallyhorn.games.mark_seen`, reveals it.

**Times and IDs.** Every time is shown in the account's IANA zone from `tallyhorn.account.get`, with the zone's abbreviation (PST or PDT for Ines, WET or WEST for Noa), never with a record's own offset, in UTC or in the browser's zone. No ID is shown: records are named, and people and players are chosen by name.

**Pictures.** Each club's picture is an `<img>` showing a JPEG photograph from `gui/public/img/clubs/` (a Wikimedia Commons photograph of the club's home arena, collected by `dev/collect-pictures.cjs`), which the Host serves from the page's public folder (`root: gui`, `public: gui/public` in the `pale.web` extension of `contribution/gui.json`, as Lyra does). Each has the club's name and "(home arena)" as alt text, and those in long lists load lazily. Players and the account's people show their initials on their club's colour, and a player's own page shows his club's photograph large, with his number in its first line. The **Picture credits** page (`#/credits`) lists every photograph from `gui/public/img/CREDITS.json`; a footer under every page links it at every width (the section tabs link it too, but on a phone that tab is scrolled out of view). See the App README's **Pictures**. The page's icon, `gui/public/favicon.svg` (Tallyhorn's mark, drawn for the App), is declared as `icon` in `contribution/gui.json`; the Host serves it at `/favicon.svg`, and the page links it, so a browser does not ask for a missing `/favicon.ico`.

**Lists.** Tallyhorn's list tools take a limit but no offset. A page that lists everything reads at the tool's largest limit and compares the count with the total the tool reports. Players and Notices show 50 to a page, with "Showing 1–50 of 156 players" and page links, and the page number is in the route. No list is cut without saying so.

**Loading.** Opening another page shows at once which page is coming: the navigation marks its section, and a loading panel replaces the old page's content. A refresh of the same page keeps the content until the new one is ready. A view that a newer navigation has overtaken is never painted. Reads are kept for the state version they were answered at, which every read reports. Every write, game event, injury update and clock move raises the version, and each page load reads the account (and its version) first. So moving between pages repeats only the reads that the new page has not made yet. Core works on one call of an App at a time under a lock, so the page sends its calls one after another rather than letting them wait for the lock. A call refused because the lock was busy ("App is locked; retry later. No write was committed.") is sent again after a short pause, and a write keeps its request ID. When the Host's call to Tallyhorn times out under load (HTTP 400, "MCP request timed out"), a read is sent again twice, after 0.5 s and 1 s. The run's tool list (`/api/tools`) is read the same way. If every attempt times out, the page says in a sentence that it could not be loaded, with Try again, on a navigation, a reload or a direct visit alike; it is never left blank or stuck. The section tabs are built from the page's own list of sections and the address, not from a read, so even a first load whose every read fails shows them, with the requested section marked.

**Styling.** The CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither: pictures take their size from their width and height attributes. `src/view.js` remains the compatible reviewer renderer.

**Data.** Every record comes from Tallyhorn's Agent tools through the Host; the page never calls Infra and keeps no records between renders.

**Routes.** Navigation uses hash routes, because the Host refuses query strings:
- `#/scores/<date>` and `#/watch/<date>`
- `#/game/<game>/<region>`
- `#/standings/<season>/<sort column>`
- `#/club/<team>`, `#/player/<player>`, `#/injuries` and `#/calendar`
- `#/settings`, `#/alerts/<rule being edited>` and `#/notices/<page>`
- `#/team/<week>` and `#/matchup/<week>`
- `#/players/<free_agent|waivers|all>/<page>/<words>`
- `#/claims/<claim>`, `#/trades/<team to trade with>`, `#/trades/offer/<offer>` and `#/league` (a notice's offer or claim link opens that record, marked and in view)

**Writes.** A write sends the version observed by the read that rendered the page, and a request ID that stays the same until the write is answered. A lost response (`connection_lost`), or a write whose call timed out at the Host (it may have been applied), is sent again with the same request ID, up to twice, so Tallyhorn answers with the stored result and cannot apply the write twice; the status line says the first response was lost. Only if every attempt is lost does the page report the dropped connection, keeping the ID for the next click; any other error clears it. On `stale_version` the page shows the conflict, then reads the current state again, so the next try works. Drop, Delete, Cancel claim, Cancel offer and Accept ask for confirmation with a Cancel button. In a run whose policy allows only reads, write controls are hidden and a note says so. Every Tallyhorn error code is shown in plain words.

**Shared state.** As in Lyra, the page and the Agent share one state. While the page is idle it asks for the state version every 3 s and when the window regains focus; when the version has moved (the assistant wrote, a game event or injury update arrived, or time passed), it reads again and redraws in place, with "Updated with the latest changes." It never interrupts a write, a page load, an open dialog or a field being edited. If a check fails even after its retries, the page keeps what it shows and the status line says it may be out of date and that it will try again, until the next good check says "Up to date."; an error message already on the status line is left for the user to read. A browser test can pause these checks by setting `#app[data-auto-refresh=off]`.

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished. A refused write does not re-render: `#status[data-code]` carries Tallyhorn's code. Every element that handles an event carries `data-handles` (for example `click` or `change`), so the browser test can check that each visible control responds.

Start it with `node apps/tallyhorn/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
