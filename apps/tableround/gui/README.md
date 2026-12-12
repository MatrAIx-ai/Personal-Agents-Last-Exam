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
| `/` (`?when=past`, `?q=`, `&page=`) | Find a league: upcoming or past leagues, 8 per page | W1 entry | `editions.list`, `standings.get` | Tournament search |
| `/league/:id` | League home: banner, dates, venue, schedule, seats left, teams, rules; sidebar with Register Now / My team | W1 | `editions.get`, `team.get` | Tournament home |
| `/league/:id/register` | Register in three steps (team & partner, schedule, review); joins the waitlist when full | W1 | `eligibility.get`, `entry.preview` / `entry.confirm` (`register`, `join`) | Tournament registration |
| `/league/:id/teams` (`?view=draw`) | The four seats and their status; after the lock, the draw positions | W1 / W3 | `editions.get` | Attendees, Teams tab |
| `/league/:id/team` | My team: seat or queue place, seat offer with its expiry, withdraw / leave / accept, roster after a schedule change (reconfirm, invite, withdraw invitation, confirm substitute), receipts | W1, W2 | `team.get`, `eligibility.get`, `entry.*`, `roster.*` | none public (signed-in registrant) |
| `/league/:id/checkin` (`?round=`) | Check-in window per round, locked lineup, arrival times, ready, bye; read-only (the desk records arrivals) | W3 | `checkin.get` | none public (live event) |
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
- **Conflicts and retries.** If the league changed after the review, Core answers `stale_version` and the page says
  nothing was saved and offers a refresh. If a reply is lost, the bridge resends once with the same `request_id`; a
  later retry of the same confirm reuses it too, and TableRound answers with the receipt it already recorded
  ("already recorded, not repeated").
- **Outside changes.** The page re-reads every four seconds while visible and when the window regains focus. When
  Core's version moved it redraws; with unsent input on the page it shows a "TableRound changed" bar with
  "Refresh now" instead, and keeps what was typed.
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
- start.gg reference captures (read-only, redacted): `../tests/reference.cjs` -> `../evidence/reference/`.
- Layout comparison with the `gui-layout-compare` skill: `../tests/layout.cjs` -> `../evidence/layout/`.
- Index of all of it: `../evidence/README.md`.
