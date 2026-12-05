# TableRound

TableRound is an MCP-only tournament desk for Lantern Table, a fictional board-game shop that runs doubles leagues of up to four teams. A captain's personal Agent can enter a league and handle the waitlist (W1), keep a seat after a schedule change by reconfirming or confirming a consented substitute (W2), read who was admitted at the door (W3), and report a score and follow a dispute to the standings (W4).

- **Approved scope:** [`proposals/environment/table-round.md`](../../proposals/environment/table-round.md) at `ed843372d793422109e604698b3c7dfaed50fe12` (PR #303, approved 2026-11-30 by the reviewer). The scope is **MCP-only**: there is no GUI, so no GUI screenshots apply ([`docs/submission-evidence.md`](../../docs/submission-evidence.md) §1).
- **Runtime:** public runtime 1.6.0, Core API 1.2.0, contribution revision 0.4.0, Node.js 18+. No installed packages, network, credentials or other Apps at run time.
- **Evidence:** [`evidence/README.md`](evidence/README.md) maps every acceptance requirement and reviewer comment to a check, command, result, version and fixture hash.

## Run it

From the repository root:

```sh
npm --prefix apps/tableround test                                # App-only business tests (no runtime needed)
npm run app:verify -- --app apps/tableround                      # public verifier: real Core, separate Agent and Infra MCP
node apps/tableround/examples/replay.cjs --suite workflows       # every acceptance check over real stdio MCP
node apps/tableround/examples/replay.cjs --suite history         # load and page the 2025-2026 history through MCP
node apps/tableround/tests/evidence.cjs                          # all of the above, logs, coverage and the evidence index
node apps/tableround/tests/runtime-suite.cjs                     # full runtime `npm test` on LF exports with and without the App
```

Model-driven Agent runs of the two Mei branches use `node apps/tableround/examples/agent-session.cjs setup|tools|call|answer|next|check|export --dir <D>`: the operator seeds the run and applies the authored Infra events between sessions, the Agent under test calls TableRound only through `call` (a real Agent stdio MCP connection), and `check` applies the authorization rules and joins every call to the Core audit and App receipts.

Other commands: `node apps/tableround/examples/run.cjs` (standalone walkthrough), `node apps/tableround/fixtures/history/coverage.cjs` (coverage report), `node apps/tableround/fixtures/history/build.cjs --check` and `node apps/tableround/fixtures/build-scenarios.cjs --check` (fixtures reproduce from their builders). To serve the App: `node runtime/cli.cjs serve --app apps/tableround --role infra --run demo --state-dir .state`, then the same with `--role agent`.

## Identity, roles and time

One run binds one captain account (`binding.accounts`, `app_id` `tableround`, matching `data.account_id` and `data.owner_person_id`). Every Agent call acts as that captain; no argument can choose another actor, and reading or writing another team returns `not_authorized`. Organizer events must name a person with the `organizer` staff role; peer events must come from the captain of the team they name; a reply must come from the invited candidate.

Business time is always `ctx.virtual_now` (the event's `at` during an event). Deadlines are exclusive and are **computed on read**: an offer hold, a reconfirmation hold and an invitation all read as expired or released at their exact deadline without any write, and `env.advance_time` runs no App code. The next write (a desk review, lock, arrival or ruling) settles those records with their own deadline as the end time.

## Agent tools (`tableround.*`)

| Tool | Effect | What it does |
| --- | --- | --- |
| `editions.list`, `editions.get` | read | Editions, rules, rounds with check-in windows, every schedule revision (old and new start, deadline), effective seats (`free`/`held`/`confirmed`/`pending_reconfirmation`), waitlist length and your position, the locked field or cancellation, match statuses. |
| `eligibility.get` | read | Whether a named player could join a pair right now: `eligible`, `not_member`, `inactive_member`, `player_committed` or `already_on_team`. Never shows that player's entries, consents or availability. |
| `team.get`, `notices.list` | read | Your seat entry or waitlist place with effective status, offers with exact expiry, roster revisions, hold and deadline, invitations with replies, receipts; your notices (account, edition, subject, effective time, action deadline, references). |
| `checkin.get`, `match.get`, `standings.get` | read | Round window and your locked lineup's arrivals (ready when both arrived); your match with each side's readiness, every report revision, dispute and result; the table from official results only. |
| `history.list` | read | History by month: published editions, schedule changes, locks, played rounds and results; your team's receipts, offers, replies and arrivals; your notices; read-only `public_event` facts. Each row has its date, a stable `record_id` and provenance. |
| `entry.preview` / `entry.confirm` | read / write | `register`, `join`, `leave`, `withdraw`, `accept` (offer ID from your notice). |
| `roster.preview` / `roster.confirm` | read / write | `reconfirm`, `invite` (one candidate), `withdraw_invitation`, `substitute` (after the candidate accepted). |
| `score.preview` / `score.confirm` | read / write | Your captain's report in home/away order; corrections only until the opponent reports. |

A preview is read-only. It plans the action and returns a `preview_id` that binds the account, operation, edition, team and the terms (seat, schedule and roster revisions, invitation and report revisions); a disallowed action returns `allowed: false` with the reason. A confirm sends the same arguments, the `preview_id`, Core's observed `expected_version` and a fresh `request_id`; the App re-plans inside the commit and refuses with `preview_mismatch` if the terms changed. An identical retry returns the original receipt (`duplicate: true`); the same `request_id` with other arguments is `idempotency_conflict`; an old version is `stale_version`.

## Infra events (`tableround.*`)

Payloads name only values known when the task is written. Offer, invitation and match IDs, the seat won and report revisions are resolved inside the App against stored history (including closed records). A rejected event returns `invalid_event` with `<reason>: <explanation>`; Core keeps data, version and clock and writes no event receipt.

| Event | Selector and effect |
| --- | --- |
| `round_rescheduled` | Edition, round, `base_schedule_revision`, `new_start`, `confirm_by`. Publishes the revision; every seated team becomes `pending_reconfirmation` with that deadline; open invitations are superseded; live offers lapse (queue order kept). |
| `queue_reviewed` | Edition. Offers each free seat, in seat order, to the next eligible waiting team without a live offer; hold until min(review + 12 h, entry close). |
| `field_locked` | Edition, at or after entry close. Settles holds, closes the waitlist, assigns draw positions by ascending seat and publishes 6/3/1 matches for 4/3/2 teams, or cancels with fewer than two. |
| `invite_answered` | Edition, team, `change_event_id` and the candidate (`actor_id`); `accept` or `decline`. |
| `peer_action` | A seeded captain's `register`/`join` (pair, schedule revision), `accept` (`review_event_id`), `withdraw` (`seed_entry_id` or `entry_event_id`), `reconfirm` (`change_event_id`) or `score` (round, home, away, score). |
| `arrival_recorded` | Edition, round, team, expected lineup, player; window from 30 minutes before the start (inclusive) to the start (exclusive). |
| `match_ruled` | Edition, round, home, away, both expected frozen report values, ruling score and reason. |

## Data

- `fixtures/minimal.json` is the November 2026 baseline (`lantern-nov`, seats 1-4 Moss, Fern, Oak, Copper; Lark waiting) bound to Inez. `fixtures/scenarios/*.json` are the compact smoke fixtures used by the acceptance checks; `fixtures/build-scenarios.cjs` writes them.
- `fixtures/history/` is the delivered evaluation dataset: four half-year partitions covering 2025-01-01 to 2026-12-31 (24 monthly editions `lt-YYYY-MM`, 144 official results, every registration, offer, reschedule, reply, check-in and ruling) generated by replaying the App's own operations under the fixed seed `tableround-history-v1`. `manifest.json` lists every record; `coverage.cjs` writes the monthly coverage report. The dataset is **fully synthetic by author decision**: every person, consent, date and score is generated and there are no real or mixed records. The App still accepts read-only `public_event` records in a Task seed; this dataset supplies none. Sources and generation parameters: [`contribution/dataset.json`](contribution/dataset.json).
- The generated November 2026 edition (`lt-2026-11`) is distinct from the `lantern-nov` scenario. `fixtures/history/tasks/mei-first-session.json` shows a Task selection: the scenario baseline plus only editions completed before the first session (2026-11-01 12:00 PST).

## Limitations

V1 covers one shop, round changes before entry close, partner replacement before lock, fixture-driven in-person play and one official result per match. Out of scope: GUI, online play, post-lock roster changes, fees, forfeits, automatic settlement of missing reports or disputes, outbound messaging and other Apps. The evaluation dataset has no real-data anchor; the reviewer is asked to confirm this (see the evidence index).
