# Model batch for milo-handover

Frozen at 2026-12-19T23:27:19.289763+00:00 on task 29d05fa909e2c288372e18c78094cbe9d9cbd3649bcf6afff6b61cea86cc60ae.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T23:40:23.384817+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 17 | 3283233 | 2970221 | 19045 | 678.902 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 17 | 3510118 | 3129999 | 18816 | 669.294 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 26 | False | — | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 13 | 2780036 | 2522819 | 16708 | 593.118 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 26 | False | F1, F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 14 | 3101781 | 2805560 | 18726 | 634.983 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 26 | False | F1, F2 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 14 | 3107376 | 2822628 | 18629 | 640.502 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 8, E7 20 | 16 | 4404970 | 4004949 | 21906 | 781.152 |

PALE counted 5 unhinted runs. Mean 40.8%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
