# Model batch for milo-handover

Frozen at 2026-12-19T06:07:54.639864+00:00 on task 00083e432598a7b5c3a243e5d17691b2baa200525b5778e43f98f2655ed8aa8c.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:19:39.171789+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 16 | 3076815 | 2756953 | 16335 | 623.622 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | False | F1, F3 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 13 | 3217948 | 2926285 | 14791 | 572.78 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | False | F1 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 15 | 3212493 | 2911723 | 17043 | 610.031 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 69 | False | F1, F3 | E1 15, E2 0, E3 16, E4 12, E5 14, E6 12 | 15 | 2753302 | 2495394 | 17186 | 596.81 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 29 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 0 | 14 | 2759056 | 2488594 | 15907 | 578.152 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 15 | 3419261 | 3108178 | 19783 | 701.935 |

PALE counted 5 unhinted runs. Mean 79.6%, 1 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
