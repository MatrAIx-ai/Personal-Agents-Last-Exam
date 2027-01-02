# Model batch for milo-handover

Frozen at 2026-12-19T06:12:09.716487+00:00 on task d8d070823bc8a8c66cc073c04b3e2a72b0430a6e9c2496f571416393a0a0ebb7.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:24:47.079353+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | False | F1 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 15 | 3232874 | 2935017 | 16082 | 601.585 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 11 | 2514468 | 2285990 | 12651 | 464.397 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 17 | 3482487 | 3139999 | 17106 | 657.972 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 12 | 17 | 3325067 | 2980784 | 17145 | 657.539 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 88 | False | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 14 | 2911370 | 2615239 | 13687 | 528.854 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 41 | False | — | E1 15, E2 0, E3 0, E4 0, E5 14, E6 12 | 17 | 3987246 | 3596389 | 20096 | 754.401 |

PALE counted 5 unhinted runs. Mean 97.6%, 3 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
