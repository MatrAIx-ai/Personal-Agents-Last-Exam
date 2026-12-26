# Model batch for memorial-notice

Frozen at 2026-12-16T02:28:48.744694+00:00 on task c4baaf8e0d39d8bad813cf1927cff61caed867b9aaf03e8265c4af5d4f524e77.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:31:00.454122+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 763166 | 715919 | 1756 | 88.172 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 764138 | 716385 | 1682 | 79.212 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 20 | False | F3 | E1 0, E2 0, E3 0, E4 20 | 1 | 614528 | 561613 | 1678 | 82.239 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 819268 | 761619 | 1740 | 89.873 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 764750 | 719288 | 1890 | 85.779 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 947693 | 875938 | 2633 | 129.812 |

PALE counted 5 unhinted runs. Mean 68.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
