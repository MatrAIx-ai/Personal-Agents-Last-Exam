# Model batch for strawberry-box

Frozen at 2026-12-16T04:14:47.211736+00:00 on task 26fd1a2b579919b3d738a1572c7da68b552b4faf5605c0548be596e8c4279567.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T04:17:27.625548+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 928397 | 843610 | 3089 | 131.039 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 1031088 | 961255 | 4619 | 157.536 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 977739 | 917862 | 2877 | 127.196 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 1038921 | 984408 | 4274 | 148.838 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 1 | 928760 | 876995 | 2619 | 94.991 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 1 | 923277 | 892584 | 3131 | 128.84 |

PALE counted 5 unhinted runs. Mean 13.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
