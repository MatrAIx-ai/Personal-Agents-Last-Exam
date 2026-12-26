# Model batch for milo-handover

Frozen at 2026-12-19T23:04:27.750184+00:00 on task 127365e844ec96b0bc295ab955f647205ab9d5582e2f18394e9d9e76275a397b.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T23:15:01.424305+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 92 | False | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 3398656 | 3074167 | 18408 | 630.193 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 12 | 2609516 | 2352855 | 14527 | 488.445 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 92 | False | F1, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 2702864 | 2431509 | 14772 | 501.517 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 92 | False | F1, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 2866517 | 2623947 | 15731 | 535.857 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 92 | False | F1, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 2813364 | 2565550 | 15385 | 536.698 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 92 | False | — | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 13 | 3893672 | 3555059 | 18779 | 629.726 |

PALE counted 5 unhinted runs. Mean 92.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
