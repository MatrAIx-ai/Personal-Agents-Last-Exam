# TableRound business pages (Web GUI)

The captain's view of TableRound on the public PALE Web Host (`runtime/web/server.cjs`), laid out like start.gg's
tournament pages for Lantern Table's doubles leagues. **Added after plan approval:** the approved scope
(`proposals/environment/table-round.md` @ `ed843372d793422109e604698b3c7dfaed50fe12`) is MCP-only; the reviewer is
asked to confirm this addition (see `../evidence/README.md`, "Reviewer confirmation").

## Start it

From the repository root, with Node 18+ and no installs:

```sh
node apps/tableround/examples/web.cjs --scenario last-seat         # W1: one seat left (Inez, captain of Copper)
node apps/tableround/examples/web.cjs --scenario queue-lark-first  # W1 offer: Claire, captain of Lark, first on the waitlist
node apps/tableround/examples/web.cjs --scenario november-inez     # W2-W4: Copper seated with Inez & Bo, Lark waiting
node apps/tableround/examples/web.cjs --scenario history           # the whole 2025-2026 history: 24 past leagues
```

Open the printed `http://127.0.0.1:<port>/#access=<token>` address. The launcher starts the shared Web Host and,
on the same run, a separate Infra MCP connection: the desk and other captains act only by typing on its standard
input (`event <name>`, `advance <iso time>`, `scenario <id>`, `state`, `quit`); event names are those of
`examples/lib/events.cjs` (for example `event nov-r3-to-sunday`). The page never calls Infra.

Plain Host start, no launcher (the App's default seed `fixtures/minimal.json`):

```sh
node runtime/web/server.cjs --app tableround --registry apps/tableround/registry.json --run tableround-demo --state-dir .artifacts/tableround-demo --profile sandbox
```

## Pages

All dates and times are shop time (America/Los_Angeles, PST/PDT shown). Lists are paged as on start.gg.

| Route | Page | Workflow | Reads / writes (TableRound Agent tools) | start.gg counterpart |
| --- | --- | --- | --- | --- |
| `/` (`?when=past`, `?q=`, `&page=`) | Find a league: upcoming or past leagues, 8 per page; a finished league shows its 1st place (rank 1 of the standings) | W1 entry | `editions.list`, `standings.get` | Tournament search |
| `/league/:id` | League home: banner, dates, venue, schedule, seats left, teams, rules; sidebar with Register Now / My team and, once every match is decided, the 1st place | W1 | `editions.get`, `team.get`, `standings.get` (after the lock) | Tournament home |
| `/league/:id/register` | Register in three steps (team & partner, schedule, review); joins the waitlist when full | W1 | `eligibility.get`, `entry.preview` / `entry.confirm` (`register`, `join`) | Tournament registration |
| `/league/:id/teams` (`?view=draw`) | The four seats and their status; after the lock, the draw positions | W1 / W3 | `editions.get` | Attendees, Teams tab |
| `/league/:id/team` | My team: seat or queue place, seat offer with its expiry, withdraw / leave / accept, roster after a schedule change (reconfirm, invite, withdraw invitation, confirm substitute), receipts | W1, W2 | `team.get`, `eligibility.get`, `entry.*`, `roster.*` | none public (signed-in registrant) |
| `/league/:id/checkin` (`?round=`) | Check-in window per round, locked lineup, arrival times, ready, bye; once the window has closed, who did not check in and whether the match went ahead, in the match page's words; read-only (the desk records arrivals) | W3 | `checkin.get`, `match.get` | none public (live event) |
| `/league/:id/event` | Doubles event overview: summary, round-robin rounds, teams | W1 / W2 | `editions.get` | Event overview |
| `/league/:id/event/bracket` | Round-robin grid with records, then the pool table | W4 | `standings.get` | Bracket / pool |
| `/league/:id/event/standings` | Standings from official results only; lists what is not counted yet | W4 | `standings.get` | Event standings |
| `/league/:id/event/matches` (`?round=`, `?status=`, `&page=`) | Matches with scores in home/away order, 10 per page | W4 | `editions.get` | Event matches |
| `/league/:id/match/:round` | Your match: readiness, report and correction in fixed home/away order, every report revision, dispute, official result and ruling | W4 | `match.get`, `score.preview` / `score.confirm` | none public (signed-in entrant) |
| `/notices` (`?league=`, `?kind=`, `&page=`) | Notifications, newest first, by day, 10 per page | all | `notices.list` | none public (account) |
| `/history` (`?month=`, `?kind=`, `&page=`) | Account history by month, 20 per page | all | `history.list` | none public (account) |
| `/help` | Account, house rules, glossary, picture credits | - | `team.get` | - |

## How it reads and writes

- **One state.** The page keeps no business store. Every view reads TableRound through the Host's `/api/call` bridge,
  which runs the same Agent tools on the same run, identity and clock as an Agent's MCP connection; anything the page
  writes is what an independent MCP client reads back (the browser walkthrough checks this after every write).
- **Preview, then confirm.** Every write first calls the tool's `*.preview` and shows its terms in a review dialog;
  only the dialog's confirm button sends `*.confirm` with the same arguments, the `preview_id`, Core's observed
  `expected_version` and a fresh `request_id`. Cancel sends nothing. A refusal (`allowed: false`) is shown with the
  reason and nothing is sent.
- **Conflicts and retries.** If the league changed after the review, Core answers `stale_version` (or the terms no
  longer match the `preview_id`). The page then previews the same action again, read-only, at Core's current time and
  state, and says why it failed: for example that the seat offer expired at its deadline, or that the last seat was
  taken; if the action is still allowed it says only that something changed. When the shop clock moved since the
  review opened it also says the shop time now ("Shop time is now ..."); it never guesses who acted. Nothing was
  saved, and the old review's confirm button stays disabled until the captain refreshes and opens a new review, so it
  cannot be sent twice. If a reply is lost, the bridge resends once with the same `request_id`; the confirm button
  stays enabled, a later retry of the same confirm reuses that ID too, and TableRound answers with the receipt it
  already recorded ("already recorded, not repeated").
- **Words, not codes.** Refusals and failures are worded on the page (`gui/src/format.js`): people and teams by
  name, a schedule change by its round and new date, never an internal ID, enum name or raw Host or Core message.
- **Registration steps.** The three steps open in order: a step can be opened (Continue, or Edit on a step already
  done) only when the steps above it are complete. Step 1 needs a checked, eligible partner who is not the captain;
  step 2 needs the schedule box ticked, and says so next to the box. A new partner clears the tick. The App still
  checks the whole lineup when the review opens.
- **Keyboard.** A review dialog opens with focus on its heading (Enter does nothing there; Tab reaches Cancel, then
  the confirm button). Escape, Cancel or a completed action closes it and returns focus to the control that opened
  it, or, when a redraw replaced that control, to the same control on the new page or the main region.
- **One table for results.** The 1st place in the league sidebar, the Past leagues badge and the Standings tab all
  come from `standings.get` (points, then games won minus games lost), read once per page with the league. A league
  has a 1st place only when no match can still change the table (every match final or not played); with no official
  result it says "No official results".
- **Phones.** Up to 640 px wide the left rail becomes a bar across the top, the league panel sits above the page,
  rows stack and each table shows one card per row with its column names (the table keeps its roles for screen
  readers). No page scrolls sideways at 320 to 412 px; only the round-robin grid scrolls inside its own box, and it
  never breaks a word or a record. `tests/responsive.cjs` checks every page and dialog in eight windows, including
  that no word is broken across lines.
- **One league status.** League Home, the Doubles overview (summary and round robin), the league sidebar and the league
  lists use one rule (`format.js` `leagueStatus`): registration open or closed, "Field locked" until Round 1 starts,
  "In progress" while a match is still to be played, awaits the opponent's report or is disputed, and "Completed" once
  no match can change the official standings (the same `finalResult` as the 1st place). The calendar alone never
  completes a league.
- **Reporting a score.** The match page shows the report form exactly when `match.get` says `reporting_open`, the rule the
  score tools apply: a team's first report while the match is open or pending, whichever team reports first, and a
  correction only until the opponent has reported. When the opponent reports first, the page reads "Awaiting your
  report" with the opponent's score and the form; the same score makes the result official, a different one opens a
  dispute.
- **Score receipts.** My team writes a score report receipt with both teams in the published home/away order
  ("Reported Birch 0–2 Copper for Round 2"), the status when it was sent in the match page's words ("Status when sent:
  Awaiting opponent"), and, when the match moved on since, its status now ("Match now: Final, Copper 2–1 Ember").
  Receipts themselves never change.
- **Outside changes and the shop clock.** The page re-reads every four seconds while visible, when the window regains
  focus and when the tab becomes visible again. When Core's version moved (the desk, another captain, an Agent, or a
  move of the shop clock) it redraws in place: what was typed stays, with the focus and the cursor, and a change that
  alters nothing on the page (a clock move before any deadline) redraws nothing. Nothing is redrawn while the captain is
  typing, a page action is on its way, a review dialog is open or the tab is hidden. With unsent input on the page a bar
  says what changed, from sentences the page gives about its own state (entry and seats on Register, status and
  invitations on My team, the match status): "Shop time is now Fri, Nov 6, 6:30 PM PST. Entry for this league closed
  on Fri, Nov 6, 6:00 PM PST: registration is not available." when the shop clock moved, "A change was recorded while
  this page was open. ..." when it did not. It never guesses who made a change.
