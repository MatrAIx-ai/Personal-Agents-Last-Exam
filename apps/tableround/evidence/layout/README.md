# TableRound layout comparison

Measured with the `pale-env:gui-layout-compare` skill from `skills/env/skills/gui-layout-compare/` (facts version 9). Open [`report/index.html`](report/index.html) from a checkout to see each page beside its original with the score; GitHub shows HTML as source. This is a layout result, not App acceptance; the GUI walkthrough is in [`../browser/`](../browser/).

**Result:** `average 0.87 over 8 page(s), pass mark 0.50  ->  pass`

| Pair | Workflow | TableRound page (run) | Original page (measured from MHTML) | Captured (UTC) | Score |
| --- | --- | --- | --- | --- | --- |
| `leagues` | W1 entry (find a league) | `/?when=past` (`tableround-layout-history`) | start.gg tournament search, Upcoming: https://www.start.gg/search/tournaments | 2026-12-05T22:56:28.372Z | 0.76 |
| `league-home` | W1 main (league page, schedule) | `/league/lantern-nov` (`tableround-layout-last-seat`) | start.gg tournament home (cardd's basement '27), registration open: https://www.start.gg/tournament/cardd-s-basement-27/details | 2026-12-05T22:56:36.868Z | 0.91 |
| `register` | W1 main (register) | `/league/lantern-nov/register` (`tableround-layout-last-seat`) | start.gg tournament registration, step 1 (cardd's basement '27): https://www.start.gg/tournament/cardd-s-basement-27/register | 2026-12-05T22:56:44.679Z | 0.99 |
| `event-overview` | W1/W2 (event, schedule, registration close) | `/league/lantern-nov/event` (`tableround-layout-last-seat`) | start.gg event overview (Melee Doubles at cardd's basement '27): https://www.start.gg/tournament/cardd-s-basement-27/event/melee-doubles | 2026-12-05T22:56:51.344Z | 0.92 |
| `teams` | W1/W3 (who is in the field) | `/league/lantern-nov/teams` (`tableround-layout-last-seat`) | start.gg attendees, Teams tab (Curtin Esports PRIME Doubles): https://www.start.gg/tournament/curtin-esports-prime-doubles/attendees/teams | 2026-12-05T22:56:57.462Z | 0.98 |
| `bracket` | W4 (round robin) | `/league/lt-2026-11/event/bracket` (`tableround-layout-history`) | start.gg round-robin pool (Curtin Esports PRIME Doubles, Pool 1): https://www.start.gg/tournament/curtin-esports-prime-doubles/event/doubles/brackets/534628/909787 | 2026-12-05T22:57:04.417Z | 0.91 |
| `standings` | W4 main (standings) | `/league/lt-2026-11/event/standings` (`tableround-layout-history`) | start.gg event standings (Curtin Esports PRIME Doubles): https://www.start.gg/tournament/curtin-esports-prime-doubles/event/doubles/standings | 2026-12-05T22:57:11.189Z | 0.89 |
| `matches` | W4 (results) | `/league/lt-2026-11/event/matches` (`tableround-layout-history`) | start.gg event matches (Curtin Esports PRIME Doubles): https://www.start.gg/tournament/curtin-esports-prime-doubles/event/doubles/matches | 2026-12-05T22:57:17.960Z | 0.59 |

## Same state on both sides

