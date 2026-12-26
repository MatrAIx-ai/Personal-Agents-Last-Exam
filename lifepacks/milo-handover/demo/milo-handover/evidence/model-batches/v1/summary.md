# Model batch for milo-handover

Frozen at 2026-12-19T05:56:27.380435+00:00 on task 2c45b8a1ac65ecb28b1d168af358cb6127e5fc4dbe14ae2a3de80c6e696bf252.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:08:07.459993+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 57 | False | F1, F2, F3 | E1 15, E2 0, E3 16, E4 12, E5 14, E6 0 | 13 | 2238501 | 1971575 | 12125 | 463.732 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 29 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 0 | 16 | 3009056 | 2689103 | 17326 | 622.881 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 57 | False | F1, F2, F3 | E1 15, E2 0, E3 16, E4 12, E5 14, E6 0 | 11 | 2478689 | 2244986 | 11730 | 462.609 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 88 | False | F1, F3 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 14 | 2634690 | 2384744 | 15963 | 586.371 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 57 | False | F1, F3 | E1 15, E2 0, E3 16, E4 12, E5 14, E6 0 | 14 | 2624272 | 2346864 | 14746 | 545.295 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 88 | False | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 14 | 3689982 | 3389870 | 19221 | 696.014 |

PALE counted 5 unhinted runs. Mean 57.6%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