- **Additive tool fields.** For display, read results now carry `names` (display names for the person and team IDs
  already in that result) and `editions.list` / `editions.get` carry `as_of` (the shop's current time). Nothing else
  in the tool contract changed.

## Brand and pictures

The only pictures are photographs: banner and venue photographs from Wikimedia Commons under CC BY, CC BY-SA or
CC0, cropped; title, author, licence and source are in `media/photos/credits.json` and on the `/help` page.
Where start.gg shows an uploaded picture that a shop league would not have, the pages use the letter avatar start.gg
shows for an entrant without a picture: each team shows its first letter, a league its month ("Nov"), the Doubles
event "D" and the organizer "L". The shop's name stands in plain text where a logo would be (top of the left rail,
linking home). No start.gg asset, logo or text is used.

## Out of scope in the GUI

Desk actions (publish, reschedule, review the waitlist, lock, record arrivals, rule) and other captains' actions are
Infra events, not pages. There is no sign-up, payment or organizer console.

## Evidence

- Browser walkthrough W1-W4 with MCP read-back, control and navigation audit, and a button ledger (every button
  shown in a step or on an audited route is clicked at least once): `../tests/browser.cjs` -> `../evidence/browser/`.
- Every page and review dialog in eight windows (320x568, 360x800, 375x812, 390x844, 412x915 as phones, 768x1024,
  1280x900, and 390x844 as a resized desktop window): page width, elements and text inside the window, controls not
  covered, dialogs inside the screen; writes tapped in the phone window: `../tests/responsive.cjs` -> `../evidence/mobile/`.
- start.gg reference captures (read-only, redacted): `../tests/reference.cjs` -> `../evidence/reference/`.
- Layout comparison with the `gui-layout-compare` skill: `../tests/layout.cjs` -> `../evidence/layout/`.
- Index of all of it: `../evidence/README.md`.
