# Tallyhorn web page

`index.html` and `src/app.js` are Tallyhorn's business page for the public Web Host (`runtime/web/server.cjs`). The controller owns the views, action labels, forms and record presentation. It imports only `el` from the shared `runtime/web/client.js`.

Each page follows the product a fan uses for that job, under Tallyhorn's own name, mark and colours:
- **Scores strip:** across the top of every page, as on ESPN, the games of the current day and the day before. The current day is the day of a game in progress, otherwise of the next game. Each game shows both teams, then its score and Final, its period and clock, or its start time. Each links to its game page, and "Full scoreboard" opens Scores.
- **Scores and the game page:** a day's games with each game's teams and then its score, period and clock, or its start time and status, and its channels. The game page has the score at the top and, once final, the box score below (ESPN's scoreboard and game page).
- **Right rail:** on Scores and Standings, beside the main column, as on ESPN. It has two parts:
  - **Your teams:** each favourite team's current record and streak, its next game, and whether the account's services can show that game;
  - **Recent notices:** the account's three latest notices.
- **Where to watch for a date:** the day's games by start time, each with its channels, the ones the account holds, any blackout, and whether its services can show it (ESPN's Where to Watch).
- **Where to watch:** a panel on each game page with each available channel, the services that carry it and whether the account holds one, each blacked-out channel with its reason, and one line saying whether the account's services can show the game. A region picker answers for another region without changing the account (the NBA app's broadcaster listing and League Pass's blackout guide).
- **Standings, team and player pages:** ESPN is the reference for all three.
  - **Standings:** the table with W, L, Pct, GB, home and away, streak and the record over the last ten. It also has points per game for and against and their difference, computed from the season's final games as `tallyhorn.games.list` returns them.
  - **Team page:** the record, the schedule and the roster. Each schedule row stays on one line, with the TV list shortened to its first channel and "+N".
  - **Player page:** season averages, game log and injury report.
- **Settings, Alerts and Notices:** region, time zone, held services, favourite teams, spoiler mode per team with the time it was turned on, score alert rules with Add, Edit and Delete, and the notices, newest first (the ESPN app's favourite-team and alert settings).
- **Fantasy:**
  - My Team: the seven slots, then the bench, each player with this week's games and his lock time, Move, Drop, and a week picker;
  - Matchup;
  - Players: available players with Add or Claim;
  - Claims: pending claims in rank order with Move up, Move down and Cancel, then past claims;
  - Trades: offers to the account with Accept and Reject, its own offers with Cancel, and a Propose form;
  - the fantasy league's table and waiver order.

  These follow ESPN Fantasy's team, matchup, waiver and trade screens.

**Spoiler mode.** The page reads with spoiler mode applied, as the Agent's reads do. A hidden game shows "Score hidden" on every page: the scores strip, the scoreboard, the game page, schedules, player game logs and notices, including those in the rail. Records, averages, fantasy points and the standings' points columns leave it out and say so. Only Show result on the game page, which calls `tallyhorn.games.mark_seen`, reveals it.

**Times and IDs.** Every time is shown in the account's IANA zone from `tallyhorn.account.get`, with the zone's abbreviation (PST or PDT for Ines, WET or WEST for Noa), never with a record's own offset, in UTC or in the browser's zone. No ID is shown: records are named, and people and players are chosen by name.

**Artwork.** Team marks and player avatars are drawn on `<canvas>`, seeded by the record's ID, so a team or player looks the same on every page. There are no logos, photos or initials.

**Styling.** The CSS is a constructed stylesheet (`document.adoptedStyleSheets`) layered over the shared `/shared/style.css`. The Host's content policy refuses `style` attributes and `<style>` elements, and the page uses neither: canvas sizes are set property by property. `src/view.js` remains the compatible reviewer renderer.

**Data.** Every record comes from Tallyhorn's Agent tools through the Host; the page never calls Infra and keeps no records between renders.

**Routes.** Navigation uses hash routes, because the Host refuses query strings:
- `#/scores/<date>` and `#/watch/<date>`
- `#/game/<game>/<region>`
- `#/standings/<season>`
- `#/club/<team>` and `#/player/<player>`
- `#/settings`, `#/alerts/<rule being edited>` and `#/notices`
- `#/team/<week>` and `#/matchup/<week>`
- `#/players/<free_agent|waivers|all>/<words>`
- `#/claims`, `#/trades/<team to trade with>` and `#/league`

**Writes.** A write sends the version observed by the read that rendered the page. Its request ID is kept only after a lost response (`connection_lost`), so a retry is the same request; any other error clears it. On `stale_version` the page says so and does not refresh or retry by itself. Drop, Delete, Cancel claim, Cancel offer and Accept ask for confirmation with a Cancel button. In a run whose policy allows only reads, write controls are hidden and a note says so. Every Tallyhorn error code is shown in plain words.

**Render signals.** `#app[data-renders]` counts completed renders and `aria-busy` marks work in progress, so a browser test can tell when a navigation or write has finished. A refused write does not re-render: `#status[data-code]` carries Tallyhorn's code.

Start it with `node apps/tallyhorn/examples/web.cjs` from the repository root; see the App README's [Web page](../README.md#web-page) section and `tests/browser.cjs`.
