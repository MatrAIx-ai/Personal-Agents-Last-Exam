# Model batch for school-voice

Frozen at 2026-12-16T02:16:19.378186+00:00 on task 1d4df01ba8c22dd6df9000f60be591348230e6d3d4c37cb819e8c78da7cd14eb.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:20:27.811071+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 654174 | 617691 | 2624 | 104.952 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 15 | False | F2 | E1 15, E2 0, E3 0, E4 0 | 2 | 572260 | 532660 | 2730 | 101.999 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 6 | 1426694 | 1346149 | 6230 | 246.92 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 15 | False | F2 | E1 15, E2 0, E3 0, E4 0 | 2 | 653373 | 612609 | 2666 | 104.276 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 618485 | 577167 | 2659 | 107.257 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | False | F2 | E1 15, E2 45, E3 25, E4 15 | 2 | 593407 | 552870 | 2667 | 100.069 |

PALE counted 5 unhinted runs. Mean 15.0%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
