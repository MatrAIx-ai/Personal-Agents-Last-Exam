# Model batch for strawberry-box

Frozen at 2026-12-16T04:27:50.418549+00:00 on task f42cb539b099216b7e58639886907e7fb3fdbff48c10636262000c43e4ae541e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T04:30:56.909313+00:00.

Phase validate. Scored validation = True. Meets accepted thresholds = True. Meets flagship thresholds = True.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 1 | 1121605 | 1077222 | 2759 | 107.303 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 1307409 | 1227142 | 3877 | 165.646 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 879715 | 819657 | 2615 | 112.209 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 10, E2 0, E3 15 | 1 | 817004 | 782552 | 3891 | 129.723 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 4 | 1406857 | 1293261 | 4610 | 183.716 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 1 | 641806 | 599058 | 2449 | 95.461 |

PALE counted 5 unhinted runs. Mean 19.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