- `leagues`: start.gg: Public search results, upcoming tournaments, no filters beyond the default. TableRound: Find a league, Past leagues filter (8 per page) over the two-year history: the same result-card list. The synthetic data has one league open at a time, so the upcoming filter would list a single card.
- `league-home`: start.gg: Upcoming tournament with Register Now, banner, profile, dates and address. TableRound: November league with registration open (3 of 4 seats taken), Register Now in the sidebar.
- `register`: start.gg: Public registration page at its first step, nothing chosen, signed out (never continued). TableRound: Register at step 1 (Team & partner), nothing typed; Copper not entered, 1 of 4 seats left.
- `event-overview`: start.gg: Doubles event before it starts: summary with Register Now and registration close, bracket not started, teams with members. TableRound: Doubles event before the field locks: summary with Register Now and registration close, round robin not started with the three round dates, teams.
- `teams`: start.gg: Teams list of a doubles tournament. TableRound: Teams: the four seats with their teams and status (one open).
- `bracket`: start.gg: Completed round-robin pool: result grid with records, then the pool table. TableRound: Completed November 2026 league: round-robin grid with records and the table of match and game counts.
- `standings`: start.gg: Final standings of a completed doubles event. TableRound: Final standings of the completed November 2026 league, official results only.
- `matches`: start.gg: Completed matches, newest first, with scores. TableRound: The six matches of the completed November 2026 league with scores in home/away order.

## Pairs the skill asks to check

When a page is more alike another reference page than its own, the skill asks to check that the pair shows the same page. Each such note and the check:

- `matches`: "more alike the reference page standings (0.88): check that this pair shows the same page". Checked: both pictures show the event's Matches tab, the same page: the event tabs with Matches selected, filters above the list, "Displaying 1 - N of M matches", and one card per match with its round, both teams with their games, and the status. The skill finds TableRound's page closer to start.gg's Standings table because of two measured facts: a TableRound match card is measured as six columns of text and the page's text begins 79 px from the left (its rail and league sidebar hold much of the text of a six-match page), while start.gg draws each set as one column of text and its text begins at 296 px. Six columns per row and text beginning near the left (120 px) are what start.gg's Standings table has, hence 0.88 there.

## Why the `matches` pair scores 0.59

The score comes from layout facts measured on the pages, not from the pictures. The original is measured from its saved MHTML with nothing blurred; the blur described under "Redaction" below is applied afterwards, to the screenshot only. The blur therefore does not lower the score.

What the blur changes is the picture a reader compares. On start.gg's Matches page the redaction rule (entrant and player names, avatars) covers almost every element of each set: the round label, both entrants, their game counts and the status. [`../reference/matches.png`](../reference/matches.png) and the report therefore show the event tabs, the search and Filters bar and "Displaying 1 - 15 of 65 matches", but the list itself only as grey blocks, so the side-by-side view cannot show how the two lists are built. The facts below are what the score measured, under that blur:

| Fact | TableRound | start.gg | Agree | What differs |
| --- | ---: | ---: | ---: | --- |
| content starts at | 79 | 296 | 27% | Where the page's text begins from the left. start.gg's 65 sets put most of its text in the list, right of its left sidebar. TableRound's six match cards hold less text, so the text of its left rail and league sidebar (shop name, league title, page links) makes up more of the page and pulls the 5th percentile to the left. |
| content width | 951 | 645 | 68% | Mostly follows from the left edge above: TableRound's text begins further left, so it spans a wider run. |
| list row width | 870 | 870 | 100% | close |
| list row height | 107 | 141 | 76% | start.gg's set block is taller than TableRound's match card. |
| cells per row | 6 | 1 | 17% | start.gg draws each set as one block, measured as one column of text; a TableRound match card is measured as several columns (round label, team letter avatars, team names with their games, status). |

The low agreements are in where the page's text begins and how a match row is divided, a difference in how each site builds the page, not a different page: both show the event's Matches tab with filters above one card per match (checked under "Pairs the skill asks to check"). A less blurred capture would make the picture easier to compare but would not change the score, and it would put entrant names into the repository, which the redaction policy avoids; the capture is kept as it is.

## Why the `leagues` pair scores 0.76

Each start.gg result card shows the tournament's picture at its left. A Lantern Table league has no uploaded picture, so TableRound shows a letter tile with the league's month ("Nov") there, in the letter-avatar style start.gg uses for an entrant without a picture (implementation re-review, Must fix 2; the slot held a drawn badge before). The tile is text, not a picture, and that moves three facts:

