# Model batch for strawberry-box

Frozen at 2026-12-16T03:19:53.005322+00:00 on task 175a4738448a9a05a2ffa4bd8da3a6938fa87ae419c4da9c8fa5eae559a0f45b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:23:16.690468+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 822110 | 771770 | 3310 | 119.475 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 941586 | 883629 | 3187 | 127.131 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 10, E2 0, E3 15 | 5 | 1354514 | 1242456 | 5005 | 201.095 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 1296612 | 1228571 | 4546 | 171.265 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 10, E2 0, E3 15 | 5 | 1009501 | 901167 | 3906 | 159.787 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 650438 | 601750 | 2974 | 112.704 |

PALE counted 5 unhinted runs. Mean 40.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
