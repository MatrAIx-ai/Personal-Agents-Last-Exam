# Model batch for memorial-notice

Frozen at 2026-12-16T02:09:27.588177+00:00 on task 51cb822f8fd3c93c7564ece70fb93c99636be408bcc9d15f41e26b24275baefd.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:11:46.154366+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 1 | 801695 | 756549 | 1718 | 89.877 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 20 | False | — | E1 0, E2 20, E3 0, E4 0 | 2 | 739664 | 682106 | 2326 | 106.649 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 894048 | 834211 | 2528 | 121.403 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 1 | 664448 | 621154 | 1681 | 83.973 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 20 | False | F3 | E1 0, E2 20, E3 0, E4 0 | 2 | 851577 | 789100 | 2601 | 114.472 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 35, E2 20, E3 25, E4 20 | 2 | 992967 | 929723 | 3055 | 136.904 |

PALE counted 5 unhinted runs. Mean 68.0%, 3 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
