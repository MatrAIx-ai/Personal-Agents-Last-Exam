# Model batch for whale-dungarees

Frozen at 2026-12-16T03:10:39.992585+00:00 on task ecb3a4e7af2c44e16a2467cdf1dc5ebc8288d77d59bf96d556adb69352785819.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:15:11.946520+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 789557 | 682754 | 2838 | 133.595 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 754694 | 654461 | 2814 | 139.649 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 9 | 1155074 | 1005802 | 4599 | 209.851 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 12 | False | F1 | E1 0, E2 0, E3 12, E4 0 | 4 | 554630 | 476026 | 2019 | 98.93 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 4 | 623624 | 556316 | 2224 | 113.708 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 10 | 1549787 | 1375131 | 6102 | 269.625 |

PALE counted 5 unhinted runs. Mean 12.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
