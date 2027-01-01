# Model batch for strawberry-box

Frozen at 2026-12-16T02:52:25.164569+00:00 on task ba7ff1d8f5b598c554f2378d47cfe17603e173c560c2557e39f8562868a43d9e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:55:05.025415+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 697961 | 645949 | 3174 | 119.807 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 1221413 | 1138688 | 4014 | 157.873 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 864319 | 795749 | 3036 | 116.034 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 1015929 | 954410 | 3455 | 140.637 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 25 | False | — | E1 10, E2 0, E3 15 | 2 | 665898 | 620720 | 3406 | 121.17 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 553520 | 507854 | 2884 | 97.657 |

PALE counted 5 unhinted runs. Mean 22.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
