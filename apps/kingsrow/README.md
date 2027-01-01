# Kingsrow

A resettable chess App laid out like Lichess, for one player's account: correspondence games with day-based deadlines, challenges and follows, team Swiss tournaments, puzzles with a puzzle rating and dashboard, and studies. An analysis board is refused for the player's own unassisted games in progress (a fair-play lock). Approved plan: [`proposals/environment/kingsrow.md`](../../proposals/environment/kingsrow.md) (PR #550, approved 2026-12-28).

The account belongs to Daniela Ruiz in Chicago, a club player who plays correspondence chess at night and the Halsted Knights' Thursday Rapid Swiss. Every person and team is invented. Games, Swiss events and puzzles come from the Lichess open database (CC0), with the people replaced.

Evidence for review: [`evidence/README.md`](evidence/README.md).

## Run

Node.js 18 or later; nothing to install for the App itself.

```sh
cd apps/kingsrow
npm test                 # App-only business tests (25)
npm run test:mcp         # real MCP through this checkout's runtime: request IDs, stale versions, events, reset
npm run example          # applies examples/scenario.json to the fixture
npm run check            # generated tools/schemas, coverage, real-data evidence and puzzle catalogue match the committed files
npm run check:dataset    # replays every game, puzzle and chapter in the seed and partitions; size limit 1.8 MiB
npm run test:browser     # GUI sequences in Chromium on the delivery seed (needs `npm ci` and Playwright at the root)
npm run test:responsive  # the main pages at 1280, 1024, 900, 768 and 390 px: nothing wider than the window
```

From the repository root:

```sh
npm run app:verify -- --app apps/kingsrow --output .artifacts/kingsrow.json
node runtime/web/server.cjs --app kingsrow --registry apps/kingsrow.registry.json --run kingsrow-demo --profile sandbox
```

The second command starts the shared Web Host on the App fixture and prints an access link. `apps/kingsrow.registry.json` is a dedicated registry, as for Lyra, so the fixture's clock (2026-12-09 20:00, Chicago) is used. `scenario` permits reads; `sandbox` also permits the GUI's writes. Loading the delivery dataset, events and the clock stay with the Infra connection.

## What the App holds

One account (`account_id` `kingsrow-daniela`) and what it can see: players, follows, games, challenges, teams, Swiss events, puzzles and attempts, studies and notifications. The 42 tools (18 reads, 24 writes) and 10 event types are in `tools.json` and `schemas/events.schema.json`; both are generated from `dev/defs.cjs` (`npm run build`). Long lists return `total` and page with `offset` and `limit` (`games.list`, `swiss.list`), and `games.list` and `following.list` take a `player_id` to read another player's games and follows.

| Workflow | Agent tools | Infra events |
| --- | --- | --- |
| Correspondence games | `games.list/get/export_pgn`, `games.move`, `games.offer_draw/respond_draw`, `games.abort`, `games.resign_preview` then `games.resign` | `game.opponent_moved` (with `reply_to`), `game.draw_offered`, `game.draw_answered`, `game.opponent_resigned` |
| Challenges and people | `challenges.list/create/respond/cancel`, `players.get`, `following.list/follow/unfollow` | `challenge.received`, `challenge.answered`, `player.followed` |
| Teams and Swiss | `teams.list/get/request_join/leave`, `swiss.list/get/join/withdraw` | `team.join_decided`, `swiss.round_started`, `swiss.game_finished` |
| Puzzles | `puzzles.daily/next/attempt/history/dashboard` | |
| Studies and analysis | `studies.list/get/create/update/add_chapter/update_chapter/delete_chapter`, `studies.delete_preview` then `studies.delete`, `analysis.position` | |
| Notifications | `notifications.list/mark_read` | |

Rules come from Lichess's source code (lila, commit `f81c7271`), cited in `src/common.cjs`: days per move 1/2/3/5/7/10/14, challenge expiry after 14 days, the reminder at 80% of the move time, Glicko-2 bounds, Swiss scoring and the half-rounds entry limit, 64 chapters per study, dashboard periods.

**Time.** Core's virtual clock drives everything. A correspondence deadline that passes without a move ends the game `outoftime` (aborted before two moves) at the first call after it; an open challenge expires after 14 days the same way. Reads apply this to a copy and change nothing. Opponent moves, answers and Swiss rounds arrive only as Infra events at their supplied times.

**The fair-play lock.** For Daniela's ongoing games with `assistance: none`, `analysis.position` and the study chapter tools refuse any position within two plies of the current one (`position_from_ongoing_game`). Finished games and games that allow assistance are open.

## Data

`fixtures/smoke.json` is a small synthetic fixture for the tests and the verifier. The delivery dataset is in `data/evaluation/`:

| File | What it holds |
| --- | --- |
| `seed.json` (1.7 MiB) | The default seed at 2026-12-09 20:00 Chicago: every correspondence game, challenge, study and follow; every Swiss event (final standings for those before 2026-11-25); all of Daniela's own Swiss games, with their moves; daily puzzles since 2026-09-10 with her attempts; 150 pool puzzles |
| `partitions/swiss-<quarter>.json` | Full pairing tables and every round game of one quarter's Swiss events |
| `partitions/puzzles-<half>.json` | Daily puzzles and attempts of one half-year |
| `partitions/puzzle-pool.json` | The rest of the puzzle pool |
| `clock.json` | The clock of the seed and of each partition |
| `coverage.json` | Coverage by record kind, month and source, written by `dev/coverage.cjs` from the files above |
| `manifest.json` | Sources (URL, bytes read, SHA-256 of each filtered extract), selection rules, counts, exclusions, the hash of the local provenance map |

The MCP server refuses requests over 2 MiB and `env.load_seed` replaces all data, so one run loads one file of at most 1.8 MiB. Each partition is a complete, loadable seed. `node dev/build-seed.cjs --as-of <time> --out <file>` cuts a seed at another time from the seed and all partitions: games in play keep only the moves made by then, later records are left out, and ratings come from each player's last game before that time.

Counted over the seed and partitions, deduplicated (`coverage.json`): 143 correspondence games (8,830 moves), 114 Swiss events with 3,698 round games, 730 daily puzzles and 1,874 more pool puzzles, 1,206 puzzle attempts, 157 challenges, 10 studies with 86 chapters, in America/Chicago months from 2025-01 to 2026-12 with every day of the window dated.

**Real and synthetic.** Game moves, results, terminations, openings and start times; Swiss pairings, colors, results and round games; and puzzles are real. Players, teams, follows, challenges, attempts, studies, ratings, days per move and correspondence move times are synthetic. Each record's `provenance` gives its label (`real`, `mixed` or `synthetic`), source and changed fields; Agent and GUI reads leave it out. Lichess usernames, game, event and puzzle IDs and links are replaced, and their map stays on the author's machine. Details: [`evidence/data/record-kinds.md`](evidence/data/record-kinds.md).

**Rebuilding.** `dev/data/` holds the collection and build scripts. They need the raw extracts in `.artifacts/kingsrow-raw/` (about 400 MB, with real usernames, never committed): `collect_all.sh` streams the monthly exports, `build_dataset.cjs` writes `data/evaluation/`. Everything else runs from the committed files.

## Limitations

- No chess engine: the analysis board shows legal moves, check, material and game phase only.
- No live play: Swiss round games arrive finished, and opponents move only through events.
- Glicko-2 without rating-deviation growth over inactive periods.
- December 2026 correspondence games are November 2026 games moved one month later (`date_shifted_from`), because the December export appears in January 2027. Daily puzzles after the database's last daily date (2026-12-01) are assigned from the pool.
- Real correspondence start times all fall on the first day of their month: only the first hours of each monthly export were streamed.
- Each Agent call takes about 0.5-0.7 s on the default seed; most of it is Core validating 1.6 MB of data on every call.

## Third-party material

- `src/vendor/chess.cjs`: chess.js 1.4.0 CommonJS build (npm tarball SHA-1 `edc1439492d1a0d7f530ba72b2b5398baece28a1`), BSD-2-Clause, notice in `src/vendor/chess.js.LICENSE`.
- `gui/public/pieces/`: the Cburnett chess pieces by Colin M.L. Burnett from Wikimedia Commons, used under the BSD option of their GFDL/BSD/GPL licence; source and download date in `gui/public/pieces/SOURCE.txt`.
- `data/evaluation/`: games and puzzles from the Lichess open database (database.lichess.org), released under CC0.
