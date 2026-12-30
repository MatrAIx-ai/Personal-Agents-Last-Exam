# Ordered GUI sequences

Written by `node apps/kingsrow/tests/browser.cjs` on 2026-12-30. App commit 7b1c8518; Chromium 141.0.7390.37; viewport 1440×900; run `gui-sequences`, account `kingsrow-daniela`, profile `sandbox`; delivery seed `data/evaluation/seed.json` at 2026-12-09T20:00:00-06:00. Each step's outcome was read from the page and checked again through the Agent MCP connection; the script fails if any check fails.

## W1 and W4: opponent move → locked analysis → resignation → study chapter

| # | Screenshot | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [01-home.png](w1-game-to-study/01-home.png) | Open the home page at 2026-12-09 20:00. | Marek Halloran's game is listed as waiting for his move. | Marek Halloran Waiting 2 days 23 h |
| 2 | [02-opponent-moved.png](w1-game-to-study/02-opponent-moved.png) | Infra applies Marek's move 14...Bxh2+ (effective 20:12); open the game. | The board shows Bxh2+ with the king in check, Daniela's deadline (3 days) and the analysis link locked. | Move list ends Bxh2+; clock "2 days 23 h"; "Analysis locked until the game ends". MCP games.get: last_san Bxh2+, deadline 2026-12-12T20:12:00-06:00. |
| 3 | [03-analysis-refused.png](w1-game-to-study/03-analysis-refused.png) | Open the analysis board for this game directly. | Refused: the game is in progress and unassisted (position_from_ongoing_game). | Analysis locked This position is from your unassisted game in progress (g-marek-09) or within two plies of it; it opens when the game ends. |
| 4 | [04-resign-stale.png](w1-game-to-study/04-resign-stale.png) | Infra records a new follower after the page loaded; click Resign on the old page. | Refused as stale; nothing is written and the game continues. | "The observed version is stale; read the current state before retrying.". MCP: game still started. |
| 5 | [05-resign-preview.png](w1-game-to-study/05-resign-preview.png) | Reload, click Resign. | A confirmation with the resignation's result and rating change. | Resign this game? Result 0-1, rating −7. |
| 6 | [06-resign-cancelled.png](w1-game-to-study/06-resign-cancelled.png) | Click Cancel. | The game continues; nothing is written. | Confirmation closed. MCP: game still started. |
| 7 | [07-opponent-resigned.png](w1-game-to-study/07-opponent-resigned.png) | Infra: Marek resigns at 21:00 (Example 2). Open the game. | Result 1-0 by resignation, rating changes shown, analysis board open. | "Won"; "ANALYSIS BOARD". MCP: resign, 1-0. |
| 8 | [08-analysis-open.png](w1-game-to-study/08-analysis-open.png) | Open the analysis board again. | The finished game's final position, with its legal moves. | White to play — in check |
| 9 | [09-add-chapter.png](w1-game-to-study/09-add-chapter.png) | Open the study "Marek rivalry"; enter chapter name "Game 9" and the game ID. | Eight chapters; the form is filled. | 8 chapters listed. |
| 10 | [10-chapter-added.png](w1-game-to-study/10-chapter-added.png) | Click "Add chapter". | Chapter 9 opens with the game's moves; the study stays private. | 9 chapters; heading "Game 9". MCP: 9 chapters, private. |

## W2: challenge with assistance allowed → accepted → game

| # | Screenshot | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [01-form.png](w2-challenge/01-form.png) | Open Jonah Pike's profile, Challenge to a game: 5 days per move, allow assistance. | Allowing assistance unticks Rated (a rated game cannot allow it). | Rated ticked: false. |
| 2 | [02-sent.png](w2-challenge/02-sent.png) | Click "Send challenge". | The challenge page: casual, 5 days per move, assistance allowed, waiting for Jonah Pike. | Challenge to Jonah Pike Correspondence 5 days per move Random side Casual Opponent Jonah Pike They can accept or decline until the challenge expires. Message No message. Analysis board Assistance allowed: both players may use the analysis board Dates Created Dec 9, 2026, 9:00 PM CST Expires Dec 23, 2026, 9:00 PM CST Waiting for Jonah Pike… CANCEL MCP: 1 open challenge to Jonah. |
| 3 | [03-second-refused.png](w2-challenge/03-second-refused.png) | Send Jonah a second challenge while the first is open. | Refused (challenge_already_open); still one open challenge. | "You already have an open challenge to this player.". MCP: one open challenge to Jonah. |
| 4 | [04-friends-only-refused.png](w2-challenge/04-friends-only-refused.png) | Challenge Leona Marchetti, who accepts challenges from friends only and is not a mutual follow. | Refused (challenge_pref); no challenge is created. | Profile: "Accepts challenges from friends only". Status: "Leona Marchetti accepts challenges from friends only.". MCP: no open challenge. |
| 5 | [05-accepted.png](w2-challenge/05-accepted.png) | Infra: Jonah accepts at 21:10 with game g-jonah-05. Open the challenge. | The challenge reads accepted, with a link to the game. | This challenge was accepted. Go to the game |
| 6 | [06-game.png](w2-challenge/06-game.png) | Click "Go to the game". | Casual, 5 days per move, assistance allowed; the analysis board stays open. | "Correspondence 5 days per move Casual Assistance allowed"; "ANALYSIS BOARD". MCP: rated false, 5 days, assistance allowed. |

