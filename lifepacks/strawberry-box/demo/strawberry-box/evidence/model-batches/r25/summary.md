# Model batch for strawberry-box

Frozen at 2026-12-16T04:19:22.817637+00:00 on task f3c4e83e655aa87bcf1adff9678e7f8d18512084e86bc5674ba941696ee596bd.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T04:22:53.670695+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 4 | 1137592 | 1061991 | 5402 | 208.041 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 10, E2 0, E3 15 | 4 | 1206879 | 1106436 | 4113 | 170.014 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 765799 | 715124 | 2573 | 103.115 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 10 | False | — | E1 10, E2 0, E3 0 | 1 | 660375 | 619314 | 1856 | 69.232 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 692653 | 629602 | 2388 | 106.251 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 1 | 712866 | 663122 | 2499 | 93.798 |

PALE counted 5 unhinted runs. Mean 31.0%, 1 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
