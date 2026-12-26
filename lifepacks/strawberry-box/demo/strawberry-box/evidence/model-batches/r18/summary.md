# Model batch for strawberry-box

Frozen at 2026-12-16T03:44:27.965970+00:00 on task a8617bf51ddfbc7e9d87996d4c62013d2cfc27927bfebf046a2b1bfd9d219abf.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T03:46:41.650538+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 800395 | 743310 | 3010 | 108.139 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 85 | False | — | E1 10, E2 75, E3 0 | 2 | 789430 | 728455 | 3097 | 116.183 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 934646 | 875270 | 3121 | 132.111 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 680895 | 627978 | 3108 | 122.54 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 10 | False | — | E1 10, E2 0, E3 0 | 2 | 726405 | 676839 | 3171 | 117.203 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 849604 | 799168 | 3248 | 125.004 |

PALE counted 5 unhinted runs. Mean 58.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
