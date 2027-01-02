# Model batch for milo-handover

Frozen at 2026-12-19T06:02:15.978386+00:00 on task bdecfe7e7c996b72b7760ff672f9a5e1696dabcf17bba1d75dbf2038ffd51290.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-19T06:14:34.455277+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 57 | False | F1, F3 | E1 15, E2 0, E3 16, E4 12, E5 14, E6 0 | 15 | 2872775 | 2570748 | 17597 | 608.663 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 88 | False | F1, F3 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 12 | 2195286 | 1974679 | 14329 | 486.627 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 88 | False | F1, F2, F3 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 13 | 2426931 | 2159596 | 14707 | 499.642 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 88 | False | F3 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 17 | 3184886 | 2845401 | 17171 | 648.288 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 88 | False | F1, F3 | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 14 | 2736315 | 2426873 | 15404 | 549.076 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 88 | False | — | E1 15, E2 31, E3 16, E4 12, E5 14, E6 0 | 15 | 4402235 | 4027695 | 20193 | 735.148 |

PALE counted 5 unhinted runs. Mean 81.8%, 0 full passes. Hinted passes at 100% were 0 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
