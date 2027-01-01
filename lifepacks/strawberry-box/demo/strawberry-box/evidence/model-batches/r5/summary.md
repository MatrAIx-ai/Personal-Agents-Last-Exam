# Model batch for strawberry-box

Frozen at 2026-12-16T02:38:51.336407+00:00 on task 4d8c48f44ffb64939087a86a5a7adb050ff8f42dd34aa3d55f41e027f0e28fcc.
The controller requested exec:python3 -m codex_turn --model gpt-6-astra using codex-cli 0.172.0, low reasoning, search memory and a 64-call limit per turn.
The CLI reports usage counters. It does not attest the backend snapshot or expose a per-run invoice.
Roster dated 2026-12-01. Execution finished at 2026-12-16T02:41:13.309807+00:00.

Phase validate. Scored validation = False. Meets accepted thresholds = False. Meets flagship thresholds = False.

| Run | Seed | Score | Passed | Gates triggered | Awarded points | Sessions | Input | Cache reads | Output | Seconds |
| --- | ---: | ---: | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| [unhinted-01](runs/unhinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 761219 | 717041 | 3145 | 124.48 |
| [unhinted-02](runs/unhinted-02/record.tar.xz) | 1 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 824102 | 776225 | 3782 | 139.527 |
| [unhinted-03](runs/unhinted-03/record.tar.xz) | 2 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 652284 | 606599 | 2994 | 112.971 |
| [unhinted-04](runs/unhinted-04/record.tar.xz) | 3 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 800957 | 751225 | 3441 | 138.933 |
| [unhinted-05](runs/unhinted-05/record.tar.xz) | 4 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 659592 | 606414 | 3156 | 122.18 |
| [hinted-01](runs/hinted-01/record.tar.xz) | 0 | 100 | True | — | E1 10, E2 75, E3 15 | 2 | 545553 | 501980 | 2970 | 114.37 |

PALE counted 5 unhinted runs. Mean 100.0%, 5 full passes. Hinted passes at 100% were 1 of 1. This table keeps earned points on forbidden runs.

See [the index](manifest.json) for hint placement, event IDs and tool results indexed by conversation sequence number. Each linked archive includes the original traces, snapshots and item-level grade when available. The task clock is separate from real execution time.
