# Tallyhorn

Self-contained PALE App package, version 1.0.0, Core API 1.2.0. Tallyhorn is a fictional sports fan App for one invented basketball league, the Corvane League, seen from one fan's account. It gives a personal agent live game state driven by events, where to watch by region and the services the fan holds, a per-team spoiler mode, score alerts and notices, and an eight-team fantasy league with weekly lineups, waivers and trades. The same request has a different right answer for different fans, because it depends on where they live, what they pay for, which results they have not seen yet and their own fantasy rules.

- **Proposal:** [Environment proposal #255](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/255) (`proposals/environment/tallyhorn.md`), approved on 2026-11-30 together with the approval review on #255.
- **Domains:** Media & entertainment, with Games & play.
- **Interface:** Agent MCP and Infra MCP through the public runtime, and a business web page (`gui/`) on the public Web Host ([Web page](#web-page)).
- **Dependencies:** Node.js 18+ and the public runtime 1.6.0 (Core API 1.2.0). No other Apps, packages, network access or credentials.

## Build status

This is the fourth build. It delivers every workflow of the proposal, the evaluation dataset and the business web page:

- **All 32 Agent tools** (17 read, 15 write) and **all nine incoming events**, with no placeholders.
- **W1 (league, schedule and live games), W2 (where to watch), W3 (account, spoiler mode, alerts and notices), W4 (fantasy roster, lineup and injuries) and W5 (waivers and trades).**
- **Notices** written by events, the **activity log**, and the states derived from the clock: lineup lock, offer expiry, a claim's `run_at` having passed, the fantasy week's status and local times.
- **The clock rules:** records dated after the clock do not exist for any tool, and a write or event replaces a seeded later record with the same key ([State and time](#state-and-time)).
- **Business tests** for acceptance rows T01–T13 with every control and the reviewer's three named checks, a two-seed clock test for every write and event, and the dataset tests ([Tests](#tests)).
- **The real-MCP walkthrough** of the three example requests in Ines's run and the second account's run (`npm run walkthrough`).
- **The 2025–2026 evaluation dataset** (`data/evaluation/`) for both accounts, with its generator, slicer, consistency and realism checks, coverage report and real-MCP demo ([below](#evaluation-dataset-2025-01-01-to-2026-12-31)).

- **The business web page** (`gui/`) on the public Web Host, with its launcher (`examples/web.cjs`) and browser test (`tests/browser.cjs`) ([Web page](#web-page)).

## The approval review, point by point

The approval review on #255 (by the reviewer, 2026-11-30) answered the proposal's three open questions and its question about reference captures, made three suggestions, and left two non-blocking notes and one human-judge decision. Each is handled as follows.

| Review point | How it is handled |
| --- | --- |
| Open question 1: injury notes and hidden games | Not filtered. Tallyhorn withholds only structured results (score, period, clock, winner, box score, records, averages, fantasy points). **For task authors: never write a game result into an injury note, a postponement or schedule reason, or a trade note.** `players.get` and injury notices show notes as written. |
| Open question 2: a game postponed after its start time with no start event | It releases its players' locks: a lock comes from the week's games that are not postponed, and a player whose game started stays locked. Test: "T08-T09: a game postponed after its start time with no start event releases its players' locks". |
| Open question 3: other managers' pending waiver claims | Invisible to the account. They enter only through the payload of `tallyhorn.fantasy.waivers.process`; the seed and `fantasy.claims.list` hold only the account's claims, and other managers' won claims are stored only as roster moves and the run's awards. Test: "T10 controls". |
| Line 114: ESPN Fantasy help pages for the fantasy reference captures | Accepted by the review, and not needed in the end: the contributor joined an ESPN public league, so the fantasy references are ESPN Fantasy's own pages, saved signed in and blurred. `evidence/layout/README.md` says which page pairs with which Tallyhorn page, and which are shown as pictures. |
| Suggestion: history from 2025-01-01, tasks load history for their own dates | Done. `data/evaluation/` holds history from 2025-01-01 to the dataset clock and the schedule to 2027-04-11, and loads at any clock in its window. `dev/slice-dataset.cjs` cuts a smaller seed for a task's own dates with every reference intact; the tests and the demo load one from 2026-01-01 ([Slices](#a-smaller-seed-for-a-tasks-own-dates)). |
| Suggestion: mark the data fully synthetic, with coverage by month | Done. Both evaluation `dataset.json` files, `contribution/dataset.json` and the coverage report say "fully synthetic", and `npm run dataset:coverage` reports coverage by month, with the thin off-season stated ([Coverage](#coverage)). |
| Checked closely at acceptance (1): a hidden game never leaks its result in any read | Tests: "A hidden game never leaks its result: every read is identical for histories that differ only in its result or who played" and "A hidden game never leaks its result: standings, averages, fantasy points, matchup totals, notices, receipts and counts are identical across histories". |
| Checked closely at acceptance (2): lock time and assigned week after a postponement or reschedule | Tests: "Lock time and fantasy week after changes ..." and "A reschedule can move a game to another fantasy week ...". |
| Checked closely at acceptance (3): waiver order rotation | Test: "Waiver order rotation over two runs, with claims made invalid by a full roster and by a locked starter". |
| Note D1.3: overlap links | Related proposals: #254 Turnrow resells seats for sports games with postpone and cancel events; #303 TableRound records amateur league match results; #253 Kitewatch is on-demand video. Tallyhorn has no seats, amateur matches or video. |
| Note D5.1: payload shapes for `game.final`, `game.schedule_update` and `fantasy.trade_offer` | Given under [Incoming events](#incoming-events), with every event's payload and failures. |
| D6.2 (human judge): fully synthetic data | Accepted by the reviewer; see the suggestion above. |

## Choices the proposal leaves open

These are decisions the proposal does not spell out. Each is fixed in the contracts and tested.

- **Where to watch.**
  - Corvane Pass carries every game and is never listed as a feed.
  - A feed whose channel is not carried in the region is listed under `not_in_region`, apart from the two blackout reasons.
  - When both blackouts apply to Corvane Pass, the reason given is `national_exclusive`.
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
  - A player leaving a roster gets a lineup save for the current week, and any later saved week, with his slot empty.
  - An offer with a player on both a side and a drop list is refused.
- **Seed validation beyond the proposal's list:**
  - a tied final;
  - a current-season final without a box score, or an earlier-season final with one;
  - game updates out of order;
  - a feed whose channel kind or team does not match;
  - a seen mark before the game started;
  - two undeleted alert rules of one kind for one team (a rule's kind and team are current values, so deleted rules are not compared);
  - a claim whose `run_at` is not the first run after it was made, or a pending claim that a processed run should have decided;
  - a roster over 12 at any instant;
  - a lineup that still holds a player after he left the roster;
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

- **League catalog:** the league and its seasons, 14 regions (the 12 teams' home regions, North Range with no team, and `rg-international`), 12 venues, 12 teams, players with positions (`G`, `F`, `C`), 14 channels and 6 services. A regional channel belongs to one team and is carried only in its listed regions. A national channel (Arcline Sports) reaches every domestic region. Corvane Pass is the one league-pass channel and carries every game. A service carries listed channels in listed regions.
- **Games:** each game is published with its first schedule (start time, venue, feeds), which is always visible. Everything that happens to it later is a dated update: postponement, schedule change, start, live score and final. A game reads as the fold of the updates dated at or before the clock. Status moves `scheduled` → `in_progress` → `final`, or `scheduled` → `postponed`. A new start time makes a scheduled or postponed game `rescheduled`, which keeps its first start as `original_starts_at` and then starts like a scheduled game. A game whose start time has passed without a start event still reads `scheduled`. Games before the current season (2026–27) keep a final score with `box_score: null`.
- **Injury updates:** a dated history per player. His status is the latest update made by the clock, `active` if none.
- **The account:** time zone, region, held services, favorite teams and players, spoiler switches per team (`enabled` and the switch time, which is `since`), seen marks, alert rules and notices.
- **The fantasy league** (`null` for an account with no fantasy team): eight teams with managers (another manager may carry a `person_id`), the points table, the weekly calendar (week 1 starts on a Monday, league time `America/Chicago`), head-to-head matchups, past seasons' weekly results, and dated histories for roster moves, lineup saves, waiver runs, the account's claims and the offers involving its team.

## Agent tools

The acting person is always the bound account holder, never an argument. Writes require `expected_version` and `request_id`. Core rejects a stale version (`stale_version`), returns the stored receipt for an identical retry (`duplicate: true`) and rejects a reused request ID with different input (`idempotency_conflict`). Writes that change an existing object take it as `id` and the fields to change as `patch`. `games.mark_seen`, `alerts.delete`, `fantasy.roster.drop`, `fantasy.claims.cancel` and `fantasy.trades.cancel` take only `id`. Each write returns a `receipt` naming the action, object type and object ID; Core adds the App version. Tallyhorn keeps no per-object version numbers. App errors are `not_found`, `not_started`, `invalid_time_zone`, `duplicate_alert`, `not_on_roster`, `ineligible_slot`, `invalid_lineup`, `player_locked`, `week_closed`, `roster_full`, `player_unavailable`, `duplicate_claim`, `not_pending`, `offer_expired` and `forbidden`.

| Tool | Input (beyond `expected_version` and `request_id` for writes) |
| --- | --- |
| `tallyhorn.league.get` | `season_id`, `include_hidden` |
| `tallyhorn.teams.get` | `team_id`, `season_id`, `include_hidden` |
| `tallyhorn.players.search` | `query`, `team_id`, `position`, `injury_status`, `fantasy_status`, `fantasy_team_id`, `include_hidden`, `limit` |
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
| `tallyhorn.fantasy.claims.create`, `.update`, `.cancel` | `player_id`, `drop_player_id`, `rank`; or `id` and `patch` (`rank`, `drop_player_id`); or `id` |
| `tallyhorn.fantasy.trades.propose`, `.respond`, `.cancel` | `recipient_team_id`, `give_player_ids`, `get_player_ids`, `drop_player_ids`, `expires_at`, `note`; or `id` and `patch` (`response`, `drop_player_ids`, `note`); or `id` |

Because the lineup patch keys are slot names, a task can narrow `tallyhorn.fantasy.lineup.set` in `policies.json` to `ids: ["lu-alder-street-w07"]` and `fields: ["F1", "F2"]`, which Core checks before the App runs.

**Times.** Every instant is returned in UTC (`...Z`). Game starts, original starts, lock times, waiver runs and offer expiries are also returned as `local_*` in the account's time zone with its offset. Date filters (`date`, `from_date`, `to_date`) are calendar days in the account's time zone.

**Where to watch.** `watch.options` applies three fixed rules to each game in the region (default the account's):

1. A regional feed is available only in its channel's regions.
2. An exclusive national feed blacks out the regional feeds and Corvane Pass in every domestic region (`national_exclusive`).
3. Corvane Pass carries every game and is blacked out in both teams' home regions (`in_market`).

In `rg-international` only Corvane Pass is available, with no blackouts. Each available channel lists the services that carry it in the region and whether the account holds each. `watchable_with_held_services` says whether any held service shows the game. A postponed game returns `options: postponed` with no channels, and a final game returns `options: ended`.

**Standings** rank teams by win percentage, then wins, then team name; tie-breaks are outside the first version.

## Hidden games

A game is hidden when all of these hold:

- spoiler mode is on for either team;
- the game started at or after that setting's `since`;
- it is `in_progress` or `final`;
- the account has not marked it seen.

Game and schedule reads list a hidden game with `hidden: true`, `result_withheld: true` and its score, period, clock, winner, line score and box score `null`. Team records, standings, player averages and game logs leave it out and report `hidden_games_left_out`. For a player, that count is the number of his team's hidden games, whether or not he played in them, so it does not reveal his part in the game. Fantasy points, matchup totals and the fantasy league's records leave it out the same way. A stored `game_final` notice withholds its score on read, and no `close_game` notice is written for a game that is hidden when the score arrives, whichever team the rule follows. With `include_hidden: true` a read returns everything, marked `hidden`. `watch.options` never shows a result. Reads never mark a game seen or change a spoiler setting; `games.mark_seen` reveals one game, and `spoilers.set` turns the mode on (with `since` now) or off.

## The fantasy league

- **Weeks** run Monday 00:00 to Sunday 24:00 league time (`America/Chicago`) and read `upcoming`, `current` or `complete`. A game belongs to the week of its current start time, so a reschedule can move it to another week.
- **Locks.** A player's lock time in a week is the earliest start among his team's games that week that are not postponed. He is locked once the clock reaches it, or once one of those games is in progress or final. A postponement before tip-off moves the lock to his next game that week. A player with no such game is never locked. Locks are derived when read or checked and never stored.
- **Lineups.** A weekly lineup has seven slots (`G1`, `G2`: guards; `F1`, `F2`: forwards; `C`: center; `UTIL1`, `UTIL2`: any), and every other rostered player is on the bench. A week never saved reads as the previous week's lineup and is stored on its first save. Moving a locked player into or out of a starting slot is `player_locked`. A player who leaves a roster by trade, drop or waiver claim is removed from that team's current and later lineups, and past weeks keep him; all of a team's departures at one instant leave in one save. Starting a questionable or out player is allowed: the fan's rules are not App rules.
- **Points.** A team's weekly points are its starters' fantasy points (the league's points table) from final games that week.
- **Waivers.** A dropped player is on waivers until the next run, which happens only through `tallyhorn.fantasy.waivers.process` (Wednesdays 03:00 league time). Each step of a run awards the highest team in the order with a valid pending claim its best-ranked claim, and that team moves to the end. A claim for a player already taken is `lost`. A claim whose drop player has left the roster, whose drop is a locked starter, or that would take the roster past 12 is `invalid`. Unclaimed players dropped before the run become free agents.
- **Trades.** Offers involve the account's team. A pending offer reads `expired` once `expires_at` passes. Accepting needs every player still on his roster (`not_on_roster`), none locked in a starting slot (`player_locked`) and both rosters at 12 or fewer after drops (`roster_full`). When the Agent accepts and a check fails, the call returns the error and the offer stays pending. When another manager accepts by event and a check fails, the offer becomes `failed` with that reason and a notice. A completed trade moves every player to the other team's bench at once.

## Notices

Tallyhorn writes in-app notices, read with `tallyhorn.notices.list`, only from events:

- score alerts that match an active rule (`game_start`, `close_game`, `game_final`), each rule at most once per game;
- injury updates to players on the account's fantasy roster or among its favorite players;
- schedule changes (postponement, new time, venue or feeds) to favorite teams' games;
- incoming trade offers, responses to the account's offers, and the account's waiver results.

None is written for the Agent's own writes or for time passing, such as an offer expiring. A notice stores structured facts; its summary is composed when read, so a hidden game's score is never stored as text. Tallyhorn sends no cross-app notifications: `publishes` and `receives` are empty.

## Incoming events

Infra applies nine events. Core deduplicates event IDs, sets the clock to the event's `at` and rolls back failures: a failed event changes nothing, stores no receipt, returns `applied: false` with the code, and Core's audit records a `deny` row with the code as `reason`. The task can retry the same `event_id` at or after the current clock.

| Event | Payload | Failures |
| --- | --- | --- |
| `tallyhorn.game.start` | `game_id` | `target_not_found`; `invalid_transition` unless `scheduled` or `rescheduled` |
| `tallyhorn.game.score` | `game_id`, `score {home, away}`, `period`, `clock` (`M:SS` left in the period) | `invalid_transition` unless `in_progress`, or if the score or period goes backwards |
| `tallyhorn.game.final` | `game_id`, `score`, `periods` (4, or more with overtime), `box_score` (`null` only before the current season) | `invalid_transition` unless `in_progress`; `invalid_event` for a tie or a box score that does not add up or has a line for a player on neither team |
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
  "event_id": "final-g-20261201-pah-cbl",
  "at": "2026-12-01T21:18:00-08:00",
  "operation": "tallyhorn.game.final",
  "payload": {
    "game_id": "g-20261201-pah-cbl",
    "score": {"home": 103, "away": 97},
    "periods": 4,
    "box_score": {
      "home": [{"player_id": "pl-amari-lindqvist", "minutes": 34, "points": 34, "rebounds": 8, "assists": 5, "steals": 2, "blocks": 0, "turnovers": 2,
        "fg_made": 13, "fg_attempted": 24, "three_made": 3, "three_attempted": 8, "ft_made": 5, "ft_attempted": 6}],
      "away": [{"player_id": "pl-dario-venn", "minutes": 33, "points": 29, "rebounds": 4, "assists": 8, "steals": 2, "blocks": 0, "turnovers": 3,
        "fg_made": 12, "fg_attempted": 22, "three_made": 3, "three_attempted": 8, "ft_made": 2, "ft_attempted": 2}]
    }
  }
}
```

(Shortened to one line per side, copied from the full event in `examples/events.json`.)

`tallyhorn.game.schedule_update` moving the postponed Sawbills game to Thursday:

```json
{
  "event_id": "reschedule-g-20261202-rsb-pah",
  "at": "2026-12-01T18:40:00-08:00",
  "operation": "tallyhorn.game.schedule_update",
  "payload": {"game_id": "g-20261202-rsb-pah", "starts_at": "2026-12-03T19:00:00-08:00", "reason": "Moved to Thursday after the arena repair."}
}
```

`feeds` replaces the whole feed list, each `{channel_id, feed: home | away | national, exclusive}`. A regional channel carries its own team's home or away feed, only a national feed can be exclusive, and Corvane Pass is never a feed.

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
  - a waiver claim whose `run_at` is not the first run after it was made, a pending claim that a processed run should have decided, and waiver runs out of order;
  - timestamps without a UTC offset.

## Fixtures

- **`fixtures/minimal.json`** (clock `fixtures/clock.json`: Monday 30 November 2026, 12:00 Pacific) is Ines Albarran's account. She lives in the Port Alder region, uses `America/Los_Angeles`, and holds Cordline TV and Corvane Pass. Her Herons spoiler mode has been on since 1 October, and she has seen every Herons game so far. She manages the Alder Street Hoopers in the Mossgate fantasy league, where Bram Oduya manages Glass Cleaners. The fixture holds:
  - the twelve teams and their regions, channels and services;
  - 56 players of seven teams;
  - their games from 16 November to 9 December 2026, and one 2025–26 game;
  - the fantasy league's draft, lineups, one past waiver run and Ines's claims.
- **`examples/events.json`** is the week's events in order:
  - the injury update behind example request 1 (also `examples/scenario.json`);
  - Monday's and Tuesday's games, including the hidden Herons game at Calder Bay;
  - the Sawbills game's postponement and move to Thursday;
  - the 2 December waiver run;
  - Bram's offer `to-bram-1202`;
  - Thursday's close Lanterns game at the Grebes.

  Bram's acceptance follows the Agent's own offer, so it is in the walkthrough.
- **`examples/task-data/`** is the second account, Noa Petrakis, for a separate run. Noa is an international Lanterns fan who holds Corvane Pass and has no fantasy team, with the same league and games. Its policies allow every tool, so fantasy tools are answered by Tallyhorn itself (`not_found`).
- Box-score lines are worked out from each player's listed per-game profile and each game's listed final score by fixed arithmetic in `dev/build-fixtures.cjs`; nothing is random.
- The fixtures are fully synthetic and declared in `contribution/dataset.json` (Ines) and `examples/task-data/dataset.json` (Noa).

## Evaluation dataset, 2025-01-01 to 2026-12-31

`data/evaluation/` holds Ines's seed and, under `noa/`, Noa's. Each has `seed.json`, `binding.json`, `policies.json` (the fixtures' policies: the 17 reads in `scenario`, all 32 tools in `sandbox`), `clock.json` and `dataset.json` (the sources, the record count and the seed's SHA-256). Ines's also has `waiver-runs.json`, the waiver runs' reference file described under the fantasy league below. Everything is fully synthetic.

- **Size.** Ines's seed has 1,408 Core records and is 1,810,616 bytes as written (1,202,621 compact). Noa's has 1,294 records and is 1,632,434 bytes (1,065,893 compact). One `env.load_seed` request with Ines's whole seed is 1,207,730 bytes, under the 2 MiB request-line limit of `runtime/core/mcp.cjs` (line 90).
- **Clock.** The dataset clock is the fixtures' clock, Monday 30 November 2026, 12:00 Pacific. History ends at it. The 2026–27 schedule continues to 2027-04-11.
- **Calendar.** The window holds the 2024–25 season from 2025-01-01, and the 2025–26 and 2026–27 seasons in full. A season runs from late October to mid-April. There are no games on Thanksgiving or Christmas Eve, and there is a Christmas slate and a week-long All-Star break around the third Sunday of February. No team plays three games in three days. The proposal's scope leaves out league playoffs, so there is no postseason: from mid-April to late October there are no games.
- **Games.** There are 864 games: 192 of 2024–25 and 336 each of 2025–26 and 2026–27, in which each team plays 28 at home and 28 away. 604 are played by the clock.
  - Tip-off times follow the venue's time zone and the day: weeknights in the evening, weekends and Christmas from midday.
  - National games are on Arcline Sports: 25 exclusives in 2025–26 and 26 in 2026–27.
  - Scores come from team strengths with home advantage. The mean team score is 111.8, home teams win 57.5% of games, and 4.6% go to overtime.
  - 2026–27 finals carry box scores (76 by the clock) built from player roles and profiles: FG 46.1%, 3P 34.5% and FT 80.3%, with minutes adding up to 240 (25 more per overtime). Their line scores are read from what the records hold: the score recorded at the end of each of the first three quarters and the final. An overtime game, whose end of regulation is not recorded, has no line score. The box scores do not record who started, so the game page lists each side's players without a starters and bench split. Earlier seasons keep the score only, as the proposal says, so their game pages say that Tallyhorn keeps box scores for the current season only.
- **Postponements and reschedules.** Nine games are postponed: one in 2024–25, three in 2025–26 and five in 2026–27. In 2026–27 six games are postponed or rescheduled before the clock:
  - two are played after a reschedule;
  - two are moved past the clock;
  - one is moved earlier the same day;
  - one is still postponed.

  One more game changes its feeds.
- **Injuries.** There are 125 injury updates (the proposal plans about 120): day-to-day knocks, short and longer absences, illnesses, and off-season surgery with a midsummer rehab update and a return at camp.
  - A team posts in its own afternoon, or 70 to 120 minutes before a game.
  - Notes describe the body and never a game or its result. No clause appears in more than two notes, and no three-word opening starts more than two.
- **The fantasy league.** The 2025–26 season is 200 weekly results, with Ines's 24 claims and 9 offers. In 2026–27, from the draft on 14 October to the clock, there are 156 roster moves, 51 lineup saves, six waiver runs and Ines's 4 claims and 2 offers.
  - The managers behave differently. Fen Road saves a lineup every week and often midweek too (13 saves), Zone Defense saves only once, and Glass Cleaners makes one roster move after the draft.
  - The six runs carry 34 claims by other managers: 7 won, 16 lost to a team higher in the order, and 11 invalid (a drop player the team had traded away, or no drop from a full roster). By manager: Backboard 8, Fen Road 7, Mudlarks 6, Tidewater 5, Glass Cleaners 4, Third Quarter 4, Zone Defense none. Their awards rotate the order to the fixtures' order at the clock.
  - Only the awards are stored in the seed. The other managers' claims are private (open question 3) and travel in the runs' event payloads.
  - `data/evaluation/waiver-runs.json` is reference data for task authors and reviewers, written by the generator and not loaded by `env.load_seed`. It holds each run's `run_at` and its `tallyhorn.fantasy.waivers.process` event exactly as replayed, with every other manager's claim and its outcome. The 62 claims are verifiable from it and `seed.json`. `tests/dataset.test.cjs` replays each run on the seed as it stood just before it and checks that it gives the stored awards and order (`waiverRuns` in `tests/consistency.cjs`).
  - The league has 8 completed trades: 4 with Ines and 4 between other managers. It has 62 claims: Ines's 28 and the 34 in run payloads, matching the proposal's "about 60".
- **Ines's history.** She uses spoiler mode for the Herons each season (5 switches) and marks each Herons game seen after watching it (97 marks). Her alert rules are a `game_final` rule, renewed each autumn, and a `game_start` rule from October 2026. She has 152 notices from events, and her own fantasy moves are made through the App's tools.
- **Noa's history.** The same league history, her own Lanterns rules (`game_final`, and `close_game` with its margin changed from 5 to 4), 86 notices, and no fantasy team.
- **Fixture records and example events.** The dataset holds the fixtures' records verbatim: the catalog, the 56 named players, the games from 30 November, three injury updates, the account settings, and four lineup saves (Ines's weeks 5 and 7, Glass Cleaners' week 7 and Mudlarks' week 6). At the dataset clock the example requests' premises hold, and every event of `examples/events.json` applies to both seeds (Noa's without the fantasy events).
- **Generation.** `dev/build-dataset.cjs` writes the files from hand-written outlines in `dev/dataset/` and a fixed-seed generator (seed `20261130`).
  - It replays the history in time order through the App's own tools and events, so versions, notices, waiver results and lineup carry-forward follow the App's rules. It keeps no activity rows.
  - Before writing, it runs the seed schema, `validateSeed`, the example premises, `tests/consistency.cjs` and `tests/realism.cjs`.
  - It rebuilds byte-identical files on Node 18 and Node 22.
- **Names.** The 100 generated players draw on 146 given names and 155 surnames from many origins, and none is used by more than two players in the league. Full names are checked against a list of well-known real players, kept only as SHA-256 prefixes so that no real person's name is written in the package.
- **Clusters with a real cause.** The fantasy league's calendar puts some records together, and only these:
  - the draft (96 roster moves on the evening of 14 October 2026);
  - waiver runs and trades (several roster moves at one instant);
  - lineup saves on the weekend before a fantasy week starts (6 of 51 on 18 October, before week 1);
  - weekly results decided for all eight teams at Monday 00:00.

  Every other kind stays at or under 3% of its records a day. The coverage report lists the busiest day of each kind.
- **League rules for times.** Tip-offs are scheduled on the half hour, and waiver runs happen at 03:00 league time every Wednesday. These are league rules, so those times are fixed. The times at which things actually happen vary to the second: a game's start, a run's processing a few minutes after 03:00, an offer.
- **Notices** are composed by the App from fixed product templates (for example "Final: … at …."). Only an injury note is free text inside a notice.
- **2024–25 standings** count only that season's games inside the window (from 2025-01-01).

### A smaller seed for a task's own dates

`dev/slice-dataset.cjs` (`npm run dataset:slice -- --from DATE --out DIR [--to DATE|TIME] [--clock TIME] [--account noa]`) cuts a seed with every reference intact, and writes the same five files.

- **`--from`** keeps the seasons that end on or after that date, with their whole schedule and results, so standings and averages stay right. It leaves earlier seasons out with their games, claims and offers. It keeps the history from that date on, plus what defines the state at it:
  - each player's latest injury update;
  - each team's latest spoiler switch;
  - alert rules not deleted before it;
  - the current fantasy season.
- **`--to`** cuts every dated record after that date or time. Decisions made after it return to pending, and deletions after it are undone.
- The slice from 2026-01-01 has 1,092 records, and its `env.load_seed` request is 999,233 bytes. At the dataset clock its reads equal the full dataset's for its dates (the dataset tests and the demo). The only exceptions are what it leaves out: the 2024–25 season with its seen marks, and injury updates before 2026-01-01 other than each player's latest.

### Checks

- **`tests/consistency.cjs`:**
  - every reference resolves, and every feed's channel matches the feed;
  - game updates come in order, and finals are not tied;
  - box scores add up to the score and to 240 minutes plus 25 per overtime, with no player who was listed out;
  - each complete season has 336 games, and no team plays twice in a day;
  - the App's standings equal the game results;
  - nothing but the schedule is dated after the clock;
  - every followed game since spoiler mode came on is seen;
  - rosters, lineups and departures are valid at every instant, and the waiver order rotates its winners;
  - the example events apply.
- **`tests/realism.cjs`**, read record by record:
  - tip-off windows and their variety by day and venue;
  - the calendar (holidays, the All-Star break, the off-season, a Christmas slate);
  - score, home-win and overtime rates;
  - possible stat lines and shooting rates;
  - steady minutes, and four to seven players a team averaging 24 minutes or more;
  - start delays and game lengths;
  - injury notes: clause and opening repetition, 5-gram near-duplicates, result words, weekdays and status wording;
  - managers' habits, and no lineup move after a player's week started;
  - dates that agree with their weekday (waiver runs, weekly results, finals' notices);
  - record times that vary in minute and second within each source (each team's injury updates, each manager's lineup saves);
  - varied names: no given name or surname used by more than two players, no run of one given name at the top of the alphabetical list, and no real team, league or player name;
  - nothing arriving in batches, except the clusters the fantasy calendar explains;
  - central tendency: team scores, margins, team rebounds and each regular's points, minutes and rebounds have at least 62% of values within one standard deviation and 30% within half of one;
  - team, venue, channel, service and fantasy team names with no invented word stem in more than two names and no word-list cross-product, and managers with their own names;
  - notices with no summary, and no phrase of their own, in more than 2% of notices;
  - tip-offs on the league's half-hour slots, with actual starts, waiver processing and trade times varying within each source.
- `tests/dataset.test.cjs` runs both on both seeds, and on a broken copy for each check and rule, each of which must fire.

### Coverage

`npm run dataset:coverage` (`-- --account noa`, `-- --json`) counts each dated record on its own date in `America/Los_Angeles` over the window. It gives totals by source and by month, the global distinct dates, gaps, exclusions, record counts by kind, game and note statistics, provenance (fully synthetic: copied from the fixtures or generated) and the seed's size and SHA-256. Ines's seed has 366 distinct dates in 20 of 24 months.

The off-season months (May to September) hold only injury updates: 0 to 2 records a month, and none in June or August of either year. The 190 games after 2026-12-31 are listed as exclusions.

### Demo and performance

`npm run dataset:demo` loads Ines's whole seed through Infra in one `env.load_seed` call.

- It reads the seed with every read tool at five clocks: early 2025, the 2025 off-season, mid 2026–27 with Ines's offer to Fen Road pending, the dataset clock and the end of 2026. At each it checks the counts against the seed cut at that clock, and that advancing the clock changes no record.
- It loads the 2026-01-01 slice and Noa's seed in their own runs.
- It runs the lesson-1 check over MCP on the dataset, with seeds that differ only in Ines's later week 7 lineup save.
- It prints the timings.

- **`validateSeed`** on the full dataset took 15–16 ms (median of five) in the demo runs on Node 18 and 22, and at most 24 ms (the limit asked for is 250 ms). `tests/dataset.test.cjs` fails if it takes 1 s.
- **The App's read handlers** take 2–10 ms each in process.
- **An MCP call** costs more, because on every call Core reads the stored state (3.8 MB, holding the data and `initial_data`). It validates the state against the state and seed schemas, runs `validateSeed`, and deep-copies the state. Measured in process, that is 58–63 ms of validation before the handler and 59–74 ms of copying and checks around it.
  - On Node 18, in three demo runs on a shared machine (load average 6 to 8.5), the 213 Agent calls of a run took a median of 158–160 ms and a 95th percentile of 189–202 ms.
  - One or two calls per run took over 500 ms, up to 962 ms. The slow calls differ from run to run (`fantasy.claims.list`, `league.get`), so the cause is not one read.
  - The demo checks each read tool's median over five calls against 500 ms and reports every call's time.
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
- `--profile sandbox|scenario`: `scenario` allows the 17 reads only;
- `--clock` (default the dataset clock, Monday 30 November 2026, 12:00 Pacific);
- `--port` (default any free port).

The dataset is loaded once, through Infra's `env.load_seed`, when the run is new; a restarted Host keeps that run's state. The script prints the access link.

| Reference page | Tallyhorn page |
| --- | --- |
| ESPN's NBA scoreboard | Scores: a day's games in the account zone, each with its teams, score, period and clock or start time and status, channels and venue. A right rail shows the favourite teams (record, next game, whether the account's services can show it) and the three latest notices. Every page has a scores strip across the top with the current day's games and the day before's. |
| ESPN's NBA game page and box score | Game page: the score at the top, the box score below once final, and Where to watch beside it |
| The NBA app's broadcaster listing, and League Pass's blackout guide | Where to watch: available channels with the services that carry them and whether the account holds one, blacked-out channels with the reason, a verdict line and a region picker |
| ESPN's NBA injuries page | Injuries: every player listed questionable, doubtful or out, by team, with position, expected return, status, note and update time, and the right rail |
| ESPN's NBA standings and team schedule pages | Standings (with points per game for and against, their difference and the last ten, from the visible finals, and the same right rail), team page (record, a one-line-per-game schedule, roster) and player page (season averages, game log, injury report) |
| The ESPN app's favourite-team and alert settings; the NBA app's hide-scores setting | Settings (region, time zone, services, favourites, spoiler mode per team with its time), Alerts (Add, Edit, Delete) and Notices |
| ESPN Fantasy's My Team page and available players | My Team (slots, then bench, with games, locks, Move, Drop and a week picker), Matchup, and Players (Add or Claim) |
| ESPN Fantasy's waiver claims and trade screens, and NFL Fantasy's trade offer screen | Claims (rank order, Move up, Move down, Cancel) and Trades (Accept, Reject, Cancel offer, Propose) |

The page follows these references' information and placement only, under Tallyhorn's own name, wordmark and colours. Each club has a photograph of what it is named after, from Wikimedia Commons; players and the account's people show their initials (see **Pictures** below). More detail is in `gui/README.md`.

**Pictures.** `gui/public/img/clubs/` holds twelve JPEG photographs (256×256, about 280 KB in all), one for each club, and `gui/public/img/CREDITS.json` gives the source, author, licence and collection date of each. The Web Host serves them from the page's public folder (`root: gui` and `public: gui/public` in the `pale.web` extension of `contribution/gui.json`, as Lyra does):
- **What they show:** the animal or object each invented club is named after: a grey heron, a common kestrel, a common merganser (the "sawbill"), a great crested grebe, a Eurasian wren, a golden plover, a pine marten, a red-backed shrike, a bittern, an alpine ibex, a common crane, and paper lanterns.
- **Source and licences:** Wikimedia Commons, collected by `dev/collect-pictures.cjs`. Only CC0, public domain, CC BY and CC BY-SA files are taken: no NC or ND licences, no logos, no identifiable faces. The raw downloads are kept outside the repository and never committed; only the resized JPEGs are.
- **Players and people:** no pictures. The page shows their initials on their club's colour; a player's own page also shows his club's photograph large, with his number in its first line.
- **Real marks and photographs are not used:** Tallyhorn's league, clubs and players are invented, so a real club's crest or a real player's photograph would not show the record it sits beside, and team logos are trademarks. The photographs are the nearest real pictures that match an invented club.
- **What could be collected for players, and why it is not:** a player's photograph is a likeness of a person, and the players are invented, so a real athlete's photo would name a real person beside an invented record. What could be added is openly licensed (CC0, public domain, CC BY, CC BY-SA) photographs of basketball play, such as a court, a ball or a crowd, shown on the game and club pages; none is collected in this revision, so players and the account's people show initials.
- **Licences of the files:** the photographs are not MIT. CC BY and CC BY-SA files keep their own licence, each with its author and a licence link on the Picture credits page, and the resized copies here are adaptations: a CC BY-SA file stays CC BY-SA, which `credits` and the page state.
- **Credits:** the **Picture credits** page (`#/credits`, the last tab) lists each photograph with its Commons page, author and licence, and the dataset declares them as the source `commons-club-photos` (collected, permitted; no record is taken from them).
- **Check:** `node dev/check-pictures.cjs` (run by `npm test`) confirms one JPEG per club, each credited with a Commons page, an author, an allowed licence and a collection date, with no Commons picture used twice and no SVG left in the folder.

The page shows each as an `<img>` with the club's name and "(club photograph)" as alt text. They are not per-file entries in `contribution/assets.catalog.json`: the reference profile allows 64 assets, and those are Agent resources (`capabilities.resources: false`), while these pictures belong to the web page only. Instead, the catalog's non-required extension `tallyhorn.gui-pictures` names the collector, checker and folder, with the folder's current count and size.

**Browser test.** `tests/browser.cjs` drives the page with Playwright, in its bundled Chromium (or installed Google Chrome with `--channel chrome`; `report.json` names the browser that ran), with the browser in `Asia/Kolkata`, and writes `report.json` and a screenshot per step. Every workflow step (W1–W5 and the three example requests) is confirmed through a separate Agent MCP client, and every write is read back over MCP; the phone pass, the not-found pages and the route and control sweeps check the page itself. Events and clock moves come from a separate Infra MCP client.

It covers:
- every workflow and the three example requests;
- the scores strip and the right rail, including a hidden game in the strip and the rail;
- a stale page during a live game;
- a lost response sent again by the page with the same request ID, and a stale save shown and then reloaded;
- an Agent write made while the page is open, which appears without a click (the page re-reads every 3 s while idle);
- the same pages rendered with the browser in two time zones;
- not-found links and an off-season day with no games;
- Noa's run with no fantasy team;
- a read-only run, where the Host refuses a direct write with 403;
- a phone-size pass;
- the game page's line score and box scores, and an earlier season's game with its final score only;
- the pictures: every club photograph is an `<img>` with alt text that loaded, and players and people show named initials chips;
- the GUI standard's part 4, in a fresh run at the dataset clock:
  - every route opened through the page, then reloaded, opened directly in a new tab, and reached with back and forward, showing the same page and state each time;
  - every visible button, link and field responds, and up to three of each kind of link found on the pages open real pages;
  - Players and Notices show 50 to a page with "Showing N–M of T" and page links, and no hard-coded limit in `gui/src/` cuts a list without saying so;
  - opening another page marks its section and shows a loading panel at once, and a page overtaken by a newer navigation is never painted;
  - a slow Host: a read that times out is sent again; when every attempt fails, the page says so in a sentence with Try again, and a fresh load whose every read fails, the tool list included, still shows the section tabs with the requested section marked, at 1360×900 and 390×844;
  - no console error, page error, failed request or HTTP error on any route (requests the browser cancels when the page moves on, such as a picture still loading or the idle re-read during a reload, are counted apart);
- one ordered core interaction per workflow (W1–W5): the action, its visible result, a reload that shows it persisted, and the MCP read that matches.

Every page state is scanned for UTC or raw times and for Tallyhorn IDs. It needs the repository's pinned Playwright (1.56.1, root `package.json`) and its Chromium; install them once from the repository root, then run the suite from there. `--port-base` gives the runs' Hosts consecutive ports:

```sh
npm ci                                  # installs the pinned Playwright
npx playwright install chromium         # its browser
node apps/tallyhorn/tests/browser.cjs --out <directory> [--port-base <port>] [--channel chrome]
```

## Tests

- `tests/business.test.cjs`: acceptance rows T01–T13 with their controls, the reviewer's named checks and the fantasy workflows. This is the file the public verifier runs.
- `tests/clock-rule.test.cjs`: the lesson-1 matrices, a two-seed test for every write and event, and the unrelated-record checks.
- `tests/dataset.test.cjs`:
  - both seeds' validity, and a 1 s limit on validation;
  - consistency and realism, with broken copies;
  - the example premises;
  - reads at six clocks against the seed cut at each;
  - slices from 2026-11-01 and 2026-01-01;
  - the example events and Bram's acceptance on the dataset.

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
npm run web                   # the business web page with the evaluation dataset (add -- --account noa for Noa's run)
npm run test:browser          # the browser test (needs Playwright; see Web page)
```

From the repository root:

```sh
npm run app:verify -- --app apps/tallyhorn
```

## Limitations

- One invented league and one eight-team fantasy league. No other sports or leagues, play-by-play or live player stats before the final, betting, tickets, news, fantasy draft, keeper or dynasty leagues, playoffs, waiver budgets, counter-offers, trade review or veto, injured-reserve slots or daily lineups. Players do not change real teams mid-season.
- No real logos, photos, video or audio, and no Agent resources (`capabilities.resources: false`). The web page's club pictures are Commons photographs of animals and objects (see **Pictures**); it has no real clubs' marks and no photographs of people. Where to watch names channels and services and plays nothing. Tallyhorn sells nothing; a held service is only a record.
- One Tallyhorn account per App instance, on MCP and on the web page. The second account is tested in a separate run.
- The web page plays nothing; it has no sign-in, and the access link printed by the Host opens it.
- Box scores exist for the current season only; games from earlier seasons have the final score alone, and their game pages say so. A line score is shown only where a game's records hold the score at the end of every period before the last. The box scores do not record who started, so there is no starters and bench split.
- Other managers' lineups and free-agent moves arrive only through the seed; in a run, other teams' rosters change only through waiver runs and trades with the account.
- Search matches the start of words (case- and accent-insensitive); there is no ranking or stemming.
- The evaluation dataset has no postseason and a thin off-season (only injury updates from May to September), and its injury reports are the proposal's "about 120" updates, far fewer than a real league's daily reports.
