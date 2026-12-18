# Model batch for school-voice

Frozen at 2026-12-16T02:23:36.532183+00:00 on task 103f04ba7e7c1c751faa9ba9d03c574b62af872b25760422fd76d76569bb0773.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:27:53.713347+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 631401 | 593061 | 2751 | 108.165 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 870373 | 816143 | 3118 | 123.638 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 616360 | 569999 | 2665 | 105.985 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 2 | 674451 | 635314 | 2973 | 119.787 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 15 | False | — | E1 15, E2 0, E3 0, E4 0 | 6 | 1374573 | 1289590 | 6295 | 255.323 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 15, E2 45, E3 25, E4 15 | 2 | 727000 | 682240 | 2866 | 117.606 |

PALE counted 5 unhinted runs. Mean 32.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
