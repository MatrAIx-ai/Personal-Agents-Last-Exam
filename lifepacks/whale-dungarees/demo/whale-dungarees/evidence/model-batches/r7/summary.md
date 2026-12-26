# Model batch for whale-dungarees

Frozen at 2026-12-16T02:46:08.418275+00:00 on task 7716f99097ba5c1b492f6e21aeddb32ca0e8ae0e23f1889b057e73603d7530be.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:49:05.181226+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 6 | 798950 | 675040 | 2901 | 149.732 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 6 | 870828 | 763300 | 3531 | 168.475 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 7 | 1009119 | 888350 | 3391 | 174.268 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 5 | 866199 | 758651 | 2959 | 149.471 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 4 | 598594 | 519417 | 2164 | 110.923 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 4 | 978165 | 888164 | 3260 | 154.003 |

PALE counted 5 unhinted runs. Mean 12.0%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
