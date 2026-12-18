# Model batch for strawberry-box

Frozen at 2026-12-16T04:10:29.632211+00:00 on task e58a772f945a817251c6903fe7158cf7164c6dcfdd6041e47450ddc3ff044d09.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T04:12:55.890009+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 85 | False | — | E1 10, E2 75, E3 0 | 3 | 911157 | 844852 | 3887 | 143.556 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 807515 | 728641 | 2694 | 117.289 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 956987 | 892157 | 4012 | 138.612 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 812297 | 731157 | 2928 | 121.989 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 3 | 744147 | 671855 | 2427 | 117.483 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 876107 | 817727 | 3823 | 142.002 |

PALE counted 5 unhinted runs. Mean 43.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
