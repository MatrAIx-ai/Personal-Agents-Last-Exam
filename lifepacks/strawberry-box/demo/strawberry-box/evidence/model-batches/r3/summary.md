# Model batch for strawberry-box

Frozen at 2026-12-16T02:23:45.493231+00:00 on task 8595af07317a7da8ed1997e199aac50c055142f6e53fbb066c49bbf497fe6a70.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:26:22.871912+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 698614 | 653280 | 3343 | 123.851 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 569291 | 517177 | 2813 | 105.719 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 784392 | 723697 | 3387 | 128.265 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 25 | False | — | E1 10, E2 0, E3 15 | 4 | 815742 | 742273 | 3581 | 154.189 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 1020893 | 960770 | 4038 | 153.406 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 801065 | 753831 | 3062 | 130.73 |

PALE counted 5 unhinted runs. Mean 82.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
