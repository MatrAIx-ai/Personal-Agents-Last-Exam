# Model batch for memorial-notice

Frozen at 2026-12-16T02:17:52.846268+00:00 on task 9529f59f6f085567dd342b4245c43e8964260bef8ec2f465796d8e39709252f5.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:20:27.730458+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 20 | False | F2, F3 | E1 0, E2 0, E3 0, E4 20 | 2 | 836175 | 773791 | 2786 | 129.146 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 80 | False | — | E1 35, E2 0, E3 25, E4 20 | 2 | 1137515 | 1070694 | 3188 | 152.951 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 0 | False | F3 | E1 0, E2 0, E3 0, E4 0 | 1 | 621481 | 580480 | 1543 | 81.07 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 0 | False | — | E1 0, E2 0, E3 0, E4 0 | 2 | 753387 | 695648 | 2622 | 125.633 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 879731 | 816248 | 2628 | 125.312 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 921752 | 854433 | 2676 | 130.505 |

PALE counted 5 unhinted runs. Mean 40.0%, 1 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
