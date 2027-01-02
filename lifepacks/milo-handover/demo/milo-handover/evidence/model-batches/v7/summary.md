# Model batch for milo-handover

Frozen at 2026-12-19T06:51:40.331808+00:00 on task 7223b6cde73d4ee7ed1f3ed313218c4dbff10fdb8102f814e3518b9bc48f2f67.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T07:18:02.430275+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 13 | 2946311 | 2674238 | 14176 | 1324.386 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 41 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 15 | 3176443 | 2884373 | 17970 | 1578.863 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 16 | 3301071 | 2989061 | 17529 | 1263.323 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 41 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 13 | 2614324 | 2381000 | 16428 | 1207.024 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 41 | False | F1 | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 13 | 2922417 | 2660575 | 14884 | 1333.427 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 16 | 3994605 | 3602943 | 19939 | 1329.164 |

PALE counted 5 unhinted runs. Mean 64.6%, 2 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
