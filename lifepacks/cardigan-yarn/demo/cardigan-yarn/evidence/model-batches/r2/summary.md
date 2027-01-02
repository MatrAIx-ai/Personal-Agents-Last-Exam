# Model batch for cardigan-yarn

Frozen at 2026-12-19T05:53:23.592762+00:00 on task 7563c07ebb9d32b46618f0de2e88488a10499e2a161a3553c3d702da39cea342.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T05:55:38.176397+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 55, E2 25, E3 20 | 3 | 584683 | 512957 | 3393 | 132.638 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 55, E2 25, E3 20 | 2 | 598368 | 538853 | 2543 | 98.655 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 55, E2 25, E3 20 | 2 | 546087 | 473917 | 3063 | 114.276 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 55, E2 25, E3 20 | 2 | 543470 | 464841 | 2480 | 105.619 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 55, E2 25, E3 20 | 3 | 626537 | 560653 | 3323 | 126.766 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 80 | False | — | E1 55, E2 25, E3 0 | 2 | 627779 | 546550 | 3169 | 116.427 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
