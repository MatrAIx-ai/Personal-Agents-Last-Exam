# Model batch for whale-dungarees

Frozen at 2026-12-16T02:03:05.285464+00:00 on task 044ebb3247147e1a51c362e1f109124c6c934cf46102a4e3b28b2c5078202ef5.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:08:49.424772+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 20, E2 50, E3 15, E4 15 | 6 | 830998 | 716222 | 2919 | 150.767 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 35 | False | — | E1 20, E2 0, E3 0, E4 15 | 8 | 1148247 | 1011269 | 4241 | 204.139 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 85 | False | — | E1 20, E2 50, E3 15, E4 0 | 14 | 1671183 | 1463802 | 6611 | 335.298 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 85 | False | — | E1 20, E2 50, E3 15, E4 0 | 14 | 1823642 | 1589122 | 7205 | 342.044 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 20 | False | F1 | E1 20, E2 0, E3 0, E4 0 | 7 | 1016312 | 892023 | 3881 | 198.77 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 65 | False | — | E1 0, E2 50, E3 15, E4 0 | 8 | 1268655 | 1104713 | 4967 | 230.295 |

PALE counted 5 unhinted runs. Mean 65.0%, 1 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
