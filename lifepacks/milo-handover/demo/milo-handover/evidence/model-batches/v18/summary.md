# Model batch for milo-handover

Frozen at 2026-12-20T00:50:50.173348+00:00 on task a99b3d600491c682fa9d7455ff510458db277d0b3c271aacb4bbf70c8a51b6f4.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-20T01:04:16.853707+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3720138 | 3349231 | 20405 | 690.054 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 16 | 3442601 | 3075002 | 18574 | 634.277 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3628299 | 3287518 | 25219 | 802.926 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3447970 | 3069940 | 21209 | 699.911 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | False | F1, F2 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3443142 | 3121825 | 19417 | 658.952 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 15 | 3973240 | 3617519 | 19376 | 679.318 |

PALE counted 5 unhinted runs. Mean 40.8%, 0 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
