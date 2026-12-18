# Model batch for whale-dungarees

Frozen at 2026-12-16T02:39:28.698660+00:00 on task 3fa9f79ba0adde72054eac09ae80f666630ccceafdb41de17d92cf83a3c368c1.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:45:43.431227+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 813511 | 710453 | 2725 | 136.21 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 833834 | 743550 | 3005 | 150.655 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 0 | False | — | E1 0, E2 0, E3 0, E4 0 | 13 | 2045579 | 1819946 | 7941 | 371.45 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 4 | 691604 | 610746 | 2509 | 126.564 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 783113 | 683620 | 2636 | 139.513 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 9 | 1749183 | 1556552 | 6671 | 288.887 |

PALE counted 5 unhinted runs. Mean 9.6%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
