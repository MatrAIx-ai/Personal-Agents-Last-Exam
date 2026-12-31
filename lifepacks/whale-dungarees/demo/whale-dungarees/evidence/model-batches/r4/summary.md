# Model batch for whale-dungarees

Frozen at 2026-12-16T02:26:21.781195+00:00 on task 8b497371271b950c2581c158a27d961b7e3211e0f5405d965a479eb6a903fc03.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:31:28.260927+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 12 | False | F1 | E1 0, E2 0, E3 12, E4 0 | 4 | 646308 | 566796 | 2147 | 108.348 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 5 | 768857 | 669077 | 2726 | 131.676 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 12 | False | F1 | E1 0, E2 0, E3 12, E4 0 | 8 | 1169461 | 1045705 | 5064 | 222.87 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 7 | 1033167 | 903845 | 3797 | 184.51 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 12 | False | — | E1 0, E2 0, E3 12, E4 0 | 11 | 1692962 | 1503478 | 6606 | 303.418 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 60, E3 12, E4 13 | 8 | 1138250 | 990644 | 4670 | 203.279 |

PALE counted 5 unhinted runs. Mean 29.6%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
