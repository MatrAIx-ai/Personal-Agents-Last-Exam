# Model batch for strawberry-box

Frozen at 2026-12-16T04:06:33.958411+00:00 on task ae24a40f20203fa1eb8158d06489f011af959c3a651ecdf45ae8de4d2d219fca.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T04:10:03.282079+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1089018 | 1012007 | 4594 | 162.538 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 998858 | 918901 | 4481 | 158.988 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 3 | 1487703 | 1397663 | 5501 | 207.466 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 1143050 | 1074334 | 3372 | 128.624 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 737958 | 680418 | 3120 | 117.378 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 1 | 571623 | 538119 | 2619 | 91.005 |

PALE counted 5 unhinted runs. Mean 67.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
