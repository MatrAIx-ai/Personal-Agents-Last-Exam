# Model batch for memorial-notice

Frozen at 2026-12-16T02:24:46.942964+00:00 on task f3c5d0b62f1d78184859e3c6651450bf467024056b6d5db5e58925a29c111851.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:26:51.221465+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 848161 | 781294 | 2579 | 121.704 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 758660 | 712660 | 1831 | 94.922 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 752166 | 705444 | 1640 | 90.798 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 1 | 835592 | 782125 | 1869 | 94.568 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 1 | 713263 | 669509 | 1743 | 91.506 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 988430 | 910765 | 2545 | 118.359 |

PALE counted 5 unhinted runs. Mean 88.0%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