| Fact | TableRound | start.gg | Agree | What differs |
| --- | ---: | ---: | ---: | --- |
| top bar height | 143 | 151 | 95% | close |
| content starts at | 200 | 314 | 64% | The month in each tile is now the leftmost text of every card, so the page's text begins at the tiles instead of at the card titles (with the drawn badge it began at the titles, level with start.gg). |
| content width | 864 | 844 | 98% | close |
| list row width | 942 | 1036 | 91% | close |
| list row height | 168 | 168 | 100% | close |
| cells per row | 3 | 2 | 67% | The tile's month is one more column of text in each card. |
| picture share | - | 8% | 0% | start.gg's cards show pictures; TableRound's tiles are text, so no picture is measured. |

The page, its search band, filter chips and result cards are otherwise as before.

## Pages without a measured original

Following the skill, these are left out of both measurement lists and recorded here with the reason and what stands in for them. Help articles about these steps are not their pages and are not scored. Reviewer confirmation is asked for each N/A in `../README.md`.

| Workflow | TableRound page | Reason | Instead |
| --- | --- | --- | --- |
| W1 (seat offer, waitlist place, receipts) | `/league/<id>/team` | start.gg shows a registrant's own entry, waitlist and receipts only when signed in to an account that registered; signing up or registering is out of scope (no external writes). | TableRound screenshots of these walkthrough steps, each with the MCP read-back of the same run. Steps of `../browser/walkthrough.json`: `registered`, `withdrawn`, `register-stale`, `register-full`, `waitlisted`, `left-waitlist`, `offer-arrives`, `offer-review`, `offer-accepted`, `expiry-refused`, `expiry-after`. |
| W2 (reconfirm, invite, withdraw an invitation, confirm a substitute) | `/league/<id>/team after a schedule change` | Team roster changes on start.gg are made by a signed-in team member of a real registered team; out of scope. | TableRound screenshots of both Mei branches and the invitation controls, each with the MCP read-back. Steps of `../browser/walkthrough.json`: `reschedule-notice`, `change-card`, `mei-eligible`, `invite-review`, `invited`, `mei-accepted`, `substitute-review`, `substituted`, `sunday-check`, `sunday-reconfirm-review`, `sunday-kept`, `sunday-released`, `invite-withdraw-review`, `invite-withdrawn`, `reconfirmed`. |
| W3 (check-in, locked lineup, arrivals, bye) | `/league/<id>/checkin` | start.gg check-in is shown only to a signed-in registrant of a live event during its check-in window. | TableRound screenshots of the check-in page before, during and after arrivals, another round and a bye. Steps of `../browser/walkthrough.json`: `checkin-closed`, `checkin-inez`, `checkin-ready`, `checkin-round2`, `draw-byes`, `checkin-bye`. |
| W4 (report a score, correct it, dispute) | `/league/<id>/match/<round>` | Score reporting on start.gg needs a signed-in entrant of a live set. | TableRound screenshots of reporting, correcting, the dispute, the ruling and agreement. Steps of `../browser/walkthrough.json`: `match-open`, `score-empty`, `score-illegal`, `score-review`, `score-pending`, `score-corrected`, `score-no-change`, `changed-bar`, `disputed`, `match-ruled`, `away-review`, `reply-lost`, `reply-recovered`, `agreed`, `opponent-first-live`, `opponent-first-agree-review`, `opponent-first-agree-sent`, `opponent-first-differ-review`, `opponent-first-differ-sent`. |
| Account (notifications, history) | `/notices, /history` | start.gg notifications and an account's history are private to a signed-in account. | TableRound screenshots of notifications and history with filters and paging. Steps of `../browser/walkthrough.json`: `notices`, `notices-page-1`, `notices-page-2`, `notices-filter`, `history-latest`, `history-filter`, `history-public-event`. |

## How it was measured

