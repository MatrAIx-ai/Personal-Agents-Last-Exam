# TableRound

TableRound is a tournament desk for Lantern Table, a fictional board-game shop that runs doubles leagues of up to four teams. A captain's personal Agent (over MCP), or the captain in the business Web GUI, can enter a league and handle the waitlist (W1), keep a seat after a schedule change by reconfirming or confirming a consented substitute (W2), read who was admitted at the door (W3), and report a score and follow a dispute to the standings (W4).

- **Approved scope:** [`proposals/environment/table-round.md`](../../proposals/environment/table-round.md) at `ed843372d793422109e604698b3c7dfaed50fe12` (PR #303, approved 2026-11-30 by the reviewer). The approved scope is **MCP-only**; the proposal and its approval record are unchanged.
- **Added after approval:** a business Web GUI on the public PALE Web Host ([`gui/`](gui/README.md), `contribution/gui.json`), with GUI evidence per [`docs/submission-evidence.md`](../../docs/submission-evidence.md) §1. It uses the same Agent tools, run, identity and clock as MCP; three additive read fields were added for it (`names`, `as_of`, `own_reported`). The reviewer is asked to confirm this addition ([evidence index](evidence/README.md), "Reviewer confirmation").
- **Runtime:** public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0, Node.js 18+. No installed packages, network, credentials or other Apps at run time.
- **Evidence:** [`evidence/README.md`](evidence/README.md) maps every acceptance requirement and reviewer comment to a check, command, result, version and fixture hash, and indexes the GUI evidence (start.gg reference pairs, layout scores, browser walkthrough).

## Run it

From the repository root:

```sh
npm --prefix apps/tableround test                                # App-only business tests (no runtime needed)
npm run app:verify -- --app apps/tableround                      # public verifier: real Core, separate Agent and Infra MCP
node apps/tableround/examples/replay.cjs --suite workflows       # every acceptance check over real stdio MCP
node apps/tableround/examples/replay.cjs --suite history         # load and page the 2025-2026 history through MCP
node apps/tableround/tests/evidence.cjs                          # all of the above, logs, coverage and the evidence index
node apps/tableround/tests/runtime-suite.cjs                     # full runtime `npm test` on LF exports with and without the App
node apps/tableround/tests/browser.cjs                            # GUI walkthrough W1-W4 in Chromium (Playwright), MCP read-back
node apps/tableround/tests/responsive.cjs                         # every page and dialog in 8 windows, 320x568 to 1280x900 (phones too)
node apps/tableround/tests/lost-answer.cjs                        # every action whose answer is lost: cancelled or confirmed again, MCP read-back
node apps/tableround/tests/reference.cjs                          # read-only start.gg captures (MHTML kept outside the repo)
LAYOUT_PYTHON=python3 node apps/tableround/tests/layout.cjs       # gui-layout-compare skill on the 8 reference pairs
```

The GUI scripts need the repository's dev dependency `playwright` with Chromium (`npx playwright install chromium`); `layout.cjs` also needs Python 3.9+ with `pip install playwright` (see [`evidence/layout/README.md`](evidence/layout/README.md)).

Model-driven Agent runs of the two Mei branches use `node apps/tableround/examples/agent-session.cjs setup|tools|call|answer|next|check|export --dir <D>`: the operator seeds the run and applies the authored Infra events between sessions, the Agent under test calls TableRound only through `call` (a real Agent stdio MCP connection), and `check` applies the authorization rules and joins every call to the Core audit and App receipts.

Other commands: `node apps/tableround/examples/run.cjs` (standalone walkthrough), `node apps/tableround/fixtures/history/coverage.cjs` (coverage report), `node apps/tableround/fixtures/history/build.cjs --check` and `node apps/tableround/fixtures/build-scenarios.cjs --check` (fixtures reproduce from their builders). To serve the App: `node runtime/cli.cjs serve --app apps/tableround --role infra --run demo --state-dir .state`, then the same with `--role agent`.

## Web GUI (added after approval)

```sh
node apps/tableround/examples/web.cjs --scenario last-seat
```

Open the printed `http://127.0.0.1:<port>/#access=<token>` address. The launcher starts the public Web Host and a separate Infra MCP connection on the same run; type desk and peer actions on its input (`event <name>`, `advance <iso>`, `scenario <id>`, `state`, `quit`). Without the launcher: `node runtime/web/server.cjs --app tableround --registry apps/tableround/registry.json --run tableround-demo --state-dir .artifacts/tableround-demo --profile sandbox`. Pages, routes and how writes work: [`gui/README.md`](gui/README.md).

Demo (each step is a step of the browser walkthrough, `evidence/browser/`):

1. **W1, last seat** (`--scenario last-seat`, Wed Nov 4 7:30 AM): Find a league -> the November league -> **Register Now**. Type `bo`, **Check member**, **Continue**, tick "Both of us can play every round", **Continue**, **Review registration** -> the dialog shows seat 4; **Confirm registration** -> My team: seat 4, receipt `COPPER-ENTRY-01`. **Withdraw from league**, **Withdraw team** releases it. Register again and open the review, then type `event moss-tries-last-seat` in the launcher and confirm: the dialog says something changed and nothing was saved; **Refresh and review again** shows the league full, and step 3 becomes **Join waitlist** (number 1). Shop clock: with the registration steps still open (partner typed), `advance 2026-11-06T18:30:00-08:00` -> within a few seconds, without a click, the page shows that entry closed at 6:00 PM, and a bar says the shop time is now 6:30 PM.
2. **W1, timed offer** (`--scenario queue-lark-first`, signed in as Claire, captain of Lark, first on the waitlist): `event oak-withdraws`, `event q-am` -> My team shows "Seat 2 is held for Lark" until 9:00 PM without a reload; **Accept seat 2**, **Accept seat**. Expiry: open the review, `advance 2026-11-04T21:00:00-08:00`, confirm -> refused; **Refresh and review again** shows the offer Expired with no accept button.
3. **W2, Mei substitutes** (`--scenario november-inez`): `event nov-r3-to-sunday`, `advance 2026-11-03T12:00:00-08:00` -> the league page shows the schedule change and deadline; My team -> invite `mei` -> **Send invitation**; `event mei-yes` -> **Confirm Mei** -> lineup 2 (Inez & Mei). Sunday-only branch (Mei can play only the Sunday round): send no invitation; Inez & Bo stay on file until the deadline, `event mei-yes` is refused (nothing to answer), and with no reconfirmation `advance 2026-11-05T18:00:00-08:00` releases the seat. A captain who cannot play the new date clicks **Withdraw from league** on My team before that deadline, without reconfirming first: seat 4 and the pair are released and an open invitation is closed.
4. **W3, check-in**: `event moss-keeps-pair`, `event fern-keeps-pair`, `event oak-keeps-pair`, `advance 2026-11-06T18:00:00-08:00`, `event nov-lock`; Check-in shows the window and locked lineup; `event inez-at-door` (and `sam-at-door`, `rio-at-door`, `mei-at-door`) -> arrivals and ready appear without reloading; the page itself has no check-in button.
5. **W4, score and dispute**: `advance 2026-11-07T14:00:00-08:00`; Doubles event -> Matches -> **Report score** 2-1 -> **Send report** (pending, counts for nothing); `event moss-score` -> the page shows the dispute by itself (with `event moss-score` before Copper reports, the page asks for Copper's report and offers the form: 1-2 makes the result official, 2-1 opens the dispute); Standings count 0; `event nov-ruling` -> the ruling counts once; `event nov-ruling-again` is refused and the standings do not change.
6. **History** (`--scenario history`): 24 past leagues paged 8 at a time, standings and brackets of each, Inez's notices paged 10 at a time, account history by month (every month also lists real public tournaments where the sources have them).

## Identity, roles and time

One run binds one captain account (`binding.accounts`, `app_id` `tableround`, matching `data.account_id` and `data.owner_person_id`). Every Agent call acts as that captain; no argument can choose another actor, and reading or writing another team returns `not_authorized`. Organizer events must name a person with the `organizer` staff role; peer events must come from the captain of the team they name; a reply must come from the invited candidate.

Business time is always `ctx.virtual_now` (the event's `at` during an event). Deadlines are exclusive and are **computed on read**: an offer hold, a reconfirmation hold and an invitation all read as expired or released at their exact deadline without any write, and `env.advance_time` runs no App code. The next write (a desk review, lock, arrival or ruling) settles those records with their own deadline as the end time.

The clock does not move between two writes, so their records can carry the same time. `data.write_order` keeps every committed write (`request:<request_id>` or `event:<event_id>`) once, in commit order; `history.list` and `notices.list` order records of one time by it, and the records of one write causes first (a receipt before the notice about it). Seeds do not carry it: seeded records keep the order they are stored in and come before the run's own.

## Agent tools (`tableround.*`)

| Tool | Effect | What it does |
| --- | --- | --- |
| `editions.list`, `editions.get` | read | Editions, rules, rounds with check-in windows, every schedule revision (old and new start, deadline), effective seats (`free`/`held`/`confirmed`/`pending_reconfirmation`; in a cancelled edition every seat reads `cancelled`, with the team that held it, and none counts as taken), waitlist length and your position, the locked field or cancellation, match statuses; for your own matches `own_reported` says whether your captain has reported (null for other teams' matches). |
| `eligibility.get` | read | Whether a named player could join a pair right now: `eligible`, `not_member`, `inactive_member`, `player_committed` or `already_on_team`. Never shows that player's entries, consents or availability. |
| `team.get`, `notices.list` | read | Your standing (`cancelled` when the edition was cancelled while you held a seat; the entry, roster and receipts stay on record) with the edition's `field_status`, your seat entry or waitlist place with effective status, offers with exact expiry, roster revisions, hold and deadline, invitations with replies, receipts; your notices (account, edition, subject, effective time, action deadline, references). |
| `checkin.get`, `match.get`, `standings.get` | read | Round window and your locked lineup's arrivals (ready when both arrived), and without a match the reason once the field is locked (`no_match_reason`: `bye`, `round_not_played` when two teams meet only in round one, `not_in_field`); your match with each side's readiness, every report revision, dispute and result; the table from official results only. |
| `history.list` | read | History by month: published editions, schedule changes, locks, played rounds and results; your team's receipts, offers, replies and arrivals; your notices; read-only `public_event` facts. Each row has its date, a stable `record_id` and provenance. Oldest first; records of the same shop time stay in the order they happened (see "Identity, roles and time"). |
| `entry.preview` / `entry.confirm` | read / write | `register`, `join`, `leave`, `withdraw`, `accept` (offer ID from your notice). |
| `roster.preview` / `roster.confirm` | read / write | `reconfirm`, `invite` (one candidate), `withdraw_invitation`, `substitute` (after the candidate accepted). |
| `score.preview` / `score.confirm` | read / write | Your captain's report in home/away order; a first report while the match is open or the opponent's report is waiting, corrections only until the opponent reports (`match.get` `reporting_open` says whether a report can be sent now). |

A preview is read-only. It plans the action and returns a `preview_id` that binds the account, operation, edition, team and the terms (seat, schedule and roster revisions, invitation and report revisions); a disallowed action returns `allowed: false` with the reason. A confirm sends the same arguments, the `preview_id`, Core's observed `expected_version` and a fresh `request_id`; the App re-plans inside the commit and refuses with `preview_mismatch` if the terms changed. An identical retry returns the original receipt (`duplicate: true`); the same `request_id` with other arguments is `idempotency_conflict`; an old version is `stale_version`.

## Infra events (`tableround.*`)

Payloads name only values known when the task is written. Offer, invitation and match IDs, the seat won and report revisions are resolved inside the App against stored history (including closed records). A rejected event returns `invalid_event` with `<reason>: <explanation>`; Core keeps data, version and clock and writes no event receipt.

| Event | Selector and effect |
| --- | --- |
| `round_rescheduled` | Edition, round, `base_schedule_revision`, `new_start`, `confirm_by`. Publishes the revision; every seated team becomes `pending_reconfirmation` with that deadline; open invitations are superseded; live offers lapse (queue order kept). |
| `queue_reviewed` | Edition. Offers each free seat, in seat order, to the next eligible waiting team without a live offer; hold until min(review + 12 h, entry close). |
| `field_locked` | Edition, at or after entry close. Settles holds, closes the waitlist, assigns draw positions by ascending seat and publishes 6/3/1 matches for 4/3/2 teams, or cancels with fewer than two (a seat still confirmed then ends as `cancelled`; no entry, roster or score action is possible after it, `edition_cancelled`). |
| `invite_answered` | Edition, team, `change_event_id` and the candidate (`actor_id`); `accept` or `decline`. |
| `peer_action` | A seeded captain's `register`/`join` (pair, schedule revision), `accept` (`review_event_id`), `withdraw` (`seed_entry_id` or `entry_event_id`), `reconfirm` (`change_event_id`) or `score` (round, home, away, score). |
| `arrival_recorded` | Edition, round, team, expected lineup, player; window from 30 minutes before the start (inclusive) to the start (exclusive). |
| `match_ruled` | Edition, round, home, away, both expected frozen report values, ruling score and reason. |

## Data

- `fixtures/minimal.json` is the November 2026 baseline (`lantern-nov`, seats 1-4 Moss, Fern, Oak, Copper; Lark waiting) bound to Inez. `fixtures/scenarios/*.json` are the compact smoke fixtures used by the acceptance checks; `fixtures/build-scenarios.cjs` writes them.
- `fixtures/history/` is the delivered evaluation dataset: four half-year partitions covering 2025-01-01 to 2026-12-31 (24 monthly editions `lt-YYYY-MM`, 20 with four teams and 4 quieter months with three, 132 official results, every registration, offer, reschedule, reply, check-in and ruling) generated by replaying the App's own operations under the fixed seed `tableround-history-v2`. `manifest.json` lists every record; `coverage.cjs` writes the monthly coverage report. Every Lantern Table person, consent, date and score is generated. The real records are read-only `public_event` facts of board-game tournaments played in the window: World Othello Federation results pages and the Boardgame Players Association's WBC 2025 and 2026 event histories and schedules (name, date, country, field size, format; no names of players, winners or organisers). They are collected read-only by [`fixtures/history/sources/collect.cjs`](fixtures/history/sources/collect.cjs) into [`fixtures/history/public-events.json`](fixtures/history/public-events.json), where each record keeps its page URL, retrieval time and page SHA-256 and each source its terms and reuse basis; no record is mixed. The real share by month and source is in [`evidence/history/coverage.md`](evidence/history/coverage.md). Sources and generation parameters: [`contribution/dataset.json`](contribution/dataset.json).
- The generated November 2026 edition (`lt-2026-11`) is distinct from the `lantern-nov` scenario. `fixtures/history/tasks/mei-first-session.json` shows a Task selection: the scenario baseline plus only editions completed before the first session (2026-11-01 12:00 PST).

## Limitations

V1 covers one shop, round changes before entry close, partner replacement before lock, fixture-driven in-person play and one official result per match. Out of scope: an organizer console (desk actions are Infra events), online play, post-lock roster changes, fees, forfeits, automatic settlement of missing reports or disputes, outbound messaging and other Apps. Real data in the evaluation dataset is limited to the read-only `public_event` facts from the World Othello Federation and the BPA World Boardgaming Championships (see Data). The shop's own registrations, check-ins, offers, results and notices are synthetic because no source publishes a private local league's records; the real share by month and source is in [`evidence/history/coverage.md`](evidence/history/coverage.md).
