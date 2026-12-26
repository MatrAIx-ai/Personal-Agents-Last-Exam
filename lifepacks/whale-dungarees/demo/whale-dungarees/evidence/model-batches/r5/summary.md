# Model batch for whale-dungarees

Frozen at 2026-12-16T02:33:09.738583+00:00 on task 7979b5d7f957493c7842411cb5865c2dae4dce1b9a6254b28364164c43e1e77e.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:38:43.570318+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 741608 | 640605 | 2588 | 155.497 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 761375 | 663626 | 2876 | 159.998 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 10 | 1528057 | 1346158 | 5976 | 295.705 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 12 | 1793380 | 1573361 | 6624 | 329.166 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 40 | False | — | E1 15, E2 0, E3 12, E4 13 | 7 | 886310 | 764048 | 3724 | 199.937 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 6 | 1233220 | 1106113 | 4729 | 237.081 |

PALE counted 5 unhinted runs. Mean 35.2%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