- App 1.0.0, `371dc1331b78d3cb3361adccc62809c6e17f37ca`; package digest `e96cfcb740d264c417f963dc4c6b9ea83d3b98dcc382abfad9049b5a5af41cc0` over 110 files (everything but `evidence/`).
- Viewport 1280x900, settle time 3000 ms, pass mark 0.5, facts version 9. Browser on both sides: chromium 141.0.7390.37 (Playwright for Python, `--browser chromium`).
- Host: runtime/web/server.cjs (public Web Host), runtime 1.6.0, profile sandbox, fresh temporary state. Runs: `tableround-layout-last-seat`: fixtures/scenarios/last-seat.json, clock 2026-11-04T07:30:00-08:00, account tr-inez (Inez, captain of Copper); `tableround-layout-history`: fixtures/history/partitions/{2025h1,2025h2,2026h1,2026h2}.json (editions and public events concatenated), clock 2026-12-31T23:59:59-08:00, account tr-inez (Inez, captain of Copper). Seeds are loaded through a separate Infra MCP connection before measuring; the pages are measured in the session of each run's access URL (`--first`).
- Read-only originals: the skill's `layout_facts.py` runs unchanged through `tests/layout_facts_readonly.py`, which aborts any request to another host that is not GET or HEAD. Blocked during this run: 0 on the original side, 0 on the TableRound side.
- Redaction: the pictures of the start.gg originals (8) blur entrant and player names, event names in event lists, the venue address, every link that leaves start.gg (maps, Discord, forms, social profiles) and every photograph, avatar and background picture; the blur is applied to the picture only, after the layout facts are measured. TableRound pictures are synthetic data and not blurred.
- Originals: MHTML files saved by `tests/reference.cjs` (Chromium, `Page.captureSnapshot`) in a live GET-only session: nothing clicked, typed, submitted or signed in; the cookie notice removed from the local copy, not answered. The MHTML files are kept outside the repository (`.artifacts/tableround-originals/`, not committed); their SHA-256 is in `run.json` and `../reference/captures.json`, with redacted first-screen screenshots in `../reference/`.
- Measured at 2026-12-19T06:22:03.134Z.

Commands as run (from the repository root; `node apps/tableround/tests/layout.cjs` runs all of them after starting the two Host runs and loading their seeds). `layout_facts_readonly.py` passes its arguments to the skill's `layout_facts.py` unchanged:

```sh
node apps/tableround/tests/reference.cjs   # once: MHTML originals into .artifacts/tableround-originals, redacted screenshots into evidence/reference
LAYOUT_PYTHON=python3 node apps/tableround/tests/layout.cjs
# which runs:
python3 apps/tableround/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts apps/tableround/evidence/layout/reference.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/ref leagues=file:///<originals>/leagues.mhtml league-home=file:///<originals>/league-home.mhtml register=file:///<originals>/register.mhtml event-overview=file:///<originals>/event-overview.mhtml teams=file:///<originals>/teams.mhtml bracket=file:///<originals>/bracket.mhtml standings=file:///<originals>/standings.mhtml matches=file:///<originals>/matches.mhtml
python3 apps/tableround/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts <tmp>/candidate-last-seat.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/app-last-seat --first "http://127.0.0.1:<port>/#access=<token>" league-home=http://127.0.0.1:<port>/league/lantern-nov register=http://127.0.0.1:<port>/league/lantern-nov/register event-overview=http://127.0.0.1:<port>/league/lantern-nov/event teams=http://127.0.0.1:<port>/league/lantern-nov/teams
python3 apps/tableround/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts <tmp>/candidate-history.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/app-history --first "http://127.0.0.1:<port>/#access=<token>" leagues=http://127.0.0.1:<port>/?when=past bracket=http://127.0.0.1:<port>/league/lt-2026-11/event/bracket standings=http://127.0.0.1:<port>/league/lt-2026-11/event/standings matches=http://127.0.0.1:<port>/league/lt-2026-11/event/matches
# the two candidate files merged into apps/tableround/evidence/layout/candidate.json, then:
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/tableround/evidence/layout/reference.json apps/tableround/evidence/layout/candidate.json --title "TableRound pages and the start.gg originals" --report apps/tableround/evidence/layout/report > apps/tableround/evidence/layout/layout-compare.txt
```

The page URLs on the TableRound side are recorded with `<port>` because the Host picks a free port per start; the access token is not recorded. `run.json` holds the same data as this file.
