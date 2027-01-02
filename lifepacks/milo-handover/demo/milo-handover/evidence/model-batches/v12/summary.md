# Model batch for milo-handover

Frozen at 2026-12-19T23:15:34.673594+00:00 on task c49c6f91e7dfee4745383aa84fade788eb8acbb06e061a791af20be2973835bb.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T23:26:07.213143+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 13 | 2647238 | 2390950 | 16758 | 548.36 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 15 | 2830758 | 2521729 | 17453 | 567.723 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 14 | 2815483 | 2523152 | 14521 | 501.354 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 16 | 3230175 | 2906270 | 19057 | 628.695 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 15 | 3480696 | 3148441 | 18418 | 627.918 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 13 | 3377258 | 3065995 | 17978 | 600.372 |

PALE counted 5 unhinted runs. Mean 40.8%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
