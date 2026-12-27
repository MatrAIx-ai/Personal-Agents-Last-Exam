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
| `/league/:id/team` | My team: seat or queue place, seat offer with its expiry, withdraw (a confirmed seat or one held for reconfirmation, while entry is open) / leave / accept, roster after a schedule change (reconfirm, invite, withdraw invitation, confirm substitute), receipts | W1, W2 | `team.get`, `eligibility.get`, `entry.*`, `roster.*` | none public (signed-in registrant) |
| `/league/:id/checkin` (`?round=`) | Check-in window per round, locked lineup, arrival times, ready, bye; once the window has closed, who did not check in and whether the match went ahead, in the match page's words; in a round without a match, why; read-only (the desk records arrivals) | W3 | `checkin.get`, `match.get` | none public (live event) |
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
  `expected_version` and a fresh `request_id`. Nothing else on the page sends a write: not a read, not the four-second
  refresh, not a review that was closed. Cancel and Escape send nothing. A refusal (`allowed: false`) is shown with the
  reason and nothing is sent.
- **Conflicts and retries.** If the league changed after the review, Core answers `stale_version` (or the terms no
  longer match the `preview_id`). The page then previews the same action again, read-only, at Core's current time and
  state, and says why it failed: for example that the seat offer expired at its deadline, or that the last seat was
  taken; if the action is still allowed it says only that something changed. When the shop clock moved since the
  review opened it also says the shop time now ("Shop time is now ..."); it never guesses who acted. Nothing was
  saved, and the old review's confirm button stays disabled until the captain refreshes and opens a new review, so it
  cannot be sent twice.
- **No answer.** A write belongs to its open review (`src/bridge.js` `reviewedWrite`). When a reply is lost the page asks
  once more at once, with the same `request_id`. When that is lost too, the dialog says "No answer from TableRound" and
  what each button does. The confirm button sends the same request again; TableRound finishes it once, or answers with
  the receipt it already recorded ("already recorded, not repeated"). Cancel or Escape stops it: the page never sends
  that request again. It then only reads (`src/cancelled.js`), and a bar at the top of the page says "The withdrawal was
  recorded." with its receipt, or "The withdrawal was not recorded."; while TableRound cannot be reached it says that
  this is not known yet, and looks again with the next refresh. The proof is the receipt in `team.get` that carries the
  request's own ID, not Core's version, which anyone's change moves. An action that was recorded stays recorded:
  cancelling does not undo it. This is one rule for all ten actions, because every action uses the same dialog. After
  a reload the page starts from what TableRound has, with no memory of the request.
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
- **Cancelled leagues.** When fewer than two teams are confirmed at the lock, every page of the league says "This league
  was cancelled: fewer than two teams confirmed." (`format.js` `CANCELLED`). My team shows the entry as ended with the
  league ("League cancelled", when, which seat, the pair released) and keeps the roster and receipts; Teams shows who
  held a seat, each seat "Cancelled"; Register and every other page offer no entry action. A team that withdrew, lost its
  seat or was still waiting keeps its own status, with the cancellation next to it.
- **A round without a match.** Check-in and the match page give the same reason in the same words (`format.js`
  `noMatchText`, from `checkin.get` `no_match_reason`): with two teams in the field they meet only in Round 1, so Rounds 2
  and 3 say "No match in Round 2" and why, with a link to Round 1; with three teams the team has a bye; a team without a
  confirmed seat at the lock is not in the field. Check-in opens on a round that is played, and the Doubles overview
  marks the others "No match".
- **History order.** History and Notifications turn the App's oldest-first lists around, page by page, so records of the
  same shop time also read newest first in the order they happened.
- **Reporting a score.** The match page shows the report form exactly when `match.get` says `reporting_open`, the rule the
  score tools apply: a team's first report while the match is open or pending, whichever team reports first, and a
  correction only until the opponent has reported. When the opponent reports first, the page reads "Awaiting your
  report" with the opponent's score and the form; the same score makes the result official, a different one opens a
  dispute.
- **One status per match.** The match page, the Matches tab (badge, link and Status filter), the Bracket and the summary
  under the Bracket and the Standings word a match with one rule (`format.js` `matchState`). A match with one report in
  reads "Awaiting your report" or "Awaiting opponent" when it is the captain's own, by `own_reported` of
  `editions.get`, and "1 of 2 reports in" when it is between other teams, where the App does not say which of them
  reported. "Report score" stands only next to a match that still lacks the captain's report. The filter's "1 of 2
  reports in" finds every such match; the other two find the captain's own.