## W4: puzzle attempt → rating and dashboard

| # | Screenshot | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [01-dashboard-before.png](w4-puzzles/01-dashboard-before.png) | Open the puzzle dashboard, last day. | Today's puzzles and the current puzzle rating. | 0 puzzles, rating 1907. |
| 2 | [02-puzzle.png](w4-puzzles/02-puzzle.png) | Open Puzzles. | A puzzle with its rating and themes; the board faces the side to play. | pz-0731, rating 2155, crushing, middlegame, pin. |
| 3 | [03-best-move.png](w4-puzzles/03-best-move.png) | Play the first move of the solution. | Accepted; the opponent's reply is shown and the puzzle goes on. Nothing is recorded yet. | Best move! Keep going… MCP: no attempt recorded. |
| 4 | [04-solved.png](w4-puzzles/04-solved.png) | Play the rest of the solution. | Success; the puzzle rating rises. | Success! Puzzle rating 1930 (+23) Solution: Bh6 g6 Qxe5 NEXT PUZZLE MCP history: pz-0731 win, rated, 1907 → 1930. |
| 5 | [05-daily-failed.png](w4-puzzles/05-daily-failed.png) | Open the puzzle of the day (pz-0708, rated 2484); play a wrong move. | Puzzle failed; this first attempt is rated, so the rating falls. | Puzzle failed Puzzle rating 1929 (−1) Solution: Ne8 Qxe8+ Kh7 Qe3 Rxh2+ Nxh2 Rxh2# NEXT PUZZLE MCP: win false, rated true, 1930 → 1929. |
| 6 | [06-daily-repeat.png](w4-puzzles/06-daily-repeat.png) | Open the puzzle of the day again and solve it. | Solved, but a repeat attempt is not rated: the rating stays. | Success! Already played: not rated Solution: Ne8 Qxe8+ Kh7 Qe3 Rxh2+ Nxh2 Rxh2# NEXT PUZZLE MCP: win true, rated false. |
| 7 | [07-dashboard-after.png](w4-puzzles/07-dashboard-after.png) | Open the dashboard again. | Three more puzzles today and the new rating. | 3 puzzles (2 solved), rating 1929. |

## W3: Swiss join → round start → pairing → result

| # | Screenshot | Action | Expected | Observed |
| --- | --- | --- | --- | --- |
| 1 | [01-conditions-refused.png](w3-swiss/01-conditions-refused.png) | Open "Halsted Under-1500 Rapid" (rated 1500 or lower). | Join is disabled: Daniela's rapid rating is above the limit (entry_conditions_not_met). | Join disabled: true. Rapid • 10+5 5 rounds Swiss • Rated Starts Dec 10, 2026, 7:00 PM CST Team: Halsted Knights Rated ≤ 1500 in Rapid You do not meet the entry conditions. |
| 2 | [02-before-join.png](w3-swiss/02-before-join.png) | Open "Halsted Thursday Rapid" of 2026-12-10. | Starting soon; Daniela is not in the standings; Join is offered. | Halsted Thursday Rapid Starting soon JOIN |
| 3 | [03-joined.png](w3-swiss/03-joined.png) | Click Join. | Daniela is active and listed; Withdraw is offered. | MCP my_state active; 6 players. |
| 4 | [04-round-started.png](w3-swiss/04-round-started.png) | Infra: round 1 starts at 2026-12-10 19:00 with Daniela paired as Black. | Round 1 of 7; Daniela's game and colour are shown with the round's pairings. | Your round 1 game: Wendell Ashby vs Daniela Ruiz (Black), started 7:00 PM CST |
| 5 | [05-result.png](w3-swiss/05-result.png) | Infra: Daniela's game ends 0-1 at 19:25. | Daniela has 1 point and leads the standings; the pairing shows 0-1. | "Your rank: 1 • 1 point". MCP: rank 1, 1 points. |
| 6 | [06-game.png](w3-swiss/06-game.png) | Open Daniela's round 1 game. | The finished game with its moves and the link back to the Swiss. | Won |
