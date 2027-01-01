# Kingsrow evidence index

Scope: the approved plan, [`proposals/environment/kingsrow.md`](../../../proposals/environment/kingsrow.md) (PR #550, approved 2026-12-28 at `76c0c86`). Required modes: MCP and an interactive web GUI. No App integrations are delivered in v1 (Mail is listed as future), so section 2 of `docs/submission-evidence.md` does not apply.

Versions: Kingsrow 1.0.0, Core API 1.2.0, PALE runtime 1.6.0, Node.js 22.24.0 (the App also targets Node 18), chess.js 1.4.0 (vendored), Playwright 1.56.1 with Chromium headless shell build 1194 for the sequence screenshots; Google Chrome 159 with Python Playwright 1.56.0 (the `gui-layout-compare` skill's pin) for the layout measurement. Viewport 1440×900.

## Reproduce

From the repository root, after `npm ci`:

```sh
npm run app:verify -- --app apps/kingsrow --output .artifacts/kingsrow.json   # public runtime verification
cd apps/kingsrow
npm test                 # App-only business tests
npm run test:mcp         # real MCP: duplicate and conflicting request IDs, stale versions, App errors, events, reset
npm run test:browser     # GUI sequences in Chromium on the delivery seed; writes evidence/sequences/
npm run test:responsive  # the main pages at 1280, 1024, 900, 768 and 390 px; writes evidence/responsive/
npm run example          # the example event on the fixture
npm run check            # generated files, coverage, real-data evidence and puzzle catalogue match the committed data
npm run check:dataset    # full replay of the seed and every partition
node dev/load-check.cjs  # loads the seed and every partition through env.load_seed (Infra MCP) and queries each (Agent MCP)
node dev/build-seed.cjs --as-of 2026-03-01T09:00:00-06:00 --out /tmp/seed.json   # a seed cut at another time
python3 ../../skills/env/skills/env-real-data/scripts/check_real_data.py --app . --html evidence/data/real-data-report.html
npm run layout -- --captures <folder with the 13 MHTML captures> --python <python with playwright 1.56.0>   # writes evidence/layout/ and evidence/reference/
```

The scripts under `dev/data/` need the author's raw extracts, and `npm run layout` the author's Lichess captures; neither is part of the reproduction. The committed facts in `layout/` are enough to rescore the layout pairs with the skill's `layout_compare.py`.

## Business and MCP tests

`npm test` runs 25 App-only tests in `tests/business.test.cjs`, one or more per acceptance row of the plan:

| Acceptance row | Test |
| --- | --- |
| W1 games (Example 1, lock, deadline, `outoftime`); controls `not_your_turn`, `illegal_move`, `preview_stale` | `W1 games: Example 1, …`; `W1 games: wrong turn, illegal move and stale resignation preview change nothing` |
| W1 prewritten moves | `W1 prewritten moves: only the reply to the move actually played applies`; `… replies due before the player moves are refused` |
| W2 outgoing challenge; `rated_requires_no_assistance`, `challenge_pref` | `W2 outgoing challenge: answer by opponent creates the game …`; `W2 outgoing challenge: friends-only preference needs a mutual follow` |
| W2 one open challenge per opponent | `W2 one open challenge per opponent` |
| W2 answer with no match | `W2 answer with no match is refused` |
| W2 incoming challenge; `not_open` after expiry | `W2 incoming challenge: the event chooses the game ID that later events use` |
| W3 Swiss (Example 3); `entry_conditions_not_met`, `registration_closed` | `W3 Swiss: Example 3, join, pairing and finished game`; `W3 Swiss: entry conditions …`; `W3 Swiss: late joining closes after half the rounds` |
| W3 pairings | `W3 pairings: a round must name exactly the active players` |
| W4 (Example 2, puzzle rating); `position_from_ongoing_game`, `study_full` | `W4: Example 2, …`; `W4: the lock covers chapter edits; the chapter limit holds`; `W4: first puzzle attempts are rated, repeats are not`; `W4: study deletion needs a fresh preview` |
| Events, activity, seed validation | `Events: …`; `Activity rows …`; `Seed validation rejects broken references` |
| Long lists, other players' lists, games without moves (review of 2027-01-01, points 2 to 4) | `Lists: every game, tournament and follow list can be read in full, for any player`; `Games without moves say why, on the page and in the PGN; Daniela's older Swiss games keep their moves` |

`npm run test:mcp` (`tests/mcp.test.cjs`) runs through Core over real MCP connections on the fixture: a committed write; its identical retry, deduplicated with no second change; the same request ID for a different request (`idempotency_conflict`); a stale `expected_version` (`stale_version`, with the current version); an App error (`not_your_turn`) that leaves the version unchanged; Example 1 as an Infra event, its deduplicated retry and a refused changed payload; the Agent refused `env.reset`; and Infra's reset restoring the baseline.

`npm run app:verify` (52 checks and the 2 standalone stages, all passed; package SHA-256 in `.artifacts/kingsrow.json`) checks the package, real MCP discovery and calls, the Agent/Infra split (the Agent cannot load history, inject events, move the clock or reset), history loading and rejection, event deduplication and conflicting event IDs, reset to the loaded baseline, persistence across MCP processes, and runs the business tests and the example standalone.

## Dataset

| Evidence | File or command | Result |
| --- | --- | --- |
| Coverage by kind, month and source, deduplicated over the seed and all partitions | [`data/evaluation/coverage.json`](../data/evaluation/coverage.json), rebuilt byte for byte by `node dev/coverage.cjs --check` | 2025-01-01 to 2026-12-31 in America/Chicago: every date of the window carries records; no month without games, Swiss events, daily puzzles or attempts |
| Sources, extract hashes, selection, exclusions | [`data/evaluation/manifest.json`](../data/evaluation/manifest.json), [`contribution/dataset.json`](../contribution/dataset.json) | 23 monthly exports and the puzzle database (CC0), each extract's SHA-256 |
| Consistency | `npm run check:dataset` | every game, puzzle and chapter replays legally; stored results and FENs match; moves within deadlines; size ≤ 1.8 MiB per file |
| Loading | `node dev/load-check.cjs` | the seed and the 13 partitions load (`ready`) and answer reads at their own clocks; the example event commits on the seed |
| Real data by record kind (`env-real-data` skill) | [`data/record-kinds.md`](data/record-kinds.md), [`data/real-data-report.md`](data/real-data-report.md), [HTML report](data/real-data-report.html), drawn examples in [`data/examples/`](data/examples/) | evidence checks PASS on the default seed; every public record `real` or `mixed` except 2 example games and 3 upcoming events; 4 advisory notes, each explained in `record-kinds.md` |
| Puzzle catalogue against the database | [`data/puzzle-catalogue.md`](data/puzzle-catalogue.md) | 2,604 puzzles over 73 themes |
| Leak check (usernames, game, event and puzzle IDs, links) | `leak_scan` in [`data/real-data.json`](data/real-data.json) (the skill's `collect_stats.py`, seed) and [`data/leak-check.json`](data/leak-check.json) (`dev/data/leak_check.py`: seed, partitions, fixtures, GUI, 799 swept MCP responses) | 0 of 191,372 real values found in either scan; no Lichess domain except the About page's credit to database.lichess.org |

## GUI

Started with `node runtime/web/server.cjs --app kingsrow --registry apps/kingsrow.registry.json --run kingsrow-demo --profile sandbox` from the repository root.

| Evidence | Location | Status |
| --- | --- | --- |
| Reference pictures of Lichess, one per workflow | [`reference/README.md`](reference/README.md): five pictures from MHTML saved on 2026-12-30, signed out or in the author's capture account, usernames and uploaded pictures blurred | done |
| Layout pairs, 13 pages, `gui-layout-compare` | [`layout/README.md`](layout/README.md), [report](layout/report/index.html) (opens from a checkout) | average 0.89 over all 13 pages, pass mark 0.50 → **pass** |
| Ordered sequences: opponent move while the game is open → stale action refused, page redrawn → locked analysis → resignation → study chapter → chapter reordered → study renamed; Challenge a friend with `assistance: allowed` → accepted → game → abort, and a cancelled and a declined challenge; puzzle attempt → rating and dashboard; Swiss join → round start → pairing → result. Each includes refused cases, and the first a cancelled confirmation | [`sequences/README.md`](sequences/README.md): 33 steps on the delivery seed, each checked again through Agent MCP, no browser console errors (`npm run test:browser`) | passed |
| Narrow windows: 14 main pages at 1280, 1024, 900, 768 and 390 px | [`responsive/README.md`](responsive/README.md), with pictures at 768 and 390 px (`npm run test:responsive`) | passed: no page wider than the window, every board wholly inside it, Swiss standings and Join in view |

### Layout pairs

Scores from [`layout/layout-compare.txt`](layout/layout-compare.txt). The GUI was laid out after Lichess's page grid in this round: three columns as tall as the row on the play pages, the whole window on wide pages, a 60 px top bar, the board drawn as one picture, and Lichess's structure on the home page, Swiss page, challenge page, puzzle dashboard, Friends page and analysis board (a move table beside the board, FEN and PGN under it; Kingsrow's legal-move list, which Lichess does not have, also goes under the board). Before that round the same measurement gave 0.52 over the 12 pages it could score. The table names each pair's main remaining difference, from its weakest facts.

| # | Pair | Score | Main difference |
| --- | --- | --- | --- |
| 1 | game, finished | 0.96 | none of note |
| 2 | game, in progress | 0.86 | The Lichess capture is a Crazyhouse game: its piece pockets join the board and the right column into one wide column (2 columns, widest 1050 px). Kingsrow plays standard chess only (3 columns). |
| 3 | analysis board | 0.98 | none of note; both sides show 23 half-moves |
| 4 | challenge | 0.77 | Lichess's open-link challenge shows a QR code (picture share 2%). A Kingsrow challenge goes to a named player, so there is no link to share. |
| 5 | player profile | 0.89 | Lichess's Activity entries span several lines (rows 112 px). Kingsrow lists recent games one per row (38 px). |
| 6 | following | 0.95 | Kingsrow lists followers as well as followed players, so its text runs wider. |
| 7 | team | 0.74 | Lichess's team description holds uploaded pictures, and its largest list is a two-cell list. Kingsrow's largest list is its tournaments table (5 cells: name, date, time control, rounds, state), and Kingsrow has no uploaded pictures. |
| 8 | Swiss | 0.90 | Lichess draws trophy pictures on the podium of a finished event (picture share 6%). Kingsrow has no podium pictures. |
| 9 | puzzle trainer | 0.97 | none of note |
| 10 | puzzle dashboard | 0.81 | Lichess's metric tiles have background pictures (picture share 38%), and its fourth tile is a different kind of block, so it counts 3 tiles. Kingsrow's tiles are flat colours, 4 of one kind. |
| 11 | studies list | 0.93 | Lichess's study cards list their first chapters, so they are taller (148 px against 120). |
| 12 | study | 0.94 | none of note |
| 13 | home | 0.87 | Lichess's home timeline rows have more cells (6 against 3), and its blog row holds 4 cards. Kingsrow shows 3 recent studies. |

## Delivery evidence index

| Workflow | Scope | Reference | Sequence | Business and MCP tests | Dependencies | Data | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- |
| W1 correspondence games | required | [reference](reference/README.md) | [w1-game-to-study](sequences/README.md) | passed (`npm test`, `app:verify`) | N/A (none in v1) | coverage, load check | [layout 0.89 -> pass](layout/report/index.html); [narrow windows pass](responsive/README.md) |
| W2 challenges and follows | required | [reference](reference/README.md) | [w2-challenge](sequences/README.md) | passed | N/A | as above | [layout 0.89 -> pass](layout/report/index.html); [narrow windows pass](responsive/README.md) |
| W3 teams and Swiss | required | [reference](reference/README.md) | [w3-swiss](sequences/README.md) | passed | N/A | as above | [layout 0.89 -> pass](layout/report/index.html); [narrow windows pass](responsive/README.md) |
| W4 puzzles, studies and analysis | required | [reference](reference/README.md) | [w1-game-to-study, w4-puzzles](sequences/README.md) | passed | N/A | as above | [layout 0.89 -> pass](layout/report/index.html); [narrow windows pass](responsive/README.md) |
| Evaluation dataset 2025-01 to 2026-12 | required | N/A | N/A | `check:dataset`, load check | N/A | `coverage.json`, real-data report | passed; advisory notes in the report |

## Implementation review of 2027-01-01

The seven points of the review of commit `618c0e43`, what changed, and where to check it.

| # | Point | Change | Evidence |
| --- | --- | --- | --- |
| 1 | "Challenge a friend" led to Daniela's own profile | A page at `/challenge/new`, from the home page button and the Play menu: choose the opponent among friends, follows, followers and team members (their challenge preference is shown), then the challenge form | sequence `w2-challenge` steps 1-2 and 8 |
| 2 | Lists were cut off: 10 of Daniela's games, 20 of the team's 114 tournaments | A Games tab on every profile (`/@/<id>/games`, 30 a page, filters All, In play, Finished, Correspondence, Swiss) and a tournaments page per team (`/team/<id>/tournaments`, 50 a page). For Agents, `games.list` and `swiss.list` return `total` and page with `offset`; `games.list` takes `player_id` | business test `Lists: …`; [responsive](responsive/README.md) page `my-games` |
| 3 | 193 of Daniela's older Swiss games showed the starting position and no moves | Their moves are back in the default seed (now 1.7 MiB, under the 1.8 MiB limit), and the seed builders no longer leave moves out. 205 real games end with no move at all (199 lost on time before the first move, 6 resigned); their page and PGN now say so in words | business test `Games without moves …`; `npm run check:dataset` |
| 4 | Another player's Following page showed Daniela's list | `following.list` takes `player_id`; the page shows that player's lists, read-only | business test `Lists: …` |
| 5 | After an event, the next action was refused and the page stayed old; a second press went through | A write carries the version of the page on screen, not of the newest read. A refused stale write redraws the page from the current state with a notice in plain words, and nothing goes through until the user acts again on the new page | sequence `w1-game-to-study` step 2 (Marek moves while the game is open) |
| 6 | Main pages broke in narrow windows | Play pages fold from three columns into two, then one; the board shrinks with the window; long tables scroll sideways; the menus fold behind one button below 980 px | [`responsive/README.md`](responsive/README.md): 70 page views pass |
| 7 | Studies could not be renamed or their chapters reordered on the page | A Rename form and up and down arrows beside each chapter on the study page (`studies.update`) | sequence `w1-game-to-study` steps 10-11 |

Also checked in the browser, which the review could not: aborting a game before the first moves, and cancelling and declining a challenge on the page (sequence `w2-challenge` steps 7-9).