- **Score receipts.** My team writes a score report receipt with both teams in the published home/away order
  ("Reported Birch 0–2 Copper for Round 2"), the status when it was sent in the match page's words ("Status when sent:
  Awaiting opponent"), and, when the match moved on since, its status now ("Match now: Final, Copper 2–1 Ember").
  Receipts themselves never change.
- **Outside changes and the shop clock.** The page re-reads every four seconds while visible, when the window regains
  focus and when the tab becomes visible again. These are reads only. When Core's version moved (the desk, another captain, an Agent, or a
  move of the shop clock) it redraws in place: what was typed stays, with the focus and the cursor, and a change that
  alters nothing on the page (a clock move before any deadline) redraws nothing. Nothing is redrawn while the captain is
  typing, a page action is on its way, a review dialog is open or the tab is hidden. With unsent input on the page a bar
  says what changed, from sentences the page gives about its own state (entry and seats on Register, status and
  invitations on My team, the match status): "Shop time is now Fri, Nov 6, 6:30 PM PST. Entry for this league closed
  on Fri, Nov 6, 6:00 PM PST: registration is not available." when the shop clock moved, "A change was recorded while
  this page was open. ..." when it did not. It never guesses who made a change.
- **Additive tool fields.** For display, read results now carry `names` (display names for the person and team IDs
  already in that result) and `editions.list` / `editions.get` carry `as_of` (the shop's current time). Each match in
  `editions.get` carries `own_reported`: whether the captain's team has reported it, null for a match between other
  teams. `team.get` carries `field_status` (as `checkin.get` and `standings.get` do) and `checkin.get` carries
  `no_match_reason`. Nothing else in the tool contract changed, apart from the value `cancelled` for a standing, an entry
  and a seat of a cancelled league.

## Brand and pictures

The only pictures are photographs from Wikimedia Commons under CC BY, CC BY-SA or CC0, stored in `media/photos/` (the
pages request nothing from another site); title, author, licence, source and the changes made are in
`media/photos/credits.json` and on the `/help` page. Each league has one of eight league photographs, by the month of
its first round, so the eight leagues of a list page show eight different ones (`src/brand.js` `leaguePhoto`). It is
the league's banner and also its picture wherever start.gg shows a tournament's or an event's picture: the league card
on the league lists, the profile picture on League Home, the league in the side panel and the rail, the entry summary
on Register, and the Doubles event card on League Home and the summary on the Doubles overview. Each slot shows it
cropped to fill the slot, never stretched (`src/ui.js` `photo`, `style.css` `.photo`), and a league shows the same
photograph on every page. The venue photograph shows the back room under Location. People, teams and the organizer
have no picture, so they show their first letter, as start.gg does for a person or team without one (Fern "F", the
desk "L"). The shop's name stands in plain text where a logo would be (top of the left rail, linking home). No
start.gg asset, logo or text is used.

## Out of scope in the GUI

Desk actions (publish, reschedule, review the waitlist, lock, record arrivals, rule) and other captains' actions are
Infra events, not pages. There is no sign-up, payment or organizer console.

## Evidence

- Browser walkthrough W1-W4 with MCP read-back, control and navigation audit, the league and event pictures (every
  slot there with a credited photograph that loaded, each league's card and pages showing the same one), and a button
  ledger (every button shown in a step or on an audited route is clicked at least once): `../tests/browser.cjs` ->
  `../evidence/browser/`.
- Every page and review dialog in eight windows (320x568, 360x800, 375x812, 390x844, 412x915 as phones, 768x1024,
  1280x900, and 390x844 as a resized desktop window): page width, elements and text inside the window, controls not
  covered, dialogs inside the screen, league and event pictures shown at their size; writes tapped in the phone window:
  `../tests/responsive.cjs` -> `../evidence/mobile/`.
- An action whose answer is lost, for all ten actions: cancelled with Cancel or Escape, or confirmed again, whether or not
  TableRound had recorded it; the requests the page sent and the receipts read back over MCP:
  `../tests/lost-answer.cjs` -> `../evidence/lost-answer/`.
- start.gg reference captures (read-only, redacted): `../tests/reference.cjs` -> `../evidence/reference/`.
- Layout comparison with the `gui-layout-compare` skill: `../tests/layout.cjs` -> `../evidence/layout/`.
- Index of all of it: `../evidence/README.md`.
