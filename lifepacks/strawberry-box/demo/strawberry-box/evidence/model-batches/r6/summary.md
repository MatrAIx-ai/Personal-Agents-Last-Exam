# Model batch for strawberry-box

Frozen at 2026-12-16T02:42:54.420598+00:00 on task c77d8bf58ee288ed26555d3df7af08b97bf955e08d72d38d94ff9c6b3e4def5f.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:45:02.616703+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 518309 | 472964 | 2021 | 82.942 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 855685 | 805965 | 3175 | 125.755 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 687417 | 643760 | 2827 | 112.062 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 858040 | 804026 | 3127 | 126.621 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 819373 | 772640 | 2925 | 118.483 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 667995 | 621003 | 3078 | 105.582 |

PALE counted 5 unhinted runs. Mean 46.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
