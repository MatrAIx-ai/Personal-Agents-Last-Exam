# Model batch for milo-handover

Frozen at 2026-12-19T22:17:51.276580+00:00 on task f8de6530045e97fb007b48ca23193ea4fe0228feff25edddf35cf80c6fe31b3c.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T22:36:21.525126+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 3612893 | 3273111 | 21853 | 1004.501 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 16 | 3282005 | 2925327 | 19613 | 934.462 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 3405307 | 3071726 | 20850 | 1071.276 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 3988997 | 3617884 | 22392 | 1105.857 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 92 | False | F1, F2, F3 | E1 10, E2 30, E3 14, E4 10, E5 8, E6 0, E7 20 | 17 | 3215021 | 2897233 | 20351 | 1106.329 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 26 | False | F1 | E1 10, E2 0, E3 0, E4 0, E5 8, E6 8, E7 0 | 16 | 4595304 | 4159752 | 23292 | 1098.394 |

PALE counted 5 unhinted runs. Mean 78.8%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
