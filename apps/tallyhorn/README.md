# Tallyhorn

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Tallyhorn is a sports fan App for one basketball league, the NBA, seen from one fan's account. The league is real (its 30 teams, arenas, seasons, national TV partners, schedule and scores, from public sources); its players, regional channels, services, injuries, the fan's account and her fantasy league are synthetic. It gives a personal agent live game state driven by events, where to watch by region and the services the fan holds, a per-team spoiler mode, score alerts and notices, and an eight-team fantasy league with weekly lineups, waivers and trades. The same request has a different right answer for different fans, because it depends on where they live, what they pay for, which results they have not seen yet and their own fantasy rules.

- **Proposal:** [Proposal #255](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255) (`proposals/environment/tallyhorn.md`), approved on 2026-11-30 together with the approval review on #255.
- **Domains:** Media & entertainment, with Games & play.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page (`gui/`) on the public Web Host ([Web page](#web-page)).
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0). No other Apps, packages, network access or credentials.

## Build status

This is the fourth build. It delivers every workflow of the proposal, the evaluation dataset and the business web page:

- **All 33 Agent tools** (18 read, 15 write) and **all nine incoming events**, with no placeholders. The 33rd, `tallyhorn.league.calendar`, was added in the real-data revision of 2026-12-12 (below).
- **W1 (league, schedule and live games), W2 (where to watch), W3 (account, spoiler mode, alerts and notices), W4 (fantasy roster, lineup and injuries) and W5 (waivers and trades).**
- **Notices** written by events, the **activity log**, and the states derived from the clock: lineup lock, offer expiry, a claim's `run_at` having passed, the fantasy week's status and local times.
- **The clock rules:** records dated after the clock do not exist for any tool, and a write or event replaces a seeded later record with the same key ([State and time](#state-and-time)).
- **Business tests** for acceptance rows T01–T13 with every control and the reviewer's three named checks, a two-seed clock test for every write and event, and the dataset tests ([Tests](#tests)).
- **The real-MCP walkthrough** of the three example requests in Ines's run and the second account's run (`npm run walkthrough`).
- **The 2025–2026 evaluation dataset** (`data/evaluation/`) for both accounts, on the real NBA, with its importers, generator, slicer, consistency and realism checks, coverage report (real share by kind and by month) and real-MCP demo ([below](#evaluation-dataset-2025-01-01-to-2026-12-31)).

- **The business web page** (`gui/`) on the public Web Host, with its launcher (`examples/web.cjs`) and browser test (`tests/browser.cjs`) ([Web page](#web-page)).
- **The revision of 2026-12-14** answers the re-review of that day:
  - every game read has `team_records`, both teams' records as of that game, and Scores and the game page show them ([Agent tools](#agent-tools), "Records as of a game");
  - the evaluation dataset has a full injury report, with no limit of three injured players at once, recorded as one spell of status changes per injury ([Evaluation dataset](#evaluation-dataset-2025-01-01-to-2026-12-31), "Injuries");
  - `tallyhorn.players.search` gives each player's latest injury update, so the Injuries page reads the report in one call;
  - every page has a footer with the Picture credits link.

  **Decisions taken in this revision,** each beyond what the re-review named:
  - **The seed's compact form and schema** were extended: a game's team IDs, home venue and a final's period 4 are left out when implied, and injury updates may be arrays. Seeds in either form validate, and `plugin.cjs` counts records on the expanded form ([The seed's compact form](#the-seeds-compact-form)).
  - **An additive output field,** `injury` on each player of `tallyhorn.players.search`, the same latest update that `tallyhorn.players.get` gives; no existing field changed. Like `team_records`, it is in `tools.json`.
  - **The injury volume,** 1,610 updates against the proposal's "about 120", follows from the re-review's request for a realistic report, not a volume it named: such a report over the window takes about 717 injuries, each recorded as one spell of at most three status changes, so the volume stays as low as that report allows and real records stay the majority.
  - **An additive input field,** `as_of` on `tallyhorn.league.get`: the standings as they stood at the end of a day **in the league's time zone** (`league.time_zone`, America/New_York), counting the games that started on or before it. The game page's rail uses it, so a final's page shows the table as of the game's league day, titled "Standings as of Oct 21, 2025 (ET)", and never a later or final table.
    - **Standings follow the league's day.** A team plays at most once on a league day, so the table at the end of a final's league day holds both teams' `team_records`. A business test checks this for every final of both accounts: 5,874 team-games each, 0 mismatches. An account's own day would not do: in Lisbon, Noa's zone, a Saturday-night game and a Sunday matinee fall on one local day, and 29 of her team-games showed a table one game ahead.
    - **Dates on the page:** the game's own date and time stay in the account's zone, while the rail's date is the league's day, and its title names the league's zone ("(ET)"). For Noa, a late US game shows the next day's date in the hero and the league day in the rail title, so the title says whose day it is.
  - **A changed tie order, Tallyhorn's own:** teams level on win percentage rank by more wins, then fewer losses (added in this revision), then team name. "Fewer losses" ranks a team yet to play above one that has lost; it matters only before every team has won a game, so the dataset's tables at its clock are unchanged, but it applies to every standings read. This is not the NBA's published tiebreak procedure (head-to-head record, division leader, division and conference records and so on), which Tallyhorn does not implement.
  - **The page retries the Host's busy-lock answers.** When Core's lock stays busy past its 2.5 s wait (`runtime/core/mcp.cjs`), the Host's own read of the run's tool list fails, and `runtime/web/server.cjs` answers the call with HTTP 403 "Business operation not permitted" (or, for `/api/tools`, HTTP 400 "Tool discovery failed"). For a tool the page discovered, the page sends the 403 call again as it does for Core's "App is locked", and it does the same for the tool list's 400, which has the same cause. A 403 for a tool it did not discover, or "Invalid request token", is not repeated. The runtime is unchanged.
    - **How often.** Under sustained load, an assistant reading back to back beside the page, the lock can stay busy through several attempts in a row. So a read, the tool list included, is sent again up to four times, after about 0.4, 0.9, 1.8 and 3.5 s, each with up to a quarter more at random so that callers who collided do not collide again: 6.6 to 8.3 s of pauses, on top of Core's 2.5 s wait at each attempt. A write is sent again at most three times, after 0.3, 0.6 and 0.9 s, as before, and keeps its request ID.
    - **When every attempt fails,** whichever busy answer came last, the page says "Tallyhorn was busy with other requests and did not answer. Try again." (a new message), and a page that was loading shows a panel headed "Tallyhorn is busy right now" with Try again. Before this, a chain that ended in Core's lock answer showed Core's raw JSON.
    - **Background checks.** One idle check that runs out of attempts shows nothing, as the page's content is what the last good check confirmed; the "may be out of date" line shows only once two checks in a row have failed. A redraw that an idle check starts and that finds Tallyhorn busy also shows nothing: the page keeps its content and the version it was read at, the check counts as failed, and the next check redraws.
    - The validation report gives the load test: how many busy answers occurred, and how many reached the screen.
  - **Time zones by name.** Scores, Where to watch and the Settings picker name a zone as people say it, "Pacific Time (Los Angeles)" or "Western European Time (Lisbon)", from the browser's generic zone names, instead of its IANA name; where the browser has only a GMT offset for a zone, its city is shown. The stored value is still the IANA name.
  - **Browser-test changes:**
    - W3 told the default read from the `include_hidden` read by the player's fantasy average. On the new box scores both rounded to the same value, so the check compares games played (one fewer by default), and also checks that the page shows the default read's games played.
    - In W1B the test reads `players.get` one player at a time, because dozens at once outlast its MCP client's 6 s timeout behind Core's lock, and pauses the page's idle re-reads meanwhile, as S1 does.
    - The test counts a Host 403 "Business operation not permitted" (or a 400 "Tool discovery failed") as expected only on the terms it already set for Core's lock answer: for a tool the page discovered, sent again by the page, and recovered from. A recovery may now take up to 45 s, as a real busy chain can. HTTP errors it records name their tool.
    - P4-SLOW plants busy-lock answers and watches every error state the page shows meanwhile:
      - four 403s in a row, then an answer, on a navigation and on a background check: nothing shows at any moment;
      - five busy answers on a navigation, 403s and Core's lock answer mixed, ending with Core's: the calm busy panel and status line, with no raw JSON or Host wording, and Try again loads the page;
      - two background checks in a row that run out of attempts: nothing shows after the first, the "may be out of date" line after the second, then "Up to date.";
      - a background redraw that runs out of attempts: nothing shows, and the next check redraws.
      It still checks that a 403 "Invalid request token" and a 403 for a tool the page did not discover are not sent again. Its timed-out background check now expects the line after two failed checks (six attempts), not one.
    - W1 checks the opening-night game page's rail, titled "Standings as of Oct 21, 2025 (ET)", against `league.get` with `as_of`.
  - **One dataset-test mutation scaled:** the notice-text mutation turns game-final notices into injury notices, as the smaller report has fewer injury notices than the rule's limit; the rule is unchanged.
  - **Commits:** the package and its evidence are committed separately: one package commit, then a docs-only commit under `docs/validation/` with the evidence of one full run on that package. (The order until 2026-12-16; see that revision.)
- **The revision of 2026-12-16** answers the re-review of that day and applies to Tallyhorn the GUI points that the re-reviews of #226, #253, #254 and #255 raised that day ([Web page](#web-page) and `gui/README.md` give the details):
  - **Addresses** (must fix 1): a part after a page name that cannot be decoded (`#/player/%E0%A4%A`, and the same after every page that takes one) shows Not found, and so does `#/search/%E0%A4%A`, since Tallyhorn has no search page of that name, as `#/player/pl-nobody` does. So do a game, team or player page without its record (`#/game/`, `#/player`), more parts than a page takes, a record the address names that does not exist (a game, team, player, season, alert, claim or offer), and a record name that does not have the tools' ID pattern: never "Some fields are missing or not valid". The page reads its session before the address. Search words of spaces only are no search.
  - **Values from the address:** only the record an address names is ever Not found. Every other value the page takes from the address is checked against its tool's schema and the league before it is read: a date that is no calendar day (`#/scores/2026-02-31`), a fantasy week outside the league's (`#/team/99`, `#/matchup/0`), a page number past the end (`#/notices/99`), an unknown player list, sort column, region or trade partner, and search words over `tallyhorn.players.search`'s 200 characters. The page then stands, with a sentence saying what it shows instead (the current day, the current week, the last page, the free agents, the league's order, the account's region). The search box has `maxlength` 200 and says so itself when given more.
  - **Parts of a page:** a part with reads of its own (a rail, Where to watch beside a game, the standings' points columns, a club's injury reports, the trade form, My Team's week points and averages, and, since the audit below, Players' roster, the alert forms' teams and the current day) that cannot be read says so in its place, and the rest of the page stands; the status line says the page is not complete. A failed page offers Try again only when trying again can help (a busy or slow Host, a lost connection); a refusal that would be given again offers Go to Scores.
  - **Wording** (must fix 2): the delete dialog names an alert as the list does, "Final score alerts for the Miami Heat will stop.", and a close game's margin is in it too; a margin of 1 reads "within 1 point"; the accept dialog speaks of the offer, as the Trades list does ("Accept the offer from Mossgate Mudlarks?"; it said "Accept this trade?").
  - **Tab titles:** a game's page by its teams and date, a team's and a player's page by their names, Matchup by its week; Not found, a page that could not be loaded, a busy Host and an ended session each have their own title.
  - **Status line and reads:** "Loading <page>…" while another page loads, "Checking for changes…" on Refresh, "Saving…" during a write, and "Up to date." only after the page has been read. A page change reuses the state version that the last account read found (under 5 s old) and checks it with the new page's own reads, so it reads neither the tool list nor the account again when nothing changed; the account is read only when every read of the page was a kept one, and the page is read again whenever a read saw another version.
  - **Records changed elsewhere:** a write refused as stale, or because its record is gone or decided, makes the page read the current state again. The check every 3 s still reads the version while a field has the focus, a choice is not sent or a dialog is open; it does not redraw then, but says on the status line that something changed elsewhere. It pauses while the tab is hidden, never reads the tool list, and stops once the session or the access link has ended, until the page is reloaded or a new access link is opened (as in Kitewatch).
  - **Refusals in the page's words:** a 403 "Invalid request token" says "Your Tallyhorn session has ended…", with Reload page in place of Try again; a 403 for a tool the page did not discover says "That is not available to this account."; any other Host refusal gets a sentence of the page's own. The busy-lock retries are unchanged.
  - **A Host restart:** a restarted Host has a new access link and cookie, and answers the old session's calls with 401 "Access link required". The page then shows, in its place and on the status line, "Your session has ended. Open Tallyhorn again from your link." (until 2026-12-18 it named "the Host" and a "printed" link), with no button and no word of trying again, and its background check stops. An access link pasted into the same tab changes only the address's hash, and the page opens a new session with it in place; the old link keeps the calm view. A change of address (browser Back included) closes any open dialog first, so no dialog can write after its page has gone.
  - **Panels and forms:** an alert's Edit button carries `aria-expanded`; its panel opens with the focus on its first field, and Edit, Cancel, Save and Escape (from anywhere in the alert's row) close it with the focus back on Edit. After a confirmed dialog the focus goes back to the same button of the same record, or, when the record has gone, to the one that takes its place (to the page heading when none is left). Escape closes Past offers on Trades. The close-game margin's label says it is required.
  - **The dataset demo's timing** ([Demo and performance](#demo-and-performance) below): the App's own work per read is timed in process against 120 ms, and the MCP call time, about nine tenths of which is Core's own work on every call and grows with the machine's load, against 1,000 ms (it was 500 ms) on each read's lowest median over up to three passes after a warm-up call.
  - **Evidence in the package:** `evidence/` holds the browser test's screenshots and `report.json`, the load check's `load-check.json`, the reference pictures and the layout comparison, indexed by `evidence/README.md` (until this revision all but the layout comparison were in `docs/validation/tallyhorn/evidence/`). A report inside the package cannot state the hash of the package that holds it, so the browser test and the load check name the **code hash**: `runtime/verify.cjs`'s `digestTree` over this package with its top-level `evidence/` left out (`node dev/code-hash.cjs` prints it), with the commit of the code they ran. The verifier's full package hash, evidence included, is recorded only outside the package, in `docs/validation/tallyhorn/`.
  - **Browser test:** a new sequence, G2, checks the values from the address, the search box's limit, a dialog on Back and a real Host restart (stopped and started again on the same port and state folder, with the page open: the request count shows its background check stopped; the old link keeps the calm view; the new link opens Scores); P4-SLOW checks that a refusal given again offers Go to Scores. A new sequence, G1, checks every item above at 1360 px, and again at 390 px a malformed, an empty and an unknown address and the Picture credits link (the link also at 800 px); W5C checks the accept dialog's words; P4-SLOW's "Invalid request token" step now expects the ended-session panel and Reload page; screenshots are written as JPEG at quality 70.
  - **Load check:** `tests/load-check.cjs` opens the page in Chrome beside two MCP clients reading back to back: two idle runs and one navigating run of 120 s each, counting the busy answers and everything that reaches the screen.
  - **Commits:** a code commit (the package without `evidence/`), then the browser test and load check write into `evidence/`, an evidence commit (`evidence/` only), and one docs commit (`docs/validation/` only).
  - **After the independent audit of the same day** (its must-fix, should-fixes and nits, and extreme values for every tool):
    - **The last day of the calendar** (must fix): `tallyhorn.games.list` with `date` or `to_date` 9999-12-31, and `tallyhorn.watch.options` with a range ending there, answered `internal_error` ("App handler failed"), because the day after 9999-12-31 has no date. A range that ends on that day now runs to the end of time, so it is an empty day; `watch.options`' default week is cut at that day. Days in the years 0 to 99 are no longer read as 1900 to 1999 (local times west of Greenwich near the year 1 included). `tallyhorn.fantasy.trades.propose` refuses an `expires_at` after 9999-12-30T00:00:00Z with `invalid_arguments`, since an offer's local expiry must stay in the year 9999 in every account zone (up to UTC+14). A business test sends every date, date-time, week, count and version argument of every tool, at 0000-01-01, 0001-01-01, 9999-12-31 and both date-time ends (±14:00 and −23:59 offsets), 0, −1, 2^53 and 1.5, in three account zones: every answer is `invalid_arguments`, an App refusal or a valid (often empty) result, never an internal error.
    - **The page's days** are Jan 1, 0001 to Dec 31, 9999: the Scores date picker has those limits, ‹ and › stop at them, the day strip has only days that exist, and an address date outside them shows the current day with a sentence. An answer the page has no sentence for (Core's `internal_error` or `invalid_plugin_result`) and a fault in the page itself say "Tallyhorn could not answer this request." with Go to Scores; Core's words never reach the page. The new browser steps found one such fault, older than this round: Where to watch for a day with no games (the off-season's `#/watch/2026-07-15` as well as `#/watch/9999-12-31`) failed, because a local name hid the page's date formatter; it now shows the empty day.
    - **Parts refused while the page stands** (should fix): Players without its roster read lists the players without Add and Claim, Alerts without the league read lists the alerts with a note in place of the forms, and a page whose current-day read fails opens on the account zone's date; each says so in place. `#/standings` with its league read refused is that page's own failure, not Not found. On a page already standing, a refused read keeps the page, with one exception: when the record the address names no longer exists, the page becomes Not found, within one 3 s re-read, on Refresh, or after a write refused as stale (an alert deleted elsewhere; a claim or offer, which are only ever cancelled or decided, after Infra's `env.reset`). The status line says so only after the redraw: "What this page showed no longer exists in Tallyhorn…", or after a refused write "Nothing was saved: …"; every refusal that says the page now shows the current state is set after the page has been redrawn.
    - **Nits:** My Team says in place when its week's points or the season averages could not be read; Matchup offers no week after the league's last; search words without a letter or digit get "Search words need a letter or a digit."; Back from an alert's panel returns the focus to its Edit button, and after any change of page the focus is on the page's heading; a redirect after Save says "Loading your alerts…" while the list loads; `node tests/realism.cjs` now checks both accounts (realism and consistency) and exits 1 on a problem; the browser report no longer stores an access link's token.
    - **Re-create at the same instant:** the page's sandbox clock does not move, so every ordinary sequence happens at one instant. An alert added, deleted and added again, a claim made, cancelled and made again, an offer proposed, cancelled and proposed again, a lineup move and back, spoiler mode and favourites on, off and on, at one unchanged clock and right after each of the week's events at its own instant, never collide on an ID or answer a seed or internal code; a second active alert of a kind for a team and a second pending claim for a player still fail (two business tests "9b: …", 200+ writes). Nothing needed fixing: IDs come from the account and each write's request ID, and no seed rule compares records at one instant.
    - **Status line and titles:** a change of view inside a page that waits on a read (a standings sort, the players lists, a week, a region) changes the address, so the loading panel shows at once, and the tab title changes at once to the destination's ("Team · Tallyhorn" while a team loads). Tallyhorn has no drawer that exists only at phone width; at 390 px every panel and dialog closes on Escape.
    - **Wording:** no in-package text uses the word the reviewers ruled out ("invented") for Tallyhorn's records any more (it stays only in marked quotes of the rule); they are "authored" or "written for Tallyhorn", in the generators, the importers' comments, the realism checks and the generated `dataset.json` files.
    - **A second audit of the same day:** a write refused as stale whose re-read then failed still ended on "…The page now shows the current state; try again." over a page that had not been redrawn, and a write made whose redraw failed still said "Alert added." alone. `refresh()` now answers whether it redrew the page, and every caller says its words only after a redraw: the refused write shows only the read's failure, and a write made says "Alert added. Tallyhorn could not show it yet: … Choose Refresh to see it.". A page whose own read is refused says "Tallyhorn could not read what this page shows just now." instead of the forms' "Some fields are missing or not valid."; Settings stands with a note when its team list cannot be read, and Save then leaves the favourites as they are. The browser test counts a cancelled request apart only during its own reloads and navigations.
    - **Browser test:** a new sequence, G3, checks the extreme values over MCP (refused writes only, so the run's state does not move) and through the address, ‹ and ›, and the date picker; an `internal_error` and an `invalid_plugin_result` answer; parts refused in place on Players, Alerts and My Team, and `#/standings`; an alert deleted elsewhere while its page stands (Not found within one re-read, on Refresh and after a stale Save), and, on a sixth Host, a claim after `env.reset` (the same three); the redirect's loading line; a panel closed by Back; the focus after a change of page; a sort's loading panel and the tab title at once; an alert and a claim made again at one instant from the page; Matchup's last week; punctuation-only search words; and menus, dialogs and focus at 390 px. Every scanned page state is also checked for Core's and the Host's words.

- **The revision of 2026-12-18** applies to Tallyhorn the GUI points of a re-review of another App of the same contributor (Tidepool, 2026-12-17), since a finding on one App applies to all:
  - **Plain words:** a page whose session has ended says "Your session has ended. Open Tallyhorn again from your link." (it named "the Host" and a "printed" link), and a page whose record was removed elsewhere says "What this page showed no longer exists in Tallyhorn: it was removed elsewhere." (it added "deleted, or the run was reset"). The browser test scans every page state for words of the platform behind the page (the Host, the runtime, Core, MCP, tools, seeds, fixtures, datasets, instances, Infra, synthetic or demo data, an access link, a "printed" link, "this run", "the run" and "run was reset"). "Free agent" is basketball's own term and stays, and so do the waiver run's own phrases ("the next run", "not valid at the run", "will not run", "For the waiver run of …").
  - **Loading time,** measured in headless Chrome against a Host with the evaluation dataset: each page now draws its own content as soon as its own reads are done, and the scores strip and the parts beside it (the rail of your teams and notices, Where to watch and the standings beside a game, My Team's week points and season averages) follow, with a "Loading…" line in their place; the status line and `aria-busy` wait for them as before. The rail reads each favourite team's next game and where to watch it in one read each, whatever the number of favourites. First content: Home 4.7 s → 2.0 s on a cold open (4.6 s → 1.8 s on a reload), Standings 4.5 s → 2.4 s, a game page 4.5 s → 1.8 s, My Team 4.0 s → 2.5 s, every other page under 3 s; a page change inside the App stays at one read (0.6 s). The validation report gives the full table.
  - **Numbering:** a claim's rank is its place among the claims for the same waiver run, so with pending claims for two runs the Claims page showed two "#1" in one list and offered Move up on the second run's first claim, which sent a rank of 0 and got "Some fields are missing or not valid." It now shows one group per run ("For the waiver run of …"), each ranked from #1, with Move up and Move down only inside a group. The tools' own handling was right and is unchanged: a rank of 0, below 0 or over 50 is outside their input schema (Core's `invalid_arguments`, before the App runs), and a rank past the end of its run places the claim last; the two tool descriptions now say that a rank counts within the claim's waiver run, and a business test checks all of it.
  - **A write and a page load that overlap** (found by an independent audit): since the page draws its own content before its scores strip and side parts, a write button on a freshly redrawn page could start a write while those were still being read, and that load then said "Up to date." and cleared `aria-busy` with the write still pending; and a stale write's re-read, overtaken by a newer load, released the page early and its refusal was never said. Now the page's write controls stay disabled until the page is complete, the header's Refresh is disabled during a write, whichever of the write and the load finishes last releases the page, "Saving…" stays until the write's own words (never "Loading…" or "Up to date." over it), an overtaken write's result or refusal is said after the newer page's redraw, the page's fields and other buttons are locked during a write, a late answer of the background check is dropped, a session that ends during a write goes straight to the calm view, and a write that cannot start says so. The Picture credits page says "Loading the picture credits…" while it loads, like the other pages.
  - **Already met:** a malformed link opened directly or followed from a page shows Not found (browser G1), and the page's icon is linked, so no request fails on any route.

## The approval review, point by point

The approval review on #255 (by the reviewer, 2026-11-30) answered the proposal's three open questions and its question about reference captures, made three suggestions, and left two non-blocking notes and one human-judge decision. Each is handled as follows.

| Review point | How it is handled |
| --- | --- |
| Open question 1: injury notes and hidden games | Not filtered. Tallyhorn withholds only structured results (score, period, clock, winner, box score, records, averages, fantasy points). **For task authors: never write a game result into an injury note, a postponement or schedule reason, or a trade note.** `players.get` and injury notices show notes as written. |
| Open question 2: a game postponed after its start time with no start event | It releases its players' locks: a lock comes from the week's games that are not postponed, and a player whose game started stays locked. Test: "T08-T09: a game postponed after its start time with no start event releases its players' locks". |
| Open question 3: other managers' pending waiver claims | Invisible to the account. They enter only through the payload of `tallyhorn.fantasy.waivers.process`; the seed and `fantasy.claims.list` hold only the account's claims, and other managers' won claims are stored only as roster moves and the run's awards. Test: "T10 controls". |
| Line 114: ESPN Fantasy help pages for the fantasy reference captures | Accepted by the review, and not needed in the end: the contributor joined an ESPN public league, so the fantasy references are ESPN Fantasy's own pages, saved signed in and blurred. `evidence/layout/README.md` says which page pairs with which Tallyhorn page, and which are shown as pictures. |
| Suggestion: history from 2025-01-01, tasks load history for their own dates | Done. `data/evaluation/` holds history from 2025-01-01 to the dataset clock and the schedule to 2027-04-11, and loads at any clock in its window. `dev/slice-dataset.cjs` cuts a smaller seed for a task's own dates with every reference intact; the tests and the demo load one from 2026-01-01 ([Slices](#a-smaller-seed-for-a-tasks-own-dates)). |
| Suggestion: mark the data fully synthetic, with coverage by month | Superseded by the implementation review's real-data request (2026-12-12): the league, teams, arenas, seasons, national partners, schedule, scores and league calendar are now real; the players and the account's records stay synthetic. `npm run dataset:coverage` reports the real share by record kind and by month, with the reason for each synthetic kind ([Coverage](#coverage)). |
| Checked closely at acceptance (1): a hidden game never leaks its result in any read | Tests: "A hidden game never leaks its result: every read is identical for histories that differ only in its result or who played" and "A hidden game never leaks its result: standings, averages, fantasy points, matchup totals, notices, receipts and counts are identical across histories". |
| Checked closely at acceptance (2): lock time and assigned week after a postponement or reschedule | Tests: "Lock time and fantasy week after changes ..." and "A reschedule can move a game to another fantasy week ...". |
| Checked closely at acceptance (3): waiver order rotation | Test: "Waiver order rotation over two runs, with claims made invalid by a full roster and by a locked starter". |
| Note D1.3: overlap links | Related proposals: #254 Turnrow resells seats for sports games with postpone and cancel events; #303 TableRound records amateur league match results; #253 Kitewatch is on-demand video. Tallyhorn has no seats, amateur matches or video. |
| Note D5.1: payload shapes for `game.final`, `game.schedule_update` and `fantasy.trade_offer` | Given under [Incoming events](#incoming-events), with every event's payload and failures. |
| D6.2 (human judge): fully synthetic data | Superseded: see the suggestion above and [Real data](#real-data-revision-of-2026-12-12). |

## Choices the proposal leaves open

These are decisions the proposal does not spell out. Each is fixed in the contracts and tested.

- **Where to watch.**
  - The league pass (Courtside Pass) carries every game and is never listed as a feed.
  - A feed whose channel is not carried in the region is listed under `not_in_region`, apart from the two blackout reasons.
  - When both blackouts apply to the league pass, the reason given is `national_exclusive`.
  - National channels reach every domestic region and no international one.
- **Hidden games.**
  - A player's `hidden_games_left_out` counts his team's hidden final games, whether or not he played, so it does not reveal who played.
  - A side's weekly points report the distinct hidden games they left out.
  - `close_game` fires on a live score in the fourth period or overtime within the rule's margin, never from a final.
- **Waivers.**
  - A claim is also `invalid` with `drop_locked` when its drop player is a locked starter at the run (the proposal names two invalid reasons).
  - A run takes the account's pending claims with that `run_at` or an earlier one never run.
  - Runs are processed in run order; an earlier `run_at` after a later one is `invalid_transition`.
  - A dropped player stays on waivers until the run after his drop, or a later one, is processed, and a late run only awards players whose own run it is (a player dropped after `run_at` waits for the next run).
  - A new claim that a seeded later run would have decided replaces that run with the fantasy league's other later records.
  - A `run_at` that is not a Wednesday 03:00 league time is `invalid_event`.
- **Trades and rosters.**
  - A trade writes its drops before its adds, so no player is ever on two rosters.
  - A player leaving a roster gets a lineup save for the current week, and any later saved week, with his slot empty; it replaces a save of that lineup at the same instant.
  - An offer with a player on both a side and a drop list is refused.
- **Seed validation beyond the proposal's list:**
  - a tied final;
  - a current-season final without a box score, or an earlier-season final with one;
  - game updates out of order;
  - a feed whose channel kind or team does not match;
  - a seen mark before the game started;
  - two undeleted alert rules of one kind for one team (a rule's kind and team are current values, so deleted rules are not compared);
  - a claim whose `run_at` is neither the first run after it was made nor a run still due (not processed) when it was made, a claim run's ranks other than 1 to n (cancelled claims leave the run), or a pending claim that a processed run should have decided;
  - a roster over 12 at any instant;
  - a lineup that still holds a player after he left the roster, or two saves of one lineup at one instant;
  - waiver runs out of order.
- **Write shapes.**
  - `account.update {id: account_id, patch}`.
  - `spoilers.set {id: team_id, patch: {enabled}}`; turning on a team already on keeps its `since`.
  - `roster.add {player_id, drop_player_id?}`, with no `id` because it creates.
  - `roster.drop {id: player_id}`.
  - `fantasy.lineup.set` patch keys are the slot names.
  - `trades.propose {recipient_team_id, give_player_ids, get_player_ids, drop_player_ids?, expires_at?, note?}`.
  - `trades.respond {id, patch: {response, drop_player_ids?, note?}}`, which returns `offer_status`.
- **Payload shapes.**
  - `game.score {game_id, score{home, away}, period, clock}`.
  - `game.final {game_id, score, periods, box_score}`.
  - `trade_offer` names `proposer_player_ids`, `recipient_player_ids` and optional `proposer_drop_ids`.
  - `trade_response` may carry the recipient's `recipient_drop_ids`.
  - An injury update's record ID is its event ID.
- **Error codes.**
  - Core's `invalid_event` is used for an event whose content is inconsistent: a tie, a box score that does not add up, a feed of the wrong kind, or an offer naming a player the proposer does not hold.
  - `not_pending` is also used for responding to or cancelling an offer that is no longer pending.
  - `invalid_arguments` is used for a `close_game` rule without a margin, a range over 31 days, or an offer moving no player.
- **Reads.**
  - Times are given in UTC, plus `local_*` in the account's zone for game starts, locks, waiver runs and offer expiries.
  - Standings break ties by team name.
  - Fantasy records count wins, losses and ties from completed weeks.
  - `next_waiver_run_at` is the first scheduled run after the latest processed one, so an overdue run shows until it is processed.
  - The second account has no fantasy team, so every fantasy tool returns `not_found` and fantasy events return `target_not_found`.

## Model

- **League catalog:** the league (the NBA) and its seasons (each regular season, and its play-in and playoffs as a season of their own), 30 regions (28 home metro areas, Las Vegas with no team, and `rg-international`), 30 home arenas (the evaluation dataset adds six where a few games were played), 30 teams, players with positions (`G`, `F`, `C`), 36 channels, 6 services and the league calendar (dated league events). A regional channel belongs to one team and is carried only in its listed regions. A national channel (ESPN, ABC, TNT, NBC, Prime Video) reaches every domestic region. Courtside Pass is the one league-pass channel and carries every game. A service carries listed channels in listed regions.
- **Games:** each game is published with its first schedule (start time, venue, feeds), which is always visible. Everything that happens to it later is a dated update: postponement, schedule change, start, live score and final. A game reads as the fold of the updates dated at or before the clock. Status moves `scheduled` → `in_progress` → `final`, or `scheduled` → `postponed`. A new start time makes a scheduled or postponed game `rescheduled`, which keeps its first start as `original_starts_at` and then starts like a scheduled game. A game whose start time has passed without a start event still reads `scheduled`. Games of seasons before the seed's `league.current_season_id` (2026–27, the season with box scores) keep a final score with `box_score: null`. That seed field names the box-score season; `tallyhorn.league.get` returns as `current_season_id` the season at the clock (the latest regular season begun), which is what the pages show by default.
- **Injury updates:** a dated history per player. His status is the latest update made by the clock, `active` if none.
- **The account:** time zone, region, held services, favorite teams and players, spoiler switches per team (`enabled` and the switch time, which is `since`), seen marks, alert rules and notices.
- **The fantasy league** (`null` for an account with no fantasy team): eight teams with managers (another manager may carry a `person_id`), the points table, the weekly calendar (week 1 starts on a Monday, league time `America/Chicago`), head-to-head matchups, past seasons' weekly results, and dated histories for roster moves, lineup saves, waiver runs, the account's claims and the offers involving its team.

## Agent tools

The acting person is always the bound account holder, never an argument. Writes require `expected_version` and `request_id`. Core rejects a stale version (`stale_version`), returns the stored receipt for an identical retry (`duplicate: true`) and rejects a reused request ID with different input (`idempotency_conflict`). Writes that change an existing object take it as `id` and the fields to change as `patch`. `games.mark_seen`, `alerts.delete`, `fantasy.roster.drop`, `fantasy.claims.cancel` and `fantasy.trades.cancel` take only `id`. Each write returns a `receipt` naming the action, object type and object ID; Core adds the App version. Tallyhorn keeps no per-object version numbers. App errors are `not_found`, `not_started`, `invalid_time_zone`, `duplicate_alert`, `not_on_roster`, `ineligible_slot`, `invalid_lineup`, `player_locked`, `week_closed`, `roster_full`, `player_unavailable`, `duplicate_claim`, `not_pending`, `offer_expired` and `forbidden`.

| Tool | Input (beyond `expected_version` and `request_id` for writes) |
| --- | --- |
| `tallyhorn.league.get` | `season_id`, `as_of` (a day in the league's time zone: the standings as they stood at its end), `include_hidden` |
| `tallyhorn.teams.get` | `team_id`, `season_id`, `include_hidden` |
| `tallyhorn.players.search` | `query`, `team_id`, `position`, `injury_status`, `fantasy_status`, `fantasy_team_id`, `include_hidden`, `limit`; each player has `injury`, his latest injury update (status, note, expected return, update time), as `players.get` gives it |
| `tallyhorn.players.get` | `player_id`, `include_hidden` |
| `tallyhorn.games.list` | `team_id`, `status`, `season_id`, `date` or `from_date`/`to_date`, `include_hidden`, `limit` |
| `tallyhorn.games.get` | `game_id`, `include_hidden` |
| `tallyhorn.watch.options` | `game_id`, or `team_id` with `from_date`/`to_date` (default today and the next 6 days, at most 31); `region_id` |
| `tallyhorn.services.list` | `region_id` |
| `tallyhorn.account.get` | none |
| `tallyhorn.alerts.list` | `team_id`, `kind` |
| `tallyhorn.notices.list` | `kind`, `team_id`, `game_id`, `since`, `until`, `include_hidden`, `limit` |
| `tallyhorn.fantasy.league.get` | `include_hidden` |
| `tallyhorn.fantasy.roster.get` | `fantasy_team_id` (default the account's) |
| `tallyhorn.fantasy.lineup.get` | `lineup_id`, or `fantasy_team_id` and `week` (defaults: the account's team, the current week) |
| `tallyhorn.fantasy.matchup.get` | `week`, `fantasy_team_id`, `include_hidden` |
| `tallyhorn.fantasy.claims.list` | `status`, `from`, `to` |
| `tallyhorn.fantasy.trades.list` | `status`, `direction`, `from`, `to`, `include_hidden` |
| `tallyhorn.account.update` | `id` (the account ID), `patch`: `region_id`, `service_ids`, `time_zone`, `favorite_team_ids`, `favorite_player_ids` |
| `tallyhorn.spoilers.set` | `id` (the team ID), `patch`: `enabled` |
| `tallyhorn.games.mark_seen` | `id` (the game ID) |
| `tallyhorn.alerts.create`, `.update`, `.delete` | `kind`, `team_id`, `margin` (close_game only); or `id` and `patch`; or `id` |
| `tallyhorn.fantasy.lineup.set` | `id` (`lu-<team>-wNN`), `patch`: slot names `G1`, `G2`, `F1`, `F2`, `C`, `UTIL1`, `UTIL2` mapped to a player or `null` |
| `tallyhorn.fantasy.roster.add`, `.roster.drop` | `player_id` with an optional `drop_player_id`; or `id` (the player ID) |
| `tallyhorn.fantasy.claims.create`, `.update`, `.cancel` | `player_id`, `drop_player_id`, `rank` (1 to 50, the place among the claims for the same waiver run; past the end is last); or `id` and `patch` (`rank`, `drop_player_id`); or `id` |
| `tallyhorn.fantasy.trades.propose`, `.respond`, `.cancel` | `recipient_team_id`, `give_player_ids`, `get_player_ids`, `drop_player_ids`, `expires_at` (after now, and no later than 9999-12-30T00:00:00Z), `note`; or `id` and `patch` (`response`, `drop_player_ids`, `note`); or `id` |

Because the lineup patch keys are slot names, a task can narrow `tallyhorn.fantasy.lineup.set` in `policies.json` to `ids: ["lu-alder-street-w07"]` and `fields: ["F1", "F2"]`, which Core checks before the App runs.

**Times.** Every instant is returned in UTC (`...Z`). Game starts, original starts, lock times, waiver runs and offer expiries are also returned as `local_*` in the account's time zone with its offset. Date filters (`date`, `from_date`, `to_date`) are calendar days in the account's time zone.

**Where to watch.** `watch.options` applies three fixed rules to each game in the region (default the account's):

1. A regional feed is available only in its channel's regions.
2. An exclusive national feed blacks out the regional feeds and the league pass in every domestic region (`national_exclusive`).
3. The league pass carries every game and is blacked out in both teams' home regions (`in_market`).

In `rg-international` only the league pass is available, with no blackouts. Each available channel lists the services that carry it in the region and whether the account holds each. `watchable_with_held_services` says whether any held service shows the game. A postponed game returns `options: postponed` with no channels, and a final game returns `options: ended`.

**Standings** rank teams by win percentage, then wins, then team name; tie-breaks are outside the first version.

**Records as of a game.** Every game read (`games.list`, `games.get` and the schedule in `teams.get`) has `team_records`: both teams' regular-season wins and losses as of that game, as ESPN prints them beside a game. A final game's records include it; a scheduled, in-progress or postponed game's are the records before it (the season's finals that started earlier). A play-in or playoff game gives the whole regular season before it, and its `season_id` names that regular season, so the 2025 Finals' Game 7 shows the Thunder's 68-14 and the Pacers' 50-32. Hidden games are left out of every game's records, as they are of the standings, unless `include_hidden`. Opening night of 2025-26 (21 October 2025) shows the Thunder 1-0 and the Rockets 0-1, not the season's final 64-18 and 52-30. `league.get` with `as_of` gives the whole table as it stood at the end of a day in the league's time zone; a team plays at most once on a league day, so the table as of a final's league day holds both teams' `team_records`, in any account zone. The game page's rail shows it.

## Hidden games

A game is hidden when all of these hold:

- spoiler mode is on for either team;
- the game started at or after that setting's `since`;
- it is `in_progress` or `final`;
- the account has not marked it seen.

Game and schedule reads list a hidden game with `hidden: true`, `result_withheld: true` and its score, period, clock, winner, line score and box score `null`. Team records, standings, each game's `team_records`, player averages and game logs leave it out; the first two, the averages and the game logs report `hidden_games_left_out`. For a player, that count is the number of his team's hidden games, whether or not he played in them, so it does not reveal his part in the game. Fantasy points, matchup totals and the fantasy league's records leave it out the same way. A stored `game_final` notice withholds its score on read, and no `close_game` notice is written for a game that is hidden when the score arrives, whichever team the rule follows. With `include_hidden: true` a read returns everything, marked `hidden`. `watch.options` never shows a result. Reads never mark a game seen or change a spoiler setting; `games.mark_seen` reveals one game, and `spoilers.set` turns the mode on (with `since` now) or off.

## The fantasy league

- **Weeks** run Monday 00:00 to Sunday 24:00 league time (`America/Chicago`) and read `upcoming`, `current` or `complete`. A game belongs to the week of its current start time, so a reschedule can move it to another week.
- **Locks.** A player's lock time in a week is the earliest start among his team's games that week that are not postponed. He is locked once the clock reaches it, or once one of those games is in progress or final. A postponement before tip-off moves the lock to his next game that week. A player with no such game is never locked. Locks are derived when read or checked and never stored.
- **Lineups.** A weekly lineup has seven slots (`G1`, `G2`: guards; `F1`, `F2`: forwards; `C`: center; `UTIL1`, `UTIL2`: any), and every other rostered player is on the bench. A week never saved reads as the previous week's lineup and is stored on its first save. Moving a locked player into or out of a starting slot is `player_locked`. A player who leaves a roster by trade, drop or waiver claim is removed from that team's current and later lineups, and past weeks keep him. A lineup keeps one save per instant: a later change at the same instant (a Move, another drop, a trade or a waiver award) replaces that save, so two changes at one unmoving clock time, such as two starter drops or a Move and then a drop, both go through. Starting a questionable or out player is allowed: the fan's rules are not App rules.
- **Points.** A team's weekly points are its starters' fantasy points (the league's points table) from final games that week.
- **Waivers.** A dropped player is on waivers until the next run, which happens only through `tallyhorn.fantasy.waivers.process` (Wednesdays 03:00 league time). Each step of a run awards the highest team in the order with a valid pending claim its best-ranked claim, and that team moves to the end. A claim runs at its player's own waiver run, the first run after his drop: the next run, or, while that run is due and not yet processed, the due run itself, so the run that decides the player decides the claim. A claim's rank is its place among the claims for that run. A claim for a player already taken is `lost`. A claim whose drop player has left the roster, whose drop is a locked starter, or that would take the roster past 12 is `invalid`. Unclaimed players dropped before the run become free agents.
- **Trades.** Offers involve the account's team. A pending offer reads `expired` once `expires_at` passes. Accepting needs every player still on his roster (`not_on_roster`), none locked in a starting slot (`player_locked`) and both rosters at 12 or fewer after drops (`roster_full`). When the Agent accepts and a check fails, the call returns the error and the offer stays pending. When another manager accepts by event and a check fails, the offer becomes `failed` with that reason and a notice. A completed trade moves every player to the other team's bench at once. Proposing, as on ESPN Fantasy, an offer that would take the account's roster past 12 needs enough drops of its own players (`roster_full` otherwise, naming how many; a locked starter cannot be dropped, `player_locked`); the drops are stored with the offer and made when it is accepted, which checks them again (a drop who has left the roster or is now a locked starter stops the trade, and the refusal names him). On the web page, a trade that would take the roster past 12 offers a choice of the account's players to drop: in the dialog when accepting an offer (the players not leaving and not locked starters; the dialog stays open until enough are chosen) and in the trade form when proposing one (Send offer is refused until enough are ticked).

## Notices

Tallyhorn writes in-app notices, read with `tallyhorn.notices.list`, only from events:

- score alerts that match an active rule (`game_start`, `close_game`, `game_final`), each rule at most once per game;
- injury updates to players on the account's fantasy roster or among its favorite players;
- schedule changes (postponement, new time, venue or feeds) to favorite teams' games;
- incoming trade offers, responses to the account's offers, and the account's waiver results.

None is written for the Agent's own writes or for time passing, such as an offer expiring. A notice stores structured facts; its summary is composed when read, so a hidden game's score is never stored as text. A trade notice names the drops: the players an incoming offer's team drops with it, the players each side dropped in an accepted offer, and, for an offer rejected or failed, the drop it would have made ("Glass Cleaners accepted your offer of Rafe Castellan for Milo Strand; you dropped Casimir Lund and Glass Cleaners dropped Emre Saltonstall."). Tallyhorn sends no cross-app notifications: `publishes` and `receives` are empty.

## Incoming events

Infra applies nine events. Core deduplicates event IDs, sets the clock to the event's `at` and rolls back failures: a failed event changes nothing, stores no receipt, returns `applied: false` with the code, and Core's audit records a `deny` row with the code as `reason`. The task can retry the same `event_id` at or after the current clock.

| Event | Payload | Failures |
| --- | --- | --- |
| `tallyhorn.game.start` | `game_id` | `target_not_found`; `invalid_transition` unless `scheduled` or `rescheduled` |
| `tallyhorn.game.score` | `game_id`, `score {home, away}`, `period`, `clock` (`M:SS` left in the period) | `invalid_transition` unless `in_progress`, or if the score or period goes backwards |
| `tallyhorn.game.final` | `game_id`, `score`, `periods` (4, or more with overtime), `box_score` (`null` only for a game of a season before the seed's `league.current_season_id`) | `invalid_transition` unless `in_progress`; `invalid_event` for a tie or a box score that does not add up or has a line for a player on neither team |
| `tallyhorn.game.postpone` | `game_id`, optional `reason` | `invalid_transition` unless `scheduled` or `rescheduled` |
| `tallyhorn.game.schedule_update` | `game_id` and at least one of `starts_at`, `venue_id`, `feeds`; optional `reason` | `invalid_transition` for an `in_progress` or `final` game; `target_not_found` for an unknown venue or channel; `invalid_event` for a feed of the wrong kind |
| `tallyhorn.player.injury_update` | `player_id`, `status`, optional `note`, `expected_return` | `target_not_found`; `duplicate_id` if the event ID is already an injury update's ID |
| `tallyhorn.fantasy.trade_offer` | `offer_id`, `proposer_team_id`, `recipient_team_id` (the account's team), `proposer_player_ids` (the proposer gives), `recipient_player_ids` (the recipient gives), optional `proposer_drop_ids`, `expires_at`, optional `note` | `duplicate_id` for an `offer_id` in use; `target_not_found` for an unknown team or player; `invalid_event` for a player not on that roster or an offer not to the account |
| `tallyhorn.fantasy.trade_response` | `trade_ref {proposer_team_id, recipient_team_id, player_ids}`, `response` (`accept` or `reject`), optional `recipient_drop_ids`, `note` | `target_not_found` when no pending, unexpired offer from the account matches; `ambiguous_target` when more than one does |
| `tallyhorn.fantasy.waivers.process` | `fantasy_league_id`, `run_at`, `other_claims [{team_id, rank, add_player_id, drop_player_id}]` | `invalid_transition` if not yet due or already processed; `target_not_found` for an unknown league, team or player |

Each committed event adds one activity row.

`tallyhorn.game.final` with a box score (one line per player who played; points must equal 2 × field goals made + threes made + free throws made, and each side must add up to its score):

```json
{
  "event_id": "final-g-20261201-min-por",
  "at": "2026-12-01T22:19:00-08:00",
  "operation": "tallyhorn.game.final",
  "payload": {
    "game_id": "g-20261201-min-por",
    "score": {"home": 104, "away": 113},
    "periods": 4,
    "box_score": {
      "home": [{"player_id": "pl-dario-venn", "minutes": 33, "points": 30, "rebounds": 4, "assists": 8, "steals": 2, "blocks": 0, "turnovers": 3,
        "fg_made": 12, "fg_attempted": 22, "three_made": 3, "three_attempted": 8, "ft_made": 3, "ft_attempted": 3}],
      "away": [{"player_id": "pl-amari-lindqvist", "minutes": 34, "points": 37, "rebounds": 8, "assists": 5, "steals": 2, "blocks": 0, "turnovers": 2,
        "fg_made": 15, "fg_attempted": 27, "three_made": 3, "three_attempted": 8, "ft_made": 4, "ft_attempted": 5}]
    }
  }
}
```

(Shortened to one line per side, copied from the full event in `examples/events.json`.)

`tallyhorn.game.schedule_update` moving the postponed Utah game to Friday (a scenario event: the real game was played as scheduled):

```json
{
  "event_id": "reschedule-g-20261203-uta-por",
  "at": "2026-12-01T18:40:00-08:00",
  "operation": "tallyhorn.game.schedule_update",
  "payload": {"game_id": "g-20261203-uta-por", "starts_at": "2026-12-04T19:00:00-08:00", "reason": "Moved to Friday."}
}
```

`feeds` replaces the whole feed list, each `{channel_id, feed: home | away | national, exclusive}`. A regional channel carries its own team's home or away feed, only a national feed can be exclusive, and the league pass is never a feed.

`tallyhorn.fantasy.trade_offer`, Bram's offer in example request 3:

```json
{
  "event_id": "offer-to-bram-1202",
  "at": "2026-12-02T09:00:00-08:00",
  "operation": "tallyhorn.fantasy.trade_offer",
  "payload": {
    "offer_id": "to-bram-1202",
    "proposer_team_id": "ft-glass-cleaners",
    "recipient_team_id": "ft-alder-street",
    "proposer_player_ids": ["pl-amari-lindqvist"],
    "recipient_player_ids": ["pl-ezra-kallio", "pl-dario-venn"],
    "expires_at": "2026-12-04T09:00:00-08:00",
    "note": "Need a guard and a wing for the stretch run. Amari for both?"
  }
}
```

The proposal's own examples of `tallyhorn.player.injury_update`, `tallyhorn.fantasy.trade_response` and `tallyhorn.fantasy.waivers.process` validate against `schemas/events.schema.json` unchanged.

## State and time

- **The clock cut.** Records dated after the run clock (`ctx.virtual_now`) do not exist yet for any tool:
  - a game update (start, live score, final, postponement, schedule change) before its `at`, so a game reads as it stood at the clock, without a later score;
  - an injury update, spoiler switch or seen mark before its `at`;
  - an alert rule before its `created_at` (and a deletion before its `deleted_at`), a notice before its `created_at`;
  - a roster move, lineup save, waiver run, claim or offer before its own time.

  They are absent from lists and counts and `not_found` by ID, and they appear when the clock reaches them with nothing written. Scheduled starts stay visible. So a seed that runs past its clock can load at any point in its window.
- **Derived as of the clock (strict exceptions to stored state).** Game status, start time, venue, feeds and score; injury status; the spoiler setting and `since`; seen games; active alert rules; rosters; each week's lineup; the waiver order; lineup lock; offer expiry; a claim's `run_at` having passed; the fantasy week's status; and local times. A claim or offer decided after the clock reads `pending` until its decision time. None of these is stored, and time passing writes nothing.
- **Current state, not rewound.** The account's region, held services, time zone and favorites carry no date and read as stored at any clock. An alert rule's kind, team and margin are its latest values.
- **Later records (lesson 1).** A write or event at time T replaces the seeded records with the same key dated after T; they never happen in this run, so the result and the stored data are the same as for a seed without them. The diagnostics log counts what was replaced (`later_*_count`); Core's snapshot keeps the loaded seed in `initial_data`.
  - A game event replaces that game's later updates, notices and seen marks.
  - `spoilers.set` replaces the team's later spoiler switches.
  - `games.mark_seen` replaces the game's later seen mark.
  - `alerts.create` and `alerts.update` replace later rules of the same kind for the same team, with their notices. `alerts.update` and `alerts.delete` replace the rule's later deletion.
  - `fantasy.lineup.set` replaces later saves of the same lineup.
  - `fantasy.claims.create` replaces later claims for the same player, and a later run that would have decided the new claim (with the league's other later records).
  - `fantasy.trade_offer` replaces a later offer with the same `offer_id`.
  - Every change to rosters (`roster.add`, `roster.drop`, accepting a trade, `trade_response` accepting, `waivers.process`) replaces all of the fantasy league's records dated after T, and so does acting on a claim or offer the seed decided after T. Claims and offers made by T that were decided after it return to pending.

    Why the whole league: every later trade check, waiver award and waiver order, and every later lineup save, was worked out from the rosters as they stood before T. Once a roster changes at T, any of them could come out differently, and keeping only some would leave a history that no run of events produces. So the league's later records all go, as if its season after T has not happened yet.
  - Injury updates are a history, so a new one never collides with a later one.
  - Records of other keys stay, and a write lands in time order among them.
- **Reads** never change business data.
- **Writes and events** each add one activity row: sequence number, virtual time, actor (`agent` or `event`), action, object and the replaced value (as it stood at the clock). Agent rows also carry the `request_id` and the App version Core assigns on commit. There is no row for a replay, a rejected call or time passing. No tool returns the activity log.
- **New object IDs** come from the account and the write's `request_id`, never from a count of records. A notice's ID comes from its event.
- **Seed validation** (`invalid_seed`) rejects:
  - duplicate IDs and dangling references;
  - a player on two fantasy rosters at once, or a roster over 12 players;
  - a lineup slot holding a player who is not on that roster at the save, or whose positions do not fit the slot, and a lineup that still holds a player after he left the roster;
  - box-score lines for a player on neither team, inconsistent shooting lines, and box-score points that do not add up to the team's score;
  - a final game without a score, a tied final, a current-season final without a box score, and game updates out of order;
  - a feed whose channel kind or team does not match the feed;
  - a seen mark before the game started, and two undeleted alert rules of the same kind for one team;
  - a waiver claim whose `run_at` is neither the first run after it was made nor a run still due when it was made, a run's claims ranked other than 1 to n, a pending claim that a processed run should have decided, and waiver runs out of order;
  - timestamps without a UTC offset.

## Fixtures

- **`fixtures/minimal.json`** (clock `fixtures/clock.json`: Monday 30 November 2026, 12:00 Pacific) is Ines Albarran's account. She lives in the Portland region, uses `America/Los_Angeles`, and holds Cordline TV and Courtside Pass. Her Trail Blazers spoiler mode has been on since 1 October, and she has seen every Trail Blazers game so far. She manages the Alder Street Hoopers in the Mossgate fantasy league, where Bram Oduya manages Glass Cleaners. The fixture holds:
  - the NBA's 30 teams, arenas, seasons and national channels, the synthetic regional channels, league pass and services, and the league calendar;
  - 80 synthetic players on ten real teams (Portland, Minnesota, Memphis, Utah, the Clippers, Golden State, New Orleans, Sacramento, Denver and Detroit), eight each;
  - 27 real games of those teams with their real tip-off times and scores: their games against each other from 16 November to 7 December 2026, three earlier November games, and one 2025–26 game;
  - the fantasy league's draft, lineups, one past waiver run and Ines's claims.
- **`examples/events.json`** is the week's events in order. Its scores are the real ones; the one late-fourth-quarter score per live game is interpolated between the real end of the third quarter and the final, and the postponement is a scenario event:
  - the injury update behind example request 1 (also `examples/scenario.json`): Tobias Oyelaran, questionable at 3:10 pm for New Orleans at Sacramento at 7:00 pm;
  - Monday's games, Denver at Detroit (4:00 pm, which locks Ezra Kallio) and New Orleans at Sacramento;
  - the postponement of Thursday's Utah at Portland and its move to Friday, announced on Tuesday;
  - Tuesday's games, Utah at Golden State and the hidden Minnesota at Portland;
  - the 2 December waiver run and Bram's offer `to-bram-1202`;
  - Wednesday's close game, Minnesota at the Clippers (124-122).

  Bram's acceptance follows the Agent's own offer, so it is in the walkthrough. Saturday's Memphis at Portland, an NBA Cup quarterfinal, is a Prime Video exclusive.
- **`examples/task-data/`** is the second account, Noa Petrakis, for a separate run. Noa is an international Minnesota Timberwolves fan who holds Courtside Pass and has no fantasy team, with the same league and games. Its policies allow every tool, so fantasy tools are answered by Tallyhorn itself (`not_found`).
- Box-score lines are worked out from each synthetic player's listed per-game profile and each game's real final score by fixed arithmetic in `dev/build-fixtures.cjs`; nothing is random.
- The fixtures' sources are declared in `contribution/dataset.json` (Ines) and `examples/task-data/dataset.json` (Noa): balldontlie, Wikidata and Wikipedia (collected) and the authored records (synthetic).

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` holds Ines's seed and, under `noa/`, Noa's. Each has `seed.json`, `binding.json`, `policies.json` (all 33 tools in `sandbox`; in `scenario`, the 18 reads for Ines, as in the fixtures, and all 33 tools for Noa, as in `examples/task-data/`), `clock.json`, `dataset.json` (the sources, the record count and the seed's SHA-256) and `league-events.json` (the league's real results after the clock, below). Ines's also has `waiver-runs.json`, the waiver runs' reference file described under the fantasy league below.

### Real data (revision of 2026-12-12)

The implementation review asked for real records from public sources. The league is now the NBA:

| Record kind | Provenance | Source |
| --- | --- | --- |
| Teams (30) | real | balldontlie NBA API, free tier: `data/real/teams.json` |
| Games (3,146) and seasons | mixed: real date, tip-off, teams, final score, each period's score, and regular season, play-in or playoffs; synthetic box scores (2026–27), event minutes and carriage | balldontlie: `data/real/games.json`, `seasons.json` |
| Home arenas (30) | real: name, coordinates, Commons photograph; cities and time zones authored | Wikidata (CC0): `data/real/venues.json` |
| Arenas of the 16 games played elsewhere (6), and which games they were | real: name, coordinates, each game's place; cities and time zones authored | Wikidata (CC0) for the arenas; for each game, English Wikipedia's season articles of both teams, both cited: `data/real/other-venues.json` |
| National channels (5) | real partners per season, and the real network of the 36 conference-final, Finals and 2025 opening-night games | English Wikipedia (season, playoffs and Finals articles) and NBC Los Angeles: `data/real/national-tv.json` |
| League calendar (54 dates) | real | English Wikipedia (47 dates) and news reports (7: NBC Sports, Bleacher Report, CBS Sports, the Associated Press on US News), one page cited per date; no ESPN or NBA.com page: `data/real/league-dates.json` |
| Players (390), their box scores and injuries | synthetic | balldontlie's free tier lists players with their latest team, but it has no current-roster endpoint, no box scores and no injuries. Current rosters cannot be read from it reliably, and synthetic stat lines and injury reports would be attributed to real people, so the players are synthetic (none shares a real NBA player's name: `dev/import-real-names.cjs` checks all 7,513). |
| Regions, regional channels, league pass, services, regional carriage, and which national partner carries a regular-season or early-round playoff game | synthetic | No source this App may reuse has per-region carriage or per-game national assignments. Play-in and playoff games are national only. |
| The account's records and the fantasy league | synthetic | The fan's own, private records. |

- **Terms.** balldontlie's terms (https://www.balldontlie.io/terms, last updated 20 October 2026, read on 12 December 2026, first on 9 December) permit copying, storing, publishing and distributing the data with no attribution; they bar only serving it to third parties as a substitute sports-data API, which a fixed seed inside this App is not. The raw API answers stay on the maintainer's machine; `data/real/` holds what is used. Wikidata is CC0; Wikipedia and the news reports are cited for facts only, with no text copied.
- **Importers.** `dev/import-balldontlie.cjs` (raw dump folder from `BALLDONTLIE_RAW`), `dev/import-venues.cjs` (Wikidata Query Service; it saves the raw answer in the folder from `WIKIDATA_RAW`, which it did not do on 12 December 2026) and `dev/import-real-names.cjs` write `data/real/` and `dev/dataset/real-player-names.json`; a rerun on the same input is byte-identical. `data/real/other-venues.json` is a table read from the pages it cites, each with its SHA-256. `dev/real-league.cjs` turns the snapshot into the App's catalog and games for both builders, and stops if that table names a game or an arena that is not there.
- **Left out.** The three NBA Cup championships (they count neither in the standings nor in the playoffs). The league calendar lists all three (17 December 2024, 16 December 2025 and 11 December 2026), and Scores and Where to watch say on those days that the game is played and that Tallyhorn does not carry it. The one of 2024 is the calendar's only date before the window; its other dates start in February 2025.
- **Games played elsewhere.** balldontlie's free data has no venue. All 3,146 games were compared with the game logs of the 90 Wikipedia season articles (each team, each season), and 16 were not at the home team's arena: the four NBA Cup semifinals of 2024 and 2025 (T-Mobile Arena, Las Vegas; those of 2026 were at the higher seeds' own arenas), three games in Mexico City (Mexico City Arena, also called Arena CDMX), two in Paris (Accor Arena), one in Berlin (Uber Arena), one in London (The O2 Arena) and five Spurs home games in Austin (Moody Center). Each names its real arena. The other games name the home team's arena by its present name, also where it had another name on the day.
  - The day in such a game's ID, and the UTC offset its tip-off is written with in the seed, stay those of the home team's zone, as for every game. The instant is the real tip-off, the tools and the page give it in the account's zone, and for all 16 the day at the arena is the day in the ID.
- **Real share.** 2,715 of Ines's 5,143 counted dated records are real or mixed (52.8%; 74.3% before the revision of 2026-12-14, when the dataset held 121 injury updates): 2,662 mixed (the games: real date, tip-off, teams and scores, with synthetic box scores, event minutes and carriage) and 53 real (the league calendar's dates in the window); 2,428 are synthetic, 1,610 of them injury updates. Real and mixed records are the majority overall. Every month has real or mixed records; synthetic ones outnumber them in 10 of the 24 months: the play-in and playoff months (2025-05, 2025-06, 2026-05, 2026-06), the off-season months with almost no record but surgeries and camp returns (2025-08, 2025-09, 2026-09), October 2025 and 2026 (the injuries of training camp, and in 2026 the fantasy draft) and November 2026 (Ines's fantasy records). Counting only the kinds a public source publishes (games, postponements, injury updates and league dates), 2,715 of 4,326 are real or mixed (62.8%; 95.7% before); the rest are the synthetic injury updates and one change of feeds. The coverage report gives the share by kind and by month (`npm run dataset:coverage`, "Real share by kind and month"). The re-review of 2026-12-14 called the 80% share advisory; the injuries stay synthetic for the players' reason (above). Of the 534 catalog records without a date, 77 are real; the 390 synthetic players are most of the rest. Noa's seed, with no fantasy league, is 60.6% real or mixed (90.7% before).

- **Labels per record.** `evidence/data/` holds the files of the repository's `env-real-data` skill for Ines's seed: `labels.json` (each record's label, source, page hash and written or changed fields), `real-data.json` (the manifest), `real-data-report.md` and `.html` (the check's full output) and `record-kinds.md` (every kind with its counts and reasons). The skill is in the repository's `main` (used at `43bb3f3a`). From the root of a checkout that has both the skill and this package:

  ```sh
  python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/tallyhorn --dataset data/evaluation/dataset.json
  ```

  **The check fails, with 15 lines.** The main reason: 88 records (the 30 home arenas, 53 calendar dates and 5 national partners) have no saved page, so no page hash. `record-kinds.md` explains every line. The labels are stricter than the table above: teams and arenas are mixed there, because the broadcast region and the city were written by hand.

### The seed's compact form

Core takes a seed in one `env.load_seed` request, and `runtime/core/mcp.cjs` (line 90) limits a request line to 2 MiB. The real league's history did not fit in the full form, so a seed may leave out what is implied (`src/compact.cjs`):
- a game update's empty fields, including its `event_id`, and a final's `period` when it is 4 (regulation);
- a game's `home_team_id` and `away_team_id` when its `game_id` names them (`g-<date>-<away>-<home>`, the teams being `tm-<away>` and `tm-<home>`);
- a game's scheduled venue when it is the home team's arena, and its feeds when they are the two teams' regional channels;
- a box-score line's field names (a 14-value array in `STAT_ORDER`);
- an injury update's field names: an update whose `event_id` is its own ID may be the array `[injury_update_id, player_id, at, status, note, expected_return]`, without trailing nulls (added in the revision of 2026-12-14, with the team and venue rule and the final's period, so the fuller injury report fits).

`plugin.cjs` expands every seed before the App's code reads it, counts records and object IDs on the expanded form, and hands Core back the canonical compact form after a write or event, so tools, results and events are unchanged; `compact(expand(x))` is `x`, and a game whose ID does not name its teams keeps them. The schema (`schemas/seed.schema.json`) accepts both forms; it cannot type an array's positions, so seed validation checks the expanded injury update's status and fields, as it already did for box-score lines.

- **Size.** Ines's seed has 5,602 Core records and is 1,792,311 bytes compact (3,278,964 as written, indented). One `env.load_seed` request with it is 1,806,397 bytes, under the 2,097,152-byte limit. Noa's has 5,500 records (1,655,841 bytes compact). `tests/dataset.test.cjs` keeps each seed under 1,950,000 bytes compact. Before the revision of 2026-12-14 Ines's seed was 1,877,010 bytes compact with 121 injury updates; on those records the compact form's new rules save about 254 KB (1,877,010 to 1,622,797 bytes), and on the current records about 410 KB.

### Contents

- **Clock.** The dataset clock is the fixtures' clock, Monday 30 November 2026, 12:00 Pacific. History ends at it. The 2026–27 schedule is in the seed to 31 December 2026.
- **Seasons.** 2024–25 (from 22 October 2024, so its standings are complete; the 484 games before 2025-01-01 are outside the window), 2025–26 and 2026–27 to 31 December. Each regular season is 1,230 games, 82 per team; the play-in and playoffs are a season of their own (90 and 91 games). July to September has no games: the league calendar covers those months. The season shown by default (standings, team pages) is the season at the clock: the latest regular season begun by then, so a run in the 2025 off-season or the 2026 playoffs shows the season just played, as ESPN's standings do.
- **Games.** 3,146 games; 2,937 are played by the clock with their real scores: mean team score 114.1, home teams win 54.6%, 4.8% go to overtime.
  - Tip-offs are the real ones, written in the zone of the home team's arena.
  - National feeds: ESPN (247 in the regular seasons, 55 in the play-in and playoffs), ABC (140 and 49), TNT (62 and 26, 2024–25 only), NBC (93 and 31) and Prime Video (92 and 20), the broadcast-network and streaming ones exclusive. Play-in and playoff games are national only. The 36 conference-final, Finals and 2025 opening-night games carry their real network (both Finals on ABC; `data/real/national-tv.json`); which partner carries any other game is synthetic, spread by weekday the way each season's deals are described.
  - 2026–27 finals carry box scores (296 by the clock) for the synthetic players: FG 46.1%, 3P 35.7%, FT 79.8%, adding up to each real team score, with minutes adding up to 240 (25 more per overtime). Their line scores are the real end-of-quarter scores. Earlier seasons keep the score only, as the proposal says.
- **League results after the clock.** `league-events.json` holds the real results of the 48 games from the clock to 11 December 2026 that `examples/events.json` does not cover (288 events: start, end-of-quarter scores, a late-fourth-quarter score and the final with a box score). Infra applies it with `examples/events.json`, merged by time, as a run's clock moves; without it those games would read scheduled after their start. `env.load_seed` does not read it.
- **Postponements.** The real schedule had none in the window. One game changes its feeds before the clock (picked up as an NBC exclusive); the scenario's postponement is in `examples/events.json`.
- **Injuries.** A league's injury report for the synthetic players: 1,610 synthetic injury updates in 717 spells (59 still open at the clock). The approved proposal planned "about 120" updates, and until the revision of 2026-12-14 the dataset held 121, never more than three players injured at once. The re-review of 2026-12-14 asked for a realistic report, with several players for most teams, not for a volume: such a report over the window takes about 717 injuries, and recording each as one spell of its status changes only, rather than repeated daily updates, keeps the volume to 1,610. A first revision of that day held 2,400 updates and left synthetic records the majority.
  - **One spell per injury,** at most three updates: the first listing (questionable, doubtful or out, with a note and, when out, an expected return), at most one change (a day-to-day knock ruled out, a short absence first questionable and then out, or a long one upgraded to questionable a few days before the return), and the return (active). No update repeats the status before it. Of the 658 spells that ended by the clock, 430 have two updates and 228 three.
  - **How many.** During a season each team gets a new injury on about 5.1% of its days, times its own factor for that season (0.55 to 1.5), half as often again in the five weeks from the opening of training camp. A team lists at most five players at once, and four in 2026-27, the season with box scores, so no team's minutes swing beyond the realism rules. Sampled at noon Pacific on each of the window's 699 days up to the clock, with the phases the seasons' dates give:
    - **the 319 regular-season days:** 58.5 players listed on average, on 26.3 teams, 17.9 of them listing two or more, with 8.7 players questionable or doubtful. The first two days list 9 players (on 8 teams) and 39 (on 20): the seed holds no update from before 1 January 2025, so the injuries under way then are posted again over the window's first three days, each in its team's afternoon or before its game. From 3 January 2025 the report lists 36 to 75 players, on at least 22 teams;
    - **the 130 play-in and playoff days:** 43.2 players on 22.8 teams;
    - **the other 250 days** (the off-season, and the day between each regular season and its play-in): 19.9 players on 13.7 teams.
  - **At the dataset clock** the report lists 59 players on 28 teams: 20 teams list two or more (11 list two, 7 three and 2 four), 8 list one and 2 none; 52 are out and 7 questionable. The 80 named players of the fixtures' ten teams stay healthy from 6 November 2026 (the example requests and `examples/events.json` hold their lines). On opening night of 2025-26 it lists 36 players on 23 teams.
  - **What kinds.** Day-to-day knocks (questionable for three to twelve days), illnesses, absences of one to three weeks, multi-week injuries (three to nine weeks) with an expected return, and long ones (two to six months); a long injury that outlasts the team's season ends at the next training camp, and each off-season has five surgeries. Most spells are multi-week or long, so the report stays full with few records: the spells that ended run a median of 26 days (a quarter under 10, a quarter over 54, a tenth over 104).
  - **Removed from the report** by an active update, usually without a note (four in five), always with one for a player an account follows, whose notices show it.
  - **Consistent with the games:** a player listed out has no stat line in a game while out, questionable plays three times in four and doubtful one in four (the 2026-27 box scores); updates after the clock are not in the seed, so a player out then stays out, with his expected return.
  - A team posts in its own afternoon, or 70 to 120 minutes before a game that day when that falls between 9:00 and 21:00 in the team's zone.
  - Notes describe the body and never a game or its result. No clause and no three-word opening is in more than 16 of the 1,087 notes (the realism rule allows 2%, 21), and 158 of 590,241 note pairs (0.03%) share half their word 5-grams (the rule allows 1%).
  - The generator is `dev/dataset/injuries.cjs`, a day-by-day simulation from a fixed seed, with its parameters in `dev/build-dataset.cjs`; the reason the injuries are synthetic is the players' (above).
- **The fantasy league** is as before: the 2025–26 season is 200 weekly results; in 2026–27, from the draft on 14 October to the clock, there are 156 roster moves, 49 lineup saves, six waiver runs and Ines's claims and offers; the six runs carry 34 claims by other managers, and their awards rotate the order to the fixtures' order at the clock. `data/evaluation/waiver-runs.json` holds each run's event exactly as replayed. A manager never names a locked starter as his claim's drop.
- **Ines's history.** She uses spoiler mode for the Trail Blazers each season (5 switches) and marks each Trail Blazers game seen after watching it (150 marks). Her alert rules are a `game_final` rule, renewed each autumn, and a `game_start` rule from October 2026. She has 209 notices from events.
- **Noa's history.** The same league history, her own Timberwolves rules (`game_final`, and `close_game` with its margin changed from 5 to 4), 155 notices, and no fantasy team.
- **Fixture records and example events.** The dataset holds the fixtures' players and records: the 80 named players, three injury updates, the account settings and four lineup saves. At the dataset clock the example requests' premises hold, and every event of `examples/events.json` and `league-events.json` applies to both seeds (Noa's without the fantasy events).
- **Generation.** `dev/build-dataset.cjs` builds the files from `dev/real-league.cjs`, hand-written outlines in `dev/dataset/` and a fixed-seed generator (seed `20261130`). It replays the history in time order through the App's own tools and events, and before writing runs the seed schema, `validateSeed`, the example premises, `tests/consistency.cjs` and `tests/realism.cjs`. A rebuild is byte-identical.
- **Names.** The 334 generated players draw on 236 given names and 247 surnames, none used by more than two players, and none forms a real NBA player's name.

### A smaller seed for a task's own dates

`dev/slice-dataset.cjs` (`npm run dataset:slice -- --from DATE --out DIR [--to DATE|TIME] [--clock TIME] [--account noa]`) cuts a seed with every reference intact, and writes the same files (the seed in the compact form).

- **`--from`** keeps the seasons that end on or after that date, with their whole schedule and results, so standings and averages stay right, and the league dates of those seasons. It leaves earlier seasons out with their games, claims and offers. It keeps the history from that date on, plus what defines the state at it:
  - each player's latest injury update;
  - each team's latest spoiler switch;
  - alert rules not deleted before it;
  - the current fantasy season.
- **`--to`** cuts every dated record after that date or time. Decisions made after it return to pending, and deletions after it are undone.
- The slice from 2026-01-01 has 3,508 records and is 1,230,230 bytes compact. At the dataset clock its reads equal the full dataset's for its dates (the dataset tests and the demo). The only exceptions are what it leaves out: the 2024–25 season with its seen marks, and injury updates before 2026-01-01 other than each player's latest.

### Checks

- **`tests/consistency.cjs`:**
  - every reference resolves, and every feed's channel matches the feed;
  - game updates come in order, and finals are not tied;
  - box scores add up to the score and to 240 minutes plus 25 per overtime, with no player who was listed out;
  - each complete regular season has 1,230 games and 82 per team, 40 to 42 at home (NBA Cup knockout games move one or two teams off 41), and no team plays twice in a day;
  - the App's standings equal the game results;
  - nothing but the schedule is dated after the clock;
  - every followed game since spoiler mode came on is seen;
  - rosters, lineups and departures are valid at every instant, and the waiver order rotates its winners;
  - the example events and the league's results after the clock apply.
- **`tests/realism.cjs`**, read record by record:
  - real data: every team, arena and game is the snapshot's, with its real teams, season, arena (also for the 16 games played elsewhere) and tip-off, a final with its real score and periods, real end-of-quarter scores, and no real game of the seed's seasons missing;
  - possible stat lines and shooting rates in the synthetic box scores;
  - steady minutes, and four to seven players a team averaging 24 minutes or more;
  - start delays and game lengths (the synthetic timing of each game's events);
  - injury notes: clause and opening repetition, 5-gram near-duplicates, result words, weekdays and status wording;
  - managers' habits, and no lineup move after a player's week started;
  - dates that agree with their weekday (waiver runs, weekly results, finals' notices);
  - record times that vary in minute and second within each source;
  - synthetic player names: no given name or surname used by more than two players, no run of one given name at the top of the alphabetical list, and no real team, league or player name;
  - nothing arriving in batches, except the clusters the fantasy calendar explains;
  - central tendency of the synthetic stats: team rebounds and each regular's points, minutes and rebounds have at least 62% of values within one standard deviation and 30% within half of one;
  - synthetic channel, service and fantasy team names with no made-up word stem in more than two names (the regional network's brand, Baseline, aside) and no word-list cross-product, and managers with their own names;
  - notices with no summary, and no phrase of their own, in more than 2% of notices.
- `tests/dataset.test.cjs` runs both on both seeds, and on a broken copy for each check and rule, each of which must fire.

### Coverage

`npm run dataset:coverage` (`-- --account noa`, `-- --json`) counts each dated record on its own date in `America/Los_Angeles` over the window. It gives each record kind's provenance (real, mixed or synthetic, with the reason), the real share by kind and by month, totals by source and by month, the global distinct dates, gaps, exclusions, record counts, game and note statistics, and the seed's size and SHA-256. Ines's seed has 553 distinct dates in 24 of 24 months, real records in every month, and a real share of 52.8% of its dated records (Noa's 60.6%); its "Real share by kind and month" table counts each kind's records in each month, with its provenance.

The off-season months (July to September) hold the league calendar's real dates (6, 1 and 3 in 2025; 6, 2 and 2 in 2026) and synthetic injury updates (mostly long absences and off-season surgeries) and account records. The 484 games of October to December 2024 and the NBA Cup championship of 17 December 2024 are listed as exclusions (before the window).

### Demo and performance

`npm run dataset:demo` loads Ines's whole seed through Infra in one `env.load_seed` call.

- It reads the seed with every read tool at five clocks: early 2025, the 2025 off-season, mid 2026–27 with Ines's offer to Fen Road pending, the dataset clock and the end of 2026. At each it checks the counts against the seed cut at that clock, and that advancing the clock changes no record.
- It loads the 2026-01-01 slice and Noa's seed in their own runs.
- It runs the lesson-1 check over MCP on the dataset, with seeds that differ only in Ines's later week 7 lineup save.
- It prints the timings.

- **`validateSeed`** on the full dataset must take well under the 250 ms asked for: the demo reports its median and maximum over five runs, and `tests/dataset.test.cjs` fails if it takes 1 s.
- **The App's read handlers** take about 17 to 31 ms each in process on an unloaded machine, about 7 ms of it expanding the compact seed (a median of 7.2 ms over seven runs, measured on 2026-12-16).
- **An MCP call** costs more, because on every call Core reads the stored state (holding the data and `initial_data`, both compact). It validates the state against the state and seed schemas, runs `validateSeed`, and deep-copies the state. So an Agent call takes a few hundred milliseconds where the handler takes tens; the cost is Core's per-call work and the App's reads over the whole league and report.
  - The validation report gives every timing of the demo's run on the committed package: `validateSeed`, each read tool's median and 95th percentile, and the machine's load average.
  - The demo checks each read twice, each time over five calls after one untimed warm-up call:
    - **its handler in process** (`plugin.handleTool` on a fresh copy of the stored seed, as Core calls it): median under 120 ms. This is the App's own work, so a read that grows slower in Tallyhorn's code (a handler, or the seed's expansion that every call makes) fails it at any load: a 200 ms delay put into one handler fails it;
    - **its MCP call**, what an assistant waits for: median under 1,000 ms, on its lowest median over up to three passes (a further pass runs only while a read is over the limit). Until 2026-12-16 the limit was 500 ms on one pass, and the reviewer's run beside a browser test failed it; Core's own work is the same for every read (about 315 to 360 ms per call on an unloaded machine) and grows with the machine's load, so 500 ms left too little room.
  - It reports every call's time and the machine's load average.
  - A slice makes every call cheaper.

## Web page

`gui/` is Tallyhorn's business page for the public Web Host (`runtime/web/server.cjs`). The Host serves the page and forwards only the Agent tools the run's policy allows; the page holds no data of its own and never calls Infra. Start it with the evaluation dataset, from the repository root:

```sh
node apps/tallyhorn/examples/web.cjs                 # Ines Albarran's run (data/evaluation/)
node apps/tallyhorn/examples/web.cjs --account noa   # Noa Petrakis's separate run (data/evaluation/noa/), no fantasy team
node apps/tallyhorn/examples/web.cjs --fixture --run web-fixture   # the smoke fixture (fixtures/minimal.json) instead of the evaluation dataset
```

Each command runs from the repository root of a fresh clone with nothing to install, and prints the access link to open. The first two load the evaluation dataset; `--fixture` serves the smoke fixture at its own clock.

Options:
- `--account ines|noa` (default `ines`), or `--fixture` for the smoke fixture;
- `--run` (default `web-demo`);
- `--state-dir` (default a new folder);
- `--profile sandbox|scenario` (default `sandbox`, all 33 tools): `scenario` allows the 18 reads only for Ines and with `--fixture`; Noa's run allows all 33 tools in both;
- `--clock` (default the dataset clock, Monday 30 November 2026, 12:00 Pacific);
- `--port` (default any free port).

The dataset is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state. The script prints the access link.

| Reference page | Tallyhorn page |
| --- | --- |
| ESPN's NBA scoreboard | Scores: a day's games in the account zone, each with its teams and their records as of that game (`team_records`), score, period and clock or start time and status, channels and venue. A right rail shows the favourite teams (record, next game, whether the account's services can show it) and the three latest notices. Every page has a scores strip across the top with the current day's games and the day before's. |
| ESPN's NBA game page and box score | Game page: the score at the top, the box score below once final, and Where to watch beside it |
| The NBA app's broadcaster listing, and League Pass's blackout guide | Where to watch: available channels with the services that carry them and whether the account holds one, blacked-out channels with the reason, a verdict line and a region picker |
| ESPN's NBA injuries page | Injuries: every player listed questionable, doubtful or out, by team, with position, expected return, status, note and update time, and the right rail |
| ESPN's NBA standings and team schedule pages | Standings (with points per game for and against, their difference and the last ten, from the visible finals, and the same right rail), team page (record, a one-line-per-game schedule, roster) and player page (season averages, game log, injury report) |
| The ESPN app's favourite-team and alert settings; the NBA app's hide-scores setting | Settings (region, time zone, services, favourite teams and players, spoiler mode per team with its time), Alerts (Add, Edit, Delete) and Notices |
| ESPN Fantasy's My Team page and available players | My Team (slots, then bench, with games, locks, Move, Drop and a week picker), Matchup, and Players (one table with position tabs, a sort on every average, and Add or Claim) |
| ESPN Fantasy's waiver claims and trade screens, and NFL Fantasy's trade offer screen | Claims (rank order, the player to drop, Move up, Move down, Cancel) and Trades (Accept, Reject, Cancel offer, Propose) |

The page follows these references' information and placement only, under Tallyhorn's own name, wordmark and colours. Each club has a photograph of its home arena, each fantasy team its own picture, and every player and the account's people one default picture, all from Wikimedia Commons (see **Pictures** below). More detail is in `gui/README.md`.

**Pictures.** `gui/public/img/clubs/` holds 30 JPEG photographs (256×256, about 770 KB in all), one for each club; `gui/public/img/fantasy/` holds one PNG picture for each of the 8 fantasy teams (`<fantasy_team_id>.png`), and `gui/public/img/people/silhouette.png` the default picture of a player or person (330×330 PNG drawings, about 127 KB in all). `gui/public/img/CREDITS.json` gives the source, author, licence and collection date of each. The Web Host serves them from the page's public folder (`root: gui` and `public: gui/public` in `app.json`).
- **What they show:** each team's home arena, from outside: the arena's own Wikidata image where it is an exterior photograph under an allowed licence, otherwise an exterior photograph chosen by eye (2026-12-12) and listed in `CHOSEN` in `dev/collect-pictures.cjs` (indoor and crowd shots, and a facade with a team logo, were replaced). Four arenas have only photographs from before their latest renaming on Commons (Charlotte, San Antonio, Phoenix, Denver), so the sign on the building shows an earlier name.
- **Source and licences:** Wikimedia Commons, collected by `dev/collect-pictures.cjs`. Only CC0, public domain, CC BY and CC BY-SA files are taken: no NC or ND licences.
- **Players and people:** one default picture for all of them, a silhouette drawing (Twemoji's "bust in silhouette" on Wikimedia Commons, CC BY 4.0), as ESPN shows its default headshot for a player with no photograph: wherever a player is listed (Players, rosters, My Team, the matchup, claims, the trade form, offer cards and the Accept drop list, favourite players, the player page header) and for the account in the header. A player's own page also shows his club's picture large, with his number in its first line. The box score lists players by name only, as ESPN's box score does.
- **Fantasy teams:** synthetic too, each with its own picture, a Twemoji drawing on Wikimedia Commons (CC BY 4.0), as ESPN Fantasy shows each team's logo: wherever a team appears (the matchup, the league table and waiver order, My Team, the trade form and offers, and a rostered player's team on Players). Beside the written name these pictures are decorative (empty alt text).
- **Where ESPN shows a picture of a club or an arena:** besides the score rows, standings and team pages, a game's Game information shows the photograph of its home arena when the game is played there (none when it is played at another arena, which the page says), and each row of a player's game log shows the opponent club's picture.
- **Club logos and player photographs are not used:** team logos are trademarks, and the players are synthetic, so a real athlete's photograph would put a real person beside a synthetic record.
- **Licences of the files:** the pictures are not MIT. CC BY and CC BY-SA files keep their own licence, each with its author and a licence link on the Picture credits page, and the resized copies keep it too.
- **Credits:** the **Picture credits** page (`#/credits`, the last tab) lists each picture with its Commons page, author and licence, and the dataset declares the arena photographs as the source `commons-arena-photos` and the fantasy team pictures and default picture as `commons-twemoji-pictures` (both collected and permitted; no record is taken from them).
- **Check:** `node dev/check-pictures.cjs` (run by `npm test`) confirms one JPEG per club, one PNG per fantasy team of the seeds and the one default person picture, each the file its credit pins (`bytes` and `sha256`), a whole JPEG or PNG, and credited to its own club or team with its Commons file page, an author, an allowed licence, that licence's own https page (never an NC or ND one) and a collection date, with no Commons picture used twice, nothing else in the folders and no SVG left in them. A business test runs it on copies with a changed, cut, replaced or swapped file, an NC licence page, a credit pointing at another Commons file and a credit naming another team, and each is rejected. The three public-domain photographs link Commons' own page on the public domain as their licence page.

**League calendar.** The **Calendar** page (`#/calendar`, after Injuries) lists the league calendar by month: each dated event with its kind, place and a link to the public page it comes from (opened in a new tab), as `tallyhorn.league.calendar` returns it.

The page shows each as an `<img>` with the club's name and "(home arena)" as alt text. They are not per-file entries in `contribution/assets.catalog.json`: the reference profile allows 64 assets, and those are Agent resources (`capabilities.resources: false`), while these pictures belong to the web page only. Instead, the catalog's non-required extension `tallyhorn.gui-pictures` names the collector, checker and folder, with the folder's current count and size.

**Browser test.** `tests/browser.cjs` drives the page with Playwright, in its bundled Chromium (or installed Google Chrome with `--channel chrome`; `report.json` names the browser that ran), with the browser in `Asia/Kolkata`, and writes `report.json` and a JPEG screenshot per step. `report.json` names the code hash it tested (`code_sha256`, from `dev/code-hash.cjs`), the last commit of the package outside `evidence/` and whether the package outside `evidence/` was clean. The committed run is in `evidence/` ([evidence/README.md](evidence/README.md)). Every workflow step (W1–W5 and the three example requests) is confirmed through a separate Agent MCP client, and every write is read back over MCP; the phone pass, the not-found pages and the route and control sweeps check the page itself. Events and clock moves come from a separate Infra MCP client.

It covers:
- every workflow and the three example requests;
- the scores strip and the right rail, including a hidden game in the strip and the rail;
- a stale page during a live game;
- a lost response sent again by the page with the same request ID, and a stale save shown and then reloaded;
- at 1360 and 390 px (U1 and U2): offers accepted with room on the roster; seven kinds of write whose three answers are lost, one whose result is not known at first and one that never arrives; a second press at the same spot; dates typed in full and in part; Back on five lists; success messages in view and the focus after writes, refusals and choices; unsent choices kept; the sorted column and the status badges on a phone; the reason of a refusal about a locked starter; and Show result after lost answers. U3 repeats a lost answer and Back on the second account, and Back on the read-only one;
- at 1360 and 390 px (U4 and U5): a reload while the answer to a write is out, for fifteen kinds of write; values chosen while an earlier result is unknown; a finger's second tap; a second press after a slow page, and one that begins while the page is busy and is lifted when it is ready; fields left half filled; a kept choice that was changed elsewhere; a day picked in the calendar and the Go button; the records starting over; a planted 502 after a write was applied; an alert deleted elsewhere while changes to it wait; choices not sent over a reload; the list of players to drop coming into view; a value chosen after a lost save, with every request failing until the page is reloaded or left; a lost answer found while a field has the focus or a dialog is open, and a value chosen after that, also when it is the one from before the save; a reload that settles a lost save and names a value changed elsewhere; choices made while the page is reading a change, and choices still there after coming back to a page that did not load at first; the records starting over after a change that never arrived; another account's link opened in the same tab; and a write still on its way when that happens;
- the Players table, the drop of a waiver claim and favourite players (V1 and V2 at 1360 and 390 px, V3 on the second account), with a run for each: every average in its player's row and Add inside its card on Players, and the Move lists wide enough on My Team, at widths from 320 to 1440 px; position and order over all pages, a reload and Back; a claim that drops nobody on a full roster, a drop changed on a pending claim over lost answers, two refusals and a change made elsewhere, and a claim that wins with its drop; for every player on the roster as the drop, the page's warning compared with the result of a real waiver run, in the same week and the next (V4); favourites kept over a reload, saved once after lost answers and left alone when the players cannot be read. `--only players` runs this part alone;
- questions and changes made elsewhere (Q1 at 1280 and 768 px, Q2 at 390 px): each of the seven questions (Drop, Add and drop, Cancel claim, Claim, Delete alert, Accept offer, Cancel offer) answered with Cancel or Escape after an earlier request for the same thing was lost, once when it never reached Tallyhorn and once when only its answers were lost, with a reload each time; an unsettled change of another kind that Cancel leaves alone; a copy of the tab that does not send the request either, a drop confirmed there after all, a browser without local storage, Back and a reload on the question, and nothing sent while the question is open; double clicks and double taps, 0.1 to 0.9 s apart, where another record's Move up, Save drop, Cancel claim, Add or Reject has come; a claim's warning that comes and goes while the mouse rests on another claim's button; clicks on Add by the test tool itself, which scrolls by script, 0.1 to 3 s after a change made elsewhere; and a press, with the mouse or a finger, where another claim's or player's button has come. `--only questions` runs this part alone;
- an Agent write made while the page is open, which appears without a click (the page re-reads every 3 s while idle);
- the same pages rendered with the browser in two time zones;
- not-found links and an off-season day with no games;
- Noa's run with no fantasy team;
- a read-only run, where the Host refuses a direct write with 403;
- a phone-size pass;
- the game page's line score and box scores, and an earlier season's game with its final score only;
- the pictures: every club picture (a photograph of its arena) is an `<img>` with alt text that loaded; every player and the account show the default picture, and every fantasy team its own picture, each loaded once scrolled into view, with no initials drawn;
- the trade cards: the drop on a pending offer's card, the Drop dialog naming the pending offer that gives the player or drops him when accepted, the same warning for Add with a drop on Players and in the Accept dialog's drop list, and the failed card's reason and drop;
- the GUI standard's part 4, in a fresh run at the dataset clock:
  - every route opened through the page, then reloaded, opened directly in a new tab, and reached with back and forward, showing the same page and state each time;
  - every visible button, link and field responds, and up to three of each kind of link found on the pages open real pages;
  - Players and Notices show 50 to a page with "Showing N–M of T" and page links, and no hard-coded limit in `gui/src/` cuts a list without saying so;
  - opening another page marks its section and shows a loading panel at once, and a page overtaken by a newer navigation is never painted;
  - a slow Host: a read that times out is sent again; when every attempt fails, the page says so in a sentence with Try again, and a fresh load whose every read fails, the tool list included, still shows the section tabs with the requested section marked, at 1360×900 and 390×844;
  - no console error, page error, failed request or HTTP error on any route (requests the browser cancels when the page moves on, such as a picture still loading or the idle re-read during a reload, are counted apart);
- one ordered core interaction per workflow (W1–W5): the action, its visible result, a reload that shows it persisted, and the MCP read that matches;
- the GUI points of the re-reviews of 2026-12-16 (G1): malformed, empty and unknown addresses, a fresh load of a malformed address followed by a click, tab titles, the status line while a page loads and the reads a page change makes, an alert deleted elsewhere on an open page, a stale delete, a change made elsewhere while a field has the focus, an ended session, the delete dialog's wording and focus, the edit panel's `aria-expanded`, Escape and focus, the required margin, Escape on Past offers, and the Picture credits link at 390, 800 and 1360 px.

Every page state is scanned for UTC or raw times and for Tallyhorn IDs. It needs the repository's pinned Playwright (1.56.1, root `package.json`) and its Chromium; install them once from the repository root, then run the suite from there. `--port-base` gives the runs' Hosts consecutive ports:

```sh
npm ci                                  # installs the pinned Playwright
npx playwright install chromium         # its browser
node apps/tallyhorn/tests/browser.cjs --out <directory> [--port-base <port>] [--channel chrome] [--only players|questions]
```

The committed run writes into this package's evidence folder with `--out apps/tallyhorn/evidence` (only its own screenshots and `report.json` are replaced).

**Load check.** `tests/load-check.cjs` starts the page's Host for each run and opens the page in Chrome beside MCP clients on the same run that read back to back, so that Core's lock and the Host's tool list are contended. In the idle runs the page stays on Scores with its background check; in the navigating run it moves to another page every 4 s. It counts every 400 and 403 the page received, the busy answers among them and how many the page asked again with success, and everything that reached the screen (an error on the status line, the busy page, or the Host's or Core's words); it passes when nothing did. Its report names the code hash and commit, as the browser test's does.

```sh
node apps/tallyhorn/tests/load-check.cjs <port> apps/tallyhorn/evidence/load-check.json --chrome   # 2 MCP clients, 2 idle runs and 1 navigating run of 120 s; the evidence run used port 8935
```

## Tests

- `tests/business.test.cjs`: acceptance rows T01–T13 with their controls, the reviewer's named checks and the fantasy workflows, the records as of a game on the evaluation dataset (the re-review's opening-night example), and the extreme values of every tool's date, date-time, week, count and version arguments in three account zones. This is the file the public verifier runs.
- `tests/clock-rule.test.cjs`: the lesson-1 matrices, a two-seed test for every write and event, and the unrelated-record checks.
- `tests/dataset.test.cjs`:
  - both seeds' validity, and a 1 s limit on validation;
  - each seed under 1,950,000 bytes in the compact form;
  - consistency and realism, with broken copies;
  - the example premises;
  - reads at six clocks against the seed cut at each;
  - slices from 2026-11-01 and 2026-01-01;
  - the example events and Bram's acceptance on the dataset;
  - the off-season: no games from July to September, and the league calendar's dates there.

`npm test` runs all three. Helpers shared by the first two are in `tests/scenario.cjs`. `tests/browser.cjs` is the web page's browser test ([Web page](#web-page)); it needs Playwright and is not part of `npm test`.

## Commands

From this directory:

```sh
npm test                      # business, clock-rule and dataset tests (App-only harness)
npm run example               # the injury-update example, App-only
npm run walkthrough           # the three example requests and the Core contracts over real MCP
npm run dataset:demo          # real-MCP load and query of the evaluation dataset, with timings (JSON on stdout)
npm run dataset:coverage      # coverage report for data/evaluation/seed.json (add -- --json, or -- --account noa)
npm run dataset:slice -- --from 2026-01-01 --out <directory>   # a smaller seed for a task's own dates
npm run build:contracts       # regenerate tools.json, schemas, policies and the contribution declaration
npm run build:fixtures        # regenerate the fixtures, events and task data
npm run build:dataset         # regenerate data/evaluation/ (byte-identical on rerun; runs the checks first)
BALLDONTLIE_RAW=<folder> node dev/import-balldontlie.cjs   # data/real/teams, games, seasons from a local raw API dump
WIKIDATA_RAW=<folder> node dev/import-venues.cjs   # data/real/venues.json from Wikidata (needs the network); saves the raw answer
BALLDONTLIE_RAW=<folder> node dev/import-real-names.cjs    # the real player names the name lists could form, as hashes
node dev/collect-pictures.cjs # the 30 arena photographs from Wikimedia Commons (needs the network and macOS sips)
npm run web                   # the business web page with the evaluation dataset (add -- --account noa for Noa's run)
npm run test:browser          # the browser test (needs Playwright; see Web page)
node dev/code-hash.cjs        # the code hash: digestTree over this package without evidence/
node tests/realism.cjs        # realism and consistency on both delivered accounts (exit 1 on a problem)
```

From the repository root:

```sh
npm run app:verify -- --app apps/tallyhorn
```

## Limitations

- One league, the NBA, with synthetic players, and one eight-team fantasy league. No other sports or leagues, play-by-play or live player stats before the final, betting, tickets, news, fantasy draft, keeper or dynasty leagues, a playoff bracket (playoff games are listed as their own season), waiver budgets, counter-offers, trade review or veto, injured-reserve slots or daily lineups. Players do not change real teams mid-season.
- No real logos, photos, video or audio, and no Agent resources (`capabilities.resources: false`). The web page's club pictures are Commons photographs of the teams' home arenas (see **Pictures**); it has no club logos and no photographs of people. Where to watch names channels and services and plays nothing. Tallyhorn sells nothing; a held service is only a record.
- One Tallyhorn account per App instance, on MCP and on the web page. The second account is tested in a separate run.
- The web page plays nothing; it has no sign-in, and the access link printed by the Host opens it.
- Box scores exist for the 2026–27 season only; games from earlier seasons have the final score alone, and their game and player pages say so.
- The fantasy league's rosters and lineups start at the 2026–27 draft (14 October 2026). Its earlier records (the 2025–26 claims, trades and weekly results) are history only, so before the draft the Fantasy league, My Team and Matchup pages say the season has not started, over an empty league. A line score is shown only where a game's records hold the score at the end of every period before the last. The box scores do not record who started, so there is no starters and bench split.
- Other managers' lineups and free-agent moves arrive only through the seed; in a run, other teams' rosters change only through waiver runs and trades with the account.
- Search matches the start of words (case- and accent-insensitive); there is no ranking or stemming.
- The evaluation dataset's players are synthetic, so their box scores, injuries and fantasy points are synthetic. Its injury report is a simulation of a league's (about 59 players listed on 26 teams on a regular-season day), not any real team's report, and its rosters of 13 are smaller than a real team's 15 to 18, so a team lists fewer players than ESPN's page shows for it. The real results after the clock end on 11 December 2026 (the day the data was collected). Neutral-site games show the home team's arena, and the NBA Cup championships are left out.
